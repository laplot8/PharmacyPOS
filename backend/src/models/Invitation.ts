import { Schema, model, Document, Types } from 'mongoose';
import { Role, ALL_ROLES } from './Permission';

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export interface InvitationDoc extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  email: string;
  role: Role;
  token: string;
  invitedBy: Types.ObjectId;
  expiresAt: Date;
  status: InvitationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<InvitationDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: { type: String, enum: ALL_ROLES, required: true },
    token: { type: String, required: true, unique: true, index: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'accepted', 'declined', 'expired'], default: 'pending' },
  },
  { timestamps: true },
);

invitationSchema.index({ organizationId: 1, email: 1 });

export const Invitation = model<InvitationDoc>('Invitation', invitationSchema);
