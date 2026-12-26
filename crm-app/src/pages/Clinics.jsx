import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, List, Columns3, CalendarClock, Building2, Megaphone } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Button, Badge, Chip, Empty, Input, Select, Spinner, useToast } from '../ui.jsx';
import { LEAD_STAGES, STAGE_LABEL, STAGE_TONE, stageLabel, NEW, today, adsState, adsStale, cnt, ls, marketOf, DZ_MARKET, GULF_MARKET, JO_MARKET, JO, say, norm, when } from '../lib.js';
import { kindOf, waysOf } from '../flow.js';
import { LOOK } from '../channels.jsx';
import { useStage } from '../stage.jsx';
import AddSheet from '../add.jsx';

const PAGE = 60;
const name = l => l.business || 'بلا اسم';
const digits = v => String(v || '').replace(/\D/g, '');

function Meta({ l }) {
  const late = l.next && l.next <= today();
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      {l.city && <span>{l.city}</span>}
      {l.next && ['follow', 'warm', 'reply', 'call'].includes(kindOf(l)) && <span className={'inline-flex items-center gap-1 ' + (late ? 'font-bold text-amber-700' : '')}><CalendarClock className="size-4" />{l.next < today() ? 'متأخرة · ' : ''}{when(l.next)}</span>}
      {adsState(l) !== 'unknown' && <span className={adsState(l) === 'yes' ? 'font-bold text-emerald-700' : 'text-red-700'}>{adsState(l) === 'yes' ? 'إعلانها شغال' : 'بلا إعلان'}</span>}
      <span className="inline-flex gap-1" aria-hidden="true">{waysOf(l).filter(w => w.msg && !w.dead).map(w => { const I = LOOK[w.k].icon; return <I key={w.k} className="size-4" />; })}</span>
    </div>
  );
}

