/* Elysium: the pages of the atlas beyond the valley (v33). The whole island on one sheet, and closer sheets painted as you look closer, a few rows at a time.
   Where you have not been is bare paper. What somebody has told you about is drawn faintly until you have stood in front of it. Used by the map in elysium-shell.js. */
(function () {
  'use strict';
  var G = function () { return window.ELY_GEO; }, PIC = window.ELY_PIC;
  var INK = { city: [196, 182, 170], edge: [160, 172, 116], hollows: [168, 156, 142], jungle: [118, 160, 122], grove: [190, 164, 104], heart: [128, 172, 158], downs: [170, 182, 118], steppe: [208, 192, 122], pine: [128, 152, 116], crag: [170, 156, 140], snow: [232, 233, 228], marsh: [140, 152, 118], dunes: [228, 194, 134], wilds: [110, 158, 104], glass: [224, 216, 220], ash: [128, 112, 108], sea: [150, 160, 120] };
  /* ───── paper ───── */
  var sheets = {}, queue = [], busy = false, use = 0, wake = null;
  function sheet(key, x0, z0, size, n) { var s = sheets[key]; if (!s) { s = sheets[key] = { key: key, x: x0, z: z0, size: size, n: n, row: 0, prev: null, cv: document.createElement('canvas') }; s.cv.width = s.cv.height = n; queue.push(s); if (!busy) { busy = true; setTimeout(paint, 0); } trim(); } s.use = ++use; return s; }
  function trim() { var L = Object.keys(sheets).filter(function (k) { return k !== 'all'; }); if (L.length > 48) L.sort(function (a, b) { return sheets[a].use - sheets[b].use; }).slice(0, L.length - 40).forEach(function (k) { var i = queue.indexOf(sheets[k]); if (i >= 0) queue.splice(i, 1); delete sheets[k]; }); }
  function paint(all) {
    var t0 = performance.now(), ms = all === 1 ? 1e9 : document.querySelector('.map-cv') ? 15 : 4; while (queue.length && performance.now() - t0 < ms) { queue.sort(function (a, b) { return b.use - a.use; }); var s = queue[0]; row(s); if (++s.row >= s.n) { queue.shift(); if (wake) wake(); } else if (s.row % 40 === 0 && wake) wake(); }
    if (queue.length) setTimeout(paint, 9); else busy = false;
  }
  function row(s) {
    var g = G(), R = s.n, px = s.size / R, x = s.cv.getContext('2d'), img = x.createImageData(R, 1), H = new Float32Array(R), wz = s.z + (s.row + 0.5) * px, fine = px < 12, lim = g.LIMIT + 200, f = 7 / Math.sqrt(px);
    for (var i = 0; i < R; i++) {
      var wx = s.x + (i + 0.5) * px, out = Math.abs(wx) > lim || Math.abs(wz) > lim, y = H[i] = out ? -30 : g.height(wx, wz), o = i * 4, up = s.prev ? s.prev[i] : y, lf = i ? H[i - 1] : y, c, sh;
      if (y < 0) { var dp = Math.min(1, -y / 14); c = [118 - 40 * dp, 160 - 46 * dp, 170 - 38 * dp]; sh = up >= 0 || lf >= 0 ? 0.5 : 1; if (((s.row + Math.round(Math.sin(i / 9) * 2)) % 11) === 0 && dp > 0.4) sh *= 1.07; }
      else { var j = px * 3; c = INK[g.zoneAt(wx + (g.hash2(i, s.row) - 0.5) * j, wz + (g.hash2(s.row, i) - 0.5) * j)] || INK.downs; sh = Math.max(0.52, Math.min(1.3, 0.96 + ((y - up) + (y - lf)) * 0.016 * f)); var st = px > 30 ? 80 : px > 12 ? 40 : 20; if (Math.floor(y / st) !== Math.floor(up / st) || Math.floor(y / st) !== Math.floor(lf / st)) sh *= 0.9; sh *= 0.97 + 0.06 * g.hash2(i, s.row); if (up < 0 || lf < 0) sh *= 0.45; if (fine && g.outerPathDist && !g.isHome(wx, wz) && g.deckAt(wx, wz) != null) sh *= 0.8; }
      img.data[o] = c[0] * sh; img.data[o + 1] = c[1] * sh; img.data[o + 2] = c[2] * sh; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, s.row); s.prev = H;
  }
  var boxes = null;
  function roads() { if (boxes) return boxes; boxes = (G().OUTER_ROADS || []).map(function (r) { var a = 1e9, b = -1e9, c = 1e9, d = -1e9; r.P.forEach(function (p) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return { P: r.P, r: r, b: [a, c, b, d] }; }); return boxes; }
  /* the page itself. v: { x0, z0, x1, z1 } in metres, k pixels to a metre */
  function under(ctx, X, Y, k, v, again, mini) {
    wake = again || wake; var R = G().REACH, put = function (s) { ctx.drawImage(s.cv, X(s.x), Y(s.z), s.size * k, s.size * k); }, outside = v.x0 < -850 || v.x1 > 850 || v.z0 < -850 || v.z1 > 850; if (!outside) return;
    if (!mini) put(sheet('all', -R, -R, R * 2, 680)); [[k > 0.05 && !mini, 6460, 340], [k > 0.2, 1700, 340]].forEach(function (L) { if (!L[0]) return; var S = L[1]; for (var j = Math.max(0, Math.floor((v.z0 + R) / S)); j <= Math.min(2 * R / S - 1, Math.floor((v.z1 + R) / S)); j++) for (var i = Math.max(0, Math.floor((v.x0 + R) / S)); i <= Math.min(2 * R / S - 1, Math.floor((v.x1 + R) / S)); i++) { if (S === 1700 && i === 9 && j === 9) continue; put(sheet(S + ':' + i + ',' + j, -R + i * S, -R + j * S, S, L[2])); } });
    var st = k < 0.035 ? 9 : k < 0.12 ? 4 : k < 0.5 ? 2 : 1; [['rgba(70,46,28,.55)', Math.max(1.5, Math.min(4, k * 4 + 1.4))], ['#e2cda0', Math.max(0.8, Math.min(3, k * 3 + 0.7))]].forEach(function (q) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); roads().forEach(function (r) { if (r.b[0] > v.x1 || r.b[2] < v.x0 || r.b[1] > v.z1 || r.b[3] < v.z0) return; for (var i = 0; i < r.P.length; i += st) { var p = r.P[i]; if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); } var e = r.P[r.P.length - 1]; ctx.lineTo(X(e[0]), Y(e[1])); }); ctx.stroke(); });
  }
  /* ───── where you have been ───── a bit for every 212 m, kept in this browser */
  var N = 152, C = 212.5, bits = null, who = null, dirty = 0, cv = null, cvAt = 0, cvN = -1, n = 0;
  function load(id) { if (who === id && bits) return; who = id; bits = new Uint8Array(N * N / 8); n = 0; try { var t = atob(localStorage.getItem('ely.wide.' + id) || ''); for (var i = 0; i < t.length && i < bits.length; i++) { bits[i] = t.charCodeAt(i); if (bits[i]) n++; } } catch (e) { /* a new page */ } cvN = -1; }
  function get(i, j) { if (i < 0 || j < 0 || i >= N || j >= N) return false; var q = j * N + i; return !!(bits[q >> 3] & (1 << (q & 7))); }
  function reveal(id, x, z, r) { load(id); r = r || 3; var ci = Math.floor((x + G().REACH) / C), cj = Math.floor((z + G().REACH) / C); for (var j = cj - r; j <= cj + r; j++) for (var i = ci - r; i <= ci + r; i++) { if (i < 0 || j < 0 || i >= N || j >= N || (i - ci) * (i - ci) + (j - cj) * (j - cj) > r * r + 0.5 || get(i, j)) continue; var q = j * N + i; bits[q >> 3] |= 1 << (q & 7); dirty++; n++; } if (dirty > 5) { dirty = 0; try { localStorage.setItem('ely.wide.' + id, btoa(String.fromCharCode.apply(null, bits))); } catch (e) { /* full: it is only the drawing */ } } }
  function veil(ctx, X, Y, k, id) {
    load(id); if (!cv || cvN !== n && Date.now() - cvAt > 900) { cv = cv || document.createElement('canvas'); cv.width = cv.height = N; cvAt = Date.now(); cvN = n; var x = cv.getContext('2d'), img = x.createImageData(N, N); for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var o = (j * N + i) * 4, home = i >= 72 && i < 80 && j >= 72 && j < 80; img.data[o] = 186; img.data[o + 1] = 166; img.data[o + 2] = 126; img.data[o + 3] = home || get(i, j) ? 0 : 255; } x.putImageData(img, 0, 0); }
    ctx.globalAlpha = 0.62; ctx.drawImage(cv, X(-G().REACH), Y(-G().REACH), G().REACH * 2 * k, G().REACH * 2 * k); ctx.globalAlpha = 1;
  }
  /* ───── what is on it ───── [place, picture, name, weight, faint] */
  function places(kit, k, v) {
    var g = G(), L = window.ELY_LANDS, found = (kit.found || []).concat(kit.wells || []), told = kit.told || [], out = [], seen = {};
    found.concat(told).forEach(function (id) { if (seen[id]) return; seen[id] = 1; var p = g.outerPlace(id); if (!p || p.kind === 'cache' || p.x < v.x0 || p.x > v.x1 || p.z < v.z0 || p.z > v.z1) return; var got = found.indexOf(id) >= 0, king = p.sight === 'lair', dead = king && (kit.kings || {})[p.land]; if (k < 0.045 && p.kind === 'sight' && !king) return; if (k < 0.07 && p.kind === 'well') return; if (p.inTown && k < 1.2) return;
      out.push([p, king ? (dead ? 'fallen' : 'king') : p.kind === 'town' ? 'town-' + p.zone : p.kind === 'well' ? 'well' : p.sight, king ? (L.king(p.land) || {}).name : p.name, p.kind === 'town' ? 0 : king ? 1 : 2, !got]); });
    return out;
  }
  function lands(kit, k, id) { load(id); var g = G(); if (k > 0.3) return []; var know = {}; (kit.found || []).concat(kit.told || []).forEach(function (q) { var p = g.outerPlace(q); if (p) know[p.land] = 1; }); return g.LANDS.filter(function (l) { return l.biome !== 'sea' && !l.home && (know[l.id] || get(Math.floor((l.x + g.REACH) / C), Math.floor((l.z + g.REACH) / C))); }).map(function (l) { return [l.name, l.x, l.town ? (l.town.z > l.z ? l.z - 520 : l.z + 640) : l.z]; }); }
  window.ELY_ATLAS = { under: under, veil: veil, reveal: reveal, places: places, lands: lands, INK: INK, busy: function () { return queue.length; }, rush: function () { paint(1); }, seen: function (id, x, z) { load(id); return get(Math.floor((x + G().REACH) / C), Math.floor((z + G().REACH) / C)); } };
})();
