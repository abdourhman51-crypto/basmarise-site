// The clinic desk API (/clinic). Three kinds of callers:
//   staff      cookie br_clinic, set by ?a=login {login,password}. Every action is limited to their own clinic and role.
//   assistant  header x-crm-key + {client}: slots, book, move, state, context, due, told, followed.
//   agency     the CRM's own cookie: ?a=setup {client,name,doctor,login} creates a clinic, ?a=clinics lists them (counts only), ?a=setgoal, ?a=resetowner.
const crypto = require('crypto');
const { readOne, ensure, updateOne, readWhere, id } = require('./_lib/store');
const auth = require('./_lib/auth');
const A = require('./_lib/agenda');
const T = 'patients', DAY = 86400;

// (a deep copy: updateOne compares before and after, and a day's lists are changed in place)
const db = { get: x => readOne(T, x), ensure: r => ensure(T, r), change: (x, fn) => updateOne(T, x, r => fn(structuredClone(r))), find: (kind, client, range) => readWhere(T, { kind, client }, range) };
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => new Promise((ok, no) => crypto.scrypt(String(pw), salt, 32, (e, k) => e ? no(e) : ok(salt + ':' + k.toString('hex'))));
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const check = async (pw, saved) => same(await hash(pw, String(saved || 'x:').split(':')[0]), saved || '');
const secret = () => { if (process.env.CRM_SECRET) return process.env.CRM_SECRET; if (process.env.VERCEL) throw new Error('CRM_SECRET is missing'); return 'dev-secret'; };
const sign = v => crypto.createHmac('sha256', secret()).update('clinic|' + v).digest('base64url');
const easyPass = () => Array.from(crypto.randomBytes(10), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const loginOf = v => String(v ?? '').trim().toLowerCase();
const goodLogin = v => /^[a-z0-9._-]{4,40}$/.test(v);
const err = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };

function setCookie(res, u) {
  const exp = Math.floor(Date.now() / 1000) + 30 * DAY, v = `${u.id}.${u.v || 1}.${exp}`;
  res.setHeader('Set-Cookie', `br_clinic=${v}.${sign(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * DAY}${process.env.VERCEL ? '; Secure' : ''}`);
}
async function staff(req) {
  const m = (req.headers.cookie || '').split(/;\s*/).find(s => s.startsWith('br_clinic=')), [uid, ver, exp, sig] = m ? m.slice(10).split('.') : [];
  if (!sig || !same(sig, sign(`${uid}.${ver}.${exp}`)) || +exp < Date.now() / 1000) return null;
  const u = await readOne(T, uid);
  return u && u.kind === 'user' && u.active !== false && String(u.v || 1) === ver ? u : null; // a new password or a removed person closes old sessions
}
async function login(b) {
  const u = (await readWhere(T, { kind: 'user', login: loginOf(b.login) || '-' })).find(x => x.active !== false), now = Date.now();
  if (u && u.lock > now) err('جربت بزاف. استنى 15 دقيقة', 429);
  const ok = await check(b.password, u ? u.pass : ''); // same work whether the name exists or not
  if (!u || !ok) { if (u) await updateOne(T, u.id, x => { x.bad = (x.bad || 0) + 1; if (x.bad >= 8) { x.bad = 0; x.lock = now + 15 * 60000; } return x; }); err('الاسم ولا كلمة السر غالطين', 401); }
  if (u.bad || u.lock) await updateOne(T, u.id, x => { x.bad = 0; x.lock = 0; return x; });
  return u;
}
async function addUser(client, b) {
  const name = A.str(b.name, 60), log = loginOf(b.login), role = A.ROLES.includes(b.role) ? b.role : 'desk';
  if (!name) err('اكتب الاسم'); if (!goodLogin(log)) err('اسم الدخول: 4 حروف لاتينية ولا أرقام على الأقل، بلا فراغ');
  if ((await readWhere(T, { kind: 'user', login: log })).length) err('اسم الدخول هذا مستعمل، بدلو');
  const password = easyPass(), u = { id: 'u' + id(), kind: 'user', client, name, login: log, role, doc: role === 'dentist' || (role === 'owner' && b.doc !== false), pass: await hash(password), v: 1, active: true, created: new Date().toISOString() };
  await ensure(T, u); return { id: u.id, name, login: log, role, password };
}
const newPass = async uid => { const password = easyPass(), pass = await hash(password); const u = await updateOne(T, uid, x => { x.pass = pass; x.v = (x.v || 1) + 1; x.bad = 0; x.lock = 0; return x; }); return { login: u.login, name: u.name, password }; };

