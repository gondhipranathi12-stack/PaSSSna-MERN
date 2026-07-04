import mongoose from "mongoose";
import { Table, Reservation, Payment, WaitlistEntry } from "../models.js";
import { env, restaurantConfig } from "../config.js";
import logger from "../logger.js";
import { isUsefulPhoneNumber } from "../validation.js";
import {
  customerRecordQuery, customerRecordByIdQuery, reservationSlotFields,
  isReservationSlotConflict, sendReservationSlotConflict,
  availableTablesForSlot, notifyUser, humanStatus,
  parseReservationStart, getReservationEnd
} from "../routes/helpers.js";
import { buildIcsEvent, sendCustomerMail } from "../mail.js";
import {
  apiOk, emit, makeReservationNumber, RESERVATION_HOLD_STATUSES,
  findBestTableCombination, reservationBookingWindowReason, restaurantDate
} from "../utils.js";

export async function availableTimes(req, res) {
  const slots = [];
  const date = req.query.date;
  const partySize = req.query.numberOfPeople || 2;

  if (!date) {
    for (let hour = 11; hour < 22; hour++) {
      for (const minute of ["00", "30"]) {
        slots.push(`${String(hour).padStart(2, "0")}:${minute}`);
      }
    }
    return apiOk(res, slots);
  }

  const [tables, allReservations] = await Promise.all([
    Table.find({ isActive: true }).sort({ capacity: 1, tableNumber: 1 }).lean(),
    Reservation.find({
      reservationDate: date,
      status: { $in: RESERVATION_HOLD_STATUSES }
    }).lean()
  ]);
  const allBlocked = new Map();
  for (const reservation of allReservations) {
    if (!reservation.startAt || !reservation.endAt) continue;
    for (const tn of (reservation.tableNumbers || [])) {
      if (!allBlocked.has(tn)) allBlocked.set(tn, []);
      allBlocked.get(tn).push({ startAt: reservation.startAt, endAt: reservation.endAt });
    }
  }
  function isTableBlocked(tableNumber, startAt, endAt) {
    const blocks = allBlocked.get(tableNumber);
    if (!blocks) return false;
    return blocks.some((b) => startAt < b.endAt && endAt > b.startAt);
  }

  for (let hour = 11; hour < 22; hour++) {
    for (const minute of ["00", "30"]) {
      const reservationTime = `${String(hour).padStart(2, "0")}:${minute}`;
      const startAt = parseReservationStart(date, reservationTime);
      const endAt = getReservationEnd(startAt);
      if (Number.isNaN(startAt.getTime())) continue;
      const bookingWindowReason = reservationBookingWindowReason(startAt);
      if (bookingWindowReason) continue;

      const freeTables = tables.filter((table) => !isTableBlocked(table.tableNumber, startAt, endAt));
      const selected = findBestTableCombination(freeTables, partySize, 4);
      if (selected.length > 0) slots.push(reservationTime);
    }
  }
  apiOk(res, slots);
}

export async function checkAvailability(req, res) {
  const check = await availableTablesForSlot({
    reservationDate: req.query.date || req.query.reservationDate,
    reservationTime: req.query.time || req.query.reservationTime,
    numberOfPeople: req.query.numberOfPeople || 2
  });
  apiOk(res, {
    available: check.available,
    reason: check.reason,
    tableNumbers: check.selectedTables.map((table) => table.tableNumber),
    seats: check.selectedTables.reduce((sum, table) => sum + table.capacity, 0),
    freeTableCount: check.freeTables.length
  });
}

export async function availableTables(req, res) {
  const date = req.query.date || req.query.reservationDate || restaurantDate();
  const time = req.query.time || req.query.reservationTime || "19:00";
  const numberOfPeople = Number(req.query.numberOfPeople || 2);
  const check = await availableTablesForSlot({ reservationDate: date, reservationTime: time, numberOfPeople });
  const allTables = await Table.find({ isActive: true, status: { $ne: "maintenance" } }).sort({ tableNumber: 1 }).select("tableNumber capacity").lean();
  const combo = findBestTableCombination(allTables, numberOfPeople);
  apiOk(res, {
    tables: check.freeTables,
    suggestedCombo: combo.length ? combo.map((t) => t.tableNumber) : null,
    neededSeats: numberOfPeople
  });
}

