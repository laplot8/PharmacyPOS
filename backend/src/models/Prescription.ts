import { Schema, model, Types } from 'mongoose';

export type PrescriptionStatus = 'pending' | 'verified' | 'rejected';

export interface PrescriptionDoc {
  organizationId: Types.ObjectId;
  customerId?: Types.ObjectId;
  patientName: string;
  doctorName?: string;
  imageUrls: string[];
  notes?: string;
  status: PrescriptionStatus;
  verifiedBy?: Types.ObjectId;
  verifiedAt?: Date;
  rejectionReason?: string;
  linkedSaleId?: Types.ObjectId;
  createdBy: Types.ObjectId;
}

const prescriptionSchema = new Schema<PrescriptionDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    patientName: { type: String, required: true, trim: true },
    doctorName: { type: String, trim: true },
    imageUrls: [{ type: String }],
    notes: { type: String },
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String },
    linkedSaleId: { type: Schema.Types.ObjectId, ref: 'Sale' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

prescriptionSchema.index({ organizationId: 1, createdAt: -1 });

export const Prescription = model<PrescriptionDoc>('Prescription', prescriptionSchema);
