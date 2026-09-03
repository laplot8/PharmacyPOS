import { SaaSPlan } from '../models/Organization';

export interface PlanLimits {
  maxUsers: number; // -1 = unlimited
  maxMedicines: number; // -1 = unlimited
  maxSalesMonthly: number; // -1 = unlimited
  maxBranches: number; // -1 = unlimited
  storageMb: number; // -1 = unlimited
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
  monthlyPrice: number; // in USD
  yearlyPrice: number; // in USD (annual billing with discount)
  limits: PlanLimits;
  features: PlanFeatures;
}

export const PLANS: Record<SaaSPlan, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free Plan',
    description: 'Perfect for small independent single-counter pharmacies',
    monthlyPrice: 0,
    yearlyPrice: 0,
    limits: {
      maxUsers: 2,
      maxMedicines: 100,
      maxSalesMonthly: 150,
      maxBranches: 1,
      storageMb: 100,
    },
    features: {
      advancedReports: false,
      auditLogs: false,
      csvExport: true,
      bulkImport: false,
      apiAccess: false,
      multiBranch: false,
      prioritySupport: false,
      customBranding: false,
    },
  },
  starter: {
    id: 'starter',
    name: 'Starter Plan',
    description: 'For growing retail pharmacies with expanded inventory needs',
    monthlyPrice: 29,
    yearlyPrice: 290,
    limits: {
      maxUsers: 5,
      maxMedicines: 1500,
      maxSalesMonthly: 2500,
      maxBranches: 1,
      storageMb: 1000,
    },
    features: {
      advancedReports: true,
      auditLogs: true,
      csvExport: true,
      bulkImport: true,
      apiAccess: false,
      multiBranch: false,
      prioritySupport: false,
      customBranding: false,
    },
  },
  professional: {
    id: 'professional',
    name: 'Professional Plan',
    description: 'For multi-staff pharmacies needing full audit capabilities & high limits',
    monthlyPrice: 79,
    yearlyPrice: 790,
    limits: {
      maxUsers: 15,
      maxMedicines: 10000,
      maxSalesMonthly: 15000,
      maxBranches: 3,
      storageMb: 5000,
    },
    features: {
      advancedReports: true,
      auditLogs: true,
      csvExport: true,
      bulkImport: true,
      apiAccess: true,
      multiBranch: true,
      prioritySupport: true,
      customBranding: true,
    },
  },
  business: {
    id: 'business',
    name: 'Business Plan',
    description: 'For pharmacy chains & high-volume retail operations',
    monthlyPrice: 199,
    yearlyPrice: 1990,
    limits: {
      maxUsers: -1, // unlimited
      maxMedicines: -1, // unlimited
      maxSalesMonthly: -1, // unlimited
      maxBranches: 10,
      storageMb: 25000,
    },
    features: {
      advancedReports: true,
      auditLogs: true,
      csvExport: true,
      bulkImport: true,
      apiAccess: true,
      multiBranch: true,
      prioritySupport: true,
      customBranding: true,
    },
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise Plan',
    description: 'Custom SLA, dedicated infrastructure & unlimited capabilities',
    monthlyPrice: 499,
    yearlyPrice: 4990,
    limits: {
      maxUsers: -1,
      maxMedicines: -1,
      maxSalesMonthly: -1,
      maxBranches: -1,
      storageMb: -1,
    },
    features: {
      advancedReports: true,
      auditLogs: true,
      csvExport: true,
      bulkImport: true,
      apiAccess: true,
      multiBranch: true,
      prioritySupport: true,
      customBranding: true,
    },
  },
};
