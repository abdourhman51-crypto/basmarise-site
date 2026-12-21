// The "first 100 messages" method as server logic: daily brief, number reading, reply intake, AI proxy to n8n.
const { read, update, id } = require('./store');

const riyadhDay = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const n = v => Number(v || 0) || 0;
const REPLIED = ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'];
const TARGET = 100, DAILY_NEW = 12, SEND_FROM = 6, SEND_TO = 14;

async function settings() {
  const rows = (await read('settings')).rows;
  return rows[0] || {};
}

// Reading the numbers exactly as the course does: compare yourself with yourself, find where the funnel breaks.
function insights(leads, days) {
  const sent = leads.filter(l => l.sent);
  const replied = sent.filter(l => REPLIED.includes(l.stage) || l.replyAt);
  const calls = leads.filter(l => ['مكالمة محجوزة', 'عرض مرسل', 'عميل'].includes(l.stage));
  const sum = k => days.reduce((s, d) => s + n(d[k]), 0);
  const out = [];
  if (sent.length >= 50 && !replied.length) out.push('50 رسالة وأكثر بلا ولا رد: المشكلة في الرسالة أو القناة، مو المجال. قصّر الرسالة، بدّل السؤال الأخير، أو جرّب القناة الثانية.');
  else if (sent.length >= 30 && replied.length / sent.length < 0.05) out.push(`الردود قليلة (${replied.length} من ${sent.length}). راجع السطر الشخصي: لازم يكون ملاحظة حقيقية محددة، مو مدح عام.`);
  if (replied.length >= 5 && !calls.length) out.push(`عندك ${replied.length} ردود وولا مكالمة: المشكلة بعد الرد. رد خلال ساعة، وعلى "إيه أرسل" رد بـ3 أسطر وسؤال عن وقت ثم رابط الحجز.`);
  if (sum('price') >= 3 && !calls.length) out.push('كثير يسألون عن السعر وما يحجزون: لا تعطي رقم بالرسالة، رجّع السؤال لمكالمة 20 دقيقة بخيارين للوقت.');
  const byV = v => { const s = sent.filter(l => l.version === v); return { s: s.length, r: s.filter(l => REPLIED.includes(l.stage) || l.replyAt).length }; };
  const a = byV('أ'), b = byV('ب'), c = byV('ج');
  const vs = [['أ', a], ['ب', b], ['ج', c]].filter(([, x]) => x.s >= 20);
  if (vs.length >= 2) { const best = vs.sort((x, y) => y[1].r / y[1].s - x[1].r / x[1].s)[0]; out.push(`النسخة ${best[0]} أحسن للحين (${best[1].r} رد من ${best[1].s}). كمّل فيها.`); }
  return out;
}

async function brief() {
  const [leads, days, set] = await Promise.all([read('leads').then(r => r.rows), read('outreach').then(r => r.rows), settings()]);
  const t = riyadhDay();
  const today = days.find(d => d.date === t) || {};
  const sent = leads.filter(l => l.sent).length;
  const replies = leads.filter(l => l.stage === 'رد علينا');
  const late = replies.filter(l => l.replyAt && Date.now() - Date.parse(l.replyAt) > 3600e3 && !l.answered);
  const fus = leads.filter(l => l.stage === 'تواصلنا' && l.next && l.next <= t);
  const ready = leads.filter(l => l.stage === 'عميل محتمل' && (l.instagram || l.email));
  const withLine = ready.filter(l => l.line).length;
  const comeback = leads.filter(l => l.stage === 'ما زبط' && l.next && l.next <= t && n(l.fu) >= 3);
  const later = leads.filter(l => l.later && l.later <= t && !['عميل', 'ما زبط'].includes(l.stage));
  const day = set.start ? daysBetween(set.start, t) + 1 : 0;
  const expected = day >= SEND_FROM ? Math.min(TARGET, (Math.min(day, SEND_TO) - SEND_FROM + 1) * DAILY_NEW) : 0;
  return {
    date: t, day, sent, target: TARGET, expected,
    today: { count: n(today.count), followups: n(today.followups), replies: n(today.replies), price: n(today.price), later: n(today.later), calls: n(today.calls) },
    replies: replies.map(l => ({ id: l.id, business: l.business, replyType: l.replyType || '', replyAt: l.replyAt || '' })),
    late: late.map(l => l.business), followups: fus.map(l => ({ id: l.id, business: l.business, fu: n(l.fu) + 1 })),
    ready: ready.length, readyWithLine: withLine, comeback: comeback.map(l => l.business), later: later.map(l => l.business),
    insights: insights(leads, days),
  };
}

