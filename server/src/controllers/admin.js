import crypto from "crypto";
import {
  AuditLog, ContactMessage, CustomIngredient, DiningSession,
  IngredientUsage, Inventory, LoyaltyRedemption, LoyaltyReward,
  MediaAsset, MenuItem, Notification, Order, Payroll, Payment, Promotion,
  Report, Reservation, Review, ShiftSchedule, SiteContent, Staff,
  StaffPerformanceReview, Table, User
} from "../models.js";
import { env, restaurantConfig } from "../config.js";
import { updateSystemSettings } from "../settings.js";
import logger from "../logger.js";
import { getCache, getSiteContentCacheKey, getSiteBrandCacheKey } from "../cache.js";
import { createPaymentIntent, parsePaymentWebhook, sendMail, uploadBufferToCloudinary } from "../integrations.js";
import { escapeMailHtml, sendCustomerMail } from "../mail.js";
import { validateAdminPayload } from "../validation.js";
import {
  apiOk, calculateTotals, detectImageMime, emit,
  escapeRegex, makeOrderNumber, pipePdfToResponse,
  makeReportNumber, makeReservationNumber,
  reservationHoldsTableSlots, restaurantDate,
  restaurantDayBounds
} from "../utils.js";
import {
  mergeSiteContent, pickPagination, orderItemFromPayload,
  normalizeAdminPayload, sendAdminValidationError, audit, refreshMenuItemRating,
  awardOrderLoyalty, reverseOrderLoyalty, loyaltyPointsForOrder,
  reverseOrderAdjustments, activeDiningSessionQuery, notifyUser, humanStatus,
  sendCsv,
  adminExportRows, createReport, shiftHours,
  buildStaffPayrollSummary, deductMenuRecipeInventory,
  availableTablesForSlot, reservationSlotFields,
  isReservationSlotConflict, sendReservationSlotConflict,
  parseReservationStart, getReservationEnd,
  hashToken, reservationPayloadFromAvailability
} from "../routes/helpers.js";

export async function getInterface(_req, res) {
  const content = await SiteContent.findOne({ key: "main" }).lean();
  apiOk(res, mergeSiteContent(content?.content));
}

export async function updateInterface(req, res) {
  const before = await SiteContent.findOne({ key: "main" }).lean();
  const saved = await SiteContent.findOneAndUpdate(
    { key: "main" },
    { key: "main", content: mergeSiteContent(req.body || {}), updatedBy: req.user._id },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await audit(req, "interface.update", "site-content", saved._id, before, saved);
  const cache = await getCache();
  await cache.del(getSiteContentCacheKey());
  await cache.del(getSiteBrandCacheKey());
  emit(req, "notifications", "interface:updated", saved.content);
  emit(req, "menu", "interface:updated", saved.content);
  apiOk(res, saved.content, "Interface updated");
}

export async function uploadImage(req, res) {
  if (!req.file) {
    return res.status(422).json({ success: false, message: "Image file is required" });
  }
  const detectedMime = detectImageMime(req.file.buffer);
  if (!detectedMime) {
    return res.status(415).json({ success: false, message: "Uploaded file is not a supported image" });
  }
  req.file.mimetype = detectedMime;
  const kind = String(req.body.kind || "gallery").replace(/[^a-z0-9_-]/gi, "").slice(0, 30) || "gallery";
  const folder = String(req.body.folder || `passsna/${kind}`).replace(/[^a-z0-9/_-]/gi, "").slice(0, 80);
  let uploaded;
  try {
    uploaded = await uploadBufferToCloudinary(req.file, folder || "passsna/menu");
  } catch (err) {
    logger.warn("Cloudinary upload failed:", err);
    return res.status(502).json({ success: false, message: "Image upload to cloud storage failed" });
  }
  const assetPayload = {
    title: req.body.title || req.file?.originalname || kind,
    kind,
    image: { ...uploaded, alt: req.body.alt || req.body.title || req.file?.originalname },
    targetType: req.body.targetType,
    targetId: req.body.targetId,
    uploadedBy: req.user._id
  };
  let asset = null;
  try { asset = req.body.saveAsset === "true" ? await MediaAsset.create(assetPayload) : null; } catch (err) { logger.warn("MediaAsset create failed:", err); }
  if (kind === "logo" && asset) {
    try {
      await MediaAsset.updateMany({ kind: "logo", _id: { $ne: asset._id } }, { isActive: false });
      const cache = await getCache();
      await cache.del(getSiteBrandCacheKey());
    } catch (err) { logger.warn("deactivate old logos failed:", err); }
  }
  apiOk(res, { ...uploaded, asset }, "Uploaded");
}

export async function uploadBankReceipt(req, res) {
  if (!req.file) {
    return res.status(422).json({ success: false, message: "Receipt image is required" });
  }
  const detectedMime = detectImageMime(req.file.buffer);
  if (!detectedMime) {
    return res.status(415).json({ success: false, message: "Receipt must be a JPG, PNG, WebP, or GIF image" });
  }
  req.file.mimetype = detectedMime;
  let uploaded;
  try {
    uploaded = await uploadBufferToCloudinary(req.file, `passsna/payment-receipts/${req.user._id}`);
  } catch (err) {
    logger.warn("Cloudinary receipt upload failed:", err);
    return res.status(502).json({ success: false, message: "Receipt upload to cloud storage failed" });
  }
  apiOk(res, { url: uploaded.url, publicId: uploaded.publicId }, "Receipt uploaded");
}

export async function createPaymentIntentHandler(req, res) {
  const order = await Order.findById(req.body.orderId);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (req.user.role === "customer" && order.user?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
  if (!["online", "card"].includes(order.paymentMethod)) {
    return res.status(422).json({ success: false, message: "Online payment is not enabled for this order" });
  }
  if (order.status === "cancelled" || order.paymentStatus === "paid") {
    return res.status(409).json({ success: false, message: "This order no longer needs an online payment intent" });
  }
  let intent;
  try {
    intent = await createPaymentIntent({ order });
  } catch (err) {
    logger.warn("createPaymentIntent failed:", err);
    return res.status(502).json({ success: false, message: "Payment provider could not process this request" });
  }
  try {
    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        order: order._id,
        transactionId: intent.providerReference || intent.id || `TXN-${order.orderNumber}`,
        paymentMethod: order.paymentMethod,
        amount: order.totals.total,
        status: intent.status === "succeeded" ? "completed" : "pending",
        provider: intent.provider
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (err) { logger.warn("Payment upsert failed:", err); }
  if (intent.status === "succeeded") {
    order.paymentStatus = "paid";
    if (order.status === "pending") order.status = "confirmed";
    order.timeline.push({ status: "payment_completed", note: `Payment intent confirmed by ${intent.provider}` });
    try { await order.save(); } catch (err) { logger.warn("order save after payment succeeded failed:", err); }
    try { await awardOrderLoyalty(order); } catch (err) { logger.warn("awardOrderLoyalty after payment failed:", err); }
    try { emit(req, "orders", "order:updated", order); } catch (err) { logger.warn("emit order:updated after payment failed:", err); }
  }
  apiOk(res, intent);
}

export async function paymentWebhook(req, res) {
  let webhook;
  try {
    webhook = await parsePaymentWebhook(req);
  } catch (err) {
    if (err.skipped) return apiOk(res, { received: true, duplicate: true });
    throw err;
  }
  const providerReference = webhook.providerReference;
  let payment = providerReference
    ? await Payment.findOne({ transactionId: providerReference })
    : webhook.orderId
      ? await Payment.findOne({ order: webhook.orderId })
      : null;
  if (!payment && webhook.metadata?.reservationId) {
    payment = await Payment.findOne({ reservation: webhook.metadata.reservationId });
  }
  if (!payment) return apiOk(res, { received: true, matched: false, provider: env.payment.provider });

  const paid = ["paid", "completed", "succeeded", "success"].includes(String(webhook.status || "").toLowerCase());
  const failed = ["failed", "cancelled", "canceled"].includes(String(webhook.status || "").toLowerCase());
  const refunded = ["refunded", "partially_refunded"].includes(String(webhook.status || "").toLowerCase());
  payment.status = paid ? "completed" : failed ? "failed" : refunded ? "refunded" : "pending";
  payment.providerPayload = webhook.providerPayload;
  payment.paidAt = paid ? new Date() : payment.paidAt;
  payment.provider = webhook.provider || payment.provider;
  try { await payment.save(); } catch (err) { logger.warn("webhook payment save failed:", err); }

  const order = await Order.findById(payment.order);
  if (order) {
    order.paymentStatus = paid ? "paid" : failed ? "failed" : refunded ? "refunded" : order.paymentStatus;
    if (paid && order.status === "pending") order.status = "confirmed";
    order.timeline.push({ status: `payment_${payment.status}`, note: `Payment webhook from ${payment.provider}` });
    try { await order.save(); } catch (err) { logger.warn("webhook order save failed:", err); }
    try { if (paid) await awardOrderLoyalty(order); } catch (err) { logger.warn("webhook awardOrderLoyalty failed:", err); }
    try { if (failed) await reverseOrderLoyalty(order); } catch (err) { logger.warn("webhook reverseOrderLoyalty failed:", err); }
    try { if (refunded) await reverseOrderAdjustments(order); } catch (err) { logger.warn("webhook reverseOrderAdjustments failed:", err); }
    try { emit(req, "orders", "order:updated", order); } catch (err) { logger.warn("webhook emit order:updated failed:", err); }
    try {
      await notifyUser(req, {
        user: order.user,
        type: "payment",
        priority: failed ? "high" : "medium",
        title: `Payment ${payment.status}: ${order.orderNumber}`,
        message: paid
          ? "Your payment has been confirmed."
          : failed
            ? "Your payment could not be confirmed. Please review the payment details."
            : refunded
              ? "Your payment refund has been recorded."
              : "Your payment update has been recorded.",
        actionUrl: `/customer/orders/${order._id}`
      });
    } catch (err) { logger.warn("webhook notifyUser failed:", err); }
  }

  if (payment.reservation && paid) {
    const reservation = await Reservation.findById(payment.reservation);
    if (reservation) {
      reservation.depositPaid = true;
      try { await reservation.save(); } catch (err) { logger.warn("webhook reservation save failed:", err); }
      try { emit(req, "reservations", "reservation:updated", reservation); } catch (err) { logger.warn("webhook emit reservation:updated failed:", err); }
    }
  }

  apiOk(res, { received: true, matched: true, paymentStatus: payment.status, provider: payment.provider });
}

export async function orderPdf(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (req.user.role === "customer" && order.user?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
  pipePdfToResponse(res, { title: `Order ${order.orderNumber}`, order });
}

export async function invoicePdf(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (req.user.role === "customer" && order.user?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: "Forbidden" });
  }
  pipePdfToResponse(res, { title: `Invoice ${order.orderNumber}`, order });
}

export async function reportPdf(req, res) {
  const report = await createReport(req.params.type, req.user._id, { source: "pdf-route" });
  pipePdfToResponse(res, { title: `${report.type} report`, report });
}

export async function dashboardStats(_req, res) {
  const today = restaurantDate();
  const { start, endExclusive } = restaurantDayBounds(today);
  const [orders, pendingOrders, reservations, lowStock, tables, activeDining, revenueAgg] = await Promise.all([
    Order.countDocuments({ createdAt: { $gte: start, $lt: endExclusive } }),
    Order.countDocuments({ status: "pending" }),
    Reservation.countDocuments({ reservationDate: today }),
    Inventory.countDocuments({ $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] } }),
    Table.find(),
    DiningSession.countDocuments(activeDiningSessionQuery()),
    Order.aggregate([{ $match: { paymentStatus: "paid", status: { $ne: "cancelled" }, createdAt: { $gte: start, $lt: endExclusive } } }, { $group: { _id: null, revenue: { $sum: "$totals.total" } } }])
  ]);
  apiOk(res, {
    todayOrders: orders,
    pendingOrders,
    todayReservations: reservations,
    lowStock,
    totalTables: tables.length,
    availableTables: tables.filter((t) => t.status === "available").length,
    occupiedTables: tables.filter((t) => t.status === "occupied").length,
    activeDining,
    todayRevenue: revenueAgg[0]?.revenue || 0
  });
}

