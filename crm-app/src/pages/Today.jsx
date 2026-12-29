import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, RefreshCw, MessageCircle, Search, ChevronLeft, Phone, Flame, MessageSquareReply, Compass, MessageSquareText } from '../icons.jsx';
import { useStore } from '../store.jsx';
import { capsFor, CALL, OFFER, WON, cnt, gotReply, num, usageOf } from '../lib.js';
import { dayRow, doneOf, target } from '../flow.js';
import { Channels } from '../channels.jsx';
import Supply from '../supply.jsx';
import { Flag, Walker } from '../toon.jsx';
import Ways from '../ways.jsx';
import { Answers, AutoMail } from '../mail.jsx';
import ReplySheet from '../reply.jsx';
import { Card, ProgressBar, Spinner } from '../ui.jsx';
import { ThemeButton } from '../theme.jsx';
import { JO } from '../space.js';

const hello = () => (new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير');
const waited = at => { const m = Math.round((Date.now() - Date.parse(at)) / 6e4); return !(m >= 0) ? '' : m < 60 ? `من ${Math.max(1, m)} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : `من ${cnt(Math.round(m / 1440), 'day')}`; };

function Row({ icon: Icon, tone, title, hint, count, to }) {
  const inner = (<>
    <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tone}`}><Icon className="size-5" /></span>
    <span className="min-w-0 flex-1"><b className="block leading-tight">{title}</b><span className="text-sm text-muted">{hint}</span></span>
    <span className="text-2xl font-extrabold tabular-nums">{count}</span>
  </>);
  return count > 0
    ? <Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-2.5 transition hover:bg-sand/60">{inner}<ChevronLeft className="size-5 text-muted" /></Link>
    : <div className="flex min-h-16 items-center gap-3 px-4 py-2.5 opacity-60">{inner}<span className="size-5" /></div>;
}

