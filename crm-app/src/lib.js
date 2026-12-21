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

// Fallback templates (used when AI drafts are missing). Course order: a researched fact about them first, then who we are
// in result terms (more bookings, more income; never the method or tool), then one simple question.
const MON_DZ = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MON_GULF = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthOf = (d, dz) => { const m = String(d || '').match(/^\d{4}-(\d{2})/); return m ? (dz ? MON_DZ : MON_GULF)[Number(m[1]) - 1] : ''; };
// The owner's name as it must be written (a common misspelling is corrected).
export const myName = n => String(n || '').replace(/عبد\s*ال?معي?ز/g, 'عبد المعز').trim() || 'عبد المعز';
// A hook built only from facts we collected (ad library + Google Maps). Empty when we know nothing specific.
export function autoHook(l) {
  const dz = isDZ(l), since = monthOf(l.adsSince, dz), ads = num(l.ads) > 0, noSite = !!l.mapsAt && !l.website;
  const rate = l.rating && num(l.reviews) >= 10 ? `${l.rating} من ${num(l.reviews)} مراجعة` : '';
  if (dz) {
    if (ads && noSite) return `إعلاناتكم طالقة${since ? ' من ' + since : ''} وما عندكمش موقع يحجزو فيه الناس، يعني طلبات ودراهم راهي تروح.`;
    if (rate && noSite) return `عندكم ${rate} في قوقل، بصح اللي يحوس يحجز ما يلقاش موقع، وهنا طلبات راهي تروح.`;
    if (ads && rate) return `إعلاناتكم طالقة${since ? ' من ' + since : ''} وعندكم ${rate} في قوقل، سمعة مليحة تقدر تجيب حجوزات كثر.`;
  } else {
    if (ads && noSite) return `إعلاناتكم شغالة${since ? ' من ' + since : ''} وما عندكم موقع يحجز فيه المريض، يعني طلبات وفلوس تضيع.`;
    if (rate && noSite) return `عندكم ${rate} في قوقل، بس اللي يبي يحجز ما يلقى موقع، وهنا طلبات تضيع.`;
    if (ads && rate) return `إعلاناتكم شغالة${since ? ' من ' + since : ''} وعندكم ${rate} في قوقل، سمعة تقدر تجيب حجوزات أكثر.`;
  }
  return '';
}
const hookOf = l => dot(l.line) || autoHook(l) || '[معلومة حقيقية عليهم من البحث]';
const MSG_GULF = {
  'أ': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز، نساعد العيادات تجيب حجوزات أكثر ودخل أكثر. أرسل لك اللي لقيته بدقيقة؟`,
  'ب': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز، نساعد العيادات تجيب حجوزات أكثر ودخل أكثر. راضين عن عدد الحجوزات اللي توصلكم الحين؟`,
  'ج': (l, me) => `${hookOf(l)}\nمعك ${me} من بسمة رايز، نساعد العيادات تجيب حجوزات أكثر ودخل أكثر. أرسل لك فكرتين قصار تزيد حجوزاتكم؟`,
};
const MSG_DZ = {
  'أ': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز، نعاونو العيادات يجيبو حجوزات كثر ومدخول كثر. نبعثلك واش لقيت في دقيقة؟`,
  'ب': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز، نعاونو العيادات يجيبو حجوزات كثر ومدخول كثر. راكم راضيين على عدد الحجوزات اللي يجيكم دروك؟`,
  'ج': (l, me) => `${hookOf(l)}\nمعاك ${me} من بسمة رايز، نعاونو العيادات يجيبو حجوزات كثر ومدخول كثر. نبعثلك زوج أفكار قصار يزيدولكم الحجوزات؟`,
};
const FU_DZ = [
  l => `السلام عليكم، حبيت نتأكد بلي الرسالة وصلتك. عارف راكم مشغولين.`,
  l => `فكرة صغيرة تزيدلكم الحجوزات: ${l.line2 ? dot(l.line2) : '[ملاحظة ثانية من البحث]'} إذا تحب نشرحلك كيفاش في 20 دقيقة.`,
  l => `هادي آخر رسالة باش ما نقلقكش. إذا الموضوع ماشي وقتو ما كان حتى مشكل، وإذا حبيت نهدرو في أي وقت راني هنا.`,
];
const FU = [
  l => `${greet(l)}، بس حبيت أتأكد إن رسالتي وصلتك. أدري إنكم مشغولين.`,
  l => `${greet(l)}، فكرة سريعة تزيد حجوزاتكم: ${l.line2 ? dot(l.line2) : '[ملاحظة ثانية من البحث]'} إذا تحب، أشرح لك كيف في 20 دقيقة.`,
  l => `${greet(l)}، هذي آخر رسالة مني عشان ما أزعجك. إذا الموضوع مو أولوية الحين ولا يهمك، وإذا حبيت نتكلم بأي وقت أنا موجود هنا.`,
];

