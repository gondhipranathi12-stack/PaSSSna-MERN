import { Router } from "express";
import { MenuItem, CustomIngredient } from "../models.js";
import { requireAuth, requireRole, diningLimiter, verifyDiningToken } from "../middleware.js";
import { schemas, validateBody } from "../validation.js";
import { apiOk, asyncHandler } from "../utils.js";
import { updateDiningCartLine, removeDiningCartLine, clearDiningCart } from "./helpers.js";
import {
  getSession, login, cartAdd, cartUpdate, cartPatch,
  cartRemove, cartDelete, cartClear, customMeal,
  placeOrder, closeSession, updates
} from "../controllers/dining.js";

function injectDiningToken(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    if (res.locals.diningNewToken) {
      body = { ...body, diningToken: res.locals.diningNewToken };
    }
    return originalJson(body);
  };
  next();
}

const verifyToken = [verifyDiningToken, injectDiningToken];

const router = Router();

router.post("/dining/login", validateBody(schemas.diningLogin), asyncHandler(login));

router.get("/dining/menu", asyncHandler(async (_req, res) => res.json(await MenuItem.find({ isAvailable: true }).limit(100))));

router.get("/dining/session/:code", asyncHandler(getSession));

router.post("/dining/cart/add", verifyToken, asyncHandler(cartAdd));

router.post("/dining/cart/update/:lineId", verifyToken, asyncHandler(cartUpdate));
router.patch("/dining/cart/:lineId", verifyToken, asyncHandler(cartPatch));
router.post("/dining/cart/remove/:lineId", verifyToken, asyncHandler(cartRemove));
router.delete("/dining/cart/:lineId", verifyToken, asyncHandler(cartDelete));
router.post("/dining/cart/clear", verifyToken, asyncHandler(cartClear));

router.post("/dining/custom-meal", asyncHandler(customMeal));

router.post("/dining/place-order", verifyToken, asyncHandler(placeOrder));

router.post("/dining/close", requireAuth, requireRole("admin", "staff"), diningLimiter, asyncHandler(closeSession));

router.get("/dining/updates", asyncHandler(updates));

router.get("/custom-ingredients", asyncHandler(async (_req, res) => res.json(await CustomIngredient.find({ isAvailable: true }))));

export default router;
