import { apiRequest, createIdempotencyKey } from './client';
import { BackendSupplier, BackendSupplierPayment, toSupplier, toSupplierPayment } from './adapters';
import { Supplier, SupplierPayment } from '../types';

export async function listSuppliers(q?: string): Promise<Supplier[]> {
  const items = await apiRequest<BackendSupplier[]>('/suppliers', { query: { q } });
  return items.map(toSupplier);
}

export async function getSupplier(id: string): Promise<Supplier> {
  return toSupplier(await apiRequest<BackendSupplier>(`/suppliers/${id}`));
}

export interface SupplierInput {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  return toSupplier(await apiRequest<BackendSupplier>('/suppliers', { method: 'POST', body: input }));
}

export async function updateSupplier(id: string, patch: Partial<SupplierInput>): Promise<Supplier> {
  return toSupplier(await apiRequest<BackendSupplier>(`/suppliers/${id}`, { method: 'PATCH', body: patch }));
}

export async function listSupplierPayments(id: string): Promise<SupplierPayment[]> {
  const items = await apiRequest<BackendSupplierPayment[]>(`/suppliers/${id}/payments`);
  return items.map(toSupplierPayment);
}

export async function recordSupplierPayment(
  id: string,
  input: { amount: number; method: 'cash' | 'card' | 'bank' | 'wallet'; reference?: string; notes?: string },
  idempotencyKey = createIdempotencyKey('supplier-payment'),
): Promise<{ payment: SupplierPayment; outstandingBalance: number }> {
  const res = await apiRequest<{ payment: BackendSupplierPayment; outstandingBalance: number }>(`/suppliers/${id}/payments`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  });
  return { payment: toSupplierPayment(res.payment), outstandingBalance: res.outstandingBalance };
}
