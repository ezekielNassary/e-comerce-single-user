import { apiGet, apiPost } from './http';
import type { Customer, CustomerAuthResponse } from '@/types';

export interface RegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export function registerCustomer(payload: RegisterPayload): Promise<CustomerAuthResponse> {
  return apiPost<CustomerAuthResponse>('/auth/customer/register', payload, undefined, 'customer');
}

export function loginCustomer(email: string, password: string): Promise<CustomerAuthResponse> {
  return apiPost<CustomerAuthResponse>('/auth/customer/login', { email, password }, undefined, 'customer');
}

export function fetchCustomerMe(signal?: AbortSignal): Promise<{ user: Customer }> {
  return apiGet<{ user: Customer }>('/auth/customer/me', undefined, signal, 'customer');
}

export function logoutCustomer(): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/auth/customer/logout', {}, undefined, 'customer');
}
