// Messages of the last days: one series, one hue, a dashed line for the target. Press or point at a day to read it; the same
// numbers are available as a table.
import { useState } from 'react';
import { Table2, ChartColumn } from 'lucide-react';
import { addDays, cnt, dayName, dateAr, num, today } from './lib.js';
import { doneOf } from './flow.js';

const H = 160; // height of the plot in px
export function Days({ outreach, goal, n = 14 }) {
  const t = today(), [pick, setPick] = useState(t), [table, setTable] = useState(false);
  const rows = Array.from({ length: n }, (_, i) => { const date = addDays(t, i - n + 1), r = outreach.find(x => x.date === date) || {}; return { date, fresh: num(r.count), fu: num(r.followups), replies: num(r.replies), all: doneOf(r) }; });
  const top = Math.max(goal, ...rows.map(r => r.all)) * 1.12, y = v => Math.round((v / top) * H), sel = rows.find(r => r.date === pick) || rows[n - 1];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div aria-live="polite">
          <div className="text-sm text-muted">{sel.date === t ? 'اليوم' : `${dayName(sel.date)} ${dateAr(sel.date)}`}</div>
          <div className="text-2xl font-extrabold">{cnt(sel.all, 'msg')}</div>
          <div className="text-sm text-muted">{sel.fresh} جديدة · {sel.fu} متابعة · {cnt(sel.replies, 'reply')}</div>
        </div>
        <button type="button" onClick={() => setTable(x => !x)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-brand hover:bg-sand">{table ? <ChartColumn className="size-4" /> : <Table2 className="size-4" />}{table ? 'رسم' : 'جدول'}</button>
      </div>
      {table ? (
        <table className="w-full text-sm">
          <thead><tr className="text-muted"><th className="py-2 text-start font-bold">النهار</th><th className="py-2 text-end font-bold">جديدة</th><th className="py-2 text-end font-bold">متابعات</th><th className="py-2 text-end font-bold">ردود</th></tr></thead>
          <tbody className="tabular-nums">{[...rows].reverse().map(r => <tr key={r.date} className="border-t border-navy/5"><td className="py-2">{r.date === t ? 'اليوم' : `${dayName(r.date)} ${dateAr(r.date)}`}</td><td className="py-2 text-end">{r.fresh}</td><td className="py-2 text-end">{r.fu}</td><td className="py-2 text-end">{r.replies}</td></tr>)}</tbody>
        </table>
      ) : (
        <div>
          <div className="relative" style={{ height: H }}>
            {goal >= 20 && <div className="absolute inset-x-0 border-t border-navy/8" style={{ bottom: y(goal / 2) }} />}
            <div className="absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-navy/45" style={{ bottom: y(goal) }}><span className="absolute end-0 bottom-0.5 rounded bg-white/85 px-1 text-xs font-bold text-muted">الهدف {goal}</span></div>
            <div className="absolute inset-0 flex items-end border-b border-navy/20">
              {rows.map(r => (
                <button key={r.date} type="button" onClick={() => setPick(r.date)} onMouseEnter={() => setPick(r.date)} onFocus={() => setPick(r.date)} aria-pressed={pick === r.date}
                  aria-label={`${dayName(r.date)} ${dateAr(r.date)}: ${cnt(r.all, 'msg')}، ${cnt(r.replies, 'reply')}`} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                  <span className={`block w-full max-w-6 rounded-t transition-colors ${pick === r.date ? 'bg-brand' : 'bg-brand/45'}`} style={{ height: r.all ? Math.max(3, y(r.all)) : 0 }} />
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 flex text-xs text-muted">{rows.map((r, i) => <span key={r.date} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">{i === n - 1 ? 'اليوم' : (n - 1 - i) % 4 === 0 ? +r.date.slice(8) : ''}</span>)}</div>
        </div>
      )}
    </div>
  );
}
