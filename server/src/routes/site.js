import { Router } from "express";
import { restaurantConfig } from "../config.js";
import { apiOk, asyncHandler } from "../utils.js";
import { getBrand, getContent, getConfig } from "../controllers/site.js";

const router = Router();

router.get("/site/brand", asyncHandler(getBrand));
router.get("/site/content", asyncHandler(getContent));
router.get("/site/config", getConfig);

export default router;
