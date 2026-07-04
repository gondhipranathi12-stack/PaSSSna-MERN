export const API_URL = import.meta.env.VITE_API_URL || "/api";
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "/";
export const APP_TARGET = import.meta.env.VITE_APP_TARGET || "all";
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
export const GOOGLE_AUTH_ENABLED = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== "YOUR_GOOGLE_CLIENT_ID");

const cleanEnvUrl = (val, fallback) => {
  if (!val || val.includes("your-customer-domain") || val.includes("your-vercel-domain") || val.includes("your-domain") || val.includes("railway.app")) {
    return fallback;
  }
  return val.replace(/\/$/, "");
};

const isLocal = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

const getCustomerFallback = () => {
  if (typeof window === "undefined") return "http://localhost:5183";
  if (isLocal) return window.location.port === "5174" ? "http://localhost:5183" : window.location.origin;
  const host = window.location.hostname;
  if (host.includes("-admin")) return `${window.location.protocol}//${host.replace("-admin", "")}`;
  if (host.includes("admin.")) return `${window.location.protocol}//${host.replace("admin.", "")}`;
  if (host.includes("admin")) return `${window.location.protocol}//${host.replace("admin", "")}`;
  return window.location.origin;
};

const getAdminFallback = () => {
  if (typeof window === "undefined") return "http://localhost:5174";
  if (isLocal) return window.location.port === "5183" ? "http://localhost:5174" : window.location.origin;
  const host = window.location.hostname;
  if (host.includes("-customer")) return `${window.location.protocol}//${host.replace("-customer", "-admin")}`;
  if (host.includes("-client")) return `${window.location.protocol}//${host.replace("-client", "-admin")}`;
  if (host.includes("customer.")) return `${window.location.protocol}//${host.replace("customer.", "admin.")}`;
  return window.location.origin;
};

export const PUBLIC_SITE_URL = cleanEnvUrl(import.meta.env.VITE_PUBLIC_SITE_URL, typeof window !== "undefined" ? window.location.origin : "http://localhost:5183");
export const CUSTOMER_SITE_URL = cleanEnvUrl(import.meta.env.VITE_CUSTOMER_SITE_URL, getCustomerFallback());
export const ADMIN_SITE_URL = cleanEnvUrl(import.meta.env.VITE_ADMIN_SITE_URL, getAdminFallback());

export const DEFAULT_DESCRIPTION = "PaSSSna Restaurant serves Sri Lankan-inspired food with online ordering, table reservations, offers, and customer-friendly service.";
export const DEFAULT_OG_IMAGE = `${PUBLIC_SITE_URL}/hero-restaurant.jpg`;
export const DEFAULT_RESTAURANT_SETTINGS = {
  currency: "LKR",
  currencySymbol: "LKR ",
  order: { deliveryCharge: 300, freeDeliveryThreshold: 5000, taxRate: 8, serviceChargeRate: 10 },
  reservation: { maxPartySize: 10 },
  bankTransfer: { bankName: "Commercial Bank of Ceylon", branch: "Colombo 03", accountName: "PaSSSna Restaurant", accountNumber: "1234567890" }
};
