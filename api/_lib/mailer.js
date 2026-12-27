// Email that works by itself while the owner has the CRM open: one clinic at a time, slowly, and every email is kept to be read again.
// The same mailbox is read for answers, so a clinic that replied is never followed up by mistake. No AI, nothing to pay.
// State is one row of `patients` with kind 'mail' (like pulse.js: no list action returns that table).
const { read, readOne, ensure, updateOne, bumpDay } = require('./store');
const C = require('./clinic'), course = require('./course');
const T = 'patients', ID = 'mail-state';
const MIN = 6e4, GAP = () => (4 + Math.random() * 4) * MIN, BOX_EVERY = 3 * MIN;
const clean = s => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '');

async function state() {
  const s = await readOne(T, ID); if (s) return s;
  await ensure(T, { id: ID, kind: 'mail', on: '', next: '', boxAt: '', log: [], created: new Date().toISOString() });
  return await readOne(T, ID);
}
// A young mailbox starts small: 5 a day, 2 more with each day already worked, never above the limit of the mailbox.
function capOf(days, day) {
  const worked = days.filter(d => d.date < day && Number(d.emails) >= 3).length;
  return Math.min(Number(process.env.EMAIL_DAILY_CAP || 15), 5 + 2 * worked);
}
// Emails leave while the clinic is at work, on its own clock, and never on Friday.
function atWork(l, now = Date.now()) {
  const d = new Date(now + C.clockOf(l) * MIN), h = d.getUTCHours();
  return d.getUTCDay() !== 5 && h >= 9 && h < 18;
}
const mailTo = l => (C.channelsOf(l).some(c => c.k === 'em' && !c.dead) ? C.contactsOf(l).em.toLowerCase() : '');
const hasWa = l => C.channelsOf(l).some(c => c.k === 'wa' && !c.dead);
// They told us to write to an address: that email goes before everything else. Only answers of the last day, once.
const asked = leads => leads.filter(l => C.mailAsked(l.replyText) && C.chOf(l.channel) !== 'em' && ![C.LOST, C.WON].includes(l.stage) && Date.now() - Date.parse(l.replyAt || 0) < 864e5);
// Follow-ups of emails first, then new clinics: those without WhatsApp, then the ones WhatsApp would reach last.
function candidates(leads, day) {
  const used = new Set(leads.filter(l => (l.stage || C.NEW) !== C.NEW).map(l => C.contactsOf(l).em.toLowerCase()).filter(Boolean));
  const follow = C.followupsDue(leads, day).filter(l => C.chOf(l.channel) === 'em' && mailTo(l) && l.lastTouch !== day);
  const fresh = C.readyToSend(leads, day).filter(l => mailTo(l) && !used.has(mailTo(l)))
    .sort((a, b) => hasWa(a) - hasWa(b) || (Number(a.score) || 0) - (Number(b.score) || 0));
  return [...follow.map(l => ({ l, what: 'follow' })), ...fresh.map(l => ({ l, what: 'sent' }))];
}
function write({ l, what }, leads, name) {
  if (what === 'answered') { const m = C.mailToOffice(l, name); return { id: l.id, what, subject: m.subject, text: m.text, said: m.text }; }
  const m = what === 'follow' ? { text: C.buildFollowup(l, undefined, { name }) } : C.compose(l, { version: C.pickVersion(leads), name });
  return m.text && { id: l.id, what, subject: C.emailSubject(l), text: C.emailBody(l, m.text, name), said: m.text, ...(what === 'sent' ? { version: m.version, line: m.line, lineSrc: m.source } : {}) };
}
const save = fn => updateOne(T, ID, s => fn({ ...s, log: s.log || [] }));

