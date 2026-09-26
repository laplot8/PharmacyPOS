import { Schema, model, Types } from 'mongoose';

export interface SaleItemSub {
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  name: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  discount: number;
  lineTotal: number;
}

export interface PaymentLineSub {
  method: 'cash' | 'card' | 'bank' | 'wallet';
  amount: number;
  reference?: string;
}

export type SaleStatus = 'completed' | 'partially_returned' | 'refunded' | 'voided';

export interface SaleDoc {
  organizationId: Types.ObjectId;
  invoiceNo: string;
  cashierId: Types.ObjectId;
  customerId?: Types.ObjectId;
  prescriptionId?: Types.ObjectId;
  items: SaleItemSub[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  amountPaid: number;
  changeDue: number;
  payments: PaymentLineSub[];
  status: SaleStatus;
  notes?: string;
}

const saleItemSchema = new Schema<SaleItemSub>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    lineTotal: { type: Number, required: true },
  },
  { _id: false },
);

const paymentLineSchema = new Schema<PaymentLineSub>(
  {
    method: { type: String, enum: ['cash', 'card', 'bank', 'wallet'], required: true },
    amount: { type: Number, required: true, min: 0 },
    reference: { type: String },
  },
  { _id: false },
);

const saleSchema = new Schema<SaleDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    invoiceNo: { type: String, required: true, index: true },
    cashierId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    prescriptionId: { type: Schema.Types.ObjectId, ref: 'Prescription' },
    items: [saleItemSchema],
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, default: 0 },
    taxTotal: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    amountPaid: { type: Number, required: true },
    changeDue: { type: Number, default: 0 },
    payments: [paymentLineSchema],
    status: { type: String, enum: ['completed', 'partially_returned', 'refunded', 'voided'], default: 'completed' },
    notes: { type: String },
  },
  { timestamps: true },
);

saleSchema.index({ organizationId: 1, invoiceNo: 1 }, { unique: true });
saleSchema.index({ organizationId: 1, createdAt: -1 });

export const Sale = model<SaleDoc>('Sale', saleSchema);

export interface SaleReturnItemSub {
  medicineId: Types.ObjectId;
  batchId: Types.ObjectId;
  quantity: number;
  unitPrice: number;
  refundAmount: number;
  restock: boolean;
}

export interface SaleReturnDoc {
  organizationId: Types.ObjectId;
  returnNo: string;
  saleId: Types.ObjectId;
  items: SaleReturnItemSub[];
  totalRefund: number;
  reason: string;
  processedBy: Types.ObjectId;
}

const saleReturnItemSchema = new Schema<SaleReturnItemSub>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    refundAmount: { type: Number, required: true },
    restock: { type: Boolean, default: true },
  },
  { _id: false },
);

const saleReturnSchema = new Schema<SaleReturnDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    returnNo: { type: String, required: true },
    saleId: { type: Schema.Types.ObjectId, ref: 'Sale', required: true, index: true },
    items: [saleReturnItemSchema],
    totalRefund: { type: Number, required: true },
    reason: { type: String, required: true },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

saleReturnSchema.index({ organizationId: 1, returnNo: 1 }, { unique: true });

export const SaleReturn = model<SaleReturnDoc>('SaleReturn', saleReturnSchema);
