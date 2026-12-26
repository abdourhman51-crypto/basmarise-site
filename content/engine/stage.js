// Shared stage: renderer, lights, moving camera, reusable sets, captions, hook text, timeline.
import { T, V, M, G, at, box, sph, cyl, cylG, clamp, lerp, sm, seg, back, elastic, L3, rnd, noise, beat, toon, flat, label, glow, canvasTex, rr, txt, Man, Blob, Tooth, Limb, stars, moon, inst } from './kit.js';
export * from './kit.js';
await Promise.all([document.fonts.load('100px Lalezar', 'ليل'), document.fonts.load('800 100px Th', '3:00z')]);
export const EP = new URLSearchParams(location.search).get('n');
export const WORDS = await (await fetch('w/'+EP+'/words.json')).json();
export const CFG = { sp: 1.05, key: {}, hot: [], kw: [], kwx: [0, 90, 190, 290], hookEnd: 0 };
const MAP = await (await fetch('w/'+EP+'/map.json')).json();
export const X = (r) => { let i = 0; while (i < MAP.length - 2 && MAP[i + 1][0] < r) i++; const [a, b] = MAP[i], [c, d] = MAP[i + 1]; return (c > a ? b + (d - b) * Math.min(1, (r - a) / (c - a)) : d) / CFG.sp; };
const R = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
R.setSize(1080, 1920, false); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
export const S = new T.Scene(), cam = new T.PerspectiveCamera(40, 1080 / 1920, .03, 120);
const hemi = new T.HemisphereLight('#8fa8ff', '#1a1430', 1), key = new T.DirectionalLight('#fff', 1), pt = new T.PointLight('#ffb35c', 0, 9, 1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.002; key.shadow.normalBias = .03;
Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: .5, far: 40 }); S.add(hemi, key, key.target, pt); S.fog = new T.Fog('#000', 5, 40);
export function env(o) { S.background = new T.Color(o.bg); S.fog.color.set(o.fog || o.bg); S.fog.near = o.fn ?? 9; S.fog.far = o.ff ?? 42; hemi.color.set(o.hs || '#8fa8ff'); hemi.groundColor.set(o.hg || '#241a45'); hemi.intensity = o.h ?? 1.6; key.color.set(o.kc || '#cfdcff'); key.intensity = o.k ?? 1.6; const c = o.kt || [0, 0, 0], p = o.kp || [3, 7, 5]; key.target.position.set(...c); key.position.set(c[0] + p[0], c[1] + p[1], c[2] + p[2]); pt.color.set(o.pc || '#ffb35c'); pt.intensity = o.pi || 0; if (o.pp) pt.position.set(...o.pp); }
export const NIGHT = { bg: '#141b45', h: 1.5, k: 1.3, kc: '#a9bcff' };
let ROLL = 0;
export function C(u, o) { // continuous camera move, never fully at rest
  const e = o.lin ? u : u * .55 + sm(u) * .45, p = V(...L3(o.p[0], o.p[1], e)), l = V(...L3(o.l[0], o.l[1] || o.l[0], e)); const T0 = window.TT, h = o.hh ?? .012;
  p.x += noise(T0 * 1.3, 1) * h; p.y += noise(T0 * 1.3, 5) * h; l.x += noise(T0 * 1.1, 9) * h * .7; l.y += noise(T0 * 1.2, 13) * h * .7;
  if (o.sh) { p.x += (rnd(Math.floor(T0 * 30)) - .5) * o.sh; p.y += (rnd(Math.floor(T0 * 30) + 99) - .5) * o.sh; }
  cam.up.set(...(o.up || [0, 1, 0])); cam.position.copy(p); cam.lookAt(l); const f = o.f || [40]; cam.fov = lerp(f[0], f[1] ?? f[0], e) + (window.KICK || 0); const r = o.r || [0]; cam.rotateZ(lerp(r[0], r[1] ?? r[0], e) + noise(T0, 21) * h * .25); cam.updateProjectionMatrix();
}
export const sets = {}; export const set = (n, f) => { const g = new T.Group(); g.visible = false; S.add(g); sets[n] = { g, ...f(g) }; };
export const add = (g, ...a) => { a.forEach(x => g.add(x)); return a[0]; };
const PJ = '#5b6ee0', CAP = '#7c4dff';
export const newMan = () => new Man({ shirt: PJ, sleeve: PJ, pants: '#3f4fb8', cap: CAP, shoe: '#ffffff' });
export const newDoc = () => new Man({ shirt: '#f3fbff', sleeve: '#e6f4fb', pants: '#28405e', doctor: 1, shoe: '#1d2c44' });
export const zzz = (g, n = 3) => { const a = []; for (let i = 0; i < n; i++) { const l = label('z', .3, .3, { c: '#e6eeff', s: '#0a1220', lw: 14, size: 66 }); g.add(l); a.push(l); } return (t, x, y, z, s = 1) => a.forEach((l, i) => { const p = (t * .45 + i / n) % 1; l.position.set(x + Math.sin(p * 5 + i) * .12 * s + p * .25 * s, y + p * .9 * s, z); l.scale.setScalar((.5 + p) * s); l.material.opacity = Math.sin(p * Math.PI); l.quaternion.copy(cam.quaternion); }); };

