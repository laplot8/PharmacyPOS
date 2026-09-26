import { apiRequestWithMeta } from './client';
import { BackendAuditLog, toAuditEntry } from './adapters';
import { AuditEntry } from '../types';

export async function listAuditLogs(params?: { userId?: string; action?: string; from?: string; to?: string; page?: number }): Promise<AuditEntry[]> {
  const { data } = await apiRequestWithMeta<BackendAuditLog[]>('/audit-logs', { query: params as Record<string, string> });
  return data.map(toAuditEntry);
}
