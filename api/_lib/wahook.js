// Every WhatsApp message of the agency's number, straight from Zernio the moment it is written: theirs moves the clinic to "replied",
// ours (typed on the phone) keeps the talk whole. A number that is not one of our clinics is private: nothing is stored.
// The address of the webhook carries a long random key; only its fingerprint is kept here.
const crypto = require('crypto');
const course = require('./course');
const PRINT = '2382113544efa334d03e7996fd8991d61c92755b39e985eea31301014152471b', ACCOUNT = '6ad52b7e8d6a644fd7fc2209';
const ok = k => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(k || '')).digest(), Buffer.from(PRINT, 'hex'));
async function hook(b) {
  const m = b.message || {}, c = b.conversation || {}, acc = (b.account || {}).id || (b.account || {}).accountId || '';
  if (b.test || m.platform !== 'whatsapp' || acc !== ACCOUNT) return { matched: false };
  const them = m.direction === 'incoming' ? [m.sender?.phoneNumber, m.sender?.id, c.participantId] : [c.participantId, c.participantUsername];
  const whatsapp = them.map(x => String(x || '').replace(/\D/g, '')).find(x => x.length >= 8 && x.length <= 15); if (!whatsapp) return { matched: false };
  const at = Date.parse(m.sentAt) ? new Date(m.sentAt).toISOString() : '', text = String(m.text || '');
  const r = m.direction === 'incoming' ? await course.inbound({ whatsapp, text, at, channel: 'واتساب' }) : text ? await course.outbound({ whatsapp, text, at }) : { matched: false };
  return { matched: r.matched, old: !!r.old };
}
module.exports = { ok, hook };
