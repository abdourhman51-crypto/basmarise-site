// The free gift: their own ad, drawn the way a patient sees it, with one thing marked. Drawn on the phone: no cost, no server.
import { useEffect, useState } from 'react';
import { ChevronDown, Copy, Download, ExternalLink, Gift as GiftIcon, Share2 } from 'lucide-react';
import { giftOf, isDZ, isJO, toJO, isPhone } from './lib.js';
import { pictureOf } from './coach.js';
import { Button, useToast } from './ui.jsx';

const W = 1080, PAD = 64, FONT = '"Tajawal", "Segoe UI", system-ui, sans-serif';
// Words into lines, each with the letters it covers, so that a line can be marked.
function wrap(c, text, max, from = 0) {
  const out = []; let line = '', start = from, at = from;
  for (const w of text.split(' ')) {
    const next = line ? line + ' ' + w : w;
    if (line && c.measureText(next).width > max) { out.push({ t: line, a: start, b: at - 1 }); line = w; start = at; } else line = next;
    at += w.length + 1;
  }
  if (line) out.push({ t: line, a: start, b: at - 1 });
  return out;
}
const box = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };

export async function drawGift(lead) {
  const g = giftOf(lead); if (!g) return null;
  const dz = isDZ(lead);
  try { await Promise.all([400, 700, 800].map(w => document.fonts.load(`${w} 40px Tajawal`, 'سلام'))); } catch { /* the phone's own font */ }
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W;
  const right = W - PAD, inner = W - PAD * 2 - 80;
  const font = (w, s) => { c.font = `${w} ${s}px ${FONT}`; };
  const rtl = (g.ad.match(/[\u0621-\u064A]/g) || []).length >= (g.ad.match(/[a-zà-ÿ]/gi) || []).length;
  // what shows before "See more" stops at a word; the rest is behind it
  const long = g.ad.length > g.seen + 25, cut = long ? g.ad.lastIndexOf(' ', g.seen) : g.ad.length;
  font(400, 38);
  const top = wrap(c, g.ad.slice(0, cut), inner);
  let rest = [];
  if (long && g.key === 'hidden') { // the lines up to the offer, not a wall of text
    const l = wrap(c, g.ad.slice(cut + 1), inner, cut + 1), k = l.findIndex(x => x.b >= g.mark[0]);
    rest = l.slice(Math.max(0, k - 3), k + 2);
  }
  font(800, 64); const title = wrap(c, g.title, W - PAD * 2);
  font(700, 44); const fact = wrap(c, g.fact, W - PAD * 2 - 80);
  font(400, 36); const check = wrap(c, g.check, W - PAD * 2);
  const LH = 58, adH = 150 + top.length * LH + (long ? 64 : 0) + (rest.length ? rest.length * LH + 40 : 0) + 34;
  const hTitle = title.length * 80, hFact = fact.length * 62 + 60, hBadge = g.badge ? 150 : 0;
  cv.height = 130 + hTitle + 30 + adH + 40 + hBadge + hFact + 40 + check.length * 50 + 110;

  c.fillStyle = '#F5F8F8'; c.fillRect(0, 0, W, cv.height); c.fillStyle = '#0B7A72'; c.fillRect(0, 0, W, 14);
  c.textBaseline = 'middle';
  const put = (t, x, y, color, dir = 'rtl', align = 'right') => { c.direction = dir; c.textAlign = align; c.fillStyle = color; c.fillText(t, x, y); };
  let y = 74; font(700, 34); put(dz ? 'إعلانكم كيما يشوفو المريض' : isJO(lead) ? toJO('إعلانكم مثل ما يشوفه المريض') : 'إعلانكم مثل ما يشوفه المريض', right, y, '#0B7A72'); y += 76;
  font(800, 64); for (const l of title) { put(l.t, right, y, '#0B1A2A'); y += 80; }
  // the ad
  box(c, PAD, y, W - PAD * 2, adH, 32, '#FFFFFF'); c.strokeStyle = '#D5DEE0'; c.lineWidth = 2; c.stroke();
  const ax = rtl ? right - 40 : PAD + 40, dir = rtl ? 'rtl' : 'ltr', al = rtl ? 'right' : 'left', name = String(lead.business || '');
  c.beginPath(); c.arc(rtl ? right - 80 : PAD + 80, y + 78, 38, 0, 7); c.fillStyle = '#D5DEE0'; c.fill();
  font(700, 38); let nm = name; while (nm.length > 4 && c.measureText(nm + '…').width > inner - 110) nm = nm.slice(0, -1);
  put(nm === name ? nm : nm.trim() + '…', rtl ? ax - 100 : ax + 100, y + 62, '#0B1A2A', dir, al);
  font(400, 28); put(rtl ? 'إعلان مموّل' : 'Sponsorisé', rtl ? ax - 100 : ax + 100, y + 102, '#4A5B6B', dir, al);
  let ty = y + 176; font(400, 38);
  const line = (l, color) => {
    if (g.mark && l.a < g.mark[1] && l.b > g.mark[0]) { const w = c.measureText(l.t).width + 28; box(c, rtl ? ax - w + 14 : ax - 14, ty - 29, w, 56, 10, '#FFE27A'); }
    put(l.t, ax, ty, color, dir, al); ty += LH;
  };
  top.forEach(l => line(l, '#0B1A2A'));
  if (long) { font(700, 36); put(rtl ? '… عرض المزيد' : '… Voir plus', ax, ty, '#2F80D8', dir, al); ty += 64; }
  if (rest.length) {
    c.setLineDash([14, 12]); c.beginPath(); c.moveTo(PAD + 40, ty - 22); c.lineTo(right - 40, ty - 22); c.strokeStyle = '#B42318'; c.lineWidth = 4; c.stroke(); c.setLineDash([]);
    ty += 30; font(400, 38); rest.forEach(l => line(l, '#6B7A88'));
  }
  y += adH + 40;
  if (g.badge) { box(c, PAD, y, W - PAD * 2, 120, 24, '#FFF6D6'); font(800, 58); put(g.badge.split(' ').slice(0, 2).join(' '), PAD + 40, y + 63, '#8A5A00', 'ltr', 'left'); font(700, 38); put(dz ? `هاذي في قوقل: ${g.badge.split(' ')[2]} مراجعة` : `${isJO(lead) ? 'هاي على جوجل' : 'هذي بقوقل'}: ${g.badge.split(' ')[2]} مراجعة`, right - 40, y + 63, '#0B1A2A'); y += 150; }
  box(c, PAD, y, W - PAD * 2, hFact, 24, '#0B1A2A'); let fy = y + 62; font(700, 44); for (const l of fact) { put(l.t, right - 40, fy, '#FFFFFF'); fy += 62; }
  y += hFact + 44; font(400, 36); for (const l of check) { put(l.t, right, y, '#4A5B6B'); y += 50; }
  font(700, 32); put('بسمة رايز', right, cv.height - 48, '#0B7A72');
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}

