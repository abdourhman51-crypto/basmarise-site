// The app's side of the rules. Everything about a clinic (country, dialect, channels, messages, what a send changes) comes from
// api/_lib/clinic.js, the same file the server runs, so a button here and a WhatsApp seen by the server always agree.
import C from '../../api/_lib/clinic.js';
import { JO } from './space.js';
import { toJo } from './jo-words.js';

export const {
  DZ_MARKET, GULF_MARKET, JO_MARKET, STAGES, NEW, SENT, REPLIED, CALL, OFFER, WON, LOST, CH, CH_ORDER, FU_DAYS,
  today, addDays, num, cnt, daysBetween, daysSince, parseJSON, norm, seedOf, marketOf, isDZ, isJO, toJO, contactsOf, channelsOf, waState, numbersOf, noWa, fbPage, pickChannel, reachable, linkFor, deadOf, chOf, igHandle, phone, countryOf, url,
  human, myName, NO_SITE_CLAIM, hooksOf, giftOf, noticeOf, careOf, OWN, VERSIONS, OURS, chatOf, talkOf, dailyOf, asleep, linesOf, compose, buildMessage, buildFollowup, buildNudge, quickReplies, scriptOf, stepOf, guessReply, whenOf, hourOf, ownHour, hasDrafts, wrongDialect, dialectOk,
  emailSubject, emailBody, qFailed, isNew, isDue, adsState, adsFresh, followupsDue, repliesWaiting, warmDue, callsBooked, callsToday, usageOf, capsFor, gotReply, pickVersion, touchedToday, replyBy, versionOf, oldWords, insights, applyMark,
} = C;

export { JO };
// for what the browser itself shows (a confirm box)
export const say = t => (JO ? toJo(t) : t);
export const LEAD_STAGES = STAGES;
export const STAGE_LABEL = { [NEW]: 'جديدة', [SENT]: 'بعثنا', [REPLIED]: 'ردت', [CALL]: 'موعد', [OFFER]: 'عرض', [WON]: 'زبون', [LOST]: 'ما زبطتش' };
export const STAGE_TONE = { [NEW]: 'gray', [SENT]: 'blue', [REPLIED]: 'violet', [CALL]: 'amber', [OFFER]: 'amber', [WON]: 'green', [LOST]: 'red' };
export const stageLabel = s => STAGE_LABEL[s] || s || '';
export const DEFAULT_MEET = 'https://basmarise.com/booking.html';
export const igProfile = h => igHandle(h) ? `https://www.instagram.com/${encodeURIComponent(igHandle(h))}/` : '';

export const parseAI = lead => parseJSON(lead && lead.ai);
export const parseReply = lead => parseJSON(lead && lead.aiReply);

// Kept per row object: rows are never edited in place in the app, so an unchanged clinic is never worked out twice.
const memo = fn => { const m = new WeakMap(); return l => { if (!m.has(l)) m.set(l, fn(l)); return m.get(l); }; };
const canSay = memo(l => !!buildMessage(l));
const canReach = memo(reachable);
export const topHook = memo(l => hooksOf(l)[0] || null);

/* ---------- lists of the day ---------- */
export const readyToSend = (leads, t = today()) => leads.filter(l => isNew(l) && adsFresh(l, t) && !touchedToday(l, t) && canReach(l) && canSay(l));
// good on paper, but its ad was never checked or the check is too old
export const needAdsCheck = (leads, t = today()) => leads.filter(l => isNew(l) && adsState(l) !== 'no' && !adsFresh(l, t) && canReach(l));
// clinics from the finder nobody has looked at yet (looking is optional: they are sendable without it)
export const toSort = leads => leads.filter(l => isNew(l) && !l.q1 && l.source === 'بحث ذكي');
export const dayWork = (leads, t = today()) => ({
  ready: readyToSend(leads, t), unchecked: needAdsCheck(leads, t), followups: followupsDue(leads, t), replies: repliesWaiting(leads, t), warm: warmDue(leads, t), calls: callsToday(leads, t),
});

