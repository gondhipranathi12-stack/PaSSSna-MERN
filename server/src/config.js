import dotenv from "dotenv";

dotenv.config();

const clientUrls = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);
const configuredResetTokenMinutes = Number(process.env.RESET_TOKEN_MINUTES || 15);
const resetTokenMinutes = Number.isFinite(configuredResetTokenMinutes) ? Math.min(Math.max(configuredResetTokenMinutes, 1), 15) : 15;
const configuredReservationArchiveAfterDays = Number(process.env.RESERVATION_ARCHIVE_AFTER_DAYS || 180);
const reservationArchiveAfterDays = Number.isFinite(configuredReservationArchiveAfterDays) ? Math.max(configuredReservationArchiveAfterDays, 1) : 180;
const defaultOpeningHourLines = [
  { label: "Monday - Thursday", value: "11 AM - 10 PM" },
  { label: "Friday - Saturday", value: "11 AM - 11 PM" },
  { label: "Sunday", value: "12 PM - 9 PM" }
];
const defaultOpeningHoursText = defaultOpeningHourLines.map((line) => `${line.label}=${line.value}`).join("|");

function parseOpeningHourLines(value) {
  const lines = String(value || "")
    .split("|")
    .map((entry) => {
      const [label, ...rest] = entry.split("=");
      return { label: label?.trim(), value: rest.join("=").trim() };
    })
    .filter((entry) => entry.label && entry.value);
  return lines.length ? lines : defaultOpeningHourLines;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  clientUrl: clientUrls[0],
  clientUrls,
  adminUrl: process.env.ADMIN_URL || clientUrls.find((url) => url.includes("5174")) || clientUrls[0],
  serverUrl: process.env.SERVER_URL || "http://localhost:5000",
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || process.env.MONGO_URL || "mongodb://127.0.0.1:27017/passsna_mern",
  jwtSecret: process.env.JWT_SECRET || "local-passsna-dev-secret",
  cookieName: process.env.COOKIE_NAME || "passsna_token",
  adminEmail: process.env.ADMIN_EMAIL || "admin.passsna@gmail.com",
  adminPassword: process.env.ADMIN_PASSWORD || "PaSSSna_log",
  adminDiningPassword: process.env.ADMIN_PASSWORD_FOR_DINING || "PaSSSna_log",
  restaurantOpeningHoursText: process.env.RESTAURANT_OPENING_HOURS,
  deliveryPolicyExplicit: process.env.DELIVERY_CHARGE !== undefined && process.env.FREE_DELIVERY_THRESHOLD !== undefined,
  auth: {
    resetTokenMinutes,
    googleClientId: process.env.GOOGLE_CLIENT_ID || ""
  },
  jobs: {
    enabled: process.env.JOBS_ENABLED !== "false",
    intervalMinutes: Math.max(Number(process.env.JOBS_INTERVAL_MINUTES || 5), 1),
    inventoryExpiryAlertDays: Math.max(Number(process.env.INVENTORY_EXPIRY_ALERT_DAYS || 7), 1),
    auditRetentionDays: Math.max(Number(process.env.AUDIT_RETENTION_DAYS || 365), 30)
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET
  },
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || "",
    privateKey: process.env.VAPID_PRIVATE_KEY || "",
    subject: process.env.VAPID_SUBJECT || "mailto:info@passsna.com"
  },
  turnstile: {
    secretKey: process.env.TURNSTILE_SECRET_KEY?.startsWith("replace") ? "" : (process.env.TURNSTILE_SECRET_KEY || ""),
    siteKey: process.env.TURNSTILE_SITE_KEY?.startsWith("replace") ? "" : (process.env.TURNSTILE_SITE_KEY || "")
  },
  resend: {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.RESEND_FROM || "PaSSSna Restaurant <noreply@passsna.local>"
  },
  payment: {
    provider: process.env.PAYMENT_PROVIDER || "adapter",
    publicKey: process.env.PAYMENT_PUBLIC_KEY,
    secretKey: process.env.PAYMENT_SECRET_KEY,
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET
  }
};

