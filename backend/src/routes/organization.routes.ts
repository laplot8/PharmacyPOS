import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import {
  getMyOrganizations,
  switchOrganization,
  getCurrentOrganization,
  updateCurrentOrganization,
  listMembers,
  inviteMember,
  listInvitations,
  revokeInvitation,
  updateMemberRole,
  removeMember,
  transferOwnership,
} from '../controllers/organization.controller';

const router = Router();

// Routes that don't require an active tenant header (workspace list / switch)
router.get('/my-orgs', requireAuth({ requireTenant: false }), getMyOrganizations);
router.post('/switch', requireAuth({ requireTenant: false }), switchOrganization);

// Tenant-scoped routes
router.use(requireAuth({ requireTenant: true }));

router.get('/current', getCurrentOrganization);
router.put('/current', requireRole('owner', 'admin'), updateCurrentOrganization);

router.get('/members', listMembers);
router.post('/invitations', requireRole('owner', 'admin'), inviteMember);
router.get('/invitations', requireRole('owner', 'admin'), listInvitations);
router.delete('/invitations/:id', requireRole('owner', 'admin'), revokeInvitation);

router.put('/members/:memberId/role', requireRole('owner', 'admin'), updateMemberRole);
router.delete('/members/:memberId', requireRole('owner', 'admin'), removeMember);
router.post('/transfer-ownership', requireRole('owner'), transferOwnership);

export default router;
