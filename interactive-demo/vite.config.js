import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({envDir:false,plugins:[react(),tailwind()],build:{sourcemap:false},base:'/'});