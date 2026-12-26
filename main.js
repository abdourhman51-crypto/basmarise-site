/* BasmaRise — no framework. */

// اكتب رقم الواتساب هنا بالصيغة الدولية بدون + أو أصفار (مثال: 2135XXXXXXXX). فارغ = الزر مخفي.
const WHATSAPP_NUMBER = '';

(() => {
  'use strict';
  const doc = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- i18n ---------------- */
  const EN = {
    'meta.title': 'BasmaRise | A fully booked clinic',
    'meta.title.booking': 'Book an intro call | BasmaRise',
    'meta.title.thanks': 'Request received | BasmaRise',
    'menu': 'Menu',
    'nav.problem': 'Where patients get lost',
    'nav.handle': 'What we take off your plate',
    'nav.you': 'What’s left for you',
    'nav.start': 'How we start',
    'nav.why': 'Why only dental',
    'nav.faq': 'FAQ',
    'cta': 'Book an intro call',
    'hero.l1': 'Your clinic’s chairs',
    'hero.l2': 'booked',
    'hero.sub': 'We bring dental clinics patients who book and actually show up. We run everything. You just hand us the empty slots.',
    'hero.after': 'From the first message to the patient in the chair',
    'pb.h': 'The patient is out there<br>They just get <span class="hl">lost</span> between the ad and the chair',
    'pb.t1': '11:40 pm',
    'pb.h1': 'A message nobody answered',
    'pb.p1': '“How much is whitening?” The reply came next morning. By then they’d booked somewhere else.',
    'pb.t2': 'After hearing the price',
    'pb.h2': 'Asked then vanished',
    'pb.p2': 'They got a number, but never why it’s worth it. Nobody followed up.',
    'pb.t3': 'On the day',
    'pb.h3': 'Booked but never came',
    'pb.p3': 'An empty chair and a waiting doctor. Nobody reminded them or confirmed.',
    'pb.close': 'Every one of them was a patient. What’s missing isn’t more ads. It’s someone who holds on to the patient from the first message until they walk in.',
    'hd.h': 'You’re a <span class="hl">doctor</span> not a marketer<br>We take <span class="hl">four things</span> off your plate',
    'f1.h': '<span class="hl">Ads</span> without opening a single platform',
    'f1.p': 'The budget is linked to your card and charged automatically. No accounts to log into, no dashboards to learn, nothing to tweak. We run it and watch it every day.',
    'f2.h': '<span class="hl">Content</span> written for you word for word',
    'f2.p': 'We write exactly what you’ll say. You film and talk; we edit and publish.',
    'f3.h': 'Every message answered<br>Every answer with a <span class="hl">purpose</span>',
    'f3.p': 'We reply to every inquiry, day and night. We handle the price question, reassure, convince people to book, and remind them until they walk in.',
    'f4.h': 'You give us the open slots<br>We <span class="hl">fill them</span>',
    'f4.p': 'Send us the slots you want filled, or your whole schedule and we’ll fill the rest.',
    'j.1': 'An ad that reaches the right person.',
    'j.2': 'A message, answered on time.',
    'j.3': 'A question about price, and an answer that reassures.',
    'j.4': 'A booking. And a reminder before it.',
    'j.5': 'And the patient in the chair.',
    'you.h': 'What’s left for you?<br><span class="accent-ink">Two things</span>',
    'you.a': 'Film.',
    'you.ap': 'We send you the script. Record it on your phone and talk. That’s it.',
    'you.b': 'Share your slots.',
    'you.bp': 'The open ones you want filled, or your whole schedule.',
    'you.rest': 'We handle the rest.',
    'st.h': 'From an intro call<br>to your <span class="hl">first booking</span>',
    'st.1h': 'Intro call',
    'st.1p': 'We get to know your clinic, your services, and the slots you want filled.',
    'st.2h': 'We set everything up',
    'st.2p': 'We write the content, prepare the ads and link the budget to your card. You just film.',
    'st.3h': 'First booking',
    'st.3p': 'Messages start coming in. We reply, convince and book, and the appointments land in your schedule.',
    'why.h': 'We don’t work with everyone<br>Only <span class="hl">dental</span> clinics',
    'why.p1': 'Because dental patients ask questions we know well: How much? Does it hurt? How many sessions? Why you and not the clinic next door?',
    'why.p2': 'We know what reassures them and what makes them put it off. And we know an empty chair is an hour that never comes back.',
    'fo.q': 'I know the systems, the tools and the path that grow a clinic’s bookings and revenue. But I won’t talk to you about them. I’ll talk about what they mean for your clinic: fewer empty chairs, more patients walking in.',
    'fo.n': 'Abdelmoez Laghouil',
    'fo.r': 'Founder, BasmaRise',
    'faq.h': 'Questions<br><span class="hl">we hear a lot</span>',
    'q1': 'Do I need to log into any ad accounts?',
    'a1': 'No. The budget is linked to your card and charged automatically. Running and monitoring it is all on us.',
    'q2': 'What exactly do you need from me?',
    'a2': 'Film the scripts we write for you, and share your open slots or your schedule. That’s it.',
    'q3': 'Who replies to patients?',
    'a3': 'We do. We answer every message and follow up until the person books and shows up, in a tone that fits your clinic.',
    'q4': 'Can you work with my clinic wherever it is?',
    'a4': 'Everything runs remotely, so location isn’t a barrier. Book a call and we’ll see what fits your clinic.',
    'q5': 'How much does it cost?',
    'a5': 'It depends on your clinic and the slots you want filled. We’ll walk you through it on the intro call, with no commitment.',
    'fin.h': 'Today’s empty chair<br><span class="hl">booked</span> by next week',
    'ft.line': 'Patients who book and show up, for dental clinics.',
    'ft.c1': 'Agency',
    'ft.c2': 'Start',
    'ft.c3': 'Contact',
    'ft.talk': 'Tell us about your clinic',
    'ft.rights': 'All rights reserved.',
    'bk.h': 'Let’s <span class="hl">fill</span> your empty chairs',
    'bk.p': 'A short call to understand your clinic and the slots you want filled. No commitment.',
    'bk.fh': 'Book an intro call',
    'bk.intro': 'Fill this in and we’ll get back to you to set the call time.',
    'bk.clinic': 'Clinic name',
    'bk.owner': 'Owner’s name',
    'bk.city': 'City',
    'bk.phone': 'Mobile number',
    'bk.service': 'Service you want more patients for',
    'bk.time': 'Best time for a call',
    'bk.choose': 'Choose',
    'bk.s1': 'Orthodontics',
    'bk.s2': 'Teeth whitening',
    'bk.s3': 'Dental implants',
    'bk.s4': 'Veneers &amp; smile makeover',
    'bk.s7': 'Other',
    'bk.t1': 'Morning (9–12)',
    'bk.t2': 'Midday (12–3)',
    'bk.t3': 'Afternoon (3–6)',
    'bk.t4': 'Evening (6–9)',
    'bk.send': 'Send request',
    'bk.note': 'We only use your details to arrange the call.',
    'bk.err': 'Please complete the highlighted fields.',
    'bk.fail': 'Something went wrong. Please try again in a moment.',
    'bk.sending': 'Sending…',
    'ph.clinic': 'e.g. Lumina Dental',
    'ph.owner': 'Your full name',
    'ph.city': 'Your clinic’s city',
    'th.h': 'Request received',
    'th.p': 'Thank you. We’ll reach out on your mobile at the time you chose to set up the intro call.',
    'th.back': 'Back to home'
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

  /* ---------------- booking form ---------------- */
  const form = document.getElementById('booking-form');
  if (form) {
    const errBox = form.querySelector('.form-error');
    const btn = form.querySelector('button[type="submit"]');
    // the country code of where the visitor is, from the clock of their device
    const ZONE = { Algiers: 213, Amman: 962, Riyadh: 966, Dubai: 971, Kuwait: 965, Qatar: 974, Bahrain: 973, Muscat: 968, Tunis: 216, Casablanca: 212, Tripoli: 218, Cairo: 20, Gaza: 970, Hebron: 970, Beirut: 961, Baghdad: 964, Paris: 33 };
    try { const c = ZONE[Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()]; if (c) form.elements.cc.value = '+' + c; } catch (e) {}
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
      ['service', 'time'].forEach(k => { const o = form.querySelector(`[name="${k}"] option:checked`); if (o) data[k + '_label'] = o.dataset.ar || o.textContent; });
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
