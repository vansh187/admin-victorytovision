/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_TIMEOUT_MS?: string;
  readonly VITE_MOCK_AUTH?: string;
  readonly VITE_MOCK_DASHBOARD?: string;
  readonly VITE_MOCK_KYC_QUEUE?: string;
  readonly VITE_MOCK_CUSTOMERS?: string;
}

/** Injected by vite.config.ts from package.json */
declare const __APP_VERSION__: string;