const view = (s, more = {}) => ({ on: s.on === '1', next: s.next || '', stop: s.stop || '', log: (s.log || []).slice(0, 40), ...more });
async function status() {
  const [s, leads, days, day] = await Promise.all([state(), read('leads'), read('outreach'), course.dayNow()]);
  const list = candidates(leads.rows, day), d = days.rows.find(x => x.date === day) || {};
  return view(s, { cap: capOf(days.rows, day), sent: Number(d.emails) || 0, waiting: list.length, open: list.filter(x => atWork(x.l)).length });
}
// How it goes, in numbers only: no clinic, no address, no text.
async function health() {
  const s = await status(), leads = (await read('leads')).rows, x = await state();
  return { on: s.on, sent: s.sent, cap: s.cap, waiting: s.waiting, open: s.open, asked: asked(leads).length, boxAt: x.boxAt || '', next: s.next, stop: hide(s.stop),
    log: s.log.slice(0, 20).map(m => ({ at: m.at, what: m.what, error: hide(m.error) })) };
}
const hide = t => String(t || '').replace(/\S+@\S+/g, '…');
async function turn(on) { await state(); await save(s => ({ ...s, on: on ? '1' : '', stop: '', bad: 0, next: '' })); return status(); }

// Called every minute by the open CRM. Does one thing at most: read the mailbox, or send one email.
let turnNow = false; // one at a time in this process; between processes the clock below decides
async function step(sendOne, onlyAsked) {
  if (turnNow) return { did: '' };
  turnNow = true; try { return await work(sendOne, onlyAsked); } finally { turnNow = false; }
}
async function work(sendOne, onlyAsked) {
  const s = await state(), now = Date.now();
  if (!onlyAsked && now - (Date.parse(s.boxAt) || 0) > BOX_EVERY) {
    let mine = false; await save(x => { mine = x.boxAt === s.boxAt; return mine ? { ...x, boxAt: new Date(now).toISOString() } : x; });
    if (mine) return { did: 'box', ...(await box().catch(e => { console.error('mailbox', String(e.message || e).slice(0, 160)); return { replies: 0, error: true }; })) };
  }
  if (s.on !== '1' || (!onlyAsked && Date.parse(s.next) > now)) return { did: '' };
  const [leads, days, set, day] = await Promise.all([read('leads').then(r => r.rows), read('outreach').then(r => r.rows), readOne('settings', 'main'), course.dayNow()]);
  const d = days.find(x => x.date === day) || {};
  if ((Number(d.emails) || 0) >= capOf(days, day)) return { did: '' };
  const first = asked(leads)[0], pick = first ? { l: first, what: 'answered' } : onlyAsked ? null : candidates(leads, day).find(x => atWork(x.l)), mail = pick && write(pick, leads, (set || {}).name);
  if (!mail) return { did: '' };
  // two open screens must not send twice: only the one that moves the clock forward sends
  let mine = false; await save(x => { mine = x.on === '1' && (x.next || '') === (s.next || ''); return mine ? { ...x, next: new Date(now + GAP()).toISOString() } : x; });
  if (!mine) return { did: '' };
  const note = { at: new Date().toISOString(), id: pick.l.id, business: pick.l.business, what: pick.what, subject: mail.subject, text: mail.text };
  try {
    if (first) await updateOne('leads', first.id, l => ({ ...l, email: C.mailAsked(l.replyText), dead: C.deadOf(l).filter(k => k !== 'em').join(',') }));
    await sendOne({ ...mail, day });
    await save(x => ({ ...x, bad: 0, log: [note, ...x.log].slice(0, 60) }));
    await bumpDay(day, { auto: 1 }).catch(e => console.error('auto count', e.message));
    return { did: 'sent', mail: note };
  } catch (e) {
    const gone = [550, 551, 553, 554].includes(e.code5) && /user|mailbox|recipient|address|exist|unknown/i.test(e.message), error = String(e.message || e).slice(0, 200);
    if (gone) await course.mark({ id: pick.l.id, what: 'dead', ch: 'em', day }).catch(() => {});
    // three failures in a row: something is wrong with the mailbox, so it stops and says so
    await save(x => { const bad = (Number(x.bad) || 0) + (gone ? 0 : 1); return { ...x, bad, ...(bad >= 3 ? { on: '', stop: error } : {}), log: [{ ...note, error }, ...x.log].slice(0, 60) }; });
    return { did: 'failed', mail: { ...note, error } };
  }
}

