/* Elysium arms: materials with real numbers, weapons with real geometry, and the physics of a blow.
   A weapon is a recipe (form, material, length, width, thickness). Everything else is computed from it, the same way
   in the browser and on the server: mass, balance, moment of inertia, how fast your arm can swing it, the energy it
   lands, the pressure at its edge, whether it survives the blow, and the power that blow has in a fight.
   No DOM. Runs in the browser, in Node and in Deno. ES5. */
(function (root) {
  'use strict';
  var G = 9.81;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var SYS = function () { return root.ELY_SYS; };

  /* ───── materials ─────
     rho: density, kg/m³. yield: yield (or, for brittle solids, flexural) strength, MPa. hard: Mohs hardness.
     tough: fracture toughness K_IC, MPa·√m. edge: the finest edge radius the material holds, µm.
     price: coins per kg at the smithy (absent = cannot be bought; find it). The last three are of this planet only. */
  var MAT = {
    oak:            { name: 'Oak', rho: 750, yield: 50, hard: 2, tough: 5, edge: 40, price: 1, col: '#6b4a2b', kind: 'wood',
                      note: 'Seasoned oak. Light, cheap, and it bends before it breaks.' },
    bone:           { name: 'Bone', rho: 1900, yield: 110, hard: 3, tough: 4, edge: 8, col: '#d8ccb0', kind: 'bone',
                      note: 'Cortical bone from the beasts of the forest.' },
    bronze:         { name: 'Bronze', rho: 8800, yield: 150, hard: 3, tough: 45, edge: 4, price: 6, col: '#b5874a', kind: 'metal',
                      note: 'Tin bronze, cast and work-hardened. Heavy, and forgiving.' },
    iron:           { name: 'Iron', rho: 7700, yield: 200, hard: 4, tough: 60, edge: 3, price: 4, col: '#6d6c74', kind: 'metal',
                      note: 'Wrought iron from the City’s bloomery.' },
    steel:          { name: 'Steel', rho: 7850, yield: 550, hard: 5.5, tough: 80, edge: 1, price: 10, col: '#c3cad6', kind: 'metal',
                      note: 'Quenched and tempered carbon steel.' },
    obsidian:       { name: 'Obsidian', rho: 2400, yield: 70, hard: 5.5, tough: 0.7, edge: 0.003, col: '#1a1420', kind: 'glass',
                      note: 'Volcanic glass from the Hollows. An edge a few nanometres wide, and it shatters.' },
    basalt:         { name: 'Basalt', rho: 2900, yield: 30, hard: 6, tough: 2.5, edge: 20, price: 1, col: '#3d3a44', kind: 'stone',
                      note: 'The City’s own stone. Dense and hard, weak in bending.' },
    heartwood:      { name: 'Ent heartwood', rho: 1250, yield: 160, hard: 3, tough: 14, edge: 15, col: '#7a3a22', kind: 'wood', rare: 1,
                      note: 'The core of an ent, packed dense by centuries of mana. Three times as strong as oak.' },
    'wyvern scale': { name: 'Wyvern scale', rho: 2050, yield: 380, hard: 5.5, tough: 22, edge: 2, col: '#3f8f7a', kind: 'scale', rare: 1,
                      note: 'Mineralised keratin plates. Nearly as strong as steel at a quarter of its weight.' },
    stormglass:     { name: 'Stormglass', rho: 2600, yield: 900, hard: 7, tough: 6, edge: 0.05, col: '#9b7bff', kind: 'glass', rare: 1,
                      note: 'Sand fused by a mana storm into a glass-ceramic. Harder than steel, ten times tougher than glass.' }
  };
  var MAT_IDS = Object.keys(MAT);

  /* ───── forms ─────
     p: the three measures you choose, each [min, max, default, label, unit to show].
     mode: swing (rotation about your shoulder) or thrust (a straight push). hit: edge | point | blunt. */
  var FORMS = {
    sword:  { name: 'Sword', mode: 'swing', hit: 'edge', p: { L: [0.5, 1.3, 0.8, 'blade length'], w: [0.03, 0.07, 0.045, 'blade width'], t: [0.004, 0.012, 0.006, 'blade thickness'] },
              note: 'A double edge on a grip. Long blades need both hands.' },
    dagger: { name: 'Dagger', mode: 'thrust', hit: 'point', p: { L: [0.15, 0.4, 0.25, 'blade length'], w: [0.018, 0.04, 0.028, 'blade width'], t: [0.003, 0.008, 0.005, 'blade thickness'] },
              note: 'Short and quick. It goes in point first.' },
    spear:  { name: 'Spear', mode: 'thrust', hit: 'point', p: { L: [1.5, 3.0, 2.2, 'overall length'], w: [0.025, 0.06, 0.04, 'head width'], t: [0.004, 0.012, 0.008, 'head thickness'] },
              note: 'A leaf head on an oak haft. Reach is everything. Up to 1.9 m it leaves a hand for a shield.' },
    axe:    { name: 'Axe', mode: 'swing', hit: 'edge', p: { L: [0.4, 1.1, 0.7, 'haft length'], w: [0.08, 0.22, 0.13, 'blade depth'], t: [0.01, 0.035, 0.02, 'head thickness'] },
              note: 'A wedge at the end of an oak haft: the mass sits where the blow lands.' },
    hammer: { name: 'Hammer', mode: 'swing', hit: 'blunt', p: { L: [0.35, 1.1, 0.6, 'haft length'], w: [0.035, 0.12, 0.045, 'face width'], t: [0.08, 0.25, 0.12, 'head length'] },
              note: 'A block on an oak haft. No edge to dull; it breaks what it meets.' },
    staff:  { name: 'Staff', mode: 'swing', hit: 'blunt', two: true, p: { L: [1.2, 2.2, 1.8, 'length'], t: [0.012, 0.03, 0.018, 'radius'] },
              note: 'One piece of one material, swung with both hands.' },
    bow:    { name: 'Bow', mode: 'draw', hit: 'point', two: true, p: { L: [1.0, 2.0, 1.5, 'length'], t: [0.009, 0.022, 0.014, 'limb radius'] },
              note: 'A stave and a string. It stores the work of your arm and gives it to forty grams of arrow.' },
    shield: { name: 'Shield', mode: 'none', off: true, p: { L: [0.2, 0.45, 0.3, 'radius'], t: [0.003, 0.03, 0.015, 'thickness'] },
              note: 'A round shield for the other hand. It takes part of each blow from the front.' }
  };
  var FORM_IDS = Object.keys(FORMS);
  var CAP = 24;                   // items you can carry
  var E0 = 2000;                  // J: the blow every power is measured against (see power below)
  var THETA = 2.0;                // rad: the arc of a full swing, about 115°
  var ETA = 0.7;                  // share of the swing's energy that goes into the target (the rest follows through)
  var STOP = { edge: 0.02, point: 0.02, blunt: 0.01 }; // m: how far the weapon travels into the target while it stops
  var LOSS = 1.25;                // forging loses a quarter of the stock to scale, flash and grinding

  function two(r) { var f = FORMS[r.form]; return !!(f.two || (r.form === 'spear' && r.L > 1.9) || (r.form === 'sword' && r.L > 1.0) || ((r.form === 'axe' || r.form === 'hammer') && r.L >= 0.8)); }

  /* ───── geometry: each part is a run of slices along the weapon's axis. x = 0 is the hand that holds it, +x towards the tip. ───── */
  function parts(r) {
    var M = r.mat, P = [], L = r.L, w = r.w, t = r.t, R2 = function (rad) { return Math.PI * rad * rad; };
    function part(name, mat, x0, x1, area, off) { P.push({ name: name, mat: mat, x0: x0, x1: x1, area: typeof area === 'function' ? area : (function (a) { return function () { return a; }; })(area), off: off || 0 }); }
    var blade = function (u) { return 0.6 * w * t * (1 - 0.65 * u) * (1 - 0.5 * u); }; // lenticular section, narrowing to a point
    switch (r.form) {
      case 'sword': case 'dagger': {
        var d = r.form === 'dagger', g = d ? 0.06 : two(r) ? 0.2 : 0.09;
        part('grip', 'oak', -g, d ? 0.06 : 0.09, R2(d ? 0.013 : 0.016));
        part('pommel', M, -g - (d ? 0.025 : 0.035), -g, R2(d ? 0.014 : 0.018));
        var gx = d ? 0.06 : 0.09, gl = d ? 0.012 : 0.02;
        part('guard', M, gx, gx + gl, (d ? 0.08 : 0.16) * (d ? 0.006 : 0.008));
        part('blade', M, gx + gl, gx + gl + L, blade);
        break;
      }
      case 'spear': {
        var b = -0.35 * L, head = 0.25, sock = 0.06, top = 0.65 * L; // the front hand a third of the way up
        part('haft', 'oak', b, top - head, R2(0.015));
        part('socket', M, top - head - sock, top - head, Math.PI * (0.019 * 0.019 - 0.015 * 0.015));
        part('head', M, top - head, top, function (u) { var f = u < 0.35 ? 0.35 + 0.65 * u / 0.35 : (1 - u) / 0.65; return 0.6 * w * t * f; });
        break;
      }
      case 'axe': {
        var hh = 0.06 + 0.3 * w, end = L - 0.08;
        part('haft', 'oak', -0.08, end, R2(0.016));
        part('head', M, end - 0.02 - hh, end - 0.02, w * t * 0.75, w * 0.45);
        break;
      }
      case 'hammer': {
        var e2 = L - 0.08;
        part('haft', 'oak', -0.08, e2, R2(0.016));
        part('head', M, e2 - w, e2, w * t);
        break;
      }
      case 'staff': part('staff', M, -0.25 * L, 0.75 * L, R2(t)); break;
      case 'bow': part('stave', M, -0.5 * L, 0.5 * L, function (u) { return R2(t * (1 - 0.55 * Math.abs(2 * u - 1))); }); break;
      case 'shield': part('board', M, -0.0005, 0.0005, 0); break;
    }
    return P;
  }
  /* mass, centre of mass and moment of inertia about the hand, by slicing every part into 24 pieces */
  function massProps(r) {
    var P = parts(r), m = 0, mx = 0, I = 0, by = {}, tip = -1e9, butt = 1e9;
    if (r.form === 'shield') { var ms = Math.PI * r.L * r.L * r.t * MAT[r.mat].rho; return { m: ms, xc: 0, I: 0.25 * ms * r.L * r.L, by: (function () { var o = {}; o[r.mat] = ms; return o; })(), tip: r.L, butt: -r.L, parts: P }; }
    P.forEach(function (p) {
      var rho = MAT[p.mat].rho, n = 24, dx = (p.x1 - p.x0) / n, pm = 0;
      for (var i = 0; i < n; i++) {
        var u = (i + 0.5) / n, x = p.x0 + u * (p.x1 - p.x0), dm = rho * p.area(u) * dx;
        pm += dm; mx += dm * x; I += dm * (x * x + p.off * p.off);
      }
      m += pm; by[p.mat] = (by[p.mat] || 0) + pm; p.m = pm;
      tip = Math.max(tip, p.x1); butt = Math.min(butt, p.x0);
    });
    return { m: m, xc: mx / m, I: I, by: by, tip: tip, butt: butt, parts: P };
  }

  /* ───── the body that wields it ───── */
  var BODY = { Human: [70, 1.76], Giant: [320, 2.9], 'Elf-kin': [62, 1.92], 'Mer-folk': [82, 1.82], God: [90, 2.2] };
  function body(c) {
    var b = BODY[c && c.species] || BODY.Human, st = SYS() ? SYS().stats(c) : { str: 13, agi: 13 };
    var M = b[0], H = b[1], a = 0.34 * H, mArm = 0.05 * M;
    return {
      M: M, H: H, a: a, mArm: mArm, Iarm: mArm * a * a / 3, str: st.str, agi: st.agi,
      tau: 6 * st.str * (H / 1.76),                   // N·m: the torque one arm and shoulder hold against a load that does not move
      F: 20 * st.str * (H / 1.76),                    // N: the push of one arm, straight out
      w0: 28 * Math.sqrt(1.76 / H) * (1 + st.agi / 200), // rad/s: how fast the arm turns carrying nothing
      v0: 9 * (1 + st.agi / 200)                      // m/s: how fast the hand moves in a push carrying nothing
    };
  }
  /* A muscle pulls hardest when it is slow (Hill): torque τ(ω) = τ₀(1 − ω/ω₀). Driving inertia I through an arc θ:
     I·ω·dω/dθ = τ₀(1 − ω/ω₀)  ⇒  θ = (Iω₀²/τ₀)·(−u − ln(1 − u)),  t = (Iω₀/τ₀)·(−ln(1 − u)),  with u = ω/ω₀.
     So a heavy weapon is slow but the muscle does more work on it: slower, and harder hitting. A thrust is the same law in a line. */
  function hill(inertia, drive, top, travel) {
    var K = inertia * top * top / drive, target = travel / K, lo = 0, hi = 1 - 1e-12;
    for (var i = 0; i < 80; i++) { var u = (lo + hi) / 2; if (-u - Math.log(1 - u) < target) lo = u; else hi = u; }
    var U = (lo + hi) / 2;
    return { speed: U * top, time: inertia * top / drive * -Math.log(1 - U), u: U };
  }
  function sharpness(mat) { return clamp((Math.log(50) - Math.log(MAT[mat].edge)) / (Math.log(50) - Math.log(0.01)), 0, 1); }

  /* ───── a recipe from the outside world, made safe ───── */
  function clean(rec) {
    if (!rec || typeof rec !== 'object') return { ok: false, why: 'Choose a form.' };
    var f = FORMS[rec.form]; if (!f) return { ok: false, why: 'The smith does not know that form.' };
    if (!MAT[rec.mat]) return { ok: false, why: 'The smith does not know that material.' };
    var r = { form: rec.form, mat: rec.mat };
    var keys = ['L', 'w', 't'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], lim = f.p[k];
      if (!lim) continue;
      var v = +rec[k];
      if (!isFinite(v)) return { ok: false, why: 'Give the ' + lim[3] + '.' };
      if (v < lim[0] - 1e-9 || v > lim[1] + 1e-9) return { ok: false, why: 'The ' + lim[3] + ' must be between ' + show(lim[0]) + ' and ' + show(lim[1]) + '.' };
      r[k] = Math.round(v * 10000) / 10000;
    }
    if (r.w == null) r.w = 0;
    var nm = String(rec.name == null ? '' : rec.name).replace(/\s+/g, ' ').trim().slice(0, 32);
    if (nm && !/^[A-Za-z0-9][A-Za-z0-9 '’\-.,]*$/.test(nm)) return { ok: false, why: 'Letters, numbers and simple marks only in a name.' };
    r.name = nm || (MAT[r.mat].name + ' ' + f.name.toLowerCase());
    return { ok: true, recipe: r };
  }
  function show(m) { return m < 0.1 ? Math.round(m * 1000) + ' mm' : m < 1 ? Math.round(m * 100) + ' cm' : (Math.round(m * 100) / 100) + ' m'; }

  /* ───── the physics of one weapon in one pair of hands ───── */
  function physics(c, rec, wear) {
    var r = rec, f = FORMS[r.form], mt = MAT[r.mat], mp = massProps(r), B = body(c), owner = SYS() && SYS().isOwner(c), why = [];
    var out = { recipe: r, form: f.name, mat: mt.name, m: mp.m, xc: mp.xc, Ig: mp.I, by: mp.by, length: mp.tip - mp.butt, two: two(r), mode: f.mode, hit: f.hit };
    if (f.mode === 'none') { // a shield
      var areal = mt.rho * r.t, cover = Math.min(1, r.L / 0.35), tf = clamp(mt.tough / 10, 0.07, 4);
      out.areal = areal; out.guard = Math.round(100 * 0.5 * (1 - Math.exp(-areal / 12)) * cover * Math.min(1, 0.5 + tf / 2)) / 100;
      out.hold = mp.m * G * B.a; // held out on the forearm
      if (!owner && out.hold > 0.6 * B.tau) why.push('Too heavy to hold up: ' + kg(mp.m) + ' on your forearm needs ' + Math.round(out.hold) + ' N·m; your arm holds ' + Math.round(0.6 * B.tau) + '.');
      out.ok = !why.length; out.why = why; return out;
    }
    if (f.mode === 'draw') { // a spring between your hands: the force you can hold at full draw, over the length of it, and most of that into the arrow
      var stiff = Math.pow(r.t / 0.013, 4) * 1.6 / Math.pow(r.L, 3) * clamp(mt.yield / 50, 0.6, 3), pull = Math.min(B.F * 1.25, 330 * stiff), d = Math.min(0.72, r.L * 0.48), ar = 0.04; out.draw = pull; out.stroke = d; out.mMove = ar; out.KE = 0.5 * pull * d; out.E = 0.8 * out.KE; out.vTip = out.vHit = Math.sqrt(2 * out.E / ar); out.tSwing = 0.32 + pull / (B.F * 4); out.reach = Math.round(12 + out.vTip * 0.3); out.xs = 0; out.hold = mp.m * G * B.a;
      out.stress = mt.yield * 1e6 * clamp(d / (r.L * 0.5), 0.2, 1) * 0.6; out.SF = mt.yield * 1e6 / out.stress; out.F = out.E / 0.02; out.P = out.F / (Math.PI * 0.0008 * 0.0008); out.sharp = sharpness('iron'); out.blows = 9999; out.wear = wear || 0; out.worn = false; out.k = 1.5 + out.sharp; out.Eeff = out.E * out.k; out.p = Math.min(60, Math.round(6 + 54 * Math.sqrt(out.Eeff / E0))); out.ms = Math.round(clamp(2.2 * out.tSwing * 1000, 200, 5000)); out.fx = []; if (!owner && pull < 60) why.push('It is too weak to throw an arrow.'); out.ok = !why.length; out.why = why; return out; }
    var hands = out.two ? 1.6 : 1, tau = B.tau * hands;
    // can you hold it out at all? gravity's torque about the shoulder against what the arm holds still
    out.hold = mp.m * G * Math.max(0, B.a + mp.xc);
    if (f.mode === 'swing') {
      out.Is = B.Iarm * hands + mp.I + mp.m * (2 * B.a * mp.xc + B.a * B.a); // about the shoulder: arm, weapon about the hand, and the hand's distance from the shoulder
      var sw = hill(out.Is, tau, B.w0, THETA);
      out.omega = sw.speed; out.tSwing = sw.time;
      out.KE = 0.5 * out.Is * sw.speed * sw.speed;
      out.xs = r.form === 'sword' ? mp.parts[3].x0 + 0.7 * (mp.parts[3].x1 - mp.parts[3].x0) : r.form === 'staff' ? 0.68 * r.L : (mp.parts[1].x0 + mp.parts[1].x1) / 2;
      out.vTip = sw.speed * (B.a + mp.tip); out.vHit = sw.speed * (B.a + out.xs);
      out.reach = 0.9 * B.a + mp.tip + 0.3;
    } else { // thrust
      var arms = out.two ? 2 : 1, mMove = mp.m + arms * B.mArm, stroke = out.two ? 0.8 * B.a / 0.6 : 0.5 * B.a / 0.6;
      var th = hill(mMove, B.F * hands, B.v0, stroke);
      out.mMove = mMove; out.stroke = stroke; out.tSwing = th.time; out.vTip = out.vHit = th.speed;
      out.KE = 0.5 * mMove * th.speed * th.speed;
      out.reach = 0.9 * B.a + stroke * 0.6 + mp.tip + 0.2;
      out.xs = mp.tip;
    }
    out.E = ETA * out.KE;
    // the contact: force while it stops, and the pressure where it touches (no higher than the material itself can bear, ~3× its yield)
    var s = sharpness(r.mat), F = out.E / STOP[f.hit], A, cap = 3 * mt.yield * 1e6;
    if (f.hit === 'edge') A = (r.form === 'axe' ? 0.06 + 0.3 * r.w : 0.04) * 2 * mt.edge * 1e-6;
    else if (f.hit === 'point') { var rp = 0.00025 * (1 - 0.8 * s); A = Math.PI * rp * rp; }
    else A = r.form === 'hammer' ? r.w * r.w : 2 * r.t * 0.04;
    out.F = F; out.P = Math.min(F / A, cap); out.Pcapped = F / A > cap; out.sharp = s;
    // will it survive the blow? stress across the section that takes it
    var As;
    if (r.form === 'sword' || r.form === 'dagger') As = mp.parts[3].area(r.form === 'dagger' ? 0.5 : 0.7);
    else if (r.form === 'spear') As = mp.parts[2].area(0.5);
    else if (r.form === 'axe') As = (0.06 + 0.3 * r.w) * r.t * 0.5;
    else if (r.form === 'hammer') As = r.w * r.w;
    else As = Math.PI * r.t * r.t;
    out.stress = F / As; out.SF = mt.yield * 1e6 / out.stress;
    out.blows = Math.round(clamp(20 * out.SF * out.SF * clamp(mt.tough / 10, 0.07, 4), 1, 9999));
    out.wear = wear || 0; out.worn = out.wear >= out.blows;
    // power: the curve spells use, 6 + 54·√(E/E₀). A spell measures against your soul's cast; a blow against E₀ = 2 kJ,
    // about the hardest blow a trained body lands. A keen edge or point puts the same joules where they do the most harm.
    var k = f.hit === 'edge' ? 1.3 + s : f.hit === 'point' ? 1.5 + s : 1.5;
    out.k = k; out.Eeff = out.E * k;
    out.p = Math.min(60, Math.round(6 + 54 * Math.sqrt(out.Eeff / E0)));
    if (out.worn) out.p = Math.max(1, Math.round(out.p * 0.5));
    out.ms = Math.round(clamp(2.2 * out.tSwing * 1000, 200, 5000)); // wind up, swing, land
    out.fx = [];
    if (f.hit === 'blunt' && out.E >= 100) out.fx.push('stun');
    if (f.hit !== 'blunt' && s >= 0.6) out.fx.push('weaken');
    if (!owner) {
      if (out.hold > 0.6 * tau) why.push('Too heavy for your strength: holding ' + kg(mp.m) + ' out at arm’s length takes ' + Math.round(out.hold) + ' N·m; you hold ' + Math.round(0.6 * tau) + '.');
      if (out.SF < 1) why.push('It would fail on the first blow: ' + mpa(out.stress) + ' across it, and ' + mt.name.toLowerCase() + ' gives at ' + mt.yield + ' MPa. Make it thicker or choose a stronger material.');
    }
    out.ok = !why.length; out.why = why;
    return out;
  }
  function kg(m) { return m < 1 ? Math.round(m * 1000) + ' g' : (Math.round(m * 100) / 100) + ' kg'; }
  function mpa(pa) { return pa >= 1e9 ? (pa / 1e9).toPrecision(3) + ' GPa' : pa >= 1e6 ? (pa / 1e6).toPrecision(3) + ' MPa' : (pa / 1e3).toPrecision(3) + ' kPa'; }

  /* ───── what it costs: whole kilograms of stock (a quarter lost in the forging), and the smith's fee ───── */
  function cost(rec) {
    var mp = massProps(rec), mats = {};
    Object.keys(mp.by).forEach(function (m) { mats[m] = Math.max(1, Math.ceil(mp.by[m] * LOSS - 1e-9)); });
    return { mats: mats, fee: Math.round(4 + 3 * mp.m) };
  }
  function repairCost(rec) { return Math.ceil(2 + 2 * massProps(rec).m); }

  /* ───── the strike: a weapon as a fight skill, for the hotbar and for checking a fight ───── */
  function item(c, id) { var k = c.kit || {}; return (k.items || []).filter(function (x) { return x.id === id; })[0] || null; }
  function equipped(c, slot) { var k = c.kit || {}, e = k.eq || {}; return e[slot || 'main'] ? item(c, e[slot || 'main']) : null; }
  function strike(c, id) {
    var it = id != null ? item(c, id) : equipped(c, 'main');
    if (!it || !FORMS[it.form] || FORMS[it.form].mode === 'none') return null;
    var ph = physics(c, it, it.wear);
    var k = c.kit || {}, lv = ((k.sk || {}).arms || { lv: 1 }).lv;
    return { id: 'arms', name: it.name, p: ph.p, mp: 0, phys: 1, fx: ph.fx, castMs: ph.ms, weapon: true, item: it.id, form: it.form, mat: it.mat,
      reach: Math.round(ph.reach * 100) / 100, lv: lv, hit: ph.hit, joules: ph.E, worn: ph.worn, ranged: it.form === 'bow' ? 1 : 0 };
  }
  function guardOf(c) { var it = equipped(c, 'off'); if (!it || it.form !== 'shield') return 0; var ph = physics(c, it); return ph.ok ? ph.guard : 0; }

  /* ───── where materials come from ───── */
  // beasts: on a win. n is kilograms.
  var DROPS = { wolves: ['bone', 1, 0.6], raptors: ['bone', 1, 0.6], serpents: ['bone', 1, 0.3], wyverns: ['stormglass', 1, 0.2], malformed: ['stormglass', 2, 1] };
  function drop(mon, rnd) {
    var d = DROPS[mon && mon.fam]; if (!d) return null;
    var boss = mon.monster === 'boss', chance = boss ? Math.min(1, d[2] + 0.35) : d[2];
    if (mon.monster === 'micro' || rnd() >= chance) return null;
    return { mat: d[0], n: d[1] * (boss ? 3 : 1) };
  }
  // caches in each zone hold something for the smithy too
  var CACHE = { edge: [['oak', 2, 3]], hollows: [['obsidian', 1, 2], ['basalt', 2, 3]], jungle: [['bone', 1, 2]], grove: [['heartwood', 1, 2]], heart: [['stormglass', 1, 1], ['heartwood', 1, 2]], downs: [['oak', 2, 4]], steppe: [['bone', 1, 3], ['oak', 1, 2]], pine: [['oak', 3, 5]], crag: [['basalt', 2, 4], ['obsidian', 1, 2]], snow: [['bone', 2, 3], ['obsidian', 1, 2]], marsh: [['bone', 2, 3]], dunes: [['stormglass', 1, 1], ['bone', 1, 3]], wilds: [['heartwood', 1, 2]], glass: [['stormglass', 1, 2]], ash: [['obsidian', 2, 4]] };
  function cacheFind(zone, rnd) {
    var l = CACHE[zone]; if (!l) return null;
    var e = l[Math.floor(rnd() * l.length) % l.length];
    return { mat: e[0], n: e[1] + Math.floor(rnd() * (e[2] - e[1] + 1)) };
  }

  root.ELY_ITEMS = { MAT: MAT, MAT_IDS: MAT_IDS, FORMS: FORMS, FORM_IDS: FORM_IDS, CAP: CAP, E0: E0, THETA: THETA, ETA: ETA,
    parts: parts, massProps: massProps, body: body, hill: hill, clean: clean, physics: physics, cost: cost, repairCost: repairCost, two: two,
    item: item, equipped: equipped, strike: strike, guardOf: guardOf, drop: drop, cacheFind: cacheFind, sharpness: sharpness, kg: kg, mpa: mpa, show: show };
})(typeof window !== 'undefined' ? window : globalThis);
