import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { House, Search, ListChecks, Building2, BarChart3, Settings, Users, Menu, LogOut, Send, WifiOff, Compass, Signpost, Landmark, Basma } from './icons.jsx';
import { useStore } from './store.jsx';
import { Sheet, Badge } from './ui.jsx';
import { api } from './api.js';
import { JO } from './space.js';
import { ThemeButton } from './theme.jsx';

const NAV = {
  home: { to: '/', label: 'اليوم', icon: House, end: true }, clinics: { to: '/clinics', label: 'العيادات', icon: Building2 },
  send: { to: '/focus/go', label: 'ابعث', icon: Send, badge: 'now' }, find: { to: '/find', label: 'جيب', long: 'جيب عيادات', icon: Search },
  agency: { to: '/agency', label: 'الوكالة', icon: Landmark },
  now: { to: '/now', label: 'وين رانا دروك', icon: Compass },
  sources: { to: '/sources', label: 'منين يجو', icon: Signpost },
  stats: { to: '/stats', label: 'الأرقام', icon: BarChart3 }, sort: { to: '/sort', label: 'فرز', icon: ListChecks, badge: 'sort' }, clients: { to: '/clients', label: 'الزبائن', icon: Users }, settings: { to: '/settings', label: 'الإعدادات', icon: Settings },
};
const TABS = [NAV.home, NAV.clinics, NAV.send, NAV.find], WORK = [NAV.stats, NAV.sort];
// The daily work comes first and never moves. The agency platform is the second part, under its own name.
const PLATFORM = JO ? [] : [NAV.agency, NAV.now, NAV.sources, NAV.clients];
const Count = ({ n, dark }) => n > 0 ? <Badge tone="teal" className={`min-w-6 justify-center ${dark ? '!bg-white/15 !text-white' : ''}`}>{n}</Badge> : null;

export default function Layout() {
  const { due, sortList, error, loading, refresh } = useStore(), [more, setMore] = useState(false);
  const counts = { now: due.replies.length + due.calls.length, sort: sortList.length }; // what can't wait
  const logout = async () => { try { await api('logout', { body: {} }); } catch { /* the page reloads anyway */ } location.reload(); };
  const side = n => (
    <NavLink key={n.to} to={n.to} end={n.end}
      className={({ isActive }) => `flex min-h-11 shrink-0 items-center gap-3 rounded-2xl px-4 text-base font-bold transition ${n === NAV.send ? 'bg-teal text-navy' : isActive ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8'}`}>
      <n.icon className="size-6" /><span className="flex-1">{n.long || n.label}</span>{n === NAV.send ? counts.now > 0 && <span className="rounded-full bg-navy px-2 text-xs text-white">{counts.now}</span> : <Count dark n={counts[n.badge]} />}
    </NavLink>
  );
  const row = n => <NavLink key={n.to} to={n.to} onClick={() => setMore(false)} className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 text-lg font-bold shadow-soft"><n.icon className="size-6 text-brand" /><span className="flex-1">{n.label}</span><Count n={counts[n.badge]} /></NavLink>;
  return (
    <div className="min-h-dvh md:flex">
      {/* desktop sidebar (right side in RTL) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 overflow-y-auto bg-navy p-4 pb-14 md:flex">
        <div className={`mt-1 flex items-center justify-between ps-3 ${JO ? 'mb-1' : 'mb-5'}`}><img src="/img/logo.webp" alt="BasmaRise" className="h-10 w-auto brightness-0 invert" /><ThemeButton className="text-white/75 hover:bg-white/8" /></div>
        {JO && <p className="mb-5 text-center text-sm font-bold text-teal">الأردن</p>}
        {[...TABS, ...WORK].map(side)}
        {PLATFORM.length > 0 && <><p className="mt-4 mb-1 border-t border-white/10 flex items-center gap-2 px-4 pt-4 text-xs font-bold text-teal"><Basma still={!loading} className="size-4" />منصة الوكالة</p>{PLATFORM.map(side)}</>}
        <div className="mt-auto pt-4">{side(NAV.settings)}</div>
        <button onClick={logout} className="flex shrink-0 min-h-11 items-center gap-3 rounded-2xl px-4 text-sm text-white/70 hover:bg-white/8"><LogOut className="size-4" />خروج</button>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
        <div className="mx-auto max-w-5xl">
          {error && !loading && <button onClick={refresh} className="mb-4 flex min-h-12 w-full items-center gap-2 rounded-2xl bg-red-50 px-4 text-start text-sm font-bold text-red-700"><WifiOff className="size-5 shrink-0" /><span className="flex-1">{error}</span>عاود جرب</button>}
          <Outlet />
        </div>
      </main>

      {/* mobile bottom tabs: sending is the middle one, under the thumb */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-navy/10 bg-white/95 backdrop-blur md:hidden">
        {TABS.map(n => n === NAV.send ? (
          <NavLink key={n.to} to={n.to} className="relative flex min-h-16 flex-col items-center justify-end gap-0.5 pb-2.5 text-xs font-extrabold text-brand">
            <span className="absolute -top-5 grid size-14 place-items-center rounded-full border-4 border-paper bg-brand text-white shadow-soft"><n.icon className="size-6" /></span>{n.label}
            {counts.now > 0 && <span className="absolute -top-5 start-1/2 ms-3 grid min-w-5 place-items-center rounded-full bg-violet px-1 text-[11px] text-white">{counts.now}</span>}
          </NavLink>
        ) : (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold ${isActive ? 'text-brand' : 'text-muted'}`}><n.icon className="size-7" />{n.label}</NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold text-muted"><Menu className="size-7" />المزيد</button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="المزيد">
        <div className="space-y-2">
          {WORK.map(row)}
          {PLATFORM.length > 0 && <><p className="flex items-center gap-2 px-1 pt-3 text-sm font-bold text-muted"><Basma still={!loading} className="size-4 text-brand" />منصة الوكالة</p>
            <div className="grid grid-cols-2 gap-2">{PLATFORM.map(n => <NavLink key={n.to} to={n.to} onClick={() => setMore(false)} className="flex min-h-20 flex-col justify-between gap-2 rounded-2xl bg-white p-4 font-bold shadow-soft"><n.icon className="size-6 text-brand" />{n.label}</NavLink>)}</div><div className="h-1" /></>}
          {row(NAV.settings)}
          <ThemeButton label className="min-h-14 w-full !justify-start !rounded-2xl bg-white px-4 text-lg font-bold shadow-soft [&>svg]:text-brand" />
          <button onClick={logout} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-muted"><LogOut className="size-5" />خروج</button>
        </div>
      </Sheet>
    </div>
  );
}
