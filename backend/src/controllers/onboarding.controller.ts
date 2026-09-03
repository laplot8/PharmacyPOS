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
import { SaaSPlan } from '../models/Organization';

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

export const createOrganization = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError('Not authenticated', 401);

  const { name, currency, taxRate, plan } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new AppError('Organization name is required', 400);
  }

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const slug = slugify(name);
  const selectedPlan: SaaSPlan = ['free', 'starter', 'professional', 'business', 'enterprise'].includes(plan)
    ? plan
    : 'free';

  const org = await Organization.create({
    name: name.trim(),
    slug,
    ownerId: user._id,
    plan: selectedPlan,
    subscriptionStatus: 'active',
    settings: {
      currency: currency || 'USD',
      taxRate: typeof taxRate === 'number' ? taxRate : 0,
      receiptFooter: 'Thank you for your business!',
      lowStockThreshold: 10,
      expiryWarningDays: 90,
      allowNegativeStock: false,
    },
  });

  const member = await OrganizationMember.create({
    organizationId: org._id,
    userId: user._id,
    role: 'owner',
    status: 'active',
  });

  user.defaultOrganizationId = org._id;
  if (user.role === 'cashier') user.role = 'owner';
  await user.save();

  // Create default PharmacySettings for the org
  await PharmacySettings.create({
    organizationId: org._id,
    pharmacyName: org.name,
    currency: org.settings.currency,
    taxPercent: org.settings.taxRate,
  });

  await writeAudit({
    organizationId: org._id,
    userId: user._id,
    userName: user.name,
    action: 'org.create',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { name: org.name, plan: org.plan },
    ip: req.ip,
  });

  // Issue fresh access token carrying the new active orgId
  const token = signAccessToken({
    sub: user._id.toString(),
    role: member.role,
    tv: user.tokenVersion,
    orgId: org._id.toString(),
  });

  res.status(201).json({
    success: true,
    message: 'Organization created successfully',
    data: {
      organization: org,
      member,
      accessToken: token,
    },
  });
});

export const acceptInvitation = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError('Not authenticated', 401);

  const { token } = req.body;
  if (!token || typeof token !== 'string') {
    throw new AppError('Invitation token is required', 400);
  }

  const invite = await Invitation.findOne({ token, status: 'pending' });
  if (!invite) throw new AppError('Invalid or expired invitation token', 404);

  if (invite.expiresAt.getTime() < Date.now()) {
    invite.status = 'expired';
    await invite.save();
    throw new AppError('Invitation has expired', 400);
  }

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError('This invitation was sent to a different email address', 403);
  }

  const org = await Organization.findById(invite.organizationId);
  if (!org) throw new AppError('Organization no longer exists', 404);

  let member = await OrganizationMember.findOne({
    organizationId: org._id,
    userId: user._id,
  });

  if (member) {
    member.status = 'active';
    member.role = invite.role;
    await member.save();
  } else {
    member = await OrganizationMember.create({
      organizationId: org._id,
      userId: user._id,
      role: invite.role,
      status: 'active',
    });
  }

  invite.status = 'accepted';
  await invite.save();

  if (!user.defaultOrganizationId) {
    user.defaultOrganizationId = org._id;
    user.role = invite.role;
    await user.save();
  }

  await writeAudit({
    organizationId: org._id,
    userId: user._id,
    userName: user.name,
    action: 'org.invite_accept',
    entityType: 'OrganizationMember',
    entityId: member._id.toString(),
    details: { role: invite.role, email: invite.email },
    ip: req.ip,
  });

  const accessToken = signAccessToken({
    sub: user._id.toString(),
    role: member.role,
    tv: user.tokenVersion,
    orgId: org._id.toString(),
  });

  res.status(200).json({
    success: true,
    message: `Successfully joined ${org.name}`,
    data: {
      organization: org,
      member,
      accessToken,
    },
  });
});

export const getOnboardingStatus = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new AppError('Not authenticated', 401);

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);

  const members = await OrganizationMember.find({ userId: user._id, status: 'active' }).populate('organizationId');
  const pendingInvites = await Invitation.find({ email: user.email.toLowerCase(), status: 'pending' }).populate(
    'organizationId',
  );

  res.status(200).json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        defaultOrganizationId: user.defaultOrganizationId,
      },
      organizationsCount: members.length,
      organizations: members.map((m) => m.organizationId),
      pendingInvitations: pendingInvites,
      completed: members.length > 0,
    },
  });
});
