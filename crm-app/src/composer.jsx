// One clinic, one message, every way to send it. The same screen for first messages, follow-ups, replies and booked calls.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Shuffle, Languages, ChevronDown, Star, Globe, Check, Sparkles, Loader2, CalendarClock, Lightbulb, AlertTriangle, Link2 } from './icons.jsx';
import { useStore } from './store.jsx';
import { ai as askAI } from './api.js';
import {
  CH, capsFor, contactsOf, copyText, DEFAULT_MEET, dialectOk, emailBody, emailSubject, FU_DAYS, gapOf, isDZ, isPhone, marketOf, isJO, waState, DZ_MARKET, num, parseAI, pickChannel, chOf, OWN, pickVersion,
  plain, stepOf, talkOf, today, usageOf, when, wrongDialect, addDays, atHour,
} from './lib.js';
import { afterThat, dayRow, kindOf, MARK_OF, optionsFor, proposed, replyDoc, replyMeaning, stepsFor, waysOf } from './flow.js';
import { ChannelPills, HOW, hrefOf, keepHow, LOOK, markOf, otherHow, shownAs, targetOf } from './channels.jsx';
import { AskSent, WaCheck } from './ask.jsx';
import { Outcomes, PutOff } from './steps.jsx';
import { Guide, useDraft, useMode } from './guide.jsx';
import { guideOf, tipsOn } from './coach.js';
import { AdsBadge, AdText } from './ads.jsx';
import { Badge, Button, Card, Input, Sheet, Textarea, useToast } from './ui.jsx';

const Small = ({ icon: I, children, className = '', ...p }) => (
  <button type="button" {...p} className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold text-brand transition hover:bg-sand ${className}`}><I className="size-4 shrink-0" />{children}</button>
);
const smsParts = t => (t.length <= 70 ? 1 : Math.ceil(t.length / 67)); // Arabic texts are cut in pieces of 70, then 67 letters

function Head({ lead, kind }) {
  const n = num(lead.fu) + 1, at = String(lead.callAt || lead.next || '');
  const tag = { new: ['جديدة', 'teal'], follow: [`المتابعة ${Math.min(n, 3)} من 3`, 'blue'], reply: ['ردت عليك', 'violet'], warm: ['جاوبونا من قبل', 'amber'], call: ['موعد', 'amber'] }[kind];
  const site = lead.mapsAt && !lead.website;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold leading-snug [overflow-wrap:anywhere]"><Link to={'/clinic/' + lead.id} className="-my-2 inline-block py-2">{lead.business || 'بلا اسم'}</Link></h2>
          <div className="text-sm text-muted">{[lead.owner, lead.city].filter(Boolean).join(' · ')}</div>
        </div>
        <Badge tone={tag[1]} className="mt-1 shrink-0 !text-sm">{tag[0]}</Badge>
      </div>
      {kind === 'call' && <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 font-bold text-amber-800"><CalendarClock className="size-5" />{at.slice(0, 10) < today() ? 'كان الموعد' : 'الموعد'} {when(at.slice(0, 10))} {atHour(lead)}</div>}
      {['new', 'follow'].includes(kind) && (
        <div className="flex flex-wrap gap-1.5">
          <AdsBadge lead={lead} />
          {lead.rating && num(lead.reviews) > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700"><Star className="size-4" />{lead.rating} ({num(lead.reviews)})</span>}
          {site && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700"><Globe className="size-4" />بلا موقع</span>}
        </div>
      )}
      {kind === 'follow' && lead.sent && <div className="text-sm text-muted">بعثنالهم {when(lead.sent)} وما ردوش</div>}
    </div>
  );
}

const Said = ({ title, children }) => children ? (
  <div className="max-w-[90%] self-end rounded-2xl rounded-es-md bg-white px-3.5 py-2.5 shadow-soft"><div className="mb-0.5 text-xs font-bold text-muted">{title}</div><p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{children}</p></div>
) : null;

// Where this message stands in the script, and what it is for. Nothing is shown for an answer outside the steps except what they meant.
function Step({ text, mean }) {
  const s = stepOf(text); if (!s && !mean) return null;
  return (
    <section data-testid="step" className="flex flex-col gap-2 rounded-2xl border border-navy/10 bg-white p-4">
      {mean && <p className="leading-relaxed"><b>واش راهو يقول: </b>{mean}</p>}
      {s && <>
        <div className="flex gap-1.5" aria-hidden="true">{Array.from({ length: s.of }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < s.n ? 'bg-teal' : 'bg-navy/10'}`} />)}</div>
        <p className="leading-relaxed"><b>الخطوة {s.n} من {s.of}، {s.name}: </b>{s.aim}</p>
      </>}
      <Link to="/script" className="-my-1 inline-flex min-h-11 items-center self-start text-sm font-bold text-brand underline">شوف السكريبت كامل</Link>
    </section>
  );
}

