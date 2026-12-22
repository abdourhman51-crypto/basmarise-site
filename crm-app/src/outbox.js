// Records leave the phone from here, one after the other, while the owner is already on the next clinic. Kept on the device
// until the server has them: a lost connection or a closed app loses nothing (the server counts the same record only once).
import { api } from './api.js';
import { ls } from './lib.js';

const KEY = 'crm.outbox', RETRY = [2e3, 5e3, 15e3, 30e3, 60e3];
let queue = ls.json(KEY, []), busy = false, tries = 0, timer = 0, hooks = {};
if (!Array.isArray(queue)) queue = [];
const subs = new Set();
const set = q => { queue = q; ls.set(KEY, q.length ? JSON.stringify(q) : ''); subs.forEach(f => f()); };

async function run() {
  if (busy || !queue.length) return;
  busy = true; clearTimeout(timer);
  while (queue.length) {
    const op = queue[0];
    try {
      const r = await api(op.op, { body: op.body, keepalive: true });
      tries = 0;
      set(queue.filter(x => x.key !== op.key));
      hooks.done?.(op, r);
    } catch (e) {
      if (e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status)) { // the server said no: trying again changes nothing
        set(queue.filter(x => x.key !== op.key));
        hooks.refused?.(op, e);
        continue;
      }
      timer = setTimeout(run, RETRY[Math.min(tries++, RETRY.length - 1)]); // no network, server down, or logged out: keep it
      break;
    }
  }
  busy = false;
}

export const outbox = {
  get: () => queue,
  subscribe: f => { subs.add(f); return () => subs.delete(f); },
  on: h => { hooks = h; },
  push: ops => { set([...queue, ...ops]); run(); },
  // true when it had not started leaving yet: then nothing has to be taken back on the server
  drop: key => {
    const i = queue.findIndex(x => x.key === key);
    if (i < 0 || (i === 0 && busy)) return false;
    set(queue.filter(x => x.key !== key));
    return true;
  },
  run: () => { tries = 0; run(); },
};
if (typeof window !== 'undefined') {
  window.addEventListener('online', outbox.run);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && outbox.run());
}
