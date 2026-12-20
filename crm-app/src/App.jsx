import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import { StoreProvider } from './store.jsx';
import { ToastProvider, Spinner } from './ui.jsx';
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

export default function App() {
  const [auth, setAuth] = useState(null); // null = checking
  const check = useCallback(() => api('me').then(() => setAuth(true)).catch(() => setAuth(false)), []);
  useEffect(() => {
    check();
    const f = () => setAuth(false);
    window.addEventListener('auth:required', f);
    return () => window.removeEventListener('auth:required', f);
  }, [check]);

  if (auth === null) return <div className="grid min-h-dvh place-items-center text-brand"><Spinner className="size-8" /></div>;
  if (!auth) return <Login onDone={() => setAuth(true)} />;
  return (
    <ToastProvider>
      <StoreProvider>
        <Routes>
          <Route path="/focus/:mode" element={<Focus />} />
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
