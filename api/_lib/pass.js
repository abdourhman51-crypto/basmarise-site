// Names and passwords of the people we give a login to (clinic staff, partners). Only salted scrypt hashes are kept.
const crypto = require('crypto');
const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => new Promise((ok, no) => crypto.scrypt(String(pw), salt, 32, (e, k) => e ? no(e) : ok(salt + ':' + k.toString('hex'))));
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const check = async (pw, saved) => same(await hash(pw, String(saved || 'x:').split(':')[0]), saved || '');
const secret = () => { if (process.env.CRM_SECRET) return process.env.CRM_SECRET; if (process.env.VERCEL) throw new Error('CRM_SECRET is missing'); return 'dev-secret'; };
const easyPass = () => Array.from(crypto.randomBytes(10), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const loginOf = v => String(v ?? '').trim().toLowerCase();
const goodLogin = v => /^[a-z0-9._-]{4,40}$/.test(v);
const signer = what => v => crypto.createHmac('sha256', secret()).update(what + '|' + v).digest('base64url');
const cookieOf = (req, name) => { const m = (req.headers.cookie || '').split(/;\s*/).find(s => s.startsWith(name + '=')); return m ? m.slice(name.length + 1) : ''; };
module.exports = { hash, same, check, easyPass, loginOf, goodLogin, signer, cookieOf };
