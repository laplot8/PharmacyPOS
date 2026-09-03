import { Router } from 'express';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.middleware';
import {
  getPlatformStats,
  listAllOrganizations,
  getOrganizationDetail,
  suspendOrganization,
  updateOrganizationPlan,
  listAllUsers,
  setSuperAdmin,
  getPlatformAuditLogs,
} from '../controllers/superAdmin.controller';

const router = Router();

router.use(requireAuth({ requireTenant: false }), requireSuperAdmin());

router.get('/stats', getPlatformStats);
router.get('/organizations', listAllOrganizations);
router.get('/organizations/:id', getOrganizationDetail);
router.post('/organizations/:id/suspend', suspendOrganization);
router.put('/organizations/:id/plan', updateOrganizationPlan);
router.get('/users', listAllUsers);
router.post('/users/:userId/superadmin', setSuperAdmin);
router.get('/audit-logs', getPlatformAuditLogs);

export default router;
