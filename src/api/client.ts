import { env } from '@/config/env';
import { ApiError } from './errors';
import { session } from './session';

type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Set false for endpoints like login that must not send the bearer token. */
  auth?: boolean;
  headers?: Record<string, string>;
}

/** Called on any 401 so the app can sign the user out (wired up in AuthProvider). */
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

function buildUrl(path: string, query?: Query): string {
  const base = env.apiBaseUrl.replace(/\/$/, '');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function parseBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('json')) return text;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('Invalid JSON in server response', { kind: 'parse', status: res.status });
  }
}

/**
 * Thin fetch wrapper: base URL, auth header, timeout, caller cancellation, and
 * normalized errors. Adjust `unwrap`/error parsing below once the backend's
 * response envelope is final.
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal, timeoutMs = env.apiTimeoutMs, auth = true, headers = {} } = opts;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCallerAbort = () => controller.abort();
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  if (body !== undefined && !(body instanceof FormData)) finalHeaders['Content-Type'] = 'application/json';
  const token = auth ? session.getToken() : null;
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) throw new ApiError('Request timed out', { kind: 'timeout' });
    if (controller.signal.aborted) throw new ApiError('Request aborted', { kind: 'aborted' });
    throw new ApiError(err instanceof Error ? err.message : 'Network error', { kind: 'network' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  }

  const data = await parseBody(res);

  if (!res.ok) {
    const payload = (data && typeof data === 'object' ? data : {}) as {
      message?: string;
      error?: string;
      code?: string;
      errors?: Record<string, string>;
    };
    if (res.status === 401 && auth) onUnauthorized?.();
    throw new ApiError(payload.message ?? payload.error ?? res.statusText ?? 'Request failed', {
      kind: 'http',
      status: res.status,
      code: payload.code,
      fieldErrors: payload.errors,
    });
  }

  return unwrap<T>(data);
}

/** If the backend wraps responses as { data: ... }, return the inner payload. */
function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'data' in data && Object.keys(data).length <= 3) {
    return (data as { data: T }).data;
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) => request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) => request<T>(path, { ...opts, method: 'DELETE' }),
};
