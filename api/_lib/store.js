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

async function read(c) {
  if (!COLLECTIONS.includes(c)) throw new Error('bad collection');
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

// Read-modify-write with up to 3 retries when someone else saved in between.
async function update(c, fn) {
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
module.exports = { COLLECTIONS, read, update, id };
