// Data layer. Each collection is one private JSON file in the Vercel Blob store (crm/<name>.json).
// Writes use the blob ETag (ifMatch) so two saves at the same moment can't silently overwrite each other.
// Auth: BLOB_STORE_ID + Vercel OIDC (new stores) or BLOB_READ_WRITE_TOKEN. Without either (local dev) it falls back to JSON files in CRM_LOCAL_DIR or /tmp/basmarise-crm.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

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
  if (sb() && !fromBlob) return { rows: await sbRead(c), etag: null };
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
async function sbRead(c) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await sbFetch(`${c}?select=data&order=created_at.asc`, { headers: { Range: `${from}-${from + 999}` } });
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
    const { rows, etag } = await read(c);
    const out = fn(rows);
    try { await write(c, out.rows, i < 3 ? etag : null); return out.result; }
    catch (e) {
      if (i === 3 || !/precondition|412|etag/i.test(String(e && (e.message || e)))) throw e;
      await new Promise(r => setTimeout(r, 150 * (i + 1)));
    }
  }
}

const id = () => crypto.randomBytes(8).toString('hex');
module.exports = { COLLECTIONS, read, update, id, migrateFromBlob, usingSupabase: () => !!sb() };
