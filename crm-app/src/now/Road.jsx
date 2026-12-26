// The road: two years in five stops. The targets are ours to change; a stop opens the next one when its three numbers are reached.
import { useState } from 'react';
import { Check, Flag, MapPin, Pencil } from 'lucide-react';
import L from '../../../api/_lib/learn.js';
import { cnt } from '../lib.js';
import { Button, Card, Field, Input, ProgressBar } from '../ui.jsx';
import { n3, short, Title } from './bits.jsx';

const STOPS = [
  ['نبنيو الجمهور', ['فيديوين كل يوم على 3 قنوات', 'أول 30 إجابة كاملة من الناس', 'كل عيادة تعلّق تتجاوب في نهارها']],
  ['أول عيادات', ['نبيعو بالدليل: أرقام المرضى تاعنا', 'نوريو نتيجة حقيقية برضا صاحب العيادة', 'نشدو نوع الفيديو اللي يخدم ونكثروه']],
  ['نثبتو النتيجة', ['محتوى باسم العيادة نفسها', 'إعلانات على الفيديوهات اللي نجحت وحدها', 'نفس الطريقة مكتوبة خطوة بخطوة']],
  ['الوكيل الذكي يجاوب', ['وكيل يجاوب المرضى والعيادات ليل نهار', 'أنت تدخل غير في المكالمة', 'شخص ثاني يعاون في الصناعة']],
  ['المنصة تمشي', ['كل عيادة عندها نافذتها وأرقامها', 'مدن وبلدان جدد بنفس النظام', 'المعلومة تاعنا تولي هي السلعة']],
];
const KEYS = [['views', 'مشاهدات'], ['answers', 'إجابات'], ['clients', 'زبائن']];
export default function Road({ s, set }) {
  const [edit, setEdit] = useState(-1), [form, setForm] = useState({}), map = s.cfg.map, start = Date.parse(s.cfg.start);
  const has = { views: s.posts.filter(p => p.type !== 'off' && p.at >= s.cfg.start).reduce((a, p) => a + p.views, 0), answers: s.people.all, clients: s.clients };
  const ok = m => KEYS.every(([k]) => has[k] >= m[k]), at = Math.max(0, map.findIndex(m => !ok(m))), finished = map.every(ok), cur = map[at], day = Math.max(0, Math.floor((Date.now() - start) / L.DAY));
  const when = m => new Date(start + m * 30.44 * L.DAY).toLocaleDateString('ar-DZ-u-nu-latn', { month: 'long', year: 'numeric' }), left = Math.max(1, Math.round(cur.m * 30.44 - day));
  const save = () => { set({ map: map.map((m, i) => (i === edit ? { ...m, ...Object.fromEntries(KEYS.map(([k]) => [k, Math.max(0, Number(form[k]) || 0)])) } : m)) }); setEdit(-1); };
  return (
    <>
      <section className="rounded-3xl bg-navy p-5 text-white shadow-soft md:p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-teal"><MapPin className="size-5" />{day < 1 ? 'البداية' : `النهار ${day} من 730`}</div>
        <div className="mt-1 text-3xl font-extrabold">{finished ? 'وصلنا لآخر محطة' : STOPS[at][0]}</div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">{KEYS.map(([k, t]) => <div key={k}><div className="flex justify-between text-sm"><span className="text-white/75">{t}</span><span className="tabular-nums"><b>{short(has[k])}</b> <span className="text-white/70">من {short(cur[k])}</span></span></div><ProgressBar tone="dark" className="mt-1.5" label={t} value={has[k]} max={cur[k]} /></div>)}</div>
        {!finished && <p className="mt-4 text-sm leading-relaxed text-white/75">باقي {cnt(left, 'day')} للمحطة. يعني {short(Math.max(0, Math.ceil((cur.views - has.views) / left)))} مشاهدة في النهار.</p>}
      </section>
      <Title hint="هاذي أهداف نتبعوها، مش وعود. تتبدل كي تبان الأرقام الحقيقية.">الطريق لعامين</Title>
      <ol className="relative flex flex-col gap-3">
        {STOPS.map(([name, todo], i) => { const m = map[i], done = ok(m), now = i === at && !finished; return (
          <li key={name} className="grid grid-cols-[2.5rem_1fr] gap-3">
            <div className="flex flex-col items-center"><span className={`grid size-10 shrink-0 place-items-center rounded-full font-extrabold ${done ? 'bg-brand text-white' : now ? 'bg-teal text-navy' : 'bg-sand text-muted'}`}>{done ? <Check className="size-5" /> : i === 4 ? <Flag className="size-5" /> : i + 1}</span>{i < 4 && <span className={`mt-2 w-0.5 flex-1 ${done ? 'bg-brand' : 'bg-navy/10'}`} />}</div>
            <Card className={`flex flex-col gap-3 ${now ? '!border-brand' : ''}`}>
              <div className="flex items-start justify-between gap-2"><div><h3 className="text-lg font-extrabold">{name}</h3><p className="text-sm text-muted">{when(m.m)} · الشهر {m.m}</p></div>
                <button type="button" aria-label={`بدّل أهداف ${name}`} onClick={() => { setEdit(edit === i ? -1 : i); setForm(m); }} className="grid size-11 shrink-0 place-items-center rounded-xl text-brand hover:bg-sand"><Pencil className="size-4" /></button></div>
              {edit === i ? <div className="flex flex-col gap-3"><div className="grid gap-3 sm:grid-cols-3">{KEYS.map(([k, t]) => <Field key={k} label={t}><Input inputMode="numeric" value={form[k]} onChange={e => setForm(f => ({ ...f, [k]: e.target.value.replace(/\D/g, '') }))} /></Field>)}</div><Button onClick={save}>سجّل</Button></div>
                : <div className="grid grid-cols-3 gap-2">{KEYS.map(([k, t]) => <div key={k} className="rounded-xl bg-sand px-2 py-2 text-center"><b className="block text-lg tabular-nums">{short(m[k])}</b><span className="text-xs text-muted">{t}</span></div>)}</div>}
              <ul className="flex flex-col gap-1 text-sm leading-relaxed">{todo.map(x => <li key={x} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />{x}</li>)}</ul>
            </Card>
          </li>); })}
      </ol>
      <p className="text-xs text-muted">الزبائن من صفحة «الزبائن»، والإجابات من الفلتر، والمشاهدات من القنوات. المجموع من {s.cfg.start}.</p>
    </>
  );
}
