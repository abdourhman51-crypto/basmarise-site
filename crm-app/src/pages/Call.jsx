// Open while on the phone: read the big text, tap what they said, read the next one. Opened from a clinic it knows its name, dialect and ad.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Phone, Lightbulb } from '../icons.jsx';
import { JO } from '../space.js';
import { useStore } from '../store.jsx';
import { adsState, contactsOf, isDZ, isJO, myName } from '../lib.js';
import { ANY, ANY_TIP, SAY, STAGES, STEPS } from '../call.js';
import { Card } from '../ui.jsx';
import { PageHead } from '../toon.jsx';

const TABS = JO ? [['jo', 'الأردن']] : [['dz', 'الجزائر'], ['gulf', 'الخليج'], ['jo', 'الأردن'], ['fr', 'فرنسية']];
const big = 'min-h-13 rounded-2xl px-4 py-3 text-start font-bold transition';

export default function Call() {
  const [q] = useSearchParams(), { leads, settings } = useStore(), lead = leads.find(l => l.id === q.get('id'));
  const [tab, setTab] = useState(''), t = tab || (JO || (lead && isJO(lead)) ? 'jo' : lead && !isDZ(lead) ? 'gulf' : 'dz');
  const [path, setPath] = useState(['gate']), [any, setAny] = useState(''), top = useRef(null);
  const at = path[path.length - 1], [stage, aim, tip, hear] = STEPS[at], tel = lead && contactsOf(lead).tel;
  const say = SAY[t]({ me: myName(settings.name), name: lead ? lead.business : '', ad: !!lead && adsState(lead) === 'yes' });
  const go = k => { setAny(''); if (STEPS[k]) setPath(p => [...p, k]); else setAny(k); };
  useEffect(() => { if (path.length > 1 || any) top.current?.scrollIntoView({ block: 'start' }); }, [path, any]);
  const reset = () => { setPath(['gate']); setAny(''); }, back = () => (any ? setAny('') : setPath(p => p.slice(0, -1)));
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-6">
      <PageHead title="سكريبت المكالمة" />
      {lead ? (
        <div className="flex items-center gap-3">
          <b className="min-w-0 flex-1 [overflow-wrap:anywhere]">{lead.business}</b>
          {tel && <a href={`tel:+${tel}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-tel px-4 font-bold text-white"><Phone className="size-5" />عيط</a>}
        </div>
      ) : <p className="leading-relaxed text-muted">اقرا الكلام الكبير، ومن بعد اضغط على واش قالك.</p>}
      {TABS.length > 1 && <div className="flex flex-wrap gap-2">{TABS.map(([k, n]) => <button key={k} type="button" aria-pressed={k === t} onClick={() => setTab(k)} className={`min-h-11 rounded-xl px-4 text-sm font-bold ${k === t ? 'bg-brand text-white' : 'bg-white shadow-soft'}`}>{n}</button>)}</div>}
      <div ref={top} className="scroll-mt-16">
        <Card className="flex flex-col gap-3">
          <div className="flex gap-1.5" aria-hidden="true">{STAGES.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= stage ? 'bg-teal' : 'bg-navy/10'}`} />)}</div>
          <p className="text-sm text-muted">{any ? <b>{ANY.find(a => a[0] === any)[1]}</b> : <><b>{STAGES[stage]}: </b>{aim}</>}</p>
          <p data-raw="" data-testid="say" aria-live="polite" dir="auto" className="whitespace-pre-wrap text-xl font-bold leading-loose">{say[any || at]}</p>
          {(any ? ANY_TIP[any] : tip) && <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-800"><Lightbulb className="mt-0.5 size-4 shrink-0" />{any ? ANY_TIP[any] : tip}</p>}
        </Card>
      </div>
      {any ? (any === 'angry' ? null : <button type="button" onClick={() => setAny('')} className={`${big} bg-brand text-white`}>ارجع للسؤال اللي كنا فيه</button>)
        : hear.length > 0 ? <>
          <h2 className="font-extrabold">واش قالك؟</h2>
          <div className="grid gap-2 sm:grid-cols-2">{hear.map(([x, k]) => <button key={x} type="button" onClick={() => go(k)} className={`${big} border border-navy/10 bg-white hover:bg-sand`}>{x}</button>)}</div>
        </> : lead && <Link to={`/focus/go/${lead.id}?ch=tel`} className={`${big} bg-brand text-center text-white`}>سجل واش صرا في المكالمة</Link>}
      <div className="flex gap-2">
        {(path.length > 1 || any) && <button type="button" onClick={back} className="min-h-11 flex-1 rounded-xl border border-navy/10 bg-white font-bold">خطوة لور</button>}
        {path.length > 1 && <button type="button" onClick={reset} className="min-h-11 flex-1 rounded-xl border border-navy/10 bg-white font-bold">مكالمة جديدة</button>}
      </div>
      <h2 className="mt-1 font-extrabold">في أي وقت، إذا قالك</h2>
      <div className="flex flex-wrap gap-2">{ANY.map(([k, x]) => <button key={k} type="button" aria-pressed={any === k} onClick={() => setAny(k)} className={`min-h-11 rounded-xl px-3.5 text-sm font-bold ${any === k ? 'bg-violet text-white' : 'bg-white shadow-soft'}`}>{x}</button>)}</div>
    </div>
  );
}
