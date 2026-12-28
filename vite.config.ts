import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    define: {
      // Shown in the sidebar footer as 'Version 1.0'
      __APP_VERSION__: JSON.stringify(pkg.version.split('.').slice(0, 2).join('.')),
    },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      // Proxy API calls in dev so the backend does not need CORS for localhost.
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET || 'https://victorytovisionbackend.onrender.com',
          changeOrigin: true,
          secure: true,
        },
      },
    },
  };
});
