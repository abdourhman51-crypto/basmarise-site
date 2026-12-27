// Thin client for /api/crm (cookie auth). 401 -> window event 'auth:required'. Errors carry the HTTP status (0 = no network).
import { JO } from './space.js';
const SPACE = JO ? { 'x-space': 'jo' } : {}; // the partner's own session, never mixed with the owner's
export async function api(action, { c, body, query, keepalive } = {}) {
  const q = new URLSearchParams({ a: action, ...(c ? { c } : {}), ...(query || {}) });
  let r;
  try {
    r = await fetch('/api/crm?' + q, body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json', ...SPACE }, body: JSON.stringify(body), keepalive: !!keepalive }
      : { method: 'GET', headers: SPACE });
  } catch { throw Object.assign(new Error('ما كانش أنترنت، جرب مرة ثانية'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && action !== 'login') window.dispatchEvent(new Event('auth:required'));
  if (!r.ok) throw Object.assign(new Error(j.error || 'صرا خطأ، جرب مرة ثانية'), { status: r.status });
  return j;
}
export const list = async c => (await api('list', { c })).rows || [];
export const save = async (c, row) => (await api('save', { c, body: { row } })).row;
export const del = (c, id) => api('del', { c, body: { id } });
export const ai = (id, task, text) => api('ai', { body: { id, task, ...(text ? { text } : {}) } });
export const find = params => api('find', { body: params });
export const adcheck = ids => api('adcheck', { body: { ids } });
// Google Maps research (Apify). write: messages are written when the facts are in.
export const research = (ids, opts = {}) => api('research', { body: { ids, ...opts } });
// Finds how to reach clinics: their own websites, then the number they really use on WhatsApp (runs after the answer).
// force = one clinic, now, its Facebook page first.
export const contacts = (ids, opts = {}) => api('contacts', { body: { ids, ...opts } });
export const mail = body => api('mail', body ? { body } : {});
export const sendEmail = body => api('email', { body });
