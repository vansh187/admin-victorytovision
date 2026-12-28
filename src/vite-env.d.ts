/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_USE_MOCKS?: string;
  readonly VITE_API_TIMEOUT_MS?: string;
}

/** Injected by vite.config.ts from package.json */
declare const __APP_VERSION__: string;
