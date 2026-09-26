import { Request, Response } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { User, hashPassword } from '../models/User';
import { OrganizationMember } from '../models/OrganizationMember';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { signAccessToken, issueRefreshToken, rotateRefreshToken, revokeRefreshToken, revokeAllUserTokens } from '../services/jwt.service';
import { createOtp, verifyOtp } from '../services/otp.service';
import { sendOtpEmail } from '../services/email.service';
import { strongPasswordSchema } from '../utils/passwordPolicy';
import { logSecurityEvent } from '../models/SecurityEvent';
import { env } from '../config/env';
import { logger } from '../config/logger';

// Trimmed + lowercased before the `.email()` format check so `findOne({ email })` in every handler
// below always matches the same casing Mongoose normalizes to on save (User.email has
// `lowercase: true`) — otherwise "Foo@Bar.com" would silently miss the "foo@bar.com" account, which
// both breaks legitimate case-varied logins AND lets a per-account lockout be sidestepped (each
// case variant reads as "no such account" instead of counting against the real account's attempts).
const emailField = () => z.string().trim().toLowerCase().email();

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: emailField(),
  phone: z.string().min(7).max(20).optional(),
  password: strongPasswordSchema,
});

export const loginSchema = z.object({
  email: emailField(),
  password: z.string().min(1),
  /** Present only when the account has 2FA enabled and a first attempt returned `requiresTwoFactor`. */
  twoFactorCode: z.string().length(6).optional(),
});

export const forgotPasswordSchema = z.object({ email: emailField() });
export const verifyOtpSchema = z.object({ email: emailField(), code: z.string().length(6) });
export const resetPasswordSchema = z.object({
  email: emailField(),
  code: z.string().length(6),
  newPassword: strongPasswordSchema,
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: strongPasswordSchema,
});
export const refreshSchema = z.object({ refreshToken: z.string().min(1) });
export const logoutSchema = z.object({ refreshToken: z.string().min(1) });

function clientIp(req: Request): string {
  return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
}
function clientUa(req: Request): string {
  return req.headers['user-agent'] ?? 'unknown';
}

async function issueTokenPair(
  user: { _id: unknown; role: any; tokenVersion: number; defaultOrganizationId?: any },
  req: Request,
  orgId?: string,
) {
  const activeOrgId = orgId || (user.defaultOrganizationId ? String(user.defaultOrganizationId) : undefined);
  const accessToken = signAccessToken({ sub: String(user._id), role: user.role, tv: user.tokenVersion, orgId: activeOrgId });
  const refreshToken = await issueRefreshToken({ userId: String(user._id), userAgent: clientUa(req), ip: clientIp(req) });
  return { accessToken, refreshToken, activeOrgId };
}

