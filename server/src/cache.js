import { env } from "./config.js";
import logger from "./logger.js";

const store = new Map();
const timers = new Map();

function createInMemoryCache() {
  return {
    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt && entry.expiresAt < Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttlMs = 300000) {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      if (timers.has(key)) clearTimeout(timers.get(key));
      timers.set(key, setTimeout(() => { store.delete(key); timers.delete(key); }, ttlMs).unref());
    },
    async del(key) {
      store.delete(key);
      if (timers.has(key)) { clearTimeout(timers.get(key)); timers.delete(key); }
    },
    async flush() {
      store.clear();
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    }
  };
}

let instance = null;

export async function getCache() {
  if (instance) return instance;
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    try {
      const { default: Redis } = await import("ioredis");
      const redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, retryStrategy: () => null });
      await redis.connect();
      instance = {
        async get(key) { const value = await redis.get(key); return value ? JSON.parse(value) : null; },
        async set(key, value, ttlMs = 300000) { await redis.set(key, JSON.stringify(value), "PX", ttlMs); },
        async del(key) { await redis.del(key); },
        async flush() { await redis.flushdb(); }
      };
      return instance;
    } catch {
      logger.warn("Redis unavailable, falling back to in-memory cache");
    }
  }
  instance = createInMemoryCache();
  return instance;
}

export function getUserCacheKey(userId) {
  return `user:${userId}`;
}

export function getSiteContentCacheKey() {
  return "site:content";
}

export function getSiteBrandCacheKey() {
  return "site:brand";
}

export function getReportCacheKey(type, periodStart) {
  return `report:${type}:${periodStart?.getTime?.() || "now"}`;
}
