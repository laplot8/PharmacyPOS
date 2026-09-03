import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/settings.controller';

const router = Router();
router.use(requireAuth());

// Pharmacy-wide configuration — readable by any authenticated user (matches the read-open/
// write-gated pattern used elsewhere, e.g. medicine.routes.ts's GET vs POST/PATCH), since
// non-admin screens (POS, receipts, reports) need the real currency/tax/receipt settings too.
// Only mutating it stays Admin-only.
router.get('/pharmacy', ctrl.getPharmacySettings);
router.patch('/pharmacy', requirePermission('settings.manage'), validateBody(ctrl.updatePharmacySettingsSchema), ctrl.updatePharmacySettings);

// Any authenticated user's own preferences
router.get('/me/preferences', ctrl.getMyPreferences);
router.patch('/me/preferences', validateBody(ctrl.updatePreferencesSchema), ctrl.updateMyPreferences);
router.post('/me/fcm-token', validateBody(z.object({ token: z.string().min(10) })), ctrl.registerFcmToken);

export default router;
