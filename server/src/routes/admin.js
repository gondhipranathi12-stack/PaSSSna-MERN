import express from "express";
import { Router } from "express";
import multer from "multer";
import { requireAuth, requireRole, checkoutLimiter, reportLimiter } from "../middleware.js";
import { schemas, validateBody } from "../validation.js";
import { asyncHandler } from "../utils.js";
import { adminModels } from "./helpers.js";
import {
  getInterface, updateInterface, uploadImage,
  createPaymentIntentHandler, uploadBankReceipt, paymentWebhook,
  orderPdf, invoicePdf, reportPdf, refundPayment,
  dashboardStats, ordersByType, diningSessions, rotateDiningAccess,
  createManualOrder, cancelOrder, reservationCalendar, createManualReservation,
  lowStock, floorPlan, tableAvailability, staffSchedule, staffPerformance,
  createStaffReview, updateStaffSchedule, deleteStaffSchedule, toggleStaff, togglePromotion,
  promotionAnalytics, markAllContactRead, generateReport, exportReport,
  salesReport, inventoryReport, staffReport, loyaltyRedemptions,
  fulfillRedemption, listResource, getResource, createResource,
  updateResource, deleteResource, updateOrderStatus, updateReservationStatus,
  toggleMenuAvailability, restock, toggleTable, updateTablePosition,
  replyContact, exportReportByType, reportPdfById,
  bulkUpdateOrderStatus, bulkRestock, bulkToggleMenuAvailability,
  revenueTrends, popularItems, topCustomers, inventoryAnalytics, reservationAnalytics, ingredientUsageReport,
  getSalarySlip, assignDeliveryDriver, mergeTables, unmergeTable,
  listPayroll, createPayroll, updatePayroll, approvePayroll, payPayroll, getPayrollSlip, deletePayroll,
  getSystemSettings, updateSystemSettingsController
} from "../controllers/admin.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      return cb(new Error("Only image uploads are allowed"));
    }
    cb(null, true);
  }
});

