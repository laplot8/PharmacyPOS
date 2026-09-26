import { Schema, model, Document, Types } from 'mongoose';
import { Role, ALL_ROLES } from './Permission';

export type MemberStatus = 'active' | 'suspended';

export interface OrganizationMemberDoc extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: Role;
  status: MemberStatus;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const organizationMemberSchema = new Schema<OrganizationMemberDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ALL_ROLES, required: true, default: 'cashier' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

// Compound unique index so a user can only be a member of an org once
organizationMemberSchema.index({ organizationId: 1, userId: 1 }, { unique: true });

export const OrganizationMember = model<OrganizationMemberDoc>('OrganizationMember', organizationMemberSchema);
