import { useCallback, useEffect, useState } from 'react';
import { Watch } from './mail.jsx';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { StoreProvider, useStore } from './store.jsx';
import { endTrip, leftTrip, markOf } from './channels.jsx';
import { AskSent } from './ask.jsx';
import { Button, Sheet, Spinner, ToastProvider, useToast } from './ui.jsx';
import { JO } from './space.js';
import { InstallAsk } from './install.jsx';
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
import Script from './pages/Script.jsx';
import Call from './pages/Call.jsx';
import Now from './pages/Now.jsx';
import Agency from './pages/Agency.jsx';
import Sources from './pages/Sources.jsx';
import Clients from './pages/Clients.jsx';

// The phone closed the CRM while the owner was in WhatsApp: ask once whether that message left, so it is never lost nor sent twice.
function PendingAsk() {
  const { leads, loading, mark, dropCh, findWa } = useStore(), nav = useNavigate(), toast = useToast();
  const [trip, setTrip] = useState(leftTrip);
  if (!trip || loading) return null;
  const lead = leads.find(l => l.id === trip.id), close = () => { endTrip(); setTrip(null); };
  if (!lead || (trip.ch !== 'tel' && trip.was && markOf(lead) !== trip.was)) return null; // already seen by the server
  const call = trip.ch === 'tel';
  return (
    <Sheet open onClose={close} title={lead.business || 'آخر عيادة'}>
      {call ? (
        <>
          <p className="mb-4 text-lg leading-relaxed">كنت تعيطلهم. كلمتهم؟</p>
          <div className="flex gap-2">
            <Button size="lg" className="flex-[2]" onClick={() => { close(); nav(`/focus/go/${lead.id}?ch=tel`); }}>إيه، نسجل واش صرا</Button>
            <Button size="lg" variant="ghost" className="flex-1" onClick={close}>لا</Button>
          </div>
        </>
      ) : (
        <AskSent trip={trip} onNo={close} onDead={k => { dropCh(lead.id, k); close(); toast('تسجلت'); }}
          onYes={t => { mark(t.id, t.steps); if (t.page && t.ch === 'wa') findWa(t.id).catch(() => {}); close(); toast('تسجلت'); }} />
      )}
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
        <Notices /><PendingAsk />{!JO && <Watch />}{JO && <InstallAsk />}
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
            <Route path="script" element={<Script />} />
            <Route path="call" element={<Call />} />
            <Route path="settings" element={<Settings />} />
            {!JO && <Route path="agency" element={<Agency />} />}
            {!JO && <Route path="sources" element={<Sources />} />}
            {!JO && <Route path="now" element={<Now />} />}
            {!JO && <Route path="clients" element={<Clients />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </StoreProvider>
    </ToastProvider>
  );
}
