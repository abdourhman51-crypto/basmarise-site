// Where a booking came from. One list for the site, the CRM and the short links (/ig /tt /yt ... in vercel.json).
const NAMES = { youtube: 'يوتيوب', instagram: 'إنستغرام', tiktok: 'تيك توك', facebook: 'فيسبوك', whatsapp: 'واتساب', telegram: 'تيليجرام', google: 'قوقل', friend: 'شخص يعرفنا', other: 'موقع آخر' };
const SITE = 'الموقع';
const key = v => (Object.hasOwn(NAMES, String(v ?? '')) ? String(v) : '');
const video = v => (/^[\w-]{1,40}$/.test(String(v ?? '')) ? String(v) : '');
// What is saved with the lead. The link they came by wins over what they say; what they say wins over nothing.
function of(b = {}) {
  const link = key(b.from), said = key(b.heard), from = link || said, first = key(b.first), via = link ? video(b.via) : '';
  return { source: from ? `${SITE} · ${NAMES[from]}` : SITE, from, fromVia: via, fromFirst: first && first !== from ? first : '', fromSaid: !link && !!said ? 'yes' : '',
    line: from ? [`وصل من ${NAMES[from]}`, via && `${/^\d+$/.test(via) ? 'الفيديو' : 'الرابط'} ${via}`, !link && 'هو اللي قال', first && first !== from && `أول مرة شافنا في ${NAMES[first]}`].filter(Boolean).join('، ') : '' };
}
const isBooking = l => String(l.source || '').split(' · ')[0] === SITE || !!l.from;
// One row per channel, the biggest first; bookings with no known channel are counted too, never hidden.
function tally(leads, C) {
  const rows = new Map(), vids = new Map(), mine = leads.filter(isBooking);
  for (const l of mine) {
    const k = key(l.from), r = rows.get(k) || { key: k, name: NAMES[k] || 'ما نعرفوش', n: 0, calls: 0, won: 0 };
    r.n++; if ([C.CALL, C.OFFER, C.WON].includes(l.stage)) r.calls++; if (l.stage === C.WON) r.won++; rows.set(k, r);
    if (k && l.fromVia) { const id = k + '/' + l.fromVia; vids.set(id, { name: NAMES[k], via: l.fromVia, n: (vids.get(id)?.n || 0) + 1 }); }
  }
  return { total: mine.length, rows: [...rows.values()].sort((a, b) => !a.key - !b.key || b.n - a.n), videos: [...vids.values()].sort((a, b) => b.n - a.n).slice(0, 10),
    last: mine.sort((a, b) => String(b.created).localeCompare(String(a.created))).slice(0, 8).map(l => ({ id: l.id, name: l.business, at: l.created, from: NAMES[key(l.from)] || '', said: !!l.fromSaid, via: l.fromVia || '' })) };
}
module.exports = { NAMES, SITE, of, tally, isBooking };
