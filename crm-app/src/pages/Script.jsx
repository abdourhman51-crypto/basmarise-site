// The script to follow with every clinic: five questions in order, then what to answer to anything they may say.
// The texts are the very ones the talk uses (scriptOf), so this page can never say something else than the messages do.
import { useState } from 'react';
import { Copy } from '../icons.jsx';
import { JO } from '../space.js';
import { copyText, scriptOf } from '../lib.js';
import { Card, useToast } from '../ui.jsx';
import { PageHead } from '../toon.jsx';

const TABS = JO ? [['jo', 'الأردن']] : [['dz', 'الجزائر'], ['gulf', 'الخليج'], ['jo', 'الأردن'], ['fr', 'فرنسية']];
function Say({ text }) {
  const toast = useToast();
  return (
    <div className="flex items-start gap-2 rounded-xl bg-sand p-3">
      <p data-raw="" className="min-w-0 flex-1 whitespace-pre-wrap leading-relaxed" dir="auto">{text}</p>
      <button type="button" aria-label="انسخ" onClick={() => copyText(text).then(ok => toast(ok ? 'نسخناها' : 'ما قدرناش ننسخو', ok ? 'ok' : 'error'))} className="grid size-11 shrink-0 place-items-center rounded-xl text-brand"><Copy className="size-5" /></button>
    </div>
  );
}

export default function Script() {
  const [t, setT] = useState(TABS[0][0]), s = scriptOf(t);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 pb-6">
      <PageHead title="السكريبت" />
      <p className="leading-relaxed text-muted">خمس خطوات بالترتيب، سؤال واحد في كل رسالة. مبني على طريقة SPIN المعروفة في البيع.</p>
      {TABS.length > 1 && <div className="flex flex-wrap gap-2">{TABS.map(([k, name]) => <button key={k} type="button" aria-pressed={k === t} onClick={() => setT(k)} className={`min-h-11 rounded-xl px-4 text-sm font-bold ${k === t ? 'bg-brand text-white' : 'bg-white shadow-soft'}`}>{name}</button>)}</div>}
      {s.steps.map((x, i) => (
        <Card key={x.name} className="flex flex-col gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-teal/20 text-sm text-brand">{i + 1}</span>{x.name}</h2>
          <p className="text-sm text-muted">{x.aim}</p>
          <Say text={x.text} />
        </Card>
      ))}
      <h2 className="mt-2 text-xl font-extrabold">كي يقولو هكذا، نقولو هكذا</h2>
      <Card className="divide-y divide-navy/5 !p-0">
        {s.answers.map(x => <details key={x.kind} className="px-4"><summary className="flex min-h-13 cursor-pointer items-center font-bold">{x.when}</summary><div className="pb-4"><Say text={x.text} /></div></details>)}
      </Card>
    </div>
  );
}
