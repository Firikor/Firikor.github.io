/* 3D wheel of worlds orbiting the name. Drag, arrow keys, hover to pause. */
(function () {
  var stage = document.getElementById('orbit');
  if (!stage) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = Array.prototype.slice.call(stage.querySelectorAll('.planet'));
  var ring = stage.querySelector('.orbit-ring');
  var N = items.length, theta = Math.PI / 2, vel = reduce ? 0 : 0.12, auto = reduce ? 0 : 0.12;
  var Rx, Ry, cx, cy, size, hover = null;

  function layout() {
    var w = stage.clientWidth, h = stage.clientHeight;
    var narrow = w < 640;
    cx = w / 2; cy = h * (narrow ? 0.5 : 0.52);
    Rx = Math.min(w * (narrow ? 0.4 : 0.38), 560);
    Ry = Rx * (narrow ? 0.62 : 0.36);
    size = narrow ? Math.max(88, w * 0.24) : Math.min(190, Math.max(130, w * 0.12));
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
  addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft') vel = -1.6; else if (e.key === 'ArrowRight') vel = 1.6;
  });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) {
      var target = hover ? 0 : auto;
      vel += (target - vel) * Math.min(1, dt * (hover ? 6 : 1.2));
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
      it.style.filter = depth < 0.5 ? 'blur(' + ((0.5 - depth) * 2.4).toFixed(1) + 'px) brightness(' + (0.72 + depth * 0.56).toFixed(2) + ')' : 'none';
      it.classList.toggle('front', depth > 0.82);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
