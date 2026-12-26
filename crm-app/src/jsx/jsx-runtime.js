// React's own jsx(), with the words of the partner's screen changed on the way (see jo-words.js). For the owner it is React's, untouched.
import * as R from 'react/jsx-runtime';
import { JO } from '../space.js';
import { toJo } from '../jo-words.js';
const SHOWN = ['children', 'placeholder', 'title', 'alt', 'aria-label', 'label', 'hint'];
const say = v => (typeof v === 'string' ? toJo(v) : Array.isArray(v) ? v.map(x => (typeof x === 'string' ? toJo(x) : x)) : v);
// data-raw: words of the clinic, or a message that will be sent: shown as they are
const change = p => { if (!p || 'data-raw' in p) return p; let q = p; for (const k of SHOWN) if (k in p) { const v = say(p[k]); if (v !== p[k]) { if (q === p) q = { ...p }; q[k] = v; } } return q; };
export const Fragment = R.Fragment;
export const jsx = JO ? (t, p, k) => R.jsx(t, change(p), k) : R.jsx;
export const jsxs = JO ? (t, p, k) => R.jsxs(t, change(p), k) : R.jsxs;
