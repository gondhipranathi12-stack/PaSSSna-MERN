import { Router } from "express";
import { schemas, validateQuery } from "../validation.js";
import { asyncHandler } from "../utils.js";
import { getCategories, listMenu, searchMenu, menuByCategory, getMenuItem } from "../controllers/menu.js";

const router = Router();

router.get("/categories", asyncHandler(getCategories));

router.get("/menu", asyncHandler(listMenu));

router.get("/menu/search", validateQuery(schemas.menuSearch), asyncHandler(searchMenu));

router.get("/menu/category/:category", asyncHandler(menuByCategory));

router.get("/menu/:id", asyncHandler(getMenuItem));

export default router;
