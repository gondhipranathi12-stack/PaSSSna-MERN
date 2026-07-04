import mongoose from "mongoose";
import { Table, MenuItem, DiningSession, CustomIngredient, Order } from "../models.js";
import {
  diningSessionExpiry, activeDiningSessionQuery, refreshDiningSession,
  recalculateDiningCart, orderItemFromPayload, loadDiningSessionFromBody,
  updateDiningCartLine, removeDiningCartLine, clearDiningCart, hashToken, tokenHashesMatch
} from "../routes/helpers.js";
import {
  apiOk, diningCode, emit,
  calculateTotals, makeOrderNumber, verifyAndCorrectItemPrice
} from "../utils.js";
import crypto from "crypto";
import { restaurantConfig } from "../config.js";

export async function login(req, res) {
  const tableNumber = Number(req.body.tableNumber);
  const table = await Table.findOne({ tableNumber, isActive: true }).select("+diningAccessTokenHash");
  if (!table) return res.status(404).json({ success: false, message: "Table not found" });
  if (
    !table.diningAccessTokenHash ||
    !table.diningAccessExpiresAt ||
    table.diningAccessExpiresAt <= new Date() ||
    !tokenHashesMatch(table.diningAccessTokenHash, hashToken(req.body.accessToken))
  ) {
    return res.status(403).json({ success: false, message: "Dining access link is invalid or expired. Ask a staff member for a fresh QR link." });
  }
  if (["cleaning", "maintenance"].includes(table.status)) {
    return res.status(409).json({ success: false, message: `Table ${tableNumber} is currently ${table.status}` });
  }
  let session = await DiningSession.findOne(activeDiningSessionQuery({ tableNumber }));
  if (!session) {
    await DiningSession.updateMany({ tableNumber, status: "active", expiresAt: { $lte: new Date() } }, { status: "closed", closedAt: new Date() });
    session = await DiningSession.create({ tableNumber, sessionCode: diningCode(tableNumber), expiresAt: diningSessionExpiry() });
  } else {
    refreshDiningSession(session);
    await session.save();
  }
  table.status = "occupied";
  const newToken = crypto.randomBytes(24).toString("hex");
  table.diningAccessTokenHash = hashToken(newToken);
  table.diningAccessExpiresAt = new Date(Date.now() + restaurantConfig.dining.accessTokenHours * 60 * 60 * 1000);
  await table.save();
  apiOk(res, { ...session.toObject?.() || session, diningToken: newToken }, "Dining session active");
}

export async function getSession(req, res) {
  apiOk(res, await DiningSession.findOne(activeDiningSessionQuery({ sessionCode: req.params.code })));
}

export async function cartAdd(req, res) {
  const session = await DiningSession.findOne(activeDiningSessionQuery({ sessionCode: req.body.sessionCode }));
  if (!session) {
    return res.status(404).json({ success: false, message: "Active dining session not found" });
  }
  const item = orderItemFromPayload(req.body.item);
  await verifyAndCorrectItemPrice(item, { requireCatalogItem: true });
  session.cart.push(item);
  recalculateDiningCart(session);
  refreshDiningSession(session);
  await session.save();
  emit(req, "dining", "dining:cart", session);
  apiOk(res, session);
}

export async function cartUpdate(req, res) {
  await updateDiningCartLine(req, res);
}

export async function cartPatch(req, res) {
  await updateDiningCartLine(req, res);
}

export async function cartRemove(req, res) {
  await removeDiningCartLine(req, res);
}

export async function cartDelete(req, res) {
  await removeDiningCartLine(req, res);
}

export async function cartClear(req, res) {
  await clearDiningCart(req, res);
}

export async function customMeal(req, res) {
  const selected = await CustomIngredient.find({ _id: { $in: req.body.ingredientIds || [] }, isAvailable: true });
  const rules = restaurantConfig.customMeal || {};
  const maxPerType = rules.maxPerType || {};
  const counts = {};
  for (const item of selected) {
    const type = item.type || "addon";
    counts[type] = (counts[type] || 0) + 1;
    if (maxPerType[type] && counts[type] > maxPerType[type]) {
      return res.status(422).json({ success: false, message: `Maximum ${maxPerType[type]} ${type} ingredient(s) allowed` });
    }
  }
  const price = selected.reduce((sum, item) => sum + item.price, 0);
  if (rules.minPrice && price < rules.minPrice) {
    return res.status(422).json({ success: false, message: `Custom meal must be at least ${rules.minPrice}` });
  }
  if (rules.maxPrice && price > rules.maxPrice) {
    return res.status(422).json({ success: false, message: `Custom meal cannot exceed ${rules.maxPrice}` });
  }
  apiOk(res, {
    name: "Custom Meal",
    price,
    quantity: 1,
    customIngredients: selected.map((item) => item.name),
    customMealImage: req.body.referenceImage || null,
    subtotal: price
  });
}

export async function placeOrder(req, res) {
  const session = await DiningSession.findOne(activeDiningSessionQuery({ sessionCode: req.body.sessionCode }));
  if (!session) {
    return res.status(404).json({ success: false, message: "Active dining session not found" });
  }
  const items = session.cart.map((item) => item.toObject?.() || item);
  const totals = await calculateTotals(items, null, "dine_in", { requireCatalogItems: true });
  const order = await mongoose.connection.transaction(async (txnSession) => {
    const created = await Order.create([{
      orderNumber: makeOrderNumber(),
      orderType: "dine_in",
      tableNumber: session.tableNumber,
      diningSession: session._id,
      status: "pending",
      paymentMethod: "cash",
      items,
      totals,
      customerName: `Table ${session.tableNumber}`,
      specialInstructions: req.body.specialInstructions,
      timeline: [{ status: "pending", note: "Dining order placed" }]
    }], { session: txnSession });
    session.cart = [];
    session.totalAmount = 0;
    refreshDiningSession(session);
    await session.save({ session: txnSession });
    return created[0];
  });
  emit(req, "orders", "order:new", order);
  apiOk(res, order, "Dining order placed");
}

export async function closeSession(req, res) {
  const session = await DiningSession.findOne(activeDiningSessionQuery({ sessionCode: req.body.sessionCode }));
  if (!session) return res.status(404).json({ success: false, message: "Active dining session not found" });
  const unpaidOrder = await Order.findOne({
    diningSession: session._id,
    status: { $nin: ["cancelled"] },
    paymentStatus: { $ne: "paid" }
  });
  if (unpaidOrder) {
    session.status = "payment_pending";
    await session.save();
    return res.status(409).json({
      success: false,
      message: "Dining session has unpaid orders",
      data: { orderId: unpaidOrder._id, orderNumber: unpaidOrder.orderNumber }
    });
  }
  session.status = "closed";
  session.closedAt = new Date();
  await session.save();
  await Table.updateOne({ tableNumber: session.tableNumber }, { status: "cleaning" });
  emit(req, "dining", "dining:closed", session);
  apiOk(res, session, "Dining session closed");
}

export async function updates(_req, res) {
  apiOk(res, { timestamp: new Date(), menuUpdated: false, stockUpdated: false });
}
