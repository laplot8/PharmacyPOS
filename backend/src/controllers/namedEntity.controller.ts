import { Request, Response } from 'express';
import { Model } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { escapeRegex } from '../utils/validate';

/**
 * Shared CRUD (list/get/create/update/deactivate) for the three simple
 * name+description+isActive catalog entities: Category, Brand, Manufacturer.
 * Avoids copy-pasting the same five handlers three times (DRY mandate).
 */
export function buildNamedEntityController(model: Model<any>, label: string) {
  return {
    list: asyncHandler(async (req: Request, res: Response) => {
      const orgId = req.organization?._id;
      if (!orgId) throw new AppError('Organization context required', 400);

      const { q, isActive } = req.query as Record<string, string>;
      const filter: Record<string, unknown> = { organizationId: orgId };
      if (q) filter.name = new RegExp(escapeRegex(q), 'i');
      if (isActive !== undefined) filter.isActive = isActive === 'true';
      const items = await model.find(filter).sort({ name: 1 });
      res.json({ success: true, data: items });
    }),

    get: asyncHandler(async (req: Request, res: Response) => {
      const orgId = req.organization?._id;
      if (!orgId) throw new AppError('Organization context required', 400);

      const item = await model.findOne({ _id: req.params.id, organizationId: orgId });
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),

    create: asyncHandler(async (req: Request, res: Response) => {
      const orgId = req.organization?._id;
      if (!orgId) throw new AppError('Organization context required', 400);

      const item = await model.create({ ...req.body, organizationId: orgId });
      res.status(201).json({ success: true, data: item });
    }),

    update: asyncHandler(async (req: Request, res: Response) => {
      const orgId = req.organization?._id;
      if (!orgId) throw new AppError('Organization context required', 400);

      const item = await model.findOneAndUpdate({ _id: req.params.id, organizationId: orgId }, req.body, { new: true, runValidators: true });
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),

    setActive: asyncHandler(async (req: Request, res: Response) => {
      const orgId = req.organization?._id;
      if (!orgId) throw new AppError('Organization context required', 400);

      const { isActive } = req.body as { isActive: boolean };
      const item = await model.findOneAndUpdate({ _id: req.params.id, organizationId: orgId }, { isActive }, { new: true });
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),
  };
}
