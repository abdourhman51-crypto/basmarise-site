// CRM API (one function). Owner-only except ?a=portal, which serves a clinic's read-only view by its secret token.
//   GET  ?a=me | ?a=list&c=<collection>[&since=<iso>] | ?a=portal&t=<token>
//   POST ?a=login {password} | ?a=logout | ?a=save&c=<collection> {row} | ?a=del&c=<collection> {id}
//   Outreach: POST ?a=mark {id,what,ch,day,…} = one button press (saves the clinic and counts it) | POST ?a=unmark {id,before,…} takes it back
//             POST ?a=email {id,subject,text,what,…} sends and marks | POST ?a=import {rows} | POST ?a=maps {queries,city,max} | GET ?a=mapsrun&run=<id>
//             POST ?a=contacts {ids} reads the clinics' own websites (free), then finds the number they really use on WhatsApp | {ids:[one],force,no} one clinic, Facebook page first (no = the number that doesn't work)
//   Research: POST ?a=research {ids,force,write} → Apify → POST ?a=researchdone (signed webhook) merges Maps facts, then writes messages
//   Course + AI: POST ?a=ai {id,task,text} (forwarded to n8n) | GET ?a=brief[&kind=morning|evening] | POST ?a=inbound {instagram|email|whatsapp,text,channel,conversationId} | POST ?a=outbound {whatsapp,text} (sent from the phone)
//   Partner (app /jo/, header x-space: jo, own cookie): the same actions, only on their own clinics, see ALLOWED. Owner: POST ?a=partners {do,…}
//   Page «وين رانا دروك» (pulse.js): GET ?a=pulse | POST ?a=pulse {config|post,type|sync}. ?a=nudge and ?a=tick (Zernio's flow, the daily cron) only make us
//             look at Zernio again: they take nothing in and tell nothing, so they need no key.
//   n8n calls with header x-crm-key = CRM_API_KEY instead of the login cookie.
const crypto = require('crypto'), zlib = require('zlib');
const { as, scope, read, readSince, readFields, readMany, readOne, insert, remove, updateOne, id, migrateFromBlob, usingSupabase } = require('./_lib/store');
const C = require('./_lib/clinic');
const out = require('./_lib/outreach');
const auth = require('./_lib/auth');
const course = require('./_lib/course');
const research = require('./_lib/research');
const siteaudit = require('./_lib/siteaudit');
const adcheck = require('./_lib/adcheck');
const whatsapp = require('./_lib/whatsapp');
const partner = require('./_lib/partner');
const pulse = require('./_lib/pulse');
const mailer = require('./_lib/mailer'), wahook = require('./_lib/wahook');
// adCheck = facts about the running ad (hook, offer, call to action, copy, destination), rebuilt whenever its inputs change
const withAdCheck = r => { try { r.adCheck = clean(adcheck.facts(r), 1500); } catch (e) {} return r; };
// keep working after the answer is sent (Apify's webhook must get its answer fast, or it retries)
let later = p => p.catch(() => {});
try { const { waitUntil } = require('@vercel/functions'); later = p => waitUntil(p.catch(() => {})); } catch (e) { /* local dev */ }

