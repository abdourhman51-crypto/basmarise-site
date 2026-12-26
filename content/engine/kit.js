// BasmaRise stick-doc engine: toon materials, outlines, stick characters, face decals, camera and caption helpers.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { T };
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const sm = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const back = (u) => { u = clamp(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const elastic = (u) => u <= 0 ? 0 : u >= 1 ? 1 : 1 + Math.pow(2, -9 * u) * Math.sin((u * 9 - .75) * 2.1);
export const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const noise = (t, s) => Math.sin(t * 1.7 + s) * .5 + Math.sin(t * 2.9 + s * 2.3) * .3 + Math.sin(t * 5.3 + s * 4.1) * .2;
// lub-dub, 72 bpm
export const beat = (t, bpm = 72) => { const p = (t * bpm / 60) % 1; return Math.exp(-p * 14) + .6 * (p > .28 ? Math.exp(-(p - .28) * 14) : 0); };

const grad = new T.DataTexture(new Uint8Array([90, 170, 225, 255]), 4, 1, T.RedFormat);
grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
const cache = {};
export const toon = (c, e = 0) => cache[c + '_' + e] ??= new T.MeshToonMaterial({ color: c, gradientMap: grad, emissive: c, emissiveIntensity: e });
export const flat = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });
export const outMat = (th = .0024, col = '#070d18') => cache['o' + th + col] ??= new T.ShaderMaterial({
  side: T.BackSide, uniforms: { th: { value: th }, c: { value: new T.Color(col) } },
  vertexShader: `uniform float th; void main(){
    #ifdef USE_INSTANCING
    mat4 m=modelViewMatrix*instanceMatrix; vec3 n=normalize(mat3(m)*normal);
    #else
    mat4 m=modelViewMatrix; vec3 n=normalize(normalMatrix*normal);
    #endif
    vec4 p=m*vec4(position,1.); p.xyz+=n*th*clamp(-p.z,.5,14.); gl_Position=projectionMatrix*p; }`,
  fragmentShader: `uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
export function M(geo, col, o = {}) {
  const m = new T.Mesh(geo, col.isMaterial ? col : toon(col, o.e || 0));
  if (o.o !== 0) { const k = new T.Mesh(geo, outMat(o.o || .0024)); m.add(k); m.ol = k; }
  m.castShadow = o.s !== 0; m.receiveShadow = o.r !== 0;
  if (o.p) m.position.set(...o.p); if (o.rot) m.rotation.set(...o.rot);
  if (o.sc) Array.isArray(o.sc) ? m.scale.set(...o.sc) : m.scale.setScalar(o.sc);
  return m;
}
export const box = (w, h, d, col, o = {}) => M(new RoundedBoxGeometry(w, h, d, 2, o.rad ?? Math.min(w, h, d) * .18), col, o);
export const sph = (r, col, o = {}) => M(new T.SphereGeometry(r, o.seg || 32, o.seg ? o.seg >> 1 : 20), col, o);
export function cylG(rt, rb, h, n = 24) {
  const b = Math.min(rt || .01, rb, h) * .15, p = [[0, -h / 2], [rb - b, -h / 2], [rb, -h / 2 + b], [Math.max(rt, .001), h / 2 - b], [Math.max(rt - b, 0), h / 2], [0, h / 2]];
  return new T.LatheGeometry(p.map(q => new T.Vector2(...q)), n);
}
export const cyl = (rt, rb, h, col, o = {}) => M(cylG(rt, rb, h, o.n), col, o);
export const G = (...a) => { const g = new T.Group(); a.forEach(x => g.add(x)); return g; };
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

// ---------- canvas textures ----------
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; tx.generateMipmaps = true;
  tx.draw = (...a) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); draw(x, w, h, ...a); tx.needsUpdate = true; };
  tx.key = null; tx.once = (k, ...a) => { if (k !== tx.key) { tx.key = k; tx.draw(...a); } };
  return tx;
}
export function rr(x, a, b, w, h, r, f, s, lw) { x.beginPath(); x.roundRect(a, b, w, h, r); if (f) { x.fillStyle = f; x.fill(); } if (s) { x.lineWidth = lw || 6; x.strokeStyle = s; x.stroke(); } }
export function txt(x, s, a, b, size, col, o = {}) {
  x.font = `${o.w || ''} ${size}px ${o.f || 'Lalezar'}`; x.textAlign = o.a || 'center'; x.textBaseline = 'middle'; x.direction = o.d || 'rtl';
  if (o.s) { x.lineJoin = 'round'; x.lineWidth = o.lw || size * .2; x.strokeStyle = o.s; x.strokeText(s, a, b); } x.fillStyle = col; x.fillText(s, a, b);
}
export function label(s, w, h, o = {}) {
  const k = 256, tx = canvasTex(w * k, h * k, (x, W, H) => { if (o.bg) rr(x, 6, 6, W - 12, H - 12, o.r ?? H * .2, o.bg, o.bd, o.bw || 10); txt(x, s, W / 2, H / 2 + H * .04, o.size || H * .62, o.c || '#fff', { s: o.s, f: o.f, lw: o.lw }); });
  tx.draw(); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tx, transparent: true, side: o.side || T.FrontSide, depthWrite: !!o.bg }));
  return m;
}
export const glowTex = canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
glowTex.draw();
export function glow(col, s, o = 1, dt = true) { const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: col, blending: T.AdditiveBlending, transparent: true, opacity: o, depthWrite: false, depthTest: dt })); m.scale.setScalar(s); return m; }

// ---------- faces ----------
const INK = '#0a1220';
export function drawFace(x, W, H, f) {
  const k = W / 512; x.scale(k, k); x.lineCap = 'round'; x.lineJoin = 'round';
  const e = f.eye || 'open', [lx, ly] = f.look || [0, 0], ink = f.ink || INK;
  for (const s of [-1, 1]) {
    const ex = 256 + s * 82, ey = 218; x.strokeStyle = ink; x.fillStyle = ink; x.lineWidth = 15;
    if (e === 'closed' || e === 'happy') { x.beginPath(); x.arc(ex, ey + (e === 'happy' ? 18 : -14), 36, e === 'happy' ? Math.PI * 1.1 : Math.PI * .1, e === 'happy' ? Math.PI * 1.9 : Math.PI * .9); x.stroke(); }
    else if (e === 'x') { x.beginPath(); x.moveTo(ex - s * 34, ey - 28); x.lineTo(ex + s * -(-22), ey); x.lineTo(ex - s * 34, ey + 28); x.stroke(); }
    else {
      const w = e === 'wide' ? 54 : e === 'half' ? 44 : 42, h = e === 'wide' ? 66 : e === 'half' ? 26 : 54;
      if (f.white || e === 'wide' || e === 'half') { x.beginPath(); x.ellipse(ex, ey, w, h, 0, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 11; x.stroke(); x.save(); x.clip(); x.beginPath(); x.ellipse(ex + lx * 20, ey + ly * 24, f.pup || (e === 'wide' ? 17 : 22), f.pup || (e === 'wide' ? 17 : 24), 0, 0, 7); x.fillStyle = ink; x.fill(); x.restore(); }
      else { x.beginPath(); x.ellipse(ex + lx * 14, ey + ly * 14, 24, 36, 0, 0, 7); x.fill(); x.beginPath(); x.arc(ex + lx * 14 + 8, ey + ly * 14 - 14, 8, 0, 7); x.fillStyle = '#fff'; x.fill(); }
    }
    if (f.brow != null) { const by = ey - 86 - (f.bh || 0); x.strokeStyle = ink; x.lineWidth = 17; x.beginPath(); x.moveTo(ex - s * 42, by + f.brow * 26); x.quadraticCurveTo(ex, by - 12, ex + s * 42, by - f.brow * 22); x.stroke(); }
    if (f.tear) { x.fillStyle = '#6fd0ff'; x.strokeStyle = ink; x.lineWidth = 6; const ty = ey + 60 + ((f.tear * 120 + (s > 0 ? 50 : 0)) % 120); x.beginPath(); x.ellipse(ex + s * 26, ty, 12, 18, 0, 0, 7); x.fill(); x.stroke(); }
    if (f.blush) { x.fillStyle = `rgba(255,110,120,${f.blush})`; x.beginPath(); x.ellipse(ex + s * 46, ey + 78, 36, 22, 0, 0, 7); x.fill(); }
  }
  const my = 348, mo = f.mo ?? .5; x.strokeStyle = ink; x.lineWidth = 15; x.fillStyle = '#5b0f1e';
  const m = f.mouth || 'flat';
  if (m === 'none') { } else if (m === 'smile') { x.beginPath(); x.arc(256, my - 60, 82, Math.PI * .2, Math.PI * .8); x.stroke(); }
  else if (m === 'sad') { x.beginPath(); x.arc(256, my + 62, 70, Math.PI * 1.22, Math.PI * 1.78); x.stroke(); }
  else if (m === 'flat') { x.beginPath(); x.moveTo(212, my); x.lineTo(300, my - 4); x.stroke(); }
  else if (m === 'wavy') { x.beginPath(); x.moveTo(186, my); for (let i = 0; i <= 20; i++) x.lineTo(186 + i * 7, my + Math.sin(i * .95 + (f.ph || 0)) * 12); x.stroke(); }
  else if (m === 'grin') { x.beginPath(); x.moveTo(166, my - 34); x.quadraticCurveTo(256, my - 14, 346, my - 34); x.quadraticCurveTo(330, my + 52 * mo * 2, 256, my + 54 * mo * 2); x.quadraticCurveTo(182, my + 52 * mo * 2, 166, my - 34); x.fillStyle = f.teeth === 0 ? '#5b0f1e' : '#fff'; x.fill(); x.stroke(); if (f.teeth !== 0) { x.lineWidth = 6; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(256 + i * 32, my - 22); x.lineTo(256 + i * 30, my + 40 * mo * 2 - Math.abs(i) * 8); x.stroke(); } } }
  else { // open mouth: 'o' or 'scream'
    const w = m === 'o' ? 30 + 16 * mo : 60 + 34 * mo, h = m === 'o' ? 20 + 40 * mo : 24 + 96 * mo, cy = my + h * .25;
    x.beginPath(); x.ellipse(256, cy, w, h, 0, 0, 7); x.fillStyle = f.dark || '#3d0a15'; x.fill(); x.save(); x.clip();
    if (m === 'scream') { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(256 - w, cy - h - 10, w * 2, 10 + h * .34, 14); x.fill(); x.fillStyle = '#e0556b'; x.beginPath(); x.ellipse(256, cy + h * .95, w * .72, h * .5, 0, 0, 7); x.fill(); }
    x.restore(); x.beginPath(); x.ellipse(256, cy, w, h, 0, 0, 7); x.lineWidth = 15; x.stroke();
  }
}
const quant = (f) => JSON.stringify(f, (k, v) => typeof v === 'number' ? Math.round(v * 25) / 25 : v);
export function faceOn(r, res = 512, wide = 1.9, geo) {
  const tx = canvasTex(res, res, drawFace);
  const m = new T.Mesh(geo || new T.SphereGeometry(r * 1.012, 28, 20, Math.PI / 2 - wide / 2, wide, Math.PI / 2 - wide / 2, wide), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
  m.renderOrder = 2; m.set = (f) => tx.once(quant(f), f); return m;
}

// ---------- limbs, two-bone IK with cartoon stretch ----------
const UP = V(0, 1, 0), UC = new T.CylinderGeometry(1, 1, 1, 14, 1, true), US = new T.SphereGeometry(1, 16, 12);
export class Limb {
  constructor(g, col, r, len, endR = 0, endCol) {
    this.r = r; this.len = len; this.c = [M(UC, col), M(UC, col)]; this.j = M(US, col, { sc: r }); this.s = M(US, col, { sc: r }); this.e = M(US, endCol || col, { sc: endR || r });
    this.all = [...this.c, this.j, this.s, this.e]; g.add(...this.all);
  }
  set(a, b, pole) {
    a = V(...a); b = V(...b); const d = b.clone().sub(a), D = Math.max(d.length(), 1e-3), h = this.len / 2; d.divideScalar(D);
    const p = V(...pole); p.addScaledVector(d, -p.dot(d)); p.normalize();
    const off = D < this.len ? Math.sqrt(h * h - D * D / 4) : 0, mid = a.clone().add(b).multiplyScalar(.5).addScaledVector(p, off);
    [[a, mid], [mid, b]].forEach(([u, v], i) => { const c = this.c[i], q = v.clone().sub(u), l = Math.max(q.length(), 1e-3); c.position.copy(u).add(v).multiplyScalar(.5); c.quaternion.setFromUnitVectors(UP, q.divideScalar(l)); c.scale.set(this.r, l, this.r); });
    this.s.position.copy(a); this.j.position.copy(mid); this.e.position.copy(b);
  }
  vis(v) { this.all.forEach(o => o.visible = v); }
}
const torsoG = (() => { const p = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; p.push(new T.Vector2(Math.cos(a) * .2, -.5 + .16 + Math.sin(a) * .16)); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push(new T.Vector2(Math.cos(a) * .14, .5 - .14 + Math.sin(a) * .14)); } p[0].x = 0; p[p.length - 1].x = 0; return new T.LatheGeometry(p, 24); })();

// ---------- stick person ----------
export class Man {
  constructor(o = {}) {
    const g = this.g = new T.Group(), sk = o.skin || '#ffffff'; this.o = o;
    this.torso = M(torsoG, o.shirt || sk); g.add(this.torso);
    const lr = o.lr || .045;
    this.al = new Limb(g, o.sleeve || sk, lr, .72, .068, sk); this.ar = new Limb(g, o.sleeve || sk, lr, .72, .068, sk);
    this.ll = new Limb(g, o.pants || sk, lr * 1.1, .8, .085, o.shoe || sk); this.lr = new Limb(g, o.pants || sk, lr * 1.1, .8, .085, o.shoe || sk);
    const H = this.head = new T.Group(); g.add(H); const R = this.R = .31;
    this.skull = sph(R, sk, { seg: 40, e: o.e || 0 }); H.add(this.skull); this.face = faceOn(R, o.res || 512); H.add(this.face);
    this.neck = M(UC, sk); g.add(this.neck);
    if (o.cap) { const c = new T.Group(); c.add(M(new T.TorusGeometry(R * .84, .055, 12, 32), '#f4f1ff', { rot: [Math.PI / 2, 0, 0], p: [0, .17, 0] })); c.add(cyl(.02, R * .82, .3, o.cap, { p: [0, .31, 0] })); c.add(cyl(.02, .1, .26, o.cap, { p: [.12, .42, 0], rot: [0, 0, -1.9] })); c.add(sph(.065, '#f4f1ff', { p: [.25, .37, 0] })); c.rotation.x = -.18; H.add(c); this.capG = c; }
    if (o.doctor) {
      this.scarf = M(new T.TorusGeometry(.14, .062, 12, 28), '#22D3C5'); g.add(this.scarf);
      this.tail = box(.1, .36, .05, '#22D3C5', { rad: .024 }); g.add(this.tail);
      const b = M(new T.TorusGeometry(R * .96, .022, 8, 40), '#33455c', { rot: [Math.PI / 2 - .12, 0, 0], p: [0, .12, 0] }); H.add(b); H.add(cyl(.085, .085, .03, '#dff3ff', { rot: [Math.PI / 2 - .25, 0, 0], p: [0, .2, R * .93], e: .35 }));
    }
    if (o.hair) { for (let i = 0; i < 5; i++) H.add(sph(.13, o.hair, { p: [Math.cos(i * .7 + .2) * .24, .2 + Math.sin(i * .7 + .2) * .12, -.06] })); H.add(sph(.11, o.hair, { p: [0, .34, -.12] })); }
    if (o.bolt) for (const s of [-1, 1]) { const b = G(box(.05, .2, .05, o.bolt, { rot: [0, 0, s * -.6], p: [s * .05, .08, 0], e: .4 }), box(.05, .2, .05, o.bolt, { rot: [0, 0, s * .5], p: [s * .06, .24, 0], e: .4 })); b.position.set(s * .1, .24, 0); H.add(b); }
    // sore cheek
    this.cheek = sph(.13, '#ff7d86', { p: [-.21, -.12, .17], o: 0, s: 0 }); this.cheek.visible = false; H.add(this.cheek);
    this.cg = glow('#ff2a2a', .9, 0); this.cg.position.set(-.26, -.12, .28); H.add(this.cg);
  }
  // p: hip, chest, head positions; fwd/up of head; hands hl, hr; feet fl, fr; poles
  pose(p, f) {
    const hip = p.hip || [0, .8, 0], ch = p.chest || [hip[0], hip[1] + .5, hip[2]], hd = p.head || [ch[0], ch[1] + .4, ch[2]], fat = p.fat || 1;
    const a = V(...hip), b = V(...ch), d = b.clone().sub(a), l = d.length();
    this.torso.position.copy(a).addScaledVector(d, .5); this.torso.quaternion.setFromUnitVectors(UP, d.clone().normalize()); this.torso.scale.set(fat * 1.05, l + .2, fat * 1.05);
    const fw = V(...(p.fwd || [0, 0, 1])).normalize(), up = V(...(p.up || [0, 1, 0])), sx = up.clone().cross(fw).normalize(); up.copy(fw).cross(sx);
    this.head.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(sx, up, fw)); this.head.position.set(...hd); this.head.scale.setScalar(p.hs || 1);
    const h = V(...hd), n = h.clone().sub(b), nl = Math.max(n.length(), .01); this.neck.position.copy(b).add(h).multiplyScalar(.5); this.neck.quaternion.setFromUnitVectors(UP, n.normalize()); this.neck.scale.set(.05, nl, .05);
    const S = p.side ? V(...p.side) : V(1, 0, 0), w = .13 * fat, sh = b.clone().addScaledVector(d.clone().normalize(), .02);
    const pt = (o, s, k) => o.clone().addScaledVector(S, s * k).toArray();
    const HL = p.hl || [ch[0] + .3, ch[1] - .5, ch[2] + .1], HR = p.hr || [ch[0] - .3, ch[1] - .5, ch[2] + .1];
    this.al.set(pt(sh, 1, w), HL, p.pl || [.6, -.5, -.3]); this.ar.set(pt(sh, -1, w), HR, p.pr || [-.6, -.5, -.3]);
    this.ll.set(pt(a, 1, .1), p.fl || [hip[0] + .14, .08, hip[2]], p.kl || [.15, 0, 1]); this.lr.set(pt(a, -1, .1), p.fr || [hip[0] - .14, .08, hip[2]], p.kr || [-.15, 0, 1]);
    if (this.scarf) { this.scarf.position.copy(b).addScaledVector(d.clone().normalize(), .1); this.scarf.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize()); this.tail.position.copy(b).add(V(.07, -.1, .19)); this.tail.rotation.z = .12 + (p.sw || 0); }
    const c = p.ache || 0; this.cheek.visible = c > 0; this.cheek.scale.setScalar(.35 + .85 * c); this.cg.material.opacity = Math.min(1, c * .85); this.cg.scale.setScalar(.6 + .5 * c);
    if (f) this.face.set(f);
  }
}
// ---------- round creatures (blood, decay) ----------
export class Blob {
  constructor(col, r = .4, o = {}) {
    const g = this.g = new T.Group(); this.r = r; this.b = new T.Group(); g.add(this.b);
    let geo = new T.SphereGeometry(r, 44, 30);
    if (o.bumpy) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)), n = v.clone().normalize(); const k = 1 + .1 * Math.sin(n.x * 9 + 1) * Math.sin(n.y * 8 + 2) * Math.sin(n.z * 9); P.setXYZ(i, v.x * k, v.y * k, v.z * k); } geo.computeVertexNormals(); }
    this.b.add(M(geo, col, { e: o.e || 0 })); this.face = faceOn(r * (o.bumpy ? 1.06 : 1.005), 512, 1.8); this.b.add(this.face);
    if (o.spikes) for (let i = 0; i < 9; i++) { const a = -.95 + i * .24, z = (i % 3 - 1) * .5, d = V(Math.sin(a), Math.cos(a), -.25 + z * .5).normalize(); const s = cyl(.004, r * .17, r * .5, o.spikes, { n: 10 }); s.position.copy(d).multiplyScalar(r * 1.1); s.quaternion.setFromUnitVectors(UP, d); this.b.add(s); }
    const lc = o.limb || col; this.al = new Limb(g, lc, r * .11, r * 1.5, r * .2); this.ar = new Limb(g, lc, r * .11, r * 1.5, r * .2); this.ll = new Limb(g, lc, r * .12, r * .8, r * .22); this.lr = new Limb(g, lc, r * .12, r * .8, r * .22);
  }
  pose(p, f) {
    const r = this.r, y = p.y ?? r * 1.6, s = p.s || [1, 1, 1], x = p.x || 0, z = p.z || 0; this.b.position.set(x, y, z); this.b.scale.set(...s); this.b.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
    this.al.set([x + r * .85 * s[0], y, z], p.hl || [x + r * 1.7 * s[0], y - r * .7, z + .1], [.4, -1, 0]); this.ar.set([x - r * .85 * s[0], y, z], p.hr || [x - r * 1.7 * s[0], y - r * .7, z + .1], [-.4, -1, 0]);
    this.ll.set([x + r * .4, y - r * .8 * s[1], z], p.fl || [x + r * .45, r * .2, z + .06], [0, 0, 1]); this.lr.set([x - r * .4, y - r * .8 * s[1], z], p.fr || [x - r * .45, r * .2, z + .06], [0, 0, 1]);
    if (f) this.face.set(f);
  }
}
// ---------- tooth ----------
export function toothGeo(w = 1, h = 1, d = .9) {
  const g = new RoundedBoxGeometry(w, h, d, 7, .3 * Math.min(w, h)), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const u = y / h + .5; const k = .84 + .2 * Math.sin(u * 2.2); if (y > 0) y += (.075 * Math.cos(x / w * Math.PI * 4) - .02) * Math.pow(y / (h / 2), 3) * h * Math.max(0, 1); P.setXYZ(i, x * k, y, z * k); }
  g.computeVertexNormals(); return g;
}
export class Tooth {
  constructor(o = {}) {
    const g = this.g = new T.Group(); this.b = new T.Group(); g.add(this.b); this.mat = new T.MeshToonMaterial({ color: '#fffdf5', gradientMap: grad, emissive: '#ff2a2a', emissiveIntensity: 0 });
    this.b.add(M(toothGeo(1.05, 1.05, .9), this.mat, { p: [0, .62, 0] }));
    if (o.roots !== 0) for (const s of [-1, 1]) this.b.add(cyl(.24, .07, .8, this.mat, { p: [s * .25, -.2, 0], rot: [0, 0, s * -.12] }));
    if (!o.mute) { this.face = faceOn(1, 512, 1.8, new T.PlaneGeometry(.88, .88)); this.face.position.set(0, .6, .475); this.b.add(this.face); this.al = new Limb(g, '#fffdf5', .05, .8, .08); this.ar = new Limb(g, '#fffdf5', .05, .8, .08); }
  }
  pose(p, f) { this.b.scale.set(...(p.s || [1, 1, 1])); this.b.rotation.z = p.rz || 0; this.mat.emissiveIntensity = p.red || 0; if (this.al) { this.al.set([.46, .6, 0], p.hl || [.75, .15, .15], [1, -.4, 0]); this.ar.set([-.46, .6, 0], p.hr || [-.75, .15, .15], [-1, -.4, 0]); } if (f) this.face.set(f); }
}
export function stars(n, R, seed = 1) { const p = []; for (let i = 0; i < n; i++) { const a = rnd(i + seed) * 6.28, e = .05 + rnd(i * 3 + seed) * 1.3; p.push(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return new T.Points(g, new T.PointsMaterial({ color: '#dfe8ff', size: 4, sizeAttenuation: false, fog: false })); }
export function moon(r = 1.6) { const c = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ color: '#fff3cf', fog: false })); const h = glow('#9fb7ff', r * 7, .55); h.material.fog = false; const g = G(h, c); for (const [x, y, q] of [[-.4, .3, .25], [.3, -.35, .32], [.45, .4, .16]]) { const k = new T.Mesh(new T.CircleGeometry(r * q, 24), new T.MeshBasicMaterial({ color: '#ecd9a4', fog: false })); k.position.set(x * r, y * r, .02); g.add(k); } return g; }
export function inst(geo, col, n, o = {}) { const mt = col.isMaterial ? col : toon(col, o.e || 0), m = new T.InstancedMesh(geo, mt, n), k = o.o === 0 ? null : new T.InstancedMesh(geo, outMat(.002), n); m.frustumCulled = false; m.castShadow = !!o.s; const g = G(m); if (k) { k.instanceMatrix = m.instanceMatrix; k.frustumCulled = false; g.add(k); } const D = new T.Object3D(); g.put = (i, p, r, s) => { D.position.set(...p); D.rotation.set(...(r || [0, 0, 0])); Array.isArray(s) ? D.scale.set(...s) : D.scale.setScalar(s ?? 1); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.instanceMatrix.needsUpdate = true; }; g.im = m; g.im2 = k; return g; }
