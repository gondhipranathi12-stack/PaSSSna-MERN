import { z } from "zod";
import { restaurantConfig } from "./config.js";

const blankToUndefined = (value) => (value === "" || value === null ? undefined : value);

const optionalText = (max = 500) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

const requiredText = (label, max = 120) =>
  z.string({ required_error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);

const email = z.string().trim().email("A valid email address is required").max(254);
const optionalEmail = z.preprocess(blankToUndefined, email.optional());
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "A valid record id is required");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");
function hasSequentialRun(digits, minRun = 7) {
  let up = 1;
  let down = 1;
  for (let index = 1; index < digits.length; index += 1) {
    const diff = Number(digits[index]) - Number(digits[index - 1]);
    up = diff === 1 ? up + 1 : 1;
    down = diff === -1 ? down + 1 : 1;
    if (up >= minRun || down >= minRun) return true;
  }
  return false;
}
export function isUsefulPhoneNumber(value = "") {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return false;
  if (new Set(digits).size < 3) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (/(\d{2})\1{3,}/.test(digits)) return false;
  if (hasSequentialRun(digits)) return false;
  if (digits.startsWith("94")) return /^94[1-9]\d{8}$/.test(digits);
  if (digits.startsWith("0")) return /^0[1-9]\d{8}$/.test(digits);
  return true;
}
const optionalPhone = z.preprocess(blankToUndefined, z.string().trim().max(40).optional()).refine((value) => {
  if (!value) return true;
  return isUsefulPhoneNumber(value);
}, "A valid phone number is required");
const optionalDate = z.preprocess(blankToUndefined, date.optional());
const passwordStrength = z.string().min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/\d/, "Password must contain at least one digit")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");
const optionalFutureDateTime = z
  .preprocess(blankToUndefined, z.coerce.date().optional())
  .refine((value) => !value || value > new Date(), "Scheduled order time must be in the future");
const optionalNumber = (min = 0, max = 1000000) =>
  z.preprocess(blankToUndefined, z.coerce.number().min(min).max(max).optional());
const optionalInteger = (min = 0, max = 1000000) =>
  z.preprocess(blankToUndefined, z.coerce.number().int().min(min).max(max).optional());
const optionalBoolean = z.preprocess(blankToUndefined, z.coerce.boolean().optional());
const optionalImage = z
  .union([
    z.object({
      url: optionalText(2000),
      publicId: optionalText(300),
      alt: optionalText(160)
    }).partial().passthrough(),
    optionalText(2000)
  ])
  .optional();

const orderItemSchema = z
  .object({
    menuItem: objectId.optional(),
    menuItemId: objectId.optional(),
    id: z.string().optional(),
    key: z.string().optional(),
    name: requiredText("Item name", 160),
    quantity: z.coerce.number().int().min(1).max(50),
    price: z.coerce.number().min(0).optional(),
    currentPrice: z.coerce.number().min(0).optional(),
    unitPrice: z.coerce.number().min(0).optional(),
    basePrice: z.coerce.number().min(0).optional(),
    size: optionalText(80),
    flavor: optionalText(80),
    extraToppings: z.array(z.string().max(80)).optional(),
    toppings: z.array(z.string().max(80)).optional(),
    customIngredients: z.array(z.string().max(120)).optional(),
    specialInstructions: optionalText(500),
    imageUrl: optionalText(500),
    image: z.object({ url: optionalText(500), alt: optionalText(160) }).partial().optional()
  })
  .passthrough();

