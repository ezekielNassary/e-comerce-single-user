import { apiGet, type QueryValue } from './http';
import type { ProductListResponse, StorefrontCategoryListResponse } from '@/types';

export interface StorefrontProductParams {
  limit?: number;
  page?: number;
  search?: string;
  categoryId?: number | null;
  sort?: 'created_at' | 'name' | 'price';
  order?: 'asc' | 'desc';
}

/** Public storefront list — the API only returns published products. */
export function fetchStorefrontProducts(
  params: StorefrontProductParams = {},
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  const query: Record<string, QueryValue> = {
    limit: params.limit,
    page: params.page,
    search: params.search,
    category_id: params.categoryId ?? undefined,
    sort: params.sort,
    order: params.order,
  };
  return apiGet<ProductListResponse>('/storefront/products', query, signal);
}

export function fetchStorefrontCategories(signal?: AbortSignal): Promise<StorefrontCategoryListResponse> {
  return apiGet<StorefrontCategoryListResponse>('/storefront/categories', undefined, signal);
}
