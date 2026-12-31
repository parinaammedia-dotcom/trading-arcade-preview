/* Trading Arcade: motion, menus, chart, forms. No dependencies except Lenis for smooth scrolling. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cfg = window.TA || {};
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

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
    lenis = new Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
  }
  function go(el) {
    var y = el.getBoundingClientRect().top + scrollY - (el.id === 'book' ? 20 : 70);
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

  /* split headings into words */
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

  /* reveals */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('on');
      $$('[data-roll]', e.target).forEach(roll);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  $$('[data-rise],[data-split]').forEach(function (el) { io.observe(el); });

  /* hero chart */
  var chart = $('#chart');
  if (chart) {
    var svg = $('svg', chart), pts = [[0, 58], [4, 47], [8, 61], [13, 46.6], [17, 59], [21, 49], [23, 43], [25, 60], [28, 73], [31, 62], [34, 51], [38, 70], [41, 66], [46, 92]];
    var X = function (i) { return 34 + i * 18.2; }, Y = function (p) { return 560 - (p - 30) * 8; };
    var at = function (i) { for (var k = 1; k < pts.length; k++) if (i <= pts[k][0]) { var a = pts[k - 1], b = pts[k], t = (i - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; } return 92; };
    var noise = function (i) { return Math.sin(i * 12.9898) * 43758.5453 % 1; };
    var h = '<defs><linearGradient id="ta-up" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--hot)"/></linearGradient></defs><g>', prev = 60, run = '';
    for (var g = 1; g < 7; g++) h += '<path class="g" d="M0 ' + g * 92 + 'H900"/>';
    for (g = 1; g < 9; g++) h += '<path class="g" d="M' + g * 104 + ' 0V640"/>';
    h += '</g>';
    for (var i = 0; i < 47; i++) {
      var o = prev, c = at(i) + noise(i) * 1.7, hi = Math.max(o, c) + 0.6 + Math.abs(noise(i + 9)) * 2.2, lo = Math.min(o, c) - 0.6 - Math.abs(noise(i + 5)) * 2.2;
      if (i === 23) { o = 49; c = 45.5; lo = 36; hi = 50; }
      if (i === 24) { o = 45.5; c = 53; lo = 44.5; hi = 54; }
      lo = i === 23 ? lo : Math.max(lo, i < 23 ? 45.6 : 44);
      prev = c; run += (i ? 'L' : 'M') + X(i) + ' ' + Y(c).toFixed(1);
      h += '<g class="c ' + (c >= o ? 'up' : 'dn') + (i === 46 ? ' last' : '') + '" style="--i:' + i + '"><path d="M' + X(i) + ' ' + Y(hi) + 'V' + Y(lo) + '"/><rect x="' + (X(i) - 5.5) + '" y="' + Y(Math.max(o, c)) + '" width="11" height="' + Math.max(2.5, Math.abs(o - c) * 8) + '" rx="1.5"/></g>';
    }
    var line = function (x1, y1, x2, y2, n) { return '<path class="p" pathLength="1" style="--o:' + n + '" d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '"/>'; };
    var txt = function (x, y, t, n, a) { return '<text class="t" style="--o:' + n + '" x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + t + '</text>'; };
    h += '<g class="layer l-r">' + line(X(6), Y(62), X(46), Y(62), 0) + txt(X(12), Y(62) - 12, 'Resistance', 0) + line(X(2), Y(45.4), X(46), Y(45.4), 1) + txt(X(27), Y(45.4) + 28, 'Support', 1) + '</g>';
    h += '<g class="layer l-i">' + line(X(3), Y(45.4), X(22), Y(45.4), 0) + txt(X(12), Y(45.4) + 30, 'Liquidity below equal lows', 0, 'middle') +
      '<path class="p" pathLength="1" style="--o:1" d="M' + (X(23) + 22) + ' ' + Y(41) + 'c10 34-8 62-24 62s-30-28-24-60 14-52 28-50 20 22 20 52"/>' + txt(X(23) + 36, Y(36) + 8, 'Liquidity sweep', 1) +
      '<rect class="t zone" style="--o:2" x="' + (X(23) - 8) + '" y="' + Y(50) + '" width="' + (X(35) - X(23)) + '" height="' + (Y(45.5) - Y(50)) + '" rx="3"/>' + txt(X(35) + 6, Y(47) + 4, 'Order block', 2) +
      line(X(8), Y(62), X(26), Y(62), 3) + txt(X(12), Y(62) - 14, 'Structure break', 3) + '</g>';
    h += '<path class="trail" d="' + run + '"/><path class="comet" pathLength="1" d="' + run + '"/>';
    svg.innerHTML = h;
    var view = function (v) { chart.dataset.v = v; $$('.views button', chart).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === v); }); };
    $$('.views button', chart).forEach(function (b) { b.addEventListener('click', function () { clearTimeout(auto); view(b.dataset.view); }); });
    var auto, start = function () {
      auto = setTimeout(function () { view('retail'); auto = setTimeout(function () { view('inst'); }, still ? 0 : 2400); }, still ? 0 : 1700);
      requestAnimationFrame(function () { requestAnimationFrame(function () { chart.classList.add('draw'); }); });
    };
    chart.dataset.v = '';
    /* further down the page the chart draws itself when the visitor reaches it */
    if (chart.closest('.hero')) start(); else new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { ob.disconnect(); start(); } }, { threshold: 0.35 }).observe(chart);
  }

  /* a light runs along every drawn line */
  $$('.motif .ln').forEach(function (p) { var c = p.cloneNode(); c.setAttribute('class', 'cm'); c.setAttribute('pathLength', '1'); p.parentNode.insertBefore(c, p.nextSibling); });

  /* drifting light and rising candles behind the big sections; they follow the palette and avoid the pointer */
  $$('.hero,.phero,.lp,.final').forEach(function (s) { var a = doc.createElement('i'); a.className = 'aur'; a.setAttribute('aria-hidden', 'true'); s.insertBefore(a, s.firstChild); });
  var tint = function (v, at) { var i = doc.createElement('i'); i.style.color = 'var(' + v + ')'; (at || body).appendChild(i); var c = getComputedStyle(i).color; i.remove(); return c; };
  function field(host, n, cols) {
    var cv = doc.createElement('canvas'), g = cv.getContext('2d'), W, H, on = false, mx = -999, my = -999, last = 0, k = innerWidth < 861 ? 0.5 : 1, bits = [];
    cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true'); host.appendChild(cv);
    var size = function () { var d = Math.min(devicePixelRatio || 1, 1.5); W = host.clientWidth; H = host.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
    size(); new ResizeObserver(size).observe(host);
    for (var i = 0; i < n * k; i++) { var z = 0.35 + Math.random() * Math.random() * 1.1; bits.push({ x: Math.random(), y: Math.random(), z: z, h: 22 + Math.random() * 60, c: cols[i % cols.length], w: Math.random() * 6.3, dx: 0, dy: 0 }); }
    bits.sort(function (a, b) { return a.z - b.z; });
    host.addEventListener('pointermove', function (e) { var b = host.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; });
    host.addEventListener('pointerleave', function () { mx = my = -999; });
    var draw = function (t) {
      if (!on) return;
      var dt = Math.min(50, t - last) / 1000; last = t; g.clearRect(0, 0, W, H);
      bits.forEach(function (b) {
        b.y -= dt * (0.035 + b.z * 0.075 + Math.min(0.5, Math.abs(vel) * 0.004)); if (b.y < -0.15) { b.y = 1.12; b.x = Math.random(); }
        var x = b.x * W + Math.sin(t / 1400 + b.w) * 14 * b.z, y = b.y * H, ax = x + b.dx - mx, ay = y + b.dy - my, d = Math.hypot(ax, ay) || 1, f = Math.max(0, 1 - d / 170);
        b.dx += (ax / d * f * 90 - b.dx) * 0.1; b.dy += (ay / d * f * 90 - b.dy) * 0.1; x += b.dx; y += b.dy;
        var w = 13 * b.z, h = b.h * b.z * (0.8 + 0.3 * Math.sin(t / 420 + b.w * 3));
        g.globalAlpha = Math.min(0.85, b.z * 0.62) * Math.min(1, b.y * 3 + 0.2); g.fillStyle = b.c;
        g.fillRect(x - 0.9 * b.z, y - h * 0.95, 1.8 * b.z, h * 1.9); g.beginPath(); if (g.roundRect) g.roundRect(x - w / 2, y - h / 2, w, h, 2.5 * b.z); else g.rect(x - w / 2, y - h / 2, w, h); g.fill();
      });
      requestAnimationFrame(draw);
    };
    new IntersectionObserver(function (e) { var was = on; on = e[0].isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(draw); } }).observe(host);
  }
  if (!still) {
    var paint = function (s, n, list) { field(s, n, list.map(function (v) { return tint(v, s); })); };
    $$('.final').forEach(function (s) { paint(s, 64, / (pop|night) /.test(' ' + body.className + ' ') ? ['--fill', '--hot', '--fill', '--hot', '--fill', '--key'] : ['--accent', '--hot', '--fill', '--hot']); });
    var air = getComputedStyle(root).getPropertyValue('--sky-a') ? ['--sky-a', '--sky-b', '--sky-a'] : ['--hot', '--fill', '--hot'];
    $$('.phero,.lp').forEach(function (s) { paint(s, 26, air); });
    if (!cfg.cine) $$('.hero:not(.has-media)').forEach(function (s) { paint(s, s.classList.contains('has-card') ? 18 : 30, air); });
    $$('.flood-bg').forEach(function (s) { field(s, 34, ['rgba(255,255,255,.35)', 'rgba(255,255,255,.55)', 'rgba(0,0,30,.32)']); });
  }

  /* cards light up under the pointer; big buttons throw candles when pressed */
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) doc.addEventListener('pointermove', function (e) {
    var c = e.target.closest && e.target.closest('.fact,.way,.tiles li,.quote,.pick button'); if (!c) return;
    var b = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - b.left + 'px'); c.style.setProperty('--my', e.clientY - b.top + 'px');
  }, { passive: true });
  if (!still) doc.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('.btn-accent,.views button,.play')) return;
    for (var i = 0; i < 16; i++) (function (i) {
      var b = doc.createElement('b'), a = i / 16 * 6.283 + Math.random() * 0.4, r = 70 + Math.random() * 120; b.className = 'bit'; b.setAttribute('aria-hidden', 'true'); b.style.left = e.clientX - 3 + 'px'; b.style.top = e.clientY - 10 + 'px'; body.appendChild(b);
      b.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * r + 'px,' + (Math.sin(a) * r - 40) + 'px) rotate(' + (Math.random() * 90 - 45) + 'deg) scale(1.1)', opacity: 1, offset: 0.5 }, { transform: 'translate(' + Math.cos(a) * r * 1.25 + 'px,' + (Math.sin(a) * r + 120) + 'px) rotate(' + (Math.random() * 300 - 150) + 'deg) scale(.4)', opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = function () { b.remove(); };
    })(i);
  });

  /* mentors accordion */
  $$('[data-mentors]').forEach(function (w) {
    var all = $$('[data-mentor]', w);
    var pick = function (m) { all.forEach(function (x) { x.classList.toggle('on', x === m); }); };
    all.forEach(function (m) {
      $('.mentor-open', m).addEventListener('click', function () { pick(m); });
      if (matchMedia('(hover:hover) and (min-width:1061px)').matches) m.addEventListener('mouseenter', function () { pick(m); });
    });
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

  /* the class video leans towards the pointer */
  if (!still && matchMedia('(hover:hover) and (pointer:fine)').matches) $$('[data-lean]').forEach(function (b) {
    b.closest('section').addEventListener('pointermove', function (e) { b.style.setProperty('--lx', (e.clientX / innerWidth - 0.5).toFixed(3)); b.style.setProperty('--ly', (e.clientY / innerHeight - 0.5).toFixed(3)); }, { passive: true });
  });

  /* rails */
  var lanes = [];
  $$('[data-rail]').forEach(function (r) {
    var el = $('.rail-in', r), bar = $('.rail-bar i', r), down = false, moved = 0, sx = 0, sl = 0;
    var nav = doc.createElement('div'), arrow = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    nav.className = 'rail-nav'; nav.innerHTML = '<button type="button" aria-label="Previous">' + arrow + '</button><button type="button" aria-label="Next">' + arrow + '</button>';
    r.appendChild(nav);
    $$('button', nav).forEach(function (b, i) { b.addEventListener('click', function () { el.scrollBy({ left: (i ? 1 : -1) * el.clientWidth * 0.6, behavior: still ? 'auto' : 'smooth' }); }); });
    if (r.hasAttribute('data-lane')) lanes.push({ sec: r.closest('.section'), el: el, d: 0 });
    var paint = function () { var m = el.scrollWidth - el.clientWidth; bar.parentNode.style.visibility = m > 4 ? '' : 'hidden'; bar.style.transform = 'translateX(' + (m > 0 ? el.scrollLeft / m * 354 : 0) + '%)'; nav.hidden = m <= 4; nav.style.display = m > 4 ? '' : 'none'; nav.firstChild.disabled = el.scrollLeft < 4; nav.lastChild.disabled = el.scrollLeft > m - 4; };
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

  /* round label that follows the pointer over videos and articles */
  var cur = null, cx = 0, cy = 0, px = 0, py = 0;
  if (!still && matchMedia('(hover:hover) and (pointer:fine)').matches && $('[data-cursor]')) {
    cur = doc.createElement('div'); cur.className = 'ptr'; cur.setAttribute('aria-hidden', 'true'); cur.appendChild(doc.createElement('span')); body.appendChild(cur);
    doc.addEventListener('pointermove', function (e) {
      px = e.clientX; py = e.clientY;
      var c = e.target.closest && e.target.closest('[data-cursor] .vcard:not(.sample),[data-cursor] .post a');
      if (c) { if (!cur.classList.contains('on')) { cx = px; cy = py; } cur.firstChild.textContent = c.closest('[data-cursor]').dataset.cursor; }
      cur.classList.toggle('on', !!c); root.classList.toggle('has-cur', !!c);
    });
  }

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
  if (offer) $('.x', offer).addEventListener('click', function () { closed = true; offer.classList.remove('on'); offer.inert = true; try { sessionStorage.setItem('ta_offer', '1'); } catch (e) {} });

  /* one loop for everything tied to scroll */
  var hdr = $('#hdr'), prog = $('.progress i'), lastY = scrollY, shown = 0, vel = 0;
  var tapes = $$('[data-tape]').map(function (t) { return { el: t, in: $('.tape-in', t), dir: +t.dataset.tape, x: 0, on: false, w: 0 }; });
  var tio = new IntersectionObserver(function (es) { es.forEach(function (e) { tapes.forEach(function (t) { if (t.el === e.target) { t.on = e.isIntersecting; t.w = t.in.scrollWidth / 4; } }); }); });
  tapes.forEach(function (t) { tio.observe(t.el); });
  var stacks = $$('[data-stack]').map(function (s) { return $$('.course', s); });
  var zoom = $('.zoom'), steps = $$('[data-steps]').map(function (s) { return { li: $$('.steps-r li', s), n: $('.steps-n strong', s), t: $('.steps-n em', s), box: $('.steps-n', s), cur: -1 }; });
  var wide = matchMedia('(min-width:861px)'), floods = $$('.flood');

  function onScroll() {
    var y = scrollY, vh = innerHeight, max = root.scrollHeight - vh;
    prog.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0) + ')';
    if (hdr) { if (Math.abs(y - shown) > 8) { hdr.classList.toggle('up', y > shown && y > 260); shown = y; } }
    if (offer) { var on = !closed && y > vh * 0.8 && y < max - 500; offer.classList.toggle('on', on); offer.inert = !on; }
    lights.forEach(function (l) {
      var r = l.el.getBoundingClientRect(), p = clamp((vh * 0.88 - r.top) / (vh * 0.42 + r.height), 0, 1), n = Math.round(p * l.w.length);
      if (still) n = l.w.length;
      l.w.forEach(function (s, i) { s.classList.toggle('on', i < n); });
    });
    steps.forEach(function (s) {
      var best = 0, d = 1e9;
      s.li.forEach(function (li, i) { var r = li.getBoundingClientRect(), k = Math.abs(r.top + r.height / 2 - vh * 0.5); if (k < d) { d = k; best = i; } });
      if (best === s.cur) return;
      s.cur = best;
      s.li.forEach(function (li, i) { li.classList.toggle('on', i === best); });
      s.n.textContent = ('0' + (best + 1)).slice(-2);
      s.t.textContent = $('h3', s.li[best]).textContent;
      if (!cfg.cine && !still && s.n.animate) s.n.animate([{ transform: 'translateY(60%) scale(.6) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      s.box.style.setProperty('--s', (best + 1) / s.li.length);
    });
    if (still) return;
    lanes.forEach(function (l) { if (l.d) l.el.scrollLeft = clamp(-l.sec.getBoundingClientRect().top, 0, l.d); });
    zoomed(vh);
    floods.forEach(function (f) { var r = f.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) f.style.setProperty('--fl', clamp((vh - r.top) / (vh * 0.75), 0, 1).toFixed(3)); });
    if (wide.matches && !cfg.cine) stacks.forEach(function (c) {
      c.forEach(function (el, i) {
        var nx = c[i + 1];
        if (!nx) return;
        var top = parseFloat(getComputedStyle(nx).top), p = clamp(1 - (nx.getBoundingClientRect().top - top) / el.offsetHeight, 0, 1);
        el.style.transform = 'scale(' + (1 - p * 0.045) + ')'; el.style.setProperty('--sh', p * 0.55);
      });
    });
  }
  function zoomed(vh) {
    if (!zoom) return;
    var r = zoom.getBoundingClientRect(); if (r.top > vh || r.bottom < 0) return;
    var big = wide.matches, y = -r.top / vh, a = clamp((y + 0.35) / 1.05, 0, 1), b = clamp((y - 0.55) / 0.75, 0, 1), c = clamp((y - (big ? 1.12 : 0.68)) / (big ? 0.3 : 0.22), 0, 1);
    a = 1 - Math.pow(1 - a, 2);
    var st = zoom.style;
    st.setProperty('--cy', (big ? 16 : 12) * (1 - a) + '%'); st.setProperty('--cx', (big ? 24 : 8) * (1 - a) + '%'); st.setProperty('--cr', 28 * (1 - a) + 'px');
    st.setProperty('--sc', 1.25 - a * 0.25); st.setProperty('--p2', b); st.setProperty('--p3', c); st.setProperty('--dim', b * 0.92);
  }
  var dirty = true, lastT = 0;
  lay(); addEventListener('resize', lay); addEventListener('load', lay); if (doc.fonts) doc.fonts.ready.then(lay);
  addEventListener('scroll', function () { dirty = true; }, { passive: true });
  addEventListener('resize', function () { dirty = true; tapes.forEach(function (t) { t.w = t.in.scrollWidth / 4; }); });
  (function tick(t) {
    if (lenis) lenis.raf(t || 0);
    var dt = Math.min(50, (t || 0) - lastT); lastT = t || 0;
    if (dirty) { dirty = false; onScroll(); }
    if (cur) { cx += (px - cx) * 0.18; cy += (py - cy) * 0.18; cur.style.translate = cx.toFixed(1) + 'px ' + cy.toFixed(1) + 'px'; }
    vel += ((scrollY - lastY) - vel) * 0.1; lastY = scrollY;
    if (!still) tapes.forEach(function (b) {
      if (!b.on || !b.w) return;
      b.x += b.dir * (dt * 0.055 + Math.abs(vel) * 0.35);
      b.x = ((b.x % b.w) - b.w) % b.w;
      b.in.style.transform = 'translate3d(' + b.x + 'px,0,0)';
    });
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
      btn.setAttribute('aria-busy', 'true'); label.textContent = 'SENDING…';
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

  /* Knowledge Hub filters swap in place */
  var list = $('#hub-list');
  if (list && window.fetch) {
    var load = function (url, push) {
      list.classList.add('load');
      fetch(url).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var d = new DOMParser().parseFromString(t, 'text/html');
        setTimeout(function () {
          list.innerHTML = $('#hub-list', d).innerHTML; $('.filters').innerHTML = $('.filters', d).innerHTML; doc.title = d.title;
          $$('[data-rise]', list).forEach(function (el) { io.observe(el); });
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
