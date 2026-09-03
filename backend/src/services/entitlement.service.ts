import { Types } from 'mongoose';
import { Organization } from '../models/Organization';
import { OrganizationMember } from '../models/OrganizationMember';
import { Medicine } from '../models/Medicine';
import { Sale } from '../models/Sale';
import { PLANS, PlanFeatures, PlanLimits } from '../config/plans';
import { AppError } from '../utils/AppError';

export interface UsageSummary {
  users: { current: number; limit: number; percentage: number };
  medicines: { current: number; limit: number; percentage: number };
  salesMonthly: { current: number; limit: number; percentage: number };
}

export interface EntitlementsResult {
  plan: string;
  planName: string;
  subscriptionStatus: string;
  features: PlanFeatures;
  limits: PlanLimits;
  usage: UsageSummary;
}

export async function getOrgEntitlements(organizationId: string | Types.ObjectId): Promise<EntitlementsResult> {
  const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
  const org = await Organization.findById(orgId);
  if (!org) {
    throw new AppError('Organization not found', 404);
  }

  const planDef = PLANS[org.plan] || PLANS.free;

  // Calculate current usage
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [usersCount, medicinesCount, salesCount] = await Promise.all([
    OrganizationMember.countDocuments({ organizationId: orgId, status: 'active' }),
    Medicine.countDocuments({ organizationId: orgId }),
    Sale.countDocuments({ organizationId: orgId, createdAt: { $gte: startOfMonth } }),
  ]);

  const calcPercentage = (current: number, limit: number) => {
    if (limit === -1 || limit === 0) return 0;
    return Math.min(100, Math.round((current / limit) * 100));
  };

  return {
    plan: org.plan,
    planName: planDef.name,
    subscriptionStatus: org.subscriptionStatus,
    features: planDef.features,
    limits: planDef.limits,
    usage: {
      users: {
        current: usersCount,
        limit: planDef.limits.maxUsers,
        percentage: calcPercentage(usersCount, planDef.limits.maxUsers),
      },
      medicines: {
        current: medicinesCount,
        limit: planDef.limits.maxMedicines,
        percentage: calcPercentage(medicinesCount, planDef.limits.maxMedicines),
      },
      salesMonthly: {
        current: salesCount,
        limit: planDef.limits.maxSalesMonthly,
        percentage: calcPercentage(salesCount, planDef.limits.maxSalesMonthly),
      },
    },
  };
}

export async function assertFeatureAccess(
  organizationId: string | Types.ObjectId,
  feature: keyof PlanFeatures,
): Promise<void> {
  const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
  const org = await Organization.findById(orgId);
  if (!org) throw new AppError('Organization not found', 404);

  const planDef = PLANS[org.plan] || PLANS.free;
  if (!planDef.features[feature]) {
    throw new AppError(
      `Feature '${feature}' is not included in your current subscription plan (${planDef.name}). Please upgrade to access this feature.`,
      402,
    );
  }
}

export async function assertQuotaAvailable(
  organizationId: string | Types.ObjectId,
  resource: 'users' | 'medicines' | 'sales_monthly',
  additionalQuantity = 1,
): Promise<void> {
  const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
  const org = await Organization.findById(orgId);
  if (!org) throw new AppError('Organization not found', 404);

  const planDef = PLANS[org.plan] || PLANS.free;
  let current = 0;
  let limit = 0;
  let resourceName = '';

  if (resource === 'users') {
    limit = planDef.limits.maxUsers;
    resourceName = 'Team Users';
    if (limit !== -1) {
      current = await OrganizationMember.countDocuments({ organizationId: orgId, status: 'active' });
    }
  } else if (resource === 'medicines') {
    limit = planDef.limits.maxMedicines;
    resourceName = 'Medicines';
    if (limit !== -1) {
      current = await Medicine.countDocuments({ organizationId: orgId });
    }
  } else if (resource === 'sales_monthly') {
    limit = planDef.limits.maxSalesMonthly;
    resourceName = 'Monthly Transactions';
    if (limit !== -1) {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      current = await Sale.countDocuments({ organizationId: orgId, createdAt: { $gte: startOfMonth } });
    }
  }

  if (limit !== -1 && current + additionalQuantity > limit) {
    throw new AppError(
      `Plan quota exceeded: ${resourceName} limit of ${limit} reached for plan '${planDef.name}' (current: ${current}). Please upgrade your plan to add more.`,
      402,
    );
  }
}
