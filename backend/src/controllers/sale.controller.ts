import { Request, Response } from 'express';
import { z } from 'zod';
import { Sale, SaleReturn } from '../models/Sale';
import { Batch } from '../models/Batch';
import { Medicine } from '../models/Medicine';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { moveStock } from '../services/inventory.service';
import { nextFormattedNumber } from '../models/Counter';
import { PharmacySettings } from '../models/Settings';
import { writeAudit } from '../models/AuditLog';
import { pushNotification } from '../services/notification.service';

const saleItemInput = z.object({
  medicineId: z.string().length(24),
  batchId: z.string().length(24),
  quantity: z.number().int().positive(),
  discount: z.number().min(0).default(0),
});

const paymentInput = z.object({
  method: z.enum(['cash', 'card', 'bank', 'wallet']),
  amount: z.number().min(0),
  reference: z.string().max(80).optional(),
});

export const createSaleSchema = z.object({
  customerId: z.string().length(24).optional(),
  prescriptionId: z.string().length(24).optional(),
  items: z.array(saleItemInput).min(1),
  payments: z.array(paymentInput).min(1),
  notes: z.string().max(300).optional(),
});

/**
 * Sale creation, per the Day-12 plan: one transaction that (1) validates FEFO batch
 * stock/expiry per line, (2) deducts stock + writes the inventory ledger,
 * (3) computes totals from live medicine/batch prices (never trusts client-sent
 * prices), (4) records the sale + payment lines, (5) fires a low-stock notification
 * if any line drops a medicine below its threshold.
 *
 * NOTE: this runs as sequential writes, not a Mongo multi-document session
 * transaction — `mongoose.startSession()` transactions require a replica set,
 * which a bare local `mongod` isn't by default. All stock is validated up front
 * before any write happens, which covers the common failure mode (insufficient
 * stock) without needing a replica set for local/dev use.
 */
export const createSale = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createSaleSchema>;
  const settings = await PharmacySettings.findOne();

  const resolvedItems: {
    medicineId: string;
    batchId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    taxPercent: number;
    discount: number;
    lineTotal: number;
    isPrescriptionRequired: boolean;
  }[] = [];

  for (const line of body.items) {
    const [medicine, batch] = await Promise.all([Medicine.findById(line.medicineId), Batch.findById(line.batchId)]);
    if (!medicine) throw new AppError(`Medicine ${line.medicineId} not found`, 404);
    if (!batch || String(batch.medicineId) !== line.medicineId) throw new AppError(`Batch not found for ${medicine.name}`, 404);
    if (batch.status !== 'active') throw new AppError(`Batch ${batch.batchNumber} is not sellable (status: ${batch.status})`, 400);
    if (batch.expiryDate.getTime() <= Date.now()) throw new AppError(`Batch ${batch.batchNumber} for ${medicine.name} is expired`, 400);
    if (batch.quantityAvailable < line.quantity) {
      throw new AppError(`Insufficient stock for ${medicine.name} (batch ${batch.batchNumber}): available ${batch.quantityAvailable}`, 400);
    }

    const lineTotal = batch.salePrice * line.quantity - line.discount;
    resolvedItems.push({
      medicineId: line.medicineId,
      batchId: line.batchId,
      name: medicine.name,
      quantity: line.quantity,
      unitPrice: batch.salePrice,
      taxPercent: medicine.taxPercent,
      discount: line.discount,
      lineTotal,
      isPrescriptionRequired: medicine.isPrescriptionRequired,
    });
  }

  const needsPrescription = resolvedItems.some((i) => i.isPrescriptionRequired);
  if (needsPrescription && !body.prescriptionId) {
    throw new AppError('One or more items require an attached prescription', 400);
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const discountTotal = resolvedItems.reduce((sum, i) => sum + i.discount, 0);
  const taxTotal = resolvedItems.reduce((sum, i) => sum + ((i.unitPrice * i.quantity - i.discount) * i.taxPercent) / 100, 0);
  const grandTotal = Math.max(0, subtotal - discountTotal + taxTotal);

  const amountPaid = body.payments.reduce((sum, p) => sum + p.amount, 0);
  if (amountPaid < grandTotal) throw new AppError(`Insufficient payment: paid ${amountPaid}, total due ${grandTotal.toFixed(2)}`, 400);
  const changeDue = amountPaid - grandTotal;

  const invoiceNo = await nextFormattedNumber('invoice', settings?.invoicePrefix ?? 'INV-');

  // Stock is already validated above — deduct now.
  for (const item of resolvedItems) {
    await moveStock({ batchId: item.batchId, type: 'sale_out', quantity: item.quantity, userId: req.user!.id, reference: invoiceNo });
  }

  const sale = await Sale.create({
    invoiceNo,
    cashierId: req.user!.id,
    customerId: body.customerId,
    prescriptionId: body.prescriptionId,
    items: resolvedItems,
    subtotal,
    discountTotal,
    taxTotal,
    grandTotal,
    amountPaid,
    changeDue,
    payments: body.payments,
    notes: body.notes,
  });

  await writeAudit({ userId: req.user!.id as any, action: 'sale.create', entityType: 'Sale', entityId: String(sale._id), details: { invoiceNo, grandTotal } });

  // Post-sale low-stock check, scoped to only the medicines just sold.
  for (const item of resolvedItems) {
    const medicine = await Medicine.findById(item.medicineId);
    if (!medicine) continue;
    const remaining = await Batch.aggregate([
      { $match: { medicineId: medicine._id, status: 'active' } },
      { $group: { _id: null, total: { $sum: '$quantityAvailable' } } },
    ]);
    const stock = remaining[0]?.total ?? 0;
    if (stock <= medicine.lowStockThreshold) {
      await pushNotification({
        type: 'low_stock',
        title: 'Low stock alert',
        message: `${medicine.name} is at ${stock} ${medicine.unit} (threshold ${medicine.lowStockThreshold})`,
        relatedId: String(medicine._id),
      });
    }
  }

  res.status(201).json({ success: true, data: sale });
});

