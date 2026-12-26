// A partner who prospects one country with the same CRM, under their own name and password (app: /jo/). Their account is a row of
// `patients` with kind 'agent' (that table is never listed by the CRM). What they can see is decided in store.js (scope), not here.
const store = require('./store'), out = require('./outreach'), C = require('./clinic'), P = require('./pass');
const T = 'patients', KIND = 'agent', DAYS = 180, COOKIE = 'br_agent', sign = P.signer('agent');
const FINDS_A_DAY = Number(process.env.PARTNER_FINDS_A_DAY || 3); // each search is paid from the owner's Apify credit
const err = (m, status = 400) => { throw Object.assign(new Error(m), { status }); };
const put = (id, fn) => store.updateOne(T, id, r => fn(structuredClone(r)));

/* ---------- login ---------- */
// The login can be in Arabic. «عبد الله», «عبدالله» and «عبد  الله» are one person, and ١٢٣ is 123 whatever the keyboard.
const latin = v => String(v ?? '').replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15));
const keyOf = v => latin(v).toLowerCase().replace(/[\u064b-\u0652\u0640\s]/g, '').replace(/[أإآ]/g, 'ا');
const right = (typed, saved) => P.check(latin(typed), saved);
const checkPass = v => { if (String(v || '').length < 8) err('كلمة السر: 8 حروف على الأقل'); return latin(v).slice(0, 100); };
async function checkLogin(v, but) {
  const key = keyOf(v); if (!/^[a-z0-9\u0621-\u064a._-]{3,40}$/.test(key)) err('اسم الدخول: 3 حروف على الأقل');
  if ((await store.readWhere(T, { kind: KIND, login: key })).some(x => x.id !== but)) err('اسم الدخول هذا مستعمل، بدلو');
  return { login: key, shown: String(v).trim().replace(/\s+/g, ' ') };
}
function setCookie(res, u) {
  const exp = Math.floor(Date.now() / 1000) + DAYS * 86400, v = `${u.id}.${u.v || 1}.${exp}`;
  res.setHeader('Set-Cookie', `${COOKIE}=${v}.${sign(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${process.env.VERCEL ? '; Secure' : ''}`);
}
const clearCookie = res => res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
async function who(req) {
  const [uid, ver, exp, sig] = P.cookieOf(req, COOKIE).split('.');
  if (!sig || !P.same(sig, sign(`${uid}.${ver}.${exp}`)) || +exp < Date.now() / 1000) return null;
  const u = await store.readOne(T, uid);
  return u && u.kind === KIND && u.active !== false && String(u.v || 1) === ver ? u : null; // a new password or a stopped account closes old sessions
}
// PARTNER_FIRST = {"name","login","password"}: an account the owner asked for, opened by its first login. It is only made when no
// account has that login yet, so a password changed later, or a stopped account, stays as it is.
async function openFirst(b) {
  let f; try { f = JSON.parse(process.env.PARTNER_FIRST || ''); } catch { return; }
  if (!f || !f.login || keyOf(b.login) !== keyOf(f.login) || latin(b.password) !== latin(f.password)) return;
  if ((await store.readWhere(T, { kind: KIND, login: keyOf(f.login) })).length) return;
  await create(f, 'gfirst');
}
async function login(b) {
  await openFirst(b);
  const u = (await store.readWhere(T, { kind: KIND, login: keyOf(b.login) || '-' })).find(x => x.active !== false), now = Date.now();
  if (u && u.lock > now) err('جربت بزاف. استنى 15 دقيقة', 429);
  const ok = await right(b.password, u ? u.pass : ''); // same work whether the name exists or not
  if (!u || !ok) { if (u) await put(u.id, x => { x.bad = (x.bad || 0) + 1; if (x.bad >= 8) { x.bad = 0; x.lock = now + 15 * 60000; } return x; }); err('الاسم ولا كلمة السر غالطين', 401); }
  if (u.bad || u.lock) await put(u.id, x => { x.bad = 0; x.lock = 0; return x; });
  return u;
}

/* ---------- what the owner does with accounts ---------- */
const newPass = async (uid, typed) => {
  const password = typed ? checkPass(typed) : P.easyPass(), pass = await P.hash(password);
  const u = await put(uid, x => { x.pass = pass; x.v = (x.v || 1) + 1; x.bad = 0; x.lock = 0; return x; });
  return { user: u, login: u.shown || u.login, name: u.name, password };
};
async function create(b, uid) {
    const name = String(b.name || '').trim().slice(0, 60); if (!name) err('اكتب الاسم');
    const l = await checkLogin(b.login), password = b.password ? checkPass(b.password) : P.easyPass(), u = { id: uid || 'g' + store.id(), kind: KIND, name, ...l, country: 'JO', pass: await P.hash(password), v: 1, active: true, created: new Date().toISOString() };
    await store.ensure(T, u);
    await store.as(u.id, () => store.insert('settings', [{ id: 'set-' + u.id, name, market: C.JO_MARKET, total: '50', created: u.created, updated: u.created }]));
    return { id: u.id, name, login: l.shown, password };
}
async function manage(b) {
  if (b.do === 'add') return create(b);
  if (b.do) {
    const u = await store.readOne(T, String(b.id || '')); if (!u || u.kind !== KIND) err('الحساب مش موجود', 404);
    if (b.do === 'edit') { // another login, another password, or both
      const pass = b.password ? checkPass(b.password) : '', l = await checkLogin(b.login, u.id);
      await put(u.id, x => ({ ...x, ...l }));
      return pass ? { id: u.id, name: u.name, login: l.shown, password: (await newPass(u.id, pass)).password } : true;
    }
    if (b.do === 'newpass') { const { user, ...r } = await newPass(u.id); return r; }
    if (b.do === 'active') { await put(u.id, x => { x.active = !!b.on; x.v = (x.v || 1) + 1; return x; }); return true; }
    err('خطوة مش معروفة');
  }
  return Promise.all((await store.readWhere(T, { kind: KIND })).map(async u => {
    const rows = await store.as(u.id, () => store.readFields('leads', ['sent', 'replyAt', 'stage']));
    return { id: u.id, name: u.name, login: u.shown || u.login, active: u.active !== false, clinics: rows.length, sent: rows.filter(r => r.sent).length, replied: rows.filter(r => r.sent && r.replyAt).length };
  }));
}

