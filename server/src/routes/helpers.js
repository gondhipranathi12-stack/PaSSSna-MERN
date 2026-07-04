import crypto from "crypto";
import webPush from "web-push";
import {
  AuditLog,
  ContactMessage,
  CustomIngredient,
  DiningSession,
  IngredientUsage,
  Inventory,
  LoyaltyRedemption,
  LoyaltyReward,
  MediaAsset,
  MenuItem,
  Notification,
  Order,
  Promotion,
  PushSubscription,
  Report,
  Reservation,
  Review,
  ShiftSchedule,
  SiteContent,
  Staff,
  Table,
  User
} from "../models.js";
import { isLaunchPlaceholder, env, restaurantConfig } from "../config.js";
import logger from "../logger.js";
import { getCache, getReportCacheKey } from "../cache.js";
import { apiOk, cleanExternalUrl, cleanInternalPath, emit, escapeRegex, findBestTableCombination, makeReportNumber, RESERVATION_HOLD_STATUSES, reservationBookingWindowReason, reservationHoldsTableSlots, reservationTableSlotKeys, restaurantDate, restaurantDateTime, restaurantDayBounds, slugify } from "../utils.js";
import { inventoryStatusFor as inventoryStatusForQuantity } from "../jobs.js";

export const adminModels = {
  "media-assets": MediaAsset,
  menu: MenuItem,
  orders: Order,
  reservations: Reservation,
  inventory: Inventory,
  "custom-ingredients": CustomIngredient,
  tables: Table,
  staff: Staff,
  promotions: Promotion,
  contact: ContactMessage,
  reviews: Review,
  reports: Report
};

export const defaultSiteContent = {
  hero: {
    titleTop: "Sri Lankan Soul.",
    titleAccent: "International Finish.",
    subtitle: "Crafted with island spice, plated with modern elegance. Discover dishes that feel like home and taste like a celebration.",
    leftImage: { url: "/home-special-platter.jpg", alt: "PaSSSna chef special platter" },
    rightImage: { url: "/home-beef-burger.jpg", alt: "PaSSSna burger special" },
    topLeftImage: { url: "/home-grilled-salmon.jpg", alt: "PaSSSna plated special" },
    topRightImage: { url: "/home-orange-juice.jpg", alt: "PaSSSna fresh drink" }
  },
  promiseCards: [
    { icon: "truck", title: "Fast Delivery", text: "Hot and fresh meals delivered to your doorstep within 45 minutes." },
    { icon: "shield", title: "Premium Quality", text: "Fresh ingredients and authentic recipes prepared by expert chefs." },
    { icon: "user", title: "Customer First", text: "Your satisfaction is our priority with exceptional service." }
  ],
  homeOffer: {
    label: "Offer",
    title: "PaSSSna Feast Deal",
    text: "Build a family meal with burgers, fries, drinks and Lankan bites, then use the offers below at checkout.",
    ctaLabel: "Order the deal",
    ctaHref: "/menu",
    image: { url: "/home-beef-burger.jpg", alt: "PaSSSna offer meal" }
  },
  homeSelections: {
    spotlightItemId: "",
    collectionItemIds: [],
    galleryItemIds: []
  },
  footer: {
    about: "Experience culinary excellence with authentic flavors and exceptional service.",
    address: restaurantConfig.address,
    phone: restaurantConfig.contactPhone,
    email: restaurantConfig.contactEmail,
    reservationPhone: restaurantConfig.contactPhone,
    hours: restaurantConfig.openingHourLines,
    socials: [
      { label: "f", url: "" },
      { label: "ig", url: "" },
      { label: "x", url: "" },
      { label: "yt", url: "" }
    ]
  },
  faqs: [
    { q: "Can I book a table online?", a: "Yes. Use the reservation flow and pick a time slot." },
    { q: "Do you support delivery and takeaway?", a: "Yes. Checkout supports delivery, takeaway, and dining." },
    { q: "Can I customize meals?", a: "Yes. Dining has a custom meal builder with base, protein, vegetables, and add-ons." }
  ]
};

export function cleanFooterSocials(socials = []) {
  const incoming = Array.isArray(socials) ? socials : [];
  return defaultSiteContent.footer.socials.map((fallback, index) => {
    const match = incoming.find((social) => social?.label === fallback.label) || incoming[index] || fallback;
    return { label: fallback.label, url: cleanExternalUrl(match.url) };
  });
}

export function cleanPublicText(value, placeholders = []) {
  if (env.nodeEnv !== "production") {
    return String(value || "").trim();
  }
  if (isLaunchPlaceholder(value, placeholders)) return "";
  return String(value || "").trim();
}

export function cleanFooterContent(footer = {}) {
  const phone = cleanPublicText(footer.phone, ["+1 (555) 123-4567", "(555) 123-4567", "+94..."]);
  return {
    ...footer,
    address: cleanPublicText(footer.address, ["123 Gourmet Street, Food City", "123 Gourmet Street, Food City, FC 12345", "..."]),
    phone,
    email: cleanPublicText(footer.email, ["info@passsna.com"]),
    reservationPhone: cleanPublicText(footer.reservationPhone, ["+1 (555) 123-4567", "(555) 123-4567", "+94..."]) || phone,
    socials: cleanFooterSocials(footer.socials)
  };
}