/* ---------- answers ---------- */
// Only what they typed: the quoted email under it is cut.
const QUOTE = /^\s*(>|-{2,}\s*(original|message|الرسالة)|on .{5,120}wrote:|le .{5,120}a écrit\s*:|من:|from:|de\s*:|(في|بتاريخ) .{5,160}(كتب|كتبت)|sent from my|envoyé de)/i;
const typed = t => { const L = clean(t).split('\n'), i = L.findIndex(x => QUOTE.test(x)); return (i < 0 ? L : L.slice(0, i)).join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000); };
const ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
async function box() {
  const { SMTP_USER, SMTP_PASS } = process.env; if (!SMTP_USER || !SMTP_PASS) return { replies: 0 };
  const { ImapFlow } = require('imapflow'), { simpleParser } = require('mailparser');
  const leads = (await read('leads')).rows, by = new Map(); for (const l of leads) { const e = C.contactsOf(l).em.toLowerCase(); if (e && (l.stage || C.NEW) !== C.NEW && !by.has(e)) by.set(e, l); }
  const port = Number(process.env.IMAP_PORT || 993), host = process.env.IMAP_HOST || 'mail.spacemail.com';
  const im = new ImapFlow({ host, port, secure: port === 993, auth: { user: SMTP_USER, pass: SMTP_PASS }, logger: false, socketTimeout: 25000, greetingTimeout: 12000 });
  im.on('error', () => { /* said by the call that failed */ });
  let replies = 0; const names = [];
  await im.connect();
  try {
    await im.mailboxOpen('INBOX', { readOnly: true }); // nothing is marked as read: the owner's mailbox stays as it is
    const uids = (await im.search({ since: new Date(Date.now() - 3 * 864e5) }, { uid: true })) || [], want = [];
    if (uids.length) for await (const m of im.fetch(uids.slice(-150), { envelope: true, uid: true }, { uid: true })) {
      const from = String(m.envelope?.from?.[0]?.address || '').toLowerCase(), lost = /^(mailer-daemon|postmaster)@/.test(from);
      if (lost || by.has(from)) want.push({ uid: m.uid, from, lost });
    }
    for (const w of want.slice(-25)) {
      const m = await im.fetchOne(w.uid, { source: { maxLength: 200000 }, internalDate: true }, { uid: true }), p = await simpleParser(m.source);
      const at = new Date(m.internalDate || p.date || Date.now()).toISOString();
      if (w.lost) { // it came back: that address is closed for this clinic
        const raw = m.source.toString('latin1'); if (!/^status:\s*5|\b55[0-4]\b/im.test(raw)) continue;
        const l = (raw.match(ADDRESS) || []).map(x => by.get(x.toLowerCase())).find(Boolean);
        if (l && mailTo(l)) { await course.mark({ id: l.id, what: 'dead', ch: 'em' }); by.delete(C.contactsOf(l).em.toLowerCase()); }
        continue;
      }
      const auto = String(p.headers.get('auto-submitted') || 'no').toLowerCase() !== 'no' || p.headers.has('x-autoreply'), text = typed(p.text || String(p.html || '').replace(/<[^>]+>/g, ' '));
      if (auto || !text) continue;
      const r = await course.inbound({ email: w.from, text, at, channel: 'إيميل' });
      if (r.matched && !r.auto && !r.old) { replies++; names.push(r.lead.business); }
    }
  } finally { await im.logout().catch(() => im.close()); }
  return { replies, names };
}
module.exports = { state, status, health, asked, turn, step, box, candidates, capOf, atWork, typed };
