import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import * as ctrl from '../controllers/customer.controller';

const router = Router();
router.use(requireAuth(), requirePermission('customers.manage'));

router.get('/', ctrl.listCustomers);
router.get('/:id', ctrl.getCustomer);
router.get('/:id/history', ctrl.getCustomerPurchaseHistory);
router.post('/', validateBody(ctrl.customerSchema), ctrl.createCustomer);
router.patch('/:id', validateBody(ctrl.customerSchema.partial()), ctrl.updateCustomer);

export default router;
