import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import * as ctrl from '../controllers/notification.controller';

const router = Router();
router.use(requireAuth());

router.get('/', ctrl.listMyNotifications);
router.patch('/:id/read', ctrl.markNotificationRead);
router.patch('/read-all', ctrl.markAllNotificationsRead);

export default router;