export default function Clinics() {
  const { leads, loading, checkAds } = useStore(), nav = useNavigate(), toast = useToast(), { move, ui, bar } = useStage();
  const [q, setQ] = useState(''), [market, setMarketState] = useState(() => ls.get('crm.market')), [stage, setStage] = useState('');
  const [view, setView] = useState(() => (window.innerWidth >= 768 ? 'board' : 'list')), [onlyAds, setOnlyAds] = useState(false), [add, setAdd] = useState(false), [over, setOver] = useState(''), [shown, setShown] = useState(PAGE);
  const setMarket = m => { setMarketState(m); ls.set('crm.market', m); };

  const base = useMemo(() => {
    const s = norm(q), d = digits(q);
    return leads.filter(l => (!market || marketOf(l) === market) && (!onlyAds || adsState(l) === 'yes') &&
      ((!s && !d) || (s && norm(`${l.business} ${l.owner || ''} ${l.city || ''} ${l.instagram || ''}`).includes(s)) || (d.length >= 4 && [l.phone, l.whatsapp].some(p => digits(p).includes(d.replace(/^0/, ''))))))
      .sort((a, b) => (b.updated || b.created || '').localeCompare(a.updated || a.created || ''));
  }, [leads, q, market, onlyAds]);
  const of = s => base.filter(l => (l.stage || NEW) === s), rows = stage ? of(stage) : base;

  const checkAll = async () => {
    const ids = rows.filter(l => adsStale(l) && !l.adsPending).map(l => l.id);
    if (!ids.length) return toast('كامل العيادات مفحوصين');
    if (!window.confirm(say(`نفحصو إعلانات ${cnt(ids.length, 'clinic')}؟`))) return;
    try { await checkAds(ids); toast('الفحص بدا، النتائج تبان وحدها'); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">العيادات <span className="text-base font-bold text-muted">({base.length})</span></h1>
        <div className="ms-auto flex items-center gap-2">
          <div className="flex rounded-2xl border border-navy/10 bg-white p-1">
            {[['list', 'قائمة', List], ['board', 'لوحة', Columns3]].map(([v, t, I]) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ' + (view === v ? 'bg-navy text-white' : 'text-muted')}><I className="size-4" />{t}</button>
            ))}
          </div>
          <Button variant="primary" onClick={() => setAdd(true)}><Plus className="size-5" />عيادة</Button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={e => { setQ(e.target.value); setShown(PAGE); }} aria-label="حوس على عيادة" placeholder="حوس بالاسم ولا المدينة ولا الرقم" className="ps-12" />
      </div>

      <div className="flex flex-wrap gap-2">
        {!JO && [['', 'الكل'], [DZ_MARKET, DZ_MARKET], [GULF_MARKET, GULF_MARKET], ...(market === JO_MARKET || leads.some(l => marketOf(l) === JO_MARKET) ? [[JO_MARKET, JO_MARKET]] : [])].map(([v, t]) => <Chip key={v} selected={market === v} onClick={() => setMarket(v)}>{t}</Chip>)}
        <Chip selected={onlyAds} onClick={() => setOnlyAds(o => !o)}>إعلانها شغال</Chip>
        <Button variant="ghost" onClick={checkAll} className="ms-auto"><Megaphone className="size-5" />افحص الإعلانات</Button>
      </div>
      {view === 'list' && <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        <Chip selected={!stage} onClick={() => setStage('')} className="shrink-0">الكل {base.length}</Chip>
        {LEAD_STAGES.map(s => <Chip key={s} selected={stage === s} onClick={() => { setStage(stage === s ? '' : s); setShown(PAGE); }} className="shrink-0">{STAGE_LABEL[s]} {of(s).length}</Chip>)}
      </div>}
      {bar}

      {loading ? <div className="grid place-items-center py-16 text-brand"><Spinner className="size-8" /></div>
        : !leads.length ? <Empty icon={Building2} title="ما عندك حتى عيادة مازال" hint="زيد وحدة بيدك ولا خلي «جيب عيادات» يلقاهملك"><Button variant="primary" onClick={() => setAdd(true)}><Plus className="size-5" />زيد عيادة</Button></Empty>
        : view === 'list' ? (
          rows.length ? (
            <>
              <ul className="space-y-2" data-testid="clinic-rows">
                {rows.slice(0, shown).map(l => (
                  <li key={l.id}>
                    <button onClick={() => nav('/clinic/' + l.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-navy/5 bg-white p-4 text-start shadow-soft active:scale-[.99]">
                      <div className="min-w-0 flex-1"><div className="truncate text-lg font-bold">{name(l)}</div><Meta l={l} /></div>
                      <Badge tone={STAGE_TONE[l.stage] || 'gray'} className="shrink-0">{stageLabel(l.stage || NEW)}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
              {rows.length > shown && <Button variant="ghost" className="w-full" onClick={() => setShown(n => n + PAGE)}>زيد وريني ({rows.length - shown})</Button>}
            </>
          ) : <Empty title="ما لقينا والو" hint="بدل البحث ولا الفلتر" />
        ) : (
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0" data-testid="board">
            {LEAD_STAGES.map(s => {
              const col = of(s);
              return (
                <section key={s} data-stage={s}
                  onDragOver={e => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver('')}
                  onDrop={e => { e.preventDefault(); setOver(''); move(leads.find(x => x.id === e.dataTransfer.getData('text/plain')), s); }}
                  className={'w-72 shrink-0 rounded-2xl p-2 ' + (over === s ? 'bg-teal/20' : 'bg-sand/70')}>
                  <h3 className="flex items-center justify-between px-2 py-2 font-extrabold">{STAGE_LABEL[s]}<Badge tone={STAGE_TONE[s]}>{col.length}</Badge></h3>
                  <div className="space-y-2">
                    {col.slice(0, shown).map(l => (
                      <div key={l.id} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; }} className="rounded-xl border border-navy/5 bg-white p-3 shadow-soft md:cursor-grab">
                        <button onClick={() => nav('/clinic/' + l.id)} className="block min-h-11 w-full text-start"><div className="font-bold [overflow-wrap:anywhere]">{name(l)}</div><Meta l={l} /></button>
                        <Select aria-label="بدل المرحلة" value={l.stage || NEW} onChange={e => move(l, e.target.value)} className="mt-2 !min-h-11 text-sm md:hidden">
                          {LEAD_STAGES.map(x => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}
                        </Select>
                      </div>
                    ))}
                    {col.length > shown && <button onClick={() => setShown(n => n + PAGE)} className="min-h-11 w-full text-sm font-bold text-muted">زيد وريني ({col.length - shown})</button>}
                    {!col.length && <div className="py-6 text-center text-sm text-muted">فارغة</div>}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      {ui}
      <AddSheet open={add} onClose={() => setAdd(false)} />
    </div>
  );
}
