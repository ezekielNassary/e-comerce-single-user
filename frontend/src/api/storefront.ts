import { apiGet, type QueryValue } from './http';
import type { ProductListResponse, StorefrontCategoryListResponse } from '@/types';

export interface StorefrontProductParams {
  limit?: number;
  page?: number;
  search?: string;
  category?: string | null;
  categoryId?: number | null;
  onSale?: boolean;
  featured?: boolean;
  sort?: 'created_at' | 'name' | 'price' | 'featured';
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
    category: params.category ?? undefined,
    category_id: params.categoryId ?? undefined,
    on_sale: params.onSale ? 1 : undefined,
    featured: params.featured ? 1 : undefined,
    sort: params.sort,
    order: params.order,
  };
  return apiGet<ProductListResponse>('/storefront/products', query, signal);
}

export function fetchStorefrontCategories(signal?: AbortSignal): Promise<StorefrontCategoryListResponse> {
  return apiGet<StorefrontCategoryListResponse>('/storefront/categories', undefined, signal);
}
