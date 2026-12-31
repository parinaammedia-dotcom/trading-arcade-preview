/* Trading Arcade: motion, menus, marker drawings, chart, forms. No dependencies except Lenis for smooth scrolling. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover:hover) and (pointer:fine)').matches, wide = matchMedia('(min-width:861px)');
  var cfg = window.TA || {};
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var dirty = true;

  /* live market strip: loads after the page, and the daily rates stay if it is blocked */
  var strip = $('.mkt[data-live] .mkt-w');
  if (strip && cfg.tick && cfg.tick.length) {
    var market = function () {
      var w = doc.createElement('div'), s = doc.createElement('script'), done = false;
      w.className = 'mkt-tv tradingview-widget-container'; w.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
      s.async = true; s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
      s.text = JSON.stringify({ symbols: cfg.tick, showSymbolLogo: false, isTransparent: true, displayMode: 'regular', colorTheme: 'dark', locale: 'en' });
      new MutationObserver(function (m, ob) {
        var f = $('iframe', w); if (!f) return; ob.disconnect(); f.title = 'Live market prices'; f.tabIndex = -1;
        f.addEventListener('load', function () { setTimeout(function () { done = true; strip.classList.add('tv'); }, 1200); });
      }).observe(w, { childList: true, subtree: true });
      w.appendChild(s); strip.appendChild(w);
      setTimeout(function () { if (!done) { w.remove(); if (!$('.mkt-own', strip)) { body.classList.remove('has-tick'); strip.parentNode.remove(); } else $('.mkt-by').remove(); } }, 15000);
    };
    if (doc.readyState === 'complete') setTimeout(market, 300); else addEventListener('load', function () { setTimeout(market, 300); });
  }

  /* smooth scrolling */
  var lenis = null;
  if (cfg.smooth && !still && window.Lenis && matchMedia('(pointer:fine)').matches) {
    lenis = new Lenis({ duration: 1.1, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
  }
  function go(el) {
    var y = el.getBoundingClientRect().top + scrollY - (el.matches('.zoom,.lane,.pinned,.draw,.on-blue') ? 0 : 84);
    if (lenis) lenis.scrollTo(y); else scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' });
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="#"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var u = new URL(a.href, location.href);
    if (u.pathname !== location.pathname || u.hash.length < 2) return;
    var t = doc.getElementById(u.hash.slice(1));
    if (!t) return;
    e.preventDefault();
    menu(false);
    history.pushState(null, '', u.hash);
    go(t);
    if (t.id === 'book' || t.id === 'demo' || t.id === 'enquiry') setTimeout(function () { var f = $('input:not([tabindex])', t); if (f) f.focus({ preventScroll: true }); }, 900);
  });

  /* mobile menu */
  var burger = $('.burger');
  function menu(open) {
    if (!burger) return;
    burger.setAttribute('aria-expanded', open);
    body.classList.toggle('nav-open', open);
    if (lenis) lenis[open ? 'stop' : 'start']();
    root.style.overflow = open ? 'hidden' : '';
  }
  if (burger) {
    burger.addEventListener('click', function () { menu(burger.getAttribute('aria-expanded') !== 'true'); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
    matchMedia('(min-width:1061px)').addEventListener('change', function () { menu(false); });
  }

  /* split the main headlines into words */
  $$('[data-split]').forEach(function (h) {
    var k = 0;
    (function walk(n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 1) { if (c.tagName !== 'BR') walk(c); return; }
        if (c.nodeType !== 3) return;
        var f = doc.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { f.appendChild(doc.createTextNode(' ')); return; }
          var o = doc.createElement('span'), i = doc.createElement('span');
          o.className = 'w'; i.textContent = w; i.style.setProperty('--k', k++); o.appendChild(i); f.appendChild(o);
        });
        n.replaceChild(f, c);
      });
    })(h);
    h.classList.add('split');
  });

  /* text that lights up while scrolling */
  var lights = $$('[data-light]').map(function (p) {
    var words = p.textContent.trim().split(/\s+/);
    p.textContent = '';
    return { el: p, w: words.map(function (w, i) { var s = doc.createElement('span'); s.className = 'lw'; s.textContent = w; if (i) p.appendChild(doc.createTextNode(' ')); p.appendChild(s); return s; }) };
  });

  /* rolling numbers */
  function roll(el) {
    var s = el.dataset.roll;
    if (still || !/\d/.test(s)) return;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', s); el.textContent = '';
    s.split('').forEach(function (ch, n) {
      var c = doc.createElement('span');
      if (/\d/.test(ch)) {
        for (var i = 0; i < 20; i++) { var d = doc.createElement('i'); d.textContent = i % 10; c.appendChild(d); }
        el.appendChild(c);
        var g = doc.createRange(); g.selectNodeContents(c.children[+ch]); c.style.width = (g.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize)).toFixed(4) + 'em';
        c.style.transitionDelay = n * 0.08 + 's';
        requestAnimationFrame(function () { requestAnimationFrame(function () { c.style.transform = 'translateY(-' + (10 + +ch) * 5 + '%)'; }); });
      } else { c.textContent = ch; el.appendChild(c); }
    });
  }

  /* marker drawings: every stroke waits for its turn and takes as long as it is long */
  function ink(svg) {
    var l = $$('path,text', svg).filter(function (p) { return !p.closest('.ring'); }), sum = 0, t = 0;
    l.forEach(function (p) { p._n = p.tagName === 'path' ? Math.max(24, p.getTotalLength()) : 90; sum += p._n; });
    var all = clamp(sum / 1600, 0.7, 2.6);
    l.forEach(function (p) {
      var d = p._n / sum * all;
      if (p.tagName === 'path') p.setAttribute('pathLength', 1);
      p.style.setProperty('--t', d.toFixed(3) + 's'); p.style.setProperty('--w', t.toFixed(3) + 's'); t += d;
    });
  }

  /* things that happen once, when they come into view */
  function once(sel, fn, opt) {
    var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target); } }); }, opt);
    $$(sel).forEach(function (el) { o.observe(el); });
  }
  var on = function (el) { el.classList.add('on'); };
  once('[data-rise],[data-split]', function (el) { on(el); $$('[data-roll]', el).forEach(roll); }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  /* pictures load a screen early, and are wiped open only when they are there */
  once('[data-wipe]', function (el) { $$('img', el).forEach(function (i) { i.loading = 'eager'; }); }, { rootMargin: '120% 0px' });
  once('[data-wipe]', function (el) {
    var i = $('img', el), v = $('video[poster]', el), go = function () { on(el); };
    if (!i && v) { i = new Image(); i.src = v.poster; }
    if (!i || i.complete) go(); else { i.addEventListener('load', go); i.addEventListener('error', go); setTimeout(go, 3000); }
  }, { rootMargin: '0px 0px -14% 0px' });
  $$('[data-ink]').forEach(ink);
  once('[data-ink]', on, { threshold: 0.3 });

  /* the price chart, drawn on the board. The retail and the institutional view are marker notes over the same candles */
  $$('.chart').forEach(function (chart) {
    var svg = $('svg', chart), pts = [[0, 58], [4, 47], [8, 61], [13, 46.6], [17, 59], [21, 49], [23, 43], [25, 60], [28, 73], [31, 62], [34, 51], [38, 70], [41, 66], [46, 92]];
    var X = function (i) { return 34 + i * step; }, Y = function (p) { return 560 - (p - 30) * 8; }, step, half;
    var at = function (i) { for (var k = 1; k < pts.length; k++) if (i <= pts[k][0]) { var a = pts[k - 1], b = pts[k], t = (i - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return 92; };
    var noise = function (i) { return Math.sin(i * 12.9898) * 43758.5453 % 1; };
    var r = function (n) { return Math.round(n * 10) / 10; };
    function build() {
    /* a wide board gets a wide chart, a phone a narrow one, so the handwriting stays readable */
    var big = svg.clientWidth > 700, h = '', prev = 60; step = big ? 26.4 : 18.2; half = big ? 7 : 5.5;
    svg.setAttribute('viewBox', '0 20 ' + (big ? 1290 : 900) + ' 520');
    for (var i = 0; i < 47; i++) {
      var o = prev, c = at(i) + noise(i) * 1.7, hi = Math.max(o, c) + 0.6 + Math.abs(noise(i + 9)) * 2.2, lo = Math.min(o, c) - 0.6 - Math.abs(noise(i + 5)) * 2.2;
      if (i === 23) { o = 49; c = 45.5; lo = 36; hi = 50; }
      if (i === 24) { o = 45.5; c = 53; lo = 44.5; hi = 54; }
      lo = i === 23 ? lo : Math.max(lo, i < 23 ? 45.6 : 44); prev = c;
      var top = Y(Math.max(o, c)), end = top + Math.max(3, Math.abs(o - c) * 8);
      h += '<g class="c ' + (c >= o ? 'up' : 'dn') + '" style="--i:' + i + '"><path d="M' + r(X(i)) + ' ' + r(Y(hi)) + 'V' + r(top) + 'M' + r(X(i)) + ' ' + r(end) + 'V' + r(Y(lo)) + '"/><rect x="' + r(X(i) - half) + '" y="' + r(top) + '" width="' + half * 2 + '" height="' + r(end - top) + '"/></g>';
    }
    /* a hand never draws a perfectly straight line */
    var line = function (x1, y1, x2, y2, n) { var w = x2 - x1; return '<path pathLength="1" style="--o:' + n + '" d="M' + r(x1) + ' ' + r(y1) + 'C' + r(x1 + w * 0.3) + ' ' + r(y1 - 4) + ' ' + r(x1 + w * 0.68) + ' ' + r(y2 + 4) + ' ' + r(x2) + ' ' + r(y2 - 2) + '"/>'; };
    var txt = function (x, y, t, n) { return '<text style="--o:' + n + '" x="' + r(x) + '" y="' + r(y) + '">' + t + '</text>'; };
    h += '<g class="layer l-r">' + line(X(6), Y(62), X(46.6), Y(62), 0) + txt(X(9), Y(62) - 14, 'Resistance', 0) + line(X(1), Y(45), X(46.6), Y(45), 1) + txt(X(30), Y(45) + 34, 'Support', 1) + '</g>';
    h += '<g class="layer l-i">' + line(X(2), Y(45), X(21.4), Y(45), 0) + txt(X(2), Y(45) + 34, 'Liquidity below equal lows', 0) +
      '<path pathLength="1" style="--o:1" d="M' + r(X(23) + 21) + ' ' + r(Y(41)) + 'c9 32-7 60-23 60s-31-26-25-58 15-52 30-50 19 24 18 56"/>' + txt(X(23) + 34, Y(36) + 14, 'Liquidity sweep', 1) +
      '<path class="zone" pathLength="1" style="--o:2" d="M' + r(X(24)) + ' ' + r(Y(50.4)) + 'C' + r(X(28)) + ' ' + r(Y(50.4) - 3) + ' ' + r(X(33)) + ' ' + r(Y(50.4) + 2) + ' ' + r(X(37)) + ' ' + r(Y(50.4)) + 'L' + r(X(37) + 2) + ' ' + r(Y(45.4)) + 'C' + r(X(32)) + ' ' + r(Y(45.4) + 3) + ' ' + r(X(28)) + ' ' + r(Y(45.4) - 2) + ' ' + r(X(24) - 1) + ' ' + r(Y(45.4)) + 'Z"/>' + txt(X(37) + 14, Y(47) + 6, 'Order block', 2) +
      line(X(8), Y(62), X(27), Y(62), 3) + txt(X(8), Y(62) - 14, 'Structure break', 3) + '</g>';
    svg.innerHTML = h;
    }
    build(); wide.addEventListener('change', build);
    var auto, view = function (v) { chart.dataset.v = v; $$('.views button', chart).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === v); }); };
    $$('.views button', chart).forEach(function (b) { b.addEventListener('click', function () { clearTimeout(auto); view(b.dataset.view); }); });
    var start = function () {
      auto = setTimeout(function () { view('retail'); auto = setTimeout(function () { view('inst'); }, still ? 0 : 2800); }, still ? 0 : 1500);
      requestAnimationFrame(function () { requestAnimationFrame(function () { chart.classList.add('go'); }); });
    };
    chart.dataset.v = '';
    if (chart.closest('.hero')) start(); else new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { ob.disconnect(); start(); } }, { threshold: 0.35 }).observe(chart);
  });

  /* a drawing from a real class: the marker follows the scroll */
  var plan = null, dsec = $('[data-draw-scroll]'), cb = dsec && $('.cb', dsec);
  if (cb && !still) {
    var pen = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
    pen.setAttribute('class', 'pen');
    pen.innerHTML = '<path class="pc" d="M-6-3-13-42H13L6-3Q0 5-6-3Z"/><path class="pb" d="M-21-42H21L17-70H-17Z"/><path class="pb" d="M-29-70H29V-318Q29-336 11-336H-11Q-29-336-29-318Z"/><path class="pc" d="M-29-262H29V-206H-29Z"/>';
    plan = { p: $$('path', cb), sum: 0, at: -1, to: 0, x: null, y: 0, pan: 0, live: false, pen: pen };
    plan.p.forEach(function (p) { p._a = plan.sum; p._n = p.getTotalLength(); plan.sum += p._n; p.style.strokeDasharray = p._n + 4; });
    cb.appendChild(pen); cb.style.setProperty('--pc', 'var(--pen2)');
    new IntersectionObserver(function (es) { plan.live = es[0].isIntersecting; }).observe(dsec);
  }
  function drawOn(dt) {
    if (!plan || !plan.live) return;
    if (plan.at < 0) plan.at = plan.to;
    plan.at += (plan.to - plan.at) * (1 - Math.pow(0.0008, dt / 1000));
    var s = plan.at * plan.sum, tip = null;
    plan.p.forEach(function (p) {
      var q = clamp((s - p._a) / p._n, 0, 1);
      if (q !== p._q) { p._q = q; p.style.strokeDashoffset = (1 - q) * (p._n + 4); p.style.visibility = q ? '' : 'hidden'; }
      if (q) tip = p;
    });
    tip = tip || plan.p[0];
    var a = tip.getPointAtLength((tip._q || 0) * tip._n);
    if (plan.x === null) { plan.x = a.x; plan.y = a.y; }
    plan.x += (a.x - plan.x) * 0.42; plan.y += (a.y - plan.y) * 0.42;
    plan.pen.setAttribute('transform', 'translate(' + plan.x.toFixed(1) + ' ' + plan.y.toFixed(1) + ') rotate(34)');
    plan.pen.style.opacity = plan.at > 0.004 && plan.at < 0.996 ? 1 : 0;
    var ink2 = tip.getAttribute('class') === 'b' ? 'var(--pen)' : 'var(--pen2)';
    if (ink2 !== plan.ink) { plan.ink = ink2; cb.style.setProperty('--pc', ink2); }
    plan.pan += (clamp((plan.x - 560) / 1280, 0, 1) - plan.pan) * 0.07; cb.style.setProperty('--pan', plan.pan.toFixed(4));
  }

  /* mentors: one panel is open, the others show the name */
  $$('[data-mentors]').forEach(function (w) {
    var all = $$('[data-mentor]', w), wait;
    var pick = function (m) { all.forEach(function (x) { x.classList.toggle('on', x === m); }); };
    all.forEach(function (m) {
      $('.mentor-open', m).addEventListener('click', function () { pick(m); });
      if (fine && matchMedia('(min-width:1061px)').matches) { m.addEventListener('mouseenter', function () { wait = setTimeout(function () { pick(m); }, 90); }); m.addEventListener('mouseleave', function () { clearTimeout(wait); }); }
    });
  });

  /* branches: the name points at its place on the sketch */
  $$('.branch').forEach(function (b) {
    var k = $('.map .mk[data-b="' + b.dataset.b + '"]'); if (!k) return;
    ['pointerenter', 'focusin'].forEach(function (e) { b.addEventListener(e, function () { k.classList.add('sel'); }); });
    ['pointerleave', 'focusout'].forEach(function (e) { b.addEventListener(e, function () { k.classList.remove('sel'); }); });
  });

  /* silent clips play only while they are on screen, and one button stops them all */
  var clips = $$('video[data-loop]'), hold = $('.hv-pp');
  if (!still && clips.length) {
    var run = function (v) { if (v.dataset.on && !body.classList.contains('hold')) { v._hot = 1; var p = v.play(); if (p) p.catch(function () {}); } else v.pause(); };
    var vio = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) e.target.dataset.on = 1; else delete e.target.dataset.on; run(e.target); }); }, { threshold: 0.1 });
    /* far from the screen a clip gives its memory back and shows its cover picture again */
    var far = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && v._out) {
          v._out.kids.forEach(function (k) { v.appendChild(k); });
          if (v._out.src) v.src = v._out.src;
          v._out = null; v.load(); run(v);
        } else if (!e.isIntersecting && v._hot) {
          v._out = { kids: $$('source', v), src: v.getAttribute('src') }; v._hot = 0;
          v.textContent = '';
          v.removeAttribute('src'); v.load();
        }
      });
    }, { rootMargin: '120% 0px' });
    clips.forEach(function (v) { v.muted = true; vio.observe(v); far.observe(v); });
    if (hold) hold.addEventListener('click', function () { hold.setAttribute('aria-pressed', body.classList.toggle('hold')); clips.forEach(run); });
  } else if (hold) hold.remove();

  /* rails */
  var lanes = [];
  $$('[data-rail]').forEach(function (r) {
    var el = $('.rail-in', r), down = false, moved = 0, sx = 0, sl = 0;
    var nav = doc.createElement('div'), arrow = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    nav.className = 'rail-nav'; nav.innerHTML = '<button type="button" aria-label="Previous">' + arrow + '</button><button type="button" aria-label="Next">' + arrow + '</button>';
    r.appendChild(nav);
    $$('button', nav).forEach(function (b, i) { b.addEventListener('click', function () { el.scrollBy({ left: (i ? 1 : -1) * el.clientWidth * 0.6, behavior: still ? 'auto' : 'smooth' }); }); });
    if (r.hasAttribute('data-lane')) lanes.push({ sec: r.closest('.section'), el: el, d: 0 });
    var paint = function () { var m = el.scrollWidth - el.clientWidth; nav.hidden = m <= 4; nav.firstChild.disabled = el.scrollLeft < 4; nav.lastChild.disabled = el.scrollLeft > m - 4; };
    el.addEventListener('scroll', paint, { passive: true }); addEventListener('resize', paint); paint();
    el.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || r.closest('.pinned')) return; down = true; moved = 0; sx = e.clientX; sl = el.scrollLeft; });
    addEventListener('pointermove', function (e) { if (!down) return; moved = Math.max(moved, Math.abs(e.clientX - sx)); if (moved > 5) el.classList.add('drag'); el.scrollLeft = sl - (e.clientX - sx); });
    addEventListener('pointerup', function () { down = false; setTimeout(function () { el.classList.remove('drag'); }, 0); });
    el.addEventListener('click', function (e) { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true);
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });

  /* the article rail holds the screen and moves sideways while the page scrolls */
  function lay() {
    lanes.forEach(function (l) {
      l.sec.classList.remove('pinned'); l.sec.style.height = '';
      l.d = !still && matchMedia('(min-width:1061px) and (min-height:700px)').matches ? l.el.scrollWidth - l.el.clientWidth : 0;
      if (l.d < 300) { l.d = 0; return; }
      l.sec.classList.add('pinned'); l.d = l.el.scrollWidth - l.el.clientWidth; l.sec.style.height = innerHeight + l.d + 'px';
    });
    var f = $('.ftr'); body.classList.toggle('under', !!f && !still && innerWidth > 1060 && f.offsetHeight <= innerHeight);
    dirty = true;
  }
  lanes.forEach(function (l) {
    l.el.addEventListener('focusin', function (e) {
      var c = e.target.closest('.post'); if (!l.d || !c || !e.target.matches(':focus-visible')) return;
      scrollTo(0, l.sec.getBoundingClientRect().top + scrollY + clamp(c.offsetLeft - l.el.firstElementChild.offsetLeft, 0, l.d));
    });
  });

  /* video window */
  var vid = $('#vid');
  if (vid) {
    var box = $('.vid-in', vid);
    doc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-video]');
      if (!b) return;
      var u = b.dataset.video, m = u.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/), n;
      if (m) { n = doc.createElement('iframe'); n.src = 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&rel=0&playsinline=1'; n.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; n.title = b.getAttribute('aria-label'); vid.classList.toggle('tall', /shorts\//.test(u)); }
      else { n = doc.createElement('video'); n.src = u; n.controls = n.autoplay = n.playsInline = true; vid.classList.remove('tall'); n.addEventListener('loadedmetadata', function () { vid.classList.toggle('tall', n.videoHeight > n.videoWidth); }); }
      box.appendChild(n); vid.showModal(); if (lenis) lenis.stop();
    });
    vid.addEventListener('close', function () { box.textContent = ''; if (lenis) lenis.start(); });
    vid.addEventListener('click', function (e) { if (e.target === vid || e.target.closest('.x')) vid.close(); });
  }

  /* offer bar */
  var offer = $('#offer'), closed = false;
  try { closed = sessionStorage.getItem('ta_offer') === '1'; } catch (e) {}
  if (offer) $('.x', offer).addEventListener('click', function () { closed = true; dirty = true; try { sessionStorage.setItem('ta_offer', '1'); } catch (e) {} });

  /* pillars: the board is wiped and drawn again for every topic */
  var steps = $$('[data-steps]').map(function (s) { return { el: s, li: $$('.steps-r li', s), sk: $$('.steps-b .sk', s), cur: -1, seen: still }; });
  steps.forEach(function (s) {
    s.sk.forEach(ink);
    if (!s.seen) new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { ob.disconnect(); s.seen = true; draw(s); } }, { threshold: 0.4 }).observe($('.steps-b', s.el));
  });
  function draw(s) {
    s.sk.forEach(function (k, i) { k.classList.toggle('on', i === s.cur); k.classList.remove('go'); });
    var k = s.sk[s.cur]; if (!k || !s.seen) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (k === s.sk[s.cur]) k.classList.add('go'); }); });
  }

  /* one loop for everything tied to scroll */
  var hdr = $('#hdr'), lastY = scrollY, shown = 0, vel = 0;
  var tapes = $$('[data-tape]').map(function (t) { return { el: t, in: $('.tape-in', t), dir: +t.dataset.tape, x: 0, on: false, w: 0 }; });
  var tio = new IntersectionObserver(function (es) { es.forEach(function (e) { tapes.forEach(function (t) { if (t.el === e.target) { t.on = e.isIntersecting; t.w = t.in.scrollWidth / 4; } }); }); });
  tapes.forEach(function (t) { tio.observe(t.el); });
  var stacks = $$('[data-stack]').map(function (s) { return $$('.course', s); });
  var zoom = $('.zoom');

  function onScroll() {
    var y = scrollY, vh = innerHeight, max = root.scrollHeight - vh;
    if (hdr) { if (Math.abs(y - shown) > 8) { hdr.classList.toggle('up', y > shown && y > 260); shown = y; } }
    if (offer) { var show = !closed && y > vh * 0.8 && y < max - 500; offer.classList.toggle('on', show); offer.inert = !show; }
    lights.forEach(function (l) {
      var r = l.el.getBoundingClientRect(), p = clamp((vh * 0.88 - r.top) / (vh * 0.42 + r.height), 0, 1), n = Math.round(p * l.w.length);
      if (still) n = l.w.length;
      l.w.forEach(function (s, i) { s.classList.toggle('on', i < n); });
    });
    steps.forEach(function (s) {
      var best = 0, d = 1e9, mid = vh * (wide.matches ? 0.5 : 0.7);
      s.li.forEach(function (li, i) { var r = li.getBoundingClientRect(), k = Math.abs(r.top + r.height / 2 - mid); if (k < d) { d = k; best = i; } });
      if (best === s.cur) return;
      s.cur = best;
      s.li.forEach(function (li, i) { li.classList.toggle('on', i === best); });
      draw(s);
    });
    if (still) return;
    if (plan) { var b = dsec.getBoundingClientRect(); plan.to = clamp((vh * 0.35 - b.top) / (b.height - vh * 0.92), 0, 1); }
    lanes.forEach(function (l) { if (l.d) l.el.scrollLeft = clamp(-l.sec.getBoundingClientRect().top, 0, l.d); });
    zoomed(vh);
    if (wide.matches && !cfg.cine) stacks.forEach(function (c) {
      c.forEach(function (el, i) {
        var nx = c[i + 1];
        if (!nx) return;
        var top = parseFloat(getComputedStyle(nx).top), p = clamp(1 - (nx.getBoundingClientRect().top - top) / el.offsetHeight, 0, 1);
        el.style.transform = 'scale(' + (1 - p * 0.045) + ')';
      });
    });
  }
  /* classroom: the film grows to the full screen, then the text comes over it */
  function zoomed(vh) {
    if (!zoom) return;
    var r = zoom.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return;
    var big = wide.matches, y = -r.top / vh, a = clamp((y + 0.35) / 1.05, 0, 1), b = clamp((y - 0.5) / 0.6, 0, 1), st = zoom.style;
    a = 1 - Math.pow(1 - a, 2);
    st.setProperty('--cy', (big ? 16 : 20) * (1 - a) + '%'); st.setProperty('--cx', (big ? 24 : 9) * (1 - a) + '%');
    st.setProperty('--sc', 1.2 - a * 0.2); st.setProperty('--p2', b); st.setProperty('--dim', clamp((y - (big ? 0.8 : 0.6)) / 0.45, 0, 1));
  }
  var lastT = 0;
  lay(); addEventListener('resize', lay); addEventListener('load', lay); if (doc.fonts) doc.fonts.ready.then(lay);
  addEventListener('scroll', function () { dirty = true; }, { passive: true });
  addEventListener('resize', function () { dirty = true; tapes.forEach(function (t) { t.w = t.in.scrollWidth / 4; }); });
  (function tick(t) {
    if (lenis) lenis.raf(t || 0);
    var dt = Math.min(50, (t || 0) - lastT); lastT = t || 0;
    if (dirty) { dirty = false; onScroll(); }
    vel += ((scrollY - lastY) - vel) * 0.1; lastY = scrollY;
    if (!still) {
      drawOn(dt);
      tapes.forEach(function (b) {
        if (!b.on || !b.w) return;
        b.x += b.dir * (dt * 0.055 + Math.abs(vel) * 0.35);
        b.x = ((b.x % b.w) - b.w) % b.w;
        b.in.style.transform = 'translate3d(' + b.x + 'px,0,0)';
      });
    }
    requestAnimationFrame(tick);
  })();

  /* campaign tags follow the visitor to whichever form they use */
  var TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'], tags = {}, qs = new URLSearchParams(location.search);
  try { tags = JSON.parse(sessionStorage.getItem('ta_tags') || '{}'); } catch (e) {}
  TAGS.forEach(function (k) { if (qs.get(k)) tags[k] = qs.get(k); });
  try { sessionStorage.setItem('ta_tags', JSON.stringify(tags)); } catch (e) {}

  /* forms */
  $$('form[data-lead]').forEach(function (f) {
    var btn = $('button[type=submit]', f), label = $('span', btn), idle = label.textContent, top = $('.form-err', f), ok = f.nextElementSibling;
    var date = $('input[type=date]', f);
    if (date) { var n = new Date(); date.min = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
    function mark(name, msg) {
      var i = f.elements[name]; if (!i) return;
      var w = i.closest('.field'); w.classList.toggle('bad', !!msg); $('.err', w).textContent = msg || '';
      if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    }
    function check(i) {
      var v = i.value.trim();
      if (i.name === 'name') return v.length < 2 ? 'Enter your full name.' : '';
      if (i.name === 'phone') return /^(?:91|0)?[6-9]\d{9}$/.test(v.replace(/\D/g, '')) ? '' : 'Enter a 10-digit mobile number.';
      if (i.name === 'date') return !v ? 'Choose a date.' : v < i.min ? 'Choose today or a later date.' : '';
      return v ? '' : 'Choose one option.';
    }
    var fields = $$('.field input,.field select', f);
    /* while the button is being pressed no error line may appear or vanish: it would move the button away from the finger */
    var press = 0; btn.addEventListener('pointerdown', function () { press = Date.now(); });
    fields.forEach(function (i) { i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'blur', function () { if (Date.now() - press > 700 && (i.value || i.closest('.bad'))) mark(i.name, check(i)); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null; top.hidden = true;
      fields.forEach(function (i) { var m = check(i); mark(i.name, m); if (m && !first) first = i; });
      if (first) { first.focus(); return; }
      var data = { type: f.dataset.lead, page: location.pathname, website: f.elements.website.value };
      fields.forEach(function (i) { data[i.name] = i.value; });
      Object.keys(tags).forEach(function (k) { data[k] = tags[k]; });
      btn.setAttribute('aria-busy', 'true'); label.textContent = 'Sending…';
      fetch(cfg.rest, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (r) {
          if (!r.ok) {
            var ff = r.j && r.j.data && r.j.data.fields; if (ff) Object.keys(ff).forEach(function (k) { mark(k, ff[k]); });
            throw { say: (r.j && r.j.message) || '' };
          }
          if (window.fbq) fbq('track', 'Lead', { content_name: data.course, content_category: data.type });
          if (window.gtag) gtag('event', 'generate_lead', { form: data.type, course: data.course });
          f.hidden = true; ok.hidden = false; $('.msg', ok).textContent = r.j.message;
          if (r.j.wa) {
            var a = doc.createElement('a'); a.className = 'btn btn-line'; a.href = r.j.wa; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Continue on WhatsApp'; $('.ok-act', ok).appendChild(a);
            if (data.type === 'enquiry') window.open(r.j.wa, '_blank', 'noopener');
          }
          ok.focus({ preventScroll: true }); go(ok.parentNode);
        })
        .catch(function (x) { top.textContent = (x && x.say) || 'Your request was not sent. Check your internet connection and try again.'; top.hidden = false; })
        .then(function () { btn.removeAttribute('aria-busy'); label.textContent = idle; });
    });
  });
  $$('[data-pick]').forEach(function (b) {
    b.addEventListener('click', function () { var s = $('#book select[name=course]'); if (s) { s.value = b.dataset.pick; s.dispatchEvent(new Event('change')); } go($('#book')); });
  });
  doc.addEventListener('click', function (e) { if (e.target.closest('a[href^="https://wa.me"],a[href^="tel:"]') && window.fbq) fbq('track', 'Contact'); });

  /* copy link */
  $$('[data-copy]').forEach(function (b) {
    var was = b.innerHTML;
    b.addEventListener('click', function () { navigator.clipboard.writeText(b.dataset.copy).then(function () { b.innerHTML = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>'; b.setAttribute('aria-label', 'Link copied'); setTimeout(function () { b.innerHTML = was; b.setAttribute('aria-label', 'Copy link'); }, 1800); }); });
  });

  /* article filters swap in place */
  var list = $('#hub-list');
  if (list && window.fetch) {
    var load = function (url, push) {
      list.classList.add('load');
      fetch(url).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var d = new DOMParser().parseFromString(t, 'text/html');
        setTimeout(function () {
          list.innerHTML = $('#hub-list', d).innerHTML; $('.filters').innerHTML = $('.filters', d).innerHTML; doc.title = d.title;
          list.classList.remove('load'); if (push) history.pushState({ hub: 1 }, '', url); dirty = true;
        }, 180);
      }).catch(function () { location.href = url; });
    };
    doc.addEventListener('click', function (e) {
      var a = e.target.closest('.filters a,#hub-list .page-numbers[href]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); load(a.href, true);
      if (a.matches('.page-numbers')) go($('#articles'));
    });
    addEventListener('popstate', function () { if (!location.hash) load(location.href, false); });
  }
})();
