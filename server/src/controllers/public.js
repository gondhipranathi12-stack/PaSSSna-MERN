import { ContactMessage, Order, SiteContent, Review, Promotion, MenuItem, CustomIngredient } from "../models.js";
import { apiOk, emit, siteUrl, xmlEscape } from "../utils.js";

export async function faq(_req, res) {
  const main = await SiteContent.findOne({ key: "main" }).lean();
  const faqs = main?.content?.faqs;
  apiOk(res, faqs?.length ? faqs : [
    { q: "Can I book a table online?", a: "Yes. Use the reservation flow and pick a time slot." },
    { q: "Do you support delivery and takeaway?", a: "Yes. Checkout supports delivery, takeaway, and dining." },
    { q: "Can I customize meals?", a: "Yes. Dining has a custom meal builder with base, protein, vegetables, and add-ons." }
  ]);
}

export async function reviews(_req, res) {
  apiOk(res, await Review.find({ status: "approved", isCustomerSubmitted: true }).populate("menuItem", "name").sort({ createdAt: -1 }).limit(12));
}

export async function promotions(_req, res) {
  const now = new Date();
  apiOk(res, await Promotion.find({
    isActive: true,
    isVisible: true,
    type: { $in: ["percentage", "fixed", "free_item", "bogo"] },
    $and: [
      { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
      { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      { $or: [{ maximumUses: { $exists: false } }, { maximumUses: null }, { maximumUses: 0 }, { $expr: { $lt: ["$timesUsed", "$maximumUses"] } }] }
    ]
  }).sort({ endDate: 1, createdAt: -1 }).limit(6));
}

export async function customIngredients(_req, res) {
  apiOk(res, await CustomIngredient.find({ isAvailable: true }));
}

export async function diningMenu(_req, res) {
  apiOk(res, await MenuItem.find({ isAvailable: true }).limit(100));
}

export async function contact(req, res) {
  const message = await ContactMessage.create(req.body);
  emit(req, "notifications", "contact:new", message);
  apiOk(res, message, "Message received");
}

export async function robotsTxt(_req, res) {
  res.type("text/plain").send([
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /customer",
    "Disallow: /checkout",
    "Disallow: /cart",
    `Sitemap: ${siteUrl("/sitemap.xml")}`
  ].join("\n"));
}

export async function sitemapXml(_req, res) {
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
}

export async function guestLookupOrder(req, res) {
  const { email, orderNumber } = req.body;
  if (!email || !orderNumber) {
    return res.status(422).json({ success: false, message: "Email and order number are required" });
  }
  const order = await Order.findOne({ customerEmail: String(email).toLowerCase(), orderNumber: String(orderNumber).toUpperCase() })
    .select("-paymentCard -providerPayload");
  if (!order) return res.status(404).json({ success: false, message: "Order not found. Check your email and order number." });
  apiOk(res, order);
}
