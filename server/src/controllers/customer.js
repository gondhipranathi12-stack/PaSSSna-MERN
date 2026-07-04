import crypto from "crypto";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User, Order, LoyaltyReward, LoyaltyRedemption, Notification, Payment, PushSubscription, SiteContent } from "../models.js";
import { env, restaurantConfig } from "../config.js";
import { getCache, getUserCacheKey, getSiteContentCacheKey } from "../cache.js";
import { serializeUser } from "../middleware.js";
import {
  orderItemFromPayload, normalizeCartLine, cartSummary as renderCartSummary, customerRecordQuery,
  customerRecordByIdQuery, ensureDefaultLoyaltyRewards,
  reverseOrderAdjustments
} from "../routes/helpers.js";
import { sendCustomerMail } from "../mail.js";
import {
  apiOk, calculateTotals, pipePdfToResponse, emit, validatePromotion, detectImageMime
} from "../utils.js";
import {
  uploadBufferToCloudinary, createPaymentIntent, createSetupIntent, createStripeCustomer as createStripeCustomerIntegration
} from "../integrations.js";

export async function getProfile(req, res) {
  apiOk(res, serializeUser(req.user));
}

export async function updateProfile(req, res) {
  const allowed = ["name", "phone", "address", "dateOfBirth"];
  for (const key of allowed) if (key in req.body) req.user[key] = req.body[key];
  await req.user.save();
  const cache = await getCache();
  await cache.del(getUserCacheKey(req.user._id));
  apiOk(res, serializeUser(req.user), "Profile updated");
}

export async function updatePassword(req, res) {
  const account = await User.findById(req.user._id);
  if (!account) return res.status(404).json({ success: false, message: "Account not found" });
  const match = await bcrypt.compare(String(req.body.currentPassword || ""), account.passwordHash);
  if (!match) {
    return res.status(400).json({ success: false, message: "Incorrect current password" });
  }
  account.passwordHash = await bcrypt.hash(String(req.body.password || ""), 10);
  await account.save();
  const cache = await getCache();
  await cache.del(getUserCacheKey(req.user._id));
  apiOk(res, null, "Password updated");
}

export async function deleteProfile(req, res) {
  req.user.isActive = false;
  await req.user.save();
  const cache = await getCache();
  await cache.del(getUserCacheKey(req.user._id));
  res.clearCookie(env.cookieName);
  apiOk(res, null, "Account disabled");
}

export async function updateNotificationPreferences(req, res) {
  const prefs = req.body;
  const allowed = ["emailOrders", "emailPromotions", "emailReservations"];
  const update = {};
  for (const key of allowed) {
    if (typeof prefs[key] === "boolean") update[`notificationPreferences.${key}`] = prefs[key];
  }
  if (!Object.keys(update).length) return res.status(422).json({ success: false, message: "No valid preferences provided" });
  await User.updateOne({ _id: req.user._id }, { $set: update });
  apiOk(res, { ...req.user.notificationPreferences?.toObject?.() || req.user.notificationPreferences || {}, ...Object.fromEntries(Object.entries(update).map(([k, v]) => [k.replace("notificationPreferences.", ""), v])) }, "Preferences updated");
}

export async function cartAdd(req, res) {
  const line = normalizeCartLine(req.body);
  req.user.savedCart = [...(req.user.savedCart || []), line].slice(-100);
  await User.updateOne({ _id: req.user._id }, { $set: { savedCart: req.user.savedCart } });
  apiOk(res, renderCartSummary(req.user.savedCart), "Cart item saved");
}

export async function cartUpdate(req, res) {
  const quantity = Math.max(1, Math.min(50, Number(req.body.quantity || 1)));
  req.user.savedCart = (req.user.savedCart || []).map((line) =>
    String(line.key || line._id || "") === String(req.params.id)
      ? { ...line, quantity, subtotal: Number(line.price || 0) * quantity }
      : line
  );
  await User.updateOne({ _id: req.user._id }, { $set: { savedCart: req.user.savedCart } });
  apiOk(res, renderCartSummary(req.user.savedCart), "Cart updated");
}

export async function cartRemove(req, res) {
  req.user.savedCart = (req.user.savedCart || []).filter((line) => String(line.key || line._id || "") !== String(req.params.id));
  await User.updateOne({ _id: req.user._id }, { $set: { savedCart: req.user.savedCart } });
  apiOk(res, renderCartSummary(req.user.savedCart), "Cart item removed");
}

