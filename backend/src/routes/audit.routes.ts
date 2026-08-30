import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import * as ctrl from '../controllers/audit.controller';

const router = Router();
router.use(requireAuth(), requirePermission('audit.view'));

router.get('/', ctrl.listAuditLogs);

export default router;
