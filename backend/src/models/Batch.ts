import { Schema, model, Types } from 'mongoose';

export interface BatchDoc {
  organizationId: Types.ObjectId;
  medicineId: Types.ObjectId;
  batchNumber: string;
  purchaseId?: Types.ObjectId;
  supplierId?: Types.ObjectId;
  quantityReceived: number;
  quantityAvailable: number;
  purchasePrice: number;
  salePrice: number;
  manufactureDate?: Date;
  expiryDate: Date;
  status: 'active' | 'expired' | 'disposed' | 'depleted';
  disposedAt?: Date;
  disposedReason?: string;
}

const batchSchema = new Schema<BatchDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    batchNumber: { type: String, required: true, trim: true },
    purchaseId: { type: Schema.Types.ObjectId, ref: 'Purchase' },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier' },
    quantityReceived: { type: Number, required: true, min: 0 },
    quantityAvailable: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    manufactureDate: { type: Date },
    expiryDate: { type: Date, required: true, index: true },
    status: { type: String, enum: ['active', 'expired', 'disposed', 'depleted'], default: 'active', index: true },
    disposedAt: { type: Date },
    disposedReason: { type: String },
  },
  { timestamps: true },
);

batchSchema.index({ organizationId: 1, medicineId: 1, expiryDate: 1 }); // powers FEFO lookups
batchSchema.index({ organizationId: 1, batchNumber: 1, medicineId: 1 });

export const Batch = model<BatchDoc>('Batch', batchSchema);
