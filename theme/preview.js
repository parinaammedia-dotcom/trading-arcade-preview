/* Only for this GitHub preview: there is no WordPress here, so forms and login explain that instead of sending. */
(function () {
  var s = document.createElement('style');
  s.textContent = '.pv{position:fixed;left:50%;translate:-50% 0;white-space:nowrap;bottom:1rem;z-index:95;padding:.55rem .9rem;border-radius:99px;font-size:.78rem;font-weight:600;background:#ffffffee;border:1px solid #07090d;color:#07090d;box-shadow:0 12px 30px -16px #07324a}.pv b{background:#8ad8ff;padding:.1rem .5rem;border-radius:99px;margin-left:.35rem}body:has(.offer.on) .pv{bottom:5.2rem}@media(max-width:860px){body:has(.offer-lp) .pv{bottom:5.4rem}}.nav-open .pv{display:none}';
  document.head.appendChild(s);
  var real = window.fetch;
  window.fetch = function (u, o) {
    if (o && o.method === 'POST') return Promise.resolve(new Response(JSON.stringify({ ok: true, message: 'Preview only. Nothing was sent. On the WordPress website this enquiry is saved and emailed to you.', wa: '' }), { status: 200 }));
    return real.apply(this, arguments);
  };
  document.addEventListener('submit', function (e) { if (e.target.method === 'post') { e.preventDefault(); alert('Preview only. Student login works on the WordPress website.'); } });
})();
