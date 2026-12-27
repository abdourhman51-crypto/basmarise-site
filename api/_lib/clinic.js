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

  if (NO_ANSWER.test(l.peek || '')) add('noanswer', 'مراجعات قوقل',
    ['قريت في مراجعات قوقل واحد يقول بلي ما ردوش عليه يعني حجز راح', 'كاين مراجعة في قوقل تقول بلي ما ردوش عليهم وهذا حجز كان يقدر يكون عندكم'],
    ['قريت في مراجعات قوقل واحد يقول إن ما حد رد عليه يعني حجز ضاع', 'فيه مراجعة بقوقل تقول ما ردوا علينا وهذا حجز كان ممكن يكون عندكم']);
  if (running && toChat && booking && !/الموقع/.test(cta)) add('chat', 'الإعلان والموقع',
    [`إعلانكم يودي المريض لل${toChat} وعندكم صفحة حجز في الموقع يعني كاين اللي يسقسي وما يكملش الحجز`, `اللي يضغط على إعلانكم يروح لل${toChat} ماشي لصفحة الحجز اللي في موقعكم وهنا تروح حجوزات`],
    [`إعلانكم يودي المريض لل${toChat} وعندكم صفحة حجز بالموقع يعني فيه اللي يسأل وما يكمل الحجز`, `اللي يضغط على إعلانكم يروح لل${toChat} مو لصفحة الحجز اللي بموقعكم وهنا تضيع حجوزات`]);
  if (/ما تحلّش في 12|السيرفر ما ردّش|يرجّع خطأ (404|410|500|502)/.test(site)) add('down', 'موقعهم',
    ['جربت نحل موقعكم وما تحلش عندي يعني كاين مرضى يقدرو يخرجو قبل ما يوصلو ليكم', 'موقعكم ما تحلش عندي كي جربتو واللي يحوس يحجز منو يلقى الباب مسكر'],
    ['جربت أفتح موقعكم وما فتح عندي يعني فيه مرضى ممكن يطلعون قبل ما يوصلون لكم', 'موقعكم ما فتح عندي لما جربته واللي يبي يحجز منه يلقى الباب مسكر']);
  if (/فارغ ولا قيد الإنشاء/.test(site)) add('empty', 'موقعهم',
    ['دخلت لموقعكم ولقيتو مازال فارغ واللي يجي من الإعلان ولا من قوقل ما يلقى والو'], ['دخلت موقعكم ولقيته لسه فاضي واللي يجي من الإعلان أو من قوقل ما يلقى شي']);
  if (running && noSite) add('nosite', 'مكتبة الإعلانات وقوقل',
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
  if (rate >= 4.3 && running && l.adText && !/تقييم|مراجع|avis|★|⭐|google/i.test(l.adText)) add('rating', 'قوقل ومكتبة الإعلانات',
    [`عندكم ${l.rating} من ${n} مراجعة في قوقل وما ذكرتوهاش في الإعلان وهي اللي تخلي المريض يثق ويحجز`],
    [`عندكم ${l.rating} من ${n} مراجعة بقوقل وما ذكرتوها بالإعلان وهي اللي تخلي المريض يثق ويحجز`]);
  if (/بلا https/.test(site)) add('https', 'موقعهم',
    ['المتصفح يكتب غير آمن على موقعكم والمريض كي يشوفها يخاف يخلي رقمو'], ['المتصفح يكتب غير آمن على موقعكم والمريض لما يشوفها يخاف يترك رقمه']);
  if (running && /ما يمسّش مشكل المريض/.test(check)) add('firstline', 'مكتبة الإعلانات',
    ['أول سطر في إعلانكم ما يهدرش على المشكل اللي يحوس المريض يحلو يعني بزاف يفوتوه قبل ما يكملو'], ['أول سطر بإعلانكم ما يتكلم عن المشكلة اللي يبي المريض يحلها يعني كثير يعدونه قبل ما يكملون']);
  if (running && /ترحيب واسم العيادة/.test(check)) add('welcome', 'مكتبة الإعلانات',
    ['إعلانكم يبدا باسم العيادة ماشي بالمشكل اللي يحوس المريض يحلو واللي يشوفو يقدر يفوت', 'أول سطر في إعلانكم ترحيب والمريض يحوس على حل لمشكلتو في أول سطر'],
    ['إعلانكم يبدأ باسم العيادة مو بالمشكلة اللي تهم المريض واللي يشوفه ممكن يعديه', 'أول سطر بإعلانكم ترحيب والمريض يدور حل لمشكلته من أول سطر']);
  if (rate && noSite && !running) add('ratenosite', 'قوقل',
    [`عندكم ${l.rating} من ${n} مراجعة في قوقل بصح اللي يحوس يحجز ما يلقاش موقع وهنا تروح طلبات`],
    [`عندكم ${l.rating} من ${n} مراجعة بقوقل بس اللي يبي يحجز ما يلقى موقع وهنا تضيع طلبات`]);
  if (rate && rate < 4.2) add('lowrating', 'قوقل',
    [`تقييمكم في قوقل ${l.rating} من ${n} مراجعة والمريض يشوفو قبل ما يقرر يحجز`],
    [`تقييمكم بقوقل ${l.rating} من ${n} مراجعة والمريض يشوفه قبل ما يقرر يحجز`]);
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
// True, neutral facts to open with, best first: [{ line, source }]. They show we looked, without judging anything.
function openersOf(l) {
  const dz = isDZ(l), jo = isJO(l), out = [], add = (line, source) => out.push({ line: jo ? toJO(line) : line, source, free: true }), n = num(l.reviews);
  if (num(l.ads) > 0) {
    const m = monthOf(l.adsSince, dz), since = m ? (dz ? ` اللي طالق من ${m}` : ` اللي شغال من ${m}`) : '';
    if (careOf(l)) add(`شفت ${adName(l)}`, 'مكتبة الإعلانات');
    add(m ? `شفت إعلانكم${since}` : dz ? 'شفت إعلانكم الطالق دروك' : jo ? 'شفت إعلانكم اللي شغال هلأ' : 'شفت إعلانكم الشغال الحين', 'مكتبة الإعلانات');
  }
  if (l.rating && n >= 10 && num(l.rating) >= 4.3) add(dz ? `شفت بلي عندكم ${l.rating} من ${n} مراجعة في قوقل ربي يبارك` : `شفت تقييمكم ${l.rating} من ${n} مراجعة بقوقل ما شاء الله`, 'قوقل');
  if (l.website && l.siteCheck) add(dz ? 'كنت نشوف في موقعكم' : jo ? 'كنت أتفرج على موقعكم' : 'كنت أشوف موقعكم', 'موقعهم');
  if (!out.length && (l.rating || l.peek || l.mapsAt)) add(dz ? 'لقيت عيادتكم في قوقل' : 'لقيت عيادتكم بقوقل', 'قوقل');
  return out;
}
// Opening lines to choose from: the AI's researched lines first (only the neutral ones, in the right dialect), then our own.
function linesOf(l) {
  const dz = isDZ(l), seen = new Set(), out = [];
  const add = (line, source, free) => { line = String(line || '').trim(); const k = norm(line); if (line && !seen.has(k) && okLine(line, dz) && !GAP.test(line.replace(/ما شاء الله/g, ''))) { seen.add(k); out.push({ line, source: source || '', free }); } };
  const lines = (freshAI(l) || {}).lines, own = openersOf(l);
  if (l.line && (l.stage || NEW) !== NEW) add(l.line, l.lineSrc);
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
    ['أقوى حاجة عندكم ما تبانش', `عندكم ${rate} من ${n} مراجعة في قوقل وما كاينش في كلام الإعلان`, 'يعني المريض اللي ما يعرفكمش يشوفكم كيما أي عيادة أخرى', 'زيدوها برك في السطر الأول', 'قارنو كلام إعلانكم مع صفحتكم في قوقل'],
    ['أقوى شي عندكم ما يظهر', `عندكم ${rate} من ${n} مراجعة بقوقل ومو مذكورة بكلام الإعلان`, 'يعني المريض اللي ما يعرفكم يشوفكم مثل أي عيادة ثانية', 'أضيفوها بس بالسطر الأول', 'قارنوا كلام إعلانكم مع صفحتكم بقوقل'],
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
// The most useful thing we noticed, the same everywhere: in the messages, in the answers and in the picture.
// { key, line, so, fix, gift, where: 'ad' | 'site' | 'maps', pic: we can draw it }. null when we know nothing solid.
const FIRST = ['down', 'empty', 'noanswer']; // these hurt more than any wording in the ad
const DRAWN = ['noanswer', 'down', 'empty', 'nobook', 'noform', 'heavy', 'chat', 'callonly'];
function noticeOf(l) {
  const hs = hooksOf(l).filter(h => h.key !== 'ad'), g = giftOf(l), h = hs.find(x => FIRST.includes(x.key)) || (g ? null : hs[0]);
  if (h) return { key: h.key, line: h.line, so: '', fix: '', gift: null, where: /الإعلان/.test(h.source) ? 'ad' : /موقع/.test(h.source) ? 'site' : 'maps', pic: DRAWN.includes(h.key) || !!g };
  return g ? { key: g.key, line: g.fact, so: g.so, fix: g.fix, gift: g, where: 'ad', pic: true } : null;
}
const OWN = 'ه'; // the owner wrote it alone
// 1 = who looks after it? 2 = shall I send the picture? 3 = who answers your patients at night? 4 = the thing itself, then the picture.
// (The letters أ ب ج د were the first messages: they stay on the clinics that got them and are counted apart.)
const VERSIONS = ['1', '2', '3', '4', OWN];
// The wordings this clinic can get: we only say "I noticed something" when we did, and only offer a picture we can draw.
function versionsFor(l) { const n = noticeOf(l); return VERSIONS.filter(v => v === '3' || (n && (v === '1' || (n.pic && v === '2') || (n.gift && v === '4')))); }

const tongue = l => (isDZ(l) ? 'dz' : isJO(l) ? 'jo' : 'gulf');
const drOf = l => { const o = String(l.owner || '').trim(); return o && o.length < 30 ? ' ' + (/^(د\.|د |دكتور|دكتورة)/.test(o) ? o : 'د. ' + o) : ''; };
// Every first message: something true about them, then one question that whoever holds the phone can answer in one word.
// Nothing about our service: a name at the end says who writes, the rest is told when they ask. "ad" = their ad, by its treatment.
const NIGHT = {
  dz: ['المريض اللي يكتبلكم في الليل يلقى اللي يجاوبو ولا يستنى للصباح؟', 'كي يكتبلكم مريض من بعد ما تسكرو كاين اللي يرد عليه ولا يستنى للصباح؟'],
  gulf: ['المريض اللي يراسلكم بالليل يلقى أحد يرد عليه ولا ينتظر للصبح؟', 'لما يراسلكم مريض بعد الدوام فيه أحد يرد عليه ولا ينتظر للصبح؟'],
  jo: ['المريض اللي ببعتلكم بالليل بلاقي حدا يرد عليه ولا بستنى للصبح؟', 'لما يبعتلكم مريض بعد الدوام في حدا برد عليه ولا بستنى للصبح؟'],
};
const FIRSTS = {
  dz: {
    1: { ad: ad => [`شفت ${ad} ولقيت فيه حاجة صغيرة\nشكون المتكفل بيه عندكم باش نقولهالو؟`, `عندي ملاحظة صغيرة على ${ad}\nنقولهالك هنا ولا كاين واحد متكفل بيه؟`],
      site: () => ['دخلت لموقعكم ولقيت فيه حاجة صغيرة\nشكون المتكفل بيه عندكم باش نقولهالو؟', 'عندي ملاحظة صغيرة على موقعكم\nنقولهالك هنا ولا كاين واحد متكفل بيه؟'],
      maps: () => ['كنت نشوف صفحتكم في قوقل ولقيت فيها حاجة صغيرة\nشكون المتكفل بيها عندكم باش نقولهالو؟', 'عندي ملاحظة صغيرة على صفحتكم في قوقل\nنقولهالك هنا ولا كاين واحد متكفل بيها؟'] },
    2: { ad: ad => [`شفت ${ad} كيما يشوفو المريض\nكاين حاجة وحدة تقدر تحبسو قبل ما يكتبلكم\nنبعثلكم صورة توضحها؟`, `كي يشوف المريض ${ad}\nكاين بلاصة يقدر يحبس فيها وما يكملش\nنبعثلكم صورة توضحها؟`],
      site: () => ['دخلت لموقعكم كيما يدخل المريض\nكاين بلاصة يحبس فيها\nنبعثلكم صورة توضحها؟'],
      maps: () => ['شفت صفحتكم في قوقل كيما يشوفها المريض\nكاين حاجة وحدة تستاهل تشوفوها\nنبعثلكم صورة توضحها؟'] },
    4: 'نبعثلكم صورة كيفاش تبان للمريض؟',
  },
  gulf: {
    1: { ad: ad => [`شفت ${ad} ولقيت فيه شي صغير\nمين المسؤول عنه عندكم عشان أقوله له؟`, `عندي ملاحظة صغيرة على ${ad}\nأقولها لك هنا ولا فيه أحد مسؤول عنه؟`],
      site: () => ['دخلت موقعكم ولقيت فيه شي صغير\nمين المسؤول عنه عندكم عشان أقوله له؟', 'عندي ملاحظة صغيرة على موقعكم\nأقولها لك هنا ولا فيه أحد مسؤول عنه؟'],
      maps: () => ['كنت أشوف صفحتكم بقوقل ولقيت فيها شي صغير\nمين المسؤول عنها عندكم عشان أقوله له؟', 'عندي ملاحظة صغيرة على صفحتكم بقوقل\nأقولها لك هنا ولا فيه أحد مسؤول عنها؟'] },
    2: { ad: ad => [`شفت ${ad} مثل ما يشوفه المريض\nفيه شي واحد ممكن يوقفه قبل ما يراسلكم\nأرسل لكم صورة توضحه؟`, `لما يشوف المريض ${ad}\nفيه نقطة ممكن يوقف عندها وما يكمل\nأرسل لكم صورة توضحها؟`],
      site: () => ['دخلت موقعكم مثل ما يدخله المريض\nفيه نقطة يوقف عندها\nأرسل لكم صورة توضحها؟'],
      maps: () => ['شفت صفحتكم بقوقل مثل ما يشوفها المريض\nفيه شي واحد يستاهل تشوفونه\nأرسل لكم صورة توضحه؟'] },
    4: 'أرسل لكم صورة كيف تطلع للمريض؟',
  },
  jo: {
    1: { ad: ad => [`شفت ${ad} ولقيت فيه إشي صغير\nمين المسؤول عنه عندكم عشان أحكيله؟`, `عندي ملاحظة صغيرة على ${ad}\nأحكيلك ياها هون ولا في حدا مسؤول عنه؟`],
      site: () => ['دخلت على موقعكم ولقيت فيه إشي صغير\nمين المسؤول عنه عندكم عشان أحكيله؟', 'عندي ملاحظة صغيرة على موقعكم\nأحكيلك ياها هون ولا في حدا مسؤول عنه؟'],
      maps: () => ['كنت أتفرج على صفحتكم بجوجل ولقيت فيها إشي صغير\nمين المسؤول عنها عندكم عشان أحكيله؟', 'عندي ملاحظة صغيرة على صفحتكم بجوجل\nأحكيلك ياها هون ولا في حدا مسؤول عنها؟'] },
    2: { ad: ad => [`شفت ${ad} مثل ما بشوفه المريض\nفي إشي واحد ممكن يوقفه قبل ما يبعتلكم\nأبعتلكم صورة توضحه؟`, `لما يشوف المريض ${ad}\nفي نقطة ممكن يوقف عندها وما يكمل\nأبعتلكم صورة توضحها؟`],
      site: () => ['دخلت على موقعكم مثل ما بدخله المريض\nفي نقطة بوقف عندها\nأبعتلكم صورة توضحها؟'],
      maps: () => ['شفت صفحتكم بجوجل مثل ما بشوفها المريض\nفي إشي واحد بستاهل تشوفوه\nأبعتلكم صورة توضحه؟'] },
    4: 'أبعتلكم صورة كيف بتبين للمريض؟',
  },
};
const adName = l => { const c = careOf(l); return isDZ(l) ? `إعلانكم${c && ' تاع ' + c}` : `إعلانكم${c && ' عن ' + c}`; };
// What their ad brings: asked once they have answered, never in a first message (nobody tells a stranger).
function resultQ(l, seed = 0) {
  const t = tongue(l);
  if (!(num(l.ads) > 0)) return { dz: 'المرضى الجدد يجيوكم كثر من الأنترنت ولا من ناس يعرفوكم؟', gulf: 'المرضى الجدد يجونكم أكثر من الإنترنت ولا من ناس يعرفونكم؟', jo: 'المرضى الجداد بيجوكم أكثر من الإنترنت ولا من ناس بتعرفكم؟' }[t];
  return pick({ dz: ['اللي يكتبولكم من الإعلان يحجزو ولا بزاف يسقسيو على السعر ويروحو؟', 'الإعلان راه يجيبلكم مواعيد ولا كثر ناس يسقسيو على السعر برك؟'],
    gulf: ['اللي يراسلونكم من الإعلان يحجزون ولا كثير يسألون عن السعر ويروحون؟', 'الإعلان يجيب لكم مواعيد ولا أكثرهم يسألون عن السعر بس؟'],
    jo: ['اللي ببعتولكم من الإعلان بحجزوا ولا كثير بسألوا عن السعر وبروحوا؟', 'الإعلان بيجيبلكم مواعيد ولا أغلبهم بسألوا عن السعر بس؟'] }[t], seed);
}
const fill = (t, me, line, line2) => String(t || '').replace(/«سطر»/g, line || '«سطر»').replace(/«سطر2»/g, line2 || '«سطر2»')
  .replace(/\[(اسمي|اسمك)\]/g, me).replace(/عبد\s*ال?معي?ز/g, 'عبد المعز');

// First message. Returns { text, line, version, source: 'ai'|'free' }, text '' when we know nothing true.
function compose(l, { version, line, name } = {}) {
  const dz = isDZ(l), t = tongue(l), me = myName(name), can = versionsFor(l), own = (linesOf(l)[0] || {}).line || '';
  const v = [version, l.version].find(x => can.includes(x)) || can[0], n = noticeOf(l);
  const chosen = line && okLine(String(line), dz) ? String(line) : own;
  if (!chosen && !n) return { text: '', line: '', version: v, source: 'free' };
  const draft = t === 'jo' ? '' : str(((wordsAI(l) || {}).drafts || {})[v]); // the AI writes for Algeria and the Gulf only
  if (draft) {
    const x = fill(draft, me, chosen);
    if (!HOLE.test(x) && dialectOk(x, dz)) return { text: human(x), line: chosen, version: v, source: 'ai' };
  }
  const seed = seedOf(l.id || l.business), W = FIRSTS[t];
  const body = v === '4' ? `${n.line}\n${n.fix}\n${W[4]}` : v === '3' ? `${chosen}\n${pick(NIGHT[t], seed >>> 3)}` : pick(W[v][n.where](adName(l)), seed >>> 3);
  if (v === '3' && !chosen) return { text: '', line: '', version: v, source: 'free' };
  return { text: human(`${pick(['السلام عليكم', 'السلام عليكم ورحمة الله'], seed >>> 7)}${drOf(l)}\n${body}\n${pick([me, dz ? `معاك ${me}` : `معك ${me}`], seed >>> 5)} من بسمة رايز`), line: v === '4' ? n.line : v === '3' ? chosen : own, version: v, source: 'free' };
}
const buildMessage = (l, o) => compose(l, o).text;
const hasDrafts = l => !!(wordsAI(l) || {}).drafts;
// the AI wrote for the wrong market (the clinic's market was empty or wrong at the time)
const wrongDialect = l => { const d = (wordsAI(l) || {}).drafts; return !!d && !dialectOk(Object.values(d).map(str).join('\n'), isDZ(l)); };

const greet = l => `${{ dz: 'السلام عليكم', gulf: 'هلا', jo: 'مرحبا' }[tongue(l)]}${drOf(l)}`;
// Follow-up i (0..2) to a clinic that never answered. Each one gives something new; "did you get my message?" gives nothing.
// 0 = the thing we noticed, 1 = a test they can do alone tonight, 2 = goodbye, answered with one digit.
function buildFollowup(l, i = num(l.fu), { name } = {}) {
  const n = Math.min(Math.max(i, 0), 2), dz = isDZ(l), t = tongue(l), hi = greet(l), x = noticeOf(l), seed = seedOf(l.id || l.business), own = String(l.line2 || '').trim();
  const f = t === 'jo' ? '' : str(((wordsAI(l) || {}).followups || [])[n]);
  if (f) { const y = fill(f, myName(name), l.line, own); if (!HOLE.test(y) && dialectOk(y, dz)) return human(y); }
  if (n === 0) {
    const told = !!x && norm(l.line) === norm(x.line), next = own && okLine(own, dz) ? { line: own } : !told ? x : hooksOf(l).filter(h => !['ad', x.key].includes(h.key)).map(h => ({ line: h.line }))[0];
    if (next) return human(`${hi} ${(['1', '2'].includes(l.version) ? { dz: 'هاذي هي الحاجة اللي قلتلكم عليها', gulf: 'هذا الشي اللي قلت لكم عنه', jo: 'هاد الإشي اللي حكيتلكم عنه' } : { dz: 'حاجة صغيرة لاحظتها عندكم', gulf: 'شي صغير لاحظته عندكم', jo: 'إشي صغير لاحظته عندكم' })[t]}\n${next.line}\n${next.fix ? next.fix + '\n' : ''}${x && x.pic && next === x
      ? { dz: 'نبعثلكم الصورة؟', gulf: 'أرسل لكم الصورة؟', jo: 'أبعتلكم الصورة؟' }[t] : { dz: 'كانت على بالكم؟', gulf: 'كنتوا تدرون عنها؟', jo: 'كنتوا بتعرفوا عنها؟' }[t]}`);
    if (l.version !== '3') return human(`${hi} ${{ dz: 'سؤال واحد برك', gulf: 'سؤال واحد بس', jo: 'سؤال واحد بس' }[t]}\n${pick(NIGHT[t], seed >>> 3)}`);
    const d = isDental(l);
    return human({ dz: `${hi} سؤال واحد برك\nعلى واش تحبو يجيوكم مرضى كثر ${d ? 'الزرع ولا التقويم' : 'الليزر ولا البشرة'}؟`, gulf: `${hi} سؤال واحد بس\nوش تبون يجيكم عليه مرضى أكثر ${d ? 'الزراعة ولا التقويم' : 'الليزر ولا البشرة'}؟`,
      jo: `${hi} سؤال واحد بس\nعلى شو بدكم يجيكم مرضى أكثر ${d ? 'الزراعة ولا التقويم' : 'الليزر ولا البشرة'}؟` }[t]);
  }
  const what = isDental(l) ? (dz ? 'تبييض الأسنان' : 'التبييض') : 'الليزر';
  if (n === 1) return human({ dz: `${hi} جربو حاجة الليلة\nابعثو لعيادتكم من تيليفون آخر شحال سعر ${what} واحسبو الوقت حتى يجي الرد\nشحال طول؟`,
    gulf: `${hi} جربوا شي الليلة\nأرسلوا لعيادتكم من جوال ثاني كم سعر ${what} واحسبوا الوقت لين يجي الرد\nكم طول؟`,
    jo: `${hi} جربوا إشي الليلة\nابعتوا لعيادتكم من تلفون ثاني قديش سعر ${what} واحسبوا الوقت لحد ما يجي الرد\nقديش طول؟` }[t]);
  const yes = x && x.pic ? { dz: '1 ابعثلنا الصورة', gulf: '1 أرسل الصورة', jo: '1 ابعتلنا الصورة' } : { dz: '1 يهمنا نهدرو', gulf: '1 يهمنا نتكلم', jo: '1 بهمنا نحكي' };
  return human({ dz: `${hi} هاذي آخر رسالة مني\nجاوبوني برقم برك\n${yes.dz}\n2 ما يهمناش`, gulf: `${hi} هذي آخر رسالة مني\nردوا علي برقم بس\n${yes.gulf}\n2 ما يهمنا`, jo: `${hi} هاي آخر رسالة مني\nردوا علي برقم بس\n${yes.jo}\n2 ما بهمنا` }[t]);
}
// To a clinic that already answered us once and went quiet, asked for later, has a call today, or got our offer.
function buildNudge(l) {
  const dz = isDZ(l), at = String(l.callAt || '').match(/(\d{1,2}:\d{2})/), h = at ? (dz ? ` على ${at[1]}` : ` الساعة ${at[1]}`) : '';
  if (isJO(l)) return human(l.stage === CALL ? `مرحبا بنأكد موعدنا اليوم${h}؟` : l.stage === OFFER ? 'مرحبا شفتوا العرض اللي بعتلكم ياه؟\nإذا في إشي مش واضح بنحكي فيه 10 دقايق'
    : l.later && num(l.nudge) === 0 ? 'مرحبا حكيتولي أرجعلكم بعدين وهيني رجعت\nلسا بهمكم تزيدوا الحجوزات؟' : num(l.nudge) >= 1 ? 'مرحبا ما بدي أثقل عليكم\nنسكر الموضوع ولا بنعمل مكالمة 20 دقيقة هالأسبوع؟'
    : 'مرحبا حبيت نكمل حكينا\nبشرحلكم الفكرة بمكالمة 20 دقيقة وبدون التزام\nبكرا ولا بعد بكرا شو بناسبكم؟');
  if (l.stage === CALL) return human(dz ? `السلام عليكم نأكدو موعدنا اليوم${h}؟` : `هلا نأكد موعدنا اليوم${h}؟`);
  if (l.stage === OFFER) return human(dz ? 'السلام عليكم شفتو العرض اللي بعثتهولكم؟\nإذا كاين حاجة ماشي واضحة نهدرو عليها 10 دقايق' : 'هلا شفتوا العرض اللي أرسلته لكم؟\nإذا فيه شي مو واضح نتكلم عليه 10 دقايق');
  if (l.later && num(l.nudge) === 0) return human(dz ? 'السلام عليكم قلتولي نرجعلكم من بعد وهاني رجعت\nمازال يهمكم تزيدو الحجوزات؟' : 'هلا قلتوا لي أرجع لكم بعدين وهذاني رجعت\nلسه يهمكم تزيدون الحجوزات؟');
  if (num(l.nudge) >= 1) return human(dz ? 'السلام عليكم ما نحبش نثقل عليكم\nنخليو الموضوع ولا نديرو مكالمة 20 دقيقة هاذ السيمانة؟' : 'هلا ما أبي أثقل عليكم\nنسكر الموضوع ولا نسوي مكالمة 20 دقيقة هالأسبوع؟');
  return human(dz ? 'السلام عليكم حبيت نكملو هدرتنا\nنشرحلكم الفكرة في مكالمة 20 دقيقة وبلا التزام\nغدوة ولا بعد غدوة واش يساعدكم؟' : 'هلا حبيت نكمل كلامنا\nأشرح لكم الفكرة بمكالمة 20 دقيقة وبدون التزام\nبكرة ولا بعد بكرة وش يناسبكم؟');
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
// What our last message asked (l.said) changes what a short answer means: "no" to "does somebody answer at night?" is not a refusal,
// and "tomorrow morning" is not an appointment.
const ASKED = { night: /للصباح|للصبح/, test: /من (تيليفون|جوال|تلفون) (اخر|ثاني)/, owner: /المتكفل|متكفل بي|المسوول عن|مسوول عن/, digit: /(^|\s)1 \S+[\s\S]*\s2 ما ?(يهمنا|بهمنا)/ };
const COVERED = /(^| )(نعم|ايه|ايوا|ايوه|اي|واه|oui|yes|اكيد|طبعا|يلقي\S*|بلاقي\S*|نجاوب\S*|يجاوب\S*|تجاوب\S*|نرد|نردو|يرد|ترد|بنرد|برد|بترد|سكرتير\S*|موظف\S*|الاستقبال|استقبال|ريسبشن|بوت|البوت|كاين|24)( |$)/;
const WAITS = /(^| )(يستني\S*|ينتظر\S*|بستن\S*|يستنو|للصباح|للصبح|الصباح|الصبح|صباح|غدوه|بكره|بكرا|لبكرا|كي نحلو|لما نفتح|بس نفتح|الدوام|matin|demain|lendemain)( |$)|(^| )(ما|لا) ?(كانش|كاينش|في|فيه|حد|حدا|احد|يلقا\S*|يلقي|نردوش|نجاوبوش|نرد|بنرد)( |$)|(^| )ماكانش( |$)/;
const TOOK = /دقيق|دقايق|ساعه|ساعات|ساعتين|ثواني|ما ?رد|ما ?جاوب|مازال|لسه|لسا|طول|minute|heure/;
const guessReply = (t, l) => {
  const s = said(t).replace(HELLO, '').trim(), last = said(l && l.said), k = plainReply(t);
  if (!s || !last || STOP.some(re => re.test(s))) return k;
  if (ASKED.digit.test(last)) { const d = (s.match(/^(1|2)( |$)/) || [])[1]; if (d) return d === '1' ? 'yes' : 'no'; }
  const call = /عيط|اتصل|كلمني|كلمنا|appel/.test(s), bare = NO[0].test(s);
  if (['price', 'num', 'where', 'who'].includes(k) || (k === 'no' && !bare) || call) return k;
  if (ASKED.night.test(last)) return bare || WAITS.test(s) ? 'waits' : COVERED.test(s) ? 'covered' : k === 'time' ? '' : k;
  if (ASKED.test.test(last) && TOOK.test(s)) return 'waits';
  if (ASKED.owner.test(last) && !bare && k !== 'have' && /^(ايه |نعم |اي )?(انا|نا|معاك|معك|مدير|المدير|الدكتور|دكتور|الطبيب|طبيب|المالك|صاحب|مسوول|المسوول)( |\S|$)/.test(s)) return 'yes';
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
const hourOf = l => (String((l && l.callAt) || '').match(/\d{2}:\d{2}/) || [''])[0];
function ownHour(l, hm = hourOf(l), tz = -new Date().getTimezoneOffset()) {
  const m = /^(\d{2}):(\d{2})$/.exec(hm || ''), there = CLOCK[countryOf(l)];
  if (!m || there === undefined) return hm || '';
  const x = (((Number(m[1]) * 60 + Number(m[2]) + tz - there) % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
}
// WhatsApp Business "we'll get back to you" answers are sent by the phone, not by a person: they must not stop the follow-ups.
const AUTO = /سنرد|سوف نرد|سيتم الرد|سنتواصل|سنقوم بالرد|نرد علي\S* (في )?اقرب|(في )?اقرب (وقت|فرصه)|خارج (اوقات|ساعات)|رد (الي|تلقائي)|nous vous (repondrons|contacterons|recontacterons)|on vous repond|plus brefs delais|des que possible|(reponse|message) automatique|we will (reply|respond|get back)|we ll (reply|respond|get back)|as soon as possible|automatic (reply|message)/;
const isAutoReply = t => { const s = norm(t); return !!s && AUTO.test(s) && !/[?؟]\s*$/.test(String(t).trim()) && (s.length > 90 || !['no', 'price'].includes(guessReply(t))); };

// "Thank you", "ok", a thumbs up: nothing left to answer after we already closed politely.
const isThanks = t => /^(شكرا( لك| لكم| جزيلا)?|مشكور(ين)?|العفو|عفوا|(الله )?يبارك فيك(م)?|بارك الله فيك(م)?|(الله )?يعطيك(م)? (العافيه|الصحه)|صحيتو?|تسلم(ون|و)?|الله يسلمك(م)?|(ربي|الله) يحفظك(م)?|بالتوفيق|ربي يوفقك(م)?|تمام|حسنا|اوكي|merci( beaucoup)?|de rien|bon courage|bonne journee|thanks|thank you|ok(ay)?)?$/.test(norm(t));

// What they said, for the owner's screen: always in the owner's words, whatever the clinic's dialect.
const SAID = { waits: 'إذا قالو يستنى للصباح', covered: 'إذا قالو كاين اللي يجاوب', asks: 'إذا قالو يسقسيو على السعر برك', good: 'إذا قالو راضيين ولا معمرين', got: 'إذا قالو وصلت ولا عاود ابعث', yes: 'إذا قالو إيه ولا ابعث', price: 'إذا سقساو على السعر', later: 'إذا ماشي وقتها', who: 'إذا سقساو شكون نتوما', have: 'إذا عندهم اللي يخدملهم', no: 'إذا قالو لا', time: 'إذا عطاوك وقت للمكالمة', num: 'إذا سقساو منين جبت رقمهم', where: 'إذا سقساو وين راكم' };
// Ready answers for the usual replies, for when the AI hasn't written one. The aim is always the 20-minute call, never a price
// or a sale in the chat, with no pressure. "Clients" says the truth: we are new.
const FR_WORDS = /(^| )(je|vous|nous|on|le|la|les|est|oui|non|merci|bonjour|bonsoir|svp|pour|quel|quels|combien|avez|avons|deja|msg|message|renvoie|pas|qui|agence|prix|tarifs?)( |$)/;
const inFrench = t => !/[\u0621-\u064A]/.test(String(t || '')) && FR_WORDS.test(said(t));
function quickReplies(l) {
  const dz = isDZ(l), at = whenOf(l.replyText), n = noticeOf(l), jo = isJO(l), q = resultQ(l, seedOf(l.id || l.business) >>> 3);
  // what we noticed, said once: after a message that already told it, only what it means for the patient is left to say
  const told = !!n && norm(l.said || '').includes(norm(n.line)), extra = !n ? '' : told ? n.so : [n.line, n.so].filter(Boolean).join('\n');
  const pic = n && n.pic && /صوره/.test(norm(l.said || '')) ? { dz: ' هاهي الصورة', gulf: ' هذي الصورة', jo: ' هاي الصورة' }[tongue(l)] : '';
  const T = dz && inFrench(l.replyText) ? [
    ['asks', 'Je vois docteur souvent ce n\'est pas le prix c\'est ce que la pub promet au patient\nJe vous montre en 20 minutes ce que je changerais pour avoir de vrais rendez-vous\nDemain ou après-demain ça vous va ?'],
    ['good', 'Très bien docteur ça fait plaisir\nEt s\'il y avait un soin où vous aimeriez avoir plus de patients ce serait lequel ?'],
    ['got', `Merci pour votre retour\nJe suis de BasmaRise on aide les cabinets à remplir leur agenda grâce à la publicité\n${num(l.ads) > 0 ? 'Votre pub vous ramène des rendez-vous ou surtout des gens qui demandent le prix ?' : 'Vos nouveaux patients viennent plutôt d\'internet ou du bouche à oreille ?'}`],
    ['waits', 'Merci pour votre franchise\nEt ceux qui attendent jusqu\'au matin reviennent prendre rendez-vous ou beaucoup ne répondent plus ?'],
    ['covered', 'Très bien\nEt ceux qui demandent le prix prennent rendez-vous ensuite ou beaucoup disparaissent ?'],
    ['yes', n && n.pic ? 'Merci pour votre retour\nJe vous envoie l\'image ici\nCeux qui vous écrivent prennent rendez-vous ou beaucoup demandent juste le prix ?' : 'Merci pour votre retour\nLe plus simple c\'est que je vous montre ça en 20 minutes sans engagement\nDemain ou après-demain ça vous va ?'],
    ['price', 'Ça dépend du nombre de rendez-vous que vous voulez en plus\nOn regarde votre situation en 20 minutes et je vous donne un prix clair\nDemain ou après-demain ça vous va ?'],
    ['later', 'Je comprends docteur\nJuste pour ne pas revenir au mauvais moment c\'est le sujet qui ne vous intéresse pas ou seulement le timing ?'],
    ['who', 'BasmaRise on aide les cabinets à remplir leur agenda grâce à la publicité\nOn débute et on prend peu de cabinets pour bien suivre chacun\nIl vous reste des créneaux vides dans la semaine ou l\'agenda est plein ?'],
    ['have', 'Très bien que quelqu\'un s\'en occupe\nAvec ça l\'agenda est plein toute la semaine ou il reste des créneaux vides ?'],
    ['time', at.time ? 'Parfait c\'est noté\nJe vous appelle sur quel numéro ?' : 'Parfait\nÀ quelle heure je vous appelle ?'],
    ['num', 'Le numéro du cabinet est public sur internet\nJ\'ai remarqué quelque chose qui peut vous amener plus de rendez-vous et je voulais vous le dire\nSi vous ne voulez pas de messages dites-le moi et j\'arrête'],
    ['where', 'On travaille à distance par téléphone et internet\nJe vous montre en 20 minutes ce que je ferais pour votre cabinet\nDemain ou après-demain ça vous va ?'],
    ['no', 'Pas de souci docteur merci pour votre réponse\nBonne continuation'],
  ] : dz ? [
    ['asks', 'فهمتك وهذا ماشي ديما مشكل سعر غالبا الإعلان ما يعطيش للمريض علاش يختاركم\nنوريك في 20 دقيقة واش نبدلو باش يجيوكم ناس يحجزو بصح\nغدوة ولا بعد غدوة واش يساعدك؟'],
    ['good', 'مليح ربي يزيد\nوإذا كاين علاج تحبو يجيكم عليه مرضى كثر واش يكون؟'],
    ['waits', 'صحيت على الصراحة\nواللي يستنى حتى للصباح يرجع يكمل الحجز ولا بزاف يسكتو؟'],
    ['covered', 'مليح بزاف\nواللي يسقسي على السعر يحجز من بعد ولا كاين بزاف يروحو؟'],
    ['got', `صحيت على الرد\nسؤال واحد برك باش نفهم وضعكم\n${q}`],
    ['yes', `صحيت على الرد${pic}\n${extra || 'سؤال صغير باش ما نهدرش في الهوا'}\n${q}`],
    ['price', 'السعر يتبدل من عيادة لعيادة على حساب شحال من حجز تحوسو تزيدو\nنهدرو 20 دقيقة نشوف وضعكم ونعطيك رقم واضح\nغدوة ولا بعد غدوة واش يساعدك؟'],
    ['later', 'مفهوم ماشي مشكل ونحترم وقتك\nبرك باش ما نرجعلكش في وقت غالط الموضوع ما يهمكش ولا غير الوقت ماشي مناسب؟'],
    ['who', 'سؤال في محلو\nحنا بسمة رايز نعاونو العيادات تعمر مواعيدها بالإعلانات ومازلنا في البداية ونبداو مع عدد قليل باش نعطيو كل وحدة وقتها\nكاين أيام تبقى فيها مواعيد فارغة عندكم ولا راكم معمرين؟'],
    ['have', 'مليح بلي عندكم اللي متكفل بيها\nوالمواعيد اللي تجيكم منو راهي تعمر السيمانة كامل ولا تبقى أوقات فارغة؟'],
    ['time', at.time ? 'صحيت نأكدو الموعد\nعلى واش من رقم نعيطلك؟' : 'مليح\nعلى واش من ساعة نعيطلك؟'],
    ['num', 'رقم العيادة لقيتو منشور على الأنترنت\nلاحظت حاجة تنقصلكم الحجوزات وحبيت نقولهالك\nوإذا ما تحبش نراسلكم قولي برك ونحبس'],
    ['where', 'خدمتنا كامل عن بعد في التيليفون والأنترنت\nنوريك واش نقدر ندير لعيادتك في 20 دقيقة وبلا التزام\nغدوة ولا بعد غدوة واش يساعدك؟'],
    ['no', 'مفهوم وصحيت على الصراحة\nما نزيدش نقلقكم وإذا احتجتو حاجة راني هنا'],
  ] : jo ? [
    ['asks', 'واضح وغالبا المشكلة مش بالسعر الإعلان ما بعطي المريض سبب يختاركم\nبفرجيك في 20 دقيقة شو بنغير عشان يجيكم ناس تحجز فعلا\nبكرا ولا بعد بكرا شو بناسبك؟'],
    ['good', 'ما شاء الله الله يزيدكم\nوإذا في خدمة بدكم يجيكم عليها ناس أكثر شو بتكون؟'],
    ['waits', 'بشكرك على الصراحة\nواللي بستنى للصبح برجع يكمل الحجز ولا كثير بسكتوا؟'],
    ['covered', 'ممتاز ما شاء الله\nواللي بسأل عن السعر بحجز بعدها ولا كثير بروحوا؟'],
    ['got', `يعطيك العافية على الرد\nسؤال واحد بس عشان أفهم وضعكم\n${q}`],
    ['yes', `يعطيك العافية على الرد${pic}\n${extra || 'سؤال بسيط بس عشان أفهم وضعكم'}\n${q}`],
    ['price', 'السعر بختلف من عيادة لعيادة حسب كم حجز بدكم تزيدوا\nبنحكي 20 دقيقة بشوف وضعكم وبعطيك رقم واضح\nبكرا ولا بعد بكرا شو بناسبك؟'],
    ['later', 'مفهوم وبحترم وقتك\nبس عشان ما أرجعلك بوقت غلط الموضوع ما بهمك ولا بس الوقت مش مناسب؟'],
    ['who', 'سؤال بمحله\nإحنا بسمة رايز بنساعد العيادات تعبي مواعيدها بالإعلانات ولسا إحنا بالبداية وبنبدأ مع عدد قليل عشان نعطي كل عيادة وقتها\nفي أيام بضل فيها مواعيد فاضية عندكم ولا جدولكم مليان؟'],
    ['have', 'منيح إنه عندكم حدا ماسكها\nوالمواعيد اللي بتيجيكم منه بتعبي الأسبوع كله ولا بضل في أوقات فاضية؟'],
    ['time', at.time ? 'ممتاز بنأكد الموعد\nعلى أي رقم بتصل فيك؟' : 'ممتاز\nأي ساعة بتناسبك أتصل فيك؟'],
    ['num', 'رقم العيادة لقيته منشور على الإنترنت\nلاحظت إشي بضيع عليكم حجوزات وحبيت أحكيلك ياه\nوإذا ما بدكم أبعتلكم احكولي وبوقف'],
    ['where', 'شغلنا كله عن بعد وأونلاين\nبفرجيك شو بقدر أعمل لعيادتك في 20 دقيقة وبدون التزام\nبكرا ولا بعد بكرا شو بناسبك؟'],
    ['no', 'مفهوم وبشكرك على الصراحة\nما بزعجكم مرة ثانية وإذا احتجتوا إشي أنا موجود'],
  ] : [
    ['asks', 'واضح وغالبا المشكلة مو بالسعر الإعلان ما يعطي المريض سبب يختاركم\nأوريك في 20 دقيقة وش نغير عشان يجيكم ناس يحجزون فعلا\nبكرة ولا بعد بكرة وش يناسبك؟'],
    ['good', 'ما شاء الله الله يزيدكم\nوإذا فيه خدمة تبون يجيكم عليها ناس أكثر وش تكون؟'],
    ['waits', 'أشكرك على الصراحة\nواللي ينتظر للصبح يرجع يكمل الحجز ولا كثير يسكتون؟'],
    ['covered', 'ممتاز ما شاء الله\nواللي يسأل عن السعر يحجز بعدها ولا كثير يروحون؟'],
    ['got', `يعطيك العافية على الرد\nسؤال واحد بس عشان أفهم وضعكم\n${q}`],
    ['yes', `يعطيك العافية على الرد${pic}\n${extra || 'سؤال بسيط بس عشان أفهم وضعكم'}\n${q}`],
    ['price', 'السعر يختلف من عيادة لعيادة حسب كم حجز تبون تزيدون\nنتكلم 20 دقيقة أشوف وضعكم وأعطيك رقم واضح\nبكرة ولا بعد بكرة وش يناسبك؟'],
    ['later', 'مفهوم وأحترم وقتك\nبس عشان ما أرجع لك بوقت غلط الموضوع ما يهمك ولا بس الوقت مو مناسب؟'],
    ['who', 'سؤال بمحله\nحنا بسمة رايز نساعد العيادات تعبي مواعيدها بالإعلانات وتونا في البداية ونبدأ مع عدد قليل عشان نعطي كل وحدة وقتها\nفيه أيام تبقى فيها مواعيد فاضية عندكم ولا جدولكم مليان؟'],
    ['have', 'زين إن عندكم اللي ماسكها\nوالمواعيد اللي تجيكم منه تعبي الأسبوع كله ولا تبقى أوقات فاضية الحين؟'],
    ['time', at.time ? 'ممتاز نأكد الموعد\nأرسل لك رابط المكالمة قبلها بشوي' : 'ممتاز\nأي ساعة تناسبك وأرسل لك رابط المكالمة؟'],
    ['num', 'رقم العيادة لقيته منشور على الإنترنت\nلاحظت شي يضيع عليكم حجوزات وحبيت أقوله لك\nوإذا ما تبون أرسل لكم قولوا لي وأوقف'],
    ['where', 'خدمتنا كلها عن بعد وأونلاين\nأوريك وش أقدر أسوي لعيادتك في 20 دقيقة وبدون التزام\nبكرة ولا بعد بكرة وش يناسبك؟'],
    ['no', 'مفهوم وأشكرك على الصراحة\nما أزعجكم مرة ثانية وإذا احتجتوا شي أنا موجود'],
  ];
  const kind = guessReply(l.replyText, l), out = T.map(([k, t]) => ({ kind: k, when: SAID[k], text: human(t) }));
  return kind ? [...out.filter(x => x.kind === kind), ...out.filter(x => x.kind !== kind)] : out; // the likely one first
}
const emailSubject = l => isDZ(l) ? (num(l.ads) > 0 ? 'ملاحظة صغيرة على إعلانكم' : 'ملاحظة صغيرة على عيادتكم') : (num(l.ads) > 0 ? 'ملاحظة سريعة على إعلانكم' : 'ملاحظة سريعة على عيادتكم');
// An email needs a way out for the reader and a name at the end (the greeting and the name of the message itself are not repeated).
const emailBody = (l, text, name) => { const t = String(text || '').replace(/\n[^\n]{2,30} من بسمة رايز\s*$/, ''); return `${/^(السلام عليكم|هلا|مرحبا)/.test(t) ? '' : 'السلام عليكم\n\n'}${t}\n\n${isDZ(l) ? 'إذا الموضوع ما يهمكمش قولولي وما نزيدش نبعثلكم' : 'إذا الموضوع ما يهمكم قولوا لي وما أرسل لكم مرة ثانية'}\n\n${myName(name)}\nبسمة رايز`; };

/* ---------- lists of the day ---------- */
const qFailed = l => ['q1', 'q2', 'q3'].some(k => l[k] === '0' || l[k] === 'false');
const daysSince = (d, t = today()) => d ? daysBetween(d, t) : Infinity;
// Before this day the ad check missed clinics that do run ads: a "0" written then is not believed, the clinic is checked again.
const TRUST_NO_ADS = '2026-12-22';
const adsState = l => !l || !l.adsAt ? 'unknown' : num(l.ads) > 0 ? 'yes' : String(l.adsAt) < TRUST_NO_ADS ? 'unknown' : 'no';
// Only clinics whose ads were checked in the Ad Library and are running now (checked in the last 14 days) are ready to send.
const adsFresh = (l, t) => adsState(l) === 'yes' && daysSince(l.adsAt, t) <= 14;
const isNew = l => (l.stage || NEW) === NEW && !qFailed(l);
// touchedToday = called today and nobody answered: its turn is tomorrow.
const touchedToday = (l, t = today()) => String(l.lastTouch || '') >= t;
const readyToSend = (leads, t = today()) => leads.filter(l => isNew(l) && adsFresh(l, t) && !touchedToday(l, t) && reachable(l) && buildMessage(l));
const needAdsCheck = (leads, t = today()) => leads.filter(l => isNew(l) && adsState(l) !== 'no' && !adsFresh(l, t) && reachable(l));
const isDue = (l, t) => (!l.next || l.next <= t) && !(l.fuAt >= t);
const followupsDue = (leads, t = today()) => leads.filter(l => l.stage === SENT && isDue(l, t) && reachable(l)).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
const repliesWaiting = leads => leads.filter(l => l.answered !== '1' && (l.stage === REPLIED || ([CALL, OFFER].includes(l.stage) && l.replyAt && l.replyText))).sort((a, b) => (b.replyAt || '').localeCompare(a.replyAt || ''));
// They answered us before, we answered back, and nothing happened since: the closest clinics to a first client.
const warmDue = (leads, t = today()) => leads.filter(l => ((l.stage === REPLIED && l.answered === '1') || l.stage === OFFER) && isDue(l, t)).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
// A booked call stays in the list from its day until its result is written: a call nobody closed is never forgotten.
const callTime = l => (hourOf(l) ? String(l.callAt).slice(0, 11) + ownHour(l) : String(l.callAt || l.next || ''));
const callsBooked = leads => leads.filter(l => l.stage === CALL).sort((a, b) => callTime(a).localeCompare(callTime(b)));
const callsToday = (leads, t = today()) => callsBooked(leads).filter(l => callTime(l).slice(0, 10) <= t);

/* ---------- pace ---------- */
const usageOf = d => ({ wa: num(d && d.wa), ms: num(d && d.ms), ig: num(d && d.ig), em: num(d && d.emails), sms: num(d && d.sms), tel: num(d && d.tel), web: num(d && d.web) });
// A careful number of messages a day per channel: our own estimate to keep the accounts healthy, not an official limit.
// WhatsApp starts at 20 and goes up by 5 with each day already worked, up to 50.
function capsFor(days = [], day = today()) {
  const wa = d => num(d.wa) || (CH_ORDER.some(k => num(d[k])) || num(d.emails) ? 0 : num(d.count) + num(d.followups)); // before channels were counted, everything was WhatsApp
  const worked = days.filter(d => d.date < day && daysBetween(d.date, day) <= 21 && wa(d) >= 10).length;
  return { wa: Math.min(50, 20 + 5 * worked), ms: CH.ms.cap, ig: CH.ig.cap, em: CH.em.cap, sms: CH.sms.cap };
}
const gotReply = l => [REPLIED, CALL, OFFER, WON].includes(l.stage) || !!l.replyAt;
// Which wording to send next: try them evenly, then mostly the one that gets the most replies.
// Sent with a wording we no longer use (or none was noted): never compared with today's.
const oldWords = l => !!l.sent && !VERSIONS.includes(l.version);
function pickVersion(leads, seed = 0, can = VERSIONS.slice(0, 4)) {
  const s = can.map(v => { const x = leads.filter(l => l.sent && l.version === v); return { v, n: x.length, r: x.filter(gotReply).length }; });
  const least = [...s].sort((a, b) => a.n - b.n)[0], best = [...s].sort((a, b) => b.r / (b.n || 1) - a.r / (a.n || 1))[0];
  return least.n < 25 || !best.r || seed % 5 === 0 ? least.v : best.v;
}

// Reading the numbers: compare yourself with yourself, find where it breaks. Only said when there is enough to say it.
// by = replies per group of clinics (version, channel, market): [{ x, s: sent, r: replied }], the same counting everywhere.
const replyBy = (leads, key, vals) => { const sent = leads.filter(l => l.sent); return vals.map(x => { const s = sent.filter(l => key(l) === x); return { x, s: s.length, r: s.filter(gotReply).length }; }); };
const versionOf = l => l.version || '';
function insights(leads) {
  const sent = leads.filter(l => l.sent), replied = sent.filter(gotReply), calls = leads.filter(l => [CALL, OFFER, WON].includes(l.stage)), out = [];
  if (sent.length >= 50 && !replied.length) out.push(`${sent.length} رسالة بلا حتى رد: المشكل في الرسالة ولا في القناة. قصر الرسالة، بدل السؤال اللخر، ولا جرب قناة ثانية`);
  else if (sent.length >= 30 && replied.length / sent.length < 0.05) out.push(`الردود قليلة (${replied.length} من ${sent.length}). شوف السطر الأول: لازم يكون حاجة حقيقية على العيادة`);
  if (replied.length >= 5 && !calls.length) out.push(`عندك ${cnt(replied.length, 'reply')} وحتى مكالمة: المشكل من بعد الرد. جاوب في ساعة واقترح وقتين للمكالمة`);
  if (leads.filter(l => guessReply(l.replyText, l) === 'price').length >= 3 && !calls.length) out.push('بزاف يسقسو على السعر وما يحجزوش: ما تعطيش رقم في الرسالة، رجعها لمكالمة 20 دقيقة');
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
  if (m.said) r.said = String(m.said).slice(0, 900); // our last words to them: needed to answer well when they reply
  // a message that left on WhatsApp proves the number (m.wa = the number WhatsApp itself reported). m.page: sent from their Facebook page, maybe to another number
  const onWa = digitsOf(m.wa) || (m.ch === 'wa' && !m.page && ['sent', 'follow', 'nudge', 'answered'].includes(m.what) ? contactsOf(l).wa : '');
  if (onWa) { r.waOk = onWa; r.waNo = noWa(l).filter(n => n !== onWa).join(','); r.dead = deadOf(l).filter(k => k !== 'wa').join(','); }
  const again = String(l.fuAt || '') >= day;
  switch (m.what) {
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
      const far = [CALL, OFFER, WON].includes(st), text = String(m.text || '').slice(0, 2000); // past the reply already: the stage stays, their message still waits for an answer
      if (CH[m.ch]) r.channel = CH[m.ch].name; // we answer where they wrote
      if (text && !(text === l.replyText && l.answered === '')) { r.replyText = text; note('رد: ' + text.slice(0, 300)); }
      if (text || !l.replyAt) r.replyAt = m.at || new Date().toISOString();
      Object.assign(r, { stage: far ? st : REPLIED, sent: l.sent || day, next: far ? l.next || '' : day, lastTouch: day, answered: st === WON ? '1' : '', nudge: '', later: '' });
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
  dialectOf, dialectOk, human, myName, monthOf, NO_SITE_CLAIM, hooksOf, openersOf, careOf, giftOf, noticeOf, OWN, VERSIONS, versionsFor, linesOf, compose, buildMessage, buildFollowup, buildNudge, quickReplies, guessReply, whenOf, hourOf, ownHour, isAutoReply, isThanks, hasDrafts, wrongDialect, aiOf,
  emailSubject, emailBody, qFailed, isNew, isDue, adsState, adsFresh, readyToSend, needAdsCheck, followupsDue, repliesWaiting, warmDue, callsBooked, callsToday, usageOf, capsFor, gotReply, pickVersion, touchedToday, replyBy, versionOf, oldWords, insights, applyMark,
};
