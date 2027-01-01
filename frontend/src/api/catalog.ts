import { apiDelete, apiGet, apiPatch, apiPost, type QueryValue } from './http';
import type { Category, CategoryInput, CategoryListResponse, ProductListResponse, ProductStatus } from '@/types';

export type ProductSortKey = 'name' | 'price' | 'stock' | 'status' | 'created_at' | 'updated_at';

export type ProductParams = {
  page: number;
  limit: number;
  search?: string;
  status?: ProductStatus | '';
  categoryId?: number | null;
  sort?: ProductSortKey;
  order?: 'asc' | 'desc';
};

export function fetchProducts(params: ProductParams, signal?: AbortSignal): Promise<ProductListResponse> {
  const query: Record<string, QueryValue> = {
    page: params.page,
    limit: params.limit,
    search: params.search,
    status: params.status,
    category_id: params.categoryId ?? undefined,
    sort: params.sort,
    order: params.order,
  };
  return apiGet<ProductListResponse>('/products', query, signal);
}

export function fetchCategories(signal?: AbortSignal): Promise<CategoryListResponse> {
  return apiGet<CategoryListResponse>('/categories', undefined, signal);
}

export function createCategory(payload: CategoryInput): Promise<{ data: Category }> {
  return apiPost<{ data: Category }>('/categories', payload);
}

export function updateCategory(id: number, payload: CategoryInput): Promise<{ data: Category }> {
  return apiPatch<{ data: Category }>(`/categories/${id}`, payload);
}

export function deleteCategory(id: number): Promise<{ ok: boolean; id: number }> {
  return apiDelete<{ ok: boolean; id: number }>(`/categories/${id}`);
}

export interface ServiceStatus {
  service: string;
  version: string;
  environment: string;
  apiPrefix: string;
  frontendBuilt: boolean;
  uptimeSeconds: number;
  timestamp: string;
}

export async function fetchServiceStatus(signal?: AbortSignal): Promise<ServiceStatus> {
  const response = await fetch('/health/ready', { headers: { Accept: 'application/json' }, signal });
  if (!response.ok) {
    // Readiness returns 503 with a JSON body when the database is down.
    const body = await response.json().catch(() => null);
    throw new Error(body?.checks?.database?.status === 'down' ? 'Database is not reachable' : 'API is not ready');
  }
  return response.json() as Promise<ServiceStatus>;
}
