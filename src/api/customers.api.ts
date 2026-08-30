import { apiRequest, apiRequestWithMeta } from './client';
import { BackendCustomer, BackendSale, toCustomer, toSale } from './adapters';
import { Customer, Sale } from '../types';

export async function listCustomers(q?: string): Promise<Customer[]> {
  const items = await apiRequest<BackendCustomer[]>('/customers', { query: { q } });
  return items.map(toCustomer);
}

export async function getCustomer(id: string): Promise<Customer> {
  return toCustomer(await apiRequest<BackendCustomer>(`/customers/${id}`));
}

export interface CustomerInput {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  return toCustomer(await apiRequest<BackendCustomer>('/customers', { method: 'POST', body: input }));
}

export async function updateCustomer(id: string, patch: Partial<CustomerInput>): Promise<Customer> {
  return toCustomer(await apiRequest<BackendCustomer>(`/customers/${id}`, { method: 'PATCH', body: patch }));
}

export async function getCustomerHistory(id: string): Promise<{ sales: Sale[]; totalOrders: number; totalSpent: number; loyaltyPoints: number }> {
  const { data, meta } = await apiRequestWithMeta<BackendSale[]>(`/customers/${id}/history`);
  return {
    sales: data.map(toSale),
    totalOrders: (meta.totalOrders as number) ?? data.length,
    totalSpent: (meta.totalSpent as number) ?? 0,
    loyaltyPoints: (meta.loyaltyPoints as number) ?? 0,
  };
}
