import mongoose from "mongoose";

const { Schema, model } = mongoose;

const imageSchema = new Schema(
  {
    url: String,
    publicId: String,
    alt: String
  },
  { _id: false }
);

const socialLinkSchema = new Schema({ label: String, url: String }, { _id: false });
const promiseCardSchema = new Schema({ icon: String, title: String, text: String }, { _id: false });
const homeSelectionsSchema = new Schema({ spotlightItemId: { type: String, default: "" }, collectionItemIds: [String], galleryItemIds: [String] }, { _id: false });
const siteContentDataSchema = new Schema({
  hero: new Schema({
    titleTop: String, titleAccent: String, subtitle: String,
    leftImage: imageSchema, rightImage: imageSchema, topLeftImage: imageSchema, topRightImage: imageSchema
  }, { _id: false }),
  promiseCards: [promiseCardSchema],
  homeOffer: new Schema({
    label: String, title: String, text: String, ctaLabel: String, ctaHref: String, image: imageSchema
  }, { _id: false }),
  homeSelections: homeSelectionsSchema,
  footer: new Schema({
    about: String, address: String, phone: String, email: String, reservationPhone: String, hours: [Schema.Types.Mixed], socials: [socialLinkSchema]
  }, { _id: false })
}, { _id: false });

const extraToppingSchema = new Schema({ name: String, price: Number }, { _id: false });
const customIngredientLineSchema = new Schema({
  name: String, price: Number, quantity: { type: Number, default: 1 }, type: { type: String, enum: ["base", "protein", "vegetable", "addon"] }
}, { _id: false });
const cartItemSchema = new Schema({
  key: String, id: String, menuItem: { type: Schema.Types.ObjectId, ref: "MenuItem" },
  name: String, price: Number, quantity: { type: Number, default: 1 },
  size: String, flavor: String, subtotal: Number,
  extraToppings: [extraToppingSchema], customIngredients: [customIngredientLineSchema],
  customMealImage: String,
  specialInstructions: String, imageUrl: String
}, { _id: false });

const nutritionInfoSchema = new Schema({
  calories: Number, protein: Number, carbs: Number, fat: Number, fiber: Number, sodium: Number, servingSize: String
}, { _id: false });

const reportSummarySchema = new Schema({
  totalOrders: Number, totalRevenue: Number, totalReservations: Number,
  orderTypeBreakdown: new Schema({ delivery: Number, takeaway: Number, dine_in: Number }, { _id: false }),
  paymentMethodBreakdown: { type: Map, of: Number },
  periodSummary: { type: Map, of: Schema.Types.Mixed }
}, { _id: false });

