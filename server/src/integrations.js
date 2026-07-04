import { v2 as cloudinary } from "cloudinary";
import { Resend } from "resend";
import Stripe from "stripe";
import mongoose from "mongoose";
import crypto from "crypto";
import { env, restaurantConfig } from "./config.js";
import { PaymentWebhookEvent } from "./models.js";
import logger from "./logger.js";

const hasCloudinary =
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret;

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret
  });
}

export async function uploadBufferToCloudinary(file, folder = "passsna/menu") {
  if (!file) return null;
  if (!hasCloudinary) {
    if (env.nodeEnv === "production") {
      const error = new Error("Cloudinary credentials are required for production uploads");
      error.status = 503;
      throw error;
    }
    return {
      url: `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
      publicId: `local-${Date.now()}`
    };
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) reject(error);
        else {
          const optUrl = result.secure_url && result.secure_url.includes("/upload/")
            ? result.secure_url.replace("/upload/", "/upload/f_auto,q_auto/")
            : result.secure_url;
          resolve({ url: optUrl, publicId: result.public_id });
        }
      }
    );
    stream.end(file.buffer);
  });
}

const resend = env.resend.apiKey ? new Resend(env.resend.apiKey) : null;
const paymentProvider = String(env.payment.provider || "adapter").toLowerCase();
let stripe = env.payment.secretKey ? new Stripe(env.payment.secretKey) : null;

export async function sendMail({ to, subject, html, attachments }) {
  if (!to) return { skipped: true, reason: "missing recipient" };
  if (!resend) {
    logger.info({ to, subject, mode: "local" }, "mail sent locally");
    return { local: true, to, subject };
  }
  return resend.emails.send({
    from: env.resend.from,
    to,
    subject,
    html,
    ...(attachments?.length ? { attachments: attachments.map((a) => ({ filename: a.filename, content: a.content })) } : {})
  });
}

const ZERO_DECIMAL_CURRENCIES = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "lkr", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);

export function stripeAmount(total, currency) {
  const cur = String(currency || "").toLowerCase();
  if (ZERO_DECIMAL_CURRENCIES.has(cur)) return Math.max(Math.round(Number(total || 0)), 1);
  return Math.max(Math.round(Number(total || 0) * 100), 50);
}

export async function createSetupIntent({ customerId }) {
  if (!stripe) return { clientSecret: null, error: "Stripe is not configured" };
  try {
    const setupIntent = await stripe.setupIntents.create({
      customer: customerId || undefined,
      automatic_payment_methods: { enabled: true }
    });
    return { clientSecret: setupIntent.client_secret, id: setupIntent.id };
  } catch (error) {
    return { clientSecret: null, error: error.message };
  }
}

export async function createStripeCustomer({ email, name, userId }) {
  if (!stripe) return { error: "Stripe is not configured" };
  try {
    const customer = await stripe.customers.create({ email, name, metadata: { userId } });
    return { id: customer.id };
  } catch (error) {
    return { error: error.message };
  }
}

export async function createPaymentIntent({ order, provider = env.payment.provider }) {
  const normalizedProvider = String(provider || "adapter").toLowerCase();
  if (normalizedProvider === "stripe" && stripe) {
    try {
      const currency = restaurantConfig.currency.toLowerCase();
      const intent = await stripe.paymentIntents.create({
        amount: stripeAmount(order.totals.total, currency),
        currency,
        automatic_payment_methods: { enabled: true },
        metadata: {
          orderId: order._id.toString(),
          orderNumber: order.orderNumber
        }
      });
      return {
        provider: "stripe",
        mode: "live",
        id: intent.id,
        providerReference: intent.id,
        clientSecret: intent.client_secret,
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        amount: order.totals.total,
        currency: restaurantConfig.currency,
        status: intent.status
      };
    } catch (stripeError) {
      const error = new Error(stripeError.type === "StripeRateLimitError" ? "Payment service is temporarily unavailable. Please try again." : "Payment processing failed. Please try again.");
      error.status = stripeError.type === "StripeRateLimitError" ? 429 : 502;
      error.stripeType = stripeError.type;
      error.stripeCode = stripeError.code;
      throw error;
    }
  }

  const providerReference = `${provider || "adapter"}-${order.orderNumber}`;
  return {
    provider,
    mode: "adapter",
    providerReference,
    orderId: order._id.toString(),
    orderNumber: order.orderNumber,
    amount: order.totals.total,
    currency: "LKR",
    status: "requires_provider_details",
    message: "Online provider keys can be plugged into this adapter later."
  };
}

export async function parsePaymentWebhook(req) {
  if (!env.payment.webhookSecret) {
    const error = new Error("Payment webhook is not configured");
    error.status = 503;
    throw error;
  }

  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

  const stripeSignature = req.headers["stripe-signature"];
  if (paymentProvider === "stripe" && stripe && stripeSignature) {
    const event = stripe.webhooks.constructEvent(rawBody, stripeSignature, env.payment.webhookSecret);
    const eventId = event.id;
    if (mongoose.connection.readyState === 1) {
      const existing = await PaymentWebhookEvent.findOne({ eventId }).select("_id").lean();
      if (existing) {
        const error = new Error("Duplicate webhook event");
        error.status = 200;
        error.skipped = true;
        throw error;
      }
    }
    const object = event.data?.object || {};
    await PaymentWebhookEvent.create({ eventId, type: event.type, provider: "stripe", providerReference: object.payment_intent || object.id }).catch((err) => logger.warn("Failed to persist webhook event:", err));
    const statusByType = {
      "payment_intent.succeeded": "succeeded",
      "payment_intent.payment_failed": "failed",
      "payment_intent.canceled": "cancelled",
      "charge.refunded": "refunded"
    };
    return {
      provider: "stripe",
      providerReference: object.payment_intent || object.id,
      orderId: object.metadata?.orderId,
      orderNumber: object.metadata?.orderNumber,
      status: statusByType[event.type] || object.status || "pending",
      providerPayload: event
    };
  }

  const body = JSON.parse(rawBody.toString("utf8"));
  const expected = crypto
    .createHmac("sha256", env.payment.webhookSecret)
    .update(rawBody)
    .digest("hex");
  const signature = req.headers["x-passsna-signature"];
  if (!signature || signature !== expected) {
    const error = new Error("Invalid payment webhook signature");
    error.status = 401;
    throw error;
  }

  if (mongoose.connection.readyState === 1) {
    const eventId = `${body.providerReference || body.orderId}-${body.status}`;
    const existing = await PaymentWebhookEvent.findOne({ eventId }).select("_id").lean();
    if (existing) {
      const error = new Error("Duplicate webhook event");
      error.status = 200;
      error.skipped = true;
      throw error;
    }
    await PaymentWebhookEvent.create({ eventId, type: body.type || "unknown", provider: body.provider || env.payment.provider, providerReference: body.providerReference }).catch((err) => logger.warn("Failed to persist webhook event:", err));
  }

  return {
    provider: body.provider || env.payment.provider,
    providerReference: body.providerReference || body.transactionId || body.id,
    orderId: body.orderId,
    orderNumber: body.orderNumber,
    status: body.status || "pending",
    providerPayload: body
  };
}
