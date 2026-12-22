// A quick look at the clinics the search brought. Optional: they are in the sending list without it, this is for throwing out the wrong ones fast.
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Undo2, Check, X, SkipForward, ExternalLink, PartyPopper } from 'lucide-react';
import { Button, Card, Badge, Empty, Spinner, useToast } from '../ui.jsx';
import { useStore } from '../store.jsx';
import { adsState, buildMessage, contactsOf, gapOf, igProfile, num, parseJSON, plain } from '../lib.js';
import { waysOf } from '../flow.js';
import { LOOK } from '../channels.jsx';
import { AdsBadge, AdText, CheckAdsButton } from '../ads.jsx';

const Row = ({ k, v }) => v ? <div className="flex gap-3 text-sm"><span className="w-20 shrink-0 text-muted">{k}</span><span className="min-w-0 flex-1 font-bold">{plain(v)}</span></div> : null;

export default function Sort() {
  const nav = useNavigate(), toast = useToast(), { sortList, updateLead, mark, undo, loading, settings } = useStore();
  const [skipped, setSkipped] = useState([]), [done, setDone] = useState(0), [hist, setHist] = useState([]), [front, setFront] = useState('');
  const queue = useMemo(() => {
    const place = l => (l.id === front ? -1 : skipped.indexOf(l.id) + 1);
    return [...sortList].sort((a, b) => place(a) - place(b) || num(b.score) - num(a.score) || String(b.created || '').localeCompare(String(a.created || '')));
  }, [sortList, skipped, front]);
  const l = queue[0], last = hist[hist.length - 1];

  if (loading) return <div className="grid place-items-center py-20 text-brand"><Spinner className="size-8" /></div>;
  const back = () => {
    if (last.token) undo(last.token); else updateLead({ id: last.id, q1: '', q2: '', q3: '' }).catch(e => toast(e.message, 'error'));
    setHist(h => h.slice(0, -1)); setDone(d => Math.max(0, d - 1)); setFront(last.id); setSkipped(s => s.filter(x => x !== last.id));
  };
  const decide = ok => {
    const token = ok ? null : mark(l.id, { what: 'reject' });
    if (ok) updateLead({ id: l.id, q1: '1', q2: '1', q3: '1' }).catch(e => toast(e.message, 'error'));
    setHist(h => [...h, { id: l.id, name: l.business, ok, token }]); setDone(d => d + 1); setFront(''); setSkipped(s => s.filter(x => x !== l.id)); window.scrollTo(0, 0);
  };
  const bar = last && (
    <div className="flex items-center gap-2 rounded-2xl bg-navy ps-4 pe-1 text-sm font-bold text-white"><span className="min-w-0 flex-1 truncate">{last.ok ? '✓' : '✗'} {last.name}: {last.ok ? 'مناسبة' : 'مش مناسبة'}</span><button type="button" onClick={back} className="inline-flex min-h-11 shrink-0 items-center gap-1 px-3 text-teal"><Undo2 className="size-4" />تراجع</button></div>
  );
  if (!l) return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold">فرز</h1>{bar}
      <Card><Empty icon={PartyPopper} title={done ? 'كملت الفرز' : 'ما كان والو للفرز'} hint={done ? 'العيادات المناسبة راهي في قائمة الإرسال' : 'العيادات الجداد يبانو هنا كي يكمل البحث'}>
        <div className="mt-3 flex flex-col gap-2"><Button size="lg" onClick={() => nav('/focus/go')}>ابدا الإرسال</Button>{!done && <Button variant="ghost" onClick={() => nav('/find')}>جيب عيادات</Button>}</div>
      </Empty></Card>
    </div>
  );

  const audit = parseJSON(l.audit) || {}, score = num(l.score), ads = adsState(l), ways = waysOf(l).filter(w => !w.dead && !['fb', 'map'].includes(w.k)), msg = buildMessage(l, { name: settings.name }), c = contactsOf(l);
  const look = [['فيسبوك', c.fb], ['إنستغرام', igProfile(l.instagram)], ['الموقع', c.web], ['الخريطة', c.map]].filter(x => x[1]);
  return (
    <div className="mx-auto max-w-2xl space-y-3 pb-32 md:pb-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-extrabold">فرز</h1><Badge tone="teal" className="!text-sm">{done + 1} من {done + queue.length}</Badge></div>
      <p className="text-sm text-muted">اختياري: العيادات راهي في قائمة الإرسال بلا فرز، هنا غير تنحي اللي ما تصلحش</p>
      {bar}
      <Card className="space-y-4 [overflow-wrap:anywhere]">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1"><h2 className="text-xl font-extrabold leading-snug"><Link to={'/clinic/' + l.id}>{l.business}</Link></h2><div className="text-sm text-muted">{[l.city, l.district].filter(Boolean).join(' · ')}</div></div>
          {score > 0 && <Badge tone={score >= 75 ? 'green' : score >= 55 ? 'amber' : 'gray'} className="!px-3 !py-1.5 !text-base">{score}</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2"><AdsBadge lead={l} />{ads !== 'yes' && <CheckAdsButton lead={l} label={ads === 'unknown' ? 'افحص الإعلانات' : 'عاود افحص'} className="!px-3 !text-sm" />}</div>
        {ads === 'no' && <p className="rounded-xl bg-red-50 p-3 font-bold text-red-700">ما عندها حتى إعلان دروك، ما تصلحش</p>}
        <AdText lead={l} />
        {gapOf(l) && <p className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">{gapOf(l)}</p>}
        <div className="space-y-1.5"><Row k="الموقع" v={audit.site} /><Row k="الإعلانات" v={audit.ads} /><Row k="العرض" v={audit.offer} /><Row k="الحجم" v={audit.size} /><Row k="علاش مناسبة" v={audit.why} /><Row k="آخر نشاط" v={l.lastActive} /></div>
        <div><div className="mb-1.5 text-sm font-bold text-muted">{ways.length ? 'نقدرو نوصلولها من' : 'ما نعرفوش كيفاش نوصلولها'}</div>
          <div className="flex flex-wrap gap-1.5">{ways.map(w => { const I = LOOK[w.k].icon; return <span key={w.k} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${LOOK[w.k].soft}`}><I className="size-4" />{w.label}</span>; })}</div></div>
        {look.length > 0 && <div className="flex flex-wrap gap-2">{look.map(([t, href]) => <a key={t} href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-navy/10 px-3 text-sm font-bold">{t}<ExternalLink className="size-3.5 text-muted" /></a>)}</div>}
        {msg && <div><div className="mb-1 text-sm font-bold text-muted">الرسالة اللي تروحلها</div><p className="whitespace-pre-wrap rounded-xl bg-sand p-3 leading-relaxed">{msg}</p></div>}
      </Card>
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-navy/10 bg-white/95 px-4 py-2 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto grid max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Button variant="danger" size="lg" onClick={() => decide(false)} className="!px-2 whitespace-nowrap"><X className="size-5" />مش مناسبة</Button>
          <button type="button" disabled={queue.length < 2} onClick={() => { setFront(''); setSkipped(s => [...s.filter(x => x !== l.id), l.id]); }} aria-label="خليها من بعد" className="grid size-12 place-items-center rounded-2xl text-muted hover:bg-sand disabled:opacity-40"><SkipForward className="size-5" /></button>
          <Button variant="brand" size="lg" onClick={() => decide(true)} className="!px-2 whitespace-nowrap"><Check className="size-5" />مناسبة</Button>
        </div>
      </div>
    </div>
  );
}
