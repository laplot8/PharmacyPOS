import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Sale, SaleReturn } from '../models/Sale';
import { Purchase, PurchaseReturn } from '../models/Purchase';
import { Batch } from '../models/Batch';
import { Supplier } from '../models/Supplier';
import { Customer } from '../models/Customer';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

function dateRange(req: Request): { from: Date; to: Date; orgId: Types.ObjectId } {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { from, to } = req.query as Record<string, string>;
  const toDate = to ? new Date(to) : new Date();
  const fromDate = from ? new Date(from) : new Date(toDate.getTime() - 30 * 86_400_000);
  if (Number.isNaN(toDate.getTime()) || Number.isNaN(fromDate.getTime())) {
    throw new AppError('Invalid date range: "from"/"to" query params must be valid dates', 422);
  }
  return { from: fromDate, to: toDate, orgId: new Types.ObjectId(String(orgId)) };
}

export const salesReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        orders: { $sum: 1 },
        revenue: { $sum: '$grandTotal' },
        tax: { $sum: '$taxTotal' },
        discount: { $sum: '$discountTotal' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  res.json({ success: true, data: rows, meta: { from, to } });
});

export const purchaseReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Purchase.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: 'received' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        purchaseOrders: { $sum: 1 },
        totalSpend: { $sum: '$grandTotal' },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  res.json({ success: true, data: rows, meta: { from, to } });
});

/** Gross profit = sale line revenue − batch purchase cost, per sale line, in the date window. */
export const profitReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const sales = await Sale.find({ organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } });

  const batchIds = [...new Set(sales.flatMap((s) => s.items.map((i) => String(i.batchId))))];
  const batches = await Batch.find({ organizationId: orgId, _id: { $in: batchIds } });
  const costByBatch = new Map(batches.map((b) => [String(b._id), b.purchasePrice]));

  let revenue = 0;
  let cost = 0;
  for (const sale of sales) {
    for (const item of sale.items) {
      revenue += item.lineTotal;
      cost += (costByBatch.get(String(item.batchId)) ?? 0) * item.quantity;
    }
  }

  res.json({ success: true, data: { revenue, cost, grossProfit: revenue - cost, marginPercent: revenue > 0 ? ((revenue - cost) / revenue) * 100 : 0 }, meta: { from, to } });
});

export const inventoryValuationReport = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const rows = await Batch.aggregate([
    { $match: { organizationId: new Types.ObjectId(String(orgId)), status: 'active' } },
    {
      $group: {
        _id: null,
        totalUnits: { $sum: '$quantityAvailable' },
        purchaseValue: { $sum: { $multiply: ['$quantityAvailable', '$purchasePrice'] } },
        saleValue: { $sum: { $multiply: ['$quantityAvailable', '$salePrice'] } },
        batchCount: { $sum: 1 },
      },
    },
  ]);
  res.json({ success: true, data: rows[0] ?? { totalUnits: 0, purchaseValue: 0, saleValue: 0, batchCount: 0 } });
});

export const expiryReport = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const days = Number((req.query.days as string) ?? 90);
  const cutoff = new Date(Date.now() + days * 86_400_000);
  const rows = await Batch.find({ organizationId: orgId, status: 'active', expiryDate: { $lte: cutoff } })
    .populate('medicineId', 'name unit')
    .sort({ expiryDate: 1 });
  res.json({ success: true, data: rows, meta: { days } });
});

export const lowStockReport = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const rows = await Batch.aggregate([
    { $match: { organizationId: new Types.ObjectId(String(orgId)), status: 'active' } },
    { $group: { _id: '$medicineId', totalStock: { $sum: '$quantityAvailable' } } },
    { $lookup: { from: 'medicines', localField: '_id', foreignField: '_id', as: 'medicine' } },
    { $unwind: '$medicine' },
    { $match: { $expr: { $lte: ['$totalStock', '$medicine.lowStockThreshold'] } } },
    { $project: { _id: 0, medicineId: '$_id', name: '$medicine.name', totalStock: 1, threshold: '$medicine.lowStockThreshold' } },
    { $sort: { totalStock: 1 } },
  ]);
  res.json({ success: true, data: rows });
});

