// CRM API (one function). Owner-only except ?a=portal, which serves a clinic's read-only view by its secret token.
//   GET  ?a=me | ?a=list&c=<collection> | ?a=portal&t=<token>
//   POST ?a=login {password} | ?a=logout | ?a=save&c=<collection> {row} | ?a=del&c=<collection> {id}
//   Outreach: POST ?a=import {rows} | POST ?a=maps {queries,city,max} | GET ?a=mapsrun&run=<id> | POST ?a=email {id,subject,text}
//   Research: POST ?a=research {ids,force,write} → Apify → POST ?a=researchdone (signed webhook) merges Maps facts, then writes messages
//   Course + AI: POST ?a=ai {id,task,text} (forwarded to n8n) | GET ?a=brief[&kind=morning|evening] | POST ?a=inbound {instagram|email|whatsapp,text,channel,conversationId} | POST ?a=outbound {whatsapp,text} (sent from the phone)
//   n8n calls with header x-crm-key = CRM_API_KEY instead of the login cookie.
const crypto = require('crypto');
const { read, update, id, migrateFromBlob, usingSupabase } = require('./_lib/store');
const out = require('./_lib/outreach');
const auth = require('./_lib/auth');
const course = require('./_lib/course');
const research = require('./_lib/research');
const siteaudit = require('./_lib/siteaudit');
const adcheck = require('./_lib/adcheck');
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
    'siteAt', 'siteCheck', 'adCta', 'adCheck'],
  clients: ['business', 'owner', 'phone', 'fee', 'start', 'payday', 'freelancer', 'status', 'notes'],
  freelancers: ['name', 'service', 'phone', 'cost'],
  tasks: ['title', 'client', 'owner', 'due', 'status'],
  payments: ['client', 'month', 'paid'],
  patients: ['client', 'name', 'phone', 'service', 'source', 'stage', 'appt', 'notes'],
  outreach: ['date', 'count', 'followups', 'replies', 'price', 'later', 'calls', 'emails'],
  settings: ['name', 'start', 'meet', 'goal', 'market'],
};
const clean = (v, max = 2000) => typeof v === 'boolean' ? v : String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const LONG = { siteCheck: 1500, adCheck: 1500, adText: 1500, audit: 8000, ai: 16000, aiReply: 10000, notes: 4000 };

function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b || {};
}

// Adds new leads, skipping clinics already in the CRM (same maps link, phone, instagram or email).
async function importLeads(list) {
  return update('leads', rows => {
    const seen = new Set(rows.flatMap(out.keysOf));
    let added = 0, dup = 0; const ids = []; const now = new Date().toISOString();
    for (const l of list.slice(0, 1000)) {
      const keys = out.keysOf(l);
      if (!l.business || keys.some(k => seen.has(k))) { dup++; continue; }
      const r = { id: id(), created: now, updated: now, stage: 'عميل محتمل' };
      for (const k of FIELDS.leads) if (k in l && k !== 'stage') r[k] = clean(l[k]);
      withAdCheck(r); rows.push(r); keys.forEach(k => seen.add(k)); added++; ids.push(r.id);
    }
    return { rows, result: { added, dup, ids } };
  });
}

// Starts the n8n lead finder (async). URL: N8N_FIND_URL, or the AI webhook URL with basmarise-ai → basmarise-find.
async function startFind(b) {
  const secret = process.env.N8N_SECRET;
  const url = process.env.N8N_FIND_URL || String(process.env.N8N_AI_URL || '').replace('basmarise-ai', 'basmarise-find');
  if (!url || !secret) throw new Error('البحث مو مربوط: ناقص N8N_AI_URL و N8N_SECRET');
  const market = b.market === 'الخليج' ? 'الخليج' : 'الجزائر';
  const job = { market, city: clean(b.city, 80) || (market === 'الجزائر' ? 'الجزائر العاصمة' : 'الرياض'), kind: ['أسنان', 'تجميل'].includes(b.kind) ? b.kind : 'الكل', count: Math.min(40, Math.max(5, Number(b.count) || 15)) };
  const known = (await read('leads')).rows.map(r => r.business).filter(Boolean).slice(-400);
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify({ ...job, known }) });
  if (!r.ok) throw new Error('n8n ما ردّ (' + r.status + ')');
  return { started: true, ...job };
}