const mediaAssetSchema = new Schema(
  {
    title: String,
    kind: {
      type: String,
      enum: ["logo", "menu", "flavor", "size", "variant", "category", "gallery", "staff", "promotion", "site"],
      default: "gallery"
    },
    image: imageSchema,
    targetType: String,
    targetId: String,
    isActive: { type: Boolean, default: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

mediaAssetSchema.index({ kind: 1, createdAt: -1 });

const siteContentSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    content: { type: Schema.Types.Mixed },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true, strict: false }
);

const moneySchema = new Schema(
  {
    subtotal: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    serviceCharge: { type: Number, default: 0 },
    deliveryCharge: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    total: { type: Number, default: 0 }
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    googleId: { type: String, unique: true, sparse: true },
    role: { type: String, enum: ["customer", "admin", "staff"], default: "customer" },
    phone: String,
    address: String,
    dateOfBirth: String,
    birthdayLastSentYear: Number,
    avatar: imageSchema,
    loyaltyPoints: { type: Number, default: 0 },
    savedCart: [cartItemSchema],
    addresses: [{
      label: { type: String, default: "Home" },
      street: String,
      city: String,
      state: String,
      zip: String,
      isDefault: { type: Boolean, default: false }
    }],
    savedCards: [{
      stripePaymentMethodId: String,
      lastFour: String,
      brand: String,
      expiryMonth: Number,
      expiryYear: Number,
      isDefault: { type: Boolean, default: false }
    }],
    stripeCustomerId: String,
    isActive: { type: Boolean, default: true },
    emailVerifiedAt: Date,
    emailVerificationTokenHash: String,
    emailVerificationExpiresAt: Date,
    resetPasswordTokenHash: String,
    resetPasswordExpiresAt: Date,
    notificationPreferences: {
      emailOrders: { type: Boolean, default: true },
      emailPromotions: { type: Boolean, default: true },
      emailReservations: { type: Boolean, default: true }
    }
  },
  { timestamps: true }
);

const categorySchema = new Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    icon: String,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const menuItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    shortDescription: String,
    basePrice: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, index: true },
    foodType: {
      type: String,
      enum: ["vegetarian", "vegan", "non_vegetarian"],
      default: "non_vegetarian"
    },
    preparationTime: { type: Number, default: 15 },
    isAvailable: { type: Boolean, default: true },
    isFastMoving: { type: Boolean, default: false },
    isRecommended: { type: Boolean, default: false },
    isCustomizable: { type: Boolean, default: false },
    image: imageSchema,
    flavors: [
      {
        name: String,
        price: { type: Number, default: 0 },
        color: { type: String, default: "#DC2626" },
        image: imageSchema
      }
    ],
    sizes: [
      {
        name: String,
        price: Number,
        priceModifier: { type: Number, default: 0 },
        background: { type: String, default: "#FBBF24" },
        image: imageSchema
      }
    ],
    variantImages: [
      {
        flavor: String,
        size: String,
        image: imageSchema
      }
    ],
    extraToppings: [
      {
        name: String,
        price: { type: Number, default: 0 }
      }
    ],
    ingredients: [String],
    inventoryRecipe: [
      {
        inventory: { type: Schema.Types.ObjectId, ref: "Inventory" },
        name: String,
        quantity: { type: Number, default: 0 },
        unit: String
      }
    ],
    allergens: [String],
    nutritionInfo: nutritionInfoSchema,
    offerPrice: Number,
    offerValidUntil: Date,
    minOrderQty: { type: Number, default: 1 },
    maxOrderQty: { type: Number, default: 10 },
    sortOrder: { type: Number, default: 0 },
    totalOrders: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

menuItemSchema.virtual("currentPrice").get(function () {
  if (this.offerPrice && (!this.offerValidUntil || this.offerValidUntil >= new Date())) {
    return this.offerPrice;
  }
  return this.basePrice;
});

menuItemSchema.set("toJSON", { virtuals: true });
menuItemSchema.set("toObject", { virtuals: true });

menuItemSchema.index({ isAvailable: 1, sortOrder: 1 });
menuItemSchema.index({ isFastMoving: 1 });
menuItemSchema.index({ isRecommended: 1 });

