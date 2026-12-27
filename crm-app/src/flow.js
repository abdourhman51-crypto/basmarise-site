// The day's work as one list: which clinic is next, why, and on which channel. Pure functions.
import {
  NEW, SENT, REPLIED, CALL, OFFER, today, num, usageOf, capsFor, pickChannel, chOf, channelsOf, CH, CH_ORDER, topHook, dayWork,
  compose, linesOf, OURS, talkOf, dailyOf, isDZ, buildFollowup, buildNudge, quickReplies, parseReply, parseAI, human, dialectOk, guessReply, whenOf, atHour, norm, applyMark, addDays, when, LOST, repliesWaiting,
} from './lib.js';

export const dayRow = (outreach, t = today()) => outreach.find(o => o.date === t) || {};
export const target = dailyOf; // messages a day, first ones and follow-ups together
export const doneOf = d => Math.max(0, num(d.count) + num(d.followups) - num(d.auto)); // what left by itself (automatic email) is not the owner's work
// kinds that are messages we start (they count in the day's target)
export const COUNTED = ['warm', 'follow', 'new'];
export const MODE_KINDS = { go: ['reply', 'call', 'warm', 'follow', 'new'], send: ['new'], follow: ['follow'], reply: ['reply'], warm: ['warm'], call: ['call'] };
export const kindOf = l => !l ? '' : repliesWaiting([{ ...l, snooze: '' }]).length ? 'reply' : l.stage === CALL ? 'call' : [REPLIED, OFFER].includes(l.stage) ? 'warm' : l.stage === SENT ? 'follow' : (l.stage || NEW) === NEW ? 'new' : '';
// the list a clinic belongs to, to open the send page on it
export const modeOf = l => ({ reply: 'reply', call: 'call', warm: 'warm', follow: 'follow' }[kindOf(l)] || 'send');

// Who first: the clinics we can say something concrete to, then the ones that spend the most on ads.
const WEAK = ['ad', 'old', 'result', 'dump'];
export const quality = l => {
  const h = topHook(l);
  return (h && !WEAK.includes(h.key) ? 60 : 0) + (parseAI(l)?.result?.drafts ? 15 : 0) + num(l.score) / 2 + Math.min(num(l.ads), 10) * 2 + (num(l.reviews) >= 10 ? 8 : 0);
};

// { items: [{ id, kind, ch }], held: { cap, target } }. held = ready clinics left for tomorrow, and why.
// first = a clinic to start with, whatever its place in the list. over = ignore today's limits.
export function buildQueue(leads, { outreach = [], settings = {}, mode = 'go', first = '', ch = '', over = false, t = today() } = {}) {
  const kinds = MODE_KINDS[mode] || MODE_KINDS.go, work = dayWork(leads, t), day = dayRow(outreach, t);
  const usual = capsFor(outreach, t), usage = { ...usageOf(day) }, held = { cap: 0, target: 0 };
  const caps = over ? { wa: 999, ms: 999, ig: 999, sms: 999, em: usual.em } : usual; // the server itself stops emails at their limit
  let left = target(settings) - doneOf(day);
  const items = [], seen = new Set();
  const add = (l, kind, k) => { items.push({ id: l.id, kind, ch: k }); seen.add(l.id); usage[k] = num(usage[k]) + 1; if (COUNTED.includes(kind)) left--; };
  const best = (l, prefer) => pickChannel(l, { usage, prefer, caps });
  const byChannel = list => CH_ORDER.flatMap(k => list.filter(x => x.ch === k)); // the same app many times in a row: no jumping around

  const start = first && leads.find(l => l.id === first);
  if (start) { add(start, kindOf(start) || 'new', ch || best(start, chOf(start.channel))); items[0].forced = true; }
  const take = (kind, list) => { if (kinds.includes(kind)) list.filter(l => !seen.has(l.id)).forEach(l => add(l, kind, best(l, chOf(l.channel)))); };
  take('reply', work.replies); take('call', work.calls); take('warm', work.warm);
  const at = items.length;
  take('follow', work.followups);
  items.push(...byChannel(items.splice(at)));
  if (kinds.includes('new')) {
    const fresh = [];
    for (const l of [...work.ready].sort((a, b) => quality(b) - quality(a))) {
      if (seen.has(l.id)) continue;
      const k = best(l, ''), writable = channelsOf(l).some(c => !c.dead && c.msg);
      if (!over && left <= 0) { held.target++; continue; }
      if ((caps[k] && num(usage[k]) >= caps[k]) || (writable && !CH[k].msg)) { held.cap++; continue; } // its channels are full today: tomorrow, not a phone call
      fresh.push({ id: l.id, kind: 'new', ch: k }); seen.add(l.id); usage[k] = num(usage[k]) + 1; left--;
    }
    items.push(...byChannel(fresh));
  }
  return { items, held };
}
// Did something happen to this clinic since the list was made (a reply, a message from another phone)? Then it is not this step's turn any more.
// forced = the owner opened this very clinic: it is shown whatever happened to it.
export const stale = (item, l, t = today()) => !l || (!item.forced && (kindOf(l) !== item.kind || (['follow', 'warm'].includes(item.kind) && String(l.fuAt || '') >= t)));

