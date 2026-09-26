import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';
import {
  listPlans,
  getSubscription,
  changePlan,
  cancelSubscription,
  reactivateSubscription,
  handleBillingWebhook,
} from '../controllers/billing.controller';

const router = Router();

// Public / open endpoints
router.get('/plans', listPlans);
router.post('/webhook', handleBillingWebhook);

// Protected endpoints
router.use(requireAuth({ requireTenant: true }));

router.get('/subscription', getSubscription);
router.post('/subscribe', requireRole('owner', 'admin'), changePlan);
router.post('/cancel', requireRole('owner'), cancelSubscription);
router.post('/reactivate', requireRole('owner'), reactivateSubscription);

export default router;