export async function ordersByType(req, res) {
  apiOk(res, { items: await Order.find({ orderType: req.params.type }).sort({ createdAt: -1 }).limit(100) });
}

export async function diningSessions(_req, res) {
  apiOk(res, await DiningSession.find(activeDiningSessionQuery()).sort({ startedAt: -1 }).limit(100));
}

export async function rotateDiningAccess(req, res) {
  const table = await Table.findById(req.params.id).select("+diningAccessTokenHash");
  if (!table) return res.status(404).json({ success: false, message: "Table not found" });
  const accessToken = crypto.randomBytes(24).toString("hex");
  table.diningAccessTokenHash = hashToken(accessToken);
  table.diningAccessExpiresAt = new Date(Date.now() + restaurantConfig.dining.accessTokenHours * 60 * 60 * 1000);
  await table.save();
  const diningUrl = `${env.clientUrl.replace(/\/$/, "")}/dining?table=${table.tableNumber}&token=${encodeURIComponent(accessToken)}`;
  await audit(req, "tables.dining-access.rotate", "tables", table._id, null, { expiresAt: table.diningAccessExpiresAt });
  apiOk(res, { tableNumber: table.tableNumber, accessToken, expiresAt: table.diningAccessExpiresAt, diningUrl }, "Dining QR access rotated");
}

export async function createManualOrder(req, res) {
  const items = (req.body.items?.length ? req.body.items : [{ name: req.body.name || "Manual order item", quantity: 1, price: Number(req.body.amount || 0) }]).map(orderItemFromPayload);
  if (!items.length || items.every((item) => item.price <= 0)) {
    return res.status(422).json({ success: false, message: "Manual order requires at least one item with a valid price" });
  }
  const totals = await calculateTotals(items, null, req.body.orderType || "takeaway");
  const order = await Order.create({
    orderNumber: makeOrderNumber("MAN"),
    user: req.body.user,
    orderType: req.body.orderType || "takeaway",
    tableNumber: req.body.tableNumber,
    status: req.body.status || "confirmed",
    paymentStatus: req.body.paymentStatus || "pending",
    paymentMethod: req.body.paymentMethod || "cash",
    items,
    totals,
    customerName: req.body.customerName || "Walk-in customer",
    customerPhone: req.body.customerPhone,
    customerEmail: req.body.customerEmail,
    specialInstructions: req.body.specialInstructions,
    loyaltyPointsEarned: loyaltyPointsForOrder({ totals }),
    timeline: [{ status: "confirmed", note: "Manual admin order" }]
  });
  if (order.paymentStatus === "paid") await awardOrderLoyalty(order);
  await audit(req, "orders.manual", "orders", order._id, null, order.toObject());
  emit(req, "orders", "order:new", order);
  apiOk(res, order, "Manual order created");
}

export async function cancelOrder(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  order.status = "cancelled";
  order.cancellationReason = req.body.reason || "Cancelled by admin";
  order.timeline.push({ status: "cancelled", note: order.cancellationReason });
  await order.save();
  await reverseOrderAdjustments(order);
  emit(req, "orders", "order:updated", order);
  await notifyUser(req, {
    user: order.user,
    type: "order",
    priority: "high",
    title: `Order ${order.orderNumber}: cancelled`,
    message: order.cancellationReason,
    actionUrl: `/customer/orders/${order._id}`
  });
  apiOk(res, order, "Order cancelled");
}

