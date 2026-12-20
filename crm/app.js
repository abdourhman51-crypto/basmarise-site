// BasmaRise agency CRM: one-file vanilla app. Data lives behind /api/crm.
(() => {
'use strict';
const LEAD_STAGES = ['عميل محتمل', 'تواصلنا', 'رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل', 'ما زبط'];
const PATIENT_STAGES = ['رسالة جديدة', 'تم الرد', 'مهتم', 'موعد محجوز', 'حضر', 'ما حضر', 'ما زبط'];
const SOURCES = ['إيميل', 'إنستغرام', 'تيك توك', 'واتساب', 'الموقع', 'توصية', 'أخرى'];
const PATIENT_SOURCES = ['إعلان إنستغرام', 'إعلان تيك توك', 'إعلان سناب', 'واتساب', 'اتصال', 'أخرى'];
const DAILY_GOAL = 12;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const month = () => today().slice(0, 7);
const num = v => Number(String(v || '').replace(/[^\d.]/g, '')) || 0;
const money = v => num(v).toLocaleString('en-US') + ' $';
const waLink = p => { const d = String(p || '').replace(/\D/g, '').replace(/^00/, ''); return d.length >= 8 ? 'https://wa.me/' + d : ''; };
const db = {};

async function api(a, opts = {}) {
  const q = new URLSearchParams({ a, ...(opts.c ? { c: opts.c } : {}), ...(opts.q || {}) });
  const r = await fetch('/api/crm?' + q, opts.body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts.body) } : { method: opts.method || 'GET' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && a !== 'login') { showLogin(); throw new Error('auth'); }
  if (!r.ok) throw new Error(j.error || 'خطأ في الحفظ، جرّب مرة ثانية');
  return j;
}
const load = async c => (db[c] = (await api('list', { c })).rows);
const save = async (c, row) => { const r = (await api('save', { c, body: { row } })).row; const i = db[c].findIndex(x => x.id === r.id); i < 0 ? db[c].push(r) : (db[c][i] = r); return r; };
const del = async (c, id) => { await api('del', { c, body: { id } }); db[c] = db[c].filter(x => x.id !== id); };

/* ---------- login ---------- */
function showLogin() {
  document.body.innerHTML = `<div class="login"><form id="lf"><img src="/img/logo.webp?v=3" alt="BasmaRise"><h2>لوحة الوكالة</h2>
    <input class="in" type="password" name="p" placeholder="كلمة السر" autocomplete="current-password" required><div class="err" id="le"></div>
    <button class="btn teal">دخول</button></form></div>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const r = await fetch('/api/crm?a=login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: e.target.p.value }) });
    if (r.ok) location.reload(); else $('#le').textContent = 'كلمة السر غلط';
  };
}

/* ---------- drawer form ---------- */
function form(title, fields, row, onSave, onDelete, extra = '') {
  const f = fields.map(([k, label, type, opts]) => {
    const v = esc(row[k] ?? '');
    if (type === 'select') return `<label>${label}<select class="in" name="${k}">${opts.map(o => { const [val, txt] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}"${String(row[k] ?? '') === String(val) ? ' selected' : ''}>${esc(txt)}</option>`; }).join('')}</select></label>`;
    if (type === 'area') return `<label>${label}<textarea class="in" name="${k}" rows="4">${v}</textarea></label>`;
    return `<label>${label}<input class="in" name="${k}" type="${type || 'text'}" value="${v}"${type === 'tel' ? ' dir="ltr"' : ''}></label>`;
  }).join('');
  $('#panel').innerHTML = `<h2>${esc(title)}</h2><form id="df" style="display:grid;gap:14px">${f}${extra}<div class="err" id="de"></div>
    <div class="acts"><button class="btn teal">حفظ</button><button type="button" class="btn ghost" id="dc">إلغاء</button>${onDelete ? '<button type="button" class="btn danger" id="dd" style="margin-inline-start:auto">حذف</button>' : ''}</div></form>`;
  $('#drawer').classList.add('on');
  $('#dc').onclick = close;
  if (onDelete) $('#dd').onclick = async () => { if (confirm('متأكد تبي تحذف؟')) { await onDelete(); close(); render(); } };
  $('#df').onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try { await onSave({ ...row, ...data }); close(); render(); } catch (err) { $('#de').textContent = err.message; }
  };
}
const close = () => $('#drawer').classList.remove('on');
$('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer') close(); });

