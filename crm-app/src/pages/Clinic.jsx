import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Instagram, Facebook, Globe, Phone, Pencil, Trash2, Sparkles, Copy, ChevronDown, ChevronUp, Footprints, Target, MessageSquareText, History, Info, Megaphone, ExternalLink, RotateCcw } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Badge, Button, Card, Empty, Field, Input, Select, Sheet, Spinner, Textarea, useToast } from '../ui.jsx';
import { ai, del, research } from '../api.js';
import { LEAD_STAGES, STAGE_LABEL, stageLabel, today, num, waHref, igProfile, parseAI, parseJSON, buildMessage, buildFollowup, hasDrafts, CHANNELS, adsLibUrl, researchStale, gapOf, adsFresh } from '../lib.js';
import { ResearchFacts } from '../research.jsx';
import { AdsBadge, AdText, CheckAdsButton } from '../ads.jsx';

const FIELDS = [
  ['business', 'اسم العيادة'], ['owner', 'اسم الدكتور / صاحب العيادة'], ['market', 'السوق', 'select', ['', 'الجزائر', 'الخليج']],
  ['city', 'المدينة'], ['district', 'الحي'], ['phone', 'الجوال', 'tel'], ['whatsapp', 'واتساب', 'tel'], ['email', 'الإيميل', 'email'],
  ['instagram', 'إنستغرام (بدون @)'], ['facebook', 'صفحة فيسبوك'], ['website', 'الموقع'],
  ['stage', 'المرحلة', 'stage'], ['next', 'المتابعة الجاية', 'date'], ['later', 'نرجع له بتاريخ', 'date'],
  ['line', 'السطر الشخصي'], ['line2', 'ملاحظة ثانية (للمتابعة)'], ['lineSrc', 'مصدر السطر'],
  ['channel', 'القناة', 'select', ['', ...CHANNELS]], ['version', 'نسخة الرسالة', 'select', ['', 'أ', 'ب', 'ج']],
  ['source', 'من وين جات', 'text'], ['gap', 'وين راهي تخسر حجوزات', 'area'], ['replyText', 'ردهم', 'area'], ['notes', 'ملاحظات', 'area'],
];
const TONE = { 'عميل محتمل': 'gray', 'تواصلنا': 'blue', 'رد علينا': 'violet', 'مكالمة محجوزة': 'amber', 'عرض مرسل': 'amber', 'عميل': 'green', 'ما زبط': 'red' };
const AUDIT = [['site', 'الموقع'], ['ads', 'الإعلانات'], ['offer', 'العرض'], ['size', 'الحجم'], ['why', 'ليش مناسبة']];
const d10 = s => String(s || '').slice(0, 10);
// The writer sometimes returns an object (main text + what to say if asked about clients / if it's a bad time): show it as plain lines.
const txt = v => {
  if (!v || typeof v !== 'object') return String(v ?? '');
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join('\n');
  const ks = Object.keys(v).filter(k => typeof v[k] === 'string' && v[k].trim());
  if (!ks.length) return JSON.stringify(v);
  const main = ks.find(k => /^(text|script|call|opening|main)$/i.test(k)) || ks[0];
  const lab = k => /client|experience|عملاء/i.test(k) ? 'إذا سقساك على العملاء: ' : /time|busy|later|وقت/i.test(k) ? 'إذا ما كانش الوقت مناسب: ' : '';
  return [v[main], ...ks.filter(k => k !== main).map(k => lab(k) + v[k])].join('\n');
};

function nextStep(l, aiDoc) {
  const t = today();
  switch (l.stage) {
    case 'عميل محتمل':
      if (hasDrafts(l) && !adsFresh(l)) return { text: 'الرسالة جاهزة، بصح لازم نتأكدو بلي عندها إعلان شغال قبل ما تبان في الإرسال. اضغط «افحص الإعلانات».' };
      return hasDrafts(l) ? { text: 'ابعث الرسالة الأولى، جاهزة.', btn: 'ابعثها الآن', to: '/focus/send' }
        : { text: l.aiPending ? 'نجهّز لك الرسائل، تاخذ دقائق.' : 'ما فيه رسالة جاهزة، اطلب كتابتها.', analyze: !l.aiPending };
    case 'تواصلنا': {
      const n = Math.min(num(l.fu) + 1, 3);
      return { text: `المتابعة رقم ${n} ${l.next ? (l.next <= t ? 'وقتها الآن' : 'نهار ' + l.next) : ''}`.trim(), btn: l.next && l.next <= t ? 'تابع الآن' : '', to: '/focus/follow' };
    }
    case 'رد علينا': return { text: 'جاوب على الرد.', btn: 'جاوب', to: '/focus/reply' };
    case 'مكالمة محجوزة': return { text: l.next ? 'عندك موعد نهار ' + l.next : 'عندك موعد مكالمة، جهّز نفسك.' };
    case 'عرض مرسل': return { text: l.next ? 'اسأل عن العرض نهار ' + l.next : 'اسأل عن العرض وتابع معهم.' };
    case 'عميل': return { text: 'زبون عندنا، خلّيه مرتاح.' };
    default: return { text: l.later || l.next ? 'نرجع له نهار ' + (l.later || l.next) : 'ما زبطت، نقدر نجرّبها بعد شهور.' };
  }
}

