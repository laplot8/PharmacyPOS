import { apiRequest } from './client';
import { BackendPrescription, toPrescription } from './adapters';
import { Prescription } from '../types';

export async function listPrescriptions(params?: { status?: string; customerId?: string }): Promise<Prescription[]> {
  const items = await apiRequest<BackendPrescription[]>('/prescriptions', { query: params });
  return items.map(toPrescription);
}

export async function getPrescription(id: string): Promise<Prescription> {
  return toPrescription(await apiRequest<BackendPrescription>(`/prescriptions/${id}`));
}

export interface CreatePrescriptionInput {
  customerId?: string;
  patientName: string;
  doctorName?: string;
  imageUrls?: string[];
  notes?: string;
}

export async function createPrescription(input: CreatePrescriptionInput): Promise<Prescription> {
  return toPrescription(await apiRequest<BackendPrescription>('/prescriptions', { method: 'POST', body: input }));
}

export async function verifyPrescription(id: string): Promise<Prescription> {
  return toPrescription(await apiRequest<BackendPrescription>(`/prescriptions/${id}/verify`, { method: 'POST' }));
}

export async function rejectPrescription(id: string, reason: string): Promise<Prescription> {
  return toPrescription(await apiRequest<BackendPrescription>(`/prescriptions/${id}/reject`, { method: 'POST', body: { reason } }));
}
