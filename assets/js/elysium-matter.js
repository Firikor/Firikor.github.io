/* Elysium matter (v14): what the world is made of, and what happens to it.
   There is no list of tricks here. Matter has measured properties; a cast puts energy into matter; the laws below run, ten times a second.
   Runs in the browser (live) and on the server (a replay of the same casts, tick by tick), so it must stay free of Math.random and clocks.
     ground   columns of 1 m²: a soil, water and ice lying in it (kg), dry growth on it (kg), how far it has been broken up (m)
     rocks    loose round stones in sockets: they start, roll, hit and split
     bodies   whoever is standing there: heat at the skin, blows, current, sinking
   Laws: E = m·c·ΔT + m·L; ignition when matter is dry and past its flash point; fire feeds on 15–17 MJ/kg and heats its neighbours;
   ½mv² against the height of a socket; rolling down a slope at 5/7·g·sin θ; ∇·(σ∇V) = 0 for current; a foot sinks when its pressure beats the ground. */
(function (root) {
  'use strict';
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, G = function () { return root.ELY_GEO; }, g = 9.81, T0 = 290, DT = 0.1, HP_J = 55;
  /* rho kg/m³ · c J/kg·K · sig S/m (dry, soaked) · cut J/kg to break loose · bear Pa it carries when sound · hold: share of its volume that water can fill
     ign K it catches at · H J/kg it gives burning · tau s it takes to burn · melt, boil K · Lf, Lv J/kg */
  var MAT = {
    stone: { name: 'Stone', rho: 2900, c: 840, sig: [1e-4, 1e-3], cut: 120, bear: 2e7, hold: 0.02, melt: 1450, need: 5, what: 'basalt, scree and gravel: heavy, brittle, slow to warm' },
    loam: { name: 'Loam', rho: 1500, c: 1100, sig: [0.004, 0.04], cut: 35, bear: 1.6e5, hold: 0.4, need: 4, what: 'dark topsoil: firm when dry, soft when broken and wet' },
    clay: { name: 'Clay', rho: 1800, c: 1000, sig: [0.02, 0.09], cut: 90, bear: 2.4e5, hold: 0.45, need: 8, what: 'close-grained; holds water and carries current well' },
    sand: { name: 'Sand', rho: 1600, c: 800, sig: [5e-4, 0.01], cut: 15, bear: 1.2e5, hold: 0.38, need: 4, what: 'loose grains: no hold on themselves, and quick when soaked' },
    peat: { name: 'Peat', rho: 1100, c: 1900, sig: [0.02, 0.07], cut: 25, bear: 6e4, hold: 0.7, need: 8, what: 'half-rotted plants, always wet; it hardly carries a man' },
    water: { name: 'Water', rho: 1000, c: 4186, sig: [0.05, 0.05], melt: 273, boil: 373, Lf: 3.34e5, Lv: 2.26e6, need: 4, what: 'takes more heat than anything here, and lets current through to whatever stands in it' },
    wood: { name: 'Wood', rho: 650, c: 1700, sig: [1e-6, 1e-3], ign: 573, H: 1.6e7, tau: 240, need: 6, what: 'fallen, dry timber: slow to catch, and then it does not stop' },
    grass: { name: 'Dry growth', rho: 60, c: 1500, sig: [1e-6, 1e-3], ign: 553, H: 1.5e7, tau: 14, need: 3, what: 'last year’s grass and bracken: a few grams well alight are enough' }
  };
  var SOIL = { loam: 'loam', yard: 'sand', path: 'loam', sand: 'sand', peat: 'peat', clay: 'clay', gravel: 'stone', scree: 'stone', rock: 'stone' };
  var FEED = 0.22, AROUND = 0.1, LOSS = 900; // of a fire's power: into its own unburnt fuel; into each m² beside it (8 of them share it); what a warm m² loses to the air, W
  /* what a body is: how much ground it stands on (m²/kg^⅔), how readily its skin takes fire */
  var BODY = { humanoid: [0.0018, 1], wolves: [0.0015, 1.1], raptors: [0.0013, 0.9], ents: [0.0022, 1.8], vines: [0.02, 1.6], serpents: [0.01, 1], wyverns: [0.0016, 0.5], swarms: [0.05, 1.4], malformed: [0.0018, 1] };

  function h2(a, b) { return G().hash2(a, b); }
  function noise(x, z, s) { x = x / s; z = z / s; var i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    var o = Math.round(s * 977); return (h2(i + o, j) * (1 - u) + h2(i + 1 + o, j) * u) * (1 - v) + (h2(i + o, j + 1) * (1 - u) + h2(i + 1 + o, j + 1) * u) * v; }
  var GROW = { edge: [0.55, 0.45, 0.06], grove: [0.6, 0.45, 0.08], heart: [0.4, 0.5, 0.1], hollows: [0.3, 0.68, 0.04], jungle: [0.7, 0.55, 0.6], downs: [0.6, 0.42, 0.09], steppe: [0.8, 0.28, 0.04], pine: [0.35, 0.55, 0.1], crag: [0.2, 0.75, 0.05], marsh: [0.7, 0.45, 0.8], wilds: [0.8, 0.4, 0.6], dunes: [0.2, 0.9, 0.03], ash: [0.15, 0.85, 0.02], snow: [0.15, 0.85, 0.3] }; // kg/m², how patchy, water per kg
  var SOAK = { edge: 0.76, grove: 0.77, heart: 0.76, hollows: 0.84, jungle: 0.62, downs: 0.8, steppe: 0.88, pine: 0.78, crag: 0.86, marsh: 0.42, wilds: 0.64, dunes: 2, glass: 0.7, ash: 0.95, snow: 0.9 }; // where noise passes this, water stands
  /* the untouched world at one square metre: a pure function of the place */
  function base(i, j) {
    var x = i + 0.5, z = j + 0.5, zone = G().zoneAt(x, z), y = G().height(x, z), o = { soil: 'stone', y: y, W: 0, ice: 0, F: 0, F0: 0, fuel: 'grass', wet: 0, fi: 0, H: 0, dug: 0, T: T0, ash: 0, paved: 0 };
    if (zone === 'city') { var tp = G().place('training'); if (tp && Math.hypot(x - tp.x, z - tp.z) < 12) { o.soil = 'sand'; return o; } o.paved = 1; return o; }
    if (G().onStair && G().onStair(x, z)) { o.paved = 1; return o; }
    var D = root.ELY_DIG, gr = D && D.ground(x, z); if (gr && gr.ok) o.soil = SOIL[D.layers(gr)[0].soil] || 'loam'; else if (y < 0.15) o.soil = 'sand';
    var cap = MAT[o.soil].hold * 100; // kg in the top 10 cm
    if (y < 0) { o.W = cap + clamp(-y, 0.02, 3) * 1000; return o; }
    var n = noise(x, z, 9), wet = SOAK[zone] || 0.7, GR = GROW[zone];
    o.W = cap * clamp(0.12 + (o.soil === 'peat' ? 0.5 : 0) + 0.5 * Math.max(0, n - wet + 0.15) / 0.15 * 0.6, 0, 1);
    if (n > wet) o.W = cap + (n - wet) / (1 - wet) * 160; // a pool, up to 16 cm deep
    else if (GR && !(gr && gr.path)) { var p = noise(x + 300, z - 90, 13); if (p > GR[1]) { o.F = o.F0 = GR[0] * clamp((p - GR[1]) / 0.18, 0.25, 1) * (0.75 + 0.5 * h2(i, j)); o.wet = GR[2]; } }
    var L = log(Math.floor(i / 14), Math.floor(j / 14)); if (L && Math.abs(L.x - x) < 0.9 && Math.abs(L.z - z) < 0.9 && o.W <= cap) { o.F = o.F0 = L.kg / 4; o.fuel = 'wood'; o.wet = zone === 'jungle' ? 0.5 : 0.12; }
    return o;
  }
  /* ───── weather (v15) ───── the same for everyone at one time: a wind that veers, rain that comes and goes, and how wet it has left things */
  function wind(x, z, now) { var K = root.ELY_CAMP, U = K && K.windAt ? K.windAt(x, z, now) : 2.5, q = now / 9e5, i = Math.floor(q), f = q - i, a = h2(i, 911) * 6.283, b = h2(i + 1, 911) * 6.283, d = ((b - a + 9.425) % 6.283) - 3.1416; f = f * f * (3 - 2 * f); a += d * f; U *= 0.7 + 1.1 * rain(now); return { x: Math.cos(a) * U, z: Math.sin(a) * U, U: U }; }
  function rain(now) { var q = now / 6e5, i = Math.floor(q), f = q - i, a = h2(i % 100003, 417), b = h2((i + 1) % 100003, 417); f = f * f * (3 - 2 * f); return clamp((a + (b - a) * f - 0.66) / 0.24, 0, 1); } // 0 to 1; 1 is a downpour, 30 mm an hour
  function damp(now) { var w = 0; for (var k = 0; k < 9; k++) w += rain(now - k * 3e5) * Math.exp(-k / 3.5) * 0.16; return Math.min(0.9, w); } // kg of water in a kg of dead grass: it dries again in half an hour
  /* one fallen log to some squares of 14 m, one loose rock to some squares of 11 m */
  function log(a, b) { if (h2(a * 7 + 5, b * 13 + 1) > 0.3) return null; var x = a * 14 + 3 + Math.floor(h2(a, b * 3) * 8), z = b * 14 + 3 + Math.floor(h2(a * 3, b) * 8), zone = G().zoneAt(x, z); if (zone === 'city' || zone === 'hollows' || G().height(x, z) < 0.6 || G().pathDist(x, z) < 4 || (G().onStair && G().onStair(x, z))) return null; return { x: x, z: z, kg: 25 + 60 * h2(a + 9, b), rot: h2(a, b + 4) * 6.283 }; }
  var RP = { hollows: 0.62, edge: 0.3, grove: 0.24, heart: 0.26, jungle: 0.12, downs: 0.2, steppe: 0.1, pine: 0.24, crag: 0.66, snow: 0.3, marsh: 0.08, dunes: 0.08, wilds: 0.14, glass: 0.2, ash: 0.6 };
  function rockAt(a, b) {
    var x = a * 11 + 1.5 + h2(a * 5 + 2, b) * 8, z = b * 11 + 1.5 + h2(a, b * 5 + 2) * 8, zone = G().zoneAt(x, z); if (!(h2(a * 11 + 3, b * 17 + 7) < (RP[zone] || 0)) || G().height(x, z) < 0.4 || (G().isHome ? G().isHome(x, z) && Math.max(Math.abs(x), Math.abs(z)) > 740 && !(G().passAt(x, z) > 0.5) : Math.max(Math.abs(x), Math.abs(z)) > 740)) return null;
    if (G().pathDist(x, z) < 3.5 || (G().onStair && G().onStair(x, z)) || (G().isHome && !G().isHome(x, z) ? G().placesNear(x, z, 80).some(function (p) { return Math.hypot(p.x - x, p.z - z) < (p.clear || 11); }) : G().allPlaces().some(function (p) { return Math.hypot(p.x - x, p.z - z) < 11; }))) return null;
    var r = 0.17 + 0.6 * Math.pow(h2(a + 31, b - 17), 2.4), crack = Math.pow(h2(a - 5, b + 77), 2) * 0.85;
    return { id: a + ',' + b, x: x, z: z, y: G().height(x, z), r: r, m: 4 / 3 * Math.PI * r * r * r * MAT.stone.rho, vx: 0, vz: 0, vy: 0, seat: r * (0.03 + 0.12 * h2(a, b + 200)), crack: crack, live: 0, hit: {} };
  }
  function split(r) { return 55 * r.m * (1 - r.crack); } // J still needed to break it: about 55 J a kilogram when sound

  function World(o) {
    o = o || {}; var cells = new Map(), act = new Set(), rocks = new Map(), rolling = [], S = { n: 0, now: o.now || 0, damp: 0, W: { x: 0, z: 0, U: 0 }, trees: new Map(), cells: cells, rocks: rocks, act: act, ev: [], blocked: o.blocked || null };
    var K = function (i, j) { return (i + 20000) * 40000 + j + 20000; };
    function cell(i, j) { var k = K(i, j), c = cells.get(k); if (!c) { c = base(i, j); c.i = i; c.j = j; c.k = k; cells.set(k, c); } return c; }
    var at = function (x, z) { return cell(Math.floor(x), Math.floor(z)); };
    function rocksNear(x, z, R) { var out = []; for (var a = Math.floor((x - R) / 11); a <= Math.floor((x + R) / 11); a++) for (var b = Math.floor((z - R) / 11); b <= Math.floor((z + R) / 11); b++) { var id = a + ',' + b; if (!rocks.has(id)) rocks.set(id, rockAt(a, b)); }
      rocks.forEach(function (r) { if (r && Math.hypot(r.x - x, r.z - z) < R) out.push(r); }); return out; }
    function say(k, x, z, v, more) { if (S.ev.length < 60) S.ev.push(Object.assign({ k: k, x: x, z: z, v: v || 0 }, more)); }
    var cap = function (c) { return MAT[c.soil].hold * 100; }, pool = function (c) { return Math.max(0, c.W - cap(c)); }, sat = function (c) { return cap(c) > 0 ? clamp(c.W / cap(c) + (c.paved ? 0 : S.damp * 0.5), 0, 1) : c.W > 0.3 ? 1 : 0; };
    /* what a kilogram of this growth needs before it burns: dry it, then bring it to its flash point */
    function toLight(c) { var m = MAT[c.fuel]; return m.c * (m.ign - T0) + (c.wet + S.damp * (c.fuel === 'wood' ? 0.35 : 1)) * (4186 * 83 + 2.26e6); }

    /* ── energy into matter ── */
    function heat(c, E, mass) {
      if (pool(c) > 0.5 || c.ice > 0 || (!c.F && c.W > 0.5)) { var m0 = Math.max(0.01, Math.min(c.W, mass || 1)), melt = Math.min(c.ice, E / 3.34e5); c.ice -= melt; c.W += melt; E -= melt * 3.34e5; var need = m0 * 4186 * Math.max(0, 373 - c.T); if (E > need) { var st = Math.min(c.W, (E - need) / 2.26e6); c.W -= st; if (st > 0.004) say('steam', c.i + 0.5, c.j + 0.5, st); return st; } c.T += E / (Math.max(5, c.W) * 4186); return 0; }
      if (c.F > 0.002) { var q = toLight(c), mm = Math.max(0.004, Math.min(c.F - c.fi, mass || 0.05)); if (E / mm >= q) { var lit = Math.min(c.F - c.fi, Math.max(mm, Math.min(E / q, mm * 2))); c.fi += lit; act.add(c); say('light', c.i + 0.5, c.j + 0.5, lit); return lit; } c.wet = Math.max(0, c.wet - E / 2.6e6 / c.F); }
      c.T += E / (30 * MAT[c.soil].c); return 0;
    }
    function chill(c, E) { // only deviant souls: heat taken out
      if (c.fi > 0) { var out = Math.min(c.fi, E / 6e5); c.fi -= out; E -= out * 6e5; }
      if (c.W > 0 && E > 0) { var first = Math.min(E, 1 * 4186 * Math.max(0, c.T - 273)); c.T -= first / 4186; E -= first; var f = Math.min(c.W, E / 3.34e5); c.W -= f; c.ice += f; if (f > 0.02) say('ice', c.i + 0.5, c.j + 0.5, f); }
    }
    function breakGround(c, E) { var m = MAT[c.soil]; if (c.paved) { say('crack', c.i + 0.5, c.j + 0.5, E); return 0; } var kg = E / m.cut, d = Math.min(kg / m.rho, Math.max(0, 1.2 - c.dug)); c.dug += d; if (c.F > 0) c.F = Math.max(c.fi, c.F * (1 - Math.min(1, d * 4))); if (d > 0.01) say('dug', c.i + 0.5, c.j + 0.5, d); return d; }
    function pour(x, z, kg, fromX, fromZ) { // water thrown: taken where it lies, left where it lands
      var got = 0, i0 = Math.floor(fromX), j0 = Math.floor(fromZ);
      for (var r = 0; r <= 9 && got < kg; r++) for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; var c = cell(i0 + a, j0 + b), t = Math.min(pool(c), kg - got); if (t > 0) { c.W -= t; got += t; } }
      if (got <= 0) return 0; for (a = -1; a <= 1; a++) for (b = -1; b <= 1; b++) wetten(cell(Math.floor(x) + a, Math.floor(z) + b), got * (a || b ? 0.075 : 0.4)); say('splash', x, z, got); return got;
    }
    function wetten(c, kg) { if (c.fi > 0) { var q = Math.min(c.fi, kg * 2.6e6 / 4e6); c.fi -= q; if (q > 0.01) say('steam', c.i + 0.5, c.j + 0.5, kg * 0.3); } if (c.F > 0) c.wet = Math.min(1.5, c.wet + kg * 0.5 / Math.max(0.2, c.F)); c.W += kg; }
    function smother(c, kg) { c.fi *= Math.exp(-kg / 4); }

    function push(r, E, dx, dz) { // work done on a rock: first it must climb out of its socket
      var L = Math.hypot(dx, dz) || 1, v = Math.sqrt(2 * E / r.m) * Math.sqrt(5 / 7), lip = Math.sqrt(2 * g * r.seat); if (v + Math.hypot(r.vx, r.vz) < lip) { say('rock-holds', r.x, r.z, r.m * g * r.seat); return false; }
      v = Math.sqrt(Math.max(0, v * v - lip * lip)); r.vx += dx / L * v; r.vz += dz / L * v; r.seat = 0; if (!r.live) { r.live = 1; rolling.push(r); } r.hit = {}; say('rock', r.x, r.z, v, { m: r.m }); return true;
    }
    function strain(r, E) { var need = split(r); if (E < need) { r.crack += (1 - r.crack) * E / need; say('crack', r.x, r.z, E); return false; }
      var left = E - need, n = 3; rocks.set(r.id, null); var q = rolling.indexOf(r); if (q >= 0) rolling.splice(q, 1);
      for (var i = 0; i < n; i++) { var a = i / n * 6.283 + r.m % 6, p = { id: r.id + '/' + i, x: r.x + Math.cos(a) * r.r, z: r.z + Math.sin(a) * r.r, y: r.y, r: r.r * Math.cbrt(1 / n), m: r.m / n, vx: r.vx, vz: r.vz, vy: 0, seat: 0, crack: 0.2, live: 0, hit: {} }; rocks.set(p.id, p); push(p, Math.max(left / n * 0.5, 1), Math.cos(a), Math.sin(a)); }
      say('split', r.x, r.z, r.m); return true; }

    /* a standing tree: cut a notch through enough of it and it goes over, as a rod does, towards where it was told to */
    function notch(t, E, dx, dz) { if (t.fall || t.down) return; var L = Math.hypot(dx, dz) || 1; t.cut = (t.cut || 0) + E; if (t.cut < t.need) { say('chop', t.x, t.z, t.cut / t.need); return; } t.fall = { x: dx / L, z: dz / L, a: 0.13, w: 0 }; falling.push(t); say('creak', t.x, t.z, t.m, { t: t }); }
    function treeTick(t, bodies) { var f = t.fall; f.w += 1.5 * g / t.h * Math.sin(f.a) * DT; f.a += f.w * DT; if (f.a < 1.5) return true; var tip = f.w;
      bodies.forEach(function (o) { var s = (o.x - t.x) * f.x + (o.z - t.z) * f.z, off = Math.abs((o.x - t.x) * f.z - (o.z - t.z) * f.x); if (s < 0.5 || s > t.h * 1.02 || off > t.r + (o.r || 0.4) + (s > t.h * 0.5 ? 1 : 0.1)) return; var soft = off > t.r + (o.r || 0.4) ? 0.35 : 1, me = Math.min(t.m, t.m * t.h * t.h / 3 / (s * s)), v = tip * s, mu = me * o.m / (me + o.m), Ek = 0.5 * mu * v * v * soft; hurt(o, 'tree', Ek / HP_J * Math.pow(70 / Math.max(2, o.m), 0.3), Ek, { dv: Math.min(4, me * v / (me + o.m)) * 0.4, nx: f.x, nz: f.z }); });
      t.down = 1; t.fall = null; for (var s = 1; s < t.h; s++) { var c = at(t.x + f.x * s, t.z + f.z * s); if (c.paved || pool(c) > 40) continue; if (c.fuel !== 'wood') { c.fuel = 'wood'; c.F = c.F0 = 0; c.fi = 0; } c.F += t.m / t.h * (s > t.h / 2 ? 0.5 : 1); c.F0 = Math.max(c.F0, c.F); c.wet = 0.5; } say('felled', t.x + f.x * t.h * 0.5, t.z + f.z * t.h * 0.5, t.m, { t: t, fx: f.x, fz: f.z }); return false; }
    var falling = [];
    S.tree = function (d) { var id = Math.round(d.x * 10) + ',' + Math.round(d.z * 10), t = S.trees.get(id); if (!t) { var r = clamp(+d.r || 0.3, 0.12, 2.6), h = clamp(+d.h || 8, 3, 50); t = { id: id, x: +d.x, z: +d.z, r: r, h: h, m: 650 * Math.PI * r * r * h * 0.4, need: 3e4 * Math.PI * r * r, cut: 0 }; S.trees.set(id, t); } return t; };
    /* a current driven in at (x,z) comes back to the one who drives it, through the ground, by every way there is */
    function current(E, x, z, fx, fz, bodies) {
      var R = Math.min(13, Math.ceil(Math.hypot(x - fx, z - fz) / 2) + 4), ci = Math.floor((x + fx) / 2), cj = Math.floor((z + fz) / 2), N = 2 * R + 1, s = new Float64Array(N * N), V = new Float64Array(N * N), out = [];
      var id = function (px, pz) { return clamp(Math.floor(pz) - cj + R, 0, N - 1) * N + clamp(Math.floor(px) - ci + R, 0, N - 1); };
      for (var b = 0; b < N; b++) for (var a = 0; a < N; a++) { var c = cell(ci - R + a, cj - R + b), m = MAT[c.soil]; s[b * N + a] = 0.3 * (m.sig[0] + (m.sig[1] - m.sig[0]) * sat(c)) + 0.05 * Math.min(0.5, pool(c) / 1000) * 4; }
      var src = id(x, z), snk = id(fx, fz); if (src === snk) snk = src + (src % N ? -1 : 1);
      for (var it = 0; it < 260; it++) for (b = 0; b < N; b++) for (a = 0; a < N; a++) { var k = b * N + a, num = k === src ? 1 : k === snk ? -1 : 0, den = 0, w; if (a) { w = Math.sqrt(s[k] * s[k - 1]); num += w * V[k - 1]; den += w; } if (a < N - 1) { w = Math.sqrt(s[k] * s[k + 1]); num += w * V[k + 1]; den += w; } if (b) { w = Math.sqrt(s[k] * s[k - N]); num += w * V[k - N]; den += w; } if (b < N - 1) { w = Math.sqrt(s[k] * s[k + N]); num += w * V[k + N]; den += w; } V[k] += 1.7 * (num / den - V[k]); }
      var P = new Float64Array(N * N), tot = 0; for (b = 0; b < N; b++) for (a = 0; a < N; a++) { k = b * N + a; if (a < N - 1) { w = Math.sqrt(s[k] * s[k + 1]) * Math.pow(V[k] - V[k + 1], 2) / 2; P[k] += w; P[k + 1] += w; tot += 2 * w; } if (b < N - 1) { w = Math.sqrt(s[k] * s[k + N]) * Math.pow(V[k] - V[k + N], 2) / 2; P[k] += w; P[k + N] += w; tot += 2 * w; } }
      bodies.forEach(function (o) { if (Math.abs(o.x - ci) > R || Math.abs(o.z - cj) > R) return; var k = id(o.x, o.z), c = at(o.x, o.z), wet = pool(c) > 2 ? 1 : sat(c) > 0.85 ? 0.4 : 0, Rb = 500 + (wet === 1 ? 300 : wet ? 6000 : 1e6), Gb = 1 / Rb, J = E * P[k] / tot * Gb / (Gb + s[k]); if (J > 0.5) hurt(o, 'shock', J / 6, J); });
      say('current', x, z, E, { fx: fx, fz: fz }); return out;
    }
    /* ── loose matter (v34, elysium-work.js) ── whatever a working has thrown: where it comes from, and what it does to the ground where it comes down */
    var LO = null, cur = [], mire = new Map(), rid = 0; S.mire = mire;
    function near(x, z, R, f) { var i0 = Math.floor(x), j0 = Math.floor(z); for (var r = 0; r <= R; r++) for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r) { var c = cell(i0 + a, j0 + b); if (f(c)) return c; } return null; }
    function takeLoose(m, kg, x, z) {
      var c, out = function (c, m) { return { m: m, x: c.i + 0.5, z: c.j + 0.5 }; };
      if (m === 'water') { c = near(x, z, 10, function (c) { return pool(c) > 0.5; }); if (c) { var left = kg; near(c.i + 0.5, c.j + 0.5, 4, function (q) { var t = Math.min(pool(q), left); if (t > 0) { q.W -= t; left -= t; } return left <= 0; }); return out(c, m); } c = at(x, z); c.W = Math.max(0, c.W - kg); return out(c, m); }
      if (m === 'ember') { c = near(x, z, 9, function (c) { return c.fi > 0.01; }); if (!c) return null; c.fi = Math.max(0, c.fi - Math.min(kg, c.fi * 0.6)); return out(c, m); }
      if (m === 'ice' || m === 'snow') { c = near(x, z, 8, function (c) { return c.ice > 0.5; }); if (c) c.ice = Math.max(0, c.ice - kg); return out(c || at(x, z), m); }
      if (m === 'wood') { c = near(x, z, 9, function (c) { return c.fuel === 'wood' && c.F > 1; }); if (c) c.F = Math.max(0, c.F - kg); return out(c || at(x, z), m); }
      if (m === 'air' || m === 'flame' || m === 'acid' || m === 'venom' || m === 'fume' || m === 'iron' || m === 'glass' || m === 'bone' || m === 'ash') return out(at(x, z), m);
      c = near(x, z, 7, function (c) { return c.heap > kg * 0.5 && (m === 'ground' || c.hm === m); }); if (c) { c.heap -= Math.min(c.heap, kg); return out(c, c.hm); } // what has been thrown can be thrown again
      if (m === 'stone') { var rk = rocksNear(x, z, 6).filter(function (r) { return !r.live && r.m < kg * 3 && r.m > kg * 0.5; })[0]; if (rk) { rocks.set(rk.id, null); say('taken', rk.x, rk.z, rk.m); return { m: m, x: rk.x, z: rk.z }; } c = near(x, z, 8, function (c) { return c.soil === 'stone' && !c.paved && c.dug < 1; }) || near(x, z, 8, function (c) { return !c.paved && c.dug < 1; }) || at(x, z); if (!c.paved) c.dug = Math.min(1.2, c.dug + kg / 2900); return out(c, m); }
      var want = m === 'gravel' ? 'stone' : m === 'mud' ? null : m; c = near(x, z, 9, function (c) { return !c.paved && c.dug < 1 && pool(c) < 40 && (m === 'ground' || (want ? c.soil === want : sat(c) > 0.7)); }) || near(x, z, 9, function (c) { return !c.paved && c.dug < 1; }) || at(x, z); if (c.paved) return out(c, m === 'ground' ? 'loam' : m);
      var got = m === 'ground' ? (sat(c) > 0.85 && c.soil !== 'sand' ? 'mud' : c.soil === 'stone' ? 'gravel' : c.soil) : m, vol = kg / MAT[c.soil].rho; near(c.i + 0.5, c.j + 0.5, 3, function (q) { if (q.paved) return false; var t = Math.min(vol, Math.max(0, 0.5 - q.dug)); q.dug += t; vol -= t; if (q.F > 0) q.F = Math.max(q.fi, q.F * (1 - Math.min(1, t * 6))); return vol <= 1e-4; }); say('dug', c.i + 0.5, c.j + 0.5, kg / 1500); return out(c, got);
    }
    function landLoose(b, u) {
      var c = at(b.x, b.z), kg = b.kg, X = b.X; cur.forEach(function (o) { if (Math.hypot(o.x - b.x, o.z - b.z) < (o.r || 0.4) + 0.5) sticks(o, kg); }); say('settle', b.x, b.z, kg, { m: b.m, u: u, d: b.d });
      if (b.m === 'water') { wetten(c, kg); act.add(c); return; } if (b.T > 420) { act.add(c); heat(c, kg * (X.c || 1000) * (b.T - 300), 0.02); } if (b.T > 560 && X.ign && c.F > 0.01) act.add(c);
      if (c.fi > 0) { smother(c, kg * (b.d < 0.03 ? 6 : 1.5)); if (c.fi < 0.004) { c.fi = 0; say('steam', c.i + 0.5, c.j + 0.5, 0.02); } } if (pool(c) > 60) { c.W += kg * 0.3; say('splash', b.x, b.z, kg); return; }
      if (b.m === 'ice' || b.m === 'snow') { c.ice += kg; return; } if (b.m === 'wood' && c.fuel === 'wood') { c.F += kg; return; } if (b.m === 'air' || b.m === 'venom' || b.m === 'fume') return; if (b.m === 'acid') { say('hiss', b.x, b.z, kg); if (c.F > 0) c.F = Math.max(c.fi, c.F * 0.8); return; }
      var h0 = c.heap || 0; c.hx = ((c.hx == null ? b.x : c.hx) * h0 + b.x * kg) / (h0 + kg); c.hz = ((c.hz == null ? b.z : c.hz) * h0 + b.z * kg) / (h0 + kg); c.heap = h0 + kg; if (!c.hm || kg > h0 * 0.3) c.hm = b.m === 'ember' ? 'ash' : b.m; if (b.col) c.hc = b.col; if (X.wet) c.W += kg * X.wet * 0.3; S.heaps = (S.heaps || 0) + 1;
    }
    function sticks(o, kg) { var q = mire.get(o.id); if (!q) mire.set(o.id, q = { kg: 0 }); q.kg = Math.min(q.kg + kg, (o.m || 70) * 3); }
    S.mired = function (id) { var q = mire.get(id); return q ? q.kg : 0; };
    S.loose = function () { var K1 = root.ELY_WORK; if (!LO && K1) LO = S.lo = K1.Loose({ y: S.groundAt || function (x, z) { return G().height(x, z); }, wind: function () { return S.W || { x: 0, z: 0 }; }, take: takeLoose, land: landLoose, wall: S.blocked ? function (x, y, z) { return S.blocked(x, y, z); } : null, flame: function (x, z) { var c = cells.get(K(Math.floor(x), Math.floor(z))); return c ? c.fi : 0; },
      fan: function (x, z, v) { var c = cells.get(K(Math.floor(x), Math.floor(z))); if (!c || !(c.fi > 0)) return; if (v > 9 && c.fi < 0.03) { c.fi = 0; say('steam', x, z, 0.01); } else c.fi = Math.min(c.F, c.fi * 1.35 + 0.004); },
      hurt: function (o, k, d, J, more) { if (LO.mute) { d = 0; if (k === 'splash') return; } if (k === 'splash') { S.field().soak(o, more.what, more.J, more.lv); hurt(o, more.what, 0, 0, { on: 1, m: more.m }); return; } if (k === 'stuck') sticks(o, more.v); if (k === 'wet') { soaked.set(o.id, { v: Math.min(1, (soaked.get(o.id) || { v: 0 }).v + more.v), t: S.n }); if (FD) FD.rinse(o, more.v); } hurt(o, k, d, J, more); }, say: say, light: function (x, z, E) { for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { var c = cell(Math.floor(x) + a, Math.floor(z) + b); act.add(c); heat(c, E / 9, 0.02); } },
      rock: function (b) { var p = { id: 'w' + (++rid), x: b.x, z: b.z, y: b.y, r: Math.cbrt(b.kg / 2900 * 0.239), m: b.kg, vx: b.vx * 0.7, vz: b.vz * 0.7, vy: 0, seat: 0, crack: 0.15, live: 1, hit: {} }; rocks.set(p.id, p); rolling.push(p); say('rock', b.x, b.z, Math.hypot(b.vx, b.vz), { m: b.kg }); } }); return LO; };
    /* ── what is not matter (v35, elysium-field.js) ── potential, light, force, and what is done to a soul */
    var FD = null, soaked = new Map(); S.wetOf = function (o) { if (pool(at(o.x, o.z)) > 2) return 1; var q = soaked.get(o.id); return Math.max(q && S.n - q.t < 90 ? q.v : 0, 0.35 * (S.rain || 0)); };
    S.field = function () { var F1 = root.ELY_FIELD; if (!FD && F1) FD = S.fd = F1.Field({ y: S.groundAt || function (x, z) { return G().height(x, z); }, wind: function () { return S.W || { x: 0, z: 0 }; }, loose: function () { return LO; }, damp: function () { return S.damp || 0; }, wet: S.wetOf, pool: function (x, z) { return pool(at(x, z)); }, wall: S.blocked ? function (x, y, z) { return S.blocked(x, y, z); } : null, hurt: function (o, k, d, J, more) { if (FD.mute) { if (k !== 'shove' && k !== 'eyes') return; hurt(o, k, 0, 0, Object.assign({}, more, k === 'shove' ? { dv: more.dv * 0.5, up: 0, pin: 0 } : null)); return; } hurt(o, k, d, J, more); }, say: say,
      current: function (E, x, z, fx, fz) { current(E, x, z, fx, fz, cur || []); }, light: function (x, z, J) { var c = at(x, z); if (c.F > 0.002) { act.add(c); heat(c, J, 0.02); } } }); return FD; };
    var harm = []; function hurt(o, k, d, J, more) { harm.push(Object.assign({ o: o, k: k, d: d, J: J }, more)); }

    /* one cast's worth of energy into the world. e: { mech, E, x, z, fx, fz (whoever cast it), on, of, mass, r (rock id), tx, tz (where a rock is sent), R } */
    S.notch = notch;
    S.apply = function (e, bodies) {
      var E = e.E, c = at(e.x, e.z), on = e.on, rk = e.r != null ? rocks.get(String(e.r)) : null; if (!(E > 0)) return null;
      if (!rk && e.r != null) { rocksNear(e.x, e.z, 12); rk = rocks.get(String(e.r)); }
      if (e.tree) { var tr = S.tree(e.tree); notch(tr, E * (e.mech === 'heat' ? 0.15 : 1), e.tx - tr.x, e.tz - tr.z); return tr; }
      if (e.mech === 'field') { var fd = S.field(); if (!fd) return null; cur = bodies || []; return fd.begin(e.w, { x: e.x, z: e.z, fx: e.fx, fz: e.fz, dx: e.tx, dz: e.tz, hgt: e.hgt, id: e.who, own: e.own, sc: e.sc, lv: e.lv, R: e.R, fine: e.fine, mute: e.mute, n0: e.n, bodies: cur }); }
      if (e.mech === 'work') { var lo = S.loose(); if (!lo) return null; cur = bodies || []; lo.begin(e.w, { x: e.x, z: e.z, fx: e.fx, fz: e.fz, dx: e.tx, dz: e.tz, hgt: e.hgt, id: e.who, own: e.own, lv: e.lv, mute: e.mute, sc: e.sc, bodies: cur }); return lo; }
      act.add(c);
      switch (e.mech) {
        case 'heat': case 'light': if (rk) return strain(rk, E * 0.3); return heat(c, E, e.mech === 'light' ? 0.02 : e.mass);
        case 'cool': return chill(c, E);
        case 'current': return current(E, e.x, e.z, e.fx, e.fz, bodies || []);
        case 'launch': case 'press':
          if (rk) return e.brk ? strain(rk, E) : push(rk, E, e.tx - rk.x, e.tz - rk.z);
          if (e.mech === 'launch' && e.of === 'water') return pour(e.x, e.z, e.mass || 1, e.fx, e.fz);
          if (e.mech === 'launch' && MAT[e.of] && e.of !== 'stone') smother(c, e.mass || 1);
          if (e.R) { var n = 0, list = [], q = Math.ceil(e.R); for (var a = -q; a <= q; a++) for (var b = -q; b <= q; b++) if (a * a + b * b <= e.R * e.R) list.push(cell(c.i + a, c.j + b)); n = list.length; list.forEach(function (x) { breakGround(x, E * 0.5 / n); }); rocksNear(e.x, e.z, e.R).forEach(function (r) { var d = Math.hypot(r.x - e.x, r.z - e.z) + 0.3; push(r, E * 0.3 * r.r * r.r / (d * d + 1), r.x - e.x, r.z - e.z); }); return n; }
          return breakGround(c, E * (e.mech === 'launch' ? 0.4 : 1));
        case 'annihilate': breakGround(c, E * 0.3); heat(c, E * 0.2, 0.03); rocksNear(e.x, e.z, 5).forEach(function (r) { var d = Math.hypot(r.x - e.x, r.z - e.z) + 0.3; push(r, E * 0.3 * r.r * r.r / (d * d), r.x - e.x, r.z - e.z); });
      }
      return null;
    };
    /* W/m² at the skin of someone standing here */
    S.flux = function (x, z) { var i = Math.floor(x), j = Math.floor(z), q = 0; for (var a = -2; a <= 2; a++) for (var b = -2; b <= 2; b++) { var c = cells.get(K(i + a, j + b)); if (c && c.fi > 0) { var m = MAT[c.fuel], P = c.fi / m.tau * m.H, d2 = Math.pow(i + a + 0.5 - x, 2) + Math.pow(j + b + 0.5 - z, 2); q += P * 0.3 / (4 * Math.PI * Math.max(0.12, d2)); } } return Math.min(9e4, q); };
    S.sink = function (x, z, mass, fam) { // how deep the foot goes, m
      var c = at(x, z), m = MAT[c.soil], B = BODY[fam] || BODY.humanoid, p = mass * g / (B[0] * Math.pow(mass, 2 / 3) * 2), w = sat(c); if (c.paved) return 0;
      var q = m.bear * (1 - 0.55 * w) * (c.dug > 0.02 ? 0.35 - 0.27 * w : 1); return clamp((p / q - 1) * 0.12, 0, Math.max(0.02, c.dug + (c.soil === 'peat' ? 0.25 : 0.03))) + Math.min(0.6, pool(c) / 1000);
    };
    S.step = function (bodies) {
      S.n++; harm = []; if (S.now) { if (S.n % 20 === 1) { S.damp = damp(S.now + S.n * 100); var b0 = bodies[0]; if (b0) S.W = wind(b0.x, b0.z, S.now + S.n * 100); S.rain = rain(S.now + S.n * 100); } }
      for (var ft = falling.length - 1; ft >= 0; ft--) if (!treeTick(falling[ft], bodies)) falling.splice(ft, 1);
      act.forEach(function (c) { // fire
        if (c.F > 0 && c.H > 0) { c.H = Math.max(0, c.H - LOSS * DT); }
        if (c.fi <= 0) { c.fi = 0; if (c.H <= 0) act.delete(c); return; }
        var m = MAT[c.fuel], burn = Math.min(c.fi, c.fi / m.tau * DT), J = burn * m.H, q = toLight(c); c.fi -= burn; c.F = Math.max(0, c.F - burn); c.ash = Math.min(1, c.ash + burn / Math.max(0.05, c.F0 || c.F)); if (c.W > 0) c.W = Math.max(0, c.W - J * 0.02 / 2.6e6);
        c.fi = Math.min(c.F, c.fi + J * FEED / q); if (c.fi < 5e-4) c.fi = 0;
        for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) { if (!a && !b) continue; var n = cell(c.i + a, c.j + b); if (n.F - n.fi < 0.003) continue; var up = clamp((1 + (n.y - c.y) * 0.8) * (1 + 0.32 * (S.W.x * a + S.W.z * b) / Math.hypot(a, b)), 0.12, 4); // flame leans uphill, and downwind
          n.H += J * AROUND / 8 * up; act.add(n); var qn = toLight(n); if (n.H > qn * 0.02) { var lit = Math.min(n.F - n.fi, n.H / qn); if (!n.fi) say('light', n.i + 0.5, n.j + 0.5, lit); n.fi += lit; n.H = 0; } }
      });
      for (var k = rolling.length - 1; k >= 0; k--) { // stones
        var r = rolling[k], nrm = G().normal(r.x, r.z), nx = nrm.x != null ? nrm.x : nrm[0], ny = nrm.y != null ? nrm.y : nrm[1], nz = nrm.z != null ? nrm.z : nrm[2], v = Math.hypot(r.vx, r.vz), c = at(r.x, r.z), soft = c.paved || c.soil === 'stone' ? 0.03 : 0.07 + (c.dug > 0.02 ? 0.2 : 0) + (sat(c) > 0.8 ? 0.12 : 0), rr = (soft + Math.min(0.5, pool(c) / 400)) * Math.pow(0.35 / Math.max(0.12, r.r), 0.5) * g * ny;
        r.vx += 5 / 7 * g * nx * ny * DT; r.vz += 5 / 7 * g * nz * ny * DT; v = Math.hypot(r.vx, r.vz); var f = v > 0 ? Math.max(0, v - rr * DT) / v : 0; r.vx *= f; r.vz *= f; v *= f;
        var x1 = r.x + r.vx * DT, z1 = r.z + r.vz * DT;
        if (S.blocked && v > 0.2 && S.blocked(x1, r.y + r.r, z1, r.r)) { if (0.5 * r.m * v * v * 0.6 > split(r)) { strain(r, 0.5 * r.m * v * v * 0.6); continue; } r.vx *= -0.25; r.vz *= -0.25; say('thud', r.x, r.z, v); } else { r.x = x1; r.z = z1; }
        r.y = G().height(r.x, r.z);
        for (var q2 = 0; q2 < bodies.length; q2++) { var o = bodies[q2], back = v * DT, ux = v > 0 ? r.vx / v : 0, uz = v > 0 ? r.vz / v : 0, al = clamp((r.x - o.x) * ux + (r.z - o.z) * uz, 0, back), d = Math.hypot(o.x - r.x + ux * al, o.z - r.z + uz * al), was = r.hit[o.id]; if (d > r.r + (o.r || 0.4) || (was != null && S.n - was < 8) || (o.air || 0) > r.r * 1.6) continue; var u = Math.hypot(r.vx - (o.vx || 0), r.vz - (o.vz || 0)) * clamp(Math.sqrt(Math.max(0, 1 - Math.pow(d / (r.r + (o.r || 0.4)), 2))) + 0.25, 0, 1); /* a glancing hit carries less */ if (u < 1) continue; r.hit[o.id] = S.n; var mu = r.m * o.m / (r.m + o.m), Ek = 0.5 * mu * u * u; hurt(o, 'rock', Ek / HP_J * Math.pow(70 / Math.max(2, o.m), 0.3), Ek, { dv: r.m * u / (r.m + o.m), nx: ux, nz: uz }); var loss = o.m / (r.m + o.m); r.vx *= 1 - loss; r.vz *= 1 - loss; }
        if (v < 0.12) { var a0 = 5 / 7 * g * Math.hypot(nx, nz) * ny; if (a0 < rr) { r.vx = r.vz = 0; r.live = 0; r.seat = r.r * 0.03; rolling.splice(k, 1); } }
      }
      cur = bodies; if (FD && FD.busy) FD.step(bodies); if (LO && LO.busy) LO.step(bodies); if (mire.size) mire.forEach(function (q, id) { q.kg *= 0.988; if (q.kg < 0.5) mire.delete(id); }); // you pull yourself out, a little at a time
      bodies.forEach(function (o) { var q = S.flux(o.x, o.z); if (q > 1800) { var B = BODY[o.fam] || BODY.humanoid, J = (q - 1800) * 0.05 * Math.pow(o.m, 2 / 3) * B[1] * DT; hurt(o, 'fire', J / 6000, J, { q: q }); } });
      var got = harm; harm = []; return got; // handed over once: the next cast must not find it again
    };
    S.takeHarm = function () { var h = harm; harm = []; return h; };
    S.at = at; S.cell = cell; S.rocksNear = rocksNear; S.pool = pool; S.sat = sat; S.toLight = toLight; S.split = split; S.rolling = rolling;
    S.smoke = function (x, z) { // how thick the smoke is here: plumes drifting downwind from what burns
      var q = 0, U = Math.max(0.6, S.W.U), ux = S.W.x / U, uz = S.W.z / U, k = 0; act.forEach(function (c) { if (c.fi < 0.01 || ++k > 160) return; var dx = x - c.i - 0.5, dz = z - c.j - 0.5, s = dx * ux + dz * uz, o = dx * uz - dz * ux; if (s < -1 || s > 45) return; var w = 0.9 + Math.max(0, s) * 0.18; q += c.fi / MAT[c.fuel].tau * (1 + c.wet * 3 + S.damp * 3) * 60 / (U * w * w) * Math.exp(-o * o / (2 * w * w)); }); return Math.min(1, q); };
    S.reset = function () { if (LO) LO.clear(); if (FD) FD.clear(); soaked.clear(); mire.clear(); cells.clear(); act.clear(); rocks.clear(); rolling.length = 0; falling.length = 0; S.trees.clear(); S.ev.length = 0; harm = []; }; // the ground as it was before anyone touched it
    S.busy = function () { return falling.length > 0 || act.size > 0 || rolling.length > 0 || mire.size > 0 || !!(LO && LO.busy) || !!(FD && FD.busy); };
    S.nearest = function (kind, x, z, R) { // the closest square with some of this in it
      var best = null, bd = 1e9, i = Math.floor(x), j = Math.floor(z); R = Math.min(R, 14); for (var a = -R | 0; a <= R; a++) for (var b = -R | 0; b <= R; b++) { var d = a * a + b * b; if (d > R * R || d >= bd) continue; var c = cell(i + a, j + b); if (kind === 'water' ? pool(c) > 1 : kind === 'grass' || kind === 'wood' ? c.fuel === kind && c.F > 0.05 : c.soil === kind) { best = c; bd = d; } } return best; };
    return S;
  }

  /* ───── knowing it ───── kit.study.m[id], 0 to 100. The world does what it does either way; this is what you can see in it and ask of it. */
  var isOwner = function (c) { return root.ELY_SYS && root.ELY_SYS.isOwner(c); };
  function know(c, id) { return isOwner(c) ? 100 : clamp(+(((c && c.kit && c.kit.study) || {}).m || {})[id] || 0, 0, 100); }
  function eff(c, id, E) { var need = MAT[id].need + 6 * Math.max(0, Math.log(Math.max(1, E) / 2000) / Math.LN10) + 6; return clamp(0.35 + 0.65 * know(c, id) / need, 0.35, 1); } // the share that goes where you meant it to
  /* the least of it you can hold: your precision, sharpened by knowing the stuff. Unstudied, a cast is smeared through a kilogram. */
  function holdOf(c, id) { var P = root.ELY_PHYS, gr = P && P.grip ? P.grip(c) : 1; return gr / Math.pow(1 + know(c, id) / 3, 2); }
  /* the words: what the cast acts on, and what it is made of */
  var WORDS = [['stone', /\b(boulders?|rocks?|stones?|basalt|cliff|gravel|scree|paving)\b/], ['water', /\b(water|pool|puddle|river|stream|pond|rain)\b/], ['tree', /\b(trees?|trunk|pine|oak)\b/], ['wood', /\b(wood|logs?|timber|branch(es)?|deadwood)\b/], ['grass', /\b(grass|growth|straw|bracken|undergrowth|brush|leaves|hay)\b/], ['peat', /\b(peat|mire|bog|marsh)\b/], ['clay', /\bclay\b/], ['sand', /\bsand\b/], ['ground', /\b(ground|earth|soil|dirt|mud|floor|loam|land)\b/]];
  function read(text, mech) {
    var t = String(text || '').toLowerCase(), o = {}, hit = WORDS.filter(function (w) { return w[1].test(t); }).map(function (w) { return w[0]; }); if (!hit.length || /\b(it|them|him|her|its body|the (beast|wolf|raptor|monk|foe)) (hard )?(in|on)?(to|against|down)\b/.test(t) && mech === 'press') return o;
    if (mech === 'launch') {
      var loose = /\b(the|that|this|a loose|a big|a huge) ([a-z]+ )?(boulder|rock)\b/.test(t) || /\bboulder/.test(t), m = t.match(/(throw|hurl|launch|fling|lift|splash|pour|send|push|roll)[^.]*?\b(water|earth|mud|sand|dirt|soil|clay|peat|boulder|rock|stone)/);
      if (loose) o.on = 'stone'; else if (m && !/boulder|rock|stone/.test(m[2])) o.of = m[2] === 'water' ? 'water' : m[2] === 'sand' || m[2] === 'clay' || m[2] === 'peat' ? m[2] : 'loam';
    } else if (/heat|cool|current|press|light/.test(mech)) {
      if (mech === 'press' && /stone/.test(hit[0]) && /\b(at|into|down on|onto|towards?|over)\b/.test(t) === false && /crack|break|split|shatter|crush/.test(t)) o.brk = 1; else if (/crack|break|split|shatter/.test(t) && hit[0] === 'stone') o.brk = 1; o.on = hit[0];
    }
    return o;
  }
  var ID_OF = function (on, soil) { if (on === 'tree') return 'wood'; return on === 'ground' ? soil || 'loam' : on; };

  /* ───── the server's replay ───── x: { ev: [{ n, … }], tr: [x,z,…] every 5 ticks from n = 0 }, body: { m, fam, r }, me: mass. Returns the hp the world took from the foe. */
  function replay(x, body, ticks) {
    var W = World({ now: x.now }), tr = x.tr, foe = { id: 'foe', m: body.m, fam: body.fam, r: body.r, h: body.h, lv: body.lv, x: tr[0], z: tr[1] }, you = { id: 'you', m: 70, fam: 'humanoid', r: 0.35, x: 1e6, z: 1e6 }, ev = x.ev.slice().sort(function (a, b) { return a.n - b.n; }), i = 0, n0 = ev.length ? Math.min(0, ev[0].n) : 0, sum = 0, by = {};
    if (!ev.length) return { d: 0, by: by }; var add = function (h) { if (h.o === foe && n >= 0) { sum += h.d; by[h.k] = (by[h.k] || 0) + h.d; } };
    for (var n = n0; n <= ticks; n++) {
      var q = Math.max(0, n) / 5, a = Math.min(Math.floor(q), tr.length / 2 - 1), b = Math.min(a + 1, tr.length / 2 - 1), f = q - Math.floor(q); foe.vx = (tr[b * 2] - tr[a * 2]) / 0.5; foe.vz = (tr[b * 2 + 1] - tr[a * 2 + 1]) / 0.5; foe.x = tr[a * 2] + (tr[b * 2] - tr[a * 2]) * f; foe.z = tr[a * 2 + 1] + (tr[b * 2 + 1] - tr[a * 2 + 1]) * f;
      while (i < ev.length && ev[i].n <= n) { W.apply(ev[i], n >= 0 ? [foe] : []); W.takeHarm().forEach(add); i++; }
      if (W.busy()) W.step([foe]).forEach(add); else if (i >= ev.length) break;
    }
    return { d: sum, by: by };
  }
  /* ───── a cast, as the world feels it ───── s: the spell; o: { n, x, z, fx, fz, r, tx, tz, miss } from the fight's record. The same sum in the browser and on the server. */
  var MECHS = /^(heat|cool|current|light|launch|press|annihilate|work|fire|brew|volt|ray|push|soul|mend)$/, r2 = function (x) { return Math.round(x * 100) / 100; };
  function soilAt(x, z) { return base(Math.floor(x), Math.floor(z)).soil; }
  function event(c, s, o) {
    if (s && s.recipe && root.ELY_WEAVE && (s.parts || []).length > 1) { var pi = o.part | 0, pr = root.ELY_WEAVE.parts(s.recipe)[pi], pp = s.parts[pi]; if (!pr || !pp) return null; s = { recipe: pr, joules: pp.E, id: s.id }; }
    var P = root.ELY_PHYS, r = s && s.recipe, E = +(s && (s.joules || s.E)) || 0, mech = r ? r.mech : s && s.mech; if (!(E > 0) || !MECHS.test(mech || '')) return null; if (!isFinite(E)) E = 1e9;
    var e = { n: o.n | 0, mech: mech, x: +o.x, z: +o.z, fx: +o.fx, fz: +o.fz, tx: +o.tx, tz: +o.tz, mass: r && r.mass, on: r && r.on, of: r && r.of, brk: r && r.brk }; if (!isFinite(e.x + e.z + e.fx + e.fz)) return null;
    if (root.ELY_FIELD && root.ELY_FIELD.is(r)) { e.mech = 'field'; e.w = r; e.x = r2(e.x); e.z = r2(e.z); e.fx = r2(e.fx); e.fz = r2(e.fz); e.E = E; e.id = undefined; e.sc = P && P.scatter && !isOwner(c) ? Math.min(8, Math.atan(P.scatter(c, 6) / 6) * 57.3 * 0.5) : 0; e.fine = root.ELY_FIELD.limits(c, mech).fine || 0; e.own = 'you'; e.lv = Math.max(1, (c && c.level) || 1); e.R = P && P.reach ? r2(Math.min(1e4, P.reach(c, root.ELY_FIELD.SCHOOL[mech]))) : 0; e.who = o.miss ? null : 'foe'; e.hgt = +o.hgt || 1.75; return e; }
    if (mech === 'work' || mech === 'fire' || mech === 'brew') { // v34: what you said is done to the matter; what comes of it is the matter's business
      var kn = isOwner(c) || r.m === 'flame' || mech === 'brew' ? 1 : clamp(0.8 + 0.2 * know(c, r.m === 'ground' ? soilAt(e.fx, e.fz) : MAT[r.m] ? r.m : 'stone') / 12, 0.8, 1); e.mech = 'work'; e.w = mech === 'brew' && root.ELY_WORK ? root.ELY_WORK.thinned(r, Math.hypot(e.x - e.fx, e.z - e.fz), c) : kn < 0.995 ? Object.assign({}, r, { v: r.v * Math.sqrt(kn) }) : r; e.x = r2(e.x); e.z = r2(e.z); e.fx = r2(e.fx); e.fz = r2(e.fz); e.E = E; e.id = r.m === 'ground' ? soilAt(e.fx, e.fz) : MAT[r.m] ? r.m : undefined; e.sc = P && P.scatter && !isOwner(c) ? Math.min(14, Math.atan(P.scatter(c, 6) / 6) * 57.3) * (r.bind > 0.5 || r.d > 0.05 ? 0.6 : 1) : 0; e.own = 'you'; e.lv = Math.max(1, (c && c.level) || 1); e.who = o.miss ? null : 'foe'; e.hgt = +o.hgt || 1.75; return e; }
    if (r && r.on) { e.id = ID_OF(r.on, soilAt(e.x, e.z)); e.E = E * eff(c, e.id, E); if (r.on === 'stone') { if (o.r == null) return null; e.r = String(o.r); if (!isFinite(e.tx + e.tz)) return null; } if (r.on === 'tree') { var tz = o.tree; if (!tz || !isFinite(tz[0] + tz[1] + tz[2] + tz[3] + e.tx + e.tz)) return null; e.tree = { x: tz[0], z: tz[1], r: tz[2], h: tz[3] }; if (G().zoneAt(tz[0], tz[1]) === 'city' || Math.hypot(tz[0] - e.x, tz[1] - e.z) > 3 || tz[3] > 14 + 14 * tz[2]) return null; return e; } if (r.mech === 'heat' || r.mech === 'cool') e.mass = Math.max(e.mass || 0.05, holdOf(c, e.id)); return e; }
    if (r && r.of) { e.id = r.of; e.E = E; return e; }
    if (!r && s.tier === 'field' && mech === 'press') { e.R = clamp(s.range > 0 ? s.range : 2 + Math.cbrt(E) / 4, 3, 12); e.E = E * 0.6; return e; }
    if (!r || r.shape === 'touch') return null; var part = o.miss ? 1 : 1 - (P && P.onTarget ? P.onTarget(c, r) : 1); if (part < 0.05) return null; e.E = E * part; e.stray = 1; if (r.mech === 'heat') e.mass = Math.max(e.mass || 0.05, holdOf(c, 'grass')); return e; // what misses them goes into whatever was behind them
  }
  var TALL = { wolves: 1.25, raptors: 1.7, ents: 4.4, vines: 1.8, serpents: 1.4, wyverns: 2.4, swarms: 1.4 };
  var KG = { wolves: 240, raptors: 180, ents: 2500, vines: 400, serpents: 150, wyverns: 900, swarms: 2 };
  function massOf(foe) { var B = root.ELY_BODY, fam = foe && foe.monster && B ? B.famOf(foe) : 'humanoid', t = foe && foe.monster; return { m: (KG[fam] || 70) * Math.pow(t === 'boss' ? 2.3 : t === 'micro' ? 0.5 : 1, 3), h: (TALL[fam] || 1.75) * (t === 'boss' ? 2 : t === 'micro' ? 0.5 : 1), lv: (foe && foe.level) || 1, fam: fam, r: (fam === 'ents' ? 1.1 : fam === 'wolves' ? 0.8 : 0.6) * (t === 'boss' ? 2.2 : t === 'micro' ? 0.5 : 1) }; }
  /* the server's reading of a fight's record: w = { ev: [[n, skill id, x, z, fx, fz, rock, tx, tz, miss]…], fe: [[n, mech, E, x, z, fx, fz]…], tr: [x, z, …] } */
  function judge(c, foe, w, byId, used, dur, st, regen, at) {
    var none = { d: 0, by: {}, mats: {} }; if (!w || !Array.isArray(w.ev) || !Array.isArray(w.tr) || w.tr.length < 2) return none;
    var ticks = Math.min(3000, Math.floor(dur / 100) + 20), tr = w.tr.slice(0, 2 * (Math.floor(ticks / 5) + 4)).map(Number), i; if (!tr.every(isFinite) || tr.length % 2) return none;
    for (i = 2; i < tr.length; i += 2) if (Math.hypot(tr[i] - tr[i - 2], tr[i + 1] - tr[i - 1]) > 14) return none;
    var left = {}, ev = [], mats = {}, mpPre = 0, lastPre = -1e9; for (var id in used) left[id] = used[id];
    w.ev.slice(0, 400).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (a) {
      if (!Array.isArray(a)) return; var s = byId[String(a[1])]; if (!s) return; var n = Math.round(+a[0]); if (!(n >= -900 && n <= ticks)) return; if (Math.hypot(a[2] - tr[0], a[3] - tr[1]) > 90) return;
      if (n < 0) { if (n - lastPre < 5) return; lastPre = n; mpPre += s.mp || 0; if (mpPre > st.mp + regen * 90) return; } else { var lk = s.id + '/' + (a[11] | 0); if (left[lk] == null) left[lk] = used[s.id] || 0; if (!(left[lk] > 0)) return; left[lk]--; }
      var e = event(c, s, { n: n, x: a[2], z: a[3], fx: a[4], fz: a[5], r: a[6], tx: a[7], tz: a[8], miss: a[9], hgt: massOf(foe).h, tree: Array.isArray(a[10]) ? a[10].map(Number) : null, part: a[11] | 0 }); if (!e) return; ev.push(e); if (e.id) mats[e.id] = (mats[e.id] || 0) + 1; });
    var capE = 3e4 * Math.pow(Math.max(1, foe.level || 1), 1.5), nf = 0; (Array.isArray(w.fe) ? w.fe : []).slice(0, 120).forEach(function (a) { if (!Array.isArray(a) || !/^(heat|current|launch|light)$/.test(a[1]) || ++nf > ticks / 10 + 1) return; var n = Math.round(+a[0]), E = Math.min(+a[2] || 0, capE); if (!(n >= 0 && n <= ticks) || !(E > 0) || !a.slice(3, 7).every(isFinite)) return; ev.push({ n: n, mech: a[1], E: E, x: a[3], z: a[4], fx: a[5], fz: a[6], mass: 0.03 }); });
    var out = replay({ ev: ev, tr: tr, now: at ? (Math.abs(+w.t0 - at) < 9e4 ? +w.t0 : at) - 1 : 0 }, massOf(foe), ticks); out.mats = mats; return out;
  }
  function facts(c, W, th) { // what you can see in a thing, by how well you know it: [need, text]
    var P = root.ELY_PHYS, J = function (x) { return P.fmtJ(x); }, m = MAT[th.id], x = th.c, out = [], r = th.rock;
    if (r) { out.push([5, Math.round(r.m) + ' kg'], [9, r.seat > 0 ? 'its socket lets go at ' + J(r.m * g * r.seat * 1.4) : 'it lies loose'], [14, 'at 5 m/s it carries ' + J(0.5 * r.m * 25)], [20, r.crack > 0.35 ? 'cracked right through one side: it breaks for ' + J(W.split(r)) : 'sound: it breaks for ' + J(W.split(r))]); }
    else if (th.tree) { var t = th.tree; out.push([4, Math.round(t.h) + ' m tall, about ' + (t.m > 1500 ? (t.m / 1000).toFixed(1) + ' t' : Math.round(t.m / 10) * 10 + ' kg')], [8, 'to cut it through: ' + J(t.need) + (t.cut ? ', ' + Math.round(t.cut / t.need * 100) + '% done' : '')], [13, 'falling, it carries ' + J(t.m * g * t.h / 2) + ', most of it at the far end'], [18, 'alive and wet inside: it will not burn standing']); }
    else if (th.id === 'water') { var kg = W.pool(x) + x.ice; out.push([3, Math.round(kg) + ' kg on this square metre, ' + (kg < 5 ? 'a film' : (kg / 10).toFixed(0) + ' cm deep')], [8, 'to freeze it: ' + J(kg * (4186 * 17 + 3.34e5)) + '; to boil it away: ' + J(kg * (4186 * 83 + 2.26e6))], [12, 'whatever stands in it is part of the circuit'], [18, '1 kg makes 1.7 m³ of steam']); }
    else if (th.id === 'wood' || th.id === 'grass') { out.push([2, x.F.toFixed(x.F < 1 ? 2 : 0) + ' kg on this square metre, ' + (x.wet > 0.4 ? 'damp' : x.wet > 0.15 ? 'nearly dry' : 'dry')], [6, 'to light 10 g of it: ' + J(W.toLight(x) * 0.01) + ', if you keep it to 10 g'], [11, 'burning, it gives back ' + J(x.F * m.H)], [17, 'it burns out in about ' + Math.round(m.tau * 1.5) + ' s; flame leans uphill']); }
    else { var s = W.sat(x), pav = x.paved; out.push([3, pav ? 'cut basalt, fitted' : (s > 0.95 ? 'soaked' : s > 0.6 ? 'wet' : s > 0.25 ? 'damp' : 'dry') + ', ' + Math.round(s * 100) + '% of the water it can hold'], [7, m.cut + ' J breaks a kilogram loose: ' + J(m.cut * m.rho * 0.3) + ' for a hole 30 cm deep and 1 m² wide'], [12, pav ? 'it will not sink under anything' : 'broken up and soaked, it holds a tenth of what it does now'], [18, 'it carries current ' + (m.sig[0] + (m.sig[1] - m.sig[0]) * s > 0.02 ? 'well' : 'badly') + (s > 0.85 ? ', and through wet feet' : ', but dry feet keep it out')]); }
    return out;
  }
  root.ELY_MATTER = { BODY: BODY, KG: KG, wind: wind, rain: rain, damp: damp, holdOf: holdOf, event: event, judge: judge, massOf: massOf, TALL: TALL, facts: facts, soilAt: soilAt, MAT: MAT, IDS: Object.keys(MAT), DT: DT, World: World, base: base, rockAt: rockAt, log: log, know: know, eff: eff, read: read, replay: replay, idOf: ID_OF };
})(typeof window !== 'undefined' ? window : globalThis);
