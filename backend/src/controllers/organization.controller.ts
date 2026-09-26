import { Request, Response } from 'express';
import crypto from 'crypto';
import { Organization } from '../models/Organization';
import { OrganizationMember } from '../models/OrganizationMember';
import { Invitation } from '../models/Invitation';
import { User } from '../models/User';
import { PharmacySettings } from '../models/Settings';
import { writeAudit } from '../models/AuditLog';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { signAccessToken } from '../services/jwt.service';
import { assertQuotaAvailable } from '../services/entitlement.service';
import { Role } from '../models/Permission';

export const getMyOrganizations = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError('Not authenticated', 401);

  const memberships = await OrganizationMember.find({ userId, status: 'active' }).populate('organizationId');

  const orgs = memberships
    .map((m) => {
      const org = m.organizationId as any;
      if (!org) return null;
      return {
        _id: org._id,
        name: org.name,
        slug: org.slug,
        plan: org.plan,
        subscriptionStatus: org.subscriptionStatus,
        logoUrl: org.logoUrl,
        role: m.role,
        joinedAt: m.joinedAt,
      };
    })
    .filter(Boolean);

  res.status(200).json({
    success: true,
    data: orgs,
  });
});

export const switchOrganization = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { organizationId } = req.body;
  if (!userId) throw new AppError('Not authenticated', 401);
  if (!organizationId) throw new AppError('Organization ID is required', 400);

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const member = await OrganizationMember.findOne({
    organizationId,
    userId,
    status: 'active',
  });

  if (!member && !user.isSuperAdmin) {
    throw new AppError('Access denied: You are not an active member of this organization', 403);
  }

  const org = await Organization.findById(organizationId);
  if (!org) throw new AppError('Organization not found', 404);

  user.defaultOrganizationId = org._id;
  await user.save();

  const token = signAccessToken({
    sub: user._id.toString(),
    role: member ? member.role : user.role,
    tv: user.tokenVersion,
    orgId: org._id.toString(),
  });

  res.status(200).json({
    success: true,
    message: `Switched to organization ${org.name}`,
    data: {
      organization: org,
      role: member ? member.role : 'admin',
      accessToken: token,
    },
  });
});

export const getCurrentOrganization = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  const settings = await PharmacySettings.findOne({ organizationId: org._id });

  res.status(200).json({
    success: true,
    data: {
      organization: org,
      settings: settings || org.settings,
      role: req.user?.role,
    },
  });
});

export const updateCurrentOrganization = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  const { name, logoUrl, settings } = req.body;

  if (name && typeof name === 'string') {
    org.name = name.trim();
  }
  if (logoUrl !== undefined) {
    org.logoUrl = logoUrl;
  }
  if (settings && typeof settings === 'object') {
    org.settings = { ...org.settings, ...settings };
  }

  await org.save();

  if (settings) {
    await PharmacySettings.findOneAndUpdate(
      { organizationId: org._id },
      {
        pharmacyName: org.name,
        currency: org.settings.currency,
        taxPercent: org.settings.taxRate,
        receiptFooterNote: org.settings.receiptFooter,
        lowStockDefaultThreshold: org.settings.lowStockThreshold,
        expiryWarningDays: org.settings.expiryWarningDays,
        allowNegativeStock: org.settings.allowNegativeStock,
      },
      { upsert: true },
    );
  }

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: 'org.update',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: req.body,
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Organization updated successfully',
    data: org,
  });
});

export const listMembers = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const members = await OrganizationMember.find({ organizationId: orgId }).populate('userId', 'name email phone avatarUrl lastLoginAt');

  res.status(200).json({
    success: true,
    data: members,
  });
});