export async function cartSync(req, res) {
  req.user.savedCart = (req.body.items || []).map(normalizeCartLine).slice(-100);
  await User.updateOne({ _id: req.user._id }, { $set: { savedCart: req.user.savedCart } });
  apiOk(res, renderCartSummary(req.user.savedCart), "Cart synced");
}

export async function cartClear(req, res) {
  req.user.savedCart = [];
  await User.updateOne({ _id: req.user._id }, { $set: { savedCart: [] } });
  apiOk(res, renderCartSummary([]), "Cart cleared");
}

export async function cartRemovePromo(req, res) {
  apiOk(res, null, "Promo removed");
}

export async function cartSummary(req, res) {
  apiOk(res, renderCartSummary(req.user.savedCart || []));
}

export async function cartApplyPromo(req, res) {
  const items = (req.body.items || []).map(orderItemFromPayload);
  const totals = await calculateTotals(items, null, req.body.orderType || "delivery", {
    userId: req.user?._id,
    requireCatalogItems: true
  });
  const validation = await validatePromotion({ promoCode: req.body.promoCode, items, subtotal: totals.subtotal, orderType: req.body.orderType || "delivery", userId: req.user?._id });
  apiOk(res, validation);
}

export async function listOrders(req, res) {
  apiOk(res, await Order.find(customerRecordQuery(req.user)).sort({ createdAt: -1 }).limit(50));
}

export async function getOrder(req, res) {
  const order = await Order.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  apiOk(res, order);
}

export async function getOrderTracking(req, res) {
  const order = await Order.findById(req.params.id).populate("deliveryDriver", "name phone").select("deliveryStatus deliveryLocation deliveryDriver estimatedDeliveryTime status").lean();
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  apiOk(res, order);
}

export async function updateDeliveryLocation(req, res) {
  const { lat, lng } = req.body;
  if (lat === undefined || lng === undefined) return res.status(422).json({ success: false, message: "Latitude and longitude are required" });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  order.deliveryLocation = { lat: Number(lat), lng: Number(lng), updatedAt: new Date() };
  if (order.deliveryStatus === "assigned") order.deliveryStatus = "in_transit";
  await order.save();
  emit(req, `notifications:${order.user}`, "delivery:location", order.deliveryLocation);
  apiOk(res, order.deliveryLocation, "Location updated");
}

export async function cancelOrder(req, res) {
  const order = await Order.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (!["pending", "confirmed", "preparing"].includes(order.status)) {
    return res.status(409).json({ success: false, message: "Order can no longer be cancelled" });
  }
  order.status = "cancelled";
  order.cancellationReason = req.body.reason;
  order.timeline.push({ status: "cancelled", note: req.body.reason || "Customer cancelled" });
  await order.save();
  await reverseOrderAdjustments(order);
  const payment = await Payment.findOne({ order: order._id, status: "completed" });
  if (payment) {
    payment.status = "refunded";
    payment.providerPayload = { ...(payment.providerPayload || {}), refundedAt: new Date().toISOString(), refundedBy: "customer" };
    await payment.save();
    order.paymentStatus = "refunded";
    await order.save();
  }
  emit(req, "orders", "order:updated", order);
  await sendCustomerMail({
    to: order.customerEmail,
    subject: `PaSSSna order ${order.orderNumber} cancelled`,
    title: `Order ${order.orderNumber} cancelled`,
    body: payment ? "Your order has been cancelled and your payment has been refunded. Please allow a few days for the funds to appear." : "Your order cancellation has been recorded.",
    actionLabel: "View order",
    actionUrl: `/customer/orders/${order._id}`
  });
  apiOk(res, order, "Order cancelled");
}

export async function getInvoice(req, res) {
  const order = await Order.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  res.setHeader("Content-Disposition", `inline; filename="${order.orderNumber}.pdf"`);
  pipePdfToResponse(res, { title: "PaSSSna Invoice", order });
}