export const schemas = {
  register: z.object({
    name: requiredText("Name", 120),
    email,
    password: passwordStrength,
    phone: optionalPhone,
    address: optionalText(300),
    dateOfBirth: optionalDate
  }),
  profile: z.object({
    name: optionalText(120),
    phone: optionalPhone,
    address: optionalText(300),
    dateOfBirth: optionalDate
  }).passthrough(),
  login: z.object({
    email,
    password: requiredText("Password", 120),
    rememberMe: z.coerce.boolean().optional()
  }),
  forgotPassword: z.object({ email }),
  resetPassword: z.object({
    token: requiredText("Reset token", 160),
    password: passwordStrength
  }),
  profilePassword: z.object({
    currentPassword: requiredText("Current password", 120),
    password: passwordStrength
  }),
  contact: z.object({
    name: requiredText("Name", 120),
    email,
    phone: optionalPhone,
    subject: optionalText(160),
    message: requiredText("Message", 2000).min(5, "Message must be at least 5 characters"),
    preferredContactMethod: z.enum(["email", "phone", "both"]).optional()
  }),
  googleAuth: z.object({
    token: requiredText("Google Token", 3000)
  }),
  review: z.object({
    menuItem: objectId,
    rating: z.coerce.number().int().min(1).max(5),
    comment: requiredText("Review", 1000).min(3, "Review must be at least 3 characters"),
    images: z.array(z.object({ url: z.string(), publicId: z.string().optional(), alt: z.string().optional() })).max(5).optional()
  }),
  diningLogin: z.object({
    tableNumber: z.coerce.number().int().positive(),
    accessToken: requiredText("Dining access token", 160)
  }),
  menuSearch: z.object({
    q: z.string().trim().min(2, "Search must be at least 2 characters").max(80)
  }),
  promo: z
    .object({
      promoCode: requiredText("Promo code", 40),
      items: z.array(orderItemSchema).default([]),
      subtotal: z.coerce.number().min(0).optional(),
      orderType: z.enum(["delivery", "takeaway", "dine_in"]).default("delivery")
    })
    .passthrough(),
  checkout: z
    .object({
      items: z.array(orderItemSchema).min(1, "Cart items are required"),
      orderType: z.enum(["delivery", "takeaway", "dine_in"]).default("delivery"),
      paymentMethod: z.enum(["cash", "cash_on_delivery", "card", "online", "cod", "manual_card", "bank_transfer"]).default("cash_on_delivery"),
      promoCode: optionalText(40),
      deliveryAddress: optionalText(300),
      customerName: optionalText(120),
      customerPhone: optionalPhone,
      customerEmail: optionalEmail,
      specialInstructions: optionalText(500),
      bankReference: optionalText(120),
      bankReceiptUrl: optionalText(2000),
      bankReceiptPublicId: optionalText(300),
      linkReservation: z.coerce.boolean().optional(),
      reservationDate: date.optional(),
      reservationTime: time.optional(),
      numberOfPeople: z.coerce.number().int().min(1).max(restaurantConfig.reservation.maxPartySize).optional(),
      scheduledFor: optionalFutureDateTime
    })
    .passthrough(),
  reservation: z
    .object({
      reservationDate: date,
      reservationTime: time,
      numberOfPeople: z.coerce.number().int().min(1).max(restaurantConfig.reservation.maxPartySize),
      customerName: optionalText(120),
      customerEmail: optionalEmail,
      customerPhone: optionalPhone,
      specialRequests: optionalText(1000),
      occasionNotes: optionalText(500),
      preferredTable: z.coerce.number().int().positive().optional(),
      tableNumbers: z.array(z.coerce.number().int().positive()).optional()
    })
    .passthrough(),
  reservationQuery: z.object({
    date: date.optional(),
    reservationDate: date.optional(),
    time: time.optional(),
    reservationTime: time.optional(),
    numberOfPeople: z.coerce.number().int().min(1).max(restaurantConfig.reservation.maxPartySize).optional()
  }),
  paymentIntent: z.object({ orderId: objectId }),
  orderStatus: z.object({
    status: z.enum(["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "served", "completed", "cancelled"]),
    note: optionalText(500)
  }),
  shiftSchedule: z.object({
    staff: objectId,
    shiftDate: date,
    startTime: time,
    endTime: time,
    type: z.enum(["regular", "extended", "split"]).default("regular"),
    status: z.enum(["pending", "approved", "rejected", "completed"]).default("approved")
  }).refine((shift) => shift.endTime > shift.startTime, { message: "End time must be after start time", path: ["endTime"] }),
  staffPerformanceReview: z.object({
    reviewDate: date.optional(),
    rating: z.coerce.number().int().min(1).max(5),
    summary: requiredText("Review summary", 2000),
    strengths: optionalText(2000),
    improvements: optionalText(2000),
    goals: optionalText(2000),
    nextReviewDate: optionalDate,
    status: z.enum(["draft", "shared", "archived"]).default("shared")
  }).passthrough(),
  cancelOrder: z.object({
    reason: optionalText(500)
  }),
  reservationStatus: z.object({
    status: z.enum(["pending", "confirmed", "rejected", "seated", "completed", "cancelled", "no_show"]).optional(),
    message: optionalText(500),
    reason: optionalText(500)
  }),
  inventoryRestock: z.object({
    quantity: z.coerce.number().refine((v) => v !== 0, "Quantity cannot be zero").refine((v) => v >= -100000 && v <= 100000, "Invalid quantity"),
    notes: optionalText(500)
  }),
  tableToggle: z.object({
    status: z.enum(["available", "reserved", "occupied", "cleaning", "maintenance"]).optional()
  }),
  tablePosition: z.object({
    position: z
      .object({
        x: z.coerce.number().min(0).max(1000),
        y: z.coerce.number().min(0).max(700)
      })
      .optional(),
    x: z.coerce.number().min(0).max(1000).optional(),
    y: z.coerce.number().min(0).max(700).optional(),
    status: z.enum(["available", "reserved", "occupied", "cleaning", "maintenance"]).optional()
  }),
  contactReply: z.object({
    reply: requiredText("Reply", 2000).min(2, "Reply must be at least 2 characters")
  }),
  loyaltyFulfillment: z.object({
    note: optionalText(500)
  }),
  bulkOrderStatus: z.object({
    ids: z.array(z.string()).min(1, "At least one order ID is required"),
    status: z.enum(["pending", "confirmed", "preparing", "ready", "out_for_delivery", "delivered", "completed", "cancelled"]),
    note: optionalText(500)
  }),
  bulkRestock: z.object({
    items: z.array(z.object({
      id: z.string(),
      quantity: z.coerce.number().positive().max(1000000),
      notes: optionalText(500)
    })).min(1, "At least one item is required")
  }),
  bulkToggleMenuAvailability: z.object({
    ids: z.array(z.string()).min(1, "At least one menu item ID is required"),
    isAvailable: z.boolean().optional()
  })
};

const menuVariantImageSchema = z.object({
  flavor: optionalText(80),
  size: optionalText(80),
  image: optionalImage
}).passthrough();

const menuInventoryRecipeSchema = z.object({
  inventory: objectId,
  name: optionalText(160),
  quantity: z.coerce.number().positive().max(100000),
  unit: optionalText(40)
}).passthrough();

const menuAdminSchema = z.object({
  name: requiredText("Menu item name", 160),
  slug: optionalText(180),
  category: requiredText("Category", 80),
  foodType: z.preprocess(blankToUndefined, z.enum(["vegetarian", "vegan", "non_vegetarian"]).optional()),
  shortDescription: optionalText(500),
  description: optionalText(2000),
  basePrice: z.coerce.number().min(0).max(100000),
  preparationTime: optionalInteger(1, 240),
  image: optionalImage,
  flavors: z.array(z.object({
    name: requiredText("Flavor name", 80),
    price: optionalNumber(0, 100000),
    color: optionalText(40),
    image: optionalImage
  }).passthrough()).optional(),
  sizes: z.array(z.object({
    name: requiredText("Size name", 80),
    price: optionalNumber(0, 100000),
    priceModifier: optionalNumber(-100000, 100000),
    background: optionalText(40),
    image: optionalImage
  }).passthrough()).optional(),
  variantImages: z.array(menuVariantImageSchema).optional(),
  inventoryRecipe: z.array(menuInventoryRecipeSchema).optional(),
  isAvailable: optionalBoolean,
  isFastMoving: optionalBoolean,
  isRecommended: optionalBoolean,
  isCustomizable: optionalBoolean
}).passthrough();

const inventoryAdminSchema = z.object({
  name: requiredText("Inventory item name", 160),
  category: requiredText("Category", 80),
  currentQuantity: optionalNumber(0, 1000000),
  minimumQuantity: optionalNumber(0, 1000000),
  maxStock: optionalNumber(0, 1000000),
  unit: optionalText(40),
  costPerUnit: optionalNumber(0, 1000000),
  supplierName: optionalText(160),
  supplierContact: optionalText(160),
  expiryDate: optionalDate,
  isActive: optionalBoolean
}).passthrough();

const customIngredientAdminSchema = z.object({
  name: requiredText("Ingredient name", 160),
  type: z.enum(["base", "protein", "vegetable", "addon"]).default("addon"),
  price: optionalNumber(0, 100000),
  image: optionalImage,
  isAvailable: optionalBoolean
}).passthrough();

const tableAdminSchema = z.object({
  tableNumber: z.coerce.number().int().positive(),
  capacity: z.coerce.number().int().min(1).max(100),
  type: z.preprocess(blankToUndefined, z.enum(["indoor", "outdoor", "private_room", "bar"]).optional()),
  status: z.preprocess(blankToUndefined, z.enum(["available", "reserved", "occupied", "cleaning", "maintenance"]).optional()),
  location: optionalText(120),
  floor: optionalText(80),
  position: z.object({
    x: z.coerce.number().min(0).max(1000),
    y: z.coerce.number().min(0).max(700)
  }).partial().optional()
}).passthrough();

const staffAdminSchema = z.object({
  name: requiredText("Staff name", 160),
  email,
  phone: optionalText(60),
  role: z.preprocess(blankToUndefined, z.enum(["admin", "manager", "chef", "waiter", "bartender", "host", "cashier", "delivery_boy", "cleaner"]).optional()),
  department: optionalText(80),
  status: z.preprocess(blankToUndefined, z.enum(["active", "inactive", "on_leave", "terminated"]).optional()),
  hourlyRate: optionalNumber(0, 100000),
  hireDate: optionalDate,
  emergencyContact: optionalText(180)
}).passthrough();

const promotionAdminSchema = z.object({
  promoCode: requiredText("Promo code", 40).transform((value) => value.toUpperCase()),
  name: requiredText("Promotion name", 160),
  description: optionalText(1000),
  type: z.preprocess(blankToUndefined, z.enum(["percentage", "fixed", "free_item", "bogo"]).optional()),
  discountValue: z.coerce.number().min(0).max(1000000),
  minimumOrderAmount: optionalNumber(0, 1000000),
  maximumUses: optionalInteger(0, 1000000),
  usesPerCustomer: optionalInteger(0, 1000000),
  startDate: optionalDate,
  endDate: optionalDate,
  image: optionalImage,
  applicableCategories: z.array(optionalText(80)).optional(),
  excludedItems: z.array(objectId).optional(),
  freeItem: objectId.optional(),
  freeItemQuantity: optionalInteger(1, 50),
  isActive: optionalBoolean,
  isVisible: optionalBoolean
}).passthrough();

const reviewAdminSchema = z.object({
  menuItem: objectId.optional(),
  name: optionalText(160),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: optionalText(1000),
  images: z.array(z.object({ url: z.string(), publicId: z.string().optional(), alt: z.string().optional() })).max(5).optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional()
}).passthrough();

const adminPayloadSchemas = {
  menu: menuAdminSchema,
  inventory: inventoryAdminSchema,
  "custom-ingredients": customIngredientAdminSchema,
  tables: tableAdminSchema,
  staff: staffAdminSchema,
  promotions: promotionAdminSchema,
  reviews: reviewAdminSchema
};

export function formatZodError(error) {
  return error.issues.reduce((fields, issue) => {
    const key = issue.path.join(".") || "form";
    fields[key] = issue.message;
    return fields;
  }, {});
}

export function validateAdminPayload(resource, body, { partial = false } = {}) {
  const schema = adminPayloadSchemas[resource];
  if (!schema) return { success: true, data: body || {} };
  const result = (partial ? schema.partial() : schema).safeParse(body || {});
  if (!result.success) {
    return { success: false, fields: formatZodError(result.error) };
  }
  return { success: true, data: result.data };
}

function validate(schema, source) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] || {});
    if (!result.success) {
      return res.status(422).json({
        success: false,
        message: "Please check the form and try again.",
        fields: formatZodError(result.error)
      });
    }
    req[source] = result.data;
    next();
  };
}

export const validateBody = (schema) => validate(schema, "body");
export const validateQuery = (schema) => validate(schema, "query");
