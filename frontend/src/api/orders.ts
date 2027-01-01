import { apiGet, apiPatch, apiPost, type QueryValue } from './http';
import type { Order, OrderListResponse, OrderStatus, PaymentStatus } from '@/types';

export type OrderParams = {
  page: number;
  limit: number;
  search?: string;
  status?: OrderStatus | '';
  sort?: 'created_at' | 'total' | 'status' | 'order_number';
  order?: 'asc' | 'desc';
};

/* --------------------------------- admin ---------------------------------- */

export function fetchOrders(params: OrderParams, signal?: AbortSignal): Promise<OrderListResponse> {
  const query: Record<string, QueryValue> = {
    page: params.page,
    limit: params.limit,
    search: params.search,
    status: params.status,
    sort: params.sort,
    order: params.order,
  };
  return apiGet<OrderListResponse>('/orders', query, signal);
}

export function fetchOrder(id: number, signal?: AbortSignal): Promise<{ data: Order }> {
  return apiGet<{ data: Order }>(`/orders/${id}`, undefined, signal);
}

export function updateOrder(
  id: number,
  payload: { status?: OrderStatus; payment_status?: PaymentStatus },
): Promise<{ data: Order }> {
  return apiPatch<{ data: Order }>(`/orders/${id}`, payload);
}

/* ------------------------------- storefront -------------------------------- */

export interface PlaceOrderPayload {
  items: { product_id: number; quantity: number }[];
  delivery_method: 'standard' | 'express';
  payment_method: 'cod' | 'mpesa' | 'airtel' | 'tigo' | 'card';
  shipping: { name: string; phone: string; email?: string | null; address: string; city: string; notes?: string | null };
}

export function placeOrder(payload: PlaceOrderPayload): Promise<{ data: Order }> {
  return apiPost<{ data: Order }>('/storefront/orders', payload, undefined, 'customer');
}

export function fetchMyOrders(signal?: AbortSignal): Promise<OrderListResponse> {
  return apiGet<OrderListResponse>('/account/orders', undefined, signal, 'customer');
}

export function fetchMyOrder(id: number, signal?: AbortSignal): Promise<{ data: Order }> {
  return apiGet<{ data: Order }>(`/account/orders/${id}`, undefined, signal, 'customer');
}
