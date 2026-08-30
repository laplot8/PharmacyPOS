import { Schema, model } from 'mongoose';

export interface CustomerDoc {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  isWalkIn: boolean;
  loyaltyPoints: number;
}

const customerSchema = new Schema<CustomerDoc>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    address: { type: String },
    isWalkIn: { type: Boolean, default: false },
    loyaltyPoints: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Customer = model<CustomerDoc>('Customer', customerSchema);
