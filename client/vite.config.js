import { publicEnvGuard } from '../publicEnvGuard.mjs';
import { existsSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode }) => {
  const { VITE_API_URL } = loadEnv(mode, import.meta.dirname, 'VITE_');
  const preview = mode==='readonly';
  const marketplace = command==='serve' && !VITE_API_URL &&
    existsSync(new URL('../server/.env.staging-admin.local',import.meta.url)) &&
    !existsSync(new URL('../server/.env',import.meta.url));
  return {
    define: { 'import.meta.env.VITE_READ_ONLY_PREVIEW': JSON.stringify(String(preview)) },
    plugins: [publicEnvGuard, react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        [preview ? '^/api/v1/storefront$' : '/api']: {
          target: preview ? 'http://127.0.0.1:5050' : marketplace ? 'http://127.0.0.1:5052' : 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
  };
});