const tableSchema = new Schema(
  {
    tableNumber: { type: Number, required: true, unique: true },
    capacity: { type: Number, required: true },
    type: {
      type: String,
      enum: ["indoor", "outdoor", "private_room", "bar"],
      default: "indoor"
    },
    status: {
      type: String,
      enum: ["available", "reserved", "occupied", "cleaning", "maintenance"],
      default: "available"
    },
    location: String,
    floor: { type: String, default: "Main" },
    position: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 }
    },
    diningAccessTokenHash: { type: String, select: false },
    diningAccessExpiresAt: Date,
    mergedWith: { type: Schema.Types.ObjectId, ref: "Table" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const orderItemSchema = new Schema(
  {
    menuItem: { type: Schema.Types.ObjectId, ref: "MenuItem" },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true },
    size: String,
    flavor: String,
    extraToppings: [String],
    customIngredients: [String],
    customMealImage: String,
    specialInstructions: String,
    imageUrl: String,
    subtotal: { type: Number, required: true }
  },
  { _id: true }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    orderType: {
      type: String,
      enum: ["dine_in", "takeaway", "delivery"],
      default: "delivery"
    },
    tableNumber: Number,
    diningSession: { type: Schema.Types.ObjectId, ref: "DiningSession" },
    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "preparing",
        "ready",
        "out_for_delivery",
        "delivered",
        "served",
        "completed",
        "cancelled"
      ],
      default: "pending"
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending"
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "card", "cash_on_delivery", "online", "bank_transfer"],
      default: "cash_on_delivery"
    },
    reservation: { type: Schema.Types.ObjectId, ref: "Reservation" },
    reservationNumber: String,
    bankTransfer: {
      bankName: String,
      branch: String,
      accountName: String,
      accountNumber: String,
      reference: String,
      receipt: imageSchema,
      uploadedAt: Date,
      expiresAt: Date
    },
    items: [orderItemSchema],
    totals: moneySchema,
    promoCode: String,
    appliedPromotion: { type: Schema.Types.ObjectId, ref: "Promotion" },
    promotionUsageReversedAt: Date,
    freeItemId: { type: Schema.Types.ObjectId, ref: "MenuItem" },
    freeItemQty: Number,
    appliedLoyaltyRedemption: { type: Schema.Types.ObjectId, ref: "LoyaltyRedemption" },
    loyaltyRedemptionUsageReversedAt: Date,
    deliveryAddress: String,
    customerName: String,
    customerPhone: String,
    customerEmail: { type: String, lowercase: true, trim: true },
    specialInstructions: String,
    estimatedPreparationTime: Number,
    estimatedDeliveryTime: Date,
    scheduledFor: Date,
    loyaltyPointsEarned: { type: Number, default: 0 },
    loyaltyAwardedAt: Date,
    loyaltyReversedAt: Date,
    assignedStaff: { type: Schema.Types.ObjectId, ref: "Staff" },
    cancellationReason: String,
    timeline: [
      {
        status: String,
        note: String,
        at: { type: Date, default: Date.now }
      }
    ],
    deliveryDriver: { type: Schema.Types.ObjectId, ref: "Staff" },
    deliveryStatus: { type: String, enum: ["unassigned", "assigned", "picked_up", "in_transit", "delivered", "failed"], default: "unassigned" },
    deliveryLocation: {
      lat: Number,
      lng: Number,
      updatedAt: Date
    },
    deliveryStartedAt: Date,
    deliveredAt: Date
  },
  { timestamps: true }
);
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ orderNumber: 1 });

const reservationSchema = new Schema(
  {
    reservationNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    customerName: { type: String, required: true },
    customerEmail: { type: String, lowercase: true, trim: true },
    customerPhone: String,
    reservationDate: { type: String, required: true },
    reservationTime: { type: String, required: true },
    startAt: Date,
    endAt: Date,
    durationMinutes: { type: Number, default: 90 },
    numberOfPeople: { type: Number, required: true },
    tableNumbers: [Number],
    tables: [{ type: Schema.Types.ObjectId, ref: "Table" }],
    tableCount: { type: Number, default: 1 },
    tableSlotKeys: [String],
    holdsTableSlots: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "rejected", "seated", "completed", "cancelled", "no_show"],
      default: "pending"
    },
    reservationType: { type: String, default: "standard" },
    specialRequests: String,
    occasionNotes: String,
    confirmationMessage: String,
    cancellationReason: String,
    depositAmount: { type: Number, default: 0 },
    depositPaid: { type: Boolean, default: false },
    archivedAt: Date,
    archiveReason: String
  },
  { timestamps: true }
);
reservationSchema.index({ user: 1, reservationDate: -1 });
reservationSchema.index({ status: 1 });
reservationSchema.index({ reservationDate: 1 });

