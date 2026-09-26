import { Request, Response } from 'express';
import { z } from 'zod';
import { User, hashPassword } from '../models/User';
import { OrganizationMember } from '../models/OrganizationMember';
import { ALL_ROLES, Role } from '../models/Permission';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';
import { strongPasswordSchema } from '../utils/passwordPolicy';
import { revokeAllUserTokens } from '../services/jwt.service';
import { assertQuotaAvailable } from '../services/entitlement.service';

export const createUserSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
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

function publicUser(u: any, memberRole?: string) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: memberRole || u.role,
    isActive: u.isActive,
    avatarUrl: u.avatarUrl,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const members = await OrganizationMember.find({ organizationId: orgId }).populate('userId');

  const usersList = members
    .map((m) => {
      const u = m.userId as any;
      if (!u) return null;
      return publicUser(u, m.role);
    })
    .filter(Boolean);

  res.json({ success: true, data: usersList, meta: { total: usersList.length } });
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const member = await OrganizationMember.findOne({ organizationId: orgId, userId: req.params.id }).populate('userId');
  if (!member || !member.userId) throw new AppError('User not found in organization', 404);

  res.json({ success: true, data: publicUser(member.userId, member.role) });
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  await assertQuotaAvailable(orgId, 'users');

  const body = req.body as z.infer<typeof createUserSchema>;
  let user = await User.findOne({ email: body.email });

  if (!user) {
    const passwordHash = await hashPassword(body.password);
    user = await User.create({
      name: body.name,
      email: body.email,
      phone: body.phone,
      passwordHash,
      role: body.role as Role,
      defaultOrganizationId: orgId,
      lastPasswordChangeAt: new Date(),
    });
  }

  const existingMember = await OrganizationMember.findOne({ organizationId: orgId, userId: user._id });
  if (existingMember && existingMember.status === 'active') {
    throw new AppError('User is already an active member of this organization', 400);
  }

  if (existingMember) {
    existingMember.status = 'active';
    existingMember.role = body.role as Role;
    await existingMember.save();
  } else {
    await OrganizationMember.create({
      organizationId: orgId,
      userId: user._id,
      role: body.role as Role,
      status: 'active',
    });
  }

  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'user.create', entityType: 'User', entityId: String(user._id) });

  res.status(201).json({ success: true, data: publicUser(user, body.role) });
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const member = await OrganizationMember.findOne({ organizationId: orgId, userId: req.params.id }).populate('userId');
  if (!member || !member.userId) throw new AppError('User not found in organization', 404);

  const body = req.body as z.infer<typeof updateUserSchema>;
  const user = member.userId as any;

  if (String(user._id) === req.user!.id) {
    if (body.name) user.name = body.name;
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl;
    await user.save();
  }

  if (body.role) {
    if (member.role === 'owner') {
      throw new AppError('Cannot change role of organization owner', 400);
    }
    member.role = body.role as Role;
    await member.save();
  }

  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'user.update', entityType: 'User', entityId: String(user._id) });

  res.json({ success: true, data: publicUser(user, member.role) });
});

export const setUserActive = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { isActive } = req.body as { isActive: boolean };
  const member = await OrganizationMember.findOne({ organizationId: orgId, userId: req.params.id }).populate('userId');
  if (!member || !member.userId) throw new AppError('User not found in organization', 404);
  if (String(member.userId._id) === req.user!.id) throw new AppError('You cannot deactivate your own account', 400);

  member.status = isActive ? 'active' : 'suspended';
  await member.save();

  if (!isActive) await revokeAllUserTokens(member.userId._id, 'admin_revoked');
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: isActive ? 'user.activate' : 'user.deactivate', entityType: 'User', entityId: String(member.userId._id) });

  res.json({ success: true, data: publicUser(member.userId, member.role) });
});

export const resetUserPassword = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const member = await OrganizationMember.findOne({ organizationId: orgId, userId: req.params.id }).populate('userId');
  if (!member || !member.userId) throw new AppError('User not found in organization', 404);

  const { newPassword } = req.body as z.infer<typeof resetUserPasswordSchema>;
  const user = member.userId as any;

  user.passwordHash = await hashPassword(newPassword);
  user.lastPasswordChangeAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  await user.save();

  await revokeAllUserTokens(user._id, 'admin_revoked');
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'user.reset_password', entityType: 'User', entityId: String(user._id) });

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
