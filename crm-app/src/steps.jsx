// What the owner answers after a call or a reply: a booked call, "later", or "no". Each answer is one record.
import { useState } from 'react';
import { CalendarCheck, Clock, Ban, FileText, UserCheck, PhoneMissed, Trash2 } from './icons.jsx';
import { addDays, atHour, dayName, ownHour, today, when, OFFER, CALL } from './lib.js';
import { Button, Chip, Input, Sheet } from './ui.jsx';

const Row = ({ icon: I, tone = 'bg-white border-navy/10 text-navy', children, ...p }) => (
  <button type="button" {...p} className={`flex min-h-12 items-center gap-2 rounded-2xl border px-4 text-start text-base font-bold transition active:scale-[.98] ${tone}`}><I className="size-5 shrink-0" />{children}</button>
);

// lead = the clinic the hour belongs to: its hour is typed, and the owner sees the same hour on their own clock.
export function WhenForm({ time, days, onSave, saveLabel, start = '', hour = '', lead }) {
  const t = today(), [d, setD] = useState(start || days[0][0]), [h, setH] = useState(hour);
  const far = time && lead && ownHour(lead, '12:00') !== '12:00';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">{days.map(([v, n]) => <Chip key={v} selected={d === v} onClick={() => setD(v)}>{n}</Chip>)}</div>
      <div className="flex gap-2">
        <Input type="date" aria-label="نهار آخر" value={d} min={t} onChange={e => setD(e.target.value)} />
        {time && <Input type="time" aria-label="الساعة" value={h} onChange={e => setH(e.target.value)} className="!w-36" />}
      </div>
      {far && <p className="text-sm text-muted">{h ? <>اكتبنا الساعة بتوقيتهم، عندك تكون <b className="text-navy">{ownHour(lead, h)}</b></> : 'اكتب الساعة بتوقيتهم هوما'}</p>}
      <Button variant="brand" size="lg" disabled={!d} onClick={() => onSave(d, h)}>{saveLabel} {d ? when(d) : ''}{h ? ' ' + h : ''}</Button>
    </div>
  );
}

// before = records that come first (a phone talk with a new clinic is a first contact and an answer).
// plan = the day and hour they proposed in their message, if any.
export function Outcomes({ lead, before = [], phone, onDone, onMissed, laterStart, plan = {} }) {
  const [form, setForm] = useState(''), t = today(), done = (m, label) => onDone([...before, m], label);
  const d = n => addDays(t, n);
  if (form === 'call') return <WhenForm time days={[[t, 'اليوم'], [d(1), 'غدوة'], [d(2), dayName(d(2))], [d(3), dayName(d(3))]]} start={plan.day || d(1)} hour={plan.time} lead={lead} saveLabel="سجل الموعد" onSave={(x, h) => done({ what: 'call', next: x, callAt: h ? `${x} ${h}` : x }, `موعد ${when(x)} ${atHour(lead, h)}`.trim())} />;
  if (form === 'later') return <WhenForm days={[[d(7), 'بعد سيمانة'], [d(14), 'بعد زوج سيمانات'], [d(30), 'بعد شهر'], [d(60), 'بعد شهرين']]} start={laterStart || d(14)} saveLabel="ذكرني" onSave={x => done({ what: 'later', next: x }, `نرجعولهم ${when(x)}`)} />;
  const far = [CALL, OFFER].includes(lead.stage);
  return (
    <div className="grid grid-cols-2 gap-2">
      <Row icon={CalendarCheck} tone="bg-emerald-50 border-emerald-200 text-emerald-800" onClick={() => setForm('call')}>{lead.stage === CALL ? 'بدلو الموعد' : 'حجزو موعد'}</Row>
      <Row icon={Clock} tone="bg-amber-50 border-amber-200 text-amber-800" onClick={() => setForm('later')}>قالو من بعد</Row>
      {far && <Row icon={FileText} onClick={() => done({ what: 'offer' }, 'بعثنالهم العرض')}>{lead.stage === OFFER ? 'بعثت عرض جديد' : 'بعثتلهم العرض'}</Row>}
      {far && <Row icon={UserCheck} tone="bg-brand border-brand text-white" onClick={() => done({ what: 'won' }, 'ولاو زبائن')}>ولاو زبائن</Row>}
      {phone && <Row icon={PhoneMissed} onClick={onMissed}>ما ردوش</Row>}
      <Row icon={Ban} tone="bg-red-50 border-red-200 text-red-700" onClick={() => done({ what: 'no' }, 'قالو لا')}>قالو لا</Row>
    </div>
  );
}

// "Not now" and "not at all", for any clinic on the way. Both can be taken back.
export function PutOff({ onDone, className = '' }) {
  const [open, setOpen] = useState(''), t = today(), d = n => addDays(t, n);
  const done = (m, label) => { setOpen(''); onDone([m], label); };
  const btn = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border bg-white px-3 text-sm font-bold';
  return (
    <div className={'flex gap-2 ' + className}>
      <button type="button" onClick={() => setOpen('off')} className={`${btn} border-amber-200 text-amber-800`}><Clock className="size-4" />ذكرني من بعد</button>
      <button type="button" onClick={() => setOpen('del')} className={`${btn} border-red-200 text-red-700`}><Trash2 className="size-4" />احذفها</button>
      <Sheet open={open === 'off'} onClose={() => setOpen('')} title="وقتاش نذكرك بيها؟">
        <p className="mb-3 text-sm text-muted">تغيب من القوائم وترجع وحدها في هذاك النهار. وإذا كتبولك قبل، ترجع في الحين</p>
        <WhenForm days={[[d(1), 'غدوة'], [d(3), 'بعد 3 أيام'], [d(7), 'بعد سيمانة'], [d(14), 'بعد زوج سيمانات'], [d(30), 'بعد شهر']]} start={d(7)} saveLabel="ذكرني" onSave={x => done({ what: 'snooze', next: x }, `نذكرك ${when(x)}`)} />
      </Sheet>
      <Sheet open={open === 'del'} onClose={() => setOpen('')} title="تحذفها من القوائم؟">
        <p className="mb-3 text-muted">ما تزيدش تبان في الإرسال ولا في المتابعة. ملفها يبقى في «العيادات» إذا احتجتو</p>
        <div className="flex gap-2"><Button variant="danger" className="flex-1" onClick={() => done({ what: 'reject' }, 'حذفناها')}>إيه، احذفها</Button><Button variant="ghost" className="flex-1" onClick={() => setOpen('')}>لا، خليها</Button></div>
      </Sheet>
    </div>
  );
}
