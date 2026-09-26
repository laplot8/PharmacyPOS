import { Schema, model, Document, Types } from 'mongoose';
import bcrypt from 'bcryptjs';
import { Role, ALL_ROLES } from './Permission';
import { env } from '../config/env';

export interface UserDoc extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  isSuperAdmin: boolean;
  defaultOrganizationId?: Types.ObjectId;
  emailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  avatarUrl?: string;
  lastLoginAt?: Date;
  lastPasswordChangeAt?: Date;
  /** Account-lockout bookkeeping (brute-force defense) — see auth.controller.ts login handler. */
  failedLoginAttempts: number;
  lockedUntil?: Date;
  /** Bumped on password change / admin-forced revoke so every existing access token is rejected immediately. */
  tokenVersion: number;
  /** TOTP-based 2FA (module 1's "optional Google/2FA" — implemented as TOTP, see security.controller.ts). */
  twoFactorSecret?: string;
  twoFactorEnabled: boolean;
  comparePassword(candidate: string): Promise<boolean>;
  isLocked(): boolean;
}

const userSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ALL_ROLES, required: true, default: 'cashier' },
    isActive: { type: Boolean, default: true },
    isSuperAdmin: { type: Boolean, default: false },
    defaultOrganizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    emailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date },
    avatarUrl: { type: String },
    lastLoginAt: { type: Date },
    lastPasswordChangeAt: { type: Date },
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date },
    tokenVersion: { type: Number, default: 0 },
    twoFactorSecret: { type: String, select: false },
    twoFactorEnabled: { type: Boolean, default: false },
  },
  { timestamps: true },
);

userSchema.methods.comparePassword = function comparePassword(candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.isLocked = function isLocked(): boolean {
  return Boolean(this.lockedUntil && this.lockedUntil.getTime() > Date.now());
};

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.bcryptRounds);
}

export const User = model<UserDoc>('User', userSchema);
