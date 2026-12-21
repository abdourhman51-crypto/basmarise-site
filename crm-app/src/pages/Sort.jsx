import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Undo2, Check, X, SkipForward, Facebook, Instagram, Globe, MapPin, MessageCircle, Sparkles, Loader2, PartyPopper } from 'lucide-react';
import { Button, Card, Badge, Empty, useToast } from '../ui.jsx';
import { useStore } from '../store.jsx';
import { ai } from '../api.js';
import { parseAI, parseJSON, igProfile, waNum, num, adsState, restoreRow, gapOf } from '../lib.js';
import { AdsBadge, AdText, CheckAdsButton } from '../ads.jsx';

const url = u => u ? (/^https?:/i.test(u) ? u : 'https://' + u) : '';
const mapsUrl = l => l.maps ? url(l.maps) : '';
const Row = ({ k, v, hint }) => v ? <div className="flex gap-2 text-sm"><span className="w-24 shrink-0 text-muted">{k}</span><span className="flex-1 font-semibold">{v}{hint && <span className="block text-xs font-normal text-muted">{hint}</span>}</span></div> : null;
const IconLink = ({ href, label, icon: Icon }) => href
  ? <a href={href} target="_blank" rel="noreferrer" aria-label={label} title={label} className="grid size-11 place-items-center rounded-xl border border-navy/10 bg-white text-navy hover:bg-sand"><Icon className="size-5" /></a>
  : null;

