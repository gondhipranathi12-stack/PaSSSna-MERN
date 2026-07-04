import { customAlphabet } from "nanoid";
import PDFDocument from "pdfkit";
import mongoose from "mongoose";
import { env, restaurantConfig } from "./config.js";
import { Order, Promotion, MenuItem, CustomIngredient, LoyaltyRedemption } from "./models.js";

const alphabet = customAlphabet("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ", 8);

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function cleanInternalPath(value, fallback = "/") {
  const path = String(value || "").trim();
  if (path.startsWith("/") && !path.startsWith("//")) return path.slice(0, 200);
  return fallback;
}

export function siteUrl(path = "") {
  return `${env.clientUrl.replace(/\/$/, "")}${path}`;
}

export function xmlEscape(value = "") {
  return String(value).replace(/[<>&'"]/g, (char) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[char]);
}

export function cleanExternalUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || raw === "#") return "";
  try {
    const parsed = new URL(raw);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : "";
  } catch {
    return "";
  }
}

export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  const header = buffer.subarray(0, 6).toString("ascii");
  if (header === "GIF87a" || header === "GIF89a") return "image/gif";
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export function restaurantDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: restaurantConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function timeZoneOffsetMinutes(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: restaurantConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second)
  );
  return (asUtc - date.getTime()) / 60000;
}

export function restaurantDateTime(date, time = "00:00") {
  const desired = new Date(`${date}T${time}:00.000Z`);
  const firstPass = new Date(desired.getTime() - timeZoneOffsetMinutes(desired) * 60000);
  return new Date(desired.getTime() - timeZoneOffsetMinutes(firstPass) * 60000);
}

