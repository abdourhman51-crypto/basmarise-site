// Website check for a clinic that has a site. Free: plain requests from our own server, no paid tool.
// Rule: only facts we actually saw. When we can't tell (blocked page, builder that hides its code), we say so or say nothing.
// Output: { siteAt, siteCheck, contacts } where siteCheck = "fact | fact | ..." (Arabic), read by the CRM and by the AI writer,
// and contacts = the ways to reach the clinic written on its own pages.
const { igHandle, fbPage, phone, countryOf } = require('./clinic');
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const HEADERS = { 'user-agent': UA, 'accept-language': 'fr,ar;q=0.9,en;q=0.8', accept: 'text/html,application/xhtml+xml,*/*' };
const MAX_TEXT = 3e6;

async function get(url, ms = 12e3) {
  const t0 = Date.now();
  const r = await fetch(url, { redirect: 'follow', headers: HEADERS, signal: AbortSignal.timeout(ms) });
  let text = '';
  try { text = (await r.text()).slice(0, MAX_TEXT); } catch (e) { /* body cut: keep what we have */ }
  return { ok: r.ok, status: r.status, url: r.url || url, text, ms: Date.now() - t0, bytes: Buffer.byteLength(text) };
}

// Size of one file (image, script, css) without downloading it when the server tells us.
async function sizeOf(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', redirect: 'follow', headers: HEADERS, signal: AbortSignal.timeout(6e3) });
    const n = Number(r.headers.get('content-length') || 0);
    return r.ok && n > 0 ? n : null;
  } catch (e) { return null; }
}

const abs = (u, base) => { try { return new URL(u.replace(/&amp;/g, '&'), base).href; } catch (e) { return ''; } };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const all = (re, s) => [...String(s).matchAll(re)].map(m => m[1]);
const mb = n => (n / 1048576).toFixed(n >= 10485760 ? 0 : 1);

