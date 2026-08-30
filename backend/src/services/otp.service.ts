import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { OtpToken, OtpPurpose } from '../models/OtpToken';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

function generateCode(): string {
  const max = 10 ** env.otpLength;
  const n = crypto.randomInt(0, max);
  return n.toString().padStart(env.otpLength, '0');
}

export async function createOtp(userId: Types.ObjectId, purpose: OtpPurpose): Promise<string> {
  const code = generateCode();
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + env.otpExpiresMin * 60_000);

  // Invalidate any previous unconsumed OTPs of the same purpose for this user.
  await OtpToken.updateMany({ userId, purpose, consumedAt: { $exists: false } }, { $set: { consumedAt: new Date() } });
  await OtpToken.create({ userId, codeHash, purpose, expiresAt, attempts: 0 });

  return code;
}

export async function verifyOtp(userId: Types.ObjectId, purpose: OtpPurpose, code: string): Promise<void> {
  const token = await OtpToken.findOne({ userId, purpose, consumedAt: { $exists: false } }).sort({ createdAt: -1 });

  if (!token) throw new AppError('No active verification code found. Please request a new one.', 400);
  if (token.expiresAt.getTime() < Date.now()) throw new AppError('Verification code has expired. Please request a new one.', 400);
  if (token.attempts >= env.otpMaxAttempts) throw new AppError('Too many attempts. Please request a new code.', 429);

  const isMatch = await bcrypt.compare(code, token.codeHash);
  if (!isMatch) {
    token.attempts += 1;
    await token.save();
    throw new AppError('Invalid verification code.', 400);
  }

  token.consumedAt = new Date();
  await token.save();
}