const FIELDS = {
  leads: ['business', 'owner', 'phone', 'city', 'source', 'stage', 'notes', 'next', 'instagram', 'email', 'website', 'maps', 'rating', 'reviews',
    'district', 'category', 'peek', 'line', 'line2', 'channel', 'version', 'sent', 'fu', 'lastTouch',
    // course checks: q1 active, q2 decision-maker reachable, q3 can pay; warm = followed + genuine comment before the IG message
    'q1', 'q2', 'q3', 'warm', 'lineSrc', 'ai', 'aiReply', 'replyText', 'replyType', 'replyDraft', 'replyAt', 'answered', 'later', 'dm',
    // Algeria market: market = الخليج|الجزائر; audit = JSON from the lead finder (ads, site checks, gap, estimate)
    'market', 'whatsapp', 'facebook', 'audit', 'gap', 'score', 'lastActive',
    // Meta Ad Library proof (n8n ad check): ads = active ads count ('0' = none), adsSince = oldest start, adsAt = check date, adText = sample
    'ads', 'adsSince', 'adsAt', 'adText',
    // Google Maps research (Apify): mapsAt = research date, research = one-line facts summary, lastReview = newest review date
    'mapsAt', 'research', 'lastReview',
    // website check (free, our server): siteAt = check date, siteCheck = facts line; adCta = where the running ad sends people
    'siteAt', 'siteCheck', 'adCta', 'adCheck',
    // sending: dead = channels that don't work (wa,ig…), lang = dialect forced by hand (dz|gulf), fuAt = last follow-up day, nudge = messages since
    // their last reply, callAt = booked call "YYYY-MM-DD HH:MM", said = our last message, ctAt = the day their website was read for contacts
    'dead', 'lang', 'fuAt', 'nudge', 'callAt', 'said', 'ctAt',
    // WhatsApp: waOk = the number we have proof for, waNo = numbers that are not on WhatsApp, waAt = when we looked (whatsapp.js)
    'waOk', 'waNo', 'waAt',
    // chat = the whole talk, JSON [['u' us | 't' them, text, day]…], so that an answer knows what was said before
    'chat',
    // snooze = the day the owner put it off to
    'snooze',
    // booked on the site: from = the channel, fromVia = the video, fromFirst = the channel they first came by, fromSaid = they told us (sources.js)
    'from', 'fromVia', 'fromFirst', 'fromSaid'],
  clients: ['business', 'owner', 'phone', 'fee', 'start', 'payday', 'freelancer', 'status', 'notes'],
  freelancers: ['name', 'service', 'phone', 'cost'],
  tasks: ['title', 'client', 'owner', 'due', 'status'],
  payments: ['client', 'month', 'paid'],
  patients: ['client', 'name', 'phone', 'service', 'source', 'stage', 'appt', 'notes'],
  outreach: ['date', 'count', 'followups', 'replies', 'price', 'later', 'calls', 'emails', 'auto', 'wa', 'ig', 'ms', 'sms', 'tel', 'web'], // emails = sent by email; auto = those sent by mailer.js alone; wa, ig… = sent on that channel
  settings: ['name', 'start', 'meet', 'goal', 'market', 'total', 'daily', 'tz'], // total = messages a day (new + follow-ups), tz = the owner's clock, minutes ahead of UTC
};
const clean = (v, max = 2000) => typeof v === 'boolean' ? v : String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const LONG = { siteCheck: 1500, adCheck: 1500, adText: 1500, audit: 8000, ai: 16000, aiReply: 10000, notes: 4000, chat: 9000 };

function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b || {};
}

// Adds new leads, skipping clinics already in the CRM (same maps link, phone, instagram or email).
async function importLeads(list) {
  // a partner's list is Jordan only, and a clinic the owner already has is not written to by two people
  const jo = !!scope(), seen = new Set((await as(undefined, () => readFields('leads', ['maps', 'phone', 'whatsapp', 'facebook', 'business', 'instagram', 'email']))).flatMap(out.keysOf));
  const now = new Date().toISOString(), fresh = []; let dup = 0;
  for (const l of list.slice(0, 1000)) {
    const keys = out.keysOf(l);
    if (!l.business || keys.some(k => seen.has(k))) { dup++; continue; }
    const r = { id: id(), created: now, updated: now, stage: C.NEW };
    for (const k of FIELDS.leads) if (k in l && k !== 'stage') r[k] = clean(l[k], LONG[k]);
    if (jo) { r.market = r.market || C.JO_MARKET; if (C.countryOf(r) !== 'JO') { dup++; continue; } }
    if (C.countryOf(r)) r.market = C.marketOf(r); // the number and the city decide the dialect, not the search it came from
    fresh.push(withAdCheck(r)); keys.forEach(k => seen.add(k));
  }
  await insert('leads', fresh);
  return { added: fresh.length, dup, ids: fresh.map(r => r.id) };
}

