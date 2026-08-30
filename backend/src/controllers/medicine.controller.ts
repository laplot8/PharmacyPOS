import { Request, Response } from 'express';
import { z } from 'zod';
import { Medicine } from '../models/Medicine';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const medicineSchema = z.object({
  name: z.string().min(1).max(150),
  genericName: z.string().max(150).optional(),
  strength: z.string().max(50).optional(),
  form: z.string().max(50).optional(),
  categoryId: z.string().length(24).optional(),
  brandId: z.string().length(24).optional(),
  manufacturerId: z.string().length(24).optional(),
  barcode: z.string().max(64).optional(),
  unit: z.string().max(20).default('pcs'),
  purchasePrice: z.number().min(0),
  salePrice: z.number().min(0),
  taxPercent: z.number().min(0).max(100).default(0),
  isPrescriptionRequired: z.boolean().default(false),
  lowStockThreshold: z.number().min(0).default(10),
  imageUrl: z.string().url().optional(),
});

export const listMedicines = asyncHandler(async (req: Request, res: Response) => {
  const { q, categoryId, brandId, manufacturerId, isActive, isPrescriptionRequired, page = '1', limit = '20' } = req.query as Record<string, string>;

  const filter: Record<string, unknown> = {};
  if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { genericName: new RegExp(q, 'i') }, { barcode: q }];
  if (categoryId) filter.categoryId = categoryId;
  if (brandId) filter.brandId = brandId;
  if (manufacturerId) filter.manufacturerId = manufacturerId;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (isPrescriptionRequired !== undefined) filter.isPrescriptionRequired = isPrescriptionRequired === 'true';

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Medicine.find(filter)
      .populate('categoryId', 'name')
      .populate('brandId', 'name')
      .populate('manufacturerId', 'name')
      .sort({ name: 1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Medicine.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getMedicine = asyncHandler(async (req: Request, res: Response) => {
  const item = await Medicine.findById(req.params.id)
    .populate('categoryId', 'name')
    .populate('brandId', 'name')
    .populate('manufacturerId', 'name');
  if (!item) throw new AppError('Medicine not found', 404);
  res.json({ success: true, data: item });
});

/** Exact-match lookup used by the barcode scanner — single object (or 404), not a search list. */
export const getMedicineByBarcode = asyncHandler(async (req: Request, res: Response) => {
  const item = await Medicine.findOne({ barcode: req.params.code, isActive: true })
    .populate('categoryId', 'name')
    .populate('brandId', 'name')
    .populate('manufacturerId', 'name');
  if (!item) throw new AppError('No medicine found for this barcode', 404);
  res.json({ success: true, data: item });
});

export const createMedicine = asyncHandler(async (req: Request, res: Response) => {
  if (req.body.barcode) {
    const dupe = await Medicine.findOne({ barcode: req.body.barcode });
    if (dupe) throw new AppError('Barcode already assigned to another medicine', 409);
  }
  const item = await Medicine.create(req.body);
  res.status(201).json({ success: true, data: item });
});

export const updateMedicine = asyncHandler(async (req: Request, res: Response) => {
  const item = await Medicine.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!item) throw new AppError('Medicine not found', 404);
  res.json({ success: true, data: item });
});

export const setMedicineActive = asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = req.body as { isActive: boolean };
  const item = await Medicine.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
  if (!item) throw new AppError('Medicine not found', 404);
  res.json({ success: true, data: item });
});