export let restaurantConfig = {
  name: process.env.RESTAURANT_NAME || "PaSSSna Restaurant",
  tagline: "Taste the Passion",
  timeZone: process.env.RESTAURANT_TIMEZONE || "Asia/Colombo",
  contactEmail: process.env.RESTAURANT_EMAIL || "contact@passsnarestaurant.lk",
  contactPhone: process.env.RESTAURANT_PHONE || "+94 11 234 5678",
  address: process.env.RESTAURANT_ADDRESS || "456 Main Road, Colombo 03, Sri Lanka",
  openingHourLines: parseOpeningHourLines(process.env.RESTAURANT_OPENING_HOURS),
  currency: process.env.CURRENCY || "LKR",
  currencySymbol: process.env.CURRENCY_SYMBOL || "LKR ",
  openingHours: {
    0: { open: 12, close: 21 },
    1: { open: 11, close: 22 },
    2: { open: 11, close: 22 },
    3: { open: 11, close: 22 },
    4: { open: 11, close: 22 },
    5: { open: 11, close: 23 },
    6: { open: 11, close: 23 }
  },
  reservation: {
    durationMinutes: 90,
    slotIntervalMinutes: 30,
    maxPartySize: 10,
    minAdvanceBookingHours: 2,
    maxAdvanceBookingDays: 30,
    archiveAfterDays: reservationArchiveAfterDays,
    confirmationRequired: true,
    depositEnabled: process.env.RESERVATION_DEPOSIT_ENABLED === "true",
    depositAmount: Number(process.env.RESERVATION_DEPOSIT_AMOUNT || 0),
    depositPerPerson: process.env.RESERVATION_DEPOSIT_PER_PERSON === "true"
  },
  dining: {
    sessionMinutes: Number(process.env.DINING_SESSION_MINUTES || 240),
    accessTokenHours: Number(process.env.DINING_ACCESS_TOKEN_HOURS || 24)
  },
  order: {
    deliveryCharge: Number(process.env.DELIVERY_CHARGE || 300),
    freeDeliveryThreshold: Number(process.env.FREE_DELIVERY_THRESHOLD || 5000),
    taxRate: Number(process.env.TAX_RATE || 8),
    serviceChargeRate: Number(process.env.SERVICE_CHARGE_RATE || 10),
    preparationTimeDefault: 30,
    deliveryTimeDefault: 45
  },
  bankTransfer: {
    bankName: process.env.BANK_NAME || "Commercial Bank of Ceylon",
    branch: process.env.BANK_BRANCH || "Colombo 03",
    accountName: process.env.BANK_ACCOUNT_NAME || "PaSSSna Restaurant",
    accountNumber: process.env.BANK_ACCOUNT_NUMBER || "1234567890"
  },
  loyalty: {
    enabled: process.env.LOYALTY_ENABLED !== "false",
    pointsPerRupee: Number(process.env.LOYALTY_POINTS_PER_RUPEE || 0.05),
    pointsToRupeeRatio: Number(process.env.LOYALTY_POINTS_TO_RUPEE_RATIO || 100),
    minimumRedemptionPoints: Number(process.env.LOYALTY_MIN_REDEMPTION_POINTS || 500),
    defaultRewards: process.env.LOYALTY_DEFAULT_REWARDS ? (() => { try { return JSON.parse(process.env.LOYALTY_DEFAULT_REWARDS); } catch { /* fall through */ } })() : [
      { name: "LKR 250 Discount", description: "Use on any checkout order.", pointsCost: 500, type: "discount_amount", value: 250 },
      { name: "10% Loyalty Discount", description: "Percentage discount reward for your next meal.", pointsCost: 900, type: "discount_percent", value: 10 },
      { name: "Free Dessert Counter Treat", description: "Show this code to staff and claim a dessert reward.", pointsCost: 1200, type: "free_item", value: 1 }
    ]
  },
  customMeal: {
    minPrice: Number(process.env.CUSTOM_MEAL_MIN_PRICE || 0),
    maxPrice: Number(process.env.CUSTOM_MEAL_MAX_PRICE || 0),
    maxPerType: {
      base: Number(process.env.CUSTOM_MEAL_MAX_BASE || 1),
      protein: Number(process.env.CUSTOM_MEAL_MAX_PROTEIN || 3),
      vegetable: Number(process.env.CUSTOM_MEAL_MAX_VEGETABLE || 5),
      addon: Number(process.env.CUSTOM_MEAL_MAX_ADDON || 3)
    }
  }
};

export function setRestaurantConfig(newConfig) {
  restaurantConfig = newConfig;
}

