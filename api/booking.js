// Vercel Function: receives the booking form, saves it as a lead in the CRM, and emails it to the agency when an inbox is set.
// Env vars (Vercel → Project → Settings → Environment Variables):
//   BOOKING_TO_EMAIL   the agency inbox that receives requests (optional; without it the request is only saved in the CRM)
//   RESEND_API_KEY     optional. If set, mail is sent through Resend (from BOOKING_FROM_EMAIL).
//                      If not set, it is relayed through FormSubmit (first request sends an activation email to BOOKING_TO_EMAIL).
//   BOOKING_FROM_EMAIL optional, used with Resend (default: onboarding@resend.dev)

const { update, id } = require('./_lib/store');
const sources = require('./_lib/sources');

const FIELDS = [
  ['clinic', 'اسم العيادة / Clinic'],
  ['owner', 'صاحب العيادة / Owner'],
  ['city', 'المدينة / City'],
  ['phone', 'الجوال / Mobile'],
  ['page', 'صفحة العيادة / Page'],
  ['after_label', 'من يرد بعد الإغلاق / Who replies after hours'],
  ['service_label', 'الخدمة / Service'], // sent only by a page opened before the form changed
  ['time_label', 'وقت المكالمة / Best time'],
  ['lang', 'لغة الموقع / Site language'],
  ['came', 'من أين وصل / Came from'],
];

const clean = v => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 200);
const esc = v => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};
  if (body.website) return res.status(200).json({ ok: true }); // honeypot

  const data = Object.fromEntries(FIELDS.map(([k]) => [k, clean(body[k])]));
  const src = sources.of(body); data.came = src.line; // worked out here, never taken as typed
  const missing = ['clinic', 'owner', 'city', 'phone', 'time_label'].filter(k => !data[k]);
  if (missing.length) return res.status(400).json({ ok: false, missing });

  // 1) save as a lead in the CRM (stage: they reached out to us)
  let saved = false;
  try {
    const now = new Date().toISOString();
    await update('leads', rows => {
      rows.push({ id: id(), created: now, updated: now, business: data.clinic, owner: data.owner, phone: data.phone, city: data.city,
        source: src.source, from: src.from, fromVia: src.fromVia, fromFirst: src.fromFirst, fromSaid: src.fromSaid, stage: 'رد علينا', next: now.slice(0, 10), notes: ['طلب مكالمة: أين يضيع مرضاه', data.after_label && `من يرد بعد الإغلاق: ${data.after_label}`, data.service_label && `الخدمة: ${data.service_label}`,
          data.page && `الصفحة: ${data.page}`, `أفضل وقت: ${data.time_label}`, src.line].filter(Boolean).join(' · ') });
      return { rows, result: null };
    });
    saved = true;
  } catch (e) { console.error('crm save failed', e); }

  // 2) email, when an inbox is configured
  const to = process.env.BOOKING_TO_EMAIL;
  if (!to) return saved ? res.status(200).json({ ok: true }) : res.status(500).json({ ok: false });

  const subject = `طلب مكالمة تعارف جديد: ${data.clinic}`;
  const text = FIELDS.map(([k, label]) => `${label}: ${data[k] || '-'}`).join('\n');
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.8"><h2 style="color:#0B1A2A">${esc(subject)}</h2><table cellpadding="6">${FIELDS.map(([k, l]) => `<tr><td style="color:#4A5B6B">${esc(l)}</td><td><b>${esc(data[k] || '-')}</b></td></tr>`).join('')}</table></div>`;

  try {
    let r;
    if (process.env.RESEND_API_KEY) {
      r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `BasmaRise <${process.env.BOOKING_FROM_EMAIL || 'onboarding@resend.dev'}>`, to: [to], subject, text, html }),
      });
    } else {
      r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: 'https://basmarise.com/' },
        body: JSON.stringify({ _subject: subject, _template: 'table', _captcha: 'false', ...Object.fromEntries(FIELDS.map(([k, l]) => [l, data[k] || '-'])) }),
      });
    }
    if (!r.ok) { console.error('mail provider error', r.status, await r.text()); return res.status(saved ? 200 : 502).json({ ok: saved }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(saved ? 200 : 502).json({ ok: saved });
  }
};
