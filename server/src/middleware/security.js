import crypto from "crypto";
import { env, restaurantConfig, productionConfigIssues } from "../config.js";
import { Table, DiningSession, TokenBlacklist } from "../models.js";
import { hashToken, tokenHashesMatch } from "../routes/helpers.js";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function requireTurnstile(req, res, next) {
  if (!env.turnstile?.secretKey) return next();
  if (env.nodeEnv !== "test" && process.env.STRICT_PROD_CHECK !== "true") return next();
  const token = req.body?.["cf-turnstile-response"] || req.headers["cf-turnstile-response"];
  if (!token) {
    return res.status(422).json({ success: false, message: "Security check required" });
  }
  fetch(TURNSTILE_VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret: env.turnstile.secretKey, response: token, remoteip: req.ip })
  }).then((response) => response.json()).then((data) => {
    if (data.success) return next();
    res.status(422).json({ success: false, message: "Security check failed. Please try again." });
  }).catch(() => next());
}

export async function isTokenBlacklisted(jti) {
  if (!jti) return false;
  return !!(await TokenBlacklist.findOne({ jti }).select("_id").lean());
}

export async function blacklistToken(jti) {
  if (!jti) return;
  try {
    await TokenBlacklist.findOneAndUpdate(
      { jti },
      { jti, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
      { upsert: true, setDefaultsOnInsert: true }
    );
  } catch { /* duplicate key or db error — best-effort */ }
}

export async function cleanupBlacklist() {
  const result = await TokenBlacklist.deleteMany({ expiresAt: { $lt: new Date() } });
  return result.deletedCount || 0;
}

export async function verifyDiningToken(req, res, next) {
  const accessToken = req.body?.accessToken || req.headers["x-dining-token"] || req.query?.accessToken;
  if (!accessToken) {
    return res.status(401).json({ success: false, message: "Dining access token is required" });
  }
  const sessionCode = req.body?.sessionCode || req.params?.code || req.headers["x-dining-session"] || req.query?.sessionCode;
  if (!sessionCode) {
    return res.status(401).json({ success: false, message: "Dining session code is required" });
  }
  try {
    const session = await DiningSession.findOne({ sessionCode, status: "active" }).select("tableNumber");
    if (!session) {
      return res.status(404).json({ success: false, message: "Active dining session not found" });
    }
    const table = await Table.findOne({ tableNumber: session.tableNumber, isActive: true }).select("+diningAccessTokenHash");
    if (!table) {
      return res.status(404).json({ success: false, message: "Dining table not found" });
    }
    if (
      !table.diningAccessTokenHash ||
      !table.diningAccessExpiresAt ||
      table.diningAccessExpiresAt <= new Date() ||
      !tokenHashesMatch(table.diningAccessTokenHash, hashToken(accessToken))
    ) {
      return res.status(403).json({ success: false, message: "Dining access token is invalid or expired" });
    }
    const newToken = crypto.randomBytes(24).toString("hex");
    table.diningAccessTokenHash = hashToken(newToken);
    table.diningAccessExpiresAt = new Date(Date.now() + restaurantConfig.dining.accessTokenHours * 60 * 60 * 1000);
    await table.save();
    res.locals.diningNewToken = newToken;
    req.diningTable = table;
    req.diningSession = session;
    next();
  } catch (error) {
    res.status(500).json({ success: false, message: "Dining access verification failed" });
  }
}

const configValidationCache = { result: null, lastChecked: 0, ttl: 5 * 60 * 1000 };
export function validateProductionConfig(req, res, next) {
  if (env.nodeEnv !== "production") return next();
  if (process.env.STRICT_PROD_CHECK !== "true") return next();
  const now = Date.now();
  if (!configValidationCache.result || now - configValidationCache.lastChecked > configValidationCache.ttl) {
    configValidationCache.result = productionConfigIssues();
    configValidationCache.lastChecked = now;
  }
  if (configValidationCache.result.length) {
    return res.status(503).json({ success: false, message: "Service temporarily unavailable due to configuration issues" });
  }
  next();
}
