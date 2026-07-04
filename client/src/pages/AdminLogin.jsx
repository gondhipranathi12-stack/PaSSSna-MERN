import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Eye, LogIn, Shield, ArrowLeft, Lock } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { useApp } from "../utils/appContext.jsx";
import { SmartImage } from "../utils/helpers.jsx";
import { api } from "../utils/api.js";
import { GOOGLE_AUTH_ENABLED } from "../utils/constants.js";

export default function AdminLoginPage() {
  const { setUser, notify, brand } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: import.meta.env.DEV ? "admin.passsna@gmail.com" : "", password: import.meta.env.DEV ? "PaSSSna_log" : "", rememberMe: false });
  const [submitting, setSubmitting] = useState(false);
  const requestedRedirect = new URLSearchParams(location.search).get("redirect") || "";
  const safeRedirect = requestedRedirect.startsWith("/") && !requestedRedirect.startsWith("//") && !requestedRedirect.startsWith("/login") ? requestedRedirect : "";
  
  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await api("/auth/login", { method: "POST", body: form });
      if (result.role !== "admin" && result.role !== "staff") {
        notify("Account does not have admin permissions");
        return;
      }
      setUser(result);
      notify("Executive Portal Authorized");
      navigate(safeRedirect || "/", { replace: true });
    } catch (error) {
      notify(error.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function onGoogleSuccess(credentialResponse) {
    setSubmitting(true);
    try {
      const result = await api("/auth/google", { method: "POST", body: { token: credentialResponse.credential, rememberMe: form.rememberMe } });
      if (result.role !== "admin" && result.role !== "staff") {
        notify("Signed in account does not have admin permissions");
        return;
      }
      setUser(result);
      notify("Executive Portal Authorized");
      navigate(safeRedirect || "/", { replace: true });
    } catch (error) {
      notify(error.message || "Google authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="admin-login-page vip-portal">
      <div className="admin-portal-container">
        <button type="button" className="admin-back-link" onClick={() => window.location.href = "/"}>
          <ArrowLeft size={16} /> Return to PaSSSna Store
        </button>
        <div className="admin-login-card executive-card">
          <div className="admin-login-header executive-header">
            <div className="executive-badge-row">
              <span className="executive-security-pill"><Shield size={14} className="shield-icon" /> Secure Management Portal</span>
            </div>
            <div className="admin-login-brand executive-brand">
              <SmartImage className="admin-login-logo-img executive-logo" src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} loading="eager" sizes="120px" />
              <div>
                <strong>PaSSSna</strong>
                <small>Executive Suite</small>
              </div>
            </div>
            <h1>Admin Gateway</h1>
            <p>Enter restricted administration console</p>
          </div>
          <form onSubmit={submit} className="executive-form">
            <label>
              <span>Authorized Email</span>
              <div className="exec-input-wrap">
                <input required name="email" type="email" placeholder="admin@passsna.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="username" />
              </div>
            </label>
            <label>
              <span>Security Credential</span>
              <div className="password-field exec-input-wrap">
                <input required name="password" placeholder="••••••••••••" type={showPassword ? "text" : "password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
                <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="Toggle password"><Eye size={18} /></button>
              </div>
            </label>
            <button className="primary-btn full exec-submit-btn" disabled={submitting}>
              <Lock size={18} /> {submitting ? "Verifying Token..." : "Authorize Access"}
            </button>
            {GOOGLE_AUTH_ENABLED && (
              <>
                <div className="auth-divider exec-divider"><span>Or authenticate via</span></div>
                <div className="google-auth-wrapper" style={{ display: 'flex', justifyContent: 'center', margin: '0.8rem 0' }}>
                  <GoogleLogin
                    onSuccess={onGoogleSuccess}
                    onError={() => notify("Google authentication failed")}
                    useOneTap={false}
                  />
                </div>
              </>
            )}
            <div className="login-row exec-options"><label><input type="checkbox" checked={form.rememberMe} onChange={(e) => setForm({ ...form, rememberMe: e.target.checked })} /> Trust this terminal for 30 days</label></div>
            {import.meta.env.DEV && (
              <div className="demo-credentials exec-demo">
                <b>Developer Quick Access:</b>
                <span>Admin: admin.passsna@gmail.com / PaSSSna_log</span>
              </div>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
