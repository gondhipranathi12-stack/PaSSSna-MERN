import rateLimit from "express-rate-limit";
import logger from "../logger.js";

export const limiters = [];

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 10 : 1000,
  message: { success: false, message: "Too many authentication requests. Please try again after 15 minutes." }
});
limiters.push(authLimiter);

export const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 8 : 1000,
  message: { success: false, message: "Too many messages sent. Please try again after 15 minutes." }
});
limiters.push(contactLimiter);

export const checkoutLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 20 : 1000,
  message: { success: false, message: "Too many order or booking attempts. Please try again shortly." }
});
limiters.push(checkoutLimiter);

export const diningLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 30 : 1000,
  message: { success: false, message: "Too many dining requests. Please try again after 15 minutes." }
});
limiters.push(diningLimiter);

export const reportLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 10 : 1000,
  message: { success: false, message: "Too many report requests. Please try again after 5 minutes." }
});
limiters.push(reportLimiter);

let redisStoreInitialized = false;
export async function useRedisStore() {
  if (redisStoreInitialized) return;
  redisStoreInitialized = true;
  const url = process.env.REDIS_URL;
  if (!url) return;
  try {
    const { default: RedisStore } = await import("rate-limit-redis");
    const { default: Redis } = await import("ioredis");
    const client = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 1, retryStrategy: () => null });
    await client.connect();
    const store = new RedisStore({ sendCommand: (...args) => client.call(...args) });
    for (const limiter of limiters) limiter.store = store;
    logger.info("rate limiters backed by Redis");
  } catch (error) {
    logger.warn(error, "Redis rate-limit store unavailable, using in-memory");
  }
}
