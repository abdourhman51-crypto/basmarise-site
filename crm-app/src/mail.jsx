// What works by itself while the CRM is open: answers show up on their own, and emails leave one by one, each one shown.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, Mail, MessageCircle, MessageSquareReply, X } from './icons.jsx';
import { useStore } from './store.jsx';
import { mail } from './api.js';
import { Button, Card, Sheet, useToast } from './ui.jsx';

// one small shared state: the watcher fills it, the card shows it
let box = null; const ears = new Set();
const put = v => { box = v; ears.forEach(f => f()); }, useBox = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f); }, () => box);
const load = async body => { const r = await mail(body); put(r); return r; };

// Mounted once, on every page.
export function Watch() {
  const { due, loading, sync } = useStore(), toast = useToast(), nav = useNavigate(), here = useLocation().pathname;
  const known = useRef(null), [fresh, setFresh] = useState(null), busy = useRef(false);
  useEffect(() => { // somebody answered while the CRM is open
    if (loading) return;
    const key = l => l.id + '|' + (l.replyAt || ''), now = new Set(due.replies.map(key)), was = known.current; known.current = now;
    const one = was && due.replies.find(l => !was.has(key(l)) && Date.now() - Date.parse(l.replyAt || 0) < 36e5);
    if (one) { setFresh(one.id); navigator.vibrate?.(120); }
  }, [due.replies, loading]);
  useEffect(() => {
    if (loading) return;
    const go = async () => {
      if (document.visibilityState !== 'visible' || busy.current) return;
      busy.current = true;
      try {
        const r = await mail({ do: 'step' });
        if (r.did === 'sent') toast(`بعثنا إيميل لـ ${r.mail.business}`);
        if (r.did === 'sent' || r.did === 'failed') await load();
        if (r.did === 'sent' || r.did === 'failed' || r.replies) await sync();
      } catch { /* the next minute */ } finally { busy.current = false; }
    };
    const t = setInterval(go, 45e3), first = setTimeout(go, 6e3);
    return () => { clearInterval(t); clearTimeout(first); };
  }, [loading, sync, toast]);
  const l = fresh && due.replies.find(x => x.id === fresh);
  if (!l || here === '/' || here.startsWith('/focus')) return null; // the first page shows it already, and so does the sending page
  return (
    <div role="status" className="fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-lg items-center gap-1 rounded-2xl bg-violet p-1 text-white shadow-2xl">
      <button type="button" onClick={() => { setFresh(null); nav('/focus/reply/' + l.id); }} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3 text-start font-bold"><MessageCircle className="size-5 shrink-0" /><span className="min-w-0 flex-1 truncate">ردت عليك: {l.business}</span>جاوبها</button>
      <button type="button" aria-label="سكر" onClick={() => setFresh(null)} className="grid size-11 place-items-center rounded-xl"><X className="size-5" /></button>
    </div>
  );
}

