import { publicEnvGuard } from '../publicEnvGuard.mjs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({mode})=>({
  plugins: [publicEnvGuard, {
    name: 'require-hosted-customer-origin',
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' } }];
    },
    generateBundle() {
      // Allow crawlers to see the noindex directive. Access still requires authentication.
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: 'User-agent: *\nAllow: /\n' });
    },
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
        target: mode==='isolated' ? 'http://127.0.0.1:5080' : 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
    },
  },
}));