/* ---------- finding clinics: Google Maps now, then the ad check ---------- */
const PLACE = { 'عمان': 'Amman', 'اربد': 'Irbid', 'الزرقاء': 'Zarqa', 'العقبه': 'Aqaba', 'السلط': 'Salt', 'مادبا': 'Madaba', 'الكرك': 'Al Karak', 'جرش': 'Jerash', 'المفرق': 'Mafraq', 'عجلون': 'Ajloun', 'معان': 'Maan', 'الطفيله': 'Tafilah' };
const WORDS = ['عيادة أسنان', 'مركز زراعة أسنان', 'تقويم أسنان', 'مركز طب أسنان', 'ابتسامة هوليود']; // dental clinics only
const AMMAN = ['', 'الصويفية', 'خلدا', 'عبدون', 'الدوار السابع', 'شارع الجامعة', 'طبربور', 'الجبيهة', 'مرج الحمام', 'شارع مكة', 'الشميساني', 'تلاع العلي', 'دابوق', 'ماركا', 'جبل الحسين'];
// A second search in the same city must not bring the same clinics again: the words move on, and in Amman the area too.
function planOf({ city = '', all, count }, turn) {
  const place = String(city).replace(/[,،].*$/, '').trim().slice(0, 60), key = C.norm(place), wide = all || !key || key === 'الاردن';
  const area = !wide && key === 'عمان' ? AMMAN[turn % AMMAN.length] : '';
  const step = area || (key === 'عمان' && !wide) ? Math.floor(turn / AMMAN.length) : turn;
  const queries = [WORDS[step % 5], WORDS[(step + 1) % 5]];
  const n = Math.min(40, Math.max(10, Number(count) || 20));
  return { city: wide ? 'الأردن' : place, where: wide ? 'Jordan' : `${PLACE[key] || place}, Jordan`, queries: queries.map(q => (area ? q + ' ' + area : q)), max: Math.ceil(n / queries.length), count: n };
}
async function find(me, b, day) {
  const key = C.norm(b.all ? 'الاردن' : b.city), left = me.finds && me.finds.day === day ? FINDS_A_DAY - me.finds.n : FINDS_A_DAY;
  if (left <= 0) err(`وصلت حد اليوم (${FINDS_A_DAY} بحوث). كمل غدوة`, 429);
  if ((me.runs || []).some(r => Date.now() - r.at < 10 * 6e4)) err('كاين بحث راه يخدم، استناه يكمل', 409);
  const plan = planOf(b, (me.turns || {})[key] || 0), run = await out.startMaps({ queries: plan.queries, city: plan.where, max: plan.max, exact: true });
  await put(me.id, x => {
    x.runs = [...(x.runs || []), { run: run.runId, city: plan.city, at: Date.now() }].slice(-5);
    x.finds = { day, n: (x.finds && x.finds.day === day ? x.finds.n : 0) + 1 };
    x.turns = { ...x.turns, [key]: ((x.turns || {})[key] || 0) + 1 };
    return x;
  });
  return { started: true, city: plan.city, count: plan.count, left: left - 1 };
}
// Brings in the searches that have finished. Called while the app refreshes; two calls at once never work on the same search.
async function collect(me, importLeads, adcheck) {
  for (const { run } of me.runs || []) {
    let mine = null;
    await put(me.id, x => { mine = null; const r = (x.runs || []).find(y => y.run === run); if (!r || r.busy > Date.now()) return x; r.busy = Date.now() + 25e3; mine = r; return x; });
    if (!mine) continue;
    const r = await out.mapsRun(run), over = !['READY', 'RUNNING', 'TIMING-OUT', 'ABORTING'].includes(r.status);
    if (!over && Date.now() - mine.at < 864e5) continue;
    if (r.items) await put(me.id, x => { x.runs.forEach(y => { if (y.run === run) y.busy = Date.now() + 18e4; }); return x; });
    const got = r.items ? await importLeads(out.normalisePlaces(r.items).leads.map(l => ({ ...l, market: C.JO_MARKET }))) : { added: 0, dup: 0, ids: [] };
    await put(me.id, x => { x.runs = (x.runs || []).filter(y => y.run !== run); x.last = { city: mine.city, added: got.added, dup: got.dup, ok: !!r.items, at: new Date().toISOString() }; return x; });
    if (got.ids.length) await adcheck(got.ids).catch(e => console.error('partner ad check', e.message));
  }
}
const searchOf = me => ({ running: (me.runs || []).map(r => ({ city: r.city, at: r.at })), last: me.last || null, left: Math.max(0, FINDS_A_DAY - (me.finds && me.finds.day === C.today() ? me.finds.n : 0)) });

module.exports = { right, who, login, setCookie, clearCookie, newPass, manage, find, collect, searchOf, planOf };
