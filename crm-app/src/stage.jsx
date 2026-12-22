// Moving a clinic by hand does what the button of that step does: it is dated, counted and planned the same way, and can be undone.
import { useState } from 'react';
import { useStore } from './store.jsx';
import { addDays, CALL, dayName, gotReply, LOST, NEW, OFFER, REPLIED, SENT, stageLabel, today, when, WON } from './lib.js';
import { WhenForm } from './steps.jsx';
import ReplySheet from './reply.jsx';
import { Sheet, useToast } from './ui.jsx';

export function useStage() {
  const { leads, mark, undo, updateLead } = useStore(), toast = useToast();
  const [ask, setAsk] = useState(null), [last, setLast] = useState(null); // ask = { id, type }: this step needs a date or their words
  const t = today(), lead = ask && leads.find(l => l.id === ask.id), day = n => [addDays(t, n), dayName(addDays(t, n))];
  const step = (id, m, text) => { setLast(mark(id, m)); toast(text); };
  const put = (row, say) => { setLast(null); updateLead(row).then(() => toast(say)).catch(e => toast(e.message, 'error')); };
  const move = (l, st) => {
    if (!l || st === (l.stage || NEW)) return;
    const say = 'المرحلة: ' + stageLabel(st), one = { [SENT]: { what: 'sent', ch: '' }, [OFFER]: { what: 'offer' }, [WON]: { what: 'won' }, [LOST]: { what: gotReply(l) ? 'no' : 'reject' } }[st];
    if (st === SENT && (l.stage || NEW) !== NEW) return put({ id: l.id, stage: SENT, sent: l.sent || t, next: addDays(t, 2), later: '' }, say); // back from a later step: nothing was sent, nothing is counted
    if (one) return step(l.id, one, say);
    if (st === REPLIED) return setAsk({ id: l.id, type: 'reply' });
    if (st === CALL) return setAsk({ id: l.id, type: 'call' });
    put({ id: l.id, stage: NEW, q1: '', q2: '', q3: '', fuAt: '', lastTouch: '', next: '' }, say);
  };
  const ui = (
    <>
      <ReplySheet open={!!lead && ask.type === 'reply'} onClose={() => setAsk(null)} lead={lead || undefined} />
      <Sheet open={!!lead && ask.type === 'call'} onClose={() => setAsk(null)} title="وقتاش المكالمة؟">
        <WhenForm time lead={lead} days={[[t, 'اليوم'], [addDays(t, 1), 'غدوة'], day(2), day(3)]} start={addDays(t, 1)} saveLabel="سجل الموعد"
          onSave={(d, h) => { step(ask.id, { what: 'call', next: d, callAt: h ? `${d} ${h}` : d }, `موعد ${when(d)}`); setAsk(null); }} />
      </Sheet>
    </>
  );
  const bar = last && <div className="flex items-center justify-between rounded-2xl bg-navy ps-4 pe-1 text-sm font-bold text-white"><span className="min-w-0 truncate">✓ {last.name}: تبدلت المرحلة</span><button type="button" onClick={() => { undo(last); setLast(null); toast('رجعناها'); }} className="min-h-11 shrink-0 px-3 text-teal">تراجع</button></div>;
  return { move, ui, bar, askReply: l => setAsk({ id: l.id, type: 'reply' }) };
}
