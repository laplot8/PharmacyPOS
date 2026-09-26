import { apiRequest, apiRequestWithMeta, createIdempotencyKey } from './client';
import { BackendSale, BackendSaleReturn, toSale, toSaleReturn } from './adapters';
import { Sale, SaleReturn, PaymentMethod } from '../types';

export interface CreateSaleItemInput {
  medicineId: string;
  batchId: string;
  quantity: number;
  discount?: number;
}
export interface CreateSalePaymentInput {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}
export interface CreateSaleInput {
  customerId?: string;
  prescriptionId?: string;
  items: CreateSaleItemInput[];
  payments: CreateSalePaymentInput[];
  notes?: string;
}

export async function createSale(input: CreateSaleInput, idempotencyKey = createIdempotencyKey('sale')): Promise<Sale> {
  return toSale(await apiRequest<BackendSale>('/sales', { method: 'POST', body: input, idempotencyKey }));
}

export async function listSales(params?: { status?: string; from?: string; to?: string; cashierId?: string; page?: number; limit?: number }): Promise<{ items: Sale[]; total: number }> {
  const { data, meta } = await apiRequestWithMeta<BackendSale[]>('/sales', { query: params as Record<string, string> });
  return { items: data.map(toSale), total: (meta.total as number) ?? data.length };
}

export async function getSale(id: string): Promise<Sale> {
  return toSale(await apiRequest<BackendSale>(`/sales/${id}`));
}

export interface SaleReceipt {
  pharmacy: { name: string; address?: string; phone?: string; footerNote?: string };
  invoiceNo: string;
  date: string;
  cashier?: { _id: string; name: string } | string;
  customer?: { _id: string; name: string } | string;
  items: { name: string; quantity: number; unitPrice: number; taxPercent: number; lineTotal: number }[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  payments: { method: string; amount: number; reference?: string }[];
  amountPaid: number;
  changeDue: number;
  status: string;
}

export async function getSaleReceipt(id: string): Promise<SaleReceipt> {
  return apiRequest<SaleReceipt>(`/sales/${id}/receipt`);
}

export interface CreateSaleReturnInput {
  saleId: string;
  items: { medicineId: string; batchId: string; quantity: number; restock?: boolean }[];
  reason: string;
}

export async function createSaleReturn(
  input: CreateSaleReturnInput,
  idempotencyKey = createIdempotencyKey('sale-return'),
): Promise<SaleReturn> {
  const result = await apiRequest<BackendSaleReturn>('/sales/returns', { method: 'POST', body: input, idempotencyKey });
  return toSaleReturn(result);
}

export async function listSaleReturns(saleId?: string): Promise<SaleReturn[]> {
  const items = await apiRequest<BackendSaleReturn[]>('/sales/returns/list', { query: { saleId } });
  return items.map((r) => toSaleReturn(r));
}
