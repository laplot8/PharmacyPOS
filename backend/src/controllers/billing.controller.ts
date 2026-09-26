import { Request, Response } from 'express';
import { Organization, SaaSPlan, BillingCycle } from '../models/Organization';
import { PLANS } from '../config/plans';
import { getOrgEntitlements } from '../services/entitlement.service';
import { writeAudit } from '../models/AuditLog';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { logger } from '../config/logger';

export const listPlans = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: Object.values(PLANS),
  });
});

export const getSubscription = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  const entitlements = await getOrgEntitlements(org._id);

  res.status(200).json({
    success: true,
    data: {
      organizationId: org._id,
      organizationName: org.name,
      plan: org.plan,
      billingCycle: org.billingCycle,
      subscriptionStatus: org.subscriptionStatus,
      trialEndsAt: org.trialEndsAt,
      currentPeriodStart: org.currentPeriodStart,
      currentPeriodEnd: org.currentPeriodEnd,
      cancelAtPeriodEnd: org.cancelAtPeriodEnd,
      entitlements,
    },
  });
});

export const changePlan = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  const { plan, billingCycle } = req.body;
  if (!plan || !PLANS[plan as SaaSPlan]) {
    throw new AppError('Invalid subscription plan selected', 400);
  }

  const validCycle: BillingCycle = billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const targetPlan = plan as SaaSPlan;

  const oldPlan = org.plan;
  org.plan = targetPlan;
  org.billingCycle = validCycle;
  org.subscriptionStatus = 'active';

  const now = new Date();
  const nextPeriod = new Date(now);
  if (validCycle === 'yearly') {
    nextPeriod.setFullYear(now.getFullYear() + 1);
  } else {
    nextPeriod.setMonth(now.getMonth() + 1);
  }

  org.currentPeriodStart = now;
  org.currentPeriodEnd = nextPeriod;
  org.cancelAtPeriodEnd = false;

  await org.save();

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: 'subscription.change',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { oldPlan, newPlan: targetPlan, billingCycle: validCycle },
    ip: req.ip,
  });

  const entitlements = await getOrgEntitlements(org._id);

  res.status(200).json({
    success: true,
    message: `Subscription plan updated to ${PLANS[targetPlan].name}`,
    data: {
      plan: org.plan,
      billingCycle: org.billingCycle,
      subscriptionStatus: org.subscriptionStatus,
      currentPeriodEnd: org.currentPeriodEnd,
      entitlements,
    },
  });
});

export const cancelSubscription = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  if (org.plan === 'free') {
    throw new AppError('Free plan cannot be cancelled', 400);
  }

  org.cancelAtPeriodEnd = true;
  await org.save();

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: 'subscription.cancel_requested',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { plan: org.plan, periodEnd: org.currentPeriodEnd },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Subscription set to cancel at end of current period',
    data: {
      cancelAtPeriodEnd: true,
      currentPeriodEnd: org.currentPeriodEnd,
    },
  });
});

export const reactivateSubscription = asyncHandler(async (req: Request, res: Response) => {
  const org = req.organization;
  if (!org) throw new AppError('Organization context required', 400);

  org.cancelAtPeriodEnd = false;
  await org.save();

  await writeAudit({
    organizationId: org._id,
    userId: req.user?.id as any,
    action: 'subscription.reactivated',
    entityType: 'Organization',
    entityId: org._id.toString(),
    details: { plan: org.plan },
    ip: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Subscription reactivated successfully',
    data: {
      cancelAtPeriodEnd: false,
    },
  });
});

export const handleBillingWebhook = asyncHandler(async (req: Request, res: Response) => {
  const event = req.body;

  logger.info({ eventType: event.type }, 'Billing webhook event received');

  if (event.type === 'invoice.paid') {
    const customerId = event.data?.object?.customer;
    if (customerId) {
      await Organization.updateOne(
        { stripeCustomerId: customerId },
        { subscriptionStatus: 'active', cancelAtPeriodEnd: false },
      );
    }
  } else if (event.type === 'invoice.payment_failed') {
    const customerId = event.data?.object?.customer;
    if (customerId) {
      await Organization.updateOne({ stripeCustomerId: customerId }, { subscriptionStatus: 'past_due' });
    }
  } else if (event.type === 'customer.subscription.deleted') {
    const customerId = event.data?.object?.customer;
    if (customerId) {
      await Organization.updateOne({ stripeCustomerId: customerId }, { subscriptionStatus: 'canceled', plan: 'free' });
    }
  }

  res.status(200).json({ received: true });
});
