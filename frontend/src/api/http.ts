/** Tiny typed fetch wrapper around the API (`/api/v1` by default, proxied by Vite in dev). */
import { getToken } from '@/lib/auth';
import { getCustomerToken } from '@/lib/customerAuth';

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type QueryValue = string | number | boolean | null | undefined;

export function withQuery(path: string, params: Record<string, QueryValue> = {}): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

export type AuthScope = 'admin' | 'customer';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  auth?: AuthScope;
}

async function request<T>(path: string, { method = 'GET', body, signal, auth = 'admin' }: RequestOptions = {}): Promise<T> {
  const token = auth === 'customer' ? getCustomerToken() : getToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the API. Is the backend running?');
  }

  const parsed = (await response.json().catch(() => null)) as
    | (T & { error?: { code?: string; message?: string } })
    | null;

  if (!response.ok) {
    const code = parsed?.error?.code || 'REQUEST_FAILED';
    const message = parsed?.error?.message || `Request failed with status ${response.status}`;
    throw new ApiError(response.status, code, message);
  }
  return parsed as T;
}

export function apiGet<T>(
  path: string,
  params?: Record<string, QueryValue>,
  signal?: AbortSignal,
  auth: AuthScope = 'admin',
): Promise<T> {
  return request<T>(withQuery(path, params), { method: 'GET', signal, auth });
}

export function apiPost<T>(path: string, body?: unknown, signal?: AbortSignal, auth: AuthScope = 'admin'): Promise<T> {
  return request<T>(path, { method: 'POST', body: body ?? {}, signal, auth });
}

export function apiPut<T>(path: string, body?: unknown, signal?: AbortSignal, auth: AuthScope = 'admin'): Promise<T> {
  return request<T>(path, { method: 'PUT', body: body ?? {}, signal, auth });
}

export function apiPatch<T>(path: string, body?: unknown, signal?: AbortSignal, auth: AuthScope = 'admin'): Promise<T> {
  return request<T>(path, { method: 'PATCH', body: body ?? {}, signal, auth });
}

export function apiDelete<T>(path: string, signal?: AbortSignal, auth: AuthScope = 'admin'): Promise<T> {
  return request<T>(path, { method: 'DELETE', signal, auth });
}

/** Multipart upload (do not set Content-Type — the browser adds the boundary). */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  signal?: AbortSignal,
  auth: AuthScope = 'admin',
): Promise<T> {
  const token = auth === 'customer' ? getCustomerToken() : getToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { method: 'POST', headers, body: formData, signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the API. Is the backend running?');
  }

  const parsed = (await response.json().catch(() => null)) as
    | (T & { error?: { code?: string; message?: string } })
    | null;

  if (!response.ok) {
    const code = parsed?.error?.code || 'UPLOAD_FAILED';
    const message = parsed?.error?.message || `Upload failed with status ${response.status}`;
    throw new ApiError(response.status, code, message);
  }
  return parsed as T;
}
