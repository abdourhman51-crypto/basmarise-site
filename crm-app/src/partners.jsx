// Settings page: every door to the system in one place, and the partner's account (name, password, how much they work).
import { useCallback, useEffect, useState } from 'react';
import { Copy, DoorOpen, UserPlus, Users } from 'lucide-react';
import { api } from './api.js';
import { copyText, cnt } from './lib.js';
import { Badge, Button, Card, Field, Input, Sheet, useToast } from './ui.jsx';

const run = async body => (await api('partners', { body })).data;
const EMPTY = { name: '', login: '', password: '' };
const Icon = ({ i: I, tone }) => <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`}><I className="size-5" /></span>;

export function Doors() {
  return (
    <Card className="space-y-3">
      <div className="flex gap-3"><Icon i={DoorOpen} tone="bg-violet/10 text-violet" /><div><h2 className="font-extrabold">كامل المداخل في صفحة وحدة</h2><p className="mt-0.5 text-sm text-muted">الموقع، الـCRM تاعك، نظام العيادات وواجهة شريكك. حطها في التيليفون وما تكتب حتى رابط</p></div></div>
      <a href="/start/" className="flex min-h-12 items-center justify-center rounded-2xl border border-navy/10 px-4 font-bold">افتح صفحة المداخل</a>
    </Card>
  );
}

export default function Partners() {
  const toast = useToast(), [rows, setRows] = useState([]), [open, setOpen] = useState(false), [f, setF] = useState(EMPTY), [creds, setCreds] = useState(null), [busy, setBusy] = useState(false);
  const load = useCallback(() => run({}).then(r => setRows(r || []), () => { /* shown next time */ }), []);
  useEffect(() => { load(); }, [load]);
  const go = async (body, ok) => {
    setBusy(true);
    try { const r = await run(body); if (r?.password) { setCreds(r); setOpen(true); } else if (body.do === 'edit') setOpen(false); if (ok) toast(ok); load(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const text = creds && `${location.origin}/jo/\nاسم الدخول: ${creds.login}\nكلمة السر: ${creds.password}`;
  return (
    <Card className="space-y-3">
      <div className="flex gap-3"><Icon i={Users} tone="bg-teal/15 text-brand" /><div><h2 className="font-extrabold">شريكي في الأردن</h2><p className="mt-0.5 text-sm text-muted">عندو واجهتو باسمو، يجيب عيادات الأردن برك. ما يشوفش عياداتك ولا زبائنك</p></div></div>
      {rows.map(u => (
        <div key={u.id} data-testid="partner" className="space-y-2 rounded-2xl bg-sand p-3">
          <div className="flex items-center gap-2"><b className="flex-1">{u.name} <bdi dir="ltr" className="text-sm font-normal text-muted">{u.login}</bdi></b>{!u.active && <Badge tone="red">موقف</Badge>}</div>
          <p className="text-sm text-muted">{cnt(u.clinics, 'clinic')} · بعث لـ {u.sent} · ردو {u.replied}</p>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1 !px-3 text-sm" disabled={busy} onClick={() => { setCreds(null); setF({ ...EMPTY, id: u.id, name: u.name, login: u.login }); setOpen(true); }}>بدل الدخول</Button>
            <Button variant="ghost" className="flex-1 !px-3 text-sm" disabled={busy} onClick={() => (!u.active || window.confirm('نوقفو الدخول تاعو؟ العيادات تاعو تبقى')) && go({ do: 'active', id: u.id, on: !u.active }, 'تحفظ')}>{u.active ? 'وقف الدخول' : 'رجع الدخول'}</Button>
          </div>
        </div>
      ))}
      <Button variant={rows.length ? 'ghost' : 'brand'} className="w-full" onClick={() => { setCreds(null); setF(EMPTY); setOpen(true); }}><UserPlus className="size-5" />{rows.length ? 'زيد شريك آخر' : 'افتح حساب جديد'}</Button>
      <Sheet open={open} onClose={() => { setOpen(false); setCreds(null); }} title={creds ? creds.name : 'حساب الشريك'}>
        {creds ? (
          <div className="space-y-4 pb-2">
            <p className="font-bold">ابعثلو هاذو</p>
            <pre className="[unicode-bidi:plaintext] whitespace-pre-wrap rounded-2xl bg-white p-4 text-lg font-bold shadow-soft [overflow-wrap:anywhere]">{text}</pre>
            <p className="font-bold text-amber-800">كلمة السر تبان مرة وحدة برك. انسخها دروك</p>
            <Button size="lg" className="w-full" onClick={async () => toast(...(await copyText(text) ? ['تنسخت'] : ['انسخها بيدك', 'error']))}><Copy className="size-5" />انسخ</Button>
          </div>
        ) : (
          <form className="space-y-4 pb-2" onSubmit={e => { e.preventDefault(); go({ do: f.id ? 'edit' : 'add', ...f }, f.id && !f.password ? 'تحفظ' : ''); }}>
            {!f.id && <Field label="اسمو" hint="يبان في واجهتو وفي الرسائل اللي يبعثها للعيادات"><Input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} autoComplete="off" /></Field>}
            <Field label="اسم الدخول" hint="بالعربية ولا باللاتينية"><Input dir="auto" autoCapitalize="none" autoComplete="off" value={f.login} onChange={e => setF({ ...f, login: e.target.value })} /></Field>
            <Field label="كلمة السر" hint={f.id ? 'خليها فارغة إذا ما تحبش تبدلها. 8 حروف على الأقل' : '8 حروف على الأقل. إذا خليتها فارغة نختارولك وحدة'}><Input dir="ltr" autoComplete="off" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></Field>
            <Button type="submit" size="lg" className="w-full" loading={busy}>{f.id ? 'حفظ' : 'افتح الحساب'}</Button>
          </form>
        )}
      </Sheet>
    </Card>
  );
}

// The partner's own password, on their screen.
export function MyPass() {
  const toast = useToast(), [f, setF] = useState({ old: '', next: '' }), [busy, setBusy] = useState(false), set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => { e.preventDefault(); setBusy(true); try { await api('mypass', { body: f }); setF({ old: '', next: '' }); toast('تبدلت كلمة السر'); } catch (x) { toast(x.message, 'error'); } finally { setBusy(false); } };
  return (
    <Card><form onSubmit={submit} className="space-y-4">
      <h2 className="font-extrabold">بدل كلمة السر</h2>
      <Field label="كلمة السر القديمة"><Input type="password" value={f.old} onChange={set('old')} autoComplete="current-password" /></Field>
      <Field label="كلمة السر الجديدة" hint="8 حروف على الأقل"><Input type="password" value={f.next} onChange={set('next')} autoComplete="new-password" /></Field>
      <Button type="submit" variant="ghost" className="w-full" loading={busy} disabled={!f.old || !f.next}>بدلها</Button>
    </form></Card>
  );
}