export function publicBankTransferConfig() {
  const bank = restaurantConfig.bankTransfer || {};
  return {
    bankName: cleanPublicText(bank.bankName, ["Commercial Bank"]),
    branch: cleanPublicText(bank.branch, ["Pelawatta"]),
    accountName: cleanPublicText(bank.accountName, ["PaSSSna Restaurant (Pvt) Ltd"]),
    accountNumber: cleanPublicText(bank.accountNumber, ["0012345678"])
  };
}

export function mergeSiteContent(content = {}) {
  const homeOffer = { ...defaultSiteContent.homeOffer, ...(content.homeOffer || {}) };
  const selections = content.homeSelections || {};
  const footer = cleanFooterContent({ ...defaultSiteContent.footer, ...(content.footer || {}) });
  homeOffer.ctaHref = cleanInternalPath(homeOffer.ctaHref, defaultSiteContent.homeOffer.ctaHref);
  return {
    ...defaultSiteContent,
    ...content,
    hero: { ...defaultSiteContent.hero, ...(content.hero || {}) },
    homeOffer,
    homeSelections: {
      ...defaultSiteContent.homeSelections,
      ...selections,
      collectionItemIds: Array.isArray(selections.collectionItemIds) ? selections.collectionItemIds : [],
      galleryItemIds: Array.isArray(selections.galleryItemIds) ? selections.galleryItemIds : []
    },
    footer,
    promiseCards: content.promiseCards?.length ? content.promiseCards : defaultSiteContent.promiseCards
  };
}

export function pickPagination(req) {
  return {
    page: Math.max(Number(req.query.page || 1), 1),
    limit: Math.min(Math.max(Number(req.query.limit || 12), 1), 100)
  };
}

export function orderItemFromPayload(item) {
  const quantity = Number(item.quantity || 1);
  const price = Number(item.price ?? item.currentPrice ?? item.unitPrice ?? item.basePrice ?? 0);
  return {
    menuItem: item.menuItem || item.menuItemId || item.id || undefined,
    name: item.name,
    quantity,
    price,
    size: item.size,
    flavor: item.flavor,
    extraToppings: item.extraToppings || item.toppings || [],
    customIngredients: item.customIngredients || [],
    specialInstructions: item.specialInstructions,
    imageUrl: item.imageUrl || item.image?.url,
    subtotal: price * quantity
  };
}

export function normalizeCartLine(item) {
  const line = orderItemFromPayload(item || {});
  const key = item?.key || `${line.menuItem || line.name || "item"}-${line.size || "regular"}-${line.flavor || "classic"}-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`;
  return {
    ...line,
    key,
    id: item?.id || line.menuItem,
    subtotal: line.price * line.quantity
  };
}

export function cartSummary(cart = []) {
  const subtotal = cart.reduce((sum, item) => sum + Number(item.subtotal ?? (Number(item.price || 0) * Number(item.quantity || 1))), 0);
  return { items: cart, count: cart.reduce((sum, item) => sum + Number(item.quantity || 1), 0), subtotal };
}

export function customerRecordQuery(user) {
  const clauses = [{ user: user._id }];
  if (user.email) clauses.push({ customerEmail: new RegExp(`^${escapeRegex(user.email)}$`, "i") });
  if (user.phone) clauses.push({ customerPhone: user.phone });
  return { $or: clauses };
}

export function customerRecordByIdQuery(user, id) {
  return { _id: id, ...customerRecordQuery(user) };
}

export async function ensureDefaultLoyaltyRewards() {
  const existing = await LoyaltyReward.countDocuments({ isActive: true });
  if (existing) return;
  const site = await SiteContent.findOne({ key: "main" }).select("content.loyaltyRules.defaultRewards").lean();
  const overrides = site?.content?.loyaltyRules?.defaultRewards;
  const defaults = overrides?.length ? overrides : (restaurantConfig.loyalty?.defaultRewards?.length ? restaurantConfig.loyalty.defaultRewards : []);
  if (defaults.length) await LoyaltyReward.insertMany(defaults);
}

export function normalizePaymentMethod(method) {
  const value = String(method || "cash_on_delivery").toLowerCase();
  const aliases = {
    cod: "cash_on_delivery",
    cash_on_delivery: "cash_on_delivery",
    cash: "cash",
    card: "card",
    manual_card: "card",
    online: "online",
    bank_transfer: "bank_transfer"
  };
  return aliases[value] || "cash_on_delivery";
}

export function diningSessionExpiry() {
  return new Date(Date.now() + restaurantConfig.dining.sessionMinutes * 60 * 1000);
}

export function activeDiningSessionQuery(query = {}) {
  return {
    ...query,
    status: "active",
    $or: [{ expiresAt: { $gt: new Date() } }, { expiresAt: null }]
  };
}

export function refreshDiningSession(session) {
  session.lastSeenAt = new Date();
  session.expiresAt = diningSessionExpiry();
}

export function recalculateDiningCart(session) {
  session.totalAmount = session.cart.reduce((sum, line) => sum + Number(line.subtotal || 0), 0);
}

