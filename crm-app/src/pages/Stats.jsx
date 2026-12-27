// What works and what doesn't, from the real numbers only.
import { Link } from 'react-router-dom';
import { Lightbulb, BarChart3 } from '../icons.jsx';
import { useStore } from '../store.jsx';
import { Card, Empty, ProgressBar, Spinner } from '../ui.jsx';
import { CALL, CH, CH_ORDER, chOf, cnt, VERSIONS, DZ_MARKET, GULF_MARKET, JO_MARKET, JO, gotReply, insights, isNew, LOST, marketOf, OFFER, reachable, replyBy, oldWords, versionOf, WON, adsState } from '../lib.js';
import { target } from '../flow.js';
import { Days } from '../chart.jsx';

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const FEW = 20; // under this many messages a rate says little
const Title = ({ children, hint }) => <div><h2 className="text-lg font-extrabold">{children}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>;

// name, bar, number: the same row for every comparison on this page
const Line = ({ name, value, max, end }) => (
  <div className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm">
    <span className="font-bold leading-tight">{name}</span><ProgressBar value={value} max={max} label={typeof name === 'string' ? name : undefined} /><span className="min-w-20 text-end tabular-nums">{end}</span>
  </div>
);
function Rates({ title, hint, rows }) {
  const used = rows.filter(r => r.s); if (!used.length) return null;
  const max = Math.max(10, ...used.map(r => pct(r.r, r.s)));
  return (
    <Card className="flex flex-col gap-3">
      <Title hint={hint}>{title}</Title>
      {used.map(r => <Line key={r.x} name={r.name} value={pct(r.r, r.s)} max={max} end={<><b>{pct(r.r, r.s)}%</b> <span className="text-muted">({r.r} من {r.s})</span></>} />)}
      {used.some(r => r.s < FEW) && <p className="text-xs text-muted">تحت {FEW} رسالة النسبة ما تعني والو مازال، كمل ابعث ومن بعد احكم</p>}
    </Card>
  );
}

export default function Stats() {
  const { leads, outreach, settings, loading, due } = useStore();
  if (loading) return <div className="grid place-items-center py-20 text-brand"><Spinner className="size-8" /></div>;
  const sent = leads.filter(l => l.sent), got = sent.filter(gotReply), calls = leads.filter(l => [CALL, OFFER, WON].includes(l.stage)), offers = leads.filter(l => [OFFER, WON].includes(l.stage)), won = leads.filter(l => l.stage === WON);
  const path = [['بعثنالهم', sent.length], ['ردو', got.length], ['وصلو لمكالمة', calls.length], ['بعثنالهم عرض', offers.length], ['ولاو زبائن', won.length]];
  const tips = insights(leads), fresh = leads.filter(isNew);
  const stock = [['واجدة للإرسال', due.ready.length], ['تستنى فحص الإعلان', due.unchecked.length], ['ما عندها حتى إعلان', fresh.filter(l => adsState(l) === 'no').length], ['بلا رقم ولا صفحة', fresh.filter(l => !reachable(l)).length], ['راسلناها', sent.length], ['ما زبطتش', leads.filter(l => l.stage === LOST).length]];
  if (!leads.length) return <Empty icon={BarChart3} title="ما كان والو نحسبوه مازال" hint="جيب عيادات وابعث أول الرسائل، والأرقام تبان هنا"><Link to="/find" className="mt-2 inline-flex min-h-11 items-center rounded-2xl bg-navy px-5 font-bold text-white">جيب عيادات</Link></Empty>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">الأرقام</h1>
      <div className="grid grid-cols-1 gap-4 *:min-w-0 md:grid-cols-2 md:items-start">
        <Card><Days outreach={outreach} goal={target(settings)} /></Card>

        <Card className="flex flex-col gap-3">
          <Title hint="من أول رسالة حتى الزبون، من النهار الأول">وين يحبسو</Title>
          {path.map(([name, v], i) => <Line key={name} name={name} value={v} max={Math.max(1, sent.length)} end={<><b>{v}</b>{i > 0 && path[i - 1][1] > 0 && <span className="text-muted"> ({pct(v, path[i - 1][1])}%)</span>}</>} />)}
          <p className="text-xs text-muted">النسبة محسوبة من الخطوة اللي قبلها</p>
        </Card>

        {tips.length > 0 && <Card className="flex flex-col gap-2.5 md:col-span-2"><Title>واش تقول الأرقام</Title>{tips.map(x => <p key={x} className="flex gap-2 leading-relaxed"><Lightbulb className="mt-1 size-4 shrink-0 text-amber-700" />{x}</p>)}</Card>}

        <Rates title="شكون يجاوب كثر" hint="نسبة الردود في كل قناة" rows={replyBy(leads, l => chOf(l.channel), CH_ORDER).map(r => ({ ...r, name: CH[r.x].label }))} />
        <Rates title="أي رسالة تخدم خير" hint="غير الرسائل الجديدة. يبعثهم بالتساوي ومن بعد يكثر من اللي تجاوب" rows={replyBy(leads.filter(l => !oldWords(l)), versionOf, VERSIONS).map(r => ({ ...r, name: { 'أ': 'أ: يجيبلكم مواعيد ولا غير السعر', 'ب': 'ب: لاحظت حاجة نبعثهالك', 'ج': 'ج: على واش تحبو مرضى كثر', 'د': 'د: تعطيهم الملاحظة من الأول', 'ه': 'كتبتها بيدك' }[r.x] }))} />
        {!JO && <Rates title="الجزائر ولا الخليج" rows={replyBy(leads, marketOf, [DZ_MARKET, GULF_MARKET, JO_MARKET]).map(r => ({ ...r, name: r.x }))} />}

        <Card className="flex flex-col gap-3">
          <Title hint={`${cnt(leads.length, 'clinic')} في المجموع`}>واش عندك من عيادات</Title>
          {stock.filter(([, v]) => v).map(([name, v]) => <Line key={name} name={name} value={v} max={leads.length} end={<b>{v}</b>} />)}
        </Card>
      </div>
    </div>
  );
}
