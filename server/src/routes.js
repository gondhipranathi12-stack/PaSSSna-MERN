import mongoose from "mongoose";
import { Router } from "express";
import { apiOk } from "./utils.js";
import { env, isAllowedCorsOrigin, restaurantConfig } from "./config.js";
import authRouter from "./routes/auth.js";
import menuRouter from "./routes/menu.js";
import publicRouter from "./routes/public.js";
import customerRouter from "./routes/customer.js";
import checkoutRouter from "./routes/checkout.js";
import reservationRouter from "./routes/reservations.js";
import diningRouter from "./routes/dining.js";
import siteRouter from "./routes/site.js";
import adminRouter from "./routes/admin.js";
import { seed } from "./seed.js";

const router = Router();

router.use("/auth", authRouter);
router.use("/", menuRouter);
router.use("/", publicRouter);
router.use("/", customerRouter);
router.use("/", checkoutRouter);
router.use("/", reservationRouter);
router.use("/", diningRouter);
router.use("/", siteRouter);
router.use("/", adminRouter);

router.get("/setup-starter-data", async (_req, res) => {
  try {
    await seed();
    res.status(200).json({ success: true, message: "Starter dataset (25+ menu items, tables, demo accounts) seeded successfully into Atlas!" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get("/health", async (_req, res) => {
  const mongoState = mongoose.connection.readyState;
  const mongoStatus = { 0: "disconnected", 1: "connected", 2: "connecting", 3: "disconnecting" };
  const ok = mongoState === 1;
  const menuCount = ok && mongoose.models.MenuItem ? await mongoose.models.MenuItem.countDocuments().catch(() => -1) : -1;
  res.status(200).json({
    status: ok ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    mongodb: mongoStatus[mongoState] || "unknown",
    dbName: mongoose.connection.name || "unknown",
    dbHost: mongoose.connection.host || "unknown",
    menuCount,
    version: process.version
  });
});
router.get("/config", (_req, res) => apiOk(res, {
  ...restaurantConfig,
  turnstileSiteKey: env.turnstile.siteKey || "",
  vapidPublicKey: env.vapid.publicKey || "",
  allowedOrigins: env.clientUrls,
  nodeEnv: env.nodeEnv,
  serverUrl: env.serverUrl
}));
router.get("/cors-test", (_req, res) => {
  res.json({ origin: _req.headers.origin || "no-origin", allowed: isAllowedCorsOrigin(_req.headers.origin), nodeEnv: env.nodeEnv });
});

export default router;