export function loyaltyPointsForOrder(order) {
  if (!restaurantConfig.loyalty.enabled) return 0;
  return Math.floor(Number(order?.totals?.total || 0) * restaurantConfig.loyalty.pointsPerRupee);
}

export async function awardOrderLoyalty(order) {
  if (!order?.user || order.loyaltyAwardedAt || order.loyaltyReversedAt) return 0;
  const points = Number(order.loyaltyPointsEarned || loyaltyPointsForOrder(order));
  if (points <= 0) return 0;
  const awardedAt = new Date();
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, loyaltyAwardedAt: null, loyaltyReversedAt: null },
    { $set: { loyaltyPointsEarned: points, loyaltyAwardedAt: awardedAt } },
    { new: true }
  );
  if (!claimed) return 0;
  try {
    const updated = await User.updateOne({ _id: order.user }, { $inc: { loyaltyPoints: points } });
    if (!updated.modifiedCount) throw new Error("Loyalty customer account was not found");
  } catch (error) {
    await Order.updateOne({ _id: order._id, loyaltyAwardedAt: awardedAt }, { $unset: { loyaltyAwardedAt: 1 } });
    throw error;
  }
  order.loyaltyPointsEarned = points;
  order.loyaltyAwardedAt = awardedAt;
  return points;
}

export async function reverseOrderLoyalty(order) {
  if (!order?.user || !order.loyaltyAwardedAt || order.loyaltyReversedAt) return 0;
  const points = Number(order.loyaltyPointsEarned || loyaltyPointsForOrder(order));
  if (points <= 0) return 0;
  const reversedAt = new Date();
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, loyaltyAwardedAt: { $ne: null }, loyaltyReversedAt: null },
    { $set: { loyaltyReversedAt: reversedAt } },
    { new: true }
  );
  if (!claimed) return 0;
  try {
    const updated = await User.updateOne({ _id: order.user }, { $inc: { loyaltyPoints: -points } });
    if (!updated.modifiedCount) throw new Error("Loyalty customer account was not found");
  } catch (error) {
    await Order.updateOne({ _id: order._id, loyaltyReversedAt: reversedAt }, { $unset: { loyaltyReversedAt: 1 } });
    throw error;
  }
  order.loyaltyReversedAt = reversedAt;
  return points;
}

export async function reverseOrderPromotionUsage(order) {
  if (!order?.appliedPromotion || order.promotionUsageReversedAt) return 0;
  const reversedAt = new Date();
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, appliedPromotion: { $ne: null }, promotionUsageReversedAt: null },
    { $set: { promotionUsageReversedAt: reversedAt } },
    { new: true }
  );
  if (!claimed) return 0;
  try {
    await Promotion.updateOne({ _id: claimed.appliedPromotion, timesUsed: { $gt: 0 } }, { $inc: { timesUsed: -1 } });
  } catch (error) {
    await Order.updateOne({ _id: order._id, promotionUsageReversedAt: reversedAt }, { $unset: { promotionUsageReversedAt: 1 } });
    throw error;
  }
  order.promotionUsageReversedAt = reversedAt;
  return 1;
}

export async function reverseOrderLoyaltyRedemptionUsage(order) {
  if (!order?.appliedLoyaltyRedemption || order.loyaltyRedemptionUsageReversedAt) return 0;
  const reversedAt = new Date();
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, appliedLoyaltyRedemption: { $ne: null }, loyaltyRedemptionUsageReversedAt: null },
    { $set: { loyaltyRedemptionUsageReversedAt: reversedAt } },
    { new: true }
  );
  if (!claimed) return 0;
  try {
    await LoyaltyRedemption.updateOne(
      { _id: claimed.appliedLoyaltyRedemption, status: "used" },
      { $set: { status: "pending" }, $unset: { usedAt: 1 } }
    );
  } catch (error) {
    await Order.updateOne({ _id: order._id, loyaltyRedemptionUsageReversedAt: reversedAt }, { $unset: { loyaltyRedemptionUsageReversedAt: 1 } });
    throw error;
  }
  order.loyaltyRedemptionUsageReversedAt = reversedAt;
  return 1;
}

export async function reverseOrderAdjustments(order) {
  await Promise.all([reverseOrderLoyalty(order), reverseOrderPromotionUsage(order), reverseOrderLoyaltyRedemptionUsage(order)]);
}

export function findDiningCartLine(session, lineId) {
  const id = String(lineId || "");
  const byId = session.cart.id?.(id);
  if (byId) return byId;
  const index = Number(id);
  return Number.isInteger(index) && index >= 0 ? session.cart[index] : null;
}

export async function loadDiningSessionFromBody(req, res) {
  const session = await DiningSession.findOne(activeDiningSessionQuery({ sessionCode: req.body.sessionCode }));
  if (!session) {
    res.status(404).json({ success: false, message: "Active dining session not found" });
    return null;
  }
  return session;
}

export async function updateDiningCartLine(req, res) {
  const session = await loadDiningSessionFromBody(req, res);
  if (!session) return;
  const line = findDiningCartLine(session, req.params.lineId || req.body.lineId);
  if (!line) return res.status(404).json({ success: false, message: "Dining cart item not found" });
  const quantity = Math.min(Math.max(Number(req.body.quantity || 1), 1), 50);
  line.quantity = quantity;
  line.subtotal = Number(line.price || 0) * quantity;
  recalculateDiningCart(session);
  refreshDiningSession(session);
  await session.save();
  emit(req, "dining", "dining:cart", session);
  apiOk(res, session);
}

