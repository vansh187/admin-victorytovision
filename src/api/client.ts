import { env } from '@/config/env';
import { ApiError, type ApiErrorDetail } from './errors';
import { session } from './session';

type QueryValue = string | number | boolean | undefined | null;
/** Arrays become repeated parameters: { status: ['A', 'B'] } → status=A&status=B */
type Query = Record<string, QueryValue | QueryValue[]>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Set false for endpoints like login that must not send the bearer token. */
  auth?: boolean;
  headers?: Record<string, string>;
  /** 'blob' returns the raw body (files). Errors are still parsed from the JSON envelope. */
  responseType?: 'json' | 'blob';
}

/** Called on a 401 (or 403 ACCOUNT_SUSPENDED/CLOSED) from an authenticated call so the app can sign the user out (wired up in AuthProvider). */
let onUnauthorized: ((error: ApiError) => void) | null = null;
export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null) {
  onUnauthorized = handler;
}

function buildUrl(path: string, query?: Query): string {
  const base = env.apiBaseUrl.replace(/\/$/, '');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(query)) {
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
    }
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

/** Backend error envelope: { success: false, error: { code, message, details[] } } */
interface ErrorEnvelope {
  success?: false;
  error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
}

/** Retry-After is either seconds ("5") or an HTTP date. */
function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const secs = Number(value);
  if (Number.isFinite(secs)) return Math.max(0, secs * 1000);
  const at = Date.parse(value);
  return Number.isFinite(at) ? Math.max(0, at - Date.now()) : undefined;
}

function toApiError(res: Response, data: unknown): ApiError {
  const err = (data && typeof data === 'object' ? (data as ErrorEnvelope).error : undefined) ?? undefined;
  const retryAfterMs = parseRetryAfter(res.headers.get('retry-after'));
  if (err?.message) {
    return new ApiError(err.message, {
      kind: 'http',
      status: res.status,
      code: err.code,
      details: Array.isArray(err.details) ? err.details : [],
      fromServer: true,
      retryAfterMs,
    });
  }
  // Non-envelope failures: proxy/gateway errors, HTML error pages, etc.
  return new ApiError(res.statusText || `HTTP ${res.status}`, { kind: 'http', status: res.status, retryAfterMs });
}

/** Success envelope: { success: true, data } → data */
function unwrap<T>(data: unknown): T {
  if (data && typeof data === 'object' && 'data' in data && (data as { success?: unknown }).success !== false) {
    return (data as { data: T }).data;
  }
  return data as T;
}

/**
 * Thin fetch wrapper: base URL, auth header, timeout, caller cancellation, envelope
 * unwrapping and normalized errors.
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body, signal, timeoutMs = env.apiTimeoutMs, auth = true, headers = {}, responseType = 'json' } = opts;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCallerAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', onCallerAbort, { once: true });

  const finalHeaders: Record<string, string> = { Accept: responseType === 'blob' ? '*/*' : 'application/json', ...headers };
  if (body !== undefined && !(body instanceof FormData)) finalHeaders['Content-Type'] = 'application/json';
  const token = auth ? session.getToken() : null;
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  const cleanup = () => {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
  };
  const failure = (err: unknown) => {
    if (timedOut) return new ApiError('Request timed out', { kind: 'timeout' });
    if (controller.signal.aborted) return new ApiError('Request aborted', { kind: 'aborted' });
    return new ApiError(err instanceof Error ? err.message : 'Network error', { kind: 'network' });
  };

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      signal: controller.signal,
      // Customer documents are sensitive: never keep them in the HTTP cache.
      cache: responseType === 'blob' ? 'no-store' : undefined,
    });
  } catch (err) {
    cleanup();
    throw failure(err);
  }

  if (responseType === 'blob' && res.ok) {
    // Files can be large: the timeout and caller abort stay active until the whole body is read.
    try {
      return (await res.blob()) as T;
    } catch (err) {
      throw failure(err);
    } finally {
      cleanup();
    }
  }
  cleanup();

  const data = await parseBody(res);

  if (!res.ok) {
    const error = toApiError(res, data);
    // Expired/invalid token, or the staff account was suspended/closed: end the session.
    if (token && (error.isUnauthorized || error.isAccountBlocked)) onUnauthorized?.(error);
    throw error;
  }

  // A 200 that is not JSON (e.g. a hosting fallback serving index.html for /api) is a failure, not data.
  if (typeof data === 'string') {
    throw new ApiError('The server sent an unexpected response. Please try again.', { kind: 'parse', status: res.status });
  }

  return unwrap<T>(data);
}

type Opts = Omit<RequestOptions, 'method' | 'body'>;

export const api = {
  get: <T>(path: string, opts?: Opts) => request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Opts) => request<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: Opts) => request<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: Opts) => request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, opts?: Opts) => request<T>(path, { ...opts, method: 'DELETE' }),
  /** GET a file (with the bearer token, which an <img src> cannot send). */
  blob: (path: string, opts?: Omit<Opts, 'responseType'>) => request<Blob>(path, { ...opts, method: 'GET', responseType: 'blob' }),
};