export async function reservationCalendar(req, res) {
  const date = req.query.date || restaurantDate();
  apiOk(res, { date, items: await Reservation.find({ reservationDate: date }).sort({ reservationTime: 1 }) });
}

export async function createManualReservation(req, res) {
  const reservationDate = req.body.reservationDate || restaurantDate();
  const reservationTime = req.body.reservationTime || "19:00";
  const status = req.body.status || "confirmed";
  const check = await availableTablesForSlot({
    reservationDate,
    reservationTime,
    numberOfPeople: req.body.numberOfPeople || 2,
    tableNumbers: req.body.tableNumbers,
    enforceBookingWindow: false
  });
  if (!check.available) {
    return res.status(409).json({ success: false, message: check.reason || "No tables available for that slot" });
  }

  const tableNumbers = check.selectedTables.map((table) => table.tableNumber);
  let reservation;
  try {
    reservation = await Reservation.create({
      reservationNumber: makeReservationNumber(),
      user: req.body.user,
      customerName: req.body.customerName || "Walk-in guest",
      customerEmail: req.body.customerEmail,
      customerPhone: req.body.customerPhone,
      reservationDate,
      reservationTime,
      startAt: check.startAt,
      endAt: check.endAt,
      durationMinutes: restaurantConfig.reservation.durationMinutes,
      numberOfPeople: Number(req.body.numberOfPeople || 2),
      tableNumbers,
      tables: check.selectedTables.map((table) => table._id),
      tableCount: check.selectedTables.length,
      status,
      specialRequests: req.body.specialRequests,
      ...reservationSlotFields({ tableNumbers, startAt: check.startAt, endAt: check.endAt, status })
    });
  } catch (error) {
    if (isReservationSlotConflict(error)) return sendReservationSlotConflict(res);
    throw error;
  }
  await audit(req, "reservations.manual", "reservations", reservation._id, null, reservation.toObject());
  emit(req, "reservations", "reservation:new", reservation);
  apiOk(res, reservation, "Manual reservation created");
}

export async function lowStock(_req, res) {
  apiOk(res, await Inventory.find({ $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] } }).sort({ currentQuantity: 1 }));
}

export async function floorPlan(_req, res) {
  apiOk(res, await Table.find().sort({ floor: 1, tableNumber: 1 }));
}

export async function tableAvailability(_req, res) {
  const tables = await Table.find();
  apiOk(res, {
    total: tables.length,
    available: tables.filter((table) => table.status === "available").length,
    reserved: tables.filter((table) => table.status === "reserved").length,
    occupied: tables.filter((table) => table.status === "occupied").length,
    items: tables
  });
}

export async function staffSchedule(req, res) {
  const { page, limit } = pickPagination(req);
  const [items, total] = await Promise.all([
    ShiftSchedule.find().populate("staff").sort({ shiftDate: 1 }).skip((page - 1) * limit).limit(limit),
    ShiftSchedule.countDocuments()
  ]);
  apiOk(res, { items, total, page, limit });
}

export async function staffPerformance(req, res) {
  const staff = await Staff.findById(req.params.id).lean();
  if (!staff) return res.status(404).json({ success: false, message: "Staff member not found" });
  const shifts = await ShiftSchedule.find({ staff: staff._id }).sort({ shiftDate: -1, startTime: -1 }).lean();
  const payableShifts = shifts.filter((shift) => ["approved", "completed"].includes(shift.status));
  const completedShifts = shifts.filter((shift) => shift.status === "completed");
  const [assignedOrders, completedOrders, reviews] = await Promise.all([
    Order.countDocuments({ assignedStaff: staff._id }),
    Order.countDocuments({ assignedStaff: staff._id, status: { $in: ["delivered", "served", "completed"] } }),
    StaffPerformanceReview.find({ staff: staff._id }).populate("reviewer", "name email role").sort({ reviewDate: -1, createdAt: -1 }).limit(12).lean()
  ]);
  const scheduledHours = payableShifts.reduce((sum, shift) => sum + shiftHours(shift.startTime, shift.endTime), 0);
  const completedHours = completedShifts.reduce((sum, shift) => sum + shiftHours(shift.startTime, shift.endTime), 0);
  apiOk(res, {
    staff,
    summary: {
      scheduledShifts: payableShifts.length,
      completedShifts: completedShifts.length,
      scheduledHours,
      completedHours,
      estimatedWages: completedHours * Number(staff.hourlyRate || 0),
      assignedOrders,
      completedOrders
    },
    recentShifts: shifts.slice(0, 12),
    reviews
  });
}

export async function createStaffReview(req, res) {
  const staff = await Staff.findById(req.params.id).lean();
  if (!staff) return res.status(404).json({ success: false, message: "Staff member not found" });
  const review = await StaffPerformanceReview.create({
    ...req.body,
    staff: staff._id,
    reviewer: req.user._id,
    reviewDate: req.body.reviewDate || restaurantDate()
  });
  await audit(req, "staff.performance_review.create", "staff", staff._id, null, review.toObject());
  apiOk(res, await review.populate("reviewer", "name email role"), "Performance review saved");
}

export async function updateStaffSchedule(req, res) {
  const schedule = await ShiftSchedule.create(req.body);
  await audit(req, "staff.schedule.create", "staff", schedule._id, null, schedule.toObject());
  apiOk(res, schedule, "Schedule created");
}

export async function deleteStaffSchedule(req, res) {
  const schedule = await ShiftSchedule.findByIdAndDelete(req.params.id);
  if (!schedule) return res.status(404).json({ success: false, message: "Schedule not found" });
  await audit(req, "staff.schedule.delete", "staff", req.params.id, null, schedule.toObject());
  apiOk(res, null, "Schedule deleted");
}

export async function toggleStaff(req, res) {
  const staff = await Staff.findById(req.params.id);
  if (!staff) return res.status(404).json({ success: false, message: "Staff member not found" });
  staff.status = staff.status === "active" ? "inactive" : "active";
  await staff.save();
  apiOk(res, staff);
}

export async function togglePromotion(req, res) {
  const promo = await Promotion.findById(req.params.id);
  if (!promo) return res.status(404).json({ success: false, message: "Promotion not found" });
  promo.isActive = !promo.isActive;
  await promo.save();
  apiOk(res, promo);
}

export async function promotionAnalytics(req, res) {
  const promo = await Promotion.findById(req.params.id);
  if (!promo) return res.status(404).json({ success: false, message: "Promotion not found" });
  const orders = await Order.find({ promoCode: promo.promoCode, status: { $ne: "cancelled" } }).select("totals createdAt status").sort({ createdAt: -1 }).lean();
  const totalRevenue = orders.reduce((sum, o) => sum + (o.totals?.total || 0), 0);
  const usageByDay = {};
  for (const order of orders) {
    const day = new Date(order.createdAt).toISOString().slice(0, 10);
    usageByDay[day] = (usageByDay[day] || 0) + 1;
  }
  apiOk(res, {
    promoCode: promo.promoCode,
    usageCount: orders.length,
    usageLimit: promo.maximumUses || null,
    usesPerCustomer: promo.usesPerCustomer || null,
    type: promo.type,
    value: promo.discountValue,
    minimumOrderAmount: promo.minimumOrderAmount,
    isActive: promo.isActive,
    totalRevenueImpact: totalRevenue,
    averageOrderValue: orders.length ? Math.round(totalRevenue / orders.length) : 0,
    recentOrders: orders.slice(0, 10).map((o) => ({ createdAt: o.createdAt, status: o.status, total: o.totals?.total })),
    usageByDay: Object.entries(usageByDay).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }))
  });
}

