import crypto from "crypto";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { User } from "../models.js";
import { env } from "../config.js";
import { sendCustomerMail } from "../mail.js";
import { serializeUser, setAuthCookie, signUser, blacklistToken } from "../middleware.js";
import { apiOk } from "../utils.js";
import { hashToken } from "../routes/helpers.js";

export async function register(req, res) {
  const { name, email, password, phone, address, dateOfBirth } = req.body;
  if (!name || !email || !password) {
    return res.status(422).json({ success: false, message: "Name, email and password are required" });
  }
  const exists = await User.findOne({ email: String(email).toLowerCase() });
  if (exists) return res.status(409).json({ success: false, message: "Email already registered" });
  const verificationToken = crypto.randomBytes(32).toString("hex");
  const user = await User.create({
    name, email, phone, address, dateOfBirth,
    passwordHash: await bcrypt.hash(password, 10),
    role: "customer",
    emailVerificationTokenHash: hashToken(verificationToken),
    emailVerificationExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  });
  const verifyUrl = `${env.clientUrl}/verify-email/${verificationToken}`;
  await sendCustomerMail({
    to: user.email,
    subject: "Welcome to PaSSSna — verify your email",
    eyebrow: "PaSSSna Restaurant",
    title: "Welcome to PaSSSna!",
    body: "Thank you for creating an account. Please verify your email address within 7 days to unlock faster checkout, table reservations, and order tracking.",
    actionLabel: "Verify email",
    actionUrl: verifyUrl
  });
  const token = signUser(user);
  setAuthCookie(res, token);
  apiOk(res, { ...serializeUser(user), token }, "Registered. Please check your email to verify your account.");
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || "").toLowerCase() });
  if (!user) {
    const dummy = "$2a$10$" + "0".repeat(53);
    await bcrypt.compare(String(password || ""), dummy);
    return res.status(401).json({ success: false, message: "Invalid credentials" });
  }
  if (!user.passwordHash) {
    const dummy = "$2a$10$" + "0".repeat(53);
    await bcrypt.compare(String(password || ""), dummy);
    return res.status(401).json({ success: false, message: "Use Google sign-in for this account or reset your password" });
  }
  if (!(await bcrypt.compare(String(password || ""), user.passwordHash))) {
    return res.status(401).json({ success: false, message: "Invalid credentials" });
  }
  if (user.isActive === false) {
    return res.status(403).json({ success: false, message: "Account is inactive" });
  }
  const token = signUser(user);
  setAuthCookie(res, token, { rememberMe: req.body.rememberMe });
  apiOk(res, { ...serializeUser(user), token }, "Logged in");
}

export async function logout(req, res) {
  if (req.jti) await blacklistToken(req.jti);
  const isProd = env.nodeEnv === "production";
  res.clearCookie(env.cookieName, { httpOnly: true, sameSite: isProd ? "none" : "lax", secure: isProd, path: "/" });
  apiOk(res, null, "Logged out");
}

export async function me(req, res) {
  if (!req.user) {
    return res.status(200).json({ success: true, data: null });
  }
  if (req.user.isActive === false) {
    return res.status(403).json({ success: false, message: "Account is inactive" });
  }
  apiOk(res, serializeUser(req.user));
}

export async function forgotPassword(req, res) {
  const user = await User.findOne({ email: String(req.body.email || "").toLowerCase() });
  if (!user) return apiOk(res, null, "Password reset email queued");
  if (user.resetPasswordTokenHash) {
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
  }
  const token = crypto.randomBytes(32).toString("hex");
  user.resetPasswordTokenHash = hashToken(token);
  user.resetPasswordExpiresAt = new Date(Date.now() + env.auth.resetTokenMinutes * 60000);
  await user.save();
  const resetUrl = `${env.clientUrl}/reset-password/${token}`;
  await sendCustomerMail({
    to: user.email,
    subject: "Reset your PaSSSna password",
    eyebrow: "PaSSSna Restaurant",
    title: "Password reset",
    body: `A password reset was requested for your account. This link expires in ${env.auth.resetTokenMinutes} minutes. If you did not request this, please ignore this email.`,
    actionLabel: "Reset password",
    actionUrl: resetUrl
  });
  apiOk(res, env.nodeEnv === "development" ? { resetUrl } : null, "Password reset email queued");
}

