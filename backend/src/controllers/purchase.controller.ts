import { Request, Response } from 'express';
import { z } from 'zod';
import { Purchase, PurchaseReturn } from '../models/Purchase';
import { Supplier } from '../models/Supplier';
import { Batch } from '../models/Batch';
import { InventoryTransaction } from '../models/InventoryTransaction';
import { Medicine } from '../models/Medicine';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { nextFormattedNumber } from '../models/Counter';
import { PharmacySettings } from '../models/Settings';
import { createBatch, moveStock } from '../services/inventory.service';
import { writeAudit } from '../models/AuditLog';
import { pushNotification } from '../services/notification.service';

const purchaseItemInput = z.object({
  medicineId: z.string().length(24),
  batchNumber: z.string().min(1).max(50),
  quantity: z.number().int().positive(),
  purchasePrice: z.number().min(0),
  salePrice: z.number().min(0),
  expiryDate: z.coerce.date(),
  manufactureDate: z.coerce.date().optional(),
  discount: z.number().min(0).default(0),
});

export const createPurchaseSchema = z.object({
  supplierId: z.string().length(24),
  items: z.array(purchaseItemInput).min(1),
  supplierInvoiceNo: z.string().max(80).optional(),
  receiveNow: z.boolean().default(false),
});

async function resolveItems(items: z.infer<typeof createPurchaseSchema>['items'], orgId: any) {
  const resolved = [];
  for (const item of items) {
    const medicine = await Medicine.findOne({ _id: item.medicineId, organizationId: orgId });
    if (!medicine) throw new AppError(`Medicine ${item.medicineId} not found`, 404);
    if (item.discount > item.purchasePrice * item.quantity) {
      throw new AppError(`Discount for ${medicine.name} cannot exceed the line total`, 400);
    }
    const lineTotal = item.purchasePrice * item.quantity - item.discount;
    resolved.push({ ...item, lineTotal });
  }
  return resolved;
}

export const createPurchase = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const body = req.body as z.infer<typeof createPurchaseSchema>;
  const supplier = await Supplier.findOne({ _id: body.supplierId, organizationId: orgId });
  if (!supplier) throw new AppError('Supplier not found', 404);

  const items = await resolveItems(body.items, orgId);
  const subtotal = items.reduce((s, i) => s + i.purchasePrice * i.quantity, 0);
  const discountTotal = items.reduce((s, i) => s + i.discount, 0);
  const grandTotal = subtotal - discountTotal;

  const settings = await PharmacySettings.findOne({ organizationId: orgId });
  const poNumber = await nextFormattedNumber('purchase', settings?.poPrefix ?? 'PO-', orgId);

  const purchase = await Purchase.create({
    organizationId: orgId,
    poNumber,
    supplierId: body.supplierId,
    items,
    subtotal,
    discountTotal,
    grandTotal,
    supplierInvoiceNo: body.supplierInvoiceNo,
    createdBy: req.user!.id,
    status: 'draft',
  });

  if (body.receiveNow) {
    try {
      await receivePurchaseInternal(purchase, req.user!.id, orgId);
    } catch (err) {
      // This endpoint represents one create+receive action. If receiving failed and its
      // compensation left no batch behind, remove the newly-created draft PO as well so a user
      // retry cannot silently create duplicate draft orders. If any residual batch exists, keep
      // the PO for investigation instead of risking an orphaned stock record.
      const residualBatch = await Batch.exists({ organizationId: orgId, purchaseId: purchase._id });
      if (!residualBatch) {
        await Purchase.deleteOne({ _id: purchase._id, organizationId: orgId, status: 'draft' }).catch(() => undefined);
      }
      throw err;
    }
  }

  await writeAudit({
    organizationId: orgId,
    userId: req.user!.id as any,
    action: 'purchase.create',
    entityType: 'Purchase',
    entityId: String(purchase._id),
    details: { poNumber },
    ip: req.ip,
  }).catch((err) => console.error('Failed to write purchase audit log', err));

  res.status(201).json({ success: true, data: purchase });
});

