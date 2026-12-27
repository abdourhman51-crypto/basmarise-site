import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, list, save, adcheck, contacts, sendEmail } from './api.js';
import { applyMark, contactsOf, daysSince, dayWork, fbPage, num, numbersOf, parseJSON, today, toSort, touchedOf, isNew, waState } from './lib.js';
import { quality } from './flow.js';
import { outbox } from './outbox.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dayKey = ch => (ch === 'em' ? 'emails' : ch);

// Records not on the server yet, put on top of what the server says, so the screen never goes back in time.
const withQueue = (row, q) => q.filter(o => o.body.id === row.id).reduce((r, o) => (o.op === 'mark' ? applyMark(r, o.body).row : { ...r, ...o.body.before }), row);
const countQueue = (rows, q) => {
  const out = rows.map(r => ({ ...r }));
  for (const o of q) {
    const f = o.field; if (!f) continue;
    let r = out.find(x => x.date === o.body.day); if (!r) out.push(r = { id: 'day-' + o.body.day, date: o.body.day });
    const by = o.op === 'mark' ? 1 : -1;
    for (const k of [f, o.ch && dayKey(o.ch)]) if (k) r[k] = String(Math.max(0, num(r[k]) + by));
  }
  return out;
};

export function StoreProvider({ children }) {
  const [leads, setLeads] = useState([]);
  const [settings, setSettings] = useState({});
  const [days, setDays] = useState([]); // outreach rows as the server has them
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState(null); // a partner's searches: { running, last, left }
  const [notice, setNotice] = useState(''); // something the owner must know about a record (refused, changed since)
  const [queue, setQueue] = useState(outbox.get); // plain state on purpose: it changes in the same render as the rows and the counts
  const [day, setDay] = useState(today); // the lists of the day start again after midnight
  const all = useRef([]); all.current = leads; // the latest rows for callbacks that must not be rebuilt at each change
  const upTo = useRef(''), lastSync = useRef(0);
  const wait = useRef({}); // id -> { ai: { field, before, until }, ads: { before, until }, wa: { before, until } }: results being prepared elsewhere

  const flag = useCallback(row => {
    const w = wait.current[row.id], r = { ...row }; delete r.aiPending; delete r.adsPending; delete r.waPending;
    if (!w) return r;
    if (w.ai) { if ((parseJSON(r[w.ai.field])?.at || '') > w.ai.before || Date.now() > w.ai.until) delete w.ai; else r.aiPending = true; }
    if (w.ads) { if ((r.adsAt || '') !== w.ads.before || Date.now() > w.ads.until) delete w.ads; else r.adsPending = true; }
    if (w.wa) { if ((r.waAt || '') !== w.wa.before || Date.now() > w.wa.until) delete w.wa; else r.waPending = true; }
    return r;
  }, []);
  // rows from the server replace ours; an unchanged clinic keeps its object, so nothing is worked out again for it
  const merge = useCallback((rows, whole) => setLeads(old => {
    const q = outbox.get(), have = new Map(old.map(x => [x.id, x])), put = row => flag(withQueue(row, q));
    if (whole) return rows.map(r => { const o = have.get(r.id); return o && o.updated === r.updated && !q.length && !wait.current[r.id] ? o : put(r); });
    const got = new Map(rows.map(r => [r.id, r]));
    const next = old.map(o => (got.has(o.id) ? put(got.get(o.id)) : o.aiPending || o.adsPending || o.waPending ? flag(o) : o));
    rows.forEach(r => { if (!have.has(r.id)) next.push(put(r)); });
    return next;
  }), [flag]);
  const mergeDay = useCallback(row => row && setDays(d => (d.some(x => x.id === row.id) ? d.map(x => (x.id === row.id ? row : x)) : [...d.filter(x => x.date !== row.date), row])), []);

  // full = everything again; otherwise only what changed since the last time
  const sync = useCallback(async full => {
    const since = full ? '' : upTo.current;
    lastSync.current = Date.now();
    const [l, o] = await Promise.all([api('list', { c: 'leads', query: since ? { since } : {} }), list('outreach')]);
    upTo.current = l.now || ''; if (l.search) setSearch(l.search);
    merge(l.rows || [], !since); setDays(o); setError('');
  }, [merge]);
  const refresh = useCallback(async () => {
    try {
      const s = list('settings'); await sync(true);
      const rows = await s; setSettings(rows.find(x => x.id === 'main') || rows[0] || {});
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [sync]);

  useEffect(() => {
    const off = outbox.subscribe(() => setQueue(outbox.get()));
    outbox.on({
      done: (op, r) => { if (r.lead) merge([r.lead]); mergeDay(r.day); if (r.state === 'moved') { setNotice('هاذ العيادة تبدلت من بعد (يمكن ردت)، ما رجعناهاش'); } },
      refused: (op, e) => { setNotice(e.status === 404 ? 'العيادة ما بقاتش في السيرفر، ما تسجلتش' : 'ما تسجلتش: ' + e.message); sync(true).catch(() => {}); },
    });
    outbox.run(); refresh();
    return off;
  }, [merge, mergeDay, refresh, sync]);

  // back in the app after a while, and every minute while it is open: replies come in by themselves
  const pending = leads.some(l => l.aiPending || l.adsPending || l.waPending) || !!search?.running.length;
  useEffect(() => {
    if (loading) return;
    const go = () => {
      if (document.visibilityState !== 'visible') return;
      setDay(today());
      if (Date.now() - lastSync.current > (pending ? 15e3 : 25e3)) sync().catch(() => { /* next time */ });
    };
    const t = setInterval(go, pending ? 16e3 : 2e4);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', go); };
  }, [loading, pending, sync]);

  /* ---------- outreach records ---------- */
  const putLocal = useCallback((id, patch) => setLeads(ls => ls.map(x => (x.id === id ? { ...x, ...patch } : x))), []);
  // One press: the screen changes now, the server gets it in the background. steps = one mark or several in a row.
  // Returns what undo() needs.
  const mark = useCallback((id, steps) => {
    const first = all.current.find(x => x.id === id); if (!first) return null;
    let cur = first; const day = today(), ops = [];
    for (const m of [].concat(steps)) {
      const body = { day, ...m, id }, { row, field, ch } = applyMark(cur, body);
      ops.push({ key: uid(), op: 'mark', body, before: touchedOf(cur), stage: row.stage, field, ch });
      cur = row;
    }
    all.current = all.current.map(x => (x.id === id ? cur : x));
    putLocal(id, cur); outbox.push(ops);
    return { id, name: first.business, ops };
  }, [putLocal]);
  const undo = useCallback(token => {
    if (!token) return;
    const back = [];
    [...token.ops].reverse().forEach(o => { if (!outbox.drop(o.key)) back.push({ key: uid(), op: 'unmark', field: o.field, ch: o.ch, body: { id: token.id, what: o.body.what, before: o.before, stage: o.stage, field: o.field, ch: o.ch, day: o.body.day } }); });
    const before = token.ops[0].before;
    all.current = all.current.map(x => (x.id === token.id ? { ...x, ...before } : x));
    putLocal(token.id, before);
    if (back.length) outbox.push(back);
  }, [putLocal]);
  // An email is sent by our server, which records it too. A failure is shown, nothing is marked.
  const email = useCallback(async body => { const r = await sendEmail({ day: today(), ...body }); if (r.lead) merge([r.lead]); mergeDay(r.day); return r; }, [merge, mergeDay]);

  // any other field of a clinic (or a new clinic): shown at once, then saved
  const updateLead = useCallback(async row => {
    setLeads(ls => (ls.some(x => x.id === row.id) ? ls.map(x => (x.id === row.id ? { ...x, ...row } : x)) : [...ls, row]));
    try { const saved = await save('leads', row); merge([saved]); return saved; }
    catch (e) { refresh(); throw e; }
  }, [refresh, merge]);
  const dropLead = useCallback(id => setLeads(ls => ls.filter(x => x.id !== id)), []);

  const saveSettings = useCallback(async row => { const saved = await save('settings', { id: 'main', ...settings, ...row }); setSettings(saved); return saved; }, [settings]);
  // the server needs the phone's clock to agree on what "today" is
  useEffect(() => {
    const tz = String(-new Date().getTimezoneOffset());
    if (!loading && !error && settings.tz !== tz) saveSettings({ tz }).catch(() => { /* next time */ });
  }, [loading, error, settings.tz, saveSettings]);

  /* ---------- work done elsewhere (AI, ad check, websites) ---------- */
  const later = useCallback((id, k, v) => { wait.current[id] = { ...wait.current[id], [k]: v }; setLeads(ls => ls.map(x => (x.id === id ? flag(x) : x))); }, [flag]);
  const setAiPending = useCallback((id, field = 'ai', ttlMin = 6) => later(id, 'ai', { field, before: parseJSON(all.current.find(x => x.id === id)?.[field])?.at || '', until: Date.now() + ttlMin * 6e4 }), [later]);
  const checkAds = useCallback(async ids => {
    ids = [...new Set(ids)]; if (!ids.length) return;
    await adcheck(ids);
    ids.forEach(id => later(id, 'ads', { before: all.current.find(x => x.id === id)?.adsAt || '', until: Date.now() + 6 * 6e4 }));
  }, [later]);
  // the answers come in the background: look a few times instead of waiting for the next minute
  const timers = useRef([]);
  const soon = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = [6, 14, 25, 45].map(sec => setTimeout(() => document.visibilityState === 'visible' && sync().catch(() => { /* next time */ }), sec * 1e3)); }, [sync]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // The number they really use on WhatsApp, for one clinic (its Facebook page is read). no = the number that didn't work.
  const findWa = useCallback(async (id, no = '') => {
    later(id, 'wa', { before: all.current.find(x => x.id === id)?.waAt || '', until: Date.now() + 15e4 });
    try { await contacts([id], { force: true, no }); soon(); }
    catch (e) { delete wait.current[id]?.wa; setLeads(ls => ls.map(x => (x.id === id ? flag(x) : x))); throw e; }
  }, [later, flag, soon]);
  // "This channel doesn't work for them." For WhatsApp we go and look for the right number. Returns true when we are looking.
  const dropCh = useCallback((id, ch) => {
    const l = all.current.find(x => x.id === id); if (!l) return false;
    const no = ch === 'wa' ? contactsOf(l).wa : '';
    mark(id, { what: 'dead', ch, ...(no ? { num: no } : {}) });
    if (ch !== 'wa' || !fbPage(l.facebook)) return false;
    findWa(id, no).catch(() => { /* a bonus */ });
    return true;
  }, [mark, findWa]);
  // While the app is open: how to reach the clinics we are about to write to (their website, then their real WhatsApp number),
  // a few at a time, each one once. The server keeps count of what costs credit.
  const looked = useRef(new Set()), turns = useRef(0);
  useEffect(() => {
    if (loading) return;
    const need = l => !looked.current.has(l.id) && ((isNew(l) && l.website && !l.ctAt) || (waState(l) !== 'yes' && (!l.waAt || daysSince(l.waAt) > 60) && (numbersOf(l).length || fbPage(l.facebook))));
    const go = () => {
      if (document.visibilityState !== 'visible' || turns.current >= 5) return;
      const work = dayWork(all.current, today());
      const ids = [...work.followups, ...work.warm, ...[...work.ready].sort((a, b) => quality(b) - quality(a))].filter(need).slice(0, 25).map(l => l.id);
      if (!ids.length) return;
      turns.current++; ids.forEach(x => looked.current.add(x));
      contacts(ids, { day: today() }).then(soon).catch(() => { /* a bonus */ });
    };
    go();
    const timer = setInterval(go, 45e3);
    return () => clearInterval(timer);
  }, [loading, soon]);

  const outreach = useMemo(() => countQueue(days, queue), [days, queue]);
  const due = useMemo(() => dayWork(leads, day), [leads, day]);
  const sortList = useMemo(() => toSort(leads), [leads]);
  const value = { search, leads, settings, outreach, loading, error, notice, setNotice, unsaved: queue.length, refresh, sync, mark, undo, email, updateLead, dropLead, saveSettings, setAiPending, checkAds, findWa, dropCh, due, sortList };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
