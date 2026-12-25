import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, Button, Spinner, useToast } from '../src/ui.jsx';
import { A, call, dayName, niceDate } from './api.js';
export default function Week({ boot, tick, openDay }) {
  const { clinic, now, me } = boot, toast = useToast(), [from, setFrom] = useState(now.date), [days, setDays] = useState(null);
  const docs = boot.team.filter(u => u.doc && (me.role !== 'dentist' || u.id === me.id));
  useEffect(() => { let on = true; call('days', { from, to: A.addDays(from, 6) }).then(d => on && setDays(d), e => toast(e.message, 'error')); return () => { on = false; }; }, [from, tick]);
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2"><button aria-label="قبل" onClick={() => setFrom(A.addDays(from, -7))} className="grid size-12 place-items-center rounded-2xl bg-white shadow-soft"><ChevronRight /></button><h1 className="text-xl font-extrabold">{niceDate(from)} ← {niceDate(A.addDays(from, 6))}</h1><button aria-label="بعد" onClick={() => setFrom(A.addDays(from, 7))} className="grid size-12 place-items-center rounded-2xl bg-white shadow-soft"><ChevronLeft /></button></div>
      {from !== now.date && <Button variant="ghost" className="mb-3" onClick={() => setFrom(now.date)}>هاذ الأسبوع</Button>}
      {!days ? <div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div> : <div className="space-y-2">{days.map(d => {
        const live = d.appts.filter(a => !A.FREED.includes(a.state)), free = d.date < now.date ? 0 : docs.reduce((s, u) => s + A.freeStarts(clinic, d, u.id, clinic.slot, { now }).length, 0), ads = live.filter(a => a.src === 'ad').length, closed = !A.hoursOf(clinic, d.date).length;
        const full = live.length + free ? live.length / (live.length + free) * 100 : 0;
        return <button key={d.date} onClick={() => openDay(d.date)} className={`flex w-full items-center gap-4 rounded-2xl bg-white p-4 text-start shadow-soft ${d.date === now.date ? 'ring-2 ring-teal' : ''}`}>
          <div className="w-20 shrink-0"><b className="block">{dayName(d.date)}</b><span className="text-sm text-muted">{niceDate(d.date)}</span></div>
          <div className="min-w-0 flex-1">{closed && !live.length ? <span className="text-muted">مغلق</span> : <><div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="blue">{live.length} موعد</Badge>{ads > 0 && <Badge tone="teal">{ads} من الإعلان</Badge>}{free > 0 && <Badge>{free} فارغ</Badge>}</div><div className="h-2.5 overflow-hidden rounded-full bg-brand/15"><div className="h-full rounded-full bg-brand" style={{ width: full + '%' }} /></div></>}</div>
          <ChevronLeft className="size-5 shrink-0 text-muted" /></button>; })}</div>}
    </div>
  );
}
