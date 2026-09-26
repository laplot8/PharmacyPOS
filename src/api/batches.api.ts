import { apiRequest, apiRequestWithMeta } from './client';
import { BackendBatch, BackendInventoryTransaction, toBatch, toStockTransaction } from './adapters';
import { Batch, StockTransaction } from '../types';

export async function listBatches(params?: { medicineId?: string; status?: string }): Promise<Batch[]> {
  const { data } = await apiRequestWithMeta<BackendBatch[]>('/batches', { query: params });
  return data.map(toBatch);
}

export async function getBatch(id: string): Promise<Batch> {
  return toBatch(await apiRequest<BackendBatch>(`/batches/${id}`));
}

export async function getBatchTransactions(id: string): Promise<StockTransaction[]> {
  const items = await apiRequest<BackendInventoryTransaction[]>(`/batches/${id}/transactions`);
  return items.map(toStockTransaction);
}

export interface ReceiveBatchInput {
  medicineId: string;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
  expiryDate: string;
  manufactureDate?: string;
}

export async function receiveBatch(input: ReceiveBatchInput): Promise<Batch> {
  return toBatch(await apiRequest<BackendBatch>('/batches', { method: 'POST', body: input }));
}

export async function adjustStock(batchId: string, direction: 'in' | 'out', quantity: number, reason: string): Promise<Batch> {
  return toBatch(await apiRequest<BackendBatch>(`/batches/${batchId}/adjust`, { method: 'POST', body: { direction, quantity, reason } }));
}

export async function disposeBatch(batchId: string, quantity: number, reason: string): Promise<Batch> {
  return toBatch(await apiRequest<BackendBatch>(`/batches/${batchId}/dispose`, { method: 'POST', body: { quantity, reason } }));
}