// Asks n8n to check Meta Ad Library for these leads (writes ads/adsSince/adsAt/adText back with x-crm-key).
async function startAdCheck(ids) {
  const secret = process.env.N8N_SECRET;
  const url = process.env.N8N_ADCHECK_URL || String(process.env.N8N_AI_URL || '').replace('basmarise-ai', 'basmarise-adcheck');
  if (!url || !secret) throw new Error('فحص الإعلانات مو مربوط');
  const want = new Set(ids.map(String).slice(0, 200));
  // Firecrawl credits: in a bulk check, clinics checked in the last 7 days are skipped (a single clinic can always be re-checked).
  const fresh = r => want.size > 1 && r.adsAt && (Date.now() - Date.parse(r.adsAt)) / 864e5 < 7;
  const leads = (await read('leads')).rows.filter(r => want.has(r.id) && !fresh(r)).map(r => ({ id: r.id, business: r.business, facebook: r.facebook || '', city: r.city || '', market: r.market || '' }));
  if (!leads.length) throw new Error(want.size > 1 ? 'كلها مفحوصة هالأسبوع' : 'ما فيه عيادات');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-n8n-secret': secret }, body: JSON.stringify({ leads }) });
  if (!r.ok) throw new Error('n8n ما ردّ (' + r.status + ')');
  return { started: true, count: leads.length };
}

