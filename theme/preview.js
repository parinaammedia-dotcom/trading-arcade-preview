/* Only for this GitHub preview: there is no WordPress here, so forms and login explain that instead of sending. */
(function () {
  var s = document.createElement('style');
  s.textContent = '.pv{position:fixed;left:1rem;bottom:1rem;z-index:95;font:600 .85rem/1.3 "Hanken Grotesk",system-ui,sans-serif;color:#000}.pv summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:.6rem;padding:.4rem .4rem .4rem .85rem;border-radius:8px;background:#fff;border:1px solid #000;box-shadow:0 10px 26px -14px #000}.pv summary::-webkit-details-marker{display:none}.pv b{background:#1d45c9;color:#fff;padding:.3rem .65rem;border-radius:5px;font-weight:600}.pv div{position:absolute;left:0;bottom:calc(100% + .4rem);display:grid;min-width:210px;padding:.35rem;border-radius:8px;background:#fff;border:1px solid #000}.pv a{padding:.5rem .6rem;border-radius:5px;color:#000;text-decoration:none}.pv a:hover{background:#eef1f8}.pv a[aria-current]{color:#1d45c9;font-weight:700}.pv a:last-child{border-top:1px solid #d5dae4;border-radius:0;margin-top:.25rem;padding-top:.6rem}body:has(.offer.on) .pv{bottom:5.2rem}@media(max-width:860px){body:has(.offer-lp) .pv{bottom:5.4rem}}@media(min-width:861px){body.pop .pv{left:50%;transform:translateX(-50%)}}@media(min-width:1100px){body:not(.pop) .pv{left:42%;transform:translateX(-50%)}}@media(min-width:861px) and (max-width:1100px){body.pop .pv{left:61%}}@media(min-width:861px) and (max-height:880px){body.gl .pv{left:auto;right:1rem;transform:none}body.gl .pv div{left:auto;right:0}}.nav-open .pv,html:has(.intro:not([hidden])) .pv.wait{display:none}';
  document.head.appendChild(s);
  var pv = document.querySelector('.pv');
  document.addEventListener('click', function (e) { if (pv && pv.open && !pv.contains(e.target)) pv.open = false; });
  var real = window.fetch;
  window.fetch = function (u, o) {
    if (o && o.method === 'POST') return Promise.resolve(new Response(JSON.stringify({ ok: true, message: 'Preview only. Nothing was sent. On the WordPress website this enquiry is saved and emailed to you.', wa: '' }), { status: 200 }));
    return real.apply(this, arguments);
  };
  document.addEventListener('submit', function (e) { if (e.target.method === 'post') { e.preventDefault(); alert('Preview only. Student login works on the WordPress website.'); } });
})();
