import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// /jo/ is the partner's door to the same app: same files, its own name, icon and login.
const partnerDoor = () => ({
  name: 'partner-door',
  closeBundle() {
    const from = path.resolve(__dirname, '../crm/index.html'), dir = path.resolve(__dirname, '../jo');
    const html = fs.readFileSync(from, 'utf8').replace('<html ', '<html data-space="jo" ').replace(/<title>.*?<\/title>/, '<title>BasmaRise · الأردن</title>')
      .replace('/crm/manifest.webmanifest', '/jo/manifest.webmanifest').replace('/img/app/crm-180.png', '/img/app/jo-180.png');
    if (!html.includes('data-space="jo"') || !html.includes('/jo/manifest') || !html.includes('jo-180')) throw new Error('partner door: index.html changed');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    fs.copyFileSync(path.resolve(__dirname, 'jo.webmanifest'), path.join(dir, 'manifest.webmanifest'));
  },
});

export default defineConfig({
  base: '/crm/',
  plugins: [react({ jsxImportSource: '@br' }), tailwindcss(), partnerDoor()],
  resolve: { alias: { '@br/jsx-runtime': path.resolve(__dirname, 'src/jsx/jsx-runtime.js'), '@br/jsx-dev-runtime': 'react/jsx-dev-runtime' } },
  // api/_lib/clinic.js and learn.js (the rules shared with the server) are CommonJS and live outside node_modules
  build: { outDir: '../crm', emptyOutDir: true, commonjsOptions: { include: [/node_modules/, /api\/_lib\/(clinic|learn)\.js$/] } },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