export function walk(p, k) { const a = Math.sin(p), b = Math.cos(p); return { hip: [0, .78 + Math.abs(b) * .03, 0], chest: [0, 1.28 + Math.abs(b) * .03, .06], head: [0, 1.7 + Math.abs(b) * .03, .12], fl: [.1, .08 + Math.max(0, b) * .16, a * .3 * k], fr: [-.1, .08 + Math.max(0, -b) * .16, -a * .3 * k], hl: [.24, .9, -a * .3 + .08], hr: [-.24, .9, a * .3 + .08] }; }
const s = sets;
export function clinicBase(v, d = 0) { const q = s.clinic; const N = v === 0 ? { bg: '#10142e', h: .75, hs: '#7f8cc8', k: .8, kc: '#90a4ff', kp: [4, 6, 4], pi: 6, pc: '#6fdcff', pp: [-.1, 1.8, 1] } : v === 1 ? { bg: '#ffcf9a', h: lerp(.9, 2.1, sm(d * 3)), hs: '#fff', hg: '#d9a080', k: lerp(.6, 1.8, sm(d * 3)), kc: '#ffe0a8', kp: [lerp(6, -5, d), 6, 5] } : v === 2 ? { bg: '#16406a', h: 1.7, hs: '#cfeaff', k: 1.5, kc: '#fff4e0', kp: [-3, 7, 5], pi: 5, pp: [-.4, 2.2, 1.2] } : { bg: '#aef0ea', h: 2.4, hs: '#fff', hg: '#ffe0c0', k: 1.8, kc: '#fff0c8', kp: [4, 7, 5] }; env({ ...N, hg: N.hg || '#35406a' }); q.wall.color.set(['#5a648c', '#ffb27a', '#3fb8b8', '#8fe3dc'][v]); q.fl.color.set(['#4a5276', '#f3dcc8', '#bfe0e6', '#eef9f8'][v]); q.sky.color.set(['#0d1538', d > .12 ? '#8fdcff' : '#0d1538', '#0d1538', '#a8e6ff'][v]); q.mo.visible = v === 0 || v === 2; q.sun.visible = v === 3; q.sun.position.set(-.4, .35, .075); q.web.visible = q.st.visible = q.ch.visible = q.la.visible = false; q.de.visible = q.p.visible = true; q.m.g.visible = q.d.g.visible = q.r.g.visible = false; q.d.g.position.set(0, 0, 0); q.hh.rotation.z = -Math.PI / 2; q.mh.rotation.z = -.2; q.ck.position.x = v === 3 ? 0 : -.9; if (v === 3) q.hh.rotation.z = -Math.PI * 1.5, q.mh.rotation.z = 0; }
export const std = {
gum: () => set('gum', g => {
  const gm = M(new T.CapsuleGeometry(.75, 16, 12, 32), '#ff7f98', { rot: [0, 0, Math.PI / 2], p: [0, -.42, 0] }); g.add(gm); add(g, M(new T.CapsuleGeometry(.6, 16, 12, 32), '#e65f7d', { rot: [0, 0, Math.PI / 2], p: [0, -.7, .5], o: 0 }));
  const T0 = new Tooth({ roots: 0 }); g.add(T0.g); const o = []; for (const i of [-3, -2, -1, 1, 2, 3]) { const q = new Tooth({ roots: 0 }); at(q.g, i * 1.32, -.03, -.06); q.g.scale.setScalar(.94 + rnd(i + 9) * .1); g.add(q.g); o.push(q); }
  const gl = G(box(.4, .26, .06, '#0a1220', { p: [-.21, 0, 0], rad: .03 }), box(.4, .26, .06, '#0a1220', { p: [.21, 0, 0], rad: .03 }), box(.9, .05, .05, '#0a1220', { p: [0, .1, 0], rad: .02 })); gl.position.set(0, .7, .53); g.add(gl);
  const sun = new T.Group(); sun.add(new T.Mesh(new T.CircleGeometry(1.5, 40), new T.MeshBasicMaterial({ color: '#ffd84a', fog: false }))); const rays = new T.Group(); for (let i = 0; i < 12; i++) { const r = new T.Mesh(new T.PlaneGeometry(.34, 14), new T.MeshBasicMaterial({ color: '#ffe891', fog: false, transparent: true, opacity: .5 })); r.position.set(Math.cos(i * Math.PI / 6) * 8.5, Math.sin(i * Math.PI / 6) * 8.5, -.1); r.rotation.z = i * Math.PI / 6 - Math.PI / 2; r.scale.x = 4; rays.add(r); } sun.add(rays); sun.position.set(2, 4.6, -9); g.add(sun);
  const mo = moon(1.5); mo.position.set(1.9, 5, -9); g.add(mo); const st = stars(200, 40); g.add(st); const rg = glow('#ff1a1a', 5, 0); rg.position.set(0, .6, -.9); g.add(rg); return { T0, o, gl, sun, rays, mo, st, rg, z: zzz(g) };
}),
phone: () => set('phone', g => {
  const p = new T.Group(); p.add(box(2.1, 4.3, .22, '#0b1424', { rad: .11 })); const tx = canvasTex(768, 1600, (x, W, H, st) => {
    x.fillStyle = '#0f2438'; x.fillRect(0, 0, W, H); x.fillStyle = '#16304a'; x.fillRect(0, 0, W, 190); x.fillStyle = '#22D3C5'; x.beginPath(); x.arc(W - 100, 118, 50, 0, 7); x.fill(); txt(x, '؟', W - 100, 122, 66, '#fff'); txt(x, st.name, W - 175, 118, 66, '#fff', { a: 'right' }); txt(x, st.clock || '4:15', 110, 60, 44, '#9fb4c8', { f: 'Th', w: 800, d: 'ltr' });
    if (st.a > 0) { const s = st.a; x.save(); x.translate(60, 330); x.scale(s, s); rr(x, 0, 0, 560, 170, 50, '#22D3C5'); txt(x, 'عندي ألم', 280, 92, 100, '#06202a'); x.restore(); } if (st.b > 0) { x.save(); x.translate(60, 540); x.scale(st.b, st.b); rr(x, 0, 0, 600, 170, 50, '#22D3C5'); txt(x, 'هل يوجد موعد؟', 300, 90, 88, '#06202a'); x.restore(); }
    if (st.dm) { x.save(); x.translate(W - 60, 300); x.scale(st.dm, st.dm); rr(x, -630, 0, 630, 660, 50, '#ffffff'); txt(x, st.title, -315, 90, 86, '#1b2a80'); st.items.forEach((q, i) => { if (st.n > i) { x.fillStyle = i === st.bad ? '#f0303c' : '#22D3C5'; x.beginPath(); x.arc(-70, 230 + i * 140, 40, 0, 7); x.fill(); x.lineWidth = 11; x.strokeStyle = '#fff'; x.beginPath(); if (i === st.bad) { x.moveTo(-70, 208); x.moveTo(-70, 486); x.lineTo(-70, 514); x.moveTo(-70, 532); x.lineTo(-70, 533); } else { x.moveTo(-88, 230 + i * 140); x.lineTo(-74, 246 + i * 140); x.lineTo(-50, 214 + i * 140); } x.stroke(); txt(x, q, -135, 234 + i * 140, 68, '#0a1220', { a: 'right' }); } }); x.restore(); }
    if (st.d) { rr(x, W - 290, 780, 230, 120, 50, '#25425f'); for (let i = 0; i < 3; i++) { x.fillStyle = '#cfe0ff'; x.beginPath(); x.arc(W - 235 + i * 60, 840 + Math.sin(st.d * 9 + i) * 12, 15, 0, 7); x.fill(); } }
    rr(x, 40, H - 520, W - 80, 110, 55, '#25425f'); txt(x, st.ty || 'اكتب رسالة', W - 100, H - 462, st.ty ? 72 : 52, st.ty ? '#fff' : '#8fa5ba', { a: 'right' }); for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) rr(x, 26 + i * 80, H - 370 + r * 88, 70, 74, 14, (st.k === r * 9 + i) ? '#22D3C5' : '#2a4868');
  });
  p.add(M(new T.PlaneGeometry(1.92, 4.1), new T.MeshBasicMaterial({ map: tx }), { o: 0, s: 0, p: [0, 0, .115] })); g.add(p); const gl = glow('#4fd8ff', 9, .5); gl.position.z = -1; g.add(gl); g.add(stars(120, 30));
  const h1 = sph(.34, '#fff', { p: [1.12, -1.1, .12], sc: [.8, 1.25, .8] }), h2 = sph(.34, '#fff', { p: [-1.12, -1.3, .12], sc: [.8, 1.25, .8] }); p.add(h1, h2); return { p, tx, h1, h2 };
}),
street: () => set('street', g => {
  add(g, box(70, .2, 40, '#3b4790', { p: [0, -.1, 0], o: 0 }), box(70, .16, 3, '#8f9be0', { p: [0, .08, 2.6], o: 0 }), box(70, .05, 5, '#272f63', { p: [0, .02, 7], o: 0 })); for (let i = 0; i < 20; i++) add(g, box(1.3, .02, .16, '#fff3cf', { p: [-22 + i * 2.4, .06, 7], o: 0 }));
  const st = stars(260, 60, 3); g.add(st); const mo = moon(2.2); mo.position.set(-7, 15, -26); g.add(mo); const cl = [];
  [['عيادة ١', '#6f7690', '#474d68'], ['عيادة ٢', '#e58a4a', '#a34f2e'], ['عيادة ٣', '#22b8ad', '#137a86']].forEach(([n, c, d], i) => {
    const q = new T.Group(); q.add(box(4.6, 4.2, 3, c, { p: [0, 2.1, 0], rad: .15 }), box(5, .35, 3.4, d, { p: [0, 4.3, 0] })); const s = label(n, 3.4, .95, { bg: '#ffffff', c: d, bd: '#0a1220', size: 190 }); s.position.set(0, 3.45, 1.62); q.add(s);
    const wm = flat('#0d1538'), dm = flat('#0d1538'); q.add(box(2, 1.7, .12, '#fff', { p: [-.95, 1.7, 1.5] }), M(new T.PlaneGeometry(1.75, 1.45), wm, { o: 0, s: 0, p: [-.95, 1.7, 1.58] }), box(1.25, 2.4, .12, '#fff', { p: [1.25, 1.2, 1.5] }), M(new T.PlaneGeometry(1, 2.1), dm, { o: 0, s: 0, p: [1.25, 1.18, 1.58] })); for (let k = 0; k < 6; k++) q.add(box(.42, .1, .8, k % 2 ? '#fff' : d, { p: [-2 + k * .42, 2.75, 1.85], rot: [.4, 0, 0] })); const gl = glow('#ffd27a', 5, 0); gl.position.set(-.3, 1.7, 2.2); q.add(gl); const t = new Tooth({ mute: 1 }); t.g.scale.setScalar(.7); t.g.position.set(0, 4.75, 0); q.add(t.g); at(q, (i - 1) * -5.6, 0, 0); g.add(q); cl.push({ q, wm, dm, gl, t }); });
  for (const x of [-8.6, -2.8, 2.8, 8.6]) { add(g, cyl(.07, .1, 3.4, '#2b3468', { p: [x, 1.7, 3.6] }), sph(.18, '#ffe2a0', { p: [x, 3.5, 3.6], e: .9 })); const l = glow('#ffb35c', 2.6, .6); l.position.set(x, 3.5, 3.7); g.add(l); }
  const env = [0, 1, 2].map(() => { const e = G(box(.9, .62, .08, '#fff', { rad: .035 }), box(.6, .08, .05, '#22D3C5', { p: [-.1, .08, .05], o: 0, rad: .02 }), box(.45, .08, .05, '#9fd', { p: [-.17, -.1, .05], o: 0, rad: .02 })); const l = glow('#7ff5ff', 2, .7); e.add(l); g.add(e); return e; });
  const q3 = [0, 1, 2].map(i => { const l = label('؟', 1.6, 1.9, { c: '#ffd84a', s: '#0a1220', size: 400, lw: 70 }); g.add(l); return l; });
  const m = newMan(), d = newDoc(); g.add(m.g, d.g); const sun = glow('#fff1b8', 26, .8); sun.position.set(9, 12, -20); sun.material.fog = false; g.add(sun); return { cl, env, m, d, q3, st, mo, sun };
}),
clinic: () => set('clinic', g => {
  const wall = new T.MeshToonMaterial({ color: '#7fd6d0', gradientMap: toon('#fff').gradientMap }), fl = new T.MeshToonMaterial({ color: '#dfeef0', gradientMap: wall.gradientMap });
  add(g, box(10, .2, 8, fl, { p: [0, -.1, 0], o: 0 }), box(10, 5.5, .2, wall, { p: [0, 2.7, -2.4], o: 0 }), box(.2, 5.5, 8, wall, { p: [-3.4, 2.7, 0], o: 0 }), box(10, .25, .1, '#fff', { p: [0, .12, -2.26] }));
  const sky = flat('#0d1538'), w = G(box(1.9, 1.9, .12, '#fff'), M(new T.PlaneGeometry(1.65, 1.65), sky, { o: 0, s: 0, p: [0, 0, .07] }), box(.07, 1.65, .08, '#fff', { p: [0, 0, .08] })); at(w, 1.5, 2.8, -2.28); const sun = M(new T.CircleGeometry(.24, 30), flat('#ffd84a'), { o: 0, s: 0, p: [0, 0, .075] }), mo = M(new T.CircleGeometry(.2, 30), flat('#fff3cf'), { o: 0, s: 0, p: [.4, .4, .075] }); w.add(sun, mo); g.add(w);
  // desk + phone
  const de = G(box(2.4, .95, .8, '#ffffff', { p: [0, .48, 0] }), box(2.6, .12, .95, '#a5623c', { p: [0, 1, 0] }), box(1.6, .2, .05, '#22D3C5', { p: [0, .6, .41] })); g.add(de);
  const p = new T.Group(); const tx = canvasTex(400, 760, (x, W, H, s) => { x.fillStyle = s.bg || '#0f2438'; x.fillRect(0, 0, W, H); if (s.un) { rr(x, 30, 200, W - 60, 180, 40, '#22D3C5'); txt(x, 'عندي ألم', W / 2, 297, 84, '#06202a'); x.fillStyle = '#ff3b4a'; x.beginPath(); x.arc(W - 50, 200, 52, 0, 7); x.fill(); txt(x, '١', W - 50, 206, 76, '#fff'); } if (s.re) { rr(x, 24, 200, W - 90, 130, 36, '#33536f'); txt(x, 'عندي ألم', W / 2 - 20, 270, 66, '#fff'); x.save(); x.translate(60, 380); x.scale(s.re, s.re); rr(x, 0, 0, W - 90, 240, 40, '#22D3C5'); txt(x, 'سلامتك!', 155, 72, 84, '#06202a'); txt(x, 'نستقبلك ٩ صباحاً', 155, 170, 50, '#06202a'); x.restore(); } });
  p.add(box(.62, 1.14, .08, '#0b1424', { rad: .038 }), M(new T.PlaneGeometry(.55, 1.05), new T.MeshBasicMaterial({ map: tx }), { o: 0, s: 0, p: [0, 0, .045] })); const pg = glow('#6fdcff', 2.4, .5); pg.position.z = -.1; p.add(pg); g.add(p);
  const web = M(new T.PlaneGeometry(.9, .9), new T.MeshBasicMaterial({ transparent: true, side: 2, map: (() => { const c = canvasTex(256, 256, (x) => { x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); } for (let r = 50; r < 250; r += 48) { x.beginPath(); for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; x.lineTo(Math.cos(a) * r * (i % 2 ? .9 : 1), Math.sin(a) * r * (i % 2 ? .9 : 1)); } x.stroke(); } }); c.draw(); return c; })() }), { o: 0, s: 0 }); g.add(web);
  // clock
  const ck = G(cyl(.55, .55, .12, '#fff', { rot: [Math.PI / 2, 0, 0], n: 40 })); const hh = G(box(.07, .32, .04, '#0a1220', { p: [0, .13, 0], o: 0 })), mh = G(box(.05, .46, .04, '#ff3b4a', { p: [0, .2, 0], o: 0 })); hh.position.z = .08; mh.position.z = .11; ck.add(hh, mh); for (let i = 0; i < 12; i++) ck.add(sph(.025, '#0a1220', { o: 0, seg: 8, p: [Math.sin(i * Math.PI / 6) * .45, Math.cos(i * Math.PI / 6) * .45, .07] })); at(ck, -.9, 3.3, -2.25); g.add(ck);
  // dental chair + lamp
  const ch = G(cyl(.5, .6, .14, '#c9d8e4', { p: [0, .07, 0] }), cyl(.13, .16, .5, '#c9d8e4', { p: [0, .35, 0] }), box(1.1, .2, .75, '#22b8ad', { p: [.1, .65, 0] }), box(.2, 1.25, .72, '#22b8ad', { p: [-.62, 1.18, 0], rot: [0, 0, .42] }), box(.18, .32, .42, '#1a9a92', { p: [-.93, 1.86, 0], rot: [0, 0, .42] }), box(.75, .16, .62, '#22b8ad', { p: [.95, .52, 0], rot: [0, 0, -.32] })); g.add(ch);
  const la = G(cyl(.03, .03, 1.7, '#c9d8e4', { p: [0, 0, 0], rot: [0, 0, 1.1] }), cyl(.2, .3, .16, '#fff', { p: [.8, -.42, 0] })); la.position.set(-1, 3.1, -.6); g.add(la);
  const m = newMan(), d = newDoc(), r = new Man({ shirt: '#ff9a5a', sleeve: '#ff9a5a', pants: '#6b3f2a', hair: '#5a2f1c', shoe: '#6b3f2a' }); g.add(m.g, d.g, r.g); const st = label('خلال دقيقة', 2.3, .8, { c: '#fff', bg: '#f0303c', bd: '#fff', size: 150 }); g.add(st);
  return { wall, fl, sky, sun, mo, de, p, tx, web, ck, hh, mh, ch, la, m, d, r, st, pg };
}),
cta: () => set('cta', g => {
  g.add(stars(300, 40, 7)); const mo = moon(2.1); mo.position.set(0, 3.5, -6); g.add(mo); for (let i = 0; i < 9; i++) add(g, sph(1 + rnd(i) * .7, i % 2 ? '#4b52b5' : '#3a409a', { p: [-4.4 + i * 1.1, -2.6 - rnd(i + 4) * .5, -2.4 + rnd(i + 8)], o: i % 2 ? .0024 : 0 }));
  const t = new Tooth(); t.g.position.set(.1, 3.1, -5.2); t.g.scale.setScalar(1.35); g.add(t.g); const tx = canvasTex(1200, 380, (x, W, H, s) => { rr(x, 14, 14, W - 28, H - 28, 150, '#fff', '#0a1220', 20); x.fillStyle = '#22D3C5'; x.beginPath(); x.arc(170, H / 2, 105 * s.p, 0, 7); x.fill(); x.lineWidth = 14; x.strokeStyle = '#0a1220'; x.stroke(); x.fillStyle = '#06202a'; x.beginPath(); x.moveTo(122, H / 2); x.lineTo(210, H / 2 - 50); x.lineTo(192, H / 2 + 50); x.closePath(); x.fill(); if (s.n === 0) txt(x, 'اكتب تعليقاً', W - 130, H / 2 + 8, 130, '#9fb0c0', { a: 'right' }); else txt(x, CFG.kw[s.n], W - 160, H / 2 + 12, 250, '#1b2a80', { a: 'right' }); if (s.c && s.n) { x.fillStyle = '#22D3C5'; x.fillRect(W - 180 - CFG.kwx[s.n], 90, 14, 200); } });
  const b = M(new T.PlaneGeometry(3.3, 1.045), new T.MeshBasicMaterial({ map: tx, transparent: true }), { o: 0, s: 0 }); g.add(b); const gl = glow('#22D3C5', 6, .35); gl.scale.set(6, 3, 1); g.add(gl); const d = newDoc(); g.add(d.g); return { mo, t, tx, b, gl, d, z: zzz(g) };
})
};
// ---------- overlay ----------
const $ = (i) => document.getElementById(i), fl = $('fl'), cap = $('cap'), hook = $('hook'), big = $('big');
let flc = [], bg = null;
export const FL = (c, o) => { if (o > 0) flc.push([c, o]); };
export const BIG = (html, k = 1, y = 330, rot = 0) => { bg = [html, k, y, rot]; };
function buildCaps(w) { // phrases split at punctuation, then balanced groups of up to 3 words
  const ph = []; let c = []; w.forEach((x, i) => { c.push({ s: x[0].replace(/[\u064C-\u0652]/g, '').replace(/[.،…:«»]/g, ''), a: X(x[1]), b: X(x[2]) }); if (/[.،…؟!:]/.test(x[0]) || i === w.length - 1) { c.end = /[.…؟!:]/.test(x[0]); ph.push(c); c = []; } });
  const mg = []; ph.forEach(p => { const l = mg[mg.length - 1]; if (l && !l.end && (p.length === 1 || l.length === 1) && l.length + p.length <= 3 && p[0].a - l[l.length - 1].b < .3 && !/[؟!]/.test(l[l.length - 1].s)) { l.push(...p); l.end = p.end; } else { const q = [...p]; q.end = p.end; mg.push(q); } });
  const out = []; mg.forEach(p => { const n = Math.ceil(p.length / 3); for (let i = 0, k = 0; i < n; i++) { const e = Math.round(p.length * (i + 1) / n); out.push(p.slice(k, e)); k = e; } }); return out;
}

