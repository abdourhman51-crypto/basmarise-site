// Finds the number a clinic really uses on WhatsApp. A phone number on a page is often a landline or a line without WhatsApp,
// while the WhatsApp button of the same page opens another number.
//   1. a live check: is a number we already have on WhatsApp? (Apify, about $0.0002 a number)
//   2. if none is: the clinic's Facebook page, whose WhatsApp button gives the number (Apify, $0.012 a page, a few a day)
// Results on the clinic: waOk = the proven number, waNo = numbers that are not on WhatsApp, waAt = when we looked.
const { read, readMany, updateOne, bumpDay, scope } = require('./store');
const { apify } = require('./research');
const C = require('./clinic');

const CHECK = 'api_factory~whatsapp-number-validator-single-and-bulk', PAGES = 'apify~facebook-pages-scraper';
const AGAIN_DAYS = 60, MAX = 25, AT_ONCE = 6;
const PAGES_A_DAY = Number(process.env.FB_PAGES_A_DAY || 12); // the free Apify credit also pays for the Google Maps research
const digits = v => String(v || '').replace(/\D/g, '');
const recent = at => (Date.now() - Date.parse(at || 0)) / 864e5 < AGAIN_DAYS;
const wait = ms => new Promise(k => setTimeout(k, ms));

// true | false | null (no clear answer: never taken for a "no")
async function onWhatsApp(number) {
  try {
    const r = await apify(`/acts/${CHECK}/run-sync-get-dataset-items?timeout=60&maxTotalChargeUsd=0.01`, { phone_number: number }, 75e3), x = Array.isArray(r) ? r[0] : null;
    return x && digits(x.phone) === number && ['valid', 'invalid'].includes(x.status) && typeof x.hasWhatsapp === 'boolean' ? x.hasWhatsapp : null;
  } catch (e) { console.error('whatsapp check', String(e.message || e).slice(0, 160)); return null; }
}

// What each Facebook page shows: { page (lower case) → item }. Throws when the pages could not be read at all.
async function readPages(names) {
  let run = (await apify(`/acts/${PAGES}/runs?waitForFinish=60&timeout=180&maxTotalChargeUsd=${(names.length * 0.012 + 0.01).toFixed(3)}`, { startUrls: names.map(n => ({ url: 'https://www.facebook.com/' + n })) }, 75e3)).data;
  for (let i = 0; i < 3 && ['READY', 'RUNNING'].includes(run.status); i++) run = (await apify(`/actor-runs/${run.id}?waitForFinish=45`, null, 60e3)).data;
  const read = () => apify(`/datasets/${encodeURIComponent(run.defaultDatasetId)}/items?clean=1&format=json`);
  let items = await read();
  if (items.length < names.length) { await wait(3000); items = await read(); } // the last rows can come a moment after the end
  if (!items.length && run.status !== 'SUCCEEDED') throw new Error('Facebook pages: ' + run.status);
  const out = new Map();
  for (const x of items) for (const n of [C.fbPage(x.facebookUrl), C.fbPage(x.pageUrl), x.pageId, x.facebookId, x.pageName]) if (n && !out.has(String(n).toLowerCase())) out.set(String(n).toLowerCase(), x);
  return out;
}

const SOCIAL = /(^|\.)(facebook|fb|instagram|tiktok|youtube|youtu|linktr|linkedin|twitter|x|snapchat|wa|whatsapp|t|telegram|google|goo|maps|bit|messenger|m)\.(com|be|ee|me|gl|ly|app|goo\.gl)$/i;
const siteOf = p => [p.website, ...(Array.isArray(p.websites) ? p.websites : [])].map(v => C.url(typeof v === 'string' ? v : '')).find(u => u && !SOCIAL.test(new URL(u).hostname.replace(/^www\./, ''))) || '';
// The page's own contacts. wa comes from its WhatsApp button only.
function contactsOnPage(p, country) {
  if (!p) return {};
  const link = String(p.wa_link || p.whatsapp_numberUrl || '').match(/[?&]phone=\+?(\d{8,15})/), n = digits(p.wa_number || p.whatsapp_number);
  return {
    wa: link ? link[1] : n.length >= 8 ? n : '', phone: (C.phone(p.phone, country) || {}).digits || '', email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(p.email || '') ? p.email.toLowerCase() : '',
    instagram: C.igHandle((Array.isArray(p.instagram) ? (p.instagram[0] || {}).username : p.instagram) || ''), website: siteOf(p),
  };
}

