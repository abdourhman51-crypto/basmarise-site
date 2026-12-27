/* BasmaRise — no framework. */

// اكتب رقم الواتساب هنا بالصيغة الدولية بدون + أو أصفار (مثال: 2135XXXXXXXX). فارغ = الزر مخفي.
const WHATSAPP_NUMBER = '';

(() => {
  'use strict';
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- i18n ---------------- */
  const EN = {
    'meta.title': 'BasmaRise | From the first message to the chair, for dental clinics',
    'meta.title.booking': 'See where your patients get lost | BasmaRise',
    'meta.title.thanks': 'Request received | BasmaRise',
    'menu': 'Menu',
    'fo.n': 'Abdelmoez Laghouil',
    'fo.r': 'Founder, BasmaRise',
    'ft.c1': 'Agency',
    'ft.c2': 'Start',
    'ft.rights': 'All rights reserved.',
    'bk.clinic': 'Clinic name',
    'bk.owner': 'Owner’s name',
    'bk.city': 'City',
    'bk.phone': 'Mobile number',
    'bk.time': 'Best time for a call',
    'bk.choose': 'Choose',
    'bk.t1': 'Morning (9–12)',
    'bk.t2': 'Midday (12–3)',
    'bk.t3': 'Afternoon (3–6)',
    'bk.t4': 'Evening (6–9)',
    'bk.err': 'Please complete the highlighted fields.',
    'bk.fail': 'Something went wrong. Please try again in a moment.',
    'bk.sending': 'Sending…',
    'ph.clinic': 'e.g. Lumina Dental',
    'ph.owner': 'Your full name',
    'ph.city': 'Your clinic’s city',
    'th.h': 'Request received',
    'th.back': 'Back to home',
    'nav.problem': 'Where patients get lost',
    'nav.test': 'Test it tonight',
    'nav.handle': 'What we do',
    'nav.start': 'How we start',
    'nav.promise': 'What we promise',
    'nav.faq': 'Fair questions',
    'cta': 'See where your patients get lost',
    'cta.note': 'A short call. No charge, no commitment.',
    'hero.l1': 'How many patients wrote',
    'hero.l2': 'and never came?',
    'hero.sub': 'They asked about the price, or booked and forgot. We stay with the patient from the first message to the chair. Dental clinics only.',
    'hero.after': 'This chair was booked. Where’s the patient?',
    'pb.h': 'The patient didn’t say no<br>They got <span class="hl">lost</span> on the way',
    'pb.t1': '11:40 pm',
    'pb.h1': 'They asked. Nobody answered',
    'pb.p1': '“How much is whitening?” went to three clinics. Yours replied in the morning. Another one replied that night.',
    'pb.t2': 'After hearing the price',
    'pb.h2': 'All they got was a number',
    'pb.p2': 'A number with no explanation makes every clinic look the same. So they picked the cheapest, and nobody followed up.',
    'pb.t3': 'On the day',
    'pb.h3': 'Booked, never came',
    'pb.p3': 'They booked a week ago, then forgot or got scared. Nobody reminded them, and a full hour stayed empty.',
    'pb.close': 'Add more ads to a broken path and you pay more to lose more people. We fix the path first.',
    'ts.h': 'Don’t take our word<br><span class="hl">Test it</span> tonight',
    'ts.a': 'Send a message.',
    'ts.ap': 'After closing time, write to your clinic from another phone: “How much is whitening?”',
    'ts.b': 'Time it.',
    'ts.bp': 'How long before you got a reply?',
    'ts.c': 'Read it like a patient.',
    'ts.cp': 'Did you understand why it costs that? Did anyone offer you a time?',
    'ts.end': 'If you like what you see, you don’t need us. If you don’t, this is exactly what we do.',
    'hd.h': 'We fix the path<br>in this <span class="hl">order</span>',
    'f1.h': 'A reply while they’re<br><span class="hl">still interested</span>',
    'f1.p': 'We answer your clinic’s messages, after closing time too. We explain the price, then offer a time. Medical questions we don’t answer. We pass them to you.',
    'dm.h': 'Same question, <span class="hl">two replies</span>',
    'dm.q': 'Hi, how much is whitening?',
    'dm.b': '<i>your price</i>',
    'dm.bn': 'Just a number. They compare and leave.',
    'dm.g': 'Hello and welcome. Whitening is <i>your price</i>. We check your teeth first, because some may need treatment before whitening. We have Tuesday at 5 or Thursday at 7. Which suits you?',
    'dm.gn': 'A price, a reason and a time. All that’s left is to choose.',
    'dm.f': 'An example of how we work. We write your clinic’s replies with you, with your prices and your tone.',
    'f2.h': 'A booking they <span class="hl">don’t forget</span>',
    'f2.p': 'Send us your open slots and we offer them to the people asking. We remind the patient and confirm they’re coming. If they can’t, you know before the appointment, not after.',
    'f3.h': 'They know you <span class="hl">before they arrive</span>',
    'f3.p': 'A nervous patient picks the doctor they feel safe with. We write what you’ll say, you film it on your phone, we edit and publish.',
    'f4.h': '<span class="hl">Ads</span> come last',
    'f4.p': 'Once the replies are ready, we bring in the people who ask. The budget is paid from your card and you set the limit. We run it, watch it, and tell you where the money went in plain words.',
    'j.1': 'He put off the dentist for two years.',
    'j.2': 'Then he saw a doctor explaining things calmly.',
    'j.3': 'He asked at night, and someone answered.',
    'j.4': 'He understood the price and picked a time.',
    'j.5': 'And today he came.',
    'you.h': 'What work is left for you?<br><span class="accent-ink">Two things</span>',
    'you.a': 'Film.',
    'you.ap': 'We send you the script. You read it to your phone between patients.',
    'you.b': 'Send your slots.',
    'you.bp': 'The open ones you want filled, or your whole schedule.',
    'you.rest': 'Then treat your patients. That’s the part only you can do.',
    'st.h': 'You don’t treat before you examine<br><span class="hl">Neither do we</span>',
    'st.1h': 'We examine',
    'st.1p': 'We look at your clinic’s page the way a patient does. On a short call, we show you where they get lost.',
    'st.2h': 'We explain',
    'st.2p': 'You learn what we’d fix, what we need from you and what it costs. Then you decide in your own time. If you don’t need us, we’ll say so.',
    'st.3h': 'We get to work',
    'st.3p': 'Replies first, then content, then ads. And we track three numbers with you: how many messaged, how many booked, how many came.',
    'why.h': 'Dental patients<br>are <span class="hl">afraid</span> first',
    'why.p1': 'They ask about the price with another question in mind: will it hurt? They put it off for months, then one painful night makes them move.',
    'why.p2': 'Talk to them like you’re selling a meal or a pair of shoes and you lose them. That’s why we chose dental clinics, and only dental clinics.',
    'pr.h': 'We say it <span class="hl">before</span> we start',
    'pr.nh': 'We don’t promise',
    'pr.n1': 'A number of patients before we’ve seen your clinic.',
    'pr.n2': 'Full chairs in a week.',
    'pr.n3': 'Client results we don’t have. We’re a new agency.',
    'pr.yh': 'We do promise',
    'pr.y1': 'You’ll see for yourself where patients get lost, before any agreement.',
    'pr.y2': 'You’ll know the full price before you decide.',
    'pr.y3': 'We’ll tell you “you don’t need us” if that’s the truth.',
    'fo.q': 'In your place, I wouldn’t believe an agency that promises full chairs. I’d say: first show me where my patients get lost.',
    'faq.h': 'Questions<br><span class="hl">you should ask</span>',
    'q1': 'How much does it cost?',
    'a1': 'There are two separate amounts: our fee and the ad budget. They differ from clinic to clinic, so we don’t quote before seeing yours. You’ll know both in full before you decide.',
    'q2': 'Do you have results with other clinics?',
    'a2': 'We’re a new agency and we won’t give you numbers we don’t have. Instead, we show you real notes on your own clinic’s page, and you judge.',
    'q3': 'I tried an agency before and it didn’t work. What’s different?',
    'a3': 'An ad can bring people who ask, and then they get lost after asking. That’s where we start: the reply, then the booking, then the reminder. Ads come after.',
    'q4': 'My receptionist answers messages. Do I need you?',
    'a4': 'Maybe not. Try the test above after closing time. If a good reply comes on time, your receptionist is enough. If not, we cover when she’s busy or away.',
    'q5': 'What about my patients’ information?',
    'a5': 'We use it only to arrange their appointments with you, and never give it to another clinic. Medical questions go to you.',
    'q6': 'My clinic is in another country. Does it matter?',
    'a6': 'No. We work remotely and write in a tone close to your patients.',
    'fin.h': 'A patient writes tonight<br><span class="hl">Who will answer?</span>',
    'ft.line': 'From the first message to the chair. For dental clinics only.',
    'ft.pat': 'Not a clinic owner?',
    'ft.patl': 'Dental stories on YouTube',
    'ft.ig': 'Instagram',
    'bk.h': '<span class="hl">Where</span> do your patients get lost?',
    'bk.p': 'We look at your clinic’s page the way a patient does, then show you what we found on a short call. What we tell you is yours to keep, even if we never work together.',
    'bk.fh': 'Book the call',
    'bk.intro': 'No charge, no commitment. We’ll contact you at the time you choose.',
    'bk.page': 'Clinic’s Instagram or website (optional)',
    'bk.after': 'Who answers patients’ messages after closing time?',
    'bk.r1': 'I do',
    'bk.r2': 'The receptionist',
    'bk.r3': 'Nobody, it waits until morning',
    'bk.r4': 'I’m not sure',
    'bk.send': 'Book the call',
    'bk.note': 'We use your details to arrange the call, and note which channel you came from.',
    'bk.heard': 'How did you find us? (optional)',
    'bk.h1': 'YouTube', 'bk.h2': 'Instagram', 'bk.h3': 'TikTok', 'bk.h4': 'Google search', 'bk.h5': 'Someone I know', 'bk.h6': 'Somewhere else',
    'th.p': 'Thank you. We’ll contact you on your phone at the time you chose. Before that, we’ll look at your clinic’s page the way a patient does.',
    'th.h2': 'One thing before the call',
    'th.do': 'Tonight, after closing time, write to your clinic from another phone: “How much is whitening?” Time the reply. That’s where our talk begins.'
  };
  const AR_EXTRA = { 'bk.err': 'أكمل الحقول المحددة من فضلك.', 'bk.fail': 'حدث خطأ. حاول مرة أخرى بعد لحظة.', 'bk.sending': 'جاري الإرسال…', 'menu': 'القائمة' };

  const nodes = [...document.querySelectorAll('[data-i18n]')];
  nodes.forEach(n => { n.dataset.ar = n.innerHTML; });
  const phNodes = [...document.querySelectorAll('[data-i18n-ph]')];
  phNodes.forEach(n => { n.dataset.arPh = n.getAttribute('placeholder') || ''; });
  const titleAr = document.title;
  const pageKey = document.body.dataset.page || '';

  function t(key) {
    return doc.lang === 'en' ? (EN[key] || key) : (AR_EXTRA[key] || key);
  }

  function setLang(lang) {
    const en = lang === 'en';
    doc.lang = en ? 'en' : 'ar';
    doc.dir = en ? 'ltr' : 'rtl';
    nodes.forEach(n => { n.innerHTML = en ? (EN[n.dataset.i18n] ?? n.dataset.ar) : n.dataset.ar; });
    phNodes.forEach(n => n.setAttribute('placeholder', en ? (EN[n.dataset.i18nPh] || '') : n.dataset.arPh));
    document.title = en ? EN['meta.title' + (pageKey ? '.' + pageKey : '')] : titleAr;
    document.querySelectorAll('[data-lang-toggle]').forEach(b => { b.textContent = en ? 'عربي' : 'EN'; b.setAttribute('aria-label', en ? 'التبديل إلى العربية' : 'Switch to English'); });
    const burger = document.querySelector('.burger');
    if (burger) burger.setAttribute('aria-label', t('menu'));
    try { localStorage.setItem('br-lang', doc.lang); } catch (e) {}
    requestAnimationFrame(measure);
  }
  let saved = 'ar';
  try { saved = localStorage.getItem('br-lang') || 'ar'; } catch (e) {}
  setLang(saved);
  document.querySelectorAll('[data-lang-toggle]').forEach(b => b.addEventListener('click', () => setLang(doc.lang === 'en' ? 'ar' : 'en')));

  /* ---------------- year, WhatsApp ---------------- */
  document.querySelectorAll('[data-year]').forEach(n => { n.textContent = new Date().getFullYear(); });
  const wa = document.querySelector('[data-wa]');
  const waNum = String(WHATSAPP_NUMBER || '').replace(/\D/g, '');
  if (wa && waNum) { wa.href = 'https://wa.me/' + waNum; wa.target = '_blank'; wa.rel = 'noopener'; wa.hidden = false; }

  /* ---------------- menu ---------------- */
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');
  function toggleMenu(open) {
    doc.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
  }
  if (burger && menu) {
    burger.addEventListener('click', () => toggleMenu(!doc.classList.contains('menu-open')));
    menu.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });
  }

  /* ---------------- smooth scroll (wheel easing, native scroll kept so sticky works) ---------------- */
  let target = scrollY, current = scrollY, animating = false;
  const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
  const fine = matchMedia('(pointer: fine)').matches;
  function step() {
    current += (target - current) * 0.09;
    if (Math.abs(target - current) < 0.5) { current = target; animating = false; }
    scrollTo(0, current);
    if (animating) requestAnimationFrame(step);
  }
  function scrollToY(y) {
    target = Math.max(0, Math.min(maxScroll(), y));
    if (reduced) { scrollTo(0, target); return; }
    if (!animating) { current = scrollY; animating = true; requestAnimationFrame(step); }
  }
  if (!reduced && fine) {
    addEventListener('wheel', e => {
      if (e.ctrlKey || doc.classList.contains('menu-open')) return;
      if (e.target.closest && e.target.closest('select, textarea')) return;
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      if (!animating) target = scrollY;
      scrollToY(target + d);
    }, { passive: false });
    addEventListener('scroll', () => { if (!animating) { target = current = scrollY; } }, { passive: true });
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    const y = el.getBoundingClientRect().top + scrollY - 70;
    if (reduced || !fine) scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' }); else scrollToY(y);
  });

  /* ---------------- scroll-driven scenes ---------------- */
  const head = document.querySelector('.site-head');
  const hero = document.querySelector('[data-scene="hero"]');
  const journey = document.querySelector('[data-scene="journey"]');
  const jImg = journey && journey.querySelector('.cam img');
  const jSteps = journey ? [...journey.querySelectorAll('.j-step')] : [];
  const rise = document.querySelector('.rise');
  const parallax = fine ? [...document.querySelectorAll('.parallax')] : []; // phones: no per-frame parallax work
  let vh = innerHeight, vw = innerWidth;

  function measure() { vh = innerHeight; vw = document.documentElement.clientWidth; frame(); }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  function progress(el) {
    const r = el.getBoundingClientRect();
    const span = r.height - vh;
    return span > 0 ? clamp(-r.top / span) : clamp((vh - r.top) / (vh + r.height));
  }
  let lastStep = -1;
  function frame() {
    if (head) head.classList.toggle('scrolled', scrollY > 30);
    if (reduced) return;
    if (hero) hero.style.setProperty('--p', progress(hero).toFixed(4));
    if (journey && jImg) {
      const p = progress(journey);
      const w = jImg.offsetWidth || 1;
      const maxPct = Math.max(0, (w - vw) / w * 100);
      const x = (doc.dir === 'rtl' ? 1 : -1) * p * maxPct;
      journey.style.setProperty('--jp', p.toFixed(4));
      journey.style.setProperty('--jx', x.toFixed(3));
      const idx = Math.min(jSteps.length - 1, Math.floor(p * jSteps.length * 0.999));
      if (idx !== lastStep) { jSteps.forEach((s, i) => s.classList.toggle('on', i === idx)); lastStep = idx; }
    }
    if (rise) {
      const r = rise.getBoundingClientRect();
      rise.style.setProperty('--rp', clamp((vh * 0.85 - r.top) / (r.height + vh * 0.2)).toFixed(4));
    }
    for (const img of parallax) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) continue;
      const c = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.setProperty('--py', (c * -7).toFixed(2) + '%');
    }
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { frame(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', measure);
  measure();
  if (hero) requestAnimationFrame(() => hero.classList.add('loaded'));
  if (reduced && jSteps.length) jSteps.forEach(s => s.classList.add('on'));

  /* ---------------- reveals ---------------- */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    reveals.forEach(r => io.observe(r));
  } else reveals.forEach(r => r.classList.add('in'));

  /* ---------------- which channel brought them ----------------
     Kept on the visitor's own device (30 days) and sent only with a booking. No cookie, nothing is sent while they read. */
  const CH = { ig: 'instagram', instagram: 'instagram', tt: 'tiktok', tiktok: 'tiktok', yt: 'youtube', youtube: 'youtube', fb: 'facebook', facebook: 'facebook', wa: 'whatsapp', whatsapp: 'whatsapp', tg: 'telegram', telegram: 'telegram', google: 'google' };
  const HOSTS = [[/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, 'facebook'], [/(^|\.)(whatsapp\.com|wa\.me)$/, 'whatsapp'], [/(^|\.)(t\.me|telegram\.org)$/, 'telegram'], [/(^|\.)google\.[a-z.]+$/, 'google']];
  const APPS = [[/youtube/, 'youtube'], [/instagram/, 'instagram'], [/musically|trill|tiktok/, 'tiktok'], [/katana|orca|facebook/, 'facebook'], [/whatsapp/, 'whatsapp'], [/telegram/, 'telegram'], [/googlequicksearchbox/, 'google']];
  function cameFrom() {
    const q = new URLSearchParams(location.search), via = q.get('v') || q.get('utm_content') || '', named = CH[(q.get('s') || q.get('utm_source') || '').toLowerCase()];
    if (named) return [named, via];
    const ref = document.referrer; let u = null; try { u = new URL(ref); } catch (e) {}
    if (u && /(^|\.)basmarise\.com$/.test(u.hostname) || u && u.host === location.host) return null; // moving inside the site
    if (u && u.protocol === 'android-app:') { const a = APPS.find(([re]) => re.test(ref)); if (a) return [a[1], via]; }
    const h = u && HOSTS.find(([re]) => re.test(u.hostname)); if (h) return [h[1], via];
    if (q.has('ttclid')) return ['tiktok', via]; if (q.has('igsh') || q.has('igshid')) return ['instagram', via]; if (q.has('gclid')) return ['google', via];
    const ua = navigator.userAgent, app = /Instagram/.test(ua) ? 'instagram' : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok' : /FBAN|FBAV/.test(ua) ? 'facebook' : '';
    return app ? [app, via] : u && /^https?:$/.test(u.protocol) ? ['other', ''] : null;
  }
  const readFrom = () => { try { const f = JSON.parse(localStorage.getItem('br-from')); return f && Date.now() - f.at < 30 * 864e5 ? f : null; } catch (e) { return null; } };
  let came = readFrom();
  { const now = cameFrom();
    if (now) { came = { k: now[0], v: now[1], first: came ? came.first : now[0], at: Date.now() }; try { localStorage.setItem('br-from', JSON.stringify(came)); } catch (e) {} } // the last channel counts, the first is remembered
    // the address is cleaned, so a visitor who shares it does not pass their channel on
    const q = new URLSearchParams(location.search); if (q.has('s')) { q.delete('s'); q.delete('v'); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } }

  /* ---------------- booking form ---------------- */
  const form = document.getElementById('booking-form');
  if (form) {
    const errBox = form.querySelector('.form-error');
    const btn = form.querySelector('button[type="submit"]');
    // the country code of where the visitor is, from the clock of their device
    const ZONE = { Algiers: 213, Amman: 962, Riyadh: 966, Dubai: 971, Kuwait: 965, Qatar: 974, Bahrain: 973, Muscat: 968, Tunis: 216, Casablanca: 212, Tripoli: 218, Cairo: 20, Gaza: 970, Hebron: 970, Beirut: 961, Baghdad: 964, Paris: 33 };
    try { const c = ZONE[Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()]; if (c) form.elements.cc.value = '+' + c; } catch (e) {}
    if (!came) document.getElementById('heard-field')?.removeAttribute('hidden'); // asked only when we can't tell
    form.addEventListener('submit', async e => {
      e.preventDefault();
      errBox.textContent = '';
      let ok = true;
      form.querySelectorAll('[required]').forEach(f => {
        let valid = f.value.trim() !== '';
        if (f.name === 'phone') valid = /^\d{8,12}$/.test(f.value.replace(/[\s-]/g, '').replace(/^0+/, ''));
        f.closest('.field').classList.toggle('invalid', !valid);
        if (!valid) ok = false;
      });
      if (!ok) { errBox.textContent = t('bk.err'); form.querySelector('.invalid input, .invalid select')?.focus(); return; }
      const data = Object.fromEntries(new FormData(form));
      data.phone = (data.cc || '+213') + ' ' + data.phone.replace(/[\s-]/g, '').replace(/^0+/, '');
      data.lang = doc.lang;
      if (came) { data.from = came.k; data.via = came.v; data.first = came.first; delete data.heard; }
      ['after', 'time'].forEach(k => { const o = form.querySelector(`[name="${k}"] option:checked`); if (o) data[k + '_label'] = o.dataset.ar || o.textContent; });
      const label = btn.innerHTML; btn.disabled = true; btn.textContent = t('bk.sending');
      try {
        const res = await fetch('/api/booking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
        location.href = 'thanks.html';
      } catch (err) {
        errBox.textContent = t('bk.fail');
        btn.disabled = false; btn.innerHTML = label;
      }
    });
    form.addEventListener('input', e => { const f = e.target.closest('.field'); if (f) f.classList.remove('invalid'); });
  }
})();
