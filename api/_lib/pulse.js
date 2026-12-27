// «وين رانا دروك»: brings the numbers of our channels and the answers of the comment filter from Zernio, keeps them, and lets
// learn.js judge them. No AI anywhere. Rows live in the `patients` table with kind 'pulse' (no list action ever returns that table):
//   config · accounts · post · person · lesson.
// A patient is kept WITHOUT a name or a handle: answers only, under a one-way code. A clinic becomes a lead in the CRM.
const crypto = require('crypto');
const { as, read, readWhere, readOne, insert, ensure, update, updateOne, usingSupabase } = require('./store');
const C = require('./clinic'), L = require('./learn'), sources = require('./sources'), course = require('./course');
const T = 'patients', KIND = 'pulse', API = 'https://api.zernio.com/v2';
const KEYS = () => [process.env.ZERNIO_API_KEY, process.env.ZERNIO_API_KEY_2].filter(Boolean);
const PLATFORMS = ['instagram', 'tiktok', 'youtube'];
const OURS = a => PLATFORMS.includes(a.platform) && (a.platform === 'youtube' || /basma|hikayat/i.test(a.username || ''));
const TAG_P = 'مهتم بأسنانه', TAG_C = 'عيادة', HOT = 'عيادة دافئة';
const code = s => crypto.createHmac('sha256', process.env.CRM_SECRET || 'dev-secret').update('pulse' + s).digest('hex').slice(0, 20);
const cut = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

const rows = () => readWhere(T, { kind: KIND });
async function put(list) {
  if (!list.length) return;
  const now = new Date().toISOString(); list.forEach(r => { r.kind = KIND; r.updated = now; r.created = r.created || now; });
  if (usingSupabase()) return insert(T, list);
  await update(T, all => { const by = new Map(all.map(r => [r.id, r])); list.forEach(r => by.set(r.id, r)); return { rows: [...by.values()], result: null }; });
}