export async function markAllContactRead(_req, res) {
  await ContactMessage.updateMany({ isRead: false }, { isRead: true, status: "read" });
  apiOk(res, null, "All contact messages marked read");
}

export async function generateReport(req, res) {
  apiOk(res, await createReport(req.query.type || "daily", req.user._id, { source: "generate-route" }), "Report generated");
}

export async function exportReport(req, res) {
  const type = req.query.type || "sales";
  const options = { startDate: req.query.startDate, endDate: req.query.endDate };
  if (req.query.download === "1" || req.query.format === "csv") {
    return sendCsv(res, `passsna-${type}-${restaurantDate()}.csv`, await adminExportRows(type, options));
  }
  apiOk(res, await createReport(type, req.user._id, { format: req.query.format || "csv", ...options }), "Report export prepared");
}

export async function salesReport(req, res) {
  apiOk(res, await createReport("sales", req.user._id, { source: "sales-report" }), "sales report generated");
}

export async function inventoryReport(req, res) {
  apiOk(res, await createReport("inventory", req.user._id, { source: "inventory-report" }), "inventory report generated");
}

export async function staffReport(req, res) {
  apiOk(res, await createReport("staff", req.user._id, { source: "staff-report" }), "staff report generated");
}

export async function loyaltyRedemptions(req, res) {
  const { page, limit } = pickPagination(req);
  const search = req.query.search ? new RegExp(escapeRegex(req.query.search), "i") : null;
  const query = search ? { promoCode: search } : {};
  if (req.query.status) query.status = req.query.status;
  const [items, total] = await Promise.all([
    LoyaltyRedemption.find(query)
      .populate("user", "name email phone")
      .populate({ path: "reward", populate: { path: "menuItem", select: "name inventoryRecipe" } })
      .populate("fulfilledBy", "name email role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    LoyaltyRedemption.countDocuments(query)
  ]);
  apiOk(res, { items, total, page, limit });
}

export async function fulfillRedemption(req, res) {
  const redemption = await LoyaltyRedemption.findById(req.params.id)
    .populate("user", "name email phone")
    .populate({ path: "reward", populate: { path: "menuItem", select: "name inventoryRecipe" } });
  if (!redemption) return res.status(404).json({ success: false, message: "Reward redemption not found" });
  if (redemption.status !== "pending") {
    return res.status(409).json({ success: false, message: `Reward is already ${redemption.status}` });
  }
  if (redemption.reward?.type !== "free_item") {
    return res.status(422).json({ success: false, message: "Only counter-fulfilled free-item rewards can be fulfilled here" });
  }

  const menuItem = redemption.reward?.menuItem;
  const quantity = Number(redemption.reward?.value || 1);
  const note = req.body.note || `Loyalty free-item fulfillment ${redemption.promoCode}`;
  const adjustments = menuItem ? await deductMenuRecipeInventory({ menuItem, quantity, recordedBy: req.user._id, note }) : [];
  redemption.status = "used";
  redemption.usedAt = new Date();
  redemption.fulfilledBy = req.user._id;
  redemption.fulfillmentNote = note;
  redemption.fulfillmentInventoryAdjustments = adjustments;
  await redemption.save();
  await notifyUser(req, {
    user: redemption.user?._id,
    type: "promotion",
    title: "Loyalty reward fulfilled",
    message: `${redemption.reward?.name || "Your free-item reward"} was fulfilled at the counter.`,
    actionUrl: "/customer/loyalty"
  });
  emit(req, "inventory", "inventory:updated", { loyaltyRedemption: redemption._id, adjustments });
  apiOk(res, await redemption.populate("fulfilledBy", "name email role"), adjustments.length ? "Reward fulfilled and inventory deducted" : "Reward fulfilled");
}

export async function listResource(req, res, resource, Model) {
  const { page, limit } = pickPagination(req);
  const search = req.query.search ? new RegExp(escapeRegex(req.query.search), "i") : null;
  const query = search && ["menu", "inventory", "custom-ingredients", "staff", "promotions", "contact"].includes(resource) ? { name: search } : {};
  if (resource === "contact" && search) query.$or = [{ name: search }, { email: search }, { subject: search }];
  const [items, total] = await Promise.all([
    Model.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Model.countDocuments(query)
  ]);
  apiOk(res, { items, total, page, limit });
}

export async function getResource(req, res, resource, Model) {
  apiOk(res, await Model.findById(req.params.id));
}

export async function createResource(req, res, resource, Model) {
  if (resource === "reservations") {
    const body = {
      ...req.body,
      reservationDate: req.body.reservationDate || restaurantDate(),
      reservationTime: req.body.reservationTime || "19:00",
      customerName: req.body.customerName || "Walk-in guest"
    };
    const status = body.status || "pending";
    const check = await availableTablesForSlot({
      reservationDate: body.reservationDate,
      reservationTime: body.reservationTime,
      numberOfPeople: body.numberOfPeople || 2,
      tableNumbers: body.tableNumbers,
      enforceBookingWindow: false
    });
    if (!check.available) {
      return res.status(409).json({ success: false, message: check.reason || "No tables available for that slot" });
    }

    let created;
    try {
      const createPayload = reservationPayloadFromAvailability(body, check, status);
      createPayload.reservationNumber = createPayload.reservationNumber || makeReservationNumber();
      created = await Reservation.create(createPayload);
    } catch (error) {
      if (isReservationSlotConflict(error)) return sendReservationSlotConflict(res);
      throw error;
    }
    await audit(req, `${resource}.create`, resource, created._id, null, created);
    apiOk(res, created, "Created");
    return;
  }
  const normalized = normalizeAdminPayload(resource, req.body);
  const validation = validateAdminPayload(resource, normalized);
  if (!validation.success) return sendAdminValidationError(res, validation);
  const created = await Model.create(validation.data);
  if (resource === "reviews") await refreshMenuItemRating(created.menuItem);
  await audit(req, `${resource}.create`, resource, created._id, null, created);
  apiOk(res, created, "Created");
}

export async function updateResource(req, res, resource, Model) {
  const before = await Model.findById(req.params.id).lean();
  if (!before) return res.status(404).json({ success: false, message: "Record not found" });
  if (resource === "reservations") {
    const body = {
      ...before,
      ...req.body,
      reservationDate: req.body.reservationDate || before.reservationDate,
      reservationTime: req.body.reservationTime || before.reservationTime
    };
    const status = body.status || "pending";
    const preferredTables = req.body.tableNumbers?.length ? req.body.tableNumbers : before.tableNumbers;
    const check = await availableTablesForSlot({
      reservationDate: body.reservationDate,
      reservationTime: body.reservationTime,
      numberOfPeople: body.numberOfPeople || 2,
      tableNumbers: preferredTables,
      excludeReservationId: before._id,
      enforceBookingWindow: false
    });
    if (!check.available) {
      return res.status(409).json({ success: false, message: check.reason || "No tables available for that slot" });
    }

    const reservation = await Reservation.findById(req.params.id);
    const updatePayload = reservationPayloadFromAvailability(body, check, status);
    delete updatePayload._id;
    delete updatePayload.__v;
    Object.assign(reservation, updatePayload, {
      reservationDate: body.reservationDate,
      reservationTime: body.reservationTime,
      customerName: body.customerName
    });
    try {
      await reservation.save();
    } catch (error) {
      if (isReservationSlotConflict(error)) return sendReservationSlotConflict(res);
      throw error;
    }
    await audit(req, `${resource}.update`, resource, req.params.id, before, reservation);
    emit(req, resource, `${resource}:updated`, reservation);
    apiOk(res, reservation, "Updated");
    return;
  }
  try {
    const normalized = normalizeAdminPayload(resource, req.body, before);
    const validation = validateAdminPayload(resource, normalized, { partial: true });
    if (!validation.success) return sendAdminValidationError(res, validation);
    const updateData = { ...validation.data };
    delete updateData._id;
    delete updateData.__v;
    delete updateData.createdAt;
    delete updateData.updatedAt;
    const updated = await Model.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (resource === "orders" && updated) {
      if (updated.paymentStatus === "paid" || updated.status === "completed") await awardOrderLoyalty(updated);
      if (updated.paymentStatus === "failed") await reverseOrderLoyalty(updated);
      if (updated.paymentStatus === "refunded" || updated.status === "cancelled") await reverseOrderAdjustments(updated);
    }
    if (resource === "reviews") {
      await Promise.all([
        refreshMenuItemRating(before?.menuItem),
        String(before?.menuItem || "") === String(updated?.menuItem || "") ? null : refreshMenuItemRating(updated?.menuItem)
      ]);
    }
    if (["menu-items", "categories"].includes(resource)) {
      const cache = await getCache();
      await cache.del("menu:categories");
    }
    try { await audit(req, `${resource}.update`, resource, req.params.id, before, updated); } catch (e) {}
    emit(req, resource, `${resource}:updated`, updated);
    apiOk(res, updated, "Updated");
  } catch (err) {
    res.status(500).json({ success: false, message: "Update Error: " + (err.message || String(err)), stack: err.stack });
  }
}

export async function deleteResource(req, res, resource, Model) {
  const before = await Model.findById(req.params.id).lean();
  try { if (resource === "orders") await reverseOrderAdjustments(before); } catch (err) { logger.warn("reverseOrderAdjustments in deleteResource failed:", err); }
  await Model.findByIdAndDelete(req.params.id);
  try { if (resource === "reviews") await refreshMenuItemRating(before?.menuItem); } catch (err) { logger.warn("refreshMenuItemRating in deleteResource failed:", err); }
  try { await audit(req, `${resource}.delete`, resource, req.params.id, before, null); } catch (err) { logger.warn("audit in deleteResource failed:", err); }
  apiOk(res, null, "Deleted");
}

export async function updateOrderStatus(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  order.status = req.body.status;
  if (req.body.status === "completed") order.paymentStatus = "paid";
  order.timeline.push({ status: req.body.status, note: req.body.note });
  try { await order.save(); } catch (err) { logger.warn("order save in updateOrderStatus failed:", err); }
  try { if (req.body.status === "completed") await awardOrderLoyalty(order); } catch (err) { logger.warn("awardOrderLoyalty failed:", err); }
  try { if (req.body.status === "cancelled") await reverseOrderAdjustments(order); } catch (err) { logger.warn("reverseOrderAdjustments failed:", err); }
  try { emit(req, "orders", "order:updated", order); } catch (err) { logger.warn("emit order:updated failed:", err); }
  try {
    await notifyUser(req, {
      user: order.user,
      type: "order",
      priority: req.body.status === "cancelled" ? "high" : "medium",
      title: `Order ${order.orderNumber}: ${req.body.status.replaceAll("_", " ")}`,
      message: req.body.note || `Your order status changed to ${req.body.status.replaceAll("_", " ")}.`,
      actionUrl: `/customer/orders/${order._id}`
    });
  } catch (err) { logger.warn("notifyUser in updateOrderStatus failed:", err); }
  try {
    await sendCustomerMail({
      to: order.customerEmail,
      subject: `PaSSSna order ${order.orderNumber}: ${humanStatus(req.body.status)}`,
      title: `Order ${order.orderNumber}: ${humanStatus(req.body.status)}`,
      body: req.body.note || `Your order status changed to ${humanStatus(req.body.status)}.`,
      actionLabel: "View order",
      actionUrl: `/customer/orders/${order._id}`
    });
  } catch (err) { logger.warn("sendCustomerMail in updateOrderStatus failed:", err); }
  apiOk(res, order);
}

export async function updateReservationStatus(req, res) {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found" });
  reservation.status = req.body.status || reservation.status;
  if (req.body.message !== undefined) reservation.confirmationMessage = req.body.message;
  if (req.body.reason !== undefined) reservation.cancellationReason = req.body.reason;
  if (!reservation.startAt && reservation.reservationDate) {
    reservation.startAt = parseReservationStart(reservation.reservationDate, reservation.reservationTime);
  }
  if (!reservation.endAt && reservation.startAt) {
    reservation.endAt = getReservationEnd(reservation.startAt);
  }
  if (reservationHoldsTableSlots(reservation.status)) {
    const check = await availableTablesForSlot({
      reservationDate: reservation.reservationDate,
      reservationTime: reservation.reservationTime,
      numberOfPeople: reservation.numberOfPeople || 2,
      tableNumbers: reservation.tableNumbers || [],
      excludeReservationId: reservation._id,
      enforceBookingWindow: false
    });
    if (!check.available) {
      return res.status(409).json({ success: false, message: check.reason || "No tables available for that slot" });
    }
  }
  Object.assign(
    reservation,
    reservationSlotFields({
      tableNumbers: reservation.tableNumbers || [],
      startAt: reservation.startAt,
      endAt: reservation.endAt,
      status: reservation.status
    })
  );
  const wasDepositPaid = reservation.depositPaid;
  if (["cancelled", "rejected"].includes(reservation.status) && reservation.depositPaid) {
    reservation.depositPaid = false;
  }
  try {
    await reservation.save();
  } catch (error) {
    if (isReservationSlotConflict(error)) return sendReservationSlotConflict(res);
    throw error;
  }
  if (wasDepositPaid && ["cancelled", "rejected"].includes(reservation.status)) {
    const payment = await Payment.findOne({ reservation: reservation._id, status: "completed" });
    if (payment) {
      payment.status = "refunded";
      await payment.save();
    }
  }
  emit(req, "reservations", "reservation:updated", reservation);
  await notifyUser(req, {
    user: reservation.user,
    type: "reservation",
    priority: reservation.status === "cancelled" || reservation.status === "rejected" ? "high" : "medium",
    title: `Reservation ${reservation.reservationNumber}: ${reservation.status.replaceAll("_", " ")}`,
    message: reservation.confirmationMessage || reservation.cancellationReason || `Your reservation status changed to ${reservation.status.replaceAll("_", " ")}.`,
    actionUrl: `/customer/reservations/${reservation._id}`
  });
  await sendCustomerMail({
    to: reservation.customerEmail,
    subject: `PaSSSna reservation ${reservation.reservationNumber}: ${humanStatus(reservation.status)}`,
    title: `Reservation ${reservation.reservationNumber}: ${humanStatus(reservation.status)}`,
    body: reservation.confirmationMessage || reservation.cancellationReason || `Your reservation status changed to ${humanStatus(reservation.status)}.`,
    actionLabel: "View reservation",
    actionUrl: `/customer/reservations/${reservation._id}`
  });
  apiOk(res, reservation);
}

export async function toggleMenuAvailability(req, res) {
  const item = await MenuItem.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: "Menu item not found" });
  item.isAvailable = !item.isAvailable;
  await item.save();
  emit(req, "menu", "menu:updated", item);
  apiOk(res, item);
}