const diningSessionSchema = new Schema(
  {
    tableNumber: { type: Number, required: true },
    sessionCode: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User" },
    status: {
      type: String,
      enum: ["active", "closed", "payment_pending", "cancelled"],
      default: "active"
    },
    cart: [orderItemSchema],
    startedAt: { type: Date, default: Date.now },
    expiresAt: Date,
    closedAt: Date,
    lastSeenAt: { type: Date, default: Date.now },
    totalAmount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const inventorySchema = new Schema(
  {
    name: { type: String, required: true },
    category: { type: String, required: true },
    currentQuantity: { type: Number, default: 0 },
    minimumQuantity: { type: Number, default: 0 },
    maxStock: { type: Number, default: 100 },
    unit: { type: String, default: "kg" },
    costPerUnit: { type: Number, default: 0 },
    supplierName: String,
    supplierContact: String,
    expiryDate: Date,
    lastRestocked: Date,
    status: {
      type: String,
      enum: ["in_stock", "low_stock", "out_of_stock"],
      default: "in_stock"
    },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const ingredientUsageSchema = new Schema(
  {
    inventory: { type: Schema.Types.ObjectId, ref: "Inventory" },
    quantityUsed: Number,
    unit: String,
    type: {
      type: String,
      enum: ["order", "adjustment", "wastage", "restock"],
      default: "adjustment"
    },
    notes: String,
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

const staffSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    role: {
      type: String,
      enum: ["admin", "manager", "chef", "waiter", "bartender", "host", "cashier", "delivery_boy", "cleaner"],
      default: "waiter"
    },
    department: String,
    status: {
      type: String,
      enum: ["active", "inactive", "on_leave", "terminated"],
      default: "active"
    },
    hourlyRate: { type: Number, default: 0 },
    hireDate: Date,
    emergencyContact: String
  },
  { timestamps: true }
);

const shiftScheduleSchema = new Schema(
  {
    staff: { type: Schema.Types.ObjectId, ref: "Staff" },
    shiftDate: String,
    startTime: String,
    endTime: String,
    type: { type: String, enum: ["regular", "extended", "split"], default: "regular" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "completed"],
      default: "pending"
    }
  },
  { timestamps: true }
);

const staffPerformanceReviewSchema = new Schema(
  {
    staff: { type: Schema.Types.ObjectId, ref: "Staff", required: true },
    reviewer: { type: Schema.Types.ObjectId, ref: "User" },
    reviewDate: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    summary: String,
    strengths: String,
    improvements: String,
    goals: String,
    nextReviewDate: String,
    status: {
      type: String,
      enum: ["draft", "shared", "archived"],
      default: "shared"
    }
  },
  { timestamps: true }
);

const promotionSchema = new Schema(
  {
    promoCode: { type: String, required: true, unique: true, uppercase: true },
    name: { type: String, required: true },
    description: String,
    type: { type: String, enum: ["percentage", "fixed", "free_item", "bogo"], default: "percentage" },
    discountValue: { type: Number, default: 0 },
    minimumOrderAmount: { type: Number, default: 0 },
    maximumUses: Number,
    usesPerCustomer: Number,
    timesUsed: { type: Number, default: 0 },
    startDate: Date,
    endDate: Date,
    isActive: { type: Boolean, default: true },
    isVisible: { type: Boolean, default: true },
    image: imageSchema,
    applicableCategories: [String],
    excludedItems: [{ type: Schema.Types.ObjectId, ref: "MenuItem" }],
    freeItem: { type: Schema.Types.ObjectId, ref: "MenuItem" },
    freeItemQuantity: Number
  },
  { timestamps: true }
);
promotionSchema.index({ isActive: 1, startDate: 1, endDate: 1 });

const reviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    menuItem: { type: Schema.Types.ObjectId, ref: "MenuItem" },
    order: { type: Schema.Types.ObjectId, ref: "Order" },
    name: String,
    rating: { type: Number, min: 1, max: 5, default: 5 },
    comment: String,
    images: [imageSchema],
    isCustomerSubmitted: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "approved" }
  },
  { timestamps: true }
);

const contactMessageSchema = new Schema(
  {
    name: String,
    email: String,
    phone: String,
    subject: String,
    message: String,
    preferredContactMethod: { type: String, enum: ["email", "phone", "both"], default: "email" },
    status: { type: String, enum: ["new", "read", "replied", "archived"], default: "new" },
    isRead: { type: Boolean, default: false },
    reply: String,
    repliedAt: Date
  },
  { timestamps: true }
);

const customIngredientSchema = new Schema(
  {
    name: String,
    type: { type: String, enum: ["base", "protein", "vegetable", "addon"], default: "addon" },
    price: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    image: imageSchema
  },
  { timestamps: true }
);
customIngredientSchema.index({ type: 1, isAvailable: 1 });