export const inviteMember = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  const userId = req.user?.id;
  if (!orgId || !userId) throw new AppError('Organization context required', 400);

  const { email, role } = req.body;
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    throw new AppError('Valid email address is required', 400);
  }

  const validRole: Role = ['admin', 'manager', 'pharmacist', 'cashier'].includes(role) ? role : 'cashier';

  // Check quota limit for team members
  await assertQuotaAvailable(orgId, 'users');

  const normalizedEmail = email.toLowerCase().trim();

  // Check if already a member
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    const existingMember = await OrganizationMember.findOne({ organizationId: orgId, userId: existingUser._id });
    if (existingMember && existingMember.status === 'active') {
      throw new AppError('User is already an active member of this organization', 400);
    }
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000); // 7 days

  let invite = await Invitation.findOne({ organizationId: orgId, email: normalizedEmail, status: 'pending' });
  if (invite) {
    invite.role = validRole;
    invite.token = token;
    invite.expiresAt = expiresAt;
    invite.invitedBy = userId as any;
    await invite.save();
  } else {
    invite = await Invitation.create({
      organizationId: orgId,
      email: normalizedEmail,
      role: validRole,
      token,
      invitedBy: userId,
      expiresAt,
      status: 'pending',
    });
  }

  await writeAudit({
    organizationId: orgId,
    userId: userId as any,
    action: 'org.invite_create',
    entityType: 'Invitation',
    entityId: invite._id.toString(),
    details: { email: normalizedEmail, role: validRole },
    ip: req.ip,
  });

  res.status(201).json({
    success: true,
    message: `Invitation sent to ${normalizedEmail}`,
    data: invite,
  });
});

export const listInvitations = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const invitations = await Invitation.find({ organizationId: orgId, status: 'pending' }).populate('invitedBy', 'name email');

  res.status(200).json({
    success: true,
    data: invitations,
  });
});

export const revokeInvitation = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  const { id } = req.params;
  if (!orgId) throw new AppError('Organization context required', 400);

  const invite = await Invitation.findOne({ _id: id, organizationId: orgId });
  if (!invite) throw new AppError('Invitation not found', 404);

  invite.status = 'declined';
  await invite.save();

  res.status(200).json({
    success: true,
    message: 'Invitation revoked',
  });
});

export const updateMemberRole = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  const { memberId } = req.params;
  const { role } = req.body;
  if (!orgId) throw new AppError('Organization context required', 400);

  const member = await OrganizationMember.findOne({ _id: memberId, organizationId: orgId });
  if (!member) throw new AppError('Member not found', 404);

  if (member.role === 'owner') {
    throw new AppError('Cannot change the role of the organization owner. Use transfer ownership instead.', 400);
  }

  const validRole: Role = ['admin', 'manager', 'pharmacist', 'cashier'].includes(role) ? role : member.role;
  member.role = validRole;
  await member.save();

  res.status(200).json({
    success: true,
    message: 'Member role updated',
    data: member,
  });
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  const { memberId } = req.params;
  if (!orgId) throw new AppError('Organization context required', 400);

  const member = await OrganizationMember.findOne({ _id: memberId, organizationId: orgId });
  if (!member) throw new AppError('Member not found', 404);

  if (member.role === 'owner') {
    throw new AppError('Cannot remove the organization owner', 400);
  }

  member.status = 'suspended';
  await member.save();

  res.status(200).json({
    success: true,
    message: 'Member removed from organization',
  });
});

export const transferOwnership = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  const currentUserId = req.user?.id;
  const { newOwnerMemberId } = req.body;
  if (!org || !currentUserId) throw new AppError('Organization context required', 400);

  if (org.ownerId.toString() !== currentUserId && !req.user?.isSuperAdmin) {
    throw new AppError('Only the organization owner can transfer ownership', 403);
  }

  const targetMember = await OrganizationMember.findOne({
    _id: newOwnerMemberId,
    organizationId: org._id,
    status: 'active',
  });

  if (!targetMember) throw new AppError('Target user is not an active member of this organization', 404);

  const oldOwnerMember = await OrganizationMember.findOne({
    organizationId: org._id,
    userId: org.ownerId,
  });

  org.ownerId = targetMember.userId;
  await org.save();

  targetMember.role = 'owner';
  await targetMember.save();

  if (oldOwnerMember) {
    oldOwnerMember.role = 'admin';
    await oldOwnerMember.save();
  }

  await writeAudit({
    organizationId: org._id,
    userId: currentUserId as any,
    action: 'org.transfer_ownership',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { newOwnerUserId: targetMember.userId },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Organization ownership transferred successfully',
    data: org,
  });
});
