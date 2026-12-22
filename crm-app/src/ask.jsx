// "Did you send it?" asked every time the owner comes back from another app. Nothing is recorded before their answer.
import { useEffect, useRef } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import { useStore } from './store.jsx';
import { CH, daysSince, fbPage, numbersOf, waState } from './lib.js';
import { LOOK } from './channels.jsx';
import { Button, useToast } from './ui.jsx';

// The message went out from their Facebook page: on which channel is the owner's word, and the number there may not be ours.
const fromPage = (t, ch) => ({ ...t, ch, page: true, steps: t.steps.map((s, i) => (i ? s : { ...s, ch, page: true })) });
const big = 'inline-flex min-h-14 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl px-2 font-extrabold text-white shadow-soft transition active:scale-[.98]';

export function AskSent({ trip, onYes, onNo, onDead, children }) {
  const page = trip.ch === 'fb', c = CH[trip.ch] || {};
  return (
    <div className="flex flex-col gap-2 pb-1" role="group" aria-label="بعثتها؟">
      <div className="text-center"><div className="text-lg font-extrabold">{page ? 'بعثت لهم من الصفحة؟ وين؟' : `بعثتها في ${c.label || 'القناة'}؟`}</div><div className="text-sm text-muted">ما يتسجل والو حتى تجاوب</div></div>
      {page ? (
        <>
          <div className="flex gap-2">{['ms', 'wa'].map(k => { const I = LOOK[k].icon; return <button key={k} type="button" onClick={() => onYes(fromPage(trip, k))} className={`${big} ${LOOK[k].solid}`}><I className="size-5" />إيه، {CH[k].label}</button>; })}</div>
          <Button size="lg" variant="ghost" onClick={onNo}>لا، ما بعثتش</Button>
        </>
      ) : (
        <div className="flex gap-2">
          <Button size="lg" variant="primary" className="flex-1 !px-2 whitespace-nowrap" onClick={() => onYes(trip)}><Check className="size-5" />إيه، بعثتها</Button>
          <Button size="lg" variant="ghost" className="flex-1 !px-2 whitespace-nowrap" onClick={onNo}>لا، ما بعثتش</Button>
        </div>
      )}
      {!page && c.off && <button type="button" onClick={() => onDead(trip.ch)} className="min-h-11 text-sm font-bold text-red-700">{c.off}</button>}
      {children}
    </div>
  );
}

// One line under the channels: do we have the number they really use on WhatsApp, and a press to go and look for it.
export function WaCheck({ lead }) {
  const { findWa } = useStore(), toast = useToast(), was = useRef(false);
  const st = waState(lead), page = fbPage(lead.facebook), have = numbersOf(lead).length > 0, looked = lead.waAt && daysSince(lead.waAt) <= 60;
  useEffect(() => {
    if (was.current && !lead.waPending) toast(waState(lead) === 'yes' ? 'لقينا رقم الواتساب تاعهم' : 'ما لقيناش رقم واتساب يخدم عندهم', waState(lead) === 'yes' ? 'ok' : 'error');
    was.current = !!lead.waPending;
  }, [lead, toast]);
  if (lead.waPending) return <p role="status" className="flex items-center gap-2 text-sm font-bold text-brand"><Loader2 className="size-4 animate-spin" />نحوسو على رقم الواتساب تاعهم</p>;
  if (st === 'yes' || (!have && !page) || (!st && looked)) return null;
  const say = st === 'unknown' ? 'مازال ما تأكدناش بلي هاذ الرقم فيه واتساب' : st === 'no' ? `الرقم اللي عندنا ما فيهش واتساب${looked && page ? '، وما لقيناش واحد في صفحتهم' : ''}` : 'ما عندناش رقم واتساب تاعهم';
  const can = st === 'unknown' || (page && !looked);
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-sm">
      <span className={st === 'unknown' ? 'font-bold text-amber-700' : 'text-muted'}>{say}</span>
      {can && <button type="button" onClick={() => findWa(lead.id).catch(e => toast(e.message, 'error'))} className="inline-flex min-h-11 items-center gap-1 font-bold text-brand underline"><Search className="size-4" />{st === 'unknown' ? 'تأكد' : 'حوس في صفحتهم'}</button>}
    </div>
  );
}
