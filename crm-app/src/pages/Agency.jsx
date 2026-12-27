// «الوكالة»: the second interface. «اليوم» stays the place to work; this page shows the whole agency and opens its rooms.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ChevronLeft, Clapperboard, GraduationCap, HeartHandshake, Map, Signpost, Users } from 'lucide-react';
import { useStore } from '../store.jsx';
import { api } from '../api.js';
import { atHour, CALL, cnt, gotReply, OFFER, when, WON } from '../lib.js';
import { Card, Spinner } from '../ui.jsx';
import { short, Title } from '../now/bits.jsx';
import { WAYS, waitLink, waysOfAll } from '../ways.jsx';

// The closest thing to a client right now: a real call first, a new message last.
function nearest({ due, ways, offers }) {
  const site = ways.site.waiting, r = due.replies;
  if (due.calls.length) return [`${cnt(due.calls.length, 'call')} تستناك`, 'أكد الموعد وسجل واش صرا', '/focus/call', 'حل المواعيد'];
  if (site.length) return [`${cnt(site.length, 'clinic')} حجزت من الموقع`, 'طلبو المكالمة بروحهم. جاوبهم قبل كلش', waitLink(site), 'جاوبهم دروك'];
  if (r.length) return [`${cnt(r.length, 'reply')} تستنى`, 'اللي جاوبك اليوم أقرب من مية رسالة جديدة', waitLink(r), 'جاوبهم دروك'];
  if (due.warm.length) return [`${cnt(due.warm.length, 'clinic')} هدرو معانا وسكتو`, 'رسالة خفيفة ترجعهم', '/focus/warm', 'رجّعهم'];
  if (due.followups.length) return [`${cnt(due.followups.length, 'fu')} وقتها اليوم`, 'بزاف يردو من المتابعة، ماشي من أول رسالة', '/focus/follow', 'تابعهم'];
  if (due.ready.length) return [`${cnt(due.ready.length, 'clinic')} رسالتها واجدة`, 'كل رسالة فرصة تاع مكالمة', '/focus/go', 'ابعث'];
  if (offers) return [`${cnt(offers, 'clinic')} عندها عرض تاعك`, 'وقت السؤال عليها مازال ما جاش', '/clinics', 'شوفهم'];
  return ['لازمنا عيادات جداد', 'بلا عيادات ما كان والو نبعثوه', '/find', 'جيب عيادات'];
}

const Room = ({ to, icon: I, name, v, hint, tone }) => (
  <Link to={to} className="group flex flex-col gap-3 rounded-3xl border border-navy/5 bg-white p-4 shadow-soft transition hover:-translate-y-0.5 active:scale-[.98] md:p-5">
    <span className="flex items-center justify-between"><span className={`grid size-11 place-items-center rounded-2xl ${tone}`}><I className="size-5" /></span><b className="text-2xl font-extrabold tabular-nums">{v}</b></span>
    <span><b className="block text-lg leading-tight">{name}</b><span className="text-sm text-muted">{hint}</span></span>
  </Link>
);