// From a message to a client: how many clinics got to each step (all time, from the clinics themselves).
function Path({ leads }) {
  const sent = leads.filter(l => l.sent), got = sent.filter(gotReply).length, calls = leads.filter(l => [CALL, OFFER, WON].includes(l.stage)).length, won = leads.filter(l => l.stage === WON).length;
  const steps = [['بعثنالهم', sent.length], ['ردو', got], ['وصلو لمكالمة', calls], ['زبائن', won]];
  const say = !sent.length ? 'ابعث أول الرسائل ومن هنا تشوف وين وصلت'
    : !got ? `بعثت لـ ${cnt(sent.length, 'clinic')} ومازال ما رد حتى واحد. المتابعة هي اللي تجيب بزاف ردود، ما تفوتهاش`
    : !calls ? `ردو ${got} من ${sent.length}. الهدف دروك: كل رد يولي مكالمة 10 دقايق`
    : !won ? `وصلت ${cnt(calls, 'call')}. راك قريب من الزبون الأول` : won === 1 ? 'الزبون الأول راه عندك، برافو. الثاني يجي بنفس الطريقة' : `عندك ${won} زبائن من ${cnt(sent.length, 'clinic')}`;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold">الطريق للزبون الأول</h2>
      <ol className="grid grid-cols-4">
        {steps.map(([t, n], i) => (
          <li key={t} className="relative flex flex-col items-center gap-0.5 text-center">
            {i > 0 && <ChevronLeft className="absolute -start-2.5 top-1.5 size-5 text-navy/25" />}
            <b className={`text-2xl font-extrabold tabular-nums ${n ? '' : 'text-navy/35'}`}>{n}</b><span className="text-xs text-muted">{t}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm leading-relaxed text-muted">{say}</p>
    </Card>
  );
}

export default function Today() {
  const { loading, leads, settings, outreach, due } = useStore(), [reply, setReply] = useState(false);
  if (loading) return <div className="grid place-items-center py-20 text-brand"><Spinner className="size-8" /></div>;
  const day = dayRow(outreach), done = doneOf(day), goal = target(settings), use = usageOf(day);
  const n = { replies: due.replies.length, calls: due.calls.length, warm: due.warm.length, follow: due.followups.length, ready: due.ready.length };
  const all = n.replies + n.calls + n.warm + n.follow + n.ready, oldest = due.replies[due.replies.length - 1];
  const inside = [n.replies && cnt(n.replies, 'reply'), n.calls && cnt(n.calls, 'call'), n.follow + n.warm && cnt(n.follow + n.warm, 'fu'), n.ready && `${cnt(n.ready, 'clinic')} جديدة`].filter(Boolean).join(' · ');
  const date = new Date().toLocaleDateString('ar-DZ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-6">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-extrabold">{hello()}{settings.name ? ` ${settings.name}` : ''}</h1><div className="text-sm text-muted">{date}</div></div>
        {!JO && <Link to="/now" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-bold text-brand shadow-soft md:hidden"><Compass className="size-4" />وين رانا</Link>}
        <ThemeButton className="bg-white text-muted shadow-soft md:hidden" />
      </div>

      <section className="rounded-3xl bg-navy p-5 text-white shadow-soft" aria-label="رسائل اليوم">
        <div className="flex items-end justify-between gap-3">
          <div><div className="text-6xl leading-none font-extrabold">{done}</div><div className="mt-1.5 text-white/75">من {goal} رسالة اليوم</div></div>
          <div className="text-end text-sm text-white/75"><div>{cnt(num(day.replies), 'reply')}</div><div>{cnt(num(day.calls), 'call')} محجوزة</div></div>
        </div>
        {/* the same bar, with somebody walking on it */}
        <div className="relative mt-3 pt-9">
          <span className="absolute end-0 bottom-2.5"><Flag on={done >= goal} className="h-8 w-6.5" /></span>
          <span className="absolute bottom-2 transition-all duration-700" style={{ insetInlineStart: `calc((100% - ${done >= goal ? 3.6 : 2}rem) * ${Math.min(1, done / Math.max(1, goal))})` }}><Walker go={done < goal} cheer={done >= goal} className="h-10 w-8" /></span>
          <ProgressBar tone="dark" value={done} max={goal} label="رسائل اليوم" className="!h-3" />
        </div>
        {all > 0
          ? <Link to="/focus/go" className="press mt-4 flex min-h-16 items-center justify-center gap-2.5 rounded-2xl bg-teal px-5 text-xl font-extrabold text-navy"><Send className="size-6" />{done ? 'كمل الإرسال' : 'ابدا الإرسال'}</Link>
          : <Link to="/find" className="mt-4 flex min-h-16 items-center justify-center gap-2.5 rounded-2xl bg-teal px-5 text-xl font-extrabold text-navy"><Search className="size-6" />جيب عيادات جداد</Link>}
        <p className="mt-4 text-center text-sm text-white/75">{all ? inside : 'ما كان والو يستنى دروك'}</p>
      </section>

      {JO ? (
      <button onClick={() => setReply(true)} className="flex min-h-14 items-center gap-3 rounded-2xl border border-violet/25 bg-violet/8 px-4 text-start font-bold text-violet transition active:scale-[.98]">
        <MessageSquareReply className="size-5" /><span className="flex-1">رد عليا واحد</span><ChevronLeft className="size-5" />
      </button>
      ) : <Answers list={due.replies} waited={waited} other={() => setReply(true)} />}

      <Card className="divide-y divide-navy/5 overflow-hidden !p-0">
        {JO && n.replies > 0 && <Row icon={MessageCircle} tone="bg-violet/10 text-violet" title="ردود تستنى" hint={oldest?.replyAt ? `أقدم واحد ${waited(oldest.replyAt)}، جاوب بكري` : 'جاوب عليهم الأوائل'} count={n.replies} to="/focus/reply" />}
        {n.calls > 0 && <Row icon={Phone} tone="bg-amber-50 text-amber-700" title="مواعيد مكالمات" hint="أكد الموعد وسجل واش صرا" count={n.calls} to="/focus/call" />}
        {n.warm > 0 && <Row icon={Flame} tone="bg-amber-50 text-amber-700" title="جاوبونا من قبل وسكتو" hint="هادو أقرب ناس لمكالمة" count={n.warm} to="/focus/warm" />}
        <Row icon={RefreshCw} tone="bg-blue/10 text-blue" title="متابعات اليوم" hint="بعثنالهم وما ردوش" count={n.follow} to="/focus/follow" />
        <Row icon={Send} tone="bg-teal/15 text-brand" title="رسائل جاهزة" hint="عيادات جداد، الرسالة مكتوبة" count={n.ready} to="/focus/send" />
        <Link to="/script" className="flex min-h-14 items-center gap-3 px-4 font-bold"><MessageSquareText className="size-5 text-brand" /><span className="flex-1">السكريبت: واش نقول وكيفاش نجاوب</span><ChevronLeft className="size-5 text-muted" /></Link>
        <Link to="/call" className="flex min-h-14 items-center gap-3 px-4 font-bold"><Phone className="size-5 text-tel" /><span className="flex-1">سكريبت المكالمة: واش نقول في التيليفون</span><ChevronLeft className="size-5 text-muted" /></Link>
      </Card>

      {!JO && <AutoMail />}
      {!JO && <Ways leads={leads} />}
      <Supply />
      <Path leads={leads} />
      {done > 0 && <Card className="flex flex-col gap-3"><h2 className="text-lg font-extrabold">وين بعثت اليوم</h2><Channels use={use} caps={capsFor(outreach)} /></Card>}
      <ReplySheet open={reply} onClose={() => setReply(false)} />
    </div>
  );
}
