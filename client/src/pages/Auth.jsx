import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Check, Eye, LogIn, User } from "lucide-react";
import { useApp } from "../utils/appContext.jsx";
import { Seo, SmartImage, passwordStrength } from "../utils/helpers.jsx";
import { api } from "../utils/api.js";
import { useTurnstile, TurnstileWidget } from "../utils/turnstile.jsx";
import { APP_TARGET, ADMIN_SITE_URL, GOOGLE_AUTH_ENABLED } from "../utils/constants.js";
import { GoogleLogin } from "@react-oauth/google";

export default function AuthPage({ mode }) {
  const { setUser, notify, brand } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useParams();
  const [showPassword, setShowPassword] = useState(false);
  const showDemoLogin = import.meta.env.DEV && mode === "login";
  const demoCredentials = APP_TARGET === "customer"
    ? { email: "customer@gmail.com", password: "PaSSSna_log" }
    : { email: "admin.passsna@gmail.com", password: "PaSSSna_log" };
  const [form, setForm] = useState({ email: showDemoLogin ? demoCredentials.email : "", password: showDemoLogin ? demoCredentials.password : "", name: "", phone: "", address: "", dateOfBirth: "", confirmPassword: "", termsAgreed: false, rememberMe: false });
  const [submitting, setSubmitting] = useState(false);
  const isLogin = mode === "login";
  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";
  const showGoogleAuth = GOOGLE_AUTH_ENABLED && (isLogin || isRegister);
  const requestedRedirect = new URLSearchParams(location.search).get("redirect") || "";
  const safeRedirect = requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//") && !requestedRedirect.startsWith("/login") ? requestedRedirect : "";
  const turnstile = useTurnstile();
  const onTurnstileToken = useCallback((t) => turnstile.setToken(t), [turnstile]);

  async function onGoogleSuccess(credentialResponse) {
    setSubmitting(true);
    try {
      const result = await api("/auth/google", { method: "POST", body: { token: credentialResponse.credential, rememberMe: form.rememberMe } });
      setUser(result);
      notify("Logged in with Google");
      if (["admin", "staff"].includes(result.role)) {
        if (APP_TARGET === "customer") {
          window.location.href = `${ADMIN_SITE_URL}/admin`;
        } else {
          navigate(safeRedirect || "/admin", { replace: Boolean(safeRedirect) });
        }
      } else {
        navigate(safeRedirect || "/customer", { replace: Boolean(safeRedirect) });
      }
    } catch (error) {
      notify(error.message || "Google authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if ((isRegister || isReset) && form.confirmPassword && form.password !== form.confirmPassword) {
      notify("Passwords do not match");
      return;
    }
    if (isRegister && !form.termsAgreed) {
      notify("Please agree to the terms");
      return;
    }
    const endpoint = isRegister ? "/auth/register" : isForgot ? "/auth/forgot-password" : isReset ? "/auth/reset-password" : "/auth/login";
    setSubmitting(true);
    try {
      const result = await api(endpoint, { method: "POST", body: { ...form, token, "cf-turnstile-response": turnstile.token } });
      if (![isForgot, isReset].includes(true)) setUser(result);
      turnstile.reset();
      if (isRegister) {
        notify("Account created! Please check your email to verify your address.");
      } else {
        notify(isForgot ? "Reset email queued" : isReset ? "Password reset ready" : "Welcome");
      }
      if ([isForgot, isReset].includes(true)) {
        navigate("/login");
      } else if (["admin", "staff"].includes(result.role)) {
        if (APP_TARGET === "customer") {
          window.location.href = `${ADMIN_SITE_URL}/admin`;
        } else {
          navigate(safeRedirect || "/admin", { replace: Boolean(safeRedirect) });
        }
      } else {
        navigate(safeRedirect || "/customer", { replace: Boolean(safeRedirect) });
      }
    } catch (error) {
      notify(error.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }
  const title = isRegister ? "Create Account" : isForgot ? "Reset your password" : isReset ? "Set New Password" : "Welcome to PaSSSna";
  const subtitle = isRegister ? "Join PaSSSna for faster checkout and table bookings" : isForgot ? "Enter your email and we will queue a secure reset link" : isReset ? "Choose a strong password for your account" : "Please sign in to your account";
  const strength = passwordStrength(form.password);
  return (
    <main className="auth-page">
      <Seo title={title} description={subtitle} noIndex />
      <form className="auth-card passsna-login" onSubmit={submit}>
        <SmartImage className="auth-logo" src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} loading="eager" sizes="150px" />
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {isRegister && <label>Full Name<input required name="name" placeholder="Your full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></label>}
        {!isReset && <label>Email Address<input required name="email" type="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete={isLogin ? "username" : "email"} /></label>}
        {isRegister && (
          <>
            <label>Phone Number<input name="phone" type="tel" placeholder="Your phone number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} autoComplete="tel" /></label>
            <label>Birthday<input name="bday" type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} autoComplete="bday" /></label>
            <label>Address<textarea name="street-address" placeholder="Your delivery address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} autoComplete="street-address" /></label>
          </>
        )}
        {!isForgot && (
          <label>Password
            <div className="password-field">
              <input required name="password" minLength={isReset || isRegister ? 8 : undefined} placeholder="Password" type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete={isLogin ? "current-password" : "new-password"} />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label="Toggle password"><Eye size={18} /></button>
            </div>
          </label>
        )}
        {(isRegister || isReset) && (
          <label>Confirm Password
            <div className="password-field">
              <input required name="confirmPassword" minLength={8} placeholder="Confirm password" type={showPassword ? "text" : "password"} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} autoComplete="new-password" />
              <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label="Toggle password"><Eye size={18} /></button>
            </div>
          </label>
        )}
        {(isRegister || isReset) && (
          <div className={`password-strength level-${strength.level}`}>
            <span><i style={{ width: `${strength.percent}%` }} /></span>
            <small>{strength.label}</small>
          </div>
        )}
        {isLogin && <div className="login-row"><label><input type="checkbox" checked={form.rememberMe} onChange={(event) => setForm({ ...form, rememberMe: event.target.checked })} /> Remember me</label><Link to="/forgot-password">Forgot your password?</Link></div>}
        {isRegister && <label className="terms-row"><input type="checkbox" checked={form.termsAgreed} onChange={(e) => setForm({ ...form, termsAgreed: e.target.checked })} /> I agree to the <Link to="/terms-conditions">Terms</Link> and <Link to="/privacy-policy">Privacy Policy</Link></label>}
        {isRegister && <TurnstileWidget siteKey={turnstile.siteKey} loaded={turnstile.loaded} onToken={onTurnstileToken} />}
        <button className="primary-btn full" disabled={submitting}><LogIn size={18} /> {submitting ? "Please wait..." : isForgot ? "Send Reset Link" : isReset ? "Set New Password" : isRegister ? "Create Account" : "Sign in"}</button>
        {showGoogleAuth && (
          <>
            <div className="auth-divider"><span>Or continue with</span></div>
            <div className="google-auth-wrapper" style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
              <GoogleLogin
                onSuccess={onGoogleSuccess}
                onError={() => notify("Google authentication failed")}
                useOneTap={isLogin}
              />
            </div>
          </>
        )}
        <Link className={isLogin ? "secondary-btn full" : "auth-link"} to={isRegister ? "/login" : "/register"}>
          <User size={18} /> {isRegister ? "Already have an account? Sign in" : "Create new account"}
        </Link>
        {isLogin && import.meta.env.DEV && (
          <div className="demo-credentials">
            <b>Demo Credentials:</b>
            <span>Customer: customer@gmail.com / PaSSSna_log</span>
          </div>
        )}
        {isRegister && (
          <div className="benefit-box">
            <b>Benefits of registering:</b>
            {["Faster checkout", "Order history tracking", "Exclusive offers & discounts", "Easy table reservations"].map((benefit) => <span key={benefit}><Check size={16} /> {benefit}</span>)}
          </div>
        )}
      </form>
    </main>
  );
}