async function receivePurchaseInternal(purchase: InstanceType<typeof Purchase>, userId: string, orgId: any) {
  if (purchase.status !== 'draft') throw new AppError(`Purchase is already ${purchase.status}`, 400);

  const createdBatches: { id: string; quantity: number }[] = [];
  let supplierBalanceApplied = false;

  try {
    for (const item of purchase.items) {
      const batch = await createBatch({
        organizationId: orgId,
        medicineId: item.medicineId,
        batchNumber: item.batchNumber,
        quantity: item.quantity,
        purchasePrice: item.purchasePrice,
        salePrice: item.salePrice,
        expiryDate: item.expiryDate,
        manufactureDate: item.manufactureDate,
        purchaseId: purchase._id,
        supplierId: purchase.supplierId,
        userId,
        reference: purchase.poNumber,
      });
      item.batchId = batch._id;
      createdBatches.push({ id: String(batch._id), quantity: item.quantity });
    }

    purchase.status = 'received';
    purchase.receivedAt = new Date();
    await purchase.save();

    const supplier = await Supplier.findOneAndUpdate(
      { _id: purchase.supplierId, organizationId: orgId },
      { $inc: { outstandingBalance: purchase.grandTotal } },
      { new: true },
    );
    if (!supplier) throw new AppError('Supplier not found while receiving purchase', 409);
    supplierBalanceApplied = true;
  } catch (err) {
    if (supplierBalanceApplied) {
      await Supplier.updateOne(
        { _id: purchase.supplierId, organizationId: orgId },
        { $inc: { outstandingBalance: -purchase.grandTotal } },
      ).catch(() => undefined);
    }

    // Return the purchase to draft if it had already been persisted as received.
    await Purchase.updateOne(
      { _id: purchase._id, organizationId: orgId },
      { $set: { status: 'draft' }, $unset: { receivedAt: 1, 'items.$[].batchId': 1 } },
    ).catch(() => undefined);
    purchase.status = 'draft';
    purchase.receivedAt = undefined;
    for (const item of purchase.items) item.batchId = undefined;

    // Best-effort cleanup for batches created by this failed receipt. Only remove a batch if its
    // quantity is unchanged, so a rare concurrent stock movement is never silently destroyed.
    for (const created of createdBatches.reverse()) {
      const deleted = await Batch.findOneAndDelete({
        _id: created.id,
        organizationId: orgId,
        quantityReceived: created.quantity,
        quantityAvailable: created.quantity,
      }).catch(() => null);
      if (deleted) {
        await InventoryTransaction.deleteMany({
          organizationId: orgId,
          batchId: deleted._id,
          type: 'purchase_in',
          reference: purchase.poNumber,
        }).catch(() => undefined);
      }
    }
    throw err;
  }

  await pushNotification({
    organizationId: orgId,
    type: 'general',
    title: `Purchase Order Received (#${purchase.poNumber})`,
    message: `New stock worth ${purchase.grandTotal.toFixed(2)} was received into inventory.`,
    relatedId: String(purchase._id),
  }).catch((err) => console.error('Failed to create purchase receipt notification', err));
}

export const receivePurchase = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const purchase = await Purchase.findOne({ _id: req.params.id, organizationId: orgId });
  if (!purchase) throw new AppError('Purchase not found', 404);

  await receivePurchaseInternal(purchase, req.user!.id, orgId);
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'purchase.receive', entityType: 'Purchase', entityId: String(purchase._id) }).catch((err) =>
    console.error('Failed to write purchase-receive audit log', err),
  );

  res.json({ success: true, data: purchase });
});

export const cancelPurchase = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const purchase = await Purchase.findOne({ _id: req.params.id, organizationId: orgId });
  if (!purchase) throw new AppError('Purchase not found', 404);
  if (purchase.status === 'received') throw new AppError('Cannot cancel a purchase that has already been received', 400);

  purchase.status = 'cancelled';
  purchase.cancelledAt = new Date();
  await purchase.save();
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'purchase.cancel', entityType: 'Purchase', entityId: String(purchase._id) });

  res.json({ success: true, data: purchase });
});

export const listPurchases = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { supplierId, status, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (supplierId) filter.supplierId = supplierId;
  if (status) filter.status = status;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Purchase.find(filter)
      .populate('supplierId', 'name')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Purchase.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getPurchase = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const purchase = await Purchase.findOne({ _id: req.params.id, organizationId: orgId }).populate('supplierId', 'name').populate('items.medicineId', 'name unit');
  if (!purchase) throw new AppError('Purchase not found', 404);
  res.json({ success: true, data: purchase });
});

const purchaseReturnItemInput = z.object({
  medicineId: z.string().length(24),
  batchId: z.string().length(24),
  quantity: z.number().int().positive(),
});

export const createPurchaseReturnSchema = z.object({
  purchaseId: z.string().length(24),
  items: z.array(purchaseReturnItemInput).min(1),
  reason: z.string().min(3).max(300),
});

