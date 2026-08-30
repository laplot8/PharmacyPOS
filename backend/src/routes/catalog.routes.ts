import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.middleware';
import { requirePermission } from '../middleware/rbac.middleware';
import { validateBody } from '../utils/validate';
import { Category, Brand, Manufacturer } from '../models/Catalog';
import { buildNamedEntityController } from '../controllers/namedEntity.controller';

const entitySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(300).optional(),
});
const activeSchema = z.object({ isActive: z.boolean() });

function mount(model: Parameters<typeof buildNamedEntityController>[0], label: string) {
  const router = Router();
  const ctrl = buildNamedEntityController(model, label);
  router.use(requireAuth());

  router.get('/', ctrl.list);
  router.get('/:id', ctrl.get);
  router.post('/', requirePermission('catalog.manage'), validateBody(entitySchema), ctrl.create);
  router.patch('/:id', requirePermission('catalog.manage'), validateBody(entitySchema.partial()), ctrl.update);
  router.patch('/:id/active', requirePermission('catalog.manage'), validateBody(activeSchema), ctrl.setActive);
  return router;
}

export const categoryRoutes = mount(Category, 'Category');
export const brandRoutes = mount(Brand, 'Brand');
export const manufacturerRoutes = mount(Manufacturer, 'Manufacturer');
