// ?demo: the real rules (agenda.js) on invented people, in the browser's memory only. Nothing is sent or saved.
import * as A from '../../api/_lib/agenda.js';
export const isDemo = new URLSearchParams(location.search).has('demo');
const C = 'demo', rows = new Map(), t0 = Date.now(), real = A.clock(t0, 'Africa/Algiers').date;
const base = Date.parse(real + 'T10:40:00+01:00'); // the demo day always starts at 10:40, so there is something to see
let n = 0; const id = () => 'd' + ++n, now = () => base + (Date.now() - t0), copy = x => x && structuredClone(x);
const db = {
  get: async x => copy(rows.get(x)), ensure: async r => { if (!rows.has(r.id)) rows.set(r.id, copy(r)); },
  change: async (x, fn) => { const r = rows.get(x); if (!r) return null; const y = fn(copy(r)); if (y) rows.set(x, y); return copy(y || r); },
  find: async (kind, client, { from, to } = {}) => [...rows.values()].filter(r => r.kind === kind && r.client === client && (!from || r.date >= from) && (!to || r.date <= to)).map(copy),
};
const TEAM = [['u1', 'د. أمين (مثال)', 'owner', true], ['u2', 'د. سارة (مثال)', 'dentist', true], ['u3', 'الاستقبال', 'desk', false]];
let me = { id: 'u1', role: 'owner', name: TEAM[0][1] };
export const demoAs = x => { const u = TEAM.find(t => t[0] === x); me = { id: u[0], name: u[1], role: u[2] }; };
const NAMES = ['ياسين مثال', 'نادية مثال', 'كريم مثال', 'لينا مثال', 'سمير مثال', 'هاجر مثال', 'رشيد مثال', 'مريم مثال', 'وليد مثال', 'أسماء مثال', 'فارس مثال', 'إيمان مثال', 'نبيل مثال', 'سلمى مثال', 'عادل مثال', 'دنيا مثال'];
const ready = !isDemo ? null : (async () => {
  const open = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, [['09:00', '12:00'], ['13:00', '17:00']]]));
  await db.ensure({ ...A.newClinic(C, 'عيادة التجربة'), week: open, botSeen: new Date().toISOString(), goal: { n: 10, from: A.addDays(real, -12), days: 30 } });
  TEAM.forEach(([i, name, role, doc], k) => rows.set(i, { id: i, kind: 'user', client: C, name, role, doc, active: true, login: ['amine', 'sara', 'accueil'][k], created: '2026-01-0' + (k + 1) }));
  let k = 0;
  const put = (off, start, doc, svc, src, state, extra = {}) => {
    const name = NAMES[k % 16], date = A.addDays(real, off), pid = 'p' + k, phone = '2135500000' + String(10 + k); k++;
    const ap = { id: 'a' + k, pid, name, phone, doc, start, min: (A.SERVICES.find(s => s.n === svc) || {}).min || 30, svc, src, state, by: src === 'ad' ? 'bot' : 'u3', note: '', at: new Date(t0).toISOString(), ...extra };
    rows.set(pid, { id: pid, kind: 'person', client: C, name, phone, src, note: '', priv: '', created: A.addDays(real, -20) + 'T10:00:00Z', last: { date, start, svc, state, doc }, fu: null });
    const d = rows.get(A.dayId(C, date)) || A.emptyDay(C, date); d.appts.push(ap); rows.set(d.id, d); return rows.get(pid);
  };
  put(0, '09:00', 'u1', 'فحص', 'ad', 'done'); put(0, '09:30', 'u1', 'حشوة', 'old', 'chair'); put(0, '10:30', 'u1', 'زرع (implant)', 'ad', 'arrived'); put(0, '14:00', 'u1', 'فحص', 'ad', 'confirmed'); put(0, '15:30', 'u1', 'تاج (couronne)', 'phone', 'booked');
  put(0, '09:00', 'u2', 'تنظيف الجير', 'phone', 'done'); put(0, '10:00', 'u2', 'فحص', 'ad', 'booked'); put(0, '11:00', 'u2', 'تقويم', 'ad', 'confirmed'); put(0, '13:30', 'u2', 'علاج العصب', 'old', 'booked');
  put(1, '09:30', 'u1', 'فحص', 'ad', 'booked'); put(1, '11:00', 'u2', 'حشوة', 'phone', 'confirmed'); put(2, '10:00', 'u1', 'زرع (implant)', 'ad', 'booked');
  for (const [o, s, d, v, r, st] of [[-1, '09:00', 'u1', 'فحص', 'ad', 'done'], [-2, '10:00', 'u2', 'فحص', 'ad', 'done'], [-3, '11:00', 'u1', 'حشوة', 'ad', 'done'], [-4, '14:00', 'u2', 'تنظيف الجير', 'phone', 'done'], [-5, '09:30', 'u1', 'فحص', 'ad', 'noshow']]) put(o, s, d, v, r, st);
  Object.assign(rows.get('p16'), { fu: { due: A.addDays(real, -1), why: 'noshow', by: 'bot', note: '', tries: 0 } });
  Object.assign(rows.get('p14'), { note: 'سقسى على الزرع', fu: { due: real, why: 'recall', by: 'bot', note: 'سقسى على الزرع', tries: 0 } });
})();
const ctx = () => ({ client: C, now: now(), id });
export async function demoCall(a, b) {
  await ready; const act = A.desk(db, { ...ctx(), me });
  if (act[a] && !['slots', 'due', 'told', 'context'].includes(a)) return copy(await act[a](b));
  throw new Error('هاذي ما تخدمش في نسخة التجربة');
}
// a patient writes to the assistant and takes the next free place today (or the first one after)
export async function demoPatient() {
  await ready; const bot = A.desk(db, { ...ctx(), bot: true }), s = (await bot.slots({ svc: 'فحص', days: 7 }))[0]; if (!s) throw new Error('كلش معمر');
  const start = s.starts[Math.min(s.starts.length - 1, 1)], name = ['أنيس مثال', 'رانيا مثال', 'بلال مثال', 'شيماء مثال'][n % 4];
  return { name, date: s.date, start, doc: s.name, book: () => bot.book({ date: s.date, start, doc: s.doc, svc: 'فحص', name, phone: '05500009' + String(10 + n % 90) }) };
}