/* ---------- ads proof (Meta Ad Library) ---------- */
const MONTHS = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const dateAr = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${+m[3]} ${MONTHS[+m[2] - 1]}` : ''; };
export const dayName = d => DAYS[new Date(d + 'T12:00:00Z').getUTCDay()] || '';
// "اليوم", "غدوة", "3 جانفي": how a date is said when talking about the plan
export const when = (d, t = today()) => !d ? '' : d === t ? 'اليوم' : d === addDays(t, 1) ? 'غدوة' : d === addDays(t, -1) ? 'البارح' : dateAr(d);
// "على 16:00", and when the clinic lives on another clock: "على 16:00 عندهم (14:00 عندك)"
export const atHour = (l, hm = hourOf(l)) => { const own = ownHour(l, hm); return !hm ? '' : own === hm ? `على ${hm}` : `على ${hm} عندهم (${own} عندك)`; };
export const adsLabel = l => {
  const st = adsState(l);
  if (st === 'unknown') return 'إعلاناتها مازال ما تفحصتش';
  if (st === 'no') return 'ما عندها حتى إعلان دروك';
  const since = dateAr(l.adsSince);
  return `${cnt(num(l.ads), 'ad')}${since ? ' من ' + since : ''}`;
};
export const adsLibUrl = l => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&q=${encodeURIComponent(l.business || '')}&search_type=keyword_unordered`;
// The finder guesses the gap from the ad alone. Once we know the clinic has a website, a "no site / no online booking / no page" guess is wrong: hide it.
export const gapOf = l => (l?.website && NO_SITE_CLAIM.test(l?.gap || '')) ? '' : (l?.gap || '');
export const researchStale = l => !l?.mapsAt || daysSince(l.mapsAt) > 30;
export const adsStale = l => adsState(l) === 'unknown' || daysSince(l.adsAt) > 7;

// Everything a mark can change on a clinic: what must be put back when it is undone.
export const TOUCHED = ['stage', 'sent', 'fu', 'fuAt', 'nudge', 'next', 'lastTouch', 'source', 'channel', 'version', 'line', 'lineSrc', 'said', 'answered', 'later', 'callAt', 'replyText', 'replyAt', 'notes', 'dead', 'waOk', 'waNo', 'chat', 'snooze'];
export const touchedOf = l => Object.fromEntries(TOUCHED.map(k => [k, l[k] || '']));

// full-row snapshot restore: keys that exist now but not in the snapshot are blanked (the server merges)
export const restoreRow = (before, current) => {
  const r = { ...before };
  Object.keys(current || {}).forEach(k => { if (!(k in r)) r[k] = ''; });
  delete r.adsPending; delete r.aiPending;
  return r;
};

/* ---------- small device helpers ---------- */
const pre = JO ? 'jo.' : ''; // both can be opened in the same browser
export const ls = {
  get: (k, d = '') => { try { return localStorage.getItem(pre + k) ?? d; } catch { return d; } },
  set: (k, v) => { try { v === '' || v == null ? localStorage.removeItem(pre + k) : localStorage.setItem(pre + k, v); } catch { /* private mode: nothing is kept */ } },
  json: (k, d) => { try { return JSON.parse(localStorage.getItem(pre + k)) ?? d; } catch { return d; } },
};
const agent = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent);
export const isApple = () => /iPhone|iPad|iPod/i.test(agent()) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isPhone = () => /Android/i.test(agent()) || isApple();
// The old way of copying works where the new one is refused (some in-app browsers), and it is done before the page is left.
export const copyText = async t => {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* try the old way */ }
  const el = document.createElement('textarea'); el.value = t; el.readOnly = true; el.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.appendChild(el); el.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { el.remove(); }
};
// The writer sometimes returns an object (main text + what to say if asked about clients / if it's a bad time): plain lines.
export const plain = v => {
  if (!v || typeof v !== 'object') return String(v ?? '');
  if (Array.isArray(v)) return v.map(plain).filter(Boolean).join('\n');
  const ks = Object.keys(v).filter(k => typeof v[k] === 'string' && v[k].trim());
  if (!ks.length) return '';
  const main = ks.find(k => /^(text|script|call|opening|main)$/i.test(k)) || ks[0];
  const lab = k => /client|experience|عملاء/i.test(k) ? 'إذا سقساوك على الزبائن: ' : /time|busy|later|وقت/i.test(k) ? 'إذا ما كانش الوقت مناسب: ' : '';
  return [v[main], ...ks.filter(k => k !== main).map(k => lab(k) + v[k])].join('\n');
};
