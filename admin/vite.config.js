import { publicEnvGuard } from '../publicEnvGuard.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [publicEnvGuard, {
    name: 'require-hosted-customer-origin',
    configResolved({ command, mode, env }) {
      if (process.env.VERCEL === '1' && command === 'build' && mode === 'production' && !env.VITE_CUSTOMER_URL) {
        throw Error('Set VITE_CUSTOMER_URL to the approved storefront origin.');
      }
    },
  }, react(), tailwindcss()],
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
