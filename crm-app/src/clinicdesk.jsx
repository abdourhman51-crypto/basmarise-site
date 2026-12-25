// Clients page: give a clinic its own desk (/clinic), its goal, and a new password when they lose it.
import { useState } from 'react';
import { CalendarDays, Copy } from 'lucide-react';
import { Button, Field, Input, Sheet, useToast } from './ui.jsx';
import { today } from './lib.js';
export async function desk(a, body = {}) {
  let r; try { r = await fetch('/api/clinic?a=' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('ما كانش أنترنت، جرب مرة ثانية'); }
  const j = await r.json().catch(() => ({})); if (r.status === 401) window.dispatchEvent(new Event('auth:required')); if (!r.ok) throw new Error(j.error || 'صرا خطأ، جرب مرة ثانية'); return j.data;
}
export function DeskButton({ client, clinic, onChange }) {
  const toast = useToast(), [open, setOpen] = useState(false), [f, setF] = useState({}), [creds, setCreds] = useState(null), [busy, setBusy] = useState(false);
  const show = () => { setCreds(null); setF({ doctor: client.owner || '', login: '', n: clinic?.goal?.n || '', from: clinic?.goal?.from || client.start || today(), days: clinic?.goal?.days || 30 }); setOpen(true); };
  const run = async (a, b, ok) => { setBusy(true); try { const r = await desk(a, { client: client.id, ...b }); if (r?.password) setCreds(r); if (ok) toast(ok); onChange(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  const text = creds && `${location.origin}/clinic/\nاسم الدخول: ${creds.login}\nكلمة السر: ${creds.password}`, set = k => e => setF({ ...f, [k]: e.target.value });
  return (<>
    <Button variant={clinic ? 'ghost' : 'brand'} onClick={show}><CalendarDays className="size-5" />{clinic ? 'نظام العيادة' : 'افتح لها نظام المواعيد'}</Button>
    <Sheet open={open} onClose={() => setOpen(false)} title={client.business}>
      <div className="space-y-5 pb-2">
        {creds ? <><p className="font-bold">ابعث هاذو للطبيب</p><pre className="whitespace-pre-wrap rounded-2xl bg-white p-4 text-lg font-bold shadow-soft [overflow-wrap:anywhere]">{text}</pre><p className="font-bold text-amber-800">كلمة السر تبان مرة وحدة برك. انسخها ضرك</p><Button size="lg" className="w-full" onClick={() => navigator.clipboard.writeText(text).then(() => toast('تنسخت'), () => toast('انسخها بيدك', 'error'))}><Copy className="size-5" />انسخ</Button></>
          : !clinic ? <form className="space-y-4" onSubmit={e => { e.preventDefault(); run('setup', f); }}><Field label="اسم الطبيب"><Input value={f.doctor} onChange={set('doctor')} /></Field><Field label="اسم الدخول" hint="حروف لاتينية وأرقام، بلا فراغ"><Input dir="ltr" autoCapitalize="none" value={f.login} onChange={set('login')} /></Field><Button type="submit" size="lg" className="w-full" loading={busy}>افتح النظام</Button></form>
          : <><form className="space-y-4" onSubmit={e => { e.preventDefault(); run('setgoal', f, 'تحفظ الهدف'); }}><h3 className="font-extrabold">الهدف اللي يشوفو الطبيب</h3><Field label="شحال مريض يجي من الإعلان"><Input type="number" min="0" value={f.n} onChange={set('n')} /></Field><div className="grid grid-cols-2 gap-3"><Field label="من نهار الإطلاق"><Input type="date" value={f.from} onChange={set('from')} /></Field><Field label="في شحال من يوم"><Input type="number" min="1" value={f.days} onChange={set('days')} /></Field></div><Button type="submit" className="w-full" loading={busy}>حفظ الهدف</Button></form>
            <Button variant="ghost" className="w-full" disabled={busy} onClick={() => confirm('نديرو للطبيب كلمة سر جديدة؟ القديمة ما تبقاش تخدم') && run('resetowner')}>الطبيب نسى كلمة السر</Button></>}
      </div>
    </Sheet></>);
}
