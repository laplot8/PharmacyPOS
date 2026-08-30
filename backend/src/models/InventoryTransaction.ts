import { Schema, model, Types } from 'mongoose';

export type InventoryTxType = 'purchase_in' | 'sale_out' | 'sale_return_in' | 'purchase_return_out' | 'adjustment_in' | 'adjustment_out' | 'disposal_out';

export interface InventoryTransactionDoc {
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  type: InventoryTxType;
  quantity: number; // always positive; direction implied by `type`
  balanceAfter: number; // batch's quantityAvailable after this tx
  reference?: string; // e.g. sale invoice no, PO no
  reason?: string; // required for adjustments/disposals
  userId: Types.ObjectId;
}

const inventoryTransactionSchema = new Schema<InventoryTransactionDoc>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    type: {
      type: String,
      enum: ['purchase_in', 'sale_out', 'sale_return_in', 'purchase_return_out', 'adjustment_in', 'adjustment_out', 'disposal_out'],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    balanceAfter: { type: Number, required: true, min: 0 },
    reference: { type: String },
    reason: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const InventoryTransaction = model<InventoryTransactionDoc>('InventoryTransaction', inventoryTransactionSchema);
