import { describe, expect, it, vi } from "vitest";
import {
  calculateTotals,
  cleanExternalUrl,
  cleanInternalPath,
  detectImageMime,
  diningCode,
  emit,
  findBestTableCombination,
  makeOrderNumber,
  makePdfBuffer,
  makeReservationNumber,
  promotionEligibleSubtotal,
  restaurantDate,
  restaurantDateTime,
  restaurantDayBounds,
  reservationBookingWindowReason,
  reservationHoldsTableSlots,
  reservationTableSlotKeys,
  siteUrl,
  slugify,
  xmlEscape
} from "./utils.js";
import { birthdayCustomerQueryForDate, inventoryStatusFor, previousRestaurantDate, terminalReservationArchiveQuery } from "./jobs.js";

describe("PaSSSna server utilities", () => {
  it("slugifies menu names", () => {
    expect(slugify("Rice & Curry - Chicken")).toBe("rice-curry-chicken");
  });

  it("escapes XML special characters", () => {
    expect(xmlEscape('<hello>&" world')).toBe("&lt;hello&gt;&amp;&quot; world");
    expect(xmlEscape("safe text")).toBe("safe text");
    expect(xmlEscape()).toBe("");
  });
  it("builds site URLs from the configured client URL", () => {
    expect(siteUrl("/menu")).toMatch(/^https?:\/\/.+\/menu$/);
  });
  it("sanitizes editable interface links before publishing", () => {
    expect(cleanInternalPath("/menu?category=drink", "/menu")).toBe("/menu?category=drink");
    expect(cleanInternalPath("https://example.com/phish", "/menu")).toBe("/menu");
    expect(cleanInternalPath("//example.com/phish", "/menu")).toBe("/menu");
    expect(cleanExternalUrl("https://instagram.com/passsna")).toBe("https://instagram.com/passsna");
    expect(cleanExternalUrl("javascript:alert(1)")).toBe("");
    expect(cleanExternalUrl("#")).toBe("");
  });

  it("generates traceable document numbers", () => {
    expect(makeOrderNumber()).toMatch(/^ORD-\d{8}-[A-Z0-9]{8}$/);
    expect(makeReservationNumber()).toMatch(/^RES-\d{8}-[A-Z0-9]{8}$/);
    expect(diningCode(12)).toMatch(/^T12-[A-Z0-9]{8}$/);
  });

  it("uses the restaurant timezone for operating dates", () => {
    expect(restaurantDate(new Date("2026-06-01T21:30:00.000Z"))).toBe("2026-06-02");
    expect(restaurantDateTime("2026-06-02", "09:00").toISOString()).toBe("2026-06-02T03:30:00.000Z");
    expect(restaurantDayBounds("2026-06-02").start.toISOString()).toBe("2026-06-01T18:30:00.000Z");
    expect(restaurantDayBounds("2026-06-02").endExclusive.toISOString()).toBe("2026-06-02T18:30:00.000Z");
    expect(previousRestaurantDate(new Date("2026-06-02T18:45:00.000Z"))).toBe("2026-06-02");
  });

  it("enforces the public reservation booking window", () => {
    const now = new Date("2026-06-02T04:00:00.000Z");
    expect(reservationBookingWindowReason(new Date("2026-06-02T05:59:59.000Z"), { now, minAdvanceHours: 2, maxAdvanceDays: 30 })).toContain("2 hours");
    expect(reservationBookingWindowReason(new Date("2026-06-02T06:00:00.000Z"), { now, minAdvanceHours: 2, maxAdvanceDays: 30 })).toBeNull();
    expect(reservationBookingWindowReason(new Date("2026-07-03T04:00:01.000Z"), { now, minAdvanceHours: 2, maxAdvanceDays: 30 })).toContain("30 days");
  });

  it("keeps inventory status labels aligned with stock levels", () => {
    expect(inventoryStatusFor(0, 5)).toBe("out_of_stock");
    expect(inventoryStatusFor(3, 5)).toBe("low_stock");
    expect(inventoryStatusFor(8, 5)).toBe("in_stock");
  });

  it("archives only terminal reservations after the retention window", () => {
    const query = terminalReservationArchiveQuery(new Date("2026-06-03T00:00:00.000Z"), 180);
    expect(query.status.$in).toEqual(["completed", "cancelled", "rejected", "no_show"]);
    expect(query.archivedAt).toBeNull();
    expect(query.$or[0].endAt.$lte.toISOString()).toBe("2025-12-05T00:00:00.000Z");
    expect(query.$or[1].updatedAt.$lte.toISOString()).toBe("2025-12-05T00:00:00.000Z");
  });

  it("targets active birthday customers once per restaurant year", () => {
    const query = birthdayCustomerQueryForDate("2026-06-03");
    expect(query.role).toBe("customer");
    expect(query.dateOfBirth.$regex).toBe("^\\d{4}-06-03$");
    expect(query.$or[1].birthdayLastSentYear.$ne).toBe(2026);
  });

  it("calculates restaurant totals with tax and service", async () => {
    const totals = await calculateTotals(
      [
        { name: "Kottu", subtotal: 1000 },
        { name: "Faluda", subtotal: 500 }
      ],
      null,
      "takeaway"
    );
    expect(totals.subtotal).toBe(1500);
    expect(totals.taxAmount).toBe(120);
    expect(totals.serviceCharge).toBe(150);
    expect(totals.deliveryCharge).toBe(0);
    expect(totals.total).toBe(1770);
  });

  it("calculates promo eligible subtotal by category and excluded items", () => {
    const items = [
      { menuItem: "507f1f77bcf86cd799439011", category: "dessert", subtotal: 600 },
      { menuItem: "507f1f77bcf86cd799439012", category: "main", subtotal: 1800 },
      { menuItem: "507f1f77bcf86cd799439013", category: "dessert", subtotal: 500 }
    ];
    expect(promotionEligibleSubtotal({ applicableCategories: ["dessert"] }, items)).toBe(1100);
    expect(promotionEligibleSubtotal({ applicableCategories: ["dessert"], excludedItems: ["507f1f77bcf86cd799439013"] }, items)).toBe(600);
    expect(promotionEligibleSubtotal({ applicableCategories: ["drink"] }, items)).toBe(0);
  });

  it("waives delivery charges at the configured free-delivery threshold", async () => {
    const charged = await calculateTotals([{ name: "Tea", subtotal: 10 }], null, "delivery");
    const free = await calculateTotals([{ name: "Family meal", subtotal: 6000 }], null, "delivery");
    expect(charged.deliveryCharge).toBe(300);
    expect(free.deliveryCharge).toBe(0);
  });

  it("rejects invalid quantities before totals are calculated", async () => {
    await expect(calculateTotals([{ name: "Kottu", price: 1000, quantity: -1 }], null, "takeaway")).rejects.toThrow("quantity must be between 1 and 50");
  });

  it("detects real image signatures instead of trusting upload headers", () => {
    expect(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xee, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]))).toBe("image/jpeg");
    expect(detectImageMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]))).toBe("image/png");
    expect(detectImageMime(Buffer.from("GIF87a\x00\x00\x00\x00\x00\x00"))).toBe("image/gif");
    expect(detectImageMime(Buffer.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(detectImageMime(Buffer.from("<script>alert(1)</script>"))).toBeNull();
    expect(detectImageMime(Buffer.alloc(0))).toBeNull();
  });

  it("renders PDFs from lines or legacy rows without crashing", async () => {
    const fromLines = await makePdfBuffer({ title: "Invoice", lines: ["Total: 100"] });
    const fromRows = await makePdfBuffer({ title: "Order", rows: ["1 x Kottu"] });
    expect(fromLines.subarray(0, 4).toString()).toBe("%PDF");
    expect(fromRows.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("keeps a typical premium bank-transfer invoice on one A4 page", async () => {
    const invoice = await makePdfBuffer({
      title: "PaSSSna Invoice ORD-PREMIUM-PROOF",
      order: {
        orderNumber: "ORD-PREMIUM-PROOF",
        customerName: "NJ ANU",
        customerPhone: "+94770000000",
        orderType: "dine_in",
        paymentMethod: "bank_transfer",
        paymentStatus: "pending",
        status: "preparing",
        reservationNumber: "RES-PROOF",
        createdAt: new Date("2026-06-02T06:00:00.000Z"),
        bankTransfer: { bankName: "Commercial Bank", branch: "Pelawatta", accountNumber: "0012345678", reference: "PASSNA-PROOF" },
        items: [
          { name: "Fish Cutlet", quantity: 1, size: "Regular", flavor: "Mild", subtotal: 450 },
          { name: "Rice & Curry - Chicken", quantity: 2, size: "Large", flavor: "Spicy", subtotal: 3376 },
          { name: "Passion Fruit Mojito", quantity: 2, size: "Regular", flavor: "Mint Splash", subtotal: 1160 }
        ],
        totals: { subtotal: 4986, taxAmount: 398.88, serviceCharge: 498.6, deliveryCharge: 0, discountAmount: 500, total: 5383.48 }
      }
    });
    expect((invoice.toString("latin1").match(/\/Type \/Page\b/g) || []).length).toBe(1);
  });

  it("builds deterministic reservation table slot lock keys", () => {
    expect(
      reservationTableSlotKeys({
        tableNumbers: [5, 2, 2],
        startAt: new Date("2026-05-20T19:15:00.000Z"),
        endAt: new Date("2026-05-20T20:45:00.000Z")
      })
    ).toEqual([
      "2:2026-05-20T19:00:00.000Z",
      "2:2026-05-20T19:30:00.000Z",
      "2:2026-05-20T20:00:00.000Z",
      "2:2026-05-20T20:30:00.000Z",
      "5:2026-05-20T19:00:00.000Z",
      "5:2026-05-20T19:30:00.000Z",
      "5:2026-05-20T20:00:00.000Z",
      "5:2026-05-20T20:30:00.000Z"
    ]);
  });

  it("only active reservation statuses hold table slots", () => {
    expect(reservationHoldsTableSlots("pending")).toBe(true);
    expect(reservationHoldsTableSlots("confirmed")).toBe(true);
    expect(reservationHoldsTableSlots("seated")).toBe(true);
    expect(reservationHoldsTableSlots("cancelled")).toBe(false);
    expect(reservationHoldsTableSlots("completed")).toBe(false);
  });

  it("finds the fewest reservation tables before minimizing unused seats", () => {
    const tables = [
      { tableNumber: 1, capacity: 2 },
      { tableNumber: 2, capacity: 3 },
      { tableNumber: 3, capacity: 4 },
      { tableNumber: 4, capacity: 5 }
    ];

    expect(findBestTableCombination(tables, 7).map((table) => table.tableNumber)).toEqual([1, 4]);
  });

  it("optimizes additional reservation tables around required selections", () => {
    const tables = [
      { tableNumber: 1, capacity: 2 },
      { tableNumber: 2, capacity: 3 },
      { tableNumber: 3, capacity: 4 },
      { tableNumber: 4, capacity: 5 }
    ];

    expect(findBestTableCombination(tables, 6, 4, [1]).map((table) => table.tableNumber)).toEqual([1, 3]);
  });

  it("respects the maximum reservation table combination size", () => {
    const tables = [
      { tableNumber: 1, capacity: 2 },
      { tableNumber: 2, capacity: 2 },
      { tableNumber: 3, capacity: 2 },
      { tableNumber: 4, capacity: 2 },
      { tableNumber: 5, capacity: 2 }
    ];

    expect(findBestTableCombination(tables, 10, 4)).toEqual([]);
  });
});

describe("emit", () => {
  it("returns early when io is not set", () => {
    const req = { app: { get: vi.fn().mockReturnValue(null) } };
    const result = emit(req, "orders", "order:new", {});
    expect(result).toBeUndefined();
  });

  it("returns early when room does not exist", () => {
    const io = { sockets: { adapter: { rooms: { get: vi.fn().mockReturnValue(undefined) } } } };
    const req = { app: { get: vi.fn().mockReturnValue(io) } };
    const result = emit(req, "orders", "order:new", {});
    expect(result).toBeUndefined();
  });

  it("returns early when room size is zero", () => {
    const room = { size: 0 };
    const io = { sockets: { adapter: { rooms: { get: vi.fn().mockReturnValue(room) } } }, to: vi.fn() };
    const req = { app: { get: vi.fn().mockReturnValue(io) } };
    const result = emit(req, "orders", "order:new", {});
    expect(result).toBeUndefined();
    expect(io.to).not.toHaveBeenCalled();
  });

  it("emits when room has subscribers", () => {
    const room = { size: 2 };
    const emitSpy = vi.fn();
    const io = { sockets: { adapter: { rooms: { get: vi.fn().mockReturnValue(room) } } }, to: vi.fn().mockReturnValue({ emit: emitSpy }) };
    const req = { app: { get: vi.fn().mockReturnValue(io) } };
    emit(req, "orders", "order:new", { orderId: 123 });
    expect(io.to).toHaveBeenCalledWith("orders");
    expect(emitSpy).toHaveBeenCalledWith("order:new", { orderId: 123 });
  });
});