// Starts the n8n lead finder (async). URL: N8N_FIND_URL, or the AI webhook URL with basmarise-ai → basmarise-find.
async function startFind(b) {
  const secret = process.env.N8N_SECRET;
  const url = process.env.N8N_FIND_URL || String(process.env.N8N_AI_URL || '').replace('basmarise-ai', 'basmarise-find');
  if (!url || !secret) throw new Error('البحث مازال مش مربوط: ناقص N8N_AI_URL و N8N_SECRET');
  const market = b.market === C.GULF_MARKET ? C.GULF_MARKET : C.DZ_MARKET;
  // all: the whole country (city can then be a Gulf country's name)
  const job = { market, all: !!b.all, city: clean(b.city, 80) || (b.all ? '' : market === C.DZ_MARKET ? 'الجزائر العاصمة' : 'الرياض'), kind: 'أسنان', count: Math.min(40, Math.max(5, Number(b.count) || 15)) };
  const known = (await readFields('leads', ['business', 'facebook'])).slice(-600).flatMap(r => [r.business, r.facebook]).filter(Boolean); // a page can change its name, not its link
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify({ ...job, known }) });
  if (!r.ok) throw new Error('n8n ما جاوبش (' + r.status + ')');
  return { started: true, ...job };
}

// names once saved as "Prof \\- Clinic" are shown without the backslash
const unslash = r => String(r.business || '').includes('\\') ? { ...r, business: r.business.replace(/\\(?=[^\w\s])/g, '') } : r;
// 'SA' can be only a guess from "the market is the Gulf": then every country is searched ('')
const whereOf = r => { const c = C.countryOf(r); return c === 'SA' && C.countryOf({ ...r, market: '' }) !== 'SA' ? '' : c; };
// Asks n8n to check Meta Ad Library for these leads (writes ads/adsSince/adsAt/adText back with x-crm-key).
async function startAdCheck(ids) {
  const secret = process.env.N8N_SECRET;
  const url = process.env.N8N_ADCHECK_URL || String(process.env.N8N_AI_URL || '').replace('basmarise-ai', 'basmarise-adcheck');
  if (!url || !secret) throw new Error('فحص الإعلانات مازال مش مربوط');
  const want = new Set(ids.map(String).slice(0, 200));
  // Firecrawl credits: in a bulk check, clinics checked in the last 7 days are skipped (a single clinic can always be re-checked).
  const fresh = r => want.size > 1 && C.adsState(r) !== 'unknown' && (Date.now() - Date.parse(r.adsAt)) / 864e5 < 7;
  const leads = (await readMany('leads', [...want])).filter(r => !fresh(r)).map(r => ({ id: r.id, business: r.business, facebook: r.facebook || '', city: r.city || '', market: C.marketOf(r), country: whereOf(r), page: r.source === 'بحث ذكي' })); // page: its name is the Facebook page's own name
  if (!leads.length) throw new Error(want.size > 1 ? 'كامل مفحوصين هاذ السيمانة' : 'ما كانش عيادات');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify({ leads }) });
  if (!r.ok) throw new Error('n8n ما جاوبش (' + r.status + ')');
  return { started: true, count: leads.length };
}