/* ---------- Zernio ---------- */
async function zget(key, path) {
  const r = await fetch(API + path, { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('zernio ' + r.status);
  return r.json();
}
async function pages(key, path, max = 10) {
  const out = []; let cursor = '';
  for (let i = 0; i < max; i++) {
    const j = await zget(key, path + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
    out.push(...(j.data || [])); cursor = j.pagination?.nextCursor || ''; if (!cursor) break;
  }
  return out;
}
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);

async function syncPosts(old) {
  const have = new Map(old.map(r => [r.id, r])), accounts = [], fresh = [], errors = [];
  for (const key of KEYS()) {
    try {
      for (const a of (await pages(key, '/accounts?limit=100', 5)).filter(OURS)) {
        // the first time everything of the last 90 days, then what can still move
        const known = old.some(r => r.type === 'post' && r.account === a.id), from = isoDay(Date.now() - (known ? 45 : 90) * L.DAY);
        const posts = await pages(key, `/metrics/posts?accountId=${a.id}&fromDate=${from}&include=post&limit=50`, 12);
        for (const p of posts) {
          const id = `pulse-post-${p.externalPostId || p.postId}`, m = p.metrics || {}, was = have.get(id) || {}; if (!p.publishedAt || id.endsWith('undefined')) continue;
          fresh.push({ ...was, id, type: 'post', account: a.id, platform: p.platform, at: p.publishedAt, url: p.platformPostUrl || was.url || '', text: cut2(p.post?.content ?? p.post?.text) || was.text || '',
            views: num(m.views), likes: num(m.likes), comments: num(m.comments), shares: num(m.shares), saves: num(m.saves), follows: num(m.follows),
            watch: Math.round(num(m.averageWatchTime) / 100) / 10, skip: p.platform === 'instagram' && num(m.averageWatchTime) > 0 && m.skipRate != null ? Math.round(num(m.skipRate) * 10) / 10 : null });
        }
        const days = await pages(key, `/metrics/accounts?accountId=${a.id}&granularity=day&fromDate=${isoDay(Date.now() - 30 * L.DAY)}&limit=100`, 3).catch(() => []);
        accounts.push({ id: a.id, platform: a.platform, username: cut(a.username, 60), followers: num(a.followersCount), series: days.map(d => [d.date, num(d.metrics?.followers)]).filter(d => d[0]) });
      }
    } catch (e) { errors.push(String(e.message).slice(0, 80)); }
  }
  const saved = have.get('pulse-accounts') || { id: 'pulse-accounts', type: 'accounts', list: [] };
  if (accounts.length) {
    const before = new Map((saved.list || []).map(a => [a.id, a]));
    saved.list = accounts.map(a => { const s = new Map([...(before.get(a.id)?.series || []), ...a.series]); return { ...a, series: [...s].sort((x, y) => x[0].localeCompare(y[0])).slice(-740) }; });
    for (const b of before.values()) if (!accounts.some(a => a.id === b.id) && errors.length) saved.list.push(b); // one key failed: keep what we knew
  }
  await put([...fresh, ...(accounts.length ? [saved] : [])]);
  return { posts: fresh.length, errors };
}
const cut2 = s => String(s ?? '').replace(/[<>]/g, ' ').trim().slice(0, 500); // keeps the line breaks: the first line is the hook

/* ---------- the comment filter: people and clinics ---------- */
const OPTIONS = {
  topic: [['ألم أو حساسية', /^[1١]$|ألم|حساسي|وجع/], ['شكل الابتسامة', /^[2٢]$|ابتسام|لون|تبييض/], ['الخوف من الطبيب', /^[3٣]$|خاف|خوف/], ['أسنان الطفل', /^[4٤]$|طفل|ولد|بنتي/]],
  barrier: [['السعر', /سعر|غالي|فلوس|تكلف/], ['الوقت', /وقت|مشغول/], ['الخوف', /خوف|خاف/], ['ما يعرفش شكون يختار', /أختار|اختار|أعرف من/], ['ما يحسش بلي يحتاج', /أحتاج|احتاج|أحس/], ['يزور بانتظام', /لا شيء|أزور/]],
  choice: [['نصيحة شخص يعرفو', /نصيحة|أعرفه|صديق/], ['تقييمات الناس', /تقييم/], ['حساب العيادة', /حساب|انستا|إنستا/], ['خبرة الطبيب', /خبرة/], ['القرب من البيت', /قرب|قريب/], ['السعر', /سعر/]],
};
const DETAIL = ['مع البارد أو الحار', 'عند المضغ', 'في الليل', 'طوال الوقت', 'اللون', 'ترتيب الأسنان', 'سن ناقص', 'أنظر فقط', 'الإبرة', 'صوت الجهاز', 'تجربة قديمة', 'أن يؤلمني', 'أول زيارة له', 'يخاف من الطبيب', 'تسوس', 'لا يحب الفرشاة'];
// Only the ready-made answers are kept. What a person typed freely may hold anything about them: it stays in the inbox.
const pick = (k, v) => { const s = cut(v, 200); return !s ? '' : (OPTIONS[k].find(([, re]) => re.test(s)) || ['كلام آخر'])[0]; };
const pickDetail = v => { const s = cut(v, 60); return !s ? '' : DETAIL.includes(s) ? s : 'كلام آخر'; };
const WORDS = [['ليل', /ليل/], ['حلوى', /حلوى|حلوي/], ['دودة', /دود/], ['سيرك', /سيرك/], ['حلاق', /حلاق/], ['طقم', /طقم/], ['فرشاة', /فرشا/], ['رائحة', /رائح|رايح/], ['شمس', /شمس/], ['ضحك', /ضحك/], ['أسود', /[أا]سود/], ['معجون', /معجون/], ['صورة', /صور/], ['شمع', /شمع/]];
const word = v => (cut(v, 100) ? (WORDS.find(([, re]) => re.test(v)) || ['كلمة أخرى'])[0] : '');

async function tell(p, lead) { // one message to the owner's Telegram, through n8n
  const secret = process.env.N8N_SECRET, url = process.env.N8N_NOTIFY_URL || (/basmarise-ai/.test(process.env.N8N_AI_URL || '') ? process.env.N8N_AI_URL.replace('basmarise-ai', 'basmarise-notify') : '');
  if (!url || !secret) return false;
  const text = `🦷 عيادة تستنى ردك\n${lead.business}${lead.city ? ' · ' + lead.city : ''}\n${p.pain ? 'اللي يتعبها: ' + p.pain : 'أخذت البطاقة وما كملتش'}\n${lead.instagram ? 'إنستغرام: @' + lead.instagram + '\n' : ''}افتحها: https://basmarise.com/crm/#/clinic/${lead.id}`;
  try { return (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify({ kind: 'clinic', text }), signal: AbortSignal.timeout(15000) })).ok; } catch { return false; }
}
async function clinicLead(c, f, was) {
  const info = cut(f.clinic_info, 200), pain = cut(f.clinic_pain, 300), ig = C.igHandle(f.clinic_handle || '') || '', at = c.lastMessageReceivedAt || c.updatedAt || new Date().toISOString();
  const [name, ...rest] = info.split(/\s*(?:[،,\n|]|\s-\s|\sفي\s)\s*/).filter(Boolean), said = pain ? 'اللي يتعبهم: ' + pain : info ? 'عرّفو بروحهم: ' + info : 'أخذو البطاقة من فيديو';
  if (was?.lead) { // more was said since: the same clinic moves on, it is never added twice
    await updateOne('leads', was.lead, l => ({ ...l, replyText: said, replyAt: at, snooze: '', ...(l.stage === C.NEW || l.stage === C.SENT || !l.stage ? { stage: C.REPLIED } : {}), ...(name && l.business === was.name ? { business: cut(name, 120), city: l.city || cut(rest[0], 60) } : {}), answered: '', updated: new Date().toISOString() }));
    return { lead: was.lead, name: name ? cut(name, 120) : was.name, pain };
  }
  if (ig) { const m = await course.inbound({ instagram: ig, text: said, channel: 'إنستغرام' }).catch(() => null); if (m?.matched) return { lead: m.lead.id, name: m.lead.business, pain }; }
  const now = new Date().toISOString(), lead = { id: 'ig-' + code(c.id), created: now, updated: now, business: cut(name || c.name || (ig && '@' + ig) || 'عيادة من إنستغرام', 120), city: cut(rest[0], 60), source: 'فيديوهات إنستغرام', stage: C.REPLIED,
    instagram: ig, channel: 'إنستغرام', replyText: said, replyAt: at, answered: '', notes: `${isoDay(Date.now())}: علّق على فيديو${f.clinic_source ? ' «' + cut(f.clinic_source, 60) + '»' : ''} وأخذ البطاقة.${info ? ' كتب: ' + info : ''}` };
  await ensure('leads', lead);
  return { lead: lead.id, name: lead.business, pain };
}
async function syncPeople(old) {
  const key = KEYS()[0]; if (!key) return { people: 0, clinics: 0 };
  const have = new Map(old.filter(r => r.type === 'person').map(r => [r.id, r])), out = []; let clinics = 0;
  for (const c of await pages(key, '/contacts?limit=100&platform=instagram', 30)) {
    const tags = c.tags || [], f = c.customFields || {}, isC = tags.includes(TAG_C) || tags.includes(HOT), isP = tags.includes(TAG_P); if (!isC && !isP) continue;
    const id = 'pulse-p-' + code(c.id), was = have.get(id), at = was?.at || c.lastMessageReceivedAt || c.createdAt || new Date().toISOString();
    if (isC) {
      const quiet = Date.now() - Date.parse(c.lastMessageReceivedAt || c.updatedAt || at) > 23 * 36e5;
      const sig = code([f.clinic_info, f.clinic_pain].join('|')), r = { ...was, id, type: 'person', who: 'clinic', at, sig, word: word(f.clinic_source), hot: tags.includes(HOT) };
      if (!f.clinic_info && !quiet && !was?.lead) { if (!was) out.push({ ...r, sig: '' }); continue; } // still talking to the filter: wait for the name
      if (was?.lead && was.sig === sig && (was.told || num(was.tries) >= 5)) continue;
      if (!was?.lead || was.sig !== sig) { Object.assign(r, await as('', () => clinicLead(c, f, was))); clinics++; if (f.clinic_pain && !was?.pain) { r.told = ''; r.tries = 0; } }
      if (!r.told && !(r.hot || quiet)) { if (was?.sig === sig) continue; } // the filter is still talking to them
      else if (!r.told) { const lead = await as('', () => readOne('leads', r.lead)); if (lead && await tell(r, lead)) r.told = new Date().toISOString(); else r.tries = num(r.tries) + 1; }
      out.push(r);
    } else {
      const r = { ...was, id, type: 'person', who: 'patient', at, word: word(f.patient_source), topic: pick('topic', f.patient_topic), detail: pickDetail(f.patient_detail), barrier: pick('barrier', f.patient_barrier), choice: pick('choice', f.patient_choice) };
      if (!was || ['word', 'topic', 'detail', 'barrier', 'choice', 'who'].some(k => was[k] !== r[k])) out.push(r);
    }
  }
  await put(out);
  return { people: out.length, clinics };
}

