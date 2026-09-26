import { Schema, model, Types } from 'mongoose';

export type OtpPurpose = 'password_reset' | 'email_verify';

interface OtpTokenDoc {
  userId: Types.ObjectId;
  codeHash: string;
  purpose: OtpPurpose;
  expiresAt: Date;
  consumedAt?: Date;
  attempts: number;
}

const otpTokenSchema = new Schema<OtpTokenDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ['password_reset', 'email_verify'], required: true },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// TTL cleanup — Mongo removes the doc automatically ~1hr after expiresAt.
otpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const OtpToken = model<OtpTokenDoc>('OtpToken', otpTokenSchema);
