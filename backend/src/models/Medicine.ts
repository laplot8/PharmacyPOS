import { Schema, model, Types } from 'mongoose';

export interface MedicineDoc {
  name: string;
  genericName?: string;
  strength?: string;
  form?: string; // tablet, syrup, injection, etc.
  categoryId?: Types.ObjectId;
  brandId?: Types.ObjectId;
  manufacturerId?: Types.ObjectId;
  barcode?: string;
  unit: string; // "pcs", "box", "bottle"
  purchasePrice: number;
  salePrice: number;
  taxPercent: number;
  isPrescriptionRequired: boolean;
  lowStockThreshold: number;
  imageUrl?: string;
  isActive: boolean;
}

const medicineSchema = new Schema<MedicineDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, trim: true },
    strength: { type: String, trim: true },
    form: { type: String, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category' },
    brandId: { type: Schema.Types.ObjectId, ref: 'Brand' },
    manufacturerId: { type: Schema.Types.ObjectId, ref: 'Manufacturer' },
    barcode: { type: String, unique: true, sparse: true },
    unit: { type: String, default: 'pcs' },
    purchasePrice: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    isPrescriptionRequired: { type: Boolean, default: false },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    imageUrl: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

medicineSchema.index({ name: 'text', genericName: 'text' });

export const Medicine = model<MedicineDoc>('Medicine', medicineSchema);