export async function removeDiningCartLine(req, res) {
  const session = await loadDiningSessionFromBody(req, res);
  if (!session) return;
  const id = String(req.params.lineId || req.body.lineId || "");
  const index = session.cart.findIndex((line, idx) => String(line._id) === id || String(idx) === id);
  if (index === -1) return res.status(404).json({ success: false, message: "Dining cart item not found" });
  session.cart.splice(index, 1);
  recalculateDiningCart(session);
  refreshDiningSession(session);
  await session.save();
  emit(req, "dining", "dining:cart", session);
  apiOk(res, session);
}

export async function clearDiningCart(req, res) {
  const session = await loadDiningSessionFromBody(req, res);
  if (!session) return;
  session.cart = [];
  session.totalAmount = 0;
  refreshDiningSession(session);
  await session.save();
  emit(req, "dining", "dining:cart", session);
  apiOk(res, session);
}

if (env?.vapid?.publicKey) {
  webPush.setVapidDetails(env.vapid.subject, env.vapid.publicKey, env.vapid.privateKey);
}

export async function sendPushNotification(userId, title, body, url) {
  if (!env?.vapid?.publicKey) return;
  try {
    const subs = await PushSubscription.find({ user: userId }).lean();
    for (const sub of subs) {
      try {
        await webPush.sendNotification(sub, JSON.stringify({ title, body, url }));
      } catch (err) {
        if (err.statusCode === 410 || err.statusCode === 404) {
          await PushSubscription.deleteOne({ _id: sub._id });
        }
      }
    }
  } catch { /* best-effort */ }
}

export async function notifyUser(req, payload) {
  if (!payload.user) return null;
  try {
    const notification = await Notification.create(payload);
    emit(req, `notifications:${payload.user}`, "notification:new", notification);
    sendPushNotification(payload.user, payload.title, payload.message, payload.actionUrl);
    return notification;
  } catch (error) {
    logger.error("User notification could not be stored", error);
    return null;
  }
}

export function humanStatus(status = "") {
  return String(status || "").replaceAll("_", " ");
}

export function normalizeImagePayload(image) {
  if (typeof image === "string") return image.trim() ? { url: image.trim(), alt: "PaSSSna media" } : undefined;
  return image;
}

export function normalizeAdminPayload(resource, body, existing = null) {
  const basePayload = { ...body };
  if ("image" in basePayload) {
    const normalizedImage = normalizeImagePayload(basePayload.image);
    if (normalizedImage) basePayload.image = normalizedImage;
    else delete basePayload.image;
  }
  if (resource !== "menu") return basePayload;
  const payload = { ...basePayload };
  const categoryAliases = { main_course: "main", beverage: "drink", drinks: "drink" };
  if (payload.category) payload.category = categoryAliases[payload.category] || payload.category;
  if (!payload.slug && payload.name) payload.slug = slugify(payload.name);
  if (!payload.slug && existing?.slug) payload.slug = existing.slug;
  if (payload.basePrice !== undefined) payload.basePrice = Number(payload.basePrice || 0);
  if (payload.preparationTime !== undefined) payload.preparationTime = Number(payload.preparationTime || 15);
  return payload;
}

export function sendAdminValidationError(res, validation) {
  return res.status(422).json({
    success: false,
    message: "Please check the admin form and try again.",
    fields: validation.fields || {}
  });
}

export function csvEscape(value = "") {
  const text = value instanceof Date ? value.toISOString() : String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows = []) {
  if (!rows.length) return "No data\n";
  const headers = Object.keys(rows[0]);
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))
  ].join("\n");
}

export function sendCsv(res, filename, rows) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  if (!rows.length) { res.send("No data\n"); return; }
  const headers = Object.keys(rows[0]);
  res.write(headers.map(csvEscape).join(",") + "\n");
  for (const row of rows) {
    res.write(headers.map((header) => csvEscape(row[header])).join(",") + "\n");
  }
  res.end();
}

