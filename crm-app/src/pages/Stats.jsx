import { Link } from 'react-router-dom';
import { Send, RotateCcw, MessageCircle, Phone, UserCheck, Settings as SettingsIcon } from 'lucide-react';
import { useStore } from '../store.jsx';
import { StatCard, Card, ProgressBar, Empty } from '../ui.jsx';
import { LEAD_STAGES, stageLabel, today, addDays, num } from '../lib.js';

const CHALLENGE_DAYS = 14, CHALLENGE_GOAL = 100;
// replied = stage moved past "بعثنا" (and not "ما زبط", which can come after silence)
const REPLIED = ['رد علينا', 'مكالمة محجوزة', 'عرض مرسل', 'عميل'];
const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;

function sumRows(rows, field) {
  return rows.reduce((a, r) => a + num(r[field]), 0);
}

export default function Stats() {
  const { leads, outreach, settings } = useStore();
  const t = today();
  const start = settings.start;

  // outreach rows: one per day
  const todayRows = outreach.filter(r => r.date === t);
  const weekFrom = addDays(t, -6);
  const weekRows = outreach.filter(r => r.date >= weekFrom && r.date <= t);
  const pack = rows => ({ count: sumRows(rows, 'count'), followups: sumRows(rows, 'followups'), replies: sumRows(rows, 'replies') });
  const dayS = pack(todayRows), weekS = pack(weekRows);

  const stageCount = s => leads.filter(l => l.stage === s).length;
  const calls = stageCount('مكالمة محجوزة'), clients = stageCount('عميل');

  // funnel by stage
  const funnel = LEAD_STAGES.map(s => ({ s, n: stageCount(s) }));
  const maxFunnel = Math.max(1, ...funnel.map(x => x.n));

  // A/B/C version comparison (leads that were sent)
  const sentLeads = leads.filter(l => l.sent);
  const versions = ['أ', 'ب', 'ج'].map(v => {
    const sent = sentLeads.filter(l => (l.version || 'أ') === v);
    const replied = sent.filter(l => REPLIED.includes(l.stage)).length;
    return { v, sent: sent.length, replied, rate: pct(replied, sent.length) };
  });

  // 14-day challenge
  let challenge = null;
  if (start) {
    const dayN = Math.round((Date.parse(t + 'T12:00:00') - Date.parse(start + 'T12:00:00')) / 864e5) + 1;
    const days = Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
      const date = addDays(start, i);
      const row = outreach.find(r => r.date === date) || {};
      const total = sumRows(outreach.filter(r => r.date >= start && r.date <= date), 'count');
      return { day: i + 1, date, count: num(row.count), total, future: date > t };
    });
    challenge = { dayN, days, total: days.length ? days[Math.min(Math.max(dayN, 1), CHALLENGE_DAYS) - 1].total : 0 };
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">الأرقام</h1>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">اليوم</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <StatCard label="رسائل جديدة" value={dayS.count} icon={Send} />
          <StatCard label="متابعات" value={dayS.followups} icon={RotateCcw} tone="blue" />
          <StatCard label="ردود" value={dayS.replies} icon={MessageCircle} tone="violet" hint={`نسبة الرد ${pct(dayS.replies, dayS.count)}%`} />
        </div>
        <h2 className="pt-2 text-lg font-extrabold">آخر 7 أيام</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <StatCard label="رسائل جديدة" value={weekS.count} icon={Send} />
          <StatCard label="متابعات" value={weekS.followups} icon={RotateCcw} tone="blue" />
          <StatCard label="ردود" value={weekS.replies} icon={MessageCircle} tone="violet" hint={`نسبة الرد ${pct(weekS.replies, weekS.count)}%`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="مواعيد مكالمة (الآن)" value={calls} icon={Phone} tone="amber" />
          <StatCard label="زبائن (الآن)" value={clients} icon={UserCheck} tone="green" />
        </div>
      </section>

      <section>
        <Card className="space-y-3">
          <h2 className="font-extrabold">وين وصلت العيادات</h2>
          {leads.length === 0 ? <Empty title="ما فيه عيادات بعد" /> : funnel.map(({ s, n }) => (
            <div key={s} className="space-y-1">
              <div className="flex justify-between text-sm font-bold"><span>{stageLabel(s)}</span><span>{n}</span></div>
              <ProgressBar value={n} max={maxFunnel} />
            </div>
          ))}
        </Card>
      </section>

      <section>
        <Card className="space-y-3">
          <h2 className="font-extrabold">مقارنة النسخ (أ / ب / ج)</h2>
          {sentLeads.length === 0 ? <p className="text-base text-muted">لما تبعث أول رسائل بتظهر هنا المقارنة.</p> : (
            <div className="grid grid-cols-3 gap-3">
              {versions.map(x => (
                <div key={x.v} className="rounded-2xl bg-sand p-3 text-center">
                  <div className="text-lg font-extrabold">نسخة {x.v}</div>
                  <div className="mt-1 text-sm text-muted">بعثنا {x.sent}</div>
                  <div className="text-sm text-muted">ردّوا {x.replied}</div>
                  <div className="mt-2 text-2xl font-extrabold text-brand">{x.rate}%</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>

      <section>
        {challenge ? (
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-extrabold">تحدي {CHALLENGE_DAYS} يوم</h2>
              <span className="text-sm font-bold text-muted">{Math.min(Math.max(challenge.dayN, 0), CHALLENGE_DAYS)} / {CHALLENGE_DAYS} يوم</span>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-bold">
                <span>المجموع</span><span>{challenge.total} / {CHALLENGE_GOAL} رسالة</span>
              </div>
              <ProgressBar value={challenge.total} max={CHALLENGE_GOAL} />
            </div>
            <div className="overflow-x-auto rounded-2xl border border-navy/5">
              <table className="w-full min-w-[280px] text-base">
                <thead className="bg-sand text-sm text-muted">
                  <tr><th className="p-2.5 text-start">اليوم</th><th className="p-2.5 text-start">رسائل</th><th className="p-2.5 text-start">المجموع</th></tr>
                </thead>
                <tbody>
                  {challenge.days.map(d => (
                    <tr key={d.day} className={`border-t border-navy/5 ${d.future ? 'text-muted/60' : ''}`}>
                      <td className="p-2.5">يوم {d.day} · {d.date}</td>
                      <td className="p-2.5">{d.count}</td>
                      <td className="p-2.5 font-bold">{d.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Card className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <p className="text-base leading-relaxed">حدد "يوم بداية التحدي" في الإعدادات باش يظهر جدول تحدي الـ 14 يوم.</p>
            <Link to="/settings" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-teal/15 px-5 font-bold text-navy">
              <SettingsIcon className="size-5" />افتح الإعدادات
            </Link>
          </Card>
        )}
      </section>
    </div>
  );
}