export async function restock(req, res) {
  const item = await Inventory.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: "Inventory item not found" });
  const before = { currentQuantity: item.currentQuantity, lastRestocked: item.lastRestocked, status: item.status };
  const qty = Number(req.body.quantity || 0);
  item.currentQuantity = Math.max(0, item.currentQuantity + qty);
  item.lastRestocked = new Date();
  item.status = item.currentQuantity <= item.minimumQuantity ? "low_stock" : "in_stock";
  await item.save();
  try {
    await IngredientUsage.create({
      inventory: item._id,
      quantityUsed: Math.abs(qty),
      unit: item.unit,
      type: qty < 0 ? "adjustment" : "restock",
      notes: req.body.notes || (qty < 0 ? "Stock reduction" : "Stock addition"),
      recordedBy: req.user._id
    });
  } catch (error) {
    Object.assign(item, before);
    await item.save();
    throw error;
  }
  emit(req, "inventory", "inventory:updated", item);
  apiOk(res, item);
}

export async function toggleTable(req, res) {
  const table = await Table.findById(req.params.id);
  if (!table) return res.status(404).json({ success: false, message: "Table not found" });
  table.status = req.body.status || (table.status === "available" ? "maintenance" : "available");
  await table.save();
  apiOk(res, table);
}

export async function updateTablePosition(req, res) {
  const table = await Table.findById(req.params.id);
  if (!table) return res.status(404).json({ success: false, message: "Table not found" });
  const x = Math.min(Math.max(Number(req.body.position?.x ?? req.body.x ?? table.position?.x ?? 0), 0), 1000);
  const y = Math.min(Math.max(Number(req.body.position?.y ?? req.body.y ?? table.position?.y ?? 0), 0), 700);
  table.position = { x, y };
  if (req.body.status) table.status = req.body.status;
  await table.save();
  emit(req, "dining", "table:position", table);
  apiOk(res, table, "Table position updated");
}

