// Every way to a client, side by side: the messages the owner sends, the videos, the site, and the people they know.
// Counted from the clinics themselves (their source), so it works without the channels' numbers.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Check, ChevronLeft, Clapperboard, Copy, Handshake, Plus, Send } from 'lucide-react';
import { CALL, cnt, gotReply, OFFER, repliesWaiting, WON } from './lib.js';
import { Button, Card, Sheet, useToast } from './ui.jsx';
import AddSheet from './add.jsx';

export const KNOWN = 'معرفة';
const wayOf = l => (l.source === 'فيديوهات إنستغرام' ? 'video' : l.from || String(l.source || '').split(' · ')[0] === 'الموقع' ? 'site' : l.source === KNOWN ? 'known' : 'out');
export const WAYS = { out: ['تبعثلهم أنت', Send], video: ['جاو من الفيديوهات', Clapperboard], site: ['حجزو من الموقع', CalendarCheck], known: ['ناس تعرفهم', Handshake] };
export function waysOfAll(leads) {
  const r = Object.fromEntries(Object.keys(WAYS).map(k => [k, { k, in: 0, talked: 0, calls: 0, won: 0, waiting: [] }]));
  for (const l of leads) { const w = r[wayOf(l)]; if (w.k === 'out' && !l.sent && !gotReply(l)) continue; w.in++; if (gotReply(l)) w.talked++; if ([CALL, OFFER, WON].includes(l.stage)) w.calls++; if (l.stage === WON) w.won++; }
  repliesWaiting(leads).forEach(l => r[wayOf(l)].waiting.push(l));
  return r;
}
export const waitLink = list => (list.length === 1 ? `/clinic/${list[0].id}` : '/focus/reply');

const ASK = 'السلام عليكم، راني بديت نخدم مع عيادات الأسنان: نعاونوهم باش ما يضيعش المريض اللي يراسلهم ويولي موعد. تعرف طبيب أسنان ولا واحد عندو عيادة تنصحني نهدر معاه؟';
export function KnownSheet({ open, onClose }) {
  const [done, setDone] = useState(false), [add, setAdd] = useState(false), toast = useToast();
  const copy = async () => { try { await navigator.clipboard.writeText(ASK); setDone(true); setTimeout(() => setDone(false), 1800); } catch { toast('ما تنسخش وحدو، انسخو بيدك', 'error'); } };
  return (
    <>
      <Sheet open={open && !add} onClose={onClose} title="ناس تعرفهم">
        <div className="space-y-4">
          <p className="leading-relaxed text-muted">اللي يعرفك يثق فيك أسرع من واحد ما يعرفكش. ما تبيعلو والو، سقسيه برك على طبيب يعرفو.</p>
          <p className="rounded-2xl bg-white p-4 text-lg leading-relaxed shadow-soft select-all">{ASK}</p>
          <Button variant="primary" size="lg" className="w-full" onClick={copy}>{done ? <Check className="size-5" /> : <Copy className="size-5" />}{done ? 'تنسخت' : 'انسخ الرسالة'}</Button>
          <Button variant="ghost" size="lg" className="w-full" onClick={() => setAdd(true)}><Plus className="size-5" />عطاوني عيادة، نسجلها</Button>
        </div>
      </Sheet>
      <AddSheet open={open && add} source={KNOWN} onClose={() => { setAdd(false); onClose(); }} />
    </>
  );
}

// On «اليوم», under the list of the day: the same rows every day, in the same place.
export default function Ways({ leads }) {
  const [known, setKnown] = useState(false), w = waysOfAll(leads), won = leads.some(l => l.stage === WON);
  const rows = [
    ['out', w.out.in ? `بعثت لـ ${cnt(w.out.in, 'clinic')}، ردو ${w.out.talked}` : 'ابدا بأول رسالة', '/focus/go'],
    ['video', w.video.in ? cnt(w.video.in, 'clinic') : 'صاحب عيادة يعلّق على فيديو، يدخل هنا وحدو', '/now?t=people'],
    ['site', w.site.in ? cnt(w.site.in, 'clinic') : 'كل حجز في الموقع يبان هنا وحدو', '/sources'],
    ['known', w.known.in ? cnt(w.known.in, 'clinic') : 'سقسيهم على طبيب، الرسالة واجدة', ''],
  ];
  const cls = 'flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start transition hover:bg-sand/60';
  return (
    <Card className="overflow-hidden !p-0">
      <h2 className="px-4 pt-4 pb-1 text-lg font-extrabold">{won ? 'كل الطرق للزبون الجاي' : 'كل الطرق للزبون الأول'}</h2>
      <div className="divide-y divide-navy/5">
        {rows.map(([k, hint, to]) => { const [name, I] = WAYS[k], wait = w[k].waiting; const inner = <>
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-sand text-brand"><I className={`size-5 ${k === 'out' ? '-scale-x-100' : ''}`} /></span>
          <span className="min-w-0 flex-1"><b className="block leading-tight">{name}</b><span className="text-sm text-muted">{hint}</span></span>
          {wait.length > 0 && <span className="shrink-0 rounded-full bg-violet/10 px-2.5 py-1 text-xs font-bold text-violet">{wait.length} تستنى ردك</span>}
          <ChevronLeft className="size-5 shrink-0 text-muted" /></>;
          return to ? <Link key={k} to={wait.length ? waitLink(wait) : to} className={cls}>{inner}</Link> : <button key={k} type="button" onClick={() => setKnown(true)} className={cls}>{inner}</button>; })}
      </div>
      <Link to="/agency" className="flex min-h-12 items-center justify-center gap-1 border-t border-navy/5 text-sm font-bold text-brand hover:bg-sand/60">شوف الوكالة كاملة<ChevronLeft className="size-4" /></Link>
      <KnownSheet open={known} onClose={() => setKnown(false)} />
    </Card>
  );
}
