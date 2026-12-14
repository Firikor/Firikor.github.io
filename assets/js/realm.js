/* Per-world overlay life for the immersive world pages. Runs on <canvas id="realm-fx"> above the shader. */
(function () {
  var body = document.body, m = /\br-(\w+)/.exec(body.className), world = m && m[1];
  var cv = document.getElementById('realm-fx');
  if (!world || !cv) return;
  var ctx = cv.getContext('2d');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, DPR = 1, mx = -1e4, my = -1e4;
  function R(a, b) { return a + Math.random() * (b - a); }
  addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; });

  var scene = {};

  /* ── professional: VHS clock in the bar + occasional tape jolts ── */
  scene.office = {
    init: function () {
      var el = document.getElementById('rbar-x');
      var MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      function p2(n) { return (n < 10 ? '0' : '') + n; }
      function tick() {
        var d = new Date(), h = d.getHours();
        el.textContent = (h < 12 ? 'AM ' : 'PM ') + p2(h % 12 || 12) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + '  ' + MON[d.getMonth()] + '.' + p2(d.getDate()) + ' ' + d.getFullYear();
      }
      tick(); setInterval(tick, 1000);
      if (!reduce) (function jolt() {
        setTimeout(function () { body.classList.add('jolt'); setTimeout(function () { body.classList.remove('jolt'); jolt(); }, 120 + Math.random() * 120); }, 5000 + Math.random() * 9000);
      })();
    },
    frame: function () {}
  };

  /* ── future: a probability tree; pulses choose a path and light it up ── */
  scene.future = (function () {
    var segs, root, pulses = [], seeds = [], motes = [], grow = 0, spawnT = 0, MAXD = 8, cache, cacheOk = false;
    function build() {
      segs = [];
      function br(x, y, ang, len, wid, d, par) {
        var s = { x1: x, y1: y, x2: x + Math.cos(ang) * len, y2: y + Math.sin(ang) * len, w: wid, d: d, kids: [], len: len, lit: 0 };
        segs.push(s); if (par) par.kids.push(s);
        if (d < MAXD) {
          var n = d < 2 ? 2 : (Math.random() < .25 ? 3 : 2);
          for (var i = 0; i < n; i++) {
            var sp = n === 2 ? (i ? 1 : -1) * R(.26, .55) : (i - 1) * R(.42, .62);
            br(s.x2, s.y2, ang + sp + R(-.08, .08), len * R(.72, .82), wid * .68, d + 1, s);
          }
          s.wts = s.kids.map(function () { return Math.random() + .15; });
        } else s.leaf = true;
        return s;
      }
      var base = Math.min(H * .19, W * .22);
      root = br(W / 2 + R(-10, 10), H + 6, -Math.PI / 2 + R(-.05, .05), base, Math.max(5, base * .09), 0, null);
      cache = document.createElement('canvas'); cache.width = W * DPR; cache.height = H * DPR; cacheOk = false;
      motes = []; for (var i = 0; i < 55; i++) motes.push({ x: R(0, W), y: R(0, H), r: R(.8, 2.2), p: R(0, 6.3), s: R(6, 18) });
    }
    function drawTree(c, g) {
      c.lineCap = 'round';
      segs.forEach(function (s) {
        var f = Math.max(0, Math.min(1, g * (MAXD + 1) - s.d)); if (!f) return;
        c.strokeStyle = 'rgba(70,48,26,' + (.92 - s.d * .05) + ')'; c.lineWidth = s.w;
        c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x1 + (s.x2 - s.x1) * f, s.y1 + (s.y2 - s.y1) * f); c.stroke();
        if (s.leaf && f >= 1) { c.fillStyle = 'rgba(143,191,90,.85)'; c.beginPath(); c.arc(s.x2, s.y2, 3.2, 0, 6.3); c.fill(); }
      });
      segs.forEach(function (s) {
        if (s.d > 0 && !s.leaf && g * (MAXD + 1) - s.d >= 1) { c.fillStyle = 'rgba(233,196,106,.85)'; c.beginPath(); c.arc(s.x2, s.y2, Math.max(1.2, s.w * .45), 0, 6.3); c.fill(); }
      });
    }
    function spawn() {
      var path = [root], s = root;
      while (!s.leaf) {
        var tot = s.wts.reduce(function (a, b) { return a + b; }, 0), r = Math.random() * tot, k = 0;
        while (r > s.wts[k]) { r -= s.wts[k]; k++; }
        s = s.kids[k]; path.push(s);
      }
      pulses.push({ path: path, i: 0, u: 0, hue: Math.random() < .2 ? 'cyan' : 'gold' });
    }
    return {
      init: build, resize: build,
      frame: function (dt, t) {
        if (grow < 1) { grow = reduce ? 1 : Math.min(1, grow + dt / 3.2); drawTree(ctx, grow); }
        else {
          if (!cacheOk) { var c2 = cache.getContext('2d'); c2.setTransform(DPR, 0, 0, DPR, 0, 0); drawTree(c2, 1); cacheOk = true; }
          ctx.drawImage(cache, 0, 0, W, H);
        }
        // lit trails
        ctx.lineCap = 'round';
        segs.forEach(function (s) {
          if (s.lit <= 0) return;
          s.lit = Math.max(0, s.lit - dt * .45);
          ctx.strokeStyle = 'rgba(255,215,106,' + s.lit + ')'; ctx.lineWidth = Math.max(1.5, s.w * .5);
          ctx.shadowColor = 'rgba(255,200,90,.9)'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
        });
        ctx.shadowBlur = 0;
        if (grow >= 1 && !reduce) { spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = R(.35, .9); } }
        for (var i = pulses.length - 1; i >= 0; i--) {
          var p = pulses[i], s = p.path[p.i];
          p.u += dt * 320 / s.len;
          while (p.u >= 1) {
            s.lit = 1; p.u -= 1; p.i++;
            if (p.i >= p.path.length) {
              for (var k = 0; k < 6; k++) seeds.push({ x: s.x2, y: s.y2, vx: R(-30, 30), vy: R(-50, -10), a: 1, hue: p.hue });
              seeds.push({ ring: 1, x: s.x2, y: s.y2, r: 2, a: 1, hue: p.hue });
              pulses.splice(i, 1); s = null; break;
            }
            s = p.path[p.i];
          }
          if (!s) continue;
          var x = s.x1 + (s.x2 - s.x1) * p.u, y = s.y1 + (s.y2 - s.y1) * p.u;
          var gr = ctx.createRadialGradient(x, y, 0, x, y, 16);
          gr.addColorStop(0, p.hue === 'cyan' ? 'rgba(220,255,250,1)' : 'rgba(255,250,220,1)');
          gr.addColorStop(.3, p.hue === 'cyan' ? 'rgba(120,230,220,.7)' : 'rgba(255,205,90,.7)');
          gr.addColorStop(1, 'rgba(255,200,90,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 16, 0, 6.3); ctx.fill();
        }
        for (i = seeds.length - 1; i >= 0; i--) {
          var e = seeds[i];
          if (e.ring) { e.r += dt * 60; e.a -= dt * 1.4; ctx.strokeStyle = 'rgba(255,225,140,' + Math.max(0, e.a) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.3); ctx.stroke(); }
          else { e.vy += dt * 12; e.vx += Math.sin(t * 2 + i) * dt * 20; e.x += e.vx * dt; e.y += e.vy * dt; e.a -= dt * .35;
            ctx.fillStyle = (e.hue === 'cyan' ? 'rgba(170,240,230,' : 'rgba(255,230,150,') + Math.max(0, e.a) + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, 1.8, 0, 6.3); ctx.fill(); }
          if (e.a <= 0) seeds.splice(i, 1);
        }
        motes.forEach(function (o) {
          o.y -= o.s * dt; o.x += Math.sin(t * .6 + o.p) * 10 * dt; if (o.y < -5) { o.y = H + 5; o.x = R(0, W); }
          ctx.fillStyle = 'rgba(255,240,200,' + (.35 + .3 * Math.sin(t * 2 + o.p)) + ')'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.3); ctx.fill();
        });
      }
    };
  })();

  /* ── games: pixel orbs drift toward the cursor; supply drops float down ── */
  scene.games = (function () {
    var orbs = [], drops = [], dropT = 3, P = 4;
    function px(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x / P) * P, Math.round(y / P) * P, w * P, h * P); }
    return {
      init: function () { for (var i = 0; i < 26; i++) orbs.push({ x: R(0, W), y: R(0, H), vx: 0, vy: R(-20, -8), p: R(0, 6) }); },
      frame: function (dt, t) {
        ctx.imageSmoothingEnabled = false;
        orbs.forEach(function (o) {
          var dx = mx - o.x, dy = my - o.y, d = Math.hypot(dx, dy);
          if (d < 160) { o.vx += dx / d * 260 * dt; o.vy += dy / d * 260 * dt; }
          o.vx *= .96; o.vy = o.vy * .96 + (-12) * .04;
          o.x += o.vx * dt + Math.sin(t + o.p) * .3; o.y += o.vy * dt;
          if (d < 14) { o.x = R(0, W); o.y = H + 10; o.vx = 0; }
          if (o.y < -10) { o.y = H + 10; o.x = R(0, W); }
          var a = .65 + .35 * Math.sin(t * 5 + o.p);
          px(o.x - P, o.y - P, 2, 2, 'rgba(200,255,80,' + a + ')');
          px(o.x, o.y - 2 * P, 1, 1, 'rgba(255,255,200,' + a + ')');
          px(o.x - 2 * P, o.y, 1, 1, 'rgba(120,220,40,' + a * .8 + ')');
        });
        if (!reduce) { dropT -= dt; if (dropT <= 0) { drops.push({ x: R(W * .08, W * .92), y: -80, sw: R(0, 6) }); dropT = R(7, 13); } }
        drops.forEach(function (d) {
          d.y += 34 * dt; var x = d.x + Math.sin(t * .9 + d.sw) * 18;
          ctx.save(); ctx.translate(Math.round(x / P) * P, Math.round(d.y / P) * P); ctx.rotate(Math.sin(t * .9 + d.sw) * .06);
          var cols = ['#ff4fd8', '#fff', '#3fb8ff', '#fff', '#ff4fd8'];
          for (var i = 0; i < 5; i++) ctx.fillStyle = cols[i], ctx.fillRect(-40 + i * 16, -64 + (i === 0 || i === 4 ? 8 : 0), 16, 12);
          ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-36, -52, 2, 40); ctx.fillRect(34, -52, 2, 40); ctx.fillRect(-1, -52, 2, 40);
          ctx.fillStyle = '#7a4a1e'; ctx.fillRect(-16, -14, 32, 28); ctx.fillStyle = '#a8692c'; ctx.fillRect(-12, -10, 24, 20);
          ctx.fillStyle = '#ffd43b'; ctx.fillRect(-16, -2, 32, 4); ctx.fillRect(-2, -14, 4, 28);
          ctx.restore();
        });
        drops = drops.filter(function (d) { return d.y < H + 100; });
      }
    };
  })();

  /* ── hobbies: butterflies, petals, a kite on a long string, notes on the breeze ── */
  scene.hobbies = (function () {
    var flies = [], petals = [], notes = [], noteT = 1, tail = [];
    var COLS = [['#ff5d8f', '#ffb3c8'], ['#ffb03b', '#ffe14d'], ['#3fb8ff', '#b8e6ff'], ['#a86bff', '#e0c8ff'], ['#5fd068', '#c9f0cf']];
    return {
      init: function () {
        for (var i = 0; i < 7; i++) flies.push({ x: R(0, W), y: R(H * .2, H * .9), a: R(0, 6.3), sp: R(30, 60), p: R(0, 9), c: COLS[i % COLS.length], s: R(.7, 1.2) });
        for (i = 0; i < 26; i++) petals.push({ x: R(0, W), y: R(0, H), r: R(0, 6.3), vr: R(-2, 2), s: R(3, 6), c: ['#ffd0dc', '#fff3b0', '#ffffff', '#ffc3a0'][i % 4] });
      },
      frame: function (dt, t) {
        // kite
        var kx = W * .82 + Math.sin(t * .5) * 30, ky = H * .16 + Math.sin(t * .8) * 14, kr = Math.sin(t * .7) * .15;
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(kx, ky + 30); ctx.quadraticCurveTo(W * .7, H * .6, W * .45, H + 10); ctx.stroke();
        tail.unshift({ x: kx, y: ky + 30 }); if (tail.length > 40) tail.pop();
        ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 2; ctx.beginPath();
        tail.forEach(function (p, i) { var x = p.x - i * 2.2 + Math.sin(t * 4 - i * .4) * i * .25, y = p.y + i * 3; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
        for (var i = 6; i < tail.length; i += 7) { var p = tail[i], x = p.x - i * 2.2 + Math.sin(t * 4 - i * .4) * i * .25, y = p.y + i * 3;
          ctx.fillStyle = ['#ffe14d', '#3fb8ff', '#5fd068', '#a86bff', '#ffb03b'][(i / 7 | 0) % 5]; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x, y - 4); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 4); ctx.fill(); }
        ctx.save(); ctx.translate(kx, ky); ctx.rotate(kr);
        ctx.fillStyle = '#ff5d8f'; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(24, 0); ctx.lineTo(0, 0); ctx.fill();
        ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(-24, 0); ctx.lineTo(0, 0); ctx.fill();
        ctx.fillStyle = '#3fb8ff'; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(0, 30); ctx.lineTo(0, 0); ctx.fill();
        ctx.fillStyle = '#5fd068'; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(0, 30); ctx.lineTo(0, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(80,50,30,.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, 30); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke();
        ctx.restore();
        // petals
        petals.forEach(function (o) {
          o.x += (24 + Math.sin(t + o.r) * 10) * dt; o.y += (16 + Math.cos(t * .7 + o.r) * 8) * dt; o.r += o.vr * dt;
          if (o.x > W + 10) o.x = -10; if (o.y > H + 10) o.y = -10;
          ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.r); ctx.scale(1, Math.abs(Math.sin(t * 2 + o.r)) * .6 + .4);
          ctx.fillStyle = o.c; ctx.globalAlpha = .85; ctx.beginPath(); ctx.ellipse(0, 0, o.s, o.s * .55, 0, 0, 6.3); ctx.fill(); ctx.restore();
        });
        ctx.globalAlpha = 1;
        // butterflies
        flies.forEach(function (b) {
          var dx = mx - b.x, dy = my - b.y, d = Math.hypot(dx, dy);
          b.a += (Math.sin(t * .9 + b.p) * .9 + (d < 120 ? (Math.atan2(-dy, -dx) - b.a) * .02 : 0)) * dt * 2;
          b.x += Math.cos(b.a) * b.sp * dt; b.y += Math.sin(b.a) * b.sp * dt + Math.sin(t * 6 + b.p) * .6;
          if (b.x < -30) b.x = W + 30; if (b.x > W + 30) b.x = -30; if (b.y < -30) b.y = H + 30; if (b.y > H + 30) b.y = -30;
          var f = Math.abs(Math.sin(t * 14 + b.p));
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a + Math.PI / 2); ctx.scale(b.s, b.s);
          [-1, 1].forEach(function (sd) {
            ctx.save(); ctx.scale(sd * (.25 + .75 * f), 1);
            ctx.fillStyle = b.c[0]; ctx.beginPath(); ctx.ellipse(7, -5, 8, 6, -.5, 0, 6.3); ctx.fill();
            ctx.fillStyle = b.c[1]; ctx.beginPath(); ctx.ellipse(6, 5, 5, 4, .5, 0, 6.3); ctx.fill();
            ctx.restore();
          });
          ctx.fillStyle = '#2a2620'; ctx.fillRect(-1, -8, 2, 16); ctx.restore();
        });
        // notes
        if (!reduce) { noteT -= dt; if (noteT <= 0) { notes.push({ x: R(W * .1, W * .9), y: H + 20, g: Math.random() < .5 ? '♪' : '♫', a: 1, p: R(0, 6), c: COLS[(Math.random() * 5) | 0][0] }); noteT = R(1.2, 2.6); } }
        ctx.font = '28px serif'; ctx.textAlign = 'center';
        for (i = notes.length - 1; i >= 0; i--) {
          var n = notes[i]; n.y -= 40 * dt; n.x += Math.sin(t * 2 + n.p) * 30 * dt; n.a -= dt * .12;
          ctx.globalAlpha = Math.max(0, n.a); ctx.fillStyle = n.c; ctx.fillText(n.g, n.x, n.y);
          if (n.a <= 0) notes.splice(i, 1);
        }
        ctx.globalAlpha = 1;
      }
    };
  })();

  /* ── learning: floating candles and drifting sparks ── */
  scene.learning = (function () {
    var candles = [], sparks = [];
    return {
      init: function () {
        candles = []; var n = Math.round(Math.max(14, Math.min(34, W / 45)));
        for (var i = 0; i < n; i++) { var z = R(.35, 1); candles.push({ x: R(0, W), y: R(H * .04, H * .75), z: z, p: R(0, 6.3), h: R(26, 44) }); }
        candles.sort(function (a, b) { return a.z - b.z; });
        sparks = []; for (i = 0; i < 40; i++) sparks.push({ x: R(0, W), y: R(0, H), p: R(0, 6.3), s: R(4, 14) });
      },
      resize: function () { this.init(); },
      frame: function (dt, t) {
        sparks.forEach(function (o) {
          o.y -= o.s * dt; o.x += Math.sin(t * .5 + o.p) * 6 * dt; if (o.y < 0) { o.y = H; o.x = R(0, W); }
          ctx.fillStyle = 'rgba(255,230,160,' + (.25 + .35 * Math.sin(t * 3 + o.p) ** 2) + ')'; ctx.fillRect(o.x, o.y, 1.6, 1.6);
        });
        candles.forEach(function (c) {
          var s = c.z, x = c.x + ((mx > -1e3 ? mx : W / 2) - W / 2) * -.02 * s, y = c.y + Math.sin(t * .8 + c.p) * 8 * s;
          var w = 8 * s, h = c.h * s, fl = 1 + .15 * Math.sin(t * 13 + c.p) + .1 * Math.sin(t * 23 + c.p * 2);
          var g = ctx.createRadialGradient(x, y - h / 2 - 6 * s, 0, x, y - h / 2 - 6 * s, 60 * s);
          g.addColorStop(0, 'rgba(255,200,110,' + .35 * s + ')'); g.addColorStop(1, 'rgba(255,170,80,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - h / 2 - 6 * s, 60 * s, 0, 6.3); ctx.fill();
          var bg = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
          bg.addColorStop(0, 'rgba(200,180,140,' + (.5 + .5 * s) + ')'); bg.addColorStop(.5, 'rgba(255,246,222,' + (.5 + .5 * s) + ')'); bg.addColorStop(1, 'rgba(170,150,110,' + (.5 + .5 * s) + ')');
          ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - h / 2, w, h);
          ctx.fillStyle = 'rgba(255,246,222,' + (.5 + .5 * s) + ')'; ctx.beginPath(); ctx.ellipse(x - w * .2, y - h / 2 + 3 * s, w * .18, 5 * s, 0, 0, 6.3); ctx.fill();
          ctx.save(); ctx.translate(x, y - h / 2 - 2 * s); ctx.scale(s, s * fl);
          ctx.fillStyle = 'rgba(255,170,60,.9)'; ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(6, -4, 0, 0); ctx.quadraticCurveTo(-6, -4, 0, -16); ctx.fill();
          ctx.fillStyle = 'rgba(255,250,220,1)'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(3, -3, 0, 0); ctx.quadraticCurveTo(-3, -3, 0, -10); ctx.fill();
          ctx.restore();
        });
      }
    };
  })();

  /* ── stories: embers rise; a dragon crosses the dusk now and then ── */
  scene.stories = (function () {
    var embers = [], dragon = null, dT = 4;
    function drawDragon(x, y, s, dir, f, t) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s);
      ctx.fillStyle = 'rgba(18,8,22,.92)';
      function wing(sc, off) {
        ctx.save(); ctx.translate(off, 0); ctx.scale(sc, sc);
        ctx.beginPath(); ctx.moveTo(12, -3); ctx.quadraticCurveTo(4, -44 * f, -18, -66 * f - 4);
        ctx.quadraticCurveTo(-24, -44 * f, -36, -42 * f); ctx.quadraticCurveTo(-28, -26 * f, -34, -20 * f);
        ctx.quadraticCurveTo(-20, -12 * f, -14, -3); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = .7; wing(.82, 6); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(0, -9, 30, -2); ctx.quadraticCurveTo(0, 9, -30, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(26, -3); ctx.quadraticCurveTo(42, -15, 54, -13); ctx.lineTo(64, -9); ctx.lineTo(53, -6); ctx.quadraticCurveTo(42, -5, 28, 3); ctx.fill();
      ctx.beginPath(); ctx.moveTo(54, -13); ctx.lineTo(50, -20); ctx.lineTo(57, -14); ctx.fill();
      var tw = Math.sin(t * 3) * 6;
      ctx.beginPath(); ctx.moveTo(-28, -2); ctx.quadraticCurveTo(-60, 6 + tw, -92, -4 - tw * .5); ctx.lineTo(-100, -9); ctx.lineTo(-95, 1); ctx.quadraticCurveTo(-60, 12 + tw, -28, 4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, 5); ctx.lineTo(0, 14); ctx.lineTo(8, 6); ctx.moveTo(-14, 5); ctx.lineTo(-18, 13); ctx.lineTo(-10, 5); ctx.fill();
      wing(1, 0);
      ctx.restore();
    }
    return {
      init: function () { for (var i = 0; i < 60; i++) embers.push({ x: R(0, W), y: R(0, H), s: R(14, 40), p: R(0, 6.3), r: R(.8, 2) }); },
      frame: function (dt, t) {
        embers.forEach(function (e) {
          e.y -= e.s * dt; e.x += Math.sin(t * 1.3 + e.p) * 14 * dt; if (e.y < -5) { e.y = H + 5; e.x = R(0, W); }
          var a = .35 + .45 * Math.sin(t * 4 + e.p) ** 2;
          ctx.fillStyle = 'rgba(255,150,60,' + a + ')'; ctx.shadowColor = 'rgba(255,120,40,.9)'; ctx.shadowBlur = 6;
          ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.3); ctx.fill();
        });
        ctx.shadowBlur = 0;
        if (reduce) return;
        if (!dragon) { dT -= dt; if (dT <= 0) { var dir = Math.random() < .5 ? 1 : -1; dragon = { dir: dir, x: dir > 0 ? -160 : W + 160, y: R(H * .12, H * .4), s: R(.7, 1.3), v: R(90, 150), p: R(0, 6) }; } }
        else {
          dragon.x += dragon.dir * dragon.v * dt;
          var f = Math.sin(t * 4.2 + dragon.p);
          drawDragon(dragon.x, dragon.y + Math.sin(t * 1.2) * 14 - f * 4, dragon.s, dragon.dir, f, t);
          if (dragon.x < -200 || dragon.x > W + 200) { dragon = null; dT = R(10, 20); }
        }
      }
    };
  })();

  var S = scene[world]; if (!S) return;
  function size() {
    DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  size(); S.init();
  addEventListener('resize', function () { size(); if (S.resize) S.resize(); });
  var last = performance.now(), t = 0;
  function loop(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (!document.hidden) { ctx.clearRect(0, 0, W, H); S.frame(dt, t); }
    if (!reduce) requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
