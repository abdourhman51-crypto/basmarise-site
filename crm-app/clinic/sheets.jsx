import { useEffect, useState } from 'react';
import { Phone, MessageCircle, CalendarClock } from 'lucide-react';
import { Badge, Button, Chip, Field, Input, Select, Sheet, Textarea, useToast } from '../src/ui.jsx';
import { A, call, dayName, local, niceDate, SRC, ST, wa } from './api.js';

const useAct = onDone => { const toast = useToast(), [busy, setBusy] = useState(false); return [busy, async (a, b, ok) => { setBusy(true); try { await call(a, b); toast(ok || 'تحفظ'); onDone(); } catch (e) { if (!e.code || a !== 'book') toast(e.message, 'error'); return e; } finally { setBusy(false); } }]; };

export function BookSheet({ open, walk, start, doc, person, boot, date, onClose, onDone }) {
  const { clinic } = boot, [f, setF] = useState({}), [hits, setHits] = useState([]), [clash, setClash] = useState(''), [busy, act] = useAct(onDone);
  const docs = boot.team.filter(u => u.doc && (boot.me.role !== 'dentist' || u.id === boot.me.id)), set = o => { setF(x => ({ ...x, ...o })); setClash(''); };
  useEffect(() => { if (open) { setF({ name: person?.name || '', phone: local(person?.phone), pid: person?.id, svc: '', src: person ? 'old' : walk ? 'walk' : 'phone', start, doc, date }); setHits([]); setClash(''); } }, [open, start, doc, date, walk, person]);
  useEffect(() => { if (!open || f.pid || (f.name || '').trim().length < 2) { setHits([]); return; } const t = setTimeout(() => call('people', { q: f.name }).then(r => setHits(r.slice(0, 4)), () => {}), 250); return () => clearTimeout(t); }, [f.name, f.pid, open]);
  const go = async force => { const e = await act(walk ? 'walk' : 'book', { ...f, force }, walk ? 'راه في الانتظار' : 'تحجز'); if (e && ['taken', 'closed'].includes(e.code)) setClash(e.message); };
  return (
    <Sheet open={open} onClose={onClose} title={walk ? 'جا بلا موعد' : `موعد جديد ${f.start || ''}`}>
      <form className="space-y-4 pb-2" onSubmit={e => { e.preventDefault(); go(false); }}>
        <Field label="الاسم"><Input autoFocus value={f.name || ''} onChange={e => set({ name: e.target.value, pid: undefined })} /></Field>
        {hits.length > 0 && <div className="-mt-2 space-y-1">{hits.map(p => <button type="button" key={p.id} onClick={() => set({ pid: p.id, name: p.name, phone: local(p.phone), src: 'old' })} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl bg-teal/15 px-3 text-start font-bold"><span className="truncate">{p.name}</span><span dir="ltr" className="text-sm text-muted">{local(p.phone)}</span></button>)}</div>}
        <Field label="الهاتف"><Input type="tel" dir="ltr" value={f.phone || ''} onChange={e => set({ phone: e.target.value, pid: undefined })} /></Field>
        <div><div className="mb-1.5 text-sm font-bold">واش يدير</div><div className="flex flex-wrap gap-2">{clinic.services.map(s => <Chip key={s.n} selected={f.svc === s.n} onClick={() => set({ svc: f.svc === s.n ? '' : s.n })}>{s.n}</Chip>)}</div></div>
        {(docs.length > 1 || !walk) && <div className="grid grid-cols-2 gap-3">
          {docs.length > 1 && <Field label="الطبيب"><Select value={f.doc} onChange={e => set({ doc: e.target.value })}>{docs.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>}
          {!walk && <Field label="الساعة"><Input type="time" value={f.start || ''} onChange={e => set({ start: e.target.value })} /></Field>}
          {!walk && person && <Field label="النهار"><Input type="date" min={boot.now.date} value={f.date || ''} onChange={e => set({ date: e.target.value })} /></Field>}
        </div>}
        <div><div className="mb-1.5 text-sm font-bold">منين جا</div><div className="flex flex-wrap gap-2">{Object.entries(SRC).filter(([k]) => k !== 'other').map(([k, l]) => <Chip key={k} selected={f.src === k} onClick={() => set({ src: k })}>{l}</Chip>)}</div></div>
        {clash && <div role="alert" className="rounded-2xl bg-amber-50 p-3 font-bold text-amber-900">{clash}<Button type="button" variant="ghost" className="mt-2 w-full" onClick={() => go(true)}>احجز مع ذلك</Button></div>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>{walk ? 'دخلو للانتظار' : 'احجز'}</Button>
      </form>
    </Sheet>
  );
}

export function ApptSheet({ a, boot, date, onClose, onFinish, onDone }) {
  const { clinic, now, team } = boot, [busy, act] = useAct(onDone), [move, setMove] = useState(null);
  useEffect(() => { setMove(null); }, [a?.id]);
  useEffect(() => { if (!move || move.starts) return; let on = true; call('days', { from: move.date }).then(([d]) => on && setMove(m => m && ({ ...m, starts: A.freeStarts(clinic, { ...d, appts: d.appts.filter(x => x.id !== a.id) }, move.doc, a.min, { now }) })), () => on && setMove(m => m && ({ ...m, starts: [] }))); return () => { on = false; }; }, [move?.date, move?.doc, move?.starts]);
  if (!a) return null;
  const u = team.find(t => t.id === a.doc), ahead = date > now.date, set = (state, ok) => act('state', { date, id: a.id, state }, ok), open = ['booked', 'confirmed'].includes(a.state);
  const when = date === now.date ? 'اليوم' : date === A.addDays(now.date, 1) ? 'غدوة' : `${dayName(date)} ${niceDate(date)}`;
  return (
    <Sheet open onClose={onClose} title={a.name}>
      <div className="space-y-4 pb-2">
        <div className="flex flex-wrap items-center gap-2"><Badge tone={ST[a.state][2]} className="text-sm!">{ST[a.state][0]}</Badge><Badge className="text-sm!">{SRC[a.src]}</Badge>{a.by === 'bot' && <Badge tone="teal" className="text-sm!">حجزو المساعد</Badge>}</div>
        <div className="rounded-2xl bg-white p-4 text-lg font-bold shadow-soft">{when} على <span dir="ltr">{a.start}</span><div className="text-base font-normal text-muted">{[a.svc, u?.name, a.note].filter(Boolean).join(' · ')}</div></div>
        {a.phone && <div className="grid grid-cols-2 gap-2"><a href={`tel:+${a.phone}`} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-navy/10 bg-white font-bold"><Phone className="size-5" />اتصل</a><a target="_blank" rel="noreferrer" href={wa(a.phone, open ? `السلام عليكم ${a.name}\nنفكروك بموعدك ${when} على ${a.start} في ${clinic.name}\nراك جاي؟` : '')} className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-wa font-bold text-white"><MessageCircle className="size-5" />{open ? 'فكرو' : 'واتساب'}</a></div>}
        {!move && <div className="grid grid-cols-2 gap-2">
          {a.state === 'booked' && <Button variant="brand" disabled={busy} onClick={() => set('confirmed', 'تأكد')}>أكد يجي</Button>}
          {!ahead && open && <Button disabled={busy} onClick={() => set('arrived', 'راه في الانتظار')}>وصل</Button>}
          {!ahead && a.state !== 'noshow' && a.state !== 'cancelled' && <Button disabled={busy} variant={a.state === 'done' ? 'ghost' : 'primary'} onClick={() => onFinish(a)}>{a.state === 'done' ? 'بدل الملاحظة' : 'كمل'}</Button>}
          {!ahead && open && <Button variant="danger" disabled={busy} onClick={() => set('noshow', 'تسجل. راح للمتابعة')}>ما جاش</Button>}
          {!['chair', 'done'].includes(a.state) && <Button variant="ghost" onClick={() => setMove({ date: date < now.date ? now.date : date, doc: a.doc })}><CalendarClock className="size-5" />بدل الموعد</Button>}
          {open && <Button variant="ghost" disabled={busy} onClick={() => set('cancelled', 'تلغى والوقت رجع فارغ')}>ألغي</Button>}
          {!open && <Button variant="ghost" disabled={busy} onClick={() => set('booked', 'رجع محجوز')}>غلطت، رجعو محجوز</Button>}
        </div>}
        {move && <div className="space-y-3"><Field label="النهار الجديد"><Input type="date" min={now.date} value={move.date} onChange={e => e.target.value && setMove({ ...move, date: e.target.value, starts: null })} /></Field>
          {move.starts && (move.starts.length ? <div className="grid grid-cols-4 gap-2">{move.starts.map(t => <Chip key={t} className="text-center!" disabled={busy} onClick={() => act('move', { date, id: a.id, to: move.date, start: t }, 'تبدل الموعد')}><span dir="ltr">{t}</span></Chip>)}</div> : <p className="font-bold text-muted">ما كانش وقت فارغ هاذ النهار</p>)}
          <Button variant="ghost" className="w-full" onClick={() => setMove(null)}>ارجع</Button></div>}
      </div>
    </Sheet>
  );
}

const BACK = [[0, 'ما يحتاجش'], [7, 'أسبوع'], [15, '15 يوم'], [30, 'شهر'], [90, '3 شهور'], [180, '6 شهور']];
export function FinishSheet({ a, date, onClose, onDone }) {
  const [f, setF] = useState({}), [busy, act] = useAct(onDone);
  useEffect(() => { if (!a) return; setF({ back: 0, note: a.note || '', priv: null }); call('history', { id: a.pid }).then(h => setF(x => ({ ...x, priv: h.person.priv || '' })), () => {}); }, [a?.id]);
  if (!a) return null;
  return (
    <Sheet open onClose={onClose} title={`${a.name} كمل`}>
      <div className="space-y-5 pb-2">
        <div><div className="mb-2 text-lg font-extrabold">وقتاش يرجع؟</div><div className="grid grid-cols-3 gap-2">{BACK.map(([n, l]) => <Chip key={n} className="text-center!" selected={f.back === n} onClick={() => setF({ ...f, back: n })}>{l}</Chip>)}</div></div>
        <Field label="ملاحظة للمتابعة" hint="هاذي نستعملوها كي نعاودو نحكيو معاه. ما تكتبوش فيها حاجة طبية"><Input value={f.note || ''} placeholder="مثلا سقسى على التقويم" onChange={e => setF({ ...f, note: e.target.value })} /></Field>
        <Field label="ملاحظة للعيادة برك" hint="المساعد ما يشوفهاش"><Textarea rows={2} disabled={f.priv === null} value={f.priv || ''} onChange={e => setF({ ...f, priv: e.target.value })} /></Field>
        <Button size="lg" className="w-full" loading={busy} onClick={() => act('finish', { date, id: a.id, back: f.back, note: f.note, ...(f.priv === null ? {} : { priv: f.priv }) }, f.back ? 'تحفظ. نفكروكم بيه' : 'تحفظ')}>حفظ</Button>
      </div>
    </Sheet>
  );
}
