import { useState } from 'react';
import { api } from './api.js';
import { Button, Input } from './ui.jsx';

export default function Login({ onDone }) {
  const [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('login', { body: { password: p } }); onDone(); }
    catch (x) { setErr(x.status === 401 ? 'كلمة السر غالطة' : x.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-dvh place-items-center bg-navy px-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-7 shadow-2xl">
        <img src="/img/logo.webp" alt="BasmaRise" className="mx-auto h-12 w-auto" />
        <h1 className="text-center text-xl font-extrabold">أهلا بيك</h1>
        <Input type="password" value={p} onChange={e => setP(e.target.value)} placeholder="كلمة السر" autoComplete="current-password" required autoFocus />
        {err && <div className="text-center text-sm font-bold text-red-600">{err}</div>}
        <Button size="lg" className="w-full" loading={busy}>دخول</Button>
      </form>
    </div>
  );
}
