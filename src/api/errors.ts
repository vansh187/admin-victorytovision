export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse' | 'aborted';

/** Every failure from the API layer is normalized into this shape so screens handle one error type. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly code?: string;
  /** Field-level validation errors from the backend, e.g. { email: 'Already registered' } */
  readonly fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    opts: { kind: ApiErrorKind; status?: number; code?: string; fieldErrors?: Record<string, string> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = opts.kind;
    this.status = opts.status;
    this.code = opts.code;
    this.fieldErrors = opts.fieldErrors;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  /** Client errors (4xx) will not succeed on retry. */
  get isRetryable() {
    if (this.kind === 'aborted') return false;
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
      default:
        if (error.status === 401) return 'Your session has expired. Please sign in again.';
        if (error.status === 403) return 'You do not have permission to do this.';
        if (error.status === 404) return 'The requested resource was not found.';
        if (error.status && error.status >= 500) return 'Something went wrong on our side. Please try again.';
        return error.message || 'Request failed.';
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong.';
}
