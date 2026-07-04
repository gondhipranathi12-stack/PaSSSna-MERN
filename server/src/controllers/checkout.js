import mongoose from "mongoose";
import { Order, Payment, Promotion, LoyaltyRedemption, Reservation, User } from "../models.js";
import { env, restaurantConfig } from "../config.js";
import { isUsefulPhoneNumber } from "../validation.js";
import {
  orderItemFromPayload, normalizePaymentMethod, loyaltyPointsForOrder,
  notifyUser, humanStatus, availableTablesForSlot, reservationSlotFields,
  isReservationSlotConflict
} from "../routes/helpers.js";
import { createPaymentIntent } from "../integrations.js";
import { sendCustomerMail } from "../mail.js";
import logger from "../logger.js";
import {
  apiOk, calculateTotals, makeOrderNumber, makeReservationNumber,
  restaurantDate, emit
} from "../utils.js";

export async function placeOrder(req, res) {
  const isGuest = !req.user;
  if (!isGuest && !req.user.emailVerifiedAt) {
    return res.status(403).json({ success: false, message: "Please verify your email before placing an order" });
  }
  if (isGuest && !req.body.customerEmail) {
    return res.status(422).json({ success: false, message: "Email is required for guest checkout" });
  }
  if (isGuest && !req.body.customerName) {
    return res.status(422).json({ success: false, message: "Name is required for guest checkout" });
  }
  const items = (req.body.items || []).map(orderItemFromPayload);
  if (!items.length) {
    return res.status(422).json({ success: false, message: "Cart items are required" });
  }
  const paymentMethod = normalizePaymentMethod(req.body.paymentMethod);
  const allowedPaymentMethods = req.body.orderType === "delivery"
    ? ["cash_on_delivery", "bank_transfer"]
    : ["cash", "bank_transfer"];
  if (!allowedPaymentMethods.includes(paymentMethod)) {
    return res.status(422).json({ success: false, message: `Payment method is not available for ${req.body.orderType.replaceAll("_", " ")} orders` });
  }
  if (paymentMethod === "bank_transfer" && !req.body.bankReceiptUrl) {
    return res.status(422).json({ success: false, message: "Bank transfer receipt is required" });
  }
  const customerPhone = req.body.customerPhone || req.user?.phone;
  if (!isUsefulPhoneNumber(customerPhone)) {
    return res.status(422).json({ success: false, message: "A valid phone number is required" });
  }
  const totals = await calculateTotals(items, req.body.promoCode, req.body.orderType, { userId: req.user?._id, requireCatalogItems: true, requireValidPromotion: !isGuest });
  const result = await mongoose.connection.transaction(async (session) => {
    let linkedReservation = null;
    if (!isGuest && req.body.orderType === "dine_in" && req.body.linkReservation) {
      const reservationBody = {
        reservationDate: req.body.reservationDate || restaurantDate(new Date(Date.now() + 86400000)),
        reservationTime: req.body.reservationTime || "19:00",
        numberOfPeople: req.body.numberOfPeople || 2
      };
      const check = await availableTablesForSlot(reservationBody);
      if (!check.available) {
        const err = new Error(check.reason || "No tables available for that dine-in reservation");
        err.status = 409;
        throw err;
      }
      const tableNumbers = check.selectedTables.map((table) => table.tableNumber);
      try {
        linkedReservation = await Reservation.create([{
          reservationNumber: makeReservationNumber(),
          user: req.user._id,
          customerName: req.body.customerName || req.user.name,
          customerEmail: req.body.customerEmail || req.user.email,
          customerPhone,
          reservationDate: reservationBody.reservationDate,
          reservationTime: reservationBody.reservationTime,
          startAt: check.startAt,
          endAt: check.endAt,
          durationMinutes: restaurantConfig.reservation.durationMinutes,
          numberOfPeople: Number(reservationBody.numberOfPeople || 2),
          specialRequests: req.body.specialInstructions,
          tableNumbers,
          tables: check.selectedTables.map((table) => table._id),
          tableCount: check.selectedTables.length,
          status: "pending",
          ...reservationSlotFields({ tableNumbers, startAt: check.startAt, endAt: check.endAt, status: "pending" })
        }], { session });
        linkedReservation = linkedReservation[0];
      } catch (error) {
        if (isReservationSlotConflict(error)) {
          const err = new Error("Selected time slot has been taken");
          err.status = 409;
          throw err;
        }
        throw error;
      }
    }
    const order = await Order.create([{
      orderNumber: makeOrderNumber(),
      user: req.user?._id,
      orderType: req.body.orderType || "delivery",
      status: paymentMethod === "online" ? "pending" : "confirmed",
      paymentMethod,
      paymentStatus: "pending",
      reservation: linkedReservation?._id,
      reservationNumber: linkedReservation?.reservationNumber,
      tableNumber: linkedReservation?.tableNumbers?.[0],
      bankTransfer: paymentMethod === "bank_transfer" ? {
        ...restaurantConfig.bankTransfer,
        reference: req.body.bankReference,
        receipt: req.body.bankReceiptUrl ? { url: req.body.bankReceiptUrl, publicId: req.body.bankReceiptPublicId, alt: "Bank transfer receipt" } : undefined,
        uploadedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      } : undefined,
      items,
      totals,
      promoCode: req.body.promoCode,
      appliedPromotion: totals.appliedPromotionId,
      freeItemId: totals.freeItemId,
      freeItemQty: totals.freeItemQty,
      appliedLoyaltyRedemption: totals.appliedLoyaltyRedemptionId,
      deliveryAddress: req.body.deliveryAddress || req.user?.address,
      customerName: req.body.customerName || req.user?.name,
      customerPhone,
      customerEmail: req.body.customerEmail || req.user.email,
      specialInstructions: req.body.specialInstructions,
      estimatedPreparationTime: restaurantConfig.order.preparationTimeDefault,
      estimatedDeliveryTime: new Date(Date.now() + restaurantConfig.order.deliveryTimeDefault * 60000),
      scheduledFor: req.body.scheduledFor,
      loyaltyPointsEarned: loyaltyPointsForOrder({ totals }),
      timeline: [{ status: "pending", note: "Order placed" }]
    }], { session });
    const payment = await Payment.create([{
      order: order[0]._id,
      transactionId: `TXN-${order[0].orderNumber}`,
      paymentMethod: order[0].paymentMethod,
      amount: totals.total,
      status: order[0].paymentStatus === "paid" ? "completed" : "pending",
      provider: paymentMethod === "online" ? env.payment.provider : "local"
    }], { session });
    if (totals.appliedPromotionId) {
      const promotionUpdate = await Promotion.updateOne(
        {
          _id: totals.appliedPromotionId,
          $or: [
            { maximumUses: { $exists: false } },
            { maximumUses: null },
            { maximumUses: 0 },
            { $expr: { $lt: ["$timesUsed", "$maximumUses"] } }
          ]
        },
        { $inc: { timesUsed: 1 } },
        { session }
      );
      if (!promotionUpdate.modifiedCount) {
        const err = new Error("Promo code usage limit reached");
        err.status = 409;
        throw err;
      }
    }
    if (totals.appliedLoyaltyRedemptionId) {
      const redemptionUpdate = await LoyaltyRedemption.updateOne(
        { _id: totals.appliedLoyaltyRedemptionId, user: req.user._id, status: "pending" },
        { $set: { status: "used", usedAt: new Date() } },
        { session }
      );
      if (!redemptionUpdate.modifiedCount) {
        const err = new Error("Loyalty reward has already been used");
        err.status = 409;
        throw err;
      }
    }
    if (!isGuest) await User.updateOne({ _id: req.user._id }, { $set: { savedCart: [] } }, { session });
    return { order: order[0], payment: payment[0], linkedReservation };
  });
  const { order, payment, linkedReservation } = result;
  let paymentIntent = null;
  try {
    if (paymentMethod === "online") paymentIntent = await createPaymentIntent({ order });
  } catch (err) {
    logger.warn("payment intent creation failed after order committed:", err);
  }
  try { emit(req, "orders", "order:new", order); } catch (err) { logger.warn("emit order:new failed", err); }
  if (linkedReservation) { try { emit(req, "reservations", "reservation:new", linkedReservation); } catch (err) { logger.warn("emit reservation:new failed", err); } }
  if (!isGuest) {
    try {
      await notifyUser(req, {
        user: req.user._id,
        type: "order",
        priority: paymentMethod === "bank_transfer" ? "high" : "medium",
        title: `Order ${order.orderNumber} received`,
        message: paymentMethod === "bank_transfer" ? "Bank transfer receipt attached. Admin will verify it soon." : "Your order is now confirmed.",
        actionUrl: `/customer/orders/${order._id}`
      });
    } catch (err) { logger.warn("notify user failed", err); }
  }
  try {
    await sendCustomerMail({
      to: order.customerEmail,
      subject: `PaSSSna order ${order.orderNumber} received`,
      title: `Order ${order.orderNumber} received`,
      body: paymentMethod === "bank_transfer"
        ? "We received your order with the bank transfer receipt. Our team will verify the payment and keep you updated."
        : `Your ${humanStatus(order.orderType)} order is confirmed. We will update you as it moves through the kitchen.`,
      actionLabel: "View order",
      actionUrl: `/customer/orders/${order._id}`
    });
  } catch (err) { logger.warn("order confirmation email failed", err); }
  if (linkedReservation) {
    try {
      await sendCustomerMail({
        to: linkedReservation.customerEmail,
        subject: `PaSSSna reservation ${linkedReservation.reservationNumber} requested`,
        title: `Reservation ${linkedReservation.reservationNumber} requested`,
        body: `Your dine-in reservation request for ${linkedReservation.reservationDate} at ${linkedReservation.reservationTime} is awaiting confirmation.`,
        actionLabel: "View reservation",
        actionUrl: `/customer/reservations/${linkedReservation._id}`
      });
    } catch (err) { logger.warn("reservation email failed", err); }
  }
  apiOk(res, { order, paymentIntent }, "Order placed");
}
