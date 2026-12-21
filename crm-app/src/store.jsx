import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { list, save, adcheck } from './api.js';
import { dueToday, toSort, parseAI, stagePatch, bump } from './lib.js';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const [leads, setLeads] = useState([]);
  const [settings, setSettings] = useState({});
  const [outreach, setOutreach] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef({}); // leadId -> { since, before } for aiPending

  const refresh = useCallback(async () => {
    try {
      const [l, s, o] = await Promise.all([list('leads'), list('settings'), list('outreach')]);
      setLeads(l); setSettings(s.find(x => x.id === 'main') || s[0] || {}); setOutreach(o); setError('');
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  // optimistic upsert: updates UI at once, persists, then swaps in server row
  // A stage change made by hand (clinic page, clinics board) counts in the daily numbers the same way as the guided flow.
  const updateLead = useCallback(async row => {
    let field = '';
    const cur = row.id && leads.find(x => x.id === row.id);
    if (cur && row.stage && row.stage !== cur.stage && Object.keys(row).length <= 3) { const sp = stagePatch(cur, row.stage); row = { ...row, ...sp.patch }; field = sp.field; }
    setLeads(ls => ls.some(x => x.id === row.id) ? ls.map(x => x.id === row.id ? { ...x, ...row } : x) : [...ls, row]);
    try {
      const saved = await save('leads', row);
      setLeads(ls => ls.map(x => x.id === saved.id ? { ...x, ...saved } : x));
      if (field) { try { await bump(field); setOutreach(await list('outreach')); } catch { /* the lead is saved; the count catches up on refresh */ } }
      return saved;
    } catch (e) { refresh(); throw e; }
  }, [refresh, leads]);

  const saveSettings = useCallback(async row => {
    const saved = await save('settings', { id: 'main', ...settings, ...row });
    setSettings(saved); return saved;
  }, [settings]);

  // mark a lead as waiting for an AI result (cleared when lead.ai/aiReply gets a newer `at`)
  const setAiPending = useCallback((id, field = 'ai', ttlMin = 6) => {
    const cur = leads.find(x => x.id === id);
    pending.current[id] = { field, before: parseAI({ ai: cur?.[field] })?.at || '', since: Date.now(), ttl: ttlMin * 60e3 };
    setLeads(ls => ls.map(x => x.id === id ? { ...x, aiPending: true } : x));
  }, [leads]);

  const anyPending = leads.some(l => l.aiPending);
  useEffect(() => {
    if (!anyPending) return;
    const t = setInterval(async () => {
      try {
        const fresh = await list('leads');
        setLeads(old => fresh.map(f => {
          const p = pending.current[f.id], o = old.find(x => x.id === f.id);
          if (!p || !o?.aiPending) return o?.adsPending ? { ...f, adsPending: true } : f;
          const at = parseAI({ ai: f[p.field] })?.at || '';
          if (at > p.before || Date.now() - p.since > (p.ttl || 6 * 60e3)) { delete pending.current[f.id]; return f; }
          return { ...f, aiPending: true };
        }));
      } catch { /* keep polling */ }
    }, 20000);
    return () => clearInterval(t);
  }, [anyPending]);

  // ads check: async on the server, results land on leads in 1-3 minutes
  const adPend = useRef({}); // id -> { before: adsAt, since }
  const checkAds = useCallback(async ids => {
    ids = [...new Set(ids)];
    if (!ids.length) return;
    await adcheck(ids);
    const set = new Set(ids);
    ids.forEach(id => { adPend.current[id] = { before: leads.find(x => x.id === id)?.adsAt || '', since: Date.now() }; });
    setLeads(ls => ls.map(x => set.has(x.id) ? { ...x, adsPending: true } : x));
  }, [leads]);
  const anyAdPending = leads.some(l => l.adsPending);
  useEffect(() => {
    if (!anyAdPending) return;
    const t = setInterval(async () => {
      try {
        const fresh = await list('leads');
        setLeads(old => fresh.map(f => {
          const p = adPend.current[f.id], o = old.find(x => x.id === f.id);
          const keep = o?.aiPending ? { aiPending: true } : {};
          if (!p || !o?.adsPending) return { ...f, ...keep };
          if ((f.adsAt || '') !== p.before || Date.now() - p.since > 6 * 60e3) { delete adPend.current[f.id]; return { ...f, ...keep }; }
          return { ...f, ...keep, adsPending: true };
        }));
      } catch { /* keep polling */ }
    }, 15000);
    return () => clearInterval(t);
  }, [anyAdPending]);

  const due = useMemo(() => dueToday(leads), [leads]);
  const sortList = useMemo(() => toSort(leads), [leads]);
  const value = { leads, settings, outreach, loading, error, refresh, updateLead, saveSettings, setAiPending, checkAds, due, sortList };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