/* ---------- kanban ---------- */
function board(rows, stages, card, onMove) {
  return `<div class="board">${stages.map(s => {
    const list = rows.filter(r => (r.stage || stages[0]) === s);
    return `<div class="col" data-stage="${esc(s)}"><h3><b>${esc(s)}</b><span>${list.length}</span></h3>${list.map(r => `<div class="cardx" draggable="true" data-id="${r.id}">${card(r)}</div>`).join('')}</div>`;
  }).join('')}</div>`;
}
function wireBoard(onOpen, onMove) {
  document.querySelectorAll('.cardx').forEach(el => {
    el.onclick = e => { if (!e.target.closest('a')) onOpen(el.dataset.id); };
    el.ondragstart = e => e.dataTransfer.setData('text/plain', el.dataset.id);
  });
  document.querySelectorAll('.col').forEach(col => {
    col.ondragover = e => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = async e => { e.preventDefault(); col.classList.remove('over'); await onMove(e.dataTransfer.getData('text/plain'), col.dataset.stage); render(); };
  });
}
const dueTag = d => !d ? '' : `<span class="due ${d < today() ? 'late' : d === today() ? 'today' : ''}">${d === today() ? 'اليوم' : esc(d)}</span>`;
const waBtn = p => waLink(p) ? `<a class="wa" href="${waLink(p)}" target="_blank" rel="noopener">واتساب</a>` : '';
const match = (r, q, keys) => !q || keys.some(k => String(r[k] || '').toLowerCase().includes(q.toLowerCase()));

/* ---------- pages ---------- */
const state = { q: '', src: '' };
const LEAD_FIELDS = [['business', 'اسم العيادة'], ['owner', 'اسم الدكتور / صاحب العيادة'], ['instagram', 'إنستغرام (بدون @)'], ['email', 'الإيميل', 'email'], ['phone', 'الجوال', 'tel'], ['website', 'الموقع'], ['city', 'المدينة'], ['district', 'الحي'], ['line', 'السطر الشخصي'], ['line2', 'ملاحظة ثانية (للمتابعة)'], ['channel', 'القناة', 'select', ['', 'إنستغرام (حسابي)', 'إنستغرام (الوكالة)', 'إيميل', 'واتساب', 'مكالمة']], ['version', 'نسخة الرسالة', 'select', ['', 'أ', 'ب', 'ج']], ['source', 'المصدر', 'select', ['', 'خرائط جوجل', ...SOURCES]], ['stage', 'المرحلة', 'select', LEAD_STAGES], ['next', 'المتابعة الجاية', 'date'], ['lineSrc', 'مصدر السطر الشخصي'], ['later', 'نرجع له بتاريخ', 'date'], ['replyText', 'ردهم', 'area'], ['market', 'السوق', 'select', ['', 'الخليج', 'الجزائر']], ['whatsapp', 'واتساب', 'tel'], ['facebook', 'صفحة فيسبوك'], ['gap', 'المشكل اللي نحلّوه'], ['notes', 'ملاحظات', 'area']];
const editLead = r => form(r.id ? r.business || 'عميل محتمل' : 'عميل محتمل جديد', LEAD_FIELDS, r, x => save('leads', x), r.id && (() => del('leads', r.id)));
const leadCard = r => `<div class="t">${esc(r.business || 'بلا اسم')}</div><div class="s">${esc([r.owner, r.district || r.city, r.channel].filter(Boolean).join(' · '))}</div><div class="row">${dueTag(r.next)}<span>${r.instagram ? `<a class="wa" href="https://www.instagram.com/${encodeURIComponent(r.instagram)}/" target="_blank" rel="noopener">IG</a> ` : ''}${r.email ? '<span class="wa">@</span>' : ''}</span></div>`;