// The day and hour they proposed, counted from the day they wrote it ("غدوة" of a message from yesterday is today).
export function proposed(l, t = today()) {
  const at = l.replyAt ? new Date(l.replyAt) : null, wrote = at && !Number.isNaN(+at) ? new Date(at - at.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : t;
  const w = whenOf(l.replyText, wrote);
  const p = talkOf(l).plan, day = w.day || p.day; // the day may be in one message and the hour in the next
  return { day: day >= t ? day : '', time: w.time || p.time };
}

export const MARK_OF = { new: 'sent', follow: 'follow', warm: 'nudge', call: 'nudge', reply: 'answered' };

// What is recorded once this message has left. open = the owner says the talk goes on although their words read like "no" or "later".
export function stepsFor(kind, l, { ch = '', text: said = '', opt = {}, open = false, t = today() } = {}) {
  const m = { what: MARK_OF[kind], ch, said };
  if (kind === 'new') return [{ ...m, version: opt.version || '', line: opt.line || '', lineSrc: opt.lineSrc || '' }];
  const means = kind === 'reply' && !open ? opt.kind || replyMeaning(l) : '';
  if (means === 'no') return [m, { what: 'no' }];
  if (means === 'later') { const d = String(replyDoc(l).laterDate || ''); return [m, { what: 'later', next: /^\d{4}-\d\d-\d\d$/.test(d) && d > t ? d : addDays(t, 14) }]; }
  if (means === 'month') return [m, { what: 'later', next: addDays(t, 30) }];
  if (means === 'timing') return [m, { what: 'later', next: addDays(t, /شهر|mois|رمضان|العيد/.test(l.replyText || '') ? 30 : 14) }];
  if (means === 'time' || (means === 'phone' && l.stage !== CALL)) { const w = proposed(l, t); if (w.day && w.time) return [m, { what: 'call', next: w.day, callAt: `${w.day} ${w.time}` }]; }
  return [m];
}
// The same steps said in words: what the app will do by itself afterwards.
export function afterThat(kind, l, steps, t = today()) {
  const r = steps.reduce((x, m) => applyMark(x, { day: t, ...m }).row, l);
  if (kind === 'reply' && r.stage === LOST) return 'تتسجل: قالو لا، وما نعاودوش نراسلوهم';
  if (kind === 'reply' && steps.some(m => m.what === 'call')) return `يتسجل الموعد ${when(r.next, t)} ${atHour(r)}`;
  if (r.stage === LOST) return 'هادي آخر متابعة، من بعدها نخليوهم 3 شهور';
  if (kind === 'call') return 'الموعد يبقى هنا حتى تكتب واش صرا';
  if (r.later && steps.some(m => m.what === 'later')) return `نذكرك ترجعلهم ${when(r.next, t)}`;
  return r.next ? `إذا ما ردوش نذكرك ${when(r.next, t)}` : '';
}

/* ---------- what can be said ---------- */
const uniq = list => { const seen = new Set(); return list.filter(o => { const k = norm(o.text); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
const text = v => typeof v === 'string' ? v : (v && (v.draft || v.text)) || '';
// Every wording we can offer for this step, the recommended one first: [{ text, note, version, line, lineSrc, ai }]
export function optionsFor(kind, l, { version, name } = {}) {
  if (kind === 'new') {
    const lines = linesOf(l), say = (o, note) => { const m = compose(l, { ...o, name }); return { text: m.text, note, version: m.version || o.version, line: m.line, lineSrc: (lines.find(x => x.line === m.line) || {}).source || '', ai: m.source === 'ai' }; };
    const v = [version, l.version].find(x => OURS.includes(x)) || '1', other = { 1: 'سؤال: تستقبلو مرضى جدد؟', 2: 'سؤال: منين يجيوكم المرضى؟', 3: 'تقترح عليهم الفكرة' };
    return uniq([
      say({ version: v }, 'المقترحة'),
      ...OURS.filter(x => x !== v && x !== '3').map(x => say({ version: x }, other[x])),
      ...lines.slice(1, 5).map(x => say({ version: v, line: x.line }, x.source ? 'من ' + x.source : '')),
    ]);
  }
  if (kind === 'follow') {
    const own = { text: buildFollowup({ ...l, ai: '' }, undefined, { name }), note: 'بكلام آخر' };
    return uniq([{ text: buildFollowup(l, undefined, { name }), note: 'المقترحة' }, own]);
  }
  if (kind === 'reply') {
    const r = replyDoc(l), dz = isDZ(l), ok = x => x && dialectOk(x, dz);
    const ai = [text(r.draft), ...(Array.isArray(r.alts) ? r.alts : []).map(text)].map(human).filter(ok).map((x, i) => ({ text: x, note: i ? 'زاوية أخرى' : 'المقترح', ai: true }));
    const own = quickReplies(l).map(q => ({ text: q.text, note: q.when, kind: q.kind })), sure = own[0] && own[0].kind !== 'unsure';
    return uniq(sure ? [own[0], ...ai, ...own.slice(1)] : [...ai, ...own]); // the script first; the AI only when the script does not know the answer
  }
  return uniq([{ text: buildNudge(l), note: 'المقترحة' }, ...(kind === 'warm' ? [{ ...l, later: '', nudge: '' }, { ...l, later: '', nudge: '1' }].map(x => ({ text: buildNudge(x), note: 'بكلام آخر' })) : [])]);
}
// The AI's answer belongs to one message of theirs: a newer message makes it out of date.
export function replyDoc(l) {
  const a = parseReply(l), r = a?.result || a || {};
  return a?.at && l.replyAt && a.at < l.replyAt ? {} : r;
}
export const replyMeaning = l => talkOf(l).key;
// Channels a message can go through for this clinic, live ones first.
export const waysOf = l => { const c = channelsOf(l); return [...c.filter(x => !x.dead), ...c.filter(x => x.dead)]; };