export const createPurchaseReturn = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const body = req.body as z.infer<typeof createPurchaseReturnSchema>;
  const purchase = await Purchase.findOne({ _id: body.purchaseId, organizationId: orgId });
  if (!purchase) throw new AppError('Purchase not found', 404);
  if (purchase.status !== 'received') throw new AppError('Only a received purchase can be returned', 400);

  const priorReturns = await PurchaseReturn.find({ purchaseId: purchase._id, organizationId: orgId });
  const alreadyReturned = new Map<string, number>();
  const alreadyRefunded = new Map<string, number>();
  for (const pr of priorReturns) {
    for (const item of pr.items) {
      const key = `${item.medicineId}:${item.batchId}`;
      alreadyReturned.set(key, (alreadyReturned.get(key) ?? 0) + item.quantity);
      alreadyRefunded.set(key, (alreadyRefunded.get(key) ?? 0) + item.refundAmount);
    }
  }

  const items: { medicineId: string; batchId: string; quantity: number; purchasePrice: number; refundAmount: number }[] = [];
  let totalRefund = 0;

  // Validate every line before touching stock and prorate the original line discount into the
  // supplier credit. The final remaining quantity receives any floating-point remainder.
  for (const line of body.items) {
    const key = `${line.medicineId}:${line.batchId}`;
    const purchaseLine = purchase.items.find((i) => String(i.medicineId) === line.medicineId && String(i.batchId) === line.batchId);
    if (!purchaseLine) throw new AppError('Return item was not part of the original purchase', 400);

    const previouslyReturned = alreadyReturned.get(key) ?? 0;
    const remaining = purchaseLine.quantity - previouslyReturned;
    if (line.quantity > remaining) throw new AppError(`Cannot return more than remaining (${remaining}) for this item`, 400);

    const originalRefundable = purchaseLine.lineTotal;
    const previouslyRefunded = alreadyRefunded.get(key) ?? 0;
    const refundAmount =
      line.quantity === remaining
        ? Math.max(0, originalRefundable - previouslyRefunded)
        : (originalRefundable * line.quantity) / purchaseLine.quantity;

    alreadyReturned.set(key, previouslyReturned + line.quantity);
    alreadyRefunded.set(key, previouslyRefunded + refundAmount);
    totalRefund += refundAmount;
    items.push({ ...line, purchasePrice: purchaseLine.purchasePrice, refundAmount });
  }

  const returnNo = await nextFormattedNumber('purchase_return', 'PR-', orgId);
  const movedItems: { batchId: string; quantity: number }[] = [];

  try {
    for (const line of items) {
      await moveStock({
        organizationId: orgId,
        batchId: line.batchId,
        type: 'purchase_return_out',
        quantity: line.quantity,
        userId: req.user!.id,
        reference: purchase.poNumber,
      });
      movedItems.push({ batchId: line.batchId, quantity: line.quantity });
    }

    const purchaseReturn = await PurchaseReturn.create({
      organizationId: orgId,
      returnNo,
      purchaseId: purchase._id,
      supplierId: purchase.supplierId,
      items,
      totalRefund,
      reason: body.reason,
      processedBy: req.user!.id,
    });

    try {
      const supplier = await Supplier.findOneAndUpdate(
        { _id: purchase.supplierId, organizationId: orgId },
        { $inc: { outstandingBalance: -totalRefund } },
        { new: true },
      );
      if (!supplier) throw new AppError('Supplier not found while processing purchase return', 409);
    } catch (err) {
      await PurchaseReturn.deleteOne({ _id: purchaseReturn._id, organizationId: orgId }).catch(() => undefined);
      throw err;
    }

    await writeAudit({
      organizationId: orgId,
      userId: req.user!.id as any,
      action: 'purchase.return',
      entityType: 'PurchaseReturn',
      entityId: String(purchaseReturn._id),
    }).catch((err) => console.error('Failed to write purchase-return audit log', err));

    res.status(201).json({ success: true, data: purchaseReturn });
  } catch (err) {
    for (const moved of movedItems.reverse()) {
      await moveStock({
        organizationId: orgId,
        batchId: moved.batchId,
        type: 'adjustment_in',
        quantity: moved.quantity,
        userId: req.user!.id,
        reference: `${returnNo}-ROLLBACK`,
        reason: 'Purchase return failed',
      }).catch(() => undefined);
    }
    throw err;
  }
});

export const listPurchaseReturns = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { purchaseId } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (purchaseId) filter.purchaseId = purchaseId;
  const items = await PurchaseReturn.find(filter).populate('processedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, data: items });
});