export async function replyContact(req, res) {
  const contact = await ContactMessage.findById(req.params.id);
  if (!contact) return res.status(404).json({ success: false, message: "Message not found" });
  contact.reply = req.body.reply;
  contact.status = "replied";
  contact.isRead = true;
  contact.repliedAt = new Date();
  await contact.save();
  await sendMail({ to: contact.email, subject: `Re: ${contact.subject}`, html: `<p>${escapeMailHtml(req.body.reply)}</p>` });
  apiOk(res, contact, "Reply sent");
}

export async function exportReportByType(req, res) {
  const options = { startDate: req.query.startDate, endDate: req.query.endDate };
  if (req.query.download === "1" || req.query.format === "csv") {
    return sendCsv(res, `passsna-${req.params.type}-${restaurantDate()}.csv`, await adminExportRows(req.params.type, options));
  }
  const report = await Report.create({
    reportNumber: makeReportNumber(req.params.type.toUpperCase().slice(0, 2)),
    type: req.params.type,
    generatedBy: req.user._id,
    summary: { generatedAt: new Date() }
  });
  apiOk(res, report, "Report generated");
}

export async function reportPdfById(req, res) {
  const report = await Report.findById(req.params.id);
  if (!report) return res.status(404).json({ success: false, message: "Report not found" });
  pipePdfToResponse(res, { title: `PaSSSna ${report.type} report`, report });
}

export async function refundPayment(req, res) {
  const payment = await Payment.findById(req.params.id);
  if (!payment) return res.status(404).json({ success: false, message: "Payment not found" });
  if (payment.status === "refunded") return res.status(409).json({ success: false, message: "Payment already refunded" });

  payment.status = "refunded";
  payment.providerPayload = { ...(payment.providerPayload || {}), refundedAt: new Date().toISOString(), refundedBy: req.user._id.toString() };
  try { await payment.save(); } catch (err) { logger.warn("refundPayment payment save failed:", err); }

  const order = await Order.findById(payment.order);
  if (order) {
    order.paymentStatus = "refunded";
    if (!order.cancellationReason) order.cancellationReason = "Refunded by admin";
    order.timeline.push({ status: "payment_refunded", note: `Refunded by ${req.user.name || "admin"}` });
    try { await order.save(); } catch (err) { logger.warn("refundPayment order save failed:", err); }
    try { await reverseOrderAdjustments(order); } catch (err) { logger.warn("refundPayment reverseOrderAdjustments failed:", err); }
    try { emit(req, "orders", "order:updated", order); } catch (err) { logger.warn("refundPayment emit order:updated failed:", err); }
    try {
      await notifyUser(req, {
        user: order.user,
        type: "payment",
        priority: "high",
        title: `Payment refunded: ${order.orderNumber}`,
        message: "Your payment has been refunded. Please allow a few days for the funds to appear.",
        actionUrl: `/customer/orders/${order._id}`
      });
    } catch (err) { logger.warn("refundPayment notifyUser failed:", err); }
    try {
      await sendCustomerMail({
        to: order.customerEmail,
        subject: `PaSSSna payment refunded for ${order.orderNumber}`,
        title: `Payment refunded: ${order.orderNumber}`,
        body: "Your payment has been refunded by our team. Please allow a few days for the funds to appear in your account.",
        actionLabel: "View order",
        actionUrl: `/customer/orders/${order._id}`
      });
    } catch (err) { logger.warn("refundPayment sendCustomerMail failed:", err); }
  }

  try { await audit(req, "payment.refund", "payment", payment._id, null, payment.toObject()); } catch (err) { logger.warn("refundPayment audit failed:", err); }
  apiOk(res, payment, "Payment refunded");
}

export async function bulkUpdateOrderStatus(req, res) {
  const { ids, status, note } = req.body;
  if (!Array.isArray(ids) || !ids.length || !status) {
    return res.status(422).json({ success: false, message: "ids (array) and status are required" });
  }
  const orders = await Order.find({ _id: { $in: ids } });
  if (!orders.length) return res.status(404).json({ success: false, message: "No orders found" });
  await Promise.allSettled(orders.map(async (order) => {
    try {
      order.status = status;
      if (status === "completed") order.paymentStatus = "paid";
      order.timeline.push({ status, note: note || "Bulk status update" });
      if (status === "completed") await awardOrderLoyalty(order);
      if (status === "cancelled") await reverseOrderAdjustments(order);
      await order.save();
      emit(req, "orders", "order:updated", order);
      await notifyUser(req, {
        user: order.user, type: "order", priority: status === "cancelled" ? "high" : "medium",
        title: `Order ${order.orderNumber}: ${status.replaceAll("_", " ")}`,
        message: note || `Your order status changed to ${status.replaceAll("_", " ")}.`,
        actionUrl: `/customer/orders/${order._id}`
      });
    } catch (err) { logger.warn(`bulk update order ${order._id} failed:`, err); }
  }));
  apiOk(res, { updated: orders.length }, `${orders.length} orders updated to ${status}`);
}

export async function bulkRestock(req, res) {
  const { items } = req.body;
  if (!Array.isArray(items) || !items.length) {
    return res.status(422).json({ success: false, message: "items array is required" });
  }
  const results = await Promise.all(items.map(async ({ id, quantity, notes }) => {
    const item = await Inventory.findById(id);
    if (!item) return { id, found: false };
    item.currentQuantity += Number(quantity || 0);
    item.lastRestocked = new Date();
    item.status = item.currentQuantity <= item.minimumQuantity ? "low_stock" : "in_stock";
    await item.save();
    await IngredientUsage.create({ inventory: item._id, quantityUsed: quantity, unit: item.unit, type: "restock", notes, recordedBy: req.user._id }).catch((err) => logger.warn("restock usage log failed", err));
    return { id, found: true, newQuantity: item.currentQuantity, status: item.status };
  }));
  apiOk(res, results, `${results.filter((r) => r.found).length} items restocked`);
}

