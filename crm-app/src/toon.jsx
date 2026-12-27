// The hand that draws our videos, inside the workplace: dark ink line, two tones of colour, plain faces.
// Rule: a drawing is here only when it says something true (what waits, how far we are, which room this is). No decoration.
const INK = '#120C28', SKIN = '#FFF1DA', SKIN2 = '#EFD2A8', TEAL = '#22D3C5', TEAL2 = '#129A90', GOLD = '#FFD84A', GOLD2 = '#E5A928', RED = '#FF5A6E', WOOD = '#C07A45', WOOD2 = '#99592E';
const ink = (w = 4) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' });
const Limb = ({ d, c, w = 9 }) => <><path d={d} fill="none" {...ink(w + 7)} /><path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" /></>;
const Cup = ({ x, y, ghost }) => ghost
  ? <g transform={`translate(${x} ${y})`} fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.5" strokeDasharray="4 4" strokeLinejoin="round"><path d="M-11-30H11V-20Q11-9 0-9Q-11-9-11-20ZM-10-1H10" /></g>
  : <g transform={`translate(${x} ${y})`}><path d="M-11-27Q-20-27-18-20Q-16-14-9-15M11-27Q20-27 18-20Q16-14 9-15" fill="none" {...ink(4)} /><path d="M-11-31H11V-20Q11-8 0-8Q-11-8-11-20Z" fill={GOLD} {...ink(3.5)} /><path d="M4-29H9V-20Q9-13 3-10Z" fill={GOLD2} /><path d="M-9-6H9V0H-9Z" fill={WOOD} {...ink(3.5)} /></g>;

