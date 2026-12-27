// The learning: what we aim for, what the machine proposes next, and every handle to steer it.
import { useState } from 'react';
import { Lightbulb, SlidersHorizontal, Check, X, FlaskConical, ThumbsUp } from '../icons.jsx';
import L from '../../../api/_lib/learn.js';
import { dateAr } from '../lib.js';
import { Badge, Card, Input } from '../ui.jsx';
import { Bars, n3, PF, Seg, Slider, State, Stepper, Title, Toggle } from './bits.jsx';

const STEP = { skip: 5, watch: 1, talk: 1, answer: 5, finish: 5 }, W = { stop: 'يحبسو على البداية', watch: 'يبقاو يتفرجو', talk: 'يعلّقو', reach: 'يوصل لناس كثر' };
const SURE = ['مازال ما نعرفوش', 'بداية', 'متأكدين'];
const Row = ({ a, names }) => <Bars max={100} rows={a.map(x => ({ name: names[x.k], v: x.n ? x.est : 0, end: x.n ? <><b>{x.est}</b> <span className="text-muted">({x.n})</span></> : <span className="text-muted">0 فيديو</span> }))} />;

export default function Learning({ s, set, setType }) {
  const c = s.cfg, r = s.recipe, [hook, setHook] = useState(''), [more, setMore] = useState(false), [all, setAll] = useState(false), done = L.CHECKS.filter(x => c.checks[x.k]).length;
  const tests = r.slots.filter(x => x.why === 'test').length, kinds = ['funny', 'story', 'tip', 'clinic'], posts = s.posts.filter(p => all || p.type !== 'off');
  return (
    <>
      <Card className="flex flex-col gap-3">
        <Title hint="تتبدل وحدها كي يجيو الأرقام. أنا نصنع الفيديوهات عليها، وما يتنشر والو جديد بلا موافقتك.">وصفة الـ{c.batch} فيديو الجاية</Title>
        <div className="flex flex-wrap gap-2">{Object.entries(r.mix).sort((a, b) => b[1] - a[1]).map(([k, v]) => <Badge key={k} tone="teal" className="!px-3 !py-1.5 !text-sm">{v} × {L.TYPES[k]}</Badge>)}</div>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{r.slots.map((x, i) => (
          <li key={i} className="rounded-2xl bg-sand p-3 text-sm"><span className="flex items-center justify-between text-xs text-muted"><b>{i + 1}</b><span className="inline-flex items-center gap-1">{x.why === 'test' ? <FlaskConical className="size-3.5" /> : <ThumbsUp className="size-3.5" />}{x.why === 'test' ? 'تجربة' : 'مضمون كثر'}</span></span><b className="mt-1 block">{L.TYPES[x.type]}</b><span className="text-xs text-muted">{L.HOOKS[x.hook]} · {L.HOURS[x.hour]}</span></li>))}</ol>
        {!r.slots.length && <p className="text-sm text-muted">نحّيت كل الأنواع. رجّع واحد على الأقل من تحت.</p>}
        <Slider label="قداش نجربو حاجات جدد" value={c.explore} step={10} onChange={explore => set({ explore })} ends={['غير اللي ينجح', 'غير التجارب']} />
        <p className="text-sm text-muted">{s.videos < 3 ? `حكمنا على ${s.videos} فيديو برك، على هذا الكل تجربة مازال.` : `${tests} تجربة من ${r.slots.length}. الباقي على حساب واش نجح.`}</p>
      </Card>

      <Card className="flex flex-col gap-1">
        <Title hint="كل قاعدة عندها نتيجة نحبو نوصلوها. الهدف تبدلو بيدك.">القواعد</Title>
        {s.rules.map(x => { const goal = +c.goals[x.k]; return (
          <div key={x.k} className="grid gap-x-4 gap-y-1 border-navy/5 py-3 not-first:border-t md:grid-cols-[1fr_auto] md:items-center">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="text-base">{x.name}</b><State s={x.state} /></div>
              <p className="text-sm leading-relaxed text-muted">النتيجة: {x.result}.{x.state === 'bad' || x.state === 'near' ? <b className="text-navy"> {x.fix}.</b> : x.state === 'wait' ? ` عندنا ${n3(x.n)} من ${n3(x.need)} ${x.of}.` : ''}</p></div>
            <div className="flex items-center justify-between gap-4 text-sm md:justify-end"><span>دروك <b className="text-base tabular-nums">{x.now ?? '...'}</b> <span className="text-muted">{x.unit}</span></span><span className="inline-flex items-center gap-1">{x.low ? 'أقصى حد' : 'الهدف'}<Stepper label={`هدف: ${x.name}`} value={goal} step={STEP[x.k]} min={1} max={100} onChange={v => set({ goals: { ...c.goals, [x.k]: v } })} /></span></div>
          </div>); })}
      </Card>

      <div className="grid gap-4 *:min-w-0 md:grid-cols-2 md:items-start">
        <Card className="flex flex-col gap-3"><Title hint="أنت تقرر، والوصفة تتبدل في الحين">تحكم في الأنواع</Title>
          {kinds.map(k => { const a = r.types.find(x => x.k === k), locked = k === 'clinic' && c.skipClinic && !c.modes.clinic; return (
            <div key={k} className="flex flex-wrap items-center justify-between gap-2"><span><b className="block">{L.TYPES[k]}</b><span className="text-xs text-muted">{locked ? 'ما يدخلش في الحساب' : a ? SURE[a.sure] : 'منحّي'}</span></span>
              <Seg small label={L.TYPES[k]} value={c.modes[k] || (locked ? 'off' : 'auto')} onChange={v => { const m = { ...c.modes }; if (v === 'auto') delete m[k]; else m[k] = v; set({ modes: m, ...(k === 'clinic' ? { skipClinic: v === 'off' } : {}) }); }} options={[['more', 'زيد'], ['auto', 'وحدو'], ['off', 'نحّي']]} /></div>); })}
          <p className="text-xs text-muted">الفيديوهات القديمة اللي تبدا بـ«دكتور» خارج الحساب: تنشرت بلا استراتيجية.</p>
        </Card>
        <Card className="flex flex-col gap-4"><Title hint="50 = وصل للهدف. بين قوسين: شحال من فيديو">واش يخدم</Title>
          <Row a={r.types} names={L.TYPES} /><p className="text-sm font-bold">أول جملة</p><Row a={r.hooks} names={L.HOOKS} /><p className="text-sm font-bold">وقت النشر</p><Row a={r.hours} names={L.HOURS} />
        </Card>
      </div>

      <Card className="flex flex-col gap-3"><Title hint="يكتبها وحدو، درس واحد كل 3 أيام على الأكثر">واش تعلمنا</Title>
        {s.lessons.map(x => <p key={x.id} className="flex gap-2 leading-relaxed"><Lightbulb className="mt-1 size-4 shrink-0 text-amber-700" /><span>{x.text} <span className="text-sm text-muted">({x.n} فيديو، {dateAr(x.at.slice(0, 10))})</span></span></p>)}
        {!s.lessons.length && <p className="text-sm text-muted">أول درس يخرج كي يكون عندنا 3 فيديوهات من زوج أنواع، وكل واحد عمرو 3 أيام.</p>}
      </Card>

      <div className="grid gap-4 *:min-w-0 md:grid-cols-2 md:items-start">
        <Card className="flex flex-col gap-2"><Title end={<button type="button" onClick={() => set({ checks: {} })} className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-bold text-brand hover:bg-sand">عاود من الأول</button>} hint={`${done} من ${L.CHECKS.length}`}>قبل ما ننشرو</Title>
          {L.CHECKS.map(x => { const on = !!c.checks[x.k]; return <button key={x.k} type="button" role="checkbox" aria-checked={on} onClick={() => set({ checks: { ...c.checks, [x.k]: !on } })} className="flex min-h-12 items-center gap-3 rounded-xl px-1 text-start hover:bg-sand"><span className={`grid size-6 shrink-0 place-items-center rounded-lg border-2 ${on ? 'border-brand bg-brand text-white' : 'border-navy/20'}`}>{on && <Check className="size-4" />}</span><span><span className={`block ${on ? 'text-muted' : 'font-bold'}`}>{x.t}</span><span className="text-xs text-muted">باش: {x.r}</span></span></button>; })}
        </Card>
        <Card className="flex flex-col gap-3"><Title hint="اكتب أول جملة في الفيديو ونقولك واش ناقصها">جرّب الجملة الأولى</Title>
          <Input value={hook} onChange={e => setHook(e.target.value)} placeholder="من اخترع غزل البنات؟ طبيب أسنان!" aria-label="أول جملة" />
          {hook.trim() && L.hookCheck(hook).map((x, i) => <p key={i} className={`flex items-center gap-2 text-sm font-bold ${x.ok ? 'text-emerald-700' : 'text-red-700'}`}>{x.ok ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}{x.t}</p>)}
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <button type="button" aria-expanded={more} onClick={() => setMore(x => !x)} className="flex min-h-11 items-center gap-2 text-start text-lg font-extrabold"><SlidersHorizontal className="size-5 text-brand" /><span className="flex-1">تحكم أدق</span><span className="text-sm font-bold text-brand">{more ? 'سكّر' : 'حل'}</span></button>
        {more && <>
          <div className="grid gap-5 md:grid-cols-2">{Object.keys(W).map(k => <Slider key={k} label={W[k]} value={c.weights[k]} onChange={v => set({ weights: { ...c.weights, [k]: v } })} ends={['ما يهمش', 'يهم بزاف']} />)}
            <Slider label="نحكمو على الفيديو بعد" unit=" ساعة" min={24} max={168} step={24} value={c.wait} onChange={wait => set({ wait })} />
            <Slider label="أقل مشاهدات باش نحكمو" unit="" min={50} max={1000} step={50} value={c.minViews} onChange={minViews => set({ minViews })} /></div>
          <div className="flex items-center justify-between"><b>شحال من فيديو في كل دفعة</b><Stepper label="حجم الدفعة" value={c.batch} step={2} min={4} max={28} onChange={batch => set({ batch })} /></div>
          <Toggle on={all} onChange={setAll} hint="منشورات العطور القديمة، ما تدخلش في الحساب">وري كل المنشورات</Toggle>
          <div><p className="font-bold">نوع كل فيديو</p><p className="mb-2 text-sm text-muted">إذا غلط النظام في النوع، صححو من هنا ويعاود يحسب</p>
            <div className="max-h-96 divide-y divide-navy/5 overflow-y-auto">{posts.slice(0, 60).map(p => (
              <div key={p.id} className="flex items-center gap-3 py-2"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: PF[p.platform]?.[1] }} title={PF[p.platform]?.[0]} /><span className="min-w-0 flex-1"><span className="line-clamp-1 text-sm font-bold">{p.text || 'صورة'}</span><span className="text-xs text-muted tabular-nums">{dateAr(p.at.slice(0, 10))} · {n3(p.views)} مشاهدة{p.score != null ? ` · ${p.score}/100` : ''}</span></span>
                <select aria-label={`نوع: ${p.text}`} value={p.type} onChange={e => setType(p.id, e.target.value)} className="min-h-11 w-32 shrink-0 rounded-xl border border-navy/15 bg-white px-2 text-sm">{Object.entries(L.TYPES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>))}</div></div>
        </>}
      </Card>
    </>
  );
}
