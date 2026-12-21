import { useEffect, useRef, useState } from 'react';
import { MapPinned, Loader2, RefreshCw, Star, Globe, MessageSquareQuote, Megaphone } from 'lucide-react';
import { useStore } from './store.jsx';
import { useToast, Card } from './ui.jsx';
import { research } from './api.js';
import { num, parseAI } from './lib.js';

const POLL_MS = 20e3, GIVE_UP_MS = 6 * 60e3;

// What Google Maps says about the clinic (Apify research). This is the raw material for the hook line.
export function ResearchFacts({ lead }) {
  const { refresh } = useStore(), toast = useToast();
  const [waiting, setWaiting] = useState(false);
  const before = useRef('');
  const fx = useRef({ refresh, toast }); fx.current = { refresh, toast }; // stable access inside the poll timer

  // poll until mapsAt changes (the webhook landed) or we give up
  useEffect(() => {
    if (!waiting) return;
    const started = Date.now();
    const t = setInterval(async () => {
      await Promise.resolve(fx.current.refresh()).catch(() => {});
      if (Date.now() - started > GIVE_UP_MS) { setWaiting(false); fx.current.toast('البحث طوّل، شوف بعد شوية', 'error'); }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [waiting]);
  useEffect(() => { if (waiting && (lead.updated || '') !== before.current) setWaiting(false); }, [lead.updated, waiting]);

  const run = async () => {
    try {
      const r = await research([lead.id]);
      if (r.started) { before.current = lead.updated || ''; setWaiting(true); toast('البحث بدا، دقيقة أو دقيقتين'); }
      else toast(r.reason || 'ما بداش البحث', 'error');
    } catch (e) { toast(e.message || 'صار خطأ', 'error'); }
  };

  const facts = String(lead.research || '').split('|').map(s => s.trim()).filter(Boolean);
  const reviews = String(lead.peek || '').split('•').map(s => s.trim()).filter(Boolean).slice(0, 3);
  const noSite = !!lead.mapsAt && !lead.website;
  const review = (() => { try { const r = parseAI(lead)?.result?.adReview; return r && typeof r === 'object' ? r : null; } catch { return null; } })();
  const RV = [['hook', 'أول سطر (الهوك)'], ['offer', 'العرض'], ['cta', 'واش يقولو للمريض يدير'], ['copy', 'النص'], ['landing', 'وين يوصل المريض']];
  const adFacts = String(lead.adCheck || '').split('|').map(s => s.trim()).filter(Boolean);
  const site = String(lead.siteCheck || '').split('|').map(s => s.trim()).filter(Boolean);
  // red = something that costs them bookings, green = already in place
  const bad = f => /^ما |ما لقيناش|ما فيهش|مش مهيأ|بلا https|ثقيلة|خذات|خطأ|فارغ|ما تحلّش|ما يتحلش|صورة وحدها|آخر سنة|ماشي للموقع|بلا فورم|ما فيهاش/.test(f);

  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <MapPinned className="size-5 text-brand" />
        <h2 className="flex-1 text-lg font-extrabold">اللي لقيناه عليهم</h2>
        <button type="button" onClick={run} disabled={waiting}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-brand hover:bg-sand disabled:opacity-60">
          {waiting ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}{waiting ? 'يبحث...' : lead.mapsAt ? 'عاود ابحث' : 'ابحث في جوجل'}
        </button>
      </div>
      {adFacts.length > 0 && (
        <div className="mb-3 space-y-1 rounded-xl bg-red-50/60 p-3">
          <h3 className="flex items-center gap-1 text-sm font-bold text-red-800"><Megaphone className="size-4" />وين يخسر الإعلان تاعهم</h3>
          <ul className="space-y-1 text-sm text-red-700">{adFacts.map(f => <li key={f}>• {f}</li>)}</ul>
        </div>
      )}
      {review && RV.some(([k]) => review[k]?.note) && (
        <div className="mb-3 space-y-2 rounded-xl bg-sand p-3">
          <h3 className="flex items-center gap-1 text-sm font-bold text-navy"><Megaphone className="size-4 text-brand" />تحليل الإعلان</h3>
          {RV.filter(([k]) => review[k]?.note).map(([k, t]) => (
            <div key={k} className="text-sm">
              <b className={review[k].ok ? 'text-emerald-700' : 'text-red-700'}>{review[k].ok ? '✓' : '✗'} {t}: </b>{review[k].note}
              {!review[k].ok && review[k].fix && <div className="text-emerald-800">← {review[k].fix}</div>}
            </div>
          ))}
        </div>
      )}
      {!lead.mapsAt && !facts.length ? (
        <p className="text-muted">ما بحثناش عليها في خرائط جوجل للحين. «اكتب لي الرسائل» يبحث عليها أوتوماتيك قبل ما يكتب.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {lead.rating && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-sm font-bold text-amber-700"><Star className="size-4" />{lead.rating} · {num(lead.reviews)} مراجعة</span>}
            {noSite && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700"><Globe className="size-4" />ما عندهمش موقع</span>}
          </div>
          {lead.adCta && <p className="inline-flex items-center gap-1 text-sm font-bold text-navy"><Megaphone className="size-4 text-brand" />الإعلان يودي لـ{lead.adCta}</p>}
          {site.length > 0 && (
            <div className="space-y-1">
              <h3 className="flex items-center gap-1 text-sm font-bold text-muted"><Globe className="size-4" />فحص الموقع{lead.siteAt ? ` (${lead.siteAt})` : ''}</h3>
              <ul className="space-y-1 text-sm">{site.map(f => <li key={f} className={bad(f) ? 'text-red-700' : 'text-emerald-700'}>• {f}</li>)}</ul>
            </div>
          )}
          {lead.website && !site.length && lead.mapsAt && <p className="text-xs text-muted">الموقع ما تفحصش للحين، «عاود ابحث» يفحصو.</p>}
          {facts.length > 0 && <ul className="space-y-1 text-sm text-navy">{facts.map(f => <li key={f}>• {f}</li>)}</ul>}
          {reviews.length > 0 && (
            <div className="space-y-2">
              <h3 className="flex items-center gap-1 text-sm font-bold text-muted"><MessageSquareQuote className="size-4" />آخر المراجعات</h3>
              {reviews.map(r => <p key={r} className="rounded-xl bg-sand p-2.5 text-sm leading-relaxed">{r}</p>)}
            </div>
          )}
          {lead.mapsAt && <p className="text-xs text-muted">آخر بحث: {lead.mapsAt}</p>}
        </div>
      )}
    </Card>
  );
}
