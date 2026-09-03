import { Request, Response } from 'express';
import { z } from 'zod';
import { Batch } from '../models/Batch';
import { InventoryTransaction } from '../models/InventoryTransaction';
import { Medicine } from '../models/Medicine';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { createBatch, moveStock } from '../services/inventory.service';

export const createBatchSchema = z.object({
  medicineId: z.string().length(24),
  batchNumber: z.string().min(1).max(50),
  quantity: z.number().int().positive(),
  purchasePrice: z.number().min(0),
  salePrice: z.number().min(0),
  expiryDate: z.coerce.date(),
  manufactureDate: z.coerce.date().optional(),
});

export const adjustStockSchema = z.object({
  direction: z.enum(['in', 'out']),
  quantity: z.number().int().positive(),
  reason: z.string().min(3).max(300),
});

export const disposeSchema = z.object({
  quantity: z.number().int().positive(),
  reason: z.string().min(3).max(300),
});

export const listBatches = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { medicineId, status, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (medicineId) filter.medicineId = medicineId;
  if (status) filter.status = status;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Batch.find(filter)
      .populate('medicineId', 'name unit')
      .sort({ expiryDate: 1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Batch.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getBatch = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const batch = await Batch.findOne({ _id: req.params.id, organizationId: orgId }).populate('medicineId', 'name unit');
  if (!batch) throw new AppError('Batch not found', 404);
  res.json({ success: true, data: batch });
});

export const getBatchTransactions = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const txs = await InventoryTransaction.find({ batchId: req.params.id, organizationId: orgId }).sort({ createdAt: -1 });
  res.json({ success: true, data: txs });
});

/** Manual stock receipt (not tied to a Purchase Order) — e.g. opening stock entry. */
export const receiveBatch = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const body = req.body as z.infer<typeof createBatchSchema>;
  const medicine = await Medicine.findOne({ _id: body.medicineId, organizationId: orgId });
  if (!medicine) throw new AppError('Medicine not found', 404);

  const batch = await createBatch({ ...body, organizationId: orgId, userId: req.user!.id, reference: 'manual-receipt' });
  res.status(201).json({ success: true, data: batch });
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { direction, quantity, reason } = req.body as z.infer<typeof adjustStockSchema>;
  await moveStock({
    organizationId: orgId,
    batchId: req.params.id,
    type: direction === 'in' ? 'adjustment_in' : 'adjustment_out',
    quantity,
    userId: req.user!.id,
    reason,
  });
  const batch = await Batch.findOne({ _id: req.params.id, organizationId: orgId });
  res.json({ success: true, data: batch });
});

export const disposeBatch = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { quantity, reason } = req.body as z.infer<typeof disposeSchema>;
  await moveStock({ organizationId: orgId, batchId: req.params.id, type: 'disposal_out', quantity, userId: req.user!.id, reason });

  const batch = await Batch.findOne({ _id: req.params.id, organizationId: orgId });
  if (batch && batch.quantityAvailable === 0) {
    batch.status = 'disposed';
    batch.disposedAt = new Date();
    batch.disposedReason = reason;
    await batch.save();
  }
  res.json({ success: true, data: batch });
});
