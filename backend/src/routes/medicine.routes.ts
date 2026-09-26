import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/medicine.controller';

const router = Router();
router.use(requireAuth());

router.get('/', ctrl.listMedicines);
router.get('/barcode/:code', ctrl.getMedicineByBarcode);
router.get('/:id', ctrl.getMedicine);
router.post('/', requirePermission('medicines.manage'), validateBody(ctrl.medicineSchema), ctrl.createMedicine);
router.patch('/:id', requirePermission('medicines.manage'), validateBody(ctrl.medicineSchema.partial()), ctrl.updateMedicine);
router.patch('/:id/active', requirePermission('medicines.manage'), validateBody(z.object({ isActive: z.boolean() })), ctrl.setMedicineActive);

export default router;
