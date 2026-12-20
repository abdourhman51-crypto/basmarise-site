import { useState } from 'react';
import { Megaphone, Loader2, Search } from 'lucide-react';
import { adsState, adsLabel } from './lib.js';
import { useStore } from './store.jsx';
import { useToast } from './ui.jsx';

const TONE = { yes: 'bg-emerald-50 text-emerald-700 border-emerald-200', no: 'bg-red-50 text-red-700 border-red-200', unknown: 'bg-sand text-muted border-navy/10' };

export function AdsBadge({ lead, className = '' }) {
  const st = adsState(lead);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold ${TONE[st]} ${className}`}>
      {lead.adsPending ? <Loader2 className="size-4 animate-spin" /> : <Megaphone className="size-4" />}
      {lead.adsPending ? 'يفحص...' : adsLabel(lead)}
    </span>
  );
}

export function AdText({ lead }) {
  const [open, setOpen] = useState(false);
  if (!lead.adText) return null;
  return (
    <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
      className={`block w-full rounded-xl bg-sand p-3 text-start text-sm leading-relaxed text-navy ${open ? '' : 'line-clamp-2'}`}>
      {lead.adText}
    </button>
  );
}

export function CheckAdsButton({ lead, label = 'افحص الإعلانات', variant = 'ghost', className = '' }) {
  const { checkAds } = useStore(), toast = useToast();
  const run = async () => { try { await checkAds([lead.id]); toast('الفحص بدا، يوصل بعد دقيقة أو دقيقتين'); } catch (e) { toast(e.message || 'صار خطأ', 'error'); } };
  return (
    <button type="button" onClick={run} disabled={lead.adsPending}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-navy/10 bg-white px-4 text-base font-bold text-navy transition hover:bg-sand active:scale-[.98] disabled:opacity-60 ${className}`}>
      {lead.adsPending ? <><Loader2 className="size-5 animate-spin" />يفحص...</> : <><Search className="size-5" />{label}</>}
    </button>
  );
}
