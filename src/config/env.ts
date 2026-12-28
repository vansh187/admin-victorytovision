/** Typed access to Vite env vars. Everything the app reads from the environment goes through here. */
export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api',
  useMocks: (import.meta.env.VITE_USE_MOCKS ?? 'true') === 'true',
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 15000),
} as const;