// The whole talk, and what it already told us: the answer below is chosen from all of it.
const KNOWN = { care: 'يحبو مرضى على ', asks: 'يسقسيو على السعر وما يحجزوش', empty: 'عندهم مواعيد فارغة', full: 'مواعيدهم معمرة', have: 'عندهم اللي متكفل', friends: 'مرضاهم بالمعارف', net: 'مرضاهم من الأنترنت', price: 'سقساو على السعر' };
function Talk({ lead }) {
  const { list, facts, calls } = useMemo(() => talkOf(lead), [lead]), [all, setAll] = useState(false), shown = all ? list : list.slice(-4);
  const tags = [...Object.keys(KNOWN).filter(k => facts[k]).map(k => k === 'care' ? KNOWN.care + facts.care : KNOWN[k]), ...(calls ? [calls === 1 ? 'اقترحنا المكالمة مرة' : calls === 2 ? 'اقترحنا المكالمة مرتين' : `اقترحنا المكالمة ${calls} مرات`] : [])];
  return (
    <>
      {list.length > shown.length && <button type="button" onClick={() => setAll(true)} className="min-h-11 self-center rounded-xl px-3 text-sm font-bold text-brand">شوف الهدرة كامل ({list.length})</button>}
      {shown.map((m, i) => m.me ? <Said key={i} title="حنا">{m.text}</Said>
        : <div key={i} className="max-w-[90%] self-start rounded-2xl rounded-ss-md bg-violet/10 px-3.5 py-2.5"><div className="mb-0.5 text-xs font-bold text-violet">هوما</div><p data-raw="" className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{m.text}</p></div>)}
      {tags.length > 0 && <p data-testid="known" className="border-t border-navy/10 pt-2 text-sm"><b className="text-brand">واش فهمنا من الهدرة: </b>{tags.join('، ')}</p>}
    </>
  );
}

function Known({ lead }) {
  const [on, setOn] = useState(false);
  const facts = [...String(lead.adCheck || '').split('|'), ...String(lead.siteCheck || '').split('|'), ...String(lead.research || '').split('|')].map(s => s.trim()).filter(Boolean);
  return (
    <div className="rounded-2xl border border-navy/5 bg-white">
      <button type="button" onClick={() => setOn(o => !o)} aria-expanded={on} className="flex min-h-12 w-full items-center justify-between px-4 text-start text-sm font-bold text-muted">واش نعرفو عليهم<ChevronDown className={`size-5 transition ${on ? 'rotate-180' : ''}`} /></button>
      {on && (
        <div className="flex flex-col gap-3 px-4 pb-4">
          {gapOf(lead) && <p className="text-sm"><b>وين راهي تروح الحجوزات: </b>{gapOf(lead)}</p>}
          <AdText lead={lead} />
          {facts.length > 0 && <ul className="space-y-1 text-sm">{facts.map(f => <li key={f}>• {f}</li>)}</ul>}
          {lead.notes && <p className="whitespace-pre-wrap text-sm text-muted [overflow-wrap:anywhere]">{lead.notes}</p>}
          <Link to={'/clinic/' + lead.id} className="inline-flex min-h-11 items-center self-start rounded-xl border border-navy/10 px-4 text-sm font-bold">ملف العيادة كامل</Link>
        </div>
      )}
    </div>
  );
}

