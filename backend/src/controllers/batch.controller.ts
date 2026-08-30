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
  const { medicineId, status, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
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
  const batch = await Batch.findById(req.params.id).populate('medicineId', 'name unit');
  if (!batch) throw new AppError('Batch not found', 404);
  res.json({ success: true, data: batch });
});

export const getBatchTransactions = asyncHandler(async (req: Request, res: Response) => {
  const txs = await InventoryTransaction.find({ batchId: req.params.id }).sort({ createdAt: -1 });
  res.json({ success: true, data: txs });
});

/** Manual stock receipt (not tied to a Purchase Order) — e.g. opening stock entry. */
export const receiveBatch = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createBatchSchema>;
  const medicine = await Medicine.findById(body.medicineId);
  if (!medicine) throw new AppError('Medicine not found', 404);

  const batch = await createBatch({ ...body, userId: req.user!.id, reference: 'manual-receipt' });
  res.status(201).json({ success: true, data: batch });
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const { direction, quantity, reason } = req.body as z.infer<typeof adjustStockSchema>;
  await moveStock({
    batchId: req.params.id,
    type: direction === 'in' ? 'adjustment_in' : 'adjustment_out',
    quantity,
    userId: req.user!.id,
    reason,
  });
  const batch = await Batch.findById(req.params.id);
  res.json({ success: true, data: batch });
});

export const disposeBatch = asyncHandler(async (req: Request, res: Response) => {
  const { quantity, reason } = req.body as z.infer<typeof disposeSchema>;
  await moveStock({ batchId: req.params.id, type: 'disposal_out', quantity, userId: req.user!.id, reason });

  const batch = await Batch.findById(req.params.id);
  if (batch && batch.quantityAvailable === 0) {
    batch.status = 'disposed';
    batch.disposedAt = new Date();
    batch.disposedReason = reason;
    await batch.save();
  }
  res.json({ success: true, data: batch });
});
