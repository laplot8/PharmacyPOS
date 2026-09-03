import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { csvExportable } from '../middleware/csvExport.middleware';
import * as ctrl from '../controllers/report.controller';

const router = Router();

// Several of these run aggregation pipelines over the full Sale/Purchase/Batch collections —
// abuse-prone for resource exhaustion even though every caller is already authenticated + permitted.
const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.reportRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many report requests. Please try again later.' },
});

router.use(requireAuth(), requirePermission('reports.view'), reportLimiter);

// `?format=csv` on any of these downloads the report as a CSV file instead of JSON.
router.get('/sales', csvExportable('sales-report'), ctrl.salesReport);
router.get('/purchases', csvExportable('purchase-report'), ctrl.purchaseReport);
router.get('/profit', ctrl.profitReport);
router.get('/inventory-valuation', ctrl.inventoryValuationReport);
router.get('/expiry', csvExportable('expiry-report'), ctrl.expiryReport);
router.get('/low-stock', csvExportable('low-stock-report'), ctrl.lowStockReport);
router.get('/suppliers', csvExportable('supplier-report'), ctrl.supplierReport);
router.get('/customers', csvExportable('customer-report'), ctrl.customerReport);
router.get('/payments', csvExportable('payment-report'), ctrl.paymentReport);
router.get('/returns', ctrl.returnReport);
router.get('/tax', csvExportable('tax-report'), ctrl.taxReport);
router.get('/cashier-performance', csvExportable('cashier-performance-report'), ctrl.cashierPerformanceReport);
router.get('/top-selling', csvExportable('top-selling-report'), ctrl.topSellingReport);

export default router;