export default function Agency() {
  const { leads, due, loading } = useStore(), [s, setS] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => { api('pulse').then(setS).catch(() => setBad(true)); }, []);
  if (loading) return <div className="grid place-items-center py-24 text-brand"><Spinner className="size-8" /></div>;
  const ways = waysOfAll(leads), of = st => leads.filter(l => l.stage === st), calls = of(CALL), offers = of(OFFER), won = of(WON).length;
  const [what, why, to, btn] = nearest({ due, ways, offers: offers.length });
  const steps = [['هدرو معانا', leads.filter(gotReply).length], ['مكالمات', calls.length], ['عروض', offers.length], ['زبائن', won]];
  const posts = s ? s.posts.filter(p => p.type !== 'off') : [], wait = bad ? '؟' : '…', plan = [...calls, ...offers].sort((a, b) => String(a.callAt || a.next || '9').localeCompare(String(b.callAt || b.next || '9'))).slice(0, 6);
  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="lux overflow-hidden rounded-3xl p-5 text-white shadow-soft md:p-8" aria-label="الوكالة">
        <h1 className="text-sm font-bold text-[#22D3C5]">الوكالة كاملة</h1>
        <div className="mt-3 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div><p className="text-sm text-white/70">أقرب حاجة لزبون دروك</p><p className="mt-1 text-3xl leading-tight font-extrabold md:text-4xl">{what}</p><p className="mt-1.5 text-white/75">{why}</p></div>
          <Link to={to} className="inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#22D3C5] px-7 text-lg font-extrabold text-[#0B1A2A] transition active:scale-[.98]">{btn}<ChevronLeft className="size-5" /></Link>
        </div>
        <ol className="mt-6 grid grid-cols-4 border-t border-white/12 pt-5">{steps.map(([t, n], i) => <li key={t} className="relative text-center">{i > 0 && <ChevronLeft className="absolute -start-2.5 top-2 size-5 text-white/30" />}<b className={`block text-3xl leading-none font-extrabold tabular-nums ${n ? '' : 'text-white/40'}`}>{n}</b><span className="mt-1.5 block text-xs text-white/70 md:text-sm">{t}</span></li>)}</ol>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <Room to="/now" icon={Clapperboard} tone="bg-teal/15 text-brand" name="المحتوى" v={s ? short(posts.reduce((a, p) => a + p.views, 0)) : wait} hint={s ? (s.sync.on ? `مشاهدة في ${posts.length} منشور` : 'القنوات مازال ما تربطوش') : 'مشاهدات'} />
        <Room to="/now?t=people" icon={Users} tone="bg-violet/10 text-violet" name="الناس" v={s ? s.people.all : wait} hint="جاوبو في الخاص" />
        <Room to="/sources" icon={Signpost} tone="bg-blue/10 text-blue" name="منين يجو" v={ways.site.in} hint="حجز من الموقع" />
        <Room to="/clients" icon={HeartHandshake} tone="bg-emerald-50 text-emerald-700" name="الزبائن" v={s ? s.clients : wait} hint="يخدمو معانا دروك" />
        <Room to="/now?t=learn" icon={GraduationCap} tone="bg-amber-50 text-amber-700" name="التعلّم" v={s ? s.lessons.length : wait} hint="دروس من الأرقام" />
        <Room to="/now?t=road" icon={Map} tone="bg-sand text-navy" name="الطريق" v="عامين" hint="وين رايحين، مرحلة بمرحلة" />
      </div>

      <div className="grid gap-4 *:min-w-0 lg:grid-cols-[3fr_2fr] lg:items-start">
        <Card><Title hint="كل طريق، وشحال وصّل">أي طريق يقربك للزبون</Title>
          <table className="mt-3 w-full text-sm"><thead><tr className="text-xs text-muted"><th className="pb-2 text-start font-bold">الطريق</th>{['وصلنالهم', 'هدرو معانا', 'مكالمة', 'زبون'].map(t => <th key={t} className="px-1 pb-2 text-center font-bold">{t}</th>)}</tr></thead>
            <tbody>{Object.entries(WAYS).map(([k, [name, I]]) => <tr key={k} className="border-t border-navy/5"><td className="py-3 font-bold"><span className="flex items-center gap-2"><I className={`size-4 shrink-0 text-brand ${k === 'out' ? '-scale-x-100' : ''}`} />{name}</span></td>{['in', 'talked', 'calls', 'won'].map(c => <td key={c} className={`px-1 text-center text-lg font-extrabold tabular-nums ${ways[k][c] ? '' : 'text-navy/30'}`}>{ways[k][c]}</td>)}</tr>)}</tbody></table>
        </Card>
        <Card className="flex flex-col gap-2"><Title>المواعيد والعروض</Title>
          {!plan.length && <p className="flex items-center gap-2 py-3 text-sm text-muted"><CalendarClock className="size-5 shrink-0" />مازال ما كان حتى موعد. أول واحد يبان هنا.</p>}
          <div className="divide-y divide-navy/5">{plan.map(l => <Link key={l.id} to={`/clinic/${l.id}`} className="flex min-h-14 items-center gap-3 py-2"><span className="min-w-0 flex-1"><b className="block truncate">{l.business}</b><span className="text-sm text-muted">{l.stage === CALL ? `مكالمة ${when(String(l.callAt || l.next || '').slice(0, 10))} ${atHour(l)}` : `عرض، نسقسيو ${when(l.next)}`}</span></span><ChevronLeft className="size-5 shrink-0 text-muted" /></Link>)}</div>
        </Card>
      </div>
    </div>
  );
}
