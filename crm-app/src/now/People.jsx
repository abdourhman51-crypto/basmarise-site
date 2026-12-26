// The people: what the filter tells us. Shares only, never a name; and the sentence that shows a clinic we know its patients.
import { useState } from 'react';
import { Copy, ShieldCheck } from 'lucide-react';
import { Button, Card, useToast } from '../ui.jsx';
import { Bars, Donut, n3, pct, Title, TOPIC } from './bits.jsx';

const ENOUGH = 30;
export default function People({ s }) {
  const p = s.people, [topic, setTopic] = useState(''), toast = useToast();
  const sum = a => a.reduce((x, r) => x + r[1], 0), rows = a => { const t = sum(a); return a.map(([name, v]) => ({ name, v: pct(v, t), end: <><b>{pct(v, t)}%</b> <span className="text-muted">({v})</span></> })); };
  if (!p.all) return (
    <Card className="flex flex-col gap-4">
      <Title hint="كل واحد يعلّق توصلو أسئلة بأزرار. إجاباتو تجي هنا وحدها.">مازال ما جاوبنا حتى واحد</Title>
      <div><p className="mb-2 text-sm font-bold">حتى توصل أرقامنا: واش يمنع السعوديين من طبيب الأسنان</p><Bars max={100} rows={[{ name: 'السعر', v: 39.1, end: <b>39%</b> }, { name: 'الوقت', v: 28.7, end: <b>29%</b> }]} /><p className="mt-2 text-xs text-muted">دراسة على بالغين في الرياض، 2018 (PMC6187887). هاذي مش أرقامنا.</p></div>
    </Card>
  );
  const told = sum(p.barrier), chose = sum(p.choice), proof = told >= ENOUGH && chose >= ENOUGH ? `سألنا ${n3(p.patients)} شخص مهتم بأسنانه على حساباتنا. أكثر سبب يؤخر زيارتهم: ${p.barrier[0][0]} (${pct(p.barrier[0][1], told)}% من ${told} إجابة). وأكثر شيء يختارون به العيادة: ${p.choice[0][0]} (${pct(p.choice[0][1], chose)}% من ${chose} إجابة).` : '';
  const donut = p.topic.map(([name, v]) => ({ name, v, color: TOPIC[name] || 'var(--color-c0)' })), names = ['بداو', 'قالو واش يهمهم', 'زادو تفصيل', 'قالو واش يأخرهم', 'كملو للآخر'];
  return (
    <>
      <div className="grid gap-4 *:min-w-0 md:grid-cols-2 md:items-start">
        <Card className="flex flex-col gap-3"><Title hint="اضغط على لون باش تدخل فيه">واش يهمهم</Title>
          {donut.length ? <Donut rows={donut} total={sum(p.topic)} unit="شخص" picked={topic} onPick={setTopic} /> : <p className="text-sm text-muted">مازال ما وصلوش لهاذ السؤال</p>}
        </Card>
        <Card className="flex flex-col gap-4">
          {topic ? <><Title hint={topic}>بالتفصيل</Title><Bars rows={rows(p.detail[topic] || [])} max={100} /><p className="text-sm font-bold">واش يأخر هاذو</p><Bars rows={rows(p.cross[topic] || [])} max={100} /></>
            : <><Title hint="كي يبان حبس كبير، نقصّرو هذاك السؤال">وين يحبسو في الأسئلة</Title><Bars rows={p.steps.map((v, i) => ({ name: names[i], v, end: <b>{n3(v)}</b> }))} /></>}
        </Card>
        <Card className="flex flex-col gap-3"><Title hint="هنا نعرفو واش نقولو في الفيديو الجاي">واش يأخر زيارتهم</Title><Bars rows={rows(p.barrier)} max={100} /></Card>
        <Card className="flex flex-col gap-3"><Title hint="هنا نعرفو واش نصلحو للعيادة">كيفاش يختارو العيادة</Title><Bars rows={rows(p.choice)} max={100} /></Card>
        <Card className="flex flex-col gap-3"><Title hint="أي كلمة جابت ناس كثر">الكلمة اللي تخدم</Title><Bars rows={p.word.slice(0, 8).map(([name, v]) => ({ name, v }))} /></Card>
        <Card className="flex flex-col gap-3"><Title hint="تبعثها لصاحب العيادة كي يسقسيك علاش أنت">الدليل اللي تقولو للعيادة</Title>
          {proof ? <><p data-raw className="rounded-2xl bg-sand p-4 leading-relaxed">{proof}</p><Button variant="ghost" onClick={() => navigator.clipboard.writeText(proof).then(() => toast('تنسخت'), () => toast('ما تنسختش', 'error'))}><Copy className="size-4" />انسخها</Button></>
            : <><Bars max={ENOUGH} rows={[{ name: 'الإجابات', v: Math.min(told, chose), end: <b>{Math.min(told, chose)} من {ENOUGH}</b> }]} /><p className="text-sm text-muted">كي نوصلو {ENOUGH} إجابة كاملة، الجملة تتكتب وحدها بأرقام حقيقية.</p></>}
        </Card>
      </div>
      <p className="flex gap-2 text-sm leading-relaxed text-muted"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />هنا كاين الإجابات برك، بلا أسماء. أسماء المرضى ما تتعطاش للعيادات، والعيادة تشوف غير النسب.</p>
    </>
  );
}
