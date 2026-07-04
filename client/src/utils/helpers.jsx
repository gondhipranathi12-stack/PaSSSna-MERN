import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { PUBLIC_SITE_URL, DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE } from "./constants.js";

export function localDateValue(date = new Date()) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 10);
}

export function localDateTimeValue(date = new Date()) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) return path;
  return `${PUBLIC_SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
}

export function Seo({ title = "PaSSSna Restaurant", description = DEFAULT_DESCRIPTION, image = DEFAULT_OG_IMAGE, noIndex = false }) {
  const location = useLocation();
  useEffect(() => {
    const pageTitle = title.includes("PaSSSna") ? title : `${title} | PaSSSna Restaurant`;
    const canonicalUrl = absoluteUrl(location.pathname);
    document.title = pageTitle;
    setMeta('meta[name="description"]', { name: "description", content: description });
    setMeta('meta[name="robots"]', { name: "robots", content: noIndex ? "noindex,nofollow" : "index,follow" });
    setMeta('meta[property="og:title"]', { property: "og:title", content: pageTitle });
    setMeta('meta[property="og:description"]', { property: "og:description", content: description });
    setMeta('meta[property="og:type"]', { property: "og:type", content: "website" });
    setMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
    setMeta('meta[property="og:image"]', { property: "og:image", content: absoluteUrl(image) });
    setMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
    setMeta('meta[name="twitter:title"]', { name: "twitter:title", content: pageTitle });
    setMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [description, image, location.pathname, noIndex, title]);
  return null;
}

export function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}

function optimizeCloudinaryUrl(url, w = 800) {
  if (!url || typeof url !== "string") return url;
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    if (url.includes("/upload/f_auto")) return url;
    return url.replace("/upload/", `/upload/f_auto,q_auto,w_${w}/`);
  }
  return url;
}

function responsiveSrcSet(url) {
  if (!url || typeof url !== "string") return undefined;
  const raw = url.replace(/\/upload\/f_auto,q_auto(?:,w_\d+)?\//, "/upload/");
  if (raw.includes("res.cloudinary.com") && raw.includes("/upload/")) {
    return [320, 480, 768, 1080].map((width) => `${raw.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`)} ${width}w`).join(", ");
  }
  const picsum = raw.match(/^(https:\/\/picsum\.photos\/seed\/[^/]+)\/\d+\/\d+$/);
  if (picsum) {
    return [360, 640, 900, 1200].map((width) => `${picsum[1]}/${width}/${Math.round(width * 0.78)} ${width}w`).join(", ");
  }
  return undefined;
}

export function SmartImage({ image, src, alt, loading = "lazy", sizes = "100vw", className = "", ...props }) {
  const source = src || image?.url;
  if (!source) return null;
  const targetW = typeof sizes === "string" && (sizes.includes("120") || sizes.includes("80") || sizes.includes("150")) ? 300 : 800;
  const optimized = optimizeCloudinaryUrl(source, targetW);
  return (
    <img
      {...props}
      className={["smart-image", className].filter(Boolean).join(" ")}
      src={optimized}
      srcSet={responsiveSrcSet(source)}
      sizes={sizes}
      alt={alt || image?.alt || ""}
      loading={loading}
      decoding={loading === "eager" ? "sync" : "async"}
      fetchPriority={props.fetchPriority || (loading === "eager" ? "high" : "auto")}
      draggable="false"
    />
  );
}

export const money = (value = 0) => `LKR ${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export function isValidPhoneNumber(value = "") {
  const digits = String(value).replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return false;
  if (new Set(digits).size < 3) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  if (/(\d{2})\1{3,}/.test(digits)) return false;
  let up = 1;
  let down = 1;
  for (let index = 1; index < digits.length; index += 1) {
    const diff = Number(digits[index]) - Number(digits[index - 1]);
    up = diff === 1 ? up + 1 : 1;
    down = diff === -1 ? down + 1 : 1;
    if (up >= 7 || down >= 7) return false;
  }
  if (/(?:00000|11111|22222|33333|44444|55555|66666|77777|88888|99999)/.test(digits)) return false;
  if (digits.startsWith("94")) return /^94[1-9]\d{8}$/.test(digits);
  if (digits.startsWith("0")) return /^0[1-9]\d{8}$/.test(digits);
  return true;
}

export function formatTimeValue(value) {
  if (!value) return "-";
  const [hours = "0", minutes = "0"] = String(value).split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatReservationDate(reservation = {}) {
  const source = reservation.reservationDate || reservation.startAt || reservation.createdAt;
  if (!source) return "-";
  return new Date(source).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

export function labelize(value = "") {
  return String(value || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function shortDate(value) {
  if (!value) return "N/A";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "2-digit" });
}

export function initials(name = "PaSSSna") {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export function categoryLabel(category = "main") {
  const labels = { all: "All Items", appetizer: "Appetizer", main: "Main Course", dessert: "Dessert", drink: "Drink", special: "Special" };
  return labels[normalizeMenuCategory(category)] || String(category).replaceAll("_", " ");
}

export function normalizeMenuCategory(category = "main") {
  const value = String(category || "main").toLowerCase();
  const aliases = { main_course: "main", beverage: "drink", drinks: "drink", appetizers: "appetizer", desserts: "dessert", specials: "special" };
  return aliases[value] || value;
}

export function menuCategoryHref(category = "all") {
  const key = normalizeMenuCategory(category);
  return key === "all" ? "/menu" : `/menu?category=${encodeURIComponent(key)}`;
}

export function menuItemId(item) {
  return String(item?._id || item?.id || "");
}

export function findMenuItemById(items = [], id = "") {
  const target = String(id || "");
  return target ? items.find((item) => menuItemId(item) === target) : null;
}

export function selectedMenuItems(items = [], ids = [], limit = 4) {
  const selectedIds = Array.isArray(ids) ? ids.map(String).filter(Boolean) : [];
  const picked = selectedIds.map((id) => findMenuItemById(items, id)).filter(Boolean);
  return [...new Map(picked.map((item) => [menuItemId(item), item])).values()].slice(0, limit);
}

export function looksLikeLaunchPlaceholder(value = "") {
  const text = String(value || "").trim().toLowerCase();
  return !text ||
    text.includes("...") ||
    text.includes("replace-") ||
    text.includes("your-") ||
    text.includes("@example.") ||
    text.includes(".example") ||
    text.includes("example.com");
}

export function cleanPublicText(value, placeholders = []) {
  const normalized = String(value || "").trim().toLowerCase();
  const isKnownPlaceholder = placeholders.map((item) => String(item).trim().toLowerCase()).includes(normalized);
  return isKnownPlaceholder || looksLikeLaunchPlaceholder(value) ? "" : String(value || "").trim();
}

export function passwordStrength(password = "") {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const labels = ["Too weak", "Basic", "Good", "Strong", "Excellent"];
  return { level: score, percent: Math.max(12, score * 25), label: labels[score] };
}

export function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return null;
}
