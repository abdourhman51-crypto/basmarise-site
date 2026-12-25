import * as A from '../../api/_lib/agenda.js';
import { demoCall, isDemo } from './demo.js';
export { A, isDemo };
export async function call(a, body = {}) {
  if (isDemo) return demoCall(a, body);
  let r; try { r = await fetch('/api/clinic?a=' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw Object.assign(new Error('ما كانش أنترنت، عاود جرب'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && a !== 'login') window.dispatchEvent(new Event('out'));
  if (!r.ok) throw Object.assign(new Error(j.error || 'صرا خطأ، عاود جرب'), { status: r.status, code: j.code });
  return j.data;
}
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const dayName = d => DAYS[A.weekday(d)];
export const niceDate = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
export const local = p => /^213[5-7]\d{8}$/.test(p || '') ? '0' + p.slice(3) : p || '';
export const ST = {
  booked: ['محجوز', 'border-blue bg-white', 'blue'], confirmed: ['مؤكد', 'border-brand bg-[#E6FAF8]', 'teal'], arrived: ['في الانتظار', 'border-amber-500 bg-amber-50', 'amber'],
  chair: ['عند الطبيب', 'border-violet bg-[#F3ECFE]', 'violet'], done: ['كمل', 'border-emerald-600 bg-emerald-50', 'green'], noshow: ['ما جاش', 'border-red-500 bg-red-50', 'red'], cancelled: ['ألغى', 'border-navy/30 bg-sand', 'gray'],
};
export const SRC = { ad: 'من الإعلان', phone: 'هاتف', walk: 'جا وحدو', old: 'مريض قديم', other: 'آخر' };
export const WHY = { noshow: 'ما جاش للموعد', cancelled: 'ألغى الموعد', recall: 'وقت يرجع' };
export const wa = (phone, text) => `https://wa.me/${phone}${text ? '?text=' + encodeURIComponent(text) : ''}`;
