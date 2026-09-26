import { Schema, model, Types } from 'mongoose';

export interface CustomerDoc {
  organizationId: Types.ObjectId;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  isWalkIn: boolean;
  loyaltyPoints: number;
}

const customerSchema = new Schema<CustomerDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String },
    isWalkIn: { type: Boolean, default: false },
    loyaltyPoints: { type: Number, default: 0 },
  },
  { timestamps: true },
);

customerSchema.index({ organizationId: 1, phone: 1 });
customerSchema.index({ organizationId: 1, name: 1 });

export const Customer = model<CustomerDoc>('Customer', customerSchema);
