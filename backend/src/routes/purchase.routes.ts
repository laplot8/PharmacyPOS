import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import { idempotent } from '../middleware/idempotency.middleware';
import * as ctrl from '../controllers/purchase.controller';

const router = Router();
router.use(requireAuth(), requirePermission('purchases.manage'));

router.get('/', ctrl.listPurchases);
router.get('/:id', ctrl.getPurchase);
router.post('/', idempotent('purchases.create'), validateBody(ctrl.createPurchaseSchema), ctrl.createPurchase);
router.post('/:id/receive', ctrl.receivePurchase);
router.post('/:id/cancel', ctrl.cancelPurchase);

router.get('/returns/list', ctrl.listPurchaseReturns);
router.post('/returns', idempotent('purchases.return'), validateBody(ctrl.createPurchaseReturnSchema), ctrl.createPurchaseReturn);

export default router;
