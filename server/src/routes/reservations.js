import { Router } from "express";
import { requireAuth, checkoutLimiter } from "../middleware.js";
import { schemas, validateBody, validateQuery } from "../validation.js";
import { asyncHandler } from "../utils.js";
import {
  availableTimes,
  checkAvailability,
  availableTables,
  createReservation,
  listReservations,
  getReservation,
  payDeposit,
  confirmDepositPayment,
  cancelReservation,
  joinWaitlist,
  listWaitlist,
  leaveWaitlist
} from "../controllers/reservation.js";

const router = Router();

router.get("/reservation/available-times", validateQuery(schemas.reservationQuery), asyncHandler(availableTimes));
router.get("/reservation/check", validateQuery(schemas.reservationQuery), asyncHandler(checkAvailability));
router.get("/tables/available", validateQuery(schemas.reservationQuery), asyncHandler(availableTables));
router.post("/reservations", requireAuth, checkoutLimiter, validateBody(schemas.reservation), asyncHandler(createReservation));
router.get("/reservations", requireAuth, asyncHandler(listReservations));
router.get("/reservations/:id", requireAuth, asyncHandler(getReservation));
router.post("/reservations/:id/pay-deposit", requireAuth, asyncHandler(payDeposit));
router.post("/reservations/deposit/confirm", requireAuth, asyncHandler(confirmDepositPayment));
router.post("/reservations/:id/cancel", requireAuth, validateBody(schemas.cancelOrder), asyncHandler(cancelReservation));
router.post("/reservations/waitlist", requireAuth, asyncHandler(joinWaitlist));
router.get("/reservations/waitlist", requireAuth, asyncHandler(listWaitlist));
router.post("/reservations/waitlist/:id/leave", requireAuth, asyncHandler(leaveWaitlist));

export default router;
