import { Schema, model } from 'mongoose';

export interface SupplierDoc {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  outstandingBalance: number;
  isActive: boolean;
}

const supplierSchema = new Schema<SupplierDoc>(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String },
    outstandingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Supplier = model<SupplierDoc>('Supplier', supplierSchema);

export interface SupplierPaymentDoc {
  supplierId: import('mongoose').Types.ObjectId;
  amount: number;
  method: 'cash' | 'card' | 'bank' | 'wallet';
  reference?: string;
  notes?: string;
  recordedBy: import('mongoose').Types.ObjectId;
}

const supplierPaymentSchema = new Schema<SupplierPaymentDoc>(
  {
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ['cash', 'card', 'bank', 'wallet'], required: true },
    reference: { type: String },
    notes: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export const SupplierPayment = model<SupplierPaymentDoc>('SupplierPayment', supplierPaymentSchema);
