// CRM API (one function). Owner-only except ?a=portal, which serves a clinic's read-only view by its secret token.
//   GET  ?a=me | ?a=list&c=<collection> | ?a=portal&t=<token>
//   POST ?a=login {password} | ?a=logout | ?a=save&c=<collection> {row} | ?a=del&c=<collection> {id}
const crypto = require('crypto');
const { read, update, id } = require('./_lib/store');
const auth = require('./_lib/auth');

const FIELDS = {
  leads: ['business', 'owner', 'phone', 'city', 'source', 'stage', 'notes', 'next'],
  clients: ['business', 'owner', 'phone', 'fee', 'start', 'payday', 'freelancer', 'status', 'notes'],
  freelancers: ['name', 'service', 'phone', 'cost'],
  tasks: ['title', 'client', 'owner', 'due', 'status'],
  payments: ['client', 'month', 'paid'],
  patients: ['client', 'name', 'phone', 'service', 'source', 'stage', 'appt', 'notes'],
  outreach: ['date', 'count'],
};
const clean = v => typeof v === 'boolean' ? v : String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, 2000);

function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return b || {};
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const a = req.query.a, c = req.query.c;
  try {
    if (a === 'portal') {
      const t = String(req.query.t || '');
      if (t.length < 20) return res.status(404).json({ ok: false });
      const client = (await read('clients')).rows.find(x => x.token && x.token === t);
      if (!client) return res.status(404).json({ ok: false });
      const patients = (await read('patients')).rows.filter(p => p.client === client.id)
        .map(({ name, phone, service, source, stage, appt, created }) => ({ name, phone: phone ? '•••• ' + String(phone).slice(-3) : '', service, source, stage, appt, created }));
      return res.json({ ok: true, clinic: client.business, patients });
    }
    if (a === 'login' && req.method === 'POST') {
      return auth.login(req, res, body(req).password) ? res.json({ ok: true }) : res.status(401).json({ ok: false });
    }
    if (a === 'logout') { auth.logout(res); return res.json({ ok: true }); }
    if (!auth.isAuthed(req)) return res.status(401).json({ ok: false, auth: false });
    if (a === 'me') return res.json({ ok: true, store: process.env.BLOB_READ_WRITE_TOKEN ? 'blob' : process.env.VERCEL ? 'none' : 'local' });
    if (!FIELDS[c]) return res.status(400).json({ ok: false });

    if (a === 'list') return res.json({ ok: true, rows: (await read(c)).rows });
    if (req.method !== 'POST') return res.status(405).json({ ok: false });

    if (a === 'save') {
      const inRow = body(req).row || {};
      const row = await update(c, rows => {
        const now = new Date().toISOString();
        let r = inRow.id && rows.find(x => x.id === inRow.id);
        if (!r) { r = { id: id(), created: now }; if (c === 'clients') r.token = crypto.randomBytes(18).toString('base64url'); rows.push(r); }
        for (const k of FIELDS[c]) if (k in inRow) r[k] = clean(inRow[k]);
        r.updated = now;
        return { rows, result: r };
      });
      return res.json({ ok: true, row });
    }
    if (a === 'del') {
      const del = String(body(req).id || '');
      await update(c, rows => ({ rows: rows.filter(x => x.id !== del), result: null }));
      return res.json({ ok: true });
    }
    return res.status(400).json({ ok: false });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ ok: false, error: /storage is not connected/.test(e.message) ? 'مخزن البيانات مو مربوط للحين' : 'خطأ في السيرفر' });
  }
};
