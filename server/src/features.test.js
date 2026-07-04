import { describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { env, restaurantConfig } from "./config.js";
import { signUser, requireAuth, requireRole, serializeUser, requireTurnstile, isTokenBlacklisted, validateProductionConfig } from "./middleware.js";
import { schemas, formatZodError } from "./validation.js";
import { createPaymentIntent, uploadBufferToCloudinary, sendMail } from "./integrations.js";
import { cartRemovePromo } from "./controllers/customer.js";
import { apiOk, emit } from "./utils.js";
import { cartSummary, normalizePaymentMethod, humanStatus, normalizeImagePayload, csvEscape } from "./routes/helpers.js";
import { TokenBlacklist } from "./models.js";

beforeAll(() => {
  env.turnstile = env.turnstile || {};
});

describe("password strength enforcement", () => {
  const strong = "Strong-Pass-123!";
  it("accepts strong passwords in register schema", () => {
    expect(schemas.register.safeParse({ name: "Test", email: "t@t.com", password: strong, agree: true }).success).toBe(true);
  });
  it("rejects passwords missing uppercase in register", () => {
    const r = schemas.register.safeParse({ name: "Test", email: "t@t.com", password: "weak-pass-123!", agree: true });
    expect(r.success).toBe(false);
    expect(formatZodError(r.error).password).toContain("uppercase");
  });
  it("rejects passwords missing lowercase in register", () => {
    const r = schemas.register.safeParse({ name: "Test", email: "t@t.com", password: "WEAK-PASS-123!", agree: true });
    expect(r.success).toBe(false);
    expect(formatZodError(r.error).password).toContain("lowercase");
  });
  it("rejects passwords missing digit in register", () => {
    const r = schemas.register.safeParse({ name: "Test", email: "t@t.com", password: "Weak-Pass-!!!", agree: true });
    expect(r.success).toBe(false);
    expect(formatZodError(r.error).password).toContain("digit");
  });
  it("rejects passwords missing special char in register", () => {
    const r = schemas.register.safeParse({ name: "Test", email: "t@t.com", password: "WeakPass1234", agree: true });
    expect(r.success).toBe(false);
    expect(formatZodError(r.error).password).toContain("special character");
  });
  it("rejects short passwords in register", () => {
    const r = schemas.register.safeParse({ name: "Test", email: "t@t.com", password: "Ab1!", agree: true });
    expect(r.success).toBe(false);
  });
  it("enforces strong passwords in resetPassword schema", () => {
    expect(schemas.resetPassword.safeParse({ token: "abc", password: strong }).success).toBe(true);
    const r = schemas.resetPassword.safeParse({ token: "abc", password: "weak" });
    expect(r.success).toBe(false);
  });
  it("enforces strong passwords in profilePassword schema", () => {
    expect(schemas.profilePassword.safeParse({ currentPassword: "old", password: strong }).success).toBe(true);
    const r = schemas.profilePassword.safeParse({ currentPassword: "old", password: "weak" });
    expect(r.success).toBe(false);
  });
});

describe("review images schema", () => {
  it("accepts review without images", () => {
    expect(schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: 5, comment: "Great" }).success).toBe(true);
  });
  it("accepts up to 5 images", () => {
    const images = Array.from({ length: 5 }, (_, i) => ({ url: `https://example.com/img${i}.jpg` }));
    expect(schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: 5, comment: "Great", images }).success).toBe(true);
  });
  it("rejects more than 5 images", () => {
    const images = Array.from({ length: 6 }, (_, i) => ({ url: `https://example.com/img${i}.jpg` }));
    const r = schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: 5, comment: "Great", images });
    expect(r.success).toBe(false);
  });
  it("rejects image without url", () => {
    const images = [{ alt: "no url" }];
    const r = schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: 5, comment: "Great", images });
    expect(r.success).toBe(false);
  });
  it("accepts image with publicId and alt", () => {
    const images = [{ url: "https://example.com/img.jpg", publicId: "abc123", alt: "Food pic" }];
    expect(schemas.review.safeParse({ menuItem: "507f1f77bcf86cd799439011", rating: 5, comment: "Great", images }).success).toBe(true);
  });
});

