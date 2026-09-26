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
router.post('/', validateBody(ctrl.createPurchaseSchema), idempotent('purchases.create'), ctrl.createPurchase);
router.post('/:id/receive', ctrl.receivePurchase);
router.post('/:id/cancel', ctrl.cancelPurchase);

router.get('/returns/list', ctrl.listPurchaseReturns);
router.post('/returns', validateBody(ctrl.createPurchaseReturnSchema), idempotent('purchases.return'), ctrl.createPurchaseReturn);

export default router;
