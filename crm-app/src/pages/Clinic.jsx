import { useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowRight, Pencil, Trash2, Sparkles, Copy, ChevronDown, Footprints, Target, MessageSquareText, History, Info, Megaphone, ExternalLink, RotateCcw, Send, Contact, MessageSquareReply } from '../icons.jsx';
import { useStore } from '../store.jsx';
import { Badge, Button, Card, Empty, Field, Input, Select, Sheet, Spinner, Textarea, useToast } from '../ui.jsx';
import { ai, del, research } from '../api.js';
import {
  LEAD_STAGES, STAGE_LABEL, NEW, OFFER, WON, LOST, today, num, when, igProfile, parseAI, parseJSON, buildFollowup, atHour, compose, OURS, wrongDialect, adsLibUrl, adsState,
  researchStale, gapOf, adsFresh, plain, copyText, marketOf, isDZ, DZ_MARKET, GULF_MARKET, JO_MARKET, JO, isJO, asleep, reachable, pickChannel, chOf, contactsOf, waState,
} from '../lib.js';
import { kindOf, modeOf, optionsFor, stepsFor, waysOf } from '../flow.js';
import { hrefOf, LOOK, markOf, shownAs, useTrip } from '../channels.jsx';
import { AskSent, WaCheck } from '../ask.jsx';
import { PutOff } from '../steps.jsx';
import { useStage } from '../stage.jsx';
import { ResearchFacts } from '../research.jsx';
import { AdsBadge, AdText, CheckAdsButton } from '../ads.jsx';

const FIELDS = [
  ['business', 'اسم العيادة'], ['owner', 'اسم الدكتور ولا صاحب العيادة'], ['city', 'المدينة'], ['district', 'الحي'],
  ['phone', 'الهاتف', 'tel'], ['whatsapp', 'واتساب (إذا رقم آخر)', 'tel'], ['email', 'الإيميل', 'email'],
  ['instagram', 'إنستغرام (بلا @)'], ['facebook', 'صفحة فيسبوك'], ['website', 'الموقع'], ['maps', 'رابط الخريطة'],
  ['market', 'السوق', 'select', [['', 'يتعرف وحدو'], [DZ_MARKET, DZ_MARKET], [GULF_MARKET, GULF_MARKET], [JO_MARKET, JO_MARKET]]], ['lang', 'لهجة الرسائل', 'select', [['', 'على حساب البلاد'], ['dz', 'دارجة جزائرية'], ['gulf', 'خليجية']]],
  ['next', 'المتابعة الجاية', 'date'], ['line', 'السطر الأول في الرسالة'], ['line2', 'ملاحظة ثانية (للمتابعة)'],
  ['source', 'منين جات'], ['gap', 'وين راهي تروح الحجوزات', 'area'], ['notes', 'ملاحظات', 'area'],
].filter(([k]) => !JO || !['market', 'lang', 'email'].includes(k));
const AUDIT = [['site', 'الموقع'], ['ads', 'الإعلانات'], ['offer', 'العرض'], ['size', 'الحجم'], ['why', 'علاش مناسبة']];
const d10 = s => String(s || '').slice(0, 10);

function nextStep(l) {
  const t = today();
  if (asleep(l) && kindOf(l) !== 'call') return { text: `أجلتها، نذكرك بيها ${when(l.snooze)}`, btn: 'ابعثلها دروك', soft: true };
  switch (kindOf(l)) {
    case 'new':
      if (!reachable(l)) return { text: 'ما عندناش كيفاش نوصلولهم. زيد رقم ولا صفحة في «المعلومات»' };
      if (!adsFresh(l, t)) return { text: adsState(l) === 'no' ? 'ما عندها حتى إعلان دروك، ما تبانش في قائمة الإرسال' : 'لازم نتأكدو بلي عندها إعلان شغال قبل ما تبان في قائمة الإرسال', btn: 'ابعثلها رغم ذلك', soft: true };
      return { text: 'ابعث الرسالة الأولى، راهي واجدة', btn: 'ابعثها دروك' };
    case 'follow': return { text: `المتابعة ${Math.min(num(l.fu) + 1, 3)} من 3 ${l.next ? (l.next <= t ? 'وقتها دروك' : when(l.next)) : ''}`.trim(), btn: 'تابع دروك', soft: l.next > t };
    case 'reply': return { text: 'ردو عليك ويستناو جوابك', btn: 'جاوبهم' };
    case 'warm': return { text: l.stage === OFFER ? `اسقسي على العرض ${when(l.next)}` : `إذا سكتو نرجعولهم ${when(l.next)}`, btn: 'ابعثلهم', soft: l.next > t };
    case 'call': return { text: `عندكم موعد ${when(d10(l.callAt || l.next))} ${atHour(l)}`.trim(), btn: 'حل الموعد' };
    default: return { text: l.stage === WON ? 'زبون عندنا، هلا فيه' : l.next ? `نقدرو نرجعولهم ${when(l.next)} برسالة جديدة` : 'ما زبطتش' };
  }
}

