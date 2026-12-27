// The outreach work as server logic: what happened today, replies coming in, messages seen going out, the Telegram brief,
// and the AI writer in n8n. The rules themselves (stages, dialect, channels) live in clinic.js, shared with the app.
const { read, readFields, readOne, updateOne, bumpDay, scope } = require('./store');
const C = require('./clinic');

const n = v => Number(v || 0) || 0;
const settings = async () => (await read('settings')).rows[0] || {};
// The owner's own day. The app saves its clock offset in the settings, so the phone and the server never disagree on "today".
const dayIn = (set, t = Date.now()) => new Date(t + (set && set.tz !== undefined && set.tz !== '' ? Number(set.tz) || 0 : 180) * 6e4).toISOString().slice(0, 10);
let clock = {}; // one per person: the owner, each partner
async function dayNow() {
  const k = scope() || '';
  if (!clock[k] || Date.now() - clock[k].at > 6e5) clock[k] = { at: Date.now(), set: await settings().catch(() => ({})) };
  return dayIn(clock[k].set);
}
// A day sent by the app is trusted only when it is today, give or take a time zone.
async function dayOf(day) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? day : '';
  return d && Math.abs(Date.parse(d + 'T12:00:00Z') - Date.now()) < 36 * 3600e3 ? d : dayNow();
}

/* ---------- one action = one record ---------- */
const WHATS = ['sent', 'follow', 'nudge', 'answered', 'replied', 'call', 'later', 'offer', 'won', 'no', 'reject', 'dead', 'undead', 'snooze'];
const cut = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
const counter = (field, ch, by) => field ? { [field]: by, ...(C.CH[ch] ? { [ch === 'em' ? 'emails' : ch]: by } : {}) } : null;

// The app's buttons (sent, follow-up, replied, call booked…). Safe to repeat: the same action twice is counted once.
async function mark(b) {
  if (!WHATS.includes(b.what)) throw Object.assign(new Error('خطوة مش معروفة'), { status: 400 });
  const day = await dayOf(b.day);
  const m = { what: b.what, day, ch: C.CH[b.ch] ? b.ch : '', version: C.VERSIONS.includes(b.version) ? b.version : '', line: cut(b.line, 600), lineSrc: cut(b.lineSrc, 300),
    page: !!b.page, num: String(b.num || '').replace(/\D/g, '').slice(0, 15), next: isDay(b.next), callAt: /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(b.callAt || '') ? b.callAt : '', text: cut(b.text, 8000), said: cut(b.said, 900) };
  let out;
  const lead = await updateOne('leads', String(b.id || ''), r => {
    out = C.applyMark(r, m);
    return JSON.stringify(out.row) === JSON.stringify(r) ? null : { ...out.row, updated: new Date().toISOString() };
  });
  if (!lead) throw Object.assign(new Error('العيادة مش موجودة'), { status: 404 });
  const add = counter(out.field, out.ch, 1);
  return { lead, day: add ? await bumpDay(day, add) : null, counted: out.field, ch: out.ch };
}

// Takes one mark back. `before` = the clinic's fields as they were. Does nothing when something new happened since (a reply).
const TOUCHED = ['stage', 'sent', 'fu', 'fuAt', 'nudge', 'next', 'lastTouch', 'source', 'channel', 'version', 'line', 'lineSrc', 'said', 'answered', 'later', 'callAt', 'replyText', 'replyAt', 'notes', 'dead', 'waOk', 'waNo', 'chat', 'snooze'];
async function unmark(b) {
  const day = await dayOf(b.day), before = b.before || {}, was = k => cut(before[k], k === 'chat' ? 9000 : 4000);
  let state = '';
  const lead = await updateOne('leads', String(b.id || ''), r => {
    const cur = k => String(r[k] ?? '').trim();
    if (TOUCHED.every(k => ['waOk', 'waNo'].includes(k) || cur(k) === was(k))) { state = 'already'; return null; }
    if ((b.stage && cur('stage') !== b.stage) || (b.what !== 'replied' && cur('replyAt') !== was('replyAt'))) { state = 'moved'; return null; }
    state = 'undone';
    const keep = k => (k === 'notes' && !cur('notes').startsWith(was('notes'))) || (['waOk', 'waNo'].includes(k) && (!(k in before) || cur('waAt'))); // a number we looked up stays known
    for (const k of TOUCHED) if (!keep(k)) r[k] = was(k);
    r.updated = new Date().toISOString();
    return r;
  });
  if (!lead) throw Object.assign(new Error('العيادة مش موجودة'), { status: 404 });
  const add = state === 'undone' && ['count', 'followups', 'replies', 'calls', 'later'].includes(b.field) ? counter(b.field, b.ch, -1) : null;
  return { lead, day: add ? await bumpDay(day, add) : null, state };
}

