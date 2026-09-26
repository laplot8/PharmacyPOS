import { apiRequest, apiRequestWithMeta } from './client';
import { BackendMedicine, toMedicine } from './adapters';
import { Medicine } from '../types';

export interface MedicineListParams {
  q?: string;
  categoryId?: string;
  brandId?: string;
  manufacturerId?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export async function listMedicines(params?: MedicineListParams): Promise<{ items: Medicine[]; total: number }> {
  const { data, meta } = await apiRequestWithMeta<BackendMedicine[]>('/medicines', { query: params as Record<string, string> });
  return { items: data.map(toMedicine), total: (meta.total as number) ?? data.length };
}

export async function getMedicine(id: string): Promise<Medicine> {
  return toMedicine(await apiRequest<BackendMedicine>(`/medicines/${id}`));
}

/** Exact-match lookup for the barcode scanner. Throws `ApiError` (404) if nothing matches. */
export async function getMedicineByBarcode(code: string): Promise<Medicine> {
  return toMedicine(await apiRequest<BackendMedicine>(`/medicines/barcode/${encodeURIComponent(code)}`));
}

export interface MedicineInput {
  name: string;
  genericName?: string;
  strength?: string;
  form?: string;
  categoryId?: string;
  brandId?: string;
  manufacturerId?: string;
  barcode?: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  taxPercent: number;
  isPrescriptionRequired: boolean;
  lowStockThreshold: number;
  imageUrl?: string;
}

export async function createMedicine(input: MedicineInput): Promise<Medicine> {
  return toMedicine(await apiRequest<BackendMedicine>('/medicines', { method: 'POST', body: input }));
}

export async function updateMedicine(id: string, input: Partial<MedicineInput>): Promise<Medicine> {
  return toMedicine(await apiRequest<BackendMedicine>(`/medicines/${id}`, { method: 'PATCH', body: input }));
}

export async function setMedicineActive(id: string, isActive: boolean): Promise<Medicine> {
  return toMedicine(await apiRequest<BackendMedicine>(`/medicines/${id}/active`, { method: 'PATCH', body: { isActive } }));
}
