// The clinic desk (/clinic): its own small app, sharing ui.jsx and the brand with the CRM.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  root: 'clinic', base: '/clinic/', plugins: [react(), tailwindcss()],
  build: { outDir: '../../clinic', emptyOutDir: true, commonjsOptions: { include: [/node_modules/, /api\/_lib\/agenda\.js$/] } },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