/* ---------- the office: mood = what waits (call, reply, send, find); papers = how much; won = cups on the shelf ---------- */
export function Office({ mood = 'send', papers = 0, won = 0, className = '' }) {
  const h = new Date().getHours(), night = h < 6 || h >= 19, look = mood === 'call' ? 4 : mood === 'reply' ? -4 : mood === 'send' ? 4 : 0, up = mood === 'call';
  const say = { call: 'الهاتف يصوني', reply: 'كاين رسائل تستنى', send: 'نبعثو رسالة', find: 'نحوسو على عيادات' }[mood];
  return (
    <svg viewBox="0 14 400 212" className={className} role="img" aria-label={say} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="of-wall" x1="1" y1="0" x2="0" y2="1"><stop stopColor="#2C6E86" /><stop offset=".55" stopColor="#35498C" /><stop offset="1" stopColor="#4A2F96" /></linearGradient>
        <radialGradient id="of-lamp"><stop stopColor="#FFE9A8" stopOpacity=".6" /><stop offset="1" stopColor="#FFE9A8" stopOpacity="0" /></radialGradient>
        <clipPath id="of-head"><circle cx="200" cy="94" r="35" /></clipPath><clipPath id="of-win"><rect x="34" y="26" width="84" height="82" rx="8" /></clipPath>
      </defs>
      <rect width="400" height="240" fill="url(#of-wall)" />
      {/* the window shows the real hour */}
      <g clipPath="url(#of-win)"><rect x="34" y="26" width="84" height="82" fill={night ? '#16224F' : '#8FDDF2'} />{night ? <><circle cx="92" cy="50" r="13" fill="#FFF6D6" /><circle cx="86" cy="46" r="12" fill="#16224F" /><g fill="#fff"><circle cx="52" cy="44" r="1.8" /><circle cx="66" cy="60" r="1.4" /><circle cx="48" cy="72" r="1.5" /></g></> : <><circle cx="94" cy="50" r="12" fill={GOLD} /><path d="M40 66q6-11 16-6q10-8 17 4q9 1 7 9H42q-7-1-2-7Z" fill="#fff" /></>}<path d="M34 96q20-16 42-6t44-8v30H34Z" fill={night ? '#0E1739' : '#4DB98C'} /></g>
      <rect x="34" y="26" width="84" height="82" rx="8" fill="none" {...ink(5)} /><path d="M76 26V108M34 67H118" {...ink(4)} />
      {/* one cup for each client; the first one is waiting for its place */}
      <path d="M276 78H376" {...ink(12)} /><path d="M276 78H376" stroke={WOOD} strokeWidth="5" strokeLinecap="round" />
      {[0, 1, 2].map(i => (i < won ? <Cup key={i} x={356 - i * 36} y={71} /> : i === won && <Cup key={i} x={356 - i * 36} y={71} ghost />))}
      <circle cx="92" cy="150" r="74" fill="url(#of-lamp)" />

      <g className="toon-breathe">
        <path d="M170 240V152Q170 126 200 126Q230 126 230 152V240Z" fill={TEAL} {...ink(5)} /><path d="M214 131Q227 136 227 152V240H214Z" fill={TEAL2} />
        <circle cx="200" cy="94" r="35" fill={SKIN} {...ink(5)} /><g clipPath="url(#of-head)"><path d="M222 54Q250 92 214 132H250V54Z" fill={SKIN2} /></g>
        <path d="M166 84Q160 66 174 62Q174 48 190 52Q200 42 212 51Q227 48 229 62Q241 68 234 84Q228 72 216 74Q204 66 194 74Q180 70 166 84Z" fill="#7A4526" {...ink(4.5)} />
        <g className="toon-blink" fill={INK}><ellipse cx={188 + look} cy="97" rx="4.6" ry="6.6" /><ellipse cx={212 + look} cy="97" rx="4.6" ry="6.6" /></g>
        <g fill="#fff"><circle cx={189.6 + look} cy="94.4" r="1.6" /><circle cx={213.6 + look} cy="94.4" r="1.6" /></g>
        <path d={up ? `M${181 + look} 84q6-5 12-1M${207 + look} 83q6-4 12 1` : `M${182 + look} 87q5-3 11-1M${207 + look} 86q6-2 11 1`} fill="none" {...ink(3)} />
        {mood === 'find' ? <path d={`M193 114H207`} {...ink(3.5)} /> : <path d={up ? `M${191 + look} 110Q${200 + look} 125 ${209 + look} 110Z` : `M${190 + look} 110Q${200 + look} 119 ${210 + look} 110`} fill={up ? '#7E1C3C' : 'none'} {...ink(3.5)} />}
        <g fill="#FF9E90" opacity=".6"><ellipse cx={178 + look / 2} cy="107" rx="5.5" ry="3.4" /><ellipse cx={222 + look / 2} cy="107" rx="5.5" ry="3.4" /></g>
      </g>

      {/* desk */}
      <path d="M22 184H378V240H22Z" fill={WOOD2} {...ink(5)} /><path d="M12 176H388V190H12Z" fill={WOOD} {...ink(5)} />
      <g><path d="M92 176V132L70 108" fill="none" {...ink(9)} /><path d="M92 176V132L70 108" fill="none" stroke="#fff" strokeWidth="3" /><path d="M52 122L64 92L92 110Z" fill={GOLD} {...ink(4.5)} /><path d="M78 176H106" {...ink(9)} /></g>
      {papers > 0 && [...Array(Math.min(5, papers))].map((_, i) => <rect key={i} x={334 + (i % 2) * 4} y={168 - i * 7} width="38" height="8" rx="2" fill={i % 2 ? '#DDEBF2' : '#fff'} {...ink(3.5)} />)}
      <g className={mood === 'call' ? 'toon-ring' : ''}><path d="M272 176L279 156H315L322 176Z" fill={RED} {...ink(4.5)} /><circle cx="297" cy="167" r="5" fill="#fff" {...ink(3)} /><path d="M270 154Q268 142 280 143H314Q326 142 324 154Q316 158 312 151H282Q278 158 270 154Z" fill={RED} {...ink(4.5)} /></g>
      {mood === 'call' && <g fill="none" stroke={GOLD} strokeWidth="5" strokeLinecap="round" className="toon-pulse"><path d="M262 140Q256 130 264 120M332 140Q338 130 330 120M297 128V114" /></g>}

      <Limb d="M176 146Q156 160 166 172" c={TEAL} />
      {mood === 'call' ? <><Limb d="M225 146Q244 164 262 154" c={TEAL} /><circle cx="266" cy="151" r="8" fill={SKIN} {...ink(4)} /></>
        : mood === 'send' ? <><Limb d="M225 146Q250 150 254 124" c={TEAL} /><circle cx="255" cy="118" r="8" fill={SKIN} {...ink(4)} /><g className="toon-fly"><path d="M268 118L322 92L302 134L292 118Z" fill="#fff" {...ink(4)} /><path d="M322 92L292 118L290 134L298 125" fill="#CFE3EE" {...ink(3.5)} /></g></>
        : mood === 'find' ? <><Limb d="M225 146Q250 146 232 118" c={TEAL} /><path d="M232 120L222 108" {...ink(10)} /><circle cx="213" cy="97" r="15" fill="#BFF3EE" fillOpacity=".55" {...ink(5)} /><circle cx="233" cy="121" r="8" fill={SKIN} {...ink(4)} /></>
        : <Limb d="M224 146Q244 160 232 172" c={TEAL} />}
      <path d="M146 176L152 134Q153 129 158 129H234Q239 129 240 134L246 176Z" transform="translate(-4 0)" fill="#E8F1F4" {...ink(4.5)} /><path d="M222 131H231Q234 131 235 135L240 174H226Z" fill="#B9CCD6" /><path d="M184 146q8-4 8 0q0-4 8 0q3 8-3 16h-3l-2-6l-2 6h-3q-6-8-3-16Z" fill={TEAL} {...ink(2.5)} />
      {mood === 'reply' && <g className="toon-pop"><path d="M248 98H312Q322 98 322 108V128Q322 138 312 138H272L254 150L258 138H248Q238 138 238 128V108Q238 98 248 98Z" fill="#fff" {...ink(4.5)} /><g fill={INK}><circle cx="264" cy="118" r="4.5" /><circle cx="280" cy="118" r="4.5" /><circle cx="296" cy="118" r="4.5" /></g></g>}
    </svg>
  );
}