// Text for Telegram. kind: morning | evening.
function briefText(b, kind) {
  const L = [];
  const dayTxt = b.day ? `يوم ${b.day} من 14` : 'حدد يوم البداية في CRM (الإعدادات)';
  if (kind === 'evening') {
    L.push(`🌙 سكّر يومك · ${dayTxt}`);
    L.push(`اليوم: ${b.today.count} رسالة جديدة · ${b.today.followups} متابعة · ${b.today.replies} رد · ${b.today.calls} مكالمة`);
    L.push(`المجموع: ${b.sent} من ${b.target}${b.expected ? ` (المفروض توصل ${b.expected})` : ''}`);
    if (b.today.count < 12 && b.day >= 6) L.push(`باقي ${12 - b.today.count} رسالة عشان توصل 12 اليوم`);
    if (b.replies.length) L.push(`⚠️ ${b.replies.length} رد ما سكّرته: ${b.replies.map(r => r.business).slice(0, 5).join('، ')}`);
    L.push('سجّل أرقامك في صفحة "أرقامي" قبل ما تنام.');
  } else {
    L.push(`☀️ صباح الخير · ${dayTxt}`);
    L.push(`المجموع: ${b.sent} من ${b.target}${b.expected ? ` · المفروض اليوم توصل ${b.expected}` : ''}`);
    L.push('ترتيب الساعة:');
    L.push(`1) الردود: ${b.replies.length ? b.replies.map(r => r.business + (r.replyType ? ` (${r.replyType})` : '')).slice(0, 6).join('، ') : 'ما فيه'}`);
    L.push(`2) المتابعات المستحقة: ${b.followups.length ? b.followups.map(f => `${f.business} (${f.fu}/3)`).slice(0, 6).join('، ') : 'ما فيه'}`);
    L.push(`3) 12 رسالة جديدة: جاهز ${b.ready} عيادة، منها ${b.readyWithLine} فيها سطر شخصي`);
    L.push('4) سجّل الأرقام');
    if (b.later.length) L.push(`📅 قالوا "بعدين" وجا وقتهم: ${b.later.join('، ')}`);
    if (b.comeback.length) L.push(`🔁 مرت 3 شهور، ارجع لهم برسالة جديدة: ${b.comeback.join('، ')}`);
  }
  if (b.late.length) L.push(`⏰ ردود عدّت ساعة بدون رد منك: ${b.late.join('، ')}`);
  b.insights.forEach(x => L.push('💡 ' + x));
  return L.join('\n');
}

const handle = v => String(v || '').trim().toLowerCase().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/[/?].*$/, '');

// A reply arrived (n8n saw it in the Instagram inbox or the mailbox). Moves the lead to "رد علينا" and counts it once.
// A phone number reduced to its last 9 digits, so 0550…, +213550… and 213550… all match (same for Gulf numbers).
const phoneKey = v => { const d = String(v || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-9) : ''; };
const addDays = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const findLead = (rows, { ig, em, wa }) => rows.find(l => (ig && handle(l.instagram) === ig) || (em && String(l.email || '').toLowerCase() === em) ||
  (wa && (phoneKey(l.whatsapp) === wa || phoneKey(l.phone) === wa)));
async function bumpDay(field, t, now) {
  await update('outreach', rows => {
    let d = rows.find(x => x.date === t);
    if (!d) { d = { id: id(), date: t, created: now }; rows.push(d); }
    d[field] = String(n(d[field]) + 1);
    return { rows, result: d };
  });
}

// A message from the clinic (Instagram DM, email, or WhatsApp through Zernio): the lead moves to "replied" and counts once.
async function inbound({ instagram, email, whatsapp, text, channel, conversationId }) {
  const ig = handle(instagram), em = String(email || '').trim().toLowerCase(), wa = phoneKey(whatsapp);
  if (!ig && !em && !wa) throw new Error('need instagram, email or whatsapp');
  const t = riyadhDay(), now = new Date().toISOString(), via = channel || (wa ? 'واتساب' : 'إنستغرام');
  let first = false;
  const lead = await update('leads', rows => {
    const r = findLead(rows, { ig, em, wa });
    if (!r) return { rows, result: null };
    first = !r.replyAt || r.stage === 'تواصلنا';
    if (['عميل محتمل', 'تواصلنا', 'ما زبط'].includes(r.stage || 'عميل محتمل')) r.stage = 'رد علينا';
    if (!r.sent) r.sent = t; // they answered a message we sent by hand and never marked
    r.replyText = String(text || '').slice(0, 2000); r.replyAt = now; r.answered = '';
    if (conversationId) r.dm = String(conversationId).slice(0, 80);
    if (wa && !r.channel) r.channel = 'واتساب';
    r.next = t; r.lastTouch = t; r.updated = now;
    r.notes = [r.notes, `${t}: رد (${via}): ${String(text || '').slice(0, 300)}`].filter(Boolean).join('\n').slice(-2000);
    return { rows, result: { ...r } };
  });
  if (lead && first) await bumpDay('replies', t, now);
  return { matched: !!lead, lead };
}

