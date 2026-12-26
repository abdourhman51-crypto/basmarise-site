// Puts the partner's space on their phone or computer like an app. The browser offers it through an event (kept by index.html, it can
// come before React); where there is no event (iPhone, Firefox...) the same window shows the presses to make.
import { useEffect, useState } from 'react';
import { Download, MonitorSmartphone, MoreVertical, Share, SquarePlus } from 'lucide-react';
import { Button, Card, Sheet, useToast } from './ui.jsx';
import { isApple, isPhone, ls, num } from './lib.js';

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const KEY = 'install.later', WAIT = 2 * 864e5;
const Step = ({ i: I, children }) => <li className="flex items-center gap-3 rounded-2xl bg-white p-4 font-bold shadow-soft"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal/15 text-brand"><I className="size-5" /></span><span>{children}</span></li>;

function useInstall() {
  const [ask, setAsk] = useState(() => window.brInstall || null), [done, setDone] = useState(installed);
  useEffect(() => {
    const got = () => setAsk(window.brInstall || null), ok = () => { window.brInstall = null; setAsk(null); setDone(true); };
    window.addEventListener('br-install', got); window.addEventListener('appinstalled', ok);
    return () => { window.removeEventListener('br-install', got); window.removeEventListener('appinstalled', ok); };
  }, []);
  // the browser lets one event be used once
  const go = async () => { const e = ask; window.brInstall = null; setAsk(null); e.prompt(); return (await e.userChoice).outcome === 'accepted'; };
  return { ask, done, go };
}
function How() {
  if (isApple()) return (
    <><ol className="space-y-2"><Step i={Share}>اضغط زر المشاركة في المتصفح</Step><Step i={SquarePlus}>اختار «إضافة إلى الشاشة الرئيسية»</Step><Step i={Download}>اضغط «إضافة»</Step></ol>
      <p className="text-sm text-muted">بعدها افتحه من الأيقونة وادخل اسمك وكلمة السر مرة وحدة</p></>
  );
  return <><ol className="space-y-2"><Step i={MoreVertical}>{isPhone() ? 'اضغط ⋮ فوق في كروم' : 'افتح القائمة ⋮ فوق في كروم'}</Step><Step i={Download}>{isPhone() ? 'اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق»' : 'اختار «تثبيت الصفحة كتطبيق»، ممكن تلاقيها داخل «البث والحفظ والمشاركة»'}</Step></ol>
    <p className="text-sm text-muted">إذا فاتح من متصفح ثاني، افتح نفس الرابط في كروم</p></>;
}
function Window({ open, onClose, it }) {
  const toast = useToast(), press = async () => { const yes = await it.go(); if (yes) toast('تمام، الأيقونة صارت عندك'); onClose(yes); };
  return (
    <Sheet open={open} onClose={() => onClose(false)} title="ثبت التطبيق عندك">
      <div className="space-y-4 pb-2" data-testid="install">
        <div className="flex items-center gap-4"><img src="/img/app/jo-192.png" alt="" className="size-20 rounded-2xl shadow-soft" /><p className="text-lg leading-relaxed">يفتح بضغطة وحدة من {isPhone() ? 'شاشة التلفون' : 'سطح المكتب'}، بدون ما تكتب الرابط</p></div>
        {it.ask ? <Button size="lg" variant="primary" className="w-full" onClick={press}><Download className="size-5" />ثبت الآن</Button> : <How />}
        <button type="button" onClick={() => onClose(false)} className="min-h-12 w-full font-bold text-muted">بعدين</button>
      </div>
    </Sheet>
  );
}
// Right after the login; «later» keeps quiet for two days.
export function InstallAsk() {
  const it = useInstall(), [open, setOpen] = useState(false);
  useEffect(() => {
    if (installed() || Date.now() - num(ls.get(KEY)) < WAIT) return;
    const t = setTimeout(() => setOpen(true), 1200); // time for the browser to offer it
    return () => clearTimeout(t);
  }, []);
  return <Window it={it} open={open && !it.done} onClose={() => { ls.set(KEY, String(Date.now())); setOpen(false); }} />;
}
export function InstallCard() {
  const it = useInstall(), [open, setOpen] = useState(false);
  if (it.done) return null;
  return (
    <Card className="space-y-3">
      <div className="flex gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet/10 text-violet"><MonitorSmartphone className="size-5" /></span><div><h2 className="font-extrabold">ثبت التطبيق</h2><p className="mt-0.5 text-sm text-muted">أيقونة على التلفون أو الكمبيوتر، بدون رابط</p></div></div>
      <Button variant="ghost" className="w-full" onClick={() => setOpen(true)}><Download className="size-5" />ثبت</Button>
      <Window it={it} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}
