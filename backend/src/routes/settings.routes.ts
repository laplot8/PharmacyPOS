import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/settings.controller';

const router = Router();
router.use(requireAuth());

// Admin-only pharmacy-wide configuration
router.get('/pharmacy', requirePermission('settings.manage'), ctrl.getPharmacySettings);
router.patch('/pharmacy', requirePermission('settings.manage'), validateBody(ctrl.updatePharmacySettingsSchema), ctrl.updatePharmacySettings);

// Any authenticated user's own preferences
router.get('/me/preferences', ctrl.getMyPreferences);
router.patch('/me/preferences', validateBody(ctrl.updatePreferencesSchema), ctrl.updateMyPreferences);
router.post('/me/fcm-token', validateBody(z.object({ token: z.string().min(10) })), ctrl.registerFcmToken);

export default router;