export default function Sort() {
  const nav = useNavigate(), toast = useToast();
  const { sortList, leads, updateLead, setAiPending, loading } = useStore();
  const [skipped, setSkipped] = useState([]);
  const [done, setDone] = useState(0);
  const [busy, setBusy] = useState(false);
  const [hist, setHist] = useState([]); // [{ id, before, what }]
  const [front, setFront] = useState(null);

  const queue = useMemo(() => {
    const byScore = [...sortList].sort((a, b) => num(b.score) - num(a.score) || String(b.created || '').localeCompare(String(a.created || '')));
    const q = [...byScore.filter(l => !skipped.includes(l.id)), ...skipped.map(id => byScore.find(l => l.id === id)).filter(Boolean)];
    const f = q.find(l => l.id === front);
    return f ? [f, ...q.filter(l => l !== f)] : q;
  }, [sortList, skipped, front]);
  const lead = queue[0], total = done + queue.length;

  const undo = async () => {
    const h = hist[hist.length - 1];
    if (!h || busy) return;
    setBusy(true);
    try {
      const cur = leads.find(x => x.id === h.id) || h.before;
      await updateLead(restoreRow(h.before, cur));
      setHist(x => x.slice(0, -1)); setDone(d => Math.max(0, d - 1)); setFront(h.id); setSkipped(x => x.filter(i => i !== h.id));
      toast('رجّعناها');
    } catch (e) { toast(e.message || 'صار خطأ', 'error'); }
    finally { setBusy(false); }
  };

  if (loading) return null;
  if (!lead) return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">فرز</h1>
      <Card><Empty icon={PartyPopper} title={done ? 'كمّلت الفرز' : 'ما كاين والو للفرز'} hint={done ? 'الرسائل جاهزة، ابدا الإرسال.' : 'جيب عيادات جداد باش يبانو هنا.'}>
        <div className="mt-3 flex flex-col gap-2">
          <Button variant="brand" size="lg" onClick={() => nav('/focus/send')}>ابدا الإرسال</Button>
          {!done && <Button variant="ghost" onClick={() => nav('/find')}>جيب عيادات</Button>}
        </div>
      </Empty></Card>
    </div>
  );

  const doc = parseAI(lead), ready = !!doc?.result?.drafts;
  const audit = parseJSON(lead.audit) || {};
  const score = num(lead.score), tone = score >= 75 ? 'green' : score >= 55 ? 'amber' : 'gray';
  const hasWA = !!waNum(lead.whatsapp || lead.phone);
  const decide = async patch => {
    setBusy(true);
    try { await updateLead({ ...lead, ...patch }); setHist(x => [...x, { id: lead.id, before: lead, what: patch.stage ? 'مش مناسبة' : 'مناسبة' }]); setFront(null); setDone(d => d + 1); setSkipped(s => s.filter(x => x !== lead.id)); }
    catch (e) { toast(e.message || 'صار خطأ', 'error'); }
    finally { setBusy(false); }
  };
  const approve = () => decide({ q1: '1', q2: '1', q3: '1' });
  const reject = () => decide({ stage: 'ما زبط', notes: [lead.notes, 'فرز: مش مناسبة'].filter(Boolean).join('\n') });
  const adSt = adsState(lead), last = hist[hist.length - 1];
  const skip = () => queue.length > 1 && setSkipped(s => [...s.filter(x => x !== lead.id), lead.id]);
  const write = async () => {
    try { await ai(lead.id, 'analyze'); setAiPending(lead.id); } catch (e) { toast(e.message || 'صار خطأ', 'error'); }
  };

  return (
    <div className="space-y-4 pb-40 md:pb-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">فرز</h1>
        <div className="flex items-center gap-2">
          {hist.length > 0 && <button onClick={undo} disabled={busy} className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-navy/10 bg-white px-3 text-sm font-bold text-navy hover:bg-sand"><Undo2 className="size-4" />تراجع</button>}
          <Badge tone="teal" className="!text-sm">{done + 1} من {total}</Badge>
        </div>
      </div>
      {last && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-navy px-4 py-2 text-sm font-bold text-white">
          <span className="truncate">{last.what === 'مناسبة' ? '✓' : '✗'} {last.before.business}: {last.what}</span>
          <button onClick={undo} disabled={busy} className="min-h-11 shrink-0 px-2 text-teal underline">تراجع</button>
        </div>
      )}

      <Card className="space-y-4">
        {adSt === 'no' && <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-base font-extrabold text-red-700">ما تديرش إعلانات الآن، ما تصلحش</div>}
        <div className="flex flex-wrap items-center gap-2"><AdsBadge lead={lead} />{adSt !== 'yes' && <CheckAdsButton lead={lead} label={adSt === 'unknown' ? 'افحص الإعلانات' : 'عاود افحص'} className="!min-h-9 !px-3 !text-sm" />}</div>
        <AdText lead={lead} />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xl font-extrabold leading-snug">{lead.business}</div>
            <div className="text-sm text-muted">{[lead.city, lead.district].filter(Boolean).join(' · ')}</div>
          </div>
          {lead.score && <Badge tone={tone} className="!px-3 !py-1.5 !text-base">{score}</Badge>}
        </div>

        {gapOf(lead) && <div className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{gapOf(lead)}</div>}

        <div className="space-y-1.5">
          <Row k="الموقع" v={audit.site} />
          <Row k="الإعلانات" v={audit.ads} />
          <Row k="العرض" v={audit.offer} />
          <Row k="الحجم" v={audit.size} />
          <Row k="ليش مناسبة" v={audit.why} />
          <Row k="التقدير" v={audit.est} hint="تقدير داخلي، ما يتقالش للعيادة" />
          <Row k="آخر نشاط" v={lead.lastActive} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <IconLink href={url(lead.facebook)} label="فيسبوك" icon={Facebook} />
          <IconLink href={igProfile(lead.instagram)} label="إنستغرام" icon={Instagram} />
          <IconLink href={url(lead.website)} label="الموقع" icon={Globe} />
          <IconLink href={mapsUrl(lead)} label="الخريطة" icon={MapPin} />
          <span className={`ms-auto flex items-center gap-1 text-sm font-bold ${hasWA ? 'text-emerald-700' : 'text-muted'}`}><MessageCircle className="size-4" />واتساب {hasWA ? '✓' : '✗'}</span>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-sand p-3 text-sm font-bold">
          {ready ? <span className="text-emerald-700">الرسالة جاهزة ✓</span>
            : lead.aiPending ? <span className="flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" />الذكاء الاصطناعي يكتب...</span>
            : <Button variant="ghost" className="w-full" onClick={write}><Sparkles className="size-5" />اكتبلي الرسالة</Button>}
        </div>
      </Card>

      <div className="pb-safe fixed inset-x-0 bottom-16 z-30 border-t border-navy/10 bg-white/95 p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-5xl flex-col gap-2">
          <div className="grid grid-cols-2 gap-3">
            <Button variant="danger" size="lg" disabled={busy} onClick={reject} className={`whitespace-nowrap ${adSt === 'no' ? 'ring-4 ring-red-400 !bg-red-600 !text-white' : ''}`}><X className="size-6" />مش مناسبة</Button>
            <Button variant="brand" size="lg" disabled={busy} onClick={approve}><Check className="size-6" />مناسبة</Button>
          </div>
          {queue.length > 1 && <button onClick={skip} className="mx-auto flex min-h-11 items-center gap-1 px-4 text-sm font-bold text-muted"><SkipForward className="size-4" />بعدين</button>}
        </div>
      </div>
    </div>
  );
}