// The patient's way in three steps, the last one in red: for a problem that is not in the ad's words.
async function drawPath(lead, pic) {
  try { await Promise.all([400, 700, 800].map(w => document.fonts.load(`${w} 40px Tajawal`, 'سلام'))); } catch { /* the phone's own font */ }
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W;
  const right = W - PAD, font = (w, s) => { c.font = `${w} ${s}px ${FONT}`; };
  font(700, 44); const fact = wrap(c, pic.fact, W - PAD * 2 - 80);
  font(400, 36); const check = wrap(c, pic.check, W - PAD * 2);
  const hFact = fact.length * 62 + 60; cv.height = 270 + pic.steps.length * 170 + hFact + 44 + check.length * 50 + 100;
  c.fillStyle = '#F5F8F8'; c.fillRect(0, 0, W, cv.height); c.fillStyle = '#0B7A72'; c.fillRect(0, 0, W, 14); c.textBaseline = 'middle';
  const put = (t, x, y, color, align = 'right') => { c.direction = 'rtl'; c.textAlign = align; c.fillStyle = color; c.fillText(t, x, y); };
  font(700, 34); let nm = String(lead.business || ''); while (nm.length > 4 && c.measureText(nm).width > W - PAD * 2) nm = nm.slice(0, -1);
  put(nm, right, 74, '#0B7A72'); font(800, 64); put(pic.title, right, 150, '#0B1A2A');
  let y = 220;
  pic.steps.forEach((t, i) => {
    const last = i === pic.steps.length - 1;
    box(c, PAD, y, W - PAD * 2, 120, 28, last ? '#FDECEA' : '#FFFFFF'); c.strokeStyle = last ? '#B42318' : '#D5DEE0'; c.lineWidth = last ? 5 : 2; c.stroke();
    c.beginPath(); c.arc(right - 70, y + 60, 32, 0, 7); c.fillStyle = last ? '#B42318' : '#0B7A72'; c.fill();
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); const cx = right - 70, cy = y + 60;
    if (last) { c.moveTo(cx - 11, cy - 11); c.lineTo(cx + 11, cy + 11); c.moveTo(cx + 11, cy - 11); c.lineTo(cx - 11, cy + 11); } else { c.moveTo(cx - 13, cy + 1); c.lineTo(cx - 3, cy + 11); c.lineTo(cx + 14, cy - 10); } c.stroke();
    font(last ? 800 : 700, 46); put(t, right - 130, y + 64, last ? '#B42318' : '#0B1A2A');
    if (!last) { c.strokeStyle = '#8FA1AC'; c.lineWidth = 5; c.beginPath(); c.moveTo(W / 2, y + 128); c.lineTo(W / 2, y + 160); c.moveTo(W / 2 - 12, y + 148); c.lineTo(W / 2, y + 160); c.lineTo(W / 2 + 12, y + 148); c.stroke(); }
    y += 170;
  });
  box(c, PAD, y, W - PAD * 2, hFact, 24, '#0B1A2A'); let fy = y + 62; font(700, 44); for (const l of fact) { put(l.t, right - 40, fy, '#FFFFFF'); fy += 62; }
  y += hFact + 44; font(400, 36); for (const l of check) { put(l.t, right, y, '#4A5B6B'); y += 50; }
  font(700, 32); put('بسمة رايز', right, cv.height - 48, '#0B7A72');
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}

