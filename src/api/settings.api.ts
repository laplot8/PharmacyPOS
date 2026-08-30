import { apiRequest } from './client';
import { BackendPharmacySettings, toPharmacyInfo } from './adapters';
import { PharmacyInfo } from '../types';

export interface PharmacySettingsFull extends BackendPharmacySettings {
  currency: string;
  currencySymbol: string;
  taxPercent: number;
  taxInclusive: boolean;
  invoicePrefix: string;
  poPrefix: string;
  lowStockDefaultThreshold: number;
  expiryWarningDays: number;
  allowNegativeStock: boolean;
  fefoEnforced: boolean;
}

export async function getPharmacySettings(): Promise<PharmacySettingsFull> {
  return apiRequest<PharmacySettingsFull>('/settings/pharmacy');
}

export async function getPharmacyInfo(): Promise<PharmacyInfo> {
  return toPharmacyInfo(await getPharmacySettings());
}

export async function updatePharmacySettings(patch: Partial<PharmacySettingsFull>): Promise<PharmacySettingsFull> {
  return apiRequest<PharmacySettingsFull>('/settings/pharmacy', { method: 'PATCH', body: patch });
}

export interface UserPreferences {
  notifyLowStock: boolean;
  notifyExpiry: boolean;
  notifyPaymentDue: boolean;
  notifySecurity: boolean;
  pushEnabled: boolean;
}

export async function getMyPreferences(): Promise<UserPreferences> {
  return apiRequest<UserPreferences>('/settings/me/preferences');
}

export async function updateMyPreferences(patch: Partial<UserPreferences>): Promise<UserPreferences> {
  return apiRequest<UserPreferences>('/settings/me/preferences', { method: 'PATCH', body: patch });
}

export async function registerFcmToken(token: string): Promise<void> {
  await apiRequest('/settings/me/fcm-token', { method: 'POST', body: { token } });
}
