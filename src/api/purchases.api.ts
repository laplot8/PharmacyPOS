import { apiRequest, apiRequestWithMeta, createIdempotencyKey } from './client';
import { BackendPurchase, BackendPurchaseReturn, toPurchase, toPurchaseReturn } from './adapters';
import { Purchase, PurchaseReturn } from '../types';

export interface CreatePurchaseItemInput {
  medicineId: string;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
  expiryDate: string;
  manufactureDate?: string;
  discount?: number;
}
export interface CreatePurchaseInput {
  supplierId: string;
  items: CreatePurchaseItemInput[];
  supplierInvoiceNo?: string;
  receiveNow?: boolean;
}

export async function createPurchase(
  input: CreatePurchaseInput,
  idempotencyKey = createIdempotencyKey('purchase'),
): Promise<Purchase> {
  return toPurchase(await apiRequest<BackendPurchase>('/purchases', { method: 'POST', body: input, idempotencyKey }));
}

export async function listPurchases(params?: { supplierId?: string; status?: string }): Promise<Purchase[]> {
  const { data } = await apiRequestWithMeta<BackendPurchase[]>('/purchases', { query: params });
  return data.map(toPurchase);
}

export async function getPurchase(id: string): Promise<Purchase> {
  return toPurchase(await apiRequest<BackendPurchase>(`/purchases/${id}`));
}

export async function receivePurchase(id: string): Promise<Purchase> {
  return toPurchase(await apiRequest<BackendPurchase>(`/purchases/${id}/receive`, { method: 'POST' }));
}

export async function cancelPurchase(id: string): Promise<Purchase> {
  return toPurchase(await apiRequest<BackendPurchase>(`/purchases/${id}/cancel`, { method: 'POST' }));
}

export interface CreatePurchaseReturnInput {
  purchaseId: string;
  items: { medicineId: string; batchId: string; quantity: number }[];
  reason: string;
}

export async function createPurchaseReturn(
  input: CreatePurchaseReturnInput,
  idempotencyKey = createIdempotencyKey('purchase-return'),
): Promise<PurchaseReturn> {
  return toPurchaseReturn(
    await apiRequest<BackendPurchaseReturn>('/purchases/returns', { method: 'POST', body: input, idempotencyKey }),
  );
}

export async function listPurchaseReturns(purchaseId?: string): Promise<PurchaseReturn[]> {
  const items = await apiRequest<BackendPurchaseReturn[]>('/purchases/returns/list', { query: { purchaseId } });
  return items.map((r) => toPurchaseReturn(r));
}
