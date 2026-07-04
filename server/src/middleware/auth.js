import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config.js";
import { User } from "../models.js";
import { getCache, getUserCacheKey } from "../cache.js";
import { isTokenBlacklisted } from "./security.js";

export function signUser(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role, email: user.email, jti: crypto.randomBytes(16).toString("hex") },
    env.jwtSecret,
    { expiresIn: "7d" }
  );
}

export function setAuthCookie(res, token, { rememberMe = false } = {}) {
  const isProd = env.nodeEnv === "production";
  const options = {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/"
  };
  if (!isProd) {
    options.domain = "localhost";
  }
  if (rememberMe) options.maxAge = 7 * 24 * 60 * 60 * 1000;
  res.cookie(env.cookieName, token, options);
}

export async function attachUser(req, _res, next) {
  try {
    const header = req.headers.authorization;
    const token =
      req.cookies?.[env.cookieName] ||
      (header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null);
    if (token) {
      const payload = jwt.verify(token, env.jwtSecret);
      if (await isTokenBlacklisted(payload.jti)) {
        req.user = null;
        req.tokenBlacklisted = true;
      } else {
        req.jti = payload.jti;
        const cache = await getCache();
        const cacheKey = getUserCacheKey(payload.id);
        req.user = await cache.get(cacheKey);
        if (!req.user) {
          req.user = await User.findById(payload.id).select("-passwordHash");
          if (req.user) await cache.set(cacheKey, req.user, 300000);
        }
      }
    }
  } catch {
    req.user = null;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }
  if (req.user.isActive === false) {
    return res.status(403).json({ success: false, message: "Account is inactive" });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    next();
  };
}

export function serializeUser(user) {
  if (!user) return null;
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    address: user.address,
    dateOfBirth: user.dateOfBirth,
    loyaltyPoints: user.loyaltyPoints,
    paymentCard: user.paymentCard,
    isActive: user.isActive,
    emailVerifiedAt: user.emailVerifiedAt
  };
}