function timeline(l) {
  const ev = [];
  if (l.created) ev.push({ d: d10(l.created), t: 'أضفنا العيادة' + (l.source ? ' (' + l.source + ')' : '') });
  if (l.sent) ev.push({ d: d10(l.sent), t: ['بعثنا الرسالة الأولى', l.version && 'نسخة ' + l.version, l.channel, l.line && 'السطر: ' + l.line].filter(Boolean).join(' · ') });
  if (num(l.fu) > 0 && l.lastTouch) ev.push({ d: d10(l.lastTouch), t: 'متابعة رقم ' + num(l.fu) });
  else if (l.lastTouch && l.lastTouch !== l.sent) ev.push({ d: d10(l.lastTouch), t: 'آخر تواصل' });
  if (l.replyAt || l.replyText) ev.push({ d: d10(l.replyAt), t: 'ردّوا علينا' + (l.replyText ? ': ' + l.replyText : '') });
  String(l.notes || '').split('\n').filter(x => x.trim()).forEach(n => {
    const m = n.match(/^(\d{4}-\d{2}-\d{2})\s*[:：-]?\s*(.*)$/);
    ev.push(m ? { d: m[1], t: m[2] || 'ملاحظة' } : { d: '', t: n });
  });
  return ev.map((e, i) => ({ ...e, i })).sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.i - a.i);
}

const Section = ({ icon: Icon, title, right, children }) => (
  <Card>
    <div className="mb-3 flex items-center gap-2"><Icon className="size-5 text-brand" /><h2 className="flex-1 text-lg font-extrabold">{title}</h2>{right}</div>
    {children}
  </Card>
);