export async function verifyEmail(req, res) {
  if (!req.body.token) {
    return res.status(422).json({ success: false, message: "Verification token is required" });
  }
  const user = await User.findOne({
    emailVerificationTokenHash: hashToken(req.body.token),
    emailVerificationExpiresAt: { $gt: new Date() }
  });
  if (!user) return res.status(400).json({ success: false, message: "Verification token is invalid or expired" });
  if (user.emailVerifiedAt) return apiOk(res, null, "Email already verified");
  user.emailVerifiedAt = new Date();
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  apiOk(res, null, "Email verified");
}

export async function resetPassword(req, res) {
  if (!req.body.token || !req.body.password || String(req.body.password).length < 8) {
    return res.status(422).json({ success: false, message: "Valid token and 8+ character password are required" });
  }
  const user = await User.findOne({
    resetPasswordTokenHash: hashToken(req.body.token),
    resetPasswordExpiresAt: { $gt: new Date() }
  });
  if (!user) return res.status(400).json({ success: false, message: "Reset token is invalid or expired" });
  user.passwordHash = await bcrypt.hash(String(req.body.password), 10);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();
  apiOk(res, null, "Password reset complete");
}

export async function resendVerification(req, res) {
  if (!req.user) return res.status(401).json({ success: false, message: "Not authenticated" });
  if (req.user.emailVerifiedAt) return apiOk(res, null, "Email already verified");
  const user = await User.findById(req.user._id);
  if (!user) return res.status(404).json({ success: false, message: "User not found" });
  if (user.emailVerifiedAt) return apiOk(res, null, "Email already verified");
  const verificationToken = crypto.randomBytes(32).toString("hex");
  user.emailVerificationTokenHash = hashToken(verificationToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await user.save();
  const verifyUrl = `${env.clientUrl}/verify-email/${verificationToken}`;
  await sendCustomerMail({
    to: user.email,
    subject: "Verify your PaSSSna email",
    eyebrow: "PaSSSna Restaurant",
    title: "Verify your email",
    body: "Please verify your email address within 7 days to unlock faster checkout, table reservations, and order tracking.",
    actionLabel: "Verify email",
    actionUrl: verifyUrl
  });
  apiOk(res, null, "Verification email resent");
}

export async function googleLogin(req, res) {
  const { token: googleToken } = req.body;
  if (!env.auth.googleClientId) {
    return res.status(503).json({ success: false, message: "Google sign-in is not configured" });
  }
  const client = new OAuth2Client(env.auth.googleClientId);
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: googleToken,
      audience: env.auth.googleClientId
    });
  } catch (error) {
    return res.status(401).json({ success: false, message: "Invalid Google token" });
  }

  const payload = ticket.getPayload();
  const { sub: googleId, email, name, picture, email_verified } = payload;

  if (!email) {
    return res.status(400).json({ success: false, message: "No email returned from Google" });
  }

  let user = await User.findOne({ email: String(email).toLowerCase() });

  if (!user) {
    user = await User.create({
      name: name || "Google User",
      email: String(email).toLowerCase(),
      googleId,
      role: "customer",
      emailVerifiedAt: email_verified ? new Date() : undefined,
      avatar: picture ? { url: picture, alt: "Google Avatar" } : undefined
    });
  } else {
    // Link existing user if not already linked
    if (!user.googleId) {
      user.googleId = googleId;
      if (email_verified && !user.emailVerifiedAt) {
        user.emailVerifiedAt = new Date();
      }
      if (picture && !user.avatar?.url) {
        user.avatar = { url: picture, alt: "Google Avatar" };
      }
      await user.save();
    }
  }

  if (user.isActive === false) {
    return res.status(403).json({ success: false, message: "Account is inactive" });
  }

  const token = signUser(user);
  setAuthCookie(res, token, { rememberMe: req.body.rememberMe });
  apiOk(res, { ...serializeUser(user), token }, "Logged in with Google");
}
