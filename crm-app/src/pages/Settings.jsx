import { useEffect, useRef, useState } from 'react';
import { Bell, Smartphone, ExternalLink, LogOut, Save, MessageCircle, MessagesSquare } from '../icons.jsx';
import { useStore } from '../store.jsx';
import { Card, Chip, Field, Input, Button, useToast } from '../ui.jsx';
import { api } from '../api.js';
import { isAndroid, MS_HOW, WA_HOW } from '../channels.jsx';
import { DEFAULT_MEET, DZ_MARKET, GULF_MARKET, JO, dailyOf, isPhone, ls } from '../lib.js';
import { InstallCard } from '../install.jsx';
import Partners, { Doors, MyPass } from '../partners.jsx';

const pick = s => ({ name: s.name || '', total: String(dailyOf(s)), meet: s.meet || DEFAULT_MEET, market: s.market || DZ_MARKET });

// Kept on this device only: a phone and a computer don't open WhatsApp the same way, and Facebook Lite can take Messenger's links.
function Opening({ store, icon: Icon, tone, title, hint, ways }) {
  const [how, setHow] = useState(() => ls.get(store)), pickHow = v => { ls.set(store, v); setHow(v); };
  return (
    <Card className="space-y-3">
      <div className="flex gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`}><Icon className="size-5" /></span>
        <div><h2 className="font-extrabold">{title}</h2><p className="mt-0.5 text-sm text-muted">{hint}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">{[['', 'تلقائي'], ...ways].map(([v, t]) => <Chip key={v} selected={how === v} aria-pressed={how === v} onClick={() => pickHow(v)}>{t}</Chip>)}</div>
    </Card>
  );
}

export default function Settings() {
  const { settings, saveSettings } = useStore(), toast = useToast();
  const [form, setForm] = useState(() => pick(settings)), [saving, setSaving] = useState(false), touched = useRef(false);
  useEffect(() => { if (!touched.current) setForm(pick(settings)); }, [settings]); // saved values arrive late: never over what is being typed
  const put = (k, v) => { touched.current = true; setForm(f => ({ ...f, [k]: v })); }, set = k => e => put(k, e.target.value);

  const submit = async e => {
    e.preventDefault(); setSaving(true);
    try { const n = String(Math.min(300, Math.max(1, Math.round(Number(form.total)) || 20))); await saveSettings({ ...form, total: n, daily: n }); touched.current = false; toast('تحفظ'); }
    catch (err) { toast(err.message, 'error'); } finally { setSaving(false); }
  };
  const logout = async () => { try { await api('logout', { body: {} }); } catch { /* the page reloads anyway */ } location.reload(); };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-extrabold">الإعدادات</h1>
      <form onSubmit={submit} className="space-y-4">
        <Card className="space-y-4">
          <Field label="اسمك في الرسائل"><Input value={form.name} onChange={set('name')} placeholder={JO ? '' : 'عبد المعز'} required={JO} autoComplete="off" /></Field>
          <Field label="شحال من رسالة في النهار" hint="الرسائل الجديدة والمتابعات مع بعض"><Input type="number" inputMode="numeric" min="1" max="300" value={form.total} onChange={set('total')} /></Field>
          {!JO && <div><div className="mb-1.5 text-sm font-bold">وين تحوس على العيادات</div><div className="flex gap-2">{[DZ_MARKET, GULF_MARKET].map(m => <Chip key={m} selected={form.market === m} aria-pressed={form.market === m} onClick={() => put('market', m)}>{m}</Chip>)}</div></div>}
          {!JO && <Field label="رابط حجز المكالمة" hint="للعيادات الخليجية كي يوافقو على المكالمة"><Input type="url" dir="ltr" value={form.meet} onChange={set('meet')} /></Field>}
        </Card>
        <Button type="submit" loading={saving} className="w-full"><Save className="size-5" />حفظ</Button>
      </form>

      <Opening store="crm.wa" icon={MessageCircle} tone="bg-wa/10 text-wa" title="كيفاش يتحل واتساب" ways={Object.entries(WA_HOW).filter(([k]) => k !== 'desktop' || !isPhone())}
        hint="خليها على تلقائي. إذا واتساب ما يتحلش كي تضغط «ابعث» جرب وحدة أخرى. تتبدل في هاذ الجهاز برك" />
      {isAndroid() && <Opening store="crm.ms" icon={MessagesSquare} tone="bg-ms/10 text-ms" title="كيفاش يتحل ماسنجر" ways={Object.entries(MS_HOW)}
        hint="تلقائي يحل تطبيق ماسنجر مباشرة على محادثة العيادة. الرابط العادي يقدر يحلو فيسبوك لايت" />}

      {JO ? <><InstallCard /><MyPass /></> : <><Doors /><Partners /></>}

      {!JO && <Card className="flex gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal/15 text-brand"><Bell className="size-5" /></span>
        <div><h2 className="font-extrabold">الإشعارات</h2><p className="mt-0.5 text-sm leading-relaxed text-muted">ملخص النهار يوصلك في تيليجرام على 8:30 الصبح و9 الليل بتوقيت السعودية، وإشعار كي يكمل البحث وكي ترد عليك عيادة في واتساب ولا إنستغرام</p></div>
      </Card>}

      <Card className="space-y-3">
        <div className="flex gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue/10 text-blue"><Smartphone className="size-5" /></span>
          <div><h2 className="font-extrabold">حطو في التيليفون كيما تطبيق</h2><p className="mt-0.5 text-sm text-muted">يتحل بضغطة وحدة من الشاشة الرئيسية</p></div>
        </div>
        <ul className="space-y-2 text-sm leading-relaxed">
          <li className="rounded-2xl bg-sand p-3"><b>أندرويد (كروم):</b> اضغط ⋮ الفوق ومن بعد «إضافة إلى الشاشة الرئيسية»</li>
          <li className="rounded-2xl bg-sand p-3"><b>آيفون (سفاري):</b> اضغط زر المشاركة ومن بعد «إضافة إلى الشاشة الرئيسية»</li>
        </ul>
      </Card>

      <Card className="flex flex-col gap-1 !p-2">
        {!JO && <a href="/crm-classic/" className="flex min-h-12 items-center gap-3 rounded-2xl px-3 font-bold hover:bg-sand"><ExternalLink className="size-5 text-brand" />النسخة القديمة</a>}
        <button onClick={logout} className="flex min-h-12 items-center gap-3 rounded-2xl px-3 font-bold text-red-700 hover:bg-red-50"><LogOut className="size-5" />خروج</button>
      </Card>
    </div>
  );
}
