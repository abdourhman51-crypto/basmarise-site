// The picture: the one thing to work on, then how far people go, from a view to a client.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Eye, MessageCircle, Pin, Target, UserPlus, ChevronLeft } from 'lucide-react';
import L from '../../../api/_lib/learn.js';
import { addDays, today } from '../lib.js';
import { Card, Chip } from '../ui.jsx';
import { Columns, n3, pct, PF, PFS, Seg, short, Title } from './bits.jsx';

const Kpi = ({ icon: I, name, v, hint, to }) => {
  const box = <Card className="flex h-full flex-col gap-1 !p-4"><span className="flex items-center gap-1.5 text-sm text-muted"><I className="size-4 text-brand" />{name}</span><b className="text-3xl leading-tight font-extrabold tabular-nums">{v}</b><span className="text-xs text-muted">{hint}</span></Card>;
  return to ? <Link to={to} className="block transition active:scale-[.98]">{box}</Link> : box;
};
export function Focus({ s, set, go }) {
  const [open, setOpen] = useState(false), f = s.focus, r = s.rules.find(x => x.k === f?.k), wait = !f || f.state === 'wait';
  const left = s.rules.filter(x => x.state === 'wait').length;
  return (
    <section className="rounded-3xl bg-navy p-5 text-white shadow-soft md:p-6" aria-label="ركّز على حاجة وحدة">
      <div className="flex items-center gap-2 text-sm font-bold text-teal"><Target className="size-5" />ركّز على هاذي برك</div>
      {f ? (
        <div className="mt-2 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <div><div className="text-3xl leading-tight font-extrabold">{f.name}</div><p className="mt-1.5 leading-relaxed text-white/75">{wait ? `مازال نجمعو: لازم ${n3(f.need)} ${f.of}، عندنا ${n3(f.n)}.` : f.fix + '.'}</p></div>
          <div className="flex items-end gap-5"><div><div className="text-4xl leading-none font-extrabold tabular-nums">{f.now ?? '...'}</div><div className="mt-1 text-sm text-white/70">دروك ({f.unit})</div></div><ChevronLeft className="mb-6 size-5 text-white/50" /><div><div className="text-4xl leading-none font-extrabold text-teal tabular-nums">{r?.goal}</div><div className="mt-1 text-sm text-white/70">الهدف</div></div></div>
        </div>
      ) : (
        <div className="mt-2"><div className="text-2xl leading-tight font-extrabold">{left ? 'انشر وخلّي الأرقام تتجمع' : 'كلش في الهدف. زيد كثّر'}</div><p className="mt-1.5 leading-relaxed text-white/75">{left ? 'الحكم يبدا 3 أيام بعد كل فيديو. قبلها أي حكم يكون تخمين.' : 'نفس الشي، كمية كثر.'}</p></div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(x => !x)} aria-expanded={open} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/12 px-4 text-sm font-bold"><Pin className="size-4" />{s.cfg.focus ? 'ثبّتها أنت' : 'بدّل التركيز'}</button>
        <button type="button" onClick={() => go('learn')} className="inline-flex min-h-11 items-center rounded-xl bg-teal px-4 text-sm font-bold text-navy">وصفة الفيديوهات الجاية</button>
      </div>
      {open && <div className="mt-3 flex flex-wrap gap-2">{[['', 'النظام يختار'], ...s.rules.map(x => [x.k, x.name])].map(([k, t]) => <button key={k} type="button" aria-pressed={s.cfg.focus === k} onClick={() => { set({ focus: k }); setOpen(false); }} className={`min-h-11 rounded-xl px-4 text-sm font-bold ${s.cfg.focus === k ? 'bg-white/90 text-[#0B1A2A]' : 'bg-white/12'}`}>{t}</button>)}</div>}
    </section>
  );
}

export default function Picture({ s, set, go }) {
  const [days, setDays] = useState(30), [only, setOnly] = useState(''), from = addDays(today(), 1 - days);
  const posts = s.posts.filter(p => p.type !== 'off' && p.at.slice(0, 10) >= from && (!only || p.platform === only)), sum = k => posts.reduce((a, p) => a + p[k], 0), views = sum('views'), said = sum('comments');
  const acc = s.accounts.filter(a => !only || a.platform === only), fans = acc.reduce((a, x) => a + x.followers, 0), was = acc.reduce((a, x) => { const o = x.series.find(d => d[0] >= from); return a + (o ? o[1] : x.followers); }, 0);
  const since = s.posts.filter(p => p.type !== 'off' && p.at >= s.cfg.start), all = k => since.reduce((a, p) => a + p[k], 0), pe = s.people;
  const steps = [['شافو', all('views'), ''], ['كتبو تعليق', all('comments'), ''], ['جاوبو في الخاص', pe.all, 'people'], ['عيادات', pe.clinics, 'people'], ['مكالمة ولا عرض', s.clinics.calls, ''], ['زبائن', s.clinics.won, '']];
  const best = [...posts].sort((a, b) => b.views - a.views).slice(0, 3);
  return (
    <>
      <Focus s={s} set={set} go={go} />
      <div className="flex flex-wrap items-center gap-2">
        <Seg small label="المدة" value={days} onChange={setDays} options={[[7, '7 أيام'], [30, '30 يوم'], [90, '90 يوم'], [365, 'عام']]} />
        <div className="flex flex-wrap gap-2">{[['', 'الكل'], ...PFS.map(k => [k, PF[k][0]])].map(([k, t]) => <Chip key={k} selected={only === k} onClick={() => setOnly(k)} className="!px-3 !text-sm">{t}</Chip>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={Eye} name="مشاهدات" v={short(views)} hint={`${posts.length} منشور`} />
        <Kpi icon={UserPlus} name="متابعين" v={short(fans)} hint={fans - was > 0 ? `+${n3(fans - was)} في هاذ المدة` : 'مازال ما زادوش'} />
        <Kpi icon={MessageCircle} name="تعليقات" v={short(said)} hint={views ? `${Math.round(said * 10000 / views) / 10} في كل 1000 مشاهدة` : ''} />
        <Kpi icon={Building2} name="عيادات تستنى ردك" v={s.clinics.waiting} hint={`${pe.clinics} جاو من الفيديوهات`} to="/clinics" />
      </div>
      <Card className="flex flex-col gap-1"><Title hint="كل عمود = مشاهدات الفيديوهات اللي خرجت في هذاك الوقت">المشاهدات</Title><Columns posts={posts} days={days} only={only} /></Card>
      <div className="grid gap-4 *:min-w-0 md:grid-cols-2 md:items-start">
        <Card className="flex flex-col gap-3"><Title hint="من أول فيديو في الخطة">من مشاهدة لزبون</Title>
          <ol className="flex flex-col">{steps.map(([t, v, to], i) => { const p = i ? steps[i - 1][1] : 0; return (
            <li key={t} className="flex items-center gap-3 border-navy/5 py-2 not-first:border-t"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal/15 text-sm font-extrabold text-brand">{i + 1}</span><span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><b>{t}</b><b className="tabular-nums">{n3(v)}</b></span><span className="mt-1 flex h-1.5 rounded-full bg-brand/15"><span className="rounded-full" style={{ width: `${!v ? 0 : i ? Math.max(1.5, Math.min(100, v * 100 / Math.max(1, p))) : 100}%`, background: 'var(--color-c1)' }} /></span><span className="text-xs text-muted">{i === 0 || !v || !p ? '\u00a0' : v > p ? 'كاين اللي راسلنا مباشرة' : p / v >= 10 ? `واحد من كل ${n3(Math.round(p / v))}` : `${pct(v, p)}% من اللي قبلها`}</span></span>{!to && <span className="w-11 shrink-0" />}{to && <button type="button" onClick={() => go(to)} aria-label={`شوف ${t}`} className="grid size-11 place-items-center rounded-xl text-brand hover:bg-sand"><ChevronLeft className="size-5" /></button>}</li>); })}</ol>
          <p className="text-xs text-muted">الخط = شحال جازو من الخطوة اللي قبلها. أقصر خط هو وين نضيعو الناس.</p>
        </Card>
        <Card className="flex flex-col gap-3"><Title hint="في المدة اللي اخترتها">اللي مشاو خير</Title>
          {best.map(p => <a key={p.id} href={p.url || undefined} target="_blank" rel="noreferrer" className="flex min-h-14 items-center gap-3 rounded-xl px-2 hover:bg-sand"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: PF[p.platform]?.[1] }} /><span className="min-w-0 flex-1"><span className="line-clamp-1 font-bold">{p.text || 'صورة'}</span><span className="text-xs text-muted">{PF[p.platform]?.[0]} · {L.TYPES[p.type]}</span></span><b className="tabular-nums">{n3(p.views)}</b></a>)}
          {!best.length && <p className="text-sm text-muted">ما كان حتى منشور في هاذ المدة</p>}
        </Card>
      </div>
    </>
  );
}
