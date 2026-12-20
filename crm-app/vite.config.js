import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/crm/',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../crm', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
