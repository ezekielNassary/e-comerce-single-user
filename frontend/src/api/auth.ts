import { apiGet, apiPost } from './http';
import type { AdminUser, LoginResponse } from '@/types';

/** POST /api/v1/auth/admin/login */
export function loginAdmin(email: string, password: string): Promise<LoginResponse> {
  return apiPost<LoginResponse>('/auth/admin/login', { email, password });
}

/** GET /api/v1/auth/admin/me — validates the stored bearer token. */
export function fetchAdminMe(signal?: AbortSignal): Promise<{ user: AdminUser }> {
  return apiGet<{ user: AdminUser }>('/auth/admin/me', undefined, signal);
}

/** POST /api/v1/auth/admin/logout — stateless tokens, the client discards it too. */
export function logoutAdmin(): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>('/auth/admin/logout', {});
}
