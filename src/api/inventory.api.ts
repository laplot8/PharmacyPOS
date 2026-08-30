import { apiRequest } from './client';
import { BackendBatch, BackendInventoryTransaction, toBatch, toStockTransaction, idOf, nameOf } from './adapters';

export interface InventoryOverviewRow {
  medicineId: string;
  name: string;
  unit: string;
  lowStockThreshold: number;
  totalStock: number;
  stockValue: number;
  batchCount: number;
  nearestExpiry?: string;
}

export async function getInventoryOverview(): Promise<InventoryOverviewRow[]> {
  return apiRequest<InventoryOverviewRow[]>('/inventory/overview');
}

export async function getInventoryTransactions(params?: { medicineId?: string; batchId?: string; type?: string }) {
  const items = await apiRequest<BackendInventoryTransaction[]>('/inventory/transactions', { query: params });
  return items.map(toStockTransaction);
}

export async function getExpiredBatches() {
  const items = await apiRequest<BackendBatch[]>('/inventory/expiry/expired');
  return items.map(toBatch);
}

export async function getExpiringSoonBatches(days?: number) {
  const items = await apiRequest<BackendBatch[]>('/inventory/expiry/expiring-soon', { query: { days } });
  return items.map(toBatch);
}

export interface LowStockRow {
  medicineId: string;
  name: string;
  unit: string;
  lowStockThreshold: number;
  currentStock: number;
}

export async function getLowStock(): Promise<LowStockRow[]> {
  return apiRequest<LowStockRow[]>('/inventory/low-stock');
}

export { idOf, nameOf };
