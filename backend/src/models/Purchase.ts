import { Schema, model, Types } from 'mongoose';

export interface PurchaseItemSub {
  medicineId: Types.ObjectId;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
  expiryDate: Date;
  manufactureDate?: Date;
  discount: number;
  lineTotal: number;
  batchId?: Types.ObjectId; // set once received
}

export type PurchaseStatus = 'draft' | 'received' | 'cancelled';

export interface PurchaseDoc {
  poNumber: string;
  supplierId: Types.ObjectId;
  items: PurchaseItemSub[];
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  status: PurchaseStatus;
  supplierInvoiceNo?: string;
  createdBy: Types.ObjectId;
  receivedAt?: Date;
  cancelledAt?: Date;
}

const purchaseItemSchema = new Schema<PurchaseItemSub>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchNumber: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    purchasePrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    expiryDate: { type: Date, required: true },
    manufactureDate: { type: Date },
    discount: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch' },
  },
  { _id: false },
);

const purchaseSchema = new Schema<PurchaseDoc>(
  {
    poNumber: { type: String, required: true, unique: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    items: [purchaseItemSchema],
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    status: { type: String, enum: ['draft', 'received', 'cancelled'], default: 'draft' },
    supplierInvoiceNo: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receivedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true },
);

export const Purchase = model<PurchaseDoc>('Purchase', purchaseSchema);

export interface PurchaseReturnItemSub {
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  quantity: number;
  purchasePrice: number;
  refundAmount: number;
}

export interface PurchaseReturnDoc {
  returnNo: string;
  purchaseId: Types.ObjectId;
  supplierId: Types.ObjectId;
  items: PurchaseReturnItemSub[];
  totalRefund: number;
  reason: string;
  processedBy: Types.ObjectId;
}

const purchaseReturnItemSchema = new Schema<PurchaseReturnItemSub>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    quantity: { type: Number, required: true, min: 1 },
    purchasePrice: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
  },
  { _id: false },
);

const purchaseReturnSchema = new Schema<PurchaseReturnDoc>(
  {
    returnNo: { type: String, required: true, unique: true },
    purchaseId: { type: Schema.Types.ObjectId, ref: 'Purchase', required: true, index: true },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    items: [purchaseReturnItemSchema],
    totalRefund: { type: Number, required: true },
    reason: { type: String, required: true },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const PurchaseReturn = model<PurchaseReturnDoc>('PurchaseReturn', purchaseReturnSchema);
