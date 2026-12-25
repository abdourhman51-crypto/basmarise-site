import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, ChevronLeft, Megaphone, Plus, UserPlus, Lock, ClipboardCheck, Armchair, Hand } from 'lucide-react';
import { Badge, Button, Card, Chip, Empty, Sheet, Spinner, useToast } from '../src/ui.jsx';
import { A, call, dayName, niceDate, ST } from './api.js';
import { ApptSheet, BookSheet, FinishSheet } from './sheets.jsx';

const NEXT = { booked: ['arrived', 'وصل'], confirmed: ['arrived', 'وصل'], arrived: ['chair', 'دخل'], chair: ['done', 'كمل'] };
export const AdBadge = () => <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white"><Megaphone className="size-3" />إعلان</span>;

// appointments put on top of each other by hand share the width
function lanes(list) {
  const out = []; let group = [], end = -1;
  const flush = () => { const ends = []; for (const x of group) { let i = ends.findIndex(e => e <= x.from); if (i < 0) i = ends.length; ends[i] = x.to; x.lane = i; } group.forEach(x => { x.of = ends.length; }); out.push(...group); group = []; };
  for (const a of list.map(a => ({ a, from: A.mins(a.start), to: A.mins(a.start) + a.min })).sort((x, y) => x.from - y.from)) { if (a.from >= end) { flush(); end = -1; } group.push(a); end = Math.max(end, a.to); }
  flush(); return out;
}