/* ---------- the walker: one small figure for every "how far are we" ---------- */
export const Walker = ({ go = true, cheer = false, className = 'h-10 w-8' }) => (
  <svg viewBox="0 0 48 60" className={className} aria-hidden="true">
    {/* walks towards the left, the way we read */}
    <g className={go ? 'toon-legs' : ''}><path className="leg-a" d="M25 40L19 54H14" fill="none" stroke="#B9C9D4" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path className="leg-b" d="M25 40L31 54H26" fill="none" stroke="#F2F7F9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>
    {cheer ? <path d="M20 29L10 18M30 29L40 18" stroke={TEAL} strokeWidth="5" strokeLinecap="round" /> : <path d="M21 30L13 37M29 30L36 35" stroke={TEAL2} strokeWidth="5" strokeLinecap="round" />}
    <rect x="17" y="23" width="16" height="20" rx="7" fill={TEAL} {...ink(2.5)} />
    <circle cx="24" cy="14" r="11.5" fill={SKIN} {...ink(2.5)} /><path d="M13 12Q13 2 24 2Q35 2 35.500 12Q30 7 24 8Q18 7 13 12Z" fill="#7A4526" {...ink(2)} />
    <g fill={INK}><circle cx="18" cy="15" r="1.7" /><circle cx="25" cy="15" r="1.7" /></g><path d="M18.500 19.500Q21.500 22 24.500 19.500" fill="none" {...ink(1.8)} />
  </svg>
);
export const Flag = ({ on, className = 'h-10 w-8' }) => <svg viewBox="0 0 48 60" className={className} aria-hidden="true"><path d="M34 56V8" stroke="#E8F1F4" strokeWidth="4.500" strokeLinecap="round" /><path className={on ? 'toon-wave' : ''} d="M33 9Q24 4 17 10T4 10V28Q11 33 18 28T33 28Z" fill={on ? GOLD : 'rgba(255,255,255,.16)'} stroke={on ? INK : 'rgba(255,255,255,.55)'} strokeWidth="2.500" strokeDasharray={on ? '' : '4 3'} strokeLinejoin="round" /></svg>;