function timeline(l) {
  const ev = [];
  if (l.created) ev.push({ d: d10(l.created), t: 'زدنا العيادة' + (l.source ? ' (' + l.source + ')' : '') });
  if (l.sent) ev.push({ d: d10(l.sent), t: ['بعثنا الرسالة الأولى', l.version && 'نسخة ' + l.version, l.channel].filter(Boolean).join(' · ') });
  if (num(l.fu) > 0 && l.lastTouch) ev.push({ d: d10(l.fuAt || l.lastTouch), t: 'متابعة رقم ' + num(l.fu) });
  else if (l.lastTouch && l.lastTouch !== l.sent) ev.push({ d: d10(l.lastTouch), t: 'آخر تواصل' });
  if (l.replyAt || l.replyText) ev.push({ d: d10(l.replyAt), t: 'ردو علينا' + (l.replyText ? ': ' + l.replyText : '') });
  if (l.said) ev.push({ d: d10(l.lastTouch), t: 'آخر رسالة تاعنا: ' + l.said });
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

// Every way to reach them, with what we know for each. A press opens the send page on this clinic and this channel.
function Ways({ lead }) {
  const { mark, findWa, settings } = useStore(), toast = useToast(), kind = kindOf(lead), c = contactsOf(lead), sure = waState(lead) === 'yes';
  const [ask, setAsk] = useState(null), trip = useTrip(setAsk);
  // their Facebook page can be where the message is sent from: it is copied, and we ask on the way back
  const openPage = () => {
    const opt = optionsFor(kind, lead, { version: lead.version, name: settings.name })[0] || {}, text = opt.text || '';
    if (text) copyText(text).then(ok => ok && toast('نسخنا الرسالة'));
    trip.start({ id: lead.id, name: lead.business, kind, ch: 'fb', was: markOf(lead), steps: stepsFor(kind, lead, { ch: 'fb', text, opt }) });
  };
  const sent = t => { mark(t.id, t.steps); if (t.ch === 'wa') findWa(t.id).catch(() => { /* a bonus */ }); setAsk(null); toast('تسجلت'); };
  const see = { ig: igProfile(lead.instagram) || igProfile(c.ig), web: c.web, fb: c.fb, ms: c.fb, map: c.map };
  const act = 'inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 text-sm font-bold';
  return (
    <>
    <ul className="divide-y divide-navy/5">
      {waysOf(lead).map(w => {
        const { icon: I, soft, solid } = LOOK[w.k], only = ['fb', 'map'].includes(w.k), shown = shownAs(w.k, lead), link = !only && see[w.k];
        const name = <><b className={`block text-sm ${w.dead ? 'text-muted line-through' : ''}`}>{w.label}{w.k === 'wa' && sure && <span className="text-wa"> ✓ مؤكد</span>}</b><bdi dir="ltr" className={`block truncate text-end text-sm text-muted ${link ? 'underline' : ''}`}>{w.dead && !link ? w.off : shown}</bdi></>;
        return (
          <li key={w.k} data-ch={w.k} className="flex min-h-14 items-center gap-3 py-1.5">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${w.dead ? 'bg-sand text-muted' : soft}`}><I className="size-5" /></span>
            {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">{name}</a> : <span className="min-w-0 flex-1">{name}</span>}
            {w.dead ? <button type="button" onClick={() => mark(lead.id, { what: 'undead', ch: w.k })} className={`${act} border border-navy/10`}>رجعها</button>
              : only || !kind ? <a href={hrefOf(w.k, lead, '')} onClick={w.k === 'fb' && kind ? openPage : undefined} target={['tel', 'sms', 'em'].includes(w.k) ? undefined : '_blank'} rel="noopener noreferrer" className={`${act} border border-navy/10`}>{w.k === 'tel' ? 'اتصل' : 'حل'}</a>
              : <Link to={`/focus/${modeOf(lead)}/${lead.id}?ch=${w.k}`} className={`${act} ${solid} text-white`}>{w.k === 'tel' ? 'اتصل' : 'ابعث'}</Link>}
          </li>
        );
      })}
    </ul>
    <WaCheck lead={lead} />
    <Sheet open={!!ask} onClose={() => setAsk(null)} title={lead.business || 'العيادة'}>{ask && <AskSent trip={ask} onYes={sent} onNo={() => setAsk(null)} />}</Sheet>
    </>
  );
}

export default function Clinic() {
  const { id } = useParams(), nav = useNavigate(), toast = useToast();
  const { leads, loading, mark, updateLead, dropLead, settings, setAiPending } = useStore();
  const l = leads.find(x => x.id === id);
  const [edit, setEdit] = useState(false), [confirm, setConfirm] = useState(false), [showCall, setShowCall] = useState(false), [busy, setBusy] = useState(false), { move, ui, bar, askReply } = useStage();
  const aiDoc = useMemo(() => parseAI(l), [l]), audit = useMemo(() => parseJSON(l?.audit), [l]), events = useMemo(() => (l ? timeline(l) : []), [l]);

  if (loading && !l) return <div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div>;
  if (!l) return <Empty title="ما لقيناش هاذ العيادة" hint="يمكن انحذفت"><Link to="/clinics" className="font-bold text-brand">رجوع للعيادات</Link></Empty>;

  const res = aiDoc?.result || {}, step = nextStep(l), me = settings?.name, ways = waysOf(l), t = today();
  const best = pickChannel(l, { prefer: chOf(l.channel) });

  const rewrite = async () => {
    setBusy(true);
    try {
      // No fresh Google research yet: research first, the server writes the messages right after (one click, no wasted credit).
      if (researchStale(l)) { await research([l.id], { write: true }); setAiPending(l.id, 'ai', 12); toast('نبحثو عليها في جوجل ومن بعد نكتبو الرسائل'); }
      else { await ai(l.id, 'analyze'); setAiPending(l.id); toast('راه يكتب، دقيقة ولا زوج'); }
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const copy = async x => toast(...(await copyText(x) ? ['تنسخت'] : ['ما قدرناش ننسخو', 'error']));
  const remove = async () => { try { await del('leads', l.id); dropLead(l.id); toast('انحذفت'); nav('/clinics'); } catch (e) { toast(e.message, 'error'); } };

  const lines = res.lines || [], fus = [0, 1, 2], callTxt = plain(res.call), versions = OURS.map(v => [v, compose(l, { version: v, name: me }).text]).filter(([, m]) => m);
  const go = `/focus/${modeOf(l)}/${l.id}`, Icon = best ? LOOK[best].icon : Send;

  return (
    <div className="space-y-4">
      <Link to="/clinics" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-muted"><ArrowRight className="size-4" />العيادات</Link>
      <header className="space-y-3">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold [overflow-wrap:anywhere]">{l.business || 'بلا اسم'}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted [overflow-wrap:anywhere]">
              {l.owner && <span>{l.owner}</span>}{l.city && <span>{l.city}</span>}<Badge>{marketOf(l)}</Badge><Badge tone="teal">{isDZ(l) ? 'نكتبولها بالدارجة' : isJO(l) ? 'نكتبولها بالأردني' : 'نكتبولها بالخليجي'}</Badge>
            </div>
          </div>
          <Select aria-label="المرحلة" value={l.stage || NEW} onChange={e => move(l, e.target.value)} className="!w-auto font-bold">
            {LEAD_STAGES.map(s => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </Select>
        </div>
        {bar}
        {l.stage === LOST ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <span className="flex-1 font-bold text-red-700">هاذ العيادة ما زبطتش</span>
            <Button variant="ghost" onClick={() => move(l, NEW)}><RotateCcw className="size-5" />رجعها</Button>
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-4 shadow-soft">
            <div className="flex items-center gap-2 text-sm font-bold text-muted"><Footprints className="size-4 text-brand" /><h2>الخطوة الجاية</h2></div>
            <p className="mt-1 text-lg font-bold">{step.text}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {step.btn && best && <Link to={go} className={`inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-lg font-extrabold ${step.soft ? 'border border-navy/10 bg-white text-navy' : LOOK[best].solid + ' text-white shadow-soft'}`}><Icon className="size-5" />{step.btn}</Link>}
              {kindOf(l) !== 'reply' && <Button variant="ghost" className="min-h-14" onClick={() => askReply(l)}><MessageSquareReply className="size-5 text-violet" />ردو عليا</Button>}
            </div>
            {['new', 'follow', 'reply', 'warm'].includes(kindOf(l)) && <PutOff className="mt-3" onDone={(m, label) => { mark(l.id, m); toast(label); }} />}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 gap-4 [overflow-wrap:anywhere] *:min-w-0 md:grid-cols-2 md:items-start">
        <div className="min-w-0 space-y-4">
          <Section icon={Contact} title="كيفاش نوصلولهم">
            {ways.length ? <Ways lead={l} /> : <p className="text-muted">ما عندنا حتى رقم ولا صفحة، زيدهم من «تعديل»</p>}
          </Section>
          <Section icon={MessageSquareText} title="الرسائل" right={!isJO(l) && <Button variant="ghost" loading={busy || !!l.aiPending} onClick={rewrite} className="!min-h-11 !px-3 text-sm"><Sparkles className="size-4" />ابحث عليهم أكثر</Button>}>
            {l.aiPending && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">راه يكتب، تبان وحدها بعد دقيقة ولا زوج</p>}
            {wrongDialect(l) && !l.aiPending && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">المسودة القديمة كانت بلهجة أخرى، ما نستعملوهاش. الرسائل اللي تحت مكتوبة باللهجة الصحيحة</p>}
            {!versions.length ? <p className="text-muted">مازال ما عندنا حاجة صحيحة نقولوها عليهم. {isJO(l) ? 'اكتبها بيدك من صفحة الإرسال' : '«ابحث عليهم أكثر» يجيبها'}</p> : (
              <div className="space-y-4">
                {versions.map(([v, m]) => (
                  <div key={v}><div className="mb-1 flex items-center justify-between"><h3 className="font-bold">رسالة {v}</h3>
                    <button onClick={() => copy(m)} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-bold text-brand"><Copy className="size-4" />نسخ</button></div>
                    <p data-raw="" className="whitespace-pre-wrap rounded-xl border border-navy/10 p-3 text-base leading-relaxed">{m}</p></div>
                ))}
                {lines.length > 0 && <div><h3 className="mb-1 font-bold">سطور لقاها عليهم</h3>
                  <ul className="space-y-2">{lines.map((x, i) => <li key={i} className="rounded-xl bg-sand p-3 text-sm"><div className="text-base">{plain(x.line)}</div>{x.source && <div className="mt-1 text-muted">المصدر: {plain(x.source)}</div>}</li>)}</ul></div>}
                <div><h3 className="mb-1 font-bold">المتابعات</h3>
                  <ol className="space-y-2">{fus.map(i => <li key={i} className="whitespace-pre-wrap rounded-xl border border-navy/10 p-3 leading-relaxed"><b>{i + 1}.</b> {buildFollowup(l, i, { name: me })}</li>)}</ol></div>
                {callTxt && <div>
                  <button onClick={() => setShowCall(s => !s)} aria-expanded={showCall} className="flex min-h-11 w-full items-center justify-between font-bold">كلام المكالمة<ChevronDown className={`size-5 transition ${showCall ? 'rotate-180' : ''}`} /></button>
                  {showCall && <p className="whitespace-pre-wrap rounded-xl bg-sand p-3 leading-relaxed">{callTxt}</p>}</div>}
              </div>
            )}
          </Section>
          <Section icon={Megaphone} title="الإعلانات">
            <div className="space-y-3">
              <AdsBadge lead={l} />
              <AdText lead={l} />
              <div className="flex flex-wrap items-center gap-2">
                <a href={adsLibUrl(l)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-bold text-brand"><ExternalLink className="size-4" />شوف في مكتبة الإعلانات</a>
                <CheckAdsButton lead={l} label={l.adsAt ? 'عاود افحص' : 'افحص الإعلانات'} className="ms-auto" />
              </div>
            </div>
          </Section>
        </div>

        <div className="min-w-0 space-y-4">
          <ResearchFacts lead={l} />
          <Section icon={Target} title="علاش مناسبة">
            <div className="space-y-2 text-base">
              {l.score && <div className="flex items-center gap-2"><Badge tone="teal">{l.score} من 100</Badge><span className="text-sm text-muted">درجة المناسبة</span></div>}
              {gapOf(l) && <p><b>وين راهي تروح الحجوزات:</b> {gapOf(l)}</p>}
              {audit && AUDIT.filter(([k]) => audit[k]).map(([k, n]) => <p key={k}><b>{n}:</b> {plain(audit[k])}</p>)}
              {audit?.est && <p className="rounded-xl bg-sand p-2 text-sm"><b>تقدير داخلي:</b> {plain(audit.est)}</p>}
              {l.lastActive && <p><b>آخر نشاط:</b> {l.lastActive}</p>}
              {!l.score && !gapOf(l) && !audit && !l.lastActive && <p className="text-muted">ما كان حتى معلومة مازال</p>}
            </div>
          </Section>
          <Section icon={History} title="السجل">
            {events.length ? <ol className="space-y-3 border-s-2 border-navy/10 ps-4">
              {events.map((e, i) => <li key={i} className="relative"><span className="absolute -start-[calc(1.3125rem+1px)] top-1.5 size-2.5 rounded-full bg-teal" />
                <div className="text-xs text-muted">{e.d ? when(e.d, t) : 'ملاحظة'}</div><div className="whitespace-pre-wrap text-base">{e.t}</div></li>)}
            </ol> : <p className="text-muted">ما كان والو في السجل مازال</p>}
          </Section>

          <Section icon={Info} title="المعلومات" right={<Button variant="ghost" onClick={() => setEdit(true)} className="!min-h-11 !px-3 text-sm"><Pencil className="size-4" />تعديل</Button>}>
            <dl className="space-y-2 text-base">
              {FIELDS.filter(([k]) => l[k]).map(([k, n, ty, o]) => <div key={k} className="flex gap-3"><dt className="w-28 shrink-0 text-muted">{n}</dt><dd className="min-w-0 flex-1 whitespace-pre-wrap break-words">{ty === 'select' ? (o.find(x => x[0] === l[k]) || [0, l[k]])[1] : ty === 'tel' ? <bdi dir="ltr">{l[k]}</bdi> : l[k]}</dd></div>)}
            </dl>
          </Section>

          <Card className="border-red-100">
            {!confirm ? <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}><Trash2 className="size-5" />احذف العيادة</Button> : (
              <div className="space-y-3"><p className="font-bold text-red-700">متأكد؟ ما ترجعش من بعد</p>
                <div className="flex gap-2"><Button variant="danger" className="flex-1" onClick={remove}>إيه، احذف</Button><Button variant="ghost" className="flex-1" onClick={() => setConfirm(false)}>لا</Button></div></div>
            )}
          </Card>
        </div>
      </div>

      <EditSheet key={l.id + (edit ? 1 : 0)} open={edit} lead={l} onClose={() => setEdit(false)}
        onSave={async f => { try { await updateLead({ id: l.id, ...f }); toast('تحفظت'); setEdit(false); } catch (e) { toast(e.message, 'error'); } }} />
      {ui}
    </div>
  );
}

function EditSheet({ open, lead, onClose, onSave }) {
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, lead[k] || ''])));
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const changed = () => Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== (lead[k] || ''))); // only what was touched: a reply coming in meanwhile is kept
  return (
    <Sheet open={open} onClose={onClose} title="تعديل المعلومات">
      <form onSubmit={e => { e.preventDefault(); onSave(changed()); }} className="space-y-4">
        {FIELDS.map(([k, n, ty, opts]) => (
          <Field key={k} label={n}>
            {ty === 'area' ? <Textarea rows={3} value={f[k]} onChange={set(k)} />
              : ty === 'select' ? <Select value={f[k]} onChange={set(k)}>{opts.map(([v, o]) => <option key={v} value={v}>{o}</option>)}</Select>
              : <Input type={ty === 'date' ? 'date' : ty === 'tel' ? 'tel' : ty === 'email' ? 'email' : 'text'} dir={['tel', 'email'].includes(ty) || ['instagram', 'facebook', 'website', 'maps'].includes(k) ? 'ltr' : undefined} value={f[k]} onChange={set(k)} />}
          </Field>
        ))}
        <Button type="submit" variant="primary" className="w-full">حفظ</Button>
      </form>
    </Sheet>
  );
}
