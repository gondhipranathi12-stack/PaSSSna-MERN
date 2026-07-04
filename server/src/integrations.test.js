import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { env } from "./config.js";
import { createPaymentIntent, parsePaymentWebhook, stripeAmount } from "./integrations.js";

describe("stripeAmount zero-decimal currency handling", () => {
  it("multiplies by 100 for non-zero-decimal currencies", () => {
    expect(stripeAmount(24.50, "usd")).toBe(2450);
    expect(stripeAmount(10.99, "eur")).toBe(1099);
  });
  it("uses raw amount for zero-decimal currencies", () => {
    expect(stripeAmount(500, "lkr")).toBe(500);
    expect(stripeAmount(1500, "jpy")).toBe(1500);
    expect(stripeAmount(800, "krw")).toBe(800);
  });
  it("enforces minimum of 1 for zero-decimal currencies", () => {
    expect(stripeAmount(0, "lkr")).toBe(1);
    expect(stripeAmount(-5, "lkr")).toBe(1);
  });
  it("enforces minimum of 50 cents for non-zero-decimal currencies", () => {
    expect(stripeAmount(0.10, "usd")).toBe(50);
    expect(stripeAmount(0, "usd")).toBe(50);
  });
  it("rounds amounts correctly", () => {
    expect(stripeAmount(10.555, "usd")).toBe(1056);
    expect(stripeAmount(10.554, "usd")).toBe(1055);
  });
});

describe("PaSSSna integration adapters", () => {
  it("creates a local payment intent without live provider keys", async () => {
    const intent = await createPaymentIntent({
      order: {
        _id: "507f1f77bcf86cd799439011",
        orderNumber: "ORD-20260521-ABC12345",
        totals: { total: 2450 }
      },
      provider: "adapter"
    });

    expect(intent).toMatchObject({
      provider: "adapter",
      mode: "adapter",
      providerReference: "adapter-ORD-20260521-ABC12345",
      orderId: "507f1f77bcf86cd799439011",
      amount: 2450,
      status: "requires_provider_details"
    });
  });

  it("accepts signed local payment webhook payloads", async () => {
    const previousSecret = env.payment.webhookSecret;
    env.payment.webhookSecret = "test-webhook-secret";
    const body = {
      providerReference: "adapter-ORD-20260521-ABC12345",
      orderId: "507f1f77bcf86cd799439011",
      status: "completed"
    };
    const signature = crypto.createHmac("sha256", env.payment.webhookSecret).update(JSON.stringify(body)).digest("hex");

    const parsed = await parsePaymentWebhook({ body, headers: { "x-passsna-signature": signature } });

    expect(parsed).toMatchObject({
      providerReference: body.providerReference,
      orderId: body.orderId,
      status: "completed"
    });
    env.payment.webhookSecret = previousSecret;
  });

  it("rejects unsigned local payment webhook payloads", async () => {
    const previousSecret = env.payment.webhookSecret;
    env.payment.webhookSecret = "test-webhook-secret";

    await expect(() => parsePaymentWebhook({ body: { status: "completed" }, headers: {} })).rejects.toThrow("Invalid payment webhook signature");

    env.payment.webhookSecret = previousSecret;
  });
});
