# BasmaRise — basmarise.com

Static site (HTML/CSS/JS, no framework) + one Vercel Function for the booking form.

- `index.html` home · `booking.html` intro-call form · `thanks.html` confirmation
- `styles.css`, `main.js` (translations AR/EN, scroll scenes, form)
- `api/booking.js` emails each request. Set in Vercel → Settings → Environment Variables:
  - `BOOKING_TO_EMAIL` (required) agency inbox
  - `RESEND_API_KEY` (optional; without it requests are relayed via FormSubmit — confirm the activation email it sends on the first request)
- WhatsApp: fill `WHATSAPP_NUMBER` at the top of `main.js` (e.g. `9665XXXXXXXX`) and the floating button appears.
- Logo: `python3 tools/logo.py basmarise-logo.jpg` cuts the background and writes `img/logo.webp`, `img/favicon.png`, `img/apple-touch-icon.png`.
- Images still using temporary placeholders: `night, ads, content, chair, corridor, smile` (see `tools/placeholders.py`).
