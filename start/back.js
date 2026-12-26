// The way back to the page of all the doors (/start/). Shown in the owner's CRM, and elsewhere only on a device that has opened
// /start/: visitors of the site, clinics and the partner never see it.
(function () {
  var crm = /^\/crm(\/|$)/.test(location.pathname), app = crm || /^\/(clinic|jo)(\/|$)/.test(location.pathname), mine = crm;
  try { mine = mine || localStorage.getItem('br_hub') === '1'; } catch (e) { /* private window */ }
  if (!mine) return;
  var a = document.createElement('a');
  a.href = '/start/'; a.id = 'br-back'; a.dir = 'rtl';
  a.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>رجوع للمداخل';
  a.style.cssText = 'display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;font:700 15px Tajawal,"IBM Plex Sans Arabic",system-ui,sans-serif;text-decoration:none;' +
    (app ? 'background:#0B7A72;color:#fff' : 'position:fixed;left:16px;bottom:16px;z-index:60;border-radius:999px;background:#22D3C5;color:#0B1A2A;box-shadow:0 8px 24px rgba(0,0,0,.35)');
  document.body.insertBefore(a, document.body.firstChild);
})();
