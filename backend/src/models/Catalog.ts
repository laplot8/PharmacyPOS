import { Schema, model } from 'mongoose';

function namedEntity(collectionLabel: string) {
  return new Schema(
    {
      name: { type: String, required: true, trim: true, unique: true },
      description: { type: String, trim: true },
      isActive: { type: Boolean, default: true },
    },
    { timestamps: true, collection: collectionLabel },
  );
}

export const Category = model('Category', namedEntity('categories'));
export const Brand = model('Brand', namedEntity('brands'));
export const Manufacturer = model('Manufacturer', namedEntity('manufacturers'));