export async function getLoyalty(req, res) {
  await ensureDefaultLoyaltyRewards();
  const cache = await getCache();
  const site = await cache.get(getSiteContentCacheKey());
  let loyaltyOverrides = null;
  if (site?.loyaltyRules) loyaltyOverrides = site.loyaltyRules;
  const pointsPerRupee = loyaltyOverrides?.pointsPerRupee ?? restaurantConfig.loyalty.pointsPerRupee;
  const [rewards, redemptions, completedOrders] = await Promise.all([
    LoyaltyReward.find({ isActive: true }),
    LoyaltyRedemption.find({ user: req.user._id }).populate("reward").sort({ createdAt: -1 }),
    Order.countDocuments({ ...customerRecordQuery(req.user), status: { $in: ["completed", "delivered", "served"] } })
  ]);
  apiOk(res, {
    points: req.user.loyaltyPoints,
    pointsPerOrder: Math.round(pointsPerRupee * 200),
    completedOrders,
    activeRewards: redemptions.filter((item) => item.status === "pending").length,
    rewards,
    redemptions
  });
}

export async function loyaltyRedeem(req, res) {
  const reward = await LoyaltyReward.findOne({ _id: req.body.rewardId, isActive: true });
  if (!reward) {
    return res.status(404).json({ success: false, message: "Reward not found" });
  }
  const result = await mongoose.connection.transaction(async (session) => {
    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, loyaltyPoints: { $gte: reward.pointsCost } },
      { $inc: { loyaltyPoints: -reward.pointsCost } },
      { new: true, session }
    );
    if (!updatedUser) {
      const err = new Error("Not enough loyalty points");
      err.status = 422;
      throw err;
    }
    req.user.loyaltyPoints = updatedUser.loyaltyPoints;
    const redemption = await LoyaltyRedemption.create([{
      user: req.user._id,
      reward: reward._id,
      promoCode: `LOYAL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      pointsSpent: reward.pointsCost
    }], { session });
    return redemption[0];
  });
  apiOk(res, result, "Reward redeemed");
}

export async function loyaltyUse(req, res) {
  const redemption = await LoyaltyRedemption.findOne({ _id: req.params.id, user: req.user._id }).populate("reward");
  if (!redemption) return res.status(404).json({ success: false, message: "Reward redemption not found" });
  if (redemption.status !== "pending") {
    return res.status(409).json({ success: false, message: `Reward is already ${redemption.status}` });
  }
  if (redemption.reward?.type !== "free_item") {
    return res.status(422).json({ success: false, message: "Apply this loyalty discount code during checkout" });
  }
  return res.status(422).json({ success: false, message: "Show this free-item reward code to staff for counter fulfillment" });
}

export async function listNotifications(req, res) {
  apiOk(res, await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50));
}

export async function recentNotifications(req, res) {
  apiOk(res, await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(10));
}

export async function checkNotifications(req, res) {
  apiOk(res, { unreadCount: await Notification.countDocuments({ user: req.user._id, readAt: null }) });
}

export async function readNotifications(req, res) {
  await Notification.updateMany({ user: req.user._id, _id: { $in: req.body.ids || [] } }, { readAt: new Date() });
  apiOk(res, null, "Notifications marked read");
}

export async function readAllNotifications(req, res) {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { readAt: new Date() });
  apiOk(res, null, "All notifications read");
}

export async function uploadReviewImage(req, res) {
  if (!req.file) return res.status(422).json({ success: false, message: "Image file is required" });
  const detectedMime = detectImageMime(req.file.buffer);
  if (!detectedMime) return res.status(415).json({ success: false, message: "File is not a supported image" });
  req.file.mimetype = detectedMime;
  const uploaded = await uploadBufferToCloudinary(req.file, "passsna/reviews");
  apiOk(res, { image: { url: uploaded.url, publicId: uploaded.publicId, alt: req.file.originalname || "Review image" } }, "Image uploaded");
}

export async function subscribePush(req, res) {
  const { endpoint, keys } = req.body;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(422).json({ success: false, message: "Invalid push subscription" });
  }
  const existing = await PushSubscription.findOne({ user: req.user._id, endpoint });
  if (existing) return apiOk(res, existing, "Already subscribed");
  const sub = await PushSubscription.create({
    user: req.user._id,
    endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    userAgent: req.headers["user-agent"]
  });
  apiOk(res, sub, "Subscribed to push notifications");
}

export async function unsubscribePush(req, res) {
  const { endpoint } = req.body;
  if (!endpoint) {
    await PushSubscription.deleteMany({ user: req.user._id });
    return apiOk(res, null, "Unsubscribed from all push notifications");
  }
  await PushSubscription.deleteOne({ user: req.user._id, endpoint });
  apiOk(res, null, "Unsubscribed from push notifications");
}

export async function listAddresses(req, res) {
  const user = await User.findById(req.user._id).select("addresses").lean();
  apiOk(res, user?.addresses || []);
}

export async function createAddress(req, res) {
  const { label, street, city, state, zip, isDefault } = req.body;
  if (!street || !city) return res.status(422).json({ success: false, message: "Street and city are required" });
  const user = await User.findById(req.user._id);
  if (isDefault) user.addresses.forEach((a) => { a.isDefault = false; });
  user.addresses.push({ label: label || "Home", street, city, state, zip, isDefault: !!isDefault });
  await user.save();
  apiOk(res, user.addresses, "Address added");
}

export async function updateAddress(req, res) {
  const user = await User.findById(req.user._id);
  const addr = user.addresses.id(req.params.id);
  if (!addr) return res.status(404).json({ success: false, message: "Address not found" });
  const { label, street, city, state, zip, isDefault } = req.body;
  if (isDefault) user.addresses.forEach((a) => { a.isDefault = false; });
  if (label !== undefined) addr.label = label;
  if (street !== undefined) addr.street = street;
  if (city !== undefined) addr.city = city;
  if (state !== undefined) addr.state = state;
  if (zip !== undefined) addr.zip = zip;
  addr.isDefault = !!isDefault;
  await user.save();
  apiOk(res, user.addresses, "Address updated");
}

export async function deleteAddress(req, res) {
  const user = await User.findById(req.user._id);
  const addr = user.addresses.id(req.params.id);
  if (!addr) return res.status(404).json({ success: false, message: "Address not found" });
  addr.deleteOne();
  await user.save();
  apiOk(res, user.addresses, "Address removed");
}

export async function setDefaultAddress(req, res) {
  const user = await User.findById(req.user._id);
  const addr = user.addresses.id(req.params.id);
  if (!addr) return res.status(404).json({ success: false, message: "Address not found" });
  user.addresses.forEach((a) => { a.isDefault = false; });
  addr.isDefault = true;
  await user.save();
  apiOk(res, user.addresses, "Default address updated");
}

export async function getCardSetupIntent(req, res) {
  const user = await User.findById(req.user._id);
  if (!user.stripeCustomerId) {
    apiOk(res, { clientSecret: null, needsCustomer: true, message: "Stripe not configured for this store" });
    return;
  }
  const result = await createSetupIntent({ customerId: user.stripeCustomerId });
  if (result.error) return res.status(502).json({ success: false, message: result.error });
  apiOk(res, { clientSecret: result.clientSecret, id: result.id });
}

export async function createStripeCustomer(req, res) {
  const user = await User.findById(req.user._id);
  if (user.stripeCustomerId) return apiOk(res, { stripeCustomerId: user.stripeCustomerId });
  const result = await createStripeCustomerIntegration({ email: user.email, name: user.name, userId: user._id.toString() });
  if (result.error) return res.status(503).json({ success: false, message: result.error });
  user.stripeCustomerId = result.id;
  await user.save();
  apiOk(res, { stripeCustomerId: result.id }, "Stripe customer created");
}

export async function listSavedCards(req, res) {
  const user = await User.findById(req.user._id).select("savedCards").lean();
  apiOk(res, user?.savedCards || []);
}

export async function saveCard(req, res) {
  const { stripePaymentMethodId, lastFour, brand, expiryMonth, expiryYear, isDefault } = req.body;
  if (!stripePaymentMethodId || !lastFour) return res.status(422).json({ success: false, message: "Payment method ID and last four digits are required" });
  const user = await User.findById(req.user._id);
  if (isDefault) user.savedCards.forEach((c) => { c.isDefault = false; });
  user.savedCards.push({ stripePaymentMethodId, lastFour, brand: brand || "Card", expiryMonth, expiryYear, isDefault: !!isDefault });
  await user.save();
  apiOk(res, user.savedCards, "Card saved");
}

export async function deleteSavedCard(req, res) {
  const user = await User.findById(req.user._id);
  const card = user.savedCards.id(req.params.id);
  if (!card) return res.status(404).json({ success: false, message: "Card not found" });
  card.deleteOne();
  await user.save();
  apiOk(res, user.savedCards, "Card removed");
}

export async function setDefaultCard(req, res) {
  const user = await User.findById(req.user._id);
  const card = user.savedCards.id(req.params.id);
  if (!card) return res.status(404).json({ success: false, message: "Card not found" });
  user.savedCards.forEach((c) => { c.isDefault = false; });
  card.isDefault = true;
  await user.save();
  apiOk(res, user.savedCards, "Default card updated");
}
