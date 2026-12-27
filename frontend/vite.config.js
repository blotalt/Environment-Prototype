import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// React runs on 8137 and passes /api to Laravel on 8138. The build goes into Laravel's public folder.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/site/' : '/',
  server: { port: 8137, strictPort: true, proxy: { '/api': process.env.API_URL || 'http://127.0.0.1:8138' } },
  build: { outDir: '../backend/public/site', emptyOutDir: true },
}));
