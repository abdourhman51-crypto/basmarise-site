// Data layer. Each collection is one private JSON file in the Vercel Blob store (crm/<name>.json).
// Writes use the blob ETag (ifMatch) so two saves at the same moment can't silently overwrite each other.
// Auth: BLOB_STORE_ID + Vercel OIDC (new stores) or BLOB_READ_WRITE_TOKEN. Without either (local dev) it falls back to JSON files in CRM_LOCAL_DIR or /tmp/basmarise-crm.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

// Who is asking. Leads, daily counters and settings carry `agent` when they belong to a partner. as(id, fn): inside fn every function
// below sees only that partner's rows; as('', fn): only the owner's. Outside as() (n8n, webhooks) leads are all reachable by id,
// and counters and settings are the owner's.
const { AsyncLocalStorage } = require('async_hooks');
const als = new AsyncLocalStorage(), as = (who, fn) => als.run({ who }, fn), scope = () => (als.getStore() || {}).who;
const SCOPED = ['leads', 'outreach', 'settings'];
const whoFor = c => !SCOPED.includes(c) ? undefined : scope() === undefined && c !== 'leads' ? '' : scope();
const own = (c, r) => { const w = whoFor(c); return w === undefined || (r.agent || '') === w; };
const ownQ = c => { const w = whoFor(c); return w === undefined ? '' : w ? `&data->>agent=eq.${encodeURIComponent(w)}` : '&data->>agent=is.null'; };
const stamp = (c, r) => { const w = whoFor(c); if (w) r.agent = w; else if (w === '') delete r.agent; return r; };

const COLLECTIONS = ['leads', 'clients', 'freelancers', 'tasks', 'payments', 'patients', 'outreach', 'settings'];
const useBlob = () => {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return true;
  if (process.env.VERCEL) throw new Error('CRM storage is not connected: create a private Blob store in Vercel and connect it to this project');
  return false;
};
const localDir = () => process.env.CRM_LOCAL_DIR || '/tmp/basmarise-crm';
const file = c => `crm/${c}.json`;

async function read(c, fromBlob) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (sb() && !fromBlob) return { rows: await sbRead(c, ownQ(c)), etag: null };
  const all = await readFile(c);
  return fromBlob ? all : { ...all, rows: all.rows.filter(r => own(c, r)) };
}
async function readFile(c) {
  if (!useBlob()) {
    try { return { rows: JSON.parse(fs.readFileSync(path.join(localDir(), c + '.json'), 'utf8')), etag: null }; }
    catch { return { rows: [], etag: null }; }
  }
  const { get } = require('@vercel/blob');
  const r = await get(file(c), { access: 'private', useCache: false });
  if (!r) return { rows: [], etag: null };
  const text = await new Response(r.stream).text();
  return { rows: text ? JSON.parse(text) : [], etag: r.blob.etag || null };
}

async function write(c, rows, etag) {
  if (!useBlob()) {
    fs.mkdirSync(localDir(), { recursive: true });
    fs.writeFileSync(path.join(localDir(), c + '.json'), JSON.stringify(rows, null, 1));
    return;
  }
  const { put } = require('@vercel/blob');
  await put(file(c), JSON.stringify(rows), {
    access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json',
    cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag } : {}),
  });
}

