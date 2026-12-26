// node rec.js <page> <outdir> <fps> <startFrame> <endFrame>  |  node rec.js <page> <outdir> at t1,t2,...
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const [, , page0, out, a, b, c] = process.argv; const root = __dirname, mt = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mt[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'] }); const p = await br.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text()); }); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/ep.html?n=${page0}`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); await p.evaluate('window.ready'); fs.mkdirSync(out, { recursive: true });
  const shot = async (t, f) => { await p.evaluate(t => window.render(t), t); await p.screenshot({ path: f, type: 'jpeg', quality: 96 }); };
  const T0 = Date.now(); let n = 0;
  fs.writeFileSync(`${root}/w/${page0}/shots.json`, JSON.stringify(await p.evaluate(() => ({ S: SHOTS, D: DUR, FX: window.FXL, MU: window.MUS })))); if (a === 'two') { const ts = await p.evaluate(() => [.03].concat(SHOTS.flatMap((s, i) => { const e = SHOTS[i + 1] ?? DUR; return [s + (e - s) * .3 + (i ? 0 : .14), s + (e - s) * .85]; }))); const k = +b, m = +c; for (let i = 0; i < ts.length; i++) if (i % m === k) await shot(ts[i], `${out}/${String(i).padStart(3, '0')}.jpg`), n++; } else if (a === 'at') { let ts = b === 'mid' ? await p.evaluate(() => SHOTS.map((s, i) => { const e = SHOTS[i + 1] ?? DUR; return s + (e - s) * .72; })) : b.split(',').map(Number); for (const t of ts) { await shot(t, `${out}/${String(n++).padStart(3, '0')}.jpg`); } }
  else for (let i = +b; i < +c; i++) { await shot(i / +a, `${out}/${String(i).padStart(5, '0')}.jpg`); n++; }
  console.log(n, 'frames', ((Date.now() - T0) / n).toFixed(0), 'ms/frame'); await br.close(); srv.close();
})();
