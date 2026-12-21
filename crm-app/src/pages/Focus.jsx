import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { X, SkipForward, MessageCircle, Instagram, Copy, Check, Sparkles, ThumbsDown, Undo2, Pencil, PartyPopper, ArrowLeft, CalendarCheck, Clock, Ban } from 'lucide-react';
import { useStore } from '../store.jsx';
import { ai as askAI, save } from '../api.js';
import {
  buildMessage, buildFollowup, human, pickVersion, markSent, markFollow, bump, parseAI, parseReply, parseJSON, hasDrafts,
  waHref, igUrl, isDZ, today, addDays, num, FU_DAYS, restoreRow, gapOf,
} from '../lib.js';
import { AdsBadge, AdText } from '../ads.jsx';
import { Card, Badge, Chip, Button, ProgressBar, Textarea, Input, Spinner, useToast } from '../ui.jsx';

const MODES = {
  send: { title: 'إرسال رسائل', pick: s => s.due.ready, next: 'follow' },
  follow: { title: 'متابعات', pick: s => s.due.followups, next: 'reply' },
  reply: { title: 'ردود', pick: s => s.due.replies, next: 'send' },
};
const NEXT_TXT = { send: 'ابعث الرسائل الجاهزة', follow: 'ابدأ المتابعات', reply: 'رد على اللي ردّوا' };

/* ---------- helpers ---------- */
const copyText = async t => { try { await navigator.clipboard?.writeText(t); return true; } catch { return false; } };
const waOk = l => !!waHref(l, '') && (isDZ(l) || !!l.whatsapp);
const scoreTone = s => (s >= 80 ? 'green' : s >= 60 ? 'amber' : 'gray');

/* ---------- clinic summary card ---------- */
function ClinicCard({ lead, extra }) {
  const a = parseAI(lead)?.result;
  const audit = parseJSON(lead.audit) || {};
  const score = num(lead.score);
  const checks = a?.qualify ? [['نشيطة', a.qualify.active], ['صاحب القرار', a.qualify.decision], ['تدفع', a.qualify.pay]] : [];
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-tight">{lead.business}</h2>
          <div className="text-sm text-muted">{[lead.city, lead.market].filter(Boolean).join(' · ')}</div>
        </div>
        {score > 0 && <Badge tone={scoreTone(score)} className="shrink-0 text-sm">{score}%</Badge>}
      </div>
      {lead.business && <div className="flex flex-col gap-2"><div><AdsBadge lead={lead} /></div><AdText lead={lead} /></div>}
      {gapOf(lead) && (
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm">
          <span className="font-bold text-amber-700">وين راهي تخسر حجوزات: </span>{gapOf(lead)}
        </div>
      )}
      {(audit.size || audit.why) && (
        <div className="flex flex-col gap-0.5 text-sm text-muted">
          {audit.size && <div>الحجم: <b className="text-navy">{audit.size}</b></div>}
          {audit.why && <div>{audit.why}</div>}
        </div>
      )}
      {checks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {checks.map(([t, c]) => (
            <Badge key={t} tone={c?.ok ? 'green' : 'red'} className="gap-1" title={c?.why}>
              {c?.ok ? <Check className="size-3" /> : <X className="size-3" />}{t}
            </Badge>
          ))}
        </div>
      )}
      {extra}
    </Card>
  );
}