export default function Clinic() {
  const { id } = useParams(), nav = useNavigate(), toast = useToast();
  const { leads, loading, updateLead, refresh, settings, setAiPending } = useStore();
  const l = leads.find(x => x.id === id);
  const [edit, setEdit] = useState(false), [confirm, setConfirm] = useState(false), [showCall, setShowCall] = useState(false), [busy, setBusy] = useState(false);
  const aiDoc = useMemo(() => parseAI(l), [l]);
  const audit = useMemo(() => parseJSON(l?.audit), [l]);
  const events = useMemo(() => (l ? timeline(l) : []), [l]);

  if (loading && !l) return <div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div>;
  if (!l) return <Empty title="ما لقينا هذي العيادة" hint="يمكن انحذفت."><Link to="/clinics" className="font-bold text-brand">رجوع للعيادات</Link></Empty>;

  const res = aiDoc?.result || {};
  const step = nextStep(l);
  const me = settings?.name;
  const wa = waHref(l, '');
  const igUser = String(l.instagram || '').replace(/^@/, '');
  const fb = l.facebook ? (/^https?:/.test(l.facebook) ? l.facebook : 'https://facebook.com/' + l.facebook) : '';
  const site = l.website ? (/^https?:/.test(l.website) ? l.website : 'https://' + l.website) : '';
  const actions = [
    [wa, 'واتساب', MessageCircle, 'bg-emerald-50 text-emerald-700'], [igUser && igProfile(igUser), 'إنستغرام', Instagram, 'bg-violet/10 text-violet'],
    [fb, 'فيسبوك', Facebook, 'bg-blue/10 text-blue'], [site, 'الموقع', Globe, 'bg-sand text-navy'], [l.phone && 'tel:' + l.phone, 'اتصال', Phone, 'bg-teal/15 text-brand'],
  ].filter(a => a[0]);

  const setStage = async st => { try { await updateLead({ id: l.id, stage: st }); toast('المرحلة: ' + stageLabel(st)); } catch (e) { toast(e.message, 'error'); } };
  const revive = async () => { try { await updateLead({ id: l.id, stage: 'عميل محتمل', q1: '', q2: '', q3: '' }); toast('رجعت للفرز'); } catch (e) { toast(e.message, 'error'); } };
  const rewrite = async () => {
    setBusy(true);
    try {
      // No fresh Google research yet: research first, the server writes the messages right after (one click, no wasted credit).
      if (researchStale(l)) { await research([l.id], { write: true }); setAiPending(l.id, 'ai', 12); toast('نبحث عليها في جوجل، ومن بعد نكتب الرسائل (دقائق)'); }
      else { await ai(l.id, 'analyze'); setAiPending(l.id); toast('جاري الكتابة، ننتظر دقائق'); }
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('تم النسخ'); } catch { toast('ما قدرنا ننسخ', 'error'); } };
  const remove = async () => { try { await del('leads', l.id); await refresh(); toast('انحذفت'); nav('/clinics'); } catch (e) { toast(e.message, 'error'); } };

  const lines = res.lines || [], drafts = res.drafts || {}, fus = res.followups || [];
  const callTxt = txt(res.call);

  return (
    <div className="space-y-4">
      <Link to="/clinics" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-muted"><ArrowRight className="size-4" />العيادات</Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold [overflow-wrap:anywhere]">{l.business || 'بلا اسم'}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted [overflow-wrap:anywhere]">
              {l.owner && <span>{l.owner}</span>}{l.city && <span>{l.city}</span>}{l.market && <Badge>{l.market}</Badge>}
            </div>
          </div>
          <Select aria-label="المرحلة" value={l.stage || ''} onChange={e => setStage(e.target.value)} className="!w-auto font-bold">
            {LEAD_STAGES.map(s => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </Select>
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map(([href, t, I, c]) => (
              <a key={t} href={href} target={href.startsWith('tel:') ? undefined : '_blank'} rel="noopener noreferrer"
                className={'inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 font-bold ' + c}><I className="size-5" />{t}</a>
            ))}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-4 [overflow-wrap:anywhere] *:min-w-0 md:grid-cols-2 md:items-start">
        <div className="min-w-0 space-y-4">
          {l.stage === 'ما زبط' && (
            <Card className="flex flex-wrap items-center gap-3 border-red-200 bg-red-50">
              <span className="flex-1 font-bold text-red-700">هذي العيادة مشطوبة</span>
              <Button variant="brand" onClick={revive}><RotateCcw className="size-5" />رجّعها</Button>
            </Card>
          )}
          <Section icon={Megaphone} title="الإعلانات">
            <div className="space-y-3">
              <AdsBadge lead={l} />
              <AdText lead={l} />
              <div className="flex flex-wrap items-center gap-2">
                <a href={adsLibUrl(l)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-brand"><ExternalLink className="size-4" />شوف في مكتبة الإعلانات</a>
                <CheckAdsButton lead={l} label="عاود افحص" className="ms-auto" />
              </div>
            </div>
          </Section>
          <ResearchFacts lead={l} />
          <Section icon={Footprints} title="الخطوة الجاية">
            <p className="text-lg font-bold">{step.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {step.btn && <Button variant="brand" onClick={() => nav(step.to)}>{step.btn}</Button>}
              {step.analyze && <Button variant="brand" loading={busy} onClick={rewrite}><Sparkles className="size-5" />اكتب لي الرسائل</Button>}
            </div>
          </Section>

          <Section icon={Target} title="علاش مناسبة">
            <div className="space-y-2 text-base">
              {l.score && <div className="flex items-center gap-2"><Badge tone="teal">{l.score} من 100</Badge><span className="text-sm text-muted">درجة المناسبة</span></div>}
              {gapOf(l) && <p><b>وين تخسر حجوزات:</b> {gapOf(l)}</p>}
              {audit && AUDIT.filter(([k]) => audit[k]).map(([k, t]) => <p key={k}><b>{t}:</b> {txt(audit[k])}</p>)}
              {audit?.est && <p className="rounded-xl bg-sand p-2 text-sm"><b>تقدير داخلي:</b> {txt(audit.est)}</p>}
              {l.lastActive && <p><b>آخر نشاط:</b> {l.lastActive}</p>}
              {!l.score && !gapOf(l) && !audit && !l.lastActive && <p className="text-muted">ما فيه معلومات للحين.</p>}
            </div>
          </Section>

          <Section icon={MessageSquareText} title="الرسائل" right={<Button variant="ghost" loading={busy || !!l.aiPending} onClick={rewrite} className="!min-h-11 !px-3 text-sm"><Sparkles className="size-4" />عاود اكتب</Button>}>
            {l.aiPending && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">جاري الكتابة، تظهر خلال دقائق.</p>}
            {!aiDoc ? <p className="text-muted">ما فيه رسائل مكتوبة للحين.</p> : (
              <div className="space-y-4">
                {lines.length > 0 && <div><h3 className="mb-1 font-bold">سطور شخصية</h3>
                  <ul className="space-y-2">{lines.map((x, i) => <li key={i} className="rounded-xl bg-sand p-3 text-sm"><div className="text-base">{x.line}</div>{x.source && <div className="mt-1 text-muted">المصدر: {x.source}</div>}</li>)}</ul></div>}
                {['أ', 'ب', 'ج'].filter(v => drafts[v]).map(v => {
                  const m = buildMessage(l, { version: v, line: l.line || lines[0]?.line, name: me });
                  return <div key={v}><div className="mb-1 flex items-center justify-between"><h3 className="font-bold">رسالة {v}</h3>
                    <button onClick={() => copy(m)} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-bold text-brand"><Copy className="size-4" />نسخ</button></div>
                    <p className="whitespace-pre-wrap rounded-xl border border-navy/10 p-3 text-base leading-relaxed">{m}</p></div>;
                })}
                {fus.length > 0 && <div><h3 className="mb-1 font-bold">المتابعات</h3>
                  <ol className="space-y-2">{fus.map((_, i) => <li key={i} className="whitespace-pre-wrap rounded-xl border border-navy/10 p-3 leading-relaxed"><b>{i + 1}.</b> {buildFollowup(l, i, { name: me, line2: l.line2 || res.line2?.[0]?.line })}</li>)}</ol></div>}
                {callTxt && <div>
                  <button onClick={() => setShowCall(s => !s)} className="flex min-h-11 w-full items-center justify-between font-bold">كلام المكالمة{showCall ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}</button>
                  {showCall && <p className="whitespace-pre-wrap rounded-xl bg-sand p-3 leading-relaxed">{callTxt}</p>}</div>}
              </div>
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-4">
          <Section icon={History} title="السجل">
            {events.length ? <ol className="space-y-3 border-s-2 border-navy/10 ps-4">
              {events.map((e, i) => <li key={i} className="relative"><span className="absolute -start-[calc(1.3125rem+1px)] top-1.5 size-2.5 rounded-full bg-teal" />
                <div className="text-xs text-muted">{e.d || 'ملاحظة'}</div><div className="text-base">{e.t}</div></li>)}
            </ol> : <p className="text-muted">ما فيه سجل للحين.</p>}
          </Section>

          <Section icon={Info} title="المعلومات" right={<Button variant="ghost" onClick={() => setEdit(true)} className="!min-h-11 !px-3 text-sm"><Pencil className="size-4" />تعديل</Button>}>
            <dl className="space-y-2 text-base">
              {FIELDS.filter(([k]) => l[k]).map(([k, t, ty]) => <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-muted">{t}</dt><dd className="min-w-0 flex-1 whitespace-pre-wrap break-words">{k === 'stage' ? stageLabel(l[k]) : l[k]}</dd></div>)}
            </dl>
          </Section>

          <Card className="border-red-100">
            {!confirm ? <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}><Trash2 className="size-5" />احذف العيادة</Button> : (
              <div className="space-y-3"><p className="font-bold text-red-700">متأكد؟ الحذف نهائي.</p>
                <div className="flex gap-2"><Button variant="danger" className="flex-1" onClick={remove}>أيوه، احذف</Button><Button variant="ghost" className="flex-1" onClick={() => setConfirm(false)}>تراجع</Button></div></div>
            )}
          </Card>
        </div>
      </div>

      <EditSheet key={l.id + (edit ? 1 : 0)} open={edit} lead={l} onClose={() => setEdit(false)}
        onSave={async f => { try { await updateLead({ id: l.id, ...f }); toast('تم الحفظ'); setEdit(false); } catch (e) { toast(e.message, 'error'); } }} />
    </div>
  );
}

function EditSheet({ open, lead, onClose, onSave }) {
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, lead[k] || ''])));
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  return (
    <Sheet open={open} onClose={onClose} title="تعديل المعلومات">
      <form onSubmit={e => { e.preventDefault(); onSave(f); }} className="space-y-4">
        {FIELDS.map(([k, t, ty, opts]) => (
          <Field key={k} label={t}>
            {ty === 'area' ? <Textarea rows={3} value={f[k]} onChange={set(k)} />
              : ty === 'stage' ? <Select value={f[k]} onChange={set(k)}>{LEAD_STAGES.map(s => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</Select>
              : ty === 'select' ? <Select value={f[k]} onChange={set(k)}>{opts.map(o => <option key={o} value={o}>{o || '—'}</option>)}</Select>
              : <Input type={ty === 'date' ? 'date' : ty === 'tel' ? 'tel' : ty === 'email' ? 'email' : 'text'} dir={['tel', 'email'].includes(ty) || k === 'instagram' ? 'ltr' : undefined} value={f[k]} onChange={set(k)} />}
          </Field>
        ))}
        <Button type="submit" variant="brand" className="w-full">حفظ</Button>
      </form>
    </Sheet>
  );
}