describe("bulk operation validation schemas", () => {
  it("bulkOrderStatus requires ids and valid status", () => {
    expect(schemas.bulkOrderStatus.safeParse({ ids: ["abc"], status: "confirmed" }).success).toBe(true);
    expect(schemas.bulkOrderStatus.safeParse({ ids: [], status: "confirmed" }).success).toBe(false);
    expect(schemas.bulkOrderStatus.safeParse({ ids: ["abc"], status: "invalid" }).success).toBe(false);
  });
  it("bulkOrderStatus accepts optional note", () => {
    expect(schemas.bulkOrderStatus.safeParse({ ids: ["abc"], status: "cancelled", note: "Out of stock" }).success).toBe(true);
  });
  it("bulkRestock validates items", () => {
    expect(schemas.bulkRestock.safeParse({ items: [{ id: "abc", quantity: 5 }] }).success).toBe(true);
    expect(schemas.bulkRestock.safeParse({ items: [] }).success).toBe(false);
    const r = schemas.bulkRestock.safeParse({ items: [{ id: "abc", quantity: 0 }] });
    expect(r.success).toBe(false);
  });
  it("bulkRestock caps quantity", () => {
    const r = schemas.bulkRestock.safeParse({ items: [{ id: "abc", quantity: 1000001 }] });
    expect(r.success).toBe(false);
  });
  it("bulkRestock coerces string quantities", () => {
    const r = schemas.bulkRestock.safeParse({ items: [{ id: "abc", quantity: "5" }] });
    expect(r.success).toBe(true);
    expect(r.data.items[0].quantity).toBe(5);
  });
  it("bulkToggleMenuAvailability requires ids", () => {
    expect(schemas.bulkToggleMenuAvailability.safeParse({ ids: ["abc"] }).success).toBe(true);
    expect(schemas.bulkToggleMenuAvailability.safeParse({ ids: ["abc"], isAvailable: true }).success).toBe(true);
    expect(schemas.bulkToggleMenuAvailability.safeParse({ ids: [], isAvailable: true }).success).toBe(false);
    expect(schemas.bulkToggleMenuAvailability.safeParse({ ids: ["abc"], isAvailable: "yes" }).success).toBe(false);
  });
});

describe("custom meal config", () => {
  it("has defaults for all settings", () => {
    expect(restaurantConfig.customMeal).toBeDefined();
    expect(restaurantConfig.customMeal.minPrice).toBeGreaterThanOrEqual(0);
    expect(restaurantConfig.customMeal.maxPrice).toBeGreaterThanOrEqual(0);
    expect(restaurantConfig.customMeal.maxPerType.base).toBeGreaterThan(0);
  });
});

describe("reservation deposit config", () => {
  it("has deposit settings", () => {
    expect(restaurantConfig.reservation).toBeDefined();
    expect(typeof restaurantConfig.reservation.depositEnabled).toBe("boolean");
    expect(typeof restaurantConfig.reservation.depositAmount).toBe("number");
    expect(typeof restaurantConfig.reservation.depositPerPerson).toBe("boolean");
  });
});

describe("serializeUser", () => {
  it("returns null for null/undefined", () => {
    expect(serializeUser(null)).toBeNull();
    expect(serializeUser(undefined)).toBeNull();
  });
  it("omits passwordHash", () => {
    const result = serializeUser({ _id: "abc", name: "Test", role: "customer", email: "t@t.com", passwordHash: "secret" });
    expect(result.passwordHash).toBeUndefined();
  });
  it("maps _id to id", () => {
    const result = serializeUser({ _id: "abc", name: "Test", role: "customer", email: "t@t.com" });
    expect(result.id).toBe("abc");
    expect(result._id).toBeUndefined();
  });
  it("exposes emailVerifiedAt", () => {
    const d = new Date();
    const result = serializeUser({ _id: "abc", name: "Test", role: "customer", email: "t@t.com", emailVerifiedAt: d });
    expect(result.emailVerifiedAt).toBeTruthy();
  });
  it("includes optional fields", () => {
    const result = serializeUser({ _id: "abc", name: "Test", role: "customer", email: "t@t.com", phone: "0771234567", loyaltyPoints: 100 });
    expect(result.phone).toBe("0771234567");
    expect(result.loyaltyPoints).toBe(100);
  });
});

describe("signUser", () => {
  it("produces a valid JWT", () => {
    const user = { _id: "507f1f77bcf86cd799439011", role: "customer", email: "test@passsna.lk" };
    const token = signUser(user);
    expect(typeof token).toBe("string");
    expect(token.split(".").length).toBe(3);
  });
  it("includes unique jti per call", () => {
    const user = { _id: "507f1f77bcf86cd799439011", role: "customer", email: "test@passsna.lk" };
    const t1 = signUser(user);
    const t2 = signUser(user);
    const p1 = JSON.parse(Buffer.from(t1.split(".")[1], "base64url").toString());
    const p2 = JSON.parse(Buffer.from(t2.split(".")[1], "base64url").toString());
    expect(p1.jti).not.toBe(p2.jti);
  });
});

