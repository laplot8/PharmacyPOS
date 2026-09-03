import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import { idempotent } from '../middleware/idempotency.middleware';
import * as ctrl from '../controllers/supplier.controller';

const router = Router();
router.use(requireAuth(), requirePermission('suppliers.manage'));

router.get('/', ctrl.listSuppliers);
router.get('/:id', ctrl.getSupplier);
router.post('/', validateBody(ctrl.supplierSchema), ctrl.createSupplier);
router.patch('/:id', validateBody(ctrl.supplierSchema.partial()), ctrl.updateSupplier);
router.patch('/:id/active', validateBody(z.object({ isActive: z.boolean() })), ctrl.setSupplierActive);
router.get('/:id/payments', ctrl.listSupplierPayments);
router.post('/:id/payments', idempotent('suppliers.payment'), validateBody(ctrl.supplierPaymentSchema), ctrl.recordSupplierPayment);

export default router;
