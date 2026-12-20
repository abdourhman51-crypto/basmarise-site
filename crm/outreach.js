// BasmaRise CRM · outreach module: daily sending queue, follow-ups, numbers, and lead import (Apify / CSV).
// Method: "Your First 100 Messages" — one personal line per clinic, 4-part message under 40 words,
// one message at a time (no bulk sending), follow-ups after 2, 5 and 9 days, then stop.
(() => {
'use strict';
const C = window.CRM;
const { $, esc, today, num, api, load, save, db, render, form, close } = C;

const CHANNELS = ['إنستغرام (حسابي)', 'إنستغرام (الوكالة)', 'إيميل', 'واتساب', 'مكالمة'];
const FU_DAYS = [2, 5, 9];
const DAILY_NEW = 12;
const set = JSON.parse(localStorage.getItem('br-outreach') || '{}');
const saveSet = () => localStorage.setItem('br-outreach', JSON.stringify(set));
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const DEFAULT_MEET = 'https://basmarise.com/booking.html';
let cfg = {}; // settings row (server)
const me = () => cfg.name || set.name || '[اسمك]';
const meet = () => cfg.meet || DEFAULT_MEET;
const parseAI = s => { if (!s) return null; try { const o = typeof s === 'object' ? s : JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const loadCfg = async () => { try { await load('settings'); } catch { db.settings = db.settings || []; } cfg = (db.settings && db.settings[0]) || {}; };
const CHECKLIST = ['مجال واحد وخدمة وحدة بجملة', 'واتساب البزنس جاهز', 'إنستغرام الوكالة: بايو وست بوستات', 'رابط الحجز شغّال، ورابط الاجتماع جاهز، والرد سريع', 'جملتك بسطر: نساعد عيادات الأسنان والتجميل على إن رسائل الإعلانات تصير مواعيد مؤكدة'];
const getChecks = () => { try { return JSON.parse(localStorage.getItem('br-checklist') || '[]'); } catch { return []; } };
const REPLY_TYPES_MEET = ['ايه ابعت', 'اختار وقت', 'ابعت التفاصيل'];

// Poll a lead field (ai / aiReply) until its JSON has a newer `at` (n8n writes it back in 1-4 min). Max 6 minutes.
async function pollAI(id, field, beforeAt, onTick) {
  const hash = location.hash;
  for (let i = 0; i < 45; i++) {
    await sleep(8000);
    if (location.hash !== hash) return false;
    onTick && onTick(i);
    await load('leads');
    const p = parseAI((db.leads.find(x => x.id === id) || {})[field]);
    if (p && String(p.at || '') > String(beforeAt || '')) return true;
  }
  return false;
}
const hi = l => { const o = String(l.owner || '').trim(); return o ? `هلا ${/^(د\.|د |دكتور|دكتورة)/.test(o) ? o : 'د. ' + o}` : 'هلا'; };
const dot = s => { s = String(s || '').trim(); return s && !/[.!؟?]$/.test(s) ? s + '.' : s; };

/* ---------- messages (Gulf white dialect, < 40 words, no price, no link, no invented results) ---------- */
const MSG = {
  'أ': l => `${hi(l)}، معك ${me()} من بسمة رايز. ${dot(l.line)} نشتغل مع عيادات الأسنان والتجميل على إن رسائل الإعلانات تتحول لمواعيد مؤكدة بدل ما تضيع. تحب أرسل لك الفكرة بدقيقة؟`,
  'ب': l => `${hi(l)}، معك ${me()} من بسمة رايز. ${dot(l.line)} سؤال سريع: الرسائل اللي توصلكم من الإعلانات، مين يرد عليها عندكم، الاستقبال ولا شخص مخصص لها؟`,
  'ج': l => `${hi(l)}، معك ${me()} من بسمة رايز. نساعد عيادات الأسنان والتجميل تحوّل رسائل الإعلانات لمواعيد. ${dot(l.line)} وعندي فكرة تناسبكم، عندك 20 دقيقة هالأسبوع أشرحها لك؟`,
};
const FU = [
  l => `${hi(l)}، بس حبيت أتأكد إن رسالتي وصلتك. أدري إنكم مشغولين.`,
  l => `${hi(l)}، فكرة سريعة لفتت نظري عندكم: ${l.line2 ? dot(l.line2) : '[ملاحظة ثانية عن العيادة]'} إذا تحب، أشرح لك كيف في 20 دقيقة.`,
  l => `${hi(l)}، هذي آخر رسالة مني عشان ما أزعجك. إذا الموضوع مو أولوية الحين ولا يهمك، وإذا حبيت نتكلم بأي وقت أنا موجود هنا.`,
];
const YES = `تسلم. باختصار: كثير من رسائل الإعلانات تضيع قبل ما تصير موعد، وفيه مرضى يحجزون وينسون. إحنا نرتب الرد السريع والتذكير والمتابعة لين يحضر المريض. أسهل أشرحها في مكالمة 20 دقيقة وأوريك مثال. يناسبك بكرة الصبح ولا بعده المسا؟`;
const REPLIES = [
  ['مين معي؟ / من وين جبت حسابي؟', `معك ${'{me}'} من بسمة رايز. لقيت عيادتكم على خرائط جوجل. نشتغل مع عيادات الأسنان والتجميل على تحويل رسائل الإعلانات لمواعيد، وحبيت أسألك سؤال واحد إذا تسمح لي.`],
  ['كم السعر؟', 'سؤال في محله. السعر يعتمد على وضعكم وش تبون بالضبط، وما أحب أعطيك رقم بالهوا. مكالمة 20 دقيقة وتطلع منها برقم واضح. يناسبك بكرة ولا بعده؟'],
  ['أرسل لي التفاصيل', YES],
  ['عندنا أحد / عندنا وكالة', 'ممتاز، يعني عارفين قيمة الموضوع. ما أبي آخذ مكان أحد. إذا بيوم حبيتوا تسمعون رأي ثاني أو تقارنون، أنا موجود.'],
  ['كلمني بعدين / الشهر الجاي', 'أكيد. متى يناسبك أرجع أكلمك، أول الشهر؟'],
  ['مو مهتم / لا شكراً', 'ولا يهمك، شكراً على وقتك وبالتوفيق.'],
];
const emailSubject = l => `سؤال سريع عن ${l.business}`;
const emailBody = (l, text) => `${text}\n\n${me()}\nبسمة رايز · basmarise.com\n\nإذا ما يناسبك هالنوع من الرسائل، رد بكلمة "لا" وما راح أرسل لك مرة ثانية.`;
const firstMsg = l => {
  const d = (parseAI(l.ai)?.result?.drafts || {})[l.version || 'أ'];
  return d ? String(d).replace(/«سطر»/g, dot(l.line) || '[السطر الشخصي]') : MSG[l.version || 'أ'](l);
};
const fuText = l => {
  const n = Math.min(num(l.fu), 2), f = (parseAI(l.ai)?.result?.followups || [])[n];
  return f ? String(f).replace(/«سطر2»/g, l.line2 ? dot(l.line2) : '[ملاحظة ثانية]') : FU[n](l);
};
const isIG = ch => /إنستغرام/.test(ch || '');
const igUrl = h => h ? `https://ig.me/m/${encodeURIComponent(h)}` : '';
const igProfile = h => h ? `https://www.instagram.com/${encodeURIComponent(h)}/` : '';
const words = t => String(t).trim().split(/\s+/).length;

// The 50-50 split of the course: first 50 clinics get version أ, the next 50 version ب.
const nextVersion = () => (db.leads.filter(l => l.sent).length < 50 ? 'أ' : 'ب');
const mkt = l => l.market || 'الخليج';
const isDZ = l => l.market === 'الجزائر' || !!l.whatsapp;
const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '213' + d.slice(1); else if (d.length === 9) d = '213' + d; return d; };
const waHref = (l, text) => { const n = waNum(l.whatsapp || l.phone); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text || '')}` : ''; };
const defaultChannel = (l, i) => isDZ(l) && l.whatsapp ? 'واتساب' : l.instagram ? (i % 2 ? CHANNELS[1] : CHANNELS[0]) : l.email ? 'إيميل' : '';

async function bump(field, d = 1) {
  await load('outreach');
  const o = db.outreach.find(x => x.date === today()) || { date: today() };
  await save('outreach', { ...o, [field]: String(Math.max(0, num(o[field]) + d)) });
}
const copy = t => navigator.clipboard.writeText(t).catch(() => {});

async function markSent(l, patch) {
  const t = today();
  await save('leads', { ...l, ...patch, stage: 'تواصلنا', sent: t, fu: '0', next: addDays(t, FU_DAYS[0]), lastTouch: t, source: l.source || (isIG(patch.channel) ? 'إنستغرام' : patch.channel === 'واتساب' ? 'واتساب' : 'إيميل') });
  await bump('count');
}
async function markFollow(l) {
  const n = num(l.fu) + 1, t = today();
  if (n >= 3) await save('leads', { ...l, fu: '3', stage: 'ما زبط', next: addDays(t, 90), lastTouch: t, notes: [l.notes, `${t}: آخر متابعة، نرجع له بعد 3 شهور برسالة جديدة`].filter(Boolean).join('\n') });
  else await save('leads', { ...l, fu: String(n), next: addDays(l.sent || t, FU_DAYS[n]), lastTouch: t });
  await bump('followups');
}
async function markReplied(l) {
  await save('leads', { ...l, stage: 'رد علينا', next: today(), lastTouch: today(), answered: '' });
  await bump('replies');
}

async function applyReply(l, r) {
  const t = today(), type = (r && r.type) || '', patch = { answered: '1', lastTouch: t };
  if (type === 'مش مهتم') patch.stage = 'ما زبط';
  else if (type === 'عندنا وكالة') { patch.stage = 'ما زبط'; patch.next = addDays(t, 90); }
  else if (type === 'بعدين') {
    const d = (r && r.laterDate) || l.later || prompt('متى نرجع له؟ (التاريخ بصيغة 2026-01-31)', addDays(t, 14));
    if (!d) return false;
    patch.later = d; patch.next = d;
  } else if (type === 'اختار وقت') patch.stage = 'مكالمة محجوزة';
  await save('leads', { ...l, ...patch });
  if (type === 'اختار وقت') await bump('calls');
  if (type === 'السعر') await bump('price');
  if (type === 'بعدين') await bump('later');
  return true;
}

/* ---------- page: today's outreach ---------- */
async function outreachPage() {
  await Promise.all([load('leads'), load('outreach'), loadCfg()]);
  const t = today();
  const o = db.outreach.find(x => x.date === t) || {};
  const totalSent = db.leads.filter(l => l.sent).length;
  const replied = db.leads.filter(l => l.stage === 'رد علينا' && l.answered !== '1' && (!set.market || mkt(l) === set.market));
  const MK = set.market || '';
  const inMk = l => !MK || mkt(l) === MK;
  const fus = db.leads.filter(l => l.stage === 'تواصلنا' && l.next && l.next <= t && inMk(l)).sort((a, b) => a.next.localeCompare(b.next));
  const queue = db.leads.filter(l => l.stage === 'عميل محتمل' && (l.instagram || l.email || l.whatsapp) && inMk(l))
    .sort((a, b) => (!!b.line - !!a.line) || num(b.reviews) - num(a.reviews)).slice(0, Math.max(0, DAILY_NEW - num(o.count)) + 3);
  const waiting = db.leads.filter(l => l.stage === 'عميل محتمل' && inMk(l)).length;

  const QUAL = [['q1', 'شغّالة: مراجعات أو إعلانات بآخر شهرين'], ['q2', 'نوصل لصاحب القرار، مو سلسلة كبيرة'], ['q3', 'تقدر تدفع']];
  const verdict = (label, v) => {
    const ok = v && typeof v === 'object' ? (v.ok ?? v.value) : v, why = v && typeof v === 'object' ? (v.why || '') : (typeof v === 'string' && !/^(true|false|1|0)$/.test(v) ? v : '');
    const yes = ok === true || ok === '1' || ok === 1 || /^(true|نعم|ايه|إيه|yes)/i.test(String(ok));
    return `<div class="vd ${yes ? 'y' : 'n'}">${yes ? '✓' : '✗'} <b>${label}</b>${why ? ` · ${esc(why)}` : ''}</div>`;
  };
  const aiPanel = l => {
    const a = parseAI(l.ai); if (!a) return '';
    const r = a.result, issues = Array.isArray(a.issues) ? a.issues.filter(Boolean) : [];
    const warn = issues.length ? `<ul class="aiw">${issues.map(x => `<li>⚠️ ${esc(typeof x === 'string' ? x : x.issue || x.why || JSON.stringify(x))}</li>`).join('')}</ul>` : '';
    if (!r) return `<div class="aip">${a.ok === false ? '<div class="s">التحليل ما نجح، جرّب مرة ثانية</div>' : ''}${warn}</div>`;
    const q = r.qualify || {};
    return `<div class="aip"><b>تحليل الذكاء الاصطناعي</b>
      <div class="vds">${verdict('شغّالة', q.active)}${verdict('القرار', q.decision)}${verdict('الدفع', q.pay)}</div>
      ${(r.problems || []).length ? `<ul class="prb">${r.problems.map(p => `<li>${esc(p.problem)}${p.quote ? ` — <q>${esc(p.quote)}</q>` : ''}</li>`).join('')}</ul>` : ''}
      ${(r.lines || []).length ? `<div class="lns"><div class="s">اختر السطر الشخصي</div>${r.lines.map((x, i) => `<label class="ln"><input type="radio" name="ln_${l.id}" data-i="${i}"${l.line && l.line === x.line ? ' checked' : ''}><span>${esc(x.line)}<small>${x.source ? 'المصدر: ' + esc(x.source) : ''}</small>${x.verified === false ? '<small class="wn">⚠️ ما لقينا المصدر حرفياً</small>' : ''}</span></label>`).join('')}</div>
        <label class="ck cfw"><input type="checkbox" class="cfm"> تأكدت إن السطر صحيح وأقدر أقوله بصدق</label>` : ''}
      ${warn}</div>`;
  };
  const auditBox = l => {
    const au = parseAI(l.audit) || {}, ads = au.ads || {}, site = au.site || {}, gp = au.gap || {}, est = au.estimate || {};
    const gapType = gp.type || '', gapWhy = gp.why || l.gap || '';
    if (!parseAI(l.audit) && !l.score && !l.gap) return '';
    const adsLine = au.ads ? (ads.active ? `إعلانات شغّالة: ${esc(num(ads.count))}${ads.oldestDays != null && ads.oldestDays !== '' ? ` · أقدم إعلان عمره ${esc(num(ads.oldestDays))} يوم` : ''}` : 'ما عندهمش إعلانات شغّالة') + (ads.sample ? `<small>${esc(ads.sample)}</small>` : '') : '';
    const issues = Array.isArray(site.issues) ? site.issues.filter(Boolean) : [];
    const siteLine = au.site ? `الموقع${site.url ? ` <span dir="ltr">${esc(site.url)}</span>` : ''}: ${site.ok === false ? 'فيه مشكل' : 'يخدم'}${issues.length ? `<ul>${issues.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}` : '';
    return `<div class="aud"><b>فحص العيادة${l.score ? ` <span class="sc">${esc(l.score)}/100</span>` : ''}</b>
      ${adsLine ? `<div class="ar">${adsLine}</div>` : ''}${siteLine ? `<div class="ar">${siteLine}</div>` : ''}
      ${gapWhy ? `<div class="ar gp">${gapType ? `<span class="tb">${esc(gapType)}</span> ` : ''}${esc(gapWhy)}</div>` : ''}
      ${est.spend ? `<div class="ar est">المصروف التقريبي: <b>${esc(est.spend)}</b>${est.note ? ` · ${esc(est.note)}` : ''}<small>تقدير داخلي، ما يتقالش للعيادة</small></div>` : ''}
      ${l.lastActive ? `<div class="s">آخر نشاط: ${esc(l.lastActive)}</div>` : ''}</div>`;
  };
  const callBox = l => { const c = parseAI(l.ai)?.result?.call; return c ? `<details class="rt callbox"><summary>سكريبت المكالمة</summary><pre class="cs">${esc(c)}</pre><button type="button" class="btn ghost sm" data-copy="${esc(c)}">نسخ</button></details>` : ''; };
  const card = (l, i) => {
    const ch = l.channel || defaultChannel(l, totalSent + i), ver = l.version || nextVersion();
    const x = { ...l, channel: ch, version: ver };
    return `<div class="oc" data-id="${l.id}">
      <div class="oh"><div><b>${esc(l.business)}</b><div class="s">${esc([l.district, l.category].filter(Boolean).join(' · '))}${l.rating ? ` · ⭐ ${esc(l.rating)} (${esc(l.reviews)})` : ''}</div></div>
        <div class="links">${l.maps ? `<a href="${esc(l.maps)}" target="_blank" rel="noopener">الخريطة</a>` : ''}${l.website ? `<a href="${esc(l.website)}" target="_blank" rel="noopener">الموقع</a>` : ''}${l.instagram ? `<a href="${igProfile(l.instagram)}" target="_blank" rel="noopener">@${esc(l.instagram)}</a>` : ''}${l.email ? `<span dir="ltr">${esc(l.email)}</span>` : ''}</div></div>
      ${isDZ(l) ? auditBox(l) : ''}
      ${l.peek ? `<div class="peek"><b>آخر المراجعات:</b> ${esc(l.peek)}</div>` : ''}
      <div class="qs"><b>أسئلة التأهيل</b>${QUAL.map(([k, t]) => `<label class="ck"><input type="checkbox" data-q="${k}"${l[k] === '1' ? ' checked' : ''}> ${t}</label>`).join('')}
        ${l.instagram && !isDZ(l) ? `<label class="ck"><input type="checkbox" data-q="warm"${l.warm === '1' ? ' checked' : ''}> تابعت الحساب وعلّقت تعليق صادق أو رديت على ستوري</label>` : ''}</div>
      <div class="acts"><button class="btn ghost sm" data-do="ai">حلّل بالذكاء الاصطناعي</button><span class="s aist"></span></div>
      ${aiPanel(l)}
      <input type="hidden" name="lineSrc" value="${esc(l.lineSrc || '')}">
      <div class="og">
        <label>السطر الشخصي (ملاحظة حقيقية شفتها بنفسك)<input class="in" name="line" value="${esc(l.line || '')}" placeholder="مثال: شفت إن أغلب مراجعاتكم تمدح تعامل الاستقبال"></label>
        <label>اسم الدكتور (إذا لقيته)<input class="in" name="owner" value="${esc(l.owner || '')}"></label>
        <label>القناة<select class="in" name="channel">${CHANNELS.map(c => `<option${c === ch ? ' selected' : ''}${c === 'إيميل' && !l.email || isIG(c) && !l.instagram || c === 'واتساب' && !l.whatsapp ? ' disabled' : ''}>${c}</option>`).join('')}</select></label>
        <label>النسخة<select class="in" name="version">${Object.keys(MSG).map(v => `<option${v === ver ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <textarea class="in msg" rows="4">${esc(firstMsg(x))}</textarea>
      <div class="wc"></div>
      ${isDZ(l) ? callBox(l) : ''}
      <div class="acts">
        ${l.whatsapp || isDZ(l) ? `<a class="btn teal sm" data-do="wa" href="${esc(waHref(l, ''))}" target="_blank" rel="noopener">افتح واتساب</a>` : ''}
        <button class="btn teal sm" data-do="ig">نسخ وفتح إنستغرام</button>
        <button class="btn teal sm" data-do="mail">إرسال الإيميل</button>
        <button class="btn ghost sm" data-do="sent">تم الإرسال</button>
        <button class="btn ghost sm" data-do="save">حفظ</button>
        <button class="btn danger sm" data-do="skip" style="margin-inline-start:auto">تخطّي</button>
      </div></div>`;
  };

  const fuRow = l => { const n = num(l.fu), txt = fuText(l), a2 = n === 1 ? (parseAI(l.ai)?.result?.line2 || []) : []; return `<div class="oc fu" data-id="${l.id}">
    <div class="oh"><div><b>${esc(l.business)}</b><div class="s">متابعة ${n + 1} من 3 · ${esc(l.channel || '')} · أرسلنا ${esc(l.sent || '')}</div></div>
      <div class="links">${l.instagram ? `<a href="${igProfile(l.instagram)}" target="_blank" rel="noopener">@${esc(l.instagram)}</a>` : ''}${l.email ? `<span dir="ltr">${esc(l.email)}</span>` : ''}</div></div>
    ${n === 1 ? `<label class="s">ملاحظة ثانية عن العيادة (للمتابعة الثانية)<input class="in" name="line2" value="${esc(l.line2 || '')}"></label>${a2.length ? `<div class="chips">${a2.map((x, i) => `<button type="button" class="chip" data-l2="${i}" title="${esc(x.source || '')}">${esc(x.line)}${x.verified === false ? ' ⚠️' : ''}</button>`).join('')}</div>` : ''}` : ''}
    <textarea class="in msg" rows="3">${esc(txt)}</textarea>
    <div class="acts">${l.channel === 'واتساب' ? `<a class="btn teal sm" data-do="fuwa" href="${esc(waHref(l, ''))}" target="_blank" rel="noopener">افتح واتساب</a>` : `<button class="btn teal sm" data-do="fuig">${isIG(l.channel) ? 'نسخ وفتح إنستغرام' : 'إرسال الإيميل'}</button>`}
      <button class="btn ghost sm" data-do="fudone">تم إرسال المتابعة</button><button class="btn ghost sm" data-do="replied">رد علينا</button></div></div>`; };

  const replyCard = l => {
    const a = parseAI(l.aiReply), r = a && a.result;
    return `<div class="box rc" data-id="${l.id}"><div class="oh"><b>${esc(l.business)}</b><a href="#/leads" data-open="${l.id}" class="s">فتح البطاقة</a></div>
      <label class="s">ردهم (الصقه أو عدّله)<textarea class="in rtxt" rows="3">${esc(l.replyText || '')}</textarea></label>
      <div class="acts"><button class="btn teal sm" data-r="cls">صنّف واكتب الرد</button><span class="s aist"></span></div>
      ${r ? `${r.type === 'اتصال أو صوتية' || r.urgent === true || r.urgent === 'true' ? '<div class="urgent">اتصل فيه الحين، خلال ساعة</div>' : ''}
        <div><span class="tb">${esc(r.type)}</span> <span class="s">${esc(r.meaning || '')}</span></div>
        <textarea class="in rdraft" rows="4">${esc(r.draft || '')}</textarea>
        ${r.next ? `<div class="s">الخطوة الجاية: ${esc(r.next)}</div>` : ''}
        <div class="acts">${REPLY_TYPES_MEET.includes(r.type) ? '<button class="btn ghost sm" data-r="meet">نسخ رابط الحجز</button>' : ''}<button class="btn ghost sm" data-r="copy">نسخ الرد</button><button class="btn teal sm" data-r="done">رديت عليه</button></div>` : ''}</div>`;
  };

  return { title: 'التواصل اليومي',
    tools: `<button class="btn ghost" id="setcfg">الإعدادات</button><a class="btn ghost" href="#/import">+ جلب عيادات</a>`,
    html: `<div class="mkf">${[['', 'الكل'], ['الخليج', 'الخليج'], ['الجزائر', 'الجزائر']].map(([v, t]) => `<button type="button" class="btn ${MK === v ? 'teal' : 'ghost'} sm" data-mk="${v}">${t}</button>`).join('')}</div><div class="stats">
      <div class="stat"><div class="k">رسائل أولى اليوم</div><div class="v">${num(o.count)} / ${DAILY_NEW}</div><div class="meter"><i style="width:${Math.min(100, num(o.count) / DAILY_NEW * 100)}%"></i></div></div>
      <div class="stat"><div class="k">المجموع من 100</div><div class="v">${totalSent} / 100</div><div class="meter"><i style="width:${Math.min(100, totalSent)}%"></i></div></div>
      <div class="stat"><div class="k">متابعات اليوم</div><div class="v">${fus.length}</div></div>
      <div class="stat"><div class="k">عيادات جاهزة في القائمة</div><div class="v">${waiting}</div></div></div>
      <details class="rt chkl"><summary>قبل ما ترسل (${getChecks().filter(Boolean).length}/${CHECKLIST.length})</summary>${CHECKLIST.map((t, i) => `<label class="ck"><input type="checkbox" data-chk="${i}"${getChecks()[i] ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</details>
      <div class="tip">ترتيب الساعة: 1) رد على اللي ردوا  2) المتابعات  3) ${DAILY_NEW} رسالة جديدة موزّعة على ساعة أو ساعتين  4) سجّل أرقامك. قبل رسالة إنستغرام: تابع الحساب وعلّق تعليق صادق على بوست. وما ترسل لنفس العيادة على قناتين في نفس اليوم.</div>
      ${replied.length ? `<h3 class="sec">ردوا عليك، رد عليهم أول (${replied.length})</h3>${replied.map(replyCard).join('')}` : ''}
      <details class="rt"><summary>جدول الردود الجاهزة</summary>${[['قال: إيه أرسل / تفضل', YES], ...REPLIES].map(([k, v]) => `<div class="rr"><b>${esc(k)}</b><p>${esc(v.replace('{me}', me()))}</p><button class="btn ghost sm" data-copy="${esc(v.replace('{me}', me()))}">نسخ</button></div>`).join('')}</details>
      <h3 class="sec">المتابعات (${fus.length})</h3>${fus.length ? fus.map(fuRow).join('') : '<div class="empty sm">ما فيه متابعات اليوم</div>'}
      <h3 class="sec">رسائل جديدة</h3>${queue.length ? queue.map(card).join('') : `<div class="empty sm">القائمة فاضية. <a href="#/import">اجلب عيادات</a></div>`}`,
    after() {
      document.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { set.market = b.dataset.mk; saveSet(); render(); });
      $('#setcfg').onclick = () => form('الإعدادات', [['name', 'اسمك في الرسائل'], ['start', 'يوم 1 من التحدي', 'date'], ['meet', 'رابط الحجز']], { ...cfg, name: cfg.name || set.name || '', meet: meet() }, r => save('settings', r));
      document.querySelectorAll('[data-chk]').forEach(c => c.onchange = () => { const arr = CHECKLIST.map((_, i) => !!getChecks()[i]); arr[+c.dataset.chk] = c.checked; localStorage.setItem('br-checklist', JSON.stringify(arr)); c.closest('details').querySelector('summary').textContent = `قبل ما ترسل (${arr.filter(Boolean).length}/${CHECKLIST.length})`; });
      document.querySelectorAll('.rc').forEach(el => {
        const l = db.leads.find(x => x.id === el.dataset.id); if (!l) return;
        const st = el.querySelector('.aist'), a = parseAI(l.aiReply), r = a && a.result;
        el.querySelectorAll('[data-r]').forEach(b => b.onclick = async () => {
          const d = b.dataset.r;
          try {
            if (d === 'cls') {
              const text = el.querySelector('.rtxt').value.trim(); if (!text) return alert('الصق رد العيادة أول');
              const before = a && a.at; b.disabled = true; st.textContent = 'يحلل... (دقيقة إلى ٤)';
              await save('leads', { ...l, replyText: text }); await api('ai', { body: { id: l.id, task: 'reply', text } });
              const ok = await pollAI(l.id, 'aiReply', before, i => { st.textContent = `يحلل... (دقيقة إلى ٤) · ${(i + 1) * 8} ث`; });
              if (ok) return render(); st.textContent = 'ما وصل الرد للحين، حدّث الصفحة بعد شوي'; b.disabled = false; return;
            }
            if (d === 'meet') { copy(meet()); b.textContent = 'تم النسخ'; return; }
            if (d === 'copy') { copy(el.querySelector('.rdraft').value); b.textContent = 'تم النسخ'; return; }
            if (d === 'done') { if (await applyReply(l, r)) render(); }
          } catch (err) { alert(err.message); b.disabled = false; }
        });
      });
      document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { copy(b.dataset.copy); b.textContent = 'تم النسخ'; });
      document.querySelectorAll('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); C.editLead(db.leads.find(x => x.id === a.dataset.open)); });
      document.querySelectorAll('.oc').forEach(el => {
        const l = db.leads.find(x => x.id === el.dataset.id); if (!l) return;
        const ta = el.querySelector('.msg'), wc = el.querySelector('.wc');
        const isFu = el.classList.contains('fu'), st = el.querySelector('.aist');
        const SEL = 'input[name]:not([type=radio]):not([type=checkbox]),select[name]';
        const val = () => Object.fromEntries([...el.querySelectorAll(SEL)].map(i => [i.name, i.value.trim()]));
        const count = () => { if (!wc) return; const w = words(ta.value); wc.textContent = `${w} كلمة${w >= 40 ? ' · طويلة، اختصر' : ''}`; wc.classList.toggle('bad', w >= 40); };
        const waA = el.querySelector('a[data-do=wa],a[data-do=fuwa]');
        const refresh = () => { ta.value = isFu ? fuText({ ...l, ...val() }) : firstMsg({ ...l, ...val() }); count(); if (waA) waA.href = waHref(l, ta.value); };
        el.querySelectorAll(SEL).forEach(i => i.oninput = refresh);
        ta.oninput = () => { count(); if (waA) waA.href = waHref(l, ta.value); }; refresh();
        el.querySelectorAll('[data-q]').forEach(c => c.onchange = async () => { const patch = { [c.dataset.q]: c.checked ? '1' : '' }; Object.assign(l, patch); try { await save('leads', { ...l, ...patch }); } catch (err) { alert(err.message); } });
        el.querySelectorAll('input[type=radio][data-i]').forEach(rd => rd.onchange = () => {
          const x = (parseAI(l.ai)?.result?.lines || [])[+rd.dataset.i]; if (!x) return;
          el.querySelector('input[name=line]').value = x.line || ''; el.querySelector('input[name=lineSrc]').value = x.source || ''; refresh();
        });
        el.querySelectorAll('[data-l2]').forEach(ch => ch.onclick = () => { const x = (parseAI(l.ai)?.result?.line2 || [])[+ch.dataset.l2]; if (!x) return; el.querySelector('input[name=line2]').value = x.line || ''; refresh(); });
        const gate = ig => {
          if (![...el.querySelectorAll('[data-q=q1],[data-q=q2],[data-q=q3]')].every(c => c.checked)) { alert('كمّل أسئلة التأهيل الثلاثة'); return false; }
          if (ig) { const w = el.querySelector('[data-q=warm]'); if (!w || !w.checked) { alert('سوّ الإحماء أول: تابع الحساب وعلّق تعليق صادق أو رد على ستوري'); return false; } }
          const cf = el.querySelector('.cfm'); if (cf && !cf.checked) { alert('أكّد إن السطر صحيح وتقدر تقوله بصدق'); return false; }
          return true;
        };
        const need = () => { const v = val(); if (!el.classList.contains('fu') && v.line.length < 8) { alert('اكتب السطر الشخصي أول: ملاحظة حقيقية عن العيادة'); return null; } if (/\[اسمك\]/.test(ta.value)) { alert('حدد اسمك من زر "الإعدادات"'); return null; } return v; };
        el.querySelectorAll('[data-do]').forEach(b => b.onclick = async e => {
          const d = b.dataset.do;
          if (b.tagName === 'A') e.preventDefault();
          try {
            if (d === 'ai') {
              const before = (parseAI(l.ai) || {}).at; b.disabled = true; st.textContent = 'يحلل... (دقيقة إلى ٤)';
              await api('ai', { body: { id: l.id, task: 'analyze' } });
              const ok = await pollAI(l.id, 'ai', before, i => { st.textContent = `يحلل... (دقيقة إلى ٤) · ${(i + 1) * 8} ث`; });
              if (ok) return render(); st.textContent = 'ما وصل التحليل للحين، حدّث الصفحة بعد شوي'; b.disabled = false; return;
            }
            if (d === 'save') { await save('leads', { ...l, ...val() }); b.textContent = 'تم'; return; }
            if (d === 'skip') { const why = prompt('ليش نتخطاها؟ (سلسلة، مسكّرة، ما فيه تواصل...)', ''); if (why === null) return; await save('leads', { ...l, stage: 'ما زبط', notes: [l.notes, `${today()}: تخطّي: ${why}`].filter(Boolean).join('\n') }); return render(); }
            if (d === 'replied') { await markReplied(l); return render(); }
            if (l.lastTouch === today() && !el.classList.contains('fu')) { alert('تواصلت مع هالعيادة اليوم. خلّها لبكرة'); return; }
            const v = need(); if (!v) return;
            if (!isFu && ['ig', 'mail', 'sent'].includes(d) && !gate(d === 'ig')) return;
            if (d === 'wa') { if (!waNum(l.whatsapp)) return alert('ما عندها رقم واتساب'); window.open(waHref(l, ta.value), '_blank', 'noopener'); if (confirm('بعثتها؟')) { await markSent(l, { ...v, channel: 'واتساب' }); render(); } return; }
            if (d === 'fuwa') { if (!waNum(l.whatsapp)) return alert('ما عندها رقم واتساب'); window.open(waHref(l, ta.value), '_blank', 'noopener'); if (confirm('بعثتها؟')) { await markFollow({ ...l, ...v }); render(); } return; }
            if (d === 'ig') { if (!l.instagram) return alert('ما عندها حساب إنستغرام'); copy(ta.value); window.open(igUrl(l.instagram), '_blank', 'noopener'); if (confirm('الرسالة منسوخة. الصقها في المحادثة وأرسلها. أرسلتها؟')) { await markSent(l, { ...v, channel: isIG(v.channel) ? v.channel : CHANNELS[0] }); render(); } return; }
            if (d === 'mail') { if (!l.email) return alert('ما عندها إيميل'); const subject = prompt('موضوع الإيميل', emailSubject(l)); if (!subject) return; b.disabled = true; b.textContent = 'يرسل...'; await api('email', { body: { id: l.id, subject, text: emailBody(l, ta.value) } }); await markSent(l, { ...v, channel: 'إيميل' }); return render(); }
            if (d === 'sent') { await markSent(l, v); return render(); }
            if (d === 'fuig') {
              if (isIG(l.channel)) { copy(ta.value); window.open(igUrl(l.instagram), '_blank', 'noopener'); if (confirm('الرسالة منسوخة. أرسلتها؟')) { await save('leads', { ...l, ...v }); await markFollow({ ...l, ...v }); render(); } }
              else { b.disabled = true; b.textContent = 'يرسل...'; await api('email', { body: { id: l.id, subject: 'رد: ' + emailSubject(l), text: emailBody(l, ta.value) } }); await markFollow({ ...l, ...v }); render(); }
              return;
            }
            if (d === 'fudone') { await markFollow({ ...l, ...v }); return render(); }
          } catch (err) { alert(err.message); b.disabled = false; }
        });
      });
    } };
}

/* ---------- page: numbers ---------- */
async function numbersPage() {
  await Promise.all([load('outreach'), load('leads'), loadCfg()]);
  const b = await api('brief').catch(() => null);
  const start = cfg.start, dayN = start ? Math.round((Date.parse(today() + 'T12:00:00') - Date.parse(start + 'T12:00:00')) / 864e5) + 1 : 0;
  const bigLine = `يوم ${dayN}: ${db.leads.filter(l => l.sent).length} من 100`;
  const CF = [['count', 'رسائل جديدة'], ['followups', 'متابعات'], ['replies', 'ردود'], ['price', 'سأل عن السعر'], ['later', 'قال بعدين'], ['calls', 'مكالمات محجوزة']];
  const chRow = day => { const date = addDays(start, day - 1), r = db.outreach.find(x => x.date === date) || {}; const tot = db.outreach.filter(x => x.date >= start && x.date <= date).reduce((a, x) => a + num(x.count), 0); return `<tr><td>يوم ${day} · ${esc(date)}</td>${CF.map(([k]) => `<td>${num(r[k])}</td>`).join('')}<td><b>${tot}</b></td></tr>`; };
  const challenge = start ? `<div class="big-line">${esc(bigLine)}<button class="btn ghost sm" id="cpbig">نسخ</button></div>
      <h3 class="sec">تحدي 14 يوم</h3><div class="wrap-t"><table><thead><tr><th>اليوم</th>${CF.map(([, t]) => `<th>${t}</th>`).join('')}<th>المجموع لهلأ</th></tr></thead><tbody>${[6, 7, 8, 9, 10, 11, 12, 13, 14].map(chRow).join('')}</tbody></table></div>` : '<div class="tip">حدد يوم 1 من التحدي من زر الإعدادات في صفحة التواصل اليومي عشان يظهر جدول تحدي 14 يوم</div>';
  const days = [...db.outreach].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 21);
  const o = db.outreach.find(x => x.date === today()) || {};
  const F = [['count', 'رسائل جديدة'], ['followups', 'متابعات'], ['replies', 'ردود'], ['price', 'سأل عن السعر'], ['later', 'قال بعدين'], ['calls', 'مكالمات محجوزة'], ['emails', 'منها إيميل']];
  const sent = db.leads.filter(l => l.sent);
  const byV = v => { const s = sent.filter(l => l.version === v); const r = s.filter(l => ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'].includes(l.stage)); return `${r.length} رد من ${s.length}`; };
  const byC = c => { const s = sent.filter(l => l.channel === c); const r = s.filter(l => ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'].includes(l.stage)); return `${r.length} رد من ${s.length}`; };
  return { title: 'أرقامي', tools: '',
    html: `${challenge}${b && Array.isArray(b.insights) ? b.insights.map(x => `<div class="tip">${esc(x)}</div>`).join('') : ''}<div class="stats">${F.slice(2, 6).map(([k, t]) => `<div class="stat"><div class="k">${t} اليوم</div><div class="v">${num(o[k])}</div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn teal sm" data-b="${k}" data-d="1">+1</button><button class="btn ghost sm" data-b="${k}" data-d="-1">−1</button></div></div>`).join('')}</div>
      <div class="stats">${Object.keys(MSG).map(v => `<div class="stat"><div class="k">النسخة ${v}</div><div class="v" style="font-size:20px">${byV(v)}</div></div>`).join('')}${CHANNELS.map(c => `<div class="stat"><div class="k">${c}</div><div class="v" style="font-size:20px">${byC(c)}</div></div>`).join('')}</div>
      <div class="wrap-t"><table><thead><tr><th>اليوم</th>${F.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${days.map(d => `<tr><td>${esc(d.date)}</td>${F.map(([k]) => `<td>${num(d[k])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="8" class="empty">ما فيه أرقام للحين</td></tr>`}</tbody></table></div>
      <p class="tip">قارن نفسك بنفسك. 50 رسالة بلا ولا رد؟ قصّر الرسالة أو بدّل السؤال الأخير أو القناة، مو المجال.</p>`,
    after() { const cb = $('#cpbig'); if (cb) cb.onclick = () => { copy(bigLine); cb.textContent = 'تم النسخ'; }; document.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => { await bump(b.dataset.b, +b.dataset.d); render(); }); } };
}

/* ---------- page: import ---------- */
const DEFAULT_Q = ['عيادة أسنان', 'تقويم أسنان', 'عيادة تجميل', 'عيادة جلدية وتجميل'];
async function importPage() {
  await load('leads');
  const run = set.run;
  return { title: 'جلب العيادات', tools: '',
    html: `<div class="box"><h3>من خرائط جوجل (Apify)</h3>
      <p class="s">يشتغل في سحابة Apify (دقائق). يجيب الاسم، الرقم، الموقع، الإنستغرام والإيميل من موقع العيادة، التقييم وآخر المراجعات. يتخطى المسكّرة، اللي مراجعاتها أقل من 10، والسلاسل الكبيرة، واللي موجودة عندك من قبل.</p>
      <label>كلمات البحث (سطر لكل كلمة)<textarea class="in" id="qs" rows="6">${esc((set.queries || DEFAULT_Q).join('\n'))}</textarea></label>
      <div class="og"><label>المدينة<input class="in" id="city" value="${esc(set.city || 'Riyadh, Saudi Arabia')}" dir="ltr"></label>
      <label>أقصى عدد لكل كلمة<input class="in" id="max" type="number" value="${esc(set.max || 40)}"></label></div>
      <div class="acts"><button class="btn teal" id="go">ابدأ الجلب</button>${run ? `<button class="btn ghost" id="chk">تحقق من آخر جلب</button>` : ''}</div><div id="st" class="s"></div></div>
      <div class="box"><h3>من ملف CSV</h3><p class="s">أعمدة: business, owner, instagram, email, phone, website, city, district, line. من Google Sheets: ملف ← تنزيل ← CSV.</p>
      <input type="file" id="csv" accept=".csv,text/csv" class="in"><div id="cst" class="s"></div></div>`,
    after() {
      const st = $('#st');
      const poll = async runId => {
        for (let i = 0; i < 90; i++) {
          const r = await api('mapsrun', { q: { run: runId, city: set.city || '' } }).catch(e => ({ error: e.message }));
          if (r.error) { st.textContent = r.error; return; }
          if (r.added !== undefined) { delete set.run; saveSet(); st.innerHTML = `تم: لقينا ${r.found}، أضفنا <b>${r.added}</b> عيادة جديدة، مكررة ${r.dup}. متخطاة: ${Object.entries(r.skipped || {}).map(([k, v]) => `${k} ${v}`).join('، ') || 'لا شيء'}. <a href="#/outreach">روح للتواصل</a>`; return; }
          if (/FAILED|ABORTED|TIMED-OUT/.test(r.status)) { st.textContent = 'الجلب ما نجح في Apify: ' + r.status; delete set.run; saveSet(); return; }
          st.textContent = `يشتغل في Apify (${r.status})... الصفحة تتحقق كل 10 ثواني، تقدر تسكّرها وترجع بعدين`;
          await new Promise(res => setTimeout(res, 10000));
        }
      };
      $('#go').onclick = async () => {
        set.queries = $('#qs').value.split('\n').map(s => s.trim()).filter(Boolean); set.city = $('#city').value.trim(); set.max = $('#max').value; saveSet();
        st.textContent = 'نبدأ...';
        try { const r = await api('maps', { body: { queries: set.queries, city: set.city, max: set.max } }); set.run = r.runId; saveSet(); poll(r.runId); } catch (e) { st.textContent = e.message; }
      };
      if ($('#chk')) $('#chk').onclick = () => poll(run);
      $('#csv').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        const rows = parseCSV(await f.text());
        try { const r = await api('import', { body: { rows } }); $('#cst').innerHTML = `أضفنا <b>${r.added}</b>، مكررة ${r.dup}`; } catch (err) { $('#cst').textContent = err.message; }
      };
    } };
}
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(c => c.trim()));
  const keys = (head || []).map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()]))).map(r => ({ ...r, instagram: String(r.instagram || '').replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, '').replace(/\/.*$/, '') }));
}

Object.assign(C.pages, { outreach: outreachPage, numbers: numbersPage, import: importPage });
})();
