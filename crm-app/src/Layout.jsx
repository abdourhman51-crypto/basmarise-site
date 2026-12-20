import { NavLink, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { CalendarCheck, Search, ListChecks, Building2, BarChart3, Settings, Users, Menu, LogOut } from 'lucide-react';
import { useStore } from './store.jsx';
import { Sheet, Badge } from './ui.jsx';
import { api } from './api.js';

const NAV = [
  { to: '/', label: 'اليوم', icon: CalendarCheck, badge: 'ready' },
  { to: '/find', label: 'جيب عيادات', short: 'جيب', icon: Search },
  { to: '/sort', label: 'فرز', icon: ListChecks, badge: 'sort' },
  { to: '/clinics', label: 'العيادات', icon: Building2 },
  { to: '/stats', label: 'الأرقام', icon: BarChart3 },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
  { to: '/clients', label: 'الزبائن', icon: Users },
];
const MAIN = NAV.slice(0, 4), MORE = NAV.slice(4);

function useCounts() {
  const { due, sortList } = useStore();
  const today = due.ready.length + due.followups.length + due.replies.length;
  return { ready: today, sort: sortList.length };
}
const Count = ({ n }) => n > 0 ? <Badge tone="teal" className="min-w-6 justify-center">{n}</Badge> : null;
const linkEnd = to => to === '/';

export default function Layout() {
  const counts = useCounts(), [more, setMore] = useState(false);
  const logout = async () => { try { await api('logout', { body: {} }); } catch {} location.reload(); };
  return (
    <div className="min-h-dvh md:flex">
      {/* desktop sidebar (right side in RTL) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 bg-navy p-4 text-on-dark md:flex">
        <img src="/img/logo.webp" alt="BasmaRise" className="mx-auto mb-6 mt-2 h-10 w-auto brightness-0 invert" />
        {NAV.map(n => (
          <NavLink key={n.to} to={n.to} end={linkEnd(n.to)}
            className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-2xl px-4 text-base font-bold transition ${isActive ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/8'}`}>
            <n.icon className="size-5" /><span className="flex-1">{n.label}</span><Count n={counts[n.badge]} />
          </NavLink>
        ))}
        <button onClick={logout} className="mt-auto flex min-h-11 items-center gap-3 rounded-2xl px-4 text-sm text-white/50 hover:bg-white/8"><LogOut className="size-4" />خروج</button>
      </aside>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8"><div className="mx-auto max-w-5xl"><Outlet /></div></main>

      {/* mobile bottom tabs */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-navy/10 bg-white/95 backdrop-blur md:hidden">
        {MAIN.map(n => (
          <NavLink key={n.to} to={n.to} end={linkEnd(n.to)}
            className={({ isActive }) => `relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold ${isActive ? 'text-brand' : 'text-muted'}`}>
            <n.icon className="size-6" />{n.short || n.label}
            {counts[n.badge] > 0 && <span className="absolute top-1.5 start-1/2 ms-2 grid min-w-5 place-items-center rounded-full bg-teal px-1 text-[11px] text-navy">{counts[n.badge]}</span>}
          </NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold text-muted"><Menu className="size-6" />المزيد</button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="المزيد">
        <div className="space-y-2">
          {MORE.map(n => (
            <NavLink key={n.to} to={n.to} onClick={() => setMore(false)} className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 text-lg font-bold shadow-soft"><n.icon className="size-5 text-brand" />{n.label}</NavLink>
          ))}
          <button onClick={logout} className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-muted"><LogOut className="size-5" />خروج</button>
        </div>
      </Sheet>
    </div>
  );
}
