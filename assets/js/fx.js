/* Colour explosions, cursor sparks, and the black-hole page transition. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  var crt = document.body.classList.contains('crt');

  /* ── page-in after being sucked through a link ── */
  if (root.classList.contains('spit')) {
    setTimeout(function () { root.classList.remove('spit'); }, 1200);
  }
  addEventListener('pageshow', function (e) {
    if (e.persisted) root.classList.remove('sucking', 'spit');
    var h = document.getElementById('hole'); if (h) h.classList.remove('open');
  });

  /* ── canvas ── */
  var cv = document.createElement('canvas');
  cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var cv2 = document.createElement('canvas');
  cv2.id = 'fx2'; cv2.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv2);
  var cx = cv.getContext('2d'), cx2 = cv2.getContext('2d'), dpr = 1, W = 0, H = 0;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    [cv, cv2].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx2.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  var light = false;
  function checkLight() {
    var m = getComputedStyle(document.body).backgroundColor.match(/\d+/g);
    light = !!m && (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 150;
  }
  size(); addEventListener('resize', size);

  var parts = [], rings = [], flashes = [], running = false, last = 0;
  var CRT_HUES = [130, 140, 150, 160, 45, 38];

  function hueFor(base, small) {
    if (crt) return CRT_HUES[(Math.random() * CRT_HUES.length) | 0];
    if (!small && Math.random() < 0.28) return Math.random() * 360;
    return (base + (Math.random() - 0.5) * 80 + 360) % 360;
  }

  function burst(x, y, o) {
    o = o || {};
    if (!o.small) checkLight();
    var n = o.n || 170, power = o.power || 680, base = o.hue != null ? o.hue : Math.random() * 360;
    if (!o.small) {
      flashes.push({ x: x, y: y, t: 0, r: o.power ? o.power * 0.25 : 150 });
      rings.push({ x: x, y: y, t: 0, hue: base, max: power * 1.3 });
      rings.push({ x: x, y: y, t: -0.06, hue: (base + 180) % 360, max: power * 0.8 });
      shake(o.n > 250 ? 14 : 7);
    }
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = Math.pow(Math.random(), 0.55) * power + 40;
      var big = !o.small && Math.random() < 0.08;
      parts.push({
        x: x, y: y, px: x, py: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.small ? 20 : 140),
        life: 0, max: (o.small ? 0.35 : 0.8) + Math.random() * (o.small ? 0.4 : 1.2),
        size: big ? 3.5 + Math.random() * 2 : 0.8 + Math.random() * (o.small ? 1.2 : 2.4),
        hue: hueFor(base, o.small),
        crackle: !o.small && Math.random() < 0.1,
        g: o.small ? 260 : 520
      });
    }
    start();
  }

  function spark(x, y, hue) {
    for (var i = 0; i < 2; i++) {
      var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
      parts.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0,
        max: 0.35 + Math.random() * 0.35, size: 0.8 + Math.random() * 1.4, hue: crt ? 140 : hue, g: 120 });
    }
    start();
  }

  /* screen shake via the independent `translate` property */
  var shakeAmt = 0, shakeEls = [];
  function shake(a) {
    if (reduce) return;
    shakeAmt = Math.max(shakeAmt, a);
    shakeEls = Array.prototype.slice.call(document.querySelectorAll('main, .nav, .screen'));
  }

  function start() { if (!running && !reduce) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    // fade previous frame → motion trails
    cx.globalCompositeOperation = 'destination-out';
    cx.fillStyle = 'rgba(0,0,0,' + Math.min(1, dt * 14) + ')';
    cx.fillRect(0, 0, W, H);
    cx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    cx.lineCap = 'round';
    cx2.clearRect(0, 0, W, H);
    cx2.globalCompositeOperation = light ? 'multiply' : 'lighter';
    var L = light ? 50 : 60;

    // flashes
    for (var f = flashes.length - 1; f >= 0; f--) {
      var fl = flashes[f]; fl.t += dt;
      var fa = 1 - fl.t / 0.22;
      if (fa <= 0) { flashes.splice(f, 1); continue; }
      var g = cx2.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
      if (light) {
        g.addColorStop(0, 'rgba(255,60,20,' + 0.5 * fa + ')');
        g.addColorStop(0.35, 'rgba(255,0,140,' + 0.18 * fa + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
      } else {
        g.addColorStop(0, 'rgba(255,255,255,' + 0.9 * fa + ')');
        g.addColorStop(0.3, 'rgba(255,220,240,' + 0.35 * fa + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
      }
      cx2.fillStyle = g; cx2.fillRect(fl.x - fl.r, fl.y - fl.r, fl.r * 2, fl.r * 2);
    }
    // shockwaves
    for (var r = rings.length - 1; r >= 0; r--) {
      var rg = rings[r]; rg.t += dt;
      if (rg.t < 0) continue;
      var k = rg.t / 0.6;
      if (k >= 1) { rings.splice(r, 1); continue; }
      var rad = rg.max * (1 - Math.pow(1 - k, 3));
      cx2.strokeStyle = 'hsla(' + rg.hue + ',100%,' + (light ? 55 : 70) + '%,' + 0.6 * (1 - k) + ')';
      cx2.lineWidth = 8 * (1 - k) + 0.5;
      cx2.beginPath(); cx2.arc(rg.x, rg.y, rad, 0, Math.PI * 2); cx2.stroke();
    }
    // particles
    var drag = Math.pow(0.16, dt);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life += dt;
      var t = p.life / p.max;
      if (t >= 1) {
        if (p.crackle) burst(p.x, p.y, { n: 16, power: 170, small: true, hue: p.hue });
        parts.splice(i, 1); continue;
      }
      p.px = p.x; p.py = p.y;
      p.vx *= drag; p.vy = p.vy * drag + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      var a = 1 - t;
      if (t > 0.55 && Math.random() < 0.35) a *= 0.15; // twinkle as it burns out
      cx.strokeStyle = 'hsla(' + p.hue + ',100%,' + (L + (light ? 10 : 30) * (1 - t)) + '%,' + a + ')';
      cx.lineWidth = p.size * (1 - t * 0.5);
      cx.beginPath(); cx.moveTo(p.px, p.py); cx.lineTo(p.x, p.y); cx.stroke();
    }
    // shake
    if (shakeAmt > 0.2) {
      var sx = (Math.random() - 0.5) * shakeAmt, sy = (Math.random() - 0.5) * shakeAmt;
      shakeEls.forEach(function (el) { el.style.translate = sx + 'px ' + sy + 'px'; });
      shakeAmt *= Math.pow(0.0005, dt);
    } else if (shakeEls.length) {
      shakeEls.forEach(function (el) { el.style.translate = ''; }); shakeEls = []; shakeAmt = 0;
    }

    if (parts.length || rings.length || flashes.length || shakeEls.length) requestAnimationFrame(loop);
    else { running = false; cx.clearRect(0, 0, W, H); cx2.clearRect(0, 0, W, H); }
  }

  window.FX = { burst: burst, shake: shake };
  if (reduce) return;
  if (document.body.classList.contains('elysium')) return; // Elysium has its own world: no sparks, no fireworks, no black holes

  /* ── click anywhere → explosion ── */
  var skipSel = 'input, textarea, select, label, button, .fb, #prompt';
  addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || e.target.closest(skipSel) || root.classList.contains('voiding')) return;
    if (document.body.classList.contains('elysium')) return; // no fireworks on every click inside Elysium
    burst(e.clientX, e.clientY);
  });

  /* ── cursor sparks ── */
  var lx = 0, ly = 0, hue = 0;
  if (matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', function (e) {
      var dx = e.clientX - lx, dy = e.clientY - ly;
      if (dx * dx + dy * dy > 700) {
        hue = (hue + 9) % 360; lx = e.clientX; ly = e.clientY;
        spark(lx, ly, hue);
      }
    });
  }

  /* ── internal links → sucked into a black hole ── */
  var hole = document.createElement('div');
  hole.id = 'hole'; hole.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hole);

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self') return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || /\.(xml|pdf|png|jpe?g|zip)$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    var x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
    suck(x, y, url.href);
  });

  function suck(x, y, href) {
    hole.style.transition = 'none';
    hole.style.setProperty('--x', x + 'px');
    hole.style.setProperty('--y', y + 'px');
    void getComputedStyle(hole).clipPath; // lock the centre before the radius animates
    hole.style.transition = '';
    document.querySelectorAll('main, .nav, .foot, .screen').forEach(function (el) {
      var r = el.getBoundingClientRect();
      el.style.transformOrigin = (x - r.left) + 'px ' + (y - r.top) + 'px';
    });
    root.classList.add('sucking');
    requestAnimationFrame(function () { hole.classList.add('open'); });
    try { sessionStorage.setItem('spit', '1'); } catch (err) {}
    setTimeout(function () { location.href = href; }, 820);
  }
  window.FX.suck = suck;
})();
