import { Router } from "express";
import multer from "multer";
import { schemas, validateBody, validateQuery } from "../validation.js";
import { requireAuth } from "../middleware.js";
import { asyncHandler } from "../utils.js";
import {
  getProfile,
  updateProfile,
  updatePassword,
  deleteProfile,
  updateNotificationPreferences,
  cartAdd,
  cartUpdate,
  cartRemove,
  cartSync,
  cartClear,
  cartRemovePromo,
  cartSummary,
  cartApplyPromo,
  listOrders,
  getOrder,
  cancelOrder,
  getInvoice,
  getLoyalty,
  loyaltyRedeem,
  loyaltyUse,
  listNotifications,
  recentNotifications,
  checkNotifications,
  readNotifications,
  readAllNotifications,
  uploadReviewImage,
  subscribePush,
  unsubscribePush,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  listSavedCards,
  saveCard,
  deleteSavedCard,
  setDefaultCard,
  getCardSetupIntent,
  createStripeCustomer,
  getOrderTracking,
  updateDeliveryLocation
} from "../controllers/customer.js";

const reviewUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      const err = new Error("Only image uploads are allowed");
      err.status = 422;
      return cb(err);
    }
    cb(null, true);
  }
});

const router = Router();

router.get("/profile", requireAuth, asyncHandler(getProfile));
router.put("/profile", requireAuth, validateBody(schemas.profile), asyncHandler(updateProfile));
router.put("/profile/password", requireAuth, validateBody(schemas.profilePassword), asyncHandler(updatePassword));
router.delete("/profile", requireAuth, asyncHandler(deleteProfile));
router.put("/profile/notifications", requireAuth, asyncHandler(updateNotificationPreferences));
router.post("/cart/add", requireAuth, asyncHandler(cartAdd));
router.put("/cart/update/:id", requireAuth, asyncHandler(cartUpdate));
router.delete("/cart/remove/:id", requireAuth, asyncHandler(cartRemove));
router.post("/cart/sync", requireAuth, asyncHandler(cartSync));
router.post("/cart/clear", requireAuth, asyncHandler(cartClear));
router.post("/cart/remove-promo", asyncHandler(cartRemovePromo));
router.get("/cart/summary", requireAuth, asyncHandler(cartSummary));
router.post("/cart/apply-promo", validateBody(schemas.promo), asyncHandler(cartApplyPromo));
router.get("/orders", requireAuth, asyncHandler(listOrders));
router.get("/orders/:id", requireAuth, asyncHandler(getOrder));
router.get("/orders/:id/track", asyncHandler(getOrderTracking));
router.post("/orders/:id/location", requireAuth, asyncHandler(updateDeliveryLocation));
router.post("/orders/:id/cancel", requireAuth, validateBody(schemas.cancelOrder), asyncHandler(cancelOrder));
router.get("/orders/:id/invoice", requireAuth, asyncHandler(getInvoice));
router.get("/loyalty", requireAuth, asyncHandler(getLoyalty));
router.post("/loyalty/redeem", requireAuth, asyncHandler(loyaltyRedeem));
router.post("/loyalty/:id/use", requireAuth, asyncHandler(loyaltyUse));
router.get("/notifications", requireAuth, asyncHandler(listNotifications));
router.get("/notifications/recent", requireAuth, asyncHandler(recentNotifications));
router.get("/notifications/check", requireAuth, asyncHandler(checkNotifications));
router.post("/notifications/read", requireAuth, asyncHandler(readNotifications));
router.post("/notifications/read-all", requireAuth, asyncHandler(readAllNotifications));
router.post("/upload/review-image", requireAuth, reviewUpload.single("file"), asyncHandler(uploadReviewImage));
router.post("/push/subscribe", requireAuth, asyncHandler(subscribePush));
router.delete("/push/subscribe", requireAuth, asyncHandler(unsubscribePush));
router.get("/addresses", requireAuth, asyncHandler(listAddresses));
router.post("/addresses", requireAuth, asyncHandler(createAddress));
router.put("/addresses/:id", requireAuth, asyncHandler(updateAddress));
router.delete("/addresses/:id", requireAuth, asyncHandler(deleteAddress));
router.post("/addresses/:id/default", requireAuth, asyncHandler(setDefaultAddress));
router.get("/cards", requireAuth, asyncHandler(listSavedCards));
router.post("/cards", requireAuth, asyncHandler(saveCard));
router.delete("/cards/:id", requireAuth, asyncHandler(deleteSavedCard));
router.post("/cards/:id/default", requireAuth, asyncHandler(setDefaultCard));
router.get("/cards/setup-intent", requireAuth, asyncHandler(getCardSetupIntent));
router.post("/cards/create-customer", requireAuth, asyncHandler(createStripeCustomer));

export default router;
