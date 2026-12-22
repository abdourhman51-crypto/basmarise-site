// Google Maps research for leads we already have (Apify). One place per clinic, newest reviews only.
// Division of paid tools: Apify = Google Maps facts (rating, reviews, website, phone). Firecrawl = Meta Ad Library only.
// Flow: start() launches one Apify run for all clinics with an ad-hoc webhook → done() is called by Apify when the run ends,
// merges the facts into the leads, then (optionally) asks the AI writer for messages. Stateless: the webhook URL carries
// the lead ids + an HMAC signature, so nothing has to be stored between the two calls.
const crypto = require('crypto');

const APIFY = 'https://api.apify.com/v2';
const ACTOR = 'compass~crawler-google-places';
const FRESH_DAYS = 30;          // a clinic researched within this window is not paid for again
const MAX_PER_RUN = 25;

const sign = s => crypto.createHmac('sha256', process.env.CRM_SECRET || process.env.CRM_API_KEY || 'x').update(s).digest('hex').slice(0, 32);
const query = l => `${String(l.business || '').trim()} ${String(l.city || '').trim()}`.trim();
const daysAgo = d => { const t = Date.parse(d || ''); return Number.isFinite(t) ? (Date.now() - t) / 864e5 : Infinity; };
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const STOP = new Set(['cabinet', 'dentaire', 'clinique', 'clinic', 'dental', 'dr', 'docteur', 'centre', 'center', 'عياده', 'عيادة', 'طب', 'اسنان', 'الاسنان', 'مركز', 'دكتور', 'تجميل', 'esthetique', 'de', 'du', 'la', 'le', 'et', 'des']);
// Same clinic? at least one distinctive word of its name (4+ letters) appears in the Maps title, or the phone matches.
function sameClinic(lead, p) {
  const digits = v => String(v || '').replace(/\D/g, '').slice(-9);
  if (digits(lead.phone).length === 9 && digits(lead.phone) === digits(p.phoneUnformatted || p.phone)) return true;
  const title = ' ' + norm(p.title) + ' ';
  return norm(lead.business).split(' ').filter(w => w.length >= 4 && !STOP.has(w)).some(w => title.includes(' ' + w + ' ') || title.includes(w));
}

async function apify(path, body, ms = 25e3) {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('APIFY_TOKEN مازال مش مضاف في Vercel');
  const r = await fetch(`${APIFY}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`, {
    method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(ms),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Apify: ' + String(j?.error?.message || r.status).slice(0, 160));
  return j;
}

// leads: rows from the store. Returns { started, count, skipped, runId } or { started: false, reason }.
async function start(leads, { force = false, write = false, base = 'https://basmarise.com' } = {}) {
  const todo = leads.filter(l => l.business && (force || daysAgo(l.mapsAt) > FRESH_DAYS)).slice(0, MAX_PER_RUN);
  const skipped = leads.length - todo.length;
  if (!todo.length) return { started: false, count: 0, skipped, reason: 'كامل مبحوث عليهم هاذ الشهر' };
  const ids = todo.map(l => l.id).join(',');
  const url = `${base}/api/crm?a=researchdone&ids=${encodeURIComponent(ids)}&w=${write ? 1 : 0}&sig=${sign(ids + '|' + (write ? 1 : 0))}`;
  const webhooks = Buffer.from(JSON.stringify([{
    eventTypes: ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.FAILED', 'ACTOR.RUN.TIMED_OUT', 'ACTOR.RUN.ABORTED'],
    requestUrl: url,
    payloadTemplate: '{"runId": {{resource.id}}, "status": {{resource.status}}, "datasetId": {{resource.defaultDatasetId}}}',
  }])).toString('base64');
  const input = {
    searchStringsArray: todo.map(query),
    maxCrawledPlacesPerSearch: 1,       // the clinic itself, nothing else is paid for
    language: 'ar',
    maxReviews: 5, reviewsSort: 'newest', scrapeReviewsPersonalData: false,
    scrapeContacts: false, maxImages: 0, // phone + website come with the place for free; no paid add-ons
  };
  const j = await apify(`/acts/${ACTOR}/runs?webhooks=${encodeURIComponent(webhooks)}&timeout=600&maxTotalChargeUsd=${Math.max(0.5, todo.length * 0.012).toFixed(2)}`, input);
  return { started: true, count: todo.length, skipped, runId: j.data.id };
}

// Facts the writer can use. Only what Google Maps shows; nothing guessed.
function factsOf(lead, p) {
  const today = new Date().toISOString().slice(0, 10);
  if (!p) return { mapsAt: today, research: 'ما لقيناهاش في خرائط جوجل' };
  const site = /instagram\.com|facebook\.com/i.test(p.website || '') ? '' : (p.website || '');
  const reviews = (p.reviews || []).filter(r => r.text || r.stars);
  const peek = reviews.map(r => {
    const when = r.publishedAtDate ? String(r.publishedAtDate).slice(0, 10) : (r.publishAt || '');
    return `${when ? when + ' ' : ''}${r.stars ? r.stars + '★ ' : ''}${String(r.text || '').replace(/\s+/g, ' ').slice(0, 180)}`.trim();
  }).slice(0, 5).join(' • ');
  const out = {
    mapsAt: today,
    maps: lead.maps || p.url || '',
    rating: p.totalScore ? String(p.totalScore) : (lead.rating || ''),
    reviews: p.reviewsCount != null ? String(p.reviewsCount) : (lead.reviews || ''),
    category: lead.category || p.categoryName || '',
    district: lead.district || p.neighborhood || '',
    website: lead.website || site,
    phone: lead.phone || String(p.phoneUnformatted || p.phone || '').replace(/[^\d+]/g, ''),
    peek: peek || lead.peek || '',
    lastReview: reviews[0]?.publishedAtDate ? String(reviews[0].publishedAtDate).slice(0, 10) : '',
  };
  out.research = [
    out.rating && `تقييم ${out.rating} من ${out.reviews || '?'} مراجعة في خرائط جوجل`,
    out.website ? 'عندهم موقع: ' + out.website : 'ما عندهمش موقع إنترنت (لا في خرائط جوجل ولا في بياناتنا)',
    out.lastReview && 'آخر مراجعة: ' + out.lastReview,
    p.openingHours?.length ? 'أوقات العمل مكتوبة في جوجل' : 'أوقات العمل مش مكتوبة في جوجل',
    p.imagesCount != null && `${p.imagesCount} صورة في جوجل`,
  ].filter(Boolean).join(' | ');
  return out;
}

// Called by Apify's webhook. Returns { ids, patches, write } for the caller to save, or throws on a bad signature.
async function done(q, payload) {
  const ids = String(q.ids || ''), w = q.w === '1' ? 1 : 0;
  if (!ids || q.sig !== sign(ids + '|' + w)) throw Object.assign(new Error('bad signature'), { status: 403 });
  const ok = payload && payload.status === 'SUCCEEDED' && payload.datasetId;
  const items = ok ? await apify(`/datasets/${encodeURIComponent(payload.datasetId)}/items?clean=1&format=json`) : [];
  return { ids: ids.split(','), items: Array.isArray(items) ? items : [], write: !!w, ok: !!ok };
}

// Pairs each lead with its Maps place (by search string, then name/phone check).
function match(leads, items) {
  const bySearch = {};
  for (const p of items) { const k = norm(p.searchString); if (k && !bySearch[k]) bySearch[k] = p; }
  return leads.map(l => { const p = bySearch[norm(query(l))]; return { lead: l, place: p && sameClinic(l, p) ? p : null }; });
}

module.exports = { start, done, match, factsOf, apify, FRESH_DAYS };
