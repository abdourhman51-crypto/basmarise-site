// Lead acquisition helpers: Apify Google Maps runs, lead normalisation + de-duplication, and one-by-one cold email.
// Env: APIFY_TOKEN (Apify console → Settings → API), SMTP_USER / SMTP_PASS (agency mailbox), optional SMTP_HOST,
// SMTP_PORT, SMTP_FROM_NAME, EMAIL_DAILY_CAP.

const APIFY = 'https://api.apify.com/v2';
const MAPS_ACTOR = 'compass~crawler-google-places';

async function apify(path, opts = {}) {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('APIFY_TOKEN مازال مش مضاف في Vercel');
  const r = await fetch(`${APIFY}${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`, {
    method: opts.body ? 'POST' : 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Apify: ' + ((j.error && j.error.message) || r.status));
  return j;
}

// Starts a Google Maps scrape. Runs in Apify's cloud (a few minutes); the CRM polls mapsRun().
// exact: small searches (a partner's), with a ceiling on what one run may cost.
async function startMaps({ queries, city, max, exact }) {
  const input = {
    searchStringsArray: queries.slice(0, 10),
    locationQuery: city,
    maxCrawledPlacesPerSearch: Math.min(Math.max(Number(max) || 60, exact ? 5 : 10), 200),
    language: 'ar',
    scrapeContacts: true,         // emails + social links from the clinic's website
    maxReviews: 3, reviewsSort: 'newest', scrapeReviewsPersonalData: false, // recent reviews help write the personal line
    // closed places are filtered here in fromPlace() instead of the paid skipClosedPlaces filter
  };
  const j = await apify(`/acts/${MAPS_ACTOR}/runs${exact ? '?maxTotalChargeUsd=0.6' : ''}`, { body: input });
  return { runId: j.data.id, status: j.data.status };
}

async function mapsRun(runId) {
  const run = (await apify(`/actor-runs/${encodeURIComponent(runId)}`)).data;
  if (run.status !== 'SUCCEEDED') return { status: run.status, items: null };
  const r = await fetch(`${APIFY}/datasets/${run.defaultDatasetId}/items?clean=1&format=json&token=${encodeURIComponent(process.env.APIFY_TOKEN)}`);
  return { status: run.status, items: await r.json() };
}

const IG_JUNK = /^(p|reel|reels|explore|stories|accounts|googleworkspace|wix|wixstudio|squarespace|shopify|wordpress|instagram|meta|facebook|elementor|hostinger|godaddy|salla|zid)$/i;
const igHandle = v => {
  const m = String(v || '').match(/instagram\.com\/([A-Za-z0-9_.]{2,30})/i);
  return m && !IG_JUNK.test(m[1]) ? m[1].toLowerCase().replace(/\.$/, '') : '';
};
// Only dental, aesthetic and dermatology clinics (no labs, pharmacies or hospitals).
const FIT = /أسنان|اسنان|تقويم|تجميل|جلدية|ليزر|بشرة|dental|dent|ortho|aesthetic|cosmetic|derma|skin|laser/i;
const NOT_FIT = /مختبر|صيدلية|صيدليه|مستشفى|مستوصف|laborator|pharmacy|hospital|مركز صحي|بيطري/i;
const digits = v => String(v || '').replace(/\D/g, '').replace(/^00/, '');

// Apify place → CRM lead. Returns { lead } or { skip: reason }.
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
// Clinics sharing a website, Instagram or phone with 3+ branches are chains with their own marketing team.
const chainKeys = p => [String(p.title || '').split(/[-|،,(]/)[0].trim(), host(p.website), igHandle([...(p.instagrams || [])].find(x => igHandle(x))), digits(p.phoneUnformatted || p.phone)].filter(Boolean);
function fromPlace(p, chainCount, cityOnly) {
  if (p.permanentlyClosed || p.temporarilyClosed) return { skip: 'مغلوقة' };
  if (cityOnly && !cityOnly.test(`${p.city || ''} ${p.address || ''}`)) return { skip: 'برا المدينة' };
  if (!FIT.test(`${p.title} ${p.categoryName || ''}`) || NOT_FIT.test(p.title)) return { skip: 'ماشي عيادة أسنان ولا تجميل' };
  const reviews = Number(p.reviewsCount) || 0;
  if (reviews < 10) return { skip: 'مراجعات قليلة بزاف' };
  if (chainKeys(p).some(k => chainCount[k] >= 3)) return { skip: 'سلسلة كبيرة عندها فريق تسويق' };
  const instagram = igHandle([...(p.instagrams || []), p.website].find(x => igHandle(x)));
  const email = (p.emails || []).find(e => !/(example|sentry|wixpress|godaddy)\./i.test(e)) || '';
  const phone = digits(p.phoneUnformatted || p.phone);
  if (!instagram && !email && !phone) return { skip: 'ما كانش كيفاش نتواصلو معاهم' };
  const peek = (p.reviews || []).map(r => (r.text || '').replace(/\s+/g, ' ').slice(0, 160)).filter(Boolean).slice(0, 3).join(' • ');
  return { lead: {
    business: p.title, phone, instagram, email, website: /instagram\.com/i.test(p.website || '') ? '' : (p.website || ''),
    facebook: (p.facebooks || []).find(x => /facebook\.com\/[^/?#]{3,}/i.test(x) && !/\/(sharer|share|tr|plugins|dialog)\b/i.test(x)) || '',
    maps: p.url || '', rating: String(p.totalScore || ''), reviews: String(reviews), district: p.neighborhood || '',
    city: p.city || '', category: p.categoryName || '', peek, source: 'خرائط جوجل',
  } };
}

function normalisePlaces(items, cityOnly) {
  const chainCount = {};
  for (const p of items) for (const k of new Set(chainKeys(p))) chainCount[k] = (chainCount[k] || 0) + 1;
  const leads = [], skipped = {};
  for (const p of items) { const r = fromPlace(p, chainCount, cityOnly); if (r.lead) leads.push(r.lead); else skipped[r.skip] = (skipped[r.skip] || 0) + 1; }
  return { leads, skipped };
}

// Keys that identify the same clinic across imports (maps link, phone, instagram, email).
const placeKey = u => { const m = String(u || '').match(/query_place_id=([^&]+)|place_id[=:]([^&]+)|cid=(\d+)/); return m ? m[1] || m[2] || m[3] : String(u || ''); };
const keysOf = l => [l.maps && 'm:' + placeKey(l.maps), digits(l.phone).length >= 8 && 'p:' + digits(l.phone).slice(-9),
  digits(l.whatsapp).length >= 8 && 'p:' + digits(l.whatsapp).slice(-9), l.facebook && 'f:' + String(l.facebook).toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/\/+$/, ''),
  l.business && 'b:' + String(l.business).toLowerCase().replace(/\s+/g, ' ').trim(),
  l.instagram && 'i:' + String(l.instagram).toLowerCase(), l.email && 'e:' + String(l.email).toLowerCase()].filter(Boolean);

async function sendEmail({ to, subject, text }) {
  const { SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_USER || !SMTP_PASS) throw new Error('بيانات الإيميل (SMTP_USER و SMTP_PASS) مازال مش مضافة في Vercel');
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  const t = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'mail.spacemail.com', port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  const from = `"${process.env.SMTP_FROM_NAME || 'BasmaRise'}" <${SMTP_USER}>`;
  const info = await t.sendMail({ from, to, subject, text, replyTo: SMTP_USER });
  return info.messageId;
}

module.exports = { igHandle, startMaps, mapsRun, normalisePlaces, keysOf, sendEmail, digits };
