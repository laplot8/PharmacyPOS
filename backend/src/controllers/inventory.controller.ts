import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Batch } from '../models/Batch';
import { Medicine } from '../models/Medicine';
import { InventoryTransaction } from '../models/InventoryTransaction';
import { asyncHandler } from '../utils/asyncHandler';
import { PharmacySettings } from '../models/Settings';
import { AppError } from '../utils/AppError';

export const inventoryOverview = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const rows = await Batch.aggregate([
    { $match: { organizationId: new Types.ObjectId(String(orgId)), status: 'active' } },
    {
      $group: {
        _id: '$medicineId',
        totalStock: { $sum: '$quantityAvailable' },
        stockValue: { $sum: { $multiply: ['$quantityAvailable', '$purchasePrice'] } },
        batchCount: { $sum: 1 },
        nearestExpiry: { $min: '$expiryDate' },
      },
    },
    { $lookup: { from: 'medicines', localField: '_id', foreignField: '_id', as: 'medicine' } },
    { $unwind: '$medicine' },
    {
      $project: {
        medicineId: '$_id',
        _id: 0,
        name: '$medicine.name',
        unit: '$medicine.unit',
        lowStockThreshold: '$medicine.lowStockThreshold',
        totalStock: 1,
        stockValue: 1,
        batchCount: 1,
        nearestExpiry: 1,
      },
    },
    { $sort: { name: 1 } },
  ]);

  const totals = rows.reduce(
    (acc, r) => ({ totalStockValue: acc.totalStockValue + r.stockValue, totalSkus: acc.totalSkus + 1 }),
    { totalStockValue: 0, totalSkus: 0 },
  );

  res.json({ success: true, data: rows, meta: totals });
});

export const inventoryTransactions = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { medicineId, batchId, type, page = '1', limit = '30' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (medicineId) filter.medicineId = medicineId;
  if (batchId) filter.batchId = batchId;
  if (type) filter.type = type;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(200, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate('medicineId', 'name')
      .populate('userId', 'name')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    InventoryTransaction.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const expiredBatches = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const items = await Batch.find({ organizationId: orgId, status: 'active', expiryDate: { $lte: new Date() } })
    .populate('medicineId', 'name unit')
    .sort({ expiryDate: 1 });
  res.json({ success: true, data: items });
});

export const expiringSoonBatches = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const settings = await PharmacySettings.findOne({ organizationId: orgId });
  const days = Number((req.query.days as string) ?? settings?.expiryWarningDays ?? 90);
  const cutoff = new Date(Date.now() + days * 86_400_000);

  const items = await Batch.find({ organizationId: orgId, status: 'active', expiryDate: { $gt: new Date(), $lte: cutoff } })
    .populate('medicineId', 'name unit')
    .sort({ expiryDate: 1 });
  res.json({ success: true, data: items, meta: { days } });
});

export const lowStockMedicines = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const stockByMedicine = await Batch.aggregate([
    { $match: { organizationId: new Types.ObjectId(String(orgId)), status: 'active' } },
    { $group: { _id: '$medicineId', totalStock: { $sum: '$quantityAvailable' } } },
  ]);
  const stockMap = new Map(stockByMedicine.map((r) => [String(r._id), r.totalStock]));

  const medicines = await Medicine.find({ organizationId: orgId, isActive: true });
  const lowStock = medicines
    .map((m) => ({
      medicineId: m._id,
      name: m.name,
      unit: m.unit,
      lowStockThreshold: m.lowStockThreshold,
      currentStock: stockMap.get(String(m._id)) ?? 0,
    }))
    .filter((m) => m.currentStock <= m.lowStockThreshold)
    .sort((a, b) => a.currentStock - b.currentStock);

  res.json({ success: true, data: lowStock });
});
