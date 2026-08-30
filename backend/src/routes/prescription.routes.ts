import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/prescription.controller';

const router = Router();
router.use(requireAuth(), requirePermission('prescriptions.manage'));

router.get('/', ctrl.listPrescriptions);
router.get('/:id', ctrl.getPrescription);
router.post('/', validateBody(ctrl.createPrescriptionSchema), ctrl.createPrescription);
// Verification is Admin-only per the plan ("link to sale; Admin verification") — a separate
// permission from plain create/view so a Cashier (who also has prescriptions.manage, to attach
// a prescription at the POS) can't self-verify one.
router.post('/:id/verify', requirePermission('prescriptions.verify'), ctrl.verifyPrescription);
router.post('/:id/reject', requirePermission('prescriptions.verify'), validateBody(ctrl.rejectSchema), ctrl.rejectPrescription);

export default router;