// ids = clinics to look at. force = one clinic the owner says is wrong, or was reached through its page: the page is read first.
// day = the owner's today, for the daily count of pages read (a clinic asked for by hand is always read).
async function find(ids, { force = false, no = '', day = '' } = {}) {
  const todo = (await readMany('leads', ids.slice(0, MAX))).filter(l => (force || (C.waState(l) !== 'yes' && !recent(l.waAt))) && (C.numbersOf(l).length || C.fbPage(l.facebook)));
  if (!todo.length) return { looked: 0, found: 0 };
  const jobs = todo.map(l => ({ l, ok: '', no: new Set([...C.noWa(l), ...(C.deadOf(l).includes('wa') ? [C.contactsOf(l).wa] : []), ...(no ? [no] : [])]), page: null, done: false }));
  const check = async (j, list) => { for (const n of list) { if (j.ok) return; if (!n || j.no.has(n)) continue; const yes = await onWhatsApp(n); if (yes) j.ok = n; else if (yes === false) j.no.add(n); else j.unclear = true; } };
  const each = async (list, f) => { const q = [...list]; await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (q.length) await f(q.shift()); })); };

  if (!force) await each(jobs, j => check(j, C.numbersOf(j.l)));
  let ask = jobs.filter(j => !j.ok && C.fbPage(j.l.facebook));
  if (ask.length && !force && day) {
    const read1 = ((await read('outreach')).rows.find(x => x.date === day) || {}).pages; // the others wait for tomorrow
    ask = ask.slice(0, Math.max(0, (scope() ? PAGES_A_DAY / 2 : PAGES_A_DAY) - (Number(read1) || 0)));
    if (ask.length) await bumpDay(day, { pages: ask.length });
  }
  if (ask.length) {
    try {
      const got = await readPages([...new Set(ask.map(j => C.fbPage(j.l.facebook)))]);
      for (const j of ask) {
        j.done = true; j.page = contactsOnPage(got.get(C.fbPage(j.l.facebook).toLowerCase()), C.countryOf(j.l));
        const n = j.page.wa; // the button of the page, unless that very number was already seen not to work
        if (n && (!j.no.has(n) || await onWhatsApp(n))) { j.ok = n; j.no.delete(n); }
      }
    } catch (e) { console.error('facebook pages', String(e.message || e).slice(0, 160)); }
  }
  await each(jobs.filter(j => !j.ok && (force || j.page)), j => check(j, [j.page && j.page.phone, ...(force ? C.numbersOf(j.l) : [])]));

  for (const j of jobs) await updateOne('leads', j.l.id, r => {
    const before = JSON.stringify(r), p = j.page || {};
    if (j.ok) {
      const old = (C.phone(r.whatsapp, C.countryOf(r)) || {}).digits;
      if (old && old !== j.ok && !r.phone) r.phone = '+' + old; // still their phone
      r.waOk = j.ok; r.whatsapp = '+' + j.ok; r.dead = C.deadOf(r).filter(k => k !== 'wa').join(',');
    }
    r.waNo = [...new Set([...C.noWa(r), ...j.no])].filter(n => n && n !== (j.ok || digits(r.waOk))).join(',');
    if (digits(r.waOk) && j.no.has(digits(r.waOk))) { r.waNo = [r.waNo, digits(r.waOk)].filter(Boolean).join(','); r.waOk = ''; }
    if (!r.phone && p.phone) r.phone = '+' + p.phone;
    for (const k of ['email', 'instagram', 'website']) if (!r[k] && p[k]) r[k] = p[k];
    if (j.ok || j.done || (!j.unclear && !C.fbPage(r.facebook))) r.waAt = new Date().toISOString(); // no clear answer: asked again another day
    return JSON.stringify(r) === before ? null : { ...r, updated: new Date().toISOString() };
  });
  return { looked: jobs.length, found: jobs.filter(j => j.ok).length };
}

module.exports = { find, contactsOnPage };
