import { Request, Response } from 'express';
import { Organization, SaaSPlan } from '../models/Organization';
import { User } from '../models/User';
import { Sale } from '../models/Sale';
import { Medicine } from '../models/Medicine';
import { OrganizationMember } from '../models/OrganizationMember';
import { AuditLog, writeAudit } from '../models/AuditLog';
import { PLANS } from '../config/plans';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

export const getPlatformStats = asyncHandler(async (_req: Request, res: Response) => {
  const [totalOrgs, activeOrgs, suspendedOrgs, totalUsers, totalMedicines, totalSales] = await Promise.all([
    Organization.countDocuments(),
    Organization.countDocuments({ isSuspended: false }),
    Organization.countDocuments({ isSuspended: true }),
    User.countDocuments(),
    Medicine.countDocuments(),
    Sale.countDocuments(),
  ]);

  const planBreakdownList = await Organization.aggregate([
    { $group: { _id: '$plan', count: { $sum: 1 } } },
  ]);

  const planCounts: Record<string, number> = { free: 0, starter: 0, professional: 0, business: 0, enterprise: 0 };
  let estimatedMrr = 0;

  for (const item of planBreakdownList) {
    const planKey = item._id as SaaSPlan;
    if (planCounts[planKey] !== undefined) {
      planCounts[planKey] = item.count;
      const planDef = PLANS[planKey];
      if (planDef) {
        estimatedMrr += item.count * planDef.monthlyPrice;
      }
    }
  }

  res.status(200).json({
    success: true,
    data: {
      totalOrganizations: totalOrgs,
      activeOrganizations: activeOrgs,
      suspendedOrganizations: suspendedOrgs,
      totalUsers,
      totalMedicines,
      totalSalesTransactions: totalSales,
      estimatedMrr,
      planBreakdown: planCounts,
    },
  });
});

export const listAllOrganizations = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;

  const search = req.query.search as string;
  const plan = req.query.plan as string;
  const status = req.query.status as string;

  const filter: any = {};
  if (search) {
    filter.$or = [{ name: { $regex: search, $options: 'i' } }, { slug: { $regex: search, $options: 'i' } }];
  }
  if (plan) filter.plan = plan;
  if (status === 'suspended') filter.isSuspended = true;
  if (status === 'active') filter.isSuspended = false;

  const [orgs, total] = await Promise.all([
    Organization.find(filter)
      .populate('ownerId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Organization.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: orgs,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

export const getOrganizationDetail = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;

  const org = await Organization.findById(id).populate('ownerId', 'name email phone');
  if (!org) throw new AppError('Organization not found', 404);

  const [members, medicinesCount, salesCount] = await Promise.all([
    OrganizationMember.find({ organizationId: org._id }).populate('userId', 'name email phone role avatarUrl'),
    Medicine.countDocuments({ organizationId: org._id }),
    Sale.countDocuments({ organizationId: org._id }),
  ]);

  res.status(200).json({
    success: true,
    data: {
      organization: org,
      members,
      stats: {
        medicinesCount,
        salesCount,
        membersCount: members.length,
      },
    },
  });
});

export const suspendOrganization = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { isSuspended, reason } = req.body;

  const org = await Organization.findById(id);
  if (!org) throw new AppError('Organization not found', 404);

  org.isSuspended = Boolean(isSuspended);
  if (isSuspended) {
    org.suspendedAt = new Date();
    org.suspendedReason = reason || 'Suspended by platform administrator';
  } else {
    org.suspendedAt = undefined;
    org.suspendedReason = undefined;
  }

  await org.save();

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: isSuspended ? 'org.suspend' : 'org.unsuspend',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { reason: org.suspendedReason },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: isSuspended ? `Organization ${org.name} suspended` : `Organization ${org.name} unsuspended`,
    data: org,
  });
});

export const updateOrganizationPlan = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { plan, billingCycle, subscriptionStatus } = req.body;

  const org = await Organization.findById(id);
  if (!org) throw new AppError('Organization not found', 404);

  if (plan && PLANS[plan as SaaSPlan]) org.plan = plan as SaaSPlan;
  if (billingCycle) org.billingCycle = billingCycle;
  if (subscriptionStatus) org.subscriptionStatus = subscriptionStatus;

  await org.save();

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: 'org.admin_plan_update',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { plan, billingCycle, subscriptionStatus },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Organization plan updated by super admin',
    data: org,
  });
});

export const listAllUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
  const skip = (page - 1) * limit;

  const search = req.query.search as string;
  const filter: any = {};
  if (search) {
    filter.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

export const setSuperAdmin = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { isSuperAdmin } = req.body;

  const targetUser = await User.findById(userId);
  if (!targetUser) throw new AppError('User not found', 404);

  targetUser.isSuperAdmin = Boolean(isSuperAdmin);
  await targetUser.save();

  res.status(200).json({
    success: true,
    message: `Super admin status updated for ${targetUser.email}`,
    data: {
      id: targetUser._id,
      email: targetUser.email,
      isSuperAdmin: targetUser.isSuperAdmin,
    },
  });
});

export const getPlatformAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    AuditLog.find()
      .populate('organizationId', 'name')
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    data: logs,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});
