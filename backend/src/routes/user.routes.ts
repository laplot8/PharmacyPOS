import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/user.controller';

// Self-service routes (any authenticated user, no `users.manage` permission) — must be registered
// before the admin-only router below since both mount at the same `/users` prefix and Express
// matches path segments in registration order, not specificity.
const meRouter = Router();
meRouter.patch('/me', requireAuth({ requireTenant: false }), validateBody(ctrl.updateMeSchema), ctrl.updateMe);

const router = Router();
router.use(requireAuth(), requirePermission('users.manage'));

router.get('/', ctrl.listUsers);
router.get('/:id', ctrl.getUser);
router.post('/', validateBody(ctrl.createUserSchema), ctrl.createUser);
router.patch('/:id', validateBody(ctrl.updateUserSchema), ctrl.updateUser);
router.patch('/:id/active', validateBody(z.object({ isActive: z.boolean() })), ctrl.setUserActive);
router.post('/:id/reset-password', validateBody(ctrl.resetUserPasswordSchema), ctrl.resetUserPassword);

export { meRouter };
export default router;
