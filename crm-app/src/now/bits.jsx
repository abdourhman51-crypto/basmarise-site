// Small pieces shared by the four windows of «وين رانا دروك»: switches, steppers, bars, the ring, the columns.
import { useState } from 'react';
import { Minus, Plus, CircleCheck, CircleAlert, CircleDashed, TriangleAlert, Table2, ChartColumn } from '../icons.jsx';
import { addDays, dateAr, today } from '../lib.js';

export const PF = { tiktok: ['تيك توك', 'var(--color-c1)'], instagram: ['إنستغرام', 'var(--color-c2)'], youtube: ['يوتيوب', 'var(--color-c3)'] };
export const PFS = Object.keys(PF);
export const TOPIC = { 'ألم أو حساسية': 'var(--color-c1)', 'شكل الابتسامة': 'var(--color-c2)', 'الخوف من الطبيب': 'var(--color-c3)', 'أسنان الطفل': 'var(--color-c4)' };
export const pct = (a, b) => (b ? Math.round(a * 100 / b) : 0);
export const n3 = v => Number(v || 0).toLocaleString('en-US');
export const short = v => (v >= 1e6 ? +(v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'K' : n3(v));
export const ago = at => { const m = Math.round((Date.now() - Date.parse(at)) / 6e4); return m < 2 ? 'دروك' : m < 60 ? `قبل ${m} دقيقة` : m < 1440 ? `قبل ${Math.round(m / 60)} ساعة` : `قبل ${Math.round(m / 1440)} يوم`; };
export const Title = ({ children, hint, end }) => <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-lg font-extrabold">{children}</h2>{hint && <p className="text-sm leading-relaxed text-muted">{hint}</p>}</div>{end}</div>;

export const Seg = ({ value, onChange, options, label, wide, small }) => (
  <div role="group" aria-label={label} className={`${wide ? 'grid auto-cols-fr grid-flow-col' : 'inline-flex'} gap-1 rounded-2xl bg-sand p-1`}>
    {options.map(([k, t]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`min-h-11 rounded-xl px-3 font-bold transition ${small ? 'text-sm' : 'text-sm sm:text-base'} ${value === k ? 'bg-white text-navy shadow-soft' : 'text-muted'}`}>{t}</button>)}
  </div>
);
export const Toggle = ({ on, onChange, children, hint }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center gap-3 text-start">
    <span className="min-w-0 flex-1"><span className="block font-bold">{children}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
    <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition ${on ? 'justify-end bg-brand' : 'justify-start bg-navy/20'}`}><span className="size-6 rounded-full bg-[#fff] shadow" /></span>
  </button>
);
export const Slider = ({ value, onChange, min = 0, max = 100, step = 5, label, unit = '%', ends }) => (
  <label className="block">
    <span className="flex items-baseline justify-between gap-2 text-sm"><span className="font-bold">{label}</span><b className="tabular-nums">{value}{unit}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} className="mt-1 h-8 w-full" />
    {ends && <span className="flex justify-between text-xs text-muted"><span>{ends[0]}</span><span>{ends[1]}</span></span>}
  </label>
);
export const Stepper = ({ value, onChange, step = 1, min = 0, max = 1e9, label }) => {
  const b = 'grid size-11 place-items-center rounded-xl text-brand hover:bg-sand active:scale-95', to = v => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return <span role="group" aria-label={label} className="inline-flex items-center"><button type="button" aria-label="نقّص" className={b} onClick={() => to(value - step)}><Minus className="size-4" /></button><b className="min-w-8 text-center tabular-nums">{n3(value)}</b><button type="button" aria-label="زيد" className={b} onClick={() => to(value + step)}><Plus className="size-4" /></button></span>;
};
const ST = { good: [CircleCheck, 'مليح', 'text-emerald-700'], near: [CircleAlert, 'قريب', 'text-amber-700'], bad: [TriangleAlert, 'لازم يتصلح', 'text-red-700'], wait: [CircleDashed, 'مازال نجمعو', 'text-muted'] };
export const State = ({ s }) => { const [I, t, c] = ST[s]; return <span className={`inline-flex shrink-0 items-center gap-1 text-sm font-bold ${c}`}><I className="size-4" />{t}</span>; };

// name, bar, value: one hue unless the row has its own colour
export const Bars = ({ rows, max, empty = 'ما كان والو مازال' }) => {
  const top = max || Math.max(1, ...rows.map(r => r.v));
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return <div className="flex flex-col gap-2.5">{rows.map(r => (
    <div key={r.name} className="grid grid-cols-[minmax(5.5rem,8.5rem)_1fr_auto] items-center gap-3 text-sm">
      <span className="font-bold leading-tight">{r.name}</span>
      <span className="flex h-3"><span className="block rounded-e-[4px] transition-[width] duration-500" style={{ width: `${Math.max(r.v ? 1.5 : 0, r.v * 100 / top)}%`, background: r.color || 'var(--color-c1)' }} /></span>
      <span className="min-w-12 text-end tabular-nums">{r.end ?? <b>{n3(r.v)}</b>}</span>
    </div>))}</div>;
};

export function Donut({ rows, picked, onPick, total, unit }) {
  const R = 52, L = 2 * Math.PI * R, sum = rows.reduce((a, r) => a + r.v, 0) || 1, sel = rows.find(r => r.name === picked); let at = 0;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 140 140" className="w-44 shrink-0" role="img" aria-label={rows.map(r => `${r.name} ${pct(r.v, sum)}%`).join('، ')}>
        <g transform="rotate(-90 70 70)">{rows.map(r => { const len = r.v / sum * L, off = at; at += len; return <circle key={r.name} cx="70" cy="70" r={R} fill="none" stroke={r.color} strokeWidth={picked === r.name ? 22 : 17} strokeDasharray={`${Math.max(1, len - (rows.length > 1 ? 2 : 0))} ${L}`} strokeDashoffset={-off} opacity={picked && picked !== r.name ? .35 : 1} className="cursor-pointer transition-all" onClick={() => onPick(picked === r.name ? '' : r.name)}><title>{`${r.name}: ${r.v}`}</title></circle>; })}</g>
        <text x="70" y="70" textAnchor="middle" fontSize="25" fontWeight="800" fill="var(--color-navy)">{sel ? pct(sel.v, sum) + '%' : n3(total)}</text>
        <text x="70" y="88" textAnchor="middle" fontSize="11" fill="var(--color-muted)">{sel ? `${sel.v} ${unit}` : unit}</text>
      </svg>
      <div className="w-full min-w-0 flex-1">{rows.map(r => (
        <button key={r.name} type="button" aria-pressed={picked === r.name} onClick={() => onPick(picked === r.name ? '' : r.name)} className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-start text-sm ${picked === r.name ? 'bg-sand' : 'hover:bg-sand/60'}`}>
          <span className="size-3 shrink-0 rounded-[3px]" style={{ background: r.color }} /><span className="flex-1 font-bold">{r.name}</span><b className="tabular-nums">{pct(r.v, sum)}%</b>
        </button>))}</div>
    </div>
  );
}

