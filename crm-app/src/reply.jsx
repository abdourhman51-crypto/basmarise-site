// "Somebody answered me": for the channels nobody watches for us (Messenger, email, texts). Two presses and the answer is ready.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, MessageCircle } from './icons.jsx';
import { useStore } from './store.jsx';
import { CH, chOf, norm, NEW, stageLabel } from './lib.js';
import { waysOf } from './flow.js';
import { Button, Chip, Field, Input, Sheet, Textarea } from './ui.jsx';

const digits = v => String(v || '').replace(/\D/g, '');
export function findClinics(leads, q) {
  const s = norm(q), d = digits(q).replace(/^(00)?(213|962|966|971|965|974|973|968)?0?/, '');
  const known = leads.filter(l => (l.stage || NEW) !== NEW), pool = s || d ? leads : known;
  return pool.filter(l => (!s && !d) || (s && norm(`${l.business} ${l.owner || ''} ${l.city || ''} ${l.instagram || ''}`).includes(s)) || (d.length >= 4 && [l.phone, l.whatsapp].some(p => digits(p).includes(d))))
    .sort((a, b) => ((b.stage || NEW) !== NEW) - ((a.stage || NEW) !== NEW) || String(b.lastTouch || '').localeCompare(String(a.lastTouch || ''))).slice(0, 8);
}

export default function ReplySheet({ open, onClose, lead }) {
  const { leads, mark } = useStore(), nav = useNavigate();
  const [q, setQ] = useState(''), [picked, setPicked] = useState(''), [text, setText] = useState(''), [ch, setCh] = useState('');
  const l = lead || leads.find(x => x.id === picked), found = useMemo(() => (open && !l ? findClinics(leads, q) : []), [open, l, leads, q]);
  const ways = l ? waysOf(l).filter(w => w.msg || w.k === 'tel') : [], on = ch || chOf(l?.channel) || ways[0]?.k || 'wa';
  const close = () => { setPicked(''); setText(''); setQ(''); setCh(''); onClose(); };
  const done = () => { mark(l.id, { what: 'replied', ch: on, text: text.trim() }); const id = l.id; close(); nav('/focus/reply/' + id); };
  return (
    <Sheet open={open} onClose={close} title={l ? l.business : 'شكون رد عليك؟'}>
      {!l ? (
        <div className="space-y-3">
          <div className="relative"><Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="اسم العيادة ولا رقمها" aria-label="حوس على العيادة" className="ps-12" /></div>
          <ul className="space-y-2">{found.map(x => (
            <li key={x.id}><button type="button" onClick={() => setPicked(x.id)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-4 text-start shadow-soft">
              <span className="min-w-0 flex-1"><b className="block truncate">{x.business}</b><span className="text-sm text-muted">{[x.city, stageLabel(x.stage)].filter(Boolean).join(' · ')}</span></span><ChevronLeft className="size-5 text-muted" /></button></li>
          ))}</ul>
          {!found.length && <p className="py-6 text-center text-muted">{q ? 'ما لقيناش هاذ العيادة' : 'مازال ما بعثت لحتى عيادة'}</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="واش كتبولك" hint="الصق كلامهم كيما هو. وتقدر تعلم على الهدرة كامل في واتساب وتنسخها هنا"><Textarea rows={4} value={text} onChange={e => setText(e.target.value)} /></Field>
          <div><div className="mb-1.5 text-sm font-bold">وين ردو</div><div className="flex flex-wrap gap-2">{(ways.length ? ways : [{ k: 'wa', label: CH.wa.label }]).map(w => <Chip key={w.k} selected={on === w.k} onClick={() => setCh(w.k)}>{w.label}</Chip>)}</div></div>
          <Button size="lg" className="w-full" onClick={done}><MessageCircle className="size-5" />شوفلي واش نجاوب</Button>
        </div>
      )}
    </Sheet>
  );
}
