import { Router } from "express";
import { checkoutLimiter } from "../middleware.js";
import { schemas, validateBody } from "../validation.js";
import { asyncHandler } from "../utils.js";
import { placeOrder } from "../controllers/checkout.js";

const router = Router();

router.post(
  "/checkout",
  checkoutLimiter,
  validateBody(schemas.checkout),
  asyncHandler(placeOrder)
);

export default router;