// Views of the videos by the day (or week) they came out, one colour per channel.
export function Columns({ posts, days, only }) {
  const [pick, setPick] = useState(null), [table, setTable] = useState(false);
  const step = days > 45 ? 7 : 1, n = Math.ceil(days / step), t = today(), H = 170, chans = PFS.filter(p => !only || p === only);
  const cols = Array.from({ length: n }, (_, i) => { const to = addDays(t, -(n - 1 - i) * step), from = addDays(to, 1 - step), v = {}; let all = 0; for (const p of posts) { const d = p.at.slice(0, 10); if (d >= from && d <= to && chans.includes(p.platform)) { v[p.platform] = (v[p.platform] || 0) + p.views; all += p.views; } } return { from, to, v, all }; });
  const top = Math.max(10, ...cols.map(c => c.all)), nice = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(top))).find(x => x >= top), sel = cols[pick ?? -1] || null, name = c => (step > 1 ? `${dateAr(c.from)} ← ${dateAr(c.to)}` : c.to === t ? 'اليوم' : dateAr(c.to));
  const shown = sel ? sel.v : cols.reduce((a, c) => { chans.forEach(k => { a[k] = (a[k] || 0) + (c.v[k] || 0); }); return a; }, {});
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div><div className="text-sm text-muted">{sel ? name(sel) : `آخر ${days} يوم`}</div><div className="text-3xl font-extrabold tabular-nums">{n3(sel ? sel.all : cols.reduce((a, c) => a + c.all, 0))}</div></div>
        <button type="button" onClick={() => setTable(x => !x)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-brand hover:bg-sand">{table ? <ChartColumn className="size-4" /> : <Table2 className="size-4" />}{table ? 'رسم' : 'جدول'}</button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">{chans.map(k => <span key={k} className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: PF[k][1] }} />{PF[k][0]} <b className="tabular-nums">{n3(shown[k])}</b></span>)}</div>
      {table ? (
        <div className="max-h-72 overflow-y-auto"><table className="w-full text-sm"><thead><tr className="text-muted"><th className="py-2 text-start">النشر</th>{chans.map(k => <th key={k} className="py-2 text-end">{PF[k][0]}</th>)}</tr></thead>
          <tbody className="tabular-nums">{[...cols].reverse().filter(c => c.all).map(c => <tr key={c.to} className="border-t border-navy/5"><td className="py-2">{name(c)}</td>{chans.map(k => <td key={k} className="py-2 text-end">{n3(c.v[k])}</td>)}</tr>)}</tbody></table></div>
      ) : (
        <div onMouseLeave={() => setPick(null)}>
          <div className="relative" style={{ height: H }}>
            {[1, .5].map(k => <div key={k} className="absolute inset-x-0 border-t border-navy/8" style={{ bottom: H * k * .92 }}><span className="absolute end-0 -top-4.5 text-xs text-muted tabular-nums">{short(nice * k)}</span></div>)}
            <div className="absolute inset-0 flex items-end border-b border-navy/20 pe-9">{cols.map((c, i) => (
              <button key={c.to} type="button" onClick={() => setPick(i)} onMouseEnter={() => setPick(i)} onFocus={() => setPick(i)} aria-label={`${name(c)}: ${n3(c.all)} مشاهدة`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-[2px] px-px">
                {[...chans].reverse().filter(k => c.v[k]).map((k, j) => <span key={k} className={`block w-full max-w-6 transition-opacity ${j ? '' : 'rounded-t-[4px]'}`} style={{ height: Math.max(2, c.v[k] / nice * H * .92 - 2), background: PF[k][1], opacity: sel && sel !== c ? .4 : 1 }} />)}
              </button>))}</div>
          </div>
          <div className="mt-1 flex pe-9 text-xs text-muted">{cols.map((c, i) => <span key={c.to} className="min-w-0 flex-1 text-center whitespace-nowrap">{i === n - 1 ? '' : (n - 1 - i) % Math.ceil(n / 5) === 0 ? c.to.slice(8) + '/' + c.to.slice(5, 7) : ''}</span>)}</div>
        </div>
      )}
    </div>
  );
}