// Google Maps research (Apify). write=true: messages are written once the facts are in (or at once if research can't run).
async function startResearch({ ids = [], force = false, write = false }, req) {
  if (scope()) write = false; // the AI writer doesn't know Jordan's dialect
  const want = new Set(ids.map(String).slice(0, 50));
  const leads = await readMany('leads', [...want]);
  if (!leads.length) throw new Error('ما كانش عيادات');
  const base = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host || 'basmarise.com');
  try {
    const r = await research.start(leads, { force: force || want.size === 1, write, base });
    // Maps facts already fresh: still check the websites, then write
    if (!r.started) later(checkSites(leads.map(l => l.id), force || want.size === 1).then(() => write && writeAll(leads.map(l => l.id))));
    return r;
  } catch (e) {
    later(checkSites(leads.map(l => l.id)).then(() => write && writeAll(leads.map(l => l.id)))); // research is a bonus: never block the messages on it
    return { started: false, reason: String(e.message || e).slice(0, 200) };
  }
}
// What the clinic's own website says about reaching it. Fills what is missing; the only thing it replaces is a WhatsApp
// number that was just a copy of the phone, or one we know doesn't work.
function addContacts(l, c = {}) {
  const hint = C.countryOf(l), num = v => (C.phone(v, hint) || {}).digits || '', dead = C.deadOf(l);
  const fill = (k, v, ch) => { if (!v || (l[k] && !dead.includes(ch)) || l[k] === v) return; l[k] = v; if (dead.includes(ch)) l.dead = C.deadOf(l).filter(x => x !== ch).join(','); };
  const wa = num('+' + String(c.whatsapp || '')), had = num(l.whatsapp);
  if (wa && wa !== had && (!had || had === num(l.phone) || dead.includes('wa'))) { l.whatsapp = '+' + wa; l.dead = C.deadOf(l).filter(x => x !== 'wa').join(','); }
  if (wa && !l.waOk && num(l.whatsapp) === wa && !C.noWa(l).includes(wa)) l.waOk = wa; // the WhatsApp link of their own website
  fill('email', c.email, 'em'); fill('instagram', c.instagram, 'ig'); fill('facebook', c.facebook, 'ms'); fill('phone', c.phone, 'tel');
}
// Website check for leads that have a site and weren't checked this month. Free (our own requests).
async function checkSites(ids, force = false) {
  const old = l => force || !l.siteAt || !l.ctAt || (Date.now() - Date.parse(l.siteAt)) / 864e5 > 30;
  const todo = (await readMany('leads', ids)).filter(l => l.website && old(l)).slice(0, 25);
  if (!todo.length) return 0;
  const got = await siteaudit.auditMany(todo);
  for (const t of todo) await updateOne('leads', t.id, l => {
    const g = got[l.id]; if (!g) return null;
    l.siteAt = g.siteAt; l.ctAt = g.siteAt; if (g.siteCheck) l.siteCheck = clean(g.siteCheck);
    addContacts(l, g.contacts); withAdCheck(l); l.updated = new Date().toISOString();
    return l;
  });
  return todo.length;
}
async function writeAll(ids) {
  let n = 0;
  for (const leadId of ids.slice(0, 25)) { try { await course.ai({ id: leadId, task: 'analyze' }); n++; } catch (e) { /* one failure must not stop the rest */ } }
  return n;
}
async function researchDone(q, payload) {
  const d = await research.done(q, payload);
  const pairs = research.match(await readMany('leads', d.ids), d.items);
  let found = 0;
  if (d.ok) for (const { lead, place } of pairs) {
    if (place) found++;
    await updateOne('leads', lead.id, l => {
      for (const [k, v] of Object.entries(research.factsOf(l, place))) if (FIELDS.leads.includes(k)) l[k] = clean(v);
      // the finder guesses the gap from the ad alone; once Maps shows a website, a "no site / no online booking / no page" guess is wrong
      if (l.website && C.NO_SITE_CLAIM.test(l.gap || '')) l.gap = '';
      l.updated = new Date().toISOString();
      return l;
    });
  }
  // answer Apify now; the website check and the messages run after (they take minutes)
  later(checkSites(d.ids).then(() => d.write && writeAll(d.ids)));
  return { found, total: pairs.length, ok: d.ok, later: true };
}

// One email to one lead, read and sent by hand in the CRM, then marked and counted like any other message.
// The daily cap protects the domain's reputation.
async function emailLead(b) {
  const cap = Number(process.env.EMAIL_DAILY_CAP || 15), day = await course.dayOf(b.day);
  const sent = (await read('outreach')).rows.filter(x => x.date === day).reduce((s, x) => s + (Number(x.emails) || 0), 0);
  if (sent >= cap) throw new Error(`وصلت حد اليوم (${cap} إيميل). كمل غدوة`);
  const lead = await readOne('leads', String(b.id || '')), to = lead && C.contactsOf(lead).em;
  if (!to) throw new Error('ما كانش إيميل صحيح لهاذ العيادة');
  if (!String(b.subject || '').trim() || String(b.text || '').trim().length < 20) throw new Error('الموضوع والرسالة لازم يكونو مكتوبين');
  if (lead.lastTouch === day && b.what !== 'answered') throw new Error('راسلت هاذ العيادة اليوم من بلاصة أخرى. خليها لغدوة');
  try { await out.sendEmail({ to, subject: clean(b.subject, 200), text: String(b.text).slice(0, 4000) }); }
  catch (e) { throw Object.assign(new Error('الإيميل ما راحش: ' + String(e.message || e).slice(0, 160)), { code5: e.responseCode }); }
  // the email has left: a failure to record it must not make the app send it again
  const what = ['sent', 'follow', 'nudge', 'answered'].includes(b.what) ? b.what : 'sent';
  try { return { sent: true, ...(await course.mark({ ...b, what, ch: 'em', text: '', said: b.said || b.text })) }; }
  catch (e) { console.error('email sent, not recorded', e.message); return { sent: true, recorded: false }; }
}