// ---- Supabase backend (used when SUPABASE_URL + SUPABASE_SERVICE_KEY are set) ----
// Each collection is a table (id text pk, data jsonb). update() diffs the array the caller returns
// and only upserts changed rows / deletes removed ones, so two saves on different records never clash.
// Also accepts the names the env was first saved under: URL (only a supabase.co address) and service_role.
const sbUrl = () => process.env.SUPABASE_URL || (/supabase\.co/.test(process.env.URL || '') ? process.env.URL : '');
const sbKey = () => process.env.SUPABASE_SERVICE_KEY || process.env.service_role || '';
const sb = () => !!(sbUrl() && sbKey());
async function sbFetch(pathq, opt = {}) {
  const key = sbKey();
  const r = await fetch(`${sbUrl().trim().replace(/\/(rest\/v1\/?)?$/, '')}/rest/v1/${pathq}`, {
    ...opt, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(opt.headers || {}) },
  });
  if (!r.ok) throw new Error(`supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r;
}
async function sbRead(c, filter = '') {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await sbFetch(`${c}?select=data&order=created_at.asc${filter}`, { headers: { Range: `${from}-${from + 999}` } });
    const page = await r.json();
    rows.push(...page.map(x => x.data));
    if (page.length < 1000) return rows;
  }
}
async function sbUpsert(c, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map(r => ({ id: String(r.id), data: r, updated_at: new Date().toISOString(),
      ...(r.created ? { created_at: r.created } : {}) }));
    await sbFetch(c, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(chunk) });
  }
}
async function sbDelete(c, ids) {
  for (let i = 0; i < ids.length; i += 100)
    await sbFetch(`${c}?id=in.(${ids.slice(i, i + 100).map(x => `"${String(x).replace(/"/g, '')}"`).join(',')})`, { method: 'DELETE' });
}
async function sbUpdate(c, fn) {
  const before = await sbRead(c);
  const snap = new Map(before.map(r => [String(r.id), JSON.stringify(r)]));
  const out = fn(before.map(r => ({ ...r })));
  const after = out.rows || [];
  const keep = new Set(after.map(r => String(r.id)));
  const changed = after.filter(r => r && r.id && snap.get(String(r.id)) !== JSON.stringify(r));
  const removed = [...snap.keys()].filter(k => !keep.has(k));
  if (changed.length) await sbUpsert(c, changed);
  if (removed.length) await sbDelete(c, removed);
  return out.result;
}
// ---- light paths: the outreach buttons and the WhatsApp watcher run hundreds of times a day, they must not read whole tables ----
// If the database ever refuses one of these lighter requests (a 4xx), the older whole-table way does the same job.
const orElse = (light, heavy) => light().catch(e => { if (!/^supabase 4\d\d/.test(String(e && e.message))) throw e; console.error('light path refused:', e.message); return heavy(); });
// Rows changed after `since` (ISO time). File stores just filter on `updated`.
async function readSince(c, since) {
  const all = async () => (await read(c)).rows.filter(r => String(r.updated || r.created || '') > since);
  return sb() ? orElse(() => sbRead(c, ownQ(c) + `&updated_at=gt.${encodeURIComponent(since)}`), all) : all();
}
// Only some text fields of every row (plus id), for lookups and duplicate checks.
async function readFields(c, fields, since = '') {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  const all = async () => (since ? await readSince(c, since) : (await read(c)).rows).map(r => Object.fromEntries(['id', ...fields].map(k => [k, r[k] || ''])));
  if (!sb()) return all();
  return orElse(async () => {
    const rows = [], select = ['id', ...fields.map(k => `${k}:data->>${k}`)].join(',');
    for (let from = 0; ; from += 1000) {
      const page = await (await sbFetch(`${c}?select=${encodeURIComponent(select)}&order=created_at.asc${ownQ(c)}${since ? '&updated_at=gt.' + encodeURIComponent(since) : ''}`, { headers: { Range: `${from}-${from + 999}` } })).json();
      rows.push(...page.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ?? '']))));
      if (page.length < 1000) return rows;
    }
  }, all);
}
async function readMany(c, ids) {
  const want = [...new Set(ids.map(String))];
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (!sb()) return (await read(c)).rows.filter(r => want.includes(String(r.id)));
  const rows = [];
  for (let i = 0; i < want.length; i += 50)
    rows.push(...(await (await sbFetch(`${c}?select=data&id=in.(${want.slice(i, i + 50).map(x => `"${encodeURIComponent(x.replace(/["\\]/g, ''))}"`).join(',')})`)).json()).map(x => x.data).filter(r => own(c, r)));
  return rows;
}
async function insert(c, rows) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (!rows.length) return;
  rows.forEach(r => stamp(c, r));
  if (sb()) return sbUpsert(c, rows);
  await update(c, all => ({ rows: [...all, ...rows], result: null }));
}
// Creates a row only if its id is not there yet (an existing one is never touched).
async function ensure(c, row) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  const now = new Date().toISOString();
  if (sb()) return void await sbFetch(c, { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify([{ id: String(row.id), data: row, created_at: row.created || now, updated_at: now }]) });
  await update(c, rows => ({ rows: rows.some(r => String(r.id) === String(row.id)) ? rows : [...rows, row], result: null }));
}
// Rows whose fields equal `eq`, and (optionally) whose `date` is between from and to. The database does the filtering.
async function readWhere(c, eq, { from, to } = {}) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (!sb()) return (await read(c)).rows.filter(r => Object.entries(eq).every(([k, v]) => String(r[k] ?? '') === String(v)) && (!from || r.date >= from) && (!to || r.date <= to));
  const q = Object.entries(eq).map(([k, v]) => `&data->>${k}=eq.${encodeURIComponent(v)}`).join('') + (from ? `&data->>date=gte.${from}` : '') + (to ? `&data->>date=lte.${to}` : '');
  return sbRead(c, q);
}
async function remove(c, rowId) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (SCOPED.includes(c) && scope() !== undefined && !(await readOne(c, rowId))) return; // somebody else's
  if (sb()) return sbDelete(c, [rowId]);
  await update(c, rows => ({ rows: rows.filter(x => x.id !== rowId), result: null }));
}
async function readOne(c, rowId) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (!sb()) return (await read(c)).rows.find(r => String(r.id) === String(rowId)) || null;
  const got = await (await sbFetch(`${c}?select=data&id=eq.${encodeURIComponent(rowId)}`)).json();
  return got[0] && own(c, got[0].data) ? got[0].data : null;
}
// Changes one row, by id. fn gets a copy and returns the new row (or null to leave it as it is). Returns the row, or null if the id is unknown.
// The write only goes through if nobody saved the row in between (updated_at unchanged); otherwise it reads again and retries.
async function updateOne(c, rowId, fn) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  const whole = () => update(c, rows => {
    const i = rows.findIndex(r => String(r.id) === String(rowId));
    if (i < 0 || !own(c, rows[i])) return { rows, result: null };
    rows[i] = fn({ ...rows[i] }) || rows[i];
    return { rows, result: rows[i] };
  });
  if (!sb()) return whole();
  return orElse(async () => {
    const where = `${c}?id=eq.${encodeURIComponent(rowId)}`;
    for (let i = 0; i < 5; i++) {
      const got = (await (await sbFetch(`${where}&select=data,updated_at`)).json())[0];
      if (!got || !own(c, got.data)) return null;
      const next = fn({ ...got.data });
      if (!next || JSON.stringify(next) === JSON.stringify(got.data)) return got.data;
      const same = got.updated_at ? `&updated_at=eq.${encodeURIComponent(got.updated_at)}` : '&updated_at=is.null';
      const r = await sbFetch(`${where}${same}&select=id`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ data: next, updated_at: new Date().toISOString() }) });
      if ((await r.json()).length) return next;
      await new Promise(ok => setTimeout(ok, 60 * (i + 1) + Math.random() * 80));
    }
    throw new Error('العيادة تتبدل في نفس الوقت، عاود جرب');
  }, whole);
}
// Adds numbers to one day of the outreach counters ({ count: 1, wa: 1 }); never below zero. Returns the day's row.
async function bumpDay(day, add) {
  const w = whoFor('outreach'), rowId = 'day-' + (w ? w + '-' : '') + day, fresh = now => stamp('outreach', { id: rowId, date: day, created: now });
  const plus = d => { for (const [k, v] of Object.entries(add)) if (v) d[k] = String(Math.max(0, (Number(d[k]) || 0) + v)); d.updated = new Date().toISOString(); return d; };
  const whole = () => update('outreach', rows => {
    let d = rows.find(x => x.date === day && own('outreach', x));
    if (!d) { d = fresh(new Date().toISOString()); rows.push(d); }
    return { rows, result: { ...plus(d) } };
  });
  if (!sb()) return whole();
  return orElse(async () => {
    const find = async () => (await (await sbFetch(`outreach?select=id&data->>date=eq.${encodeURIComponent(day)}${ownQ('outreach')}&order=created_at.asc&limit=1`)).json())[0];
    let row = await find();
    if (!row) {
      const now = new Date().toISOString();
      await sbFetch('outreach', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify([{ id: rowId, data: fresh(now), created_at: now, updated_at: now }]) });
      row = await find();
    }
    return updateOne('outreach', row.id, plus);
  }, whole);
}

// One-time copy of every collection from the old Blob files into Supabase (existing ids are overwritten, nothing deleted).
async function migrateFromBlob() {
  const counts = {};
  for (const c of COLLECTIONS) {
    let rows = [];
    try { rows = (await read(c, true)).rows; } catch (e) { counts[c] = 'error: ' + e.message; continue; }
    rows = rows.map(r => (r.id ? r : { ...r, id: id() }));
    if (rows.length) await sbUpsert(c, rows);
    counts[c] = rows.length;
  }
  return counts;
}

// Read-modify-write with up to 3 retries when someone else saved in between.
async function update(c, fn) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
  if (sb()) return sbUpdate(c, fn);
  // The blob read can return a stale ETag, so ifMatch may keep failing; the last try re-reads and writes without it.
  for (let i = 0; i < 4; i++) {
    const { rows, etag } = await readFile(c);
    const out = fn(rows);
    try { await write(c, out.rows, i < 3 ? etag : null); return out.result; }
    catch (e) {
      if (i === 3 || !/precondition|412|etag/i.test(String(e && (e.message || e)))) throw e;
      await new Promise(r => setTimeout(r, 150 * (i + 1)));
    }
  }
}

const id = () => crypto.randomBytes(8).toString('hex');
module.exports = { as, scope, COLLECTIONS, read, readSince, readFields, readMany, readOne, insert, remove, ensure, readWhere, update, updateOne, bumpDay, id, migrateFromBlob, usingSupabase: () => !!sb() };
