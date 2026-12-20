import { useEffect, useState } from 'react';
import { Bell, Smartphone, ExternalLink, LogOut, Save } from 'lucide-react';
import { useStore } from '../store.jsx';
import { Card, Field, Input, Select, Button, useToast } from '../ui.jsx';
import { api } from '../api.js';
import { DEFAULT_MEET } from '../lib.js';

const pick = s => ({
  name: s.name || '',
  goal: String(s.goal || 10),
  start: s.start || '',
  meet: s.meet || DEFAULT_MEET,
  market: s.market || 'الجزائر',
});

export default function Settings() {
  const { settings, saveSettings } = useStore();
  const toast = useToast();
  const [form, setForm] = useState(() => pick(settings));
  const [saving, setSaving] = useState(false);

  // load saved values once the store has them
  useEffect(() => { setForm(pick(settings)); }, [settings]);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings({ ...form, goal: String(Math.max(1, Number(form.goal) || 10)) });
      toast('تحفظ');
    } catch (err) {
      toast(err.message, 'error');
    } finally { setSaving(false); }
  };

  const logout = async () => { try { await api('logout', { body: {} }); } catch {} location.reload(); };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">الإعدادات</h1>

      <form onSubmit={submit} className="space-y-4">
        <Card className="space-y-4">
          <Field label="اسمك في الرسائل">
            <Input value={form.name} onChange={set('name')} placeholder="مثلاً: عبدالرحمن" autoComplete="off" />
          </Field>
          <Field label="هدف الرسائل الجديدة في اليوم" hint="كم رسالة جديدة تحب تبعث كل يوم">
            <Input type="number" inputMode="numeric" min="1" value={form.goal} onChange={set('goal')} />
          </Field>
          <Field label="يوم بداية التحدي" hint="يوم 1 من تحدي الـ 14 يوم، يظهر في صفحة الأرقام">
            <Input type="date" value={form.start} onChange={set('start')} />
          </Field>
          <Field label="رابط الحجز" hint="الرابط اللي ترسله للعيادة لما تتفق معها">
            <Input type="url" dir="ltr" value={form.meet} onChange={set('meet')} />
          </Field>
          <Field label="السوق الافتراضي">
            <Select value={form.market} onChange={set('market')}>
              <option value="الجزائر">الجزائر</option>
              <option value="الخليج">الخليج</option>
            </Select>
          </Field>
        </Card>
        <Button type="submit" loading={saving} className="w-full"><Save className="size-5" />حفظ</Button>
      </form>

      <Card className="flex gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal/15 text-brand"><Bell className="size-5" /></span>
        <div>
          <h2 className="font-extrabold">الإشعارات</h2>
          <p className="mt-1 text-base leading-relaxed text-muted">الملخص اليومي يوصلك في تيليجرام 8:30 الصبح و9 الليل، وإشعار كي يكمّل البحث على العيادات وكي ترد عيادة في إنستغرام.</p>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue/10 text-blue"><Smartphone className="size-5" /></span>
          <div>
            <h2 className="font-extrabold">تطبيق على التيليفون</h2>
            <p className="mt-1 text-sm text-muted">حطّ الـ CRM في الشاشة الرئيسية وافتحه مثل التطبيق.</p>
          </div>
        </div>
        <ul className="space-y-2 text-base leading-relaxed">
          <li className="rounded-2xl bg-sand p-3"><b>أندرويد (Chrome):</b> اضغط ⋮ فوق، ثم "إضافة للشاشة الرئيسية".</li>
          <li className="rounded-2xl bg-sand p-3"><b>آيفون (Safari):</b> اضغط زر المشاركة، ثم "إضافة للشاشة الرئيسية".</li>
        </ul>
      </Card>

      <Card className="flex flex-col gap-2">
        <a href="/crm-classic/" className="flex min-h-11 items-center gap-3 rounded-2xl px-2 font-bold text-navy hover:bg-sand">
          <ExternalLink className="size-5 text-brand" />النسخة القديمة
        </a>
        <button onClick={logout} className="flex min-h-11 items-center gap-3 rounded-2xl px-2 font-bold text-red-700 hover:bg-red-50">
          <LogOut className="size-5" />خروج
        </button>
      </Card>
    </div>
  );
}
