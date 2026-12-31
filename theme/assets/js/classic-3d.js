/* Trading Arcade: the "Cinematic" motion style. Loaded only when that style is chosen in Customize.
   The 3D chart is plain WebGL2. Without WebGL2 the drawn chart from main.js stays in place. */
(function () {
  'use strict';
  var doc = document, body = doc.body, root = doc.documentElement;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var cfg = window.TA || {};
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  var mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var frames = [];

  /* ---------- 3D hero ---------- */
  var chart = $('#chart'), hero = $('.hero'), pin = $('.hero-pin');
  if (chart && pin && cfg.cine3d) scene();

  function scene() {
    var cv = doc.createElement('canvas');
    var gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return;
    var small = matchMedia('(max-width:860px)'), ROWS = small.matches ? 11 : 17, COLS = 47;
    var vs = '#version 300 es\n' +
      'in vec3 p;in vec3 n;in vec3 ip;in vec3 is;in vec4 im;' + /* im: kind, up, column, row */
      'uniform mat4 vp;uniform float m,intro,t;uniform vec3 cam;uniform vec2 ptr;uniform float pw;' +
      'out vec3 vn;out vec4 vm;out float vd;out float vh;out float vg;' +
      'void main(){vec3 s=is;vec3 c=ip;float g=0.;' +
      'float a=clamp(intro*2.6-im.z*.028-im.w*.05,0.,1.);a=1.-pow(1.-a,4.);' +
      'if(im.x<.5){s.y*=a;c.y=mix(0.,c.y,a);}' +
      'else if(im.x<1.5){float d=distance(vec2(c.x,c.z),ptr);float r=exp(-d*d*.16)*pw;g=r;' +
      'float w=.66+.34*sin(t*1.5+c.x*.7+c.z*.9);s.y=s.y*w*a*m+r*1.7*m;c.y=s.y*.5;s.xz*=smoothstep(0.,.12,m);}' +
      'else if(im.x<2.5){s.x*=clamp((1.-m*2.)*a,0.,1.);}' +
      'else{s*=vec3(1.,smoothstep(.45,1.,m),smoothstep(.45,1.,m));}' +
      'vec3 w3=c+p*s;gl_Position=vp*vec4(w3,1.);vn=n;vm=im;vd=distance(w3,cam);vh=p.y+.5;vg=g;}';
    var fs = '#version 300 es\nprecision highp float;' +
      'in vec3 vn;in vec4 vm;in float vd;in float vh;in float vg;uniform vec3 up,dn,acc,key,mut,gnd,hot;uniform float m,low,fog0,fog1,t;out vec4 o;' +
      'void main(){float l=.62+.38*max(dot(vn,normalize(vec3(.35,.8,.55))),0.)+.12*max(vn.z,0.);vec3 c;float a=1.;' +
      'if(vm.x<.5){c=mix(dn,up,vm.y);if(vm.z>45.5)c=key;c*=l*1.2;float s=mod(t*13.-vm.z,70.);c+=acc*.9*exp(-s*s*.09);}' +
      'else if(vm.x<1.5){c=mix(mix(gnd,hot,.45+vm.y*.55),acc,clamp(vm.y*.72*vh+vg*.9,0.,1.))*l*1.25;c*=mix(low,1.75-1.25*low,vh);}' +
      'else if(vm.x<2.5){c=mut;a=.95*(1.-smoothstep(0.,.45,m));}' +
      'else{c=acc;a=.3*smoothstep(.45,1.,m);}' +
      'float f=smoothstep(fog0,fog1,vd);a*=1.-f;a*=smoothstep(.6,3.,vd);if(a<.004)discard;o=vec4(c*a,a);}';
    var sh = function (ty, src) { var s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (window.console) console.warn('3D chart is not available', gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr);

    /* price path: the same illustrative chart as the drawn version */
    var pts = [[0, 58], [4, 47], [8, 61], [13, 46.6], [17, 59], [21, 49], [23, 43], [25, 60], [28, 73], [31, 62], [34, 51], [38, 70], [41, 66], [46, 92]];
    var at = function (i) { for (var k = 1; k < pts.length; k++) if (i <= pts[k][0]) { var a = pts[k - 1], b = pts[k]; return mix(a[1], b[1], (i - a[0]) / (b[0] - a[0])); } return 92; };
    var noise = function (i) { return Math.sin(i * 12.9898) * 43758.5453 % 1; };
    var X = function (i) { return (i - 23) * 0.62; }, Y = function (v) { return (v - 34) * 0.165; };
    var solid = [], glass = [], prev = 60;
    var put = function (l, x, y, z, w, h, d, kind, up, col, row) { l.push(x, y, z, w, h, d, kind, up, col, row); };
    for (var i = 0; i < COLS; i++) {
      var o = prev, c = at(i) + noise(i) * 1.7, hi = Math.max(o, c) + 0.6 + Math.abs(noise(i + 9)) * 2.2, lo = Math.min(o, c) - 0.6 - Math.abs(noise(i + 5)) * 2.2;
      if (i === 23) { o = 49; c = 45.5; lo = 36; hi = 50; }
      if (i === 24) { o = 45.5; c = 53; lo = 44.5; hi = 54; }
      lo = i === 23 ? lo : Math.max(lo, i < 23 ? 45.6 : 44); prev = c;
      var up = c >= o ? 1 : 0;
      put(solid, X(i), (Y(o) + Y(c)) / 2, 0, 0.42, Math.max(0.14, Math.abs(Y(o) - Y(c))), 0.42, 0, up, i, 0);
      put(solid, X(i), (Y(hi) + Y(lo)) / 2, 0, 0.07, Y(hi) - Y(lo), 0.07, 0, up, i, 0);
      for (var r = 1; r <= ROWS; r++) {
        var ridge = Math.exp(-Math.pow((i - 13 - r * 0.35) / 4.5, 2)) + 1.25 * Math.exp(-Math.pow((i - 29 - r * 0.2) / 5, 2)) + 0.7 * Math.exp(-Math.pow((i - 42) / 3.5, 2));
        var hgt = 0.18 + (ridge * 1.9 + Math.abs(noise(i * 3 + r * 17)) * 0.75) * (0.55 + 0.45 * Math.sin(r * 0.55 + 0.6));
        put(solid, X(i), 0, -r * 0.92, 0.42, Math.max(0.1, hgt), 0.42, 1, clamp(ridge * 0.75, 0, 1), i, r);
      }
    }
    put(glass, X(26), Y(62), 0.3, 25, 0.045, 0.045, 2, 0, 0, 0);
    put(glass, X(24), Y(45.4), 0.3, 27, 0.045, 0.045, 2, 0, 0, 0);
    put(glass, X(12), Y(44.2), -0.6, 12.6, 0.16, 2.4, 3, 0, 0, 0);
    put(glass, X(29), Y(47.7), -0.6, 7.4, Y(50) - Y(45.4), 2.4, 3, 0, 0, 0);

    var cube = [], face = function (n, a, b) { [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (q) { for (var k = 0; k < 3; k++) cube.push((n[k] + a[k] * q[0] + b[k] * q[1]) / 2); cube.push(n[0], n[1], n[2]); }); };
    face([0, 0, 1], [1, 0, 0], [0, 1, 0]); face([0, 0, -1], [-1, 0, 0], [0, 1, 0]); face([1, 0, 0], [0, 0, -1], [0, 1, 0]);
    face([-1, 0, 0], [0, 0, 1], [0, 1, 0]); face([0, 1, 0], [1, 0, 0], [0, 0, -1]); face([0, -1, 0], [1, 0, 0], [0, 0, 1]);
    var buf = function (d) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); };
    var attr = function (n, size, stride, off, div) { var l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(l, div); };
    var vao = function (list) { var v = gl.createVertexArray(); gl.bindVertexArray(v); buf(cube); attr('p', 3, 24, 0, 0); attr('n', 3, 24, 12, 0); buf(list); attr('ip', 3, 40, 0, 1); attr('is', 3, 40, 12, 1); attr('im', 4, 40, 24, 1); return { v: v, n: list.length / 10 }; };
    var A = vao(solid), B = vao(glass), U = {};
    ['vp', 'm', 'intro', 't', 'cam', 'ptr', 'pw', 'up', 'dn', 'acc', 'key', 'mut', 'gnd', 'hot', 'low', 'fog0', 'fog1'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

    /* colours follow the palette chosen in Customize */
    var px = doc.createElement('canvas').getContext('2d', { willReadFrequently: true }), probe = doc.createElement('i'); body.appendChild(probe);
    [['up', 'var(--g-up,var(--accent))'], ['dn', 'var(--g-dn,color-mix(in srgb,var(--fg2) 35%,var(--hot)))'], ['acc', 'var(--g-acc,var(--accent))'], ['key', 'var(--g-key,var(--accent))'], ['mut', 'var(--fg2)'], ['gnd', 'var(--ground)'], ['hot', 'var(--hot)']].forEach(function (q) {
      probe.style.color = q[1]; px.fillStyle = getComputedStyle(probe).color; px.fillRect(0, 0, 1, 1);
      var d = px.getImageData(0, 0, 1, 1).data; gl.uniform3f(U[q[0]], d[0] / 255, d[1] / 255, d[2] / 255);
    });
    probe.remove(); gl.uniform1f(U.low, +getComputedStyle(root).getPropertyValue('--g-low') || 0.4);

    cv.className = 'c3d'; cv.setAttribute('aria-hidden', 'true');
    chart.insertBefore(cv, chart.firstChild);
    var tags = doc.createElement('div'); tags.className = 'c3d-t'; tags.setAttribute('aria-hidden', 'true'); chart.appendChild(tags);
    var labels = [['Resistance', 12, 64.2, 0, 0], ['Support', 28, 42.6, 0, 0], ['Liquidity below equal lows', 12, 41.2, 0.6, 1], ['Liquidity sweep', 23, 34.4, 0.6, 1], ['Order block', 34, 47.7, 0.6, 1], ['Structure break', 26, 64.5, 0, 1]].map(function (l) {
      var s = doc.createElement('span'); s.textContent = l[0]; tags.appendChild(s); return { el: s, p: [X(l[1]), Y(l[2]), l[3]], inst: l[4] };
    });
    body.classList.add('gl');

    /* the line about the founder a second time, for low screens (classic-3d.css shows one of the two) */
    var led = $('.hv .led'), foot = $('.hero-foot');
    if (led && foot) { led = led.cloneNode(true); led.classList.add('led-f'); foot.insertBefore(led, foot.lastElementChild); }

    /* the calm ground lies exactly behind the two paragraphs */
    var copy = $('.hero-copy'), sub = $('.hero-sub'), txt = $('.hero-text');
    if (copy && sub && txt) new ResizeObserver(function () { copy.style.setProperty('--calm-t', sub.offsetTop + 'px'); copy.style.setProperty('--calm-h', txt.offsetTop + txt.offsetHeight - sub.offsetTop + 'px'); }).observe(copy);

    var W = 1, H = 1, dpr = 1;
    function size() { var b = chart.getBoundingClientRect(); W = Math.max(1, chart.clientWidth || b.width); H = Math.max(1, cv.clientHeight); dpr = Math.min(devicePixelRatio || 1, small.matches ? 1.5 : 1.75); cv.width = W * dpr; cv.height = H * dpr; gl.viewport(0, 0, cv.width, cv.height); }
    new ResizeObserver(size).observe(cv); size();

    var mul = function (a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) for (var k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
    var norm = function (v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    var cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
    var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
    function look(e, c) { var z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]), x: x, y: y, z: z }; }
    function persp(f, a, sx, sy) { var t = 1 / Math.tan(f / 2), n = 0.3, r = 120; return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); }

    var m = 0, t0 = 0, mx = 0, my = 0, tx = 0, ty = 0, pw = 0, tpw = 0, ptr = [99, 99], seen = true, dive = 0;
    if (mouse) {
      hero.addEventListener('pointermove', function (e) { var b = cv.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width * 2 - 1; ty = 1 - (e.clientY - b.top) / b.height * 2; tpw = 1; });
      hero.addEventListener('pointerleave', function () { tpw = 0; });
    }
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(pin);
    cv.addEventListener('webglcontextlost', function () { body.classList.remove('gl'); seen = false; frames = frames.filter(function (f) { return f !== draw; }); });
    frames.push(draw);

    function draw(now, dt) {
      if (!seen) return;
      if (!t0) t0 = now;
      var time = (now - t0) / 1000, k = 1 - Math.pow(0.001, dt / 1000);
      var box = pin.getBoundingClientRect(), room = pin.offsetHeight - innerHeight, s = !small.matches && room > innerHeight * 0.4 ? clamp(-box.top / room, 0, 1) : 0;
      dive += (s - dive) * (1 - Math.pow(0.00001, dt / 1000));
      var want = chart.dataset.v === 'inst' ? 1 : 0; if (dive > 0.04) want = Math.max(want, ease(dive / 0.3));
      m += (want - m) * (1 - Math.pow(0.06, dt / 1000));
      mx += (tx - mx) * k * 0.6; my += (ty - my) * k * 0.6; pw += (tpw - pw) * k * 0.6;
      var e = ease(m), d = ease(dive), phone = small.matches, asp = W / H;
      /* retail: straight on. institutional: the camera swings round and the depth appears. scrolling: fly in. */
      var fit = phone ? clamp(1.25 / asp, 0.85, 1.25) : clamp(1.75 / asp, 0.9, 1.5);
      var yaw = mix(0, -0.62, e) + mx * 0.05 + Math.sin(time * 0.25) * 0.025 * e, pitch = mix(0.02, 0.44, e) + my * 0.03, dist = mix(phone ? 31 : 34, phone ? 27 : 27.5, e) * fit;
      if (phone) yaw += (0.35 - clamp(-box.top / box.height, 0, 1)) * 0.55 * e; /* phones: the chart turns as the page scrolls */
      yaw = mix(yaw, -1.18, d); pitch = mix(pitch, 0.13, d); dist = mix(dist, 5.5, d);
      var ctr = [mix(mix(0, 1.2, e), 3.5, d), mix(mix(4.4, phone ? 1.5 : 2.7, e), 2.3, d), mix(mix(0, -4.2, e), -5.5, d)];
      var eye = [ctr[0] + Math.sin(yaw) * Math.cos(pitch) * dist, ctr[1] + Math.sin(pitch) * dist, ctr[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
      var V = look(eye, ctr), f = mix(mix(0.42, 0.56, e), 1.05, d), sx = phone ? 0 : mix(mix(0.36, 0.34, e), 0, d), sy = phone ? 0 : mix(-0.04, 0, d), P = persp(f, asp, sx, sy), M = mul(P, V.m);
      /* where the pointer touches the floor */
      var th = Math.tan(f / 2), rx = (mx - sx) * th * asp, ry = (my - sy) * th;
      var ray = [V.x[0] * rx + V.y[0] * ry - V.z[0], V.x[1] * rx + V.y[1] * ry - V.z[1], V.x[2] * rx + V.y[2] * ry - V.z[2]];
      if (ray[1] < -0.02) { var q = -eye[1] / ray[1]; ptr = [eye[0] + ray[0] * q, eye[2] + ray[2] * q]; } else ptr = [999, 999];
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.vp, false, M); gl.uniform1f(U.m, e); gl.uniform1f(U.intro, clamp((time - 0.35) / 2.2, 0, 1)); gl.uniform1f(U.t, time);
      gl.uniform3f(U.cam, eye[0], eye[1], eye[2]); gl.uniform2f(U.ptr, ptr[0], ptr[1]); gl.uniform1f(U.pw, pw);
      gl.uniform1f(U.fog0, mix(mix(60, 24 * fit, e), 9, d)); gl.uniform1f(U.fog1, mix(mix(90, 48 * fit, e), 30, d));
      gl.depthMask(true); gl.bindVertexArray(A.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, A.n);
      gl.depthMask(false); gl.bindVertexArray(B.v); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, B.n); gl.depthMask(true);
      labels.forEach(function (l) {
        var w = M[3] * l.p[0] + M[7] * l.p[1] + M[11] * l.p[2] + M[15], x = (M[0] * l.p[0] + M[4] * l.p[1] + M[8] * l.p[2] + M[12]) / w, y = (M[1] * l.p[0] + M[5] * l.p[1] + M[9] * l.p[2] + M[13]) / w;
        var op = (l.inst ? clamp(e * 3 - 2, 0, 1) : clamp(1 - e * 3, 0, 1) * clamp(time - 2, 0, 1)) * clamp(1 - d * 6, 0, 1);
        l.el.style.opacity = op; if (op) l.el.style.transform = 'translate(' + ((x + 1) / 2 * W).toFixed(1) + 'px,' + ((1 - y) / 2 * H).toFixed(1) + 'px) translate(-50%,-50%)';
      });
      hero.style.setProperty('--out-p', clamp(dive / 0.32, 0, 1).toFixed(3));
      hero.style.setProperty('--line-p', clamp((dive - 0.42) / 0.26, 0, 1).toFixed(3));
      hero.classList.toggle('dived', dive > 0.3);
    }
  }

  /* ---------- courses travel sideways ---------- */
  var sec = $('#courses'), track = sec && $('[data-stack]', sec), lane = matchMedia('(min-width:861px) and (min-height:680px)');
  if (track) {
    var cards = $$('.course', track), dist = 0;
    var measure = function () {
      sec.classList.toggle('lane', lane.matches); sec.style.height = '';
      track.style.transform = ''; cards.forEach(function (c) { c.style.transform = ''; });
      dist = lane.matches ? cards[cards.length - 1].offsetLeft - cards[0].offsetLeft : 0;
      if (dist) sec.style.height = innerHeight + dist * 1.15 + 'px';
    };
    measure(); addEventListener('resize', measure); if (doc.fonts) doc.fonts.ready.then(measure);
    track.addEventListener('focusin', function (e) {
      var c = e.target.closest('.course'); if (!dist || !c || !e.target.matches(':focus-visible')) return;
      scrollTo(0, sec.getBoundingClientRect().top + scrollY + (c.offsetLeft - cards[0].offsetLeft) * 1.15);
    });
    var cx = 0;
    frames.push(function (now, dt) {
      if (!dist) return;
      var b = sec.getBoundingClientRect(); if (b.top > innerHeight || b.bottom < 0) return;
      var want = clamp(-b.top / (dist * 1.15), 0, 1) * dist; cx += (want - cx) * (1 - Math.pow(0.0001, dt / 1000));
      track.style.transform = 'translate3d(' + -cx + 'px,0,0)';
      cards.forEach(function (c) { var o = clamp((c.offsetLeft - cards[0].offsetLeft - cx) / c.offsetWidth, -1.2, 1.2); c.style.transform = 'perspective(1500px) rotateY(' + -o * 26 + 'deg) translateZ(' + -Math.abs(o) * 130 + 'px)'; c.style.setProperty('--sh', Math.abs(o) * 0.5); });
    });
  }

  /* ---------- cards lean towards the pointer, big buttons follow it ---------- */
  if (mouse) {
    $$('.fact,.branch,.post,.pick>button,.review').forEach(function (c) {
      c.classList.add('tilt');
      c.addEventListener('pointermove', function (e) { var b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, w = b.width > 700 ? 3 : 9; c.style.setProperty('--ry', (x - 0.5) * w + 'deg'); c.style.setProperty('--rx', (0.5 - y) * w + 'deg'); c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%'); });
      c.addEventListener('pointerleave', function () { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
    $$('.btn-lg').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.translate = (e.clientX - r.left - r.width / 2) * 0.16 + 'px ' + (e.clientY - r.top - r.height / 2) * 0.3 + 'px'; });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  /* ---------- drawings trace themselves in ---------- */
  var trace = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; trace.unobserve(e.target);
      $$('.ln,.riv', e.target).forEach(function (p) { if (!p.getTotalLength) return; var n = p.getTotalLength(); p.animate([{ strokeDasharray: n, strokeDashoffset: n }, { strokeDasharray: n, strokeDashoffset: 0 }], { duration: 2200, easing: 'cubic-bezier(.22,1,.36,1)' }); });
    });
  }, { threshold: 0.35 });
  $$('.motif,.map').forEach(function (s) { trace.observe(s); });

  /* ---------- framework number turns over ---------- */
  $$('.steps-n strong').forEach(function (n) {
    new MutationObserver(function () { n.animate([{ transform: 'perspective(500px) rotateX(-95deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' }); }).observe(n, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- footer name stands up, bands lean with scroll speed ---------- */
  var giant = $('.giant span'), tapes = $$('.tapes'), ly = scrollY, v = 0;
  if (giant) {
    var word = giant.textContent; giant.textContent = '';
    word.split('').forEach(function (ch) { var i = doc.createElement('i'); i.textContent = ch === ' ' ? '\u00a0' : ch; giant.appendChild(i); });
    var letters = $$('i', giant);
    frames.push(function () {
      var b = giant.parentNode.getBoundingClientRect(); if (b.top > innerHeight) return;
      var left = root.scrollHeight - innerHeight - scrollY, p = 1 - clamp(left / (b.height * 1.6), 0, 1);
      letters.forEach(function (l, i) { var q = ease(p * 1.7 - Math.abs(i - 6.5) * 0.1); l.style.transform = 'translateY(' + (1 - q) * 100 + '%)'; });
    });
  }
  frames.push(function () { v += (clamp(scrollY - ly, -60, 60) - v) * 0.12; ly = scrollY; tapes.forEach(function (t) { t.style.transform = Math.abs(v) > 0.05 ? 'skewY(' + (v * 0.07).toFixed(3) + 'deg)' : ''; }); });

  var last = 0;
  (function loop(now) { now = now || 0; var dt = Math.min(60, now - last) || 16; last = now; if (!doc.hidden) frames.forEach(function (f) { f(now, dt); }); requestAnimationFrame(loop); })();
})();