const RE = {
  pixel: /connect\.facebook\.net\/[^"'\s]*fbevents|fbq\(\s*['"]init|facebook-pixel|fbevents\.js/i,
  google: /googletagmanager\.com\/gtag\/js|google-analytics\.com\/(analytics|ga)\.js|gtag\(\s*['"]config/i,
  tiktok: /analytics\.tiktok\.com|ttq\.load\(/i,
  gtm: /googletagmanager\.com\/gtm\.js\?id=(GTM-[A-Z0-9]+)|['"](GTM-[A-Z0-9]{5,})['"]/gi,
  whatsapp: /wa\.me\/|api\.whatsapp\.com\/send|whatsapp:\/\/send|web\.whatsapp\.com\/send/i,
  tel: /href=["']tel:/i,
  bookTool: /calendly\.com|doctolib|simplybook|setmore|appointy|youcanbook|booksy|planity|dabadoc|vezeeta|okadoc|practo|zocdoc|cal\.com\/|tidycal|acuityscheduling|square\.site\/book/i,
  bookWord: /rendez[-\s]?vous|prendre\s+rdv|\brdv\b|r[ée]server|r[ée]servation|booking|book\s+(now|an?\s+appointment)|appointment|حجز|احجز|موعد/i,
  bookPath: /\/(rendez-?vous|rdv|reservation|reserver|booking|book|appointment|contact)(?=[\/"'?#]|$)/i,
  pricePath: /\/(tarifs?|prix|pricing|prices|services-et-tarifs)(?=[\/"'?#]|$)/i,
  money: /\d[\d\s.,]{1,9}\s?(?:DA|DZD|دج|د\.ج|SAR|ر\.س|ريال|AED|د\.إ|درهم|KWD|د\.ك|QAR|ر\.ق|BHD|OMR|€)(?![a-z])/i,
  form: /<form[\s>]/i,
  formField: /<input[^>]+type=["']?(tel|email|date)|<textarea/i,
  viewport: /<meta[^>]+name=["']viewport/i,
  parked: /domain (is )?for sale|this domain (has been|is) (registered|parked)|parked (free|domain)|coming soon|under construction|en construction|site en maintenance|قيد الإنشاء|default web site page|index of \//i,
  spa: /<div id=["'](root|app|__next)["'][^>]*>\s*<\/div>/i,
};
const BUILDERS = [
  ['Wix', /wixstatic\.com|wix\.com|_wixCIDX/i], ['Shopify', /cdn\.shopify\.com/i], ['Squarespace', /squarespace\.com|static1\.squarespace/i],
  ['WordPress', /wp-content\/|wp-includes\//i], ['Webflow', /webflow\.(com|io)/i], ['Framer', /framerusercontent|framer\.com/i],
  ['Hostinger', /zyro\.com|hostinger/i], ['Google Sites', /sites\.google\.com/i],
];
// Builders that inject the Meta pixel from their own settings: the pixel never shows in the page code.
const HIDES_PIXEL = new Set(['Wix', 'Shopify', 'Squarespace', 'Hostinger']);

// WhatsApp, email, Instagram and Facebook links the clinic put on its own website. Clear links only, never a guess.
const JUNK_MAIL = /(example|sentry|wixpress|godaddy|domain|yoursite|yourdomain|email|test|mysite)\.|@\d+x\.|\.(png|jpe?g|gif|webp|svg|css|js)$|^(user|name|email|your|votre)/i;
const JUNK_IG = /^(p|reel|reels|explore|stories|accounts|wix|wixstudio|squarespace|shopify|wordpress|instagram|meta|facebook|elementor|hostinger|godaddy|salla|zid|webflow|framer)$/i;
const cfMail = h => { const k = parseInt(h.slice(0, 2), 16); let o = ''; for (let i = 2; i < h.length; i += 2) o += String.fromCharCode(parseInt(h.slice(i, i + 2), 16) ^ k); return o; };
const mostUsed = list => { const n = {}; list.filter(Boolean).forEach(x => { n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; };
function contactsIn(html, country = '') {
  const s = String(html).replace(/&amp;/g, '&').replace(/\\\//g, '/').replace(/%2B/gi, '+');
  const mails = [...all(/mailto:([^"'?\s<>&]+)/gi, s), ...all(/data-cfemail=["']([0-9a-f]+)["']/gi, s).map(cfMail), ...all(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi, s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' '))];
  const tel = all(/href=["']tel:([^"']+)["']/gi, s).map(x => phone(x, country)).find(Boolean);
  return {
    whatsapp: mostUsed(all(/(?:wa\.me\/|whatsapp(?:\.com|:\/)\/send\/?\?(?:[^"'\s]*&)?phone=)\+?(\d{8,15})/gi, s)),
    email: mostUsed(mails.map(m => { try { return decodeURIComponent(m).trim().toLowerCase(); } catch (e) { return ''; } }).filter(m => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(m) && !JUNK_MAIL.test(m))),
    instagram: mostUsed(all(/instagram\.com\/([A-Za-z0-9_.]{2,30})/gi, s).map(h => igHandle(h).toLowerCase()).filter(h => h && !JUNK_IG.test(h))),
    facebook: (p => p ? 'https://www.facebook.com/' + p : '')(mostUsed(all(/((?:www\.|m\.|[a-z]{2}-[a-z]{2}\.)?facebook\.com\/[^"'\s<>\\)]+)/gi, s).map(fbPage).filter(p => p && !JUNK_IG.test(p)))),
    phone: tel ? '+' + tel.digits : '',
  };
}

async function audit(site, lead = {}, country = '') {
  const siteAt = new Date().toISOString().slice(0, 10);
  const url = /^https?:\/\//i.test(site) ? site : 'https://' + site;
  const facts = [];
  let home;
  try { home = await get(url); }
  catch (e) {
    try { home = await get(url.replace(/^https:/i, 'http:')); }
    catch (e2) {
      const why = /timeout|abort/i.test(String(e.name || e.message)) ? 'ما تحلّش في 12 ثانية' : 'ما يتحلش (السيرفر ما ردّش)';
      return { siteAt, siteCheck: `جربنا نحلو الموقع ${host(url) || url}: ${why}` };
    }
  }
  if (!home.ok) return { siteAt, siteCheck: `الموقع ${host(home.url)} يرجّع خطأ ${home.status} (الزائر يلقى صفحة خطأ)` };
  const h = home.text;
  const words = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (RE.parked.test(words.slice(0, 3000)) && words.length < 4000) return { siteAt, siteCheck: `الموقع ${host(home.url)} فارغ ولا قيد الإنشاء (ما فيهش معلومات على العيادة)` };

  const builder = (BUILDERS.find(([, re]) => re.test(h)) || [])[0] || '';
  const base = home.url, me = host(base);
  // Single-page apps (React, Vue...) keep their text and links inside their own JS files: read those too.
  const scripts = [...new Set(all(/<script[^>]+src=["']([^"']+)["']/gi, h).map(u => abs(u, base)).filter(Boolean))];
  const ownJs = scripts.filter(u => host(u) === me && /\.m?js(\?|$)/i.test(u)).slice(0, 3);
  const thin = words.length < 600 || RE.spa.test(h);
  let js = '';
  if (thin || ownJs.length) {
    const got = await Promise.all(ownJs.map(u => get(u, 10e3).then(r => r.ok ? r.text : '').catch(() => '')));
    js = got.join('\n');
  }
  const code = h + '\n' + js;

  // Extra pages worth a look: booking and prices (same site only, at most 2).
  const links = [...new Set(all(/href=["']([^"'#]+)["']/gi, h).map(u => abs(u, base)).filter(u => host(u) === me))];
  const routes = js ? [...new Set(all(/["'](\/[a-z0-9\-\/]{2,40})["']/gi, js))].map(p => abs(p, base)) : [];
  const bookUrl = [...links, ...routes].find(u => RE.bookPath.test(new URL(u).pathname) && !/contact/i.test(u))
    || [...links, ...routes].find(u => RE.bookPath.test(new URL(u).pathname));
  const priceUrl = [...links, ...routes].find(u => RE.pricePath.test(new URL(u).pathname));
  const contactUrl = [...links, ...routes].find(u => u !== bookUrl && /contact|joindre|اتصل|تواصل|%D8%A7%D8%AA%D8%B5%D9%84|%D8%AA%D9%88%D8%A7%D8%B5%D9%84/i.test(new URL(u).pathname));
  const extra = {};
  await Promise.all([['book', bookUrl], ['price', priceUrl], ['contact', contactUrl]].filter(([, u]) => u).map(([k, u]) =>
    get(u, 10e3).then(r => { if (r.ok) extra[k] = r.text; }).catch(() => {})));
  const pages = code + '\n' + (extra.book || '') + '\n' + (extra.price || '');

  // 1) Measuring the ads: Meta pixel (also inside Google Tag Manager), Google, TikTok
  let pixel = RE.pixel.test(pages), viaGtm = false, gtmUnknown = false;
  const gtms = [...new Set(all(RE.gtm, code).filter(Boolean))].slice(0, 2);
  if (!pixel && gtms.length) {
    const g = await Promise.all(gtms.map(id => get(`https://www.googletagmanager.com/gtm.js?id=${id}`, 8e3).then(r => r.ok ? r.text : null).catch(() => null)));
    if (g.some(t => t && /fbevents|connect\.facebook\.net|fbq/i.test(t))) { pixel = true; viaGtm = true; }
    else if (g.some(t => t === null)) gtmUnknown = true;
  }
  if (pixel) facts.push('بيكسل ميتا مركب في الموقع' + (viaGtm ? ' (عبر Google Tag Manager)' : ''));
  else if (HIDES_PIXEL.has(builder) || gtmUnknown) facts.push(`بيكسل ميتا: ما قدرناش نتأكد (الموقع مبني بـ ${builder || 'Tag Manager'})`);
  else facts.push('ما لقيناش بيكسل ميتا في الموقع');
  const google = RE.google.test(pages) || gtms.length > 0;
  facts.push(google ? 'فيه أداة قوقل للقياس (Analytics/Tag)' : 'ما فيهش أداة قياس تاع قوقل (Analytics)');
  if (RE.tiktok.test(pages)) facts.push('بيكسل تيك توك مركب');

  // 2) How a visitor books
  const bookTool = (pages.match(RE.bookTool) || [])[0];
  const form = RE.form.test(extra.book || '') || RE.formField.test(extra.book || '') || (RE.form.test(h) && RE.formField.test(h));
  if (bookTool) facts.push('فيه حجز أونلاين عبر ' + bookTool.replace(/\.com.*$/i, ''));
  else if (bookUrl) {
    // say "no form" only when we really read that page and it has real text but no form
    const b = extra.book || '', bText = b.replace(/<script[\s\S]*?<\/script>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ');
    const noForm = b && bText.length > 600 && !RE.spa.test(b) && !RE.form.test(b) && !RE.formField.test(b);
    facts.push(`فيه صفحة حجز موعد (${new URL(bookUrl).pathname})` + (noForm ? ' بصح ما فيهاش فورم، غير معلومات' : ''));
  }
  else if (form) facts.push('فيه فورم تواصل في الصفحة الرئيسية');
  else if (!thin) facts.push('ما لقيناش صفحة ولا فورم حجز موعد');
  facts.push(RE.whatsapp.test(pages) ? 'فيه زر واتساب' : 'ما فيهش زر واتساب في الموقع');
  if (RE.tel.test(pages) || /["']tel:/i.test(js)) facts.push('الرقم يتعيطلو بلمسة');

  // 3) Prices
  if (priceUrl) facts.push(`فيه صفحة أسعار (${new URL(priceUrl).pathname})`);
  else if (RE.money.test(words + ' ' + (extra.price || ''))) facts.push('الأسعار مكتوبة في الموقع');
  else if (!thin) facts.push('ما لقيناش أسعار في الموقع');

  // 4) Phone readiness, security, freshness
  if (!RE.viewport.test(h)) facts.push('الموقع مش مهيأ للتيليفون (يبان صغير ومقطوع)');
  if (/^http:/i.test(base)) facts.push('الموقع بلا https (المتصفح يكتبلو «غير آمن»)');
  const yr = Number((words.match(/(?:©|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/i) || [])[1] || 0);
  const now = new Date().getUTCFullYear();
  if (yr && yr <= now - 2) facts.push(`آخر سنة مكتوبة في الموقع ${yr}`);

  // 5) Weight and speed (measured from our server: rough but real)
  const imgs = all(/<img[^>]+src=["']([^"']+)["']/gi, h).filter(u => !/^data:/i.test(u)).map(u => abs(u, base));
  const css = all(/<link[^>]+rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi, h).map(u => abs(u, base));
  const files = [...new Set([...imgs, ...css, ...scripts])].filter(Boolean).slice(0, 40);
  const sizes = await Promise.all(files.map(sizeOf));
  const known = sizes.filter(n => n != null);
  const weight = home.bytes + known.reduce((s, n) => s + n, 0);
  if (files.length && known.length >= files.length * 0.6 && weight >= 1.5 * 1048576) facts.push(`الصفحة الرئيسية ثقيلة: ${mb(weight)} ميغا${thin ? ' على الأقل' : ''}`);
  const bigImg = known.length ? Math.max(...sizes.map((n, i) => (n != null && imgs.includes(files[i])) ? n : 0)) : 0;
  if (bigImg >= 800 * 1024) facts.push(`فيه صورة وحدها ${mb(bigImg)} ميغا`);
  if (home.ms > 4000) facts.push(`الصفحة الأولى خذات ${(home.ms / 1000).toFixed(1)} ثانية باش تبدا تتحل`);
  if (builder) facts.push('مبني بـ ' + builder);

  // 6) Ad vs site: where the running ad sends people
  if (lead.adCta && !/موقع/.test(lead.adCta)) facts.push(`الإعلان يودي لـ${lead.adCta}، ماشي للموقع`);
  return { siteAt, siteCheck: facts.join(' | ').slice(0, 1400), contacts: contactsIn(pages + '\n' + (extra.contact || ''), country) };
}

async function auditMany(leads) {
  const out = await Promise.all(leads.map(l => audit(l.website, l, countryOf(l)).then(r => [l.id, r]).catch(e => [l.id, { siteAt: new Date().toISOString().slice(0, 10), siteCheck: '' }])));
  return Object.fromEntries(out);
}

module.exports = { audit, auditMany, contactsIn };
