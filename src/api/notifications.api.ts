import { apiRequest, apiRequestWithMeta } from './client';
import { BackendNotification, toNotification } from './adapters';
import { AppNotification } from '../types';

export async function listNotifications(unreadOnly?: boolean): Promise<{ items: AppNotification[]; unreadCount: number }> {
  const { data, meta } = await apiRequestWithMeta<BackendNotification[]>('/notifications', { query: { unreadOnly } });
  return { items: data.map(toNotification), unreadCount: (meta.unreadCount as number) ?? 0 };
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest('/notifications/read-all', { method: 'PATCH' });
}
