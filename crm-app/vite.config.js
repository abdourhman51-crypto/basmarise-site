import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/crm/',
  plugins: [react(), tailwindcss()],
  // api/_lib/clinic.js (the rules shared with the server) is CommonJS and lives outside node_modules
  build: { outDir: '../crm', emptyOutDir: true, commonjsOptions: { include: [/node_modules/, /api\/_lib\/clinic\.js$/] } },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
