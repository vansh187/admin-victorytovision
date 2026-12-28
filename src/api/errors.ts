export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse' | 'aborted';

/** One entry of the backend's error.details[] */
export interface ApiErrorDetail {
  message: string;
  field?: string | null;
  code?: string | null;
}

/**
 * Every failure from the API layer is normalized into this shape so screens handle one error type.
 * Mirrors the backend envelope: { success: false, error: { code, message, details[] } }.
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  /** Backend error code, e.g. INVALID_CREDENTIALS, VALIDATION_FAILED, INVALID_ACCESS_TOKEN */
  readonly code?: string;
  readonly details: ApiErrorDetail[];
  /** Whether `message` came from the server (and is written for end users). */
  readonly fromServer: boolean;
  /** From the Retry-After header (503s): how long the server asks us to wait. */
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    opts: {
      kind: ApiErrorKind;
      status?: number;
      code?: string;
      details?: ApiErrorDetail[];
      fromServer?: boolean;
      retryAfterMs?: number;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = opts.kind;
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details ?? [];
    this.fromServer = opts.fromServer ?? false;
    this.retryAfterMs = opts.retryAfterMs;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  /** The staff account itself was suspended or closed: the session must end. */
  get isAccountBlocked() {
    return this.status === 403 && (this.code === 'ACCOUNT_SUSPENDED' || this.code === 'ACCOUNT_CLOSED');
  }

  /** Field-level errors keyed by the backend field name, e.g. { employee_id: { message, code } } */
  get fieldErrors(): Record<string, ApiErrorDetail> {
    const out: Record<string, ApiErrorDetail> = {};
    for (const d of this.details) if (d.field && !out[d.field]) out[d.field] = d;
    return out;
  }

  /** Client errors (4xx) will not succeed on retry. */
  get isRetryable() {
    if (this.kind === 'aborted' || this.kind === 'parse') return false;
    if (this.kind === 'http') return this.status === undefined || this.status >= 500 || this.status === 429;
    return true;
  }
}

/** Turns anything thrown into a message that is safe to show a user. */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.kind) {
      case 'network':
        return 'Unable to reach the server. Check your connection and try again.';
      case 'timeout':
        return 'The server took too long to respond. Please try again.';
      case 'aborted':
        return 'The request was cancelled.';
      case 'parse':
        return 'The server sent an unexpected response. Please try again.';
    }
    const s = error.status ?? 0;
    if (s === 503) return 'The service is temporarily unavailable. Please try again in a moment.';
    if (s === 504 || error.code === 'DATABASE_TIMEOUT') return 'This took too long to load. Try again, or narrow your search or filters.';
    if (s >= 500) return 'Something went wrong on our side. Please try again.';
    if (s === 429) return 'Too many attempts. Please wait a moment and try again.';
    // Backend 4xx messages are written for end users ("Incorrect email/employee ID or password.").
    if (error.fromServer && error.message) return error.message;
    if (s === 404 || s === 405) return 'This feature is not available yet.';
    if (s === 401) return 'Your session has expired. Please sign in again.';
    if (s === 403) return 'You do not have permission to do this.';
    return 'Request failed. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong.';
}
