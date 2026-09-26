import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import { idempotent } from '../middleware/idempotency.middleware';
import * as ctrl from '../controllers/sale.controller';

const router = Router();
router.use(requireAuth());

router.get('/', requirePermission('sales.view'), ctrl.listSales);
router.get('/:id', requirePermission('sales.view'), ctrl.getSale);
router.get('/:id/receipt', requirePermission('sales.view'), ctrl.getSaleReceipt);
router.post('/', requirePermission('pos.sell'), validateBody(ctrl.createSaleSchema), idempotent('sales.create'), ctrl.createSale);

router.get('/returns/list', requirePermission('sales.view'), ctrl.listSaleReturns);
router.post(
  '/returns',
  requirePermission('sales.return'),
  validateBody(ctrl.createSaleReturnSchema),
  idempotent('sales.return'),
  ctrl.createSaleReturn,
);

export default router;
