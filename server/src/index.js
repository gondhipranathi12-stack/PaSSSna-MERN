import http from "http";
import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { Server } from "socket.io";
import { env, isAllowedCorsOrigin, checkProductionConfig, getSentryDsn } from "./config.js";
import { connectDb } from "./db.js";
import { attachUser, useRedisStore, validateProductionConfig } from "./middleware.js";
import { MenuItem } from "./models.js";
import { startHousekeepingJobs } from "./jobs.js";
import router from "./routes.js";
import logger, { createRequestLogger } from "./logger.js";
import { siteUrl, xmlEscape } from "./utils.js";
import { loadSystemSettings } from "./settings.js";

const sentryDsn = getSentryDsn();
let Sentry = null;
if (sentryDsn) {
  Sentry = (await import("@sentry/node")).default;
  Sentry.init({ dsn: sentryDsn, environment: env.nodeEnv, tracesSampleRate: 0.1 });
  logger.info("Sentry error tracking initialized");
}

const app = express();
const server = http.createServer(app);

if (Sentry) app.use(Sentry.Handlers.requestHandler());
const corsOptions = {
  origin(origin, callback) {
    if (isAllowedCorsOrigin(origin)) return callback(null, true);
    return callback(new Error(`CORS blocked origin: ${origin}`));
  },
  credentials: true
};
const io = new Server(server, {
  cors: {
    origin(origin, callback) {
      if (isAllowedCorsOrigin(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true
  }
});

app.set("io", io);
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(compression());
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors(corsOptions));
app.use(rateLimit({ windowMs: 60 * 1000, limit: env.nodeEnv === "production" ? 400 : 2000 }));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
if (env.nodeEnv === "production") {
  app.use(createRequestLogger());
  app.use(validateProductionConfig);
} else {
  const morgan = (await import("morgan")).default;
  app.use(morgan("dev"));
}
app.use(attachUser);

app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send([
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /customer",
    "Disallow: /checkout",
    "Disallow: /cart",
    `Sitemap: ${siteUrl("/sitemap.xml")}`
  ].join("\n"));
});

app.get("/sitemap.xml", asyncHandlerRoot(async (_req, res) => {
  const staticRoutes = ["", "/menu", "/reservation", "/contact", "/about", "/faq", "/privacy-policy", "/terms-conditions"];
  const menuItems = await MenuItem.find({ isAvailable: true }).select("_id updatedAt").sort({ updatedAt: -1 }).limit(500).lean();
  const entries = [
    ...staticRoutes.map((route) => ({ loc: siteUrl(route), lastmod: new Date().toISOString() })),
    ...menuItems.map((item) => ({ loc: siteUrl(`/menu/${item._id}`), lastmod: item.updatedAt?.toISOString?.() || new Date().toISOString() }))
  ];
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((entry) => `  <url><loc>${xmlEscape(entry.loc)}</loc><lastmod>${xmlEscape(entry.lastmod)}</lastmod></url>`),
    "</urlset>"
  ].join("\n");
  res.set("Cache-Control", "public, max-age=3600");
  res.type("application/xml").send(body);
}));

app.use("/api/v1", router);
app.use("/api", router);
app.use("/api/*", (_req, res) => res.status(404).json({ success: false, message: "API route not found" }));
app.use((err, _req, res, _next) => {
  logger.error({ err, statusCode: err.status || 500 }, "Unhandled error");
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ success: false, message: "File is too large. Maximum size is 2 MB." });
  }
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(422).json({ success: false, message: "Unexpected file field" });
  }
  if (err.name === "MulterError") {
    return res.status(400).json({ success: false, message: err.message });
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Server error"
  });
});

if (Sentry) app.use(Sentry.Handlers.errorHandler());

function asyncHandlerRoot(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader) return list;
  cookieHeader.split(";").forEach((cookie) => {
    const parts = cookie.split("=");
    list[parts.shift().trim()] = decodeURIComponent(parts.join("="));
  });
  return list;
}

io.on("connection", (socket) => {
  const cookieHeader = socket.handshake.headers.cookie;
  const token = parseCookies(cookieHeader)?.[env.cookieName];
  let user = null;
  if (token) {
    try {
      user = jwt.verify(token, env.jwtSecret);
    } catch { /* invalid token — user stays null */ }
  }

  // General users/guests can only join the public menu room
  socket.join("menu");

  if (user) {
    // Authenticated users join their personalized notification room
    socket.join(`notifications:${user.id}`);

    // Only admin and staff can join sensitive real-time rooms
    if (user.role === "admin" || user.role === "staff") {
      ["orders", "reservations", "inventory", "dining", "notifications"].forEach((room) => socket.join(room));
    }
  }
});

try {
  await connectDb();
  await loadSystemSettings();
} catch (err) {
  logger.error({ err: err.message }, "⚠️ MongoDB connection failed or timed out on startup. Starting Express API in degraded mode.");
}

try {
  await useRedisStore();
} catch (err) {
  logger.warn("⚠️ Redis store not available.");
}

checkProductionConfig();

server.listen(env.port, () => {
  logger.info({ port: env.port, nodeEnv: env.nodeEnv }, `PaSSSna MERN API running on http://localhost:${env.port}`);
});
startHousekeepingJobs();
