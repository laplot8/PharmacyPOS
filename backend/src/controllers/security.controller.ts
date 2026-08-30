import { Request, Response } from 'express';
import { z } from 'zod';
import { User } from '../models/User';
import { RefreshToken } from '../models/RefreshToken';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { generateTwoFactorSecret, verifyTotp, buildTotpQrCode } from '../services/twoFactor.service';
import { logSecurityEvent } from '../models/SecurityEvent';
import { revokeAllUserTokens } from '../services/jwt.service';

export const verifyTwoFactorSchema = z.object({ code: z.string().length(6) });

/** Step 1 of enabling 2FA: generates a secret + QR code, not yet persisted as "enabled". */
export const beginTwoFactorSetup = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found', 404);
  if (user.twoFactorEnabled) throw new AppError('Two-factor authentication is already enabled', 400);

  const secret = generateTwoFactorSecret();
  user.twoFactorSecret = secret;
  await user.save();

  const qrCodeDataUrl = await buildTotpQrCode(user.email, secret);
  res.json({ success: true, data: { secret, qrCodeDataUrl } });
});

/** Step 2: user proves they scanned the QR code by submitting a live code before it's actually enforced. */
export const confirmTwoFactorSetup = asyncHandler(async (req: Request, res: Response) => {
  const { code } = req.body as z.infer<typeof verifyTwoFactorSchema>;
  const user = await User.findById(req.user!.id).select('+twoFactorSecret');
  if (!user || !user.twoFactorSecret) throw new AppError('Start two-factor setup first', 400);

  if (!(await verifyTotp(user.twoFactorSecret, code))) throw new AppError('Invalid code — check your authenticator app and try again', 400);

  user.twoFactorEnabled = true;
  await user.save();
  await logSecurityEvent({ type: 'two_factor_enabled', userId: user._id, ip: req.socket.remoteAddress ?? undefined });

  res.json({ success: true, message: 'Two-factor authentication enabled.' });
});

export const disableTwoFactor = asyncHandler(async (req: Request, res: Response) => {
  const { code } = req.body as z.infer<typeof verifyTwoFactorSchema>;
  const user = await User.findById(req.user!.id).select('+twoFactorSecret');
  if (!user || !user.twoFactorEnabled) throw new AppError('Two-factor authentication is not enabled', 400);
  if (!user.twoFactorSecret || !(await verifyTotp(user.twoFactorSecret, code))) throw new AppError('Invalid code', 400);

  user.twoFactorEnabled = false;
  user.twoFactorSecret = undefined;
  await user.save();
  await logSecurityEvent({ type: 'two_factor_disabled', userId: user._id, ip: req.socket.remoteAddress ?? undefined });

  res.json({ success: true, message: 'Two-factor authentication disabled.' });
});

/** Active (non-revoked, non-expired) sessions for the current user — "log out other devices" UI. */
export const listMySessions = asyncHandler(async (req: Request, res: Response) => {
  const sessions = await RefreshToken.find({
    userId: req.user!.id,
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .select('userAgent ip createdAt expiresAt');

  res.json({ success: true, data: sessions });
});

export const revokeAllMySessions = asyncHandler(async (req: Request, res: Response) => {
  await revokeAllUserTokens(req.user!.id, 'admin_revoked');
  res.json({ success: true, message: 'All other sessions have been signed out.' });
});
