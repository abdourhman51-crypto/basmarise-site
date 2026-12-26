import { useState } from 'react';
import { api } from './api.js';
import { Button, Input } from './ui.jsx';
import { JO } from './space.js';

export default function Login({ onDone }) {
  const [p, setP] = useState(''), [who, setWho] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('login', { body: JO ? { login: who, password: p } : { password: p } }); onDone(); }
    catch (x) { setErr(x.status === 401 && !JO ? 'كلمة السر غالطة' : x.message); } finally { setBusy(false); }
  };
  return (
    <div className="grid min-h-dvh place-items-center bg-navy px-5">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-7 shadow-2xl">
        <img src="/img/logo.webp" alt="BasmaRise" className="mx-auto h-12 w-auto" />
        <h1 className="text-center text-xl font-extrabold">أهلا بيك</h1>
        {JO && <p className="text-center text-muted">عيادات الأردن</p>}
        {JO && <Input value={who} onChange={e => setWho(e.target.value)} dir="auto" autoCapitalize="none" aria-label="اسم الدخول" placeholder="اسم الدخول" autoComplete="username" required autoFocus />}
        <Input type="password" aria-label="كلمة السر" value={p} onChange={e => setP(e.target.value)} placeholder="كلمة السر" autoComplete="current-password" required autoFocus={!JO} />
        {err && <div className="text-center text-sm font-bold text-red-600">{err}</div>}
        <Button size="lg" className="w-full" loading={busy}>دخول</Button>
      </form>
    </div>
  );
}
