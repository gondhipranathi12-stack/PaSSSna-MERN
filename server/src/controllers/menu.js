import crypto from "crypto";
import { Category, MenuItem, Review } from "../models.js";
import { pickPagination } from "../routes/helpers.js";
import { apiOk, escapeRegex } from "../utils.js";
import { getCache } from "../cache.js";

async function withCacheFallback(key, ttl, queryFn) {
  try {
    const cache = await getCache();
    const cached = await cache.get(key);
    if (cached) return cached;
    const data = await queryFn();
    cache.set(key, data, ttl).catch(() => {});
    return data;
  } catch {
    return queryFn();
  }
}

export async function getCategories(_req, res) {
  const categories = await withCacheFallback("menu:categories", 60000, () =>
    Category.find({ isActive: true }).sort("sortOrder name")
  );
  apiOk(res, categories);
}

export async function listMenu(req, res) {
  const cacheKey = `menu:list:${crypto.createHash("md5").update(JSON.stringify(req.query)).digest("hex")}`;
  const result = await withCacheFallback(cacheKey, 60000, async () => {
    const { page, limit } = pickPagination(req);
    const query = { isAvailable: true };
    if (req.query.category && req.query.category !== "all") query.category = req.query.category;
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), "i");
      query.$or = [{ name: regex }, { description: regex }, { category: regex }, { ingredients: regex }];
    }
    const sort =
      req.query.sort === "price_low"
        ? { basePrice: 1 }
        : req.query.sort === "price_high"
          ? { basePrice: -1 }
          : req.query.sort === "newest"
            ? { createdAt: -1 }
            : { isFastMoving: -1, totalOrders: -1, sortOrder: 1 };
    const [items, total, fastMoving, offers, totalFastMoving, ratingAgg] = await Promise.all([
      MenuItem.find(query).sort(sort).skip((page - 1) * limit).limit(limit),
      MenuItem.countDocuments(query),
      MenuItem.find({ isFastMoving: true, isAvailable: true }).limit(6),
      MenuItem.find({ offerPrice: { $gt: 0 }, isAvailable: true }).limit(6),
      MenuItem.countDocuments({ isFastMoving: true, isAvailable: true }),
      Review.aggregate([{ $match: { status: "approved" } }, { $group: { _id: null, avgRating: { $avg: "$rating" } } }])
    ]);
    const averageRating = ratingAgg?.[0]?.avgRating ? Number(ratingAgg[0].avgRating.toFixed(1)) : 4.5;
    return { items, total, page, limit, fastMoving, offers, totalFastMoving, averageRating };
  });
  apiOk(res, result);
}

export async function searchMenu(req, res) {
  const regex = new RegExp(escapeRegex(req.query.q), "i");
  const items = await MenuItem.find({ isAvailable: true, $or: [{ name: regex }, { description: regex }] }).limit(10);
  apiOk(res, items);
}

export async function menuByCategory(req, res) {
  const { page, limit } = pickPagination(req);
  const [items, total] = await Promise.all([
    MenuItem.find({ category: req.params.category, isAvailable: true }).sort({ sortOrder: 1 }).skip((page - 1) * limit).limit(limit),
    MenuItem.countDocuments({ category: req.params.category, isAvailable: true })
  ]);
  apiOk(res, { items, total, page, limit });
}

export async function getMenuItem(req, res) {
  const item = await MenuItem.findById(req.params.id);
  if (!item) return res.status(404).json({ success: false, message: "Menu item not found" });
  const reviews = await Review.find({ menuItem: item._id, status: "approved", isCustomerSubmitted: true }).sort({ createdAt: -1 }).limit(10);
  const related = await MenuItem.find({ category: item.category, _id: { $ne: item._id }, isAvailable: true }).limit(4);
  apiOk(res, { item, reviews, related });
}
