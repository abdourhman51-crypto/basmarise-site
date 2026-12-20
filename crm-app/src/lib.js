// Pure business logic ported from the classic CRM (outreach.js / app.js).
import { save, list } from './api.js';

export const LEAD_STAGES = ['عميل محتمل', 'تواصلنا', 'رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل', 'ما زبط'];
export const STAGE_LABEL = { 'عميل محتمل': 'جديدة', 'تواصلنا': 'بعثنا', 'رد علينا': 'ردّت', 'مكالمة محجوزة': 'موعد', 'عرض مرسل': 'عرض', 'عميل': 'زبون', 'ما زبط': 'ما زبطت' };
export const stageLabel = s => STAGE_LABEL[s] || s || '';
export const FU_DAYS = [2, 5, 9];
export const CHANNELS = ['إنستغرام (حسابي)', 'إنستغرام (الوكالة)', 'إيميل', 'واتساب', 'مكالمة'];
export const DEFAULT_MEET = 'https://basmarise.com/booking.html';

export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
export const num = v => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;

export const waNum = p => {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '213' + d.slice(1); else if (d.length === 9) d = '213' + d;
  return d;
};
export const waHref = (l, text = '') => { const n = waNum(l.whatsapp || l.phone); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ''; };
export const igUrl = h => h ? `https://ig.me/m/${encodeURIComponent(h)}` : '';
export const igProfile = h => h ? `https://www.instagram.com/${encodeURIComponent(h)}/` : '';
export const isIG = ch => /إنستغرام/.test(ch || '');
export const isDZ = l => l.market === 'الجزائر' || !!l.whatsapp;