export async function bulkToggleMenuAvailability(req, res) {
  const { ids, isAvailable } = req.body;
  if (!Array.isArray(ids) || !ids.length) {
    return res.status(422).json({ success: false, message: "ids array is required" });
  }
  const value = isAvailable !== undefined ? isAvailable : undefined;
  const items = await MenuItem.find({ _id: { $in: ids } });
  if (!items.length) return res.status(404).json({ success: false, message: "No menu items found" });
  await Promise.allSettled(items.map(async (item) => {
    try {
      if (value === undefined) item.isAvailable = !item.isAvailable;
      else item.isAvailable = value;
      await item.save();
      emit(req, "menu", "menu:updated", item);
    } catch (err) { logger.warn(`bulk toggle menu ${item._id} failed:`, err); }
  }));
  apiOk(res, { updated: items.length }, `${items.length} menu items updated`);
}

export async function revenueTrends(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 30), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const trends = await Order.aggregate([
    { $match: { paymentStatus: "paid", status: { $ne: "cancelled" }, createdAt: { $gte: start } } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, revenue: { $sum: "$totals.total" }, orders: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  apiOk(res, trends);
}

export async function popularItems(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 30), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const items = await Order.aggregate([
    { $match: { createdAt: { $gte: start }, status: { $ne: "cancelled" } } },
    { $unwind: "$items" },
    { $group: { _id: "$items.name", totalQuantity: { $sum: "$items.quantity" }, totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
    { $sort: { totalQuantity: -1 } },
    { $limit: 20 }
  ]);
  apiOk(res, items);
}

export async function topCustomers(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 90), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const customers = await Order.aggregate([
    { $match: { user: { $ne: null }, createdAt: { $gte: start }, status: { $ne: "cancelled" } } },
    { $group: { _id: "$user", totalSpent: { $sum: "$totals.total" }, orderCount: { $sum: 1 } } },
    { $sort: { totalSpent: -1 } },
    { $limit: 20 },
    { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
    { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    { $project: { _id: 1, name: "$user.name", email: "$user.email", totalSpent: 1, orderCount: 1 } }
  ]);
  apiOk(res, customers);
}

export async function inventoryAnalytics(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 30), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [usageTrends, lowStockItems, topUsed] = await Promise.all([
    IngredientUsage.aggregate([
      { $match: { createdAt: { $gte: start }, type: { $ne: "restock" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, totalUsed: { $sum: "$quantityUsed" } } },
      { $sort: { _id: 1 } }
    ]),
    Inventory.find({ $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] } }).select("name category currentQuantity minimumQuantity unit costPerUnit").sort({ currentQuantity: 1 }).limit(20).lean(),
    IngredientUsage.aggregate([
      { $match: { createdAt: { $gte: start }, type: { $ne: "restock" } } },
      { $group: { _id: "$inventory", totalUsed: { $sum: "$quantityUsed" } } },
      { $sort: { totalUsed: -1 } },
      { $limit: 20 },
      { $lookup: { from: "inventories", localField: "_id", foreignField: "_id", as: "item" } },
      { $unwind: { path: "$item", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: "$item.name", category: "$item.category", unit: "$item.unit", costPerUnit: "$item.costPerUnit", totalUsed: 1, estimatedCost: { $multiply: ["$totalUsed", { $ifNull: ["$item.costPerUnit", 0] }] } } }
    ])
  ]);
  const wastage = await IngredientUsage.aggregate([
    { $match: { createdAt: { $gte: start }, type: "wastage" } },
    { $group: { _id: null, totalWastage: { $sum: "$quantityUsed" }, wastageCount: { $sum: 1 } } }
  ]);
  apiOk(res, {
    usageTrends,
    lowStockItems,
    topUsedIngredients: topUsed,
    wastage: { total: wastage[0]?.totalWastage || 0, count: wastage[0]?.wastageCount || 0 }
  });
}

export async function ingredientUsageReport(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 30), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [byType, byItem, byDate] = await Promise.all([
    IngredientUsage.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: "$type", count: { $sum: 1 }, totalQuantity: { $sum: "$quantityUsed" } } },
      { $sort: { _id: 1 } }
    ]),
    IngredientUsage.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: "$inventory", count: { $sum: 1 }, totalQuantity: { $sum: "$quantityUsed" } } },
      { $sort: { totalQuantity: -1 } },
      { $limit: 50 },
      { $lookup: { from: "inventories", localField: "_id", foreignField: "_id", as: "item" } },
      { $unwind: { path: "$item", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: "$item.name", category: "$item.category", unit: "$item.unit", costPerUnit: "$item.costPerUnit", count: 1, totalQuantity: 1 } }
    ]),
    IngredientUsage.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, totalQuantity: { $sum: "$quantityUsed" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ])
  ]);
  apiOk(res, { byType, byItem: byItem, byDate, total: byItem.reduce((s, i) => s + i.count, 0) });
}

export async function reservationAnalytics(_req, res) {
  const days = Math.min(Math.max(Number(_req.query.days || 30), 1), 365);
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [popularSlots, noShowRate] = await Promise.all([
    Reservation.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: "$reservationTime", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]),
    Reservation.aggregate([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: null, total: { $sum: 1 }, noShows: { $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] } } } }
    ])
  ]);
  apiOk(res, {
    popularTimeSlots: popularSlots,
    noShowRate: noShowRate[0] ? Math.round((noShowRate[0].noShows / noShowRate[0].total) * 100) / 100 : 0,
    totalReservations: noShowRate[0]?.total || 0,
    noShows: noShowRate[0]?.noShows || 0
  });
}

export async function listPayroll(req, res) {
  const { page, limit } = pickPagination(req);
  const query = {};
  if (req.query.staffId) query.staff = req.query.staffId;
  if (req.query.status) query.status = req.query.status;
  const [items, total] = await Promise.all([
    Payroll.find(query).populate("staff", "name role").populate("paidBy", "name").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Payroll.countDocuments(query)
  ]);
  apiOk(res, { items, total, page, limit });
}

export async function createPayroll(req, res) {
  const staff = await Staff.findById(req.body.staffId);
  if (!staff) return res.status(404).json({ success: false, message: "Staff not found" });
  const periodStart = new Date(req.body.periodStart);
  const periodEnd = new Date(req.body.periodEnd);
  const shifts = await ShiftSchedule.find({
    staff: staff._id,
    shiftDate: { $gte: periodStart, $lte: periodEnd },
    status: "completed"
  }).lean();
  const hoursWorked = shifts.reduce((sum, s) => {
    const start = new Date(`${s.shiftDate.toISOString().slice(0, 10)}T${s.startTime}`);
    const end = new Date(`${s.shiftDate.toISOString().slice(0, 10)}T${s.endTime}`);
    return sum + Math.max(0, (end - start) / 3600000);
  }, 0);
  const overtimeHours = Math.max(0, hoursWorked - 160);
  const regularHours = hoursWorked - overtimeHours;
  const basePay = regularHours * (staff.hourlyRate || 0);
  const overtimePay = overtimeHours * (staff.hourlyRate || 0) * 1.5;
  const bonusAmount = Number(req.body.bonusAmount || 0);
  const deductionAmount = Number(req.body.deductionAmount || 0);
  const netPay = basePay + overtimePay + bonusAmount - deductionAmount;
  const payroll = await Payroll.create({
    staff: staff._id,
    periodStart,
    periodEnd,
    regularHours,
    overtimeHours,
    basePay,
    overtimePay,
    bonusAmount,
    bonusNote: req.body.bonusNote,
    deductionAmount,
    deductionNote: req.body.deductionNote,
    netPay,
    status: "draft"
  });
  await audit(req, "payroll", "create", payroll._id, { netPay, staff: staff.name });
  apiOk(res, payroll, "Payroll record created");
}

export async function updatePayroll(req, res) {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) return res.status(404).json({ success: false, message: "Payroll record not found" });
  if (payroll.status !== "draft") return res.status(409).json({ success: false, message: "Only draft payroll can be edited" });
  const allowed = ["bonusAmount", "bonusNote", "deductionAmount", "deductionNote"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) payroll[key] = req.body[key];
  }
  payroll.netPay = payroll.basePay + payroll.overtimePay + payroll.bonusAmount - payroll.deductionAmount;
  await payroll.save();
  apiOk(res, payroll, "Payroll updated");
}