// A message we sent from the phone (WhatsApp Business app, seen by Zernio): a clinic still at "prospect" becomes "contacted",
// with its follow-up dates, and counts in today's sends; later messages only refresh the last touch.
async function outbound({ whatsapp, text }) {
  const wa = phoneKey(whatsapp);
  if (!wa) throw new Error('need whatsapp');
  const t = riyadhDay(), now = new Date().toISOString();
  let firstSend = false;
  const lead = await update('leads', rows => {
    const r = findLead(rows, { wa });
    if (!r) return { rows, result: null };
    if ((r.stage || 'عميل محتمل') === 'عميل محتمل') {
      firstSend = true;
      Object.assign(r, { stage: 'تواصلنا', sent: r.sent || t, fu: '0', next: addDays(t, 2), channel: r.channel || 'واتساب', source: r.source || 'واتساب' });
      r.notes = [r.notes, `${t}: بعثنالهم في الواتساب: ${String(text || '').slice(0, 200)}`].filter(Boolean).join('\n').slice(-2000);
    }
    r.lastTouch = t; r.updated = now;
    return { rows, result: { ...r } };
  });
  if (lead && firstSend) await bumpDay('count', t, now);
  return { matched: !!lead, firstSend, lead };
}

// The owner's name as it must appear in every message (a common misspelling is corrected).
const myName = n => String(n || '').replace(/عبد\s*ال?معي?ز/g, 'عبد المعز').trim() || 'عبد المعز';

// What the AI is allowed to see: only facts collected about the clinic, never contact details beyond the name.
function leadForAI(l) {
  const keep = ['business', 'owner', 'city', 'district', 'category', 'rating', 'reviews', 'peek', 'notes', 'website', 'instagram', 'line', 'line2', 'version', 'channel', 'stage', 'fu', 'sent', 'replyText', 'replyType', 'market', 'facebook', 'audit', 'lastActive', 'ads', 'adsSince', 'adsAt', 'adText', 'adCta', 'research', 'mapsAt', 'lastReview', 'siteCheck', 'siteAt', 'adCheck'];
  const out = Object.fromEntries(keep.filter(k => l[k] && k !== 'audit').map(k => [k, String(l[k]).slice(0, 3000)]));
  // the finder's audit is partly a guess from the ad alone: pass only what the ad itself shows, never its site/gap guesses
  try {
    const a = JSON.parse(l.audit || '{}'), safe = {};
    for (const k of ['offer', 'size', 'kind', 'since']) if (a[k]) safe[k] = String(a[k]).slice(0, 300);
    if (Object.keys(safe).length) out.audit = JSON.stringify(safe);
  } catch (e) { /* not JSON: drop it */ }
  // the ad review facts, rebuilt here so older leads get them too
  try { const f = require('./adcheck').facts(l); if (f) out.adCheck = f; } catch (e) {}
  return out;
}

async function ai({ id: leadId, task, text }) {
  const url = process.env.N8N_AI_URL, secret = process.env.N8N_SECRET;
  if (!url || !secret) throw new Error('الذكاء الاصطناعي مو مربوط للحين: ناقص N8N_AI_URL و N8N_SECRET في Vercel');
  if (!['analyze', 'reply'].includes(task)) throw new Error('bad task');
  const lead = (await read('leads')).rows.find(l => l.id === leadId);
  if (!lead) throw new Error('العيادة مو موجودة');
  const set = await settings();
  const r = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret },
    // n8n answers at once ({queued:true}) and writes the result back to the lead (ai / aiReply) with x-crm-key when GPT-5 is done.
    body: JSON.stringify({ task, id: lead.id, me: myName(set.name), lead: leadForAI(lead), text: String(text || '').slice(0, 2000) }),
    signal: AbortSignal.timeout(20e3),
  }).catch(e => { throw new Error('n8n ما رد: ' + String(e.message || e).slice(0, 80)); });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`n8n رجّع خطأ (${r.status})`);
  if (j.error) throw new Error('الذكاء الاصطناعي: ' + String(j.error).slice(0, 200));
  return j;
}

module.exports = { brief, briefText, inbound, outbound, phoneKey, ai, riyadhDay, handle };
