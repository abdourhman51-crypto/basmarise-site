// «الوكالة»: the second interface. «اليوم» stays the place to work; this page shows the whole agency and opens its rooms.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from '../icons.jsx';
import { useStore } from '../store.jsx';
import { api } from '../api.js';
import { atHour, CALL, cnt, gotReply, OFFER, when, WON } from '../lib.js';
import { Card, Spinner } from '../ui.jsx';
import { short, Title } from '../now/bits.jsx';
import { Nothing, Office, Prop, RoadTo } from '../toon.jsx';
import { WAYS, waitLink, waysOfAll } from '../ways.jsx';

// The closest thing to a client right now: a real call first, a new message last.
function nearest({ due, ways, offers }) {
  const site = ways.site.waiting, r = due.replies;
  if (due.calls.length) return [`${cnt(due.calls.length, 'call')} تستناك`, 'أكد الموعد وسجل واش صرا', '/focus/call', 'حل المواعيد', 'call'];
  if (site.length) return [`${cnt(site.length, 'clinic')} حجزت من الموقع`, 'طلبو المكالمة بروحهم. جاوبهم قبل كلش', waitLink(site), 'جاوبهم دروك', 'reply'];
  if (r.length) return [`${cnt(r.length, 'reply')} تستنى`, 'اللي جاوبك اليوم أقرب من مية رسالة جديدة', waitLink(r), 'جاوبهم دروك', 'reply'];
  if (due.warm.length) return [`${cnt(due.warm.length, 'clinic')} هدرو معانا وسكتو`, 'رسالة خفيفة ترجعهم', '/focus/warm', 'رجّعهم', 'send'];
  if (due.followups.length) return [`${cnt(due.followups.length, 'fu')} وقتها اليوم`, 'بزاف يردو من المتابعة، ماشي من أول رسالة', '/focus/follow', 'تابعهم', 'send'];
  if (due.ready.length) return [`${cnt(due.ready.length, 'clinic')} رسالتها واجدة`, 'كل رسالة فرصة تاع مكالمة', '/focus/go', 'ابعث', 'send'];
  if (offers) return [`${cnt(offers, 'clinic')} عندها عرض تاعك`, 'وقت السؤال عليها مازال ما جاش', '/clinics', 'شوفهم', 'send'];
  return ['لازمنا عيادات جداد', 'بلا عيادات ما كان والو نبعثوه', '/find', 'جيب عيادات', 'find'];
}

const Room = ({ to, prop, name, v, hint }) => (
  <Link to={to} className="flex items-center gap-3 rounded-3xl border border-navy/5 bg-white p-3.5 shadow-soft transition hover:-translate-y-0.5 active:scale-[.98] max-xl:flex-col max-xl:items-start xl:p-5">
    <span className="flex w-full items-center justify-between xl:w-auto"><Prop name={prop} className="size-14 shrink-0 xl:size-16" /><b className="toon-type text-3xl leading-none tabular-nums xl:hidden">{v}</b></span>
    <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{name}</b><span className="block text-sm leading-snug text-muted">{hint}</span></span>
    <b className="toon-type hidden text-3xl leading-none tabular-nums xl:block">{v}</b>
  </Link>
);

