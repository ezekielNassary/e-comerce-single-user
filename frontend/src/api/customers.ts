import { apiGet, type QueryValue } from './http';
import type { CustomerDetail, CustomerListResponse } from '@/types';

export type CustomerParams = {
  page: number;
  limit: number;
  search?: string;
  sort?: 'created_at' | 'name' | 'orders_count' | 'total_spent';
  order?: 'asc' | 'desc';
};

export function fetchCustomers(params: CustomerParams, signal?: AbortSignal): Promise<CustomerListResponse> {
  const query: Record<string, QueryValue> = {
    page: params.page,
    limit: params.limit,
    search: params.search,
    sort: params.sort,
    order: params.order,
  };
  return apiGet<CustomerListResponse>('/customers', query, signal);
}

export function fetchCustomer(id: number, signal?: AbortSignal): Promise<{ data: CustomerDetail }> {
  return apiGet<{ data: CustomerDetail }>(`/customers/${id}`, undefined, signal);
}
