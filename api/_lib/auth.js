// Single-owner login: password in CRM_PASSWORD, cookies signed with CRM_SECRET.
const crypto = require('crypto');
const DAY = 86400, DAYS = 180;
const sign = v => crypto.createHmac('sha256', process.env.CRM_SECRET || 'dev-secret').update(v).digest('base64url');
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function cookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find(s => s.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}
function isAuthed(req) {
  const [exp, sig] = cookie(req, 'br_crm').split('.');
  return !!exp && !!sig && Number(exp) > Date.now() / 1000 && safeEq(sig, sign(exp));
}
function login(req, res, password) {
  const want = process.env.CRM_PASSWORD || (process.env.VERCEL ? '' : 'dev');
  if (!want || !safeEq(password || '', want)) return false;
  setCookie(res);
  return true;
}
// Also called each time the app opens, so an owner who comes back never has to type the password again.
function setCookie(res) {
  const exp = String(Math.floor(Date.now() / 1000) + DAYS * DAY);
  const secure = process.env.VERCEL ? '; Secure' : '';
  res.setHeader('Set-Cookie', `br_crm=${exp}.${sign(exp)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * DAY}${secure}`);
}
// Machine access for n8n: header x-crm-key must equal CRM_API_KEY (at least 24 characters).
function isMachine(req) {
  const want = process.env.CRM_API_KEY || '';
  return want.length >= 24 && safeEq(req.headers['x-crm-key'] || '', want);
}
function logout(res) { res.setHeader('Set-Cookie', 'br_crm=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); }
module.exports = { isAuthed, isMachine, login, logout, setCookie };
