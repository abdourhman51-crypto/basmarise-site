// Our own icons, drawn by the same hand as the videos: one thick round line, a tint that sits a hair off the line like print,
// and the smile of the logo wherever it belongs. No eyes, no faces. They rest, and move once when touched or opened.
// Same names as lucide: what is not drawn here still comes from it, with our line weight (index.css).
const cx = (...a) => a.filter(Boolean).join(' ');
export * from 'lucide-react';

const I = (name, draw) => { const C = ({ className, ...p }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} className={cx('bi', className)}>{draw}</svg>; C.displayName = name; return C; };
const F = ({ d }) => <path className="bi-f" d={d} />; // the tint
const M = ({ mv, o, children, ...p }) => <g className="bi-m" style={{ '--mv': `b-${mv}`, transformOrigin: o || '12px 12px' }} {...p}>{children}</g>; // the part that moves
const box = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const disc = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`;
const Shape = ({ d }) => <><F d={d} /><path d={d} /></>;

/* ---------- where we go ---------- */
export const House = I('House', <M mv="hop" o="12px 21px"><F d="M5.8 9.4 12 4 18.2 9.4V18.4A2 2 0 0 1 16.2 20.4H7.8A2 2 0 0 1 5.8 18.4Z" /><path d="M3.4 11.4 12 3.9 20.6 11.4M5.8 9.6V18.4A2 2 0 0 0 7.8 20.4H16.2A2 2 0 0 0 18.2 18.4V9.6" /><path d="M8.9 13.6Q12 17.2 15.1 13.6" /></M>);
const clinic = 'M5 20.4V6.4A2.6 2.6 0 0 1 7.6 3.8H16.4A2.6 2.6 0 0 1 19 6.4V20.4';
export const Building2 = I('Building2', <><F d={`${clinic}Z`} /><path d={clinic} /><path d="M2.8 20.4H21.2M9.7 20.2V17.6A2.3 2.3 0 0 1 14.3 17.6V20.2" /><M mv="pop" o="12px 9.6px"><path d="M12 7.2V12M9.6 9.6H14.4" /></M></>);
export const Send = I('Send', <g transform="matrix(-1 0 0 1 24 0)"><M mv="fly"><F d="M21 3.4 9.7 13.6 13.4 20.6Z" /><path d="M21 3.4 3 10.1 9.7 13.6 13.4 20.6ZM21 3.4 9.7 13.6" /></M></g>); // flies the way we read
export const Search = I('Search', <M mv="look"><Shape d={disc(10.6, 10.6, 7.2)} /><path d="M16 16 20.4 20.4" strokeWidth="3.1" /><path d="M7.4 11.4Q10.6 14.9 13.8 11.4" /></M>);
export const Menu = I('Menu', <g fill="currentColor" stroke="none"><M mv="dot"><circle cx="4.8" cy="9.6" r="2.15" /></M><M mv="dot" ><circle cx="12" cy="14" r="2.15" /></M><M mv="dot"><circle cx="19.2" cy="9.6" r="2.15" /></M></g>);
export const Landmark = I('Agency', <M mv="hop" o="12px 20px"><Shape d={box(3.2, 7.4, 17.6, 12.8, 3)} /><path d="M8.6 7.2V6.2A2.4 2.4 0 0 1 11 3.8H13A2.4 2.4 0 0 1 15.4 6.2V7.2M3.4 11.2Q12 17.6 20.6 11.2" /></M>);
export const Compass = I('Compass', <><Shape d={disc(12, 12, 8.8)} /><M mv="needle"><path d="M15.9 8.1 13.5 13.5 8.1 15.9 10.5 10.5Z" fill="currentColor" strokeWidth="1.4" /></M></>);
export const Signpost = I('Signpost', <><path d="M12 2.8V4.4M12 10.2V11.8M12 17.6V21.2" /><M mv="sway" o="12px 7px"><Shape d="M5.8 4.6H15.8L18.9 7.3 15.8 10H5.8Z" /></M><M mv="sway" o="12px 14px"><Shape d="M18.2 12H8.2L5.1 14.7 8.2 17.4H18.2Z" /></M></>);
export const Users = I('Users', <><path d="M15.6 4.7A3.7 3.7 0 0 1 15.6 11.7M17.8 14.4A6 6 0 0 1 21.2 19.8" /><M mv="hop" o="9px 20px"><Shape d={disc(9, 8.2, 3.9)} /><F d="M2.6 19.8A6.4 6.4 0 0 1 15.4 19.8Z" /><path d="M2.6 19.8A6.4 6.4 0 0 1 15.4 19.8" /></M></>);
export const BarChart3 = I('Bars', [[3.4, 13], [9.8, 8.4], [16.2, 3.8]].map(([x, y]) => <M key={x} mv="grow" o="12px 20.4px"><Shape d={box(x, y, 4.4, 20.4 - y, 1.7)} /></M>));
export const ListChecks = I('Sort', <><path d="M3.4 8.4V17.2A3.4 3.4 0 0 0 6.8 20.6H15.6" /><Shape d={box(6.8, 3.4, 13.8, 13.8, 3.2)} /><M mv="pop" o="13.7px 10.4px"><path d="M10.4 10.6 12.8 12.9 17 8.1" /></M></>);
export const Settings = I('Settings', <><path d="M3.2 8H11.8M18.8 8H20.8M3.2 16H5.2M12.2 16H20.8" /><M mv="slide"><Shape d={disc(15.3, 8, 3)} /></M><M mv="slide-back"><Shape d={disc(8.7, 16, 3)} /></M></>);
export const LogOut = I('LogOut', <><F d="M13.4 3.8H7.2A2.6 2.6 0 0 0 4.6 6.4V17.6A2.6 2.6 0 0 0 7.2 20.2H13.4Z" /><path d="M13.4 3.8H7.2A2.6 2.6 0 0 0 4.6 6.4V17.6A2.6 2.6 0 0 0 7.2 20.2H13.4" /><M mv="slide"><path d="M10.8 12H20.4M16.9 8.3 20.6 12 16.9 15.7" /></M></>);
export const Moon = I('Moon', <M mv="sway"><Shape d="M20.2 14.3A8.6 8.6 0 1 1 9.8 3.8 6.9 6.9 0 0 0 20.2 14.3Z" /></M>);
export const Sun = I('Sun', <><Shape d={disc(12, 12, 4.3)} /><M mv="turn"><path d="M12 2.6V4.2M12 19.8V21.4M2.6 12H4.2M19.8 12H21.4M5.3 5.3 6.5 6.5M17.5 17.5 18.7 18.7M18.7 5.3 17.5 6.5M6.5 17.5 5.3 18.7" /></M></>);

/* ---------- what waits, and the ways to a client ---------- */
const bubble = 'M12 3.8C17 3.8 20.8 7.1 20.8 11.4S17 19 12 19A10.6 10.6 0 0 1 8.6 18.5L4.2 20.4 5.3 16.5A7 7 0 0 1 3.2 11.4C3.2 7.1 7 3.8 12 3.8Z';
const Bubble = (name, inside) => I(name, <M mv="hop" o="5px 20px"><Shape d={bubble} />{inside}</M>);
export const MessageCircle = Bubble('Message', <path d="M8.2 11Q12 15.2 15.8 11" />);
export const MessageSquareReply = Bubble('Reply', <path d="M10.4 7.9 7.4 10.6 10.4 13.3M7.8 10.6H13A3 3 0 0 1 16 13.6V14.2" />);
export const MessageSquareText = Bubble('MessageText', <path d="M8.2 9.7H15.8M8.2 13.1H12.6" />);
export const Phone = I('Phone', <M mv="ring"><Shape d="M21 16.6V19A2 2 0 0 1 18.8 21A17.4 17.4 0 0 1 3 5.2 2 2 0 0 1 5 3H7.4A1.8 1.8 0 0 1 9.2 4.4L9.9 7.4A1.8 1.8 0 0 1 9.4 9.1L8 10.5A14 14 0 0 0 13.5 16L14.9 14.6A1.8 1.8 0 0 1 16.6 14.1L19.6 14.8A1.8 1.8 0 0 1 21 16.6Z" /></M>);
export const RefreshCw = I('Refresh', <M mv="turn"><path d="M20.2 12.4A8.2 8.2 0 0 1 5.6 17.2M3.8 11.6A8.2 8.2 0 0 1 18.4 6.8" /><path d="M18.9 3V7.2H14.7M5.1 21V16.8H9.3" /></M>);
export const Flame = I('Flame', <M mv="sway" o="12px 20px"><Shape d="M12.4 3C12.8 6.6 18.2 8.6 18.2 14.2A6.2 6.2 0 0 1 5.8 14.2C5.8 12 6.8 10.4 8.2 9.2 8.4 10.6 9.2 11.3 10.1 11.4 9.6 8.4 10.4 5 12.4 3Z" /></M>);
export const Clapperboard = I('Video', <><Shape d="M3.6 10.6H20.4V17.8A2.6 2.6 0 0 1 17.8 20.4H6.2A2.6 2.6 0 0 1 3.6 17.8Z" /><path d="M10.4 13.4 14.2 15.5 10.4 17.6Z" fill="currentColor" strokeWidth="1.3" /><M mv="clap" o="3.8px 10.4px"><path d="M3.5 10.3 2.9 7.5 19.2 3.4 19.9 6.2ZM8.2 6.2 10.3 8.6M13.4 4.9 15.5 7.3" /></M></>);
const cal = inside => <><Shape d={box(3.8, 5, 16.4, 15.4, 3)} /><path d="M8.2 3V6.6M15.8 3V6.6M4 10.2H20" />{inside}</>;
export const CalendarCheck = I('Booked', cal(<M mv="pop" o="12px 15px"><path d="M9 15.2 11.3 17.3 15.2 13.2" /></M>));
export const CalendarDays = I('Days', cal(<path d="M8.6 14.2H8.7M12 14.2H12.1M15.4 14.2H15.5M8.6 17.2H8.7M12 17.2H12.1" strokeWidth="2.3" />));
export const CalendarClock = I('Later', cal(<path d="M12 12.8V15.4L14 16.8" />));
export const Megaphone = I('Ads', <M mv="ring" o="6px 13px"><Shape d="M3.6 10.2V13.6A1.8 1.8 0 0 0 5.4 15.4H7.8L17.6 19.4V4.4L7.8 8.4H5.4A1.8 1.8 0 0 0 3.6 10.2Z" /><path d="M8 15.6 9.2 20.4H12L10.9 16.8M20.8 10Q21.8 11.9 20.8 13.8" /></M>);
export const Lightbulb = I('Idea', <M mv="pop"><Shape d="M8.6 17.2V16.2C6.6 14.8 5.4 12.6 5.4 10.2A6.6 6.6 0 0 1 18.6 10.2C18.6 12.6 17.4 14.8 15.4 16.2V17.2Z" /><path d="M10 20.8H14M12 17V11.6" /></M>);

/* ---------- small tools ---------- */
export const Copy = I('Copy', <><path d="M5.6 15.4A2.4 2.4 0 0 1 3.4 13V6.2A2.8 2.8 0 0 1 6.2 3.4H13A2.4 2.4 0 0 1 15.4 5.6" /><M mv="pop"><Shape d={box(8.6, 8.6, 12, 12, 2.8)} /></M></>);
export const Pencil = I('Edit', <M mv="sway" o="4px 20px"><Shape d="M3.8 20.2 4.9 15.6 15.8 4.7A2.5 2.5 0 0 1 19.3 8.2L8.4 19.1Z" /><path d="M13.6 6.9 17.1 10.4" /></M>);
export const Trash2 = I('Delete', <><Shape d="M5.8 7.4H18.2L17.3 18.4A2.2 2.2 0 0 1 15.1 20.4H8.9A2.2 2.2 0 0 1 6.7 18.4Z" /><path d="M10.2 11.4V16M13.8 11.4V16" /><M mv="clap" o="4px 7px"><path d="M3.8 7.2H20.2M9 7V5.4A1.8 1.8 0 0 1 10.8 3.6H13.2A1.8 1.8 0 0 1 15 5.4V7" /></M></>);
export const Target = I('Target', <M mv="pop"><Shape d={disc(12, 12, 8.8)} /><circle cx="12" cy="12" r="4.4" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></M>);
export const Clock = I('Clock', <><Shape d={disc(12, 12, 8.8)} /><M mv="needle"><path d="M12 7.2V12L15 14" /></M></>);
export const Eye = I('Eye', <><Shape d="M2.6 12C5 7.8 8.2 5.8 12 5.8S19 7.8 21.4 12C19 16.2 15.8 18.2 12 18.2S5 16.2 2.6 12Z" /><M mv="look"><circle cx="12" cy="12" r="2.7" fill="currentColor" /></M></>);
export const MapPin = I('Place', <M mv="hop" o="12px 21px"><Shape d="M12 21.2C8.2 17.6 5 14 5 10A7 7 0 0 1 19 10C19 14 15.8 17.6 12 21.2Z" /><circle cx="12" cy="10" r="2.3" /></M>);
export const Bell = I('Bell', <M mv="ring" o="12px 3px"><Shape d="M4.4 16.8C5.8 15.2 6 13.4 6 10.2A6 6 0 0 1 18 10.2C18 13.4 18.2 15.2 19.6 16.8Z" /><path d="M9.8 20Q12 21.8 14.2 20" /></M>);

/* ---------- our mark at work: the ب of بسمة is a smile, and its dot lifts it. It moves only while something is really being done ---------- */
export function Basma({ className, still = false }) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cx('basma', still && 'is-still', className)}><path className="ba-arc" d="M3.2 7.4C4.6 15 19.4 15 20.8 7.4" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round" /><circle className="ba-dot" cx="12" cy="19.2" r="2.3" fill="currentColor" /></svg>;
}
export const Loader2 = Basma;
