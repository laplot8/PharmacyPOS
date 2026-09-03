import { apiRequest } from './client';

export interface PlatformStatsInfo {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  totalMedicines: number;
  totalSalesTransactions: number;
  estimatedMrr: number;
  planBreakdown: Record<string, number>;
}

export const getPlatformStats = () => apiRequest<PlatformStatsInfo>('/admin/stats');

export const listAllOrganizations = (query?: { page?: number; limit?: number; search?: string; plan?: string; status?: string }) =>
  apiRequest<any[]>('/admin/organizations', { query });

export const suspendOrganization = (id: string, isSuspended: boolean, reason?: string) =>
  apiRequest<any>(`/admin/organizations/${id}/suspend`, {
    method: 'POST',
    body: { isSuspended, reason },
  });

export const updateOrganizationPlan = (id: string, plan: string, billingCycle = 'monthly') =>
  apiRequest<any>(`/admin/organizations/${id}/plan`, {
    method: 'PUT',
    body: { plan, billingCycle, subscriptionStatus: 'active' },
  });

export const listAllUsers = (query?: { page?: number; limit?: number; search?: string }) =>
  apiRequest<any[]>('/admin/users', { query });

export const setSuperAdminStatus = (userId: string, isSuperAdmin: boolean) =>
  apiRequest<any>(`/admin/users/${userId}/superadmin`, {
    method: 'POST',
    body: { isSuperAdmin },
  });

export const getPlatformAuditLogs = (query?: { page?: number; limit?: number }) =>
  apiRequest<any[]>('/admin/audit-logs', { query });
