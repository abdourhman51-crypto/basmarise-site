import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, RefreshCw, MessageCircle, ListChecks, Search, ChevronDown, PartyPopper, ArrowLeft } from 'lucide-react';
import { useStore } from '../store.jsx';
import { today, num } from '../lib.js';
import { Card, Button, ProgressBar, Empty, Spinner, useToast } from '../ui.jsx';

const STEPS = [
  ['١', 'جيب', 'اطلب عيادات جداد من «جيب عيادات»'],
  ['٢', 'فرز', 'شوف كل عيادة: مناسبة ولا لا'],
  ['٣', 'ابعث', 'اضغط زر الإرسال والرسالة جاهزة'],
  ['٤', 'تابع', 'التطبيق يذكرك بالمتابعة والردود'],
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'صباح الخير' : h < 18 ? 'مساء الخير' : 'مساء النور';
}

function ActionCard({ icon: Icon, tone, title, hint, count, to, cta }) {
  const on = count > 0;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={`grid size-12 place-items-center rounded-2xl ${tone}`}><Icon className="size-6" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-extrabold leading-tight">{title}</div>
          <div className="text-sm text-muted">{hint}</div>
        </div>
        <div className="text-4xl font-extrabold tabular-nums">{count}</div>
      </div>
      {on ? (
        <Link to={to} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-base font-bold text-white shadow-soft transition active:scale-[.98] hover:bg-navy-2">
          {cta}<ArrowLeft className="size-5" />
        </Link>
      ) : (
        <div className="grid min-h-12 place-items-center rounded-2xl bg-sand text-sm text-muted">ما فيه شي الحين</div>
      )}
    </Card>
  );
}

export default function Today() {
  const { loading, settings, outreach, due, sortList, checkAds } = useStore();
  const toast = useToast();
  const [help, setHelp] = useState(false);
  if (loading) return <div className="grid place-items-center py-20 text-brand"><Spinner className="size-8" /></div>;

  const goal = num(settings.goal) || 10;
  const sent = num((outreach.find(o => o.date === today()) || {}).count);
  const ready = due.ready.length, fu = due.followups.length, rp = due.replies.length, sort = sortList.length;
  const nothing = !ready && !fu && !rp && !sort && !due.unchecked.length;
  const unk = due.unchecked.filter(l => !l.adsPending), waiting = due.unchecked.length - unk.length;
  const runChecks = async () => { try { await checkAds(unk.map(l => l.id)); toast('الفحص بدا، يوصلك إشعار'); } catch (e) { toast(e.message, 'error'); } };
  const date = new Date().toLocaleDateString('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  const done = sent >= goal;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-6">
      <div>
        <h1 className="text-2xl font-extrabold">{greeting()}{settings.name ? ` ${settings.name}` : ''}</h1>
        <div className="text-sm text-muted">{date}</div>
      </div>

      <Card>
        <div className="mb-2 flex items-end justify-between">
          <div className="font-bold">{done ? 'خلصت هدف اليوم، برافو' : 'هدف اليوم'}</div>
          <div className="text-sm text-muted"><b className="text-xl text-navy tabular-nums">{sent}</b> من {goal} رسالة جديدة</div>
        </div>
        <ProgressBar value={sent} max={goal} />
        {done && <div className="mt-2 flex items-center gap-1.5 text-sm text-brand"><PartyPopper className="size-4" /> كل رسالة زيادة تقربك من زبون</div>}
      </Card>

      {nothing ? (
        <Card>
          <Empty icon={Search} title="ما عندك شي تعمله الحين" hint="الخطوة الأحسن: جيب عيادات جداد باش يكون عندك رسائل تبعثها">
            <Link to="/find" className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-navy px-6 font-bold text-white shadow-soft">
              <Search className="size-5" /> جيب عيادات جداد
            </Link>
          </Empty>
        </Card>
      ) : (
        <>
          <ActionCard icon={Send} tone="bg-teal/15 text-brand" title="رسائل جاهزة" hint="رسالة مكتوبة لكل عيادة، تبعثها بضغطة" count={ready} to="/focus/send" cta="ابدأ الإرسال" />
          <ActionCard icon={RefreshCw} tone="bg-blue/10 text-blue" title="متابعات اليوم" hint="عيادات ما ردتش، نذكرها" count={fu} to="/focus/follow" cta="ابدأ المتابعة" />
          <ActionCard icon={MessageCircle} tone="bg-violet/10 text-violet" title="ردود تستنى" hint="عيادات ردّت عليك، رد عليها أول" count={rp} to="/focus/reply" cta="رد عليهم" />
          {waiting > 0 && <div className="text-center text-sm text-muted">{waiting} عيادات يتفحصو الحين</div>}
          {unk.length > 0 && (
            <Card className="flex items-center gap-3 border-amber-200 bg-amber-50">
              <span className="flex-1 text-sm font-bold text-amber-900">{unk.length} عيادات رسائلها جاهزة بصح ما تأكدناش بلي عندها إعلان شغال، ما تبانش في الإرسال حتى نفحصوها</span>
              <Button variant="ghost" onClick={runChecks} className="shrink-0">افحصها</Button>
            </Card>
          )}
          {sort > 0 && (
            <ActionCard icon={ListChecks} tone="bg-amber-50 text-amber-700" title="عيادات تستنى الفرز" hint="قرر: مناسبة ولا لا" count={sort} to="/sort" cta="ابدأ الفرز" />
          )}
        </>
      )}

      {!nothing && ready < goal && (
        <Link to="/find" className="flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-brand/40 bg-teal/5 px-4 font-bold text-brand transition hover:bg-teal/10">
          <Search className="size-5" />
          <span className="flex-1">القائمة قليلة، جيب عيادات جداد</span>
          <ArrowLeft className="size-5" />
        </Link>
      )}

      <div className="rounded-2xl border border-navy/5 bg-white shadow-soft">
        <button onClick={() => setHelp(h => !h)} aria-expanded={help} className="flex min-h-12 w-full items-center justify-between px-4 text-start font-bold">
          كيفاش نخدم؟
          <ChevronDown className={`size-5 text-muted transition ${help ? 'rotate-180' : ''}`} />
        </button>
        {help && (
          <ol className="flex flex-col gap-2.5 px-4 pb-4">
            {STEPS.map(([n, t, d]) => (
              <li key={n} className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal/15 text-sm font-extrabold text-brand">{n}</span>
                <span><b>{t}</b> <span className="text-muted">· {d}</span></span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
