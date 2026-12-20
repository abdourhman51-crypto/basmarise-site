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

// Fallback templates (used when AI drafts are missing)
const MSG = {
  'أ': (l, me) => `${greet(l)}، معك ${me} من بسمة رايز. ${dot(l.line)} نشتغل مع عيادات الأسنان والتجميل على إن رسائل الإعلانات تتحول لمواعيد مؤكدة بدل ما تضيع. تحب أرسل لك الفكرة بدقيقة؟`,
  'ب': (l, me) => `${greet(l)}، معك ${me} من بسمة رايز. ${dot(l.line)} سؤال سريع: الرسائل اللي توصلكم من الإعلانات، مين يرد عليها عندكم، الاستقبال ولا شخص مخصص لها؟`,
  'ج': (l, me) => `${greet(l)}، معك ${me} من بسمة رايز. نساعد عيادات الأسنان والتجميل تحوّل رسائل الإعلانات لمواعيد. ${dot(l.line)} وعندي فكرة تناسبكم، عندك 20 دقيقة هالأسبوع أشرحها لك؟`,
};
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
  return (MSG[v] || MSG['أ'])({ ...lead, line: ln }, me);
}
// Follow-up i (0..2)
export function buildFollowup(lead, i = num(lead.fu), { line2, name } = {}) {
  const n = Math.min(Math.max(i, 0), 2), l2 = dot(line2 ?? lead.line2), me = name || '[اسمك]';
  const f = (parseAI(lead)?.result?.followups || [])[n];
  if (f) return String(f).replace(/«سطر2»/g, l2 || '[ملاحظة ثانية]').replace(/\[(اسمي|اسمك)\]/g, me);
  return FU[n]({ ...lead, line2: line2 ?? lead.line2 });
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
export const readyToSend = leads => leads.filter(l => l.stage === 'عميل محتمل' && hasDrafts(l) && !qFailed(l) && (l.instagram || l.email || l.whatsapp || l.phone));
export const followupsDue = leads => leads.filter(l => l.stage === 'تواصلنا' && l.next && l.next <= today()).sort((a, b) => a.next.localeCompare(b.next));
export const repliesWaiting = leads => leads.filter(l => l.stage === 'رد علينا' && l.answered !== '1');
// leads needing the user's yes/no sort decision (new from finder, not yet decided)
export const toSort = leads => leads.filter(l => l.stage === 'عميل محتمل' && !qFailed(l) && !l.q1 && l.source === 'بحث ذكي');
export const dueToday = leads => ({ ready: readyToSend(leads), followups: followupsDue(leads), replies: repliesWaiting(leads) });