// Google Maps research (Apify). write=true: messages are written once the facts are in (or at once if research can't run).
async function startResearch({ ids = [], force = false, write = false }, req) {
  const want = new Set(ids.map(String).slice(0, 50));
  const leads = (await read('leads')).rows.filter(r => want.has(r.id));
  if (!leads.length) throw new Error('ما فيه عيادات');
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
// Website check for leads that have a site and weren't checked this month. Free (our own requests).
async function checkSites(ids, force = false) {
  const want = new Set(ids);
  const todo = (await read('leads')).rows.filter(l => want.has(l.id) && l.website && (force || !l.siteAt || (Date.now() - Date.parse(l.siteAt)) / 864e5 > 30)).slice(0, 25);
  if (!todo.length) return 0;
  const got = await siteaudit.auditMany(todo);
  await update('leads', rows => {
    const now = new Date().toISOString();
    for (const l of rows) if (got[l.id]) { l.siteAt = got[l.id].siteAt; l.siteCheck = clean(got[l.id].siteCheck); withAdCheck(l); l.updated = now; }
    return { rows, result: null };
  });
  return todo.length;
}
async function writeAll(ids) {
  let n = 0;
  for (const leadId of ids.slice(0, 25)) { try { await course.ai({ id: leadId, task: 'analyze' }); n++; } catch (e) { /* one failure must not stop the rest */ } }
  return n;
}
const NO_SITE_CLAIM = /موقع|أونلاين|اونلاين|online|صفح|حجز مباشر|حجز أون|حجز اون/i;
async function researchDone(q, payload) {
  const d = await research.done(q, payload);
  const want = new Set(d.ids);
  const merged = await update('leads', rows => {
    const pairs = research.match(rows.filter(r => want.has(r.id)), d.items);
    let found = 0; const now = new Date().toISOString();
    if (d.ok) for (const { lead, place } of pairs) {
      const f = research.factsOf(lead, place); if (place) found++;
      for (const [k, v] of Object.entries(f)) if (FIELDS.leads.includes(k)) lead[k] = clean(v);
      // the finder guesses the gap from the ad alone; once Maps shows a website, a "no site / no online booking / no page" guess is wrong
      if (lead.website && NO_SITE_CLAIM.test(lead.gap || '')) lead.gap = '';
      lead.updated = now;
    }
    return { rows, result: { found, total: pairs.length } };
  });
  // answer Apify now; the website check and the messages run after (they take minutes)
  later(checkSites(d.ids).then(() => d.write && writeAll(d.ids)));
  return { ...merged, ok: d.ok, later: true };
}

// One email to one lead, written and checked by hand in the CRM. Daily cap protects the domain's reputation.
async function emailLead({ id: leadId, subject, text }) {
  const cap = Number(process.env.EMAIL_DAILY_CAP || 15);
  const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // Riyadh date
  const o = (await read('outreach')).rows.find(x => x.date === day);
  if (o && Number(o.emails || 0) >= cap) throw new Error(`وصلت حد اليوم (${cap} إيميل). كمّل بكرة`);
  const lead = (await read('leads')).rows.find(x => x.id === leadId);
  if (!lead || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email || '')) throw new Error('ما فيه إيميل صحيح لهالعيادة');
  if (!String(subject || '').trim() || String(text || '').trim().length < 20) throw new Error('الموضوع والرسالة لازم يكونوا مكتوبين');
  if (lead.lastTouch === day) throw new Error('تواصلت مع هالعيادة اليوم من قناة ثانية. خلّها لبكرة');
  try { await out.sendEmail({ to: lead.email, subject: clean(subject), text: String(text).slice(0, 4000) }); }
  catch (e) { throw new Error('الإيميل ما انبعث: ' + String(e.message || e).slice(0, 160)); }
  await update('outreach', rows => {
    let r = rows.find(x => x.date === day);
    if (!r) { r = { id: id(), date: day, created: new Date().toISOString() }; rows.push(r); }
    r.emails = String(Number(r.emails || 0) + 1);
    return { rows, result: r };
  });
  return { sent: true };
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
      const patients = (await read('patients')).rows.filter(p => p.client === client.id)
        .map(({ name, phone, service, source, stage, appt, created }) => ({ name, phone: phone ? '•••• ' + String(phone).slice(-3) : '', service, source, stage, appt, created }));
      return res.json({ ok: true, clinic: client.business, patients });
    }
    if (a === 'researchdone' && req.method === 'POST') return res.json({ ok: true, ...(await researchDone(req.query, body(req))) });
    if (a === 'login' && req.method === 'POST') {
      return auth.login(req, res, body(req).password) ? res.json({ ok: true }) : res.status(401).json({ ok: false });
    }
    if (a === 'logout') { auth.logout(res); return res.json({ ok: true }); }
    const machine = auth.isMachine(req);
    if (!machine && !auth.isAuthed(req)) return res.status(401).json({ ok: false, auth: false });
    if (a === 'brief') { const b = await course.brief(); return res.json({ ok: true, ...b, text: course.briefText(b, req.query.kind === 'evening' ? 'evening' : 'morning') }); }
    if (a === 'inbound' && req.method === 'POST') return res.json({ ok: true, ...(await course.inbound(body(req))) });
    if (a === 'outbound' && req.method === 'POST') return res.json({ ok: true, ...(await course.outbound(body(req))) });
    if (a === 'ai' && req.method === 'POST') return res.json({ ok: true, ...(await course.ai(body(req))) });
    // one-time: copy the old Blob files into Supabase (after SUPABASE_URL/SUPABASE_SERVICE_KEY are set)
    if (a === 'migrate') {
      if (!usingSupabase()) return res.status(400).json({ ok: false, error: 'Supabase مو مربوط' });
      return res.json({ ok: true, copied: await migrateFromBlob() });
    }
    // lead finder: hand the search to n8n (it imports results back with x-crm-key and pings Telegram)
    if (a === 'find' && req.method === 'POST' && !machine) return res.json({ ok: true, ...(await startFind(body(req))) });
    if (a === 'adcheck' && req.method === 'POST' && !machine) return res.json({ ok: true, ...(await startAdCheck(body(req).ids || [])) });
    if (a === 'research' && req.method === 'POST') return res.json({ ok: true, ...(await startResearch(body(req), req)) });
    if (machine && !(a === 'list' && c === 'leads') && !(a === 'save' && c === 'leads') && !(a === 'del' && c === 'leads') && a !== 'import') return res.status(403).json({ ok: false });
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
    if (a === 'email' && req.method === 'POST') return res.json({ ok: true, ...(await emailLead(body(req))) });
    if (!FIELDS[c]) return res.status(400).json({ ok: false });

    if (a === 'list') return res.json({ ok: true, rows: (await read(c)).rows });
    if (req.method !== 'POST') return res.status(405).json({ ok: false });

    if (a === 'save') {
      const inRow = body(req).row || {};
      const row = await update(c, rows => {
        const now = new Date().toISOString();
        let r = inRow.id && rows.find(x => x.id === inRow.id);
        // machine callers (n8n) may only update an existing lead by id, or create one that has a name
        if (!r && machine && (inRow.id || !inRow.business)) return { rows, result: null };
        if (!r) { r = { id: id(), created: now }; if (c === 'clients') r.token = crypto.randomBytes(18).toString('base64url'); rows.push(r); }
        for (const k of FIELDS[c]) if (k in inRow && k !== 'adCheck') r[k] = clean(inRow[k], LONG[k]);
        if (c === 'leads' && ['adText', 'adCta', 'siteCheck', 'adsSince'].some(k => k in inRow)) withAdCheck(r);
        r.updated = now;
        return { rows, result: r };
      });
      if (!row) return res.status(404).json({ ok: false, error: 'العميل مو موجود' });
      return res.json({ ok: true, row });
    }
    if (a === 'del') {
      const del = String(body(req).id || '');
      await update(c, rows => ({ rows: rows.filter(x => x.id !== del), result: null }));
      return res.json({ ok: true });
    }
    return res.status(400).json({ ok: false });
  } catch (e) {
    console.error(e);
    return res.status(e.status || 500).json({ ok: false, error: /storage is not connected/.test(e.message) ? 'مخزن البيانات مو مربوط للحين' : /[\u0600-\u06FF]|Apify|n8n/.test(e.message) ? e.message : 'خطأ في السيرفر' });
  }
};