/* ---------- WhatsApp / Instagram / email events from n8n ---------- */
const handle = v => (C.igHandle(v) || String(v || '').trim().replace(/^@/, '')).toLowerCase();
// "Is this one of our clinics?" is asked for every WhatsApp message on the owner's phone. A small index stays in memory and only
// what changed is read again. A number that isn't a clinic is private: nothing about it is stored or returned.
const LOOK = ['whatsapp', 'phone', 'instagram', 'email', 'city', 'district', 'market', 'website', 'business', 'category'];
let index = null;
async function findClinic(test) {
  const at = new Date(Date.now() - 5000).toISOString();
  if (!index || Date.now() - index.born > 6 * 3600e3) index = { born: Date.now(), at: '', rows: new Map() };
  for (const r of await readFields('leads', LOOK, index.at)) index.rows.set(r.id, r);
  index.at = at;
  const hits = [...index.rows.values()].filter(test);
  return hits[0] || null;
}
const forget = () => { index = null; clock = {}; };

// A message from the clinic: it moves to "replied" and counts once. A shop's automatic answer is only noted.
// at = when it was written. The same message can come twice (two watchers, a retry, the mailbox read again): the second changes nothing.
const seen = (l, me, text, at) => !!at && C.chatOf(l).some(x => x.me === me && x.text.slice(0, 250).trim() === text.slice(0, 250).trim()) && (Date.now() - Date.parse(at) > 10 * 6e4 || (me ? l.said === text : l.replyAt >= at));
async function inbound({ instagram, email, whatsapp, text, channel, conversationId, at: wrote }) {
  const ig = instagram ? handle(instagram) : '', em = String(email || '').trim().toLowerCase(), wa = String(whatsapp || '').replace(/\D/g, '');
  if (!ig && !em && wa.length < 8) throw new Error('need instagram, email or whatsapp');
  const hit = await findClinic(l => (ig && handle(l.instagram) === ig) || (em && String(l.email).toLowerCase() === em) || (wa && C.samePhone(l, wa)));
  if (!hit) return { matched: false, lead: null };
  const day = await dayNow(), at = new Date().toISOString(), when = Date.parse(wrote) && wrote < at ? wrote : at, said = cut(text, 2000), ch = wa ? 'wa' : ig ? 'ig' : 'em';
  let field = '', auto = false, old = false;
  const lead = await updateOne('leads', hit.id, r => {
    if ((old = seen(r, false, said, wrote))) return r;
    const st = r.stage || C.NEW, only = C.isAutoReply(said) ? 'رد تلقائي' : st === C.LOST && (C.isThanks(said) || (r.replyAt && !r.next && C.guessReply(said, r) === 'no')) ? 'رد' : ''; // a goodbye, or a second "no"
    auto = !!only; field = '';
    const next = only ? { ...r, notes: [r.notes, `${day}: ${only} (${channel || C.CH[ch].label}): ${said.slice(0, 160)}`].filter(Boolean).join('\n').slice(-3800) }
      : (x => { field = x.field; return x.row; })(C.applyMark(r, { what: 'replied', day, at: when, text: said || 'بعثو صورة ولا صوت', ch, wa }));
    if (conversationId) next.dm = cut(conversationId, 80);
    return { ...next, updated: at };
  });
  if (!lead) return { matched: false, lead: null };
  if (old) return { matched: true, auto: false, old, lead };
  if (field) await bumpDay(day, { [field]: 1 });
  return { matched: true, auto, lead };
}