export default function Agency() {
  const { leads, due, loading } = useStore(), [s, setS] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => { api('pulse').then(setS).catch(() => setBad(true)); }, []);
  if (loading) return <div className="grid place-items-center py-24 text-brand"><Spinner className="size-8" /></div>;
  const ways = waysOfAll(leads), of = st => leads.filter(l => l.stage === st), calls = of(CALL), offers = of(OFFER), won = of(WON).length;
  const [what, why, to, btn, mood] = nearest({ due, ways, offers: offers.length });
  const steps = [['هدرو معانا', leads.filter(gotReply).length], ['مكالمات', calls.length], ['عروض', offers.length], ['زبائن', won]];
  const posts = s ? s.posts.filter(p => p.type !== 'off') : [], wait = bad ? '؟' : '…', plan = [...calls, ...offers].sort((a, b) => String(a.callAt || a.next || '9').localeCompare(String(b.callAt || b.next || '9'))).slice(0, 6);
  return (
    <div className="flex flex-col gap-4 pb-6">
      <section className="lux overflow-hidden rounded-3xl text-white shadow-soft" aria-label="الوكالة">
        <div className="lg:grid lg:grid-cols-[1fr_minmax(0,26rem)]">
          <Office mood={mood} papers={due.replies.length + due.calls.length + due.warm.length + due.followups.length} won={won} className="block h-auto w-full lg:order-2 lg:m-4 lg:ms-0 lg:self-center lg:w-[calc(100%-1rem)] lg:rounded-2xl lg:ring-3 lg:ring-[#120C28]" />
          <div className="flex flex-col gap-4 p-5 lg:justify-center lg:p-8">
            <div><h1 className="text-sm font-bold text-[#22D3C5]">أقرب حاجة لزبون دروك</h1><p className="toon-type mt-1 text-4xl leading-tight md:text-[2.75rem]">{what}</p><p className="mt-1 leading-relaxed text-white/80">{why}</p></div>
            <Link to={to} className="press inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#22D3C5] px-7 text-lg font-extrabold text-[#0B1A2A] lg:self-start">{btn}<ChevronLeft className="size-5" /></Link>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 pb-5 md:px-8 md:pb-7"><RoadTo steps={steps} /></div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <Room to="/now" prop="content" name="المحتوى" v={s ? short(posts.reduce((a, p) => a + p.views, 0)) : wait} hint={s ? (s.sync.on ? `مشاهدة في ${posts.length} منشور` : 'ناقص مفتاح زيرنيو باش نجيبو الأرقام') : 'مشاهدات'} />
        <Room to="/now?t=people" prop="people" name="الناس" v={s ? s.people.all : wait} hint="جاوبو في الخاص" />
        <Room to="/sources" prop="sources" name="منين يجو" v={ways.site.in} hint="حجز من الموقع" />
        <Room to="/clients" prop="clients" name="الزبائن" v={s ? s.clients : wait} hint="يخدمو معانا دروك" />
        <Room to="/now?t=learn" prop="learn" name="التعلّم" v={s ? s.lessons.length : wait} hint="دروس من الأرقام" />
        <Room to="/now?t=road" prop="road" name="الطريق" v="عامين" hint="وين رايحين، مرحلة بمرحلة" />
      </div>

      <div className="grid gap-4 *:min-w-0 lg:grid-cols-[3fr_2fr] lg:items-start">
        <Card><Title hint="كل طريق، وشحال وصّل">أي طريق يقربك للزبون</Title>
          <table className="mt-3 w-full text-sm"><thead><tr className="text-xs text-muted"><th className="pb-2 text-start font-bold">الطريق</th>{['وصلنالهم', 'هدرو معانا', 'مكالمة', 'زبون'].map(t => <th key={t} className="px-1 pb-2 text-center font-bold">{t}</th>)}</tr></thead>
            <tbody>{Object.entries(WAYS).map(([k, [name, I]]) => <tr key={k} className="border-t border-navy/5"><td className="py-3 font-bold"><span className="flex items-center gap-2"><I className={`size-4 shrink-0 text-brand ${k === 'out' ? '-scale-x-100' : ''}`} />{name}</span></td>{['in', 'talked', 'calls', 'won'].map(c => <td key={c} className={`px-1 text-center text-lg font-extrabold tabular-nums ${ways[k][c] ? '' : 'text-navy/30'}`}>{ways[k][c]}</td>)}</tr>)}</tbody></table>
        </Card>
        <Card className="flex flex-col gap-2"><Title>المواعيد والعروض</Title>
          {!plan.length && <Nothing prop="phone">مازال ما كان حتى موعد. أول واحد يبان هنا.</Nothing>}
          <div className="divide-y divide-navy/5">{plan.map(l => <Link key={l.id} to={`/clinic/${l.id}`} className="flex min-h-14 items-center gap-3 py-2"><span className="min-w-0 flex-1"><b className="block truncate">{l.business}</b><span className="text-sm text-muted">{l.stage === CALL ? `مكالمة ${when(String(l.callAt || l.next || '').slice(0, 10))} ${atHour(l)}` : `عرض، نسقسيو ${when(l.next)}`}</span></span><ChevronLeft className="size-5 shrink-0 text-muted" /></Link>)}</div>
        </Card>
      </div>
    </div>
  );
}
