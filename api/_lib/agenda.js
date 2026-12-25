// The clinic desk: agenda, patients, follow-ups. Pure rules shared by the server (api/clinic.js) and the in-browser demo.
// `db` = { get(id), ensure(row), change(id, fn), find(kind, client, {from,to}) }. Rows live in the `patients` table and carry a `kind`:
//   clinic (settings) · user (staff) · person (patient) · day (one clinic day: appointments + blocks). A whole day is ONE row, so two
//   bookings at the same moment go through the row's optimistic lock and can never take the same slot.
const STATES = ['booked', 'confirmed', 'arrived', 'chair', 'done', 'noshow', 'cancelled'];
const CAME = ['arrived', 'chair', 'done'];
const FREED = ['noshow', 'cancelled']; // their time is free again
const SRC = ['ad', 'phone', 'walk', 'old', 'other'];
const ROLES = ['owner', 'dentist', 'desk'];
const SERVICES = [{ n: 'فحص', min: 30 }, { n: 'تنظيف الجير', min: 30 }, { n: 'حشوة', min: 45 }, { n: 'علاج العصب', min: 60 }, { n: 'تاج (couronne)', min: 60 }, { n: 'زرع (implant)', min: 60 }, { n: 'تقويم', min: 30 }, { n: 'قلع', min: 30 }];
const WEEK = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, d === 5 ? [] : [['09:00', '12:00'], ['13:00', '17:00']]])); // Friday closed