export async function adminExportRows(type = "sales", { startDate, endDate } = {}) {
  const normalized = String(type || "sales").toLowerCase();
  const dateFilter = {};
  if (startDate || endDate) {
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
  }
  if (["sales", "orders"].includes(normalized)) {
    const query = {};
    if (dateFilter.$gte || dateFilter.$lte) query.createdAt = dateFilter;
    const orders = await Order.find(query).sort({ createdAt: -1 }).limit(2000).lean();
    return orders.map((order) => ({
      orderNumber: order.orderNumber,
      date: order.createdAt,
      customer: order.customerName || "Guest",
      phone: order.customerPhone || "",
      orderType: order.orderType,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      reservationNumber: order.reservationNumber || "",
      itemCount: order.items?.length || 0,
      total: order.totals?.total || 0
    }));
  }
  if (["reservation", "reservations"].includes(normalized)) {
    const rQuery = {};
    if (dateFilter.$gte || dateFilter.$lte) rQuery.createdAt = dateFilter;
    const reservations = await Reservation.find(rQuery).sort({ createdAt: -1 }).limit(2000).lean();
    return reservations.map((reservation) => ({
      reservationNumber: reservation.reservationNumber,
      customer: reservation.customerName,
      email: reservation.customerEmail || "",
      phone: reservation.customerPhone || "",
      date: reservation.reservationDate,
      time: reservation.reservationTime,
      guests: reservation.numberOfPeople,
      tables: (reservation.tableNumbers || []).join(" / "),
      status: reservation.status
    }));
  }
  if (["customer", "customers"].includes(normalized)) {
    const customers = await User.find({ role: "customer" }).sort({ createdAt: -1 }).limit(500).lean();
    const orderStats = await Order.aggregate([
      { $match: { user: { $in: customers.map((customer) => customer._id) }, paymentStatus: "paid", status: { $ne: "cancelled" } } },
      { $group: { _id: "$user", orders: { $sum: 1 }, totalSpent: { $sum: "$totals.total" }, lastOrder: { $max: "$createdAt" } } }
    ]);
    const statsByUser = new Map(orderStats.map((row) => [String(row._id), row]));
    return customers.map((customer) => {
      const stats = statsByUser.get(String(customer._id)) || {};
      return {
        name: customer.name,
        email: customer.email,
        phone: customer.phone || "",
        status: customer.isActive === false ? "inactive" : "active",
        orders: stats.orders || 0,
        totalSpent: stats.totalSpent || 0,
        lastOrder: stats.lastOrder || "",
        joined: customer.createdAt
      };
    });
  }
  if (normalized === "financial") {
    const report = await createReport("financial", undefined, { source: "csv-export-preview" });
    return [{
      reportNumber: report.reportNumber,
      periodStart: report.periodStart,
      periodEnd: report.periodEnd,
      revenue: report.summary?.financial?.revenue || 0,
      discounts: report.summary?.financial?.discounts || 0,
      tax: report.summary?.financial?.tax || 0,
      service: report.summary?.financial?.service || 0,
      staffCost: report.summary?.financial?.staffCost || 0,
      grossProfitPreview: report.summary?.financial?.grossProfitPreview || 0
    }];
  }
  if (normalized === "inventory") {
    const items = await Inventory.find().sort({ currentQuantity: 1 }).limit(500).lean();
    return items.map((item) => ({
      name: item.name,
      category: item.category,
      currentQuantity: item.currentQuantity,
      minimumQuantity: item.minimumQuantity,
      maxStock: item.maxStock,
      unit: item.unit,
      costPerUnit: item.costPerUnit,
      status: item.status
    }));
  }
  if (normalized === "staff") {
    const staff = await Staff.find().sort({ createdAt: -1 }).limit(500).lean();
    return staff.map((member) => ({
      name: member.name,
      email: member.email,
      phone: member.phone || "",
      role: member.role,
      department: member.department || "",
      status: member.status,
      hourlyRate: member.hourlyRate || 0
    }));
  }
  if (normalized === "menu") {
    const items = await MenuItem.find().sort({ category: 1, sortOrder: 1, name: 1 }).limit(500).lean();
    return items.map((item) => ({
      name: item.name,
      slug: item.slug,
      category: item.category,
      foodType: item.foodType,
      basePrice: item.basePrice,
      preparationTime: item.preparationTime,
      available: item.isAvailable,
      fastMoving: item.isFastMoving,
      recommended: item.isRecommended
    }));
  }
  if (normalized === "promotions") {
    const promotions = await Promotion.find().sort({ createdAt: -1 }).limit(500).lean();
    return promotions.map((promotion) => ({
      promoCode: promotion.promoCode,
      name: promotion.name,
      type: promotion.type,
      discountValue: promotion.discountValue,
      minimumOrderAmount: promotion.minimumOrderAmount || 0,
      maximumUses: promotion.maximumUses || "",
      timesUsed: promotion.timesUsed || 0,
      active: promotion.isActive,
      visible: promotion.isVisible,
      startDate: promotion.startDate || "",
      endDate: promotion.endDate || ""
    }));
  }
  if (normalized === "tables") {
    const tables = await Table.find().sort({ tableNumber: 1 }).limit(500).lean();
    return tables.map((table) => ({
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      type: table.type,
      status: table.status,
      location: table.location || "",
      floor: table.floor || "Main",
      x: table.position?.x ?? 0,
      y: table.position?.y ?? 0
    }));
  }
  const reports = await Report.find().sort({ createdAt: -1 }).limit(500).lean();
  return reports.map((report) => ({
    reportNumber: report.reportNumber,
    type: report.type,
    generatedAt: report.createdAt,
    orders: report.summary?.sales?.orders || 0,
    revenue: report.summary?.sales?.revenue || 0,
    reservations: report.summary?.reservations || 0,
    lowStockCount: report.summary?.lowStockCount || 0
  }));
}

export const SENSITIVE_AUDIT_FIELDS = new Set(["passwordHash", "resetPasswordTokenHash", "resetPasswordExpiresAt", "emailVerificationTokenHash", "emailVerificationExpiresAt", "diningAccessTokenHash", "diningAccessExpiresAt", "paymentCard", "providerPayload", "cardNumber", "cvv", "expiry"]);

