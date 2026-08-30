import { Request, Response } from 'express';
import { z } from 'zod';
import { User, hashPassword } from '../models/User';
import { ALL_ROLES } from '../models/Permission';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';
import { strongPasswordSchema } from '../utils/passwordPolicy';
import { revokeAllUserTokens } from '../services/jwt.service';

export const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(7).max(20).optional(),
  password: strongPasswordSchema,
  role: z.enum(ALL_ROLES as [string, ...string[]]),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().min(7).max(20).optional(),
  role: z.enum(ALL_ROLES as [string, ...string[]]).optional(),
  avatarUrl: z.string().url().optional(),
});

export const resetUserPasswordSchema = z.object({ newPassword: strongPasswordSchema });

export const updateMeSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().min(7).max(20).optional(),
});

function publicUser(u: { _id: unknown; name: string; email: string; phone?: string; role: string; isActive: boolean; avatarUrl?: string; lastLoginAt?: Date; createdAt?: Date }) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    isActive: u.isActive,
    avatarUrl: u.avatarUrl,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { role, isActive, q, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }];

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    User.countDocuments(filter),
  ]);

  res.json({ success: true, data: users.map(publicUser), meta: { page: pageNum, limit: limitNum, total } });
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  res.json({ success: true, data: publicUser(user) });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createUserSchema>;
  const existing = await User.findOne({ email: body.email });
  if (existing) throw new AppError('An account with this email already exists', 409);

  const passwordHash = await hashPassword(body.password);
  const user = await User.create({ ...body, passwordHash, lastPasswordChangeAt: new Date() });
  await writeAudit({ userId: req.user!.id as any, action: 'user.create', entityType: 'User', entityId: String(user._id) });

  res.status(201).json({ success: true, data: publicUser(user) });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);

  Object.assign(user, req.body as z.infer<typeof updateUserSchema>);
  await user.save();
  await writeAudit({ userId: req.user!.id as any, action: 'user.update', entityType: 'User', entityId: String(user._id) });

  res.json({ success: true, data: publicUser(user) });
});

export const setUserActive = asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = req.body as { isActive: boolean };
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === req.user!.id) throw new AppError('You cannot deactivate your own account', 400);

  user.isActive = isActive;
  await user.save();
  if (!isActive) await revokeAllUserTokens(user._id, 'admin_revoked');
  await writeAudit({ userId: req.user!.id as any, action: isActive ? 'user.activate' : 'user.deactivate', entityType: 'User', entityId: String(user._id) });

  res.json({ success: true, data: publicUser(user) });
});

export const resetUserPassword = asyncHandler(async (req: Request, res: Response) => {
  const { newPassword } = req.body as z.infer<typeof resetUserPasswordSchema>;
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);

  user.passwordHash = await hashPassword(newPassword);
  user.lastPasswordChangeAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  await user.save();
  await revokeAllUserTokens(user._id, 'admin_revoked');
  await writeAudit({ userId: req.user!.id as any, action: 'user.reset_password', entityType: 'User', entityId: String(user._id) });

  res.json({ success: true, message: 'Password reset successfully.' });
});

/** Self-service profile update — any authenticated user, no `users.manage` permission required. */
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found', 404);

  Object.assign(user, req.body as z.infer<typeof updateMeSchema>);
  await user.save();

  res.json({ success: true, data: publicUser(user) });
});
