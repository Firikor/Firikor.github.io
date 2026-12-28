/* 3D wheel of worlds orbiting the name. Drag, arrow keys. It holds still while the pointer is near a world. */
(function () {
  var stage = document.getElementById('orbit');
  if (!stage) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = Array.prototype.slice.call(stage.querySelectorAll('.planet'));
  var labels = items.map(function (it) { return it.querySelector('.label'); });
  var ring = stage.querySelector('.orbit-ring');
  var N = items.length, theta = Math.PI / 2, vel = reduce ? 0 : 0.06, auto = reduce ? 0 : 0.06;
  var Rx, Ry, cx, cy, size, hover = null, near = false;

  function layout() {
    var w = stage.clientWidth, h = stage.clientHeight;
    var narrow = w < 640;
    cx = w / 2; cy = h * (narrow ? 0.5 : 0.52);
    Rx = Math.min(w * (narrow ? 0.4 : 0.38), 560);
    size = narrow ? Math.max(88, w * 0.24) : Math.min(190, Math.max(130, w * 0.12));
    Ry = Math.min(Rx * (narrow ? 0.85 : 0.42), h * 0.48 - size / 2 - 50);
    stage.style.setProperty('--planet', size + 'px');
    if (ring) { ring.style.width = Rx * 2 + 'px'; ring.style.height = Ry * 2 + 'px'; ring.style.left = cx - Rx + 'px'; ring.style.top = cy - Ry + 'px'; }
  }
  layout(); addEventListener('resize', layout);

  /* drag to spin */
  var dragging = false, lastX = 0, moved = 0, lastT = 0;
  stage.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    dragging = true; moved = 0; lastX = e.clientX; lastT = performance.now();
  });
  addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - lastX, now = performance.now();
    moved += Math.abs(dx); lastX = e.clientX;
    var d = -dx / Rx * 1.4;
    theta += d;
    vel = d / Math.max(0.008, (now - lastT) / 1000) * 0.6; lastT = now;
  });
  addEventListener('pointerup', function () { dragging = false; });
  stage.addEventListener('click', function (e) {
    if (moved > 8) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  items.forEach(function (it) {
    it.setAttribute('draggable', 'false');
    it.addEventListener('pointerenter', function () { hover = it; });
    it.addEventListener('pointerleave', function () { if (hover === it) hover = null; });
    it.addEventListener('focus', function () { hover = it; });
    it.addEventListener('blur', function () { hover = null; });
  });
  /* hold still when the pointer comes close to any world, so it is easy to click */
  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var b = stage.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    near = false;
    for (var i = 0; i < N; i++) {
      var a = theta + i * Math.PI * 2 / N;
      if (Math.hypot(px - cx - Rx * Math.cos(a), py - cy - Ry * Math.sin(a)) < size) { near = true; break; }
    }
  });
  stage.addEventListener('pointerleave', function () { near = false; });
  addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft') vel = -1.6; else if (e.key === 'ArrowRight') vel = 1.6;
  });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) {
      var still = hover || near, target = still ? 0 : auto;
      vel += (target - vel) * Math.min(1, dt * (still ? 6 : 1.2));
      theta += vel * dt;
    }
    for (var i = 0; i < N; i++) {
      var a = theta + i * Math.PI * 2 / N;
      var x = cx + Rx * Math.cos(a), y = cy + Ry * Math.sin(a);
      var depth = (Math.sin(a) + 1) / 2;               // 0 = back, 1 = front
      var s = 0.68 + 0.32 * depth;
      var it = items[i];
      if (it === hover) s *= 1.12;
      it.style.transform = 'translate(' + (x - size / 2).toFixed(1) + 'px,' + (y - size / 2).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
      it.style.zIndex = depth > 0.5 ? 20 + Math.round(depth * 10) : 1 + Math.round(depth * 10);
      it.style.filter = depth < 0.5 && it !== hover ? 'brightness(' + (0.8 + depth * 0.4).toFixed(2) + ')' : 'none';
      // names: always the same size; above the worlds at the back, below the ones in front, so nothing covers them
      var t = Math.min(1, Math.max(0, (depth - 0.42) / 0.16)), up = -28 / s, down = size + 8;
      labels[i].style.transform = 'translate(-50%,' + (up + (down - up) * t).toFixed(1) + 'px) scale(' + (1 / s).toFixed(3) + ')';
      it.classList.toggle('front', depth > 0.82);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
