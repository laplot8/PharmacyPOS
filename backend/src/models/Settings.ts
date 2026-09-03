import { Schema, model, Types } from 'mongoose';

/** Pharmacy-wide configuration per organization (admin scope). */
export interface PharmacySettingsDoc {
  organizationId: Types.ObjectId;
  pharmacyName: string;
  address?: string;
  phone?: string;
  email?: string;
  logoUrl?: string;
  currency: string; // ISO code, e.g. "USD", "PKR"
  currencySymbol: string;
  taxPercent: number; // default sales tax %
  taxInclusive: boolean;
  invoicePrefix: string;
  poPrefix: string;
  lowStockDefaultThreshold: number;
  expiryWarningDays: number; // "expiring soon" window
  allowNegativeStock: boolean;
  fefoEnforced: boolean; // block selling non-FEFO batch when a fresher one is unexpired
  receiptFooterNote?: string;
}

const pharmacySettingsSchema = new Schema<PharmacySettingsDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true, index: true },
    pharmacyName: { type: String, required: true, default: 'Pharmatech POS' },
    address: String,
    phone: String,
    email: String,
    logoUrl: String,
    currency: { type: String, default: 'USD' },
    currencySymbol: { type: String, default: '$' },
    taxPercent: { type: Number, default: 0, min: 0, max: 100 },
    taxInclusive: { type: Boolean, default: false },
    invoicePrefix: { type: String, default: 'INV-' },
    poPrefix: { type: String, default: 'PO-' },
    lowStockDefaultThreshold: { type: Number, default: 10, min: 0 },
    expiryWarningDays: { type: Number, default: 90, min: 1 },
    allowNegativeStock: { type: Boolean, default: false },
    fefoEnforced: { type: Boolean, default: true },
    receiptFooterNote: String,
  },
  { timestamps: true },
);

export const PharmacySettings = model<PharmacySettingsDoc>('PharmacySettings', pharmacySettingsSchema);

/** Per-user preferences (settings module 23 — "User Configuration"). */
export interface UserPreferencesDoc {
  userId: Types.ObjectId;
  notifyLowStock: boolean;
  notifyExpiry: boolean;
  notifyPaymentDue: boolean;
  notifySecurity: boolean;
  pushEnabled: boolean;
  fcmTokens: string[];
}

const userPreferencesSchema = new Schema<UserPreferencesDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    notifyLowStock: { type: Boolean, default: true },
    notifyExpiry: { type: Boolean, default: true },
    notifyPaymentDue: { type: Boolean, default: true },
    notifySecurity: { type: Boolean, default: true },
    pushEnabled: { type: Boolean, default: true },
    fcmTokens: [{ type: String }],
  },
  { timestamps: true },
);

export const UserPreferences = model<UserPreferencesDoc>('UserPreferences', userPreferencesSchema);
