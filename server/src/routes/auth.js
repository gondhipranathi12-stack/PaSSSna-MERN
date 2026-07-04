import { Router } from "express";
import { requireAuth, serializeUser, authLimiter, requireTurnstile } from "../middleware.js";
import { schemas, validateBody } from "../validation.js";
import { asyncHandler } from "../utils.js";
import { register, login, logout, me, forgotPassword, verifyEmail, resetPassword, resendVerification, googleLogin } from "../controllers/auth.js";

const router = Router();

router.post("/register", authLimiter, requireTurnstile, validateBody(schemas.register), asyncHandler(register));
router.post("/login", authLimiter, validateBody(schemas.login), asyncHandler(login));
router.post("/google", authLimiter, validateBody(schemas.googleAuth), asyncHandler(googleLogin));
router.post("/logout", asyncHandler(logout));
router.get("/me", asyncHandler(me));
router.post("/forgot-password", authLimiter, requireTurnstile, validateBody(schemas.forgotPassword), asyncHandler(forgotPassword));
router.post("/verify-email", authLimiter, asyncHandler(verifyEmail));
router.post("/reset-password", authLimiter, validateBody(schemas.resetPassword), asyncHandler(resetPassword));
router.post("/resend-verification", authLimiter, requireAuth, asyncHandler(resendVerification));

export default router;
