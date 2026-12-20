import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, List, Columns3, CalendarClock, Building2, Megaphone } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Button, Badge, Chip, Empty, Field, Input, Select, Sheet, Spinner, useToast } from '../ui.jsx';
import { save } from '../api.js';
import { LEAD_STAGES, STAGE_LABEL, stageLabel, today, adsState, adsStale } from '../lib.js';

const TONE = { 'عميل محتمل': 'gray', 'تواصلنا': 'blue', 'رد علينا': 'violet', 'مكالمة محجوزة': 'amber', 'عرض مرسل': 'amber', 'عميل': 'green', 'ما زبط': 'red' };
const MARKETS = [['', 'الكل'], ['الجزائر', 'الجزائر'], ['الخليج', 'الخليج']];
const ls = { get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } } };
const name = l => l.business || 'بلا اسم';
const fmt = d => { if (!d) return ''; const t = today(); return d < t ? 'متأخرة · ' + d.slice(5) : d === t ? 'اليوم' : d.slice(5); };
const showNext = l => l.next && !['عميل', 'ما زبط'].includes(l.stage);

function Meta({ l }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      {l.city && <span>{l.city}</span>}
      {showNext(l) && <span className={'inline-flex items-center gap-1 ' + (l.next <= today() ? 'font-bold text-amber-700' : '')}><CalendarClock className="size-4" />{fmt(l.next)}</span>}
      {l.score && <span>تقييم {l.score}</span>}
      {adsState(l) !== 'unknown' && <span className={adsState(l) === 'yes' ? 'font-bold text-emerald-700' : 'text-red-700'}>{adsState(l) === 'yes' ? 'تدير إعلانات' : 'بلا إعلانات'}</span>}
    </div>
  );
}

