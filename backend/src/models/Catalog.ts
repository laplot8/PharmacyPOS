import { Schema, model } from 'mongoose';

function namedEntity(collectionLabel: string) {
  const schema = new Schema(
    {
      organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
      name: { type: String, required: true, trim: true },
      description: { type: String, trim: true },
      isActive: { type: Boolean, default: true },
    },
    { timestamps: true, collection: collectionLabel },
  );
  schema.index({ organizationId: 1, name: 1 }, { unique: true });
  return schema;
}

export const Category = model('Category', namedEntity('categories'));
export const Brand = model('Brand', namedEntity('brands'));
export const Manufacturer = model('Manufacturer', namedEntity('manufacturers'));