// A message we typed on the phone (seen by Zernio). It does what the app's button would have done; when the button was
// already pressed this changes nothing, so no message is ever counted twice.
async function outbound({ whatsapp, text, at }) {
  const wa = String(whatsapp || '').replace(/\D/g, '');
  if (wa.length < 8) throw new Error('need whatsapp');
  const hit = await findClinic(l => C.samePhone(l, wa));
  if (!hit) return { matched: false, firstSend: false, lead: null };
  const day = await dayNow(), said = cut(text, 900);
  let out = { field: '' }, old = false;
  const lead = await updateOne('leads', hit.id, r => {
    if ((old = seen(r, true, said, at))) { out = { field: '' }; return r; }
    const st = r.stage || C.NEW, due = (!r.next || r.next <= day) && !(r.fuAt >= day), waits = C.repliesWaiting([r]).length > 0;
    const what = st === C.NEW ? 'sent' : st === C.SENT ? (due ? 'follow' : '') : waits ? 'answered' : [C.REPLIED, C.OFFER].includes(st) && due && !(r.later > day) && r.lastTouch !== day ? 'nudge' : '';
    out = what ? C.applyMark(r, { what, day, ch: 'wa', said, wa }) : { row: { ...r, lastTouch: day, waOk: wa, ...(said ? { said, chat: C.addChat(r, true, said, day) } : {}) }, field: '' };
    return { ...out.row, updated: new Date().toISOString() };
  });
  if (!lead) return { matched: false, firstSend: false, lead: null };
  if (old) return { matched: true, firstSend: false, old, lead };
  if (out.field) await bumpDay(day, counter(out.field, 'wa', 1));
  return { matched: true, firstSend: out.field === 'count', lead };
}

/* ---------- Telegram brief ---------- */
async function brief() {
  const [leads, days, set] = await Promise.all([read('leads').then(r => r.rows), read('outreach').then(r => r.rows), settings()]);
  const t = dayIn(set), d = days.find(x => x.date === t) || {}, replies = C.repliesWaiting(leads);
  const names = list => list.map(l => l.business).filter(Boolean), target = C.dailyOf(set);
  return {
    date: t, name: C.myName(set.name), target, done: Math.max(0, n(d.count) + n(d.followups) - n(d.auto)),
    today: { count: n(d.count), followups: n(d.followups), replies: n(d.replies), later: n(d.later), calls: n(d.calls), by: C.usageOf(d) },
    replies: replies.map(l => ({ id: l.id, business: l.business, replyAt: l.replyAt || '', replyType: l.replyType || '' })),
    late: names(replies.filter(l => l.replyAt && Date.now() - Date.parse(l.replyAt) > 3600e3)),
    calls: C.callsToday(leads, t).map(l => ({ id: l.id, business: l.business, at: C.ownHour(l, C.hourOf(l), set.tz !== undefined && set.tz !== '' ? Number(set.tz) || 0 : 60) })), // on the owner's clock
    warm: names(C.warmDue(leads, t)), followups: C.followupsDue(leads, t).length, ready: C.readyToSend(leads, t).length, check: C.needAdsCheck(leads, t).length,
    sent: leads.filter(l => l.sent).length, replied: leads.filter(l => l.sent && C.gotReply(l)).length, insights: C.insights(leads),
  };
}