export async function createReservation(req, res) {
  if (!req.user.emailVerifiedAt) {
    return res.status(403).json({ success: false, message: "Please verify your email before making a reservation" });
  }
  const customerPhone = req.body.customerPhone || req.user.phone;
  if (!isUsefulPhoneNumber(customerPhone)) {
    return res.status(422).json({ success: false, message: "A valid phone number is required" });
  }
  const check = await availableTablesForSlot(req.body);
  if (!check.available) {
    return res.status(409).json({ success: false, message: check.reason || "No tables available for that slot" });
  }
  const status = restaurantConfig.reservation.confirmationRequired ? "pending" : "confirmed";
  const tableNumbers = check.selectedTables.map((table) => table.tableNumber);

  const depositRules = restaurantConfig.reservation;
  let depositAmount = 0;
  if (depositRules.depositEnabled && depositRules.depositAmount > 0) {
    depositAmount = depositRules.depositPerPerson
      ? depositRules.depositAmount * Number(req.body.numberOfPeople || 1)
      : depositRules.depositAmount;
  }

  let reservation;
  try {
    const created = await mongoose.connection.transaction(async (session) => {
      const r = await Reservation.create([{
        reservationNumber: makeReservationNumber(),
        user: req.user._id,
        customerName: req.body.customerName || req.user.name,
        customerEmail: req.body.customerEmail || req.user.email,
        customerPhone,
        reservationDate: req.body.reservationDate,
        reservationTime: req.body.reservationTime,
        startAt: check.startAt,
        endAt: check.endAt,
        durationMinutes: restaurantConfig.reservation.durationMinutes,
        numberOfPeople: req.body.numberOfPeople,
        specialRequests: req.body.specialRequests,
        occasionNotes: req.body.occasionNotes,
        tableNumbers,
        tables: check.selectedTables.map((table) => table._id),
        tableCount: check.selectedTables.length,
        status,
        depositAmount,
        depositPaid: false,
        ...reservationSlotFields({ tableNumbers, startAt: check.startAt, endAt: check.endAt, status })
      }], { session });
      return r[0];
    });
    reservation = created;
  } catch (error) {
    if (isReservationSlotConflict(error)) return sendReservationSlotConflict(res);
    throw error;
  }

  let paymentIntent = null;
  if (depositAmount > 0) {
    try {
      paymentIntent = await createPaymentIntent({
        order: { _id: reservation._id, orderNumber: reservation.reservationNumber, totals: { total: depositAmount } },
        provider: env.payment.provider
      });
    } catch (err) { logger.warn("deposit payment intent failed, reservation still created:", err); }
  }

  emit(req, "reservations", "reservation:new", reservation);
  await notifyUser(req, {
    user: req.user._id,
    type: "reservation",
    title: `Reservation ${reservation.reservationNumber} requested`,
    message: `Your table request for ${reservation.reservationDate} at ${reservation.reservationTime} is awaiting confirmation.`,
    actionUrl: `/customer/reservations/${reservation._id}`
  });
  const icsContent = buildIcsEvent({
    summary: `PaSSSna Reservation ${reservation.reservationNumber}`,
    description: `Reservation for ${reservation.numberOfPeople} guests at PaSSSna Restaurant.`,
    startDate: reservation.reservationDate,
    startTime: reservation.reservationTime,
    durationMinutes: restaurantConfig.reservation.durationMinutes || 120,
    location: env.restaurantConfig?.address || "",
    organizer: req.user?.name
  });
  await sendCustomerMail({
    to: reservation.customerEmail,
    subject: `PaSSSna reservation ${reservation.reservationNumber} requested`,
    title: `Reservation ${reservation.reservationNumber} requested`,
    body: `Your table request for ${reservation.reservationDate} at ${reservation.reservationTime} is awaiting confirmation.`,
    actionLabel: "View reservation",
    actionUrl: `/customer/reservations/${reservation._id}`,
    attachments: [{ filename: `reservation-${reservation.reservationNumber}.ics`, content: icsContent }]
  });
  apiOk(res, { ...reservation.toObject(), paymentIntent }, depositAmount > 0 ? "Reservation requested. Deposit payment required." : "Reservation requested");
}

export async function listReservations(req, res) {
  apiOk(res, await Reservation.find(customerRecordQuery(req.user)).sort({ startAt: -1, createdAt: -1 }));
}

export async function getReservation(req, res) {
  const reservation = await Reservation.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found" });
  apiOk(res, reservation);
}

