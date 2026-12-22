// How each way of reaching a clinic looks, and what happens around opening it.
import { useCallback, useEffect, useRef } from 'react';
import { MessageCircle, MessagesSquare, Instagram, Mail, MessageSquareText, Phone, Globe, Facebook, MapPin, ExternalLink } from 'lucide-react';
import { CH, CH_ORDER, contactsOf, isApple, isPhone, linkFor, ls, num, NEW } from './lib.js';
import { ProgressBar } from './ui.jsx';

export const LOOK = {
  wa: { icon: MessageCircle, solid: 'bg-wa', soft: 'bg-wa/10 text-wa', go: 'ابعث في واتساب', what: 'واتساب يتحل والرسالة مكتوبة، اضغط إرسال برك' },
  ms: { icon: MessagesSquare, solid: 'bg-ms', soft: 'bg-ms/10 text-ms', go: 'ابعث في ماسنجر', what: 'يتحل على محادثتهم والرسالة مكتوبة، ونسخناها زيادة إذا ما بانتش' },
  ig: { icon: Instagram, solid: 'bg-ig', soft: 'bg-ig/10 text-ig', go: 'انسخ وحل إنستغرام', what: 'الرسالة تتنسخ وحدها، الصقها في المحادثة وابعث' },
  em: { icon: Mail, solid: 'bg-navy', soft: 'bg-navy/8 text-navy', go: 'ابعث الإيميل', what: 'يروح من إيميل بسمة رايز، ما تحل والو' },
  sms: { icon: MessageSquareText, solid: 'bg-sms', soft: 'bg-sms/10 text-sms', go: 'ابعث رسالة نصية', what: 'تتحل الرسائل في تيليفونك مكتوبة، تتخلص من رصيدك' },
  tel: { icon: Phone, solid: 'bg-tel', soft: 'bg-tel/10 text-tel', go: 'اتصل بيهم', what: 'من بعد المكالمة نسقسوك واش صرا' },
  web: { icon: Globe, solid: 'bg-web', soft: 'bg-web/10 text-web', go: 'انسخ وحل الموقع', what: 'الرسالة تتنسخ، الصقها في فورم الاتصال تاعهم' },
  fb: { icon: Facebook, solid: 'bg-ms', soft: 'bg-ms/10 text-ms' },
  map: { icon: MapPin, solid: 'bg-web', soft: 'bg-web/10 text-web' },
};

// How WhatsApp opens. An iPhone goes straight to the app from the ordinary wa.me link (the app's own address asks every time);
// Android goes straight there by the app's address; a computer uses WhatsApp Web. The owner's own choice wins.
export const WA_HOW = { app: 'تطبيق واتساب', web: 'الرابط العادي wa.me', desktop: 'واتساب ويب' };
const waHow = () => ls.get('crm.wa') || (!isPhone() ? 'desktop' : isApple() ? 'web' : 'app');
// Messenger: on Android the ordinary m.me link can be taken by Facebook Lite, so the address names the Messenger app. Elsewhere m.me is right.
export const isAndroid = () => isPhone() && !isApple();
export const MS_HOW = { app: 'تطبيق ماسنجر', thread: 'ماسنجر بطريقة أخرى', web: 'الرابط العادي m.me' };
const msHow = () => (isAndroid() ? ls.get('crm.ms') || 'app' : 'web');
export const howOf = k => (k === 'wa' ? waHow() : k === 'ms' ? msHow() : '');
export const HOW = { wa: WA_HOW, ms: MS_HOW };
// Another way to open the same conversation when the first one doesn't work on this phone ('' = there is none).
export const otherHow = (k, l) => {
  const how = howOf(k);
  if (k === 'wa') return how === 'app' ? (isPhone() ? 'web' : 'desktop') : 'app';
  return k !== 'ms' || !isAndroid() ? '' : how === 'app' ? (/^\d+$/.test(contactsOf(l).ms) ? 'thread' : 'web') : how === 'thread' ? 'web' : 'app';
};
// Remembered on this device, except Messenger's ordinary link: that is the one Facebook Lite takes.
export const keepHow = (k, how) => { if (!(k === 'ms' && how === 'web')) ls.set('crm.' + k, how); };
export const hrefOf = (k, l, text, how = howOf(k)) => linkFor(k, l, text, how === 'web' ? '' : how);
// On a phone the link stays in this tab: the app opens over it and the CRM is still there on the way back (a new tab each time
// would leave a hundred of them behind). On a computer each channel keeps one tab of its own.
export const targetOf = k => (isPhone() || ['tel', 'sms'].includes(k) || (k === 'wa' && waHow() === 'app') ? undefined : 'br_' + k);
// What tells that the server recorded something for this clinic meanwhile (the watcher saw the message leave, a reply came in).
export const markOf = l => [l.stage || NEW, l.fuAt, l.nudge, l.answered, l.replyAt].map(v => v || '').join('|');
// what we know for this channel, short enough to recognise it (number, page name, address)
export function shownAs(k, l) {
  const v = contactsOf(l)[k];
  if (!v) return '';
  if (['wa', 'sms', 'tel'].includes(k)) return '+' + v;
  if (k === 'ig') return '@' + v;
  if (k === 'web' || k === 'fb') { try { const u = new URL(v); return (u.hostname.replace(/^www\./, '') + (k === 'fb' ? u.pathname : '')).slice(0, 40); } catch { return ''; } }
  return k === 'map' ? '' : v;
}

