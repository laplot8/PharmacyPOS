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
 *
 * Implemented as a single atomic `findOneAndUpdate` (aggregation-pipeline update) rather than
 * "read batch, compute new quantity in JS, save" — the read-then-write version has a lost-update
 * race: two concurrent sales against the same batch can both read the same `quantityAvailable`,
 * both pass the stock check, and both write, oversubscribing the batch. Folding the stock guard
 * (`quantityAvailable: { $gte: quantity }`) into the same atomic operation as the decrement closes
 * that race without needing a multi-document session transaction — this only ever touches one
 * document, so it works against a bare standalone `mongod` too.
 */
export async function moveStock(params: {
  organizationId: Types.ObjectId | string;
  batchId: Types.ObjectId | string;
  type: InventoryTxType;
  quantity: number;
  userId: Types.ObjectId | string;
  reference?: string;
  reason?: string;
}): Promise<void> {
  const { organizationId, batchId, type, quantity, userId, reference, reason } = params;
  if (quantity <= 0) throw new AppError('Quantity must be greater than zero', 400);

  const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
  const isOutbound = OUTBOUND_TYPES.includes(type);

  const pipeline = isOutbound
    ? [
        { $set: { quantityAvailable: { $subtract: ['$quantityAvailable', quantity] } } },
        {
          $set: {
            status: {
              $cond: [{ $and: [{ $eq: ['$status', 'active'] }, { $eq: ['$quantityAvailable', 0] }] }, 'depleted', '$status'],
            },
          },
        },
      ]
    : [
        { $set: { quantityAvailable: { $add: ['$quantityAvailable', quantity] } } },
        {
          $set: {
            status: {
              $cond: [{ $and: [{ $eq: ['$status', 'depleted'] }, { $gt: ['$quantityAvailable', 0] }] }, 'active', '$status'],
            },
          },
        },
      ];

  const filter = isOutbound
    ? { _id: batchId, organizationId: orgId, quantityAvailable: { $gte: quantity } }
    : { _id: batchId, organizationId: orgId };

  const batch = await Batch.findOneAndUpdate(filter, pipeline, { new: true });

  if (!batch) {
    const existing = await Batch.findOne({ _id: batchId, organizationId: orgId });
    if (!existing) throw new AppError('Batch not found', 404);
    throw new AppError(`Insufficient stock in batch ${existing.batchNumber} (available: ${existing.quantityAvailable})`, 400);
  }

  try {
    await InventoryTransaction.create({
      organizationId: orgId,
      medicineId: batch.medicineId,
      batchId: batch._id,
      type,
      quantity,
      balanceAfter: batch.quantityAvailable,
      reference,
      reason,
      userId,
    });
  } catch (err) {
    // The batch mutation and ledger insert are separate documents. On standalone MongoDB we
    // cannot rely on a multi-document transaction, so restore the stock mutation best-effort if
    // the ledger row fails. The quantity guard prevents an outbound rollback from underflowing.
    const rollbackPipeline = isOutbound
      ? [
          { $set: { quantityAvailable: { $add: ['$quantityAvailable', quantity] } } },
          {
            $set: {
              status: {
                $cond: [{ $and: [{ $eq: ['$status', 'depleted'] }, { $gt: ['$quantityAvailable', 0] }] }, 'active', '$status'],
              },
            },
          },
        ]
      : [
          { $set: { quantityAvailable: { $subtract: ['$quantityAvailable', quantity] } } },
          {
            $set: {
              status: {
                $cond: [{ $and: [{ $eq: ['$status', 'active'] }, { $eq: ['$quantityAvailable', 0] }] }, 'depleted', '$status'],
              },
            },
          },
        ];

    await Batch.findOneAndUpdate(
      isOutbound
        ? { _id: batch._id, organizationId: orgId }
        : { _id: batch._id, organizationId: orgId, quantityAvailable: { $gte: quantity } },
      rollbackPipeline,
    ).catch(() => undefined);
    throw err;
  }
}

/** FEFO = First-Expiry-First-Out: batches sorted soonest-expiry-first, excluding expired/disposed/depleted. */
export async function getSellableBatches(medicineId: Types.ObjectId | string, organizationId: Types.ObjectId | string) {
  return Batch.find({
    organizationId,
    medicineId,
    status: 'active',
    quantityAvailable: { $gt: 0 },
    expiryDate: { $gt: new Date() },
  }).sort({ expiryDate: 1 });
}

/** Greedily allocates `qtyNeeded` units across FEFO-ordered batches. Throws if total stock is insufficient. */
export async function allocateFefo(
  medicineId: Types.ObjectId | string,
  organizationId: Types.ObjectId | string,
  qtyNeeded: number,
): Promise<{ batchId: Types.ObjectId; qty: number }[]> {
  const batches = await getSellableBatches(medicineId, organizationId);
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
 */
export async function createBatch(params: {
  organizationId: Types.ObjectId | string;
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

  const orgId = typeof params.organizationId === 'string' ? new Types.ObjectId(params.organizationId) : params.organizationId;

  const batch = await Batch.create({
    organizationId: orgId,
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

  try {
    await InventoryTransaction.create({
      organizationId: orgId,
      medicineId: batch.medicineId,
      batchId: batch._id,
      type: 'purchase_in',
      quantity: params.quantity,
      balanceAfter: params.quantity,
      reference: params.reference,
      userId: params.userId,
    });
  } catch (err) {
    // Do not leave stock in the system without its opening inventory ledger row.
    await Batch.deleteOne({ _id: batch._id, organizationId: orgId }).catch(() => undefined);
    throw err;
  }

  return batch;
}

export async function totalStock(medicineId: Types.ObjectId | string, organizationId: Types.ObjectId | string): Promise<number> {
  const result = await Batch.aggregate([
    {
      $match: {
        organizationId: new Types.ObjectId(String(organizationId)),
        medicineId: new Types.ObjectId(String(medicineId)),
        status: { $in: ['active'] },
      },
    },
    { $group: { _id: null, total: { $sum: '$quantityAvailable' } } },
  ]);
  return result[0]?.total ?? 0;
}
