// Sending, one clinic after the other. The list is made once when the page opens and stays still while the owner works.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { X, SkipForward, Undo2, PartyPopper, MessageCircle, CloudOff, ArrowLeft } from 'lucide-react';
import { useStore } from '../store.jsx';
import { capsFor, CH, chOf, cnt, pickChannel, today, usageOf } from '../lib.js';
import { buildQueue, dayRow, doneOf, stale, target } from '../flow.js';
import { Channels, markOf, useTrip } from '../channels.jsx';
import Composer from '../composer.jsx';
import Supply from '../supply.jsx';
import { Button, Card, ProgressBar, Spinner, useToast } from '../ui.jsx';

function Finish({ list, sent, again, more }) {
  const { due, outreach, settings } = useStore();
  const day = dayRow(outreach), use = usageOf(day), caps = capsFor(outreach), goal = target(settings), done = doneOf(day);
  const left = due.replies.length + due.calls.length + due.warm.length + due.followups.length;
  return (
    <div className="flex flex-col gap-4 pt-2">
      <Card className="flex flex-col items-center gap-2 py-8 text-center">
        <PartyPopper className="size-12 text-brand" />
        <h2 className="text-2xl font-extrabold">{done >= goal ? 'وصلت هدف اليوم، برافو' : sent ? 'كملت القائمة، برافو' : 'ما كان والو هنا دروك'}</h2>
        <p className="text-muted">بعثت {cnt(done, 'msg')} اليوم من {goal}</p>
        <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
          {left > 0 && <Button variant="primary" size="lg" onClick={again}>كمل الباقي ({left})<ArrowLeft className="size-5" /></Button>}
          <Link to="/" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-navy/10 bg-white font-bold">رجوع لليوم</Link>
        </div>
      </Card>
      {done > 0 && <Card className="flex flex-col gap-3"><h3 className="font-extrabold">وين بعثت اليوم</h3><Channels use={use} caps={caps} /></Card>}
      {(list.held.cap > 0 || list.held.target > 0) && (
        <Card className="flex flex-col gap-3">
          <p className="leading-relaxed">{list.held.cap > 0 ? `${cnt(list.held.cap, 'clinic')} واجدة بصح قنواتها وصلت الحد تاع اليوم. خليناها لغدوة باش ما يتبلوكاش حسابك` : `مازال ${cnt(list.held.target, 'clinic')} واجدة، وهدف اليوم كمل. نخليوها لغدوة`}</p>
          <Button variant="ghost" onClick={more}>كمل رغم الحد</Button>
        </Card>
      )}
      <Supply />
    </div>
  );
}