// The road from the first talk to the first client: he stands at the farthest step we really reached.
export function RoadTo({ steps }) {
  const far = steps.reduce((a, [, n], i) => (n ? i : a), -1), last = steps.length - 1, pos = i => (i < 0 ? 2 : (i + .5) * 100 / steps.length);
  return (
    <div className="mt-6">
      <div className="relative h-16" aria-hidden="true">
        <div className="absolute inset-x-0 bottom-0 h-3.5 rounded-full bg-[#0A1626] ring-2 ring-white/10" /><div className="absolute start-0 bottom-0 h-3.5 rounded-full bg-[#22D3C5]/85 transition-[width] duration-700" style={{ width: pos(far) + '%' }} />
        <div className="absolute inset-x-3 bottom-[6px] border-t-2 border-dashed border-white/35" />
        <span className="absolute bottom-2" style={{ insetInlineStart: `calc(${pos(last)}% - .8rem)` }}><Flag on={far === last} className="h-12 w-9.5" /></span>
        <span className="absolute bottom-1.5 transition-all duration-700" style={{ insetInlineStart: `calc(${pos(far)}% - ${far === last ? 3 : 1.3}rem)` }}><Walker go={far < last} cheer={far === last} className="h-13 w-10.5" /></span>
      </div>
      <ol className="mt-3 grid grid-cols-4">{steps.map(([t, n]) => <li key={t} className="text-center"><b className={`toon-type block text-3xl leading-none tabular-nums ${n ? '' : 'text-white/45'}`}>{n}</b><span className="mt-1 block text-xs text-white/75 md:text-sm">{t}</span></li>)}</ol>
    </div>
  );
}