export async function payDeposit(req, res) {
  const reservation = await Reservation.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found" });
  if (reservation.depositPaid) return apiOk(res, null, "Deposit already paid");
  if (!reservation.depositAmount || reservation.depositAmount <= 0) {
    return res.status(422).json({ success: false, message: "No deposit required" });
  }
  const paymentIntent = await createPaymentIntent({
    order: { _id: reservation._id, orderNumber: reservation.reservationNumber, totals: { total: reservation.depositAmount } },
    provider: env.payment.provider
  });
  apiOk(res, { paymentIntent, reservationId: reservation._id, depositAmount: reservation.depositAmount }, "Deposit payment initiated");
}

export async function confirmDepositPayment(req, res) {
  const { reservationId, transactionId } = req.body;
  if (!reservationId || !transactionId) {
    return res.status(422).json({ success: false, message: "reservationId and transactionId are required" });
  }
  const reservation = await Reservation.findById(reservationId);
  if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found" });
  if (reservation.depositPaid) return apiOk(res, null, "Deposit already paid");
  await Payment.create({
    reservation: reservation._id,
    transactionId,
    amount: reservation.depositAmount,
    status: "completed",
    provider: "adapter",
    paidAt: new Date()
  });
  reservation.depositPaid = true;
  await reservation.save();
  emit(req, "reservations", "reservation:updated", reservation);
  apiOk(res, null, "Deposit confirmed");
}

export async function cancelReservation(req, res) {
  const reservation = await Reservation.findOne(customerRecordByIdQuery(req.user, req.params.id));
  if (!reservation) return res.status(404).json({ success: false, message: "Reservation not found" });
  if (!["pending", "confirmed"].includes(reservation.status)) {
    return res.status(409).json({ success: false, message: "Reservation can no longer be cancelled" });
  }
  const wasDepositPaid = reservation.depositPaid;
  reservation.status = "cancelled";
  reservation.cancellationReason = req.body.reason;
  reservation.holdsTableSlots = false;
  reservation.depositPaid = false;
  await reservation.save();
  if (wasDepositPaid) {
    const payment = await Payment.findOne({ reservation: reservation._id, status: "completed" });
    if (payment) {
      payment.status = "refunded";
      await payment.save();
    }
  }
  emit(req, "reservations", "reservation:updated", reservation);
  await notifyUser(req, {
    user: req.user._id,
    type: "reservation",
    title: `Reservation ${reservation.reservationNumber} cancelled`,
    message: wasDepositPaid ? "Your reservation has been cancelled and deposit refunded." : "Your reservation cancellation has been recorded.",
    actionUrl: `/customer/reservations/${reservation._id}`
  });
  await sendCustomerMail({
    to: reservation.customerEmail,
    subject: `PaSSSna reservation ${reservation.reservationNumber} cancelled`,
    title: `Reservation ${reservation.reservationNumber} cancelled`,
    body: wasDepositPaid ? "Your reservation has been cancelled and deposit refunded. Please allow a few days for the funds to appear." : "Your reservation cancellation has been recorded. We hope to welcome you another time.",
    actionLabel: "View reservation",
    actionUrl: `/customer/reservations/${reservation._id}`
  });
  apiOk(res, reservation, "Reservation cancelled");
}

export async function joinWaitlist(req, res) {
  const { reservationDate, reservationTime, numberOfPeople } = req.body;
  if (!reservationDate || !reservationTime || !numberOfPeople) {
    return res.status(422).json({ success: false, message: "Date, time and party size are required" });
  }
  const existing = await WaitlistEntry.findOne({ user: req.user._id, reservationDate, reservationTime, status: "waiting" }).lean();
  if (existing) return apiOk(res, existing, "Already on the waitlist for this slot");
  const entry = await WaitlistEntry.create({
    user: req.user._id,
    customerName: req.body.customerName || req.user.name,
    customerEmail: req.body.customerEmail || req.user.email,
    customerPhone: req.body.customerPhone || req.user.phone,
    reservationDate, reservationTime, numberOfPeople,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
  apiOk(res, entry, "Added to waitlist");
}

export async function listWaitlist(req, res) {
  const entries = await WaitlistEntry.find({ user: req.user._id, status: "waiting" }).sort({ createdAt: -1 }).limit(20).lean();
  apiOk(res, entries);
}

export async function leaveWaitlist(req, res) {
  const entry = await WaitlistEntry.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, status: "waiting" },
    { status: "expired" },
    { new: true }
  );
  if (!entry) return res.status(404).json({ success: false, message: "Waitlist entry not found" });
  apiOk(res, entry, "Removed from waitlist");
}
