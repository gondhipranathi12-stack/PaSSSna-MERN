import { CronJob } from "cron";
import { env, restaurantConfig } from "./config.js";
import { sendAdminMail, sendCustomerMail } from "./mail.js";
import logger from "./logger.js";
import { AuditLog, DiningSession, Inventory, Notification, Order, Promotion, Report, Reservation, Staff, Table, User } from "./models.js";
import { makeReportNumber, restaurantDate, restaurantDayBounds } from "./utils.js";

const DAY_MS = 24 * 60 * 60 * 1000;

export function inventoryStatusFor(quantity, minimumQuantity) {
  if (Number(quantity) <= 0) return "out_of_stock";
  if (Number(quantity) <= Number(minimumQuantity)) return "low_stock";
  return "in_stock";
}

export function terminalReservationArchiveQuery(now = new Date(), archiveAfterDays = restaurantConfig.reservation.archiveAfterDays) {
  const cutoff = new Date(now.getTime() - Number(archiveAfterDays || 180) * DAY_MS);
  return {
    archivedAt: null,
    status: { $in: ["completed", "cancelled", "rejected", "no_show"] },
    $or: [
      { endAt: { $lte: cutoff } },
      { endAt: { $exists: false }, updatedAt: { $lte: cutoff } }
    ]
  };
}

export function birthdayCustomerQueryForDate(date = restaurantDate()) {
  const year = Number(date.slice(0, 4));
  const monthDay = date.slice(5);
  return {
    role: "customer",
    isActive: { $ne: false },
    dateOfBirth: { $regex: `^\\d{4}-${monthDay}$` },
    $or: [
      { birthdayLastSentYear: { $exists: false } },
      { birthdayLastSentYear: { $ne: year } }
    ]
  };
}

function restaurantWeekday(now) {
  return new Intl.DateTimeFormat("en-US", { timeZone: restaurantConfig.timeZone, weekday: "short" }).format(now);
}

function previousMonthStartDate(date) {
  const monthStart = new Date(`${date.slice(0, 7)}-01T00:00:00.000Z`);
  monthStart.setUTCMonth(monthStart.getUTCMonth() - 1);
  return monthStart.toISOString().slice(0, 10);
}

export function previousRestaurantDate(now = new Date()) {
  const currentDate = restaurantDate(now);
  const currentDayStart = restaurantDayBounds(currentDate).start;
  return restaurantDate(new Date(currentDayStart.getTime() - 1));
}

function scheduledReportPeriod(type, now) {
  const date = restaurantDate(now);
  if (type === "weekly") {
    if (restaurantWeekday(now) !== "Mon") return null;
    const periodEnd = restaurantDayBounds(date).start;
    return {
      key: `${date}:previous-week`,
      periodStart: new Date(periodEnd.getTime() - 7 * DAY_MS),
      periodEnd,
      label: "Weekly report"
    };
  }
  if (type === "monthly") {
    if (!date.endsWith("-01")) return null;
    const periodEnd = restaurantDayBounds(date).start;
    const periodStart = restaurantDayBounds(previousMonthStartDate(date)).start;
    return {
      key: `${date.slice(0, 7)}:previous-month`,
      periodStart,
      periodEnd,
      label: "Monthly report"
    };
  }
  return null;
}

async function reportRecipients() {
  return User.find({ role: { $in: ["admin", "staff"] }, isActive: { $ne: false } }).select("_id email");
}

async function buildOperationsSummary({ now, periodStart, periodEnd, source, scheduledDate, scheduledType, scheduledKey }) {
  const orderMatch = { createdAt: { $gte: periodStart, $lt: periodEnd }, status: { $ne: "cancelled" } };
  const paidOrderMatch = { ...orderMatch, paymentStatus: "paid" };
  const reservationMatch = {
    status: { $ne: "cancelled" },
    $or: [
      { startAt: { $gte: periodStart, $lt: periodEnd } },
      { startAt: { $exists: false }, createdAt: { $gte: periodStart, $lt: periodEnd } }
    ]
  };
  const [orderSummary, orderTypes, topItems, reservations, lowStock, staffCount] = await Promise.all([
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
    Inventory.find({ isActive: true, $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] } }).sort({ currentQuantity: 1 }).limit(10).lean(),
    Staff.countDocuments({ status: "active" })
  ]);

  return {
    generatedAt: now,
    source,
    scheduledDate,
    scheduledType,
    scheduledKey,
    sales: orderSummary[0] || { orders: 0, revenue: 0, discounts: 0, tax: 0, service: 0 },
    reservations,
    lowStockCount: lowStock.length,
    lowStock,
    activeStaff: staffCount,
    orderTypes,
    topItems
  };
}