const localHttpUrlPattern = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;
const localMongoPattern = /^mongodb(?:\+srv)?:\/\/(?:[^@/]+@)?(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;
const localDevOriginPattern = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;

export function isAllowedCorsOrigin(origin, { runtimeEnv = env } = {}) {
  if (!origin) return true;
  if ((runtimeEnv.clientUrls || []).includes(origin)) return true;
  if (origin.endsWith(".vercel.app") || origin.endsWith(".railway.app")) return true;
  return runtimeEnv.nodeEnv !== "production" && localDevOriginPattern.test(origin);
}

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

function equalsAny(value, placeholders) {
  const normalized = String(value || "").trim().toLowerCase();
  return placeholders.map((item) => String(item).trim().toLowerCase()).includes(normalized);
}

function looksLikePlaceholder(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized.includes("...") ||
    normalized.includes("replace-") ||
    normalized.includes("your-") ||
    normalized.includes("@example.") ||
    normalized.includes(".example") ||
    normalized.includes("example.com");
}

export function isLaunchPlaceholder(value, placeholders = []) {
  return equalsAny(value, placeholders) || looksLikePlaceholder(value);
}

function missingOrPlaceholder(value, placeholders = []) {
  return isBlank(value) || isLaunchPlaceholder(value, placeholders);
}

export function productionConfigIssues({ runtimeEnv = env, restaurant = restaurantConfig } = {}) {
  const issues = [];
  const clientUrls = Array.isArray(runtimeEnv.clientUrls) ? runtimeEnv.clientUrls : [];
  const urlsToCheck = [
    ["CLIENT_URL", runtimeEnv.clientUrl || clientUrls[0]],
    ["ADMIN_URL", runtimeEnv.adminUrl],
    ["SERVER_URL", runtimeEnv.serverUrl]
  ];

  for (const [label, value] of urlsToCheck) {
    if (missingOrPlaceholder(value) || localHttpUrlPattern.test(String(value))) {
      issues.push(`${label} must be set to the deployed HTTPS origin in production`);
    }
  }

  if (!runtimeEnv.jwtSecret || ["local-passsna-dev-secret", "replace-with-a-long-local-secret"].includes(runtimeEnv.jwtSecret) || runtimeEnv.jwtSecret.length < 16) {
    issues.push("JWT_SECRET is weak, default, or too short");
  }

  if (missingOrPlaceholder(runtimeEnv.mongoUri) || localMongoPattern.test(String(runtimeEnv.mongoUri))) {
    issues.push("MONGO_URI must point to a monitored production MongoDB deployment");
  }

  if (
    !runtimeEnv.adminPassword ||
    !runtimeEnv.adminDiningPassword ||
    runtimeEnv.adminPassword === "PaSSSna_log" ||
    runtimeEnv.adminDiningPassword === "PaSSSna_log" ||
    runtimeEnv.adminPassword.length < 10 ||
    runtimeEnv.adminDiningPassword.length < 10
  ) {
    issues.push("ADMIN_PASSWORD and ADMIN_PASSWORD_FOR_DINING must be changed from development defaults");
  }

  if (!runtimeEnv.cloudinary?.cloudName || !runtimeEnv.cloudinary?.apiKey || !runtimeEnv.cloudinary?.apiSecret) {
    issues.push("Cloudinary cloud name, API key, and API secret are required for production media uploads");
  }

  if (!runtimeEnv.resend?.apiKey || missingOrPlaceholder(runtimeEnv.resend?.from, ["PaSSSna Restaurant <noreply@passsna.local>"])) {
    issues.push("Resend API key and production sender address are required for email notifications");
  }

  if (!runtimeEnv.payment?.webhookSecret) {
    issues.push("PAYMENT_WEBHOOK_SECRET is required in production mode");
  }

  if (!runtimeEnv.deliveryPolicyExplicit) {
    issues.push("DELIVERY_CHARGE and FREE_DELIVERY_THRESHOLD must be explicitly set to the approved launch policy");
  }

  if (missingOrPlaceholder(restaurant.contactEmail, ["info@passsna.com"])) {
    issues.push("RESTAURANT_EMAIL must be replaced with the approved launch contact email");
  }
  if (missingOrPlaceholder(restaurant.contactPhone, ["+1 (555) 123-4567", "+94..."])) {
    issues.push("RESTAURANT_PHONE must be replaced with the approved launch phone number");
  }
  if (missingOrPlaceholder(restaurant.address, ["123 Gourmet Street, Food City", "..."])) {
    issues.push("RESTAURANT_ADDRESS must be replaced with the approved launch address");
  }
  if (missingOrPlaceholder(runtimeEnv.restaurantOpeningHoursText, [defaultOpeningHoursText])) {
    issues.push("RESTAURANT_OPENING_HOURS must be set to the approved launch opening-hours text");
  }

  const bank = restaurant.bankTransfer || {};
  if (
    missingOrPlaceholder(bank.bankName, ["Commercial Bank"]) ||
    missingOrPlaceholder(bank.branch, ["Pelawatta"]) ||
    missingOrPlaceholder(bank.accountName, ["PaSSSna Restaurant (Pvt) Ltd"]) ||
    missingOrPlaceholder(bank.accountNumber, ["0012345678"])
  ) {
    issues.push("BANK_NAME, BANK_BRANCH, BANK_ACCOUNT_NAME, and BANK_ACCOUNT_NUMBER must use approved production bank-transfer details");
  }

  return issues;
}

export function getSentryDsn() {
  return process.env.SENTRY_DSN || null;
}

export function checkProductionConfig() {
  if (env.nodeEnv !== "production") return;
  if (process.env.SKIP_PROD_CONFIG_CHECK === "true") return;
  const issues = productionConfigIssues();
  if (issues.length > 0) {
    console.warn("⚠️ Production configuration warnings detected:");
    issues.forEach((msg) => console.warn(`  - ${msg}`));
    if (process.env.STRICT_PROD_CHECK === "true") {
      throw new Error("Server cannot start in strict production mode with unsafe configuration. Fix the issues above or set STRICT_PROD_CHECK=false.");
    } else {
      console.warn("⚠️ Continuing server startup in demo/standard production mode.");
    }
  }
}