export function restaurantDayBounds(date = restaurantDate()) {
  const day = new Date(`${date}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  const nextDate = day.toISOString().slice(0, 10);
  return {
    start: restaurantDateTime(date),
    endExclusive: restaurantDateTime(nextDate)
  };
}

export function reservationBookingWindowReason(
  startAt,
  {
    now = new Date(),
    minAdvanceHours = restaurantConfig.reservation.minAdvanceBookingHours,
    maxAdvanceDays = restaurantConfig.reservation.maxAdvanceBookingDays
  } = {}
) {
  const start = startAt instanceof Date ? startAt : new Date(startAt);
  const current = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(start.getTime()) || Number.isNaN(current.getTime())) return "Invalid reservation date/time";

  const earliest = new Date(current.getTime() + Number(minAdvanceHours || 0) * 60 * 60 * 1000);
  const latest = new Date(current.getTime() + Number(maxAdvanceDays || 0) * 24 * 60 * 60 * 1000);
  if (start < earliest) return `Reservations require at least ${minAdvanceHours} hours advance notice`;
  if (start > latest) return `Reservations can only be booked up to ${maxAdvanceDays} days ahead`;
  return null;
}

export function makeOrderNumber(prefix = "ORD") {
  const date = restaurantDate().replaceAll("-", "");
  return `${prefix}-${date}-${alphabet()}`;
}

export function makeReservationNumber() {
  const date = restaurantDate().replaceAll("-", "");
  return `RES-${date}-${alphabet()}`;
}

export function makeReportNumber(prefix = "RP") {
  const date = restaurantDate().replaceAll("-", "");
  return `${prefix}-${date}-${alphabet()}`;
}

export function diningCode(tableNumber) {
  return `T${tableNumber}-${alphabet()}`;
}

export const RESERVATION_HOLD_STATUSES = ["pending", "confirmed", "seated"];

export function reservationHoldsTableSlots(status = "pending") {
  return RESERVATION_HOLD_STATUSES.includes(String(status || "pending"));
}

export function reservationTableSlotKeys({ tableNumbers = [], startAt, endAt, intervalMinutes = 30 }) {
  const start = startAt instanceof Date ? startAt : new Date(startAt);
  const end = endAt instanceof Date ? endAt : new Date(endAt);
  const slotMs = Number(intervalMinutes || 30) * 60 * 1000;
  const normalizedTables = [...new Set(tableNumbers.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);

  if (!normalizedTables.length || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start || slotMs <= 0) {
    return [];
  }

  const firstSlot = Math.floor(start.getTime() / slotMs) * slotMs;
  const keys = [];
  for (const tableNumber of normalizedTables) {
    for (let slotStart = firstSlot; slotStart < end.getTime(); slotStart += slotMs) {
      keys.push(`${tableNumber}:${new Date(slotStart).toISOString()}`);
    }
  }
  return keys;
}

function tableCapacity(table) {
  return Number(table?.capacity || 0);
}

function tableNumber(table) {
  return Number(table?.tableNumber || 0);
}

function sortReservationTables(tables) {
  return [...tables].sort((a, b) => tableCapacity(a) - tableCapacity(b) || tableNumber(a) - tableNumber(b));
}

function bestComboOfK(tables, guests, k) {
  let best = null;

  function comboBacktrack(startIndex, current, currentCapacity) {
    if (current.length === k) {
      if (currentCapacity >= guests) {
        const unused = currentCapacity - guests;
        if (!best || unused < best.unused) {
          best = { tables: current, unused };
        }
      }
      return;
    }

    const remainingSlots = k - current.length;
    const remainingTables = tables.length - startIndex;
    if (remainingTables < remainingSlots) return;
    if (best?.unused === 0) return;

    for (let index = startIndex; index < tables.length; index += 1) {
      const table = tables[index];
      comboBacktrack(index + 1, [...current, table], currentCapacity + tableCapacity(table));
      if (best?.unused === 0) return;
    }
  }

  comboBacktrack(0, [], 0);
  return best?.tables || null;
}

export function findBestTableCombination(tables = [], guests, maxTables = 4, requiredTableNumbers = []) {
  const partySize = Number(guests || 0);
  const sorted = sortReservationTables((tables || []).filter((table) => tableCapacity(table) > 0));
  const requiredNumbers = [...new Set(requiredTableNumbers.map(Number).filter((value) => Number.isFinite(value) && value > 0))];
  const tableLimit = Math.min(Number(maxTables || 4), sorted.length);

  if (partySize <= 0 || !sorted.length || tableLimit <= 0) return [];

  const required = requiredNumbers.map((number) => sorted.find((table) => tableNumber(table) === number)).filter(Boolean);
  if (required.length !== requiredNumbers.length || required.length > tableLimit) return [];

  const requiredCapacity = required.reduce((sum, table) => sum + tableCapacity(table), 0);
  if (requiredCapacity >= partySize) return required;

  const remaining = sorted.filter((table) => !requiredNumbers.includes(tableNumber(table)));
  const remainingGuests = partySize - requiredCapacity;
  const maxAdditionalTables = tableLimit - required.length;

  for (let count = 1; count <= maxAdditionalTables; count += 1) {
    const candidate = bestComboOfK(remaining, remainingGuests, count);
    if (candidate) return [...required, ...candidate];
  }

  return [];
}

export async function validatePromotion({ promoCode, items = [], subtotal, orderType = "delivery", userId, now = new Date() }) {
  const normalized = String(promoCode || "").trim().toUpperCase();
  const subtotalValue = subtotal ?? items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  if (!normalized) return { valid: false, reason: "Promo code is required", discountAmount: 0 };

  const promotion = await Promotion.findOne({ promoCode: normalized, isActive: true });
  if (!promotion) {
    const redemption = await LoyaltyRedemption.findOne({ promoCode: normalized, status: "pending" }).populate("reward");
    if (!redemption) return { valid: false, reason: "Promo code is not active", discountAmount: 0 };
    if (!userId) return { valid: false, reason: "Sign in to use your loyalty reward", discountAmount: 0 };
    if (String(redemption.user) !== String(userId)) return { valid: false, reason: "This loyalty reward belongs to another account", discountAmount: 0 };
    if (!redemption.reward?.isActive) return { valid: false, reason: "This loyalty reward is no longer available", discountAmount: 0 };
    if (redemption.reward.type === "free_item") return { valid: false, reason: "Free-item rewards are redeemed at the restaurant counter", discountAmount: 0 };
    const discountAmount = redemption.reward.type === "discount_percent"
      ? subtotalValue * (Number(redemption.reward.value || 0) / 100)
      : Number(redemption.reward.value || 0);
    return {
      valid: true,
      reason: "Loyalty reward applied",
      promoCode: normalized,
      orderType,
      discountAmount: Math.min(discountAmount, subtotalValue),
      loyaltyRedemptionId: redemption._id
    };
  }
  if (promotion.startDate && promotion.startDate > now) return { valid: false, reason: "Promo code is not active yet", promotion, discountAmount: 0 };
  if (promotion.endDate && promotion.endDate < now) return { valid: false, reason: "Promo code has expired", promotion, discountAmount: 0 };
  if (promotion.type === "free_item") {
    if (!promotion.freeItem) return { valid: false, reason: "Free-item promotion has no item configured", promotion, discountAmount: 0 };
    return { valid: true, reason: "Free item added to your order", promotion, promoCode: normalized, orderType, discountAmount: 0, freeItemId: promotion.freeItem, freeItemQty: promotion.freeItemQuantity || 1 };
  }
  if (promotion.maximumUses && promotion.timesUsed >= promotion.maximumUses) return { valid: false, reason: "Promo code usage limit reached", promotion, discountAmount: 0 };
  if (subtotalValue < Number(promotion.minimumOrderAmount || 0)) {
    return { valid: false, reason: `Minimum order amount is ${restaurantConfig.currencySymbol}${promotion.minimumOrderAmount}`, promotion, discountAmount: 0 };
  }
  if (promotion.usesPerCustomer && userId) {
    const usedByCustomer = await Order.countDocuments({ user: userId, promoCode: normalized, status: { $ne: "cancelled" } });
    if (usedByCustomer >= promotion.usesPerCustomer) return { valid: false, reason: "Promo code customer limit reached", promotion, discountAmount: 0 };
  }
  const eligibleItems = promotionEligibleItems(promotion, items);
  if (promotion.type === "bogo") {
    const totalEligibleQty = eligibleItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    if (totalEligibleQty < 2) return { valid: false, reason: "Add at least 2 eligible items to use this BOGO offer", promotion, discountAmount: 0 };
    const cheapest = eligibleItems.reduce((min, item) => Math.min(min, Number(item.price || 0)), Infinity);
    return { valid: true, reason: "BOGO applied — cheapest item free", promotion, promoCode: normalized, orderType, discountAmount: cheapest, eligibleSubtotal: promotionEligibleSubtotal(promotion, items) };
  }
  const eligibleSubtotal = promotionEligibleSubtotal(promotion, items);
  if (eligibleSubtotal <= 0) {
    const categoryTargets = (promotion.applicableCategories || []).map((category) => String(category).toLowerCase()).filter(Boolean);
    const reason = categoryTargets.length ? "Promo code does not apply to the selected categories" : "Promo code does not apply to the selected items";
    return { valid: false, reason, promotion, discountAmount: 0 };
  }

  const discountAmount =
    promotion.type === "percentage"
      ? eligibleSubtotal * (Number(promotion.discountValue) / 100)
      : promotion.type === "fixed"
        ? Number(promotion.discountValue || 0)
        : 0;

  return {
    valid: true,
    reason: "Promo code applied",
    promotion,
    promoCode: normalized,
    orderType,
    discountAmount: Math.min(discountAmount, eligibleSubtotal),
    eligibleSubtotal
  };
}

function isEligibleItem(item, promotion) {
  const categoryTargets = (promotion.applicableCategories || []).map((c) => String(c).toLowerCase()).filter(Boolean);
  const excludedItemIds = new Set((promotion.excludedItems || []).map((item) => String(item?._id || item)));
  const categoryOk = !categoryTargets.length || categoryTargets.includes(String(item.category || "").toLowerCase());
  const itemId = String(item.menuItem?._id || item.menuItem || item.id || "");
  return categoryOk && (!itemId || !excludedItemIds.has(itemId));
}

export function promotionEligibleItems(promotion = {}, items = []) {
  return items.filter((item) => isEligibleItem(item, promotion));
}

export function promotionEligibleSubtotal(promotion = {}, items = []) {
  return promotionEligibleItems(promotion, items).reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
}

function orderValidationError(message) {
  const error = new Error(message);
  error.status = 422;
  return error;
}

export async function verifyAndCorrectItemPrice(item, { requireCatalogItem = false, dbItem } = {}) {
  if (!item) throw orderValidationError("Order item is required");
  const quantity = Number(item.quantity || 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw orderValidationError("Order item quantity must be between 1 and 50");
  }
  item.quantity = quantity;

  if (item.menuItem) {
    if (!mongoose.isValidObjectId(item.menuItem)) throw orderValidationError("Menu item is invalid");
    dbItem = dbItem || await MenuItem.findOne({ _id: item.menuItem, isAvailable: true });
    if (!dbItem) throw orderValidationError("Menu item is unavailable");
    const selectedSize = dbItem.sizes?.find((s) => s.name === item.size) || (!item.size ? dbItem.sizes?.[0] : null);
    const selectedFlavor = dbItem.flavors?.find((f) => f.name === item.flavor) || (!item.flavor ? dbItem.flavors?.[0] : null);
    if (item.size && !selectedSize) throw orderValidationError(`Selected size is unavailable for ${dbItem.name}`);
    if (item.flavor && !selectedFlavor) throw orderValidationError(`Selected flavor is unavailable for ${dbItem.name}`);
    const offerActive = dbItem.offerPrice !== undefined && dbItem.offerPrice !== null && (!dbItem.offerValidUntil || dbItem.offerValidUntil >= new Date());
    const base = Number(offerActive ? dbItem.offerPrice : dbItem.basePrice || 0);
    const computedPrice = Number(selectedSize?.price ?? (base + Number(selectedSize?.priceModifier || 0))) + Number(selectedFlavor?.price || 0);

    item.price = computedPrice;
    item.subtotal = computedPrice * quantity;
    item.size = selectedSize?.name;
    item.flavor = selectedFlavor?.name;
    item.menuItem = dbItem._id;
    item.category = dbItem.category;
    if (dbItem.name) item.name = dbItem.name;
    if (dbItem.image?.url) item.imageUrl = dbItem.image.url;
  } else if (item.name === "Custom Meal" && item.customIngredients?.length) {
    const ingredientNames = [...new Set(item.customIngredients)];
    const selected = await CustomIngredient.find({ name: { $in: ingredientNames }, isAvailable: true });
    if (selected.length !== ingredientNames.length) throw orderValidationError("One or more custom meal ingredients are unavailable");
    const computedPrice = selected.reduce((sum, ing) => sum + ing.price, 0);
    item.price = computedPrice;
    item.subtotal = computedPrice * quantity;
  } else if (requireCatalogItem) {
    throw orderValidationError("Menu item is required");
  } else {
    const price = Number(item.price ?? (item.subtotal !== undefined ? Number(item.subtotal || 0) / quantity : 0));
    if (!Number.isFinite(price) || price < 0) throw orderValidationError("Order item price is invalid");
    item.price = price;
    item.subtotal = price * quantity;
  }
}

export async function calculateTotals(items, promoCode, orderType = "delivery", options = {}) {
  const menuItemIds = items.filter((item) => item.menuItem && mongoose.isValidObjectId(item.menuItem)).map((item) => item.menuItem);
  let menuItemsById = null;
  if (menuItemIds.length) {
    const fetched = await MenuItem.find({ _id: { $in: menuItemIds }, isAvailable: true }).lean();
    menuItemsById = new Map(fetched.map((m) => [String(m._id), m]));
  }
  for (const item of items) {
    const dbItem = item.menuItem && menuItemsById ? menuItemsById.get(String(item.menuItem)) : undefined;
    await verifyAndCorrectItemPrice(item, { requireCatalogItem: options.requireCatalogItems, dbItem });
  }
  const subtotal = items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);
  const taxAmount = subtotal * (restaurantConfig.order.taxRate / 100);
  const serviceCharge = subtotal * (restaurantConfig.order.serviceChargeRate / 100);
  const qualifiesForFreeDelivery =
    orderType === "delivery" &&
    restaurantConfig.order.freeDeliveryThreshold > 0 &&
    subtotal >= restaurantConfig.order.freeDeliveryThreshold;
  const deliveryCharge = orderType === "delivery" && !qualifiesForFreeDelivery ? restaurantConfig.order.deliveryCharge : 0;
  let discountAmount = 0;
  let appliedPromotionId = null;
  let appliedLoyaltyRedemptionId = null;
  let freeItemId = null;
  let freeItemQty = 0;

  if (promoCode) {
    const validation = await validatePromotion({ promoCode, items, subtotal, orderType, userId: options.userId });
    if (!validation.valid && options.requireValidPromotion) throw orderValidationError(validation.reason);
    discountAmount = validation.valid ? validation.discountAmount : 0;
    appliedPromotionId = validation.valid ? validation.promotion?._id : null;
    appliedLoyaltyRedemptionId = validation.valid ? validation.loyaltyRedemptionId : null;
    if (validation.valid && validation.freeItemId) {
      freeItemId = validation.freeItemId;
      freeItemQty = validation.freeItemQty || 1;
    }
  }

  return {
    subtotal,
    taxAmount,
    serviceCharge,
    deliveryCharge,
    discountAmount,
    appliedPromotionId,
    appliedLoyaltyRedemptionId,
    freeItemId,
    freeItemQty,
    total: subtotal + taxAmount + serviceCharge + deliveryCharge - discountAmount
  };
}

export function apiOk(res, data = null, message = "OK") {
  return res.json({ success: true, message, data });
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

const pdfColors = {
  ink: "#161B26",
  muted: "#6B625C",
  line: "#E8DED2",
  soft: "#FFF8ED",
  red: "#D63832",
  redDark: "#641312",
  blue: "#641312",
  gold: "#F6C33D",
  goldDark: "#C78329",
  green: "#287744"
};

function pdfMoney(value = 0) {
  return `${restaurantConfig.currencySymbol}${Number(value || 0).toFixed(2)}`;
}

function asPlainObject(value) {
  return value?.toObject ? value.toObject() : value || {};
}

function pdfContentBottom(doc) {
  return doc.page.height - doc.page.margins.bottom - 52;
}

function ensurePdfSpace(doc, requiredHeight = 80) {
  if (doc.y + requiredHeight <= pdfContentBottom(doc)) return;
  doc.addPage();
}

function drawPdfHeader(doc, title, subtitle) {
  const { left, right, top } = doc.page.margins;
  const width = doc.page.width - left - right;
  doc.save();
  doc.roundedRect(left, top, width, 94, 12).fill(pdfColors.redDark);
  doc.rect(left, top + 74, width, 20).fill(pdfColors.gold);
  doc.circle(left + 40, top + 37, 22).fill("#FFF8ED");
  doc.fillColor(pdfColors.red).fontSize(21).font("Helvetica-Bold").text("P", left + 33, top + 26, { width: 14, align: "center" });
  doc.fillColor("#FFF8ED").fontSize(21).font("Helvetica-Bold").text(restaurantConfig.name, left + 74, top + 22);
  doc.fillColor("#F9DFA9").fontSize(8).font("Helvetica").text(restaurantConfig.tagline, left + 76, top + 49);
  doc.fillColor("#FFF8ED").fontSize(17).font("Helvetica-Bold").text(title, left + width - 248, top + 23, { width: 218, align: "right" });
  doc.fillColor("#F9DFA9").fontSize(8).font("Helvetica").text(subtitle || new Date().toLocaleString(), left + width - 248, top + 50, { width: 218, align: "right" });
  doc.fillColor(pdfColors.redDark).fontSize(7).font("Helvetica-Bold").text("PREMIUM RECEIPT", left + width - 130, top + 80, { width: 104, align: "right" });
  doc.restore();
  doc.y = top + 116;
}

function drawSectionLabel(doc, label) {
  ensurePdfSpace(doc, 42);
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const y = doc.y;
  doc.roundedRect(left, y, width, 22, 6).fill("#FFF4DF").strokeColor(pdfColors.line).stroke();
  doc.rect(left, y, 4, 22).fill(pdfColors.red);
  doc.fillColor(pdfColors.redDark).font("Helvetica-Bold").fontSize(10).text(label, left + 12, y + 7);
  doc.y = y + 31;
}

function drawKeyValueGrid(doc, items, columns = 2) {
  const { left, right } = doc.page.margins;
  const gap = 16;
  const colWidth = (doc.page.width - left - right - gap * (columns - 1)) / columns;
  const startY = doc.y;
  items.forEach((item, index) => {
    const x = left + (index % columns) * (colWidth + gap);
    const y = startY + Math.floor(index / columns) * 30;
    doc.fillColor(pdfColors.redDark).font("Helvetica-Bold").fontSize(8).text(item.label, x, y);
    doc.fillColor(pdfColors.ink).font("Helvetica").fontSize(9).text(item.value || "N/A", x, y + 11, { width: colWidth });
  });
  doc.y = startY + Math.ceil(items.length / columns) * 30 + 5;
}

function drawStatusProgress(doc, status = "pending") {
  const statuses = ["pending", "confirmed", "preparing", "ready", "delivered"];
  const normalized = status === "served" || status === "completed" ? "delivered" : status === "out_for_delivery" ? "ready" : status;
  const activeIndex = Math.max(statuses.indexOf(normalized), 0);
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  const startY = doc.y;
  const y = startY + 14;
  doc.strokeColor(pdfColors.line).lineWidth(3).moveTo(left + 36, y).lineTo(left + width - 36, y).stroke();
  doc.strokeColor(pdfColors.goldDark).lineWidth(3).moveTo(left + 36, y).lineTo(left + 36 + ((width - 72) * activeIndex) / (statuses.length - 1), y).stroke();
  statuses.forEach((step, index) => {
    const x = left + 36 + ((width - 72) * index) / (statuses.length - 1);
    const complete = index <= activeIndex;
    doc.circle(x, y, 10).fill(complete ? pdfColors.red : "#FFFFFF").strokeColor(complete ? pdfColors.red : pdfColors.line).stroke();
    doc.fillColor(complete ? "#FFFFFF" : pdfColors.muted).font("Helvetica-Bold").fontSize(7).text(String(index + 1), x - 3, y - 3, { width: 6, align: "center" });
    doc.fillColor(pdfColors.ink).font("Helvetica").fontSize(8).text(step.replace(/_/g, " "), x - 34, y + 16, { width: 68, align: "center" });
  });
  doc.y = startY + 52;
}

function drawRowsTable(doc, headers, rows, widths) {
  const { left, right } = doc.page.margins;
  const tableWidth = doc.page.width - left - right;
  const resolvedWidths = widths || headers.map(() => tableWidth / headers.length);
  ensurePdfSpace(doc, 70);
  let y = doc.y;
  let x = left;
  const drawHeader = () => {
    doc.roundedRect(left, y, tableWidth, 23, 6).fill(pdfColors.redDark);
    x = left;
    headers.forEach((header, index) => {
      doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8).text(header, x + 7, y + 7, { width: resolvedWidths[index] - 11 });
      x += resolvedWidths[index];
    });
    y += 22;
  };
  drawHeader();
  rows.forEach((row, rowIndex) => {
    const height = Math.max(23, ...row.map((cell, index) => doc.heightOfString(String(cell ?? ""), { width: resolvedWidths[index] - 11 }) + 11));
    if (y + height > pdfContentBottom(doc)) {
      doc.addPage();
      y = doc.page.margins.top;
      drawHeader();
    }
    doc.rect(left, y, tableWidth, height).fill(rowIndex % 2 ? "#FFFFFF" : pdfColors.soft);
    x = left;
    row.forEach((cell, index) => {
      doc.fillColor(pdfColors.ink).font("Helvetica").fontSize(8).text(String(cell ?? ""), x + 7, y + 7, { width: resolvedWidths[index] - 11 });
      x += resolvedWidths[index];
    });
    y += height;
  });
  doc.y = y + 12;
}

function drawTotalsBox(doc, totals = {}) {
  const boxWidth = 230;
  const x = doc.page.width - doc.page.margins.right - boxWidth;
  const y = doc.y;
  const rows = [
    ["Subtotal", pdfMoney(totals.subtotal)],
    ["Tax", pdfMoney(totals.taxAmount)],
    ["Service", pdfMoney(totals.serviceCharge)],
    ["Delivery", pdfMoney(totals.deliveryCharge)],
    ["Discount", `-${pdfMoney(totals.discountAmount)}`]
  ];
  doc.roundedRect(x, y, boxWidth, 110, 10).fill("#FFF4DF").strokeColor(pdfColors.gold).stroke();
  rows.forEach(([label, value], index) => {
    const rowY = y + 10 + index * 14;
    doc.fillColor(pdfColors.muted).font("Helvetica").fontSize(8).text(label, x + 16, rowY);
    doc.fillColor(pdfColors.ink).font("Helvetica-Bold").text(value, x + 112, rowY, { width: 96, align: "right" });
  });
  doc.moveTo(x + 16, y + 81).lineTo(x + boxWidth - 16, y + 81).strokeColor(pdfColors.red).stroke();
  doc.fillColor(pdfColors.red).font("Helvetica-Bold").fontSize(11).text("Grand total", x + 16, y + 90);
  doc.text(pdfMoney(totals.total), x + 112, y + 90, { width: 96, align: "right" });
  doc.y = y + 120;
}

function drawValidationBox(doc, seed) {
  const size = 76;
  const x = doc.page.margins.left;
  const y = doc.y;
  doc.roundedRect(x, y, size, size, 5).fill("#FFFFFF").strokeColor(pdfColors.line).stroke();
  const hash = Buffer.from(String(seed || "PASSNA")).toString("hex");
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const bit = parseInt(hash[(row * 9 + col) % hash.length], 16);
      if ((bit + row + col) % 3 === 0) {
        doc.rect(x + 8 + col * 6, y + 8 + row * 6, 4, 4).fill(pdfColors.ink);
      }
    }
  }
  doc.fillColor(pdfColors.muted).font("Helvetica").fontSize(8).text("Order validation", x + size + 14, y + 14);
  doc.fillColor(pdfColors.ink).font("Helvetica-Bold").fontSize(11).text(seed || "PaSSSna", x + size + 14, y + 30, { width: 260 });
  doc.fillColor(pdfColors.muted).font("Helvetica").fontSize(8).text("Use this reference when checking order or report authenticity.", x + size + 14, y + 48, { width: 260 });
  doc.y = y + size + 20;
}

function drawOrderClosing(doc, totals, seed) {
  ensurePdfSpace(doc, 120);
  const startY = doc.y;
  drawTotalsBox(doc, totals);
  const endY = doc.y;
  doc.y = startY;
  drawValidationBox(doc, seed);
  doc.y = endY;
}

function drawPdfFooter(doc) {
  const y = doc.page.height - doc.page.margins.bottom - 42;
  const { left, right } = doc.page.margins;
  const width = doc.page.width - left - right;
  doc.moveTo(left, y).lineTo(left + width, y).strokeColor(pdfColors.line).stroke();
  doc.fillColor(pdfColors.muted).font("Helvetica").fontSize(8).text(`${restaurantConfig.address} | ${restaurantConfig.contactPhone} | ${restaurantConfig.contactEmail}`, left, y + 12, { width, align: "center" });
  doc.fillColor(pdfColors.redDark).font("Helvetica-Bold").text("Thank you for choosing PaSSSna Restaurant.", left, y + 25, { width, align: "center" });
}

function renderOrderPdf(doc, payload) {
  const order = asPlainObject(payload.order);
  drawPdfHeader(doc, payload.title || `Invoice ${order.orderNumber}`, order.orderNumber);
  drawSectionLabel(doc, "Order Details");
  drawKeyValueGrid(doc, [
    { label: "Customer", value: order.customerName || "Guest" },
    { label: "Phone", value: order.customerPhone },
    { label: "Order Type", value: String(order.orderType || "").replace(/_/g, " ") },
    { label: "Payment", value: `${order.paymentMethod || "cash"} / ${order.paymentStatus || "pending"}` },
    { label: "Status", value: String(order.status || "pending").replace(/_/g, " ") },
    { label: "Reservation", value: order.reservationNumber || (order.tableNumber ? `Table ${order.tableNumber}` : "N/A") },
    { label: "Date", value: order.createdAt ? new Date(order.createdAt).toLocaleString() : new Date().toLocaleString() }
  ], 3);
  if (order.bankTransfer?.reference || order.bankTransfer?.receipt?.url) {
    drawSectionLabel(doc, "Bank Transfer");
    drawKeyValueGrid(doc, [
      { label: "Bank", value: order.bankTransfer.bankName || "Commercial Bank" },
      { label: "Branch", value: order.bankTransfer.branch || "Pelawatta" },
      { label: "Account", value: order.bankTransfer.accountNumber || restaurantConfig.bankTransfer.accountNumber },
      { label: "Reference", value: order.bankTransfer.reference || "Receipt attached" }
    ]);
  }
  drawSectionLabel(doc, "Order Status Progress");
  drawStatusProgress(doc, order.status);
  drawSectionLabel(doc, "Items");
  const items = order.items || [];
  drawRowsTable(
    doc,
    ["Item", "Qty", "Size", "Flavor", "Subtotal"],
    items.map((item) => [item.name, item.quantity, item.size || "-", item.flavor || "-", pdfMoney(item.subtotal)]),
    [200, 45, 75, 80, 111]
  );
  drawOrderClosing(doc, order.totals || {}, order.orderNumber);
  drawPdfFooter(doc);
}

function flattenSummary(summary = {}) {
  return Object.entries(summary || {}).map(([key, value]) => [
    key.replace(/([A-Z])/g, " $1").replace(/_/g, " "),
    typeof value === "object" && value !== null ? JSON.stringify(value) : value
  ]);
}

function renderReportPdf(doc, payload) {
  const report = asPlainObject(payload.report);
  drawPdfHeader(doc, payload.title || `${report.type || "Business"} Report`, report.reportNumber || "Generated report");
  drawSectionLabel(doc, "Report Summary");
  drawKeyValueGrid(doc, [
    { label: "Report Number", value: report.reportNumber },
    { label: "Type", value: String(report.type || "daily").replace(/_/g, " ") },
    { label: "Generated", value: report.createdAt ? new Date(report.createdAt).toLocaleString() : new Date().toLocaleString() },
    { label: "Period", value: [report.periodStart, report.periodEnd].filter(Boolean).map((date) => new Date(date).toLocaleDateString()).join(" - ") || "Current period" }
  ]);
  const summaryRows = flattenSummary(report.summary);
  drawRowsTable(doc, ["Metric", "Value"], summaryRows.length ? summaryRows : [["Generated", new Date().toLocaleString()]], [220, 305]);
  drawValidationBox(doc, report.reportNumber || report.type || "report");
  drawPdfFooter(doc);
}

function renderGenericPdf(doc, payload) {
  drawPdfHeader(doc, payload.title || "PaSSSna Document");
  const items = payload.lines || payload.rows || [];
  drawSectionLabel(doc, "Details");
  if (Array.isArray(items) && items.length && Array.isArray(items[0])) {
    drawRowsTable(doc, ["Item", "Value"], items, [230, 295]);
  } else {
    items.forEach((line) => {
      ensurePdfSpace(doc, 24);
      doc.fillColor(pdfColors.ink).font("Helvetica").fontSize(10).text(String(line), doc.page.margins.left, doc.y, {
        width: doc.page.width - doc.page.margins.left - doc.page.margins.right
      });
      doc.moveDown(0.5);
    });
  }
  drawPdfFooter(doc);
}

export function makePdfBuffer(payload = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 42, size: "A4" });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    renderPdf(doc, payload);
    doc.end();
  });
}

export function pipePdfToResponse(res, payload) {
  const doc = new PDFDocument({ margin: 42, size: "A4" });
  res.type("application/pdf");
  doc.pipe(res);
  renderPdf(doc, payload);
  doc.end();
}

function renderSalarySlipPdf(doc, payload) {
  const { staff, periodStart, periodEnd, salary } = payload;
  drawPdfHeader(doc, "SALARY SLIP", `${periodStart} to ${periodEnd}`);
  drawSectionLabel(doc, "Staff Details");
  drawKeyValueGrid(doc, [
    { label: "Name", value: staff?.name || "N/A" },
    { label: "Role", value: staff?.role || "N/A" },
    { label: "Department", value: staff?.department || "N/A" },
    { label: "Email", value: staff?.email || "N/A" },
    { label: "Hourly Rate", value: staff?.hourlyRate ? pdfMoney(staff.hourlyRate) : "N/A" }
  ]);
  drawSectionLabel(doc, "Salary Summary");
  drawRowsTable(doc,
    ["Description", "Details", "Amount"],
    [
      ["Base Pay", `${salary?.hoursWorked || 0} hrs @ ${pdfMoney(staff?.hourlyRate || 0)}/hr`, pdfMoney(salary?.basePay || 0)],
      ["Overtime", `${salary?.overtimeHours || 0} hrs`, pdfMoney(salary?.overtimePay || 0)],
      ["Bonuses", salary?.bonuses || "None", pdfMoney(salary?.bonusAmount || 0)],
      ["Deductions", salary?.deductions || "None", `-${pdfMoney(salary?.deductionAmount || 0)}`],
      ["Net Pay", "", pdfMoney(salary?.netPay || 0)]
    ],
    [200, 200, 100]
  );
  drawPdfFooter(doc);
}

function renderPdf(doc, payload) {
  if (payload.order) renderOrderPdf(doc, payload);
  else if (payload.report) renderReportPdf(doc, payload);
  else if (payload.salarySlip) renderSalarySlipPdf(doc, payload);
  else renderGenericPdf(doc, payload);
}

export async function withTransaction(fn) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    await session.endSession();
  }
}

export function emit(req, channel, event, payload) {
  const io = req.app.get("io");
  if (!io) return;
  const room = io.sockets?.adapter?.rooms?.get(channel);
  if (!room || room.size === 0) return;
  io.to(channel).emit(event, payload);
}