export async function approvePayroll(req, res) {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) return res.status(404).json({ success: false, message: "Payroll record not found" });
  if (payroll.status !== "draft") return res.status(409).json({ success: false, message: "Payroll is not in draft status" });
  payroll.status = "approved";
  await payroll.save();
  await audit(req, "payroll", "approve", payroll._id);
  apiOk(res, payroll, "Payroll approved");
}

export async function payPayroll(req, res) {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) return res.status(404).json({ success: false, message: "Payroll record not found" });
  if (payroll.status !== "approved") return res.status(409).json({ success: false, message: "Payroll must be approved before payment" });
  payroll.status = "paid";
  payroll.paidAt = new Date();
  payroll.paidBy = req.user._id;
  payroll.paymentReference = req.body.paymentReference || "";
  await payroll.save();
  await audit(req, "payroll", "pay", payroll._id, { paymentReference: payroll.paymentReference });
  apiOk(res, payroll, "Payroll marked as paid");
}

export async function getPayrollSlip(req, res) {
  const record = await Payroll.findById(req.params.id).populate("staff", "name role email department hourlyRate");
  if (!record) return res.status(404).json({ success: false, message: "Payroll record not found" });
  const staff = record.staff;
  pipePdfToResponse(res, {
    salarySlip: true,
    staff: { name: staff.name, role: staff.role, department: staff.department, email: staff.email, hourlyRate: staff.hourlyRate },
    periodStart: record.periodStart,
    periodEnd: record.periodEnd,
    salary: {
      hoursWorked: record.regularHours + record.overtimeHours,
      overtimeHours: record.overtimeHours,
      basePay: record.basePay,
      overtimePay: record.overtimePay,
      bonuses: record.bonusNote || "None",
      bonusAmount: record.bonusAmount,
      deductions: record.deductionNote || "None",
      deductionAmount: record.deductionAmount,
      netPay: record.netPay
    }
  });
}

export async function deletePayroll(req, res) {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) return res.status(404).json({ success: false, message: "Payroll record not found" });
  if (payroll.status === "paid") return res.status(409).json({ success: false, message: "Cannot delete a paid payroll record" });
  await Payroll.deleteOne({ _id: payroll._id });
  await audit(req, "payroll", "delete", payroll._id);
  apiOk(res, null, "Payroll record deleted");
}

export async function getSalarySlip(req, res) {
  const staff = await Staff.findById(req.params.id);
  if (!staff) return res.status(404).json({ success: false, message: "Staff not found" });
  const periodStart = req.query.start || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const periodEnd = req.query.end || new Date().toISOString().slice(0, 10);
  const shifts = await ShiftSchedule.find({
    staff: staff._id,
    shiftDate: { $gte: new Date(periodStart), $lte: new Date(periodEnd) },
    status: "completed"
  }).lean();
  const hoursWorked = shifts.reduce((sum, s) => {
    const start = new Date(`${s.shiftDate.toISOString().slice(0, 10)}T${s.startTime}`);
    const end = new Date(`${s.shiftDate.toISOString().slice(0, 10)}T${s.endTime}`);
    return sum + Math.max(0, (end - start) / 3600000);
  }, 0);
  const overtimeHours = Math.max(0, hoursWorked - 160);
  const regularHours = hoursWorked - overtimeHours;
  const basePay = regularHours * (staff.hourlyRate || 0);
  const overtimePay = overtimeHours * (staff.hourlyRate || 0) * 1.5;
  const bonusAmount = Number(req.query.bonus) || 0;
  const deductionAmount = Number(req.query.deduction) || 0;
  const netPay = basePay + overtimePay + bonusAmount - deductionAmount;
  pipePdfToResponse(res, {
    salarySlip: true,
    staff: { name: staff.name, role: staff.role, department: staff.department, email: staff.email, hourlyRate: staff.hourlyRate },
    periodStart, periodEnd,
    salary: { hoursWorked, overtimeHours, basePay, overtimePay, bonuses: req.query.bonusNote || "None", bonusAmount, deductions: req.query.deductionNote || "None", deductionAmount, netPay }
  });
}

export async function assignDeliveryDriver(req, res) {
  const { driverId } = req.body;
  if (!driverId) return res.status(422).json({ success: false, message: "Driver ID is required" });
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (!["pending", "confirmed", "preparing", "ready"].includes(order.status)) {
    return res.status(409).json({ success: false, message: "Cannot assign driver to order in current status" });
  }
  const driver = await Staff.findById(driverId);
  if (!driver || driver.role !== "delivery_boy") return res.status(422).json({ success: false, message: "Driver not found or not a delivery staff" });
  order.deliveryDriver = driver._id;
  order.deliveryStatus = "assigned";
  order.deliveryStartedAt = new Date();
  order.timeline.push({ status: "driver_assigned", note: `Driver ${driver.name} assigned` });
  await order.save();
  emit(req, `notifications:${order.user}`, "notification:new", { title: "Driver Assigned", message: `${driver.name} is on the way!` });
  apiOk(res, { orderNumber: order.orderNumber, driver: { name: driver.name, phone: driver.phone }, deliveryStatus: order.deliveryStatus }, "Driver assigned");
}

export async function mergeTables(req, res) {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length < 2) {
    return res.status(422).json({ success: false, message: "Please select at least 2 tables to merge" });
  }
  const tables = await Table.find({ _id: { $in: ids }, isActive: true });
  if (tables.length !== ids.length) {
    return res.status(404).json({ success: false, message: "One or more tables not found" });
  }

  const firstCapacity = tables[0].capacity;
  const firstFloor = tables[0].floor || "";
  const firstLocation = tables[0].location || "";

  const sameCapacities = tables.every((t) => t.capacity === firstCapacity);
  const sameFloors = tables.every((t) => (t.floor || "") === firstFloor);
  const sameLocations = tables.every((t) => (t.location || "") === firstLocation);

  if (!sameCapacities || !sameFloors || !sameLocations) {
    return res.status(422).json({ success: false, message: "Cannot merge tables of different capacities or zones/floors" });
  }

  await Table.updateMany({ _id: { $in: ids } }, { mergedWith: ids[0] });

  await audit(req, "tables.merge", "tables", ids[0], null, { tableIds: ids });
  emit(req, "dining", "tables:updated", { merged: ids });
  apiOk(res, null, "Tables merged successfully");
}

export async function unmergeTable(req, res) {
  const table = await Table.findById(req.params.id);
  if (!table) return res.status(404).json({ success: false, message: "Table not found" });

  const parentId = table.mergedWith;
  if (!parentId) {
    return res.status(400).json({ success: false, message: "Table is not merged" });
  }

  const tables = await Table.find({ mergedWith: parentId });
  const ids = tables.map((t) => t._id);

  await Table.updateMany({ mergedWith: parentId }, { $unset: { mergedWith: "" } });

  await audit(req, "tables.unmerge", "tables", parentId, null, { tableIds: ids });
  emit(req, "dining", "tables:updated", { unmerged: ids });
  apiOk(res, null, "Tables unmerged successfully");
}

export async function getSystemSettings(req, res) {
  apiOk(res, restaurantConfig);
}

export async function updateSystemSettingsController(req, res) {
  const updates = req.body;
  const oldSettings = { ...restaurantConfig };
  
  await updateSystemSettings(updates);
  
  await audit(req, "settings.update", "settings", "global", oldSettings, restaurantConfig);
  apiOk(res, restaurantConfig, "System settings updated successfully");
}
