import { apiRequest } from './client';

export type SaaSPlan = 'free' | 'starter' | 'professional' | 'business' | 'enterprise';
export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired' | 'grace_period';

export interface PlanLimits {
  maxUsers: number;
  maxMedicines: number;
  maxSalesMonthly: number;
  maxBranches: number;
  storageMb: number;
}

export interface PlanFeatures {
  advancedReports: boolean;
  auditLogs: boolean;
  csvExport: boolean;
  bulkImport: boolean;
  apiAccess: boolean;
  multiBranch: boolean;
  prioritySupport: boolean;
  customBranding: boolean;
}

export interface PlanDefinition {
  id: SaaSPlan;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  limits: PlanLimits;
  features: PlanFeatures;
}

export interface EntitlementsInfo {
  plan: SaaSPlan;
  planName: string;
  subscriptionStatus: SubscriptionStatus;
  features: PlanFeatures;
  limits: PlanLimits;
  usage: {
    users: { current: number; limit: number; percentage: number };
    medicines: { current: number; limit: number; percentage: number };
    salesMonthly: { current: number; limit: number; percentage: number };
  };
}

export interface SubscriptionInfo {
  organizationId: string;
  organizationName: string;
  plan: SaaSPlan;
  billingCycle: BillingCycle;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd: boolean;
  entitlements: EntitlementsInfo;
}

export const listPlans = () => apiRequest<PlanDefinition[]>('/billing/plans', { skipAuth: true });

export const getSubscription = () => apiRequest<SubscriptionInfo>('/billing/subscription');

export const changePlan = (plan: SaaSPlan, billingCycle: BillingCycle = 'monthly') =>
  apiRequest<{ plan: SaaSPlan; billingCycle: BillingCycle; subscriptionStatus: SubscriptionStatus; entitlements: EntitlementsInfo }>(
    '/billing/subscribe',
    {
      method: 'POST',
      body: { plan, billingCycle },
    },
  );

export const cancelSubscription = () =>
  apiRequest<{ cancelAtPeriodEnd: boolean; currentPeriodEnd?: string }>('/billing/cancel', {
    method: 'POST',
  });

export const reactivateSubscription = () =>
  apiRequest<{ cancelAtPeriodEnd: boolean }>('/billing/reactivate', {
    method: 'POST',
  });