export default function Gift({ lead, start }) {
  const toast = useToast(), g = pictureOf(lead), [on, setOn] = useState(!!start), [img, setImg] = useState(null), [bad, setBad] = useState(false);
  const { id, adText, rating, reviews, business, market, lang, siteCheck, adCta } = lead;
  useEffect(() => {
    if (!on || !g) return undefined;
    let url = '', live = true; setImg(null); setBad(false);
    (g.steps ? drawPath(lead, g) : drawGift(lead)).then(blob => { if (!live) return; if (!blob) return setBad(true); url = URL.createObjectURL(blob); setImg({ url, file: new File([blob], `basmarise-${id}.png`, { type: 'image/png' }) }); }).catch(() => live && setBad(true));
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [on, id, adText, rating, reviews, business, market, lang, siteCheck, adCta]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null;
  const canShare = isPhone() && img && navigator.canShare && navigator.canShare({ files: [img.file] });
  const share = () => navigator.share({ files: [img.file] }).catch(e => { if (e.name !== 'AbortError') toast('ما قدرناش نشاركو الصورة، حملها', 'error'); });
  const copy = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': img.file })]); toast('نسخنا الصورة، الصقها في المحادثة'); } catch { toast('ما قدرناش ننسخوها، حملها', 'error'); } };
  return (
    <div data-testid="gift" className="rounded-2xl border border-brand/20 bg-white">
      <button type="button" onClick={() => setOn(o => !o)} aria-expanded={on} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start">
        <GiftIcon className="size-5 shrink-0 text-brand" /><span className="min-w-0 flex-1"><b className="block">صورة واجدة للإرسال</b><span className="block text-sm text-muted">{g.title}</span></span><ChevronDown className={`size-5 shrink-0 text-muted transition ${on ? 'rotate-180' : ''}`} />
      </button>
      {on && (
        <div className="flex flex-col gap-3 px-4 pb-4">
          {bad ? <p className="text-sm text-red-700">ما قدرناش نرسمو الصورة في هاذ التيليفون</p>
            : img ? <img src={img.url} alt={g.fact} className="mx-auto w-full max-w-sm rounded-xl border border-navy/10" /> : <div className="mx-auto h-72 w-full max-w-sm animate-pulse rounded-xl bg-sand" />}
          {img && (
            <div className="flex flex-wrap gap-2">
              {canShare && <Button onClick={share}><Share2 className="size-5" />شارك الصورة</Button>}
              {!isPhone() && <Button onClick={copy}><Copy className="size-5" />انسخ الصورة</Button>}
              <a href={img.url} download={img.file.name} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-navy/10 px-4 font-bold"><Download className="size-5" />حمل الصورة</a>
            </div>
          )}
                    <div className="flex flex-wrap gap-x-4 text-sm font-bold text-brand">
            {g.links.map(x => <a key={x.label} href={x.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 underline"><ExternalLink className="size-4" />{x.label}</a>)}
          </div>
        </div>
      )}
    </div>
  );
}
