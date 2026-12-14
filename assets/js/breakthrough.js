/* Spam-click the home page until it cracks, shatters, and drops you into Elysium. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement;
  var DEST = (window.ELYSIUM_URL || '/elysium/');
  var heat = 0, lastT = performance.now(), broken = false;
  var CRACK_AT = 8, BREAK_AT = 22, DECAY = 2.2; // heat units; decays per second

  var cv = document.createElement('canvas');
  cv.id = 'cracks'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var cx = cv.getContext('2d'), W, H, dpr;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    // keep existing cracks when resizing
    var old = document.createElement('canvas'); old.width = cv.width; old.height = cv.height;
    if (cv.width) old.getContext('2d').drawImage(cv, 0, 0);
    cv.width = W * dpr; cv.height = H * dpr;
    cx.setTransform(1, 0, 0, 1, 0, 0); if (old.width) cx.drawImage(old, 0, 0);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); addEventListener('resize', size);

  function line(x1, y1, x2, y2, w, a) {
    cx.lineCap = 'round';
    cx.strokeStyle = 'rgba(0,0,0,' + 0.45 * a + ')'; cx.lineWidth = w + 1.4;
    cx.beginPath(); cx.moveTo(x1 + 0.8, y1 + 0.8); cx.lineTo(x2 + 0.8, y2 + 0.8); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,255,' + 0.9 * a + ')'; cx.lineWidth = w;
    cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
  }
  function ray(x, y, ang, len, w, depth) {
    var walked = 0;
    while (walked < len && w > 0.25) {
      var step = 6 + Math.random() * 16;
      ang += (Math.random() - 0.5) * 0.6;
      var nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step;
      line(x, y, nx, ny, w, 1 - walked / len * 0.5);
      x = nx; y = ny; walked += step; w *= 0.97;
      if (depth < 3 && Math.random() < 0.13) ray(x, y, ang + (Math.random() < .5 ? -1 : 1) * (0.5 + Math.random() * 0.7), (len - walked) * 0.6, w * 0.7, depth + 1);
    }
  }
  function crack(x, y, k) {
    var n = 3 + Math.round(k * 6), base = Math.random() * Math.PI * 2;
    for (var i = 0; i < n; i++) ray(x, y, base + i * Math.PI * 2 / n + (Math.random() - .5) * .5, 50 + k * 380 * (0.5 + Math.random() * 0.8), 1.2 + k * 1.6, 0);
    // impact rings
    for (var r = 0; r < 2 + k * 3; r++) {
      var rad = 5 + r * (6 + k * 6), s = Math.random() * 6.28, e = s + 1 + Math.random() * 3;
      cx.strokeStyle = 'rgba(255,255,255,' + (0.7 - r * 0.1) + ')'; cx.lineWidth = 0.8;
      cx.beginPath(); cx.arc(x, y, rad, s, e); cx.stroke();
    }
    // frosted spot
    var g = cx.createRadialGradient(x, y, 0, x, y, 10 + k * 26);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 10 + k * 26, 0, 6.28); cx.fill();
  }

  addEventListener('pointerdown', function (e) {
    if (broken || e.button !== 0 || root.classList.contains('voiding')) return;
    if (e.target.closest('input, textarea, select, button, .fb')) return;
    var now = performance.now();
    heat = Math.max(0, heat - (now - lastT) / 1000 * DECAY) + 1; lastT = now;
    if (heat >= CRACK_AT) {
      var k = Math.min(1, (heat - CRACK_AT) / (BREAK_AT - CRACK_AT));
      crack(e.clientX, e.clientY, k);
      if (window.FX) FX.shake(6 + k * 22);
    }
    if (heat >= BREAK_AT) shatter(e.clientX, e.clientY);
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

  function shatter(x, y) {
    broken = true;
    if (window.FX) { FX.burst(x, y, { n: 420, power: 1400 }); FX.shake(40); }
    var flash = document.createElement('div'); flash.className = 'bt-flash'; document.body.appendChild(flash);
    snapshot().then(function (shot) {
      shot.toBlob(function (blob) {
        var url = URL.createObjectURL(blob);
        root.classList.add('shattered');
        // the void opens underneath
        if (window.VOID) VOID.play({ dur: 6.2, skippable: false, z: 1000, onDone: land });
        else setTimeout(land, 3000);
        buildShards(x, y, url);
      }, 'image/jpeg', 0.9);
    });
  }

  function buildShards(x, y, url) {
    var box = document.createElement('div'); box.className = 'bt-shards';
    box.style.perspectiveOrigin = x + 'px ' + y + 'px';
    document.body.appendChild(box);
    var A = 15, rings = [0, 45, 120, 240, 420, Math.hypot(W, H) + 60];
    var angs = [], i, j;
    for (i = 0; i < A; i++) angs.push(i / A * Math.PI * 2 + (Math.random() - .5) * 0.3);
    var radii = angs.map(function () { return rings.map(function (r, k) { return k === 0 || k === rings.length - 1 ? r : r * (0.75 + Math.random() * 0.5); }); });
    function pt(ai, rj) { var a = angs[ai % A], r = radii[ai % A][rj]; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }
    var shards = [];
    for (i = 0; i < A; i++) for (j = 0; j < rings.length - 1; j++) {
      var poly = j === 0 ? [[x, y], pt(i, 1), pt(i + 1, 1)] : [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)];
      var c = poly.reduce(function (s, p) { return [s[0] + p[0] / poly.length, s[1] + p[1] / poly.length]; }, [0, 0]);
      var el = document.createElement('div'); el.className = 'bt-shard';
      el.style.clipPath = 'polygon(' + poly.map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')';
      el.style.backgroundImage = 'linear-gradient(' + (Math.random() * 360 | 0) + 'deg, rgba(255,255,255,' + (0.05 + Math.random() * 0.18).toFixed(2) + '), transparent 45%), url(' + url + ')';
      el.style.transformOrigin = c[0].toFixed(0) + 'px ' + c[1].toFixed(0) + 'px';
      box.appendChild(el);
      shards.push({ el: el, c: c, d: Math.hypot(c[0] - x, c[1] - y) });
    }
    // crack apart a little, then fall away into the void
    requestAnimationFrame(function () {
      shards.forEach(function (s) {
        var ox = (s.c[0] - x) / (s.d || 1), oy = (s.c[1] - y) / (s.d || 1);
        s.el.style.transform = 'translate3d(' + (ox * 6).toFixed(1) + 'px,' + (oy * 6).toFixed(1) + 'px,0)';
      });
      setTimeout(function () {
        shards.forEach(function (s) {
          var ox = (s.c[0] - x) / (s.d || 1), oy = (s.c[1] - y) / (s.d || 1);
          var dur = 1.8 + Math.random() * 1.2, delay = Math.min(0.5, s.d / 2200);
          s.el.style.transition = 'transform ' + dur + 's cubic-bezier(.45,0,.9,.55) ' + delay + 's, opacity ' + dur * 0.7 + 's ease-in ' + (delay + dur * 0.35) + 's';
          s.el.style.transform = 'translate3d(' + (ox * (120 + Math.random() * 260)).toFixed(0) + 'px,' + (H * (0.9 + Math.random() * 0.6) + oy * 120).toFixed(0) + 'px,' + (-300 - Math.random() * 1400).toFixed(0) + 'px) rotateX(' + ((Math.random() - .5) * 400).toFixed(0) + 'deg) rotateY(' + ((Math.random() - .5) * 400).toFixed(0) + 'deg) rotateZ(' + ((Math.random() - .5) * 180).toFixed(0) + 'deg)';
          s.el.style.opacity = '0';
        });
      }, 260);
      setTimeout(function () { box.remove(); URL.revokeObjectURL(url); }, 4200);
    });
  }

  function land() {
    try { sessionStorage.setItem('fell', '1'); sessionStorage.setItem('voided', '1'); } catch (e) {}
    location.href = DEST;
  }
})();