export default function Agenda({ boot, refresh, tick, date, setDate }) {
  const toast = useToast(), { clinic, now, me } = boot, today = date === now.date;
  const docs = boot.team.filter(u => u.doc && (me.role !== 'dentist' || u.id === me.id));
  const [pick, setPick] = useState(''), [day, setDay] = useState(null), [sheet, setSheet] = useState(null), [mark, setMark] = useState(false), [busy, setBusy] = useState(''), seen = useRef(null), [fresh, setFresh] = useState([]);
  const doc = docs.find(d => d.id === pick) || docs[0];
  const load = useCallback(async () => {
    try {
      const [d] = await call('days', { from: date }); setDay(d);
      const ids = d.appts.map(a => a.id); if (seen.current && seen.current.date === date) { const f = ids.filter(i => !seen.current.ids.includes(i)); if (f.length) setFresh(f); } seen.current = { date, ids };
    } catch (e) { toast(e.message, 'error'); }
  }, [date, toast]);
  useEffect(() => { load(); }, [load, tick]);
  const act = async (a, body, ok) => { setBusy(body.id || a); try { const r = await call(a, body); if (ok) toast(ok); await load(); refresh(); return r || true; } catch (e) { toast(e.message, 'error'); await load(); } finally { setBusy(''); } };
  const step = a => { const n = NEXT[a.state]; if (!n) return; if (n[0] === 'done') return setSheet({ k: 'finish', a }); act('state', { date, id: a.id, state: n[0] }); };

  const head = (
    <div className="mb-3 flex items-center gap-2">
      <button aria-label="اليوم اللي قبل" onClick={() => setDate(A.addDays(date, -1))} className="grid size-12 place-items-center rounded-2xl bg-white shadow-soft"><ChevronRight /></button>
      <div className="min-w-0 flex-1 text-center md:flex-none md:px-4"><h1 className="text-xl font-extrabold">{today ? 'اليوم' : date === A.addDays(now.date, 1) ? 'غدوة' : dayName(date)}</h1><div className="text-sm text-muted">{dayName(date)} {niceDate(date)}</div></div>
      <button aria-label="اليوم اللي بعد" onClick={() => setDate(A.addDays(date, 1))} className="grid size-12 place-items-center rounded-2xl bg-white shadow-soft"><ChevronLeft /></button>
      <div className="hidden flex-1 md:block" />
      {!today && <Button variant="ghost" onClick={() => setDate(now.date)}>اليوم</Button>}
      <div className="hidden gap-2 md:flex"><Button variant="ghost" onClick={() => setMark(m => !m)}><Hand className="size-5" />{mark ? 'خلاص' : 'علم الأوقات'}</Button>
      {today && <Button variant="ghost" onClick={() => setSheet({ k: 'walk' })}><UserPlus className="size-5" />جا بلا موعد</Button>}</div>
    </div>);
  if (!day || day.date !== date) return <>{head}<div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div></>;
  if (!doc) return <Empty title="مازال ما كانش طبيب" hint="زيدو من الإعدادات" />;

  const live = day.appts.filter(a => !A.FREED.includes(a.state)), grid = live.filter(a => !a.queue);
  const waiting = day.appts.filter(a => a.state === 'arrived').sort((x, y) => (x.came || '').localeCompare(y.came || '')), chair = day.appts.filter(a => a.state === 'chair');
  const late = day.appts.filter(a => ['booked', 'confirmed'].includes(a.state) && (date < now.date || (today && A.mins(a.start) + 10 < A.mins(now.time))));
  const rest = day.appts.filter(a => A.FREED.includes(a.state) || (a.queue && a.state === 'done')), ads = live.filter(a => a.src === 'ad').length;
  const hours = A.hoursOf(clinic, date), all = [...grid, ...day.blocks];
  const from = Math.floor(Math.min(...hours.map(h => h.from), ...all.map(a => A.mins(a.start)), 24 * 60) / 60) * 60, to = Math.max(...hours.map(h => h.to), ...all.map(a => A.mins(a.start) + a.min), 0);
  const ppm = Math.max(56 / clinic.slot, 1.4), y = m => (m - from) * ppm, openMode = clinic.bot === 'open', past = date < now.date;

  const column = u => {
    const free = past ? [] : A.freeStarts(clinic, day, u.id, clinic.slot, { now: today ? now : undefined }), blocks = day.blocks.filter(b => !b.doc || b.doc === u.id);
    const openAt = t => blocks.find(b => b.type === 'open' && A.mins(b.start) <= A.mins(t) && A.mins(t) < A.mins(b.start) + b.min);
    return (
      <div key={u.id} className={`min-w-0 flex-1 ${u.id !== doc.id ? 'hidden md:block' : ''}`}>
        {docs.length > 1 && <div className="mb-2 hidden truncate text-center font-extrabold md:block">{u.name}</div>}
        <div className="relative rounded-2xl bg-navy/[.04]" style={{ height: y(to) }}>
          {hours.map(h => <div key={h.from} className="absolute inset-x-0 rounded-xl bg-white" style={{ top: y(h.from), height: (h.to - h.from) * ppm }} />)}
          {free.map(t => { const o = openMode && openAt(t); return (
            <button key={t} data-slot={t} disabled={busy === 'block'} onClick={() => !mark ? setSheet({ k: 'book', start: t, doc: u.id }) : o ? act('unblock', { date, id: o.id }) : act('block', { date, doc: u.id, start: t, min: clinic.slot, type: openMode ? 'open' : 'busy' })}
              className={`absolute inset-x-1 flex items-center gap-2 rounded-xl border border-dashed px-3 text-sm font-bold ${o ? 'border-brand bg-teal/15 text-brand' : 'border-navy/15 text-muted hover:border-brand hover:bg-teal/10'}`} style={{ top: y(A.mins(t)) + 2, height: clinic.slot * ppm - 4 }}>
              {mark ? <Hand className="size-4" /> : <Plus className="size-4" />}<span dir="ltr">{t}</span>{o ? 'مفتوح للمساعد' : mark ? (openMode ? 'افتحو للمساعد' : 'اقفلو') : 'فارغ'}
            </button>); })}
          {blocks.filter(b => b.type === 'busy').map(b => (
            <button key={b.id} onClick={() => act('unblock', { date, id: b.id }, 'تفتح')} className="absolute inset-x-1 flex items-center gap-2 rounded-xl bg-[repeating-linear-gradient(135deg,#E3EAEA_0_8px,#EEF3F3_8px_16px)] px-3 text-sm font-bold text-muted" style={{ top: y(A.mins(b.start)) + 2, height: b.min * ppm - 4 }}><Lock className="size-4" /><span dir="ltr">{b.start}</span>{b.note || 'مشغول'}<span className="ms-auto text-xs underline">افتح</span></button>))}
          {lanes(grid.filter(a => a.doc === u.id)).map(({ a, from: f, lane, of }) => { const n = !(date > now.date) && NEXT[a.state]; return (
            <div key={a.id} data-appt={a.id} className={`absolute flex items-center gap-1 overflow-hidden rounded-xl border-s-4 shadow-soft ${ST[a.state][1]} ${fresh.includes(a.id) ? 'land' : ''}`} style={{ top: y(f) + 2, height: a.min * ppm - 4, insetInlineStart: `calc(${lane / of * 100}% + 4px)`, width: `calc(${100 / of}% - 8px)` }}>
              <button onClick={() => setSheet({ k: 'appt', a })} className="flex h-full min-w-0 flex-1 flex-col justify-center px-3 text-start">
                <span className="flex w-full items-center gap-2"><b className="truncate">{a.name}</b>{a.src === 'ad' && <AdBadge />}</span>
                <span className="w-full truncate text-sm text-muted"><span dir="ltr">{a.start}</span> · {a.svc || 'موعد'} · {ST[a.state][0]}</span>
              </button>
              {n && of === 1 && <button onClick={() => step(a)} disabled={busy === a.id} className="me-1.5 min-h-11 shrink-0 rounded-xl bg-navy px-3.5 font-bold text-white active:scale-95 disabled:opacity-50">{n[1]}</button>}
            </div>); })}
          {today && A.mins(now.time) > from && A.mins(now.time) < to && <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-red-500" style={{ top: y(A.mins(now.time)) }}><i className="absolute -top-1.5 start-0 size-2.5 rounded-full bg-red-500" /></div>}
        </div>
      </div>);
  };
  return (
    <>
      {head}
      <div className="mb-3 flex flex-wrap gap-2 text-sm font-bold">
        <Badge tone="blue" className="text-sm!">{live.length} موعد</Badge>{ads > 0 && <Badge tone="teal" className="text-sm!">{ads} من الإعلان</Badge>}
        <button className="min-h-9 rounded-full bg-white px-3 shadow-soft md:hidden" onClick={() => setMark(m => !m)}>{mark ? 'خلاص' : 'علم الأوقات'}</button>
        {today && <button className="min-h-9 rounded-full bg-white px-3 shadow-soft md:hidden" onClick={() => setSheet({ k: 'walk' })}>جا بلا موعد</button>}
      </div>
      {mark && <Card className="mb-3 border-brand! bg-teal/10! font-bold">{openMode ? 'المس الأوقات الفارغة اللي حابنا نعمروها لكم' : 'المس الأوقات المشغولة عندكم. الباقي نعمروه حنا'}</Card>}
      {late.length > 0 && !mark && <button onClick={() => setSheet({ k: 'late' })} className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-amber-50 p-4 text-start font-bold text-amber-900 ring-1 ring-amber-200"><ClipboardCheck className="size-6 shrink-0" /><span className="flex-1">{late.length === 1 ? 'موعد واحد فات وقتو. جا ولا لا؟' : `${late.length} مواعيد فات وقتهم. جاو ولا لا؟`}</span><ChevronLeft /></button>}
      {today && (waiting.length > 0 || chair.length > 0) && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {[...chair, ...waiting].map(a => <div key={a.id} className={`flex min-w-60 items-center gap-2 rounded-2xl border-s-4 p-2.5 shadow-soft ${ST[a.state][1]}`}><Armchair className="size-5 shrink-0 text-muted" /><button className="min-h-11 min-w-0 flex-1 text-start" onClick={() => setSheet({ k: 'appt', a })}><b className="block truncate">{a.name}</b><span className="text-sm text-muted">{ST[a.state][0]}{a.state === 'arrived' && a.came ? ` · ${Math.max(0, A.mins(now.time) - A.mins(A.clock(Date.parse(a.came), clinic.tz).time))} د` : ''}</span></button><button onClick={() => step(a)} className="min-h-11 rounded-xl bg-navy px-3.5 font-bold text-white">{NEXT[a.state][1]}</button></div>)}
        </div>)}
      {docs.length > 1 && <div className="mb-3 flex gap-2 overflow-x-auto md:hidden">{docs.map(u => <Chip key={u.id} selected={u.id === doc.id} onClick={() => setPick(u.id)} className="shrink-0">{u.name}</Chip>)}</div>}
      {to <= from ? <Empty title="العيادة مغلقة هاذ النهار" /> : (
        <div className="flex gap-3">
          <div className={`relative w-11 shrink-0 text-xs font-bold text-muted ${docs.length > 1 ? 'md:mt-8' : ''}`} dir="ltr" style={{ height: y(to) }}>{Array.from({ length: Math.ceil((to - from) / 60) }, (_, i) => <span key={i} className="absolute end-0" style={{ top: y(from + i * 60) }}>{A.hhmm(from + i * 60)}</span>)}</div>
          {docs.map(column)}
        </div>)}
      {rest.length > 0 && <div className="mt-6"><h2 className="mb-2 font-extrabold">خارج الجدول</h2><div className="grid gap-2 md:grid-cols-2">{rest.map(a => <button key={a.id} onClick={() => setSheet({ k: 'appt', a })} className="flex min-h-13 items-center gap-3 rounded-2xl bg-white px-4 text-start shadow-soft"><span dir="ltr" className="text-sm text-muted">{a.start}</span><b className="min-w-0 flex-1 truncate">{a.name}</b><Badge tone={ST[a.state][2]}>{ST[a.state][0]}</Badge></button>)}</div></div>}

      <BookSheet open={['book', 'walk'].includes(sheet?.k)} walk={sheet?.k === 'walk'} start={sheet?.start} doc={sheet?.doc || doc.id} person={sheet?.person} boot={boot} date={date} onClose={() => setSheet(null)} onDone={() => { setSheet(null); load(); refresh(); }} />
      <ApptSheet a={sheet?.k === 'appt' ? sheet.a : null} boot={boot} date={date} onClose={() => setSheet(null)} onFinish={a => setSheet({ k: 'finish', a })} onDone={() => { setSheet(null); load(); refresh(); }} />
      <FinishSheet a={sheet?.k === 'finish' ? sheet.a : null} boot={boot} date={date} onClose={() => setSheet(null)} onDone={() => { setSheet(null); load(); refresh(); }} />
      <Sheet open={sheet?.k === 'late'} onClose={() => setSheet(null)} title="شكون جا؟">
        <div className="space-y-2">{late.map(a => <div key={a.id} className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-soft"><div className="min-w-0 flex-1"><b className="block truncate">{a.name}</b><span className="text-sm text-muted"><span dir="ltr">{a.start}</span> {a.svc}</span></div><Button variant="brand" className="px-4!" onClick={() => act('state', { date, id: a.id, state: today ? 'arrived' : 'done' })}>جا</Button><Button variant="danger" className="px-4!" onClick={() => act('state', { date, id: a.id, state: 'noshow' })}>ما جاش</Button></div>)}{!late.length && <Empty icon={ClipboardCheck} title="كلش مرتب" />}</div>
      </Sheet>
    </>
  );
}
