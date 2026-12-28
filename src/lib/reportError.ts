/**
 * Central error sink. Swap the body for Sentry/Datadog etc. when available;
 * every boundary and global handler already routes through here.
 */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (import.meta.env.DEV) {
    console.error('[app error]', error, context ?? '');
    return;
  }
  // e.g. Sentry.captureException(error, { extra: context });
  console.error(error);
}

/** Catch errors that never reach a React boundary (async callbacks, unhandled promises). */
export function installGlobalErrorHandlers() {
  window.addEventListener('error', (e) => reportError(e.error ?? e.message, { source: 'window.onerror' }));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, { source: 'unhandledrejection' }));
}