export const pool = [];
export function play(SH, cover, hookFn) {
  const DUR = window.DUR = MAP[MAP.length - 1][1] / CFG.sp; const CH = buildCaps(WORDS), COV = 4 / 30;
  const A = SH.map((x, i) => i ? X(x[0]) - .05 : 0); window.SHOTS = A; 
  window.render = (t) => {
    window.TT = t; flc = []; bg = null; pool.forEach(o => o.visible = false); Object.values(sets).forEach(q => q.g.visible = false); $('cov').style.display = 'none'; $('stamp').style.display = 'none'; hook.style.display = 'none'; $('lg').style.display = 'flex'; window.KICK = 0;
    if (t < COV) { cap.innerHTML = big.innerHTML = ''; fl.style.background = 'none'; $('cov').style.display = 'flex'; cover(); R.render(S, cam); return; }
    let i = SH.length - 1; while (i > 0 && A[i] > t + 1e-6) i--; const a = A[i], b = i + 1 < SH.length ? A[i + 1] : DUR, l = t - a;
    window.KICK = 7 * Math.exp(-l * 13) * (i % 2 ? 1 : -1); SH[i][1](clamp(l / (b - a)), l, t, b - a); R.render(S, cam);
    fl.style.background = flc.length ? flc.map(([c, o]) => { const h = parseInt(c.slice(1), 16), q = `rgba(${h >> 16},${h >> 8 & 255},${h & 255},${o})`; return `linear-gradient(${q},${q})`; }).join(',') : 'none';
    big.innerHTML = bg && bg[1] > 0 ? bg[0] : ''; if (bg) { big.style.top = bg[2] + 'px'; big.style.transform = `scale(${bg[1]}) rotate(${bg[3]}deg)`; }
    if (t < CFG.hookEnd) { hook.style.display = 'flex'; hookFn(hook, t); cap.innerHTML = ''; return; }
    let g = null; for (let k = 0; k < CH.length; k++) { const q = CH[k], n = CH[k + 1]; if (t >= q[0].a - .04 && t < Math.min(n ? n[0].a - .04 : 99, q[q.length - 1].b + .35)) g = q; }
    if (!g) cap.innerHTML = ''; else { cap.innerHTML = g.map(x => `<span class="${t >= x.a - .03 && t < x.b + .06 ? 'on' : ''} ${CFG.hot.includes(x.s.replace(/[!؟]/g, '')) ? 'hot' : ''}">${x.s}</span>`).join(' '); const k = back((t - g[0].a + .04) / .16); cap.style.transform = `scale(${.82 + .18 * k})`; }
  };
  window.ready = (async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode())); })();
}
