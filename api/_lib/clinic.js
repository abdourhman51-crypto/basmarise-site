// One place for the rules about a clinic: its country and dialect, every way to reach it, the messages we can write
// without AI, and what each outreach action changes. Pure functions (no network, no Node APIs): the server uses this file
// as the truth and the CRM app bundles the same file, so the screen and the database always agree.

/* ---------- small helpers ---------- */
const DZ_MARKET = 'الجزائر', GULF_MARKET = 'الخليج', JO_MARKET = 'الأردن';
const NEW = 'عميل محتمل', SENT = 'تواصلنا', REPLIED = 'رد علينا', CALL = 'مكالمة محجوزة', OFFER = 'عرض مرسل', WON = 'عميل', LOST = 'ما زبط';
const STAGES = [NEW, SENT, REPLIED, CALL, OFFER, WON, LOST];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const num = v => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
const daysBetween = (a, b) => Math.floor((Date.parse(b + 'T12:00:00Z') - Date.parse(String(a).slice(0, 10) + 'T12:00:00Z')) / 864e5);
const parseJSON = s => { if (!s) return null; try { const o = typeof s === 'object' ? s : JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// a stable number from a text: the same clinic always gets the same wording, two clinics rarely share it
const seedOf = s => { let h = 7; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pick = (arr, seed) => arr[seed % arr.length];
// Counted nouns: رسالة وحدة، زوج رسائل، 5 رسائل، 12 رسالة
const NOUN = { msg: ['رسالة وحدة', 'زوج رسائل', 'رسائل', 'رسالة'], reply: ['رد واحد', 'زوج ردود', 'ردود', 'رد'], clinic: ['عيادة وحدة', 'زوج عيادات', 'عيادات', 'عيادة'], fu: ['متابعة وحدة', 'زوج متابعات', 'متابعات', 'متابعة'],
  call: ['مكالمة وحدة', 'زوج مكالمات', 'مكالمات', 'مكالمة'], day: ['نهار واحد', 'يومين', 'أيام', 'يوم'], ad: ['إعلان واحد', 'زوج إعلانات', 'إعلانات', 'إعلان'], week: ['سيمانة', 'زوج سيمانات', 'سيمانات', 'سيمانة'] };
const cnt = (n, k) => n === 1 ? NOUN[k][0] : n === 2 ? NOUN[k][1] : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? NOUN[k][2] : NOUN[k][3]}`;

/* ---------- phone numbers and country ---------- */
const COUNTRY = {
  DZ: { code: '213', mobile: /^[567]\d{8}$/, land: /^[234]\d{7}$/ },
  SA: { code: '966', mobile: /^5\d{8}$/, land: /^(1\d{8}|9200\d{5}|800\d{7})$/ },
  AE: { code: '971', mobile: /^5\d{8}$/, land: /^([234679]\d{7}|600\d{6}|800\d{3,7})$/ },
  KW: { code: '965', mobile: /^([569]\d{7}|41\d{6})$/, land: /^(2\d{7}|1\d{6})$/ },
  QA: { code: '974', mobile: /^[3567]\d{7}$/, land: /^4\d{7}$/ },
  BH: { code: '973', mobile: /^(3\d{7}|6[36]\d{6})$/, land: /^[178]\d{7}$/ },
  OM: { code: '968', mobile: /^[79]\d{7}$/, land: /^2\d{7}$/ },
  JO: { code: '962', mobile: /^7[789]\d{7}$/, land: /^([2356]\d{7}|800\d{5})$/ },
};
const GULF = ['SA', 'AE', 'KW', 'QA', 'BH', 'OM'];

// One number → { country, digits (international, no +), mobile: true|false|null (can't tell), sure (its own country code) }.
// `hint` = the clinic's country: a local 05… number is a mobile in Algeria, Saudi and the Emirates alike.
function onePhone(raw, hint) {
  const s = String(raw || '').replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  const intl = /^(\+|00)/.test(s), d = s.replace(/\D/g, '').replace(/^00/, '');
  if (d.length < 7) return null;
  for (const c of Object.keys(COUNTRY)) {
    const r = COUNTRY[c]; if (!d.startsWith(r.code)) continue;
    const n = d.slice(3).replace(/^0+/, '');
    if (r.mobile.test(n) || r.land.test(n)) return { country: c, digits: r.code + n, mobile: r.mobile.test(n), sure: true };
  }
  if (intl) return d.length <= 15 ? { country: '', digits: d, mobile: null, sure: true } : null;
  const n = d.replace(/^0+/, '');
  for (const c of !hint || hint === 'DZ' ? ['DZ'] : hint === 'JO' ? ['JO'] : [hint, ...GULF.filter(x => x !== hint)]) {
    const r = COUNTRY[c]; if (r && (r.mobile.test(n) || r.land.test(n))) return { country: c, digits: r.code + n, mobile: r.mobile.test(n), sure: false };
  }
  if (hint !== 'JO' && /^[67]\d{8}$/.test(n)) return { country: 'DZ', digits: '213' + n, mobile: true, sure: false }; // 06/07 + 8 digits exists only in Algeria
  return null; // not a number we can open safely
}
// A field can hold two numbers ("0555… / 021…"): the first mobile wins, else the first valid one.
const phonesIn = (raw, hint) => String(raw || '').split(/[/|,;،\n]|\s(?:ou|et|أو|او|و|-)\s/).map(p => onePhone(p, hint)).filter(Boolean);
function phone(raw, hint) {
  const all = phonesIn(raw, hint);
  return all.find(x => x.mobile) || all[0] || null;
}

// Is this international number (from WhatsApp) the clinic's own number, however it was typed in the CRM?
function samePhone(l, wa) {
  const d = String(wa || '').replace(/\D/g, '').replace(/^00/, '');
  if (d.length < 8) return false;
  const hint = countryOf(l);
  return [l.whatsapp, l.phone].some(v => {
    if (!v) return false;
    const x = phone(v, hint), raw = String(v).replace(/\D/g, '');
    return (x && x.digits === d) || (d.length >= 9 && raw.length >= 9 && raw.slice(-9) === d.slice(-9)) || (d.length === 8 && raw.slice(-8) === d);
  });
}

const CITY = {
  DZ: 'الجزائر|العاصمه|الجزائر العاصمه|ادرار|الشلف|الاغواط|ام البواقي|باتنه|بجايه|بسكره|بشار|البليده|البويره|تمنراست|تبسه|تلمسان|تيارت|تيزي وزو|الجلفه|جيجل|سطيف|سعيده|سكيكده|سيدي بلعباس|عنابه|قالمه|قسنطينه|المديه|مستغانم|المسيله|معسكر|ورقله|وهران|البيض|اليزي|برج بوعريريج|بومرداس|الطارف|تندوف|تيسمسيلت|الوادي|خنشله|سوق اهراس|تيبازه|ميله|عين الدفلي|النعامه|عين تموشنت|غردايه|غليزان|حيدره|دالي ابراهيم|الشراقه|بئر خادم|بن عكنون|القبه|باب الزوار|دراريه|سطاوالي|العلمه|الرويبه|برج الكيفان|بئر مراد رايس|algerie|algeria|alger|algiers|oran|constantine|setif|blida|annaba|tizi ouzou|batna|bejaia|tlemcen|chlef|laghouat|oum el bouaghi|biskra|bechar|bouira|tamanrasset|tebessa|tiaret|djelfa|jijel|saida|skikda|sidi bel abbes|guelma|medea|mostaganem|m sila|msila|mascara|ouargla|bordj bou arreridj|boumerdes|el tarf|tissemsilt|el oued|khenchela|souk ahras|tipaza|mila|ain defla|ain temouchent|ghardaia|relizane|cheraga|hydra|kouba|dely ibrahim|ben aknoun|bab ezzouar|birkhadem|draria|el eulma|eulma|rouiba|staoueli',
  SA: 'السعوديه|الرياض|جده|الدمام|الخبر|مكه|مكه المكرمه|المدينه|المدينه المنوره|الطائف|بريده|القصيم|تبوك|ابها|خميس مشيط|حائل|نجران|جازان|الاحساء|الهفوف|الجبيل|ينبع|القطيف|الظهران|عنيزه|الخرج|saudi arabia|riyadh|jeddah|dammam|khobar|al khobar|makkah|mecca|medina|madinah|taif|buraydah|tabuk|abha|hail|najran|jazan|jubail|yanbu|dhahran|hofuf',
  AE: 'الامارات|دبي|ابوظبي|ابو ظبي|الشارقه|عجمان|راس الخيمه|الفجيره|uae|united arab emirates|dubai|abu dhabi|sharjah|ajman|al ain|ras al khaimah|fujairah',
  KW: 'الكويت|مدينه الكويت|حولي|السالميه|الفروانيه|الاحمدي|الجهراء|kuwait|kuwait city|salmiya|hawally',
  QA: 'قطر|الدوحه|الوكره|لوسيل|qatar|doha|lusail', BH: 'البحرين|المنامه|المحرق|الرفاع|bahrain|manama', OM: 'عمان|سلطنه عمان|مسقط|صلاله|صحار|oman|muscat|salalah|sohar',
  JO: 'الاردن|المملكه الاردنيه|عمان الاردن|اربد|الزرقاء|العقبه|السلط|مادبا|الكرك|جرش|المفرق|عجلون|معان|الطفيله|الرمثا|الرصيفه|ماركا|خلدا|الصويفيه|عبدون|دابوق|تلاع العلي|مرج الحمام|ناعور|jordan|amman|irbid|zarqa|aqaba|salt|as salt|madaba|karak|jerash|mafraq|ajloun|maan|tafilah|ramtha|russeifa|khalda|sweifieh|abdoun|dabouq',
};
const CITIES = Object.entries(CITY).flatMap(([c, s]) => s.split('|').map(n => [norm(n), c])).sort((a, b) => b[0].length - a[0].length);
function cityCountry(v) {
  const s = ' ' + norm(v) + ' ';
  if (s.trim().length < 2) return '';
  const hit = CITIES.find(([n]) => s.includes(' ' + n + ' '));
  return hit ? hit[1] : '';
}
const TLD = { dz: 'DZ', sa: 'SA', ae: 'AE', kw: 'KW', qa: 'QA', bh: 'BH', om: 'OM', jo: 'JO' };
const FRENCH = /(^|[^a-z])(cabinet|clinique|dentaire|docteur|esth[ée]tique|chirurgien|m[ée]decin|orthodont\w*|centre\s+(dentaire|m[ée]dical|d[' ])|soins)([^a-z]|$)/i;

// Country of a clinic. The number's own code is the strongest proof, then the city, then the saved market, then smaller signs.
function countryOf(l) {
  if (!l) return '';
  for (const p of [l.whatsapp, l.phone]) { const x = phone(p); if (x && x.sure && x.country) return x.country; }
  // "عمان" is Jordan's capital and also the country next to the Emirates: the market saved with the clinic decides
  const city = [l.city, l.district].map(cityCountry).map(c => c === 'OM' && l.market === JO_MARKET ? 'JO' : c).find(Boolean) || '';
  if (city) return city;
  if (l.market === DZ_MARKET) return 'DZ';
  if (l.market === JO_MARKET) return 'JO';
  const tld = [l.website, l.email].map(v => (String(v || '').match(/\.(dz|sa|ae|kw|qa|bh|om|jo)(?=[/:?#]|$)/i) || [])[1]).find(Boolean);
  if (tld) return TLD[tld.toLowerCase()];
  if (l.market === GULF_MARKET) return 'SA';
  if ([l.whatsapp, l.phone].some(p => /^0[567]\d{8}$/.test(String(p || '').replace(/\D/g, '')))) return 'DZ';
  if (FRENCH.test(`${l.business || ''} ${l.category || ''}`)) return 'DZ';
  return '';
}
const marketOf = l => { const c = countryOf(l); return c ? (c === 'DZ' ? DZ_MARKET : c === 'JO' ? JO_MARKET : GULF_MARKET) : (l && l.market) || GULF_MARKET; };
// The dialect to write in. `lang` is set only when the owner corrects it by hand.
const isDZ = l => (l && (l.lang === 'dz' || l.lang === 'gulf')) ? l.lang === 'dz' : marketOf(l) === DZ_MARKET;

const isJO = l => !(l && (l.lang === 'dz' || l.lang === 'gulf')) && marketOf(l) === JO_MARKET;
// Jordan speaks close to the Gulf wording but not with its words. Our Gulf sentences are said in Jordanian with this list (whole
// words, longest first); the messages that matter most (first, follow-ups, answers) are written in Jordanian by hand further down.
const JO_WORDS = Object.fromEntries(`يقول إن ما حد رد عليه=بحكي إنه ما حدا رد عليه|تقول ما ردوا علينا=بتحكي ما ردوا علينا|فيه مراجعة=في مراجعة|يعني فيه=يعني في|وفيه اللي يطلع=وفي ناس بتطلع|يطلع=بطلع|يستفيد=بستفيد|وهنا=وهون|تضيع=بتضيع|يشوفه=بشوفه|يشوفها=بشوفها|يشوفكم=بشوفكم|يشوف=بشوف|يضغط=بضغط|يقرأ=بقرأ|يشرح=بشرح|يعطي=بعطي|ما يعطي=ما بعطي|ما يرجع=ما برجع|يبدأ=ببدأ|يخاف=بخاف|يتعب=بتعب|هذا=هاد|للجوال=للموبايل|ويأجله=وبأجله|ما يدري إن فيه=ما بعرف إنه في|ممكن يطلعون=ممكن يطلعوا|ممكن يطلع=ممكن يطلع|تحجزون=تحجزوا|ما رد عليه أحد=ما حدا رد عليه|من جوال ثاني=من تلفون ثاني|الجوال=الموبايل|قبل ما يشوف=قبل ما تشوف
قبل ما يوصلون لكم=قبل ما يوصلوكم|كيف يوصل لكم=كيف يوصلكم|ما فتح عندي=ما فتح معي|واللي يبي=واللي بده|بس اللي يبي=بس اللي بده|يبيها=بده ياها|يبي=بده|تبون=بدكم|وش=شو|الحين=هلأ|بقوقل=على جوجل|في قوقل=على جوجل|قوقل=جوجل|مو=مش|شي=إشي|فلوس=مصاري|بالجوال=على الموبايل|من الجوال=من الموبايل
يدورون=بدوروا|يدور=بدور|دوروا=دوروا على|يسوي=يعمل|يتكلم=بحكي|يعديه=يمر عنه|يعدونه=بمروا عنه|تعديه=تمر عنه|ويعدي=وبمر|يكملون=يكملوا|يحبون=بحبوا|ما يحب=ما بحب|حقكم=تبعكم|ما يظهر=ما بظهر|يظهر=بظهر|ما يلقى=ما بلاقي|يلقى=بلاقي|يلقاكم=بلاقيكم|ما يعرفكم=ما بعرفكم|ما يعرف=ما بعرف|ما يقول=ما بحكي|ما يذكر=ما بذكر|ما يوضح=ما بوضح|ما يكمل=ما بكمل|يسأل=بسأل
ثانية=ثانية|لسه=لسا|يترك=يترك|تعالجونها=بتعالجوها|واقروا=واقرأوا|اقروا=اقرأوا|بكلام=في كلام|بإعلانكم=في إعلانكم|بالإعلان=في الإعلان|بموقعكم=في موقعكم|بالموقع=في الموقع|بالصفحة=في الصفحة|بالأخير=في الآخر|بالسطر=في السطر|أرسل لنا=ابعثلنا|كثير ناس=كثير ناس
يناير=كانون الثاني|فبراير=شباط|مارس=آذار|أبريل=نيسان|مايو=أيار|يونيو=حزيران|يوليو=تموز|أغسطس=آب|سبتمبر=أيلول|أكتوبر=تشرين الأول|نوفمبر=تشرين الثاني|ديسمبر=كانون الأول`.split(/[|\n]/).map(x => x.split('=')));
const JO_RE = new RegExp(`(?<![\\u0621-\\u0652])(و?)(${Object.keys(JO_WORDS).sort((a, b) => b.length - a.length).join('|')})(?![\\u0621-\\u0652])`, 'g');
const toJO = t => String(t || '').replace(JO_RE, (_, w, k) => w + JO_WORDS[k]);

/* ---------- ways to reach a clinic ---------- */
// msg: a message can be sent there. copy: the app can't be opened with the text already written, so we copy it.
// cap: a careful number of first messages a day on this channel (our own estimate, not an official limit).
const CH = {
  wa: { label: 'واتساب', name: 'واتساب', msg: true, cap: 40, rank: 6, off: 'ما عندوش واتساب' },
  ms: { label: 'ماسنجر', name: 'ماسنجر', msg: true, copy: true, cap: 40, rank: 5, off: 'ما يقبلش رسائل' },
  ig: { label: 'إنستغرام', name: 'إنستغرام (حسابي)', msg: true, copy: true, cap: 30, rank: 4.5, off: 'الحساب ما يتحلش' },
  em: { label: 'إيميل', name: 'إيميل', msg: true, cap: 15, rank: 3, off: 'الإيميل غالط' },
  sms: { label: 'رسالة نصية', name: 'رسالة نصية', msg: true, cap: 30, rank: 2, off: 'الرقم ما يخدمش' },
  tel: { label: 'اتصال', name: 'مكالمة', rank: 1.5, cap: 99, off: 'الرقم ما يخدمش' },
  web: { label: 'الموقع', name: 'الموقع', copy: true, rank: 1, cap: 99, off: 'الموقع ما يخدمش' },
  fb: { label: 'صفحة فيسبوك', name: 'فيسبوك', copy: true, rank: 0, cap: 99, off: 'الصفحة ما تتحلش' },
  map: { label: 'الخريطة', name: 'الخريطة', rank: 0, cap: 99, off: '' },
};
const CH_ORDER = ['wa', 'ms', 'ig', 'em', 'sms', 'tel', 'web', 'fb', 'map'];
const chOf = name => /واتساب/.test(name || '') ? 'wa' : /إنستغرام|انستغرام/.test(name || '') ? 'ig' : /ماسنجر|فيسبوك/.test(name || '') ? 'ms'
  : /إيميل/.test(name || '') ? 'em' : /نصية/.test(name || '') ? 'sms' : /مكالمة/.test(name || '') ? 'tel' : /الموقع/.test(name || '') ? 'web' : '';

const url = v => { const s = String(v || '').trim(); if (!s || /\s/.test(s)) return ''; try { return new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s.replace(/^\/+/, '')).href; } catch (e) { return ''; } };
const igHandle = v => {
  const s = String(v || '').trim(), m = s.match(/instagram\.com\/([A-Za-z0-9_.]{2,30})/i);
  const h = (m ? m[1] : /[/\s]/.test(s) ? '' : s.replace(/^@/, '')).replace(/\.$/, '');
  return /^[A-Za-z0-9_.]{2,30}$/.test(h) && !/^(p|reel|reels|explore|stories|accounts|direct)$/i.test(h) ? h : '';
};
// The page's username or id: what m.me needs to open its Messenger.
const FB_NOT_PAGE = /^(sharer|sharer\.php|share|groups|events|watch|reel|reels|story\.php|permalink\.php|photo|photo\.php|photos|videos|hashtag|login|login\.php|dialog|plugins|tr|ads|marketplace|help|policies|l\.php|home\.php|search|media|business)$/i;
function fbPage(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (/^[A-Za-z0-9.]{5,60}$/.test(s) && !/\.(com|dz|net|org|sa|ae)$/i.test(s)) return s; // a bare username
  let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s.replace(/^\/+/, '')); } catch (e) { return ''; }
  if (!/(^|\.)(facebook\.com|fb\.com|fb\.me|m\.me|messenger\.com)$/i.test(u.hostname)) return '';
  if (/profile\.php/i.test(u.pathname)) return (u.searchParams.get('id') || '').replace(/\D/g, '');
  let seg; try { seg = u.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch (e) { return ''; }
  if (/^(pg|t)$/i.test(seg[0] || '')) seg = seg.slice(1);
  if (!seg.length) return '';
  if (/^(people|pages|p)$/i.test(seg[0])) return seg.slice(1).reverse().map(x => (x.match(/(\d{8,})$/) || [])[1]).find(Boolean) || '';
  if (FB_NOT_PAGE.test(seg[0])) return '';
  const tail = seg[0].match(/-(\d{10,})$/);
  return tail ? tail[1] : seg[0];
}
const email = v => { const m = String(v || '').trim().toLowerCase().match(/^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/); return m ? m[0] : ''; };

// A phone number is not always on WhatsApp. waOk = a number with proof (the WhatsApp button of their page, or a live check),
// waNo = numbers a check, or the owner, said are not on WhatsApp. A clinic that answered us on WhatsApp needs no other proof.
const digitsOf = v => String(v || '').replace(/\D/g, '');
const noWa = l => String((l && l.waNo) || '').split(',').map(digitsOf).filter(Boolean);
const numbersOf = l => { const hint = countryOf(l); return [...new Set([l.whatsapp, l.phone].flatMap(v => phonesIn(v, hint)).map(x => x.digits))]; };
// 'yes' | 'no' | 'unknown', '' without any number
function waState(l) {
  const n = contactsOf(l).wa;
  return !n ? '' : digitsOf(l.waOk) === n ? 'yes' : noWa(l).includes(n) ? 'no' : chOf(l.channel) === 'wa' && gotReply(l) ? 'yes' : 'unknown';
}

// Everything we know, cleaned and ready to open. Each value is '' when that way doesn't exist.
// (no email for a partner's clinic: our mailbox is the owner's, the answers would come to the wrong person)
function contactsOf(l) {
  const hint = countryOf(l), ph = phone(l.phone, hint), w = phone(l.whatsapp, hint);
  // the finder and the old form copied the phone into whatsapp: a landline that got there that way is not a WhatsApp number
  const copied = w && ph && w.digits === ph.digits;
  const maybe = [w && !(copied && w.mobile === false) ? w.digits : '', ph && ph.mobile !== false ? ph.digits : ''].filter(Boolean), bad = noWa(l);
  const wa = digitsOf(l.waOk) || maybe.find(d => !bad.includes(d)) || maybe[0] || '';
  const mob = [ph, w].find(x => x && x.mobile);
  const site = /(^|\/\/|\.)(instagram|facebook|fb|linktr)\.(com|me|ee)/i.test(l.website || '') ? '' : url(l.website);
  const book = site && (String(l.siteCheck || '').match(/صفحة حجز موعد \((\/[^)\s]+)\)/) || [])[1];
  const fb = url(l.facebook) && /facebook\.com|fb\.(com|me)/i.test(l.facebook) ? url(l.facebook) : fbPage(l.facebook) ? 'https://www.facebook.com/' + fbPage(l.facebook) : '';
  let web = site; if (book) { try { web = new URL(book, site).href; } catch (e) { /* keep the home page */ } }
  return {
    wa, ms: fbPage(l.facebook) || fbPage(/facebook\.com/i.test(l.website || '') ? l.website : ''), ig: igHandle(l.instagram) || igHandle(/instagram\.com/i.test(l.website || '') ? l.website : ''),
    em: l.agent ? '' : email(l.email), sms: mob && mob.country === 'DZ' ? mob.digits : '', // the owner's phone is Algerian: texts to the Gulf cost too much
    tel: (ph || w || {}).digits || '', web, fb, map: url(l.maps),
  };
}
const deadOf = l => String((l && l.dead) || '').split(',').map(s => s.trim()).filter(Boolean);
// All the ways to reach the clinic, in the order we show them: [{ k, label, msg, dead, sure }]. sure = false: a phone number nobody
// has seen on WhatsApp yet. It stays possible, after the channels that surely work.
function channelsOf(l) {
  const c = contactsOf(l), dead = deadOf(l), wa = waState(l);
  return CH_ORDER.filter(k => c[k]).map(k => ({ k, ...CH[k], dead: dead.includes(k) || (k === 'wa' && wa === 'no'), sure: k !== 'wa' || wa === 'yes' }));
}
// The best way for this clinic now. usage = messages already sent today per channel; prefer = the channel we already talk on.
function pickChannel(l, { usage = {}, prefer = '', caps = {} } = {}) {
  const cta = String(l.adCta || ''), live = channelsOf(l).filter(c => !c.dead && !['fb', 'map'].includes(c.k));
  const score = c => c.rank - (c.sure ? 0 : 2) + (c.k === prefer ? 20 : 0) + (c.msg && cta.includes(c.label) ? 2 : 0) - (c.msg && num(usage[c.k]) >= (caps[c.k] || c.cap) ? 10 : 0);
  return live.sort((a, b) => score(b) - score(a)).map(c => c.k)[0] || '';
}
const reachable = l => channelsOf(l).some(c => !c.dead && (c.msg || c.k === 'tel'));

// The address that opens the app on this clinic with the message written. how: 'app' (phone), 'desktop', or '' (plain web link).
// Messenger on Android: the plain m.me link is taken by Facebook Lite when it is installed, so the address names the Messenger app
// itself ('app' = its m.me link, 'thread' = its own address, for pages known by number). Without Messenger the plain link opens.
function linkFor(k, l, text, how) {
  const c = contactsOf(l), t = encodeURIComponent(text || ''), id = encodeURIComponent(c[k] || '');
  if (!c[k]) return '';
  if (k === 'wa') return how === 'app' ? `whatsapp://send?phone=${id}${t && '&text=' + t}` : how === 'desktop' ? `https://web.whatsapp.com/send?phone=${id}${t && '&text=' + t}` : `https://wa.me/${id}${t && '?text=' + t}`;
  if (k === 'ms') {
    const web = `https://m.me/${id}${t && '?text=' + t}`, inApp = (path, scheme) => `intent://${path}#Intent;scheme=${scheme};package=com.facebook.orca;S.browser_fallback_url=${encodeURIComponent(web)};end`;
    return how === 'thread' && /^\d+$/.test(c.ms) ? inApp('user-thread/' + id, 'fb-messenger') : how === 'app' || how === 'thread' ? inApp(web.slice(8), 'https') : web;
  }
  if (k === 'ig') return `https://ig.me/m/${id}`;
  if (k === 'em') return `mailto:${c.em}?subject=${encodeURIComponent(emailSubject(l))}${t && '&body=' + t}`;
  if (k === 'sms') return `sms:+${id}${t && '?&body=' + t}`;
  if (k === 'tel') return `tel:+${id}`;
  return c[k];
}

/* ---------- dialect of a text ---------- */
const AR = '\\u0621-\\u064A';
const words = list => new RegExp(`(?<![${AR}])[وف]?(?:${list})(?![${AR}])`, 'g');
const DZ_WORDS = words('واش|راكم|راهي|راهم|راني|راك|كيفاش|علاش|وقتاش|بزاف|دروك|تاع|تاعكم|تاعنا|تاعهم|تاعك|نتاع|باش|بصح|شحال|غدوة|نعاونو|يجيبو|يحجزو|نبعثلك|نبعثلكم|نشرحلك|نشرحلكم|نهدرو|نديرو|عندكمش|عندهمش|كاين|كاينة|ماكانش|يحوس|تحوس|يحوسو|برك|قداش|مليح|مليحة|بلي|يزيدولكم|معاك|طالقة|خدمتنا|نوريهملك|نرجعلك|نرجعلكم|نتوما|هاذ|هاذي|ماشي|كيما|نعمرو|نبعثهالك|نقولهالك|نوريك|يسقسيو|فيهش|فيهاش|يوضحش');
const GULF_WORDS = words('الحين|وش|ليش|عشان|أبي|تبي|تبون|يبي|يبون|أبغى|تبغى|يبغى|مو|شلون|إيش|هلا|هالأسبوع|هالشهر|هاليوم|لسه|حياك|حياكم|بكرة|أرسل|أرسلت|أرسلته|نرسل|معك|هذي|شغالة|بس|تحبون|تزيدون|أشرح|أوريك|أوريكم|أقدر|أشوف|أعطيك|أعطيكم|أتأكد|أدري|أنتم|أزعجكم|أشكرك|احتجتوا|شغلنا|نعبي|تعبي|أرسله|أقوله|يراسلونكم|يجونكم');
const count = (re, t) => new Set(String(t || '').match(re) || []).size;
function dialectOf(t) { const d = count(DZ_WORDS, t), g = count(GULF_WORDS, t); return d > g ? 'dz' : g > d ? 'gulf' : ''; }
const dialectOk = (t, dz) => { const d = dialectOf(t); return !d || d === (dz ? 'dz' : 'gulf'); };

/* ---------- writing ---------- */
// The owner's name as it must be written (a common misspelling is corrected).
const myName = n => String(n || '').replace(/عبد\s*ال?معي?ز/g, 'عبد المعز').trim() || 'عبد المعز';
// Messages must read as typed by hand on a phone: no commas, full stops, semicolons, quotes or dashes.
// A sentence that ended mid-line starts a new line; numbers like 4.2 and 09:30 keep their marks.
function human(t) {
  return String(t || '').split('\n').map(line => line
    .replace(/(^|\s)د\.\s*/g, '$1د ') // "د. سمير" is a name, not the end of a sentence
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
const MON_DZ = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MON_GULF = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthOf = (d, dz) => { const m = String(d || '').match(/^\d{4}-(\d{2})/); return m ? (dz ? MON_DZ : MON_GULF)[Number(m[1]) - 1] : ''; };
const months = n => n === 2 ? 'شهرين' : n <= 10 ? `${n} شهور` : `${n} شهر`;
// The finder guesses from the ad alone. Once we know the clinic has a website, a "no site / no booking / no page" guess is wrong.
const NO_SITE_CLAIM = /موقع|أونلاين|اونلاين|online|صفح|حجز مباشر|حجز أون|حجز اون/i;
const NO_ANSWER = /(ما|لا|محد|ماحد)\s*(حد\s*|أحد\s*|احد\s*)?(يردو?ن?ش?|ردو?ا?ش?|يجاوبو?ن?ش?|جاوبو?ش?|يرفعو?ن?ش?)(\s*(علي|عليا|عليها|على|في|بال)|\s*$|[ .،!•])|ما قدرتش نوصل|ne r[ée]pond(ent)? (pas|jamais|plus)|injoignable|personne ne r[ée]pond|no(t| one)? answer(s|ed|ing)?\b|(don'?t|doesn'?t|didn'?t|never) (answer|reply|respond)/i;

// True things worth opening with, best first: [{ key, line, source }]. Only from facts we collected (the running ad, the
// clinic's website, Google Maps), said in terms of bookings and money, never naming a tool. Two wordings each, so that two
// clinics with the same problem don't get the same text.
function hooksOf(l) {
  const dz = isDZ(l), jo = isJO(l), seed = seedOf(l.id || l.business), out = [];
  const add = (key, source, dzTexts, gulfTexts) => { const t = pick(dz ? dzTexts : gulfTexts, seed + key.length); out.push({ key, source, line: jo ? toJO(t) : t }); };
  const running = num(l.ads) > 0, check = String(l.adCheck || ''), site = String(l.siteCheck || ''), cta = String(l.adCta || '');
  const since = running ? monthOf(l.adsSince, dz) : '', from = since ? ' من ' + since : '';
  const noSite = !!l.mapsAt && !l.website && !/ما لقيناهاش/.test(l.research || '');
  const n = num(l.reviews), rate = l.rating && n >= 10 ? num(l.rating) : 0;
  const booking = (/صفحة حجز/.test(site) && !/صفحة حجز موعد \(\/contact/i.test(site)) || /حجز أونلاين/.test(site), toChat = ['ماسنجر', 'واتساب', 'إنستغرام'].find(x => cta.includes(x));

  if (NO_ANSWER.test(l.peek || '')) add('noanswer', 'تقييمات جوجل مابس',
    ['قريت في التقييمات اللي في موقعكم على جوجل مابس واحد يقول بلي ما ردوش عليه يعني حجز راح', 'كاين تقييم في موقعكم على جوجل مابس يقول بلي ما ردوش عليهم وهذا حجز كان يقدر يكون عندكم'],
    ['قريت في التقييمات اللي في موقعكم على جوجل مابس واحد يقول إن ما حد رد عليه يعني حجز ضاع', 'فيه تقييم في موقعكم على جوجل مابس يقول ما ردوا علينا وهذا حجز كان ممكن يكون عندكم']);
  if (running && toChat && booking && !/الموقع/.test(cta)) add('chat', 'الإعلان والموقع',
    [`إعلانكم يودي المريض لل${toChat} وعندكم صفحة حجز في الموقع يعني كاين اللي يسقسي وما يكملش الحجز`, `اللي يضغط على إعلانكم يروح لل${toChat} ماشي لصفحة الحجز اللي في موقعكم وهنا تروح حجوزات`],
    [`إعلانكم يودي المريض لل${toChat} وعندكم صفحة حجز بالموقع يعني فيه اللي يسأل وما يكمل الحجز`, `اللي يضغط على إعلانكم يروح لل${toChat} مو لصفحة الحجز اللي بموقعكم وهنا تضيع حجوزات`]);
  if (/ما تحلّش في 12|السيرفر ما ردّش|يرجّع خطأ (404|410|500|502)/.test(site)) add('down', 'موقعهم',
    ['جربت نحل موقعكم وما تحلش عندي يعني كاين مرضى يقدرو يخرجو قبل ما يوصلو ليكم', 'موقعكم ما تحلش عندي كي جربتو واللي يحوس يحجز منو يلقى الباب مسكر'],
    ['جربت أفتح موقعكم وما فتح عندي يعني فيه مرضى ممكن يطلعون قبل ما يوصلون لكم', 'موقعكم ما فتح عندي لما جربته واللي يبي يحجز منه يلقى الباب مسكر']);
  if (/فارغ ولا قيد الإنشاء/.test(site)) add('empty', 'موقعهم',
    ['دخلت لموقعكم ولقيتو مازال فارغ واللي يجي من الإعلان ولا من جوجل ما يلقى والو'], ['دخلت موقعكم ولقيته لسه فاضي واللي يجي من الإعلان أو من جوجل ما يلقى شي']);
  if (running && noSite) add('nosite', 'مكتبة الإعلانات وجوجل',
    [`إعلاناتكم طالقة${from} وما لقيتش عندكم موقع يحجزو فيه الناس يعني طلبات ودراهم راهي تروح`, `شفت إعلاناتكم طالقة${from} بصح اللي يحوس يحجز ما يلقاش موقع وهنا تروح طلبات`],
    [`إعلاناتكم شغالة${from} وما لقيت لكم موقع يحجز فيه المريض يعني طلبات وفلوس تضيع`, `شفت إعلاناتكم شغالة${from} بس اللي يبي يحجز ما يلقى موقع وهنا تضيع طلبات`]);
  if (/ما لقيناش صفحة ولا فورم حجز/.test(site)) add('nobook', 'موقعهم',
    ['دخلت لموقعكم وما لقيتش وين المريض يحجز موعد يعني حجوزات راهي تروح', 'شفت موقعكم والمريض اللي حاب يحجز ما يلقاش وين يحجز وهنا تروح حجوزات'],
    ['دخلت موقعكم وما لقيت مكان يحجز منه المريض يعني حجوزات تضيع', 'شفت موقعكم والمريض اللي يبي يحجز ما يلقى وين يحجز وهنا تضيع حجوزات']);
  if (/بصح ما فيهاش فورم/.test(site)) add('noform', 'موقعهم',
    ['دخلت لصفحة الموعد في موقعكم وما فيهاش وين المريض يخلي رقمو يعني لازم يعيط ولا يروح'], ['دخلت صفحة الموعد بموقعكم وما فيها مكان يترك المريض رقمه يعني لازم يتصل أو يروح']);
  const heavy = (site.match(/ثقيلة: ([\d.]+) ميغا/) || [])[1];
  if (heavy) add('heavy', 'موقعهم',
    [`الصفحة الأولى في موقعكم ثقيلة ${heavy} ميغا واللي يجي من الإعلان يقدر يخرج قبل ما تتحل`, `موقعكم ثقيل ${heavy} ميغا في الصفحة الأولى وكاين اللي يخرج قبل ما يشوف العيادة`],
    [`الصفحة الأولى بموقعكم ثقيلة ${heavy} ميغا واللي يجي من الإعلان ممكن يطلع قبل ما تفتح`, `موقعكم ثقيل ${heavy} ميغا بالصفحة الأولى وفيه اللي يطلع قبل ما يشوف العيادة`]);
  if (/مش مهيأ للتيليفون/.test(site)) add('phone', 'موقعهم',
    ['موقعكم ما يبانش مليح في التيليفون واللي يحوس يحجز منو يتعب', 'فتحت موقعكم ومش مهيأ للتيليفون وأغلب المرضى يحوسو من التيليفون'],
    ['موقعكم ما يطلع مضبوط بالجوال واللي يبي يحجز منه يتعب', 'فتحت موقعكم ومو مهيأ للجوال وأغلب المرضى يدورون من الجوال']);
  if (running && /مكالمة/.test(cta) && !toChat && !/الموقع/.test(cta)) add('callonly', 'مكتبة الإعلانات',
    ['إعلانكم ما فيه غير الاتصال واللي يلقاكم مشغولين ولا ما يحبش يعيط يروح', 'المريض في إعلانكم لازم يعيط باش يحجز وبزاف ناس ما يحبوش يعيطو'],
    ['إعلانكم ما فيه إلا الاتصال واللي يلقاكم مشغولين أو ما يحب يتصل يروح', 'المريض بإعلانكم لازم يتصل عشان يحجز وكثير ناس ما يحبون الاتصال']);
  if (running && /ما فيهش عرض ولا سعر/.test(check)) add('offer', 'مكتبة الإعلانات',
    ['شفت إعلانكم وما لقيتش فيه عرض ولا سعر يخلي المريض يحجز وهنا تروح دراهم الإعلان', `إعلانكم طالق${from} بلا عرض ولا سعر واضح والمريض ما يعرفش علاش يحجز عندكم`],
    ['شفت إعلانكم وما لقيت فيه عرض ولا سعر يخلي المريض يحجز وهنا تضيع فلوس الإعلان', `إعلانكم شغال${from} بدون عرض ولا سعر واضح والمريض ما يعرف ليش يحجز عندكم`]);
  if (running && /ما فيهش سبب يخلي المريض/.test(check)) add('urgency', 'مكتبة الإعلانات',
    ['شفت إعلانكم وما فيه حتى سبب يخلي المريض يحجز اليوم واللي يقول من بعد غالبا ما يرجعش', 'إعلانكم ما يعطيش للمريض سبب يحجز دروك يعني يشوفو ويخليه لوقت آخر'],
    ['شفت إعلانكم وما فيه سبب يخلي المريض يحجز اليوم واللي يقول بعدين غالبا ما يرجع', 'إعلانكم ما يعطي المريض سبب يحجز الحين يعني يشوفه ويأجله']);
  if (running && /ما يقولش للمريض واش يدير/.test(check)) add('cta', 'مكتبة الإعلانات',
    ['قريت إعلانكم وما يقولش للمريض كيفاش يحجز يعني كاين اللي يعجبو ويفوت', 'المريض يقرا إعلانكم للآخر وما يلقاش واش يدير باش يحجز'],
    ['قريت إعلانكم وما يقول للمريض كيف يحجز يعني فيه اللي يعجبه ويعدي', 'المريض يقرأ إعلانكم للآخر وما يلقى وش يسوي عشان يحجز']);
  if (rate >= 4.3 && running && l.adText && !/تقييم|مراجع|avis|★|⭐|google/i.test(l.adText)) add('rating', 'جوجل مابس ومكتبة الإعلانات',
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس وما ذكرتوهاش في الإعلان وهي اللي تخلي المريض يثق ويحجز`],
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس وما ذكرتوها بالإعلان وهي اللي تخلي المريض يثق ويحجز`]);
  if (/بلا https/.test(site)) add('https', 'موقعهم',
    ['المتصفح يكتب غير آمن على موقعكم والمريض كي يشوفها يخاف يخلي رقمو'], ['المتصفح يكتب غير آمن على موقعكم والمريض لما يشوفها يخاف يترك رقمه']);
  if (running && /ما يمسّش مشكل المريض/.test(check)) add('firstline', 'مكتبة الإعلانات',
    ['أول سطر في إعلانكم ما يهدرش على المشكل اللي يحوس المريض يحلو يعني بزاف يفوتوه قبل ما يكملو'], ['أول سطر بإعلانكم ما يتكلم عن المشكلة اللي يبي المريض يحلها يعني كثير يعدونه قبل ما يكملون']);
  if (running && /ترحيب واسم العيادة/.test(check)) add('welcome', 'مكتبة الإعلانات',
    ['إعلانكم يبدا باسم العيادة ماشي بالمشكل اللي يحوس المريض يحلو واللي يشوفو يقدر يفوت', 'أول سطر في إعلانكم ترحيب والمريض يحوس على حل لمشكلتو في أول سطر'],
    ['إعلانكم يبدأ باسم العيادة مو بالمشكلة اللي تهم المريض واللي يشوفه ممكن يعديه', 'أول سطر بإعلانكم ترحيب والمريض يدور حل لمشكلته من أول سطر']);
  if (rate && noSite && !running) add('ratenosite', 'جوجل مابس',
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس بصح اللي يحوس يحجز ما يلقاش صفحة يحجز فيها وهنا تروح طلبات`],
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس بس اللي يبي يحجز ما يلقى صفحة يحجز فيها وهنا تضيع طلبات`]);
  if (rate && rate < 4.2) add('lowrating', 'جوجل مابس',
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس والمريض يشوفو قبل ما يقرر يحجز`],
    [`عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس والمريض يشوفه قبل ما يقرر يحجز`]);
  if (running && /معمّر عنوان وأرقام/.test(check)) add('dump', 'مكتبة الإعلانات',
    ['إعلانكم معمر عنوان وأرقام وما يقولش للمريض واش راح يربح', 'إعلانكم فيه العنوان والأرقام وما فيهش النتيجة اللي يحوس عليها المريض'],
    ['إعلانكم كله عنوان وأرقام وما يذكر وش يستفيد المريض', 'إعلانكم فيه العنوان والأرقام وما فيه النتيجة اللي يبيها المريض']);
  if (running && /ما يهدرش على النتيجة/.test(check)) add('result', 'مكتبة الإعلانات',
    ['إعلانكم يشرح الخدمة وما يوريش للمريض النتيجة اللي يحوس عليها'], ['إعلانكم يشرح الخدمة وما يوضح للمريض النتيجة اللي يبيها']);
  const age = running && l.adsSince ? Math.round(daysBetween(l.adsSince, today()) / 30) : 0;
  if (age >= 3) add('old', 'مكتبة الإعلانات',
    [`عندكم إعلان طالق من ${months(age)} والناس كي تشوف نفس الإعلان بزاف تولي تفوتو`, `نفس الإعلان طالق عندكم من ${months(age)} وكي يتعود عليه الواحد ما يبقاش يحبس عندو`],
    [`عندكم إعلان شغال من ${months(age)} والناس لما تشوف نفس الإعلان كثير تصير تعديه`, `نفس الإعلان شغال عندكم من ${months(age)} واللي يتعود عليه ما عاد يوقف عنده`]);
  if (running) {
    const offer = String((parseJSON(l.audit) || {}).offer || '').replace(/\s+/g, ' ').trim();
    const on = offer && offer.length <= 45 && /[\u0621-\u064A]/.test(offer) && !/[|/]/.test(offer) ? ' على ' + offer : '';
    add('ad', 'مكتبة الإعلانات',
      [`شفت إعلانكم${on}${on ? '' : ' الطالق' + from} وعندي زوج ملاحظات عليه يقدرو يزيدولكم الحجوزات`], [`شفت إعلانكم${on}${on ? '' : ' الشغال' + from} وعندي ملاحظتين عليه ممكن تزيد حجوزاتكم`]);
  }
  return out;
}

const aiOf = l => { const r = (parseJSON(l && l.ai) || {}).result; return r && typeof r === 'object' ? r : null; };
const str = v => typeof v === 'string' ? v : (v && (v.line || v.text || v.draft)) || '';
const okLine = (l, dz) => l && dialectOk(l, dz) && !HOLE.test(l);
const HOLE = /\[[^\]\n]{2,40}\]|«سطر2?»/; // something still to be filled in: such a text is never sent
// What the AI found about a clinic is good from style 2 on. The messages it wrote are only sent from style 3 on: the older ones
// introduce the agency and its service, get read and get no answer, so our own wording is used instead.
const styleOf = l => num((parseJSON(l && l.ai) || {}).style);
const freshAI = l => styleOf(l) >= 2 ? aiOf(l) : null;
const wordsAI = l => styleOf(l) >= 3 ? aiOf(l) : null;
// What a first message must never open with: something missing, broken or lost. That is kept for after they answer.
const GAP = /تروح|تضيع|يضيع|ضاع|(^|\s)و?(ما|بلا|بدون|مو|مش|ماشي)\s|ما(كانش|عندكم)|ثقيل|ينقص|ناقص|خسار|تخسر|متروك|غير آمن|مسكر/;
// The treatment their ad is about, when it is about one thing: [words in the ad, how we say it in Algeria, in the Gulf]
const CARE = [
  [/زراع[ةه] الشعر|greffe (de |capillaire)|hair transplant/i, 'زراعة الشعر', 'زراعة الشعر'],
  [/implant|زرع|زراع[ةه] (ال)?(أسنان|اسنان|سن|ضرس|فوري)|(^|\s)(ال)?زراع[ةه]/i, 'زرع الأسنان', 'زراعة الأسنان'],
  [/orthodon|bagues|goutti[eè]re|align(eur|er)|invisalign|braces|تقويم/i, 'التقويم', 'التقويم'],
  [/facette|veneer|فينير|هوليود|hollywood/i, 'الفينير', 'الفينير'],
  [/blanchiment|whitening|تبييض/i, 'تبييض الأسنان', 'تبييض الأسنان'],
  [/ليزر|laser/i, 'الليزر', 'الليزر'],
  [/بوتوكس|فيلر|botox|filler/i, 'البوتوكس والفيلر', 'البوتوكس والفيلر'],
];
const isDental = l => /أسنان|اسنان|سنان|dent|orthod|تقويم/i.test(`${l.business || ''} ${l.category || ''} ${l.adText || ''}`) || !/جلدي|تجميل|بشر|ليزر|derm|esth|aesth|skin|laser/i.test(`${l.business || ''} ${l.category || ''}`);
function careOf(l) {
  let t = `${l.adText || ''} ${(parseJSON(l.audit) || {}).offer || ''}`;
  if (CARE[0][0].test(t)) t = t.replace(/زراع[ةه] الشعر/g, ' ');
  const hit = CARE.filter(([re], i) => re.test(i ? t : `${l.adText || ''}`));
  return hit.length === 1 ? hit[0][isDZ(l) ? 1 : 2] : '';
}
const careIn = (t, dz = true) => { const h = CARE.find(([re]) => re.test(String(t || ''))); return h ? h[dz ? 1 : 2] : ''; };
// True, neutral facts to open with, best first: [{ line, source }]. They show we looked, without judging anything.
function openersOf(l) {
  const dz = isDZ(l), jo = isJO(l), out = [], add = (line, source) => out.push({ line: jo ? toJO(line) : line, source, free: true }), n = num(l.reviews);
  if (num(l.ads) > 0) add(dz ? `شفت ${adName(l)} وعليه كتبتلكم` : jo ? `شفت ${adName(l)} وعشانه بعتلكم` : `شفت ${adName(l)} وعشانه راسلتكم`, 'مكتبة الإعلانات');
  if (l.rating && n >= 10 && num(l.rating) >= 4.3) add(dz ? `شفت بلي عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس ربي يبارك` : `شفت إن عندكم ${l.rating} نجوم من ${n} تقييم في موقعكم على جوجل مابس ما شاء الله`, 'جوجل مابس');
  if (l.website && l.siteCheck) add(dz ? 'كنت نشوف في موقعكم' : jo ? 'كنت أتفرج على موقعكم' : 'كنت أشوف موقعكم', 'موقعهم');
  if (!out.length && (l.rating || l.peek || l.mapsAt)) add(dz ? 'لقيت عيادتكم على جوجل مابس' : 'لقيت عيادتكم على جوجل مابس', 'جوجل مابس');
  return out;
}
// Opening lines to choose from: the AI's researched lines first (only the neutral ones, in the right dialect), then our own.
function linesOf(l) {
  const dz = isDZ(l), seen = new Set(), out = [];
  const add = (line, source, free) => { line = String(line || '').trim(); const k = norm(line); if (line && !(/مراجع|تقييم|نجوم/.test(line) && !/مابس/.test(line)) && !seen.has(k) && okLine(line, dz) && !GAP.test(line.replace(/ما شاء الله/g, ''))) { seen.add(k); out.push({ line, source: source || '', free }); } };
  const lines = (freshAI(l) || {}).lines, own = openersOf(l);
  if (l.line && (l.stage || NEW) !== NEW) add(l.line, l.lineSrc);
  if (num(l.ads) > 0) own.slice(0, 1).forEach(o => add(o.line, o.source, true)); // where we saw them comes before anything else
  (Array.isArray(lines) ? lines : []).filter(x => x && x.verified !== false).forEach(x => add(str(x), x.source));
  own.forEach(o => add(o.line, o.source, true));
  return out;
}

/* ---------- the free gift: one thing they can check with their own eyes in five seconds ---------- */
// Facebook shows only the start of an ad, the rest is behind "See more". Around 125 letters; a wide margin is kept before we say
// that something is hidden.
const SHOWN = 125, HIDDEN_FROM = 170;
const OFFER_RE = /\d+\s*%|%\s*\d+|\d[\d .]*\s*(da|dzd|dinars?|دج|د\.ج|دينار|ريال|درهم|sar|aed|jod|jd|دينار أردني|د\.أ)(?![a-zà-ÿ\u0621-\u064A])|promo(tion)?s?(?![a-z])|r[ée]duction|remise|gratuite?s?|offre sp[ée]ciale|تخفيض|خصم|مجان/i;
const BOOK_RE = /r[ée]serv|rendez|rdv|appel|contact|[ée]cri|envoy|cliqu|book|call|whats|احجز|حجز|موعد|اتصل|اتصال|عيط|راسل|ابعث|كلم|تواصل|اضغط|واتس|استفسار|\d{8,}|(\d{2,4}[ .-]?){4,}/i;
const RATED_RE = /تقييم|مراجع|avis|★|⭐|google|قوقل|جوجل|\d[.,]\d\s*\/\s*5/i;
// The first ad's own words, without what the Ad Library glues at the end (the site, the page's kind, the button). whole = not cut by us.
function adOf(l) {
  const raw = String(l.adText || '').split(/\n---\n/)[0].replace(/\s+/g, ' ').trim();
  const text = raw.replace(/\s*(Send message|Send WhatsApp message|WhatsApp|Call now|Book now|Learn more|Contact us|Get quote|Sign up|Visit Instagram profile|إرسال رسالة|اتصل الآن)$/i, '').replace(/\s+[A-Z0-9.-]+\.(COM|DZ|SA|AE|NET|ME|KW|QA|OM|BH|JO)(\/\S*)?(\s.*)?$/, '').trim();
  return { text, whole: raw.length < 590 };
}
// Only claims anybody can check on a phone, the hardest to deny first. null when we have none: then we say nothing.
// { key, ad, seen: letters of the ad a patient sees, mark: [from, to] in the ad, badge, title, fact, so, fix, check }
function giftOf(l) {
  if (!l || num(l.ads) <= 0) return null;
  const dz = isDZ(l), jo = isJO(l), { text: ad, whole } = adOf(l), all = String(l.adText || ''), n = num(l.reviews), rate = String(l.rating || '').replace(',', '.');
  if (ad.length < 25) return null;
  const say = (key, a, b, more = {}) => { const [title, fact, so, fix, check] = dz ? a : jo ? b.map(toJO) : b; return { key, ad, seen: SHOWN, mark: null, badge: '', title, fact, so, fix, check, ...more }; };
  const offer = ad.match(OFFER_RE);
  if (offer && offer.index >= HIDDEN_FROM) return say('hidden',
    ['العرض تاعكم مخبي', 'العرض اللي في إعلانكم ما يبانش غير كي يضغط المريض على عرض المزيد', 'يعني اللي يفوت بلا ما يضغط ما يعرفش بلي كاين عرض', 'طلعوه برك للسطر الأول', 'حلو إعلانكم في التيليفون وشوفو واش يبان قبل عرض المزيد'],
    ['العرض حقكم مخفي', 'العرض اللي بإعلانكم ما يظهر إلا لما يضغط المريض على عرض المزيد', 'يعني اللي يمر بدون ما يضغط ما يدري إن فيه عرض', 'ارفعوه بس للسطر الأول', 'افتحوا إعلانكم بالجوال وشوفوا وش يظهر قبل عرض المزيد'],
    { mark: [offer.index, offer.index + offer[0].length] });
  if (num(rate) >= 4.4 && n >= 20 && !RATED_RE.test(all) && whole) return say('rating',
    ['أقوى حاجة عندكم ما تبانش', `عندكم ${rate} نجوم من ${n} تقييم في موقعكم على جوجل مابس وما كاينش في كلام الإعلان`, 'يعني المريض اللي ما يعرفكمش يشوفكم كيما أي عيادة أخرى', 'زيدوها برك في السطر الأول', 'قارنو كلام إعلانكم مع موقعكم على جوجل مابس'],
    ['أقوى شي عندكم ما يظهر', `عندكم ${rate} نجوم من ${n} تقييم في موقعكم على جوجل مابس ومو مذكورة بكلام الإعلان`, 'يعني المريض اللي ما يعرفكم يشوفكم مثل أي عيادة ثانية', 'أضيفوها بس بالسطر الأول', 'قارنوا كلام إعلانكم مع موقعكم على جوجل مابس'],
    { badge: `${rate} ★ ${n}` });
  const hello = ad.match(/^\W*(bienvenue|bienvenu|welcome|bonjour|السلام عليكم|مرحبا|أهلا|اهلا|cabinet|clinique|centre|عيادة|مركز|مجمع)/iu);
  if (hello && ad.length > SHOWN && !OFFER_RE.test(ad.slice(0, SHOWN))) return say('welcome',
    ['واش يشوف المريض الأول', 'أول حاجة تبان في إعلانكم هي اسم العيادة ولا الترحيب', 'والمريض يحوس على حل لمشكلتو في أول سطر', 'ابداو برك بالمشكل اللي تعالجوه ومن بعد اسم العيادة', 'حلو إعلانكم في التيليفون واقراو غير السطر الأول'],
    ['وش يشوف المريض أول', 'أول شي يظهر بإعلانكم هو اسم العيادة أو الترحيب', 'والمريض يدور حل لمشكلته من أول سطر', 'ابدوا بس بالمشكلة اللي تعالجونها وبعدها اسم العيادة', 'افتحوا إعلانكم بالجوال واقروا أول سطر بس'],
    { mark: [0, Math.min(ad.length, 60)] });
  if (whole && !BOOK_RE.test(ad)) return say('cta',
    ['المريض يقرا ومن بعد؟', 'قريت كلام إعلانكم للآخر وما فيهش كيفاش يحجز المريض', 'يعني اللي عجبو الإعلان لازم يحوس وحدو كيفاش يوصلكم', 'زيدو برك سطر في الأخير كيما ابعثلنا كلمة موعد', 'اقراو كلام إعلانكم للآخر وحوسو على كلمة احجز'],
    ['المريض يقرأ وبعدين؟', 'قريت كلام إعلانكم للآخر ومو مكتوب كيف يحجز المريض', 'يعني اللي عجبه الإعلان لازم يدور بنفسه كيف يوصل لكم', 'أضيفوا بس سطر بالأخير مثل أرسل لنا كلمة موعد', 'اقروا كلام إعلانكم للآخر ودوروا كلمة احجز'],
    { seen: ad.length });
  return null;
}
// The most useful thing we noticed. It is for the owner (what to talk about on the call), never for a first message.
const FIRST = ['down', 'empty', 'noanswer']; // these hurt more than any wording in the ad
function noticeOf(l) {
  const hs = hooksOf(l).filter(h => h.key !== 'ad'), g = giftOf(l), h = hs.find(x => FIRST.includes(x.key)) || (g ? null : hs[0]);
  return h ? { key: h.key, line: h.line, gift: null } : g ? { key: g.key, line: g.fact, gift: g } : null;
}
const OWN = 'ه'; // the owner wrote it alone
// One message, three endings: 1 = are you taking new patients? 2 = where do your patients come from? 3 = shall I tell you the idea?
// (The letters أ ب ج د were the first messages: they stay on the clinics that got them and are counted apart.)
// 4 = who handles the clinic's ads? (the only one sent now: 1 to 3 sounded like a patient or like somebody spying on their schedule)
const VERSIONS = ['4', '1', '2', '3', OWN], OURS = ['4'];

const tongue = l => (isDZ(l) ? 'dz' : isJO(l) ? 'jo' : 'gulf');
const drOf = l => { const o = String(l.owner || '').trim(); return o && o.length < 30 ? ' ' + (/^(د\.|د |دكتور|دكتورة)/.test(o) ? o : 'د. ' + o) : ''; };
// First message, four small parts: hello and my name, one good true thing about them, what I do in plain words, one question that
// whoever holds the phone answers in a word. No price, no link, no criticism, nothing vague.
const DO = {
  dz: k => [`نعاونو عيادات ${k} باش الناس اللي تكتب من الإعلانات تحجز وتجي`],
  gulf: k => [`نساعد عيادات ${k} عشان اللي يراسلون من الإعلانات يحجزون ويجون`],
  jo: k => [`بنساعد عيادات ${k} عشان اللي ببعتوا من الإعلانات يحجزوا وييجوا`],
};
const ASK = {
  dz: { 4: () => ['مع شكون نقدر نهدر على إعلانات العيادة؟'], 1: c => [`راكم تستقبلو مرضى جدد${c} هاذ الأيام ولا الجدول معمر؟`, `عندكم بلاصة لمرضى جدد${c} هاذ الأيام ولا راكم معمرين؟`], 2: () => ['المرضى الجدد يجيوكم كثر من الإعلانات ولا من ناس يعرفوكم؟'], 3: () => ['عندي فكرة لعيادتكم نبعثهالكم في زوج سطور؟'] },
  gulf: { 4: () => ['مع مين أقدر أتكلم عن إعلانات العيادة؟'], 1: c => [`تستقبلون مرضى جدد${c} هالأيام ولا الجدول مليان؟`, `عندكم مكان لمرضى جدد${c} هالأيام ولا جدولكم مليان؟`], 2: () => ['المرضى الجدد يجونكم أكثر من الإعلانات ولا من ناس يعرفونكم؟'], 3: () => ['عندي فكرة لعيادتكم أرسلها لكم بسطرين؟'] },
  jo: { 4: () => ['مع مين بقدر أحكي عن إعلانات العيادة؟'], 1: c => [`بتستقبلوا مرضى جداد${c} هالأيام ولا الجدول مليان؟`, `عندكم مجال لمرضى جداد${c} هالأيام ولا جدولكم مليان؟`], 2: () => ['المرضى الجداد بيجوكم أكثر من الإعلانات ولا من ناس بتعرفكم؟'], 3: () => ['عندي فكرة لعيادتكم أبعتلكم ياها بسطرين؟'] },
};
const forCare = c => !c ? '' : ' ' + (/^الل/.test(c) ? 'ل' + c.slice(2) : /^ال/.test(c) ? 'لل' + c.slice(2) : 'ل' + c);
const question = (l, v = '4', care = '') => pick(ASK[tongue(l)][v](forCare(care)), seedOf(l.id || l.business) >>> 3);
const adName = l => { const c = careOf(l); return isDZ(l) ? `إعلانكم${c && ' تاع ' + c}` : `إعلانكم${c && ' عن ' + c}`; };
const fill = (t, me, line, line2) => String(t || '').replace(/«سطر»/g, line || '«سطر»').replace(/«سطر2»/g, line2 || '«سطر2»')
  .replace(/\[(اسمي|اسمك)\]/g, me).replace(/عبد\s*ال?معي?ز/g, 'عبد المعز');

// First message. Returns { text, line, version, source: 'ai'|'free' }, text '' when we know nothing true.
function compose(l, { version, line, name } = {}) {
  const dz = isDZ(l), t = tongue(l), me = myName(name), v = [version, l.version].find(x => OURS.includes(x)) || '4';
  const chosen = line && okLine(String(line), dz) ? String(line) : (linesOf(l)[0] || {}).line || '';
  if (!chosen) return { text: '', line: '', version: v, source: 'free' };
  const seed = seedOf(l.id || l.business), care = careOf(l), kind = isDental(l) ? 'الأسنان' : 'التجميل';
  return { text: human(`السلام عليكم${drOf(l)} ${dz ? 'معاك' : 'معك'} ${me} من وكالة بسمة رايز\n${chosen}\n${pick(DO[t](kind), seed >>> 5)}\n${question(l, v, chosen.includes(care) ? '' : care)}`), line: chosen, version: v, source: 'free' };
}
const buildMessage = (l, o) => compose(l, o).text;
const hasDrafts = l => !!(wordsAI(l) || {}).drafts;
// the AI wrote for the wrong market (the clinic's market was empty or wrong at the time)
const wrongDialect = l => { const d = (wordsAI(l) || {}).drafts; return !!d && !dialectOk(Object.values(d).map(str).join('\n'), isDZ(l)); };

const greet = l => `${{ dz: 'السلام عليكم', gulf: 'هلا', jo: 'مرحبا' }[tongue(l)]}${drOf(l)}`;
// Follow-up i (0..2) to a clinic that never answered: each says who writes and asks one thing a receptionist can answer in a word.
// Nothing is offered or taught: they do not know us yet, the only aim is an answer. 0 = the same easy question, 1 = who am I talking to, 2 = next month or never.
function buildFollowup(l, i = num(l.fu), { name } = {}) {
  const n = Math.min(Math.max(i, 0), 2), dz = isDZ(l), t = tongue(l), hi = greet(l), me = `${dz ? 'معاك' : 'معك'} ${myName(name)} من وكالة بسمة رايز`;
  const seen = x => (num(l.ads) > 0 ? x : ''); // never say we saw an ad unless we did
  return human([
    { dz: `${hi} ${me}\n${seen('شفت إعلانكم و')}كتبتلكم من قبل ويمكن ما شفتوش الرسالة\n${question(l)}`, gulf: `${hi} ${me}\n${seen('شفت إعلانكم و')}كتبت لكم من قبل ويمكن ما شفتوا الرسالة\n${question(l)}`, jo: `${hi} ${me}\n${seen('شفت إعلانكم و')}كتبتلكم من قبل ويمكن ما شفتوا الرسالة\n${question(l)}` },
    { dz: `${hi} ${me}\nعندي سؤال قصير على إعلانات العيادة\nراني نهدر مع الاستقبال ولا مع الدكتور؟`, gulf: `${hi} ${me}\nعندي سؤال قصير عن إعلانات العيادة\nأكلم الاستقبال ولا الدكتور؟`, jo: `${hi} ${me}\nعندي سؤال قصير عن إعلانات العيادة\nبحكي مع الاستقبال ولا مع الدكتور؟` },
    { dz: `${hi} ${me}\nهاذي آخر رسالة مني باش ما نثقلش عليكم\nنرجعلكم الشهر الجاي ولا الموضوع ما يهمكمش؟`, gulf: `${hi} ${me}\nهذي آخر رسالة مني عشان ما أثقل عليكم\nأرجع لكم الشهر الجاي ولا الموضوع ما يهمكم؟`, jo: `${hi} ${me}\nهاي آخر رسالة مني عشان ما أثقل عليكم\nبرجعلكم الشهر الجاي ولا الموضوع ما بهمكم؟` },
  ][n][t]);
}
// To a clinic that already answered us once and went quiet, asked for later, has a call today, or got our offer.
function buildNudge(l) {
  const dz = isDZ(l), at = String(l.callAt || '').match(/(\d{1,2}:\d{2})/), h = at ? (dz ? ` على ${at[1]}` : ` الساعة ${at[1]}`) : '';
  if (isJO(l)) return human(l.stage === CALL ? `مرحبا بنأكد موعدنا اليوم${h}؟` : l.stage === OFFER ? 'مرحبا شفتوا العرض اللي بعتلكم ياه؟\nإذا في إشي مش واضح بنحكي فيه 10 دقايق'
    : l.later && num(l.nudge) === 0 ? 'مرحبا حكيتولي أرجعلكم بعدين وهيني رجعت\nلسا بهمكم تزيدوا الحجوزات؟' : num(l.nudge) >= 1 ? 'مرحبا ما بدي أثقل عليكم\nنسكر الموضوع ولا بنعمل مكالمة 10 دقايق هالأسبوع؟'
    : 'مرحبا حبيت نكمل حكينا\nبشرحلكم الفكرة بمكالمة 10 دقايق وبدون التزام\nبكرا ولا بعد بكرا شو بناسبكم؟');
  if (l.stage === CALL) return human(dz ? `السلام عليكم نأكدو موعدنا اليوم${h}؟` : `هلا نأكد موعدنا اليوم${h}؟`);
  if (l.stage === OFFER) return human(dz ? 'السلام عليكم شفتو العرض اللي بعثتهولكم؟\nإذا كاين حاجة ماشي واضحة نهدرو عليها 10 دقايق' : 'هلا شفتوا العرض اللي أرسلته لكم؟\nإذا فيه شي مو واضح نتكلم عليه 10 دقايق');
  if (l.later && num(l.nudge) === 0) return human(dz ? 'السلام عليكم قلتولي نرجعلكم من بعد وهاني رجعت\nمازال يهمكم تزيدو الحجوزات؟' : 'هلا قلتوا لي أرجع لكم بعدين وهذاني رجعت\nلسه يهمكم تزيدون الحجوزات؟');
  if (num(l.nudge) >= 1) return human(dz ? 'السلام عليكم ما نحبش نثقل عليكم\nنخليو الموضوع ولا نديرو مكالمة 10 دقايق هاذ السيمانة؟' : 'هلا ما أبي أثقل عليكم\nنسكر الموضوع ولا نسوي مكالمة 10 دقايق هالأسبوع؟');
  const back = recall(tongue(l), talkOf(l).facts);
  if (back) return human(dz ? `السلام عليكم حبيت نكملو هدرتنا\n${back}\nنهدرو عليها في 10 دقايق وبلا التزام\nغدوة ولا بعد غدوة واش يساعدكم؟` : `هلا حبيت نكمل كلامنا\n${back}\nنتكلم عليها 10 دقايق وبدون التزام\nبكرة ولا بعد بكرة وش يناسبكم؟`);
  return human(dz ? 'السلام عليكم حبيت نكملو هدرتنا\nنشرحلكم الفكرة في مكالمة 10 دقايق وبلا التزام\nغدوة ولا بعد غدوة واش يساعدكم؟' : 'هلا حبيت نكمل كلامنا\nأشرح لكم الفكرة بمكالمة 10 دقايق وبدون التزام\nبكرة ولا بعد بكرة وش يناسبكم؟');
}
// What a reply means, from its words alone (free, instant): no | price | num | have | where | who | later | time | yes | ''.
// The order matters: a refusal is looked for first, so that "no" is never read as "yes".
const phr = (...p) => new RegExp('(^| )(' + p.join('|') + ')( |$)');
const said = t => norm(t).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);
const HELLO = /^((و ?عليكم السلام|السلام عليكم|سلام|السلام|ورحمه الله|و ?بركاته|(مرحبا|اهلا|هلا|يا هلا|حياك\S*)( و ?سهلا)?( ب?كم| بك)?|صباح (الخير|النور)|مساء (الخير|النور)|bonjour|bonsoir|salam|hello|hi)( |$))+/;
// "stop writing to me": never softened, whatever comes with it
const STOP = [/(^| )لا (عاد |تعاود\S* )?ت(رسل|راسل|بعث|زعج|كلم|تصل)/, /(^| )ما ?ت(رسل|راسل|بعث|زعج|كلم|تصل|قلق)\S*ش( |$)/, /(^| )ما ?تعاود\S* ت(رسل|راسل|بعث|كلم|تصل)/, /(وقف|وقفو|وقفي|حبس|حبسو|حبسي|اوقف|توقف) (ال)?(رسايل|رسال|ارسال|ميساج|مساج|تبعث)/,
  /(احذف|احذفو|امسح|امسحو|نحي|نحيو|شيل|شيلو) (ال)?(رقم|نمر|نيمرو)/, phr('stop', 'spam', 'سبام', 'بلوك', 'ازعاج', 'unsubscribe', 'arretez', 'don t (text|message|write|contact|call|send).*')];
const NOW = phr('حاليا', 'هلا', 'هلق', 'هلكيت', 'الحين', 'هالحين', 'دروك', 'ضروك', 'الان', 'هسه', '(في |ف)?(هاذ |هذا |هاذي |هذي |هال|ال)?(ال)?(وقت|فتره) (الحالي\\S*|الراهن\\S*)', '(ف|في )?(هاذ|هذا|هال) ?(ال)?(وقت|فتره)', 'pour (le moment|l instant)', 'actuellement', 'en ce moment', 'for now', 'right now', 'at the moment');
const NO = [
  phr("(لا|لالا|نو|non|nop|nope)( (لا|لالا|نو|non|خويا|خوي|اخي|اختي|حبيبي|صديقي|شكرا|لك|لكم|مشكور\\S*|صحيت\\S*|يعطيك\\S*|الصحه|العافيه|الله|يسلمك|يحفظك|يبارك|بارك|يخليك|فيك|فيكم|والله|merci|thanks|thank|you|دكتور|استاذ))*").source.replace('(^| )', '^').replace('( |$)', '$'),
  'لا شكرا|non merci|no thank|not interested|(^| )no need|don t need|interess\\S* pas|pas interess|pas besoin|^no$',
  '(^| )(مش|ماش|ماشي|مشي|ماناش|مانيش|مناش|منيش|مارانيش|ماراناش|ماحناش|ما (راناش|رانيش|حناش)|موش|مو|مب|موب|غير|لسنا|لست|ليس) (مهتم|محتاج|حابين|حاب)',
  '(^| )(ما|لا) ?(يهمنا|يهمني|يهمك|تهمنا|تهمني|احتاج|نحتاج|نسحق|نحب|احب|نبي|ابي|نبغي|ابغي|ابغا|نريد|اريد|نرغب|ارغب)',
  '(^| )(ما ?)?(بدنا|بدي)ش( |$)|(^| )(ما|مش) (بدنا|بدي|بهمنا|بهمني|بيهمنا|بيهمني|بنحتاج|بحتاج)( |$)',
  '(^| )م ?(نحتاج|نسحق|نحب|نبغي|يهم|تهم)\\S*ش( |$)',
].map(x => new RegExp(x));
const DAY = '(الاحد|لحد|الاثنين|الاتنين|لثنين|الثلاثاء|الثلاثا|التلاتا|الاربعاء|الاربعا|لاربعا|الخميس|لخميس|الجمعه|السبت|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const PART = '(ص|م|صباحا|مساء|الصباح|العشيه|العصر|المغرب|الظهر|العشاء|بالليل|h|am|pm)';
const MEANING = [
  // the answers our own questions bring: "they only ask the price", "it got here", "we are happy with it"
  ['asks', /(^| )(غير |بس |كثير |بزاف |اكثرهم |اغلبهم )?(يسقسو|يسقسيو|يسقسي|يسالو|يسالون|يستفسرو|يستفسرون)( |$)|(السعر|السومه) (برك|بس|فقط)|(^| )(ils |elles |les gens )?demandent( |$)|(que|seulement|juste) (le |les )?prix/],
  ['price', /شحال|(^| )ب?قداه( |$)|قداش|قديش|سعر|اسعار|تسعير|الثمن|السومه|تكلف|باقات|الباقه|مجان|(^| )بكم( |$)|(^| )كم( |$)(?!(يوم|ايام|ساعه|دقيق|اسبوع|شهر|مده|وقت))|(^| )(prix|tarifs?|combien|devis|cost|prices?|pricing|fees)( |$)|how much/],
  ['num', /(جبت|لقيت|اخذت|خذيت|حصلت|وصلت|عطا|اعطا|عرفت)\S*( \S+)? (علي |من )?(ل|لل|ال)?(رقمي|رقمنا|رقم|نمرتي|نمره|نيمرو|نومرو)( |$)|(^| )(ou|comment|qui)( |$).*(numero|contact)|(get|got|find|found) (my|our|this) (number|contact)/],
  ['have', /(عندنا|عندي|عنا|معانا|معنا|معاي|معايا|لدينا|لدي) (ال)?(فريق|شركه|شركات|واحد|وحده|لي|اللي|من ي\S+|مسوق|وكاله|كوميونيتي|موظف|مختص|شخص|ناس|كل ?ش|كلش|ايجنسي|قسم)|نتعامل\S* مع|متعاقد|متعاملين مع|نخدمو? مع|مكتفي|(^| )(on|nous|j|avons|avec|notre) .*agence|agence deja|(on|nous|j) (a|ai|avons) deja|community manager|already have|we have (a|an|our) /],
  ['where', /(^| )(وين|فين|اين) (ال)?(مقر|مكتب|مكان|موقعكم|عنوان)|(^| )(من )?(وين|فين|اين|منين) (انتم|انتو|انتوا|انت|نتوما|نتا|راكم|راك|حضرتكم|موجودين|متواجدين)( |$)|(^| )(انتم|انتو|انتوا|انت|نتوما|نتا) (من )?(وين|فين|منين)( |$)|من اي (بلد|دوله|مدينه|ولايه|منطقه)|(واش|وش) من (ولايه|بلاد|مدينه)|(^| )(عنوانكم|مقركم|مكتبكم)( |$)|(vous etes|etes vous|tu es) (d )?ou( |$)|where are you|where r u|your (office|location)/],
  ['who', new RegExp(['شكون', '(^| )شو (بتعمل|بتشتغل|بتقدم|شغل|خدمات|طبيعه)',  '(^| )(من|مين|منو|منهو) (انتم|انتو|انتوا|انت|معي|معاي|معايا|معنا|معانا|حضرتك|حضرتكم|يتكلم|المتكلم)( |$)', '(عرفنا|عرفني|عرفونا|عرف) (علي|ب?نفس|بحضرتك)', '(^| )(واش|وش|ايش|اش|شنو|شو|ما|ماذا) (هي |هو )?(خدمات|خدمتكم|تخدم|شغلكم|شغلك|تقدم|تسوو|تبيع|مجالكم|نشاطكم|اسمك)',
    'اعمالكم|اعمال سابقه|سابقه اعمال|سوابق|نماذج', '(عندكم|لديكم|عندك) (عملا|زباين|كليان)', '(من|مين|شكون) (خدمت|اشتغلت|تعاملت|تكون)', '(عندكم|عندك|اعطيني|عطيني|اعطينا|عطينا|ابعثلي|ابعثلنا|ارسل|ارسل لي|ابعث) (ال)?(موقع|صفحتكم|صفحه|حسابكم|انستغرام|انستا)', '(^| )(خدمتو|اشتغلتو|اشتغلتوا|تعاملتو|تعاملتوا) مع', '(^| )(انتم|انتو|انتوا|نتوما) (شركه|وكاله|فريق)', 'qui etes|(vous etes|c est|t es|tu es) qui|vous etes une|who (is|are|r) (this|you|u)|are you (a|an) |portfolio|references?|(vos|des) (clients|realisations)'].join('|'))],
  ['later', new RegExp(['من بعد|بعدين|لاحقا|مشغول|اجازه|عطله|^نشوفو?$', '(^| )(مش|مشي|مو|موب|مب|ماشي|ليس|لسه مو) (هلا|هلق|هلكيت|دروك|ضروك|الحين|هالحين|الان|وقت|الوقت|هاذ الوقت|في (ال)?وقت)', 'الوقت (غير|مو|مش|مب|ماشي|ما هو) ', '(الوقت|الفتره) (الحالي|الراهن)', '(^| )(ما ?|م)(عندي|عندنا|عنديش|عندناش|في|فيه|فيش|كاش|كانش) (ال)?وقت', 'وقت (اخر|ثاني)', '^(لا )?(حاليا|الحين|دروك|ضروك|الان)( لا)?$',
    '(الشهر|الاسبوع|السيمانه|العام|السنه) (الجاي|الجي|القادم|المقبل)', 'بعد (رمضان|العيد|كم يوم|ايام|اسبوع|شهر|سيمانه)', '(^| )(نفكر|افكر|بفكر|نشاور|اشاور|بشاور|نستشير|استشير)', '(^| )(نشوف|اشوف|بشوف)\\S* و ?(ا|ن|ب)?(رد|خبر|رجع|كلم|تصل|تواصل|قول)', '(^| )و?(نرد|ارد|برد|نردو|نرجع|ارجع|برجع|نرجعو)( عليك| عليكم|لك|لكم| لك| لكم)( |$)',
    'plus tard|pas maintenant|pas pour (le moment|l instant)|pas le temps|(^| )later( |$)|not now|busy|let me think|think about|reflechir|en (conge|vacances)|on (leave|vacation|holiday)'].join('|'))],
  ['time', new RegExp(['(^| )(بعد )?(غدوه|غدا|بكره|بكرا|demain|tomorrow)( |$)', '(^| )' + DAY + '( |$)', '(^| )(الساعه|ساعه|علي) \\d{1,2}( |$)', '(^| )\\d{1,2}( \\d\\d)? ?' + PART + '( |$)', '^اليوم( |$)|(^| )اليوم (علي|الساعه|بعد|في|' + PART.slice(1), '(^| )(متي|وقتاش) (نتكلم|نهدر|نحكي|المكالمه|الموعد|تتصل|تعيط)', '(^| )(اتصل|اتصلو|عيطلي|عيطولي|عيطلنا|عيطولنا|كلمني|كلمنا)( |$)', '(^| )(appelez|appelle)( |$)|(^| )call (me|us)( |$)'].join('|'))],
  ['good', /(^| )(راضي|راضيين|راضين|راضيه|satisfaits?|contents?)( |$)|(مواعيد|جدول|اجند|اجاند|راكم|رانا|حنا|كل ?ش|كلش)\S* (كامل )?(معمر|مليان|فل|full)|(agenda|planning) .*(plein|complet|rempli)|^(الحمد لله|hamdoullah|hamdoulah)$/],
  ['got', /^(نعم |ايه |ايوه |اي |واه |oui )?(وصلت|وصلتنا|وصلتني|وصلنا|وصلاتنا|وصلاتني|توصلنا|توصلت)( (ال)?(رساله|رسالتك|رسالتكم|ميساج|مساج))?( شكرا| merci)?$|^(oui|نعم|ايه) (merci|شكرا)$|bien recu|(^| )(renvoi|renvoie|renvoyer|renvoyez)( |$)|(عاود|عاودلي|اعد|اعيد|رجع) (ابعث|ارسل|ارسال|بعث)/],
  ['yes', new RegExp(['^(نعم|ايه|ايوا|ايوه|ايي|اي|اكيد|طبعا|تفضل\\S*|اتفضل\\S*|احكي|احكيلي|ابعت\\S*|ابعث\\S*|بعثلي|بعثلنا|ارسل\\S*|oui|ok|okay|okey|d accord|yes|yep|yeah|sure|واه|وي|هيه|يس|مهتم\\S*|تمام|اوكي|اوك|موافق\\S*|عادي|ماشي|ياريت|يا ريت|قول\\S*|خبرن\\S*|لا مانع|لا باس|ما عن(دي|دنا) مانع|pourquoi pas|why not|bien sur|envoye\\S*|send|go ahead|كيف|كيفاش|كيفاه|ما (هي|هو))( |$)',
    'تفاصيل|معلومات اكثر|(^| )(اشرح|وضح|توضح|توضيح|فهمني|فهمنا|فهمونا)', '(^| )(نحب|حاب|نحبو|حابين|نبي|ابي|ابغي|نبغي|ودي|ودنا|اود|نود|حبيت|ارغب) (ا|ن)?(عرف|شوف|ستفسر|فهم)', '(^| )(يهمني|يهمنا|مهتم|مهتمين|مهتمه)( |$)', '(^| )(واش|وش|ايش|شنو|ما) (هي|هو|هيا)( |$)', 'كيف الطريقه|(وين|وش|واش|ايش|شنو) (هو |هي )?(ال)?(خلل|مشكل|غلط|ملاحظ|فكره|فايده|حل)|(وش|واش|ايش|شنو) (راك )?تقصد|(^| )ما ?فهمت|(^| )(وريني|وروني|ورينا|ورونا)( |$)|^\\S+( \\S+)? (نعم|ايه|تفضل)$', '(details|pour quoi|c est quoi|expliquez|explique moi|tell me more|more info|what is it)'].join('|'))],
];
// What our last message asked (l.said) changes what a short answer means: a bare "no" to "are you taking new patients?" is not a refusal.
const CALL_RE = /(20 دقيقه|10 دقايق|[12]0 minutes)/;
const ASKS = [
  ['boss', /(مع شكون نقدر نهدر|مع مين اقدر اتكلم|مع مين بقدر احكي) .*(اعلانات|تسويق)|qui s occupe de la publicite/],
  ['ten', /من كل 10 |^.*sur 10 personnes/], ['want', /مرتاحين (هكا|كذا|هيك)|ca vous convient comme ca/],
  ['whom', /الاستقبال ولا (مع )?(ال)?دكتور/], ['pass', /رساله قصيره للدكتور|petit message pour le docteur/], ['last', /الشهر الجاي ولا/],
  ['phone', /رقم (نعيطلك|بتصل)|هالرقم ولا|quel numero/], ['hour', /ساعه (نعيطلك|بتناسبك|تناسبك)|quelle heure/], ['why', /(الموضوع ما ي?ب?همك|c est le sujet)/], ['soft', /(بلا|بدون) مكالمه|sans appel/],
  ['count', /(^| )(شحال|كم) (من )?مريض|combien de (nouveaux )?patients/], ['care', /(علاج|خدمه) .*(واش|وش|شو) (يكون|تكون|بتكون)|un soin .*lequel/], ['slots', /(مواعيد|اوقات) (فارغ|فاضي)|creneaux vides/],
  ['result', /حجزو\S* ولا .*السعر|prennent rendez/], ['from', /من ناس (يعرف|بتعرف)/], ['sample', /مثال مكتوب/], ['open', /مرضي جد(د|اد)\S* .*(الجدول|جدولكم|معمرين)|مرضي جد(د|اد) (هال|هاذ)|nouveaux patients en ce moment/], ['call', CALL_RE],
];
const askOf = t => (ASKS.find(([, re]) => re.test(t)) || [''])[0];
const PRICE_Q = /شحال|قداش|قداه|قديش|(^| )(ب?كم|combien|tarifs?|devis|how much)( |$)/;
const FULL = /(^| )(معمرين|معمر|تعمر|مليان|فل|full|complet|plein|ممتلي|راضيين)( |$)/;
const FROM = /(^| )(ب|في ?|ف|من ?)?(ال|ل)?(معارف|انترنت|نت|انستا\S*|انستغرام|فيسبوك|الفيس|فيس|قوقل|جوجل|تيك ?توك|زوج|الزوج|الاثنين|التنين|كلهم|بزوج|internet|instagram|facebook|bouche)( |$)|يعرفونا|بعرفونا|بتعرفنا/;
const MIXED = /(خصك|خاصك|تحب|تحبي|حاب|حابه|تبي|تبغى|بدك|محتاج|محتاجه) (ديري? |تاخذ |تحجز |تحجزي )?(موعد|معاد|رنديفو)|(^| )(اختي|عيطيلي|تفضلي|المكان|العنوان|موقعنا)( |$)|(واش|وش|شو|ايش|شنو) (عندك|تحب|تبي|تبغى|بدك|هي استفسار|استفسار)|استفسار|كيف (اقدر|بقدر|نقدر) (اخدمك|اساعدك|نساعدك|نخدمك)|(^| )تفضل( |$)|appointment|rendez vous pour|how can we help|comment (puis je|peut on) vous aider/;
// "3", "8 من 200", "زوج برك", "30%": how many of those who write really come. null when no number is said.
const COUNT = [['ولا واحد', 0], ['والو', 0], ['نصهم', 5], ['نصف', 5], ['النص', 5], ['واحد', 1], ['زوج', 2], ['اثنين', 2], ['ثلاثه', 3], ['ثلاث', 3], ['تلاته', 3], ['اربعه', 4], ['خمسه', 5], ['سته', 6], ['سبعه', 7], ['ثمانيه', 8], ['تسعه', 9]];
function rateOf(t) {
  const s = said(t), d = (s.match(/\d+/g) || []).map(Number), w = COUNT.find(([x]) => phr(x).test(s));
  if (/%|بالميه|في الميه|بالمئه/.test(String(t)) && d.length) return d[0] <= 100 ? { n: d[0], of: 100 } : null;
  if (d.length === 1 && d[0] <= 10 && !(w && d[0] === 10)) return { n: d[0], of: 10 };
  if (d.length === 1 && w) return { n: Math.min(w[1], d[0]), of: Math.max(w[1], d[0]) };
  if (d.length === 2) { const n = Math.min(...d), of = Math.max(...d); return of >= 10 && n !== of ? { n, of } : { n, of: 10 }; }
  return !d.length && w ? { n: w[1], of: 10 } : null;
}
// "we do not advertise": then we ask about those who write to their page
const NOADS = /(ما ?(ن?عندنا\S*|عنا\S*|عندناش|عناش|نديرو\S*|ندير\S*|نسوي|بنعمل|نعمل|نستعمل\S*|نخدمو\S*)|معندنا\S*|بلا|بدون|وقفنا|حبسنا|حابسين|موقفين) .{0,12}(اعلان|ممول|سبونسور|sponsor|pub)|pas de pub/;
const guessReply = (t, l) => {
  const s = said(t).replace(HELLO, '').trim(), last = said(l && l.said), k = plainReply(t);
  if (!s && !k && String(t || '').trim() && ['whom', 'open'].includes(askOf(last))) return 'doc'; // only a greeting back
  if (s && !last && !k && /(مواعيد|بلايص|اوقات) (فارغ|فاضي)/.test(s)) return 'empty'; // they wrote first (a comment, a form)
  if (!s || !last || STOP.some(re => re.test(s))) return k;
  // "the message arrived, good luck": they answered, but not our question
  if (/وصل/.test(s) && /توفيق|شكر|بارك|موفق/.test(s) && !STOP.some(re => re.test(s)) && k !== 'no') return 'got';
  // they take us for a patient, or ask what we want: say who we are first, one thing at a time
  if ((askOf(last) === 'open' || (askOf(last) === 'whom' && !/^(نعم |ايه |اه )?تفضل(و|ي)?$|استقبال|سكرتير|موظف|مساعد|دكتور|طبيب|reception|secretair|docteur/.test(s))) && !['no', 'later', 'price', 'num', 'who', 'where'].includes(k) && MIXED.test(s)) return 'mix';
  if (askOf(last) === 'boss' && NOADS.test(s)) return 'noads';
  if (askOf(last) === 'boss' && !['no', 'later', 'price', 'num', 'who', 'where', 'have', 'got'].includes(k)) {
    if ((s.replace(/[ +.-]/g, '').match(/\d{8,}/) || [])[0]) return 'other';
    if (/رساله/.test(s) && /خلي|اترك|ابعث|ارسل|ابعت/.test(s)) return 'pass';
    if (FULL.test(s)) return 'good';
    if (/(^| )(استفسار\S*|سؤالك\S*|اسئلتك\S*)( |$)/.test(s)) return 'mix';
    if (/^(نعم |ايه |اه |اهلا )?(تفضل\S*|معاي\S*|معي|انا\b|انا .*|معاك (ال)?(دكتور|طبيب|مدير|مسؤول).*|معك (ال)?(دكتور|طبيب|مدير|مسؤول).*)/.test(s)) return 'doc';
    if (/(^| )(علاش|علاه|ليش|لماذا|وعلاش|واش تحوس\S*|واش تحب\S*|وش تبي|وش تبغى|شو بدك|وش الموضوع|بخصوص|شو الموضوع|واش الموضوع|pourquoi|c est pour quoi)( |$)/.test(s) || MIXED.test(s)) return 'mix';
    if (/استقبال|سكرتير|موظف|reception|secretair|دكتور|طبيب|مدير|اداره|مسؤول|مسوق|تسويق|docteur|direct/.test(s)) return 'desk';
    if (!k || k === 'yes') return 'doc';
    return k;
  }
  const ask = askOf(last), w = whenOf(t), hard = ['num', 'where', 'who', 'have'].includes(k), price = k === 'price' && PRICE_Q.test(s), full = FULL.test(s);
  if (ask !== 'open' && (hard || price)) return k;
  if (['phone', 'hour', 'call'].includes(ask)) {
    if ((s.replace(/[ +.-]/g, '').match(/\d{8,}/) || [])[0]) return 'phone';
    if (ask === 'hour' && w.time) return 'time';
    return (ask === 'phone' && !['no', 'later', 'time'].includes(k) && /نفس|هالرقم|هذا الرقم|على الواتس|meme/.test(s)) ? 'phone' : k === 'yes' || (!k && /(^| )(يساعدني|يناسبني|بناسبني|مناسب|مليح|تمام|ca me va|parfait)( |$)/.test(s)) ? (ask === 'call' ? 'when' : ask === 'hour' ? 'when' : 'phone') : k;
  }
  if (ask === 'last') return k === 'no' && !/شهر|رجع/.test(s) ? 'no' : k === 'no' && /ما ?\S*(همن|ترجع)/.test(s) ? 'no' : ['yes', 'later', 'time', 'no'].includes(k) || /شهر|رجع|mois/.test(s) ? 'month' : k;
  if (ask === 'whom') return /استقبال|سكرتير|موظف|مساعد|reception|secretair|assistant/.test(s) ? 'desk' : k === 'no' && !NO[0].test(s) ? 'no' : ['', 'yes', 'no'].includes(k) || /دكتور|طبيب|docteur|(^| )dr( |$)/.test(s) ? 'doc' : k;
  if (ask === 'pass') return (s.replace(/[ +.-]/g, '').match(/\d{8,}/) || [])[0] ? 'other' : k === 'yes' || /رساله|خلي|اترك|مرحبا/.test(s) ? 'pass' : k;
  if (ask === 'why') return /(^| )(ال)?(موضوع|sujet)( |$)|ما ?(ب|ي)?همن/.test(s) ? 'no' : k !== 'no' && /وقت|مشغول|زحم|ضغط|temps|timing|moment/.test(s) ? 'timing' : k;
  if (ask === 'soft') return k === 'yes' ? 'written' : k;
  if (ask === 'count') return /\d/.test(s) ? 'count' : k;
  if (ask === 'care') return k === 'no' || k === 'later' || k === 'time' ? k : careIn(s) || !k ? 'care' : k;
  if (ask === 'slots') return full || (k === 'no' && NO[0].test(s)) ? 'good' : k === 'yes' || /فارغ|فاضي|تبق|بضل|يبق|بلايص|ساعات|احيانا|شوي|(^| )(كاين|فيه|في|il (en )?reste|vides?)( |$)/.test(s) ? 'empty' : k;
  if (['result', 'ten', 'want'].includes(ask) && k !== 'no') {
    if (w.day && (w.time || k === 'time')) return 'time';
    if (full || /(^| )(مواعيد|جدول|agenda)\S* .*(معمر|مليان)/.test(s)) return 'good';
    if (/فارغ|فاضي|بلايص|creneaux (vides|libres)/.test(s)) return 'empty';
    if (ask === 'result' && (s.match(/\d+/g) || []).length === 2 && rateOf(s)) return 'ten';
  }
  if (ask === 'ten') { const x = rateOf(s); return k === 'later' || (k === 'no' && STOP.some(re => re.test(s))) || (k === 'no' && /ما ?\S*(همن|هتم)|شكرا|مهتم/.test(s)) ? k : (x && x.n / x.of >= 0.7) || (!x && /(^| )(كلهم|كامل|الكل|اغلبهم|معظمهم|tous|la plupart)( |$)/.test(s)) ? 'good' : 'ten'; }
  if (ask === 'want') return /مرتاح|راضي|كافي|يكفي|ca va|satisf/.test(s) || (k === 'no' && NO[0].test(s) && !/شكر|merci|thank/.test(s)) ? 'good' : k === 'yes' || (!['no', 'later', 'time'].includes(k) && /فيد|يهم|نحب|نبي|نبغ|بدنا|اكيد|طبعا|ياريت|يا ريت|بزاف|كثير|احسن|افضل|utile|interess|bien sur/.test(s)) ? 'go' : k;
  if (ask === 'result' && (!k || k === 'yes') && /كاين|شوي|زوج|اثنين|التنين|مرات|احيان|نص|بعض|فيه|(^| )(في|les deux|parfois|certains)( |$)/.test(s)) return 'asks';
  if (ask === 'result') return /سعر|سومه|يروحو|بروحو|يسقس|يسال|بسال|prix/.test(s) ? 'asks' : /حجز/.test(s) ? (/ما ?\S*حجز/.test(s) ? 'asks' : 'good') : k === 'yes' ? 'asks' : k;
  if (ask === 'from') return k === 'no' || !FROM.test(s) ? k : 'from';
  if (ask === 'sample') return k === 'yes' ? 'sample' : k;
  if (ask !== 'open') return k;
  if (k === 'no' && NO[0].test(s) && !/شكر|merci|thank/.test(s)) return 'later';
  if (/(^| )(معمرين|معمر|مليان|فل|full|complet|ممتلي)( |$)|ما ?(نستقبل|بنستقبل)/.test(s)) return 'good';
  if (!k && /نستقبل|بنستقبل|مرحبا بي|اهلا|حياك|تنور|عندنا (بلاص|مكان|مجال|مواعيد)|(^| )(كاين|فيه|في|متوفر|احجز|موعد|واش عندك|شو عندك|bienvenue)( |$)/.test(s)) return 'yes';
  return k;
};
const plainReply = t => {
  const s = said(t).replace(HELLO, '').trim();
  if (!s) return /👍|👌|✅/u.test(String(t || '')) ? 'yes' : '';
  if (STOP.some(re => re.test(s))) return 'no';
  if (NO.some(re => re.test(s))) return NOW.test(s) ? 'later' : 'no'; // "we don't need it now" is not a "no" yet
  const k = (MEANING.find(([, re]) => re.test(s)) || [''])[0];
  return k === 'time' && /مغلق|مسكر|مبلع|ferme|closed/.test(s) ? '' : k;
};
// The day and hour they propose ("غدوة على 10"), to fill the appointment form: { day, time }, each '' when not said.
const WEEK = [['الاحد', 'لحد', 'dimanche', 'sunday'], ['الاثنين', 'الاتنين', 'لثنين', 'lundi', 'monday'], ['الثلاثاء', 'الثلاثا', 'التلاتا', 'mardi', 'tuesday'], ['الاربعاء', 'الاربعا', 'لاربعا', 'mercredi', 'wednesday'], ['الخميس', 'لخميس', 'jeudi', 'thursday'], ['الجمعه', 'vendredi', 'friday'], ['السبت', 'samedi', 'saturday']];
function whenOf(text, t = today()) {
  const s = said(text), has = (...p) => phr(...p).test(s), dow = new Date(t + 'T12:00:00Z').getUTCDay(), i = WEEK.findIndex(w => has(...w));
  const day = has('بعد (غدوه|غدا|بكره|بكرا)', 'apres demain') ? addDays(t, 2) : has('غدوه', 'غدا', 'بكره', 'بكرا', 'demain', 'tomorrow') ? addDays(t, 1) : has('اليوم') ? t : i >= 0 ? addDays(t, ((i - dow + 7) % 7) || 7) : '';
  const m = s.match(new RegExp('(?:^| )(?:الساعه |ساعه |علي |a |at |@)?(\\d{1,2})(?! ?(?:دقيق|دقايق|min|يوم|ايام|مريض|عياد))(?: ?h ?| )?(\\d\\d)?(?: |h|am|pm|ص|م|$)')), h0 = m ? Number(m[1]) : NaN;
  if (!m || h0 > 23 || (h0 === 0 && !m[2])) return { day, time: '' };
  const morning = has('ص', 'صباحا', 'الصباح', 'am') || /\d ?am( |$)/.test(s), night = has('م', 'مساء', 'العشيه', 'العصر', 'المغرب', 'العشاء', 'بالليل') || /\d ?pm( |$)/.test(s);
  const h = h0 < 12 && !morning && (night || h0 < 8) ? h0 + 12 : h0; // "at 4" is never 4 in the morning
  return { day, time: String(h).padStart(2, '0') + ':' + (m[2] && Number(m[2]) < 60 ? m[2] : '00') };
}
// Appointments are kept in the clinic's own time (it is what we write to them). The owner also needs the hour on their own clock:
// 16:00 in Riyadh is 14:00 in Algiers. tz = minutes ahead of UTC on the owner's side.
const CLOCK = { DZ: 60, JO: 180, SA: 180, KW: 180, QA: 180, BH: 180, AE: 240, OM: 240 };
const clockOf = l => CLOCK[countryOf(l)] ?? (isDZ(l) ? 60 : 180);
const hourOf = l => (String((l && l.callAt) || '').match(/\d{2}:\d{2}/) || [''])[0];
function ownHour(l, hm = hourOf(l), tz = -new Date().getTimezoneOffset()) {
  const m = /^(\d{2}):(\d{2})$/.exec(hm || ''), there = CLOCK[countryOf(l)];
  if (!m || there === undefined) return hm || '';
  const x = (((Number(m[1]) * 60 + Number(m[2]) + tz - there) % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
}
// WhatsApp Business "we'll get back to you" answers are sent by the phone, not by a person: they must not stop the follow-ups.
const AUTO = /سنرد|سوف نرد|سيتم الرد|سنتواصل|سنقوم بالرد|نرد علي\S* (في )?اقرب|(في )?اقرب (وقت|فرصه)|خارج (اوقات|ساعات)|رد (الي|تلقائي)|nous vous (repondrons|contacterons|recontacterons)|on vous repond|plus brefs delais|des que possible|(reponse|message) automatique|we will (reply|respond|get back)|we ll (reply|respond|get back)|as soon as possible|automatic (reply|message)/;
// the welcome text of WhatsApp Business and "press 1" menus: nobody has read us yet
const WELCOME = /(شكرا|نشكر\S*|اهلا|مرحبا) .{0,25}(لتواصل|تواصلك|لاتصال|لمراسل|لاختيار)\S* .{0,12}(مع|ب|عياد|مركز|نا)|(thank you|thanks) for (contacting|reaching|messaging|getting in touch)|merci (de nous avoir contacte|de votre message|d avoir contacte)|bienvenue (chez|au|a la) .{3,60}comment pouvons nous/;
const MENU = /(اضغط|اختر|اختار|ارسل|اكتب|press|reply|type|tapez|choisissez)\S* .{0,25}(الرقم|رقم|[1١]|number|option|خيار|القائمه|numero)/;
const PERSON = /مهتم|يهمن|نحتاج|عندنا|لدينا|لكن|بس |ولكن|للاسف|السعر|not interested|we have|but |mais |interesse/;
const isAutoReply = t => { const s = norm(t); if (s && ((WELCOME.test(s) && !PERSON.test(s) && !['no', 'later', 'have', 'num'].includes(guessReply(t))) || (MENU.test(s) && /2|٢|رقم|number|numero/.test(s) && s.length > 40))) return true; return !!s && AUTO.test(s) && !/[?؟]\s*$/.test(String(t).trim()) && (s.length > 90 || !['no', 'price'].includes(guessReply(t))); };

// "Thank you", "ok", a thumbs up: nothing left to answer after we already closed politely.
const isThanks = t => /^(شكرا( لك| لكم| جزيلا)?|مشكور(ين)?|العفو|عفوا|(الله )?يبارك فيك(م)?|بارك الله فيك(م)?|(الله )?يعطيك(م)? (العافيه|الصحه)|صحيتو?|تسلم(ون|و)?|الله يسلمك(م)?|(ربي|الله) يحفظك(م)?|بالتوفيق|ربي يوفقك(م)?|تمام|حسنا|اوكي|merci( beaucoup)?|de rien|bon courage|bonne journee|thanks|thank you|ok(ay)?)?$/.test(norm(t));

// What they said, for the owner's screen: always in the owner's words, whatever the clinic's dialect.
const SAID = { noads: 'إذا قالو ما نديروش إعلانات', from: 'إذا قالو منين يجيوهم المرضى', sample: 'إذا حبو المثال المكتوب', asks: 'إذا قالو يسقسيو على السعر ويروحو', ten: 'إذا قالو شحال يجيو من كل 10', good: 'إذا قالو راضيين ولا معمرين', got: 'إذا قالو وصلت ولا عاود ابعث', yes: 'إذا قالو إيه ولا ابعث', price: 'إذا سقساو على السعر', later: 'إذا ماشي وقتها', who: 'إذا سقساو شكون نتوما', have: 'إذا عندهم اللي يخدملهم', no: 'إذا قالو لا', time: 'إذا عطاوك وقت للمكالمة', num: 'إذا سقساو منين جبت رقمهم', where: 'إذا سقساو وين راكم' };
// Ready answers for the usual replies, for when the AI hasn't written one. One question at a time, up to a ten-minute phone call; never a price
// or a sale in the chat, with no pressure. "Clients" says the truth: we are new.
const FR_WORDS = /(^| )(je|vous|nous|on|le|la|les|est|oui|non|merci|bonjour|bonsoir|svp|pour|quel|quels|combien|avez|avons|deja|msg|message|renvoie|pas|qui|agence|prix|tarifs?)( |$)/;
const inFrench = t => !/[\u0621-\u064A]/.test(String(t || '')) && FR_WORDS.test(said(t));
/* ---------- the whole conversation, read by rules: no AI, nothing to pay ---------- */
// lead.chat = [['u' us | 't' them, text, day]…]. Older clinics have none: what is known of theirs comes from the notes and the last two messages.
const same = (a, b) => String(a).trim().slice(0, 250) === String(b).trim().slice(0, 250);
function chatOf(l) {
  const raw = parseJSON(l.chat), c = (Array.isArray(raw) ? raw : []).filter(x => Array.isArray(x) && x[1]).map(([w, t, d]) => ({ me: w === 'u', text: String(t), day: d || '' }));
  const mine = String(l.said || '').trim(), theirs = String(l.replyText || '').trim(), last = me => [...c].reverse().find(x => x.me === me);
  if (!c.length) for (const n of String(l.notes || '').split('\n')) { const m = /^(\d{4}-\d\d-\d\d): رد: (.+)$/.exec(n); if (m && !same(m[2], theirs.split('\n')[0].slice(0, 300))) c.push({ me: false, text: m[2], day: m[1] }); }
  const tail = [];
  if (mine && !(last(true) && same(last(true).text, mine))) tail.push({ me: true, text: mine, day: '' });
  if (theirs && !(last(false) && same(last(false).text, theirs))) tail.push({ me: false, text: theirs, day: String(l.replyAt || '').slice(0, 10) });
  return [...c, ...(l.answered === '1' ? tail.reverse() : tail)];
}
function packChat(list) {
  const c = list.slice(-40).map(x => [x.me ? 'u' : 't', x.text.slice(0, 900), x.day]);
  while (c.length > 2 && JSON.stringify(c).length > 8500) c.shift();
  return JSON.stringify(c);
}
const addChat = (l, me, text, day) => { const c = chatOf(l), z = c[c.length - 1]; return packChat(z && z.me === me && same(z.text, text) ? c : [...c, { me, text: String(text).trim(), day }]); };
// Several WhatsApp messages copied together ("[27/12, 10:05] Name: text"): the whole talk in one paste. null when it is a plain message.
function threadOf(text, l) {
  const rows = []; let hits = 0;
  for (const line of String(text || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').split('\n')) {
    const m = /^\s*(?:\[([^\]\n]*\d[:/.]\d[^\]\n]*)\]|(\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},? [^\n]{0,14}?) -)\s*([^:\n]{1,60}):\s?(.*)$/.exec(line);
    if (m) { hits++; rows.push({ who: m[3].trim(), text: m[4].trim() }); } else if (rows.length) rows[rows.length - 1].text += '\n' + line; else if (line.trim()) return null;
  }
  const names = [...new Set(rows.map(r => r.who))]; if (hits < 2 || names.length > 2) return null;
  const old = chatOf(l), us = names.find(n => rows.some(r => r.who === n && (/من (وكالة )?بسمة رايز/.test(r.text) || old.some(o => o.me && same(o.text, r.text))))) || names.find(n => /بسمة|basma/i.test(n));
  const them = !us && names.find(n => samePhone(l, n) || norm(n) === norm(l.business) || rows.some(r => r.who === n && old.some(o => !o.me && same(o.text, r.text))));
  const isUs = us ? n => n === us : them ? n => n !== them : names.length > 1 ? n => n === names[0] : () => false; // we wrote first
  const list = rows.map(r => ({ me: isUs(r.who), text: r.text.trim(), day: '' })).filter(r => r.text);
  return list.length ? list : null;
}
// What the talk has told us so far, and what the answer should be now.
// key = the answer to give; facts = what they said earlier; calls = how many times a call was already offered.
const STEPPED = ['yes', 'from', 'got', 'mix', 'who', 'where', 'have', 'empty', 'asks', 'ten', 'price'];
function talkOf(l) {
  const list = chatOf(l), facts = {}, times = {}, asked = new Set(); let mine = '', calls = 0, now = [], soft = false; const plan = { day: '', time: '' };
  for (const m of list) {
    if (m.me) {
      const t = said(m.text); mine = m.text; now = []; asked.add(askOf(t));
      if (CALL_RE.test(t)) calls++;
      if (/(بلا|بدون) مكالمه|sans appel/.test(t)) soft = true;
      continue;
    }
    const k = guessReply(m.text, { said: mine }); now.push({ k, text: m.text }); times[k] = (times[k] || 0) + 1;
    if (k === 'time') { const w = whenOf(m.text, m.day || undefined); if (w.day) plan.day = w.day; if (w.time) plan.time = w.time; }
    const c = askOf(said(mine)) === 'care' ? careIn(m.text, isDZ(l)) : '';
    if (c) facts.care = c;
    if (k === 'ten') facts.ten = rateOf(m.text) || {};
    if (k === 'asks' && /سعر|سومه|prix|روحو|ما ?\S*حجز/.test(said(m.text))) facts.asks = 1; if (k === 'have') facts.have = 1; if (k === 'noads') facts.noads = 1; if (k === 'price') facts.price = 1;
    if (k === 'empty') { facts.empty = 1; delete facts.full; } if (k === 'good' && FULL.test(said(m.text))) { facts.full = 1; delete facts.empty; }
    if (k === 'from') facts[/معارف|يعرفونا|بعرفونا|بتعرفنا|bouche/.test(said(m.text)) ? 'friends' : 'net'] = 1;
  }
  const ks = now.map(x => x.k), kind = ks.includes('no') && ks[ks.length - 1] === 'no' ? 'no' : ['phone', 'time', 'price', 'num', 'who'].find(k => ks.includes(k)) || [...ks].reverse().find(Boolean) || '';
  const before = kind ? (times[kind] || 0) - ks.filter(k => k === kind).length : 0; // already said, and already answered
  let key = kind;
  if (kind === 'price' && before) key = before > 1 ? 'soft' : 'price2';
  else if (['good', 'have'].includes(kind) && before) key = 'soft';
  else if (kind === 'later' && before) key = 'timing';
  const next = calls ? 'call' : !asked.has('result') && !facts.asks ? 'two' : !asked.has('ten') && !facts.ten ? 'ten' : !asked.has('want') ? 'want' : 'call';
  if (key === 'yes' && next === 'call') key = 'go';
  if (calls >= 2 && [...STEPPED, 'go', 'care', 'count'].includes(key)) key = 'soft'; // asked twice already: no third time
  if (key === 'soft' && soft) key = 'rest';
  const was = {}; if (facts.care && key !== 'care') was.care = facts.care;
  for (const k of ['asks', 'empty', 'have', 'friends']) if (facts[k] && kind !== k && !(k === 'friends' && kind === 'from') && !(k === 'have' && kind === 'good')) was[k] = 1;
  return { list, facts, was, calls, kind, key, plan, next, opened: asked.has('open') || asked.has('boss') };
}
// One thing they told us earlier, put back in front of a call offer: they see we listened.
const RECALL = {
  dz: { care: c => `قلتولي تحبو مرضى كثر على ${c}`, asks: () => 'قلتولي بلي الناس تسقسي على السعر وما تحجزش', empty: () => 'قلتولي بلي تبقى عندكم مواعيد فارغة', have: () => 'قلتولي عندكم اللي متكفل ونحترم هذا', friends: () => 'قلتولي بلي المرضى يجيوكم بالمعارف' },
  gulf: { care: c => `قلتوا لي تبون مرضى أكثر على ${c}`, asks: () => 'قلتوا لي إن الناس تسأل عن السعر وما تحجز', empty: () => 'قلتوا لي تبقى عندكم مواعيد فاضية', have: () => 'قلتوا لي عندكم اللي ماسكها وأحترم هالشي', friends: () => 'قلتوا لي إن المرضى يجونكم عن طريق المعارف' },
  jo: { care: c => `حكيتولي بدكم مرضى أكثر على ${c}`, asks: () => 'حكيتولي إنه الناس بتسأل عن السعر وما بتحجز', empty: () => 'حكيتولي بضل عندكم مواعيد فاضية', have: () => 'حكيتولي عندكم حدا ماسكها وبحترم هالإشي', friends: () => 'حكيتولي إنه المرضى بيجوكم عن طريق المعارف' },
  fr: { care: () => '', asks: () => 'Vous m\'avez dit que les gens demandent le prix sans réserver', empty: () => 'Vous m\'avez dit qu\'il reste des créneaux vides', have: () => 'Vous m\'avez dit que quelqu\'un s\'en occupe et je le respecte', friends: () => 'Vous m\'avez dit que vos patients viennent par le bouche à oreille' },
};
const recall = (t, was) => { const k = ['care', 'asks', 'empty', 'have', 'friends'].find(x => was[x]); return k ? RECALL[t][k](was[k]) : ''; };
/* ---------- the script: SPIN (Neil Rackham), five steps, always in this order ---------- */
// 1 situation: who I am, where I saw them, why I write, and who handles the ads. 2 problem: do those who write from the ads book? 3 implication: how many of ten come?
// 4 need: would more of them help you? 5 a ten-minute phone call. Whatever they answer, we acknowledge it in one line, then ask the next
// question of the script. two, ten, want, call = the questions; say = the acknowledgement for each kind of answer.
// the Ad Library puts Facebook, Instagram and Messenger ads together and does not tell us which one: never name a platform
const LIB = { dz: 'اسمحلي الإعلان شفتو في مكتبة إعلانات ميتا اللي فيها فيسبوك وإنستغرام\n', gulf: 'العذر منك الإعلان شفته في مكتبة إعلانات ميتا اللي فيها فيسبوك وإنستغرام\n', jo: 'حقك علي الإعلان شفته بمكتبة إعلانات ميتا اللي فيها فيسبوك وإنستغرام\n', fr: 'Pardon j\'ai vu la publicité dans la bibliothèque publicitaire de Meta qui regroupe Facebook et Instagram\n' };
const WHY = { dz: 'شفت إعلانكم وعليه كتبتلكم\n', gulf: 'شفت إعلانكم وعشانه راسلتكم\n', jo: 'شفت إعلانكم وعشانه بعتلكم\n', fr: 'J\'ai vu votre publicité et c\'est pour cela que je vous écris\n' };
const STEPS = [['open', 'التعارف', 'يعرفو شكون أنت ومنين شفتهم، وتوصل للي يقرر'], ['two', 'المشكل', 'يقولو بلسانهم واش يصرا مع اللي يكتبولهم من الإعلانات'], ['ten', 'الأثر', 'يحسبو وحدهم شحال راهم يخسرو'], ['want', 'الحل', 'يقولو هوما بلي يحبو يتبدل هذا'], ['call', 'المكالمة', 'موعد مكالمة 10 دقايق في التيليفون']];
const SCRIPT = {
  dz: {
    from: ads => ads ? 'من الإعلانات' : 'من صفحتكم',
    two: f => `اللي يكتبولكم ${f} يحجزو ولا بزاف يسقسيو على السعر ويروحو؟`,
    ten: f => `من كل 10 يكتبولكم ${f} شحال يجيو للعيادة؟`,
    want: f => `لوكان يزيد عدد اللي يحجزو ${f} يفيدكم هذا ولا راكم مرتاحين هكا؟`,
    call: () => 'نوريكم كيفاش نزيدو الحجوزات في مكالمة 10 دقايق في التيليفون وبلا التزام\nغدوة ولا بعد غدوة واش يساعدكم؟',
    say: ({ n, q, at, ten, why = '', lib = '' }) => ({
      yes: `مليح صحيت على الرد\n${n}`,
      mix: `معاكم عبد المعز من وكالة بسمة رايز ماشي مريض\n${why}نعاونو عيادات الأسنان باش الناس اللي تكتب من الإعلانات تحجز وتجي\n${n}`,
      from: `فهمتك صحيت على الرد\n${n}`,
      noads: `${lib || 'مفهوم صحيت على الصراحة\n'}${n}`,
      got: `صحيت على الرد\n${q}`,
      empty: `مفهوم يعني كاين بلاصة\n${n}`,
      asks: `فهمتك\n${n}`,
      ten: `فهمتك${ten.of ? ` يعني ${ten.n} من ${ten.of}` : ''}\n${n}`,
      good: 'مليح ربي يزيد\nوإذا كاين علاج تحبو يجيكم عليه مرضى كثر واش يكون؟',
      price: `السعر على حساب واش تحتاج عيادتكم وما نحبش نعطيك رقم غالط\nباش نعرف\n${n}`,
      later: 'مفهوم ماشي مشكل ونحترم وقتك\nبرك باش ما نرجعلكش في وقت غالط الموضوع ما يهمكش ولا غير الوقت ماشي مناسب؟',
      who: `معاك عبد المعز من وكالة بسمة رايز\n${why}نعاونو عيادات الأسنان في الإعلانات ومازلنا في البداية ونخدمو مع عدد قليل\n${n}`,
      have: `مليح بلي عندكم اللي متكفل بيها\n${n}`,
      time: at.time ? 'صحيت نأكدو الموعد\nعلى واش من رقم نعيطلك؟' : 'مليح\nعلى واش من ساعة نعيطلك؟',
      num: 'رقم العيادة لقيتو منشور على الأنترنت\nنعاون عيادات الأسنان يجيوهم مرضى جدد من الإعلانات وحبيت نسقسيكم سؤال واحد برك\nوإذا ما تحبش نراسلكم قولي برك ونحبس',
      where: `نخدمو عن بعد في التيليفون والأنترنت\n${n}`,
      sample: 'هاهو المثال\nوعليكم السلام التبييض بالسعر تاعكم ونفحصو الأسنان الأول\nعندنا الثلاثاء على 5 ولا الخميس على 7 واش يساعدك؟\n\nإذا عجبكم نوريكم الباقي في 10 دقايق غدوة ولا بعد غدوة؟',
      no: 'مفهوم وصحيت على الصراحة\nما نزيدش نقلقكم وإذا احتجتو حاجة راني هنا',
    }),
  },
  gulf: {
    from: ads => ads ? 'من الإعلانات' : 'من صفحتكم',
    two: f => `اللي يراسلونكم ${f} يحجزون ولا كثير يسألون عن السعر ويروحون؟`,
    ten: f => `من كل 10 يراسلونكم ${f} كم واحد يجي للعيادة؟`,
    want: f => `لو يزيد عدد اللي يحجزون ${f} يفيدكم هذا ولا مرتاحين كذا؟`,
    call: () => 'أوريكم كيف نزيد الحجوزات بمكالمة 10 دقايق وبدون التزام\nبكرة ولا بعد بكرة وش يناسبكم؟',
    say: ({ n, q, at, ten, why = '', lib = '' }) => ({
      yes: `حلو يعطيك العافية على الرد\n${n}`,
      mix: `معكم عبد المعز من وكالة بسمة رايز ومو مريض\n${why}نساعد عيادات الأسنان عشان اللي يراسلون من الإعلانات يحجزون ويجون\n${n}`,
      from: `واضح يعطيك العافية على الرد\n${n}`,
      noads: `${lib || 'واضح يعطيك العافية\n'}${n}`,
      got: `يعطيك العافية على الرد\n${q}`,
      empty: `مفهوم يعني فيه مكان\n${n}`,
      asks: `واضح\n${n}`,
      ten: `واضح${ten.of ? ` يعني ${ten.n} من ${ten.of}` : ''}\n${n}`,
      good: 'ما شاء الله الله يزيدكم\nوإذا فيه خدمة تبون يجيكم عليها ناس أكثر وش تكون؟',
      price: `السعر حسب وش تحتاج عيادتكم وما أبي أعطيك رقم غلط\nعشان أعرف\n${n}`,
      later: 'مفهوم وأحترم وقتك\nبس عشان ما أرجع لك بوقت غلط الموضوع ما يهمك ولا بس الوقت مو مناسب؟',
      who: `معك عبد المعز من وكالة بسمة رايز\n${why}نساعد عيادات الأسنان في الإعلانات وتونا في البداية ونشتغل مع عدد قليل\n${n}`,
      have: `زين إن عندكم اللي ماسكها\n${n}`,
      time: at.time ? 'ممتاز نأكد الموعد\nأتصل عليك واتساب على هالرقم ولا رقم ثاني؟' : 'ممتاز\nأي ساعة تناسبك أتصل عليك واتساب؟',
      num: 'رقم العيادة لقيته منشور على الإنترنت\nأساعد عيادات الأسنان يجيهم مرضى جدد من الإعلانات وحبيت أسألكم سؤال واحد بس\nوإذا ما تبون أرسل لكم قولوا لي وأوقف',
      where: `نشتغل عن بعد بالاتصال والإنترنت\n${n}`,
      sample: 'هذا المثال\nوعليكم السلام التبييض بسعركم ونفحص الأسنان أول\nعندنا الثلاثاء الساعة 5 ولا الخميس الساعة 7 وش يناسبك؟\n\nإذا عجبكم أوريكم الباقي في 10 دقايق بكرة ولا بعد بكرة؟',
      no: 'مفهوم وأشكرك على الصراحة\nما أزعجكم مرة ثانية وإذا احتجتوا شي أنا موجود',
    }),
  },
  jo: {
    from: ads => ads ? 'من الإعلانات' : 'من صفحتكم',
    two: f => `اللي ببعتولكم ${f} بحجزوا ولا كثير بسألوا عن السعر وبروحوا؟`,
    ten: f => `من كل 10 ببعتولكم ${f} كم واحد بيجي عالعيادة؟`,
    want: f => `لو يزيد عدد اللي بحجزوا ${f} بفيدكم هالإشي ولا مرتاحين هيك؟`,
    call: () => 'بفرجيكم كيف بنزيد الحجوزات بمكالمة 10 دقايق وبدون التزام\nبكرا ولا بعد بكرا شو بناسبكم؟',
    say: ({ n, q, at, ten, why = '', lib = '' }) => ({
      yes: `ممتاز يعطيك العافية على الرد\n${n}`,
      mix: `معكم عبد المعز من وكالة بسمة رايز ومش مريض\n${why}بنساعد عيادات الأسنان عشان اللي ببعتوا من الإعلانات يحجزوا وييجوا\n${n}`,
      from: `واضح يعطيك العافية على الرد\n${n}`,
      noads: `${lib || 'واضح يعطيك العافية\n'}${n}`,
      got: `يعطيك العافية على الرد\n${q}`,
      empty: `مفهوم يعني في مجال\n${n}`,
      asks: `واضح\n${n}`,
      ten: `واضح${ten.of ? ` يعني ${ten.n} من ${ten.of}` : ''}\n${n}`,
      good: 'ما شاء الله الله يزيدكم\nوإذا في خدمة بدكم يجيكم عليها ناس أكثر شو بتكون؟',
      price: `السعر حسب شو بتحتاج عيادتكم وما بدي أعطيك رقم غلط\nعشان أعرف\n${n}`,
      later: 'مفهوم وبحترم وقتك\nبس عشان ما أرجعلك بوقت غلط الموضوع ما بهمك ولا بس الوقت مش مناسب؟',
      who: `معك عبد المعز من وكالة بسمة رايز\n${why}بنساعد عيادات الأسنان بالإعلانات ولسا إحنا بالبداية وبنشتغل مع عدد قليل\n${n}`,
      have: `منيح إنه عندكم حدا ماسكها\n${n}`,
      time: at.time ? 'ممتاز بنأكد الموعد\nعلى أي رقم بتصل فيك؟' : 'ممتاز\nأي ساعة بتناسبك أتصل فيك؟',
      num: 'رقم العيادة لقيته منشور على الإنترنت\nبساعد عيادات الأسنان يجيهم مرضى جداد من الإعلانات وحبيت أسألكم سؤال واحد بس\nوإذا ما بدكم أبعتلكم احكولي وبوقف',
      where: `بنشتغل عن بعد بالتلفون والإنترنت\n${n}`,
      sample: 'هاي المثال\nوعليكم السلام التبييض بسعركم وبنفحص الأسنان بالأول\nعنا الثلاثاء الساعة 5 ولا الخميس الساعة 7 شو بناسبك؟\n\nإذا عجبكم بفرجيكم الباقي في 10 دقايق بكرا ولا بعد بكرا؟',
      no: 'مفهوم وبشكرك على الصراحة\nما بزعجكم مرة ثانية وإذا احتجتوا إشي أنا موجود',
    }),
  },
  fr: {
    from: ads => ads ? 'depuis vos publicités' : 'depuis votre page',
    two: f => `Ceux qui vous écrivent ${f} prennent rendez-vous ou beaucoup demandent juste le prix ?`,
    ten: f => `Sur 10 personnes qui vous écrivent ${f} combien viennent au cabinet ?`,
    want: f => `Si plus de gens prenaient rendez-vous ${f} ça vous aiderait ou ça vous convient comme ça ?`,
    call: () => 'Je vous montre comment avoir plus de rendez-vous en 10 minutes au téléphone et sans engagement\nDemain ou après-demain ça vous va ?',
    say: ({ n, q, at, ten, why = '', lib = '' }) => ({
      yes: `Très bien merci pour votre retour\n${n}`,
      mix: `Ici Abdelmoez de BasmaRise je ne suis pas un patient\n${why}On aide les cabinets dentaires à recevoir de nouveaux patients grâce à la publicité\n${n}`,
      from: `C'est noté merci docteur\n${n}`,
      noads: `${lib || 'Je comprends merci\n'}${n}`,
      got: `Merci pour votre retour\n${q}`,
      empty: `Je comprends donc il reste de la place\n${n}`,
      asks: `Je comprends\n${n}`,
      ten: `Je comprends${ten.of ? ` donc ${ten.n} sur ${ten.of}` : ''}\n${n}`,
      good: 'Très bien docteur ça fait plaisir\nEt s\'il y avait un soin où vous aimeriez avoir plus de patients ce serait lequel ?',
      price: `Le prix dépend de ce qu'il faut à votre cabinet et je ne veux pas vous donner un chiffre faux\nPour le savoir\n${n}`,
      later: 'Je comprends docteur\nJuste pour ne pas revenir au mauvais moment c\'est le sujet qui ne vous intéresse pas ou seulement le timing ?',
      who: `Ici Abdelmoez de BasmaRise\n${why}On aide les cabinets dentaires à recevoir de nouveaux patients grâce à la publicité et comme on débute on prend peu de cabinets\n${n}`,
      have: `Très bien que quelqu'un s'en occupe\n${n}`,
      time: at.time ? 'Parfait c\'est noté\nJe vous appelle sur quel numéro ?' : 'Parfait\nÀ quelle heure je vous appelle ?',
      num: 'Le numéro du cabinet est public sur internet\nJ\'aide les cabinets dentaires à recevoir de nouveaux patients grâce à la publicité et je voulais vous poser une question\nSi vous ne voulez pas de messages dites-le moi et j\'arrête',
      where: `On travaille à distance par téléphone et internet\n${n}`,
      sample: 'Voici un exemple\nBonjour le blanchiment est à (votre prix) on examine vos dents d\'abord\nOn a mardi 17h ou jeudi 19h qu\'est-ce qui vous arrange ?\n\nSi ça vous plaît je vous montre la suite en 10 minutes demain ou après-demain ?',
      no: 'Pas de souci docteur merci pour votre réponse\nBonne continuation',
    }),
  },
};
// Which step a text of ours belongs to (1 to 5), 0 when it is outside the script (a polite close, a wrong number).
const STEP_OF = { boss: 1, open: 1, whom: 1, pass: 1, last: 1, from: 1, slots: 2, result: 2, ten: 3, want: 4, care: 4, count: 5, call: 5, hour: 5, phone: 5 };
const stepOf = text => { const n = STEP_OF[askOf(said(text))] || 0; return n ? { n, of: STEPS.length, name: STEPS[n - 1][1], aim: STEPS[n - 1][2] } : null; };
// The whole script to read, made of the very texts the talk uses: { steps: [{ name, aim, text }], answers: [{ when, text }] }
const ANSWERS = ['noads', 'mix', 'who', 'price', 'price2', 'have', 'good', 'later', 'timing', 'got', 'desk', 'pass', 'num', 'where', 'soft', 'written', 'when', 'time', 'phone', 'no'];
function scriptOf(t = 'dz') {
  const S = SCRIPT[t], src = S.from(true), n = S.two(src), say = { ...S.say({ n, q: n, at: { time: '1' }, ten: {}, why: WHY[t] }), noads: S.say({ n: S.two(S.from(false)), q: '', at: {}, ten: {} }).noads }, pay = S.say({ n: S.want(src), q: '', at: {}, ten: { n: 2, of: 10 } }), market = { gulf: GULF_MARKET, jo: JO_MARKET }[t] || DZ_MARKET;
  const first = t === 'fr' ? 'Bonjour ici Abdelmoez de l\'agence BasmaRise\nJ\'ai vu votre publicité et c\'est pour cela que je vous écris\nOn aide les cabinets dentaires pour que ceux qui écrivent depuis la publicité prennent rendez-vous et viennent\nQui s\'occupe de la publicité du cabinet ?' : compose({ id: 'script', market, ads: '1', adsAt: today(), adText: 'x' }, { version: '4' }).text;
  const text = [first, say.yes, S.say({ n: S.ten(src), q: '', at: {}, ten: {} }).asks, pay.ten, S.call()];
  return { steps: STEPS.map(([, name, aim], i) => ({ name, aim, text: human(text[i]) })), answers: ANSWERS.map(k => ({ kind: k, when: SAID[k], text: human(say[k] || NEXT[t][k](k === 'pass' ? n : '')) })) };
}
// The next steps of a talk, after the first answers.
const ASK_OPEN = { dz: ASK.dz[4]()[0], gulf: ASK.gulf[4]()[0], jo: ASK.jo[4]()[0], fr: 'Qui s\'occupe de la publicité du cabinet ?' };
const NEXT = {
  dz: { doc: () => `صحيت على الرد\n${ASK_OPEN.dz}`, desk: () => 'صحيت على الرد\nنقدر نخلي معاك رسالة قصيرة للدكتور ولا كاين رقم آخر نكتبلو فيه؟', pass: n => `صحيت بزاف هاهي الرسالة\nمعاك عبد المعز من وكالة بسمة رايز نعاونو عيادات الأسنان باش يجيوهم مرضى جدد\n${n}`, other: () => 'صحيت على المعاونة\nنكتبلو تما', month: () => 'مليح نرجعلكم الشهر الجاي\nصحيت على الرد',
    when: d => d ? 'مليح\nعلى واش من ساعة نعيطلك؟' : 'مليح\nغدوة على 11 ولا على 5 العشية؟', phone: () => 'صحيت سجلت الرقم\nنعيطلك في الموعد وإذا تبدل عليك الوقت قولي برك',
    care: c => `مليح${c ? ` نبداو ب${c} برك` : ' نبداو بيه هو برك'}\nنوريك في 10 دقايق كيفاش يوصلوكم مرضى يحوسو عليه\nغدوة ولا بعد غدوة واش يساعدك؟`,
    timing: () => 'مفهوم ماشي مشكل\nوقتاش نرجعلك باش نجي في الوقت المليح؟', count: () => 'مليح دروك وضحت\nنحسبهالك على هاذ العدد في مكالمة 10 دقايق وتخرج برقم واضح\nغدوة ولا بعد غدوة واش يساعدك؟',
    price2: () => 'عندك الحق تسقسي على السعر\nما نحبش نعطيك رقم غالط على حاجة ما نعرفهاش\nقولي برك شحال من مريض جديد تحبو في الشهر؟', go: SCRIPT.dz.call,
    soft: () => 'مفهوم وما نحبش نضغط عليك\nنبعثلك الفكرة مكتوبة هنا بلا مكالمة؟', written: () => 'هاهي الفكرة\nنردو بسرعة على كل مريض يكتبلكم ونعطيوه زوج مواعيد يختار منهم\nنفكروه نهار قبل الموعد\nومن بعد نزيدو إعلان على علاج واحد برك\nواش من وحدة فيهم ناقصة عندكم دروك؟',
    rest: () => 'صحيت على وقتك\nما نزيدش نثقل عليك وكي تحب نكملو راني هنا', unsure: () => 'صحيت على الرد\nباش نجاوبك مليح واش يهمكم كثر دروك مرضى جدد ولا المواعيد اللي تضيع؟' },
  gulf: { doc: () => `يعطيك العافية على الرد\n${ASK_OPEN.gulf}`, desk: () => 'يعطيك العافية على الرد\nأقدر أترك معك رسالة قصيرة للدكتور ولا فيه رقم ثاني أكتب له عليه؟', pass: n => `مشكور هذي الرسالة\nمعك عبد المعز من وكالة بسمة رايز نساعد عيادات الأسنان عشان يجيهم مرضى جدد\n${n}`, other: () => 'مشكور على المساعدة\nأكتب له هناك', month: () => 'تمام أرجع لكم الشهر الجاي\nيعطيك العافية على الرد',
    when: d => d ? 'ممتاز\nأي ساعة تناسبك؟' : 'ممتاز\nبكرة الساعة 11 ولا الساعة 5 العصر؟', phone: () => 'تمام سجلت الرقم\nأتواصل معك بالموعد وإذا تغير وقتك قول لي بس',
    care: c => `حلو${c ? ` نبدأ ب${c} بس` : ' نبدأ فيها هي بس'}\nأوريك في 10 دقايق كيف يوصلكم مرضى يدورون عليها\nبكرة ولا بعد بكرة وش يناسبك؟`,
    timing: () => 'مفهوم ولا يهمك\nمتى أرجع لك عشان أجي بالوقت المناسب؟', count: () => 'ممتاز الحين وضحت\nأحسبها لك على هالعدد بمكالمة 10 دقايق وتطلع برقم واضح\nبكرة ولا بعد بكرة وش يناسبك؟',
    price2: () => 'من حقك تسأل عن السعر\nما أبي أعطيك رقم غلط على شي ما أعرفه\nقول لي بس كم مريض جديد تبون بالشهر؟', go: SCRIPT.gulf.call,
    soft: () => 'مفهوم وما أبي أضغط عليك\nأرسل لك الفكرة مكتوبة هنا بدون مكالمة؟', written: () => 'هذي الفكرة\nنرد بسرعة على كل مريض يراسلكم ونعطيه موعدين يختار منهم\nنذكره قبل الموعد بيوم\nوبعدها نزيد إعلان على خدمة وحدة بس\nأي وحدة منها ناقصة عندكم الحين؟',
    rest: () => 'مشكور على وقتك\nما أثقل عليك ومتى ما حبيت نكمل أنا موجود', unsure: () => 'يعطيك العافية على الرد\nعشان أجاوبك صح وش يهمكم أكثر الحين مرضى جدد ولا المواعيد اللي تضيع؟' },
  jo: { doc: () => `يعطيك العافية على الرد\n${ASK_OPEN.jo}`, desk: () => 'يعطيك العافية على الرد\nبقدر أترك معك رسالة قصيرة للدكتور ولا في رقم ثاني أكتبله عليه؟', pass: n => `يسلمو هاي الرسالة\nمعك عبد المعز من وكالة بسمة رايز بنساعد عيادات الأسنان عشان يجيهم مرضى جداد\n${n}`, other: () => 'يسلمو على المساعدة\nبكتبله هناك', month: () => 'تمام برجعلكم الشهر الجاي\nيعطيك العافية على الرد',
    when: d => d ? 'ممتاز\nأي ساعة بتناسبك أتصل فيك؟' : 'ممتاز\nبكرا الساعة 11 ولا الساعة 5 العصر؟', phone: () => 'تمام سجلت الرقم\nبتصل فيك بالموعد وإذا تغير وقتك احكيلي بس',
    care: c => `حلو${c ? ` بنبدأ ب${c} بس` : ' بنبدأ فيها هي بس'}\nبفرجيك في 10 دقايق كيف بيوصلكم مرضى بدوروا عليها\nبكرا ولا بعد بكرا شو بناسبك؟`,
    timing: () => 'مفهوم ولا يهمك\nإيمتى برجعلك عشان أجي بالوقت المناسب؟', count: () => 'ممتاز هيك وضحت\nبحسبلك ياها على هالعدد بمكالمة 10 دقايق وبتطلع برقم واضح\nبكرا ولا بعد بكرا شو بناسبك؟',
    price2: () => 'من حقك تسأل عن السعر\nما بدي أعطيك رقم غلط على إشي ما بعرفه\nاحكيلي بس كم مريض جديد بدكم بالشهر؟', go: SCRIPT.jo.call,
    soft: () => 'مفهوم وما بدي أضغط عليك\nأبعتلك الفكرة مكتوبة هون بدون مكالمة؟', written: () => 'هاي الفكرة\nبنرد بسرعة على كل مريض ببعتلكم وبنعطيه موعدين يختار منهم\nبنذكره قبل الموعد بيوم\nوبعدها بنزيد إعلان على خدمة وحدة بس\nأي وحدة منها ناقصة عندكم هلأ؟',
    rest: () => 'يعطيك العافية على وقتك\nما بدي أثقل عليك ولما تحب نكمل أنا موجود', unsure: () => 'يعطيك العافية على الرد\nعشان أجاوبك صح شو بهمكم أكثر هلأ مرضى جداد ولا المواعيد اللي بتضيع؟' },
  fr: { doc: () => `Merci pour votre retour\n${ASK_OPEN.fr}`, desk: () => 'Merci pour votre retour\nJe peux vous laisser un petit message pour le docteur ou il y a un autre numéro ?', pass: n => `Merci voici le message\nIci Abdelmoez de Basma Rise on aide les cabinets dentaires à recevoir de nouveaux patients\n${n}`, other: () => 'Merci pour votre aide\nJe lui écris là-bas', month: () => 'Très bien je reviens vers vous le mois prochain\nMerci pour votre retour',
    when: d => d ? 'Parfait\nÀ quelle heure je vous appelle ?' : 'Parfait\nDemain à 11h ou à 17h ?', phone: () => 'Merci c\'est noté\nJe vous appelle à l\'heure prévue et si ça change dites-le moi simplement',
    care: () => 'Très bien on commence par ce soin seulement\nJe vous montre en 10 minutes comment toucher les patients qui le cherchent\nDemain ou après-demain ça vous va ?',
    timing: () => 'Pas de souci\nQuand est-ce que je peux revenir vers vous ?', count: () => 'Très bien c\'est plus clair\nJe vous fais le calcul en 10 minutes et vous avez un prix clair\nDemain ou après-demain ça vous va ?',
    price2: () => 'C\'est normal de demander le prix\nJe ne veux pas vous donner un chiffre faux sans connaître votre situation\nCombien de nouveaux patients vous aimeriez par mois ?', go: SCRIPT.fr.call,
    soft: () => 'Je comprends et je ne veux pas insister\nJe vous écris l\'idée ici sans appel ?', written: () => 'Voici l\'idée\nOn répond vite à chaque patient avec deux rendez-vous au choix\nOn le rappelle la veille\nPuis on ajoute une publicité sur un seul soin\nLaquelle vous manque aujourd\'hui ?',
    rest: () => 'Merci pour votre temps\nJe n\'insiste pas et si vous voulez continuer je suis là', unsure: () => 'Merci pour votre retour\nPour bien vous répondre qu\'est-ce qui compte le plus pour vous de nouveaux patients ou les rendez-vous perdus ?' },
};
Object.assign(SAID, { mix: 'إذا حسبوك مريض ولا سقساو واش تحب', doc: 'إذا رد الدكتور', desk: 'إذا ردت الاستقبال', pass: 'إذا قالو خلي الرسالة', other: 'إذا عطاو رقم الدكتور', month: 'إذا قالو الشهر الجاي', when: 'إذا قبلو المكالمة', phone: 'إذا عطاو رقم', empty: 'إذا قالو كاين مواعيد فارغة', care: 'إذا قالو واش من علاج يحبو', timing: 'إذا قالو غير الوقت', count: 'إذا قالو شحال يحبو', price2: 'إذا عاودو سقساو على السعر', go: 'تقترح المكالمة', soft: 'إذا ما حبوش المكالمة', written: 'الفكرة مكتوبة بلا مكالمة', rest: 'تحبس بأدب', unsure: 'سؤال باش تفهمهم' });
function quickReplies(l) {
  const talk = talkOf(l), dz = isDZ(l), at = talk.plan.time ? talk.plan : whenOf(l.replyText), q = question(l);
  const tg = dz && inFrench(l.replyText) ? 'fr' : tongue(l), S = SCRIPT[tg], src = S.from(adsState(l) !== 'no' && !talk.facts.noads), n = S[talk.next](src);
  const T = Object.entries(S.say({ n, q: talk.opened ? n : tg === 'fr' ? ASK_OPEN.fr : q, at, ten: talk.facts.ten || {}, why: num(l.ads) > 0 ? WHY[tg] : '', lib: num(l.ads) > 0 ? LIB[tg] : '' }));
  const key = talk.key || 'unsure', back = recall(tg, talk.was), used = talk.list.filter(m => m.me).map(m => norm(m.text));
  const one = (k, t) => ({ kind: k, when: SAID[k], text: human(back && talk.next === 'call' && ['go', 'price', 'where'].includes(k) ? back + '\n' + t : t) });
  const more = Object.entries(NEXT[tg]).map(([k, f]) => one(k, ['unsure', 'doc'].includes(k) ? f().split('\n')[0] + '\n' + n : k === 'pass' ? f(n) : f(k === 'care' ? talk.facts.care : talk.plan.day))), out = [...T.map(([k, t]) => one(k, t)), ...more.filter(x => ['go', 'soft', 'written', 'when', 'unsure'].includes(x.kind) || x.kind === key)];
  // the right one first, then the others; what we already told them word for word is not offered again
  return [...out.filter(x => x.kind === key), ...out.filter(x => x.kind !== key && !used.includes(norm(x.text)))];
}
const emailSubject = l => (isDZ(l) ? 'على إعلانات العيادة' : 'بخصوص إعلانات العيادة');
// An email needs a way out for the reader and a name at the end (the greeting and the name of the message itself are not repeated).
const emailBody = (l, text, name) => { const t = String(text || ''); return `${/^(السلام عليكم|هلا|مرحبا)/.test(t) ? '' : 'السلام عليكم\n\n'}${t}\n\n${isDZ(l) ? 'إذا الموضوع ما يهمكمش قولولي وما نزيدش نبعثلكم' : 'إذا الموضوع ما يهمكم قولوا لي وما أرسل لكم مرة ثانية'}\n\n${myName(name)}\nبسمة رايز`; };

// "This number is for patients, write to us at name@clinic.com": the address they gave, or ''.
function mailAsked(t) {
  const s = String(t || ''), m = s.match(/[\w.+-]+@[\w-]+(?:\.[a-z]{2,})+/i);
  return m && /send|e-?mail|write|contact|reach|envoy|[ée]cri|contacte|mail|راسل|[أا]رسل|[إا]بعث|تواصل|[إا]يميل|بريد/i.test(s.replace(m[0], '')) ? m[0].toLowerCase() : '';
}
// The email to the management they sent us to, in the language they wrote in. Same aim as a first message: one easy question.
const MAIL_CARE = [[/تنظيف|cleaning|d[ée]tartrage/i, 'teeth cleaning', 'le détartrage'], [/زراع|زرع|implant/i, 'dental implants', 'les implants'], [/تقويم|braces|orthodon/i, 'braces', "l'orthodontie"], [/تبييض|whitening|blanchiment/i, 'teeth whitening', 'le blanchiment'], [/ابتسام|فينير|veneer|facette/i, 'veneers', 'les facettes']];
function mailToOffice(l, name) {
  const t = String(l.replyText || ''), latin = (t.match(/[a-z]/gi) || []).length > (t.match(/[\u0621-\u064A]/g) || []).length, me = myName(name), ads = num(l.ads) > 0;
  const care = MAIL_CARE.find(c => c[0].test(`${l.line || ''} ${l.said || ''} ${chatOf(l).filter(x => x.me).map(x => x.text).join(' ')}`));
  const latinName = me === 'عبد المعز' ? 'Abdelmoez' : /[a-z]/i.test(me) ? me : '';
  if (latin && isDZ(l)) return { subject: 'À l’attention de la direction', text: `Bonjour,\n\nVotre équipe m’a demandé d’écrire à cette adresse.\n\n${latinName ? `Je suis ${latinName}, de BasmaRise.` : 'Je vous écris de la part de BasmaRise.'} Nous aidons les cabinets dentaires à recevoir de nouveaux patients grâce à la publicité en ligne.${ads ? ` J’ai vu votre publicité${care ? ` pour ${care[2]}` : ''}, c’est pour cela que je vous écris.` : ''}\n\nUne seule question : qui s’occupe de la publicité du cabinet ?\n\nSi le sujet ne vous intéresse pas, répondez « non » et je ne vous écrirai plus.\n\nMerci,\n${latinName ? latinName + '\n' : ''}BasmaRise` };
  if (latin) return { subject: 'For the clinic management', text: `Hello,\n\nYour team asked me to write to this address, so I am sending my message here.\n\n${latinName ? `My name is ${latinName}, from BasmaRise.` : 'I am writing from BasmaRise.'} We help dental clinics get new patients through online ads.${ads ? ` I saw your ad${care ? ` for ${care[1]}` : ''}, which is why I reached out.` : ''}\n\nI have one question: who takes care of the clinic’s ads?\n\nIf this is not relevant to you, just reply "no" and I will not write again.\n\nThank you,\n${latinName ? latinName + '\n' : ''}BasmaRise` };
  const dz = isDZ(l), text = `السلام عليكم\n\n${dz ? 'قالولي نبعثلكم هنا' : 'فريقكم طلب مني أرسل لكم على هذا الإيميل'}\n\n${dz ? `معاكم ${me} من وكالة بسمة رايز نعاونو عيادات الأسنان يجيوهم مرضى جدد بالإعلانات` : `معكم ${me} من وكالة بسمة رايز نساعد عيادات الأسنان يوصلون لمرضى جدد بالإعلانات`}\n\n${dz ? 'مع شكون نقدر نهدر على إعلانات العيادة؟' : 'مع مين أقدر أتكلم عن إعلانات العيادة؟'}`;
  return { subject: dz ? 'رسالة لمسؤول العيادة' : 'رسالة لإدارة العيادة', text: emailBody(l, text, name) };
}

/* ---------- lists of the day ---------- */
const qFailed = l => ['q1', 'q2', 'q3'].some(k => l[k] === '0' || l[k] === 'false');
const daysSince = (d, t = today()) => d ? daysBetween(d, t) : Infinity;
// Before this day the ad check missed clinics that do run ads: a "0" written then is not believed, the clinic is checked again.
const TRUST_NO_ADS = '2026-12-22';
const adsState = l => !l || !l.adsAt ? 'unknown' : num(l.ads) > 0 ? 'yes' : String(l.adsAt) < TRUST_NO_ADS ? 'unknown' : 'no';
// Only clinics whose ads were checked in the Ad Library and are running now (checked in the last 14 days) are ready to send.
const adsFresh = (l, t) => adsState(l) === 'yes' && daysSince(l.adsAt, t) <= 14;
// Put off by the owner: in no list until that day, then back exactly where it was. A message from the clinic wakes it at once.
const asleep = (l, t = today()) => String((l && l.snooze) || '') > t;
const isNew = l => (l.stage || NEW) === NEW && !qFailed(l);
// touchedToday = called today and nobody answered: its turn is tomorrow.
const touchedToday = (l, t = today()) => String(l.lastTouch || '') >= t;
const readyToSend = (leads, t = today()) => leads.filter(l => isNew(l) && adsFresh(l, t) && !asleep(l, t) && !touchedToday(l, t) && reachable(l) && buildMessage(l));
const needAdsCheck = (leads, t = today()) => leads.filter(l => isNew(l) && !asleep(l, t) && adsState(l) !== 'no' && !adsFresh(l, t) && reachable(l));
const isDue = (l, t) => !asleep(l, t) && (!l.next || l.next <= t) && !(l.fuAt >= t);
const followupsDue = (leads, t = today()) => leads.filter(l => l.stage === SENT && isDue(l, t) && reachable(l)).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
const repliesWaiting = (leads, t = today()) => leads.filter(l => !asleep(l, t) && l.answered !== '1' && (l.stage === REPLIED || ([CALL, OFFER].includes(l.stage) && l.replyAt && l.replyText))).sort((a, b) => (b.replyAt || '').localeCompare(a.replyAt || ''));
// They answered us before, we answered back, and nothing happened since: the closest clinics to a first client.
const warmDue = (leads, t = today()) => leads.filter(l => ((l.stage === REPLIED && l.answered === '1') || l.stage === OFFER) && isDue(l, t)).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
// A booked call stays in the list from its day until its result is written: a call nobody closed is never forgotten.
const callTime = l => (hourOf(l) ? String(l.callAt).slice(0, 11) + ownHour(l) : String(l.callAt || l.next || ''));
const callsBooked = leads => leads.filter(l => l.stage === CALL).sort((a, b) => callTime(a).localeCompare(callTime(b)));
const callsToday = (leads, t = today()) => callsBooked(leads).filter(l => callTime(l).slice(0, 10) <= t);

/* ---------- pace ---------- */
// Messages a day, first ones and follow-ups together. 100 was the old default, saved without anybody choosing it.
const dailyOf = s => Math.max(1, num(s && s.daily) || (s && s.market === JO_MARKET ? num(s.total) || 50 : s && num(s.total) !== 100 && num(s.total)) || 20);
const usageOf = d => ({ wa: num(d && d.wa), ms: num(d && d.ms), ig: num(d && d.ig), em: num(d && d.emails), sms: num(d && d.sms), tel: num(d && d.tel), web: num(d && d.web) });
// A careful number of messages a day per channel: our own estimate to keep the accounts healthy, not an official limit.
// WhatsApp starts at 20 and goes up by 5 with each day already worked, up to 50.
function capsFor(days = [], day = today()) {
  const wa = d => num(d.wa) || (CH_ORDER.some(k => num(d[k])) || num(d.emails) ? 0 : num(d.count) + num(d.followups)); // before channels were counted, everything was WhatsApp
  const worked = days.filter(d => d.date < day && daysBetween(d.date, day) <= 21 && wa(d) >= 10).length;
  return { wa: Math.min(50, 20 + 5 * worked), ms: CH.ms.cap, ig: CH.ig.cap, em: CH.em.cap, sms: CH.sms.cap };
}
const gotReply = l => [REPLIED, CALL, OFFER, WON].includes(l.stage) || !!l.replyAt;
// Sent with a wording we no longer use (or none was noted): never compared with today's.
const oldWords = l => !!l.sent && !VERSIONS.includes(l.version);
// One script for every clinic: the first message always ends with the same question (the others stay on the clinics that got them).
const pickVersion = () => '4';

// Reading the numbers: compare yourself with yourself, find where it breaks. Only said when there is enough to say it.
// by = replies per group of clinics (version, channel, market): [{ x, s: sent, r: replied }], the same counting everywhere.
const replyBy = (leads, key, vals) => { const sent = leads.filter(l => l.sent); return vals.map(x => { const s = sent.filter(l => key(l) === x); return { x, s: s.length, r: s.filter(gotReply).length }; }); };
const versionOf = l => l.version || '';
function insights(leads) {
  const sent = leads.filter(l => l.sent), replied = sent.filter(gotReply), calls = leads.filter(l => [CALL, OFFER, WON].includes(l.stage)), out = [];
  if (sent.length >= 50 && !replied.length) out.push(`${sent.length} رسالة بلا حتى رد: المشكل في الرسالة ولا في القناة. قصر الرسالة، بدل السؤال اللخر، ولا جرب قناة ثانية`);
  else if (sent.length >= 30 && replied.length / sent.length < 0.05) out.push(`الردود قليلة (${replied.length} من ${sent.length}). شوف السطر الأول: لازم يكون حاجة حقيقية على العيادة`);
  if (replied.length >= 5 && !calls.length) out.push(`عندك ${cnt(replied.length, 'reply')} وحتى مكالمة: المشكل من بعد الرد. جاوب في ساعة واقترح وقتين للمكالمة`);
  if (leads.filter(l => guessReply(l.replyText, l) === 'price').length >= 3 && !calls.length) out.push('بزاف يسقسو على السعر وما يحجزوش: ما تعطيش رقم في الرسالة، رجعها لمكالمة 10 دقايق');
  const best = (list, min, say) => { const v = list.filter(x => x.s >= min).sort((a, b) => b.r / b.s - a.r / a.s); if (v.length > 1 && v[0].r && v[0].r / v[0].s > v[1].r / v[1].s) out.push(say(v[0])); };
  const now = sent.filter(l => !oldWords(l) && l.version !== OWN), was = sent.filter(oldWords), got = x => x.filter(gotReply).length;
  if (now.length >= 20 && was.length >= 20) out.push(`الرسائل الجديدة: ${got(now)} ردود من ${now.length} (${Math.round(got(now) / now.length * 100)}%). القديمة: ${got(was)} من ${was.length} (${Math.round(got(was) / was.length * 100)}%)`);
  best(replyBy(leads.filter(l => !oldWords(l)), versionOf, VERSIONS), 20, b => `${b.x === OWN ? 'الرسائل اللي تكتبها بيدك' : 'النسخة ' + b.x} هي اللي تجيب ردود كثر (${b.r} من ${b.s})`);
  best(replyBy(leads, l => chOf(l.channel), ['wa', 'ms', 'ig', 'em']), 20, b => `${CH[b.x].label} هو اللي يجاوبو فيه كثر (${b.r} من ${b.s})`);
  const late = replied.filter(l => num(l.fu) > 0).length;
  if (replied.length >= 3 && late) out.push(`${late} من ${cnt(replied.length, 'reply')} جاو من بعد متابعة، ما تفوتش المتابعات`);
  return out;
}

/* ---------- what an outreach action changes ---------- */
const FU_DAYS = [2, 5, 9];
// Pure. m = { what, day, ch, version, line, lineSrc, next, callAt, text }. Returns { row, field, ch }: field = the daily counter
// to raise ('' when this was already recorded: the WhatsApp watcher saw the message first, or the same call came twice).
function applyMark(l, m = {}) {
  const day = m.day || today(), st = l.stage || NEW, r = { ...l };
  const done = field => ({ row: r, field: field || '', ch: ['count', 'followups'].includes(field) && CH[m.ch] ? m.ch : '' }); // only what we send uses up a channel's day, never their answers
  const note = t => { r.notes = [l.notes, `${day}: ${t}`].filter(Boolean).join('\n').slice(-3800); };
  const used = () => { if (CH[m.ch]) r.channel = CH[m.ch].name; ['version', 'line', 'lineSrc'].forEach(k => { if (m[k]) r[k] = String(m[k]); }); };
  if (m.said) { r.said = String(m.said).slice(0, 900); if (m.what !== 'sent' || l.chat) r.chat = addChat(l, true, r.said, day); } // our last words to them: needed to answer well when they reply
  // a message that left on WhatsApp proves the number (m.wa = the number WhatsApp itself reported). m.page: sent from their Facebook page, maybe to another number
  const onWa = digitsOf(m.wa) || (m.ch === 'wa' && !m.page && ['sent', 'follow', 'nudge', 'answered'].includes(m.what) ? contactsOf(l).wa : '');
  if (onWa) { r.waOk = onWa; r.waNo = noWa(l).filter(n => n !== onWa).join(','); r.dead = deadOf(l).filter(k => k !== 'wa').join(','); }
  const again = String(l.fuAt || '') >= day;
  if (l.snooze && !['snooze', 'dead', 'undead'].includes(m.what)) r.snooze = '';
  switch (m.what) {
    case 'snooze': { const d = m.next > day ? m.next : addDays(day, 7); r.snooze = d; if (l.next && [SENT, REPLIED, OFFER].includes(st)) r.next = d; return done(); }
    case 'sent':
      if (st !== NEW) { if (st === SENT) used(); return done(); }
      used();
      Object.assign(r, { stage: SENT, sent: day, fu: '0', fuAt: '', nudge: '', next: addDays(day, FU_DAYS[0]), lastTouch: day, source: l.source || r.channel || '' });
      return done('count');
    case 'follow': {
      if (st !== SENT || again) return done();
      const n = num(l.fu) + 1; if (CH[m.ch]) r.channel = CH[m.ch].name;
      Object.assign(r, { fu: String(Math.min(n, 3)), fuAt: day, lastTouch: day });
      if (n >= 3) { r.stage = LOST; r.next = addDays(day, 90); note('آخر متابعة، نرجع له بعد 3 شهور برسالة جديدة'); }
      else { const a = addDays(l.sent || day, FU_DAYS[n]), b = addDays(day, 2); r.next = a > b ? a : b; } // a late follow-up must not make the next one due at once
      return done('followups');
    }
    case 'nudge': {
      if (again) return done();
      const n = num(l.nudge) + 1; if (CH[m.ch]) r.channel = CH[m.ch].name;
      Object.assign(r, { nudge: String(n), fuAt: day, lastTouch: day, answered: '1', next: st === CALL ? l.next || day : addDays(day, n === 1 ? 4 : 30) }); // confirming a call doesn't move it
      return done('followups');
    }
    case 'answered':
      if (CH[m.ch]) r.channel = CH[m.ch].name;
      Object.assign(r, { answered: '1', lastTouch: day, next: st === CALL ? l.next || day : addDays(day, 2), nudge: '' }); // a booked call keeps its date
      return done();
    case 'replied': {
      const far = [CALL, OFFER, WON].includes(st), copied = threadOf(m.text, l), tail = copied ? copied.slice(copied.map(x => x.me).lastIndexOf(true) + 1) : [], theirs = copied && copied.filter(x => !x.me),
        text = String(copied ? (tail.length ? tail.map(x => x.text).join('\n') : theirs.length ? theirs[theirs.length - 1].text : '') : m.text || '').slice(0, 2000); // past the reply already: the stage stays, their message still waits for an answer
      if (CH[m.ch]) r.channel = CH[m.ch].name; // we answer where they wrote
      if (text && !(text === l.replyText && l.answered === '')) { r.replyText = text; note('رد: ' + text.slice(0, 300)); if (!copied) r.chat = addChat(l, false, text, day); }
      if (text || !l.replyAt) r.replyAt = m.at || new Date().toISOString();
      Object.assign(r, { stage: far ? st : REPLIED, sent: l.sent || day, next: far ? l.next || '' : day, lastTouch: day, answered: st === WON ? '1' : '', nudge: '', later: '' });
      if (copied) { // the whole talk was pasted: it replaces what we had of it
        r.chat = packChat([...chatOf(l).filter(o => !copied.some(x => x.me === o.me && same(x.text, o.text))), ...copied.map(x => ({ ...x, day }))]);
        const mine = copied.filter(x => x.me); if (mine.length) r.said = mine[mine.length - 1].text.slice(0, 900);
        if (!tail.length && !far) Object.assign(r, { answered: '1', next: addDays(day, 2) }); // we had the last word
      }
      return done(far || st === REPLIED ? '' : 'replies');
    }
    case 'call':
      Object.assign(r, { stage: CALL, answered: '1', next: m.next || addDays(day, 1), callAt: m.callAt || '', later: '', nudge: '', lastTouch: day });
      return done(st !== CALL ? 'calls' : '');
    case 'later': {
      const d = m.next || addDays(day, 14), same = l.later === d && l.answered === '1';
      Object.assign(r, { later: d, next: d, answered: '1', nudge: '', lastTouch: day });
      return done(same ? '' : 'later');
    }
    case 'offer': Object.assign(r, { stage: OFFER, answered: '1', next: addDays(day, 3), nudge: '', lastTouch: day }); return done();
    case 'won': Object.assign(r, { stage: WON, answered: '1', next: '', later: '', lastTouch: day }); return done();
    case 'no': if (st !== LOST) { Object.assign(r, { stage: LOST, answered: '1', next: '', later: '', lastTouch: day }); note('قالو لا، ما نعاودوش نراسلوهم'); } return done();
    case 'reject': if (st !== LOST) { Object.assign(r, { stage: LOST, next: '' }); note('مش مناسبة'); } return done();
    case 'dead': {
      const n = m.ch === 'wa' ? digitsOf(m.num) || contactsOf(l).wa : ''; // num = the number they tried
      if (n) {
        r.waNo = [...new Set([...noWa(l), n])].join(','); if (digitsOf(l.waOk) === n) r.waOk = '';
        const other = contactsOf(r).wa; if (other && !noWa(r).includes(other)) return done(); // that number has no WhatsApp, they still have another one to try
      }
      r.dead = [...new Set([...deadOf(l), m.ch])].filter(k => CH[k]).join(','); return done();
    }
    case 'undead': r.dead = deadOf(l).filter(k => k !== m.ch).join(','); if (m.ch === 'wa') r.waNo = ''; return done(); // the owner knows better
    default: return done();
  }
}

module.exports = {
  DZ_MARKET, GULF_MARKET, JO_MARKET, STAGES, NEW, SENT, REPLIED, CALL, OFFER, WON, LOST, CH, CH_ORDER, FU_DAYS,
  today, addDays, num, cnt, daysBetween, daysSince, parseJSON, norm, seedOf,
  phone, samePhone, countryOf, cityCountry, marketOf, isDZ, isJO, toJO, contactsOf, channelsOf, numbersOf, noWa, waState, pickChannel, reachable, linkFor, deadOf, chOf, igHandle, fbPage, url,
  dialectOf, dialectOk, human, myName, monthOf, NO_SITE_CLAIM, hooksOf, openersOf, careOf, giftOf, noticeOf, OWN, VERSIONS, OURS, linesOf, compose, buildMessage, buildFollowup, buildNudge, quickReplies, scriptOf, stepOf, guessReply, chatOf, addChat, threadOf, talkOf, dailyOf, asleep, clockOf, whenOf, hourOf, ownHour, isAutoReply, isThanks, hasDrafts, wrongDialect, aiOf,
  emailSubject, emailBody, mailAsked, mailToOffice, qFailed, isNew, isDue, adsState, adsFresh, readyToSend, needAdsCheck, followupsDue, repliesWaiting, warmDue, callsBooked, callsToday, usageOf, capsFor, gotReply, pickVersion, touchedToday, replyBy, versionOf, oldWords, insights, applyMark,
};
