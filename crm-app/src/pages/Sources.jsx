// «منين يجو»: every booking of the site by the channel that brought it, and the links that make it possible.
// The site finds the channel (main.js), the server names it (api/_lib/sources.js); nothing is guessed: what we don't know says so.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, Copy, Signpost } from 'lucide-react';
import { api } from '../api.js';
import { Button, Card, Spinner, useToast } from '../ui.jsx';
import { ago, n3, pct, PF, Title } from '../now/bits.jsx';

const LINKS = [['youtube', 'yt', 'يوتيوب', 'في رابط القناة'], ['instagram', 'ig', 'إنستغرام', 'في البايو'], ['tiktok', 'tt', 'تيك توك', 'في البايو'], ['whatsapp', 'wa', 'واتساب', 'كي تبعث الموقع في رسالة']];
const viaName = v => (/^\d+$/.test(v) ? 'الفيديو ' : 'الرابط ') + v;
const color = k => PF[k]?.[1] || (k ? 'var(--color-c4)' : 'var(--color-c0)');

function Copyable({ k, path, name, where }) {
  const [done, setDone] = useState(false), toast = useToast(), url = `basmarise.com/${path}`;
  const copy = async () => { try { await navigator.clipboard.writeText('https://' + url); setDone(true); setTimeout(() => setDone(false), 1800); } catch { toast('ما تنسخش وحدو، انسخو بيدك', 'error'); } };
  return (
    <div className="flex min-h-16 items-center gap-3 py-2">
      <span className="size-3 shrink-0 rounded-[3px]" style={{ background: color(k) }} />
      <span className="min-w-0 flex-1"><b className="block leading-tight">{name}</b><span className="text-sm text-muted">{where}</span></span>
      <button type="button" onClick={copy} aria-label={`انسخ رابط ${name}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sand px-3 text-sm font-bold"><span dir="ltr">{url}</span>{done ? <Check className="size-4 text-brand" /> : <Copy className="size-4 text-muted" />}</button>
    </div>
  );
}

export default function Sources() {
  const [s, setS] = useState(null), [error, setError] = useState('');
  const load = useCallback(() => { setError(''); api('pulse').then(setS).catch(e => setError(e.message)); }, []);
  useEffect(load, [load]);
  if (!s) return error ? <Card className="flex flex-col items-center gap-3 py-10 text-center"><p className="font-bold">{error}</p><Button onClick={load}>عاود جرب</Button></Card> : <div className="grid place-items-center py-24 text-brand"><Spinner className="size-8" /></div>;
  const b = s.bookings, top = Math.max(1, ...b.rows.map(r => r.n)), best = b.rows.find(r => r.key), views = k => s.posts.filter(p => p.platform === k && p.type !== 'off').reduce((a, p) => a + p.views, 0);
  return (
    <div className="flex flex-col gap-4 pb-6">
      <div><h1 className="text-2xl font-extrabold">منين يجو</h1><p className="text-sm text-muted">كل حجز في الموقع، والقناة اللي جابتو</p></div>
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-navy p-5 text-white shadow-soft md:p-6" aria-label="المجموع">
        <div><div className="text-6xl leading-none font-extrabold tabular-nums">{n3(b.total)}</div><div className="mt-1.5 text-white/75">{b.total ? 'حجز من الموقع' : 'حجز من الموقع حتى دروك'}</div></div>
        <p className="max-w-sm leading-relaxed text-white/75">{best ? <>أكثر قناة تجيب: <b className="text-teal">{best.name}</b>، {pct(best.n, b.total)}% من الحجوزات</> : b.total ? 'هاذو حجزو قبل ما نبداو نتبعو. الجاي يبان بالقناة تاعو.' : 'أول حجز يجي يبان هنا وحدو، بالقناة وبالفيديو تاعو.'}</p>
      </section>
      <div className="grid gap-4 *:min-w-0 lg:grid-cols-2 lg:items-start">
        <Card className="flex flex-col gap-4"><Title hint="حجوزات، ومن بعد شحال وصلو لمكالمة وولاو زبائن">واش جابت كل قناة</Title>
          {!b.rows.length && <p className="flex items-center gap-2 text-sm text-muted"><Signpost className="size-5 shrink-0" />مازال ما كان حتى حجز</p>}
          {b.rows.map(r => { const v = PF[r.key] ? views(r.key) : 0; return (
            <div key={r.key || 'x'}>
              <div className="flex items-baseline justify-between gap-3"><b>{r.name}</b><b className="text-xl tabular-nums">{n3(r.n)}</b></div>
              <span className="mt-1 flex h-3 rounded-full bg-sand"><span className="block rounded-full" style={{ width: `${r.n * 100 / top}%`, background: color(r.key) }} /></span>
              <p className="mt-1 text-sm text-muted">{r.calls} وصلو لمكالمة · {r.won} زبائن{v > 0 && ` · من ${n3(v)} مشاهدة`}</p>
            </div>); })}
        </Card>
        <Card className="flex flex-col"><Title hint="كل قناة عندها رابطها. حطو مرة وحدة وانساه، والباقي يتحسب وحدو">روابطك</Title>
          <div className="mt-2 divide-y divide-navy/5">{LINKS.map(([k, path, name, where]) => <Copyable key={k} k={k} path={path} name={name} where={where} />)}</div>
          <p className="mt-2 text-sm leading-relaxed text-muted">تحب تعرف حتى الفيديو؟ زيد رقمو في الآخر، مثلا <b dir="ltr" className="inline-block">basmarise.com/yt/05</b></p>
        </Card>
        {b.last.length > 0 && <Card className="flex flex-col gap-2"><Title>آخر الحجوزات</Title>
          <div className="divide-y divide-navy/5">{b.last.map(l => (
            <Link key={l.id} to={`/clinic/${l.id}`} className="flex min-h-14 items-center gap-3 py-2"><span className="min-w-0 flex-1"><b className="block truncate">{l.name}</b><span className="text-sm text-muted">{l.from ? `${l.from}${l.via ? `، ${viaName(l.via)}` : ''}${l.said ? ' (قالها بروحو)' : ''}` : 'ما نعرفوش منين جا'} · {ago(l.at)}</span></span><ChevronLeft className="size-5 shrink-0 text-muted" /></Link>))}</div>
        </Card>}
        {b.videos.length > 0 && <Card className="flex flex-col gap-2"><Title hint="اللي دخلو من رابط فيه رقم الفيديو">الفيديوهات اللي جابت حجوزات</Title>
          {b.videos.map(v => <div key={v.name + v.via} className="flex min-h-11 items-center justify-between gap-3"><span><b>{viaName(v.via)}</b> <span className="text-sm text-muted">{v.name}</span></span><b className="text-xl tabular-nums">{v.n}</b></div>)}
        </Card>}
      </div>
    </div>
  );
}
