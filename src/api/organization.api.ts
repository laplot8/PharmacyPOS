import { apiRequest } from './client';
import { SaaSPlan, BillingCycle, SubscriptionStatus } from './billing.api';

export interface OrganizationInfo {
  _id: string;
  name: string;
  slug: string;
  plan: SaaSPlan;
  subscriptionStatus: SubscriptionStatus;
  logoUrl?: string;
  role: string;
  joinedAt?: string;
  settings?: {
    currency: string;
    taxRate: number;
    receiptFooter?: string;
    lowStockThreshold: number;
    expiryWarningDays: number;
    allowNegativeStock: boolean;
  };
}

export interface OrganizationMemberInfo {
  _id: string;
  organizationId: string;
  userId: {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    avatarUrl?: string;
    lastLoginAt?: string;
  };
  role: string;
  status: string;
  joinedAt: string;
}

export interface InvitationInfo {
  _id: string;
  organizationId: string;
  email: string;
  role: string;
  status: string;
  invitedBy?: {
    name: string;
    email: string;
  };
  expiresAt: string;
  createdAt: string;
}

export const getMyOrganizations = () => apiRequest<OrganizationInfo[]>('/organizations/my-orgs');

export const switchOrganization = (organizationId: string) =>
  apiRequest<{ organization: OrganizationInfo; role: string; accessToken: string }>('/organizations/switch', {
    method: 'POST',
    body: { organizationId },
  });

export const getCurrentOrganization = () =>
  apiRequest<{ organization: OrganizationInfo; settings: any; role: string }>('/organizations/current');

export const updateCurrentOrganization = (data: { name?: string; logoUrl?: string; settings?: any }) =>
  apiRequest<OrganizationInfo>('/organizations/current', {
    method: 'PUT',
    body: data,
  });

export const listMembers = () => apiRequest<OrganizationMemberInfo[]>('/organizations/members');

export const inviteMember = (data: { email: string; role: string }) =>
  apiRequest<InvitationInfo>('/organizations/invitations', {
    method: 'POST',
    body: data,
  });

export const listInvitations = () => apiRequest<InvitationInfo[]>('/organizations/invitations');

export const revokeInvitation = (invitationId: string) =>
  apiRequest<{ message: string }>(`/organizations/invitations/${invitationId}`, {
    method: 'DELETE',
  });

export const updateMemberRole = (memberId: string, role: string) =>
  apiRequest<OrganizationMemberInfo>(`/organizations/members/${memberId}/role`, {
    method: 'PUT',
    body: { role },
  });

export const removeMember = (memberId: string) =>
  apiRequest<{ message: string }>(`/organizations/members/${memberId}`, {
    method: 'DELETE',
  });

export const transferOwnership = (newOwnerMemberId: string) =>
  apiRequest<OrganizationInfo>('/organizations/transfer-ownership', {
    method: 'POST',
    body: { newOwnerMemberId },
  });