// Big answers are compressed here: a platform limit applies to what the function returns, before any later compression.
function sendJSON(req, res, data) {
  const text = JSON.stringify(data);
  if (text.length < 1e5 || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) return res.json(data);
  res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Content-Encoding', 'gzip'); res.setHeader('Vary', 'Accept-Encoding');
  return res.end(zlib.gzipSync(text));
}

// What a partner may ask for. Everything else (clients, patients, AI writer, our mailbox, other people's work) answers 403.
const ALLOWED = { me: 1, find: 1, adcheck: 1, research: 1, import: 1, mark: 1, unmark: 1, contacts: 1, mypass: 1, list: ['leads', 'outreach', 'settings'], save: ['leads', 'settings'], del: ['leads'] };
async function partnerAct(req, res, a, c) {
  if (a === 'login' && req.method === 'POST') { partner.setCookie(res, await partner.login(body(req))); return res.json({ ok: true }); }
  if (a === 'logout') { partner.clearCookie(res); return res.json({ ok: true }); }
  const me = await partner.who(req);
  if (!me) return res.status(401).json({ ok: false, auth: false });
  const may = Object.hasOwn(ALLOWED, a) && ALLOWED[a];
  if (!may || (may !== 1 && !may.includes(c))) return res.status(403).json({ ok: false, error: 'ماشي مسموح' });
  return as(me.id, async () => {
    if (a === 'me') { partner.setCookie(res, me); return res.json({ ok: true, partner: { name: me.name } }); }
    if (a === 'find' && req.method === 'POST') return res.json({ ok: true, ...(await partner.find(me, body(req), C.today())) });
    if (a === 'mypass' && req.method === 'POST') {
      if (!(await partner.right(body(req).old, me.pass))) return res.status(403).json({ ok: false, error: 'كلمة السر القديمة غالطة' });
      if (String(body(req).next || '').length < 8) return res.status(400).json({ ok: false, error: 'كلمة السر: 8 حروف على الأقل' });
      partner.setCookie(res, (await partner.newPass(me.id, body(req).next)).user); return res.json({ ok: true });
    }
    if (a === 'list' && c === 'leads' && (me.runs || []).length) later(partner.collect(me, importLeads, startAdCheck));
    return act(req, res, { a, c, machine: false, me });
  });
}

