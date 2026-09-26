import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/batch.controller';

const router = Router();
router.use(requireAuth());

router.get('/', requirePermission('inventory.view'), ctrl.listBatches);
router.get('/:id', requirePermission('inventory.view'), ctrl.getBatch);
router.get('/:id/transactions', requirePermission('inventory.view'), ctrl.getBatchTransactions);
router.post('/', requirePermission('inventory.manage'), validateBody(ctrl.createBatchSchema), ctrl.receiveBatch);
router.post('/:id/adjust', requirePermission('inventory.manage'), validateBody(ctrl.adjustStockSchema), ctrl.adjustStock);
router.post('/:id/dispose', requirePermission('inventory.manage'), validateBody(ctrl.disposeSchema), ctrl.disposeBatch);

export default router;