export default function Clinics() {
  const { leads, loading, updateLead, checkAds } = useStore();
  const nav = useNavigate(), toast = useToast();
  const [q, setQ] = useState('');
  const [market, setMarketState] = useState(() => ls.get('crm.market', ''));
  const [stage, setStage] = useState('');
  const [view, setView] = useState(() => (window.innerWidth >= 768 ? 'board' : 'list'));
  const [onlyAds, setOnlyAds] = useState(false);
  const [add, setAdd] = useState(false);
  const [over, setOver] = useState('');
  const setMarket = m => { setMarketState(m); ls.set('crm.market', m); };

  const base = useMemo(() => {
    const s = q.trim().toLowerCase();
    return leads.filter(l => (!market || l.market === market) && (!onlyAds || adsState(l) === 'yes') &&
      (!s || [l.business, l.owner, l.city, l.phone, l.whatsapp].some(v => String(v || '').toLowerCase().includes(s))));
  }, [leads, q, market, onlyAds]);
  const counts = useMemo(() => Object.fromEntries(LEAD_STAGES.map(s => [s, base.filter(l => l.stage === s).length])), [base]);
  const rows = useMemo(() => (stage ? base.filter(l => l.stage === stage) : base)
    .slice().sort((a, b) => (b.updated || b.created || '').localeCompare(a.updated || a.created || '')), [base, stage]);

  const checkAll = async () => {
    const ids = rows.filter(l => adsStale(l) && !l.adsPending).map(l => l.id);
    if (!ids.length) return toast('كل العيادات تفحصت');
    if (!window.confirm(`هذا يفحص ${ids.length} عيادة، تكمل؟`)) return;
    try { await checkAds(ids); toast('الفحص بدا، يوصلك إشعار'); } catch (e) { toast(e.message, 'error'); }
  };
  const move = async (id, st) => {
    const l = leads.find(x => x.id === id);
    if (!l || l.stage === st) return;
    try { await updateLead({ id, stage: st }); toast('تم النقل إلى ' + stageLabel(st)); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">العيادات <span className="text-base font-bold text-muted">({base.length})</span></h1>
        <div className="ms-auto flex items-center gap-2">
          <div className="flex rounded-2xl border border-navy/10 bg-white p-1">
            {[['list', 'قائمة', List], ['board', 'لوحة', Columns3]].map(([v, t, I]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
                className={'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ' + (view === v ? 'bg-navy text-white' : 'text-muted')}><I className="size-4" />{t}</button>
            ))}
          </div>
          <Button variant="brand" onClick={() => setAdd(true)}><Plus className="size-5" />عيادة</Button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={e => setQ(e.target.value)} placeholder="دوّر بالاسم أو المدينة أو الرقم" className="ps-12" />
      </div>

      <div className="flex flex-wrap gap-2">
        {MARKETS.map(([v, t]) => <Chip key={v} selected={market === v} onClick={() => setMarket(v)}>{t}</Chip>)}
        <Chip selected={onlyAds} onClick={() => setOnlyAds(o => !o)}>تدير إعلانات</Chip>
        <Button variant="ghost" onClick={checkAll} className="ms-auto"><Megaphone className="size-5" />افحص الإعلانات للكل</Button>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        <Chip selected={!stage} onClick={() => setStage('')} className="shrink-0">الكل {base.length}</Chip>
        {LEAD_STAGES.map(s => <Chip key={s} selected={stage === s} onClick={() => setStage(stage === s ? '' : s)} className="shrink-0">{STAGE_LABEL[s]} {counts[s]}</Chip>)}
      </div>

      {loading ? <div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div>
        : !leads.length ? <Empty icon={Building2} title="ما عندك عيادات للحين" hint="ضيف عيادة بيدك، أو استعمل «جيب عيادات» ليلقاها لك."><Button variant="brand" onClick={() => setAdd(true)}><Plus className="size-5" />ضيف عيادة</Button></Empty>
        : view === 'list' ? (
          rows.length ? (
            <ul className="space-y-2" data-testid="clinic-rows">
              {rows.map(l => (
                <li key={l.id}>
                  <button onClick={() => nav('/clinic/' + l.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-navy/5 bg-white p-4 text-start shadow-soft active:scale-[.99]">
                    <div className="min-w-0 flex-1"><div className="truncate text-lg font-bold">{name(l)}</div><Meta l={l} /></div>
                    <Badge tone={TONE[l.stage] || 'gray'}>{stageLabel(l.stage)}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          ) : <Empty title="ما لقينا شي" hint="غيّر البحث أو الفلتر." />
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0" data-testid="board">
            {LEAD_STAGES.map(s => {
              const col = base.filter(l => l.stage === s).sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
              return (
                <section key={s} data-stage={s}
                  onDragOver={e => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver('')}
                  onDrop={e => { e.preventDefault(); setOver(''); move(e.dataTransfer.getData('text/plain'), s); }}
                  className={'w-72 shrink-0 rounded-2xl p-2 ' + (over === s ? 'bg-teal/20' : 'bg-sand/70')}>
                  <h3 className="flex items-center justify-between px-2 py-2 font-extrabold">{STAGE_LABEL[s]}<Badge tone={TONE[s]}>{col.length}</Badge></h3>
                  <div className="space-y-2">
                    {col.map(l => (
                      <div key={l.id} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; }}
                        className="rounded-xl border border-navy/5 bg-white p-3 shadow-soft md:cursor-grab">
                        <button onClick={() => nav('/clinic/' + l.id)} className="block w-full min-h-11 text-start"><div className="font-bold">{name(l)}</div><Meta l={l} /></button>
                        <Select aria-label="نقل" value={l.stage} onChange={e => move(l.id, e.target.value)} className="mt-2 !min-h-11 text-sm md:hidden">
                          {LEAD_STAGES.map(x => <option key={x} value={x}>{x === l.stage ? 'نقل: ' : 'نقل إلى '}{STAGE_LABEL[x]}</option>)}
                        </Select>
                      </div>
                    ))}
                    {!col.length && <div className="py-6 text-center text-sm text-muted">فاضية</div>}
                  </div>
                </section>
              );
            })}
          </div>
        )}

      <AddSheet open={add} onClose={() => setAdd(false)} onDone={id => { setAdd(false); toast('تمت الإضافة'); nav('/clinic/' + id); }} />
    </div>
  );
}

function AddSheet({ open, onClose, onDone }) {
  const { refresh } = useStore(), toast = useToast();
  const blank = { business: '', city: '', market: ls.get('crm.market', '') || 'الجزائر', whatsapp: '', instagram: '', facebook: '' };
  const [f, setF] = useState(blank), [busy, setBusy] = useState(false);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const submit = async e => {
    e.preventDefault();
    if (!f.business.trim()) return toast('اكتب اسم العيادة', 'error');
    setBusy(true);
    try {
      const r = await save('leads', { ...f, business: f.business.trim(), instagram: f.instagram.replace(/^@/, '').trim(), stage: 'عميل محتمل', source: 'يدوي' });
      await refresh(); setF(blank); onDone(r.id);
    } catch (er) { toast(er.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="عيادة جديدة">
      <form onSubmit={submit} className="space-y-4">
        <Field label="اسم العيادة"><Input value={f.business} onChange={set('business')} autoFocus /></Field>
        <Field label="المدينة"><Input value={f.city} onChange={set('city')} /></Field>
        <Field label="السوق"><Select value={f.market} onChange={set('market')}><option>الجزائر</option><option>الخليج</option></Select></Field>
        <Field label="واتساب"><Input type="tel" dir="ltr" value={f.whatsapp} onChange={set('whatsapp')} /></Field>
        <Field label="إنستغرام (بدون @)"><Input dir="ltr" value={f.instagram} onChange={set('instagram')} /></Field>
        <Field label="صفحة فيسبوك"><Input dir="ltr" value={f.facebook} onChange={set('facebook')} /></Field>
        <Button type="submit" variant="brand" loading={busy} className="w-full">حفظ</Button>
      </form>
    </Sheet>
  );
}