/* ---------- running by itself ---------- */
const GAP = { people: 15e3, posts: 3 * 36e5, daily: 36e5, forced: 9e4 };
let busy = null;
// Anyone may knock (Zernio's flow, the daily cron): nothing is taken from the request and nothing is told back, it only makes us look.
async function sync({ posts = false, force = false } = {}) {
  if (busy) { await busy.catch(() => {}); if (!force) await new Promise(ok => setTimeout(ok, 1000)); }
  return busy = (async () => {
    if (!KEYS().length) return { off: true };
    await ensure(T, { id: 'pulse-sync', kind: KIND, type: 'sync', created: new Date().toISOString() });
    let s = await readOne(T, 'pulse-sync') || {}; const now = Date.now(), wait = GAP.people - (now - num(s.people));
    if (wait > 0) {
      await new Promise(ok => setTimeout(ok, wait)); s = await readOne(T, 'pulse-sync') || {};
      if (!force && num(s.people) > now) return {}; // somebody looked after we were called: many knocks, one look
    }
    const old = await rows(), due = force ? now - num(s.posts) > GAP.forced : now - num(s.posts) > (posts ? GAP.daily : GAP.posts);
    const mark = p => updateOne(T, 'pulse-sync', r => ({ ...r, ...p }));
    await mark({ people: Date.now(), ...(due ? { posts: Date.now() } : {}) });
    const errors = [], got = {};
    if (due) { const r = await syncPosts(old); errors.push(...r.errors); got.posts = r.posts; }
    try { Object.assign(got, await syncPeople(old)); } catch (e) { errors.push(String(e.message).slice(0, 80)); }
    if (due) await learnNow();
    await mark({ error: errors[0] || '', ok: errors.length ? s.ok || '' : new Date().toISOString() });
    return got;
  })().finally(() => { busy = null; });
}
// Writes down a new lesson, at most one every three days: one thing at a time.
async function learnNow() {
  const all = await rows(), cfg = L.config(all.find(r => r.type === 'config')), found = L.lessons(L.judged(all.filter(r => r.type === 'post'), cfg)), log = all.filter(r => r.type === 'lesson');
  if (log.some(r => Date.now() - Date.parse(r.created) < 3 * L.DAY)) return;
  const x = found.find(f => !log.some(r => r.key === f.id));
  if (x) await put([{ id: 'pulse-lesson-' + isoDay(Date.now()) + '-' + x.id, type: 'lesson', key: x.id, text: x.text, n: x.n }]);
}