export function sanitizeAuditObject(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeAuditObject);
  const plainObj = typeof obj.toJSON === "function" ? obj.toJSON() : obj;
  const result = {};
  for (const [key, value] of Object.entries(plainObj)) {
    result[key] = SENSITIVE_AUDIT_FIELDS.has(key) ? "[REDACTED]" : (typeof value === "object" && value !== null ? sanitizeAuditObject(value) : value);
  }
  return result;
}

export async function audit(req, action, entity, entityId, before, after) {
  if (!req.user) return;
  await AuditLog.create({
    actor: req.user._id,
    action,
    entity,
    entityId: String(entityId || ""),
    before: sanitizeAuditObject(before),
    after: sanitizeAuditObject(after),
    ip: req.ip
  });
}

export function shiftHours(startTime, endTime) {
  const [startHour, startMinute] = String(startTime || "00:00").split(":").map(Number);
  const [endHour, endMinute] = String(endTime || "00:00").split(":").map(Number);
  if (![startHour, startMinute, endHour, endMinute].every(Number.isFinite)) return 0;
  let start = startHour * 60 + startMinute;
  let end = endHour * 60 + endMinute;
  if (end <= start) end += 24 * 60;
  return Math.max(0, (end - start) / 60);
}

export async function deductMenuRecipeInventory({ menuItem, quantity = 1, recordedBy, note }) {
  const recipe = (menuItem?.inventoryRecipe || []).filter((entry) => entry.inventory && Number(entry.quantity || 0) > 0);
  if (!recipe.length) return [];

  const deductions = [];
  try {
    for (const entry of recipe) {
      const requiredQuantity = Number(entry.quantity || 0) * Number(quantity || 1);
      const inventory = await Inventory.findOneAndUpdate(
        { _id: entry.inventory, currentQuantity: { $gte: requiredQuantity }, isActive: { $ne: false } },
        { $inc: { currentQuantity: -requiredQuantity } },
        { new: true }
      );
      if (!inventory) {
        throw Object.assign(new Error(`Not enough stock for ${entry.name || "recipe ingredient"}`), { status: 409 });
      }
      inventory.status = inventoryStatusForQuantity(inventory.currentQuantity, inventory.minimumQuantity);
      await inventory.save();
      await IngredientUsage.create({
        inventory: inventory._id,
        quantityUsed: requiredQuantity,
        unit: entry.unit || inventory.unit,
        type: "order",
        notes: note,
        recordedBy
      });
      deductions.push({
        inventory: inventory._id,
        name: inventory.name,
        quantity: requiredQuantity,
        unit: entry.unit || inventory.unit
      });
    }
    return deductions;
  } catch (error) {
    await Promise.all(deductions.map((deduction) => Inventory.updateOne(
      { _id: deduction.inventory },
      { $inc: { currentQuantity: deduction.quantity } }
    )));
    throw error;
  }
}

export function reportDateRange(periodStart, periodEnd) {
  const endInclusive = new Date(periodEnd.getTime() - 1);
  return {
    startDate: restaurantDate(periodStart),
    endDate: restaurantDate(endInclusive)
  };
}

export async function buildStaffPayrollSummary(periodStart, periodEnd) {
  const { startDate, endDate } = reportDateRange(periodStart, periodEnd);
  const shifts = await ShiftSchedule.find({
    shiftDate: { $gte: startDate, $lte: endDate },
    status: { $in: ["approved", "completed"] }
  }).populate("staff", "name role hourlyRate").lean();

  const byStaff = new Map();
  for (const shift of shifts) {
    const hours = shiftHours(shift.startTime, shift.endTime);
    const staff = shift.staff || {};
    const key = String(staff._id || shift.staff || "unassigned");
    const rate = Number(staff.hourlyRate || 0);
    const entry = byStaff.get(key) || {
      staffId: key,
      name: staff.name || "Unassigned",
      role: staff.role || "staff",
      scheduledHours: 0,
      completedHours: 0,
      wages: 0,
      shifts: 0
    };
    entry.scheduledHours += hours;
    entry.shifts += 1;
    if (shift.status === "completed") {
      entry.completedHours += hours;
      entry.wages += hours * rate;
    }
    byStaff.set(key, entry);
  }

  const staff = [...byStaff.values()].sort((a, b) => b.wages - a.wages).slice(0, 20);
  return {
    scheduledShifts: shifts.length,
    scheduledHours: staff.reduce((sum, row) => sum + row.scheduledHours, 0),
    completedHours: staff.reduce((sum, row) => sum + row.completedHours, 0),
    estimatedWages: staff.reduce((sum, row) => sum + row.wages, 0),
    staff
  };
}

