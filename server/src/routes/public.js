import { Router } from "express";
import { Review, MenuItem } from "../models.js";
import { refreshMenuItemRating } from "./helpers.js";
import { requireAuth, contactLimiter, requireTurnstile } from "../middleware.js";
import { schemas, validateBody } from "../validation.js";
import { apiOk, asyncHandler } from "../utils.js";
import { faq, reviews, promotions, customIngredients, diningMenu, contact, robotsTxt, sitemapXml, guestLookupOrder } from "../controllers/public.js";

const router = Router();

router.get("/faq", asyncHandler(faq));
router.get("/reviews", asyncHandler(reviews));
router.get("/promotions", asyncHandler(promotions));
router.get("/custom-ingredients", asyncHandler(customIngredients));
router.get("/dining/menu", asyncHandler(diningMenu));
router.get("/robots.txt", asyncHandler(robotsTxt));
router.get("/sitemap.xml", asyncHandler(sitemapXml));
router.post("/orders/guest-lookup", asyncHandler(guestLookupOrder));

router.post(
  "/contact",
  contactLimiter,
  requireTurnstile,
  validateBody(schemas.contact),
  asyncHandler(contact)
);

router.post(
  "/reviews",
  requireAuth,
  validateBody(schemas.review),
  asyncHandler(async (req, res) => {
    const item = await MenuItem.findOne({ _id: req.body.menuItem, isAvailable: true });
    if (!item) return res.status(404).json({ success: false, message: "Menu item not found" });
    const review = await Review.findOneAndUpdate(
      { user: req.user._id, menuItem: item._id },
      { ...req.body, name: req.user.name, isCustomerSubmitted: true, status: "pending" },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await refreshMenuItemRating(item._id);
    apiOk(res, review, "Review submitted for approval");
  })
);

export default router;
