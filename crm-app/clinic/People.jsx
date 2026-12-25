import { useEffect, useState } from 'react';
import { Search, Phone, MessageCircle, CalendarPlus, BellRing, Users } from 'lucide-react';
import { Badge, Button, Card, Empty, Field, Input, Sheet, Spinner, Textarea, useToast } from '../src/ui.jsx';
import { A, call, local, niceDate, SRC, ST, wa, WHY } from './api.js';
import { BookSheet } from './sheets.jsx';

export function Person({ id, boot, onClose, onBook, onSaved }) {
  const toast = useToast(), [h, setH] = useState(null), [f, setF] = useState({}), [busy, setBusy] = useState(false);
  useEffect(() => { setH(null); if (id) call('history', { id }).then(x => { setH(x); setF({ name: x.person.name, phone: local(x.person.phone), note: x.person.note || '', priv: x.person.priv || '', quiet: !!x.person.quiet }); }, e => { toast(e.message, 'error'); onClose(); }); }, [id]);
  const save = async () => { setBusy(true); try { await call('savePerson', { id, ...f }); toast('تحفظ'); onSaved(); onClose(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  return (
    <Sheet open={!!id} onClose={onClose} title={h?.person.name || ''}>
      {!h ? <Spinner className="mx-auto my-10 size-8 text-brand" /> : <div className="space-y-4 pb-2">
        <div className="grid grid-cols-3 gap-2">{h.person.phone && <><a href={`tel:+${h.person.phone}`} className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-navy/10 bg-white font-bold"><Phone className="size-5" />اتصل</a><a target="_blank" rel="noreferrer" href={wa(h.person.phone)} className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-wa font-bold text-white"><MessageCircle className="size-5" />واتساب</a></>}<Button className="px-2!" onClick={() => onBook(h.person)}><CalendarPlus className="size-5" />موعد</Button></div>
        <div><h3 className="mb-2 font-extrabold">زياراتو</h3>{h.visits.length ? <div className="space-y-1.5">{h.visits.map(v => <div key={v.id} className="rounded-xl bg-white p-3 shadow-soft"><div className="flex items-center gap-2"><b>{niceDate(v.date)}</b><span className="min-w-0 flex-1 truncate text-sm text-muted">{v.svc}</span><Badge tone={ST[v.state][2]}>{ST[v.state][0]}</Badge></div>{v.note && <p className="mt-1 text-sm">{v.note}</p>}</div>)}</div> : <p className="text-muted">مازال</p>}</div>
        <Field label="ملاحظة للمتابعة" hint="ما تكتبوش فيها حاجة طبية"><Input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></Field>
        <Field label="ملاحظة للعيادة برك" hint="المساعد ما يشوفهاش"><Textarea rows={2} value={f.priv} onChange={e => setF({ ...f, priv: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="الاسم"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field><Field label="الهاتف"><Input dir="ltr" type="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field></div>
        <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" className="size-5 accent-[#0B7A72]" checked={f.quiet} onChange={e => setF({ ...f, quiet: e.target.checked })} />ما يحبش نراسلوه</label>
        <Button size="lg" className="w-full" loading={busy} onClick={save}>حفظ</Button>
      </div>}
    </Sheet>
  );
}
function useSheets(boot, refresh) {
  const [who, setWho] = useState(''), [book, setBook] = useState(null);
  return [setWho, setBook, <><Person id={who} boot={boot} onClose={() => setWho('')} onSaved={refresh} onBook={p => { setWho(''); setBook(p); }} /><BookSheet open={!!book} person={book} boot={boot} date={A.addDays(boot.now.date, 1)} start="09:00" doc={(boot.team.find(u => u.doc && (boot.me.role !== 'dentist' || u.id === boot.me.id)) || {}).id} onClose={() => setBook(null)} onDone={() => { setBook(null); refresh(); }} /></>];
}
export function People({ boot, refresh, tick }) {
  const [q, setQ] = useState(''), [rows, setRows] = useState(null), toast = useToast(), [open, , sheets] = useSheets(boot, refresh);
  useEffect(() => { let on = true; const t = setTimeout(() => call('people', { q }).then(r => on && setRows(r), e => toast(e.message, 'error')), q ? 250 : 0); return () => { on = false; clearTimeout(t); }; }, [q, tick]);
  return (
    <div className="space-y-4">
      <div className="relative"><Search className="absolute start-4 top-3.5 size-5 text-muted" /><Input aria-label="قلب على مريض" className="ps-12!" placeholder="الاسم ولا الرقم" value={q} onChange={e => setQ(e.target.value)} /></div>
      {!rows ? <Spinner className="mx-auto my-10 size-8 text-brand" /> : !rows.length ? <Empty icon={Users} title={q ? 'ما لقيناهش' : 'مازال ما كانش مرضى'} /> : <div className="grid gap-2 md:grid-cols-2">{rows.map(p => <button key={p.id} onClick={() => open(p.id)} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white p-3.5 text-start shadow-soft"><div className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="text-sm text-muted">{p.last ? `${niceDate(p.last.date)} · ${p.last.svc || 'موعد'}` : SRC[p.src]}</span></div>{p.last && <Badge tone={ST[p.last.state][2]}>{ST[p.last.state][0]}</Badge>}</button>)}</div>}
      {sheets}
    </div>
  );
}
export function Follow({ boot, refresh, tick }) {
  const toast = useToast(), [rows, setRows] = useState(null), [open, book, sheets] = useSheets(boot, refresh), { clinic } = boot;
  const botOn = clinic.botSeen && Date.now() - Date.parse(clinic.botSeen) < 7 * 864e5;
  const load = () => call('follow').then(setRows, e => toast(e.message, 'error')); useEffect(() => { load(); }, [tick]);
  const done = async (id, result, days, msg) => { try { await call('followed', { id, result, days }); toast(msg); load(); refresh(); } catch (e) { toast(e.message, 'error'); } };
  const text = p => p.fu.why === 'recall' ? `السلام عليكم ${p.name}\nمعاك ${clinic.name} حبينا نطمنو عليك\nجا وقت تعاود تجي نحجزو لك موعد؟` : `السلام عليكم ${p.name}\nمعاك ${clinic.name} ما تلاقيناش في الموعد لا باس عليك؟\nنشوفو لك وقت آخر يساعدك؟`;
  return (
    <div className="space-y-3">
      <div><h1 className="text-xl font-extrabold">لازم نرجعو لهم</h1><p className="text-sm text-muted">{botOn ? 'المساعد يحكي معاهم، وتقدرو تحكيو معاهم حتى نتوما' : 'المساعد مازال ما تربطش بعيادتكم، راسلوهم من هنا'}</p></div>
      {!rows ? <Spinner className="mx-auto my-10 size-8 text-brand" /> : !rows.length ? <Empty icon={BellRing} title="ما كان حتى واحد اليوم" hint="اللي ما جاش ولا جا وقت يرجع يبان هنا وحدو" /> : rows.map(p => (
        <Card key={p.id} className="space-y-3">
          <button onClick={() => open(p.id)} className="flex w-full items-center gap-2 text-start"><div className="min-w-0 flex-1"><b className="block truncate text-lg">{p.name}</b><span className="text-sm text-muted">{[p.last && `${niceDate(p.last.date)} ${p.last.svc || ''}`, p.fu.note || p.note].filter(Boolean).join(' · ')}</span></div><Badge tone={p.fu.why === 'recall' ? 'teal' : 'red'}>{WHY[p.fu.why]}</Badge></button>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">{p.phone && <a target="_blank" rel="noreferrer" href={wa(p.phone, text(p))} className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-wa font-bold text-white"><MessageCircle className="size-5" />واتساب</a>}<Button onClick={() => book(p)}>احجز</Button><Button variant="ghost" onClick={() => done(p.id, 'later', 3, 'نفكروكم بعد 3 أيام')}>بعد 3 أيام</Button><Button variant="ghost" onClick={() => done(p.id, 'off', 0, 'خلاص')}>خلاص</Button></div>
        </Card>))}
      {sheets}
    </div>
  );
}
