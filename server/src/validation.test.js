import { describe, expect, it } from "vitest";
import { isAllowedCorsOrigin, isLaunchPlaceholder, productionConfigIssues } from "./config.js";
import { setAuthCookie } from "./middleware.js";
import { formatZodError, isUsefulPhoneNumber, schemas, validateAdminPayload } from "./validation.js";

describe("request validation schemas", () => {
  it("normalizes checkout payloads and rejects empty carts", () => {
    const parsed = schemas.checkout.parse({
      items: [{ name: "Kottu", quantity: "2", price: "1200" }],
      orderType: "takeaway",
      paymentMethod: "cash_on_delivery",
      customerEmail: ""
    });

    expect(parsed.items[0].quantity).toBe(2);
    expect(parsed.customerEmail).toBeUndefined();

    const invalid = schemas.checkout.safeParse({ items: [] });
    expect(invalid.success).toBe(false);
    expect(formatZodError(invalid.error)).toMatchObject({ items: "Cart items are required" });
  });

  it("keeps reservation dates, times, and party sizes in valid ranges", () => {
    expect(schemas.reservation.safeParse({
      reservationDate: "2026-05-22",
      reservationTime: "19:00",
      numberOfPeople: "6"
    }).success).toBe(true);

    const invalid = schemas.reservation.safeParse({
      reservationDate: "22-05-2026",
      reservationTime: "7pm",
      numberOfPeople: 99
    });
    expect(invalid.success).toBe(false);
    expect(formatZodError(invalid.error)).toMatchObject({
      reservationDate: "Date must be YYYY-MM-DD",
      reservationTime: "Time must be HH:MM"
    });
  });

  it("rejects fake phone numbers for checkout and reservations", () => {
    expect(isUsefulPhoneNumber("0778699004")).toBe(true);
    expect(isUsefulPhoneNumber("+94 77 869 9004")).toBe(true);
    expect(isUsefulPhoneNumber("0777777777")).toBe(false);
    expect(isUsefulPhoneNumber("0771234567")).toBe(false);
    expect(isUsefulPhoneNumber("1212121212")).toBe(false);

    expect(schemas.checkout.safeParse({
      items: [{ name: "Kottu", quantity: 1, price: 1200 }],
      customerPhone: "0771234567"
    }).success).toBe(false);
    expect(schemas.reservation.safeParse({
      reservationDate: "2026-05-22",
      reservationTime: "19:00",
      numberOfPeople: 2,
      customerPhone: "0778699004"
    }).success).toBe(true);
    expect(schemas.reservation.safeParse({
      reservationDate: "2026-05-22",
      reservationTime: "19:00",
      numberOfPeople: 2,
      customerPhone: "1111111111"
    }).success).toBe(false);
  });

  it("accepts future scheduled checkout times and rejects past times", () => {
    const checkout = {
      items: [{ name: "Kottu", quantity: 1, price: 1200 }],
      scheduledFor: new Date(Date.now() + 3600000).toISOString()
    };
    expect(schemas.checkout.safeParse(checkout).success).toBe(true);
    expect(schemas.checkout.safeParse({ ...checkout, scheduledFor: new Date(Date.now() - 3600000).toISOString() }).success).toBe(false);
  });

  it("requires useful contact messages", () => {
    const invalid = schemas.contact.safeParse({ name: "A", email: "bad", message: "hi" });
    expect(invalid.success).toBe(false);
    expect(formatZodError(invalid.error)).toMatchObject({
      email: "A valid email address is required",
      message: "Message must be at least 5 characters"
    });
  });

  it("requires the current password and a strong-enough replacement", () => {
    expect(schemas.profilePassword.safeParse({ currentPassword: "old-pass", password: "New-Pass-123!" }).success).toBe(true);
    const invalid = schemas.profilePassword.safeParse({ currentPassword: "", password: "short" });
    expect(invalid.success).toBe(false);
    expect(formatZodError(invalid.error)).toMatchObject({
      currentPassword: "Current password is required",
      password: "Password must contain at least one special character"
    });
  });

  it("accepts optional customer birth dates only in YYYY-MM-DD format", () => {
    expect(schemas.register.safeParse({
      name: "Birthday Guest",
      email: "birthday@example.com",
      password: "Secret-Pass-123!",
      dateOfBirth: "1995-06-03"
    }).success).toBe(true);
    expect(schemas.profile.safeParse({ dateOfBirth: "1995-06-03" }).success).toBe(true);
    expect(schemas.profile.safeParse({ dateOfBirth: "03-06-1995" }).success).toBe(false);
  });

  it("requires validated dining QR access and useful product reviews", () => {
    expect(schemas.diningLogin.safeParse({ tableNumber: "4", accessToken: "temporary-table-token" }).success).toBe(true);
    expect(schemas.diningLogin.safeParse({ tableNumber: 0, accessToken: "" }).success).toBe(false);

    expect(schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: "5", comment: "Excellent dish" }).success).toBe(true);
    expect(schemas.review.safeParse({ menuItem: "bad-id", rating: 9, comment: "x" }).success).toBe(false);
  });

  it("rejects empty menu suggestion searches", () => {
    expect(schemas.menuSearch.safeParse({ q: "rice" }).success).toBe(true);
    expect(schemas.menuSearch.safeParse({ q: "" }).success).toBe(false);
    expect(schemas.menuSearch.safeParse({ q: "x" }).success).toBe(false);
  });

  it("validates staff shift assignments before upsert", () => {
    expect(schemas.shiftSchedule.safeParse({ staff: "507f1f77bcf86cd799439011", shiftDate: "2026-06-02", startTime: "09:00", endTime: "17:00", type: "regular", status: "approved" }).success).toBe(true);
    expect(schemas.shiftSchedule.safeParse({ staff: "bad-id", shiftDate: "tomorrow", startTime: "9", endTime: "17:00" }).success).toBe(false);
    expect(schemas.shiftSchedule.safeParse({ staff: "507f1f77bcf86cd799439011", shiftDate: "2026-06-02", startTime: "17:00", endTime: "09:00" }).success).toBe(false);
  });

  it("validates persisted staff performance reviews", () => {
    expect(schemas.staffPerformanceReview.safeParse({
      reviewDate: "2026-06-03",
      rating: "4",
      summary: "Strong service and punctual shift completion.",
      status: "shared",
      nextReviewDate: "2026-09-03"
    }).success).toBe(true);
    expect(schemas.staffPerformanceReview.safeParse({
      reviewDate: "03-06-2026",
      rating: 8,
      summary: "",
      status: "published"
    }).success).toBe(false);
  });

  it("accepts the legacy cleaner staff role in admin forms", () => {
    expect(validateAdminPayload("staff", {
      name: "Clean Team",
      email: "cleaner@passsna.local",
      role: "cleaner"
    }).success).toBe(true);
  });

  it("exposes all implemented promotion modes in admin forms", () => {
    const base = { promoCode: "SAVE10", name: "Save ten", discountValue: 10 };
    expect(validateAdminPayload("promotions", { ...base, type: "percentage" }).success).toBe(true);
    expect(validateAdminPayload("promotions", { ...base, type: "fixed" }).success).toBe(true);
    expect(validateAdminPayload("promotions", { ...base, type: "free_item", freeItem: "507f1f77bcf86cd799439011", freeItemQuantity: 1 }).success).toBe(true);
    expect(validateAdminPayload("promotions", { ...base, type: "bogo" }).success).toBe(true);
    expect(validateAdminPayload("promotions", { ...base, type: "free_item", freeItem: "bad-id" }).success).toBe(false);
  });

  it("validates promotion category targets and excluded item ids", () => {
    const targeted = {
      promoCode: "DESSERT10",
      name: "Dessert ten",
      type: "percentage",
      discountValue: 10,
      applicableCategories: ["dessert"],
      excludedItems: ["507f1f77bcf86cd799439011"]
    };
    expect(validateAdminPayload("promotions", targeted).success).toBe(true);
    expect(validateAdminPayload("promotions", { ...targeted, excludedItems: ["bad-id"] }).success).toBe(false);
  });

  it("validates admin custom ingredient catalog entries", () => {
    expect(validateAdminPayload("custom-ingredients", {
      name: "Roasted vegetables",
      type: "vegetable",
      price: "250",
      isAvailable: true
    }).success).toBe(true);
    expect(validateAdminPayload("custom-ingredients", {
      name: "",
      type: "sauce",
      price: -1
    }).success).toBe(false);
  });

  it("validates menu inventory recipe rows for loyalty and kitchen deductions", () => {
    const base = {
      name: "Recipe Dessert",
      category: "dessert",
      basePrice: 500,
      inventoryRecipe: [
        { inventory: "507f1f77bcf86cd799439011", name: "Coconut Milk", quantity: "0.08", unit: "l" }
      ]
    };
    expect(validateAdminPayload("menu", base).success).toBe(true);
    expect(validateAdminPayload("menu", {
      ...base,
      inventoryRecipe: [{ inventory: "bad-id", quantity: 0 }]
    }).success).toBe(false);
  });

  it("keeps remember-me login cookies opt-in", () => {
    const calls = [];
    const res = { cookie: (...args) => calls.push(args) };
    setAuthCookie(res, "session-token");
    setAuthCookie(res, "persistent-token", { rememberMe: true });
    expect(calls[0][2].maxAge).toBeUndefined();
    expect(calls[1][2].maxAge).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("blocks production launch with development placeholders", () => {
    const placeholderIssues = productionConfigIssues({
      runtimeEnv: {
        clientUrl: "http://localhost:5183",
        clientUrls: ["http://localhost:5183"],
        adminUrl: "http://localhost:5174",
        serverUrl: "http://localhost:5000",
        mongoUri: "mongodb://127.0.0.1:27017/passsna_mern",
        jwtSecret: "replace-with-a-long-local-secret",
        adminPassword: "PaSSSna_log",
        adminDiningPassword: "PaSSSna_log",
        deliveryPolicyExplicit: false,
        cloudinary: {},
        resend: { from: "PaSSSna Restaurant <noreply@passsna.local>" },
        payment: {}
      },
      restaurant: {
        contactEmail: "info@passsna.com",
        contactPhone: "+1 (555) 123-4567",
        address: "123 Gourmet Street, Food City",
        bankTransfer: {
          bankName: "Commercial Bank",
          branch: "Pelawatta",
          accountName: "PaSSSna Restaurant (Pvt) Ltd",
          accountNumber: "0012345678"
        }
      }
    });
    expect(placeholderIssues.length).toBeGreaterThan(8);
    expect(placeholderIssues.join(" ")).toContain("RESTAURANT_PHONE");
    expect(placeholderIssues.join(" ")).toContain("BANK_NAME");

    expect(productionConfigIssues({
      runtimeEnv: {
        clientUrl: "https://passsna.lk",
        clientUrls: ["https://passsna.lk", "https://admin.passsna.lk"],
        adminUrl: "https://admin.passsna.lk",
        serverUrl: "https://api.passsna.lk",
        mongoUri: "mongodb+srv://user:pass@cluster.mongodb.net/passsna",
        jwtSecret: "a-production-secret-at-least-16-chars",
        adminPassword: "changed-admin-password",
        adminDiningPassword: "changed-dining-password",
        restaurantOpeningHoursText: "Monday - Friday=11 AM - 10 PM|Saturday - Sunday=12 PM - 9 PM",
        deliveryPolicyExplicit: true,
        cloudinary: { cloudName: "passsna", apiKey: "key", apiSecret: "secret" },
        resend: { apiKey: "re_test", from: "PaSSSna Restaurant <hello@passsna.lk>" },
        payment: { webhookSecret: "whsec_live" }
      },
      restaurant: {
        contactEmail: "hello@passsna.lk",
        contactPhone: "+94 77 123 4567",
        address: "42 Lake Road, Colombo",
        bankTransfer: {
          bankName: "Approved Bank",
          branch: "Colombo",
          accountName: "PaSSSna Foods Pvt Ltd",
          accountNumber: "9876543210"
        }
      }
    })).toEqual([]);
  });

  it("recognizes launch placeholder-shaped public values", () => {
    expect(isLaunchPlaceholder("123 Gourmet Street, Food City", ["123 Gourmet Street, Food City"])).toBe(true);
    expect(isLaunchPlaceholder("https://your-customer-domain.com")).toBe(true);
    expect(isLaunchPlaceholder("hello@passsna.lk")).toBe(false);
  });

  it("keeps production CORS strict while allowing flexible local dev ports", () => {
    const runtimeEnv = {
      nodeEnv: "development",
      clientUrls: ["http://localhost:5183", "https://customer.passsna.lk"]
    };
    expect(isAllowedCorsOrigin(undefined, { runtimeEnv })).toBe(true);
    expect(isAllowedCorsOrigin("http://127.0.0.1:5290", { runtimeEnv })).toBe(true);
    expect(isAllowedCorsOrigin("http://localhost:5291", { runtimeEnv })).toBe(true);
    expect(isAllowedCorsOrigin("https://evil.example", { runtimeEnv })).toBe(false);
    expect(isAllowedCorsOrigin("http://127.0.0.1:5290", { runtimeEnv: { ...runtimeEnv, nodeEnv: "production" } })).toBe(false);
    expect(isAllowedCorsOrigin("https://customer.passsna.lk", { runtimeEnv: { ...runtimeEnv, nodeEnv: "production" } })).toBe(true);
  });
});