describe("token blacklist checks", () => {
  it("queries the token blacklist collection", async () => {
    const lean = vi.fn().mockResolvedValue(null);
    const select = vi.fn(() => ({ lean }));
    const findOne = vi.spyOn(TokenBlacklist, "findOne").mockReturnValue({ select });
    await expect(isTokenBlacklisted("test-jti")).resolves.toBe(false);
    expect(findOne).toHaveBeenCalledWith({ jti: "test-jti" });
    findOne.mockRestore();
  });
});

describe("requireAuth / requireRole", () => {
  it("calls next for active user", () => {
    const next = vi.fn();
    requireAuth({ user: { isActive: true } }, {}, next);
    expect(next).toHaveBeenCalledOnce();
  });
  it("returns 401 when missing user", () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    requireAuth({}, { status, json }, vi.fn());
    expect(status).toHaveBeenCalledWith(401);
  });
  it("returns 403 when inactive", () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    requireAuth({ user: { isActive: false } }, { status, json }, vi.fn());
    expect(status).toHaveBeenCalledWith(403);
  });
  it("requireRole calls next on match", () => {
    const next = vi.fn();
    requireRole("admin")({ user: { role: "admin" } }, {}, next);
    expect(next).toHaveBeenCalledOnce();
  });
  it("requireRole returns 403 on mismatch", () => {
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    requireRole("admin")({ user: { role: "customer" } }, { status, json }, vi.fn());
    expect(status).toHaveBeenCalledWith(403);
  });
  it("requireRole accepts multiple roles", () => {
    const next = vi.fn();
    requireRole("admin", "staff")({ user: { role: "staff" } }, {}, next);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe("requireTurnstile", () => {
  const prevSecret = env.turnstile?.secretKey;
  afterAll(() => { env.turnstile.secretKey = prevSecret; });

  it("skips when no secret configured", () => {
    env.turnstile.secretKey = "";
    const next = vi.fn();
    requireTurnstile({ body: {}, headers: {} }, {}, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it("returns 422 when token missing", () => {
    env.turnstile.secretKey = "test-key";
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    requireTurnstile({ body: {}, headers: {}, ip: "127.0.0.1" }, { status, json }, vi.fn());
    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "Security check required" }));
  });

  it("calls next on valid turnstile response", async () => {
    env.turnstile.secretKey = "test-key";
    const mockFetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: true }) });
    vi.stubGlobal("fetch", mockFetch);
    const next = vi.fn();
    requireTurnstile({ body: { "cf-turnstile-response": "valid" }, headers: {}, ip: "127.0.0.1" }, {}, next);
    await new Promise(process.nextTick);
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it("returns 422 on failed verification", async () => {
    env.turnstile.secretKey = "test-key";
    const mockFetch = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ success: false }) });
    vi.stubGlobal("fetch", mockFetch);
    const status = vi.fn().mockReturnThis();
    const json = vi.fn();
    requireTurnstile({ body: { "cf-turnstile-response": "bad" }, headers: {}, ip: "127.0.0.1" }, { status, json }, vi.fn());
    await new Promise(process.nextTick);
    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining("failed") }));
    vi.unstubAllGlobals();
  });

  it("calls next on fetch error (fail open)", async () => {
    env.turnstile.secretKey = "test-key";
    const mockFetch = vi.fn().mockRejectedValue(new Error("Network error"));
    vi.stubGlobal("fetch", mockFetch);
    const next = vi.fn();
    requireTurnstile({ body: { "cf-turnstile-response": "token" }, headers: {}, ip: "127.0.0.1" }, {}, next);
    await new Promise(process.nextTick);
    expect(next).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

describe("validateProductionConfig skips in dev", () => {
  it("skips when not production", () => {
    const next = vi.fn();
    validateProductionConfig({}, {}, next);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe("createPaymentIntent adapter mode", () => {
  it("returns adapter intent without live keys", async () => {
    const intent = await createPaymentIntent({
      order: { _id: "507f1f77bcf86cd799439011", orderNumber: "ORD-20260521-ABC12345", totals: { total: 2450 } },
      provider: "adapter"
    });
    expect(intent.provider).toBe("adapter");
    expect(intent.mode).toBe("adapter");
    expect(intent.providerReference).toBe("adapter-ORD-20260521-ABC12345");
    expect(intent.amount).toBe(2450);
  });
});

describe("uploadBufferToCloudinary local mode", () => {
  it("returns null when file is null", async () => {
    const result = await uploadBufferToCloudinary(null);
    expect(result).toBeNull();
  });
  it("returns local data URL in dev mode", async () => {
    const file = { buffer: Buffer.from("fake-image-data"), mimetype: "image/png", originalname: "test.png" };
    const result = await uploadBufferToCloudinary(file, "passsna/test");
    expect(result.url).toMatch(/^data:image\/png;base64,/);
    expect(result.publicId).toMatch(/^local-/);
  });
  it("throws 503 in production without cloudinary", async () => {
    const prevNodeEnv = env.nodeEnv;
    env.nodeEnv = "production";
    try {
      const file = { buffer: Buffer.from("fake"), mimetype: "image/jpeg" };
      await expect(uploadBufferToCloudinary(file)).rejects.toThrow("Cloudinary credentials");
    } finally {
      env.nodeEnv = prevNodeEnv;
    }
  });
});

describe("sendMail", () => {
  it("skips when no recipient", async () => {
    const result = await sendMail({ to: "", subject: "Test", html: "<p>hi</p>" });
    expect(result.skipped).toBe(true);
  });
  it("falls back to local log without api key", async () => {
    const result = await sendMail({ to: "test@test.com", subject: "Hello", html: "<p>hi</p>" });
    expect(result.local).toBe(true);
    expect(result.to).toBe("test@test.com");
  });
});

describe("cartRemovePromo", () => {
  it("always returns success", () => {
    const json = vi.fn();
    cartRemovePromo({}, { json }, vi.fn());
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });
});

describe("cartSummary helper", () => {
  it("returns empty summary for empty cart", () => {
    const result = cartSummary([]);
    expect(result).toEqual({ items: [], count: 0, subtotal: 0 });
  });
  it("calculates count and subtotal", () => {
    const cart = [{ price: 100, quantity: 2, subtotal: 200 }, { price: 50, quantity: 1, subtotal: 50 }];
    const result = cartSummary(cart);
    expect(result.count).toBe(3);
    expect(result.subtotal).toBe(250);
    expect(result.items).toBe(cart);
  });
  it("calculates subtotal when subtotal field is missing", () => {
    const cart = [{ price: 100, quantity: 3 }];
    const result = cartSummary(cart);
    expect(result.subtotal).toBe(300);
  });
  it("uses defaults when price or quantity is missing", () => {
    const cart = [{ name: "item" }];
    const result = cartSummary(cart);
    expect(result.subtotal).toBe(0);
  });
});

describe("controller error handling paths", () => {
  it("cartRemovePromo handles missing req gracefully", () => {
    const json = vi.fn();
    cartRemovePromo(null, { json }, vi.fn());
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  it("emit no-ops when io is not set on app", () => {
    const result = emit({ app: { get: () => null } }, "orders", "order:new", {});
    expect(result).toBeUndefined();
  });

  it("apiOk sends expected response shape", () => {
    const json = vi.fn();
    const status = vi.fn().mockReturnThis();
    apiOk({ status, json }, { id: 1 }, "test message");
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: { id: 1 }, message: "test message" }));
  });
});

describe("pure helper functions", () => {
  it("normalizePaymentMethod handles all aliases", () => {
    expect(normalizePaymentMethod("cod")).toBe("cash_on_delivery");
    expect(normalizePaymentMethod("cash_on_delivery")).toBe("cash_on_delivery");
    expect(normalizePaymentMethod("cash")).toBe("cash");
    expect(normalizePaymentMethod("card")).toBe("card");
    expect(normalizePaymentMethod("manual_card")).toBe("card");
    expect(normalizePaymentMethod("online")).toBe("online");
    expect(normalizePaymentMethod("bank_transfer")).toBe("bank_transfer");
  });
  it("normalizePaymentMethod defaults unknown methods", () => {
    expect(normalizePaymentMethod("bitcoin")).toBe("cash_on_delivery");
    expect(normalizePaymentMethod("")).toBe("cash_on_delivery");
  });
  it("humanStatus formats snake_case labels", () => {
    expect(humanStatus("out_for_delivery")).toBe("out for delivery");
    expect(humanStatus("")).toBe("");
  });
  it("normalizeImagePayload handles string URLs", () => {
    expect(normalizeImagePayload("https://example.com/img.jpg")).toEqual({ url: "https://example.com/img.jpg", alt: "PaSSSna media" });
    expect(normalizeImagePayload("")).toBeUndefined();
  });
  it("normalizeImagePayload passes through object payloads", () => {
    const obj = { url: "https://example.com/img.jpg", alt: "custom alt" };
    expect(normalizeImagePayload(obj)).toBe(obj);
  });
  it("csvEscape escapes special characters", () => {
    expect(csvEscape("simple")).toBe("simple");
    expect(csvEscape('has "quotes"')).toBe('"has ""quotes"""');
    expect(csvEscape("has,comma")).toBe('"has,comma"');
  });
  it("csvEscape handles Date objects", () => {
    const d = new Date("2026-06-01T00:00:00.000Z");
    expect(csvEscape(d)).toBe(d.toISOString());
  });
});