router.get("/admin/interface", requireAuth, requireRole("admin", "staff"), asyncHandler(getInterface));
router.put("/admin/interface", requireAuth, requireRole("admin", "staff"), asyncHandler(updateInterface));
router.post("/upload", requireAuth, requireRole("admin", "staff"), upload.single("file"), asyncHandler(uploadImage));
router.post("/payments/intent", requireAuth, checkoutLimiter, validateBody(schemas.paymentIntent), asyncHandler(createPaymentIntentHandler));
router.post("/payments/bank-receipt", requireAuth, upload.single("file"), asyncHandler(uploadBankReceipt));
router.post("/payments/webhook", express.raw({ type: "application/json" }), asyncHandler(paymentWebhook));
router.post("/payments/:id/refund", requireAuth, requireRole("admin"), asyncHandler(refundPayment));
router.get("/pdf/order/:id", requireAuth, asyncHandler(orderPdf));
router.get("/pdf/invoice/:id", requireAuth, asyncHandler(invoicePdf));
router.get("/pdf/report/:type", requireAuth, requireRole("admin", "staff"), asyncHandler(reportPdf));
router.get("/admin/dashboard/stats", requireAuth, requireRole("admin", "staff"), asyncHandler(dashboardStats));
router.get("/admin/orders/type/:type", requireAuth, requireRole("admin", "staff"), asyncHandler(ordersByType));
router.get("/admin/dining/sessions", requireAuth, requireRole("admin", "staff"), asyncHandler(diningSessions));
router.post("/admin/tables/:id/dining-access", requireAuth, requireRole("admin", "staff"), asyncHandler(rotateDiningAccess));
router.post("/admin/orders/manual", requireAuth, requireRole("admin", "staff"), asyncHandler(createManualOrder));
router.patch("/admin/orders/:id/cancel", requireAuth, requireRole("admin", "staff"), asyncHandler(cancelOrder));
router.get("/admin/reservations/calendar", requireAuth, requireRole("admin", "staff"), asyncHandler(reservationCalendar));
router.post("/admin/reservations/manual", requireAuth, requireRole("admin", "staff"), asyncHandler(createManualReservation));
router.get("/admin/inventory/low-stock", requireAuth, requireRole("admin", "staff"), asyncHandler(lowStock));
router.get("/admin/tables/floor-plan", requireAuth, requireRole("admin", "staff"), asyncHandler(floorPlan));
router.get("/admin/tables/availability", requireAuth, requireRole("admin", "staff"), asyncHandler(tableAvailability));
router.get("/admin/staff/schedule", requireAuth, requireRole("admin", "staff"), asyncHandler(staffSchedule));
router.get("/admin/staff/:id/performance", requireAuth, requireRole("admin", "staff"), asyncHandler(staffPerformance));
router.post("/admin/staff/:id/performance-reviews", requireAuth, requireRole("admin"), validateBody(schemas.staffPerformanceReview), asyncHandler(createStaffReview));
router.post("/admin/staff/schedule/update", requireAuth, requireRole("admin"), validateBody(schemas.shiftSchedule), asyncHandler(updateStaffSchedule));
router.delete("/admin/staff/schedule/:id", requireAuth, requireRole("admin"), asyncHandler(deleteStaffSchedule));
router.patch("/admin/staff/:id/toggle", requireAuth, requireRole("admin"), asyncHandler(toggleStaff));
router.patch("/admin/promotions/:id/toggle", requireAuth, requireRole("admin"), asyncHandler(togglePromotion));
router.get("/admin/promotions/:id/analytics", requireAuth, requireRole("admin", "staff"), asyncHandler(promotionAnalytics));
router.patch("/admin/contact/mark-all-read", requireAuth, requireRole("admin"), asyncHandler(markAllContactRead));
router.get("/admin/reports/generate", requireAuth, requireRole("admin", "staff"), reportLimiter, asyncHandler(generateReport));
router.get("/admin/reports/export", requireAuth, requireRole("admin", "staff"), asyncHandler(exportReport));
router.get("/admin/reports/sales", requireAuth, requireRole("admin", "staff"), asyncHandler(salesReport));
router.get("/admin/reports/inventory", requireAuth, requireRole("admin", "staff"), asyncHandler(inventoryReport));
router.get("/admin/reports/staff", requireAuth, requireRole("admin", "staff"), asyncHandler(staffReport));
router.get("/admin/loyalty-redemptions", requireAuth, requireRole("admin", "staff"), asyncHandler(loyaltyRedemptions));
router.post("/admin/loyalty-redemptions/:id/fulfill", requireAuth, requireRole("admin", "staff"), validateBody(schemas.loyaltyFulfillment), asyncHandler(fulfillRedemption));
router.get("/admin/analytics/revenue-trends", requireAuth, requireRole("admin", "staff"), asyncHandler(revenueTrends));
router.get("/admin/analytics/popular-items", requireAuth, requireRole("admin", "staff"), asyncHandler(popularItems));
router.get("/admin/analytics/top-customers", requireAuth, requireRole("admin", "staff"), asyncHandler(topCustomers));
router.get("/admin/analytics/inventory", requireAuth, requireRole("admin", "staff"), asyncHandler(inventoryAnalytics));
router.get("/admin/analytics/reservations", requireAuth, requireRole("admin", "staff"), asyncHandler(reservationAnalytics));

for (const [resource, Model] of Object.entries(adminModels)) {
  router.get(`/admin/${resource}`, requireAuth, requireRole("admin", "staff"), asyncHandler((req, res) => listResource(req, res, resource, Model)));
  router.get(`/admin/${resource}/:id`, requireAuth, requireRole("admin", "staff"), asyncHandler((req, res) => getResource(req, res, resource, Model)));
  router.post(`/admin/${resource}`, requireAuth, requireRole("admin"), asyncHandler((req, res) => createResource(req, res, resource, Model)));
  router.put(`/admin/${resource}/:id`, requireAuth, requireRole("admin"), asyncHandler((req, res) => updateResource(req, res, resource, Model)));
  router.delete(`/admin/${resource}/:id`, requireAuth, requireRole("admin"), asyncHandler((req, res) => deleteResource(req, res, resource, Model)));
}

