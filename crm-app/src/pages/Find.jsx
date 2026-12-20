import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, Plus, CheckCircle2, Clock } from 'lucide-react';
import { Button, Card, Chip, Field, Input, Sheet, useToast } from '../ui.jsx';
import { find, ai } from '../api.js';
import { useStore } from '../store.jsx';

const CITIES = {
  'الجزائر': ['الجزائر العاصمة', 'وهران', 'قسنطينة', 'سطيف', 'البليدة', 'عنابة', 'تيزي وزو', 'باتنة', 'بجاية', 'تلمسان'],
  'الخليج': ['الرياض', 'جدة', 'الدمام', 'الخبر', 'مكة', 'المدينة', 'دبي', 'أبوظبي', 'الكويت', 'الدوحة'],
};
const KINDS = ['الكل', 'أسنان', 'تجميل'];
const COUNTS = [10, 20, 30];
const readFinds = () => { try { return JSON.parse(localStorage.getItem('finds')) || []; } catch { return []; } };
const ago = t => {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4));
  if (m < 1) return 'الآن';
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${h} ساعة`;
  return `قبل ${Math.round(h / 24)} يوم`;
};
const Group = ({ title, children }) => (
  <div><div className="mb-2 text-sm font-bold text-navy">{title}</div><div className="flex flex-wrap gap-2">{children}</div></div>
);

export default function Find() {
  const nav = useNavigate(), toast = useToast(), { updateLead, setAiPending } = useStore();
  const [market, setMarket] = useState('الجزائر');
  const [city, setCity] = useState('');
  const [other, setOther] = useState(false);
  const [kind, setKind] = useState('الكل');
  const [count, setCount] = useState(20);
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [finds, setFinds] = useState(readFinds);
  const [sheet, setSheet] = useState(false);

  const pickMarket = m => { setMarket(m); setCity(''); setOther(false); };
  const start = async () => {
    if (!city.trim()) return toast('اختار المدينة أول', 'error');
    setBusy(true);
    try {
      await find({ market, city: city.trim(), kind, count });
      const next = [{ date: Date.now(), city: city.trim(), kind, count }, ...readFinds()].slice(0, 10);
      localStorage.setItem('finds', JSON.stringify(next)); setFinds(next); setStarted(true);
    } catch (e) { toast(e.message || 'صار خطأ، جرّب مرة ثانية', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold">جيب عيادات</h1>
        <p className="mt-2 text-base leading-relaxed text-muted">قولي وين، والذكاء الاصطناعي يدوّر على عيادات نشيطة تدير إعلانات، يفحصها، ويكتبلك الرسائل. يوصلك إشعار في تيليجرام كي يكمّل.</p>
      </div>

      {started ? (
        <Card className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-12 text-brand" />
          <div className="text-xl font-extrabold">البحث بدا ⏳ ياخذ 3 إلى 8 دقايق</div>
          <div className="text-sm text-muted">تقدر تسكّر التطبيق، يوصلك إشعار في تيليجرام.</div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button variant="brand" size="lg" onClick={() => nav('/sort')}>شوف النتائج</Button>
            <Button variant="ghost" onClick={() => setStarted(false)}>بحث جديد</Button>
          </div>
        </Card>
      ) : (
        <Card className="space-y-5">
          <Group title="السوق">{Object.keys(CITIES).map(m => <Chip key={m} selected={market === m} onClick={() => pickMarket(m)}>{m}</Chip>)}</Group>
          <Group title="المدينة">
            {CITIES[market].map(c => <Chip key={c} selected={!other && city === c} onClick={() => { setCity(c); setOther(false); }}>{c}</Chip>)}
            <Chip selected={other} onClick={() => { setOther(true); setCity(''); }}>أخرى</Chip>
          </Group>
          {other && <Input autoFocus placeholder="اكتب اسم المدينة" value={city} onChange={e => setCity(e.target.value)} />}
          <Group title="النوع">{KINDS.map(k => <Chip key={k} selected={kind === k} onClick={() => setKind(k)}>{k}</Chip>)}</Group>
          <Group title="العدد">{COUNTS.map(n => <Chip key={n} selected={count === n} onClick={() => setCount(n)} className="min-w-16 text-center">{n}</Chip>)}</Group>
          <Button variant="brand" size="lg" className="w-full" loading={busy} onClick={start}><Search className="size-5" />ابدأ البحث</Button>
        </Card>
      )}

      {finds.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-lg font-extrabold">آخر عمليات البحث</h2>
          {finds.map((f, i) => (
            <Card key={i} className="flex items-center gap-3 !p-3">
              <Clock className="size-5 shrink-0 text-muted" />
              <div className="min-w-0 flex-1"><div className="font-bold">{f.city} · {f.kind} · {f.count}</div><div className="text-sm text-muted">{ago(f.date)}</div></div>
              <Button variant="ghost" onClick={() => nav('/sort')}>شوف النتائج</Button>
            </Card>
          ))}
        </div>
      )}

      <Button variant="ghost" className="w-full" onClick={() => setSheet(true)}><Plus className="size-5" />زيد عيادة بيدك</Button>
      <Manual open={sheet} onClose={() => setSheet(false)} market={market} updateLead={updateLead} setAiPending={setAiPending} toast={toast} />
    </div>
  );
}

function Manual({ open, onClose, market, updateLead, setAiPending, toast }) {
  const [f, setF] = useState({ business: '', city: '', phone: '', facebook: '', instagram: '' });
  const [busy, setBusy] = useState(false);
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const submit = async () => {
    if (!f.business.trim()) return toast('اكتب اسم العيادة', 'error');
    setBusy(true);
    try {
      const row = await updateLead({ id: 'm' + Date.now().toString(36), business: f.business.trim(), city: f.city.trim(), phone: f.phone.trim(), whatsapp: f.phone.trim(), facebook: f.facebook.trim(), instagram: f.instagram.trim().replace(/^@/, ''), stage: 'عميل محتمل', source: 'يدوي', market });
      try { await ai(row.id, 'analyze'); setAiPending(row.id); } catch { /* lead is saved anyway */ }
      toast('تزادت العيادة، الذكاء الاصطناعي يكتب الرسالة');
      setF({ business: '', city: '', phone: '', facebook: '', instagram: '' }); onClose();
    } catch (e) { toast(e.message || 'صار خطأ', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="زيد عيادة بيدك">
      <div className="space-y-3">
        <Field label="اسم العيادة"><Input value={f.business} onChange={set('business')} /></Field>
        <Field label="المدينة"><Input value={f.city} onChange={set('city')} /></Field>
        <Field label="واتساب / هاتف"><Input type="tel" dir="ltr" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="فيسبوك"><Input dir="ltr" value={f.facebook} onChange={set('facebook')} /></Field>
        <Field label="إنستغرام"><Input dir="ltr" value={f.instagram} onChange={set('instagram')} /></Field>
        <Button variant="brand" size="lg" className="w-full" loading={busy} onClick={submit}><Sparkles className="size-5" />زيدها</Button>
      </div>
    </Sheet>
  );
}
