import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The static build (Vercel) has no Laravel, so the open data is shipped next to the pages.
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const copyData = { name: 'copy-data', apply: 'build', closeBundle: () => cpSync(here('../data'), here('dist/data'), { recursive: true }) };

// React runs on 8137 and passes /api to Laravel on 8138. "npm run build" goes into Laravel's public folder, "npm run build:static" into dist.
export default defineConfig(({ command, mode }) => ({
  plugins: [react(), tailwindcss(), mode === 'static' && copyData],
  base: command === 'build' && mode !== 'static' ? '/site/' : '/',
  server: { port: 8137, strictPort: true, proxy: { '/api': process.env.API_URL || 'http://127.0.0.1:8138' } },
  build: { outDir: mode === 'static' ? 'dist' : '../backend/public/site', emptyOutDir: true },
}));