async function act(req, res, { a, c, machine, me }) {
  if (a === 'brief') { const b = await course.brief(); return res.json({ ok: true, ...b, text: course.briefText(b, req.query.kind === 'evening' ? 'evening' : 'morning') }); }
  if (a === 'inbound' && req.method === 'POST') return res.json({ ok: true, ...(await course.inbound(body(req))) });
  if (a === 'outbound' && req.method === 'POST') return res.json({ ok: true, ...(await course.outbound(body(req))) });
  if (a === 'ai' && req.method === 'POST') return res.json({ ok: true, ...(await course.ai(body(req))) });
  // one-time: copy the old Blob files into Supabase (after SUPABASE_URL/SUPABASE_SERVICE_KEY are set)
  if (a === 'migrate') {
    if (!usingSupabase()) return res.status(400).json({ ok: false, error: 'Supabase مازال مش مربوط' });
    return res.json({ ok: true, copied: await migrateFromBlob() });
  }
  // lead finder: hand the search to n8n (it imports results back with x-crm-key and pings Telegram)
  if (a === 'find' && req.method === 'POST' && !machine) return res.json({ ok: true, ...(await startFind(body(req))) });
  if (a === 'adcheck' && req.method === 'POST' && !machine) return res.json({ ok: true, ...(await startAdCheck(body(req).ids || [])) });
  if (a === 'research' && req.method === 'POST') return res.json({ ok: true, ...(await startResearch(body(req), req)) });
  if (machine && !(a === 'list' && c === 'leads') && !(a === 'save' && c === 'leads') && !(a === 'del' && c === 'leads') && a !== 'import') return res.status(403).json({ ok: false });
  if (a === 'pulse') {
    const s = req.method === 'POST' ? await pulse.save(body(req)) : await pulse.state();
    if (Date.now() - (Date.parse(s.sync.at) || 0) > 3 * 36e5) later(pulse.sync()); // the next look at the page has the new numbers
    return sendJSON(req, res, { ok: true, ...s });
  }
  if (a === 'partners' && req.method === 'POST') return res.json({ ok: true, data: await partner.manage(body(req)) });
  if (a === 'me') auth.setCookie(res);
  if (a === 'me') return res.json({ ok: true, store: (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) ? 'blob' : process.env.VERCEL ? 'none' : 'local' });
  if (a === 'import' && req.method === 'POST') return res.json({ ok: true, ...(await importLeads(body(req).rows || [])) });
  if (a === 'maps' && req.method === 'POST') {
    const b = body(req), queries = (b.queries || []).map(q => String(q).trim()).filter(Boolean);
    if (!queries.length) return res.status(400).json({ ok: false, error: 'اكتب كلمة بحث وحدة على الأقل' });
    return res.json({ ok: true, ...(await out.startMaps({ queries, city: String(b.city || 'Riyadh, Saudi Arabia'), max: b.max })) });
  }
  if (a === 'mapsrun') {
    const r = await out.mapsRun(String(req.query.run || ''));
    if (!r.items) return res.json({ ok: true, status: r.status });
    const city = String(req.query.city || '').split(',')[0].trim();
    const { leads, skipped } = out.normalisePlaces(r.items, city ? new RegExp(city === 'Riyadh' ? 'Riyadh|الرياض' : city, 'i') : null);
    return res.json({ ok: true, status: r.status, found: r.items.length, skipped, ...(await importLeads(leads)) });
  }
  if (a === 'mail') return res.json({ ok: true, ...(req.method !== 'POST' ? await mailer.status() : body(req).do === 'step' ? await mailer.step(emailLead) : await mailer.turn(!!body(req).on)) });
  if (a === 'email' && req.method === 'POST') return res.json({ ok: true, ...(await emailLead(body(req))) });
  if (a === 'mark' && req.method === 'POST') return res.json({ ok: true, ...(await course.mark(body(req))) });
  if (a === 'unmark' && req.method === 'POST') return res.json({ ok: true, ...(await course.unmark(body(req))) });
  if (a === 'contacts' && req.method === 'POST') {
    const force = body(req).force === true, ids = (body(req).ids || []).map(String).slice(0, force ? 1 : 25), day = await course.dayOf(body(req).day);
    later(force ? whatsapp.find(ids, { force, no: String(body(req).no || '').replace(/\D/g, '').slice(0, 15) }) : checkSites(ids).catch(() => {}).then(() => whatsapp.find(ids, { day }))); // the app sees the new contacts at its next refresh
    return res.json({ ok: true, started: ids.length });
  }
  if (!FIELDS[c]) return res.status(400).json({ ok: false });

  if (a === 'list') {
    if (c === 'patients') return res.json({ ok: true, rows: [] }); // patients belong to the clinic, not to the agency's screen
    const now = new Date(Date.now() - 5000).toISOString(), since = String(req.query.since || ''); // a little overlap: nothing saved meanwhile is missed
    return sendJSON(req, res, { ok: true, now, ...(me ? { search: partner.searchOf(me) } : {}), rows: (/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(since) ? await readSince(c, since) : (await read(c)).rows).map(unslash) });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (c === 'patients') return res.status(403).json({ ok: false }); // the clinic desk owns this table: /api/clinic

  if (a === 'save') {
    const inRow = body(req).row || {}, now = new Date().toISOString();
    const fill = r => {
      for (const k of FIELDS[c]) if (k in inRow && k !== 'adCheck') r[k] = clean(inRow[k], LONG[k]);
      // a WhatsApp number typed by the owner is taken as it is
      const typed = c === 'leads' && !machine && 'whatsapp' in inRow ? (C.phone(r.whatsapp, C.countryOf(r)) || {}).digits || '' : null;
      if (me && c === 'leads') { r.market = C.JO_MARKET; r.lang = ''; }
      if (me && c === 'settings') { r.market = C.JO_MARKET; r.name = r.name || me.name; r.total = r.daily = String(Math.min(100, Number(r.daily || r.total) || 50)); }
      if (typed !== null) { r.waOk = typed; if (typed) { r.waNo = C.noWa(r).filter(n => n !== typed).join(','); r.dead = C.deadOf(r).filter(k => k !== 'wa').join(','); } }
      if (c === 'leads' && ['adText', 'adCta', 'siteCheck', 'adsSince'].some(k => k in inRow)) withAdCheck(r);
      r.updated = now;
      return r;
    };
    let rowId = me && c === 'settings' ? 'set-' + me.id : inRow.id ? String(inRow.id) : '';
    // one counter row per day, whoever creates it first
    if (c === 'outreach' && !rowId && inRow.date) rowId = ((await read(c)).rows.find(x => x.date === inRow.date) || {}).id || '';
    let row = rowId ? await updateOne(c, rowId, fill) : null;
    if (!row) {
      // machine callers (n8n) may only update an existing lead by id, or create one that has a name
      if (machine && (inRow.id || !inRow.business)) return res.status(404).json({ ok: false, error: 'العيادة مش موجودة' });
      row = fill({ id: c === 'outreach' && inRow.date ? 'day-' + clean(inRow.date, 10) : me && c === 'settings' ? rowId : id(), created: now, ...(c === 'clients' ? { token: crypto.randomBytes(18).toString('base64url') } : {}) });
      await insert(c, [row]);
    }
    if (c === 'settings') course.forget();
    return res.json({ ok: true, row });
  }
  if (a === 'del') {
    if (c === 'clients' && await readOne('patients', 'clinic-' + String(body(req).id || ''))) return res.status(409).json({ ok: false, error: 'هاذ العيادة عندها نظام وفيه مرضى. ديرها «منتهي» وما تحذفهاش' });
    await remove(c, String(body(req).id || ''));
    return res.json({ ok: true });
  }
  return res.status(400).json({ ok: false });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const a = req.query.a, c = req.query.c;
  try {
    if (a === 'portal') {
      const t = String(req.query.t || '');
      if (t.length < 20) return res.status(404).json({ ok: false });
      const client = (await read('clients')).rows.find(x => x.token && x.token === t);
      if (!client) return res.status(404).json({ ok: false });
      const patients = (await read('patients')).rows.filter(p => p.client === client.id && !p.kind)
        .map(({ name, phone, service, source, stage, appt, created }) => ({ name, phone: phone ? '•••• ' + String(phone).slice(-3) : '', service, source, stage, appt, created }));
      return res.json({ ok: true, clinic: client.business, patients });
    }
    if (req.headers['x-space'] === 'jo') return await partnerAct(req, res, a, c);
    if (a === 'researchdone' && req.method === 'POST') return res.json({ ok: true, ...(await researchDone(req.query, body(req))) });
    if (a === 'wahook' && req.method === 'POST') return wahook.ok(req.query.k) ? res.json({ ok: true, ...(await as('', () => { const b = body(req); return b.do === 'health' ? mailer.health() : b.do === 'asked' ? mailer.step(emailLead, true).then(r => ({ did: r.did, error: String((r.mail || {}).error || '').replace(/\S+@\S+/g, '…') })) : wahook.hook(b); })) }) : res.status(404).json({ ok: false });
    if (a === 'tick') later(as('', () => mailer.box()).catch(e => console.error('mailbox', e.message)));
    if (a === 'nudge' || a === 'tick') { later(pulse.sync({ posts: a === 'tick' })); return res.json({ ok: true }); }
    if (a === 'login' && req.method === 'POST') {
      return auth.login(req, res, body(req).password) ? res.json({ ok: true }) : res.status(401).json({ ok: false });
    }
    if (a === 'logout') { auth.logout(res); return res.json({ ok: true }); }
    const machine = auth.isMachine(req);
    if (!machine && !auth.isAuthed(req)) return res.status(401).json({ ok: false, auth: false });
    // n8n: what is about the owner's day stays on the owner's clinics; saving by id reaches every clinic
    const who = machine && !['brief', 'inbound', 'outbound', 'list', 'import'].includes(a) ? undefined : '';
    return await as(who, () => act(req, res, { a, c, machine }));
  } catch (e) {
    console.error(e);
    return res.status(e.status || 500).json({ ok: false, error: /storage is not connected/.test(e.message) ? 'مخزن البيانات مازال مش مربوط' : /[\u0600-\u06FF]|Apify|n8n/.test(e.message) ? e.message : 'خطأ في السيرفر' });
  }
};
module.exports.emailLead = emailLead; // for the checks