export async function createReport(type, generatedBy, summary = {}) {
  const allowed = ["daily", "weekly", "monthly", "quarterly", "yearly", "custom", "sales", "inventory", "staff", "reservation", "customer", "financial"];
  const reportType = allowed.includes(type) ? type : "custom";
  const now = new Date();
  const periodStart = new Date(now);
  if (reportType === "weekly") periodStart.setDate(now.getDate() - 7);
  else if (reportType === "monthly") periodStart.setMonth(now.getMonth() - 1);
  else if (reportType === "quarterly") periodStart.setMonth(now.getMonth() - 3);
  else if (reportType === "yearly") periodStart.setFullYear(now.getFullYear() - 1);
  else periodStart.setTime(restaurantDayBounds(restaurantDate(now)).start.getTime());
  const periodEnd = now;

  const cache = await getCache();
  const cacheKey = getReportCacheKey(reportType, periodStart);
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const orderMatch = { createdAt: { $gte: periodStart, $lte: periodEnd }, status: { $ne: "cancelled" } };
  const paidOrderMatch = { ...orderMatch, paymentStatus: "paid" };
  const reservationMatch = {
    status: { $ne: "cancelled" },
    $or: [
      { startAt: { $gte: periodStart, $lte: periodEnd } },
      { startAt: { $exists: false }, createdAt: { $gte: periodStart, $lte: periodEnd } }
    ]
  };
  const [orderSummary, orderTypes, topItems, reservations, lowStock, staffCount, reservationStatuses, totalCustomers, newCustomers, customerOrderRows, payroll, inventoryValueRows] = await Promise.all([
    Order.aggregate([
      { $match: paidOrderMatch },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          revenue: { $sum: "$totals.total" },
          discounts: { $sum: "$totals.discountAmount" },
          tax: { $sum: "$totals.taxAmount" },
          service: { $sum: "$totals.serviceCharge" }
        }
      }
    ]),
    Order.aggregate([
      { $match: paidOrderMatch },
      { $group: { _id: "$orderType", orders: { $sum: 1 }, revenue: { $sum: "$totals.total" } } },
      { $sort: { orders: -1, revenue: -1 } }
    ]),
    Order.aggregate([
      { $match: paidOrderMatch },
      { $unwind: "$items" },
      { $group: { _id: "$items.name", quantity: { $sum: "$items.quantity" }, revenue: { $sum: "$items.subtotal" } } },
      { $sort: { quantity: -1, revenue: -1 } },
      { $limit: 5 }
    ]),
    Reservation.countDocuments(reservationMatch),
    Inventory.find({ $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] } }).sort({ currentQuantity: 1 }).limit(10).lean(),
    Staff.countDocuments({ status: "active" }),
    Reservation.aggregate([
      { $match: reservationMatch },
      { $group: { _id: "$status", reservations: { $sum: 1 }, guests: { $sum: "$numberOfPeople" } } },
      { $sort: { reservations: -1 } }
    ]),
    User.countDocuments({ role: "customer" }),
    User.countDocuments({ role: "customer", createdAt: { $gte: periodStart, $lte: periodEnd } }),
    Order.aggregate([
      { $match: paidOrderMatch },
      { $group: { _id: "$user", orders: { $sum: 1 }, spent: { $sum: "$totals.total" } } },
      {
        $group: {
          _id: null,
          orderingCustomers: { $sum: 1 },
          repeatCustomers: { $sum: { $cond: [{ $gt: ["$orders", 1] }, 1, 0] } },
          customerRevenue: { $sum: "$spent" },
          averageCustomerSpend: { $avg: "$spent" }
        }
      }
    ]),
    buildStaffPayrollSummary(periodStart, periodEnd),
    Inventory.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, stockValue: { $sum: { $multiply: ["$currentQuantity", "$costPerUnit"] } } } }
    ])
  ]);
  const sales = orderSummary[0] || { orders: 0, revenue: 0, discounts: 0, tax: 0, service: 0 };
  const customerOrders = customerOrderRows[0] || { orderingCustomers: 0, repeatCustomers: 0, customerRevenue: 0, averageCustomerSpend: 0 };
  const inventoryValue = inventoryValueRows[0]?.stockValue || 0;
  const financial = {
    revenue: sales.revenue || 0,
    tax: sales.tax || 0,
    service: sales.service || 0,
    discounts: sales.discounts || 0,
    staffCost: payroll.estimatedWages || 0,
    inventoryValue,
    grossProfitPreview: Number(sales.revenue || 0) - Number(payroll.estimatedWages || 0),
    note: "Financial summary uses current inventory value and completed staff shifts as an operations preview."
  };
  const report = await Report.create({
    reportNumber: makeReportNumber(reportType.toUpperCase().slice(0, 2)),
    type: reportType,
    generatedBy,
    periodStart,
    periodEnd,
    summary: {
      generatedAt: new Date(),
      source: summary.source || "aggregation",
      sales,
      reservations,
      reservationStatuses,
      customers: {
        totalCustomers,
        newCustomers,
        orderingCustomers: customerOrders.orderingCustomers || 0,
        repeatCustomers: customerOrders.repeatCustomers || 0,
        averageCustomerSpend: customerOrders.averageCustomerSpend || 0,
        customerRevenue: customerOrders.customerRevenue || 0
      },
      payroll,
      financial,
      lowStockCount: lowStock.length,
      lowStock,
      activeStaff: staffCount,
      orderTypes,
      topItems,
      ...summary
    }
  });
  cache.set(cacheKey, report).catch(() => {});
  return report;
}

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function tokenHashesMatch(left, right) {
  if (!left || !right) return false;
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export async function refreshMenuItemRating(menuItem) {
  if (!menuItem) return;
  const [rating] = await Review.aggregate([
    { $match: { menuItem, status: "approved", isCustomerSubmitted: true } },
    { $group: { _id: "$menuItem", averageRating: { $avg: "$rating" }, ratingCount: { $sum: 1 } } }
  ]);
  await MenuItem.updateOne(
    { _id: menuItem },
    { averageRating: Number((rating?.averageRating || 0).toFixed(2)), ratingCount: rating?.ratingCount || 0 }
  );
}

export function parseReservationStart(date, time = "19:00") {
  return restaurantDateTime(date, time);
}

export function getReservationEnd(startAt) {
  return new Date(startAt.getTime() + restaurantConfig.reservation.durationMinutes * 60000);
}

export function normalizeReservationTableNumbers(values) {
  const list = Array.isArray(values) ? values : values ? [values] : [];
  return [...new Set(list.map(Number).filter((value) => Number.isFinite(value) && value > 0))];
}

export function reservationSlotFields({ tableNumbers, startAt, endAt, status }) {
  const tableSlotKeys = reservationTableSlotKeys({ tableNumbers, startAt, endAt });
  return {
    tableSlotKeys,
    holdsTableSlots: reservationHoldsTableSlots(status) && tableSlotKeys.length > 0
  };
}

export function isReservationSlotConflict(error) {
  return (
    error?.code === 11000 &&
    (error?.keyPattern?.tableSlotKeys || error?.keyValue?.tableSlotKeys || String(error?.message || "").includes("tableSlotKeys"))
  );
}

export function sendReservationSlotConflict(res) {
  return res.status(409).json({
    success: false,
    message: "One or more selected tables were just booked for that time slot. Please choose another time or table."
  });
}

export function reservationPayloadFromAvailability(body, check, status) {
  const tableNumbers = check.selectedTables.map((table) => table.tableNumber);
  return {
    ...body,
    reservationDate: body.reservationDate,
    reservationTime: body.reservationTime,
    startAt: check.startAt,
    endAt: check.endAt,
    durationMinutes: restaurantConfig.reservation.durationMinutes,
    numberOfPeople: Number(body.numberOfPeople || 2),
    tableNumbers,
    tables: check.selectedTables.map((table) => table._id),
    tableCount: check.selectedTables.length,
    status,
    ...reservationSlotFields({ tableNumbers, startAt: check.startAt, endAt: check.endAt, status })
  };
}

export async function availableTablesForSlot({ reservationDate, reservationTime, numberOfPeople, tableNumbers, preferredTable, excludeReservationId, enforceBookingWindow = true }) {
  const startAt = parseReservationStart(reservationDate, reservationTime);
  const endAt = getReservationEnd(startAt);
  if (Number.isNaN(startAt.getTime())) {
    return { startAt, endAt, available: false, selectedTables: [], freeTables: [], reason: "Invalid reservation date/time" };
  }
  const bookingWindowReason = enforceBookingWindow ? reservationBookingWindowReason(startAt) : null;
  if (bookingWindowReason) {
    return { startAt, endAt, available: false, selectedTables: [], freeTables: [], reason: bookingWindowReason };
  }

  const overlapQuery = {
    status: { $in: RESERVATION_HOLD_STATUSES },
    startAt: { $lt: endAt },
    endAt: { $gt: startAt }
  };
  if (excludeReservationId) overlapQuery._id = { $ne: excludeReservationId };

  const [tables, overlapping] = await Promise.all([
    Table.find({ isActive: true }).sort({ capacity: 1, tableNumber: 1 }),
    Reservation.find(overlapQuery)
  ]);
  const blocked = new Set(overlapping.flatMap((reservation) => reservation.tableNumbers || []));
  const freeTables = tables.filter((table) => !blocked.has(table.tableNumber));
  const preferredTableNumbers = normalizeReservationTableNumbers(tableNumbers?.length ? tableNumbers : preferredTable);
  const missingPreferred = preferredTableNumbers.filter((tableNumber) => !freeTables.some((table) => table.tableNumber === tableNumber));
  if (missingPreferred.length) {
    return {
      startAt,
      endAt,
      available: false,
      selectedTables: [],
      freeTables,
      reason: `Table ${missingPreferred.join(", ")} is not available for that time slot`
    };
  }
  if (preferredTableNumbers.length) {
    const preferredTables = preferredTableNumbers.map((tableNumber) => freeTables.find((table) => table.tableNumber === tableNumber)).filter(Boolean);
    const preferredSeats = preferredTables.reduce((sum, table) => sum + Number(table.capacity || 0), 0);
    if (preferredSeats < Number(numberOfPeople || 2)) {
      return {
        startAt,
        endAt,
        available: false,
        selectedTables: [],
        freeTables,
        reason: `Selected table${preferredTableNumbers.length > 1 ? "s seat" : " seats"} ${preferredSeats}, but this reservation has ${Number(numberOfPeople || 2)} guests`
      };
    }
    return {
      startAt,
      endAt,
      available: true,
      selectedTables: preferredTables,
      freeTables,
      reason: null
    };
  }

  const selectedTables = findBestTableCombination(freeTables, Number(numberOfPeople || 2), 4);
  return {
    startAt,
    endAt,
    available: selectedTables.length > 0,
    selectedTables,
    freeTables,
    reason: selectedTables.length ? null : "No table combination can fit this party at that time"
  };
}
