import { Schema, model, Document, Types } from 'mongoose';

export type SaaSPlan = 'free' | 'starter' | 'professional' | 'business' | 'enterprise';
export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired' | 'grace_period';

export interface OrgSettings {
  currency: string;
  taxRate: number;
  receiptFooter?: string;
  lowStockThreshold: number;
  expiryWarningDays: number;
  allowNegativeStock: boolean;
}

export interface OrganizationDoc extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  ownerId: Types.ObjectId;
  logoUrl?: string;
  plan: SaaSPlan;
  billingCycle: BillingCycle;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: Date;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  isSuspended: boolean;
  suspendedAt?: Date;
  suspendedReason?: string;
  settings: OrgSettings;
  createdAt: Date;
  updatedAt: Date;
}

const orgSettingsSchema = new Schema<OrgSettings>(
  {
    currency: { type: String, default: 'USD' },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
    receiptFooter: { type: String, default: 'Thank you for your business!' },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    expiryWarningDays: { type: Number, default: 90, min: 1 },
    allowNegativeStock: { type: Boolean, default: false },
  },
  { _id: false },
);

const organizationSchema = new Schema<OrganizationDoc>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    logoUrl: { type: String },
    plan: {
      type: String,
      enum: ['free', 'starter', 'professional', 'business', 'enterprise'],
      default: 'free',
      required: true,
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'yearly'],
      default: 'monthly',
      required: true,
    },
    subscriptionStatus: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'canceled', 'expired', 'grace_period'],
      default: 'active',
      required: true,
    },
    trialEndsAt: { type: Date },
    currentPeriodStart: { type: Date },
    currentPeriodEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    isSuspended: { type: Boolean, default: false },
    suspendedAt: { type: Date },
    suspendedReason: { type: String },
    settings: {
      type: orgSettingsSchema,
      default: () => ({
        currency: 'USD',
        taxRate: 0,
        receiptFooter: 'Thank you for your business!',
        lowStockThreshold: 10,
        expiryWarningDays: 90,
        allowNegativeStock: false,
      }),
    },
  },
  { timestamps: true },
);

organizationSchema.index({ ownerId: 1 });
organizationSchema.index({ subscriptionStatus: 1 });

export const Organization = model<OrganizationDoc>('Organization', organizationSchema);