const LINK = 'https://basmarise.com/crm/#/';
const list = (a, k = 5) => a.slice(0, k).join('، ') + (a.length > k ? ` و${a.length - k} زيادة` : '');
// Text for Telegram. kind: morning | evening.
function briefText(b, kind) {
  const L = [], by = Object.entries(b.today.by).filter(([, v]) => v).map(([k, v]) => `${v} ${C.CH[k].label}`).join('، ');
  if (kind === 'evening') {
    L.push(`🌙 بعثت ${C.cnt(b.done, 'msg')} اليوم من ${b.target}${by ? ` (${by})` : ''}`);
    L.push(`ردود: ${b.today.replies} · مكالمات: ${b.today.calls}`);
    if (b.replies.length) L.push(`⚠️ ${C.cnt(b.replies.length, 'reply')} بلا جواب: ${list(b.replies.map(r => r.business))}`);
    const left = b.target - b.done, have = b.followups + b.warm.length + b.ready;
    if (left > 0 && have) L.push(`مازال ${C.cnt(Math.min(left, have), 'msg')} واجدة إذا حبيت تكمل: ${LINK}focus/go`);
    if (have < b.target / 2) L.push(`غدوة عندك ${C.cnt(have, 'clinic')} برك. جيب جدد قبل ما ترقد: ${LINK}find`);
  } else {
    L.push(`☀️ صباح الخير ${b.name}`);
    L.push(b.replies.length ? `1) ${C.cnt(b.replies.length, 'reply')} بلا جواب: ${list(b.replies.map(r => r.business))}` : '1) ما كانش ردود تستنى');
    L.push(b.calls.length ? `2) مكالمات اليوم: ${list(b.calls.map(c => c.business + (c.at ? ' ' + c.at : '')))}` : '2) ما كانش مكالمات اليوم');
    if (b.warm.length) L.push(`🔥 جاوبونا من قبل ووقت نرجعولهم: ${list(b.warm)}`);
    L.push(`3) واجد للإرسال: ${C.cnt(b.ready, 'clinic')} جديدة و ${C.cnt(b.followups + b.warm.length, 'fu')}`);
    if (b.ready + b.followups + b.warm.length < b.target) L.push(`باش توصل ${b.target} لازم عيادات كثر${b.check ? ` (${C.cnt(b.check, 'clinic')} تستنى فحص الإعلان)` : ''}، جيب جدد: ${LINK}find`);
    L.push(`ابدا من هنا: ${LINK}focus/go`);
  }
  if (b.late.length) L.push(`⏰ عدات ساعة وما جاوبتهمش: ${list(b.late)}`);
  b.insights.forEach(x => L.push('💡 ' + x));
  return L.join('\n');
}

/* ---------- AI writer (n8n) ---------- */
// What the AI is allowed to see: only facts collected about the clinic, never contact details beyond the name.
function leadForAI(l) {
  const keep = ['business', 'owner', 'city', 'district', 'category', 'rating', 'reviews', 'peek', 'notes', 'website', 'instagram', 'line', 'line2', 'version', 'channel', 'stage', 'fu', 'sent', 'said', 'replyText', 'replyType', 'facebook', 'audit', 'lastActive', 'ads', 'adsSince', 'adsAt', 'adText', 'adCta', 'research', 'mapsAt', 'lastReview', 'siteCheck', 'siteAt', 'adCheck'];
  const out = Object.fromEntries(keep.filter(k => l[k] && k !== 'audit').map(k => [k, String(l[k]).slice(0, 3000)]));
  // the writer picks the dialect from the market: always the clinic's real one (its number, then its city), never an empty field
  out.market = C.isDZ(l) ? C.DZ_MARKET : C.GULF_MARKET;
  // the finder's audit is partly a guess from the ad alone: pass only what the ad itself shows, never its site/gap guesses
  const a = C.parseJSON(l.audit) || {}, safe = {};
  for (const k of ['offer', 'size', 'kind', 'since']) if (a[k]) safe[k] = String(a[k]).slice(0, 300);
  if (Object.keys(safe).length) out.audit = JSON.stringify(safe);
  // the ad review facts, rebuilt here so older leads get them too
  try { const f = require('./adcheck').facts(l); if (f) out.adCheck = f; } catch (e) {}
  return out;
}

async function ai({ id: leadId, task, text }) {
  const url = process.env.N8N_AI_URL, secret = process.env.N8N_SECRET;
  if (!url || !secret) throw new Error('الذكاء الاصطناعي مازال مش مربوط: ناقص N8N_AI_URL و N8N_SECRET في Vercel');
  if (!['analyze', 'reply'].includes(task)) throw new Error('bad task');
  const lead = await readOne('leads', String(leadId || ''));
  if (!lead) throw new Error('العيادة مش موجودة');
  const set = await settings();
  const r = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret },
    // n8n answers at once ({queued:true}) and writes the result back to the lead (ai / aiReply) with x-crm-key when the AI is done.
    body: JSON.stringify({ task, id: lead.id, me: C.myName(set.name), lead: leadForAI(lead), text: String(text || '').slice(0, 2000) }),
    signal: AbortSignal.timeout(20e3),
  }).catch(e => { throw new Error('n8n ما جاوبش: ' + String(e.message || e).slice(0, 80)); });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`n8n رجع خطأ (${r.status})`);
  if (j.error) throw new Error('الذكاء الاصطناعي: ' + String(j.error).slice(0, 200));
  return j;
}

module.exports = { mark, unmark, inbound, outbound, brief, briefText, ai, leadForAI, dayOf, dayNow, forget };