// ask = { type: 'sent' | 'call' } when the owner is back and we need their word for it.
export default function Composer({ item, lead, trip, ask, setAsk, record, skip }) {
  const { leads, settings, outreach, email, mark, updateLead, setAiPending, dropCh, findWa } = useStore(), toast = useToast();
  const kind = item.forced ? kindOf(lead) || 'new' : item.kind, dz = isDZ(lead), jo = isJO(lead), t = today();
  const [version] = useState(() => pickVersion(leads));
  const day = dayRow(outreach), usage = usageOf(day), caps = capsFor(outreach);
  const all = waysOf(lead), seeOnly = w => ['fb', 'map'].includes(w.k), ways = all.filter(w => !seeOnly(w)), live = ways.filter(w => !w.dead);
  const views = all.filter(seeOnly).map(w => ({ ...w, href: hrefOf(w.k, lead, '') }));
  const best = () => pickChannel(lead, { usage, caps, prefer: chOf(lead.channel) });
  // a WhatsApp number found after the list was made: use it
  const [chosen, setCh] = useState(() => (!item.forced && lead.waAt > item.at && waState(lead) === 'yes' ? best() : item.ch)), ch = live.some(w => w.k === chosen) ? chosen : best();
  const opts = useMemo(() => optionsFor(kind, lead, { version, name: settings.name }), [kind, lead, version, settings.name]);
  const [i, setI] = useState(0), [edited, setEdited] = useState(null), [editing, setEditing] = useState(false), [sheet, setSheet] = useState(false), [open, setOpen] = useState(false);
  const [subject, setSubject] = useState(''), [busy, setBusy] = useState(false), [stuck, setStuck] = useState(false), [paste, setPaste] = useState('');
  const found = opts[i] || opts[0] || {}, [mode, setMode] = useMode(), guided = mode === 'guide' && kind !== 'call', [draft, setDraft] = useDraft(item.key);
  const text = edited ?? (guided ? draft : found.text ?? ''), byHand = guided && text !== found.text, opt = byHand ? { ...found, version: OWN, line: '', lineSrc: '' } : found;
  const type = v => { setEdited(guided ? null : v); if (guided) setDraft(v); }, pen = useRef(null);
  const steps = stepsFor(kind, lead, { ch, text, opt, open }), means = kind === 'reply' ? opt.kind || replyMeaning(lead) : '', plan = means === 'time' ? proposed(lead) : {};
  const mail = ch === 'em', subj = subject || emailSubject(lead), r = kind === 'reply' ? replyDoc(lead) : {};
  const confirmed = kind === 'call' && (String(lead.fuAt || '') >= t || String(lead.callAt || lead.next || '').slice(0, 10) !== t); // nothing to write: only the call and its result
  const needsText = ch !== 'tel', main = useRef(null);
  const waiting = ask && ask.trip.key === item.key ? ask : null;
  useEffect(() => { if (!isPhone()) main.current?.focus({ preventScroll: true }); }, [ch]); // on a computer Enter sends
  useEffect(() => { if (confirmed && live.some(w => w.k === 'tel')) setCh('tel'); }, [confirmed]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = lead.business || 'العيادة';
  const payload = { key: item.key, id: lead.id, name, kind, ch, steps, was: markOf(lead) };
  const leave = () => {
    if (CH[ch].copy) copyText(text).then(ok => { if (!ok) toast('ما قدرناش ننسخو الرسالة، انسخها بيدك', 'error'); });
    trip.start(payload); setStuck(false);
    if (otherHow(ch, lead)) setTimeout(() => trip.waiting() && setStuck(true), 1800);
  };
  const other = otherHow(ch, lead), viaOther = () => { keepHow(ch, other); trip.start(payload); setStuck(false); setAsk(null); };
  const another = label => other && <a href={hrefOf(ch, lead, text, other)} target={other === 'desktop' ? 'br_wa' : undefined} onClick={viaOther} className="flex min-h-11 items-center justify-center text-sm font-bold text-brand underline">{label} جرب {HOW[ch][other]}</a>;
  // their Facebook page: the message is copied, and on the way back we ask where it was sent
  const openView = k => {
    if (k !== 'fb') return;
    if (text) copyText(text).then(ok => ok && toast('نسخنا الرسالة'));
    setStuck(false); setAsk(null); trip.start({ ...payload, ch: 'fb', steps: stepsFor(kind, lead, { ch: 'fb', text, opt, open }) });
  };
  const said = t => { setAsk(null); setDraft(''); record(t); if (t.page && t.ch === 'wa') findWa(t.id).catch(() => { /* a bonus */ }); }; // the number behind their page's button is needed to recognise their answer
  const sendMail = async () => {
    setBusy(true);
    try {
      const { version: v, line, lineSrc } = steps[0];
      await email({ id: lead.id, what: MARK_OF[kind], subject: subj, text: emailBody(lead, text, settings.name), said: text, version: v, line, lineSrc }); setDraft('');
      record({ ...payload, steps: steps.slice(1) });
    } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };
  const dead = k => { const looking = dropCh(lead.id, k); setAsk(null); setCh(''); toast(looking ? 'سجلناها، ونحوسو على الرقم الصحيح في صفحتهم' : `${CH[k].off}، بدلنا القناة`); };
  const flip = () => updateLead({ id: lead.id, lang: dz === (marketOf(lead) === DZ_MARKET) ? (dz ? 'gulf' : 'dz') : '' }).then(() => { setI(0); setEdited(null); }).catch(e => toast(e.message, 'error'));
  const write = async task => {
    try { await askAI(lead.id, task, task === 'reply' ? lead.replyText : ''); setAiPending(lead.id, task === 'reply' ? 'aiReply' : 'ai'); setSheet(false); toast('راه يكتب، تبان وحدها بعد دقيقة ولا زوج'); }
    catch (e) { toast(e.message, 'error'); }
  };

  /* ---------- a phone call and its result ---------- */
  const talked = kind === 'new' || kind === 'follow' ? [{ what: MARK_OF[kind], ch: 'tel' }, { what: 'replied', ch: 'tel' }] : kind === 'warm' ? [{ what: 'nudge', ch: 'tel' }] : [];
  const missed = () => {
    setAsk(null);
    const next = live.find(w => w.msg);
    if (kind === 'call') { const d = addDays(t, 1), h = String(lead.callAt || '').slice(10); return record({ ...payload, ch: 'tel', steps: [{ what: 'call', next: d, callAt: d + h }], label: 'ما ردوش، غدوة نعاودو' }); }
    if (next) { setCh(next.k); return toast(`ابعثلهم في ${next.label}`); }
    if (kind === 'new') { updateLead({ id: lead.id, lastTouch: t, notes: [lead.notes, `${t}: عيطنالهم وما ردوش`].filter(Boolean).join('\n') }).catch(e => toast(e.message, 'error')); return skip(); }
    record({ ...payload, ch: 'tel', steps: [{ what: MARK_OF[kind], ch: 'tel' }], label: 'ما ردوش' });
  };
  const outcome = (marks, label) => { setAsk(null); record({ ...payload, ch: '', steps: marks, label }); };

  const B = LOOK[ch], cap = caps[ch], full = cap && num(usage[ch]) >= cap && kind !== 'reply';
  const btn = 'flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg font-extrabold text-white shadow-soft transition outline-none focus-visible:ring-4 focus-visible:ring-teal/50 active:scale-[.98]';
  const script = plain(parseAI(lead)?.result?.call);

  return (
    <>
      <div className="flex flex-col gap-3 [animation:next_.25s_ease-out]">
        <Head lead={lead} kind={kind} />
        {kind !== 'call' && <PutOff onDone={outcome} />}

        {['reply', 'warm'].includes(kind) && (
          <div className="flex flex-col gap-2 rounded-2xl bg-sand p-3">
            <Talk lead={lead} />
            {lead.replyText || kind === 'warm' ? null
              : <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); if (paste.trim()) { mark(lead.id, { what: 'replied', ch: chOf(lead.channel), text: paste.trim() }); setI(0); setEdited(null); } }}>
                <Textarea rows={2} aria-label="واش كتبولك" value={paste} onChange={e => setPaste(e.target.value)} placeholder="الصق هنا واش كتبولك، ولا الهدرة كامل من واتساب" />
                {paste.trim() && <Button variant="primary">شوفلي الجواب</Button>}
              </form>}
          </div>
        )}

        {['new', 'reply', 'warm'].includes(kind) && found.text && <Step text={found.text} mean={kind === 'reply' && !guided ? guideOf('reply', lead).mean : ''} />}
        {guided && !confirmed && <Guide lead={lead} kind={kind} />}
        {!confirmed && (
          <Card className="!p-0">
            {mail && <label className="block border-b border-navy/5 px-4 pt-3 pb-2"><span className="text-xs font-bold text-muted">الموضوع · يروح لـ {contactsOf(lead).em}</span><Input value={subj} onChange={e => setSubject(e.target.value)} className="!min-h-11 !border-0 !px-0 !py-1 font-bold focus:!ring-0" /></label>}
            <div className="px-4 pt-3">
              {guided
                ? <><Textarea ref={pen} rows={4} aria-label="الرسالة" data-testid="write" value={text} onChange={e => type(e.target.value)} placeholder="اكتب رسالتك هنا بكلامك" className="[field-sizing:content] min-h-28 !text-lg" />
                  {tipsOn(text, kind).map(t => <p key={t} className="mt-1.5 text-sm font-bold text-amber-700">{t}</p>)}</>
                : editing
                ? <Textarea rows={Math.min(10, text.split('\n').length + 3)} aria-label="الرسالة" value={text} autoFocus onChange={e => setEdited(e.target.value)} />
                : text ? <p data-raw="" data-testid="message" className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{mail ? emailBody(lead, text, settings.name) : text}</p>
                : <p className="py-2 text-muted">ما عندناش حاجة صحيحة نقولوها على هاذ العيادة مازال. اكتبها بيدك{jo ? '' : ' ولا خلي الذكاء الاصطناعي يبحث ويكتب'}.</p>}
            </div>
            <div className="flex flex-wrap items-center px-1.5 pb-1.5">
              {!guided && <Small icon={editing ? Check : Pencil} onClick={() => setEditing(e => !e)}>{editing ? 'خلاص' : text ? 'عدل' : 'اكتب'}</Small>}
              {guided && found.text && <Small icon={Lightbulb} onClick={() => setSheet(true)}>حبست؟ شوف مثال</Small>}
              {!guided && (opts.length > 1 || kind !== 'call') && <Small icon={Shuffle} onClick={() => setSheet(true)}>بدل الكلام</Small>}
              {!jo && <Small icon={Languages} onClick={flip} aria-label={`الرسالة ${dz ? 'بالدارجة' : 'بالخليجي'}، بدل اللهجة`} className="ms-auto !text-muted">{dz ? 'بالدارجة' : 'بالخليجي'}</Small>}
              {kind !== 'call' && <button type="button" onClick={() => { setMode(guided ? 'ready' : 'guide'); setEdited(null); setEditing(false); }} className="min-h-11 w-full rounded-xl px-2.5 text-start text-sm font-bold text-muted underline">{guided ? 'بدل: اكتبلي أنت الرسالة' : 'بدل: وجهني وأنا نكتب'}</button>}
            </div>
            {text && !dialectOk(text, dz) && <p className="flex items-center gap-2 border-t border-red-100 bg-red-50 px-4 py-2 text-sm font-bold text-red-700"><AlertTriangle className="size-4 shrink-0" />فيها كلام من اللهجة الأخرى، شوفها قبل ما تبعث</p>}
          </Card>
        )}

        {ways.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <ChannelPills ways={ways} views={views} value={ch} onPick={k => { setCh(k); setStuck(false); setAsk(null); }} onRevive={k => { mark(lead.id, { what: 'undead', ch: k }); setCh(k); }} onView={openView} />
            {ch && <div className="text-sm text-muted"><bdi dir="ltr" className="font-bold text-navy">{shownAs(ch, lead)}</bdi> {ch === 'wa' && waState(lead) === 'yes' && <span className="font-bold text-wa">✓ مؤكد </span>}{kind === 'call' && ch === 'tel' ? '' : LOOK[ch].what}{ch === 'sms' && text ? ` (تقريبا ${smsParts(text)})` : ''}{CH[ch].msg && num(usage[ch]) > 0 && !full ? <span className="whitespace-nowrap"> · {usage[ch]} من {cap} اليوم</span> : ''}</div>}
            {(ch === 'wa' || waState(lead) !== 'unknown') && <WaCheck lead={lead} />}
            {full && <div className="text-sm font-bold text-amber-700">وصلت {cap} اليوم في {CH[ch].label}، الأحسن تبعث من قناة أخرى باش ما يتبلوكاش حسابك</div>}
          </div>
        )}


        {kind === 'reply' && r.coach && (
          <Card className="flex flex-col gap-1 border-violet-200 bg-violet-50">
            <h3 className="text-sm font-bold text-violet-800">كيفاش تهدر معاه</h3>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{plain(typeof r.coach === 'object' ? Object.values(r.coach).filter(v => typeof v === 'string') : r.coach)}</p>
          </Card>
        )}
        {kind === 'reply' && !guided && opts.length > 1 && (
          <Card className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-muted">ردود أخرى بزوايا مختلفة</h3>
            {opts.map((o, k) => k === i && edited == null ? null : (
              <button key={o.text} type="button" onClick={() => { setI(k); setEdited(null); setEditing(false); setOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="rounded-xl border border-navy/10 p-3 text-start">
                <span className="block text-xs font-bold text-brand">{o.note}</span><span className="whitespace-pre-wrap text-sm leading-relaxed" data-raw="">{o.text}</span>
              </button>
            ))}
            {!jo && !opts.some(o => o.ai) && lead.replyText && <Small icon={lead.aiPending ? Loader2 : Sparkles} disabled={lead.aiPending} onClick={() => write('reply')}>{lead.aiPending ? 'راه يكتب' : 'اكتبلي الرد'}</Small>}
          </Card>
        )}
        {kind === 'reply' && !dz && !jo && <Small icon={Link2} onClick={() => copyText(settings.meet || DEFAULT_MEET).then(ok => toast(ok ? 'نسخنا رابط الحجز' : 'ما قدرناش ننسخو', ok ? 'ok' : 'error'))} className="self-start">انسخ رابط حجز المكالمة</Small>}
        {['reply', 'warm', 'call'].includes(kind) && (
          <Card className="flex flex-col gap-3">
            <h3 className="font-extrabold">{kind === 'call' ? 'واش صرا في المكالمة؟' : 'وصلتو لحاجة؟ سجلها هنا'}</h3>
            <Outcomes lead={lead} phone={kind === 'call'} onDone={outcome} onMissed={missed} laterStart={r.laterDate} plan={plan} />
            {kind === 'reply' && <Small icon={Check} onClick={() => outcome([{ what: 'answered', ch: chOf(lead.channel) }], 'رديت عليهم')} className="self-center">رديت عليهم من قبل</Small>}
          </Card>
        )}
        {(ch === 'tel' || kind === 'call') && <Link to={`/call?id=${lead.id}`} className="flex min-h-13 items-center justify-center rounded-2xl border border-tel/30 bg-white px-4 font-bold text-tel">افتح سكريبت المكالمة قبل ما تعيط</Link>}
        {script && (ch === 'tel' || kind === 'call') && <Card><h3 className="mb-1 text-sm font-bold text-muted">كلام المكالمة</h3><p className="whitespace-pre-wrap leading-relaxed">{script}</p></Card>}
        <Known lead={lead} />
      </div>

      {/* ---------- the big button ---------- */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-navy/10 bg-white/95 px-4 pt-3 shadow-[0_-8px_24px_rgba(11,26,42,.06)] backdrop-blur">
        <div className="mx-auto max-w-[40rem] pb-2">
          {waiting && waiting.type === 'sent' ? (
            <AskSent trip={waiting.trip} onYes={said} onNo={() => setAsk(null)} onDead={dead}>{waiting.trip.ch === ch && another('ما تحلش مليح؟')}</AskSent>
          ) : !ch ? (
            <div className="flex flex-col gap-2 pb-1 text-center"><p className="font-bold">ما بقات حتى قناة تخدم مع هاذ العيادة</p><Button size="lg" variant="primary" onClick={skip}>اللي بعدها</Button></div>
          ) : (
            <>
              {mail
                ? <button ref={main} type="button" disabled={busy || !text} onClick={sendMail} className={`${btn} ${B.solid} disabled:opacity-60`}>{busy ? <Loader2 className="size-6" /> : <B.icon className="size-6" />}{busy ? 'راه يبعث' : B.go}</button>
                : needsText && !text ? <button type="button" onClick={() => (guided ? pen.current?.focus() : setEditing(true))} className={`${btn} bg-navy`}><Pencil className="size-6" />اكتب الرسالة</button>
                : <a ref={main} data-testid="go" href={hrefOf(ch, lead, text)} target={targetOf(ch)} onClick={leave} className={`${btn} ${B.solid}`}><B.icon className="size-6" />{B.go}</a>}
              {stuck && another('ما تحلش؟')}
              <div className="mt-1 text-center text-sm text-muted">{ch === 'tel' ? '' : afterThat(kind, lead, steps)}
                {kind === 'reply' && (steps.length > 1 || open) && <button type="button" onClick={() => setOpen(o => !o)} className="ms-1 min-h-11 px-1 font-bold text-brand underline">{open ? 'لا، سجلها كيما فهمناها' : 'الهدرة مازالت مفتوحة'}</button>}
              </div>
              <div className="flex justify-center gap-1">
                {CH[ch].off && <button type="button" onClick={() => dead(ch)} className="min-h-11 rounded-xl px-3 text-sm font-bold text-muted hover:bg-sand">{CH[ch].off}</button>}
              </div>
            </>
          )}
        </div>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={guided ? 'أمثلة، خوذ منها الفكرة' : 'اختار الكلام'}>
        <div className="flex flex-col gap-2">
          {opts.map((o, k) => (
            <button key={o.text} type="button" onClick={() => { setI(k); setEdited(null); if (guided) setDraft(o.text); setEditing(false); setSheet(false); }} aria-pressed={k === i && edited == null}
              className={`rounded-2xl border p-3.5 text-start ${k === i && edited == null ? 'border-brand bg-teal/10' : 'border-navy/10 bg-white'}`}>
              {o.note && <span className="mb-1 block text-xs font-bold text-brand">{o.note}</span>}<span className="whitespace-pre-wrap leading-relaxed" data-raw="">{o.text}</span>
            </button>
          ))}
          {!jo && (kind === 'new' || kind === 'follow') && (
            <Button variant="ghost" loading={!!lead.aiPending} onClick={() => write('analyze')}><Sparkles className="size-5" />{lead.aiPending ? 'راه يكتب' : wrongDialect(lead) ? 'المسودة القديمة بلهجة أخرى، عاود اكتبها' : 'خلي الذكاء الاصطناعي يبحث عليهم'}</Button>
          )}
          {kind === 'follow' && <p className="text-sm text-muted">بعد {FU_DAYS[Math.min(num(lead.fu), 2)]} أيام من الرسالة الأولى</p>}
        </div>
      </Sheet>
      <Sheet open={!!waiting && waiting.type === 'call'} onClose={() => setAsk(null)} title="واش صرا في المكالمة؟">
        <p className="mb-3 text-muted">{name}</p>
        <Outcomes lead={lead} before={talked} phone onDone={outcome} onMissed={missed} />
      </Sheet>
    </>
  );
}