const payrollSchema = new Schema({
  staff: { type: Schema.Types.ObjectId, ref: "Staff", required: true },
  periodStart: { type: Date, required: true },
  periodEnd: { type: Date, required: true },
  regularHours: { type: Number, default: 0 },
  overtimeHours: { type: Number, default: 0 },
  basePay: { type: Number, default: 0 },
  overtimePay: { type: Number, default: 0 },
  bonusAmount: { type: Number, default: 0 },
  bonusNote: String,
  deductionAmount: { type: Number, default: 0 },
  deductionNote: String,
  netPay: { type: Number, default: 0 },
  status: { type: String, enum: ["draft", "approved", "paid", "cancelled"], default: "draft" },
  paidAt: Date,
  paidBy: { type: Schema.Types.ObjectId, ref: "User" },
  paymentReference: String
}, { timestamps: true });
payrollSchema.index({ staff: 1, periodStart: 1 });
payrollSchema.index({ status: 1, periodStart: 1 });

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    title: String,
    message: String,
    type: {
      type: String,
      enum: ["order", "reservation", "inventory", "system", "promotion", "payment"],
      default: "system"
    },
    priority: { type: String, enum: ["low", "medium", "high", "urgent"], default: "medium" },
    channel: { type: String, enum: ["email", "sms", "in_app", "all"], default: "in_app" },
    readAt: Date,
    actionUrl: String
  },
  { timestamps: true }
);

const loyaltyRewardSchema = new Schema(
  {
    name: String,
    description: String,
    pointsCost: Number,
    type: {
      type: String,
      enum: ["discount_percent", "discount_amount", "free_item"],
      default: "discount_amount"
    },
    value: Number,
    menuItem: { type: Schema.Types.ObjectId, ref: "MenuItem" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const loyaltyRedemptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User" },
    reward: { type: Schema.Types.ObjectId, ref: "LoyaltyReward" },
    promoCode: { type: String, index: { unique: true, sparse: true } },
    pointsSpent: Number,
    status: { type: String, enum: ["pending", "used", "expired"], default: "pending" },
    usedAt: Date,
    fulfilledBy: { type: Schema.Types.ObjectId, ref: "User" },
    fulfillmentNote: String,
    fulfillmentInventoryAdjustments: [
      {
        inventory: { type: Schema.Types.ObjectId, ref: "Inventory" },
        name: String,
        quantity: Number,
        unit: String
      }
    ]
  },
  { timestamps: true }
);

const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order" },
    reservation: { type: Schema.Types.ObjectId, ref: "Reservation" },
    transactionId: String,
    paymentMethod: String,
    amount: Number,
    status: {
      type: String,
      enum: ["pending", "completed", "failed", "refunded", "partially_refunded"],
      default: "pending"
    },
    provider: String,
    providerPayload: Schema.Types.Mixed,
    cardLastFour: String,
    cardBrand: String,
    payerName: String,
    payerEmail: String,
    payerPhone: String,
    paidAt: Date
  },
  { timestamps: true }
);

const reportSchema = new Schema(
  {
    reportNumber: { type: String, unique: true },
    type: {
      type: String,
      enum: ["daily", "weekly", "monthly", "quarterly", "yearly", "custom", "sales", "inventory", "staff", "reservation", "customer", "financial"],
      default: "daily"
    },
    periodStart: Date,
    periodEnd: Date,
    summary: reportSummarySchema,
    fileUrl: String,
    generatedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);
reportSchema.index({ type: 1, createdAt: -1 });

const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User" },
    action: String,
    entity: String,
    entityId: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1 });
orderSchema.index({ diningSession: 1, paymentStatus: 1 });
orderSchema.index({ createdAt: 1, status: 1, paymentStatus: 1 });

