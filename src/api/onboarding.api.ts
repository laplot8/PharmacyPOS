import { apiRequest } from './client';
import { OrganizationInfo } from './organization.api';

export interface OnboardingStatusInfo {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    defaultOrganizationId?: string;
  };
  organizationsCount: number;
  organizations: OrganizationInfo[];
  pendingInvitations: any[];
  completed: boolean;
}

export const createOrganization = (data: { name: string; currency?: string; taxRate?: number; plan?: string }) =>
  apiRequest<{ organization: OrganizationInfo; member: any; accessToken: string }>('/onboarding/create-org', {
    method: 'POST',
    body: data,
  });

export const acceptInvitation = (token: string) =>
  apiRequest<{ organization: OrganizationInfo; member: any; accessToken: string }>('/onboarding/accept-invite', {
    method: 'POST',
    body: { token },
  });

export const getOnboardingStatus = () => apiRequest<OnboardingStatusInfo>('/onboarding/status');