async function notifyAdminRecipients({ recipients, subject, title, message, actionLabel = "Open reports", actionUrl = "/admin/reports", priority = "medium" }) {
  let emails = 0;
  if (recipients.length) {
    await Notification.insertMany(recipients.map((recipient) => ({
      user: recipient._id,
      title,
      message,
      type: "system",
      priority,
      actionUrl
    })));
    emails = (await Promise.allSettled(recipients.map((recipient) =>
      sendAdminMail({ to: recipient.email, subject, title, body: message, actionLabel, actionUrl })
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
  }
  return { notifications: recipients.length, emails };
}

async function createDailyReportIfNeeded(now) {
  const date = restaurantDate(now);
  const existing = await Report.findOne({
    type: "daily",
    "summary.source": "scheduled-housekeeping",
    "summary.scheduledDate": date
  }).select("_id");
  if (existing) return { reports: 0, notifications: 0, emails: 0 };

  const { start, endExclusive } = restaurantDayBounds(date);
  const [admin, recipients, summary] = await Promise.all([
    User.findOne({ role: "admin", isActive: { $ne: false } }).select("_id"),
    reportRecipients(),
    buildOperationsSummary({
      now,
      periodStart: start,
      periodEnd: endExclusive,
      source: "scheduled-housekeeping",
      scheduledDate: date,
      scheduledType: "daily",
      scheduledKey: date
    })
  ]);

  await Report.create({
    reportNumber: makeReportNumber("DA"),
    type: "daily",
    generatedBy: admin?._id,
    periodStart: start,
    periodEnd: endExclusive,
    summary
  });
  const message = `${summary.sales.orders || 0} orders, LKR ${Number(summary.sales.revenue || 0).toLocaleString("en-LK")} revenue, ${summary.reservations} reservations, and ${summary.lowStockCount} low-stock items were recorded today.`;
  const alertSummary = await notifyAdminRecipients({
    recipients,
    subject: `PaSSSna daily report ${date}`,
    title: `Daily report ${date}`,
    message
  });
  return {
    reports: 1,
    notifications: alertSummary.notifications,
    emails: alertSummary.emails
  };
}

async function createPeriodReportIfNeeded(type, now) {
  const period = scheduledReportPeriod(type, now);
  if (!period) return { reports: 0, notifications: 0, emails: 0 };

  const existing = await Report.findOne({
    type,
    "summary.source": "scheduled-housekeeping",
    "summary.scheduledKey": period.key
  }).select("_id");
  if (existing) return { reports: 0, notifications: 0, emails: 0 };

  const [admin, recipients, summary] = await Promise.all([
    User.findOne({ role: "admin", isActive: { $ne: false } }).select("_id"),
    reportRecipients(),
    buildOperationsSummary({
      now,
      periodStart: period.periodStart,
      periodEnd: period.periodEnd,
      source: "scheduled-housekeeping",
      scheduledDate: restaurantDate(now),
      scheduledType: type,
      scheduledKey: period.key
    })
  ]);
  await Report.create({
    reportNumber: makeReportNumber(type === "weekly" ? "WK" : "MO"),
    type,
    generatedBy: admin?._id,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    summary
  });

  const message = `${period.label} is ready: ${summary.sales.orders || 0} orders, LKR ${Number(summary.sales.revenue || 0).toLocaleString("en-LK")} revenue, ${summary.reservations} reservations, and ${summary.lowStockCount} low-stock items.`;
  const alertSummary = await notifyAdminRecipients({
    recipients,
    subject: `PaSSSna ${type} report ready`,
    title: `${period.label} ready`,
    message
  });
  return {
    reports: 1,
    notifications: alertSummary.notifications,
    emails: alertSummary.emails
  };
}

async function createEndOfDayFinancialSummaryIfNeeded(now) {
  const date = previousRestaurantDate(now);
  const existing = await Report.findOne({
    type: "financial",
    "summary.source": "scheduled-end-of-day",
    "summary.scheduledDate": date
  }).select("_id");
  if (existing) return { reports: 0, notifications: 0, emails: 0 };

  const { start, endExclusive } = restaurantDayBounds(date);
  const [admin, recipients, summary] = await Promise.all([
    User.findOne({ role: "admin", isActive: { $ne: false } }).select("_id"),
    reportRecipients(),
    buildOperationsSummary({
      now,
      periodStart: start,
      periodEnd: endExclusive,
      source: "scheduled-end-of-day",
      scheduledDate: date,
      scheduledType: "financial",
      scheduledKey: `end-of-day:${date}`
    })
  ]);
  summary.financial = {
    paidOrders: summary.sales.orders || 0,
    revenue: summary.sales.revenue || 0,
    discounts: summary.sales.discounts || 0,
    tax: summary.sales.tax || 0,
    service: summary.sales.service || 0,
    netBeforeCosts: (summary.sales.revenue || 0) - (summary.sales.discounts || 0)
  };

  await Report.create({
    reportNumber: makeReportNumber("FN"),
    type: "financial",
    generatedBy: admin?._id,
    periodStart: start,
    periodEnd: endExclusive,
    summary
  });
  const message = `End-of-day financial summary for ${date}: ${summary.financial.paidOrders} paid order${summary.financial.paidOrders === 1 ? "" : "s"}, LKR ${Number(summary.financial.revenue || 0).toLocaleString("en-LK")} revenue, LKR ${Number(summary.financial.discounts || 0).toLocaleString("en-LK")} discounts.`;
  const alertSummary = await notifyAdminRecipients({
    recipients,
    subject: `PaSSSna end-of-day financial summary ${date}`,
    title: `End-of-day financial summary ${date}`,
    message,
    actionLabel: "Open financial reports",
    actionUrl: "/admin/reports?type=financial"
  });
  return {
    reports: 1,
    notifications: alertSummary.notifications,
    emails: alertSummary.emails
  };
}

async function createLowStockNotifications(now) {
  const lowStockItems = await Inventory.find({
    isActive: true,
    $expr: { $lte: ["$currentQuantity", "$minimumQuantity"] }
  }).sort({ currentQuantity: 1 }).limit(20).lean();
  if (!lowStockItems.length) return { notifications: 0, emails: 0 };

  const { start } = restaurantDayBounds(restaurantDate(now));
  const recipients = await User.find({ role: { $in: ["admin", "staff"] }, isActive: { $ne: false } }).select("_id email");
  if (!recipients.length) return { notifications: 0, emails: 0 };

  let emails = 0;
  const names = lowStockItems.slice(0, 5).map((item) => item.name).join(", ");
  const title = "Low stock inventory alert";
  const actionUrl = "/admin/inventory?lowStock=1";
  const message = `${lowStockItems.length} inventory item${lowStockItems.length === 1 ? "" : "s"} need attention: ${names}${lowStockItems.length > 5 ? "..." : ""}`;

  const existingNotifications = await Notification.find({
    user: { $in: recipients.map((r) => r._id) },
    type: "inventory",
    actionUrl,
    createdAt: { $gte: start }
  }).select("user").lean();
  const existingUserIds = new Set(existingNotifications.map((n) => String(n.user)));
  const newRecipients = recipients.filter((r) => !existingUserIds.has(String(r._id)));

  if (newRecipients.length) {
    await Notification.insertMany(newRecipients.map((recipient) => ({
      user: recipient._id,
      title,
      message,
      type: "inventory",
      priority: "high",
      actionUrl
    })));
    emails = (await Promise.allSettled(newRecipients.map((recipient) =>
      sendAdminMail({ to: recipient.email, subject: "PaSSSna low stock inventory alert", title, body: message, actionLabel: "Review inventory", actionUrl })
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
  }
  return { notifications: newRecipients.length, emails };
}

async function createReservationReminders(now) {
  const date = restaurantDate(now);
  const { start } = restaurantDayBounds(date);
  const reservations = await Reservation.find({
    reservationDate: date,
    status: "confirmed",
    $or: [{ startAt: { $gte: now } }, { startAt: { $exists: false } }]
  }).select("_id user customerEmail customerName reservationNumber reservationDate reservationTime numberOfPeople tableNumbers").lean();
  if (!reservations.length) return { notifications: 0, emails: 0 };

  let emails = 0;
  const eligibleReservations = reservations.filter((r) => r.user || r.customerEmail);
  if (!eligibleReservations.length) return { notifications: 0, emails: 0 };

  const existingNotifications = await Notification.find({
    type: "reservation",
    actionUrl: { $in: eligibleReservations.map((r) => `/customer/reservations/${r._id}`) },
    title: "Reservation reminder",
    createdAt: { $gte: start }
  }).select("actionUrl").lean();
  const existingUrls = new Set(existingNotifications.map((n) => String(n.actionUrl)));
  const newReservations = eligibleReservations.filter((r) => !existingUrls.has(`/customer/reservations/${r._id}`));

  if (newReservations.length) {
    const notificationDocs = newReservations.map((reservation) => {
      const tableText = reservation.tableNumbers?.length ? ` Table ${reservation.tableNumbers.join(", ")} is assigned.` : "";
      const message = `${reservation.customerName || "Guest"}, your PaSSSna reservation ${reservation.reservationNumber} is today at ${reservation.reservationTime} for ${reservation.numberOfPeople} guest${reservation.numberOfPeople === 1 ? "" : "s"}.${tableText}`;
      return {
        user: reservation.user || undefined,
        title: "Reservation reminder",
        message,
        type: "reservation",
        priority: "medium",
        channel: reservation.customerEmail ? "all" : "in_app",
        actionUrl: `/customer/reservations/${reservation._id}`,
        readAt: reservation.user ? undefined : now
      };
    });
    await Notification.insertMany(notificationDocs);
    emails = (await Promise.allSettled(newReservations.map((reservation) =>
      reservation.customerEmail ? sendCustomerMail({
        to: reservation.customerEmail,
        subject: `PaSSSna reservation reminder ${reservation.reservationNumber}`,
        title: `Reservation today at ${reservation.reservationTime}`,
        body: notificationDocs.find((n) => n.actionUrl === `/customer/reservations/${reservation._id}`)?.message || "",
        actionLabel: "View reservation",
        actionUrl: `/customer/reservations/${reservation._id}`
      }) : Promise.resolve(false)
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
  }
  return { notifications: newReservations.length, emails };
}

async function createBirthdayMessages(now) {
  const date = restaurantDate(now);
  const year = Number(date.slice(0, 4));
  const customers = await User.find(birthdayCustomerQueryForDate(date)).select("_id name email").limit(100).lean();
  if (!customers.length) return { notifications: 0, emails: 0 };

  let emails = 0;
  const actionUrl = "/menu";
  const title = "Happy birthday from PaSSSna";
  if (customers.length) {
    const notificationDocs = customers.map((customer) => ({
      user: customer._id,
      title,
      message: `Happy birthday, ${customer.name || "friend"}! We hope your day tastes special. Show this message to the team if you are celebrating with us today.`,
      type: "promotion",
      priority: "medium",
      channel: "all",
      actionUrl
    }));
    await Notification.insertMany(notificationDocs);
    emails = (await Promise.allSettled(customers.map((customer) =>
      sendCustomerMail({
        to: customer.email,
        subject: "Happy birthday from PaSSSna",
        title,
        body: notificationDocs.find((n) => String(n.user) === String(customer._id))?.message || "",
        actionLabel: "Browse the menu",
        actionUrl
      })
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
    await User.updateMany(
      { _id: { $in: customers.map((c) => c._id) } },
      { $set: { birthdayLastSentYear: year } }
    );
  }
  return { notifications: customers.length, emails };
}

async function createInventoryExpiryAlerts(now) {
  const thresholdMs = env.jobs.inventoryExpiryAlertDays * 24 * 60 * 60 * 1000;
  const expiryWindowEnd = new Date(now.getTime() + thresholdMs);
  const expired = await Inventory.find({
    isActive: true,
    expiryDate: { $ne: null, $lte: expiryWindowEnd, $gte: now }
  }).select("name category expiryDate currentQuantity unit").lean();
  if (!expired.length) return { notifications: 0, emails: 0 };

  const { start } = restaurantDayBounds(restaurantDate(now));
  const recipients = await reportRecipients();
  let emails = 0;
  const actionUrl = "/admin/inventory";
  const title = "Inventory items expiring soon";
  const message = `${expired.length} item${expired.length === 1 ? "" : "s"} expiring within ${env.jobs.inventoryExpiryAlertDays} days: ${expired.map((item) => `${item.name} (${item.expiryDate.toLocaleDateString()})`).join(", ")}`;

  const existingNotifications = await Notification.find({
    user: { $in: recipients.map((r) => r._id) },
    type: "inventory",
    actionUrl,
    createdAt: { $gte: start }
  }).select("user").lean();
  const existingUserIds = new Set(existingNotifications.map((n) => String(n.user)));
  const newRecipients = recipients.filter((r) => !existingUserIds.has(String(r._id)));

  if (newRecipients.length) {
    await Notification.insertMany(newRecipients.map((r) => ({
      user: r._id,
      title,
      message,
      type: "inventory",
      priority: "medium",
      actionUrl
    })));
    emails = (await Promise.allSettled(newRecipients.map((r) =>
      sendAdminMail({ to: r.email, subject: "PaSSSna inventory expiring soon", title, body: message, actionLabel: "View inventory", actionUrl })
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
  }
  return { notifications: newRecipients.length, emails };
}

async function createStaleOrderNotifications(now) {
  const cutoff = new Date(now.getTime() - 90 * 60 * 1000);
  const staleOrders = await Order.find({
    status: { $in: ["pending", "confirmed", "preparing"] },
    createdAt: { $lte: cutoff }
  }).sort({ createdAt: 1 }).limit(20).select("orderNumber status orderType createdAt").lean();
  if (!staleOrders.length) return { notifications: 0, emails: 0 };

  const { start } = restaurantDayBounds(restaurantDate(now));
  const recipients = await reportRecipients();
  let emails = 0;
  const actionUrl = "/admin/orders?attention=1";
  const title = "Orders need attention";
  const message = `${staleOrders.length} active order${staleOrders.length === 1 ? "" : "s"} have been waiting more than 90 minutes. Oldest: ${staleOrders[0].orderNumber} (${staleOrders[0].status.replaceAll("_", " ")}).`;

  const existingNotifications = await Notification.find({
    user: { $in: recipients.map((r) => r._id) },
    type: "order",
    actionUrl,
    createdAt: { $gte: start }
  }).select("user").lean();
  const existingUserIds = new Set(existingNotifications.map((n) => String(n.user)));
  const newRecipients = recipients.filter((r) => !existingUserIds.has(String(r._id)));

  if (newRecipients.length) {
    await Notification.insertMany(newRecipients.map((recipient) => ({
      user: recipient._id,
      title,
      message,
      type: "order",
      priority: "high",
      actionUrl
    })));
    emails = (await Promise.allSettled(newRecipients.map((recipient) =>
      sendAdminMail({ to: recipient.email, subject: "PaSSSna orders need attention", title, body: message, actionLabel: "Review orders", actionUrl })
    ))).filter((result) => result.status === "fulfilled" && result.value).length;
  }
  return { notifications: newRecipients.length, emails };
}

export async function runHousekeeping({ now = new Date() } = {}) {
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const inventoryItems = await Inventory.find({ isActive: true }).select("_id currentQuantity minimumQuantity status");
  const inventoryUpdates = inventoryItems.filter((item) => item.status !== inventoryStatusFor(item.currentQuantity, item.minimumQuantity));

  await Promise.all(inventoryUpdates.map((item) => Inventory.updateOne(
    { _id: item._id },
    { $set: { status: inventoryStatusFor(item.currentQuantity, item.minimumQuantity) } }
  )));

  const promotions = await Promotion.updateMany(
    { isActive: true, endDate: { $lt: now } },
    { $set: { isActive: false } }
  );

  const expiredSessions = await DiningSession.find({ status: "active", expiresAt: { $lte: now } }).select("_id tableNumber");
  if (expiredSessions.length) {
    await DiningSession.updateMany(
      { _id: { $in: expiredSessions.map((session) => session._id) } },
      { $set: { status: "closed", closedAt: now } }
    );
    await Table.updateMany(
      { tableNumber: { $in: expiredSessions.map((session) => session.tableNumber) }, status: "occupied" },
      { $set: { status: "available" } }
    );
  }

  const reservationHolds = await Reservation.updateMany(
    { holdsTableSlots: true, endAt: { $lt: now } },
    { $set: { holdsTableSlots: false, tableSlotKeys: [] } }
  );
  const archivedReservations = await Reservation.updateMany(
    terminalReservationArchiveQuery(now),
    { $set: { archivedAt: now, archiveReason: `Terminal reservation retained after ${restaurantConfig.reservation.archiveAfterDays} days` } }
  );
  const notifications = await Notification.deleteMany({ readAt: { $ne: null, $lt: thirtyDaysAgo } });
  const auditCutoff = new Date(now.getTime() - env.jobs.auditRetentionDays * DAY_MS);
  const deletedAuditLogs = await AuditLog.deleteMany({ createdAt: { $lt: auditCutoff } });
  const expiredBankTransfers = await Order.updateMany(
    { paymentMethod: "bank_transfer", paymentStatus: "pending", "bankTransfer.expiresAt": { $lte: now } },
    { $set: { status: "cancelled", cancellationReason: "Bank transfer payment expired" } }
  );
  const [lowStockSummary, dailyReportSummary, endOfDayFinancialSummary, weeklyReportSummary, monthlyReportSummary, reservationReminderSummary, birthdaySummary, staleOrderSummary, expiryAlertSummary] = await Promise.all([
    createLowStockNotifications(now),
    createDailyReportIfNeeded(now),
    createEndOfDayFinancialSummaryIfNeeded(now),
    createPeriodReportIfNeeded("weekly", now),
    createPeriodReportIfNeeded("monthly", now),
    createReservationReminders(now),
    createBirthdayMessages(now),
    createStaleOrderNotifications(now),
    createInventoryExpiryAlerts(now)
  ]);

  return {
    inventoryUpdates: inventoryUpdates.length,
    lowStockNotifications: lowStockSummary.notifications,
    lowStockEmails: lowStockSummary.emails,
    expiredPromotions: promotions.modifiedCount,
    expiredDiningSessions: expiredSessions.length,
    releasedReservationHolds: reservationHolds.modifiedCount,
    archivedReservations: archivedReservations.modifiedCount,
    deletedReadNotifications: notifications.deletedCount,
    deletedAuditLogs: deletedAuditLogs.deletedCount,
    scheduledDailyReports: dailyReportSummary.reports,
    scheduledDailyReportNotifications: dailyReportSummary.notifications,
    scheduledDailyReportEmails: dailyReportSummary.emails,
    scheduledEndOfDayFinancialReports: endOfDayFinancialSummary.reports,
    scheduledEndOfDayFinancialNotifications: endOfDayFinancialSummary.notifications,
    scheduledEndOfDayFinancialEmails: endOfDayFinancialSummary.emails,
    scheduledWeeklyReports: weeklyReportSummary.reports,
    scheduledWeeklyReportNotifications: weeklyReportSummary.notifications,
    scheduledWeeklyReportEmails: weeklyReportSummary.emails,
    scheduledMonthlyReports: monthlyReportSummary.reports,
    scheduledMonthlyReportNotifications: monthlyReportSummary.notifications,
    scheduledMonthlyReportEmails: monthlyReportSummary.emails,
    reservationReminders: reservationReminderSummary.notifications,
    reservationReminderEmails: reservationReminderSummary.emails,
    birthdayMessages: birthdaySummary.notifications,
    birthdayEmails: birthdaySummary.emails,
    staleOrderNotifications: staleOrderSummary.notifications,
    staleOrderEmails: staleOrderSummary.emails,
    inventoryExpiryNotifications: expiryAlertSummary.notifications,
    inventoryExpiryEmails: expiryAlertSummary.emails,
    expiredBankTransfers: expiredBankTransfers.modifiedCount
  };
}

export function startHousekeepingJobs() {
  if (!env.jobs.enabled) return null;
  const run = () => runHousekeeping().then((summary) => {
    if (Object.values(summary).some(Boolean)) logger.info(summary, "housekeeping complete");
  }).catch((error) => console.error("Housekeeping failed", error));

  run();
  const pattern = `*/${env.jobs.intervalMinutes} * * * *`;
  const job = new CronJob(pattern, run, null, true, env.restaurantConfig?.timeZone || "Asia/Colombo");
  return job;
}
