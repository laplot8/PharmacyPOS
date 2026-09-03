import { Schema, model, Types } from 'mongoose';

export type SecurityEventType =
  | 'login_success'
  | 'login_failed'
  | 'account_locked'
  | 'account_unlocked'
  | 'logout'
  | 'token_refresh'
  | 'token_reuse_detected'
  | 'password_changed'
  | 'password_reset_requested'
  | 'password_reset_completed'
  | 'otp_failed'
  | 'two_factor_enabled'
  | 'two_factor_disabled'
  | 'two_factor_failed'
  | 'user_deactivated_self_session_revoked';

export interface SecurityEventDoc {
  organizationId?: Types.ObjectId;
  type: SecurityEventType;
  userId?: Types.ObjectId;
  email?: string;
  ip?: string;
  userAgent?: string;
  detail?: string;
}

const securityEventSchema = new Schema<SecurityEventDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    type: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    email: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    detail: { type: String },
  },
  { timestamps: true },
);

securityEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 3600 }); // 6-month retention

export const SecurityEvent = model<SecurityEventDoc>('SecurityEvent', securityEventSchema);

export async function logSecurityEvent(entry: SecurityEventDoc): Promise<void> {
  await SecurityEvent.create(entry);
}