// Messages must read as typed by hand on a phone: no commas, full stops, semicolons, quotes or dashes.
// A sentence that ended mid-line starts a new line; numbers like 4.2 and 09:30 keep their marks.
export function human(t) {
  return String(t || '').split('\n').map(line => line
    .replace(/(\D|^)[.]{2,}|…/g, '$1 ')
    .replace(/([^\d\s])[.!]+\s+(?=\S)/g, '$1\n')
    .replace(/[«»"“”]/g, '')
    .replace(/\s+[—–-]\s+|[—–]/g, ' ')
    .replace(/[،;؛]/g, ' ')
    .replace(/(\D):|:(\D)/g, '$1 $2')
    .replace(/,(?!\d)|(?<!\d),/g, ' ')
    .replace(/(?<!\d)[.!]+|[.!]+(?!\d)/g, '')
    .replace(/[ \t]+([؟?])/g, '$1').replace(/([؟?]){2,}/g, '$1')
    .split('\n').map(x => x.replace(/[ \t]{2,}/g, ' ').trim()).join('\n')
  ).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// First message: AI draft with «سطر» replaced by the chosen line; falls back to templates.
export function buildMessage(lead, { version, line, name } = {}) {
  const v = version || lead.version || 'أ', ln = dot(line ?? lead.line), me = myName(name);
  const d = (parseAI(lead)?.result?.drafts || {})[v];
  if (d) return human(String(d).replace(/«سطر»/g, ln || autoHook(lead) || '[السطر الشخصي]').replace(/\[(اسمي|اسمك)\]/g, me).replace(/عبد\s*ال?معي?ز/g, 'عبد المعز'));
  const M = isDZ(lead) ? MSG_DZ : MSG_GULF;
  return human((M[v] || M['أ'])({ ...lead, line: ln }, me));
}
// Follow-up i (0..2)
export function buildFollowup(lead, i = num(lead.fu), { line2, name } = {}) {
  const n = Math.min(Math.max(i, 0), 2), l2 = dot(line2 ?? lead.line2), me = myName(name);
  const f = (parseAI(lead)?.result?.followups || [])[n];
  if (f) return human(String(f).replace(/«سطر2»/g, l2 || '[ملاحظة ثانية]').replace(/\[(اسمي|اسمك)\]/g, me).replace(/عبد\s*ال?معي?ز/g, 'عبد المعز'));
  return human((isDZ(lead) ? FU_DZ : FU)[n]({ ...lead, line2: line2 ?? lead.line2 }));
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
// What a hand-made stage change must also record, so the clinic list, follow-ups and daily numbers agree.
export function stagePatch(l, st) {
  const t = today();
  if (st === 'تواصلنا' && l.stage === 'عميل محتمل') return { patch: { stage: st, sent: l.sent || t, fu: '0', next: addDays(t, FU_DAYS[0]), lastTouch: t }, field: 'count' };
  if (st === 'رد علينا' && l.stage !== 'رد علينا') return { patch: { stage: st, next: t, lastTouch: t, answered: '' }, field: 'replies' };
  if (st === 'مكالمة محجوزة' && l.stage !== 'مكالمة محجوزة') return { patch: { stage: st, lastTouch: t }, field: 'calls' };
  return { patch: { stage: st }, field: '' };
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
// Only clinics whose ads were checked in the Ad Library and are running now (checked in the last 14 days) are ready to send.
const canReach = l => l.stage === 'عميل محتمل' && hasDrafts(l) && !qFailed(l) && (l.instagram || l.email || l.whatsapp || l.phone);
export const adsFresh = l => adsState(l) === 'yes' && daysSince(l.adsAt) <= 14;
export const readyToSend = leads => leads.filter(l => canReach(l) && adsFresh(l));
// written but not sendable yet: ads never checked, or the last check is too old
export const needAdsCheck = leads => leads.filter(l => canReach(l) && adsState(l) !== 'no' && !adsFresh(l));
export const followupsDue = leads => leads.filter(l => l.stage === 'تواصلنا' && (!l.next || l.next <= today())).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
export const repliesWaiting = leads => leads.filter(l => l.stage === 'رد علينا' && l.answered !== '1');
// leads needing the user's yes/no sort decision (new from finder, not yet decided)
export const toSort = leads => leads.filter(l => l.stage === 'عميل محتمل' && !qFailed(l) && !l.q1 && l.source === 'بحث ذكي');
export const dueToday = leads => ({ ready: readyToSend(leads), unchecked: needAdsCheck(leads), followups: followupsDue(leads), replies: repliesWaiting(leads) });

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
// The finder guesses the gap from the ad alone. Once we know the clinic has a website, a "no site / no online booking / no page" guess is wrong: hide it.
const NO_SITE_CLAIM = /موقع|أونلاين|اونلاين|online|صفح|حجز مباشر|حجز أون|حجز اون/i;
export const gapOf = l => (l?.website && NO_SITE_CLAIM.test(l?.gap || '')) ? '' : (l?.gap || '');
export const researchStale = l => !l?.mapsAt || daysSince(l.mapsAt) > 30;
export const adsStale = l => adsState(l) === 'unknown' || daysSince(l.adsAt) > 7;

// full-row snapshot restore: keys that exist now but not in the snapshot are blanked (server may merge)
export const restoreRow = (before, current) => {
  const r = { ...before };
  Object.keys(current || {}).forEach(k => { if (!(k in r) && k !== 'adsPending' && k !== 'aiPending') r[k] = ''; });
  delete r.adsPending; delete r.aiPending;
  return r;
};
