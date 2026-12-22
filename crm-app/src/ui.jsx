import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X, Inbox } from 'lucide-react';

const cx = (...a) => a.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size, className, loading, children, ...p }) {
  const v = {
    primary: 'bg-navy text-white hover:bg-navy-2 shadow-soft',
    brand: 'bg-teal text-navy hover:brightness-95 shadow-soft',
    ghost: 'bg-white text-navy border border-navy/10 hover:bg-sand',
    danger: 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100',
  }[variant];
  const s = size === 'lg' ? 'min-h-14 px-7 text-lg' : 'min-h-11 px-5 text-base';
  return (
    <button {...p} disabled={p.disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none', v, s, className)}>
      {loading && <Spinner className="size-5" />}{children}
    </button>
  );
}
export const Card = ({ className, children, ...p }) => (
  <div {...p} className={cx('rounded-2xl bg-white border border-navy/5 shadow-soft p-4 md:p-5', className)}>{children}</div>
);
const TONES = { gray: 'bg-sand text-muted', teal: 'bg-teal/15 text-brand', blue: 'bg-blue/10 text-blue', violet: 'bg-violet/10 text-violet', red: 'bg-red-50 text-red-700', amber: 'bg-amber-50 text-amber-700', green: 'bg-emerald-50 text-emerald-700' };
export const Badge = ({ tone = 'gray', className, children }) => (
  <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold', TONES[tone], className)}>{children}</span>
);
export const Chip = ({ selected, className, children, ...p }) => (
  <button type="button" {...p} className={cx('min-h-11 rounded-2xl border px-4 py-2 text-start text-base transition active:scale-[.98]',
    selected ? 'border-brand bg-teal/15 font-bold text-navy' : 'border-navy/10 bg-white text-muted hover:bg-sand', className)}>{children}</button>
);
export const Empty = ({ icon: Icon = Inbox, title, hint, children }) => (
  <div className="flex flex-col items-center gap-2 py-12 text-center text-muted">
    <Icon className="size-10 opacity-40" /><div className="text-lg font-bold text-navy">{title}</div>
    {hint && <div className="max-w-xs text-sm">{hint}</div>}{children}
  </div>
);
export const Spinner = ({ className = 'size-6' }) => <Loader2 className={cx('animate-spin', className)} />;
export const StatCard = ({ label, value, hint, icon: Icon, tone = 'teal' }) => (
  <Card className="flex items-center gap-3">
    {Icon && <span className={cx('grid size-11 place-items-center rounded-xl', TONES[tone])}><Icon className="size-5" /></span>}
    <div><div className="text-2xl font-extrabold leading-none">{value}</div><div className="mt-1 text-sm text-muted">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div>
  </Card>
);
// One quantity against its limit: one hue, the empty part a lighter step of it.
export const ProgressBar = ({ value = 0, max = 100, className, label, tone = 'brand' }) => (
  <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max || 1} aria-valuenow={Math.min(value, max || 1)}
    className={cx('h-2.5 overflow-hidden rounded-full', tone === 'dark' ? 'bg-teal/20' : 'bg-brand/15', className)}>
    <div className={cx('h-full rounded-full transition-[width] duration-500', tone === 'dark' ? 'bg-teal' : 'bg-brand')} style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%` }} />
  </div>
);

/* ---------- form fields ---------- */
const fieldCls = 'w-full min-h-12 rounded-2xl border border-navy/15 bg-white px-4 py-2.5 text-base outline-none transition focus:border-brand focus:ring-4 focus:ring-teal/20';
export const Field = ({ label, hint, children }) => (
  <label className="block"><span className="mb-1.5 block text-sm font-bold text-navy">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}</label>
);
export const Input = ({ className, ...p }) => <input {...p} className={cx(fieldCls, className)} />;
export const Select = ({ className, children, ...p }) => <select {...p} className={cx(fieldCls, className)}>{children}</select>;
export const Textarea = ({ className, ...p }) => <textarea {...p} className={cx(fieldCls, 'leading-relaxed', className)} />;

/* ---------- Sheet: bottom sheet on mobile, side drawer on >= md ---------- */
export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const k = e => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-navy/50 [animation:fade_.2s]" onClick={onClose} />
      <div className="pb-safe absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-paper shadow-2xl [animation:slideUp_.25s_ease-out] md:inset-y-0 md:start-0 md:end-auto md:max-h-none md:w-[440px] md:rounded-none md:rounded-e-3xl md:[animation:slideIn_.25s_ease-out]">
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="grid size-11 place-items-center rounded-xl hover:bg-sand"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>, document.body);
}

/* ---------- Toast ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random();
    setItems(a => [...a, { id, text, tone }]);
    setTimeout(() => setItems(a => a.filter(x => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      {/* at the top: the bottom of the screen belongs to the send buttons */}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(4.25rem+env(safe-area-inset-top))] z-[60] flex flex-col items-center gap-2 px-4">
        {items.map(t => (
          <div key={t.id} className={cx('pointer-events-auto rounded-2xl px-5 py-3 text-base font-bold text-white shadow-xl [animation:fade_.2s]', t.tone === 'error' ? 'bg-red-600' : 'bg-navy')}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