reservationSchema.index({ reservationDate: 1, status: 1 });
reservationSchema.index({ user: 1, reservationDate: -1 });
reservationSchema.index({ archivedAt: 1, status: 1 });
reservationSchema.index({ reservationDate: 1, status: 1, startAt: 1 });
reservationSchema.index(
  { tableSlotKeys: 1 },
  { unique: true, partialFilterExpression: { holdsTableSlots: true } }
);
reservationSchema.pre("validate", function normalizeEmptyReservationHold(next) {
  if (!this.tableSlotKeys?.length) this.holdsTableSlots = false;
  next();
});

menuItemSchema.index({ isAvailable: 1, category: 1, sortOrder: -1 });
diningSessionSchema.index({ sessionCode: 1, status: 1 });
diningSessionSchema.index({ tableNumber: 1, status: 1 });
diningSessionSchema.index({ status: 1, expiresAt: 1 });
reviewSchema.index({ user: 1, menuItem: 1 }, { unique: true, partialFilterExpression: { user: { $type: "objectId" }, menuItem: { $type: "objectId" } } });

paymentSchema.index({ order: 1 });
paymentSchema.index({ transactionId: 1 });
shiftScheduleSchema.index({ staff: 1, shiftDate: -1 });
staffPerformanceReviewSchema.index({ staff: 1, reviewDate: -1 });
staffSchema.index({ user: 1 });
staffSchema.index({ email: 1 });
inventorySchema.index({ status: 1, currentQuantity: 1 });
inventorySchema.index({ isActive: 1, status: 1, currentQuantity: 1 });
contactMessageSchema.index({ status: 1, createdAt: -1 });
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, type: 1, actionUrl: 1, createdAt: -1 });
loyaltyRedemptionSchema.index({ user: 1, createdAt: -1 });

export const User = model("User", userSchema);
export const MediaAsset = model("MediaAsset", mediaAssetSchema);
export const SiteContent = model("SiteContent", siteContentSchema);
export const Category = model("Category", categorySchema);
export const MenuItem = model("MenuItem", menuItemSchema);
export const Table = model("Table", tableSchema);
export const Order = model("Order", orderSchema);
export const Reservation = model("Reservation", reservationSchema);
export const DiningSession = model("DiningSession", diningSessionSchema);
export const Inventory = model("Inventory", inventorySchema);
export const IngredientUsage = model("IngredientUsage", ingredientUsageSchema);
export const Staff = model("Staff", staffSchema);
export const ShiftSchedule = model("ShiftSchedule", shiftScheduleSchema);
export const StaffPerformanceReview = model("StaffPerformanceReview", staffPerformanceReviewSchema);
export const Promotion = model("Promotion", promotionSchema);
export const Review = model("Review", reviewSchema);
export const ContactMessage = model("ContactMessage", contactMessageSchema);
export const CustomIngredient = model("CustomIngredient", customIngredientSchema);
export const Notification = model("Notification", notificationSchema);
export const LoyaltyReward = model("LoyaltyReward", loyaltyRewardSchema);
export const LoyaltyRedemption = model("LoyaltyRedemption", loyaltyRedemptionSchema);
export const Payment = model("Payment", paymentSchema);
export const Report = model("Report", reportSchema);
export const AuditLog = model("AuditLog", auditLogSchema);
export const Payroll = model("Payroll", payrollSchema);

const tokenBlacklistSchema = new Schema({
  jti: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }
});
export const TokenBlacklist = model("TokenBlacklist", tokenBlacklistSchema);

const paymentWebhookEventSchema = new Schema({
  eventId: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  provider: { type: String, required: true },
  providerReference: String,
  processedAt: { type: Date, default: Date.now, index: { expireAfterSeconds: 7 * 24 * 60 * 60 } }
});
export const PaymentWebhookEvent = model("PaymentWebhookEvent", paymentWebhookEventSchema);

const pushSubscriptionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  endpoint: { type: String, required: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true }
  },
  userAgent: String,
  createdAt: { type: Date, default: Date.now }
});
pushSubscriptionSchema.index({ user: 1, endpoint: 1 }, { unique: true });
export const PushSubscription = model("PushSubscription", pushSubscriptionSchema);

const waitlistEntrySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  customerName: { type: String, required: true },
  customerEmail: { type: String, required: true, lowercase: true, trim: true },
  customerPhone: String,
  reservationDate: { type: String, required: true },
  reservationTime: { type: String, required: true },
  numberOfPeople: { type: Number, required: true },
  status: { type: String, enum: ["waiting", "notified", "fulfilled", "expired"], default: "waiting" },
  notifiedAt: Date,
  fulfilledAt: Date,
  expiresAt: Date
}, { timestamps: true });
waitlistEntrySchema.index({ user: 1, reservationDate: 1, status: 1 });
export const WaitlistEntry = model("WaitlistEntry", waitlistEntrySchema);

const systemSettingsSchema = new Schema({
  name: { type: String, default: "PaSSSna Restaurant" },
  tagline: { type: String, default: "Taste the Passion" },
  timeZone: { type: String, default: "Asia/Colombo" },
  contactEmail: { type: String, default: "contact@passsnarestaurant.lk" },
  contactPhone: { type: String, default: "+94 11 234 5678" },
  address: { type: String, default: "456 Main Road, Colombo 03, Sri Lanka" },
  openingHourLines: [{ label: String, value: String }],
  currency: { type: String, default: "LKR" },
  currencySymbol: { type: String, default: "LKR " },
  openingHours: { type: Schema.Types.Mixed, default: {} },
  restaurant: {
    name: { type: String, default: "PaSSSna Restaurant" },
    tagline: { type: String, default: "Taste the Passion" },
    timeZone: { type: String, default: "Asia/Colombo" },
    contactEmail: { type: String, default: "contact@passsnarestaurant.lk" },
    contactPhone: { type: String, default: "+94 11 234 5678" },
    address: { type: String, default: "456 Main Road, Colombo 03, Sri Lanka" },
    openingHourLines: [{ label: String, value: String }],
    currency: { type: String, default: "LKR" },
    currencySymbol: { type: String, default: "LKR " },
    openingHours: { type: Schema.Types.Mixed, default: {} }
  },
  order: {
    deliveryCharge: { type: Number, default: 300 },
    freeDeliveryThreshold: { type: Number, default: 5000 },
    taxRate: { type: Number, default: 8 },
    serviceChargeRate: { type: Number, default: 10 },
    preparationTimeDefault: { type: Number, default: 30 },
    deliveryTimeDefault: { type: Number, default: 45 }
  },
  bankTransfer: {
    bankName: { type: String, default: "Commercial Bank" },
    branch: { type: String, default: "Colombo 03" },
    accountName: { type: String, default: "PaSSSna Restaurant" },
    accountNumber: { type: String, default: "1234567890" }
  },
  reservation: {
    durationMinutes: { type: Number, default: 90 },
    slotIntervalMinutes: { type: Number, default: 30 },
    maxPartySize: { type: Number, default: 10 },
    minAdvanceBookingHours: { type: Number, default: 2 },
    maxAdvanceBookingDays: { type: Number, default: 30 },
    archiveAfterDays: { type: Number, default: 180 },
    confirmationRequired: { type: Boolean, default: true },
    depositEnabled: { type: Boolean, default: false },
    depositAmount: { type: Number, default: 0 },
    depositPerPerson: { type: Boolean, default: false }
  },
  dining: {
    sessionMinutes: { type: Number, default: 240 },
    accessTokenHours: { type: Number, default: 24 }
  },
  loyalty: {
    enabled: { type: Boolean, default: true },
    pointsPerRupee: { type: Number, default: 0.05 },
    pointsToRupeeRatio: { type: Number, default: 100 },
    minimumRedemptionPoints: { type: Number, default: 500 },
    defaultRewards: [Schema.Types.Mixed]
  },
  customMeal: {
    minPrice: { type: Number, default: 0 },
    maxPrice: { type: Number, default: 0 },
    maxPerType: {
      base: { type: Number, default: 1 },
      protein: { type: Number, default: 3 },
      vegetable: { type: Number, default: 5 },
      addon: { type: Number, default: 3 }
    }
  }
}, { timestamps: true, strict: false });

export const SystemSettings = model("SystemSettings", systemSettingsSchema);