export const parseJSON = s => { if (!s) return null; try { const o = typeof s === 'object' ? s : JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch { return null; } };
export const parseAI = lead => parseJSON(lead && lead.ai);
export const parseReply = lead => parseJSON(lead && lead.aiReply);

const dot = s => { s = String(s || '').trim(); return s && !/[.!؟?]$/.test(s) ? s + '.' : s; };
export const greet = l => { const o = String(l.owner || '').trim(); return o ? `هلا ${/^(د\.|د |دكتور|دكتورة)/.test(o) ? o : 'د. ' + o}` : 'هلا'; };

// Fallback templates (used when AI drafts are missing). Course order: hook first, short intro, one simple question.
const hookOf = l => dot(l.line) || '[الملاحظة على إعلانهم]';
const MSG_GULF = {
  'أ': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز، نساعد العيادات تطلع حجوزات أكثر من نفس الإعلان. أرسل لك اللي لاحظته بدقيقة؟`,
  'ب': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز. سؤال سريع: الناس اللي يراسلونكم من هالإعلان، أغلبهم يحجزون فعلاً؟`,
  'ج': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز، نساعد العيادات تطلع حجوزات أكثر من نفس الإعلان. أرسل لك ملاحظتين قصار عليه؟`,
};
const MSG_DZ = {
  'أ': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز، نعاونو العيادات يخرجو حجوزات كثر من نفس الإعلان. نبعثلك واش لاحظت في دقيقة؟`,
  'ب': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز. سؤال برك: الناس اللي يبعثولكم من هاد الإعلان، أغلبهم يحجزو صح؟`,
  'ج': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز، نعاونو العيادات يخرجو حجوزات كثر من نفس الإعلان. نبعثلك زوج ملاحظات قصار عليه؟`,
};
const FU_DZ = [
  l => `السلام عليكم، حبيت نتأكد بلي الرسالة وصلتك. عارف راكم مشغولين.`,
  l => `فكرة صغيرة على الإعلان تاعكم: ${l.line2 ? dot(l.line2) : '[ملاحظة ثانية]'} إذا تحب نشرحلك كيفاش في 20 دقيقة.`,
  l => `هادي آخر رسالة باش ما نقلقكش. إذا الموضوع ماشي وقتو ما كان حتى مشكل، وإذا حبيت نهدرو في أي وقت راني هنا.`,
];
const FU = [
  l => `${greet(l)}، بس حبيت أتأكد إن رسالتي وصلتك. أدري إنكم مشغولين.`,
  l => `${greet(l)}، فكرة سريعة لفتت نظري عندكم: ${l.line2 ? dot(l.line2) : '[ملاحظة ثانية عن العيادة]'} إذا تحب، أشرح لك كيف في 20 دقيقة.`,
  l => `${greet(l)}، هذي آخر رسالة مني عشان ما أزعجك. إذا الموضوع مو أولوية الحين ولا يهمك، وإذا حبيت نتكلم بأي وقت أنا موجود هنا.`,
];

// First message: AI draft with «سطر» replaced by the chosen line; falls back to templates.
export function buildMessage(lead, { version, line, name } = {}) {
  const v = version || lead.version || 'أ', ln = dot(line ?? lead.line), me = name || '[اسمك]';
  const d = (parseAI(lead)?.result?.drafts || {})[v];
  if (d) return String(d).replace(/«سطر»/g, ln || '[السطر الشخصي]').replace(/\[(اسمي|اسمك)\]/g, me);
  const M = isDZ(lead) ? MSG_DZ : MSG_GULF;
  return (M[v] || M['أ'])({ ...lead, line: ln }, me);
}
// Follow-up i (0..2)
export function buildFollowup(lead, i = num(lead.fu), { line2, name } = {}) {
  const n = Math.min(Math.max(i, 0), 2), l2 = dot(line2 ?? lead.line2), me = name || '[اسمك]';
  const f = (parseAI(lead)?.result?.followups || [])[n];
  if (f) return String(f).replace(/«سطر2»/g, l2 || '[ملاحظة ثانية]').replace(/\[(اسمي|اسمك)\]/g, me);
  return (isDZ(lead) ? FU_DZ : FU)[n]({ ...lead, line2: line2 ?? lead.line2 });
}
// Version auto: alternate أ/ب by how many already-sent leads each version has.
export function pickVersion(leads) {
  const sent = leads.filter(l => l.sent);
  const a = sent.filter(l => (l.version || 'أ') === 'أ').length, b = sent.filter(l => l.version === 'ب').length;
  return a <= b ? 'أ' : 'ب';
}

/* ---------- persistence (over api.js) ---------- */
export async function bump(field, d = 1) {
  const rows = await list('outreach');
  const o = rows.find(x => x.date === today()) || { date: today() };
  return save('outreach', { ...o, [field]: String(Math.max(0, num(o[field]) + d)) });
}
export async function markSent(l, patch = {}) {
  const t = today(), ch = patch.channel || l.channel;
  const row = await save('leads', { ...l, ...patch, stage: 'تواصلنا', sent: t, fu: '0', next: addDays(t, FU_DAYS[0]), lastTouch: t, source: l.source || (isIG(ch) ? 'إنستغرام' : ch === 'واتساب' ? 'واتساب' : 'إيميل') });
  await bump('count');
  return row;
}
export async function markFollow(l) {
  const n = num(l.fu) + 1, t = today();
  const row = n >= 3
    ? await save('leads', { ...l, fu: '3', stage: 'ما زبط', next: addDays(t, 90), lastTouch: t, notes: [l.notes, `${t}: آخر متابعة، نرجع له بعد 3 شهور برسالة جديدة`].filter(Boolean).join('\n') })
    : await save('leads', { ...l, fu: String(n), next: addDays(l.sent || t, FU_DAYS[n]), lastTouch: t });
  await bump('followups');
  return row;
}
export async function markReplied(l) {
  const row = await save('leads', { ...l, stage: 'رد علينا', next: today(), lastTouch: today(), answered: '' });
  await bump('replies');
  return row;
}

/* ---------- "today" buckets ---------- */
const qFailed = l => ['q1', 'q2', 'q3'].some(k => l[k] === '0' || l[k] === 'false');
export const hasDrafts = l => !!parseAI(l)?.result?.drafts;
export const readyToSend = leads => leads.filter(l => l.stage === 'عميل محتمل' && hasDrafts(l) && !qFailed(l) && adsState(l) !== 'no' && (l.instagram || l.email || l.whatsapp || l.phone));
export const followupsDue = leads => leads.filter(l => l.stage === 'تواصلنا' && l.next && l.next <= today()).sort((a, b) => a.next.localeCompare(b.next));
export const repliesWaiting = leads => leads.filter(l => l.stage === 'رد علينا' && l.answered !== '1');
// leads needing the user's yes/no sort decision (new from finder, not yet decided)
export const toSort = leads => leads.filter(l => l.stage === 'عميل محتمل' && !qFailed(l) && !l.q1 && l.source === 'بحث ذكي');
export const dueToday = leads => ({ ready: readyToSend(leads), followups: followupsDue(leads), replies: repliesWaiting(leads) });

/* ---------- ads proof (Meta Ad Library) ---------- */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const daysSince = d => d ? Math.floor((new Date(today() + 'T12:00:00') - new Date(String(d).slice(0, 10) + 'T12:00:00')) / 864e5) : Infinity;
export const adsState = l => !l || !l.adsAt ? 'unknown' : num(l.ads) > 0 ? 'yes' : 'no';
const dateAr = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : ''; };
export const adsLabel = l => {
  const st = adsState(l);
  if (st === 'unknown') return 'ما تفحصتش بعد';
  if (st === 'no') return 'ما تديرش إعلانات الآن';
  const n = num(l.ads), cnt = n === 1 ? 'إعلان واحد' : n === 2 ? 'إعلانين' : `${n} إعلانات`, since = dateAr(l.adsSince);
  return `شغّالة ${cnt}${since ? ' من ' + since : ''}`;
};
export const adsLibUrl = l => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&q=${encodeURIComponent(l.business || '')}&search_type=keyword_unordered`;
export const adsStale = l => adsState(l) === 'unknown' || daysSince(l.adsAt) > 7;

// full-row snapshot restore: keys that exist now but not in the snapshot are blanked (server may merge)
export const restoreRow = (before, current) => {
  const r = { ...before };
  Object.keys(current || {}).forEach(k => { if (!(k in r) && k !== 'adsPending' && k !== 'aiPending') r[k] = ''; });
  delete r.adsPending; delete r.aiPending;
  return r;
};
