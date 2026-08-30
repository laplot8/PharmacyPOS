import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import * as ctrl from '../controllers/inventory.controller';

const router = Router();
router.use(requireAuth(), requirePermission('inventory.view'));

router.get('/overview', ctrl.inventoryOverview);
router.get('/transactions', ctrl.inventoryTransactions);
router.get('/expiry/expired', ctrl.expiredBatches);
router.get('/expiry/expiring-soon', ctrl.expiringSoonBatches);
router.get('/low-stock', ctrl.lowStockMedicines);

export default router;