const pages = {
  async leads() {
    await load('leads');
    const rows = db.leads.filter(r => match(r, state.q, ['business', 'owner', 'city', 'phone', 'notes']) && (!state.src || r.source === state.src));
    return { title: 'العملاء المحتملين', tools: `<input class="in search" id="q" placeholder="بحث" value="${esc(state.q)}"><select class="in" id="src"><option value="">كل المصادر</option>${SOURCES.map(s => `<option${s === state.src ? ' selected' : ''}>${s}</option>`).join('')}</select><button class="btn teal" id="add">+ عميل محتمل</button>`,
      html: board(rows, LEAD_STAGES, leadCard),
      after() {
        wireBoard(id => editLead(db.leads.find(x => x.id === id)), (id, stage) => save('leads', { ...db.leads.find(x => x.id === id), stage }));
        $('#add').onclick = () => editLead({ stage: LEAD_STAGES[0], next: today() });
      } };
  },
  async today() {
    await Promise.all([load('leads'), load('outreach')]);
    const due = db.leads.filter(r => r.next && r.next <= today() && !['عميل', 'ما زبط'].includes(r.stage)).sort((a, b) => a.next.localeCompare(b.next));
    const o = db.outreach.find(x => x.date === today()) || { date: today(), count: 0 };
    const n = num(o.count), pct = Math.min(100, Math.round(n / DAILY_GOAL * 100));
    return { title: 'اليوم', tools: '',
      html: `<div class="stats"><div class="stat"><div class="k">أول رسائل أرسلتها اليوم</div><div class="v">${n} / ${DAILY_GOAL}</div><div class="meter"><i style="width:${pct}%"></i></div>
        <div style="display:flex;gap:8px;margin-top:12px"><button class="btn teal sm" id="plus">+1</button><button class="btn ghost sm" id="minus">−1</button></div></div>
        <div class="stat"><div class="k">متابعات اليوم والمتأخرة</div><div class="v">${due.length}</div></div></div>
        ${due.length ? `<div class="wrap-t"><table><thead><tr><th>العيادة</th><th>المرحلة</th><th>المتابعة</th><th></th></tr></thead><tbody>${due.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.business)}</b><div class="s" style="color:var(--muted);font-size:13px">${esc(r.owner || '')}</div></td><td>${esc(r.stage)}</td><td>${dueTag(r.next)}</td><td>${waBtn(r.phone)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">ما عندك متابعات اليوم</div>'}`,
      after() {
        const bump = d => save('outreach', { ...o, count: String(Math.max(0, n + d)) }).then(render);
        $('#plus').onclick = () => bump(1); $('#minus').onclick = () => bump(-1);
        document.querySelectorAll('tbody tr').forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) editLead(db.leads.find(x => x.id === tr.dataset.id)); });
      } };
  },
  async clients() {
    await Promise.all([load('clients'), load('freelancers')]);
    const fl = [['', '—'], ...db.freelancers.map(f => [f.id, f.name])];
    const F = [['business', 'العيادة'], ['owner', 'صاحب العيادة'], ['phone', 'الواتساب', 'tel'], ['fee', 'الاشتراك الشهري ($)', 'number'], ['start', 'تاريخ البداية', 'date'], ['payday', 'يوم الدفع في الشهر', 'number'], ['freelancer', 'الفريلانسر المسؤول', 'select', fl], ['status', 'الحالة', 'select', ['نشط', 'متوقف', 'منتهي']], ['notes', 'ملاحظات', 'area']];
    const edit = r => form(r.id ? r.business : 'عميل جديد', F, r, x => save('clients', x), r.id && (() => del('clients', r.id)));
    const rows = db.clients.filter(r => match(r, state.q, ['business', 'owner', 'phone']));
    const flName = id => (db.freelancers.find(f => f.id === id) || {}).name || '—';
    return { title: 'العملاء', tools: `<input class="in search" id="q" placeholder="بحث" value="${esc(state.q)}"><button class="btn teal" id="add">+ عميل</button>`,
      html: rows.length ? `<div class="wrap-t"><table><thead><tr><th>العيادة</th><th>الاشتراك</th><th>البداية</th><th>يوم الدفع</th><th>الفريلانسر</th><th>الحالة</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.business)}</b></td><td>${money(r.fee)}</td><td>${esc(r.start || '—')}</td><td>${esc(r.payday || '—')}</td><td>${esc(flName(r.freelancer))}</td><td><span class="pill ${r.status === 'نشط' ? 'ok' : ''}">${esc(r.status || '—')}</span></td><td><a class="btn ghost sm" href="#/clinic/${r.id}">مرضى العيادة</a></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">ما فيه عملاء للحين</div>',
      after() {
        $('#add').onclick = () => edit({ status: 'نشط', start: today() });
        document.querySelectorAll('tbody tr').forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) edit(db.clients.find(x => x.id === tr.dataset.id)); });
      } };
  },
  async clinic(cid) {
    await Promise.all([load('clients'), load('patients')]);
    const c = db.clients.find(x => x.id === cid);
    if (!c) return { title: 'العيادة غير موجودة', tools: '', html: '<div class="empty"><a href="#/clients">رجوع للعملاء</a></div>' };
    const F = [['name', 'اسم المريض'], ['phone', 'الجوال', 'tel'], ['service', 'الخدمة'], ['source', 'المصدر', 'select', ['', ...PATIENT_SOURCES]], ['stage', 'المرحلة', 'select', PATIENT_STAGES], ['appt', 'موعد الحجز', 'datetime-local'], ['notes', 'ملاحظات', 'area']];
    const edit = r => form(r.id ? r.name : 'مريض جديد', F, r, x => save('patients', { ...x, client: cid }), r.id && (() => del('patients', r.id)));
    const rows = db.patients.filter(p => p.client === cid && match(p, state.q, ['name', 'phone', 'service']));
    const link = `${location.origin}/portal/?t=${c.token}`;
    return { title: `مرضى ${c.business}`, tools: `<input class="in search" id="q" placeholder="بحث" value="${esc(state.q)}"><button class="btn ghost" id="copy">نسخ رابط العيادة</button><a class="btn ghost" href="${link}" target="_blank" rel="noopener">فتح عرض العيادة</a><button class="btn teal" id="add">+ مريض</button>`,
      html: board(rows, PATIENT_STAGES, r => `<div class="t">${esc(r.name || 'بلا اسم')}</div><div class="s">${esc([r.service, r.source].filter(Boolean).join(' · '))}</div><div class="row">${r.appt ? `<span class="due">${esc(r.appt.replace('T', ' '))}</span>` : ''}${waBtn(r.phone)}</div>`),
      after() {
        wireBoard(id => edit(db.patients.find(x => x.id === id)), (id, stage) => save('patients', { ...db.patients.find(x => x.id === id), stage }));
        $('#add').onclick = () => edit({ stage: PATIENT_STAGES[0] });
        $('#copy').onclick = () => navigator.clipboard.writeText(link).then(() => { $('#copy').textContent = 'تم النسخ'; });
      } };
  },
  async freelancers() {
    await load('freelancers');
    const F = [['name', 'الاسم'], ['service', 'الخدمة'], ['phone', 'الواتساب', 'tel'], ['cost', 'التكلفة الشهرية ($)', 'number']];
    const edit = r => form(r.id ? r.name : 'فريلانسر جديد', F, r, x => save('freelancers', x), r.id && (() => del('freelancers', r.id)));
    const rows = db.freelancers.filter(r => match(r, state.q, ['name', 'service', 'phone']));
    return { title: 'الفريلانسرز', tools: `<input class="in search" id="q" placeholder="بحث" value="${esc(state.q)}"><button class="btn teal" id="add">+ فريلانسر</button>`,
      html: rows.length ? `<div class="wrap-t"><table><thead><tr><th>الاسم</th><th>الخدمة</th><th>التكلفة الشهرية</th><th></th></tr></thead><tbody>${rows.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.name)}</b></td><td>${esc(r.service || '—')}</td><td>${money(r.cost)}</td><td>${waBtn(r.phone)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">ما فيه فريلانسرز للحين</div>',
      after() {
        $('#add').onclick = () => edit({});
        document.querySelectorAll('tbody tr').forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) edit(db.freelancers.find(x => x.id === tr.dataset.id)); });
      } };
  },
  async tasks() {
    await Promise.all([load('tasks'), load('clients'), load('freelancers')]);
    const cl = [['', '—'], ...db.clients.map(c => [c.id, c.business])];
    const ow = [['me', 'أنا'], ...db.freelancers.map(f => [f.id, f.name])];
    const F = [['title', 'المهمة'], ['client', 'العميل', 'select', cl], ['owner', 'المسؤول', 'select', ow], ['due', 'آخر أجل', 'date'], ['status', 'الحالة', 'select', ['للعمل', 'قيد التنفيذ', 'تم']]];
    const edit = r => form(r.id ? r.title : 'مهمة جديدة', F, r, x => save('tasks', x), r.id && (() => del('tasks', r.id)));
    const name = (list, id, k) => (list.find(x => x.id === id) || {})[k] || (id === 'me' ? 'أنا' : '—');
    const rows = db.tasks.filter(r => match(r, state.q, ['title']) && (!state.src || r.status === state.src)).sort((a, b) => (a.status === 'تم') - (b.status === 'تم') || String(a.due).localeCompare(String(b.due)));
    return { title: 'المهام', tools: `<input class="in search" id="q" placeholder="بحث" value="${esc(state.q)}"><select class="in" id="src"><option value="">كل الحالات</option>${['للعمل', 'قيد التنفيذ', 'تم'].map(s => `<option${s === state.src ? ' selected' : ''}>${s}</option>`).join('')}</select><button class="btn teal" id="add">+ مهمة</button>`,
      html: rows.length ? `<div class="wrap-t"><table><thead><tr><th>المهمة</th><th>العميل</th><th>المسؤول</th><th>آخر أجل</th><th>الحالة</th></tr></thead><tbody>${rows.map(r => `<tr data-id="${r.id}"><td><b>${esc(r.title)}</b></td><td>${esc(name(db.clients, r.client, 'business'))}</td><td>${esc(name(db.freelancers, r.owner, 'name'))}</td><td>${r.status === 'تم' ? esc(r.due || '—') : dueTag(r.due) || '—'}</td><td><span class="pill ${r.status === 'تم' ? 'ok' : ''}">${esc(r.status || 'للعمل')}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">ما فيه مهام</div>',
      after() {
        $('#add').onclick = () => edit({ owner: 'me', status: 'للعمل', due: today() });
        document.querySelectorAll('tbody tr').forEach(tr => tr.onclick = () => edit(db.tasks.find(x => x.id === tr.dataset.id)));
      } };
  },
  async money() {
    await Promise.all([load('clients'), load('freelancers'), load('payments')]);
    const m = state.month || month();
    const active = db.clients.filter(c => c.status === 'نشط');
    const pay = c => db.payments.find(p => p.client === c.id && p.month === m);
    const due = active.reduce((s, c) => s + num(c.fee), 0);
    const paid = active.filter(c => String((pay(c) || {}).paid) === 'true').reduce((s, c) => s + num(c.fee), 0);
    const cost = db.freelancers.reduce((s, f) => s + num(f.cost), 0);
    return { title: 'الفلوس', tools: `<input class="in" type="month" id="mon" value="${m}">`,
      html: `<div class="stats"><div class="stat"><div class="k">المستحق من العملاء هالشهر</div><div class="v">${money(due)}</div></div><div class="stat"><div class="k">اللي وصل</div><div class="v" style="color:var(--green)">${money(paid)}</div></div><div class="stat"><div class="k">المستحق للفريلانسرز</div><div class="v">${money(cost)}</div></div><div class="stat"><div class="k">ربح الشهر (الاشتراكات ناقص الفريلانسرز)</div><div class="v">${money(due - cost)}</div></div></div>
        <h3 style="margin:6px 0 10px">العملاء</h3>${active.length ? `<div class="wrap-t"><table><thead><tr><th>العميل</th><th>الاشتراك</th><th>يوم الدفع</th><th>الحالة</th></tr></thead><tbody>${active.map(c => { const ok = String((pay(c) || {}).paid) === 'true'; return `<tr data-id="${c.id}"><td><b>${esc(c.business)}</b></td><td>${money(c.fee)}</td><td>${esc(c.payday || '—')}</td><td><span class="pill ${ok ? 'ok' : 'no'}">${ok ? 'مدفوع' : 'ما دفع'}</span></td></tr>`; }).join('')}</tbody></table></div><p style="color:var(--muted);font-size:13px;margin-top:8px">اضغط على العميل باش تبدّل حالة الدفع</p>` : '<div class="empty">ما فيه عملاء نشطين</div>'}
        <h3 style="margin:22px 0 10px">الفريلانسرز</h3>${db.freelancers.length ? `<div class="wrap-t"><table><thead><tr><th>الاسم</th><th>الخدمة</th><th>المستحق</th></tr></thead><tbody>${db.freelancers.map(f => `<tr><td><b>${esc(f.name)}</b></td><td>${esc(f.service || '—')}</td><td>${money(f.cost)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">ما فيه فريلانسرز</div>'}`,
      after() {
        $('#mon').onchange = e => { state.month = e.target.value; render(); };
        document.querySelectorAll('tbody tr[data-id]').forEach(tr => tr.onclick = async () => {
          const c = db.clients.find(x => x.id === tr.dataset.id), p = pay(c);
          await save('payments', { ...(p || { client: c.id, month: m }), paid: String(!(p && String(p.paid) === 'true')) }); render();
        });
      } };
  },
};

const NAV = [['today', 'اليوم'], ['outreach', 'التواصل اليومي'], ['leads', 'العملاء المحتملين'], ['numbers', 'أرقامي'], ['import', 'جلب العيادات'], ['clients', 'العملاء'], ['tasks', 'المهام'], ['freelancers', 'الفريلانسرز'], ['money', 'الفلوس']];
let current = '';
async function render() {
  const [page, arg] = (location.hash.replace(/^#\//, '') || 'today').split('/');
  if (page + arg !== current) { state.q = ''; state.src = ''; current = page + arg; }
  const fn = pages[page] || pages.today;
  let view;
  try { view = await fn(arg); } catch (e) { if (e.message === 'auth') return; view = { title: 'صار خطأ', tools: '', html: `<div class="empty">${esc(e.message)}</div>` }; }
  const navKey = page === 'clinic' ? 'clients' : page;
  $('#root').innerHTML = `<div class="app"><nav class="side"><div class="brand"><img src="/img/logo.webp?v=3" alt="BasmaRise"></div>
    ${NAV.map(([k, l]) => `<a href="#/${k}" class="${k === navKey ? 'on' : ''}">${l}${k === 'today' && db.leads ? `<span class="badge">${db.leads.filter(r => r.next && r.next <= today() && !['عميل', 'ما زبط'].includes(r.stage)).length}</span>` : ''}</a>`).join('')}
    <div class="grow"></div><button class="out" id="out">خروج</button></nav>
    <main>${store === 'local' ? '<div class="note">وضع التجربة: البيانات محفوظة محلياً</div>' : store === 'none' ? '<div class="note">مخزن البيانات مو مربوط للحين: من Vercel افتح Storage وسوّ Blob خاص (Private) واربطه بمشروع basmarise-site</div>' : ''}<div class="head"><h1>${esc(view.title)}</h1>${view.tools}</div>${view.html}</main></div>`;
  const q = $('#q'); if (q) { q.oninput = e => { state.q = e.target.value; clearTimeout(q.t); q.t = setTimeout(() => render().then(() => { const n = $('#q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }), 250); }; }
  const s = $('#src'); if (s) s.onchange = e => { state.src = e.target.value; render(); };
  $('#out').onclick = async () => { await api('logout', { method: 'POST' }); location.reload(); };
  view.after && view.after();
}

let store = '';
window.CRM = { $, esc, today, num, api, load, save, del, db, render, form, close, editLead, pages };
(async () => {
  await new Promise(r => setTimeout(r)); // let crm/outreach.js register its pages
  try { store = (await api('me')).store; } catch { return; }
  if (!db.leads) await load('leads').catch(() => {});
  window.addEventListener('hashchange', render);
  render();
})();
})();