// First page: who answered, newest first, with their words. Nothing to look for.
export function Answers({ list, waited, other }) {
  const [all, setAll] = useState(false), shown = all ? list : list.slice(0, 3);
  return (
    <section aria-label="الردود" className="overflow-hidden rounded-2xl border border-violet/25 bg-violet/8">
      <div className="flex items-center gap-3 px-4 pt-3 font-bold text-violet"><MessageSquareReply className="size-5 shrink-0" /><h2 className="flex-1">{list.length ? 'ردو عليك' : 'الردود تبان هنا وحدها'}</h2>{list.length > 0 && <span className="text-2xl font-extrabold tabular-nums">{list.length}</span>}</div>
      {!list.length && <p className="px-4 pt-1 text-sm text-muted">كي ترد عيادة في واتساب ولا في الإيميل، تطلع هنا في أقل من دقيقتين</p>}
      <ul className="mt-2 divide-y divide-violet/10">{shown.map(l => (
        <li key={l.id}><Link to={'/focus/reply/' + l.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5 transition hover:bg-violet/8">
          <span className="min-w-0 flex-1"><span className="flex items-baseline gap-2"><b className="truncate">{l.business}</b><span className="shrink-0 text-xs text-muted">{l.replyAt ? waited(l.replyAt) : ''}</span></span>
            <span data-raw="" className="line-clamp-1 text-sm text-muted">{l.replyText || 'شوف واش كتبو'}</span></span>
          <span className="shrink-0 text-sm font-bold text-violet">جاوب</span><ChevronLeft className="size-5 shrink-0 text-violet" /></Link></li>
      ))}</ul>
      <div className="flex flex-wrap justify-between gap-x-3 px-2 pb-1">
        {list.length > shown.length && <button type="button" onClick={() => setAll(true)} className="min-h-11 px-2 text-sm font-bold text-violet">شوف الكل ({list.length})</button>}
        <button type="button" onClick={other} className="min-h-11 px-2 text-sm text-muted underline underline-offset-4">رد في إنستغرام ولا ماسنجر؟ سجلو</button>
      </div>
    </section>
  );
}

const clock = at => { const d = new Date(at), t = d.toTimeString().slice(0, 5); return d.toDateString() === new Date().toDateString() ? t : `${d.getDate()}/${d.getMonth() + 1} ${t}`; };
export function AutoMail() {
  const s = useBox(), toast = useToast(), [open, setOpen] = useState(null), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), [all, setAll] = useState(false);
  useEffect(() => { load().catch(() => { /* the card stays hidden */ }); }, []);
  if (!s) return null;
  const turn = async on => { setBusy(true); try { await load({ on }); setAsk(false); toast(on ? 'الإيميلات تتبعث وحدها' : 'حبسنا الإيميلات'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const now = s.stop ? 'حبسنا وحدنا: ' + s.stop : !s.on ? (s.waiting ? `${s.waiting} عيادة عندها إيميل وتستنى` : 'ما كان حتى عيادة واجدة عندها إيميل')
    : s.sent >= s.cap ? 'كملنا حد اليوم، نكملو غدوة' : !s.waiting ? 'ما بقات حتى عيادة عندها إيميل. جيب عيادات جداد' : !s.open ? 'العيادات مسكرة دروك، نبعثو في وقت الخدمة تاعهم' : 'يخدم دروك: إيميل كل 4 حتى 8 دقايق، ما دام السي ار ام محلول';
  const log = s.log || [], shown = all ? log : log.slice(0, 3);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${s.on ? 'bg-teal/15 text-brand' : 'bg-navy/8 text-navy'}`}><Mail className="size-5" /></span>
        <div className="min-w-0 flex-1"><h2 className="font-extrabold">الإيميلات وحدها</h2><p className={`text-sm ${s.stop ? 'text-red-700' : 'text-muted'}`}>{now}</p></div>
        <button type="button" role="switch" aria-checked={s.on} aria-label="الإيميلات وحدها" disabled={busy} onClick={() => (s.on ? turn(false) : setAsk(true))} className={`relative h-8 w-14 shrink-0 rounded-full transition ${s.on ? 'bg-brand' : 'bg-navy/20'}`}><span className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${s.on ? 'end-1' : 'start-1'}`} /></button>
      </div>
      {(s.on || s.sent > 0) && <p className="text-sm"><b className="tabular-nums">{s.sent}</b> من {s.cap} إيميل اليوم</p>}
      {shown.length > 0 && <ul className="divide-y divide-navy/5 border-t border-navy/5">{shown.map(m => (
        <li key={m.at + m.id}><button type="button" onClick={() => setOpen(m)} className="flex min-h-12 w-full items-center gap-2 py-2 text-start"><span className="w-20 shrink-0 text-xs text-muted tabular-nums">{clock(m.at)}</span><b className="min-w-0 flex-1 truncate">{m.business}</b><span className={`shrink-0 text-sm font-bold ${m.error ? 'text-red-700' : 'text-brand'}`}>{m.error ? 'ما راحش' : m.what === 'follow' ? 'متابعة' : m.what === 'answered' ? 'طلبو إيميل' : 'راح'}</span><ChevronLeft className="size-4 shrink-0 text-muted" /></button></li>
      ))}</ul>}
      {log.length > shown.length && <button type="button" onClick={() => setAll(true)} className="min-h-11 text-sm font-bold text-brand">شوف كل واش بعث ({log.length})</button>}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.business}>
        {open && <div className="space-y-3">{open.error && <p className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{open.error}</p>}<p className="font-bold" data-raw="">{open.subject}</p><p data-raw="" className="rounded-2xl bg-sand p-4 leading-relaxed whitespace-pre-wrap">{open.text}</p><Link to={'/clinic/' + open.id} className="inline-flex min-h-11 items-center font-bold text-brand">ملف العيادة</Link></div>}
      </Sheet>
      <Sheet open={ask} onClose={() => setAsk(false)} title="نشغلو الإيميلات وحدها؟">
        <ul className="mb-4 list-inside list-disc space-y-1.5 leading-relaxed"><li>السي ار ام يبعث من إيميل بسمة رايز، عيادة بعيادة، كي يكون محلول قدامك برك</li><li>اليوم حتى {s.cap} إيميل، ويزيد شوية بشوية باش ما نروحوش للسبام</li><li>نفس الرسالة الأولى والمتابعات، وكل وحدة تشوفها هنا</li><li>اللي يرد نحبسو عليه ويطلع في الردود</li></ul>
        <div className="flex gap-2"><Button className="flex-1" loading={busy} onClick={() => turn(true)}>إيه، شغلها</Button><Button variant="ghost" className="flex-1" onClick={() => setAsk(false)}>لا</Button></div>
      </Sheet>
    </Card>
  );
}