const str = (v, n = 120) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const mins = t => { const [h, m] = String(t).split(':'); return +h * 60 + +m; };
const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t));
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(String(d)) && !isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const weekday = d => new Date(d + 'T12:00:00Z').getUTCDay();
const digits = p => { let d = String(p ?? '').replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g, '').replace(/^00/, ''); if (/^0[5-7]\d{8}$/.test(d)) d = '213' + d.slice(1); return d.slice(0, 15); };
const plain = s => String(s ?? '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '').replace(/\s+/g, ' ').trim();
const fail = (msg, status = 400, code = '') => { throw Object.assign(new Error(msg), { status, code }); };
function clock(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
const dayId = (client, date) => `day-${client}-${date}`;
const newClinic = (client, name, extra = {}) => ({ id: 'clinic-' + client, kind: 'clinic', client, name: str(name), tz: 'Africa/Algiers', slot: 30, week: WEEK, services: SERVICES, bot: 'free', goal: null, ...extra });
const emptyDay = (client, date) => ({ id: dayId(client, date), kind: 'day', client, date, appts: [], blocks: [] });

const over = (a, b) => a.from < b.to && b.from < a.to;
const spanOf = x => ({ from: mins(x.start), to: mins(x.start) + (+x.min || 30) });
const busyOf = (day, doc, skip) => [
  ...day.appts.filter(a => a.doc === doc && a.id !== skip && !FREED.includes(a.state) && !a.queue).map(spanOf),
  ...day.blocks.filter(b => b.type === 'busy' && (b.doc === doc || !b.doc)).map(spanOf)];
const hoursOf = (clinic, date) => ((clinic.week || WEEK)[weekday(date)] || []).map(([a, b]) => ({ from: mins(a), to: mins(b) }));
// Free starts for one dentist. bot = only what the assistant may fill.
function freeStarts(clinic, day, doc, min, { now, bot } = {}) {
  const busy = busyOf(day, doc), step = +clinic.slot || 30, out = [];
  let open = hoursOf(clinic, day.date);
  if (bot && clinic.bot === 'open') {
    const mine = day.blocks.filter(b => b.type === 'open' && (b.doc === doc || !b.doc)).map(spanOf);
    open = open.flatMap(h => mine.filter(m => over(h, m)).map(m => ({ from: Math.max(h.from, m.from), to: Math.min(h.to, m.to) })));
  }
  for (const h of open) for (let t = h.from; t + min <= h.to; t += step) {
    if (now && (day.date < now.date || (day.date === now.date && t <= mins(now.time)))) continue;
    if (!busy.some(b => over({ from: t, to: t + min }, b))) out.push(hhmm(t));
  }
  return [...new Set(out)].sort();
}

// ctx: { client, me: {id, role, name} | bot:true, now: ms, id: () => string }
function desk(db, ctx) {
  const { client, me = {}, bot } = ctx, stamp = () => new Date(ctx.now).toISOString();
  const need = (...roles) => { if (!bot && !roles.includes(me.role)) fail('هاذ الحاجة ماشي في صلاحياتك', 403); };
  const clinicOf = async () => (await db.get('clinic-' + client)) || fail('العيادة ماشي موجودة', 404);
  const mine = async id => { const r = await db.get(String(id || '')); return r && r.client === client ? r : null; };
  const team = async () => (await db.find('user', client)).filter(u => u.active !== false);
  const docsOf = async () => (await team()).filter(u => u.doc).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
  const day = async date => (await db.get(dayId(client, date))) || emptyDay(client, date);
  const onDay = async (date, fn) => { await db.ensure({ ...emptyDay(client, date), created: stamp() }); let out; const r = await db.change(dayId(client, date), d => { out = fn(d); d.updated = stamp(); return d; }); if (!r) fail('اليوم ما تحلش، عاود جرب', 409); return out; };
  const onPerson = (id, fn) => db.change(id, p => { if (p.client !== client || p.kind !== 'person') return null; fn(p); p.updated = stamp(); return p; });
  const sees = a => me.role !== 'dentist' || a.doc === me.id;
  const dateOk = d => isDate(d) ? d : fail('التاريخ ماشي صحيح');
  const who = () => bot ? 'bot' : me.id;

  async function person(b) {
    if (b.pid) { const p = await mine(b.pid); if (!p || p.kind !== 'person') fail('المريض ماشي موجود', 404); return p; }
    const name = str(b.name, 80), phone = digits(b.phone); if (!name) fail('اكتب اسم المريض');
    if (bot && phone.length < 8) fail('رقم الهاتف ناقص');
    const same = phone ? (await db.find('person', client)).find(p => p.phone === phone && plain(p.name) === plain(name)) : null; // a family can share one phone
    if (same) return same;
    const p = { id: 'p-' + ctx.id(), kind: 'person', client, name, phone, src: SRC.includes(b.src) ? b.src : bot ? 'ad' : 'other', note: '', priv: '', created: stamp(), fu: null };
    await db.ensure(p); return p;
  }
  function place(clinic, d, a, { force, skip, now }) {
    const s = spanOf(a), hours = hoursOf(clinic, d.date);
    if (bot) { if (!freeStarts(clinic, d, a.doc, a.min, { now, bot: true }).includes(a.start)) fail('هاذ الوقت ما بقاش فارغ', 409, 'taken'); return; }
    if (force) return;
    if (busyOf(d, a.doc, skip).some(b => over(s, b))) fail('هاذ الوقت فيه موعد آخر', 409, 'taken');
    if (!hours.some(h => s.from >= h.from && s.to <= h.to)) fail('هاذ الموعد يخرج على وقت الخدمة', 409, 'closed');
  }
  const shown = d => ({ date: d.date, blocks: d.blocks, appts: d.appts.filter(sees) });
  const findAppt = (d, id) => { const a = d.appts.find(x => x.id === id); if (!a || !(bot || sees(a))) fail('الموعد ماشي موجود', 404); return a; };

  const act = {
    async boot() {
      const c = await clinicOf(), now = clock(ctx.now, c.tz);
      return { me: { id: me.id, name: me.name, role: me.role }, clinic: c, now, team: (await team()).map(({ id, name, role, doc, login }) => ({ id, name, role, doc: !!doc, login })), day: shown(await day(now.date)), follow: (await act.follow()).length };
    },
    async days(b) {
      const from = dateOk(b.from), to = dateOk(b.to || b.from); if (to < from || addDays(from, 41) < to) fail('المدة طويلة');
      const got = new Map((await db.find('day', client, { from, to })).map(d => [d.date, d])), out = [];
      for (let d = from; d <= to; d = addDays(d, 1)) out.push(shown(got.get(d) || emptyDay(client, d)));
      return out;
    },
    async book(b) {
      const c = await clinicOf(), date = dateOk(b.date), now = clock(ctx.now, c.tz), docs = await docsOf();
      const doc = b.doc || (docs[0] || {}).id; if (!docs.some(x => x.id === doc)) fail('اختار الطبيب');
      if (me.role === 'dentist' && doc !== me.id) fail('تقدر تزيد في جدولك برك', 403);
      if (!isTime(b.start)) fail('الساعة ماشي صحيحة'); if (date < now.date) fail('هاذ النهار فات');
      const svc = str(b.svc, 60), min = Math.min(240, Math.max(10, +b.min || ((c.services || []).find(s => s.n === svc) || {}).min || +c.slot || 30));
      const draft = { doc, start: b.start, min };
      place(c, await day(date), draft, { force: b.force, now }); // before creating a patient for nothing
      const p = await person(b), a = { id: 'a-' + ctx.id(), pid: p.id, name: p.name, phone: p.phone, ...draft, svc, src: SRC.includes(b.src) ? b.src : bot ? 'ad' : p.src, state: 'booked', by: who(), note: str(b.note, 300), at: stamp() };
      await onDay(date, d => { place(c, d, a, { force: b.force, now }); d.appts.push(a); });
      await onPerson(p.id, x => { x.last = { date, start: a.start, svc, state: 'booked', doc }; x.fu = null; });
      return { ...a, date };
    },
    // someone who came without an appointment: straight to the waiting room
    async walk(b) {
      need('owner', 'dentist', 'desk'); const c = await clinicOf(), now = clock(ctx.now, c.tz), docs = await docsOf(), doc = me.role === 'dentist' ? me.id : b.doc || (docs[0] || {}).id;
      if (!docs.some(x => x.id === doc)) fail('اختار الطبيب');
      const p = await person({ ...b, src: b.src || 'walk' }), svc = str(b.svc, 60);
      const a = { id: 'a-' + ctx.id(), pid: p.id, name: p.name, phone: p.phone, doc, start: now.time, min: ((c.services || []).find(s => s.n === svc) || {}).min || 30, svc, src: SRC.includes(b.src) ? b.src : p.src, state: 'arrived', queue: true, by: who(), note: '', at: stamp(), came: stamp() };
      await onDay(now.date, d => { d.appts.push(a); });
      await onPerson(p.id, x => { x.last = { date: now.date, start: a.start, svc, state: 'arrived', doc }; x.fu = null; });
      return { ...a, date: now.date };
    },
    async state(b) {
      const c = await clinicOf(), date = dateOk(b.date), now = clock(ctx.now, c.tz), st = STATES.includes(b.state) ? b.state : fail('حالة ماشي معروفة');
      if (bot && !['confirmed', 'cancelled'].includes(st)) fail('المساعد ما يقدرش يبدل هاذي', 403);
      if ([...CAME, 'noshow'].includes(st) && date > now.date) fail('الموعد مازال ما جاش وقتو');
      const a = await onDay(date, d => {
        const x = findAppt(d, b.id);
        if (bot && !['booked', 'confirmed'].includes(x.state)) fail('الموعد تبدل من قبل', 409);
        // bringing back a cancelled or missed appointment must not land on somebody else
        if (FREED.includes(x.state) && !FREED.includes(st) && !b.force && !x.queue && busyOf(d, x.doc, x.id).some(s => over(spanOf(x), s))) fail('بلاصتو خذاها واحد آخر', 409, 'taken');
        x.state = st; if (st === 'arrived') x.came = stamp(); return { ...x };
      });
      const missed = st === 'noshow', gone = st === 'cancelled';
      await onPerson(a.pid, x => {
        x.last = { date, start: a.start, svc: a.svc, state: st, doc: a.doc };
        if (missed || gone) x.fu = { due: missed ? addDays(now.date, 1) : now.date, why: st, by: 'bot', note: '', tries: 0 };
        else if (x.fu && ['noshow', 'cancelled'].includes(x.fu.why)) x.fu = null;
      });
      return { ...a, date };
    },
    // the visit is over: one question, "when should they come back?"
    async finish(b) {
      need('owner', 'dentist', 'desk'); const c = await clinicOf(), now = clock(ctx.now, c.tz), date = dateOk(b.date); if (date > now.date) fail('الموعد مازال ما جاش وقتو');
      const back = Math.min(730, Math.max(0, Math.round(+b.back || 0)));
      const a = await onDay(date, d => { const x = findAppt(d, b.id); x.state = 'done'; if ('note' in b) x.note = str(b.note, 300); return { ...x }; });
      await onPerson(a.pid, x => {
        x.last = { date, start: a.start, svc: a.svc, state: 'done', doc: a.doc }; if ('note' in b) x.note = str(b.note, 300); if ('priv' in b) x.priv = str(b.priv, 600);
        x.fu = back ? { due: addDays(now.date, back), why: 'recall', by: b.by === 'us' ? 'us' : 'bot', note: str(b.note, 300), tries: 0 } : null;
      });
      return { ...a, date };
    },
    async move(b) {
      const c = await clinicOf(), now = clock(ctx.now, c.tz), date = dateOk(b.date), to = dateOk(b.to); if (!isTime(b.start)) fail('الساعة ماشي صحيحة'); if (to < now.date) fail('هاذ النهار فات');
      const old = { ...findAppt(await day(date), b.id) }; if (['chair', 'done'].includes(old.state)) fail('هاذ الموعد بدا ولا خلص');
      const doc = b.doc || old.doc; if (!(await docsOf()).some(x => x.id === doc)) fail('اختار الطبيب'); if (me.role === 'dentist' && doc !== me.id) fail('تقدر تبدل في جدولك برك', 403);
      const next = { ...old, start: b.start, doc, state: 'booked', queue: false, moved: (old.moved || 0) + 1 }; delete next.told; delete next.came;
      if (to === date) await onDay(date, d => { const i = d.appts.findIndex(x => x.id === old.id); if (i < 0) fail('الموعد ماشي موجود', 404); const rest = { ...d, appts: d.appts.filter(x => x.id !== old.id) }; place(c, rest, next, { force: b.force, now }); d.appts[i] = next; });
      else { // take the new place first: if it is gone, the old one is untouched
        await onDay(to, d => { place(c, d, next, { force: b.force, now }); if (!d.appts.some(x => x.id === next.id)) d.appts.push(next); });
        await onDay(date, d => { d.appts = d.appts.filter(x => x.id !== old.id); });
      }
      await onPerson(old.pid, x => { x.last = { date: to, start: next.start, svc: next.svc, state: 'booked', doc }; x.fu = null; });
      return { ...next, date: to };
    },
    async block(b) {
      need('owner', 'dentist', 'desk'); const date = dateOk(b.date); if (!isTime(b.start)) fail('الساعة ماشي صحيحة');
      const doc = me.role === 'dentist' ? me.id : str(b.doc, 60);
      const x = { id: 'b-' + ctx.id(), doc, start: b.start, min: Math.min(900, Math.max(10, +b.min || 30)), type: b.type === 'open' ? 'open' : 'busy', note: str(b.note, 80) };
      await onDay(date, d => { if (x.type === 'busy' && busyOf({ ...d, blocks: [] }, doc).some(s => over(spanOf(x), s))) fail('كاين موعد في هاذ الوقت', 409, 'taken'); d.blocks.push(x); }); return x;
    },
    async unblock(b) { need('owner', 'dentist', 'desk'); await onDay(dateOk(b.date), d => { d.blocks = d.blocks.filter(x => !(x.id === b.id && (me.role !== 'dentist' || x.doc === me.id))); }); return true; },
    async people(b = {}) {
      need('owner', 'dentist', 'desk'); const q = plain(b.q), n = digits(b.q);
      const raw = String(b.q ?? '').replace(/\D/g, '').replace(/^0/, '');
      return (await db.find('person', client)).filter(p => me.role !== 'dentist' || !p.last || p.last.doc === me.id).filter(p => !q || plain(p.name).includes(q) || (raw.length > 2 && (p.phone.includes(raw) || p.phone === n)))
        .sort((x, y) => String((y.last || {}).date || y.created).localeCompare(String((x.last || {}).date || x.created))).slice(0, 60);
    },
    async history(b) {
      const p = await mine(b.id); if (!p || p.kind !== 'person') fail('المريض ماشي موجود', 404); const c = await clinicOf(), t = clock(ctx.now, c.tz).date;
      const days = await db.find('day', client, { from: addDays(t, -730), to: addDays(t, 365) });
      return { person: bot ? { ...p, priv: undefined } : p, visits: days.flatMap(d => d.appts.filter(a => a.pid === p.id && (bot || sees(a))).map(a => ({ ...a, date: d.date }))).sort((x, y) => (y.date + y.start).localeCompare(x.date + x.start)) };
    },
    async savePerson(b) {
      need('owner', 'dentist', 'desk'); const p = await onPerson(String(b.id), x => { if ('name' in b) x.name = str(b.name, 80) || x.name; if ('phone' in b) x.phone = digits(b.phone); if ('note' in b) x.note = str(b.note, 300); if ('priv' in b) x.priv = str(b.priv, 600); if ('quiet' in b) { x.quiet = !!b.quiet; if (x.quiet) x.fu = null; } });
      if (!p) fail('المريض ماشي موجود', 404); return p;
    },
    async follow() {
      const c = await clinicOf(), t = clock(ctx.now, c.tz).date;
      return (await db.find('person', client)).filter(p => p.fu && !p.quiet && p.fu.due <= t && (bot || me.role !== 'dentist' || (p.last || {}).doc === me.id)).sort((x, y) => x.fu.due.localeCompare(y.fu.due));
    },
    // result: later (ask again in n days) · stop (leave them alone) · off (handled)
    async followed(b) {
      const c = await clinicOf(), t = clock(ctx.now, c.tz).date;
      const p = await onPerson(String(b.id), x => { if (!x.fu) return; if (b.result === 'later') x.fu = { ...x.fu, due: addDays(t, Math.min(365, Math.max(1, +b.days || 3))), tries: (x.fu.tries || 0) + 1 }; else { x.fu = null; if (b.result === 'stop') x.quiet = true; } });
      if (!p) fail('المريض ماشي موجود', 404); return p;
    },
    async stats(b = {}) {
      need('owner'); const c = await clinicOf(), t = clock(ctx.now, c.tz).date, from = isDate(b.from) ? b.from : t.slice(0, 8) + '01', to = isDate(b.to) ? b.to : t;
      const all = (await db.find('day', client, { from, to })).flatMap(d => d.appts.map(a => ({ ...a, date: d.date }))), n = f => all.filter(f).length;
      const uniq = (rows) => new Set(rows.filter(a => a.src === 'ad' && CAME.includes(a.state)).map(a => a.pid)).size;
      let goal = null; if (c.goal && c.goal.n) { const end = addDays(c.goal.from, (c.goal.days || 30) - 1); goal = { ...c.goal, end, got: uniq((await db.find('day', client, { from: c.goal.from, to: end < t ? end : t })).flatMap(d => d.appts)) }; }
      return { from, to, all: all.length, came: n(a => CAME.includes(a.state)), noshow: n(a => a.state === 'noshow'), cancelled: n(a => a.state === 'cancelled'), bot: n(a => a.by === 'bot'),
        ad: { booked: n(a => a.src === 'ad'), came: n(a => a.src === 'ad' && CAME.includes(a.state)), people: uniq(all) }, bySrc: SRC.map(s => ({ src: s, booked: n(a => a.src === s), came: n(a => a.src === s && CAME.includes(a.state)) })), goal };
    },
    async saveClinic(b) {
      need('owner'); const week = {};
      if (b.week) for (let d = 0; d < 7; d++) { week[d] = (Array.isArray(b.week[d]) ? b.week[d] : []).slice(0, 3).map(h => [h[0], h[1]]); let last = -1; for (const [x, y] of week[d]) { if (!isTime(x) || !isTime(y) || mins(x) >= mins(y) || mins(x) < last) fail('راجع ساعات الخدمة'); last = mins(y); } }
      return db.change('clinic-' + client, c => { if (b.week) c.week = week; if ([10, 15, 20, 30, 45, 60].includes(+b.slot)) c.slot = +b.slot; if (['free', 'open'].includes(b.bot)) c.bot = b.bot;
        if (Array.isArray(b.services)) c.services = b.services.map(s => ({ n: str(s.n, 60), min: Math.min(240, Math.max(10, +s.min || 30)) })).filter(s => s.n).slice(0, 40); c.updated = stamp(); return c; });
    },
    /* ---------- for the assistant only ---------- */
    async slots(b) {
      const c = await clinicOf(), now = clock(ctx.now, c.tz), docs = await docsOf(), svc = (c.services || []).find(s => s.n === b.svc), min = Math.min(240, Math.max(10, +b.min || (svc || {}).min || +c.slot || 30));
      const from = isDate(b.from) && b.from > now.date ? b.from : now.date, to = addDays(from, Math.min(21, Math.max(1, +b.days || 7)) - 1), got = new Map((await db.find('day', client, { from, to })).map(d => [d.date, d])), out = [];
      for (let d = from; d <= to; d = addDays(d, 1)) for (const u of docs) { if (b.doc && u.id !== b.doc) continue; const s = freeStarts(c, got.get(d) || emptyDay(client, d), u.id, min, { now, bot: true }); if (s.length) out.push({ date: d, doc: u.id, name: u.name, min, starts: s }); }
      return out;
    },
    // what to send now: reminders for tomorrow, and people to follow up (with what happened, never the private note)
    async due() {
      if (!bot) fail('للمساعد برك', 403); const c = await clinicOf(), now = clock(ctx.now, c.tz), tm = addDays(now.date, 1);
      const quiet = new Set((await db.find('person', client)).filter(p => p.quiet).map(p => p.id));
      return { clinic: c.name, remind: (await day(tm)).appts.filter(a => a.state === 'booked' && !a.told && a.phone && !quiet.has(a.pid)).map(({ id, pid, name, phone, start, svc }) => ({ id, pid, name, phone, date: tm, start, svc })),
        follow: (await act.follow()).filter(p => p.fu.by === 'bot' && p.phone && (p.fu.tries || 0) < 3).map(p => ({ pid: p.id, name: p.name, phone: p.phone, why: p.fu.why, note: p.fu.note || p.note, last: p.last, tries: p.fu.tries || 0 })) };
    },
    async told(b) { if (!bot) fail('للمساعد برك', 403); await onDay(dateOk(b.date), d => { findAppt(d, b.id).told = stamp(); }); return true; },
    // who is writing? everything the assistant should know before answering this number
    async context(b) {
      if (!bot) fail('للمساعد برك', 403); const n = digits(b.phone); if (n.length < 8) fail('رقم الهاتف ناقص');
      const ps = (await db.find('person', client)).filter(p => p.phone === n); return Promise.all(ps.map(async p => { const h = await act.history({ id: p.id }); return { pid: p.id, name: p.name, quiet: !!p.quiet, note: p.note, follow: p.fu, visits: h.visits.slice(0, 5).map(({ id, date, start, svc, state }) => ({ id, date, start, svc, state })) }; }));
    },
  };
  return act;
}
module.exports = { desk, newClinic, emptyDay, freeStarts, busyOf, hoursOf, clock, dayId, addDays, weekday, mins, hhmm, isDate, isTime, digits, plain, str, STATES, CAME, FREED, SRC, ROLES, SERVICES, WEEK };