function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isSuperAdmin?: boolean;
  defaultOrganizationId?: unknown;
  avatarUrl?: string;
  twoFactorEnabled?: boolean;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    defaultOrganizationId: user.defaultOrganizationId ? String(user.defaultOrganizationId) : undefined,
    avatarUrl: user.avatarUrl,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, phone, password } = req.body as z.infer<typeof registerSchema>;

  const existing = await User.findOne({ email });
  if (existing) throw new AppError('An account with this email already exists', 409);

  const passwordHash = await hashPassword(password);
  const user = await User.create({ name, email, phone, passwordHash, role: 'cashier', lastPasswordChangeAt: new Date() });

  const tokens = await issueTokenPair(user, req);
  res.status(201).json({ success: true, data: { user: publicUser(user), ...tokens, organizations: [] } });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, twoFactorCode } = req.body as z.infer<typeof loginSchema>;
  const ip = clientIp(req);
  const userAgent = clientUa(req);

  const user = await User.findOne({ email }).select('+passwordHash +twoFactorSecret');
  if (!user) {
    await logSecurityEvent({ type: 'login_failed', email, ip, userAgent, detail: 'no such account' });
    throw new AppError('Invalid email or password', 401);
  }

  if (user.isLocked()) {
    await logSecurityEvent({ type: 'login_failed', userId: user._id, email, ip, userAgent, detail: 'account locked' });
    const minutesLeft = Math.ceil(((user.lockedUntil?.getTime() ?? 0) - Date.now()) / 60_000);
    throw new AppError(`Account temporarily locked after too many failed attempts. Try again in ${minutesLeft} minute(s).`, 423);
  }

  if (!user.isActive) throw new AppError('Account is deactivated. Contact an administrator.', 403);

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= env.loginMaxAttempts) {
      user.lockedUntil = new Date(Date.now() + env.loginLockMinutes * 60_000);
      user.failedLoginAttempts = 0;
      await logSecurityEvent({ type: 'account_locked', userId: user._id, email, ip, userAgent });
    }
    await user.save();
    await logSecurityEvent({ type: 'login_failed', userId: user._id, email, ip, userAgent, detail: 'bad password' });
    throw new AppError('Invalid email or password', 401);
  }

  if (user.twoFactorEnabled) {
    const { verifyTotp } = await import('../services/twoFactor.service');
    if (!twoFactorCode) {
      res.json({ success: true, data: { requiresTwoFactor: true } });
      return;
    }
    const ok = user.twoFactorSecret ? await verifyTotp(user.twoFactorSecret, twoFactorCode) : false;
    if (!ok) {
      await logSecurityEvent({ type: 'two_factor_failed', userId: user._id, email, ip, userAgent });
      throw new AppError('Invalid two-factor code', 401);
    }
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date();
  await user.save();
  await logSecurityEvent({ type: 'login_success', userId: user._id, email, ip, userAgent });

  const memberships = await OrganizationMember.find({ userId: user._id, status: 'active' }).populate('organizationId');

  let activeOrgId = user.defaultOrganizationId ? String(user.defaultOrganizationId) : undefined;
  if (!activeOrgId && memberships.length > 0) {
    const firstOrg = memberships[0].organizationId as any;
    if (firstOrg?._id) activeOrgId = String(firstOrg._id);
  }

  const tokens = await issueTokenPair(user, req, activeOrgId);

  res.json({
    success: true,
    data: {
      user: publicUser(user),
      ...tokens,
      organizations: memberships.map((m) => m.organizationId),
    },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body as z.infer<typeof refreshSchema>;

  const rotated = await rotateRefreshToken({ token: refreshToken, userAgent: clientUa(req), ip: clientIp(req) });
  const user = await User.findById(rotated.userId);
  if (!user || !user.isActive) throw new AppError('Invalid or expired refresh token', 401);

  const accessToken = signAccessToken({ sub: String(user._id), role: user.role, tv: user.tokenVersion });
  res.json({ success: true, data: { accessToken, refreshToken: rotated.refreshToken } });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body as z.infer<typeof logoutSchema>;
  await revokeRefreshToken(refreshToken, 'logout');
  if (req.user) await logSecurityEvent({ type: 'logout', userId: req.user.id as never, ip: clientIp(req), userAgent: clientUa(req) });
  res.json({ success: true, message: 'Signed out.' });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found', 404);
  res.json({ success: true, data: publicUser(user) });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
  const user = await User.findOne({ email });

  // Always return 200 regardless of whether the email exists, to avoid user enumeration.
  if (user) {
    const code = await createOtp(user._id, 'password_reset');
    await sendOtpEmail(user.email, user.name, code, 'password_reset');
    await logSecurityEvent({ type: 'password_reset_requested', userId: user._id, email, ip: clientIp(req), userAgent: clientUa(req) });
  }
  res.json({ success: true, message: 'If an account exists for this email, a verification code has been sent.' });
});

export const verifyPasswordResetOtp = asyncHandler(async (req: Request, res: Response) => {
  const { email, code } = req.body as z.infer<typeof verifyOtpSchema>;
  const user = await User.findOne({ email });
  if (!user) throw new AppError('Invalid verification code.', 400);

  await verifyOtp(user._id, 'password_reset', code);

  // Re-issue a short-lived OTP as a one-time "reset ticket" the client resubmits to /reset-password,
  // so the code can't be replayed after this verify step.
  const ticket = await createOtp(user._id, 'password_reset');
  res.json({ success: true, data: { resetTicket: ticket } });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email, code, newPassword } = req.body as z.infer<typeof resetPasswordSchema>;
  const user = await User.findOne({ email });
  if (!user) throw new AppError('Invalid or expired verification code.', 400);

  await verifyOtp(user._id, 'password_reset', code);

  user.passwordHash = await hashPassword(newPassword);
  user.lastPasswordChangeAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  await user.save();
  await revokeAllUserTokens(user._id, 'password_changed');
  await logSecurityEvent({ type: 'password_reset_completed', userId: user._id, email, ip: clientIp(req), userAgent: clientUa(req) });

  res.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  const user = await User.findById(req.user!.id).select('+passwordHash');
  if (!user) throw new AppError('User not found', 404);

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) throw new AppError('Current password is incorrect', 401);

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw new AppError('New password must be different from the current password', 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.lastPasswordChangeAt = new Date();
  await user.save();
  await revokeAllUserTokens(user._id, 'password_changed');
  await logSecurityEvent({ type: 'password_changed', userId: user._id, ip: clientIp(req), userAgent: clientUa(req) });

  logger.info({ userId: String(user._id) }, 'Password changed — all sessions revoked');
  res.json({ success: true, message: 'Password changed successfully. Please sign in again on other devices.' });
});