router.patch("/admin/orders/:id/status", requireAuth, requireRole("admin", "staff"), validateBody(schemas.orderStatus), asyncHandler(updateOrderStatus));
router.patch("/admin/reservations/:id/status", requireAuth, requireRole("admin", "staff"), validateBody(schemas.reservationStatus), asyncHandler(updateReservationStatus));
router.patch("/admin/menu/:id/toggle-availability", requireAuth, requireRole("admin"), asyncHandler(toggleMenuAvailability));
router.post("/admin/inventory/:id/restock", requireAuth, requireRole("admin", "staff"), validateBody(schemas.inventoryRestock), asyncHandler(restock));
router.patch("/admin/tables/:id/toggle", requireAuth, requireRole("admin", "staff"), validateBody(schemas.tableToggle), asyncHandler(toggleTable));
router.patch("/admin/tables/:id/position", requireAuth, requireRole("admin"), validateBody(schemas.tablePosition), asyncHandler(updateTablePosition));
router.post("/admin/tables/merge", requireAuth, requireRole("admin"), asyncHandler(mergeTables));
router.post("/admin/tables/:id/unmerge", requireAuth, requireRole("admin"), asyncHandler(unmergeTable));
router.post("/admin/contact/:id/reply", requireAuth, requireRole("admin"), validateBody(schemas.contactReply), asyncHandler(replyContact));
router.get("/admin/reports/export/:type", requireAuth, requireRole("admin", "staff"), asyncHandler(exportReportByType));
router.get("/admin/reports/ingredient-usage", requireAuth, requireRole("admin"), asyncHandler(ingredientUsageReport));
router.get("/admin/reports/:id/pdf", requireAuth, requireRole("admin", "staff"), asyncHandler(reportPdfById));
router.post("/admin/orders/bulk-status", requireAuth, requireRole("admin"), validateBody(schemas.bulkOrderStatus), asyncHandler(bulkUpdateOrderStatus));
router.post("/admin/inventory/bulk-restock", requireAuth, requireRole("admin"), validateBody(schemas.bulkRestock), asyncHandler(bulkRestock));
router.post("/admin/menu/bulk-toggle-availability", requireAuth, requireRole("admin"), validateBody(schemas.bulkToggleMenuAvailability), asyncHandler(bulkToggleMenuAvailability));
router.get("/admin/staff/:id/salary-slip", requireAuth, requireRole("admin", "staff"), asyncHandler(getSalarySlip));
router.post("/admin/orders/:id/assign-driver", requireAuth, requireRole("admin", "staff"), asyncHandler(assignDeliveryDriver));

router.get("/admin/payroll", requireAuth, requireRole("admin", "staff"), asyncHandler(listPayroll));
router.post("/admin/payroll", requireAuth, requireRole("admin"), asyncHandler(createPayroll));
router.put("/admin/payroll/:id", requireAuth, requireRole("admin"), asyncHandler(updatePayroll));
router.patch("/admin/payroll/:id/approve", requireAuth, requireRole("admin"), asyncHandler(approvePayroll));
router.patch("/admin/payroll/:id/pay", requireAuth, requireRole("admin"), asyncHandler(payPayroll));
router.get("/admin/payroll/:id/slip", requireAuth, requireRole("admin", "staff"), asyncHandler(getPayrollSlip));
router.delete("/admin/payroll/:id", requireAuth, requireRole("admin"), asyncHandler(deletePayroll));

router.get("/admin/settings", requireAuth, requireRole("admin", "staff"), asyncHandler(getSystemSettings));
router.put("/admin/settings", requireAuth, requireRole("admin", "staff"), asyncHandler(updateSystemSettingsController));

export default router;
