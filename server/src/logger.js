import pino from "pino";
import { env } from "./config.js";

const logger = pino({
  level: env.nodeEnv === "production" ? "info" : "debug",
  transport: env.nodeEnv !== "production" ? { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:standard" } } : undefined,
  redact: {
    paths: ["req.headers.cookie", "req.headers.authorization", "body.password", "body.token", "body.newPassword", "body.currentPassword"],
    censor: "[REDACTED]"
  },
  serializers: {
    req: (req) => ({ method: req.method, url: req.url, ip: req.ip }),
    res: (res) => ({ statusCode: res.statusCode }),
    err: pino.stdSerializers.err
  }
});

export function createRequestLogger() {
  return (req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const duration = Date.now() - start;
      if (res.statusCode >= 400) {
        logger.warn({ req, res, duration }, "request completed");
      } else {
        logger.info({ req, res, duration }, "request completed");
      }
    });
    next();
  };
}

export default logger;
