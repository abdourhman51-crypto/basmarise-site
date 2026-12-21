// Thin client for /api/crm (cookie auth). 401 -> window event 'auth:required'.
export async function api(action, { c, body, query } = {}) {
  const q = new URLSearchParams({ a: action, ...(c ? { c } : {}), ...(query || {}) });
  const r = await fetch('/api/crm?' + q, body !== undefined
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : { method: 'GET' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && action !== 'login') window.dispatchEvent(new Event('auth:required'));
  if (!r.ok) throw new Error(j.error || 'صار خطأ، جرّب مرة ثانية');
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