/* ---------- one prop for each room ---------- */
const P = {
  content: <><path d="M10 26H54V52Q54 55 51 55H13Q10 55 10 52Z" fill="#6E83E8" {...ink(3.5)} /><path d="M45 28H52V53H45Z" fill="#4C5FC0" /><g className="prop-move" style={{ transformOrigin: '11px 25px' }}><path d="M8 17L51 7L53 16L10 26Z" fill="#fff" {...ink(3.5)} /><path d="M17 15L24 22M29 12L36 19M41 9.500L48 17" {...ink(5)} /></g><path d="M27 34L39 41L27 48Z" fill={GOLD} {...ink(3)} /></>,
  people: <><circle cx="42" cy="25" r="12" fill="#D9A06B" {...ink(3.5)} /><path d="M27 55Q27 39 42 39Q57 39 57 55Z" fill="#8B5CF6" {...ink(3.5)} /><g className="prop-move" style={{ transformOrigin: '23px 50px' }}><circle cx="23" cy="27" r="14" fill={SKIN} {...ink(3.5)} /><path d="M9 25Q10 11 23 12Q36 11 37 25Q30 18 23 20Q16 18 9 25Z" fill="#7A4526" {...ink(3)} /><g fill={INK}><circle cx="18" cy="28" r="2" /><circle cx="28" cy="28" r="2" /></g><path d="M18 33.500Q23 38 28 33.500" fill="none" {...ink(2.5)} /><path d="M6 56Q6 43 23 43Q40 43 40 56Z" fill={TEAL} {...ink(3.5)} /></g></>,
  sources: <><path d="M29 10H35V58H29Z" fill={WOOD} {...ink(3.5)} /><g className="prop-move" style={{ transformOrigin: '32px 22px' }}><path d="M14 14H46L55 21.500L46 29H14Z" fill={GOLD} {...ink(3.5)} /></g><path d="M50 34H20L11 41L20 48H50Z" fill={TEAL} {...ink(3.5)} /></>,
  clients: <><g className="prop-move" style={{ transformOrigin: '32px 56px' }}><path d="M12 20Q12 7 24 9Q32 12 40 9Q52 7 52 20Q52 30 47 38Q46 57 39 57Q36 57 35 46Q32 40 29 46Q28 57 25 57Q18 57 17 38Q12 30 12 20Z" fill="#fff" {...ink(3.5)} /><path d="M44 11Q50 13 50 21Q49 30 45 37Q44 50 40 54Q42 34 44 11Z" fill="#CDE9EE" /><g fill={INK}><ellipse cx="25" cy="23" rx="2.600" ry="3.600" /><ellipse cx="38" cy="23" rx="2.600" ry="3.600" /></g><path d="M25 30Q31.500 39 38 30Z" fill="#7E1C3C" {...ink(2.5)} /></g></>,
  learn: <><path d="M32 7Q50 8 49 25Q48 34 41 40V46H23V40Q16 34 15 25Q14 8 32 7Z" fill={GOLD} {...ink(3.5)} /><path d="M39 11Q47 15 46 26Q44 34 38 38Z" fill={GOLD2} /><path d="M26 27L32 33L38 27M32 33V45" fill="none" {...ink(3)} /><path d="M23 46H41V53Q41 58 32 58Q23 58 23 53Z" fill="#B9CCD6" {...ink(3.5)} /><g className="prop-move" stroke={GOLD2} strokeWidth="3.500" strokeLinecap="round" style={{ transformOrigin: '32px 25px' }}><path d="M5 25H9M55 25H59M11 6L14 9M53 6L50 9" /></g></>,
  road: <><path d="M7 16L23 10L41 16L57 10V48L41 54L23 48L7 54Z" fill="#DDF3E4" {...ink(3.5)} /><path d="M23 10V48M41 16V54" {...ink(2.5)} /><path d="M14 44Q22 30 30 38T47 27" fill="none" stroke={RED} strokeWidth="3.500" strokeDasharray="5 5" strokeLinecap="round" /><g className="prop-move" style={{ transformOrigin: '47px 30px' }}><path d="M47 30Q37 19 38 13Q40 5 47 5Q54 5 56 13Q57 19 47 30Z" fill={RED} {...ink(3)} /><circle cx="47" cy="14" r="3.500" fill="#fff" /></g></>,
  phone: <><g className="prop-move" style={{ transformOrigin: '32px 34px' }}><path d="M12 52L19 32H45L52 52Z" fill={RED} {...ink(3.5)} /><circle cx="32" cy="42" r="5" fill="#fff" {...ink(3)} /><path d="M9 28Q7 15 20 16H44Q57 15 55 28Q46 33 43 25H21Q18 33 9 28Z" fill={RED} {...ink(3.5)} /></g></>,
};
export const Prop = ({ name, className = 'size-14' }) => <svg viewBox="0 0 64 64" className={className} aria-hidden="true">{P[name]}</svg>;
export const PageHead = ({ prop, title, hint, live, children }) => (
  <div className="flex items-center gap-3"><Prop name={prop} className="size-13 shrink-0" /><div className="min-w-0 flex-1"><h1 className="toon-type text-3xl leading-tight">{title}</h1><p className="text-sm text-muted" aria-live={live ? 'polite' : undefined}>{hint}</p></div>{children}</div>
);
export const Nothing = ({ prop, children }) => <div className="flex flex-col items-center gap-2 py-5 text-center"><Prop name={prop} className="size-16" /><p className="text-sm text-muted">{children}</p></div>;
