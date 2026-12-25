import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CalendarRange, Users, BellRing, BarChart3, Settings as Cog, Megaphone } from 'lucide-react';
import { Button, Card, Field, Input, Spinner, useToast } from '../src/ui.jsx';
import { call, isDemo, A } from './api.js';
import { demoAs, demoPatient } from './demo.js';
import Agenda from './Agenda.jsx';
import Week from './Week.jsx';
import { People, Follow } from './People.jsx';
import Results from './Results.jsx';
import Settings from './Settings.jsx';

function Login({ onIn }) {
  const [f, set] = useState({ login: '', password: '' }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await call('login', f); onIn(); } catch (x) { setErr(x.message); } setBusy(false); };
  return (
    <div className="grid min-h-screen place-items-center p-5">
      <Card className="w-full max-w-sm space-y-4 p-6!">
        <div className="text-center"><CalendarDays className="mx-auto size-12 text-brand" /><h1 className="mt-2 text-2xl font-extrabold">جدول العيادة</h1></div>
        <form onSubmit={go} className="space-y-4">
          <Field label="اسم الدخول"><Input dir="ltr" autoCapitalize="none" autoComplete="username" value={f.login} onChange={e => set({ ...f, login: e.target.value })} /></Field>
          <Field label="كلمة السر"><Input dir="ltr" type="password" autoComplete="current-password" value={f.password} onChange={e => set({ ...f, password: e.target.value })} /></Field>
          {err && <p role="alert" className="font-bold text-red-700">{err}</p>}
          <Button type="submit" size="lg" className="w-full" loading={busy}>ادخل</Button>
        </form>
        <a href="/clinic/?demo" className="block min-h-11 pt-2 text-center font-bold text-brand underline">شوف نسخة التجربة</a>
      </Card>
    </div>
  );
}

