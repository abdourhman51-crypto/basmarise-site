// Reads a clinic's running ad (text from Meta Ad Library + where the button sends people + the site check)
// and returns plain facts about its weak spots: hook, offer, urgency, call to action, copy, destination.
// Facts only, in simple Arabic, joined by " | ". Free: no AI, no network.

const has = (re, s) => re.test(s);
const PHONE = /(?:\+\d{11,13}|\b0\d{8,9}\b)/g;

function firstLine(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  const cut = s.split(/(?<=[.!؟?])\s|[•📍📞🕘✅👉]/u)[0] || s;
  return cut.slice(0, 90).trim();
}

function facts(lead) {
  const text = String((lead && lead.adText) || '').split(/\n---\n/)[0].trim();
  const cta = String((lead && lead.adCta) || '');
  const site = String((lead && lead.siteCheck) || '');
  const out = [];
  if (!text) return '';
  const low = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean).length;
  const hook = firstLine(text);

  // Hook: the first words decide if the patient keeps reading.
  if (has(/^(\W*)(bienvenue|bienvenu|welcome|bonjour|salam|السلام|مرحبا|أهلا|اهلا|cabinet|clinique|centre|عيادة|مركز)/iu, hook)) {
    out.push(`الإعلان يبدا بـ«${hook.slice(0, 45)}»: ترحيب واسم العيادة، ماشي الوجع ولا النتيجة اللي يحوس عليها المريض`);
  } else if (!has(/[?؟]|\d|%|sourire|douleur|dent|ابتسام|ألم|الم|سن|أسنان|اسنان|ضرس|بشر|بشرة|peau|rides|تجاعيد|شعر/i, hook)) {
    out.push(`أول سطر في الإعلان «${hook.slice(0, 45)}» ما يمسّش مشكل المريض ولا النتيجة`);
  }

  // Offer and price.
  const offer = has(/(\d+\s*(da|dzd|dinars?|دج|د\.ج|ريال|sar|aed|درهم|€)|%|promo|réduction|reduction|remise|offre|gratuit|offert|free|خصم|تخفيض|عرض|مجان|هدية|باقة)/i, low);
  if (!offer) out.push('ما فيهش عرض ولا سعر واضح يخلي المريض يتحرك');

  // Urgency: a reason to book now.
  if (!has(/(limité|limite|places|jusqu|seulement|aujourd|cette semaine|ce mois|derniers?|dernières?|vite|maintenant|محدود|لمدة|آخر|اخر|غير هاد|هذا الشهر|هاد الشهر|اليوم|قبل)/i, low)) {
    out.push('ما فيهش سبب يخلي المريض يحجز دروك (مدة محدودة، أماكن قليلة)');
  }

  // Call to action written in the text.
  if (!has(/(réserv|reserv|rendez|rdv|appel|contact|écri|ecri|envoy|cliqu|book|call|احجز|احجزي|حجز|اتصل|اتصلي|عيط|راسل|ابعث|ابعثي|كلمنا|تواصل|اضغط)/i, low)) {
    out.push('النص ما يقولش للمريض واش يدير (احجز، ابعث رسالة)');
  }

  // Copy: info dump vs selling the result.
  const phones = (text.match(PHONE) || []).length;
  if (has(/(adresse|horaires|📍|🕘|العنوان|أوقات|اوقات)/i, text) && phones >= 2) {
    out.push('نص الإعلان معمّر عنوان وأرقام وأوقات، وما يبيعش النتيجة');
  }
  if (!has(/(sourire|résultat|resultat|avant|après|apres|confiance|naturel|transform|ابتسام|نتيجة|نتائج|قبل و ?بعد|ثقة|طبيعي|جمال|تحول)/i, low)) {
    out.push('ما يهدرش على النتيجة والتحول اللي يحوس عليه المريض (ابتسامة، ثقة، شكل)');
  }
  if (words > 90) out.push(`نص الإعلان طويل (${words} كلمة)، المريض يقرا السطر الأول برك`);
  else if (words < 8) out.push('نص الإعلان قصير بزاف وما يشرحش العرض');

  // Destination and landing page.
  if (/ماسنجر|واتساب|إنستغرام/.test(cta) && /صفحة حجز|حجز أونلاين/.test(site)) out.push(`الإعلان يودي لـ${cta} والموقع فيه حجز: المريض يسقسي وما يوصلش للحجز`);
  if (/الموقع/.test(cta)) {
    if (/ثقيلة|خذات|ما تحلّش|ما يتحلش|خطأ/.test(site)) out.push('الإعلان يودي لموقع ثقيل ولا فيه مشكل: دراهم الإعلان تروح قبل ما الصفحة تتحل');
    if (/ما لقيناش بيكسل/.test(site)) out.push('الإعلان يودي للموقع والموقع بلا بيكسل ميتا: ما تعرفش واش من إعلان جاب حجز');
  }

  // Same ads for a long time = tired creative.
  const since = Date.parse(String((lead && lead.adsSince) || ''));
  if (since) {
    const days = Math.floor((Date.now() - since) / 864e5);
    if (days > 90) out.push(`أقدم إعلان شغال من ${Math.round(days / 30)} شهور: نفس الإعلان يتعب والمرضى يولّيو ما يشوفوهش`);
  }
  return out.join(' | ');
}

module.exports = { facts };