export const listSales = asyncHandler(async (req: Request, res: Response) => {
  const { cashierId, status, from, to, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (cashierId) filter.cashierId = cashierId;
  if (status) filter.status = status;
  if (from || to) filter.createdAt = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Sale.find(filter)
      .populate('cashierId', 'name')
      .populate('customerId', 'name phone')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Sale.countDocuments(filter),
  ]);

  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getSale = asyncHandler(async (req: Request, res: Response) => {
  const sale = await Sale.findById(req.params.id).populate('cashierId', 'name').populate('customerId', 'name phone');
  if (!sale) throw new AppError('Sale not found', 404);
  res.json({ success: true, data: sale });
});

const saleReturnItemInput = z.object({
  medicineId: z.string().length(24),
  batchId: z.string().length(24),
  quantity: z.number().int().positive(),
  restock: z.boolean().default(true),
});

export const createSaleReturnSchema = z.object({
  saleId: z.string().length(24),
  items: z.array(saleReturnItemInput).min(1),
  reason: z.string().min(3).max(300),
});

export const createSaleReturn = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createSaleReturnSchema>;
  const sale = await Sale.findById(body.saleId);
  if (!sale) throw new AppError('Sale not found', 404);

  const items: { medicineId: string; batchId: string; quantity: number; unitPrice: number; refundAmount: number; restock: boolean }[] = [];
  let totalRefund = 0;

  for (const line of body.items) {
    const saleLine = sale.items.find((i) => String(i.medicineId) === line.medicineId && String(i.batchId) === line.batchId);
    if (!saleLine) throw new AppError('Return item was not part of the original sale', 400);
    if (line.quantity > saleLine.quantity) throw new AppError(`Cannot return more than sold (${saleLine.quantity})`, 400);

    const refundAmount = saleLine.unitPrice * line.quantity;
    totalRefund += refundAmount;
    items.push({ ...line, unitPrice: saleLine.unitPrice, refundAmount });

    if (line.restock) {
      await moveStock({ batchId: line.batchId, type: 'sale_return_in', quantity: line.quantity, userId: req.user!.id, reference: sale.invoiceNo });
    }
  }

  const returnNo = await nextFormattedNumber('sale_return', 'SR-');
  const saleReturn = await SaleReturn.create({ returnNo, saleId: sale._id, items, totalRefund, reason: body.reason, processedBy: req.user!.id });

  sale.status = totalRefund >= sale.grandTotal ? 'refunded' : 'partially_returned';
  await sale.save();

  await writeAudit({ userId: req.user!.id as any, action: 'sale.return', entityType: 'SaleReturn', entityId: String(saleReturn._id), details: { returnNo, totalRefund } });

  res.status(201).json({ success: true, data: saleReturn });
});

/** Structured invoice/receipt payload (pharmacy header + line items + totals) for print/share/email/reprint. */
export const getSaleReceipt = asyncHandler(async (req: Request, res: Response) => {
  const [sale, settings] = await Promise.all([
    Sale.findById(req.params.id).populate('cashierId', 'name').populate('customerId', 'name phone'),
    PharmacySettings.findOne(),
  ]);
  if (!sale) throw new AppError('Sale not found', 404);

  res.json({
    success: true,
    data: {
      pharmacy: {
        name: settings?.pharmacyName ?? 'Pharmatech POS',
        address: settings?.address,
        phone: settings?.phone,
        footerNote: settings?.receiptFooterNote,
      },
      invoiceNo: sale.invoiceNo,
      date: sale.get('createdAt'),
      cashier: sale.cashierId,
      customer: sale.customerId,
      items: sale.items,
      subtotal: sale.subtotal,
      discountTotal: sale.discountTotal,
      taxTotal: sale.taxTotal,
      grandTotal: sale.grandTotal,
      payments: sale.payments,
      amountPaid: sale.amountPaid,
      changeDue: sale.changeDue,
      status: sale.status,
    },
  });
});

export const listSaleReturns = asyncHandler(async (req: Request, res: Response) => {
  const { saleId } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (saleId) filter.saleId = saleId;
  const items = await SaleReturn.find(filter).populate('processedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, data: items });
});
