// BasmaRise CRM · outreach module: daily sending queue, follow-ups, numbers, and lead import (Apify / CSV).
// Method: "Your First 100 Messages" — one personal line per clinic, 4-part message under 40 words,
// one message at a time (no bulk sending), follow-ups after 2, 5 and 9 days, then stop.
(() => {
'use strict';
const C = window.CRM;
const { $, esc, today, num, api, load, save, db, render, form, close } = C;

const CHANNELS = ['إنستغرام (حسابي)', 'إنستغرام (الوكالة)', 'إيميل'];
const FU_DAYS = [2, 5, 9];
const DAILY_NEW = 12;
const set = JSON.parse(localStorage.getItem('br-outreach') || '{}');
const saveSet = () => localStorage.setItem('br-outreach', JSON.stringify(set));
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const me = () => set.name || '[اسمك]';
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
const firstMsg = l => MSG[l.version || 'أ'](l);
const isIG = ch => /إنستغرام/.test(ch || '');
const igUrl = h => h ? `https://ig.me/m/${encodeURIComponent(h)}` : '';
const igProfile = h => h ? `https://www.instagram.com/${encodeURIComponent(h)}/` : '';
const words = t => String(t).trim().split(/\s+/).length;

// The 50-50 split of the course: first 50 clinics get version أ, the next 50 version ب.
const nextVersion = () => (db.leads.filter(l => l.sent).length < 50 ? 'أ' : 'ب');
const defaultChannel = (l, i) => l.instagram ? CHANNELS[i % 2] : l.email ? 'إيميل' : '';

async function bump(field, d = 1) {
  await load('outreach');
  const o = db.outreach.find(x => x.date === today()) || { date: today() };
  await save('outreach', { ...o, [field]: String(Math.max(0, num(o[field]) + d)) });
}
const copy = t => navigator.clipboard.writeText(t).catch(() => {});

async function markSent(l, patch) {
  const t = today();
  await save('leads', { ...l, ...patch, stage: 'تواصلنا', sent: t, fu: '0', next: addDays(t, FU_DAYS[0]), lastTouch: t, source: l.source || (isIG(patch.channel) ? 'إنستغرام' : 'إيميل') });
  await bump('count');
}
async function markFollow(l) {
  const n = num(l.fu) + 1, t = today();
  if (n >= 3) await save('leads', { ...l, fu: '3', stage: 'ما زبط', next: addDays(t, 90), lastTouch: t, notes: [l.notes, `${t}: آخر متابعة، نرجع له بعد 3 شهور برسالة جديدة`].filter(Boolean).join('\n') });
  else await save('leads', { ...l, fu: String(n), next: addDays(l.sent || t, FU_DAYS[n]), lastTouch: t });
  await bump('followups');
}
async function markReplied(l) {
  await save('leads', { ...l, stage: 'رد علينا', next: today(), lastTouch: today() });
  await bump('replies');
}

/* ---------- page: today's outreach ---------- */
async function outreachPage() {
  await Promise.all([load('leads'), load('outreach')]);
  const t = today();
  const o = db.outreach.find(x => x.date === t) || {};
  const totalSent = db.leads.filter(l => l.sent).length;
  const replied = db.leads.filter(l => l.stage === 'رد علينا' && !['عميل', 'ما زبط'].includes(l.stage));
  const fus = db.leads.filter(l => l.stage === 'تواصلنا' && l.next && l.next <= t).sort((a, b) => a.next.localeCompare(b.next));
  const queue = db.leads.filter(l => l.stage === 'عميل محتمل' && (l.instagram || l.email))
    .sort((a, b) => (!!b.line - !!a.line) || num(b.reviews) - num(a.reviews)).slice(0, Math.max(0, DAILY_NEW - num(o.count)) + 3);
  const waiting = db.leads.filter(l => l.stage === 'عميل محتمل').length;

  const card = (l, i) => {
    const ch = l.channel || defaultChannel(l, totalSent + i), ver = l.version || nextVersion();
    const x = { ...l, channel: ch, version: ver };
    return `<div class="oc" data-id="${l.id}">
      <div class="oh"><div><b>${esc(l.business)}</b><div class="s">${esc([l.district, l.category].filter(Boolean).join(' · '))}${l.rating ? ` · ⭐ ${esc(l.rating)} (${esc(l.reviews)})` : ''}</div></div>
        <div class="links">${l.maps ? `<a href="${esc(l.maps)}" target="_blank" rel="noopener">الخريطة</a>` : ''}${l.website ? `<a href="${esc(l.website)}" target="_blank" rel="noopener">الموقع</a>` : ''}${l.instagram ? `<a href="${igProfile(l.instagram)}" target="_blank" rel="noopener">@${esc(l.instagram)}</a>` : ''}${l.email ? `<span dir="ltr">${esc(l.email)}</span>` : ''}</div></div>
      ${l.peek ? `<div class="peek"><b>آخر المراجعات:</b> ${esc(l.peek)}</div>` : ''}
      <div class="og">
        <label>السطر الشخصي (ملاحظة حقيقية شفتها بنفسك)<input class="in" name="line" value="${esc(l.line || '')}" placeholder="مثال: شفت إن أغلب مراجعاتكم تمدح تعامل الاستقبال"></label>
        <label>اسم الدكتور (إذا لقيته)<input class="in" name="owner" value="${esc(l.owner || '')}"></label>
        <label>القناة<select class="in" name="channel">${CHANNELS.map(c => `<option${c === ch ? ' selected' : ''}${c === 'إيميل' && !l.email || isIG(c) && !l.instagram ? ' disabled' : ''}>${c}</option>`).join('')}</select></label>
        <label>النسخة<select class="in" name="version">${Object.keys(MSG).map(v => `<option${v === ver ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <textarea class="in msg" rows="4">${esc(firstMsg(x))}</textarea>
      <div class="wc"></div>
      <div class="acts">
        <button class="btn teal sm" data-do="ig">نسخ وفتح إنستغرام</button>
        <button class="btn teal sm" data-do="mail">إرسال الإيميل</button>
        <button class="btn ghost sm" data-do="sent">تم الإرسال</button>
        <button class="btn ghost sm" data-do="save">حفظ</button>
        <button class="btn danger sm" data-do="skip" style="margin-inline-start:auto">تخطّي</button>
      </div></div>`;
  };

  const fuRow = l => { const n = num(l.fu), txt = FU[Math.min(n, 2)](l); return `<div class="oc fu" data-id="${l.id}">
    <div class="oh"><div><b>${esc(l.business)}</b><div class="s">متابعة ${n + 1} من 3 · ${esc(l.channel || '')} · أرسلنا ${esc(l.sent || '')}</div></div>
      <div class="links">${l.instagram ? `<a href="${igProfile(l.instagram)}" target="_blank" rel="noopener">@${esc(l.instagram)}</a>` : ''}${l.email ? `<span dir="ltr">${esc(l.email)}</span>` : ''}</div></div>
    ${n === 1 ? `<label class="s">ملاحظة ثانية عن العيادة (للمتابعة الثانية)<input class="in" name="line2" value="${esc(l.line2 || '')}"></label>` : ''}
    <textarea class="in msg" rows="3">${esc(txt)}</textarea>
    <div class="acts"><button class="btn teal sm" data-do="fuig">${isIG(l.channel) ? 'نسخ وفتح إنستغرام' : 'إرسال الإيميل'}</button>
      <button class="btn ghost sm" data-do="fudone">تم إرسال المتابعة</button><button class="btn ghost sm" data-do="replied">رد علينا</button></div></div>`; };

  return { title: 'التواصل اليومي',
    tools: `<button class="btn ghost" id="setme">اسمي في الرسائل: ${esc(set.name || 'مو محدد')}</button><a class="btn ghost" href="#/import">+ جلب عيادات</a>`,
    html: `<div class="stats">
      <div class="stat"><div class="k">رسائل أولى اليوم</div><div class="v">${num(o.count)} / ${DAILY_NEW}</div><div class="meter"><i style="width:${Math.min(100, num(o.count) / DAILY_NEW * 100)}%"></i></div></div>
      <div class="stat"><div class="k">المجموع من 100</div><div class="v">${totalSent} / 100</div><div class="meter"><i style="width:${Math.min(100, totalSent)}%"></i></div></div>
      <div class="stat"><div class="k">متابعات اليوم</div><div class="v">${fus.length}</div></div>
      <div class="stat"><div class="k">عيادات جاهزة في القائمة</div><div class="v">${waiting}</div></div></div>
      <div class="tip">ترتيب الساعة: 1) رد على اللي ردوا  2) المتابعات  3) ${DAILY_NEW} رسالة جديدة موزّعة على ساعة أو ساعتين  4) سجّل أرقامك. قبل رسالة إنستغرام: تابع الحساب وعلّق تعليق صادق على بوست. وما ترسل لنفس العيادة على قناتين في نفس اليوم.</div>
      ${replied.length ? `<h3 class="sec">ردوا عليك، رد عليهم أول (${replied.length})</h3><div class="replies">${replied.map(l => `<a class="chip" href="#/leads" data-open="${l.id}">${esc(l.business)}</a>`).join('')}</div>
        <details class="rt"><summary>جدول الردود الجاهزة</summary>${[['قال: إيه أرسل / تفضل', YES], ...REPLIES].map(([k, v]) => `<div class="rr"><b>${esc(k)}</b><p>${esc(v.replace('{me}', me()))}</p><button class="btn ghost sm" data-copy="${esc(v.replace('{me}', me()))}">نسخ</button></div>`).join('')}</details>` : ''}
      <h3 class="sec">المتابعات (${fus.length})</h3>${fus.length ? fus.map(fuRow).join('') : '<div class="empty sm">ما فيه متابعات اليوم</div>'}
      <h3 class="sec">رسائل جديدة</h3>${queue.length ? queue.map(card).join('') : `<div class="empty sm">القائمة فاضية. <a href="#/import">اجلب عيادات</a></div>`}`,
    after() {
      $('#setme').onclick = () => { const n = prompt('اسمك كما يظهر في الرسائل (مثال: عبدالرحمن)', set.name || ''); if (n !== null) { set.name = n.trim(); saveSet(); render(); } };
      document.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { copy(b.dataset.copy); b.textContent = 'تم النسخ'; });
      document.querySelectorAll('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); C.editLead(db.leads.find(x => x.id === a.dataset.open)); });
      document.querySelectorAll('.oc').forEach(el => {
        const l = db.leads.find(x => x.id === el.dataset.id); if (!l) return;
        const ta = el.querySelector('.msg'), wc = el.querySelector('.wc');
        const val = () => Object.fromEntries([...el.querySelectorAll('input[name],select[name]')].map(i => [i.name, i.value.trim()]));
        const refresh = () => { if (!el.classList.contains('fu')) ta.value = firstMsg({ ...l, ...val() }); if (wc) wc.textContent = `${words(ta.value)} كلمة${words(ta.value) > 40 ? ' · طويلة، اختصر' : ''}`; };
        el.querySelectorAll('input[name],select[name]').forEach(i => i.oninput = refresh);
        ta.oninput = () => wc && (wc.textContent = `${words(ta.value)} كلمة`); refresh();
        const need = () => { const v = val(); if (!el.classList.contains('fu') && v.line.length < 8) { alert('اكتب السطر الشخصي أول: ملاحظة حقيقية عن العيادة'); return null; } if (/\[اسمك\]/.test(ta.value)) { alert('حدد اسمك من زر "اسمي في الرسائل"'); return null; } return v; };
        el.querySelectorAll('[data-do]').forEach(b => b.onclick = async () => {
          const d = b.dataset.do;
          try {
            if (d === 'save') { await save('leads', { ...l, ...val() }); b.textContent = 'تم'; return; }
            if (d === 'skip') { const why = prompt('ليش نتخطاها؟ (سلسلة، مسكّرة، ما فيه تواصل...)', ''); if (why === null) return; await save('leads', { ...l, stage: 'ما زبط', notes: [l.notes, `${today()}: تخطّي: ${why}`].filter(Boolean).join('\n') }); return render(); }
            if (d === 'replied') { await markReplied(l); return render(); }
            if (l.lastTouch === today() && !el.classList.contains('fu')) { alert('تواصلت مع هالعيادة اليوم. خلّها لبكرة'); return; }
            const v = need(); if (!v) return;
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
  await Promise.all([load('outreach'), load('leads')]);
  const days = [...db.outreach].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 21);
  const o = db.outreach.find(x => x.date === today()) || {};
  const F = [['count', 'رسائل جديدة'], ['followups', 'متابعات'], ['replies', 'ردود'], ['price', 'سأل عن السعر'], ['later', 'قال بعدين'], ['calls', 'مكالمات محجوزة'], ['emails', 'منها إيميل']];
  const sent = db.leads.filter(l => l.sent);
  const byV = v => { const s = sent.filter(l => l.version === v); const r = s.filter(l => ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'].includes(l.stage)); return `${r.length} رد من ${s.length}`; };
  const byC = c => { const s = sent.filter(l => l.channel === c); const r = s.filter(l => ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'].includes(l.stage)); return `${r.length} رد من ${s.length}`; };
  return { title: 'أرقامي', tools: '',
    html: `<div class="stats">${F.slice(2, 6).map(([k, t]) => `<div class="stat"><div class="k">${t} اليوم</div><div class="v">${num(o[k])}</div><div style="display:flex;gap:8px;margin-top:10px"><button class="btn teal sm" data-b="${k}" data-d="1">+1</button><button class="btn ghost sm" data-b="${k}" data-d="-1">−1</button></div></div>`).join('')}</div>
      <div class="stats">${Object.keys(MSG).map(v => `<div class="stat"><div class="k">النسخة ${v}</div><div class="v" style="font-size:20px">${byV(v)}</div></div>`).join('')}${CHANNELS.map(c => `<div class="stat"><div class="k">${c}</div><div class="v" style="font-size:20px">${byC(c)}</div></div>`).join('')}</div>
      <div class="wrap-t"><table><thead><tr><th>اليوم</th>${F.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${days.map(d => `<tr><td>${esc(d.date)}</td>${F.map(([k]) => `<td>${num(d[k])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="8" class="empty">ما فيه أرقام للحين</td></tr>`}</tbody></table></div>
      <p class="tip">قارن نفسك بنفسك. 50 رسالة بلا ولا رد؟ قصّر الرسالة أو بدّل السؤال الأخير أو القناة، مو المجال.</p>`,
    after() { document.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => { await bump(b.dataset.b, +b.dataset.d); render(); }); } };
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