export const supplierReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const purchases = await Purchase.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: 'received' } },
    { $group: { _id: '$supplierId', totalPurchases: { $sum: 1 }, totalSpend: { $sum: '$grandTotal' } } },
  ]);
  const suppliers = await Supplier.find({ organizationId: orgId, _id: { $in: purchases.map((p) => p._id) } });
  const supplierMap = new Map(suppliers.map((s) => [String(s._id), s]));

  const rows = purchases.map((p) => ({
    supplierId: p._id,
    name: supplierMap.get(String(p._id))?.name ?? 'Unknown',
    totalPurchases: p.totalPurchases,
    totalSpend: p.totalSpend,
    outstandingBalance: supplierMap.get(String(p._id))?.outstandingBalance ?? 0,
  }));

  res.json({ success: true, data: rows, meta: { from, to } });
});

export const customerReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, customerId: { $exists: true }, status: { $ne: 'voided' } } },
    { $group: { _id: '$customerId', orders: { $sum: 1 }, totalSpent: { $sum: '$grandTotal' } } },
    { $sort: { totalSpent: -1 } },
    { $limit: 50 },
  ]);
  const customers = await Customer.find({ organizationId: orgId, _id: { $in: rows.map((r) => r._id) } });
  const customerMap = new Map(customers.map((c) => [String(c._id), c.name]));

  res.json({
    success: true,
    data: rows.map((r) => ({ customerId: r._id, name: customerMap.get(String(r._id)) ?? 'Unknown', orders: r.orders, totalSpent: r.totalSpent })),
    meta: { from, to },
  });
});

export const paymentReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } } },
    { $unwind: '$payments' },
    { $group: { _id: '$payments.method', total: { $sum: '$payments.amount' }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  res.json({ success: true, data: rows, meta: { from, to } });
});

export const returnReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const [saleReturns, purchaseReturns] = await Promise.all([
    SaleReturn.aggregate([
      { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: null, count: { $sum: 1 }, totalRefund: { $sum: '$totalRefund' } } },
    ]),
    PurchaseReturn.aggregate([
      { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: null, count: { $sum: 1 }, totalRefund: { $sum: '$totalRefund' } } },
    ]),
  ]);
  res.json({
    success: true,
    data: {
      saleReturns: saleReturns[0] ?? { count: 0, totalRefund: 0 },
      purchaseReturns: purchaseReturns[0] ?? { count: 0, totalRefund: 0 },
    },
    meta: { from, to },
  });
});

export const taxReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, taxCollected: { $sum: '$taxTotal' }, taxableSales: { $sum: '$grandTotal' } } },
    { $sort: { _id: 1 } },
  ]);
  res.json({ success: true, data: rows, meta: { from, to } });
});

export const cashierPerformanceReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } } },
    { $group: { _id: '$cashierId', orders: { $sum: 1 }, revenue: { $sum: '$grandTotal' }, itemsSold: { $sum: { $sum: '$items.quantity' } } } },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $project: { _id: 0, cashierId: '$_id', name: '$user.name', orders: 1, revenue: 1, itemsSold: 1 } },
    { $sort: { revenue: -1 } },
  ]);
  res.json({ success: true, data: rows, meta: { from, to } });
});

export const topSellingReport = asyncHandler(async (req: Request, res: Response) => {
  const { from, to, orgId } = dateRange(req);
  const limit = Math.min(50, Number((req.query.limit as string) ?? 10));

  const rows = await Sale.aggregate([
    { $match: { organizationId: orgId, createdAt: { $gte: from, $lte: to }, status: { $ne: 'voided' } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.medicineId', name: { $first: '$items.name' }, quantitySold: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
    { $sort: { quantitySold: -1 } },
    { $limit: limit },
  ]);
  res.json({ success: true, data: rows, meta: { from, to, limit } });
});
