// Enough clinics for the day's target? What is missing, and the one press that brings more.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Megaphone, Search, Loader2 } from './icons.jsx';
import { useStore } from './store.jsx';
import { find } from './api.js';
import { cnt, ls, reachable, NEW, qFailed, JO, JO_MARKET } from './lib.js';
import { dayRow, doneOf, target } from './flow.js';
import { Button, Card, useToast } from './ui.jsx';

export const CITIES = {
  'الجزائر': ['الجزائر العاصمة', 'وهران', 'قسنطينة', 'سطيف', 'البليدة', 'عنابة', 'تيزي وزو', 'باتنة', 'بجاية', 'تلمسان', 'الشلف', 'مستغانم', 'سيدي بلعباس', 'برج بوعريريج', 'بسكرة'],
  'الخليج': ['الرياض', 'جدة', 'الدمام', 'الخبر', 'مكة', 'المدينة', 'دبي', 'أبوظبي', 'الشارقة', 'الكويت', 'الدوحة', 'المنامة', 'مسقط'],
  'الأردن': ['عمّان', 'إربد', 'الزرقاء', 'العقبة', 'السلط', 'مادبا', 'الكرك', 'جرش', 'المفرق'],
};
export const marketFor = s => (JO ? JO_MARKET : s.market || 'الجزائر');
export const FIND_MAX = 40;
export const readFinds = () => { const f = ls.json('finds', []); return Array.isArray(f) ? f : []; };
export const noteFind = f => { const next = [{ date: Date.now(), ...f }, ...readFinds()].slice(0, 20); ls.set('finds', JSON.stringify(next)); return next; };
// The city searched longest ago (or never): a second search in the same place mostly brings the same clinics.
export function nextCity(market, finds = readFinds()) {
  const last = c => Math.max(0, ...finds.filter(f => f.city === c).map(f => Number(f.date) || 0));
  return [...(CITIES[market] || CITIES['الجزائر'])].sort((a, b) => last(a) - last(b))[0];
}
// A search is running if one was started in the last ten minutes.
export const finding = (finds = readFinds()) => finds[0] && Date.now() - finds[0].date < 10 * 6e4 ? finds[0] : null;

// What a search brought: the clinics the finder saved in the minutes after it started. null: not over yet, or another search started
// meanwhile, so nobody can say which of the two brought them.
export function broughtBy(f, finds, leads, now = Date.now()) {
  const t = Number(f.date) || 0, end = t + 15 * 6e4, over = now - t > 10 * 6e4;
  if (finds.some(x => x !== f && x.date !== t && Math.abs(x.date - t) < 15 * 6e4)) return null;
  const n = leads.filter(l => l.source === 'بحث ذكي' && Date.parse(l.created) >= t && Date.parse(l.created) < end).length;
  return n || (over ? 0 : null);
}

export function useSupply() {
  const { due, outreach, settings, leads } = useStore();
  const goal = target(settings), done = doneOf(dayRow(outreach)), have = due.ready.length + due.followups.length + due.warm.length;
  return { goal, done, have, missing: Math.max(0, goal - done - have), unchecked: due.unchecked.filter(l => !l.adsPending), checking: due.unchecked.filter(l => l.adsPending).length,
    lost: leads.filter(l => (l.stage || NEW) === NEW && !qFailed(l) && !reachable(l)).length };
}

export default function Supply({ className = '' }) {
  const { settings, checkAds } = useStore(), s = useSupply(), toast = useToast(), nav = useNavigate();
  const [busy, setBusy] = useState(''), [run, setRun] = useState(() => finding());
  const market = marketFor(settings), city = nextCity(market);
  const check = async () => { setBusy('ads'); try { await checkAds(s.unchecked.map(l => l.id)); toast('الفحص بدا، يبانو هنا وحدهم'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); } };
  const more = async () => {
    setBusy('find');
    try { await find({ market, city, kind: 'أسنان', count: FIND_MAX }); setRun(noteFind({ market, city, kind: 'أسنان', count: FIND_MAX })[0]); toast(`البحث بدا في ${city}`); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };
  if (!s.missing && !s.unchecked.length && !s.checking) return null;
  return (
    <Card className={`flex flex-col gap-3 ${className}`}>
      <div>
        <h2 className="text-lg font-extrabold">{s.missing ? `ناقصينك ${cnt(s.missing, 'clinic')} باش توصل ${s.goal} اليوم` : 'باش ما تحبسش غدوة'}</h2>
        {s.missing > 0 && <p className="mt-0.5 text-sm text-muted">كل عيادة جديدة تعطيك حتى 4 رسائل: الأولى و3 متابعات. يعني {cnt(Math.ceil(s.goal / 4), 'clinic')} جداد كل نهار يوصلوك</p>}
      </div>
      {s.unchecked.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-3">
          <span className="min-w-56 flex-1 text-sm font-bold text-amber-900"><Megaphone className="me-1.5 inline size-5 text-amber-700" />{cnt(s.unchecked.length, 'clinic')} رسائلها جاهزة بصح ما تأكدناش بلي عندها إعلان شغال، ما تبانش في الإرسال حتى نفحصوها</span>
          <Button variant="ghost" loading={busy === 'ads'} onClick={check} className="grow sm:grow-0">افحصها</Button>
        </div>
      )}
      {s.checking > 0 && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4" />{cnt(s.checking, 'clinic')} راهي تتفحص</div>}
      {run ? <div className="flex items-center gap-2 rounded-2xl bg-sand p-3 text-sm font-bold"><Loader2 className="size-4 text-brand" />راه يحوس على عيادات في {run.city}، تبان هنا بعد 3 حتى 8 دقايق</div> : (
        <div className="flex gap-2">
          <Button variant={s.missing ? 'primary' : 'ghost'} loading={busy === 'find'} onClick={more} className="flex-1 !px-3 py-2 leading-tight"><Search className="size-5 shrink-0" />جيب من {city}</Button>
          <Button variant="ghost" onClick={() => nav('/find')} className="shrink-0 !px-4">بلاصة أخرى</Button>
        </div>
      )}
      {s.lost > 0 && <p className="text-sm text-muted">{cnt(s.lost, 'clinic')} ما عندهاش حتى طريقة تواصل نعرفوها</p>}
    </Card>
  );
}