/* ---------- leaving for another app and coming back ---------- */
// A phone can kill the app while the owner is in WhatsApp: what was being sent is kept on the device until they are back.
const KEY = 'crm.pending';
export const leftTrip = () => { const t = ls.json(KEY, null); return t && t.id && Date.now() - num(t.at) < 12 * 3600e3 ? t : null; };
export const endTrip = () => ls.set(KEY, '');
// onBack(trip) is called once when the owner returns. Coming back proves nothing: the owner is always asked whether it was sent.
// start(trip) must be called in the click that leaves.
export function useTrip(onBack) {
  const trip = useRef(null), cb = useRef(onBack); cb.current = onBack;
  useEffect(() => {
    // leaving counts only right after the press: a phone locked ten minutes later is not a message sent
    const out = () => { const t = trip.current; if (!t || t.left) return; if (Date.now() - t.from > 15e3) { trip.current = null; endTrip(); } else t.left = Date.now(); };
    const back = () => {
      const t = trip.current;
      if (!t || !t.left || document.visibilityState !== 'visible') return;
      trip.current = null; endTrip();
      cb.current(t);
    };
    const vis = () => (document.visibilityState === 'hidden' ? out() : back());
    const on = [[document, 'visibilitychange', vis], [window, 'pagehide', out], [window, 'blur', out], [window, 'pageshow', back], [window, 'focus', back]];
    on.forEach(([t, e, f]) => t.addEventListener(e, f));
    return () => on.forEach(([t, e, f]) => t.removeEventListener(e, f));
  }, []);
  const start = useCallback(t => { trip.current = { ...t, from: Date.now(), left: 0 }; ls.set(KEY, JSON.stringify({ ...t, at: Date.now() })); }, []);
  const cancel = useCallback(() => { trip.current = null; endTrip(); }, []);
  const waiting = useCallback(() => !!trip.current && !trip.current.left, []); // still here although we asked to leave
  return { start, cancel, waiting };
}

const TILE = 'flex min-h-15 flex-col items-center justify-center gap-1 rounded-2xl px-0.5 text-center text-xs leading-tight font-bold transition active:scale-[.97]';
// The channel buttons, like a phone's share sheet. All of them are always shown: the ones that don't work say so and can be switched back on.
// A number nobody has seen on WhatsApp yet has a question mark. views = pages that open apart (their Facebook page, the map).
export function ChannelPills({ ways, views = [], value, onPick, onRevive, onView }) {
  return (
    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" role="group" aria-label="وين نبعثوها">
      {ways.map(w => {
        const I = LOOK[w.k].icon, on = value === w.k;
        if (w.dead) return (
          <button key={w.k} type="button" onClick={() => onRevive(w.k)} aria-label={`${w.label}: ${CH[w.k].off}. رجعها`}
            className={`${TILE} border border-dashed border-navy/20 text-muted`}><I className="size-5 opacity-50" /><s>{w.label}</s></button>
        );
        return (
          <button key={w.k} type="button" onClick={() => onPick(w.k)} aria-pressed={on} data-ch={w.k} data-sure={w.sure} aria-label={w.sure ? undefined : `${w.label}، الرقم مش مؤكد`}
            className={`${TILE} ${on ? LOOK[w.k].solid + ' text-white shadow-soft' : LOOK[w.k].soft}`}><I className="size-5" />{w.label}{w.sure ? '' : '؟'}</button>
        );
      })}
      {views.map(v => { const I = LOOK[v.k].icon; return (
        <a key={v.k} href={v.href} target="_blank" rel="noopener noreferrer" data-view={v.k} onClick={() => onView?.(v.k)} className={`${TILE} relative border border-navy/10 bg-white text-muted`}><I className="size-5" />{v.label}<ExternalLink className="absolute end-1.5 top-1.5 size-3" /></a>
      ); })}
    </div>
  );
}

// Today's messages per channel against the careful limit of each one.
export function Channels({ use, caps }) {
  const rows = CH_ORDER.filter(k => num(use[k]) > 0 || (CH[k].msg && caps[k]));
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map(k => (
        <div key={k} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
          <span className="font-bold">{CH[k].label}</span>
          <ProgressBar value={num(use[k])} max={caps[k] || Math.max(10, num(use[k]))} label={CH[k].label} />
          <span className="min-w-16 text-end tabular-nums text-muted"><b className="text-navy">{num(use[k])}</b>{caps[k] ? ` من ${caps[k]}` : ''}</span>
        </div>
      ))}
    </div>
  );
}
