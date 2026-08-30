import { Request, Response } from 'express';
import { Model } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

/**
 * Shared CRUD (list/get/create/update/deactivate) for the three simple
 * name+description+isActive catalog entities: Category, Brand, Manufacturer.
 * Avoids copy-pasting the same five handlers three times (DRY mandate).
 */
export function buildNamedEntityController(model: Model<any>, label: string) {
  return {
    list: asyncHandler(async (req: Request, res: Response) => {
      const { q, isActive } = req.query as Record<string, string>;
      const filter: Record<string, unknown> = {};
      if (q) filter.name = new RegExp(q, 'i');
      if (isActive !== undefined) filter.isActive = isActive === 'true';
      const items = await model.find(filter).sort({ name: 1 });
      res.json({ success: true, data: items });
    }),

    get: asyncHandler(async (req: Request, res: Response) => {
      const item = await model.findById(req.params.id);
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),

    create: asyncHandler(async (req: Request, res: Response) => {
      const item = await model.create(req.body);
      res.status(201).json({ success: true, data: item });
    }),

    update: asyncHandler(async (req: Request, res: Response) => {
      const item = await model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),

    setActive: asyncHandler(async (req: Request, res: Response) => {
      const { isActive } = req.body as { isActive: boolean };
      const item = await model.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
      if (!item) throw new AppError(`${label} not found`, 404);
      res.json({ success: true, data: item });
    }),
  };
}
