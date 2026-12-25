import { useEffect, useState } from 'react';
import { Megaphone, UserCheck, UserX, Bot } from 'lucide-react';
import { Card, Chip, ProgressBar, Spinner, StatCard, useToast } from '../src/ui.jsx';
import { A, call, niceDate, SRC } from './api.js';
export default function Results({ boot, tick }) {
  const t = boot.now.date, toast = useToast(), [span, setSpan] = useState(30), [s, setS] = useState(null);
  useEffect(() => { let on = true; call('stats', { from: A.addDays(t, 1 - span), to: t }).then(x => on && setS(x), e => toast(e.message, 'error')); return () => { on = false; }; }, [span, tick]);
  if (!s) return <Spinner className="mx-auto my-16 size-8 text-brand" />;
  const top = Math.max(1, ...s.bySrc.map(x => x.booked));
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">النتائج</h1>
      {s.goal && <Card className="bg-navy! text-white"><div className="text-white/70">هدفنا: مرضى جاو من الإعلان</div><div className="my-2 text-4xl font-extrabold">{s.goal.got} <span className="text-xl text-white/60">من {s.goal.n}</span></div><ProgressBar tone="dark" value={s.goal.got} max={s.goal.n} label="الهدف" /><div className="mt-2 text-sm text-white/70">من {niceDate(s.goal.from)} حتى {niceDate(s.goal.end)}</div></Card>}
      <div className="flex gap-2">{[[7, '7 أيام'], [30, '30 يوم'], [90, '3 شهور']].map(([n, l]) => <Chip key={n} selected={span === n} onClick={() => setSpan(n)}>{l}</Chip>)}</div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><StatCard icon={Megaphone} label="حجزو من الإعلان" value={s.ad.booked} /><StatCard icon={UserCheck} tone="green" label="جاو من الإعلان" value={s.ad.came} /><StatCard icon={UserX} tone="red" label="ما جاوش (الكل)" value={s.noshow} /><StatCard icon={Bot} tone="violet" label="حجزهم المساعد" value={s.bot} /></div>
      <Card><h2 className="mb-1 font-extrabold">منين يجيو المرضى</h2><p className="mb-4 text-sm text-muted">شحال حجزو، وشحال منهم جاو</p>{s.all ? <div className="space-y-3">{s.bySrc.filter(x => x.booked).map(x => <div key={x.src}><div className="mb-1 flex justify-between text-sm"><b>{SRC[x.src]}</b><span>{x.booked} حجزو · {x.came} جاو</span></div><div className="relative h-3 rounded-full bg-sand"><div className="absolute inset-y-0 start-0 rounded-full bg-brand/30" style={{ width: x.booked / top * 100 + '%' }} /><div className="absolute inset-y-0 start-0 rounded-full bg-brand" style={{ width: x.came / top * 100 + '%' }} /></div></div>)}</div> : <p className="text-muted">مازال ما كان والو في هاذ المدة</p>}</Card>
    </div>
  );
}
