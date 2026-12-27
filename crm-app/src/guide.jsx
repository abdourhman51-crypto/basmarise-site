// Shown instead of a ready message: the clinic's problem from its own side, and where the owner's words should lead.
import { JO } from './space.js';
import { useState } from 'react';
import { Ear, Eye, HelpCircle, Target } from './icons.jsx';
import { guideOf } from './coach.js';

const get = (s, k) => { try { return s.getItem(k) || ''; } catch { return ''; } }, put = (s, k, v) => { try { v ? s.setItem(k, v) : s.removeItem(k); } catch { /* private window */ } };
const P = JO ? 'jo.' : ''; // the partner's own drafts, even in the owner's browser
export function useMode() { const [m, set] = useState(() => get(localStorage, P + 'br_mode2') || 'ready'); return [m, v => { set(v); put(localStorage, P + 'br_mode2', v); }]; }
// What was typed survives the trip to WhatsApp even when the phone reloads the page.
export function useDraft(key) { const k = P + 'br_d_' + key, [t, set] = useState(() => get(localStorage, k)); return [t, v => { set(v); put(localStorage, k, v); }]; }

const Row = ({ icon: I, title, children }) => <div className="flex gap-3"><I className="mt-1 size-5 shrink-0 text-brand" /><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-muted">{title}</h3><div className="leading-relaxed">{children}</div></div></div>;

export function Guide({ lead, kind }) {
  const g = guideOf(kind, lead), p = g.problem;
  return (
    <div data-testid="guide" className="flex flex-col gap-3">
      {p && kind !== 'new' && kind !== 'follow' && (
        <section className="flex flex-col gap-2 rounded-2xl border border-navy/10 bg-white p-4">
          <h3 className="text-sm font-bold text-muted">المشكل بعينيهم</h3>
          <p className="text-lg font-bold leading-relaxed">{p.see}</p>
          <p className="leading-relaxed"><b>يخسرهم {p.kind}: </b>{p.cost}</p>
          <p className="text-sm text-muted">{p.knows ? 'غالبا على بالهم بيه، بصح ما يعرفوش كيفاش يتخلصو منو' : 'غالبا ما على بالهمش بلي كاين'}</p>
          <p className="border-t border-navy/5 pt-2 text-sm text-muted"><b>منين عرفنا: </b>{p.fact} ({p.source})</p>
        </section>
      )}
      <section className="flex flex-col gap-3 rounded-2xl border border-navy/10 bg-white p-4">
        {g.mean && <Row icon={Ear} title="واش راهو يقول">{g.mean}</Row>}
        <Row icon={Target} title="وين توصلو بهاذ الرسالة"><b>{g.aim}</b></Row>
        <Row icon={Eye} title="واش تحط فيها"><ul className="list-disc space-y-0.5 ps-4">{g.say.map(s => <li key={s}>{s}</li>)}</ul></Row>
        {(g.ask || g.hear) && <Row icon={HelpCircle} title="على واش تسأل">{g.ask}{g.hear && <span className="block text-sm text-muted">الجواب اللي نحوسو عليه: {g.hear}</span>}</Row>}
        <p className="rounded-xl bg-sand px-3 py-2 text-sm"><b>رد بالك: </b>{g.avoid}</p>
      </section>
    </div>
  );
}