const STAFF = ['boot', 'days', 'book', 'walk', 'state', 'finish', 'move', 'block', 'unblock', 'people', 'history', 'savePerson', 'follow', 'followed', 'stats', 'saveClinic'];
const BOT = ['slots', 'book', 'move', 'state', 'context', 'due', 'told', 'followed'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex');
  try {
    if (req.method !== 'POST' || !/application\/json/.test(req.headers['content-type'] || '')) return res.status(405).json({ ok: false });
    const a = String(req.query.a || ''); let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } } b = b && typeof b === 'object' ? b : {};
    const send = data => res.json({ ok: true, data });
    if (a === 'login') { const u = await login(b); setCookie(res, u); return send(true); }
    if (a === 'logout') { res.setHeader('Set-Cookie', 'br_clinic=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return send(true); }

    if (['setup', 'clinics', 'setgoal', 'resetowner'].includes(a)) {
      if (!auth.isAuthed(req)) err('لازم تدخل للـCRM', 401);
      if (a === 'clinics') return send((await readWhere(T, { kind: 'clinic' })).map(c => ({ client: c.client, name: c.name, goal: c.goal })));
      const cl = await readOne('clients', String(b.client || '')); if (!cl) err('الزبون ماشي موجود', 404);
      if (a === 'setup') {
        if (await db.get('clinic-' + cl.id)) err('العيادة عندها نظام من قبل', 409);
        if (!goodLogin(loginOf(b.login))) err('اسم الدخول: 4 حروف لاتينية ولا أرقام على الأقل، بلا فراغ');
        const owner = await addUser(cl.id, { name: b.doctor || cl.owner || cl.business, login: b.login, role: 'owner' });
        await ensure(T, { ...A.newClinic(cl.id, cl.business), created: new Date().toISOString() }); return send(owner);
      }
      if (!(await db.get('clinic-' + cl.id))) err('العيادة مازال ما عندهاش نظام', 404);
      if (a === 'resetowner') return send(await newPass(((await readWhere(T, { kind: 'user', client: cl.id })).find(u => u.role === 'owner') || err('ما كانش طبيب مسؤول', 404)).id));
      const n = Math.min(1000, Math.max(0, Math.round(+b.n || 0))); if (n && !A.isDate(b.from)) err('اكتب نهار الإطلاق');
      return send((await updateOne(T, 'clinic-' + cl.id, c => { c.goal = n ? { n, from: b.from, days: Math.min(365, Math.max(1, +b.days || 30)) } : null; return c; })).goal);
    }

    const ctx = { now: Date.now(), id };
    if (auth.isMachine(req)) { if (!BOT.includes(a)) err('ممنوع', 403); const client = A.str(b.client, 60), out = await A.desk(db, { ...ctx, client, bot: true })[a](b);
      // the clinic's screen says "the assistant is working" only when it really called us lately
      await updateOne(T, 'clinic-' + client, c => { if (Date.now() - Date.parse(c.botSeen || 0) < 36e5) return null; c.botSeen = new Date().toISOString(); return c; }); return send(out); }
    const me = await staff(req); if (!me) return res.status(401).json({ ok: false, auth: false });
    const act = A.desk(db, { ...ctx, client: me.client, me });
    if (STAFF.includes(a)) return send(await act[a](b));
    if (a === 'mypass') { if (String(b.next || '').length < 8) err('كلمة السر: 8 حروف على الأقل'); if (!(await check(b.old, me.pass))) err('كلمة السر القديمة غالطة', 403); const pass = await hash(b.next); setCookie(res, await updateOne(T, me.id, x => { x.pass = pass; x.v = (x.v || 1) + 1; return x; })); return send(true); }
    if (me.role !== 'owner') err('هاذ الحاجة للطبيب المسؤول برك', 403);
    if (a === 'addUser') return send(await addUser(me.client, { ...b, role: b.role === 'dentist' ? 'dentist' : 'desk' }));
    if (a === 'userPass' || a === 'dropUser') {
      const u = await readOne(T, String(b.id || '')); if (!u || u.kind !== 'user' || u.client !== me.client || u.id === me.id) err('ماشي موجود', 404);
      if (a === 'userPass') return send(await newPass(u.id));
      const today = new Date().toISOString().slice(0, 10);
      if (u.doc && (await db.find('day', me.client, { from: today, to: A.addDays(today, 365) })).some(d => d.appts.some(x => x.doc === u.id && ['booked', 'confirmed'].includes(x.state)))) err('عندو مواعيد جاية. انقلهم لطبيب آخر الأول', 409);
      await updateOne(T, u.id, x => { x.active = false; x.v = (x.v || 1) + 1; return x; }); return send(true);
    }
    if (a === 'export') { // their data is theirs: everything, any time
      const people = await db.find('person', me.client), days = await db.find('day', me.client); return send({ people: people.map(({ name, phone, src, note, priv, created }) => ({ name, phone, src, note, priv, created })), visits: days.flatMap(d => d.appts.map(x => ({ date: d.date, start: x.start, name: x.name, phone: x.phone, svc: x.svc, state: x.state, src: x.src }))) });
    }
    return res.status(404).json({ ok: false });
  } catch (e) {
    if (!e.status) console.error('clinic', e);
    return res.status(e.status || 500).json({ ok: false, code: e.code || undefined, error: e.status ? e.message : 'خطأ في السيرفر، عاود جرب' });
  }
};
