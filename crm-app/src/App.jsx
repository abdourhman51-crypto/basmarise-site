import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { StoreProvider, useStore } from './store.jsx';
import { CH } from './lib.js';
import { endTrip, leftTrip } from './channels.jsx';
import { Button, Sheet, Spinner, ToastProvider, useToast } from './ui.jsx';
import Login from './Login.jsx';
import Layout from './Layout.jsx';
import Today from './pages/Today.jsx';
import Focus from './pages/Focus.jsx';
import Find from './pages/Find.jsx';
import Sort from './pages/Sort.jsx';
import Clinics from './pages/Clinics.jsx';
import Clinic from './pages/Clinic.jsx';
import Stats from './pages/Stats.jsx';
import Settings from './pages/Settings.jsx';
import Clients from './pages/Clients.jsx';

// The phone closed the CRM while the owner was in WhatsApp: ask once whether that message left, so it is never lost nor sent twice.
function PendingAsk() {
  const { leads, loading, mark } = useStore(), nav = useNavigate(), toast = useToast();
  const [trip, setTrip] = useState(leftTrip);
  if (!trip || loading) return null;
  const lead = leads.find(l => l.id === trip.id), close = () => { endTrip(); setTrip(null); };
  if (!lead) return null;
  const call = trip.ch === 'tel';
  return (
    <Sheet open onClose={close} title={call ? 'كلمتهم؟' : 'بعثتها؟'}>
      <p className="mb-4 text-lg leading-relaxed">{call ? `كنت تعيط لـ ${lead.business}` : `كنت تبعث لـ ${lead.business} في ${(CH[trip.ch] || {}).label || 'القناة'}`}</p>
      <div className="flex gap-2">
        {call
          ? <Button size="lg" className="flex-[2]" onClick={() => { close(); nav(`/focus/go/${lead.id}?ch=tel`); }}>إيه، نسجل واش صرا</Button>
          : <Button size="lg" className="flex-[2]" onClick={() => { mark(trip.id, trip.steps); close(); toast('تسجلت'); }}>إيه، بعثتها</Button>}
        <Button size="lg" variant="ghost" className="flex-1" onClick={close}>لا</Button>
      </div>
    </Sheet>
  );
}
function Notices() {
  const { notice, setNotice } = useStore(), toast = useToast();
  useEffect(() => { if (notice) { toast(notice, 'error'); setNotice(''); } }, [notice, setNotice, toast]);
  return null;
}

export default function App() {
  const [auth, setAuth] = useState(null); // null = checking
  const [offline, setOffline] = useState(false);
  const check = useCallback(() => { setOffline(false); return api('me').then(() => setAuth(true)).catch(e => (e.status === 401 ? setAuth(false) : setOffline(true))); }, []);
  useEffect(() => {
    check();
    const f = () => setAuth(false);
    window.addEventListener('auth:required', f);
    return () => window.removeEventListener('auth:required', f);
  }, [check]);

  if (auth === null) return (
    <div className="grid min-h-dvh place-items-center px-4 text-center text-brand">
      {offline ? <div className="space-y-3 text-navy"><p className="font-bold">ما قدرناش نوصلو للسيرفر</p><Button onClick={check}>عاود جرب</Button></div> : <Spinner className="size-8" />}
    </div>
  );
  if (!auth) return <Login onDone={() => setAuth(true)} />;
  return (
    <ToastProvider>
      <StoreProvider>
        <Notices /><PendingAsk />
        <Routes>
          <Route path="/focus/:mode" element={<Focus />} />
          <Route path="/focus/:mode/:id" element={<Focus />} />
          <Route element={<Layout />}>
            <Route index element={<Today />} />
            <Route path="find" element={<Find />} />
            <Route path="sort" element={<Sort />} />
            <Route path="clinics" element={<Clinics />} />
            <Route path="clinic/:id" element={<Clinic />} />
            <Route path="stats" element={<Stats />} />
            <Route path="settings" element={<Settings />} />
            <Route path="clients" element={<Clients />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </StoreProvider>
    </ToastProvider>
  );
}
