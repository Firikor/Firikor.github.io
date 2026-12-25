/* Elysium camping: cold, fire, shelter and food. Real heat and real joules, no glitter.
   The air has a temperature (the zone's climate, the hour, the height) and a wind. A body makes heat (about 80 W at rest,
   far more moving: the cost of transport is joules per kilogram per metre) and loses it through its clothes and the air
   around them (a heat balance: skin to air across the clothing's insulation and the air's own film, plus breath and the
   evaporation of wet clothes). The core temperature drifts by the net power over the body's heat capacity. A fire burns
   wood at a rate in kg/h that grows with the pile on it; a fraction of its power is radiated and falls with the square
   of the distance. A shelter blocks the wind and keeps a little heat in. Food is energy in kJ, real masses, real values.

   Who decides what (documented choice): the per-frame heat and energy simulation runs in the browser (it needs the body's
   motion every frame). The server decides everything that is kept or affects progress: what food you have and eat, the
   energy store's total over time (bodySync: at least a resting burn, at most the hardest a body can work, for the time
   since the last sync, capped at 15 min per gap so a logged-off body is not starved), where a camp stands, its fuel and
   whether it is lit at a given time (fuel is a closed form of the time: no ticking needed), placement cooldowns, resting
   heals (granted on waking, from the seconds a lit fire actually burned) and the respawn point.

   No DOM. Runs in the browser, in Node and in Deno (the server). ES5. Load AFTER elysium-trade.js and elysium-dig.js
   and BEFORE elysium-act.js. Registers its actions on ELY_ACT_EXT, its food and gear with ELY_DIG (masses) and
   ELY_TRADE (Pell's prices), and a kill's meat on ELY_ACT_SPOILS. */
