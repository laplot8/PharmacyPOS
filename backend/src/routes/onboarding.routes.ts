import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { createOrganization, acceptInvitation, getOnboardingStatus } from '../controllers/onboarding.controller';

const router = Router();

router.use(requireAuth({ requireTenant: false }));

router.post('/create-org', createOrganization);
router.post('/accept-invite', acceptInvitation);
router.get('/status', getOnboardingStatus);

export default router;
