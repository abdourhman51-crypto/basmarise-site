// «وين رانا دروك»: the whole machine on one page. The server keeps the numbers and judges them (api/_lib/pulse.js, learn.js);
// this page shows results and lets the owner steer. Four windows: the picture, the people, the learning, the road.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api } from '../api.js';
import { Button, Card, Spinner, useToast } from '../ui.jsx';
import { Seg, ago } from '../now/bits.jsx';
import Picture from '../now/Picture.jsx';
import People from '../now/People.jsx';
import Learning from '../now/Learning.jsx';
import Road from '../now/Road.jsx';

const TABS = [['pic', 'الصورة'], ['people', 'الناس'], ['learn', 'التعلّم'], ['road', 'الطريق']];
export default function Now() {
  const [s, setS] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [saving, setSaving] = useState(false);
  const [q, setQ] = useSearchParams(), tab = TABS.some(([k]) => k === q.get('t')) ? q.get('t') : 'pic', toast = useToast();
  const load = useCallback(() => api('pulse').then(r => { setS(r); setError(''); return r; }).catch(e => { setError(e.message); }), []);
  // the first look starts the collecting: look again a little later
  useEffect(() => { let t; load().then(r => { if (r?.sync.on && Date.now() - (Date.parse(r.sync.at) || 0) > 3 * 36e5) t = setTimeout(load, 25e3); }); return () => clearTimeout(t); }, [load]);

  // Every change shows at once and is saved half a second after the last touch; the server answers with everything worked out again.
  const wait = useRef({ t: 0, patch: {}, n: 0 });
  const send = useCallback(async () => {
    const w = wait.current, config = w.patch, n = ++w.n; clearTimeout(w.t); w.t = 0; w.patch = {}; if (!Object.keys(config).length) return;
    setSaving(true);
    try { const r = await api('pulse', { body: { config } }); if (n === w.n && !w.t) setS(r); }
    catch (e) { toast('ما تسجلتش: ' + e.message, 'error'); load(); }
    finally { if (n === w.n) setSaving(false); }
  }, [load, toast]);
  const set = useCallback(patch => {
    setS(x => ({ ...x, cfg: { ...x.cfg, ...patch } }));
    const w = wait.current; w.patch = { ...w.patch, ...patch }; clearTimeout(w.t); w.t = setTimeout(send, 500);
  }, [send]);
  useEffect(() => () => { if (wait.current.t) send(); }, [send]);
  const setType = async (post, type) => { try { setS(await api('pulse', { body: { post, type } })); toast('تسجلت، وعاود حسب'); } catch (e) { toast(e.message, 'error'); } };
  const refresh = async () => { setBusy(true); try { setS(await api('pulse', { body: { sync: true } })); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };

  const props = useMemo(() => ({ s, set, setType, go: t => { setQ({ t }, { replace: true }); window.scrollTo({ top: 0 }); } }), [s, set]); // eslint-disable-line
  if (!s) return error ? <Card className="flex flex-col items-center gap-3 py-10 text-center"><p className="font-bold">{error}</p><Button onClick={load}>عاود جرب</Button></Card> : <div className="grid place-items-center py-24 text-brand"><Spinner className="size-8" /></div>;
  const Tab = { pic: Picture, people: People, learn: Learning, road: Road }[tab];
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1"><h1 className="text-2xl font-extrabold">وين رانا دروك</h1><p className="text-sm text-muted" aria-live="polite">{saving ? 'نسجلو ونعاودو نحسبو…' : s.sync.at ? `آخر أرقام ${ago(s.sync.at)}` : s.sync.on ? 'نجيبو في الأرقام دروك…' : 'القنوات مازال ما تربطوش'}</p></div>
        <button type="button" onClick={refresh} disabled={busy || !s.sync.on} aria-label="جيب الأرقام الجديدة" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-brand shadow-soft disabled:opacity-50"><RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">{busy ? 'لحظة…' : 'جديد'}</span></button>
      </div>
      <Seg wide value={tab} onChange={t => setQ({ t }, { replace: true })} options={TABS} label="النوافذ" />
      {s.sync.error && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800">وحدة من القنوات ما جاوبتش آخر مرة. الأرقام القديمة محفوظة، ونعاودو وحدنا.</p>}
      <Tab {...props} />
    </div>
  );
}
