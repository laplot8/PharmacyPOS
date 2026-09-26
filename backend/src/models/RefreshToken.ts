import { Schema, model, Types } from 'mongoose';

export interface RefreshTokenDoc {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  /** SHA-256 of the raw token. The raw value never touches the database. */
  tokenHash: string;
  /** Unique id embedded in the JWT so a presented token maps to exactly one row. */
  jti: string;
  /**
   * Every rotation descends from the login that started it. When reuse of an already-rotated token
   * is detected we revoke the whole family, because we can't tell whether the legitimate client or
   * an attacker holds the newer token — so both get logged out and must re-authenticate.
   */
  family: string;
  expiresAt: Date;
  revokedAt?: Date;
  revokedReason?: 'rotated' | 'reuse_detected' | 'logout' | 'password_changed' | 'admin_revoked';
  /** Set on rotation so a reuse attempt can be traced to what replaced it. */
  replacedByJti?: string;
  userAgent?: string;
  ip?: string;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    jti: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokedReason: {
      type: String,
      enum: ['rotated', 'reuse_detected', 'logout', 'password_changed', 'admin_revoked'],
    },
    replacedByJti: { type: String },
    userAgent: { type: String },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Mongo drops rows a week past expiry — keeps a short forensic window for reuse investigation
// without letting the collection grow forever.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });

export const RefreshToken = model<RefreshTokenDoc>('RefreshToken', refreshTokenSchema);
