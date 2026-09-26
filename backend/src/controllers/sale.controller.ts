import { Request, Response } from 'express';
import { z } from 'zod';
import { Sale, SaleReturn } from '../models/Sale';
import { Batch } from '../models/Batch';
import { Medicine } from '../models/Medicine';
import { Prescription } from '../models/Prescription';
import { Customer } from '../models/Customer';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { moveStock } from '../services/inventory.service';
import { nextFormattedNumber } from '../models/Counter';
import { PharmacySettings } from '../models/Settings';
import { writeAudit } from '../models/AuditLog';
import { pushNotification } from '../services/notification.service';
import { assertQuotaAvailable } from '../services/entitlement.service';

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

export const createSale = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  // Assert monthly transaction quota limit
  await assertQuotaAvailable(orgId, 'sales_monthly');

  const body = req.body as z.infer<typeof createSaleSchema>;
  const settings = await PharmacySettings.findOne({ organizationId: orgId });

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
    const [medicine, batch] = await Promise.all([
      Medicine.findOne({ _id: line.medicineId, organizationId: orgId }),
      Batch.findOne({ _id: line.batchId, organizationId: orgId }),
    ]);
    if (!medicine) throw new AppError(`Medicine ${line.medicineId} not found`, 404);
    if (!batch || String(batch.medicineId) !== line.medicineId) throw new AppError(`Batch not found for ${medicine.name}`, 404);
    if (batch.status !== 'active') throw new AppError(`Batch ${batch.batchNumber} is not sellable (status: ${batch.status})`, 400);
    if (batch.expiryDate.getTime() <= Date.now()) throw new AppError(`Batch ${batch.batchNumber} for ${medicine.name} is expired`, 400);
    if (batch.quantityAvailable < line.quantity) {
      throw new AppError(`Insufficient stock for ${medicine.name} (batch ${batch.batchNumber}): available ${batch.quantityAvailable}`, 400);
    }
    if (line.discount > batch.salePrice * line.quantity) {
      throw new AppError(`Discount for ${medicine.name} cannot exceed the line total`, 400);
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
  if (needsPrescription) {
    if (!body.prescriptionId) throw new AppError('One or more items require an attached prescription', 400);
    const prescription = await Prescription.findOne({ _id: body.prescriptionId, organizationId: orgId });
    if (!prescription) throw new AppError('Attached prescription not found', 404);
    if (prescription.status !== 'verified') {
      throw new AppError('Attached prescription must be verified before it can be used for this sale', 400);
    }
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const discountTotal = resolvedItems.reduce((sum, i) => sum + i.discount, 0);
  const taxTotal = resolvedItems.reduce((sum, i) => sum + ((i.unitPrice * i.quantity - i.discount) * i.taxPercent) / 100, 0);
  const grandTotal = Math.max(0, subtotal - discountTotal + taxTotal);

  const amountPaid = body.payments.reduce((sum, p) => sum + p.amount, 0);
  if (amountPaid < grandTotal) throw new AppError(`Insufficient payment: paid ${amountPaid}, total due ${grandTotal.toFixed(2)}`, 400);
  const changeDue = amountPaid - grandTotal;

  const invoiceNo = await nextFormattedNumber('invoice', settings?.invoicePrefix ?? 'INV-', orgId);

  // Stock is already validated above — deduct now. Keep sale persistence inside the same
  // compensation boundary so a failed Sale.create cannot leave orphaned stock deductions.
  const movedItems: { batchId: string; quantity: number }[] = [];
  let sale: InstanceType<typeof Sale>;
  try {
    for (const item of resolvedItems) {
      await moveStock({
        organizationId: orgId,
        batchId: item.batchId,
        type: 'sale_out',
        quantity: item.quantity,
        userId: req.user!.id,
        reference: invoiceNo,
      });
      movedItems.push({ batchId: item.batchId, quantity: item.quantity });
    }

    sale = await Sale.create({
      organizationId: orgId,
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
  } catch (err) {
    // Roll back any stock movements performed before either inventory or sale persistence failed.
    for (const moved of movedItems.reverse()) {
      await moveStock({
        organizationId: orgId,
        batchId: moved.batchId,
        type: 'adjustment_in',
        quantity: moved.quantity,
        userId: req.user!.id,
        reference: `${invoiceNo}-ROLLBACK`,
        reason: 'Transaction failed during checkout',
      }).catch(() => undefined);
    }
    throw err;
  }

  await writeAudit({
    organizationId: orgId,
    userId: req.user!.id as any,
    action: 'sale.create',
    entityType: 'Sale',
    entityId: String(sale._id),
    details: { invoiceNo, grandTotal },
    ip: req.ip,
  }).catch((err) => console.error('Failed to write sale audit log', err));

  if (body.customerId) {
    const pointsEarned = Math.floor(grandTotal / 1000) * 10;
    if (pointsEarned > 0) {
      await Customer.updateOne(
        { _id: body.customerId, organizationId: orgId },
        { $inc: { loyaltyPoints: pointsEarned } },
      ).catch((err) => console.error('Failed to award loyalty points after completed sale', err));
    }
  }

  const mainPaymentMethod = sale.payments?.[0]?.method ?? 'cash';
  await pushNotification({
    organizationId: orgId,
    type: 'general',
    title: `New Sale Completed (#${sale.invoiceNo})`,
    message: `Amount: ${settings?.currencySymbol ?? 'Rs.'} ${grandTotal.toFixed(2)} (${mainPaymentMethod.toUpperCase()})`,
    relatedId: String(sale._id),
  }).catch((err) => console.error('Failed to create sale notification', err));

  // Post-sale low-stock check, scoped to only the medicines just sold.
  for (const item of resolvedItems) {
    const medicine = await Medicine.findOne({ _id: item.medicineId, organizationId: orgId });
    if (!medicine) continue;
    const remaining = await Batch.aggregate([
      { $match: { organizationId: orgId, medicineId: medicine._id, status: 'active' } },
      { $group: { _id: null, total: { $sum: '$quantityAvailable' } } },
    ]);
    const stock = remaining[0]?.total ?? 0;
    if (stock <= medicine.lowStockThreshold) {
      await pushNotification({
        organizationId: orgId,
        type: 'low_stock',
        title: 'Low stock alert',
        message: `${medicine.name} is at ${stock} ${medicine.unit} (threshold ${medicine.lowStockThreshold})`,
        relatedId: String(medicine._id),
      }).catch((err) => console.error('Failed to create low-stock notification', err));
    }
  }

  res.status(201).json({ success: true, data: sale });
});

export const listSales = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { cashierId, status, from, to, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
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
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const sale = await Sale.findOne({ _id: req.params.id, organizationId: orgId })
    .populate('cashierId', 'name')
    .populate('customerId', 'name phone');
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
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const body = req.body as z.infer<typeof createSaleReturnSchema>;
  const sale = await Sale.findOne({ _id: body.saleId, organizationId: orgId });
  if (!sale) throw new AppError('Sale not found', 404);

  const priorReturns = await SaleReturn.find({ saleId: sale._id, organizationId: orgId });
  const alreadyReturned = new Map<string, number>();
  const alreadyRefunded = new Map<string, number>();
  for (const pr of priorReturns) {
    for (const item of pr.items) {
      const key = `${item.medicineId}:${item.batchId}`;
      alreadyReturned.set(key, (alreadyReturned.get(key) ?? 0) + item.quantity);
      alreadyRefunded.set(key, (alreadyRefunded.get(key) ?? 0) + item.refundAmount);
    }
  }

  const items: { medicineId: string; batchId: string; quantity: number; unitPrice: number; refundAmount: number; restock: boolean }[] = [];
  let totalRefund = 0;

  // Validate and price the complete request before changing stock. This prevents an invalid later
  // line from leaving an earlier line restocked. Refunds are based on the amount actually charged
  // for each original line (after discount and including tax), not the undiscounted sticker price.
  for (const line of body.items) {
    const key = `${line.medicineId}:${line.batchId}`;
    const saleLine = sale.items.find((i) => String(i.medicineId) === line.medicineId && String(i.batchId) === line.batchId);
    if (!saleLine) throw new AppError('Return item was not part of the original sale', 400);

    const previouslyReturned = alreadyReturned.get(key) ?? 0;
    const remaining = saleLine.quantity - previouslyReturned;
    if (line.quantity > remaining) throw new AppError(`Cannot return more than remaining (${remaining}) for ${saleLine.name}`, 400);

    const netBeforeTax = saleLine.unitPrice * saleLine.quantity - saleLine.discount;
    const originalRefundable = netBeforeTax * (1 + saleLine.taxPercent / 100);
    const previouslyRefunded = alreadyRefunded.get(key) ?? 0;
    const refundAmount =
      line.quantity === remaining
        ? Math.max(0, originalRefundable - previouslyRefunded)
        : (originalRefundable * line.quantity) / saleLine.quantity;

    alreadyReturned.set(key, previouslyReturned + line.quantity);
    alreadyRefunded.set(key, previouslyRefunded + refundAmount);
    totalRefund += refundAmount;
    items.push({ ...line, unitPrice: saleLine.unitPrice, refundAmount });
  }

  const returnNo = await nextFormattedNumber('sale_return', 'SR-', orgId);
  const restocked: { batchId: string; quantity: number }[] = [];

  try {
    for (const line of items) {
      if (!line.restock) continue;
      await moveStock({
        organizationId: orgId,
        batchId: line.batchId,
        type: 'sale_return_in',
        quantity: line.quantity,
        userId: req.user!.id,
        reference: sale.invoiceNo,
      });
      restocked.push({ batchId: line.batchId, quantity: line.quantity });
    }

    const saleReturn = await SaleReturn.create({
      organizationId: orgId,
      returnNo,
      saleId: sale._id,
      items,
      totalRefund,
      reason: body.reason,
      processedBy: req.user!.id,
    });

    const fullyReturned = sale.items.every((item) => {
      const key = `${item.medicineId}:${item.batchId}`;
      return (alreadyReturned.get(key) ?? 0) >= item.quantity;
    });
    sale.status = fullyReturned ? 'refunded' : 'partially_returned';

    try {
      await sale.save();
    } catch (err) {
      await SaleReturn.deleteOne({ _id: saleReturn._id, organizationId: orgId }).catch(() => undefined);
      throw err;
    }

    await writeAudit({
      organizationId: orgId,
      userId: req.user!.id as any,
      action: 'sale.return',
      entityType: 'SaleReturn',
      entityId: String(saleReturn._id),
      details: { returnNo, totalRefund },
      ip: req.ip,
    }).catch((err) => console.error('Failed to write sale-return audit log', err));

    res.status(201).json({ success: true, data: saleReturn });
  } catch (err) {
    for (const moved of restocked.reverse()) {
      await moveStock({
        organizationId: orgId,
        batchId: moved.batchId,
        type: 'adjustment_out',
        quantity: moved.quantity,
        userId: req.user!.id,
        reference: `${returnNo}-ROLLBACK`,
        reason: 'Sale return failed',
      }).catch(() => undefined);
    }
    throw err;
  }
});

export const getSaleReceipt = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const [sale, settings] = await Promise.all([
    Sale.findOne({ _id: req.params.id, organizationId: orgId }).populate('cashierId', 'name').populate('customerId', 'name phone'),
    PharmacySettings.findOne({ organizationId: orgId }),
  ]);
  if (!sale) throw new AppError('Sale not found', 404);

  res.json({
    success: true,
    data: {
      pharmacy: {
        name: settings?.pharmacyName ?? req.organization?.name ?? 'Pharmatech POS',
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
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { saleId } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (saleId) filter.saleId = saleId;
  const items = await SaleReturn.find(filter).populate('processedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, data: items });
});
