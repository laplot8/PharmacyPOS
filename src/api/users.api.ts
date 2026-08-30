import { apiRequest, apiRequestWithMeta } from './client';
import { BackendUser, toAppUser } from './adapters';
import { AppUser, UserRole } from '../types';

export async function listUsers(params?: { q?: string; role?: UserRole; isActive?: boolean }): Promise<AppUser[]> {
  const { data } = await apiRequestWithMeta<BackendUser[]>('/users', { query: params as Record<string, string> });
  return data.map(toAppUser);
}

export async function getUser(id: string): Promise<AppUser> {
  return toAppUser(await apiRequest<BackendUser>(`/users/${id}`));
}

export async function createUser(input: { name: string; email: string; phone?: string; password: string; role: UserRole }): Promise<AppUser> {
  return toAppUser(await apiRequest<BackendUser>('/users', { method: 'POST', body: input }));
}

export async function updateUser(id: string, patch: { name?: string; phone?: string; role?: UserRole }): Promise<AppUser> {
  return toAppUser(await apiRequest<BackendUser>(`/users/${id}`, { method: 'PATCH', body: patch }));
}

export async function setUserActive(id: string, isActive: boolean): Promise<AppUser> {
  return toAppUser(await apiRequest<BackendUser>(`/users/${id}/active`, { method: 'PATCH', body: { isActive } }));
}

export async function resetUserPassword(id: string, newPassword: string): Promise<void> {
  await apiRequest(`/users/${id}/reset-password`, { method: 'POST', body: { newPassword } });
}

export async function updateMe(patch: { name?: string; phone?: string }): Promise<AppUser> {
  return toAppUser(await apiRequest<BackendUser>('/users/me', { method: 'PATCH', body: patch }));
}
