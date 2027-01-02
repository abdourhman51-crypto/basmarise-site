import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, CheckCircle2, Clock } from '../icons.jsx';
import { Button, Card, Chip, Input, useToast } from '../ui.jsx';
import { find } from '../api.js';
import { useStore } from '../store.jsx';
import { cnt, DZ_MARKET, GULF_MARKET, JO_MARKET, JO } from '../lib.js';
import { broughtBy, CITIES, FIND_MAX, finding, marketFor, nextCity, noteFind, readFinds } from '../supply.jsx';
import AddSheet from '../add.jsx';

const kind = 'أسنان', COUNTS = [10, 20, FIND_MAX];
// "all": the whole of Algeria, or one Gulf country (the finder looks for a country's clinics when it gets its name)
const WIDE = { [DZ_MARKET]: ['كامل الجزائر'], [GULF_MARKET]: ['السعودية', 'الإمارات', 'الكويت', 'قطر', 'البحرين', 'عمان'], [JO_MARKET]: ['كامل الأردن'] };
const ago = t => {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4)), h = Math.round(m / 60);
  return m < 1 ? 'دروك' : m < 60 ? `من ${m} دقيقة` : h < 24 ? `من ${h} ساعة` : `من ${cnt(Math.round(h / 24), 'day')}`;
};
const Group = ({ title, children }) => <div><div className="mb-2 text-sm font-bold">{title}</div><div className="flex flex-wrap gap-2">{children}</div></div>;

export default function Find() {
  const { settings, search, sync, leads } = useStore(), nav = useNavigate(), toast = useToast();
  const [market, setMarket] = useState(JO ? JO_MARKET : settings.market === GULF_MARKET ? GULF_MARKET : DZ_MARKET), [finds, setFinds] = useState(readFinds);
  const [place, setPlace] = useState(() => ({ city: nextCity(marketFor(settings), readFinds()) })); // { city, all, typed }
  const [count, setCount] = useState(FIND_MAX), [busy, setBusy] = useState(false), [run, setRun] = useState(() => finding()), [sheet, setSheet] = useState(false);
  const pickMarket = m => { setMarket(m); setPlace({ city: nextCity(m, finds) }); };
  const start = async () => {
    const city = String(place.city || '').trim();
    if (!city) return toast('اكتب اسم المدينة', 'error');
    setBusy(true);
    try {
      await find({ market, city: city === WIDE[DZ_MARKET][0] ? '' : city, all: !!place.all, kind, count });
      const next = noteFind({ market, city, all: !!place.all, kind, count }); setFinds(next); setRun(next[0]); if (JO) sync().catch(() => { /* next time */ });
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const chip = (city, all) => <Chip key={city} selected={!place.typed && place.city === city} onClick={() => setPlace({ city, all })}>{city}</Chip>;

  const got = f => JO || !f ? null : broughtBy(f, finds, leads), last = got(run || finds[0]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div><h1 className="text-2xl font-extrabold">جيب عيادات</h1><p className="mt-1 leading-relaxed text-muted">{JO ? 'يحوس على عيادات في خرائط جوجل، يجيب أرقامها وصفحاتها، ومن بعد يفحص شكون فيهم عندها إعلان شغال' : 'يحوس على عيادات عندها إعلان شغال دروك، يجيب أرقامها وصفحاتها، ويوصلك إشعار في تيليجرام كي يكمل'}</p>{JO && search && <p className="mt-1 text-sm font-bold">{search.left ? `باقيلك ${search.left} بحوث اليوم` : 'كملت بحوث اليوم، غدوة يتجددو'}</p>}</div>

      {JO && search?.last && !search.running.length && <Card className="!py-3 text-sm font-bold" data-testid="last-find">{!search.last.ok ? `البحث في ${search.last.city} ما كملش، عاود جرب` : search.last.added ? `آخر بحث في ${search.last.city}: زادو ${cnt(search.last.added, 'clinic')}` : `آخر بحث في ${search.last.city}: ما لقينا حتى عيادة جديدة، جرب مدينة أخرى`}</Card>}

      {!JO && last !== null && <Card className="!py-3 text-sm font-bold" data-testid="last-find">{last ? `آخر بحث في ${(run || finds[0]).city}: زادو ${cnt(last, 'clinic')}` : `آخر بحث في ${(run || finds[0]).city} كمل وما جاب حتى عيادة جديدة. جرب مدينة أخرى ولا البلاد كامل`}</Card>}

      {(JO && search ? search.running.length > 0 && (run || search.running[0]) : run && last === null) ? (
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-12 text-brand" />
          <div><div className="text-xl font-extrabold">راه يحوس في {(run || search.running[0]).city}</div><p className="mt-1 text-muted">ياخذ من 3 حتى 8 دقايق. {JO ? 'خلي التطبيق مفتوح ولا ارجعلو من بعد، العيادات تدخل وحدها' : 'العيادات تدخل وحدها لقائمة الإرسال، تقدر تسكر التطبيق'}</p></div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center"><Button size="lg" onClick={() => nav('/')}>رجوع لليوم</Button>{!JO && <Button size="lg" variant="ghost" onClick={() => { setRun(null); setPlace({ city: nextCity(market, finds) }); }}>بحث آخر</Button>}</div>
        </Card>
      ) : (
        <Card className="space-y-5">
          {!JO && <Group title="وين">{[DZ_MARKET, GULF_MARKET].map(m => <Chip key={m} selected={market === m} onClick={() => pickMarket(m)}>{m}</Chip>)}</Group>}
          <Group title="المدينة">{CITIES[market].map(c => chip(c, false))}<Chip selected={!!place.typed} onClick={() => setPlace({ city: '', typed: true })}>مدينة أخرى</Chip></Group>
          {place.typed && <Input autoFocus aria-label="اسم المدينة" placeholder="اكتب اسم المدينة" value={place.city} onChange={e => setPlace({ city: e.target.value, typed: true })} />}
          <Group title={market !== GULF_MARKET ? 'ولا البلاد كامل' : 'ولا دولة كاملة'}>{WIDE[market].map(c => chip(c, true))}</Group>
          <Group title="شحال من عيادة">{COUNTS.map(n => <Chip key={n} selected={count === n} onClick={() => setCount(n)} className="min-w-16 text-center">{n}</Chip>)}</Group>
          <Button size="lg" className="w-full" loading={busy} onClick={start}><Search className="size-5" />{place.city ? `حوس في ${place.city}` : 'ابدا البحث'}</Button>
        </Card>
      )}

      <Button variant="ghost" className="w-full" onClick={() => setSheet(true)}><Plus className="size-5" />زيد عيادة بيدك</Button>

      {finds.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-extrabold">وين حوست من قبل</h2>
          <Card className="divide-y divide-navy/5 !p-0">{finds.slice(0, 8).map(f => <div key={f.date} className="flex items-center gap-3 px-4 py-3"><Clock className="size-4 shrink-0 text-muted" /><span className="min-w-0 flex-1 font-bold">{f.city}{f.kind && f.kind !== 'الكل' ? ` · ${f.kind}` : ''}</span><span className="text-sm text-muted">{got(f) !== null && <b className="text-navy">{got(f) ? '+' + got(f) : 'والو'} · </b>}{ago(f.date)}</span></div>)}</Card>
        </section>
      )}
      <AddSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}
