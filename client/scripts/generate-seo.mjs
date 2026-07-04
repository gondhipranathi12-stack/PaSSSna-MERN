import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, "..", "public");
const siteUrl = (process.env.VITE_PUBLIC_SITE_URL || "http://localhost:5183").replace(/\/$/, "");
const publicRoutes = ["", "/menu", "/reservation", "/contact", "/about", "/faq", "/privacy-policy", "/terms-conditions"];

mkdirSync(publicDir, { recursive: true });

writeFileSync(
  join(publicDir, "robots.txt"),
  [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /customer",
    "Disallow: /checkout",
    "Disallow: /cart",
    `Sitemap: ${siteUrl}/sitemap.xml`
  ].join("\n")
);

writeFileSync(
  join(publicDir, "sitemap.xml"),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...publicRoutes.map((route) => `  <url><loc>${siteUrl}${route}</loc></url>`),
    "</urlset>"
  ].join("\n")
);