// demo only: what the clinic sees while a patient talks to the assistant
function Chat({ p, step }) {
  const day = p.date === A.clock(Date.now(), 'Africa/Algiers').date ? 'اليوم' : 'يوم ' + p.date.slice(8) + '/' + p.date.slice(5, 7);
  const msgs = [['in', 'السلام عليكم شفت الإعلان تاعكم حاب ندير فحص'], ['out', `وعليكم السلام مرحبا بيك\nعندنا مكان ${day} على ${p.start} يساعدك؟`], ['in', `إيه يساعدني\nاسمي ${p.name}`], ['out', `تم موعدك ${day} على ${p.start} نستناوك`]];
  return (
    <div className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-sm rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-navy/10 [animation:slideUp_.3s] md:start-auto md:end-6 md:bottom-6 md:w-96">
      <div className="mb-3 flex items-center gap-2 text-sm font-bold text-muted"><Megaphone className="size-4 text-brand" />مريض من الإعلان يحكي مع المساعد (تمثيل)</div>
      <div className="space-y-2">{msgs.slice(0, step).map(([w, t], i) => <div key={i} className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 [animation:next_.3s] ${w === 'in' ? 'bg-sand' : 'ms-auto bg-brand text-white'}`}>{t}</div>)}</div>
    </div>
  );
}

const TABS = [['day', 'اليوم', CalendarDays], ['week', 'الأسبوع', CalendarRange], ['people', 'المرضى', Users], ['follow', 'المتابعة', BellRing], ['results', 'النتائج', BarChart3, 'owner'], ['settings', 'الإعدادات', Cog]];

export default function App() {
  const toast = useToast();
  const [boot, setBoot] = useState(undefined), [tab, setTab] = useState('day'), [date, setDate] = useState(''), [tick, setTick] = useState(0), [chat, setChat] = useState(null), [err, setErr] = useState('');
  const load = useCallback(async () => {
    try { const b = await call('boot'); setBoot(b); setErr(''); setDate(d => d || b.now.date); return b; }
    catch (e) { if (e.status === 401) setBoot(null); else setErr(e.message); }
  }, []);
  const refresh = useCallback(async () => { setTick(t => t + 1); await load(); }, [load]);
  useEffect(() => { load(); const out = () => setBoot(null); window.addEventListener('out', out); return () => window.removeEventListener('out', out); }, [load]);
  // new appointments show up by themselves
  useEffect(() => { if (!boot) return; const f = () => document.visibilityState === 'visible' && refresh(); const t = setInterval(f, 25000); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); }; }, [!!boot, refresh]);

  if (boot === null) return <Login onIn={load} />;
  if (!boot) return <div className="grid min-h-screen place-items-center">{err ? <div className="space-y-3 text-center"><p className="font-bold">{err}</p><Button onClick={load}>عاود</Button></div> : <Spinner className="size-9 text-brand" />}</div>;

  const show = async () => {
    try {
      const p = await demoPatient(); setTab('day'); setDate(p.date);
      for (let i = 1; i <= 4; i++) { setChat({ p, step: i }); await new Promise(r => setTimeout(r, i === 4 ? 500 : 1300)); }
      await p.book(); await refresh(); toast(`${p.name} حجز وحدو على ${p.start}`); setTimeout(() => setChat(null), 2600);
    } catch (e) { toast(e.message, 'error'); setChat(null); }
  };
  const tabs = TABS.filter(t => !t[3] || boot.me.role === t[3]);
  const P = { boot, refresh, tick, date, setDate, openDay: d => { setDate(d); setTab('day'); } };
  return (
    <div className="min-h-screen pb-24 md:pb-8">
      {isDemo && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 bg-teal px-3 py-2 text-navy">
          <b className="text-sm">نسخة تجربة · كامل الأسماء خيالية</b>
          <button onClick={show} disabled={!!chat} className="min-h-10 rounded-xl bg-navy px-4 text-sm font-bold text-white disabled:opacity-50">شوف مريض من الإعلان يحجز وحدو</button>
          <select aria-label="شكون راه داخل" value={boot.me.id} onChange={async e => { demoAs(e.target.value); setTab('day'); await refresh(); }} className="min-h-10 rounded-xl bg-white/70 px-2 text-sm font-bold"><option value="u1">داخل كطبيب مسؤول</option><option value="u2">داخل كطبيبة</option><option value="u3">داخل كاستقبال</option></select>
        </div>
      )}
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1"><div className="truncate text-lg font-extrabold">{boot.clinic.name}</div><div className="truncate text-sm text-white/65">{boot.me.name}</div></div>
          <nav className="hidden gap-1 md:flex">{tabs.map(([k, l, I]) => <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined} className={`relative flex min-h-11 items-center gap-2 rounded-xl px-3 font-bold ${tab === k ? 'bg-white/15 text-teal' : 'text-white/75 hover:bg-white/10'}`}><I className="size-5" />{l}{k === 'follow' && boot.follow > 0 && <i className="rounded-full bg-teal px-1.5 text-xs font-extrabold not-italic text-navy">{boot.follow}</i>}</button>)}</nav>
        </div>
      </header>
      {err && <div role="alert" className="bg-red-50 p-2 text-center font-bold text-red-700">{err}</div>}
      <main className="mx-auto max-w-6xl p-3 md:p-6">
        {tab === 'day' && <Agenda {...P} />}{tab === 'week' && <Week {...P} />}{tab === 'people' && <People {...P} />}{tab === 'follow' && <Follow {...P} />}{tab === 'results' && <Results {...P} />}{tab === 'settings' && <Settings {...P} onOut={() => setBoot(null)} />}
      </main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t border-navy/10 bg-white md:hidden">{tabs.map(([k, l, I]) => (
        <button key={k} onClick={() => { setTab(k); if (k === 'day') setDate(boot.now.date); scrollTo(0, 0); }} aria-current={tab === k ? 'page' : undefined} className={`relative flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-bold ${tab === k ? 'text-brand' : 'text-muted'}`}><I className="size-6" />{l}{k === 'follow' && boot.follow > 0 && <i className="absolute top-1.5 ms-7 rounded-full bg-brand px-1.5 text-[11px] not-italic text-white">{boot.follow}</i>}</button>))}
      </nav>
      {chat && <Chat {...chat} />}
    </div>
  );
}
