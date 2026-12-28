const flag = (v: string | undefined, fallback: boolean) => (v === undefined || v === '' ? fallback : v === 'true');

/** Typed access to Vite env vars. Everything the app reads from the environment goes through here. */
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  apiTimeoutMs: Number(import.meta.env.VITE_API_TIMEOUT_MS) || 60_000,
  /** Per-domain mock switches: flip each to false as its backend endpoints go live. */
  mocks: {
    auth: flag(import.meta.env.VITE_MOCK_AUTH, false),
    dashboard: flag(import.meta.env.VITE_MOCK_DASHBOARD, true),
    customers: flag(import.meta.env.VITE_MOCK_CUSTOMERS, false),
    /** The dashboard's KYC Work Queue card (GET /admin/kyc/queue is live). */
    kycQueue: flag(import.meta.env.VITE_MOCK_KYC_QUEUE, false),
  },
} as const;
