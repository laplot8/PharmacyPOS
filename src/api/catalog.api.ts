import { apiRequest } from './client';
import { toCategory, toBrand, toManufacturer } from './adapters';
import { Category, Brand, Manufacturer } from '../types';

interface NamedEntityInput {
  name: string;
  description?: string;
}

function buildEntityApi<T>(path: string, toModel: (x: any) => T) {
  return {
    list: async (q?: string): Promise<T[]> => (await apiRequest<any[]>(`/${path}`, { query: { q } })).map(toModel),
    create: async (input: NamedEntityInput): Promise<T> => toModel(await apiRequest<any>(`/${path}`, { method: 'POST', body: input })),
    update: async (id: string, input: Partial<NamedEntityInput>): Promise<T> =>
      toModel(await apiRequest<any>(`/${path}/${id}`, { method: 'PATCH', body: input })),
    setActive: async (id: string, isActive: boolean): Promise<T> =>
      toModel(await apiRequest<any>(`/${path}/${id}/active`, { method: 'PATCH', body: { isActive } })),
  };
}

export const categoriesApi = buildEntityApi<Category>('categories', toCategory);
export const brandsApi = buildEntityApi<Brand>('brands', toBrand);
export const manufacturersApi = buildEntityApi<Manufacturer>('manufacturers', toManufacturer);