export default function Focus() {
  const { mode = 'go', id = '' } = useParams(), [query] = useSearchParams(), nav = useNavigate(), toast = useToast();
  const store = useStore(), { leads, outreach, settings, loading, error, due, unsaved, mark, undo, refresh, sync, dropCh } = store;
  const wantCh = query.get('ch') || '';
  const [round, setRound] = useState(0), [over, setOver] = useState(false);
  const [list, setList] = useState(null), [at, setAt] = useState(0), [hist, setHist] = useState([]), [ask, setAsk] = useState(null);
  const plan = [mode, id, wantCh, round, over].join('|');

  useEffect(() => {
    if (loading) return;
    const q = buildQueue(leads, { outreach, settings, mode, first: round ? '' : id, ch: wantCh, over });
    setList({ plan, held: q.held, items: q.items.map((x, i) => ({ ...x, key: `${plan}|${i}`, at: new Date().toISOString() })) }); setAt(0); setAsk(null);
  }, [loading, plan]); // eslint-disable-line react-hooks/exhaustive-deps

  const made = list && list.plan === plan ? list : null, items = made ? made.items : [];
  // clinics that changed since the list was made (they replied, or the message went out from the phone) are passed over
  let pos = at; while (pos < items.length && stale(items[pos], leads.find(l => l.id === items[pos].id))) pos++;
  const item = items[pos], lead = item && leads.find(l => l.id === item.id);
  const now = useRef({}); now.current = { items, leads };

  const go = useCallback(key => { const i = now.current.items.findIndex(x => x.key === key); setAt(i < 0 ? 0 : i); }, []);
  const after = key => { const i = now.current.items.findIndex(x => x.key === key); if (i >= 0) setAt(i + 1); window.scrollTo(0, 0); };
  const record = t => {
    const token = t.steps.length ? mark(t.id, t.steps) : null;
    setHist(h => [...h, { ...t, token }]); after(t.key);
  };
  // Back from the other app: opened is not sent, so we ask. Nothing is recorded without the owner's word...
  const trip = useTrip(t => setAsk({ type: t.ch === 'tel' ? 'call' : 'sent', trip: t }));
  // ...or without WhatsApp's: when the message really left, the watcher records it and the question goes away by itself.
  const asking = ask?.type === 'sent' ? ask.trip : null, onWa = asking && ['wa', 'fb'].includes(asking.ch) ? asking.key : '';
  useEffect(() => {
    if (!onWa) return;
    const look = () => sync().catch(() => { /* next time */ }); let n = 0; look();
    const t = setInterval(() => (++n > 6 ? clearInterval(t) : look()), 4000);
    return () => clearInterval(t);
  }, [onWa, sync]);
  const asked = asking && leads.find(l => l.id === asking.id), seen = !!asked && !!asking.was && markOf(asked) !== asking.was;
  useEffect(() => {
    if (!seen) return;
    setAsk(null); after(asking.key);
    if (asked.lastTouch === today() && chOf(asked.channel) === 'wa') toast('شفنا رسالتك راحت في واتساب، تسجلت وحدها');
  }, [seen]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => {
    const last = hist[hist.length - 1]; if (!last) return;
    undo(last.token); setHist(h => h.slice(0, -1)); setAsk(null); go(last.key); return last;
  };
  // recorded, but the app said the number has no WhatsApp: take it back and show the same clinic on its next channel
  const wrong = () => { const last = back(); if (last) { const looking = dropCh(last.id, last.ch); toast(looking ? 'سجلناها، ونحوسو على الرقم الصحيح في صفحتهم' : `${CH[last.ch].off}، بدلنا القناة`); } };
  const answer = l => { // a reply came in while we were sending: it goes first
    const key = 'r|' + l.id + '|' + pos;
    setList(x => ({ ...x, items: [...x.items.slice(0, pos), { id: l.id, kind: 'reply', ch: pickChannel(l, { prefer: chOf(l.channel) }), key, at: new Date().toISOString() }, ...x.items.slice(pos)] })); setAt(pos); setAsk(null);
  };

  if (!made) return (
    <div className="grid min-h-dvh place-items-center px-4 text-center text-brand">
      {error ? <div className="space-y-3 text-navy"><p className="font-bold">{error}</p><Button onClick={refresh}>عاود جرب</Button></div> : <Spinner className="size-8" />}
    </div>
  );
  const day = dayRow(outreach), done = doneOf(day), goal = target(settings), last = hist[hist.length - 1];
  const fresh = due.replies.filter(l => !items.some(x => x.id === l.id && x.kind === 'reply'));

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-navy/5 bg-paper/95 px-4 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-[40rem] items-center gap-3">
          <button onClick={() => nav('/')} aria-label="سكر" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sand"><X className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 text-sm"><span className="truncate"><b className="text-base tabular-nums">{done}</b> من {goal} اليوم</span>{item && <span className="shrink-0 text-muted">بقاو {items.length - pos}</span>}</div>
            <ProgressBar value={done} max={goal} label="رسائل اليوم" className="mt-1" />
          </div>
          {item && <button onClick={() => { setAsk(null); after(item.key); }} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 text-sm font-bold text-muted hover:bg-sand"><SkipForward className="size-4" />فوتها</button>}
        </div>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pt-3 pb-64">
        {last && (
          <div className="flex min-h-12 items-center gap-1 rounded-2xl bg-navy ps-4 pe-1 text-sm text-white" role="status">
            <span className="min-w-0 flex-1 truncate font-bold">✓ {last.name} · {last.label || (last.ch && CH[last.ch].label)}</span>
            {last.token && last.ch && !last.label && CH[last.ch].off && item?.id !== last.id && <button onClick={wrong} className="min-h-11 shrink-0 rounded-xl px-2 text-white/75">{CH[last.ch].off}</button>}
            {last.token && <button onClick={() => { back(); toast('رجعناها'); }} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-2 font-bold text-teal"><Undo2 className="size-4" />تراجع</button>}
          </div>
        )}
        {unsaved > 3 && <div className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800"><CloudOff className="size-4" />{unsaved} تسجيلات مازال ما وصلوش للسيرفر، يوصلو وحدهم كي ترجع الأنترنت</div>}
        {fresh[0] && item?.kind !== 'reply' && (
          <button onClick={() => answer(fresh[0])} className="flex min-h-12 items-center gap-2 rounded-2xl bg-violet px-4 text-start text-sm font-bold text-white"><MessageCircle className="size-5 shrink-0" /><span className="min-w-0 flex-1 truncate">ردت عليك: {fresh[0].business}</span>جاوبها</button>
        )}
        {item && lead
          ? <Composer key={item.key} item={item} lead={lead} trip={trip} ask={ask} setAsk={setAsk} record={record} skip={() => after(item.key)} />
          : <Finish list={made} sent={hist.length} again={() => { if (mode === 'go') setRound(r => r + 1); else nav('/focus/go'); }} more={() => { setOver(true); setRound(r => r + 1); }} />}
      </main>
    </div>
  );
}
