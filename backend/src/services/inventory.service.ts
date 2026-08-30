import { Types } from 'mongoose';
import { Batch } from '../models/Batch';
import { InventoryTransaction, InventoryTxType } from '../models/InventoryTransaction';
import { AppError } from '../utils/AppError';

const OUTBOUND_TYPES: InventoryTxType[] = ['sale_out', 'purchase_return_out', 'adjustment_out', 'disposal_out'];

/**
 * Applies a signed quantity change to one batch and writes the matching
 * ledger row. Every stock-moving code path in the app (POS sale, purchase
 * receipt, adjustment, disposal, return) MUST go through this — never touch
 * `batch.quantityAvailable` directly — so the InventoryTransaction ledger
 * stays the single source of truth for "why did stock change".
 */
export async function moveStock(params: {
  batchId: Types.ObjectId | string;
  type: InventoryTxType;
  quantity: number;
  userId: Types.ObjectId | string;
  reference?: string;
  reason?: string;
}): Promise<void> {
  const { batchId, type, quantity, userId, reference, reason } = params;
  if (quantity <= 0) throw new AppError('Quantity must be greater than zero', 400);

  const batch = await Batch.findById(batchId);
  if (!batch) throw new AppError('Batch not found', 404);

  const isOutbound = OUTBOUND_TYPES.includes(type);
  const nextQty = isOutbound ? batch.quantityAvailable - quantity : batch.quantityAvailable + quantity;

  if (nextQty < 0) throw new AppError(`Insufficient stock in batch ${batch.batchNumber} (available: ${batch.quantityAvailable})`, 400);

  batch.quantityAvailable = nextQty;
  if (batch.status === 'active' && nextQty === 0) batch.status = 'depleted';
  if (batch.status === 'depleted' && nextQty > 0) batch.status = 'active';
  await batch.save();

  await InventoryTransaction.create({
    medicineId: batch.medicineId,
    batchId: batch._id,
    type,
    quantity,
    balanceAfter: batch.quantityAvailable,
    reference,
    reason,
    userId,
  });
}

/** FEFO = First-Expiry-First-Out: batches sorted soonest-expiry-first, excluding expired/disposed/depleted. */
export async function getSellableBatches(medicineId: Types.ObjectId | string) {
  return Batch.find({
    medicineId,
    status: 'active',
    quantityAvailable: { $gt: 0 },
    expiryDate: { $gt: new Date() },
  }).sort({ expiryDate: 1 });
}

/** Greedily allocates `qtyNeeded` units across FEFO-ordered batches. Throws if total stock is insufficient. */
export async function allocateFefo(medicineId: Types.ObjectId | string, qtyNeeded: number): Promise<{ batchId: Types.ObjectId; qty: number }[]> {
  const batches = await getSellableBatches(medicineId);
  const allocations: { batchId: Types.ObjectId; qty: number }[] = [];
  let remaining = qtyNeeded;

  for (const batch of batches) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantityAvailable, remaining);
    allocations.push({ batchId: batch._id, qty: take });
    remaining -= take;
  }

  if (remaining > 0) throw new AppError('Insufficient stock across all active batches for this medicine', 400);
  return allocations;
}

/**
 * Creates a new batch and writes its opening `purchase_in` ledger entry in one step.
 * Used both by a direct "receive stock" call and internally by Purchase receipt (Day 13)
 * so the two code paths can't drift apart.
 */
export async function createBatch(params: {
  medicineId: Types.ObjectId | string;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
  expiryDate: Date;
  manufactureDate?: Date;
  purchaseId?: Types.ObjectId | string;
  supplierId?: Types.ObjectId | string;
  userId: Types.ObjectId | string;
  reference?: string;
}) {
  if (params.quantity <= 0) throw new AppError('Quantity must be greater than zero', 400);
  if (params.expiryDate.getTime() <= Date.now()) throw new AppError('Expiry date must be in the future', 400);

  const batch = await Batch.create({
    medicineId: params.medicineId,
    batchNumber: params.batchNumber,
    purchaseId: params.purchaseId,
    supplierId: params.supplierId,
    quantityReceived: params.quantity,
    quantityAvailable: params.quantity,
    purchasePrice: params.purchasePrice,
    salePrice: params.salePrice,
    manufactureDate: params.manufactureDate,
    expiryDate: params.expiryDate,
  });

  await InventoryTransaction.create({
    medicineId: batch.medicineId,
    batchId: batch._id,
    type: 'purchase_in',
    quantity: params.quantity,
    balanceAfter: params.quantity,
    reference: params.reference,
    userId: params.userId,
  });

  return batch;
}

export async function totalStock(medicineId: Types.ObjectId | string): Promise<number> {
  const result = await Batch.aggregate([
    { $match: { medicineId: new Types.ObjectId(String(medicineId)), status: { $in: ['active'] } } },
    { $group: { _id: null, total: { $sum: '$quantityAvailable' } } },
  ]);
  return result[0]?.total ?? 0;
}
