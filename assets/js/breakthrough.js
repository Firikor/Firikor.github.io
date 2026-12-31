/* Hit the home page hard enough and it breaks. It is a sheet of glass with somewhere else behind it:
   cracks run on from where the last ones stopped, chips fall out of it, the light of the other side comes through,
   and when it goes, the pieces fall and so do you, onto the board where Elysium begins. */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // the same way in, without the shaking and the fall
  var root = document.documentElement, DEST = (window.ELYSIUM_URL || '/elysium/');
  var heat = 0, lastT = performance.now(), broken = false, CRACK_AT = 3, BREAK_AT = 14, DECAY = 0.6; // hits; how fast it forgets them (per second). Anybody clicking once a second or faster gets in
  var cv = document.createElement('canvas'); cv.id = 'cracks'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  var cx = cv.getContext('2d'), ink = document.createElement('canvas'), ic = ink.getContext('2d'), mask = document.createElement('canvas'), mc = mask.getContext('2d'), mix = document.createElement('canvas'), xc = mix.getContext('2d'), W, H, dpr;
  var segs = [], tips = [], holes = [], chips = [], hits = [], open = 0, raf = 0, last = 0, Z = 1, mendT = 0; // Z: a small screen is a small pane
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  function size() { dpr = Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; Z = Math.min(1, Math.sqrt(W * H) / 960); [cv, ink, mask, mix].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }); redraw(); }
  size(); addEventListener('resize', size);

  /* ── the other side: a board without an edge, under an evening that does not end. One small shader ── */
  var FRAG = 'precision highp float; uniform vec2 R, L; uniform float T, F; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } vec3 sky(vec3 d){ float u = clamp(d.y, 0., 1.); vec3 c = mix(vec3(.93,.52,.36), vec3(.30,.20,.45), smoothstep(0., .34, u)); c = mix(c, vec3(.05,.04,.13), smoothstep(.25, .9, u));   float s = max(dot(d, normalize(vec3(.25,.07,-1.))), 0.); c += vec3(1.,.72,.42) * (pow(s, 900.) * 3. + pow(s, 26.) * .5);   vec2 g = d.xz / (abs(d.y) + .12); c += vec3(.9,.5,.5) * .22 * smoothstep(.45, .9, n(g * 1.3 + T * .02)) * smoothstep(.02, .3, u);   c += step(.9975, h(floor(d.xy * 190.))) * smoothstep(.3, .8, u); return c; } float pawn(vec3 p){ float r = length(p.xz), b = max(r - 1.25, abs(p.y - .3) - .3), s = max(r - mix(.95, .4, smoothstep(.3, 3., p.y)), abs(p.y - 1.9) - 1.7); return min(min(b, s), length(p - vec3(0., 4.1, 0.)) - .85); } float map(vec3 p){ vec2 c = floor(p.xz / 14.); vec3 q = p; q.xz = mod(p.xz, 14.) - 7.; float k = h(c); if (k < .6) return 2.5; float s = k > .9 ? 2. : 1.; return pawn(q / s) * s * .75; } void main(){ vec2 u = (gl_FragCoord.xy * 2. - R) / R.y; float a = -.2 - F * 1.0 + L.y * .06, y = L.x * .1 + F * .7;   vec3 ro = vec3(3. + T * .5, 24. * (1. - F * F) + 1.2, 9. - T * 1.1), d = normalize(vec3(u, -1.5 + F * .5));   d.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * d.yz; d.xz = mat2(cos(y), sin(y), -sin(y), cos(y)) * d.xz; vec3 c = sky(d); float t = 0., hit = 0.;   if (d.y < .25) { if (ro.y > 11. && d.y < 0.) t = (11. - ro.y) / d.y; for (int i = 0; i < 44; i++) { vec3 p = ro + d * t; if (p.y < 0. || t > 140. || p.y > 12.) break; float m = map(p); if (m < .015 * (1. + t * .05)) { hit = 1.; break; } t += max(m, .06); } }   if (hit > .5) { vec3 p = ro + d * t; vec2 e = vec2(.03, 0.); vec3 N = normalize(vec3(map(p+e.xyy)-map(p-e.xyy), map(p+e.yxy)-map(p-e.yxy), map(p+e.yyx)-map(p-e.yyx)));     vec3 b = mix(vec3(.13,.10,.18), vec3(.92,.88,.82), step(.5, h(floor(p.xz / 14.) + 9.))); vec3 l = b * (.25 + .85 * max(dot(N, normalize(vec3(.3,.35,-.9))), 0.)) + vec3(1.,.6,.4) * pow(1. - max(dot(N, -d), 0.), 3.) * .5; c = mix(l, sky(vec3(d.x, .03, d.z)), 1. - exp(-t * .012)); }   else if (d.y < 0.) { float g = -ro.y / d.y, w = clamp(g * .004, .004, .5); vec2 q = (ro + d * g).xz / 3.5, z = abs(fract(q * .5) - .5) * 2.; float k = (smoothstep(.5 - w, .5 + w, z.x) * 2. - 1.) * (smoothstep(.5 - w, .5 + w, z.y) * 2. - 1.);     vec3 b = mix(vec3(.10,.08,.15), vec3(.90,.85,.79), k * .5 + .5) * (.45 + .55 * n(q * 3.)); c = mix(b * vec3(1.,.82,.78), sky(vec3(d.x, .03, d.z)), 1. - exp(-g * .012)); }   c *= 1. - .1 * dot(u, u); c = mix(c, vec3(1.,.95,.9), smoothstep(.84, 1., F)); gl_FragColor = vec4(pow(max(c, 0.), vec3(.92)), 1.); }';
  var far = null, look = [0, 0], t00 = performance.now();
  function beyond(k, fall) { // k: how finely it is drawn
    if (far === null) { far = false; try {
      var c = document.createElement('canvas'), gl = c.getContext('webgl', { alpha: false, preserveDrawingBuffer: true }); if (!gl) return null;
      var pr = gl.createProgram(); [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (q) { var o = gl.createShader(q[0]); gl.shaderSource(o, q[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); });
      gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      far = { c: c, gl: gl, u: { R: gl.getUniformLocation(pr, 'R'), T: gl.getUniformLocation(pr, 'T'), F: gl.getUniformLocation(pr, 'F'), L: gl.getUniformLocation(pr, 'L') } };
    } catch (e) { console.warn('beyond', e.message); far = false; } }
    if (!far) return null; var w = Math.max(2, Math.round(W * k)), hh = Math.max(2, Math.round(H * k)), g = far.gl; if (far.c.width !== w || far.c.height !== hh) { far.c.width = w; far.c.height = hh; } g.viewport(0, 0, w, hh); g.uniform2f(far.u.R, w, hh); g.uniform1f(far.u.T, (performance.now() - t00) / 1000); g.uniform1f(far.u.F, fall || 0); g.uniform2f(far.u.L, look[0], look[1]); g.drawArrays(g.TRIANGLES, 0, 3); return far.c;
  }
  addEventListener('pointermove', function (e) { look = [e.clientX / W * 2 - 1, 1 - e.clientY / H * 2]; }, { passive: true });

  /* ── what it sounds like ── */
  var ac = null, nb = null;
  function snd(f) { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); var d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } f(ac.currentTime); } catch (e) { /* silence is fine */ } }
  function hiss(t, type, f0, f1, v, d, q) { var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q || 0.7; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t, Math.random()); s.stop(t + d); }
  function ring(t, f, v, d) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d); }
  function tick(k) { snd(function (t) { hiss(t, 'highpass', 2600 - k * 1200, 1800, 0.05 + k * 0.16, 0.05 + k * 0.12); for (var i = 0; i < 2 + k * 4; i++) ring(t + Math.random() * 0.04, rnd(2200, 6200), 0.012 + k * 0.018, rnd(0.08, 0.35)); if (k > 0.35) ring(t, 70 - k * 20, 0.16 * k, 0.25); }); }

  /* ── cracks ── a crack goes on from where the last one stopped, if you hit near enough to it */
  function grow(tip, len) {
    len *= Z; var go = 0; while (go < len && tip.w > 0.3) { var st = rnd(16, 70) * (0.4 + 0.6 * Z); tip.a += Math.random() < 0.25 ? rnd(-0.55, 0.55) : rnd(-0.07, 0.07); /* glass runs straight, then kinks */ var nx = tip.x + Math.cos(tip.a) * st, ny = tip.y + Math.sin(tip.a) * st; segs.push([tip.x, tip.y, nx, ny, tip.w]); tip.x = nx; tip.y = ny; go += st; tip.w *= 0.985; if (nx < -20 || ny < -20 || nx > W + 20 || ny > H + 20) { tip.w = 0; break; }
      if (Math.random() < 0.22 && tips.length < 90) { var b = { x: nx, y: ny, a: tip.a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.2), w: tip.w * 0.7 }; tips.push(b); grow(b, (len - go) * 0.5 / Z); } }
  }
  function hit(x, y, k) {
    var near = tips.filter(function (q) { return q.w > 0.4; }).sort(function (a, b) { return Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y); }), close = hits.some(function (q) { return Math.hypot(q[0] - x, q[1] - y) < 90; });
    near.slice(0, 2 + Math.round(k * 7)).forEach(function (q) { q.w = Math.min(3.2, q.w + 0.3 + k * 0.5); grow(q, 40 + k * 260); });
    if (!close || !tips.length) { var n = 4 + Math.round(k * 5), b = Math.random() * 6.283; for (var i = 0; i < n; i++) { var q = { x: x, y: y, a: b + i / n * 6.283 + rnd(-0.25, 0.25), w: 1 + k * 1.6 }; tips.push(q); grow(q, 40 + k * 240 * rnd(0.6, 1.4)); } }
    if (k > 0.1) for (var r = 0; r < 1 + Math.round(k * 2); r++) { var rad = rnd(16, 34 + k * 130) * Z, a1 = Math.random() * 6.283, m = 3 + Math.floor(Math.random() * 6), px = x + Math.cos(a1) * rad, py = y + Math.sin(a1) * rad; while (m--) { a1 += rnd(0.3, 0.55); rad *= rnd(0.9, 1.1); var qx = x + Math.cos(a1) * rad, qy = y + Math.sin(a1) * rad; segs.push([px, py, qx, qy, 0.7 + k]); px = qx; py = qy; } } // the ring that a blow leaves
    hits.push([x, y, k]);
    if (k > 0.22) for (var c = 0; c < 1 + Math.floor(k * 3); c++) chip(x + rnd(-1, 1) * (12 + k * 90), y + rnd(-1, 1) * (12 + k * 90), rnd(9, 16 + k * 42) * (0.35 + 0.65 * Z)); // a piece comes out
    tick(k); redraw();
  }
  function chip(x, y, r) { var n = 3 + Math.floor(Math.random() * 3), a0 = Math.random() * 6.283, P = []; for (var i = 0; i < n; i++) { var a = a0 + i / n * 6.283 + rnd(-0.3, 0.3), q = r * rnd(0.6, 1.25); P.push([Math.cos(a) * q, Math.sin(a) * q]); } holes.push({ x: x, y: y, P: P }); chips.push({ x: x, y: y, P: P, vx: rnd(-50, 50), vy: rnd(-150, -30), a: 0, w: rnd(-7, 7), f: 0, fw: rnd(4, 11) }); }
  var trace = function (g, x, y, P, sx) { g.beginPath(); P.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](x + p[0] * (sx == null ? 1 : sx), y + p[1]); }); g.closePath(); };
  function redraw() {
    if (!ic) return; [ic, mc].forEach(function (g) { g.clearRect(0, 0, W, H); g.lineCap = 'round'; }); var gap = open * open * 4.5 * Z; mc.strokeStyle = mc.fillStyle = '#fff';
    segs.forEach(function (s) { var w = s[4]; ic.strokeStyle = 'rgba(0,0,0,.42)'; ic.lineWidth = w + gap + 1.6; ic.beginPath(); ic.moveTo(s[0] + 1, s[1] + 1); ic.lineTo(s[2] + 1, s[3] + 1); ic.stroke(); ic.strokeStyle = 'rgba(255,255,255,.85)'; ic.lineWidth = w + gap; ic.beginPath(); ic.moveTo(s[0], s[1]); ic.lineTo(s[2], s[3]); ic.stroke(); if (gap > 0.2) { mc.lineWidth = Math.max(0.1, w * 0.4 + gap); mc.beginPath(); mc.moveTo(s[0], s[1]); mc.lineTo(s[2], s[3]); mc.stroke(); } });
    hits.forEach(function (q) { var r = 8 + q[2] * 26, g = ic.createRadialGradient(q[0], q[1], 0, q[0], q[1], r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ic.fillStyle = g; ic.beginPath(); ic.arc(q[0], q[1], r, 0, 6.283); ic.fill(); });
    holes.forEach(function (o) { trace(mc, o.x, o.y, o.P); mc.fill(); trace(ic, o.x + 1.5, o.y + 1.5, o.P); ic.strokeStyle = 'rgba(0,0,0,.6)'; ic.lineWidth = 3; ic.stroke(); trace(ic, o.x, o.y, o.P); ic.strokeStyle = 'rgba(255,255,255,.9)'; ic.lineWidth = 1.2; ic.stroke(); }); paint();
  }
  function paint() { // ink, then the other side through every gap
    cx.clearRect(0, 0, W, H); if (!segs.length) return; cx.drawImage(ink, 0, 0, W, H); if (!(open > 0.2)) return; var b = beyond(holes.length ? 0.4 : 0.2); if (!b) return;
    xc.globalCompositeOperation = 'source-over'; xc.clearRect(0, 0, W, H); xc.drawImage(mask, 0, 0, W, H); xc.globalCompositeOperation = 'source-in'; xc.drawImage(b, 0, 0, W, H); cx.save(); cx.globalCompositeOperation = 'lighter'; cx.filter = 'blur(' + (3 + open * 9) + 'px)'; cx.globalAlpha = 0.35 + open * 0.5; cx.drawImage(mix, 0, 0, W, H); cx.restore(); cx.drawImage(mix, 0, 0, W, H);
  }
  function frame(now) {
    raf = 0; if (broken) return; var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (now - lastT > 4500 && (mendT -= dt) <= 0) { mendT = 0.09; open -= 0.022; segs.length = Math.floor(segs.length * 0.985); tips = []; if (Math.random() < 0.3) holes.shift(); if (open <= 0.2) { open = 0; segs = []; holes = []; hits = []; chips = []; heat = 0; } hits = hits.slice(-Math.ceil(open * 14)); redraw(); } /* leave it alone and it mends */ paint();
    chips = chips.filter(function (c) { c.vy += 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt; c.f += c.fw * dt; cx.save(); cx.translate(c.x, c.y); cx.rotate(c.a); trace(cx, 0, 0, c.P, Math.cos(c.f)); cx.fillStyle = 'rgba(190,175,235,.5)'; cx.fill(); cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 1; cx.stroke(); cx.restore(); return c.y < H + 80; });
    if (open > 0.2) raf = requestAnimationFrame(frame);
  }

  addEventListener('pointerdown', function (e) {
    if (broken || e.button !== 0 || root.classList.contains('voiding') || e.target.closest('input, textarea, select, button, .fb')) return;
    var now = performance.now(); heat = Math.max(0, heat - (now - lastT) / 1000 * DECAY) + 1; lastT = now; if (heat < CRACK_AT) { if (heat >= 2) tick(0); return; }
    var k = Math.min(1, (heat - CRACK_AT) / (BREAK_AT - CRACK_AT)); open = Math.max(open, k); hit(e.clientX, e.clientY, k); if (window.FX && !calm) FX.shake(4 + k * 20); if (!raf) { last = now; raf = requestAnimationFrame(frame); } if (heat >= BREAK_AT) { if (calm) { broken = true; land(); } else shatter(e.clientX, e.clientY); }
  }, true);
  /* a world that drifts under the pointer while you are hitting the glass does not take you somewhere else. One click on it still does. Nor does the page as it opens out of the middle of the screen, when every world is under the pointer for a moment */
  addEventListener('click', function (e) {
    if (e.detail && (broken || root.classList.contains('emerge') || (heat >= CRACK_AT && performance.now() - lastT < 1200)) && e.target.closest && e.target.closest('a[href]')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ── snapshot the page into a canvas so the shards carry it ── */
  function snapshot() {
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = getComputedStyle(document.body).backgroundColor || '#06030f'; g.fillRect(0, 0, W, H);
    var bg = document.querySelector('canvas.bg-gl');
    if (bg) { var r = bg.getBoundingClientRect(); try { g.drawImage(bg, r.left, r.top, r.width, r.height); } catch (e) {} }
    var jobs = [];
    document.querySelectorAll('.planet').forEach(function (pl) {
      var globe = pl.querySelector('.globe'), svg = globe && globe.querySelector('svg');
      if (!svg) return;
      var r = globe.getBoundingClientRect();
      var clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', 200); clone.setAttribute('height', 200);
      var img = new Image();
      jobs.push(new Promise(function (res) {
        img.onload = function () {
          g.save(); g.beginPath(); g.arc(r.left + r.width / 2, r.top + r.height / 2, r.width / 2, 0, 6.283); g.clip();
          g.filter = pl.style.filter || 'none';
          g.drawImage(img, r.left, r.top, r.width, r.height); g.restore(); res();
        };
        img.onerror = res;
      }));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    });
    return Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 500); })]).then(function () {
      var name = document.getElementById('name');
      if (name) {
        var r = name.getBoundingClientRect(), cs = getComputedStyle(name);
        g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = 'rgba(200,140,255,.7)'; g.shadowBlur = 40; g.fillStyle = '#fff';
        g.fillText(name.textContent, r.left + r.width / 2, r.top + r.height / 2);
        g.shadowBlur = 0;
      }
      var nav = document.querySelector('.wordmark');
      if (nav) { var nr = nav.getBoundingClientRect(); g.font = '800 22px "Bricolage Grotesque", sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('zebedi✦', nr.left, nr.top); }
      g.drawImage(cv, 0, 0, W, H);
      return c;
    });
  }

  /* ── it goes ── for a third of a second nothing moves. Then all of it does */
  function shatter(x, y) {
    broken = true; for (var i = 0; i < 9; i++) { var q = { x: x, y: y, a: i / 9 * 6.283, w: 3 }; grow(q, Math.hypot(W, H)); } open = 1; redraw(); if (window.FX) FX.shake(34);
    snd(function (t) { hiss(t, 'highpass', 900, 5000, 0.55, 1.1); hiss(t + 0.32, 'bandpass', 3800, 900, 0.4, 1.8, 0.4); for (var i = 0; i < 26; i++) ring(t + 0.3 + Math.random() * 1.5, rnd(1500, 7000), 0.02, rnd(0.1, 0.6)); ring(t, 46, 0.5, 0.8); hiss(t + 0.5, 'lowpass', 160, 1500, 0.22, 3.6); });
    snapshot().then(function (shot) {
      root.classList.add('shattered'); var b = beyond(0.5, 0);
      if (b) { b.className = 'bt-far'; document.body.appendChild(b); } else if (window.VOID) { VOID.play({ dur: 5, skippable: false, z: 1000, onDone: land }); }
      fall(x, y, shot, !!b);
    });
  }
  function fall(x, y, shot, mine) {
    var c = document.createElement('canvas'); c.className = 'bt-shards'; c.width = W * dpr; c.height = H * dpr; document.body.appendChild(c); var g = c.getContext('2d'), A = 17, R = [0, 40, 105, 205, 350, 560, Math.hypot(W, H) + 80], an = [], ra = [], S = [], i, j;
    for (i = 0; i < A; i++) { an.push(i / A * 6.283 + rnd(-0.13, 0.13)); ra.push(R.map(function (r, q) { return !q || q === R.length - 1 ? r : r * rnd(0.78, 1.24); })); }
    var pt = function (a, r) { a %= A; return [x + Math.cos(an[a]) * ra[a][r], y + Math.sin(an[a]) * ra[a][r]]; };
    for (i = 0; i < A; i++) for (j = 0; j < R.length - 1; j++) { var P = j ? [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)] : [[x, y], pt(i, 1), pt(i + 1, 1)], m = P.reduce(function (s, p) { return [s[0] + p[0] / P.length, s[1] + p[1] / P.length]; }, [0, 0]); if (m[0] < -W * 0.3 || m[0] > W * 1.3 || m[1] < -H * 0.3 || m[1] > H * 1.3) continue;
      var d = Math.hypot(m[0] - x, m[1] - y) || 1, k = 900 / (90 + d); S.push({ P: P.map(function (p) { return [p[0] - m[0], p[1] - m[1]]; }), m: m, x: m[0], y: m[1], z: 0, vx: (m[0] - x) / d * k * 70 * rnd(0.6, 1.3), vy: (m[1] - y) / d * k * 60 - rnd(0, 120), vz: k * rnd(30, 150) * (Math.random() < 0.28 ? -1.5 : 1), rx: 0, ry: 0, rz: 0, wx: rnd(-1, 1) * k * 0.7, wy: rnd(-1, 1) * k * 0.7, wz: rnd(-0.8, 0.8), go: 0.34 + d / 2600 + rnd(0, 0.1), sh: rnd(-0.12, 0.3) }); }
    var t0 = performance.now(), lt = t0, DUR = 4.6, F = 820, fin = false; // the lens
    (function step(now) {
      var t = (now - t0) / 1000, dt = Math.min(0.045, (now - lt) / 1000); lt = now; var f = Math.max(0, Math.min(1, (t - 0.9) / (DUR - 0.9))); f = f * f * (1.6 - 0.6 * f); if (mine) beyond(0.55, f); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      S.sort(function (a, b) { return b.z - a.z; }).forEach(function (s) {
        var on = t > s.go, j = on ? 0 : t > 0.12 ? rnd(-1, 1) : 0; if (on) { s.vy += 760 * dt; s.vz += 260 * dt * (1 + f * 6) * (s.vz < 0 ? -1.2 : -0.15); s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.rx += s.wx * dt; s.ry += s.wy * dt; s.rz += s.wz * dt; }
        var q = F / Math.max(60, F + s.z); if (F + s.z < 80 || s.y * q > H * 2.4) return; var cX = Math.cos(s.rx), sX = Math.sin(s.rx), cY = Math.cos(s.ry), sY = Math.sin(s.ry), cZ = Math.cos(s.rz), sZ = Math.sin(s.rz), ax = W / 2 + (s.x - W / 2) * q + j, ay = H / 2 + (s.y - H / 2) * q + j;
        /* the piece as a flat plate, turned: two edge vectors carry the picture */
        var ux = (cY * cZ) * q, uy = (sX * sY * cZ + cX * sZ) * q, vx = (-cY * sZ) * q, vy = (cX * cZ - sX * sY * sZ) * q, gap = on ? 1 : 1 - Math.min(0.012, t * 0.03);
        g.save(); g.transform(ux * gap, uy * gap, vx * gap, vy * gap, ax, ay); g.beginPath(); s.P.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.closePath(); g.save(); g.clip(); var face = cX * cY; if (face > 0) g.drawImage(shot, -s.m[0], -s.m[1], W, H); else { g.fillStyle = '#171026'; g.fillRect(-W, -H, W * 2, H * 2); }
        var glint = Math.max(0, Math.pow(Math.abs(Math.sin(s.rx * 1.3 + s.ry + s.sh * 9)), 14)); g.fillStyle = 'rgba(255,240,225,' + Math.min(0.85, (on ? glint * 0.8 : 0) + Math.max(0, s.sh * 0.4)).toFixed(3) + ')'; g.fillRect(-W, -H, W * 2, H * 2); if (face > 0 && face < 0.8) { g.fillStyle = 'rgba(8,4,20,' + (0.45 * (0.8 - face)).toFixed(3) + ')'; g.fillRect(-W, -H, W * 2, H * 2); } g.restore(); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke(); g.restore();
      });
      if (t < DUR) requestAnimationFrame(step); else if (!fin) { fin = true; if (mine) land(); }
    })(t0);
  }

  function land() { try { sessionStorage.setItem('fell', '1'); sessionStorage.setItem('voided', '1'); } catch (e) {} location.href = DEST; }
})();