/* ---------- what the page shows ---------- */
const tally = (list, k) => { const m = new Map(); list.forEach(r => r[k] && m.set(r[k], (m.get(r[k]) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
function peopleOf(list) {
  const p = list.filter(r => r.who === 'patient'), c = list.filter(r => r.who === 'clinic');
  return { all: p.length + c.length, patients: p.length, clinics: c.length, done: p.filter(r => r.choice).length,
    steps: [p.length, ...['topic', 'detail', 'barrier', 'choice'].map(k => p.filter(r => r[k]).length)],
    topic: tally(p, 'topic'), barrier: tally(p, 'barrier'), choice: tally(p, 'choice'), word: tally(list, 'word'),
    detail: Object.fromEntries(OPTIONS.topic.map(([t]) => [t, tally(p.filter(r => r.topic === t), 'detail')])), cross: Object.fromEntries(OPTIONS.topic.map(([t]) => [t, tally(p.filter(r => r.topic === t), 'barrier')])) };
}
async function state() {
  const [all, leads, clients] = await Promise.all([rows(), as('', () => read('leads')).then(r => r.rows), read('clients').then(r => r.rows)]);
  const cfg = L.config(all.find(r => r.type === 'config')), posts = all.filter(r => r.type === 'post'), s = all.find(r => r.type === 'sync') || {}, people = peopleOf(all.filter(r => r.type === 'person'));
  const videos = L.judged(posts, cfg), list = L.rules({ posts, people, cfg }), ids = new Set(all.filter(r => r.type === 'person' && r.lead).map(r => r.lead)), mine = leads.filter(l => ids.has(l.id));
  const scored = new Map(videos.map(v => [L.keyOf(v), v.score]));
  return { cfg, now: new Date().toISOString(),
    sync: { at: s.ok || '', error: s.error || '', on: KEYS().length, telegram: !!(process.env.N8N_SECRET && (process.env.N8N_NOTIFY_URL || process.env.N8N_AI_URL)) },
    accounts: (all.find(r => r.type === 'accounts') || {}).list || [],
    posts: posts.map(L.label).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 400).map(({ id, platform, at, url, text, views, likes, comments, shares, saves, watch, skip, type, typeSet, hook, hour }) => ({ id, platform, at, url, text: text.slice(0, 90), views, likes, comments, shares, saves, watch, skip, type, typeSet, hook, hour, score: scored.get(L.keyOf({ text })) ?? null })),
    bookings: sources.tally(leads, C), people, clinics: { waiting: C.repliesWaiting(mine).length, calls: mine.filter(l => [C.CALL, C.OFFER].includes(l.stage)).length, won: mine.filter(l => l.stage === C.WON).length }, clients: clients.filter(c => !/منتهي|موقوف/.test(c.status || '')).length,
    rules: list, focus: L.focusOf(list, cfg), videos: videos.length, recipe: L.recipe(videos, cfg), lessons: all.filter(r => r.type === 'lesson').sort((a, b) => b.created.localeCompare(a.created)).slice(0, 20).map(r => ({ id: r.id, at: r.created, text: r.text, n: r.n })) };
}
async function save(b) {
  if (b.config && typeof b.config === 'object') {
    await ensure(T, { id: 'pulse-config', kind: KIND, type: 'config', created: new Date().toISOString() });
    await updateOne(T, 'pulse-config', r => ({ ...r, ...L.config({ ...r, ...b.config }) }));
  }
  if (b.post && (b.type === '' || Object.hasOwn(L.TYPES, b.type))) await updateOne(T, String(b.post), r => (r.kind === KIND && r.type === 'post' ? { ...r, typeSet: b.type } : r));
  if (b.sync) await sync({ force: true, posts: true });
  return state();
}
module.exports = { sync, state, save, GAP };