/* ---------- send area: channel buttons + confirm bar ---------- */
function SendArea({ lead, text, disabled, onConfirm, yesLabel = 'إيه، اللي بعدها' }) {
  const toast = useToast();
  const [tapped, setTapped] = useState(null); // channel used
  const [busy, setBusy] = useState(false);
  const wa = waOk(lead), ig = !!lead.instagram;
  const go = async kind => {
    if (kind === 'wa') { window.open(waHref(lead, text), '_blank', 'noopener'); setTapped('واتساب'); }
    else if (kind === 'ig') {
      const ok = await copyText(text);
      window.open(igUrl(lead.instagram), '_blank', 'noopener');
      toast(ok ? 'نسخنا الرسالة، الصقها في إنستغرام' : 'افتح إنستغرام والصق الرسالة');
      setTapped('إنستغرام (حسابي)');
    } else {
      const ok = await copyText(text);
      toast(ok ? 'تم النسخ' : 'ما قدرنا ننسخ، انسخ الرسالة بيدك', ok ? 'ok' : 'error');
      setTapped(lead.email ? 'إيميل' : 'واتساب');
    }
  };
  const yes = async () => {
    setBusy(true);
    try { await onConfirm(tapped); } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const base = 'min-h-14 flex-1 gap-2 text-base';
  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-navy/10 bg-white/95 px-4 pt-3 pb-3 shadow-[0_-8px_24px_rgba(0,0,0,.06)] backdrop-blur">
      <div className="mx-auto max-w-2xl">
        {tapped ? (
          <div className="flex flex-col gap-2">
            <div className="text-center text-lg font-extrabold">بعثتها؟</div>
            <div className="flex gap-2">
              <Button size="lg" variant="brand" className="flex-[2]" loading={busy} onClick={yes}><Check className="size-5" />{yesLabel}</Button>
              <Button size="lg" variant="ghost" className="flex-1" disabled={busy} onClick={() => setTapped(null)}>لا</Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            {wa && <Button variant="brand" className={base} disabled={disabled} onClick={() => go('wa')}><MessageCircle className="size-5" />واتساب</Button>}
            {ig && <Button variant={wa ? 'ghost' : 'brand'} className={base} disabled={disabled} onClick={() => go('ig')}><Instagram className="size-5" />إنستغرام</Button>}
            <Button variant="ghost" className={wa || ig ? 'min-h-14 gap-2 px-5' : base} disabled={disabled} onClick={() => go('copy')}><Copy className="size-5" />نسخ</Button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- message preview with "عدّل" ---------- */
function Preview({ text, onEdit }) {
  const [editing, setEditing] = useState(false);
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-muted">الرسالة</span>
        <button onClick={() => setEditing(e => !e)} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-bold text-brand">
          <Pencil className="size-4" />{editing ? 'خلاص' : 'عدّل'}
        </button>
      </div>
      {editing
        ? <Textarea rows={6} value={text} onChange={e => onEdit(e.target.value)} />
        : <p className="whitespace-pre-wrap text-base leading-relaxed">{text}</p>}
    </Card>
  );
}

function NameAsk() {
  const { saveSettings } = useStore();
  const toast = useToast();
  const [v, setV] = useState('');
  return (
    <Card className="flex flex-col gap-2 border-amber-200 bg-amber-50">
      <label className="text-sm font-bold">اسمك في الرسائل (مرة وحدة)</label>
      <div className="flex gap-2">
        <Input value={v} onChange={e => setV(e.target.value)} placeholder="مثلا: عبدالرحمن" />
        <Button variant="primary" disabled={!v.trim()} onClick={() => saveSettings({ name: v.trim() }).then(() => toast('تم الحفظ')).catch(e => toast(e.message, 'error'))}>حفظ</Button>
      </div>
    </Card>
  );
}

function LineChips({ items, value, onChange, label }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="text-sm font-bold text-muted">{label}</div>
      {items.map((x, i) => (
        <Chip key={i} selected={value === i} onClick={() => onChange(i)} className="flex flex-col items-stretch gap-0.5">
          <span>{x.line}{x.verified === false ? ' ⚠️' : ''}</span>
          {x.source && <span className="text-xs font-normal text-muted">{x.source}</span>}
        </Chip>
      ))}
    </div>
  );
}

function NoDoc({ lead, onDone }) {
  const { setAiPending } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try { await askAI(lead.id, 'analyze'); setAiPending(lead.id); toast('طلبنا من الذكاء الاصطناعي، يوصل بعد دقائق'); onDone('skip'); }
    catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Card className="flex flex-col items-center gap-3 py-8 text-center">
      <Sparkles className="size-10 text-brand opacity-60" />
      <div className="text-lg font-bold">الذكاء الاصطناعي ما كتبش الرسالة بعد</div>
      <Button variant="brand" size="lg" loading={busy} onClick={run}>اكتبلي الرسالة</Button>
    </Card>
  );
}

/* ---------- send mode ---------- */
function SendItem({ lead, onDone }) {
  const { leads, settings } = useStore();
  const toast = useToast();
  const doc = parseAI(lead)?.result;
  const lines = useMemo(() => doc?.lines || [], [doc]);
  const [li, setLi] = useState(0);
  const [version, setVersion] = useState(() => pickVersion(leads));
  const [edited, setEdited] = useState(null);
  const name = settings.name || '';
  const line = lines[li]?.line ?? lead.line ?? '';
  const built = buildMessage(lead, { version, line, name });
  const text = edited ?? built;
  const reject = async () => {
    try {
      await save('leads', { ...lead, stage: 'ما زبط', notes: [lead.notes, `${today()}: مش مناسبة`].filter(Boolean).join('\n') });
      toast('تمام، شلناها'); onDone('skip');
    } catch (e) { toast(e.message, 'error'); }
  };
  if (!hasDrafts(lead)) return <NoDoc lead={lead} onDone={onDone} />;
  return (
    <>
      <div className="flex flex-col gap-3">
        <ClinicCard lead={lead} />
        {!name && <NameAsk />}
        <LineChips items={lines} value={li} label="السطر الشخصي (اختار واحد)" onChange={i => { setLi(i); setEdited(null); }} />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">نسخة الرسالة</span>
          {['أ', 'ب', 'ج'].map(v => (
            <button key={v} onClick={() => { setVersion(v); setEdited(null); }} aria-pressed={version === v}
              className={`size-11 rounded-xl border text-base font-bold ${version === v ? 'border-brand bg-teal/15' : 'border-navy/10 bg-white text-muted'}`}>{v}</button>
          ))}
        </div>
        <Preview text={text} onEdit={setEdited} />
        <button onClick={reject} className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-bold text-red-700"><ThumbsDown className="size-4" />مش مناسبة</button>
      </div>
      <SendArea lead={lead} text={text} disabled={!name}
        onConfirm={async channel => {
          const after = await markSent(lead, { line, version, channel, lineSrc: lines[li]?.source || '' });
          toast('تم تسجيل الرسالة'); onDone('done', { before: lead, after, field: 'count', what: 'بعثنا' });
        }} />
    </>
  );
}

/* ---------- follow-up mode ---------- */
function FollowItem({ lead, onDone }) {
  const { settings } = useStore();
  const toast = useToast();
  const n = Math.min(num(lead.fu), 2);
  const doc = parseAI(lead)?.result;
  const l2 = doc?.line2 || [];
  const [li, setLi] = useState(0);
  const [edited, setEdited] = useState(null);
  const name = settings.name || '';
  const line2 = l2[li]?.line ?? lead.line2 ?? '';
  const text = edited ?? buildFollowup(lead, n, { line2, name });
  return (
    <>
      <div className="flex flex-col gap-3">
        <ClinicCard lead={lead} extra={
          <div className="flex items-center gap-2 text-sm">
            <Badge tone="blue">المتابعة {n + 1} من 3</Badge>
            <span className="text-muted">بعد {FU_DAYS[n]} أيام من الرسالة الأولى</span>
          </div>} />
        {!name && <NameAsk />}
        {n === 1 && <LineChips items={l2} value={li} label="ملاحظة ثانية عن العيادة" onChange={i => { setLi(i); setEdited(null); }} />}
        <Preview text={text} onEdit={setEdited} />
      </div>
      <SendArea lead={lead} text={text} disabled={!name} yesLabel="إيه، اللي بعدها"
        onConfirm={async () => { const after = await markFollow(lead); toast('تم تسجيل المتابعة'); onDone('done', { before: lead, after, field: 'followups', what: 'متابعة' }); }} />
    </>
  );
}

/* ---------- reply mode ---------- */
function ReplyItem({ lead, onDone }) {
  const { setAiPending } = useStore();
  const toast = useToast();
  const a = parseReply(lead);
  const r = a?.result || a || {};
  const [text, setText] = useState(human(r.draft || ''));
  const [phase, setPhase] = useState('reply'); // reply | outcome
  const [busy, setBusy] = useState(false);
  const patch = async (p, msg, after, field) => {
    setBusy(true);
    try { const row = await save('leads', { ...lead, answered: '1', lastTouch: today(), ...p }); if (after) await after(); toast(msg); onDone('done', { before: lead, after: row, field, what: 'رد' }); }
    catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const ask = async () => {
    setBusy(true);
    try { await askAI(lead.id, 'reply', lead.replyText); setAiPending(lead.id, 'aiReply'); toast('طلبنا الرد، يوصل بعد دقائق'); onDone('skip'); }
    catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const later = r.laterDate || addDays(today(), 14);
  // the main draft plus the AI's other angles (strings or {draft|text} objects)
  const alts = [r.draft, ...(Array.isArray(r.alts) ? r.alts : [])].map(a => typeof a === 'string' ? a : (a && (a.draft || a.text)) || '').filter(a => a.trim());
  const head = (
    <ClinicCard lead={lead} extra={
      <div className="flex flex-col gap-2">
        {r.type && <div className="flex items-center gap-2"><Badge tone="violet">{r.type}</Badge>{r.meaning && <span className="text-sm text-muted">{r.meaning}</span>}</div>}
        {(r.urgent === true || r.urgent === 'true') && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">اتصل بيه الحين، خلال ساعة</div>}
      </div>} />
  );
  if (phase === 'outcome') {
    return (
      <div className="flex flex-col gap-3">
        <Card className="text-center"><div className="text-lg font-extrabold">وش صار؟</div><div className="text-sm text-muted">{lead.business}</div></Card>
        <Button size="lg" variant="brand" loading={busy} onClick={() => patch({ stage: 'مكالمة محجوزة' }, 'تم تسجيل الموعد', () => bump('calls'), 'calls')}><CalendarCheck className="size-5" />حجز مكالمة</Button>
        <Button size="lg" variant="ghost" disabled={busy} onClick={() => patch({ later, next: later }, `نرجع له يوم ${later}`, () => bump('later'), 'later')}><Clock className="size-5" />قال بعدين</Button>
        <Button size="lg" variant="danger" disabled={busy} onClick={() => patch({ stage: 'ما زبط' }, 'تمام، شلناها')}><Ban className="size-5" />ما يحبش</Button>
        <button disabled={busy} onClick={() => onDone('done', { before: lead, after: { ...lead, answered: '1' }, what: 'رد' })} className="min-h-11 text-sm font-bold text-muted">نكمل، نقرر بعدين</button>
      </div>
    );
  }
  return (
    <>
      <div className="flex flex-col gap-3">
        {head}
        <Card className="flex flex-col gap-1">
          <span className="text-sm font-bold text-muted">رده عليك</span>
          <p className="whitespace-pre-wrap text-base leading-relaxed">{lead.replyText || 'ما كتبناش رده (افتح المحادثة وشوفه)'}</p>
        </Card>
        {text ? <Preview text={text} onEdit={setText} /> : (
          <Card className="flex flex-col items-center gap-3 text-center">
            <div className="font-bold">الذكاء الاصطناعي ما كتبش الرد بعد</div>
            {lead.replyText
              ? <Button variant="brand" size="lg" loading={busy} onClick={ask}><Sparkles className="size-5" />اكتبلي الرد</Button>
              : <div className="text-sm text-muted">الصق رده في صفحة العيادة باش يكتبلك الرد</div>}
          </Card>
        )}
        {r.coach && <Card className="flex flex-col gap-1 border-violet-200 bg-violet-50">
          <span className="text-sm font-bold text-violet-800">كيفاش تهدر معاه</span>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{typeof r.coach === 'string' ? r.coach : Object.values(r.coach).filter(v => typeof v === 'string').join('\n')}</p>
        </Card>}
        {alts.length > 1 && <Card className="flex flex-col gap-2">
          <span className="text-sm font-bold text-muted">ردود أخرى بزوايا مختلفة (اضغط باش تختار)</span>
          {alts.map((a, i) => {
            const h = human(a);
            return <button key={i} onClick={() => setText(h)} className={`whitespace-pre-wrap rounded-xl border p-3 text-start text-sm leading-relaxed ${h === text ? 'border-brand bg-brand/5 font-bold' : 'border-navy/10'}`}>{h}</button>;
          })}
        </Card>}
        <button onClick={() => setPhase('outcome')} className="min-h-11 text-sm font-bold text-brand">رديت عليه من قبل، سجّل النتيجة</button>
      </div>
      <SendArea lead={lead} text={text} disabled={!text} yesLabel="إيه، سجّل النتيجة"
        onConfirm={async () => { await save('leads', { ...lead, answered: '1', lastTouch: today() }); setPhase('outcome'); }} />
    </>
  );
}

/* ---------- finish ---------- */
function Finish({ mode, done, skipped, total }) {
  const { due, sortList, refresh } = useStore();
  useEffect(() => { refresh(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = { send: due.ready.length, follow: due.followups.length, reply: due.replies.length };
  const nextMode = [MODES[mode].next, ...Object.keys(MODES)].find(m => m !== mode && counts[m] > 0);
  return (
    <Card className="mt-6 flex flex-col items-center gap-3 py-10 text-center">
      <PartyPopper className="size-14 text-brand" />
      <h2 className="text-2xl font-extrabold">{total ? 'خلصت، برافو' : 'ما فيه شي هنا الحين'}</h2>
      {total > 0 && <div className="text-muted">خلصنا <b className="text-navy">{done}</b>{skipped ? <> · تخطّيت <b className="text-navy">{skipped}</b></> : null}</div>}
      <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
        {nextMode
          ? <Link to={`/focus/${nextMode}`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-lg font-bold text-white shadow-soft">{NEXT_TXT[nextMode]} ({counts[nextMode]})<ArrowLeft className="size-5" /></Link>
          : sortList.length > 0
            ? <Link to="/sort" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-lg font-bold text-white shadow-soft">افرز العيادات ({sortList.length})</Link>
            : <Link to="/find" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-lg font-bold text-white shadow-soft">جيب عيادات جداد</Link>}
        <Link to="/" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-navy/10 bg-white font-bold">رجوع لليوم</Link>
      </div>
    </Card>
  );
}

/* ---------- main ---------- */
export default function Focus() {
  const { mode = 'send' } = useParams();
  const nav = useNavigate();
  const store = useStore();
  const { loading, refresh } = store;
  const cfg = MODES[mode] || MODES.send;
  const [ids, setIds] = useState(null);
  const [idx, setIdx] = useState(0);
  const [tally, setTally] = useState({ done: 0, skip: 0 });
  const modeRef = useRef(mode);
  const [hist, setHist] = useState([]); // [{ idx, before, after, field, what }]
  const [undoing, setUndoing] = useState(false);
  const toast = useToast();

  // freeze the queue once (so items don't vanish while we work)
  useEffect(() => {
    if (!loading && (ids === null || modeRef.current !== mode)) { modeRef.current = mode; setIds(cfg.pick(store).map(l => l.id)); setIdx(0); setTally({ done: 0, skip: 0 }); }
  }, [loading, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => () => { refreshRef.current(); }, []);

  if (loading || ids === null) return <div className="grid min-h-dvh place-items-center text-brand"><Spinner className="size-8" /></div>;
  const total = ids.length, finished = idx >= total;
  const lead = !finished && store.leads.find(l => l.id === ids[idx]);
  const advance = (kind, undo) => {
    setTally(t => ({ ...t, [kind === 'done' ? 'done' : 'skip']: t[kind === 'done' ? 'done' : 'skip'] + 1 }));
    if (kind === 'done' && undo) setHist(h => [...h, { ...undo, idx }]);
    setIdx(i => i + 1);
  };
  const last = hist[hist.length - 1];
  const undo = async () => {
    if (!last || undoing) return;
    setUndoing(true);
    try {
      await store.updateLead(restoreRow(last.before, last.after || last.before));
      if (last.field) await bump(last.field, -1);
      setHist(h => h.slice(0, -1)); setTally(t => ({ ...t, done: Math.max(0, t.done - 1) })); setIdx(last.idx);
      toast('رجّعناها');
    } catch (e) { toast(e.message || 'صار خطأ', 'error'); }
    finally { setUndoing(false); }
  };
  const goal = num(store.settings.goal) || 10;
  void goal;
  const Item = mode === 'follow' ? FollowItem : mode === 'reply' ? ReplyItem : SendItem;

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-navy/5 bg-paper/95 px-4 py-2 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button onClick={() => nav('/')} aria-label="رجوع" className="grid size-11 place-items-center rounded-xl hover:bg-sand"><X className="size-5" /></button>
          <div className="flex-1">
            <div className="flex items-center justify-between text-sm font-bold"><span>{cfg.title}</span>{total > 0 && <span className="text-muted">{Math.min(idx + 1, total)} من {total}</span>}</div>
            <ProgressBar value={idx} max={total || 1} className="mt-1" />
          </div>
          {!finished && <button onClick={() => advance('skip')} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-bold text-muted hover:bg-sand"><SkipForward className="size-4" />تخطّي</button>}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-44">
        {last && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl bg-navy px-4 py-2 text-sm font-bold text-white">
            <span className="truncate">✓ {last.before.business}: {last.what}</span>
            <button onClick={undo} disabled={undoing} className="inline-flex min-h-11 shrink-0 items-center gap-1 px-2 text-teal underline"><Undo2 className="size-4" />تراجع</button>
          </div>
        )}
        {finished || !lead
          ? <Finish mode={mode} done={tally.done} skipped={tally.skip} total={total} />
          : <Item key={lead.id} lead={lead} onDone={advance} />}
      </main>
    </div>
  );
}