(function (root) {
  'use strict';
  var D = function () { return root.ELY_DATA; }, GEO = function () { return root.ELY_GEO; }, SYS = function () { return root.ELY_SYS; };
  var DIG = function () { return root.ELY_DIG; }, TECH = function () { return root.ELY_TECH; }, ITEMS = function () { return root.ELY_ITEMS; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var r1 = function (x) { return Math.round(x * 10) / 10; }, r2 = function (x) { return Math.round(x * 100) / 100; };
  var TAU = Math.PI * 2, G0 = 9.81;

  /* ───────────── the sky's clock (the same as the world's: one game day = D.gameDayMs) ───────────── */
  function dayMs() { var d = D(); return (d && d.gameDayMs) || 3600000; }
  function phase(now) { var M = dayMs(); return ((now % M) + M) % M / M; } // 0 sunrise, .25 noon, .5 sunset, .75 midnight
  function sunUp(now) { return 0.82 * Math.sin(phase(now) * TAU); }      // the sine of the sun's elevation, as the world draws it
  function isNight(now) { return sunUp(now) < -0.03; }

  /* ───────────── the air ─────────────
     mean: the zone's daily mean (°C); amp: half the day's swing; wind: m/s. The City's stone holds the day's heat; the Hollows
     are high scree in the wind; the mire is warm and still; the Heart is cold: the world-tree draws the warmth out of the ground. */
  var CLIMATE = {
    city:    { mean: 15, amp: 5, wind: 2.5, note: 'Basalt that holds the day’s heat into the night.' },
    edge:    { mean: 12, amp: 7, wind: 3.5, note: 'Open forest: the wind off the plain comes through.' },
    hollows: { mean: 7, amp: 9, wind: 5, note: 'High scree and bare ridges. Clear nights, hard wind.' },
    jungle:  { mean: 25, amp: 4, wind: 0.8, note: 'The mire: warm, wet and still. Even its nights are mild.' },
    grove:   { mean: 14, amp: 5, wind: 1.2, note: 'Old trees keep the wind out and some of the day in.' },
    heart:   { mean: 4, amp: 6, wind: 1.5, note: 'The world-tree drinks the warmth of the ground. Nights here freeze.' },
    /* the wide world (v33) */
    downs:   { mean: 13, amp: 6, wind: 4, note: 'Open hills. There is always some wind and nowhere to be out of it.' },
    steppe:  { mean: 14, amp: 10, wind: 5.5, note: 'Nothing between you and the weather. Hot noons, cold nights.' },
    pine:    { mean: 6, amp: 5, wind: 1.2, note: 'The trees stop the wind. They stop the sun as well.' },
    crag:    { mean: 6, amp: 8, wind: 7, note: 'Bare rock and height. The wind has had a long run at you.' },
    snow:    { mean: -8, amp: 6, wind: 4.5, note: 'It does not thaw. Cloth, fire, and not standing still.' },
    marsh:   { mean: 11, amp: 4, wind: 2, note: 'Damp gets into everything. Wet clothes keep nobody warm.' },
    dunes:   { mean: 27, amp: 15, wind: 3.5, note: 'Sand holds no heat. It bakes you by day and forgets you by night.' },
    wilds:   { mean: 27, amp: 4, wind: 0.6, note: 'Still, wet, hot air. You cannot sweat into it.' },
    glass:   { mean: 19, amp: 15, wind: 4, note: 'White ground throws the sun back at you from below.' },
    ash:     { mean: 23, amp: 5, wind: 3, note: 'The ground is warm. It is not a comfort.' },
    sea:     { mean: 10, amp: 2, wind: 8, note: 'Wind off open water.' }
  };
  var LAPSE = 0.0065; // K per metre of height
  function zoneOf(x, z) { var g = GEO(); return g ? g.zoneAt(x, z) : 'edge'; }
  /* air temperature (°C) at a place and time; warmest at about 14:40, coldest at about 02:40 */
  function airTemp(x, z, now, y) {
    var cl = CLIMATE[zoneOf(x, z)] || CLIMATE.edge, ph = phase(now);
    var h = y != null ? y : (GEO() ? GEO().height(x, z) : 0);
    return cl.mean + cl.amp * Math.cos(TAU * (ph - 0.36)) - LAPSE * Math.max(0, h - 10);
  }
  /* wind (m/s): the zone's, with slow gusts that are the same for everyone at a place and time */
  function windAt(x, z, now) {
    var cl = CLIMATE[zoneOf(x, z)] || CLIMATE.edge;
    return Math.max(0, cl.wind * (1 + 0.35 * Math.sin(now / 97000 + x / 300) + 0.15 * Math.sin(now / 23000 + z / 170)));
  }
  function waterTemp(x, z) { var cl = CLIMATE[zoneOf(x, z)] || CLIMATE.edge; return cl.mean - 2; }

  /* ───────────── clothing ─────────────
     clo: insulation (1 clo = 0.155 m²K/W). wp: the share of the wind it keeps off. Wet clothing keeps about a third. */
  var CLOTHES = {
    monk: { clo: 0.7, wp: 0.1 }, coat: { clo: 1.2, wp: 0.35 }, scholar: { clo: 0.9, wp: 0.15 }, leather: { clo: 1.0, wp: 0.6 },
    pelt: { clo: 1.8, wp: 0.5 }, bark: { clo: 0.8, wp: 0.4 }, scale: { clo: 1.0, wp: 0.7 }, wyvern: { clo: 1.4, wp: 0.7 }, none: { clo: 0.6, wp: 0.1 }
  };
  function clothesOf(c) { var lk = (c && c.kit && c.kit.look) || {}; var o = CLOTHES[lk.outfit] || CLOTHES.none; return { id: lk.outfit || 'none', clo: o.clo, wp: o.wp }; }

  /* ───────────── the body ───────────── */
  var CORE0 = 37, C_TISSUE = 3500;   // J/(kg·K): the body's specific heat
  var STORE_CAP = 10000, STORE0 = 8000; // kJ: the ready store (glycogen and the last meals), not the fat
  var BASAL = 80;                     // W: a 70 kg body at rest
  var P_MAX = 2500;                   // W: more than any body sustains (a sprint)
  var SYNC_GAP = 15 * 60;             // s: the longest gap a sync charges for
  function bodyMass(c) { var g = GEO(); if (g && g.bodyOf) return g.bodyOf(c && c.species).mass; return 70; }
  function area(M) { return 1.8 * Math.pow(M / 70, 2 / 3); } // m²: skin area scales as mass^(2/3)
  function basal(M) { return BASAL * Math.pow(M / 70, 0.75); } // Kleiber
  /* metabolic power (W) for what the body is doing.
     act: { v: m/s over the ground, climb: m/s upward, load: kg carried, fight, dig: W of mechanical work, swim, sleep } */
  function metabolic(M, act) {
    act = act || {};
    var m = M + (act.load || 0), v = Math.max(0, act.v || 0), P = basal(M) * (act.sleep ? 0.85 : 1);
    if (act.swim) P += 600 * Math.pow(M / 70, 0.75) + 120 * v;
    else if (v > 0.2) P += (v > 2.2 ? 4.0 : 2.0) * m * v;         // cost of transport, J/(kg·m): walking ≈ 2, running ≈ 4
    if (act.climb > 0) P += m * G0 * act.climb / 0.25;            // muscle is about 25% efficient lifting a body
    if (act.fight) P += 500;
    if (act.dig) P += act.dig / 0.25;
    return P;
  }
  /* one step of the heat balance.
     s: { T: core °C, wet: 0..1 (≈ kg of water in the clothes), E: kJ in the ready store }
     env: { Ta, wind, rad: W absorbed from fires and bodies, shelterWind: share of the wind that gets in, dTa: K of air warmed
            by a shelter, water: in water, Tw, bed: lying in a bedroll }
     returns a new state and the terms, in watts */
  function heatStep(s, M, clo, env, act, dt) {
    var A = area(M), Ta = env.Ta + (env.dTa || 0), T = s.T, wet = s.wet || 0;
    var met = metabolic(M, act), work = Math.max(0, met - basal(M) * (act && act.sleep ? 0.85 : 1)), shiver = 0;
    if (T < 36.8) shiver = Math.min(300 * Math.pow(M / 70, 0.75), (36.8 - T) * 260); // shivering: muscle burning to make heat
    met += shiver;
    var heat = met - 0.2 * work;                       // a fifth of muscular work leaves as work, not heat
    var Ts = T - 3.5, cloE = clo.clo * (1 - 0.65 * wet) + (env.bed ? 2.0 : 0);
    var vAir = (env.wind || 0) * (1 - clo.wp) * (env.shelterWind != null ? env.shelterWind : 1) + Math.max(0, (act && act.v) || 0);
    var h = 4.7 + Math.max(3.1, 8.3 * Math.sqrt(vAir));  // W/(m²K): radiation + convection (ASHRAE)
    var Qdry, Qwet = 0, Qresp = met * (0.0014 * (34 - Ta) + 0.03), Qsweat = T > 37.1 ? Math.min(600, (T - 37.1) * 700) : 0;
    if (env.water) { Qdry = A * 0.8 * 40 * (Ts - env.Tw) + A * 0.2 * (Ts - Ta) / (0.155 * clo.clo + 1 / h); wet = 1; }
    else {
      Qdry = A * (Ts - Ta) / (0.155 * cloE + 1 / h);
      if (wet > 0) { // the water in your clothes evaporates: about 2.4 MJ/kg; a third of that is drawn from you
        var tau = 3600 / (1 + vAir / 2), dry = wet / tau + (env.rad || 0) * 0.5 / 2.4e6;
        Qwet = 0.3 * 2.4e6 * wet / tau;
        wet = Math.max(0, wet - dry * dt);
      }
    }
    var net = heat + (env.rad || 0) - Qdry - Qwet - Qresp - Qsweat;
    var T2 = clamp(T + net * dt / (C_TISSUE * M), 20, 42.5);
    var E2 = Math.max(0, (s.E != null ? s.E : STORE0) - met * dt / 1000);
    return { T: T2, wet: wet, E: E2, met: met, shiver: shiver, heat: heat, loss: Qdry + Qwet + Qresp + Qsweat, rad: env.rad || 0, net: net, h: h, Ta: Ta };
  }
  /* what the body's state does to it */
  function effects(T, E) {
    var sp = 1, sta = 1, hp = 0, label = 'warm';
    if (T < 36) { var k = clamp((36 - T) / 3, 0, 1); sp *= 1 - 0.3 * k; sta *= 1 - 0.6 * k; label = T < 35 ? 'hypothermic' : 'chilled'; }
    if (T < 33) { sp *= 0.8; hp = 0.004 * (33 - T + 1); label = 'freezing'; }   // share of max HP lost each second
    if (T > 38.5) { sta *= 0.5; label = 'overheating'; }
    if (T > 40) hp += 0.003 * (T - 40 + 1);
    var f = clamp(E / STORE_CAP, 0, 1);
    if (f < 0.25) { sp *= 0.75 + f; sta *= 0.4 + 2.4 * f; if (label === 'warm') label = 'hungry'; }
    if (E <= 0) { hp += 0.001; label = label === 'hungry' ? 'starving' : label; }
    return { speed: r2(sp), stamina: r2(sta), hp: hp, label: label };
  }

  /* ───────────── fire ─────────────
     A campfire burns wood at a + b·kg kilograms an hour (a bigger pile burns faster): with a = 1.2 kg/h and b = 0.4 /h,
     3 kg burns at 2.4 kg/h (≈ 11 kW) and lasts about 1.7 h; 10 kg at 5.2 kg/h lasts 3.7 h. The pile left after t seconds
     is (kg₀ + a/b)·e^(−bt) − a/b. Seasoned wood gives about 16 MJ/kg; about 30% of a campfire's power leaves as radiation. */
  var FIRE = { a: 1.2 / 3600, b: 0.4 / 3600, MJ: 16, radFrac: 0.3, maxKg: 10, minKg: 1, diam: 0.25 };
  function fuelAt(f, now) {
    if (!f || !(f.kg > 0)) return 0;
    var t = Math.max(0, (now - f.t) / 1000), c = FIRE.a / FIRE.b;
    return Math.max(0, (f.kg + c) * Math.exp(-FIRE.b * t) - c);
  }
  function burnoutAt(f) { if (!f || !(f.kg > 0)) return f ? f.t : 0; var c = FIRE.a / FIRE.b; return f.t + 1000 * Math.log((f.kg + c) / c) / FIRE.b; }
  function firePower(kg) { return kg > 0 ? (FIRE.a + FIRE.b * kg) * FIRE.MJ * 1e6 : 0; } // W
  /* flame height (m), Heskestad: L = 0.235·Q^(2/5) − 1.02·D, Q in kW */
  function flameHeight(P) { return P > 0 ? Math.max(0.12, 0.235 * Math.pow(P / 1000, 0.4) - 1.02 * FIRE.diam) : 0; }
  /* radiant power (W) absorbed by a body d metres from a fire of power P: a point source, a quarter of the skin facing it */
  function radiantAt(P, d, M) { var dd = Math.max(0.7, d); return P * FIRE.radFrac / (4 * Math.PI * dd * dd) * area(M || 70) * 0.3 * 0.9; }
  /* a body (skin ≈ 33 °C) radiates ~100 W net to cool air; what another body absorbs of it at d metres */
  function bodyRadiantAt(d, M) { var dd = Math.max(0.5, d); return 100 / (4 * Math.PI * dd * dd) * area(M || 70) * 0.3 * 0.9; }

  /* ───────────── shelter ─────────────
     wind: the share of the wind that still gets in; dT: the air inside warmed by trapped heat (a tent: + per body inside);
     reflect: a lean-to's back wall throws the fire's heat back onto you. */
  var SHELTER = {
    leanto: { name: 'Lean-to', wind: 0.25, dT: 2, perBody: 0.5, reflect: 1.4, wood: 12, note: 'A ridge pole on two forked posts, branches leaned on it and boughs on those. Its open side faces the fire.' },
    tent: { name: 'Hide tent', wind: 0.05, dT: 4, perBody: 2.5, reflect: 1, note: 'Pelts sewn over poles. No fire inside: it keeps your own heat in instead.' }
  };
  var SHELTER_R = 2.6, WARM_R = 6, CAMP_R = 6, REST_R = 4;

  /* ───────────── food and gear (materials: they weigh, Pell trades them) ─────────────
     kJ: energy a body gets from it; raw: it can be cooked (to what); note. Values from food tables:
     bread ≈ 10.5 MJ/kg, jerky ≈ 17 MJ/kg, fruit ≈ 2.5 MJ/kg, tubers ≈ 3.2 MJ/kg, raw meat ≈ 6.3 MJ/kg (raw, the gut gets
     about 70% of it; cooked meat has lost a quarter of its mass as water, none of its energy). */
  var FOOD = {
    bread: { kg: 0.4, kJ: 4200, v: 2, stock: true, note: 'A dark loaf from the City’s ovens. Keeps for days.' },
    'dried meat': { kg: 0.2, kJ: 3400, v: 4, stock: true, note: 'Strips of salted, smoked meat. Light for what it gives.' },
    'wild fruit': { kg: 0.3, kJ: 750, v: 1, note: 'A handful of soft fruit from the forest. Mostly water and sugar.' },
    roots: { kg: 0.4, kJ: 650, raw: 'roast roots', v: 1, note: 'Starchy tubers. Raw, the gut gets half of them; roast them first.' },
    'roast roots': { kg: 0.35, kJ: 1300, v: 1, note: 'Tubers roasted in the embers.' },
    'raw meat': { kg: 0.5, kJ: 2200, raw: 'cooked meat', v: 1, note: 'A cut from a beast you killed. Raw, the gut gets about 70% of it: cook it.' },
    'cooked meat': { kg: 0.375, kJ: 3150, v: 2, note: 'Meat roasted over a fire: it has lost water, not energy.' }
  };
  var GEAR = {
    firesteel: { kg: 0.08, v: 3, stock: true, note: 'A C-shaped steel striker. Struck on flint, it throws sparks hot enough to catch tinder.' },
    bedroll: { kg: 3, v: 6, stock: true, note: 'Felted wool in a waxed cover: about 2 clo more while you lie in it.' },
    'hide tent': { kg: 8, v: 20, stock: true, note: 'Pelts sewn over poles. Keeps the wind out and your own heat in.' }
  };
  var FUEL = ['wood', 'oak']; // firewood, or the smithy's oak
  var MAKE = {
    'hide tent': { mats: { pelt: 3, wood: 2 }, note: 'three pelts sewn over 2 kg of poles' },
    bedroll: { mats: { pelt: 1, fibre: 2 }, note: 'a pelt lined with fibre' }
  };
  /* meat a kill gives (pieces of 0.5 kg): a wolf is mostly meat; an ent is wood */
  var MEAT = { wolves: 3, raptors: 2, serpents: 1, wyverns: 4, malformed: 1 }, ENT_WOOD = 4;

  /* ───────────── what the forest floor holds ─────────────
     Deadfall lies in 8 m cells: whether a cell has any, and how much, comes from the ground's own dice. It grows back
     (wind brings more down) in two hours. Forage (fruit, roots) the same, back in half an hour. */
  var WCELL = 8, WOOD_REGROW = 2 * 3600e3, FORAGE_REGROW = 30 * 60e3, WOOD_DAY = 200, FORAGE_DAY = 60, TRAVEL = 26; /* v33: some people ride */
  var WOODY = { edge: [0.25, 3, 9], grove: [0.32, 4, 12], jungle: [0.22, 2, 8], heart: [0.3, 4, 14], hollows: [0.08, 2, 4], downs: [0.1, 2, 7], steppe: [0.03, 1, 3], pine: [0.36, 4, 14], crag: [0.05, 2, 4], snow: [0.08, 2, 6], marsh: [0.14, 2, 6], dunes: [0.02, 1, 3], wilds: [0.3, 3, 11], ash: [0.09, 2, 6], sea: [0.05, 1, 4] }; // v8: thinner, so wood takes finding // [share of cells, kg min, kg max]
  var FORAGE = { jungle: ['wild fruit', 0.28, 2], grove: ['wild fruit', 0.2, 1], edge: ['roots', 0.22, 1], heart: ['roots', 0.15, 1], hollows: ['roots', 0.06, 1], downs: ['roots', 0.22, 1], steppe: ['roots', 0.16, 1], pine: ['roots', 0.18, 1], crag: ['roots', 0.05, 1], snow: ['roots', 0.03, 1], marsh: ['roots', 0.2, 1], dunes: ['wild fruit', 0.02, 1], wilds: ['wild fruit', 0.34, 2] };
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function u01(str) { return hash(str) / 4294967296; }
  function wcell(x, z) { var i = Math.floor(x / WCELL), j = Math.floor(z / WCELL); return { i: i, j: j, key: i + ',' + j, cx: (i + 0.5) * WCELL, cz: (j + 0.5) * WCELL }; }
  function wetGround(x, z) { var g = GEO(); return g ? g.height(x, z) < 0.15 : false; }
  /* the deadfall in the cell at (x, z): { key, x, z, kg } (kg 0 if none) */
  function deadfall(x, z, now) {
    var c = wcell(x, z), zn = zoneOf(c.cx, c.cz), w = WOODY[zn]; if (!w) return { key: c.key, x: c.cx, z: c.cz, kg: 0, zone: zn };
    var gen = Math.floor((now || 0) / WOOD_REGROW), s = c.key + '|' + gen;
    var px = c.cx + (u01('x' + s) - 0.5) * WCELL * 0.7, pz = c.cz + (u01('z' + s) - 0.5) * WCELL * 0.7;
    var g = GEO(), onPath = g && g.pathDist && g.pathDist(px, pz) < 3;
    if (u01('w' + s) > w[0] || onPath || wetGround(px, pz)) return { key: c.key, x: px, z: pz, kg: 0, zone: zn, gen: gen };
    return { key: c.key, x: r1(px), z: r1(pz), kg: r1(w[1] + u01('k' + s) * (w[2] - w[1])), zone: zn, gen: gen };
  }
  function forageAt(x, z, now) {
    var c = wcell(x, z), zn = zoneOf(x, z), f = FORAGE[zn]; if (!f || wetGround(x, z)) return { key: c.key, id: null, n: 0, zone: zn };
    var gen = Math.floor((now || 0) / FORAGE_REGROW), s = c.key + '|' + gen;
    if (u01('f' + s) > f[1]) return { key: c.key, id: null, n: 0, zone: zn, gen: gen };
    return { key: c.key, id: f[0], n: f[2], zone: zn, gen: gen };
  }

  /* ───────────── the camp, as the server keeps it (kit.camp) ─────────────
     { x, z, zone, at, t: last tended, fire: { kg, t } | null, shelter: 'leanto' | 'tent' | null, bed: bool }
     It stands for CAMP_MS after it was last tended (fed, slept at, built on); after that the weather has it. */
  var CAMP_MS = 6 * 3600e3, SITE_COOL = 60e3;
  function alive(cp, now) { return !!cp && cp.x != null && now - (cp.t || cp.at || 0) < CAMP_MS; }
  function fireOf(cp, now) {
    if (!cp || !cp.fire) return { kg: 0, lit: false, P: 0, out: 0 };
    var kg = fuelAt(cp.fire, now), P = firePower(kg);
    return { kg: r2(kg), lit: kg > 0.05, P: Math.round(P), rad: Math.round(P * FIRE.radFrac), flame: r2(flameHeight(P)), out: Math.round(burnoutAt(cp.fire)) };
  }
  function campView(cp, now) {
    if (!alive(cp, now)) return null;
    var f = fireOf(cp, now);
    return { x: cp.x, z: cp.z, zone: cp.zone, at: cp.at, t: cp.t, until: (cp.t || cp.at) + CAMP_MS, fire: f, shelter: cp.shelter || null, bed: !!cp.bed };
  }
  /* every camp standing in a list of characters (rows), for drawing them and warming at them */
  function camps(rows, now) {
    var out = [];
    (rows || []).forEach(function (r) { var cp = r && r.kit && r.kit.camp, v = campView(cp, now); if (v) { v.id = r.id; v.alias = r.alias; out.push(v); } });
    return out;
  }

  /* ───────────── the environment a body is in (the client calls this a few times a second) ─────────────
     o: { x, z, y, now, M, camps: [campView with id], bodies: [{x, z}], inShelterOf: camp id or null } */
  function envAt(o) {
    var now = o.now, Ta = airTemp(o.x, o.z, now, o.y), wind = windAt(o.x, o.z, now), rad = 0, shelterWind = 1, dTa = 0, sh = null, fires = [], reflect = 1;
    (o.camps || []).forEach(function (cp) {
      var d = Math.hypot(cp.x - o.x, cp.z - o.z);
      if (cp.shelter && d < SHELTER_R) { var S = SHELTER[cp.shelter]; if (S && S.wind < shelterWind) { shelterWind = S.wind; dTa = S.dT; sh = { id: cp.id, kind: cp.shelter, S: S }; reflect = S.reflect; } }
      if (cp.fire && cp.fire.lit && d < 25) fires.push({ d: d, P: cp.fire.P });
    });
    fires.forEach(function (f) { rad += radiantAt(f.P, f.d, o.M) * (f.d < SHELTER_R + 1.5 ? reflect : 1); });
    var bodies = 0;
    (o.bodies || []).forEach(function (b) { var d = Math.hypot(b.x - o.x, b.z - o.z); if (d < 3) rad += bodyRadiantAt(d, o.M); if (sh && d < SHELTER_R) bodies++; });
    if (sh) dTa += sh.S.perBody * bodies;
    return { Ta: Ta, wind: wind, rad: rad, shelterWind: shelterWind, dTa: dTa, shelter: sh ? sh.kind : null, fires: fires.length, night: isNight(now), Tw: waterTemp(o.x, o.z) };
  }

  /* ───────────── night beasts ─────────────
     Wolves, swarms and the malformed hunt by night (they see you from further, move faster); ents, vines and wyverns
     are creatures of the day. Every beast but a wyvern keeps away from a fire. */
  var NOCTURNAL = { wolves: 1, swarms: 1, malformed: 1, serpents: 0.5 }, DIURNAL = { ents: 1, vines: 1, wyverns: 1, raptors: 0.3 };
  function beastK(fam, now) {
    var n = isNight(now), nk = NOCTURNAL[fam] || 0, dk = DIURNAL[fam] || 0;
    if (n) return { aggro: 1 + 0.6 * nk - 0.3 * dk, speed: 1 + 0.15 * nk };
    return { aggro: 1 - 0.15 * nk, speed: 1 };
  }
  function fireShy(fam) { return fam !== 'wyverns'; }
  /* how far a beast keeps from a fire of power P (m): it will not come closer than the flames' glare carries */
  function fearRadius(P) { return P > 0 ? clamp(3 + Math.sqrt(P / 1000) * 1.5, 3, 10) : 0; }

  /* ───────────── the store (kit.body) ───────────── */
  function bodyOf(k, now) { var b = k.body = k.body || {}; if (b.E == null) { b.E = STORE0; b.t = now; } if (b.t == null) b.t = now; return b; }
  /* charge the store for the time since the last sync: between a resting burn and the hardest a body can work */
  function charge(c, k, burn, now) {
    var b = bodyOf(k, now), M = bodyMass(c), dt = clamp((now - b.t) / 1000, 0, SYNC_GAP);
    var lo = basal(M) * 0.85 * dt / 1000, hi = P_MAX * Math.pow(M / 70, 0.75) * dt / 1000, x = +burn;
    var used = isFinite(x) ? clamp(x, lo, hi) : lo;
    if (k.rest && k.rest.at) used = lo; // asleep
    b.E = r1(Math.max(0, b.E - used)); b.t = now;
    return { used: r1(used), lo: r1(lo), hi: r1(hi), dt: r1(dt) };
  }

  /* ───────────── registering food and gear with the pack (masses) and with Pell (prices) ───────────── */
  var NAMES = {};
  function register() {
    var dg = DIG(), T = root.ELY_TRADE = root.ELY_TRADE || {}, V = T.VALUE = T.VALUE || {};
    Object.keys(FOOD).forEach(function (id) { var f = FOOD[id]; if (dg && dg.MAT_KG) dg.MAT_KG[id] = f.kg; if (!V[id]) V[id] = { v: f.v, unit: 'pc', stock: !!f.stock, name: nameOf(id), note: f.note + ' (' + f.kg + ' kg, ' + f.kJ + ' kJ)' }; });
    Object.keys(GEAR).forEach(function (id) { var g = GEAR[id]; if (dg && dg.MAT_KG) dg.MAT_KG[id] = g.kg; if (!V[id]) V[id] = { v: g.v, unit: 'pc', stock: !!g.stock, name: nameOf(id), note: g.note + ' (' + g.kg + ' kg)' }; });
    if (!V.wood) V.wood = { v: 1, unit: 'kg', stock: true, name: 'Firewood', note: 'Split, seasoned hardwood. About 16 MJ a kilogram in a fire.' };
  }
  function nameOf(id) { return NAMES[id] || (id === 'wood' ? 'Firewood' : id.charAt(0).toUpperCase() + id.slice(1)); }
  register();

  /* ───────────── the actions ───────────── */
  function cdOf(k) { return k.cd = k.cd || {}; }
  function wait(k, key, now, fail) { var u = cdOf(k)[key] || 0; if (now < u) fail('Not yet: ' + Math.ceil((u - now) / 1000) + 's.'); }
  function xz(a, fail) { var x = +a.x, z = +a.z; if (!isFinite(x) || !isFinite(z)) fail('Where?'); return { x: x, z: z }; }
  function have(k, id) { return (k.mats || {})[id] || 0; }
  function take(k, id, n) { k.mats[id] = (k.mats[id] || 0) - n; if (k.mats[id] <= 1e-9) delete k.mats[id]; }
  function give(k, id, n) { k.mats = k.mats || {}; k.mats[id] = r2((k.mats[id] || 0) + n); }
  function fuelHave(k) { return FUEL.reduce(function (s, id) { return s + have(k, id); }, 0); }
  function takeFuel(k, kg) { var left = kg; FUEL.forEach(function (id) { var t = Math.min(left, have(k, id)); if (t > 0) { take(k, id, t); left -= t; } }); return kg - left; }
  function enc(c) { var dg = DIG(); return dg ? dg.encumbrance(c) : { load: 0, max: 1e9 }; }
  function roomFor(c, kg, owner) { if (owner) return true; var e = enc(c); return e.load + kg <= e.max + 1e-6; }
  function travel(k, x, z, now, owner, fail) { // nobody runs faster than legs carry them between two acts on the ground
    var g = k.gather = k.gather || {}; if (owner || !g.last) return;
    var dist = Math.hypot(x - g.last.x, z - g.last.z), dt = Math.max(0, now - g.last.t) / 1000, G = GEO();
    var nearWell = G && placesBy(G, x, z, 120).some(function (p) { return p.kind === 'well' && (!p.land || (k.wells || []).indexOf(p.id) >= 0); });
    if (dist > TRAVEL * dt + 40 && !nearWell) fail('You could not have walked there since.');
  }
  function placesBy(G, x, z, r) { return G.isHome && !G.isHome(x, z) ? G.placesNear(x, z, r) : G.allPlaces().filter(function (p) { return Math.hypot(p.x - x, p.z - z) < r; }); }
  function mark(k, x, z, now) { var g = k.gather = k.gather || {}; g.last = { x: Math.round(x), z: Math.round(z), t: now }; }
  function canLight(c, k, how, owner) {
    if (owner) return { ok: true, how: 'will' };
    if (how === 'soul') { var T = TECH(); return T && (T.knows(c, 'warm-touch') || T.knows(c, 'heat-reach') || T.knows(c, 'melt')) ? { ok: true, how: 'soul' } : { ok: false, why: 'Lighting a fire with your soul needs Warm touch (a Thermal technique).' }; }
    if (have(k, 'firesteel') > 0) return { ok: true, how: 'firesteel' };
    var steel = (k.tools || []).some(function (t) { return t.mat === 'steel'; }) || (k.items || []).some(function (it) { return it.mat === 'steel'; });
    if (((k.finds || {}).flint || 0) > 0 && steel) return { ok: true, how: 'flint' };
    var T2 = TECH(); if (T2 && T2.knows(c, 'warm-touch')) return { ok: false, why: 'Nothing to strike a spark with. Choose your soul (Warm touch) to light it.' };
    return { ok: false, why: 'Nothing to strike a spark with: a firesteel (Pell sells them), or flint and anything of steel.' };
  }
  function hostCamp(c, k, a, ctx) { // your own camp, or (args.foe) someone else's, read from their row by the server
    if (a.foe != null && ctx.foe && String(ctx.foe.id) === String(a.foe)) return { cp: ctx.foe.kit && ctx.foe.kit.camp, host: String(ctx.foe.id), mine: false };
    return { cp: k.camp, host: String(c.id), mine: true };
  }

  /* camp {op, ...}: fire (lay and light), feed, shelter, bed, make, strike, abandon */
  function campAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, owner = tl.owner, op = String(a.op || ''), cp = alive(k.camp, now) ? k.camp : null;
    if (!cp) k.camp = null;
    var here = function () { var p = xz(a, fail); if (!cp || Math.hypot(p.x - cp.x, p.z - cp.z) > CAMP_R) fail('You are not at your camp.'); return p; };
    var res = {};
    if (op === 'fire') {
      var p = xz(a, fail), G = GEO(), zn = zoneOf(p.x, p.z);
      if (zn === 'city') fail('No fires in the City’s streets. Camp in the forest.');
      if (G && G.height(p.x, p.z) < 0.15) fail('Too wet to hold a fire.');
      if (G && placesBy(G, p.x, p.z, 60).some(function (pl) { return pl.kind === 'town' || Math.hypot(pl.x - p.x, pl.z - p.z) < 6; })) fail('Too close to something that should not burn. Move a few paces.');
      var kg = a.kg == null ? 3 : +a.kg; if (!(kg >= FIRE.minKg)) fail('A fire needs at least ' + FIRE.minKg + ' kg of wood to catch.');
      if (!owner && fuelHave(k) < kg - 1e-6) fail('You have ' + r1(fuelHave(k)) + ' kg of wood; that fire needs ' + r1(kg) + ' kg.');
      var lit = canLight(c, k, String(a.how || ''), owner); if (!lit.ok) fail(lit.why);
      var same = cp && Math.hypot(p.x - cp.x, p.z - cp.z) <= CAMP_R;
      if (!same) {
        if (cp && (cp.shelter || cp.bed)) fail('Your camp still stands ' + Math.round(Math.hypot(p.x - cp.x, p.z - cp.z)) + ' m away, with your ' + (cp.shelter === 'tent' ? 'tent' : cp.bed ? 'bedroll' : 'lean-to') + '. Strike it first, or abandon it.');
        if (!owner) wait(k, 'campSite', now, fail);
        cp = k.camp = { x: r1(p.x), z: r1(p.z), zone: zn, at: now, t: now, fire: null, shelter: null, bed: false };
        cdOf(k).campSite = now + SITE_COOL; res.made = true;
      }
      var f0 = fuelAt(cp.fire, now);
      if (f0 > 0.05) fail('The fire is already burning (' + r1(f0) + ' kg on it). Feed it instead.');
      if (!owner) takeFuel(k, kg);
      cp.fire = { kg: r2(Math.min(FIRE.maxKg, kg)), t: now }; cp.t = now; res.lit = lit.how;
    } else if (op === 'feed') {
      here(); var f1 = fuelAt(cp.fire, now); if (!(f1 > 0.05)) fail('The fire is out. Lay and light a new one.');
      var add = Math.min(+a.kg || 1, FIRE.maxKg - f1); if (!(add > 0.05)) fail('It cannot take more: ' + FIRE.maxKg + ' kg is a big campfire already.');
      if (!owner && fuelHave(k) < add - 1e-6) fail('You have ' + r1(fuelHave(k)) + ' kg of wood.');
      if (!owner) takeFuel(k, add);
      cp.fire = { kg: r2(f1 + add), t: now }; cp.t = now; res.fed = r2(add);
    } else if (op === 'shelter') {
      here(); var kind = String(a.kind || ''), S = SHELTER[kind]; if (!S) fail('Build what?');
      if (cp.shelter) fail('There is already a ' + SHELTER[cp.shelter].name.toLowerCase() + ' here.');
      if (kind === 'leanto') { if (!owner && fuelHave(k) < S.wood - 1e-6) fail('A lean-to takes about ' + S.wood + ' kg of branches; you have ' + r1(fuelHave(k)) + ' kg of wood.'); if (!owner) takeFuel(k, S.wood); }
      else { if (!owner && have(k, 'hide tent') < 1) fail('You have no tent. Pell sells them; or sew one from three pelts.'); if (!owner) take(k, 'hide tent', 1); }
      cp.shelter = kind; cp.t = now; res.shelter = kind;
    } else if (op === 'bed') {
      here(); if (cp.bed) fail('Your bedroll is already laid out.');
      if (!owner && have(k, 'bedroll') < 1) fail('You have no bedroll.'); if (!owner) take(k, 'bedroll', 1);
      cp.bed = true; cp.t = now; res.bed = true;
    } else if (op === 'make') {
      var what = String(a.what || ''), R = MAKE[what]; if (!R) fail('Make what?');
      Object.keys(R.mats).forEach(function (m) { if (!owner && have(k, m) < R.mats[m]) fail('A ' + what + ' takes ' + R.note + '. You have ' + r1(have(k, m)) + ' ' + m + '.'); });
      if (!owner) Object.keys(R.mats).forEach(function (m) { take(k, m, R.mats[m]); });
      give(k, what, 1); res.made = what;
    } else if (op === 'strike') {
      if (!cp) fail('You have no camp standing.');
      here(); var back = (cp.shelter === 'tent' ? GEAR['hide tent'].kg : 0) + (cp.bed ? GEAR.bedroll.kg : 0);
      if (!roomFor(c, back, owner)) fail('You could not carry the tent and bedroll as well: make room first.');
      if (cp.shelter === 'tent') give(k, 'hide tent', 1);
      if (cp.bed) give(k, 'bedroll', 1);
      res.struck = { tent: cp.shelter === 'tent', bed: !!cp.bed }; k.camp = null; if (k.home && k.home.host === String(c.id)) k.home = null;
    } else if (op === 'abandon') {
      if (!cp) fail('You have no camp standing.');
      k.camp = null; res.abandoned = true; if (k.home && k.home.host === String(c.id)) k.home = null;
    } else fail('Do what at camp?');
    res.camp = campView(k.camp, now);
    return res;
  }
  /* woodGather {x, z}: pick up deadwood in the cell you stand in, up to 3 kg a time; ~6 s + 4 s a kilogram */
  function woodAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, owner = tl.owner, p = xz(a, fail);
    if (!owner) wait(k, 'wood', now, fail);
    travel(k, p.x, p.z, now, owner, fail);
    var g = k.gather = k.gather || {}, day = Math.floor(now / 864e5); if (g.day !== day) { g.day = day; g.wood = 0; g.food = 0; }
    if (!owner && g.wood >= WOOD_DAY) fail('Your hands are cut and full of splinters: ' + WOOD_DAY + ' kg is a day’s gathering.');
    var df = deadfall(p.x, p.z, now); if (!(df.kg > 0)) fail(zoneOf(p.x, p.z) === 'city' ? 'There is no deadwood in the City.' : 'No deadwood lies here. Look under the trees.');
    if (Math.hypot(df.x - p.x, df.z - p.z) > 4) fail('The deadwood is a few paces off.');
    g.cells = g.cells || {}; var cell = g.cells[df.key]; if (cell && cell.gen !== df.gen) cell = null;
    var left = r2(df.kg - (cell ? cell.kg : 0)); if (!(left > 0.05)) fail('You have taken all the deadwood here. More comes down in time.');
    var kg = Math.min(3, left);
    if (!roomFor(c, kg, owner)) { var e = enc(c); kg = r1(Math.max(0, e.max - e.load)); if (kg < 0.3) fail('You cannot carry any more.'); }
    give(k, 'wood', kg); g.cells[df.key] = { gen: df.gen, kg: r2((cell ? cell.kg : 0) + kg), t: now };
    // forget cells that have grown back
    Object.keys(g.cells).forEach(function (key) { if (now - g.cells[key].t > WOOD_REGROW) delete g.cells[key]; });
    var secs = 6 + 4 * kg; cdOf(k).wood = now + secs * 1000; g.wood = r1((g.wood || 0) + kg); mark(k, p.x, p.z, now);
    return { kg: r2(kg), left: r2(left - kg), secs: secs, key: df.key, enc: enc(c) };
  }
  /* gather {k, x, z} (v32): whatever you have broken with your own hands. tree, log, rock, fern, cap. The page breaks it; what it is worth, how often and how far apart is decided here */
  var GIVES = { tree: [['oak', 2], ['wood', 3]], log: [['wood', 3]], rock: [['basalt', 2]], fern: [['fibre', 1]], cap: [['dust', 1]] }, NEEDS = { tree: 3500, log: 800, rock: 1200, fern: 250, cap: 250 }, GATHER_DAY = 160, AGAIN = 3600e3;
  function h01(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; }
  function gatherAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, owner = tl.owner, p = xz(a, fail), kind = String(a.k || ''), L = GIVES[kind]; if (!L) fail('There is nothing to take from that.');
    if (zoneOf(p.x, p.z) === 'city') fail('That belongs to somebody.'); travel(k, p.x, p.z, now, owner, fail);
    var g = k.gather = k.gather || {}, day = Math.floor(now / 864e5), T = g.took = g.took || {}, key = kind + ':' + Math.round(p.x / 2) + ',' + Math.round(p.z / 2), was = T[key]; if (g.hday !== day) { g.hday = day; g.hand = 0; }
    Object.keys(T).forEach(function (q) { if (now - T[q].t > AGAIN) delete T[q]; }); if (T[key] && T[key].n >= (kind === 'log' ? 2 : 1)) fail('There is nothing left of it.'); if (!owner && now - (g.lastG || 0) < NEEDS[kind]) fail('Not so fast.');
    if (!owner && (g.hand || 0) >= GATHER_DAY) fail('Your hands are raw. That is enough for one day: ' + GATHER_DAY + ' kg.');
    if (kind === 'rock' && h01(key) < 0.22) L = L.concat([['flint', 1]]); var got = [], dg = DIG(), kgOf = function (id) { return dg && dg.matKg ? dg.matKg(id) : 1; };
    L.forEach(function (q) { var n = q[1]; while (n > 0 && !roomFor(c, n * kgOf(q[0]), owner)) n--; if (n > 0) { give(k, q[0], n); got.push([q[0], n, nameOf(q[0])]); g.hand = r1((g.hand || 0) + n * kgOf(q[0])); } });
    if (!got.length) fail('You cannot carry any more. Put something down, or build with it.'); T[key] = { t: now, n: ((was || {}).n || 0) + 1 }; var ks = Object.keys(T); if (ks.length > 150) ks.sort(function (x, y) { return T[x].t - T[y].t; }).slice(0, ks.length - 150).forEach(function (q) { delete T[q]; }); g.lastG = now; mark(k, p.x, p.z, now);
    if (root.ELY_BODY && !owner) root.ELY_BODY.learn(c, 'm', kind === 'rock' ? 'stone' : kind === 'fern' ? 'grass' : 'wood', 1); // your hands learn what it is
    return { got: got, enc: enc(c) };
  }
  /* forage {x, z}: fruit in the mire and the grove, roots at the edge and in the Heart; 12 s */
  function forageAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, owner = tl.owner, p = xz(a, fail);
    if (!owner) wait(k, 'forage', now, fail);
    travel(k, p.x, p.z, now, owner, fail);
    var g = k.gather = k.gather || {}, day = Math.floor(now / 864e5); if (g.day !== day) { g.day = day; g.wood = 0; g.food = 0; }
    if (!owner && g.food >= FORAGE_DAY) fail('You have picked the forest near bare today.');
    var fa = forageAt(p.x, p.z, now); cdOf(k).forage = now + 12e3; mark(k, p.x, p.z, now);
    g.fcells = g.fcells || {}; Object.keys(g.fcells).forEach(function (key) { if (now - g.fcells[key] > FORAGE_REGROW) delete g.fcells[key]; });
    if (g.fcells[fa.key]) return { found: null, why: 'Already picked over here.' };
    g.fcells[fa.key] = now;
    if (!fa.id) return { found: null, why: zoneOf(p.x, p.z) === 'city' ? 'Nothing grows in the City’s streets.' : 'Nothing to eat here.' };
    var kg = FOOD[fa.id].kg * fa.n; if (!roomFor(c, kg, owner)) fail('You cannot carry any more.');
    give(k, fa.id, fa.n); g.food = (g.food || 0) + fa.n;
    return { found: { id: fa.id, name: nameOf(fa.id), n: fa.n, kg: r2(kg), kJ: FOOD[fa.id].kJ * fa.n } };
  }
  /* eat {id, n, burn}: the store is charged for the time since the last sync first */
  function eatAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, id = String(a.id || ''), F = FOOD[id]; if (!F) fail('That is not food.');
    var n = a.n == null ? 1 : Math.floor(+a.n); if (!(n >= 1 && n <= 10)) fail('How many?');
    if (!tl.owner && have(k, id) < n) fail('You have ' + have(k, id) + ' ' + nameOf(id).toLowerCase() + '.');
    var ch = charge(c, k, a.burn, now), b = k.body;
    if (b.E > STORE_CAP - 300) fail('You are full.');
    var gain = Math.min(STORE_CAP - b.E, F.kJ * n);
    if (!tl.owner) take(k, id, n);
    b.E = r1(b.E + gain);
    return { ate: { id: id, name: nameOf(id), n: n, kJ: F.kJ * n, kg: r2(F.kg * n) }, gain: Math.round(gain), E: b.E, cap: STORE_CAP, charged: ch };
  }
  /* cook {id, n, x, z, foe}: at a lit fire, your own or someone's; 90 s a batch of up to 4 */
  function cookAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, owner = tl.owner, id = String(a.id || ''), F = FOOD[id]; if (!F || !F.raw) fail('That needs no cooking.');
    if (!owner) wait(k, 'cook', now, fail);
    var n = a.n == null ? 1 : Math.floor(+a.n); if (!(n >= 1 && n <= 4)) fail('Four at a time over one fire.');
    if (!owner && have(k, id) < n) fail('You have ' + have(k, id) + ' ' + nameOf(id).toLowerCase() + '.');
    var p = xz(a, fail), hc = hostCamp(c, k, a, ctx), cp = alive(hc.cp, now) ? hc.cp : null;
    if (!cp || Math.hypot(p.x - cp.x, p.z - cp.z) > REST_R) fail('Cook at a fire.');
    if (!fireOf(cp, now).lit) fail('The fire is out.');
    if (!owner) take(k, id, n); give(k, F.raw, n);
    cdOf(k).cook = now + 90e3;
    return { cooked: { from: id, to: F.raw, name: nameOf(F.raw), n: n }, secs: 90 };
  }
  /* campRest {op: start | wake, x, z, foe}: sleep at a lit camp (yours or anyone's). Waking is when the heal is granted:
     1% of your health a second while the fire burned (twice that at night), ×1.5 in a shelter, ×1.25 in a bedroll */
  var REST_RATE = 0.01;
  function restAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, op = String(a.op || '');
    if (op === 'start') {
      var p = xz(a, fail), hc = hostCamp(c, k, a, ctx), cp = alive(hc.cp, now) ? hc.cp : null;
      if (!cp || Math.hypot(p.x - cp.x, p.z - cp.z) > REST_R) fail('Rest at a camp: by a fire.');
      if (!fireOf(cp, now).lit) fail('The fire is out. Nobody sleeps well beside cold ashes.');
      charge(c, k, a.burn, now);
      var near = Math.hypot(p.x - cp.x, p.z - cp.z) < SHELTER_R;
      k.rest = { at: now, host: hc.host, x: r1(p.x), z: r1(p.z), shelter: near && cp.shelter ? cp.shelter : null, bed: !!(near && cp.bed && hc.mine), out: Math.round(burnoutAt(cp.fire)) };
      k.home = { x: cp.x, z: cp.z, host: hc.host, until: (cp.t || cp.at) + CAMP_MS };
      if (hc.mine) cp.t = now;
      return { resting: true, home: k.home, rate: restRate(k.rest, now) };
    }
    if (op === 'wake') {
      var r = k.rest; if (!r || !r.at) fail('You are not resting.');
      var until = Math.min(now, r.out || now), secs = Math.max(0, (until - r.at) / 1000), nightS = nightSecs(r.at, until);
      var mult = (r.shelter ? 1.5 : 1) * (r.bed ? 1.25 : 1), share = Math.min(1, REST_RATE * mult * (secs + nightS));
      k.rest = null; if (secs >= 20 && k.cd && k.cd.rest > now) k.cd.rest = now; // a night by the fire: the wounds of a lost fight no longer hold you back
      var b = bodyOf(k, now); b.E = r1(Math.max(0, b.E - basal(bodyMass(c)) * 0.85 * Math.max(0, (now - b.t) / 1000) / 1000)); b.t = now;
      return { slept: Math.round((now - r.at) / 1000), warm: Math.round(secs), night: Math.round(nightS), heal: r2(share), home: k.home, E: b.E };
    }
    fail('Rest how?');
  }
  function restRate(r, now) { return r2(REST_RATE * (r.shelter ? 1.5 : 1) * (r.bed ? 1.25 : 1) * (isNight(now) ? 2 : 1) * 100); } // % a second
  function nightSecs(a, b) { // seconds of night between two times, by 30 s steps
    var s = 0; for (var t = a; t < b; t += 30e3) if (isNight(t)) s += Math.min(30, (b - t) / 1000); return s;
  }
  /* bodySync {burn}: the browser's count of joules burned since the last sync, checked against the bounds */
  function syncAct(c, k, a, ctx, tl) {
    var ch = charge(c, k, a.burn, tl.now), b = k.body;
    if (a.T != null && isFinite(+a.T)) b.T = r1(clamp(+a.T, 20, 42.5));
    return { E: b.E, cap: STORE_CAP, charged: ch };
  }

  /* a kill's meat: added to the spoils of every hunt won (elysium-act.js calls ELY_ACT_SPOILS) */
  function spoils(c, mon, rnd, r) {
    if (!mon || mon.monster === 'micro') return;
    var k = c.kit || {}, fam = mon.fam, boss = mon.monster === 'boss';
    if (fam === 'ents') { var w = ENT_WOOD * (boss ? 2 : 1); if (roomFor(c, w)) { give(k, 'wood', w); if (r) r.wood = w; } return; }
    var n = (MEAT[fam] || 0) * (boss ? 2 : 1); if (!n) return;
    var e = enc(c), fit = Math.max(0, Math.floor((e.max - e.load) / FOOD['raw meat'].kg + 1e-9)), got = Math.min(n, fit);
    if (got > 0) { give(k, 'raw meat', got); if (r) r.meat = { n: got, left: n - got, kg: r2(got * FOOD['raw meat'].kg) }; }
    else if (r) r.meat = { n: 0, left: n };
  }

  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {};
  EXT.camp = campAct; COOL.camp = 1;
  EXT.woodGather = woodAct; COOL.woodGather = 0.5;
  EXT.gather = gatherAct; COOL.gather = 0.4;
  EXT.forage = forageAct; COOL.forage = 0.5;
  EXT.eat = eatAct; COOL.eat = 1;
  EXT.cook = cookAct; COOL.cook = 0.5;
  EXT.campRest = restAct; COOL.campRest = 1;
  EXT.bodySync = syncAct; COOL.bodySync = 15;
  (root.ELY_ACT_SPOILS = root.ELY_ACT_SPOILS || []).push(spoils);

  root.ELY_CAMP = { travel: travel, mark: mark, placesBy: placesBy,
    CLIMATE: CLIMATE, CLOTHES: CLOTHES, FIRE: FIRE, SHELTER: SHELTER, FOOD: FOOD, GEAR: GEAR, MAKE: MAKE, MEAT: MEAT, FUEL: FUEL,
    STORE_CAP: STORE_CAP, STORE0: STORE0, BASAL: BASAL, P_MAX: P_MAX, CAMP_MS: CAMP_MS, SITE_COOL: SITE_COOL, WCELL: WCELL, WOOD_REGROW: WOOD_REGROW,
    SHELTER_R: SHELTER_R, WARM_R: WARM_R, CAMP_R: CAMP_R, REST_R: REST_R, REST_RATE: REST_RATE, CORE0: CORE0, NOCTURNAL: NOCTURNAL, DIURNAL: DIURNAL,
    phase: phase, isNight: isNight, sunUp: sunUp, airTemp: airTemp, windAt: windAt, waterTemp: waterTemp, zoneOf: zoneOf, clothesOf: clothesOf,
    bodyMass: bodyMass, area: area, basal: basal, metabolic: metabolic, heatStep: heatStep, effects: effects,
    fuelAt: fuelAt, burnoutAt: burnoutAt, firePower: firePower, flameHeight: flameHeight, radiantAt: radiantAt, bodyRadiantAt: bodyRadiantAt,
    alive: alive, fireOf: fireOf, campView: campView, camps: camps, envAt: envAt, deadfall: deadfall, forageAt: forageAt, wcell: wcell,
    beastK: beastK, fireShy: fireShy, fearRadius: fearRadius, canLight: canLight, fuelHave: fuelHave, nameOf: nameOf, restRate: restRate,
    store: function (c, now) { var b = (c && c.kit && c.kit.body) || {}; return { E: b.E != null ? b.E : STORE0, t: b.t || now, cap: STORE_CAP }; },
    register: register
  };
})(typeof window !== 'undefined' ? window : globalThis);
