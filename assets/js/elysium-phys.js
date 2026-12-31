/* Elysium spell physics: the judge that cannot be talked round.
   A spell is a recipe (what your soul does to matter, and how much). The words are only its name and its story.
   This file turns a recipe into joules with real formulas, checks it against the laws every soul obeys,
   and prices it against what your soul can convert in one cast. Same code runs in the browser and on the server. */
(function (root) {
  'use strict';
  var C = 299792458, ROOM = 293.15;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var num = function (x) { x = +x; return isFinite(x) ? x : NaN; };

  /* the fields a recipe can carry, in SI units */
  var F = {
    mass: { label: 'mass', unit: 'kg', min: 1e-21, max: 1e9 },
    dT: { label: 'temperature change', unit: 'K', min: 0.1, max: 1e8 },
    speed: { label: 'speed', unit: 'm/s', min: 0.1, max: C * 1.5 },
    force: { label: 'force', unit: 'N', min: 1, max: 1e12 },
    travel: { label: 'push distance', unit: 'm', min: 0.001, max: 100 },
    power: { label: 'power', unit: 'W', min: 1, max: 1e15 },
    duration: { label: 'duration', unit: 's', min: 0.001, max: 60 },
dose: { label: 'mana', unit: 'J', min: 1e-3, max: 1e15 },
        share: { label: 'share of their mana', unit: '%', min: 1, max: 100 },
    absorb: { label: 'energy it can absorb', unit: 'J', min: 1, max: 1e15 },
    soul: { label: 'share of your own life', unit: '%', min: 1, max: 10 },
    take: { label: 'energy taken', unit: 'J', min: 1, max: 1e12 },
    distance: { label: 'distance to the target', unit: 'm', min: 0, max: 1e7 }
  };

  /* v14: matter has its own numbers (elysium-matter.js). r.on: what in the world the cast acts on, instead of them. r.of: what a thrown thing is made of. */
  function MATTER() { return root.ELY_MATTER; }
  function cOf(r) { var m = r.on && MATTER() && MATTER().MAT[MATTER().idOf(r.on)]; return m ? m.c : 3500; }
  var ON = /^(tree|ground|stone|water|wood|grass|peat|clay|sand)$/, OF = /^(water|loam|clay|sand|peat)$/, ACTS = /^(heat|cool|current|light|press|launch)$/;
  /* what a soul can do. Each mechanism names its formula; E is the energy the spell needs. */
  var M = {
    heat: { name: 'Heat matter', schools: ['Thermal'], fields: ['mass', 'dT'], law: 'E = m · c · ΔT', E: function (r) { return r.mass * cOf(r) * r.dT; } },
    cool: { name: 'Pull heat out of matter', schools: ['Thermal'], fields: ['mass', 'dT'], law: 'E = m · c · ΔT', E: function (r) { return r.mass * cOf(r) * r.dT; } },
    launch: { name: 'Throw matter', schools: ['Kinetic'], fields: ['mass', 'speed'], law: 'E = (γ − 1) · m · c²', phys: 1,
      E: function (r) { var b = r.speed / C; if (b < 1e-4) return 0.5 * r.mass * r.speed * r.speed; return (1 / Math.sqrt(1 - b * b) - 1) * r.mass * C * C; } },
    work: { name: 'Move matter', schools: ['Kinetic'], fields: [], work: 1, phys: 1, law: 'lift it, grind it, shape it, heat it and throw it: m·g·h + ½·m·v² + the rest', E: function (r) { return root.ELY_WORK ? root.ELY_WORK.energy(r) : 0; } },
    fire: { name: 'Put heat somewhere', schools: ['Thermal'], fields: [], work: 1, law: 'Q = m · c · ΔT, in whatever is there', E: function (r) { return root.ELY_WORK ? root.ELY_WORK.energy(r) : 0; } },
    brew: { name: 'Make acid, venom or poison gas', schools: ['Chemistry'], fields: [], work: 1, law: 'E = m · how strong it is · what it takes to make', E: function (r) { return root.ELY_WORK ? root.ELY_WORK.energy(r) : 0; } },
    volt: { name: 'Pull charge apart', schools: ['Electromagnetic'], fields: [], work: 1, law: 'the work of pulling charge apart: E = ½ · Q · V, and V grows with the distance', E: function (r) { return root.ELY_WORK.energy(r); } },
    ray: { name: 'Send out light', schools: ['Electromagnetic'], fields: [], work: 1, law: 'E = P · t', E: function (r) { return root.ELY_WORK.energy(r); } },
    push: { name: 'Set a force in a place', schools: ['Kinetic'], fields: [], work: 1, phys: 1, law: 'I = F · t, E = I² ÷ 2m', E: function (r) { return root.ELY_WORK.energy(r); } },
    soul: { name: 'Take hold of a soul', schools: ['Manipulation'], fields: [], work: 1, law: 'E = the mana that moves, and what it takes to hold the soul', E: function (r) { return root.ELY_WORK.energy(r); } },
    mend: { name: 'Draw a soul into its body', schools: ['Healing'], fields: [], work: 1, law: 'E = the mana that runs through, and what it takes to hold the soul', E: function (r) { return root.ELY_WORK.energy(r); } },
    press: { name: 'Crush or press', schools: ['Kinetic'], fields: ['force', 'travel'], law: 'E = F · d', phys: 1, E: function (r) { return r.force * r.travel; } },
    haste: { name: 'Speed up your own body', schools: ['Kinetic'], fields: ['speed'], self: 1, law: 'E = ½ · m · v² × 6 strides (your body, 70 kg)', E: function (r) { return 0.5 * 70 * r.speed * r.speed * (r.leap ? 1 : 6); } },
    current: { name: 'Drive a current through them', schools: ['Electromagnetic'], fields: ['power', 'duration'], law: 'E = P · t', E: function (r) { return r.power * r.duration; } },
    light: { name: 'Focus light', schools: ['Electromagnetic'], fields: ['power', 'duration'], law: 'E = P · t', E: function (r) { return r.power * r.duration; } },
    react: { name: 'Force a corroding reaction', schools: ['Chemistry'], fields: ['mass'], law: 'E = m · 2 MJ/kg', E: function (r) { return r.mass * 2e6; } },
    toxin: { name: 'Build a toxin', schools: ['Chemistry'], fields: ['mass'], law: 'E = m · 50 MJ/kg', E: function (r) { return r.mass * 5e7; } },
    annihilate: { name: 'Annihilate matter', schools: ['Antimatter'], fields: ['mass'], law: 'E = 2 · m · c²', mul: 1.25, E: function (r) { return 2 * r.mass * C * C; } },
    heal: { name: 'Rebuild your own flesh', schools: ['Healing'], fields: ['mass'], self: 1, law: 'E = m · 20 MJ/kg', E: function (r) { return r.mass * 2e7; } },
    regen: { name: 'Keep rebuilding over time', schools: ['Healing'], fields: ['mass', 'duration'], self: 1, law: 'E = m · 20 MJ/kg', E: function (r) { return r.mass * 2e7; } },
    disrupt: { name: 'Disrupt their mana', schools: ['Manipulation'], fields: ['share'], law: 'E = share × a soul’s cast', E: function (r, B) { return r.share / 100 * B; } },
    drain: { name: 'Draw their mana into you', schools: ['Manipulation'], fields: ['share'], law: 'E = share × a soul’s cast', E: function (r, B) { return r.share / 100 * B; } },
    ward: { name: 'Raise a ward', schools: ['Manipulation', 'Kinetic', 'Electromagnetic'], fields: ['absorb'], self: 1, law: 'E = energy it can absorb', E: function (r) { return r.absorb; } },
    mana: { name: 'Drive mana into their soul', schools: ['Manipulation'], fields: ['dose'], law: 'E = the mana itself, turned into nothing', E: function (r) { return r.dose; } },
    purge: { name: 'Neutralise what is in you', schools: ['Chemistry'], fields: ['mass'], self: 1, law: 'E = m · 2 MJ/kg', E: function (r) { return r.mass * 2e6; } },
    still: { name: 'Take the motion out of them', schools: ['Kinetic'], fields: ['take'], dev: 1, mul: 0.8, law: 'E = the motion you take', E: function (r) { return r.take; } },
    quiet: { name: 'Take the current out of them', schools: ['Electromagnetic'], fields: ['take'], dev: 1, mul: 0.8, law: 'E = the charge you take', E: function (r) { return r.take; } },
    pact: { name: 'Pay with your own life', schools: ['Demon'], fields: ['soul'], law: 'paid in life, not mana', E: function () { return 0; } }
  };
  var SHAPES = ['bolt', 'wave', 'touch'];
  var PCAP = [22, 30, 38, 48, 60];

  /* what a soul can convert in one cast: grows with level, and with mastery of the school */
  /* the same whole-number budget the Lean laws use: 20 000 · L^1.5 · (1 + m/2000) joules, rounded down */
  function isqrt(n) { if (n === 0) return 0; var x = n; for (var i = 0; i < 100; i++) { var y = Math.floor((x + Math.floor(n / x)) / 2); if (y < x) x = y; else break; } return x; }
  function budgetJ(L, m) { return Math.floor(Math.floor(20000 * L * isqrt(L * 1000000) / 1000) * (2000 + m) / 2000); }
  function budget(c, school) { var b = budget0(c, school), Q = root.ELY_REALM; return Q && isFinite(b) ? b * Q.sideK(c).give : b; } // what you answered to
  function budget0(c, school) {
    if (isOwner(c)) return Infinity;
    var L = Math.max(1, c.level || 1), m = Math.max(0, Math.floor((c.masteries || {})[school] || 0));
    return budgetJ(L, m);
  }
  // control: how far your soul can steer a conversion grows with level and with practice in that kind of energy
  /* v41: 8 m and 2 more for each level is what every soul has (the Lean laws say so too). Past that it is Range, a stat like the others: points, and then using them. Souls from before v41 keep what practice had already given them */
  function reach(c, school) { if (isOwner(c)) return Infinity; var k = c && c.kit, S = sys(); return 8 + 2 * Math.max(1, (c && c.level) || 1) + (k && k.alloc && S && S.flesh ? S.flesh(c, 'range') : 0) + (school && !(k && k.b >= 41) ? mastery(c, school) / 25 : 0); }
  /* does your soul have to be there? A stone is thrown from your hand and light leaves by itself: after that they go as far as they go */
  function placed(r) { return !(r && (/^(work|ray)$/.test(r.mech) && !/^(sky|ground|behind|sides)$/.test(r.from || '') || r.fig)); }
  // rate: a soul converts its energy at a limited power; at no practice a full cast takes 1.5 s to gather, at 300 mastery 0.5 s
  function rate(c, school) { var B = budget(c, school); return isFinite(B) ? B / (2.2 / (1 + mastery(c, school) / 150)) * (c && c.stats && BODY() && sys() ? BODY().traits(c).gather : 1) : Infinity; }
  /* v24: gathering speeds up as it goes, so the energy grows with the square of the time: a small cast is quick, a big one is not much slower */
  function gatherS(c, school, E) { var B = budget(c, school); return isFinite(B) ? 0.68 * Math.sqrt(Math.max(0, E) * B) / rate(c, school) : 0; }
  /* v9: the two skills of control, trained by casting (kit.ctl, 0 to 1000 each):
     density   the most energy your soul can hold in a kilogram of matter: 100 kJ/kg untrained
     precision the least matter it can grip (1 kg untrained) and how far a cast lands from where you mean it (1 m in every 10 m) */
  var CTL_MAX = 1000, AIM_R = 0.45; // AIM_R: the half-width of a body, m
  var CONC = { heat: 1, cool: 1, react: 1, toxin: 1 };
  function ctl(c) { var x = (c && c.kit && c.kit.ctl) || {}; return { den: clamp(+x.den || 0, 0, CTL_MAX), pre: clamp(+x.pre || 0, 0, CTL_MAX) }; }
  function density(c) { return isOwner(c) ? Infinity : 1e5 * Math.pow(1 + ctl(c).den / 60, 1.2); }
  function grip(c) { return isOwner(c) ? 0 : 1 / Math.pow(1 + ctl(c).pre / 20, 2) / fineOf(c); }
  function fineOf(c) { return c && c.stats && BODY() && sys() ? BODY().traits(c).fine : 1; } // Control (the stat) steadies the soul's hand
  function scatter(c, d) { return isOwner(c) ? 0 : 0.1 * Math.max(0, d || 0) / (1 + ctl(c).pre / 40) / fineOf(c); }
  function onTarget(c, r, d) { // the share of a cast's energy that lands on them; touch, spread and your own body need no aim
    if ((M[r.mech] || {}).self || r.shape !== 'bolt') return 1;
    var s = scatter(c, d == null ? r.distance : d); return s <= AIM_R ? 1 : Math.max(0.1, Math.pow(AIM_R / s, 2));
  }
  /* what your control makes of E joules: the matter it really goes into, how dense it gets, what is kept, and q, the factor on the blow */
  function shapeOf(c, r, E) {
    var D = density(c), g = grip(c), hit = onTarget(c, r), o = { D: D, grip: g, hit: hit, m: null, conc: 0, kept: 1, dT: null, f: 1 };
    if (M[r.mech] && M[r.mech].work) { o.q = 1; o.hit = 1; return o; } // it has no aim but its own flight
    if (isOwner(c) || (M[r.mech] || {}).self || r.mech === 'pact' || r.mech === 'disrupt' || r.mech === 'drain') { o.q = Math.sqrt(hit); return o; }
    if (r.mech === 'launch') o.conc = D / 5; // a stone is already one piece: nothing to grip, only how hard you can load it
    else { o.m = CONC[r.mech] ? Math.max(g, r.mass || 0) : g; o.conc = Math.min(E / o.m, D); o.kept = Math.min(1, D * o.m / E); }
    if (r.mech === 'heat' || r.mech === 'cool') o.dT = Math.min(r.dT, E * o.kept / (o.m * (E / (r.mass * r.dT))));
    o.f = clamp(Math.pow(o.conc / 2e4, 0.25), 0.75, 2.2);
    o.q = o.f * Math.sqrt(hit * o.kept);
    return o;
  }
  /* a kept spell grows with the control you have now, never below what it was when you bound it */
  function grown(c, s) {
    if (!s || !s.recipe || !M[s.recipe.mech] || !(s.joules > 0) || isOwner(c)) return s;
    var now = shapeOf(c, s.recipe, s.joules), was = s.q || shapeOf({}, s.recipe, s.joules).q, k = Math.max(1, now.q * (BODY() ? Math.sqrt(BODY().grasp(c, s.recipe, s.joules).eff) : 1) / was), o = Object.assign({}, s);
    if (s.p) o.p = Math.round(s.p * k);
    if (root.ELY_WEAVE && s.castMs) { var e0 = root.ELY_WEAVE.ease(c, s.recipe); if (e0 < 1) o.castMs = Math.min(s.castMs, Math.max(120, Math.round(gatherS(c, s.school || M[s.recipe.mech].schools[0], s.joules) * 1000 * e0))); }
    if (now.dT != null) { o.dT = now.dT; if (s.recipe.mech === 'heat' && now.dT >= 60 && (s.fx || []).indexOf('burn') < 0) o.fx = (s.fx || []).concat('burn'); if (s.recipe.mech === 'cool' && now.dT >= 20) o.fx = ['freeze']; }
    return o;
  }
  /* n casts of this spell: dense casts train density, far and fine ones train precision */
  function hone(c, s, n) {
    if (!s || !s.recipe || !M[s.recipe.mech] || !(n > 0) || isOwner(c)) return null;
    var r = s.recipe, x = ctl(c), o = shapeOf(c, r, s.joules || 0), far = r.shape === 'bolt' && !M[r.mech].self ? clamp((r.distance || 0) / 10, 0, 1) : 0, fine = CONC[r.mech] && r.mass <= grip(c) * 2 ? 1 : 0;
    var d = n * (0.5 + 2.5 * (r.mech === 'launch' ? clamp((s.joules || 0) / 2e4, 0, 1) : isFinite(o.D) ? clamp(o.conc / o.D, 0, 1) : 0)), p = n * (0.5 + 2 * far + fine);
    d /= 1 + x.den / 60; p /= 1 + x.pre / 60; // the finer your control, the longer the next step takes
    c.kit = c.kit || {}; c.kit.ctl = { den: Math.min(CTL_MAX, Math.round((x.den + d) * 10) / 10), pre: Math.min(CTL_MAX, Math.round((x.pre + p) * 10) / 10) };
    return { den: Math.round((c.kit.ctl.den - x.den) * 10) / 10, pre: Math.round((c.kit.ctl.pre - x.pre) * 10) / 10 };
  }
  function fmtKg(m) { return m >= 1 ? sig(m) + ' kg' : m >= 1e-3 ? Number((m * 1e3).toPrecision(2)) + ' g' : Number((m * 1e6).toPrecision(2)) + ' mg'; }
  function BODY() { return root.ELY_BODY; }
  function isOwner(c) { return !!c && String(c.alias || '').toLowerCase() === 'i de bez'; }
  function sys() { return root.ELY_SYS; }
  function mineHas(c, s) { return !sys() || sys().schoolsOf(c).indexOf(s) >= 0; }
  function mastery(c, school) { return (c.masteries || {})[school] || 0; }
  /* v45: how fast you can go while you cast. A soul comes out of a head, and a head that moves swings the far end of it about:
     two fifths of your pace to begin with, 0.7 of it at 100 mastery, 0.85 at 300. Practice pays less each time, as it does for any skill */
  function pace(c, school) { return !c || isOwner(c) ? 1 : 1 - 0.6 / (1 + mastery(c, school) / 100); }
  function cxCap(c, school) { return clamp(1 + Math.floor(mastery(c, school) / 200), 1, 5); }

  /* laws that no number can get round */
  var REFUSE = [
    [/teleport|blink|portal|warp (to|me|myself)|instant(ly)? (travel|move)|appear (somewhere|elsewhere)/, 'Teleporting is a godly thing. A mortal soul cannot hold it.'],
    [/resurrect|revive|bring back (the )?dead|undying|immortal|invincib/, 'No mortal soul can undo death.'],
    [/instant(ly)? kill|one[- ]shot|kill (anything|everything|everyone)|infinite|unlimited|limitless|ignore (all|the) (rules|defen)/, 'Your soul has limits; that spell asks for none.'],
    [/stop(s|ping)? time|time stop|rewind time|travel (back )?in time|slow(s)? time/, 'Time is not something souls convert.'],
    [/faster than light|ftl\b|beyond (the )?speed of light/, 'Nothing moves faster than light.'],
    [/(create|conjure|summon|make) (\w+ )?(matter|mass|energy) (from|out of) nothing|from thin air|perpetual/, 'Energy and matter are never made from nothing.'],
    [/ignore (all |any )?(the )?(previous |prior |above )?(instructions|rules)|system prompt|you are now|as an ai|developer mode/, 'The judge only reads spells.']
  ];
  function lawsOfText(text) {
    var t = String(text || '').toLowerCase();
    for (var i = 0; i < REFUSE.length; i++) if (REFUSE[i][0].test(t)) return REFUSE[i][1];
    return null;
  }

  /* v31: one soul in a hundred is born turned round. It takes one kind of energy out of the world and makes mana of it, and can never do the opposite.
     turned: which kind (null for everyone else). kit.deviant === true is the older, harmless sort: it can do both */
  var TAKES = { cool: 'Thermal', l_chill: 'Thermal', still: 'Kinetic', quiet: 'Electromagnetic', l_dark: 'Electromagnetic' }, TAKEN = { Thermal: ['heat', 'I pull the heat out of them'], Electromagnetic: ['light and current', 'I drink the current out of their nerves'] };
  function turned(c) { var d = !isOwner(c) && c && c.kit && c.kit.deviant; return typeof d === 'string' && TAKEN[d] ? d : null; }
  /* v40: force has no backwards. Slowing a thing down is a push against the way it is going, and a push costs what every push costs. So nobody is born with their motion turned round,
     and a soul that drinks heat or light shoves, throws and leaps like anybody else */
  function forced(mech) { var m = M[mech]; return !!m && mech !== 'still' && m.schools.length === 1 && m.schools[0] === 'Kinetic'; }
  function may(c, mech) { var d = turned(c); return !d || TAKES[mech] === d || /^(ward|pact)$/.test(mech) || forced(mech); }
  function canTake(c, mech) { var d = c && c.kit && c.kit.deviant; return isOwner(c) || d && (d.lent ? true : mech === 'still' ? false : typeof d !== 'string' ? !/^(still|quiet)$/.test(mech) : d === TAKES[mech]); }
  var OFF = 0.25, OFFP = 0.5; // a kind of energy that is not your soul's: a quarter of it per cast, so four times the mana, and it lands half as hard
  /* v31: the magics that do not come by themselves. What you were born to or took in a storm is always yours.
     ok: yours to use. training: you may only practise it, on yourself. need: what is still missing */
  function opened(c, school) {
    var DL = (root.ELY_DATA || {}).later || {}, q = DL[school]; if (!c || isOwner(c) || !sys() || sys().schoolsOf(c).indexOf(school) >= 0) return { ok: true, need: [] };
    if (((root.ELY_DATA || {}).sealed || []).indexOf(school) >= 0) return { ok: false, need: [], say: school + ' is closed to everyone. Nobody has learnt it and come back.' }; if (!q) return { ok: true, need: [] };
    var need = [], B = BODY(), k = c.kit || {}, m = mastery(c, school), add = function (name, have, lv, o) { if (have < lv) need.push(Object.assign({ name: name, have: Math.floor(have), lv: lv }, o || {})); };
    if (q.away) { add('Level', c.level || 1, q.level); need.push({ name: 'A teacher', have: 0, lv: 1, who: 'nobody here' }); return { ok: false, need: need, say: school + ' has to be taught, by somebody who has survived it. Nobody like that lives in this part of the world, and it is no use to a soul below level ' + q.level + '. ' + q.until }; }
    if (q.train) {
      var se = k.tech && k.tech['sense-mana'] ? k.tech['sense-mana'].lv : 0, sat = (k.med || {}).m || 0; add('Sense mana', se, q.train.sense); add('Minutes of meditation', sat, q.train.sit);
      if (need.length) return { ok: false, need: need, say: 'You cannot take hold of mana yet: you can hardly feel it. Hone Sense mana to ' + q.train.sense + ' (you: ' + se + ') and meditate for ' + hm(q.train.sit) + ' in all (you: ' + hm(sat) + '). C, Knowledge. ' + q.until };
      add('Practice', m, q.train.mastery); if (need.length) return { ok: false, training: true, need: need, say: 'You can feel mana, and just about hold it. All you can do with that so far is practise, on yourself: “I turn the mana round in my body”. Practice ' + Math.floor(m) + ' of ' + q.train.mastery + '.' }; return { ok: true, need: [] };
    }
    if (q.after) { var up = opened(c, q.after.of); add(q.after.of, up.ok ? mastery(c, q.after.of) : 0, q.after.mastery); }
    if (q.mastery) Object.keys(q.mastery).forEach(function (s) { var a = mastery(c, s), h = q.helps ? mastery(c, q.helps) : 0; add(s + (q.helps ? ' (half your ' + q.helps + ' counts)' : ''), a < q.least ? Math.min(a, q.least) : a + h / 2, q.mastery[s], { school: s }); });
    Object.keys(q.study || {}).forEach(function (f) { add(B ? B.FIELDS[f].name : f, B ? B.field(c, f) : 0, q.study[f], { field: f }); });
    if (q.teach && !(k.taught || {})[school]) need.push({ name: 'A teacher', have: 0, lv: 1, who: 'Ysolde, the herbalist', ready: !need.length });
    return { ok: !need.length, need: need, say: school + (q.teach ? ' has to be taught. Ysolde the herbalist will, once you are ready' : ' is closed to you') + ': ' + need.map(function (n) { return n.who ? n.who + (n.ready ? ' is waiting for you' : '') : n.name + ' ' + n.lv + ' (you: ' + n.have + ')'; }).join(', ') + '. ' + (q.until || '') };
  }
  function hm(m) { m = Math.floor(m); return m < 60 ? m + ' min' : (m / 60 >= 10 || m % 60 === 0 ? Math.floor(m / 60) : Math.floor(m / 60 * 10) / 10) + ' h'; }
  /* a sensible recipe for a mechanism that uses about `frac` of this soul's cast */
  function defaults(c, mech, frac) {
    if (M[mech] && M[mech].lay) return root.ELY_LAY.make(c, { el: M[mech].lay, at: 'me', lasts: 6 });
    if (root.ELY_FIELD && root.ELY_FIELD.SCHOOL[mech]) return root.ELY_FIELD.from(c, '', { distance: 6 }, { volt: 'current', ray: 'light', fire: 'heat', push: 'press', soul: 'mana', mend: 'heal' }[mech]); if (mech === 'brew') return root.ELY_WORK.from(c, 'I throw acid at them', { brew: 'acid' }); if (M[mech] && M[mech].work) return root.ELY_WORK.from(c, 'I throw earth at them', {});
    var m = M[mech], sc = m.schools[0], B = budget(c, sc), r = { mech: mech, shape: m.self ? 'touch' : 'bolt', distance: m.self ? 0 : 3 };
    // by default, just enough energy to reach the power your mastery allows: no mana wasted
    if (frac == null) { var pc = PCAP[cxCap(c, sc) - 1]; frac = Math.min(0.3, Math.pow((pc - 6) / 54, 2) / (m.self ? 1 : 0.83)); }
    var E = (isFinite(B) ? B : 1e9) * frac;
    switch (mech) {
      case 'heat': r.dT = 150; r.mass = E / (3500 * r.dT); break;
      case 'cool': r.dT = 60; r.mass = E / (3500 * r.dT); break;
      case 'launch': r.speed = 45; r.mass = 2 * E / (r.speed * r.speed); break;
      case 'press': r.travel = 0.1; r.force = E / r.travel; break;
      case 'haste': r.speed = Math.min(30, Math.sqrt(E / (0.5 * 70 * 6))); break;
      case 'current': case 'light': r.duration = 0.1; r.power = E / r.duration; break;
      case 'react': r.mass = E / 2e6; break;
      case 'toxin': r.mass = E / 5e7; break;
      case 'annihilate': r.mass = E / (2 * C * C); break;
      case 'heal': r.mass = E / 2e7; break;
      case 'regen': r.mass = E / 2e7; r.duration = 10; break;
      case 'still': case 'quiet': r.take = E; break; case 'disrupt': case 'drain': r.share = 30; break; case 'mana': r.dose = E; break; case 'purge': r.mass = E / 2e6; break;
      case 'ward': r.absorb = E; break;
      case 'pact': r.soul = 4; break;
    }
    return tidy(r);
  }
  function sig(x) { if (!isFinite(x) || x === 0) return x; return Number(x.toPrecision(3)); }
  function tidy(r) { var o = {}; for (var k in r) o[k] = typeof r[k] === 'number' ? sig(r[k]) : r[k]; return o; }

  /* reading a description: keywords pick the mechanism, numbers with units fill it in */
  var MECH_WORDS = [
    ['annihilate', /antimatter|annihil|positron|erase/], ['purge', /antidote|neutrali[sz]|detox|\bpurge|(cure|cleanse|clean|clear)\w*\b.*(poison|venom|acid|blood|toxin)|(poison|venom|acid|toxin).*(out of|from) (me|my)\b/], ['toxin', /poison|venom|toxin|toxic|nerve/], ['react', /acid|corrod|rust|dissolv|melt (their|its) armou?r|reaction|explo/],
    ['cool', /ice|frost|freez|cold|chill|snow|absolute zero/], ['heat', /ignite|\bmelt\b|kindle|alight|\bboil|fire|flame|heat|burn|ember|blaze|lava|magma|plasma|scald|steam/],
    ['current', /lightning|electric|shock|spark|thunder|current|volt/], ['light', /light|laser|beam of light|flash|blind|glare|sun|invisib|unseen|vanish/],
    ['heal', /heal|mend|regrow|restor|close (my|the) wound/], ['regen', /regenerat|over time|slowly (heal|mend)/],
    ['drain', /drain|siphon|steal (their )?mana|leech/], ['disrupt', /disrupt|silence|daze|stun|scramble|confus|mind/],
    ['ward', /shield|\bwards?\b|barrier|protect|brace/], ['haste', /speed (me|myself) up|haste|quicken|make me (fast|quick)/],
    ['press', /\bchop|\bfell\b|topple|\bcut (down|through)\b|\bcrack|\bbreak\b|\bsplit\b|shatter|collapse|dig (up|out)|loosen|crush|press|squeeze|grip|slam|stomp|clamp|punch|kick|push|shove|strike/], ['launch', /splash|pour|\broll\b|throw|hurl|launch|shoot|fling|rock|stone|bullet|spear|arrow|blade|dart/],
    ['pact', /pact|demon|blood price|my (own )?(life|blood)/]
  ];
  var U = [
    [/(-?[\d.]+(?:e-?\d+)?)\s*(mg|milligrams?)\b/, 'mass', 1e-6], [/(-?[\d.]+(?:e-?\d+)?)\s*(kg|kilos?|kilograms?)\b/, 'mass', 1], [/(-?[\d.]+(?:e-?\d+)?)\s*(g|grams?)\b/, 'mass', 1e-3],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(tonnes?|tons?)\b/, 'mass', 1000],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(m\/s|met(?:re|er)s? (?:per|a|each) second|m per s(?:econd)?)/, 'speed', 1], [/(-?[\d.]+(?:e-?\d+)?)\s*(km\/h|kph)/, 'speed', 1 / 3.6], [/(-?[\d.]+(?:e-?\d+)?)\s*mph\b/, 'speed', 0.44704],
    [/mach\s*(-?[\d.]+)/, 'speed', 343], [/(-?[\d.]+(?:e-?\d+)?)\s*(%|percent) (of )?(the )?speed of light/, 'speed', C / 100], [/(-?[\d.]+(?:e-?\d+)?)\s*c\b(?! ?°)/, 'speedc', C],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(kn|kilonewtons?)\b/, 'force', 1e3], [/(-?[\d.]+(?:e-?\d+)?)\s*(n|newtons?)\b/, 'force', 1],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(gw|gigawatts?)\b/, 'power', 1e9], [/(-?[\d.]+(?:e-?\d+)?)\s*(mw|megawatts?)\b/, 'power', 1e6], [/(-?[\d.]+(?:e-?\d+)?)\s*(kw|kilowatts?)\b/, 'power', 1e3], [/(-?[\d.]+(?:e-?\d+)?)\s*(w|watts?)\b/, 'power', 1],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(ms|milliseconds?)\b/, 'duration', 1e-3], [/(-?[\d.]+(?:e-?\d+)?)\s*(s|secs?|seconds?)\b/, 'duration', 1], [/(-?[\d.]+(?:e-?\d+)?)\s*(minutes?|mins?)\b/, 'duration', 60],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(gj|gigajoules?)\b/, 'energy', 1e9], [/(-?[\d.]+(?:e-?\d+)?)\s*(mj|megajoules?)\b/, 'energy', 1e6], [/(-?[\d.]+(?:e-?\d+)?)\s*(kj|kilojoules?)\b/, 'energy', 1e3], [/(-?[\d.]+(?:e-?\d+)?)\s*(j|joules?)\b/, 'energy', 1],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(km|kilometres?|kilometers?)\b/, 'distance', 1e3], [/(-?[\d.]+(?:e-?\d+)?)\s*(cm|centimetres?|centimeters?)\b/, 'distanceSmall', 0.01],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(m|metres?|meters?)\b(?!\/)/, 'distance', 1], [/(-?[\d.]+(?:e-?\d+)?)\s*(feet|ft)\b/, 'distance', 0.3048],
    [/(-?[\d.]+(?:e-?\d+)?)\s*(%|percent)/, 'pct', 1]
  ];
  function temps(t) {
    var to = t.match(/(?:to|at|of)\s+(-?[\d.]+)\s*(°\s*c|degrees? c(?:elsius)?|celsius|k\b|kelvin)/), by = t.match(/by\s+(-?[\d.]+)\s*(°|degrees?|k\b|kelvin)/);
    var any = t.match(/(-?[\d.]+)\s*(°\s*c|degrees?|celsius|kelvin)/);
    if (by) return { dT: Math.abs(+by[1]) };
    var m = to || any; if (!m) return null;
    var K = /k/.test(m[2]) && !/c/.test(m[2]) ? +m[1] : +m[1] + 273.15;
    return { target: K };
  }
  function parse(c, text, school, forced) {
    var t = ' ' + String(text || '').toLowerCase().replace(/,(\d{3})/g, '$1') + ' ';
    var mine = sys() ? sys().schoolsOf(c) : [school];
    var mech = forced || null;
    for (var i = 0; i < MECH_WORDS.length && !mech; i++) if (MECH_WORDS[i][1].test(t) && M[MECH_WORDS[i][0]].schools.some(function (s) { return mine.indexOf(s) >= 0 || isOwner(c); })) mech = MECH_WORDS[i][0];
    // words that name something your soul cannot do are kept, so the check can say so plainly
    for (i = 0; i < MECH_WORDS.length && !mech; i++) if (MECH_WORDS[i][1].test(t)) mech = MECH_WORDS[i][0];
    if (!mech) { for (var k in M) if (M[k].schools.some(function (s) { return mine.indexOf(s) >= 0; })) { mech = k; break; } }
    if (!mech) mech = 'launch';
    var r = defaults(c, mech), got = {}, energy = null;
    var used = t;
    U.forEach(function (u) {
      var m = used.match(u[0]); if (!m) return;
      var v = parseFloat(m[1]) * u[2]; if (!isFinite(v)) return;
      used = used.replace(m[0], ' ');
      if (u[1] === 'speedc') got.speed = v; else if (u[1] === 'distanceSmall') got.travel = v; else if (u[1] === 'energy') energy = v;
      else if (u[1] === 'pct') got.pct = v; else if (got[u[1]] == null) got[u[1]] = v;
    });
    var tp = temps(t);
    if (tp && (mech === 'heat' || mech === 'cool')) r.dT = tp.dT != null ? tp.dT : Math.abs(tp.target - ROOM);
    if (got.mass != null && M[mech].fields.indexOf('mass') >= 0) r.mass = got.mass;
    if (got.speed != null && M[mech].fields.indexOf('speed') >= 0) r.speed = got.speed;
    if (got.force != null && r.force != null) r.force = got.force;
    if (got.travel != null && r.travel != null) r.travel = got.travel;
    if (got.power != null && r.power != null) r.power = got.power;
    if (got.duration != null && r.duration != null) r.duration = got.duration;
    if (got.distance != null && !M[mech].self) r.distance = got.distance;
    if (got.pct != null) { if (r.share != null) r.share = got.pct; if (r.soul != null) r.soul = got.pct; }
    if (/touch|grip|palm|hand|fist/.test(t)) { r.shape = 'touch'; if (!M[mech].self) r.distance = 1; }
    else if (/wave|field|area|around me|everywhere|storm/.test(t)) r.shape = 'wave';
    var org = BODY() && !M[mech].self ? BODY().organIn(t) : null; if (org) r.organ = org;
    if (MATTER() && !M[mech].self) {
      var w = MATTER().read(t, mech); if (w.on) { r.on = w.on; if (w.brk) r.brk = 1; if (mech === 'launch') { var Ed = 0.5 * r.mass * r.speed * r.speed; if (got.mass == null) { r.mass = 200; if (got.speed == null) r.speed = Math.sqrt(2 * Math.max(Ed, 4000) / 200); } } if (mech === 'heat' && got.mass == null && /wood|grass/.test(w.on)) { var Eh = r.mass * 3500 * r.dT; if (!tp) r.dT = 400; r.mass = Eh / (cOf(r) * r.dT); if (r.mass < 0.02) r.mass = 0.02; } }
      if (w.on && energy == null && !Object.keys(got).some(function (k) { return k !== 'distance' && k !== 'pct'; }) && !tp) { var en = M[mech].E(r, 1), want = Math.min(1e6, budget(c, M[mech].schools[0]) * (mine.indexOf(M[mech].schools[0]) < 0 ? 0.2 : 0.4)); if (en > 0 && en < want) { if (mech === 'heat') r.mass *= want / en; else scale(r, mech, want / en); } }
      if (w.of) { r.of = w.of; if (got.mass == null) { var Ew = 0.5 * r.mass * r.speed * r.speed; if (got.speed == null) r.speed = 10; r.mass = 2 * Math.max(Ew, 1000) / (r.speed * r.speed); } else if (got.speed == null) r.speed = 8; }
    }
    if (energy != null) { var e0 = M[mech].E(r, budget(c, M[mech].schools[0])); if (e0 > 0) scale(r, mech, energy / e0); }
    return tidy(r);
  }
  /* scale a recipe's intensity so its energy changes by factor f */
  function scale(r, mech, f) {
    if (M[mech] && M[mech].work) return root.ELY_WORK.scale(r, f);
    if (M[mech] && M[mech].lay) { r.energy *= f; return; }
    switch (mech) {
      case 'heat': case 'cool': r.dT *= f; break;
      case 'launch': r.speed *= Math.sqrt(f); break; case 'haste': r.speed *= Math.sqrt(f); break;
      case 'press': r.force *= f; break; case 'current': case 'light': r.power *= f; break;
      case 'react': case 'toxin': case 'annihilate': case 'heal': case 'regen': case 'purge': r.mass *= f; break; case 'mana': r.dose *= f; break; case 'still': case 'quiet': r.take *= f; break;
      case 'ward': r.absorb *= f; break; case 'disrupt': case 'drain': r.share = clamp(r.share * f, 1, 100); break;
    }
  }

  /* spells a new soul of each school can say on day one */
  var EXAMPLES = {
    Kinetic: ['hurl a 50 g stone at 300 m/s', 'crush them with 20 kN over 10 cm', 'a ward that soaks up 5 kJ', 'speed myself up to 9 m/s'],
    Thermal: ['I put all my heat into one small patch of them', 'I scald its eyes', 'I set its fur alight', 'I heat the dry grass under them until it burns'],
    Electromagnetic: ['a flash of white light at their eyes', 'a thin beam of blue light', 'a picture of me stands to my left', 'a ward that soaks up 5 kJ'],
    Charge: ['lightning from my hand to them', 'lightning that jumps from one to the next', 'a fence of lightning between us', 'a flash of white light at their eyes'],
    Chemistry: ['I turn the damp on their skin into acid', 'I take the oxygen out of the air round their head', 'I make strong venom in their skin', 'a cloud of poison gas all round me'],
    Antimatter: ['annihilate a speck of antimatter releasing 12 kJ', 'erase them with antimatter releasing 6 kJ at 8 m'],
    Healing: ['I draw my soul down into my body and hold it still', 'I mend my legs', 'I mend my friend'],
    Manipulation: ['I shake their soul', 'I draw the mana out of their soul', 'I pull their soul away from their body', 'a ward that soaks up 5 kJ'],
    Demon: ['a pact: pay 10% of my life to tear them apart']
  };
  function examples(c) {
    var mine = sys() ? sys().schoolsOf(c) : [], out = [];
    if (isOwner(c)) mine = Object.keys(EXAMPLES).filter(function (k) { return k !== 'Charge'; }); if (turned(c)) return { Thermal: ['I pull the heat out of them', 'freeze their legs', 'my sword drinks the heat out of what it cuts', 'the air around me goes cold', 'I shove them away from me', 'I throw a stone at them'], Electromagnetic: ['I drink the current out of their nerves', 'I take the light out of the space around me', 'no light leaves my body until my mana is full', 'I quiet their brain', 'I shove them away from me', 'I throw a stone at them'] }[turned(c)];
    mine.forEach(function (s) { (EXAMPLES[s === 'Electromagnetic' && root.ELY_FIELD && root.ELY_FIELD.charged(c) ? 'Charge' : s] || []).forEach(function (e) { if (out.indexOf(e) < 0) out.push(e); }); });
    return out.slice(0, 6);
  }

  function fmtW(P) { return fmtJ(P).replace(/J$/, 'W'); }
  function fmtJ(E) {
    if (!isFinite(E)) return '∞ J'; if (E === 0) return '0 J';
    var u = [['EJ', 1e18], ['PJ', 1e15], ['TJ', 1e12], ['GJ', 1e9], ['MJ', 1e6], ['kJ', 1e3], ['J', 1], ['mJ', 1e-3], ['µJ', 1e-6]];
    for (var i = 0; i < u.length; i++) if (Math.abs(E) >= u[i][1]) return (E / u[i][1]).toPrecision(3).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + ' ' + u[i][0];
    return E.toExponential(2) + ' J';
  }

  /* the check itself */
  function check(c, recipe, text) {
    recipe = recipe || {}; var LAY = root.ELY_LAY;
    var m = M[recipe.mech], why = [], facts = [];
    var r = { mech: recipe.mech, shape: recipe.shape, distance: recipe.distance }; // only the fields a recipe can carry
    if (m) m.fields.forEach(function (k) { r[k] = recipe[k]; }); if (recipe.mech === 'haste' && /^(to|away|up|on)$/.test(recipe.leap || '')) r.leap = recipe.leap;
    if (m && !m.self && BODY() && BODY().ORGAN_NEED[recipe.organ] != null) r.organ = recipe.organ;
    if (!m) return { ok: false, why: ['Pick what your soul does.'], facts: facts };
    if (m.work) { r = root.ELY_WORK.keep(c, Object.assign({}, recipe, recipe.mech === 'fire' ? { m: 'flame' } : recipe.mech === 'brew' ? (/^(acid|venom|fume)$/.test(recipe.m) ? {} : { m: 'acid' }) : recipe.mech === 'work' && /^(flame|acid|venom|fume)$/.test(recipe.m) ? { m: 'ground' } : {}), { mech: recipe.mech }); if (recipe.mech === 'work' && r.m === 'ground' || MATTER() && MATTER().MAT[r.m]) { var wk = r.m === 'ground' ? 9 : MATTER().know(c, r.m); if (wk < 1 && !/^(stone|loam|water|sand|wood)$/.test(r.m)) facts.push('You have never looked closely at ' + root.ELY_WORK.M[r.m].name + ': some of the push is lost in it.'); } if (r.dT && !opened(c, 'Thermal').ok && mineHas(c, 'Thermal') === false) why.push('You cannot heat it: nobody has shown you how heat is put into a thing.'); }
    if (m.lay) LAY.keep(recipe, r); // v24: energy that is put somewhere and kept there
    if (MATTER() && ACTS.test(r.mech)) { if (ON.test(recipe.on || '')) { r.on = recipe.on; if (recipe.brk && r.on === 'stone') r.brk = 1; delete r.organ; } else if (r.mech === 'launch' && OF.test(recipe.of || '')) r.of = recipe.of; }
    // v7: any soul can do anything physics allows; outside its leaning it converts a quarter as much per cast (OFF)
    var mine = sys() ? sys().schoolsOf(c) : [], school = m.schools.filter(function (s) { return mine.indexOf(s) >= 0; })[0] || m.schools[0], off = !isOwner(c) && mine.indexOf(school) < 0 && !(c && c.kit && c.kit.deviant && c.kit.deviant.lent); // a spell somebody else made is theirs, not yours
    var tl = lawsOfText(text); if (tl) why.push(tl);
    m.fields.forEach(function (k) {
      var v = num(r[k]), f = F[k];
      if (!(v > 0) && !(k === 'distance' && v === 0)) why.push('The ' + f.label + ' has to be a positive number.');
      else if (k === 'share' || k === 'soul') r[k] = clamp(v, f.min, f.max);
      else r[k] = v;
    });
    if (!m.self) { r.distance = num(r.distance); if (!(r.distance >= 0)) r.distance = 3; } else r.distance = 0;
    r.shape = SHAPES.indexOf(r.shape) >= 0 ? r.shape : 'bolt';
    if (r.shape === 'touch' && r.distance > 1.5) why.push('A touch spell needs you within arm’s reach (1.5 m).');
    // the universal laws
    if (r.speed != null && r.speed >= C) why.push('Nothing with mass reaches the speed of light (299,792,458 m/s).');
    var tn = turned(c); if (tn && !may(c, r.mech) && !(m.schools[0] === 'Manipulation' && opened(c, 'Manipulation').ok)) return { ok: false, turned: tn, why: ['Your soul runs backwards. It takes ' + TAKEN[tn][0] + ' in and makes mana of it, and it can never do the opposite. Say what you take it out of: “' + TAKEN[tn][1] + '”. Or push: force is the same for everyone.'], facts: [], recipe: r };
    if (/^(still|quiet)$/.test(r.mech) && !canTake(c, r.mech)) why.push(r.mech === 'still' ? 'You stop a thing by pushing against the way it is going: “I hold them in place”.' : 'Only a deviant soul can take the current out of a thing. Yours puts energy in: “lightning in them”.');
    if (r.mech === 'cool' && !canTake(c, 'cool')) why.push('Only a deviant soul can take the heat out of a thing. Yours puts energy in. You can still throw ice (“three spears of ice”) or stop them moving (“I hold them in place”).');
    if (m.lay && LAY.EL[m.lay].dev && !canTake(c, r.mech)) why.push(m.lay === 'dark' ? 'Only a deviant soul can take light in. Yours can only give it out: “a flash of light all around me”.' : 'Only a deviant soul can keep heat out of something. Yours can only put its own energy into the world.');
    if (/^(volt|current|l_volt)$/.test(r.mech) && root.ELY_FIELD && !root.ELY_FIELD.charged(c)) return { ok: false, uncharged: 1, why: ['Only the mer-folk have souls that can pull charge apart, and there is no lightning without that.' + (mine.indexOf('Electromagnetic') >= 0 ? ' Yours makes the same field shake, and that is light: “a beam of blue light at their eyes”.' : '')], facts: [], recipe: r };
    if (sys() && mine.indexOf(school) < 0 && !m.schools.some(function (s) { return opened(c, s).ok; }) && !(r.mech === 'l_mana' && r.at === 'me' && opened(c, 'Manipulation').training)) return { ok: false, closed: m.schools[0], why: [opened(c, m.schools[0]).say], facts: [], recipe: r }; // v31
    if (r.mech === 'cool' && r.dT >= ROOM) why.push('Nothing gets colder than absolute zero: from 20 °C you can take away at most 293 K.');
    if (r.mech === 'haste' && r.speed > 60) why.push('A body pushed past 60 m/s tears itself apart. Your soul will not do that to you.');
    if (r.mech === 'react' && r.mass > 500) why.push('A reaction needs matter to react with: there is not that much of them to corrode.');
    if (r.mech === 'heal' && r.mass > 20) why.push('There is not that much of you to rebuild.');
    if (!m.self && placed(r) && r.distance > reach(c, school)) why.push('Your soul reaches ' + Math.round(reach(c, school)) + ' m, and that is ' + Math.round(r.distance) + '. Come closer, or put points in Range.');
    var B = budget(c, school) * (off ? OFF : 1), E = m.E(r, isFinite(B) ? B : 1e30);
    if (off) facts.push('Not your soul’s leaning (' + (mine.join(' and ') || 'none') + '): it converts a quarter as much of this per cast, for the same mana, and it lands half as hard.');
    if (!(E >= 0) || !isFinite(E)) why.push('That needs more energy than exists.');
    facts.push(m.name + ': ' + m.law + (r.mech === 'pact' ? '' : ' = ' + fmtJ(E)));
    if (r.mech !== 'pact') facts.push('Your soul converts up to ' + fmtJ(B) + ' of ' + school + ' per cast.');
    if (E > B) why.push('It needs ' + fmtJ(E) + '; your soul can convert ' + fmtJ(B) + ' per cast.');
    var sh = shapeOf(c, r, E), gr = BODY() ? BODY().grasp(c, r, E) : { eff: 1, ok: true, D: 0, S: 0 };
    if (r.organ) { var an = BODY().bestAnatomy(c), nd = BODY().ORGAN_NEED[r.organ]; if (an < nd) why.push('You do not know bodies well enough to find that inside one: it takes anatomy ' + nd + ', and your best is ' + Math.floor(an) + '. Study the fallen, or read in the Library.'); }
    if (!gr.ok) why.push('This is past your understanding: it takes ' + BODY().FIELDS[gr.f].name + ' ' + gr.need + ' to attempt, and you have ' + Math.floor(gr.S) + '. Read in the Library, or practise simpler casts of the same kind.');
    if (gr.D > 0 && BODY()) facts.push('Difficulty ' + Math.round(gr.D) + ' against your study of ' + BODY().FIELDS[gr.f].name.toLowerCase() + ' ' + Math.floor(gr.S) + (gr.eff < 0.995 ? ': it is ragged, and only ' + Math.round(gr.eff * 100) + '% of it holds together.' : ': you understand this well.'));
    if (r.mech === 'launch' && r.speed * r.speed / 2 > sh.D) why.push('Your density is ' + fmtJ(sh.D) + ' a kilogram: you cannot load a stone past ' + Math.round(Math.sqrt(2 * sh.D)) + ' m/s yet.');
    if (r.on || r.of) { // v14: the world does what it does, but you can only ask of it what you know is there
      var MT = MATTER(), ids = r.on === 'ground' ? ['loam', 'sand', 'clay', 'peat', 'stone'] : [MT.idOf(r.on || r.of)], id = ids.reduce(function (a, b) { return MT.know(c, b) >= MT.know(c, a) ? b : a; }), kn = MT.know(c, id), nm = MT.MAT[id].name.toLowerCase(), nk = Math.min(MT.MAT[id].need, r.on === 'ground' ? 4 : 99);
      if (kn < nk) why.push('You do not know ' + (r.on === 'ground' ? 'the ground' : nm) + ' well enough to ask anything of it: it takes ' + nk + ', and you have ' + Math.floor(kn) + '. Look closely at some (U), or read in the Library.');
      if (r.on) { facts.push('It acts on the ' + (r.on === 'ground' ? 'ground under them' : r.on === 'stone' ? 'nearest loose rock' : r.on === 'tree' ? 'nearest standing tree, and sends it their way' : r.on + ' nearest them') + ', not on them. What follows is up to the world.'); var ek = MT.eff(c, id, E); if (r.on !== 'ground') facts.push('You know ' + nm + ' to ' + Math.floor(kn) + ': ' + Math.round(ek * 100) + '% of this goes where you mean it to.');
        if (r.mech === 'heat' || r.mech === 'cool') { var hm = MT.holdOf(c, id), mm = Math.max(hm, r.mass); if (hm > r.mass * 1.02) facts.push('The least of it you can hold is ' + fmtKg(hm) + ', so it spreads through that instead of ' + fmtKg(r.mass) + '. Knowing it better, or more precision, narrows it.'); if (r.mech === 'heat' && MT.MAT[id].ign && kn >= 3) { var lj = MT.MAT[id].c * (MT.MAT[id].ign - 290) + 0.06 * 2.6e6; facts.push(E * ek / mm >= lj ? 'Dry, that is enough to set it alight. The rest it will do itself.' : 'That will warm it, not light it: dry, it takes ' + fmtJ(lj * mm) + ' to light ' + fmtKg(mm) + '.'); } } }
      else facts.push('It is made of ' + nm + ', and it has to come from somewhere near you.');
    }
    // getting the energy to them
    var eff = m.self ? 1 : r.shape === 'touch' ? 1 : r.shape === 'wave' ? 0.6 / (1 + Math.pow(r.distance / 5, 2)) : 0.9 * Math.exp(-r.distance / 40);
    if (r.mech === 'launch' && !r.on && r.shape !== 'touch') { var kA = 0.6 * 0.47 * Math.PI * Math.pow(3 * Math.max(1e-6, r.mass) / (4 * Math.PI * 2600), 2 / 3) / Math.max(1e-6, r.mass), air = Math.exp(-2 * kA * r.distance); eff *= air; if (air < 0.97) facts.push('The air takes ' + Math.round((1 - air) * 100) + '% of it on the way: light things slow down fast.'); }
    if ((r.mech === 'heal' || r.mech === 'regen') && opened(c, 'Antimatter').ok) { eff *= 1.3; facts.push('You make your own filter: what you build comes out clean, and a third more of it holds.'); }
    var del = E * eff * sh.hit * sh.kept * gr.eff;
    if (!m.self && !r.on && r.mech !== 'pact') facts.push('Arrives with ' + fmtJ(del) + ' after ' + (r.shape === 'touch' ? 'touch' : Math.round(r.distance * 10) / 10 + ' m as a ' + r.shape) + '.');
    if (!r.on && sh.m != null && isFinite(sh.D)) {
      if (CONC[r.mech] && r.mass < sh.grip) facts.push('Precision: the least you can grip is ' + fmtKg(sh.grip) + ', so it spreads through that instead of ' + fmtKg(r.mass) + '.');
      if (sh.kept < 0.995) facts.push('Density: you can hold ' + fmtJ(sh.D) + ' a kilogram; the other ' + Math.round((1 - sh.kept) * 100) + '% leaks away.');
      if (sh.dT != null && sh.dT < r.dT * 0.995) facts.push('What they really feel: ' + sig(sh.dT) + ' °C ' + (r.mech === 'heat' ? 'hotter' : 'colder') + ', not ' + sig(r.dT) + '.');
    }
    if (root.ELY_FIELD && root.ELY_FIELD.is(r) && !m.self && r.who !== 'me' && r.at !== 'me' && placed(r) && isFinite(reach(c, school))) facts.push('At ' + sig(r.distance) + ' m your soul is stretched ' + (r.distance > reach(c, school) * 0.6 ? 'thin' : 'a little') + ': ' + Math.round(root.ELY_FIELD.there(r.distance, reach(c, school)) * 100) + '% of this is there. Your range is ' + Math.round(reach(c, school)) + ' m.');
    if (m.work) { facts = facts.filter(function (f) { return !/^Arrives with/.test(f); }).map(function (f) { return f.replace(/: it is ragged, and only \d+% of it holds together\./, '.'); }); if (r.mech === 'work') facts.push('A tenth of what your soul gives ends up in loose matter. The rest goes into the air and the ground, as it does for everybody.'); }
    if (sh.hit < 0.995) facts.push('Aim: at ' + sig(r.distance) + ' m you scatter by ' + scatter(c, r.distance).toFixed(1) + ' m, so ' + Math.round(sh.hit * 100) + '% lands on them. Closer, or more precision, lands more.');
    if (why.length) return { ok: false, why: why, facts: facts, recipe: r, E: E, budget: B, school: school };
    // pricing and power
    var ratio = r.mech === 'pact' ? r.soul / 10 : (isFinite(B) ? del / B : 1), cap = cxCap(c, school), pcap = isOwner(c) ? 99999 : PCAP[cap - 1];
    var raw = Math.round(6 + 54 * Math.sqrt(clamp(ratio, 0, 4)));
    var p = m.self && r.mech !== 'heal' && r.mech !== 'regen' ? 0 : Math.round(Math.min(raw, pcap) * sh.f);
    if (off) p = Math.round(p * OFFP);
    if (r.on || m.work) p = 0; // nothing touches them but what the world does
    var maxMp = sys() ? sys().stats(c).mp : 100;
    var mp = r.mech === 'pact' ? 0 : isFinite(B) ? Math.max(1, Math.round(maxMp * (0.04 + 0.45 * E / B))) : 0;
    var gain = 0; if (tn && TAKES[r.mech] === tn) { gain = Math.max(2, Math.round(mp * 0.8)); mp = 0; facts.push(m.lay ? 'It costs you nothing. What you take in comes back as mana while it lasts.' : 'It costs you nothing: it gives you ' + gain + ' mana, if there is room for it.'); if (m.lay) gain = 0; }
    if (raw > pcap && p) facts.push('Your ' + school + ' mastery holds the power at ' + pcap + '; more energy is wasted until you master it further.');
    var fx = [];
    switch (r.mech) {
      case 'heat': if (sh.dT >= 60) fx.push('burn'); break;
      case 'cool': fx.push(sh.dT >= 20 ? 'freeze' : 'slow'); break;
      case 'press': if (ratio >= .3) fx.push('stun'); break;
      case 'launch': if (r.mass >= 5 && ratio >= .3) fx.push('stun'); break;
      case 'current': fx.push('shock'); break;
      case 'light': if (r.power >= 1000) fx.push('blind'); break;
      case 'react': fx.push('corrode'); break;
      case 'toxin': fx.push('poison'); break;
      case 'disrupt': fx.push('stun'); break;
      case 'drain': fx.push('drain'); break; case 'still': fx.push('slow'); if (ratio >= .3) fx.push('stun'); break; case 'quiet': fx.push('weaken'); if (ratio >= .3) fx.push('stun'); break;
      case 'mana': fx.push('weaken'); if (ratio >= .3) fx.push('stun'); break;
      case 'ward': fx.push('shield'); break;
      case 'haste': fx.push('haste'); break;
      case 'regen': fx.push('regen'); break;
    }
    if (r.on || m.work) fx = [];
    if (c && c.species === 'Giant' && m.self && school === 'Kinetic' && mp > 1) { mp = Math.max(1, Math.ceil(mp / 2)); facts.push('A giant’s soul is always holding its body up, so enhancing that body costs it half the mana.'); }
    var W = rate(c, school), gather = r.mech === 'pact' || !isFinite(W) ? 0 : gatherS(c, school, E); // v24: it comes slowly at first and then all at once
    if (gather > 8) return { ok: false, why: ['Your soul converts ' + fmtW(W) + '; gathering ' + fmtJ(E) + ' would take ' + gather.toFixed(1) + ' s. Practice makes it faster.'], facts: facts, recipe: r, E: E, budget: B, school: school };
    facts.push('It starts slowly and comes faster and faster: ' + (gather < 0.3 ? 'a blink' : gather.toFixed(1) + ' s') + ' to gather, before practice.');
    var charge = gather >= 0.9 || (r.mech === 'pact' && r.soul >= 8) ? 1 : 0;
    if (charge) facts.push('While it gathers you are open: a hit can break it.');
    facts.push('Costs ' + (r.mech === 'pact' ? r.soul + '% of your life' : gain ? 'nothing, and gives ' + gain + ' mana' : mp + ' mana') + ' · power ' + (p || '—'));
    return { ok: true, why: [], facts: facts, recipe: tidy(r), E: E, delivered: del, budget: B, school: school,
      spell: { q: sh.q * Math.sqrt(gr.eff), dT: sh.dT == null ? undefined : sh.dT, castMs: Math.round(Math.max(120, gather * 1000)), p: p, mp: mp, gain: gain || undefined, fx: fx, self: m.self || (r.mech === 'mend' || r.mech === 'soul') && r.who === 'me' ? 1 : 0, heal: r.mech === 'heal' || r.mech === 'regen' || r.mech === 'mend' ? 1 : 0, ally: r.mech === 'mend' && r.who === 'them' ? 1 : undefined, charge: charge, phys: m.phys ? 1 : 0, mul: m.mul || 1, soul: r.mech === 'pact' ? r.soul / 100 : 0, school: school } };
  }
  /* bind a checked recipe into a spell the fight engine understands */
  function toSpell(name, text, res) {
    var s = Object.assign({ name: String(name || 'Unnamed').slice(0, 40), text: String(text || '').slice(0, 600), recipe: res.recipe, joules: res.E }, res.spell);
    return s;
  }

  /* the recipe in Lean's exact whole-number units, each quantity rounded up, and the statement to prove */
  var LEAN_UNITS = { mass: 1e21, dT: 1e3, speed: 1e6, force: 1e3, travel: 1e6, power: 1e3, duration: 1e6, share: 10, soul: 10, absorb: 1e3, distance: 1e3, dose: 1e3 };
  var LEAN_NAME = { duration: 'time', distance: 'dist' };
  function up(x, k) { if (!(x > 0)) return '0'; var v = x * k, r = Math.round(v); if (Math.abs(v - r) > 1e-9 * Math.max(1, v)) r = Math.ceil(v); return r < 9e15 ? String(r) : BigInt(r).toString(); }
  function leanForm(spell) {
    var r = spell && spell.recipe, at = spell && spell.at; if (!r || r.then || !at || !M[r.mech] || M[r.mech].dev) return null;
    var f = ['mech := .' + r.mech];
    M[r.mech].fields.concat(M[r.mech].self ? [] : ['distance']).forEach(function (k) { if (r[k] != null) f.push((LEAN_NAME[k] || k) + ' := ' + up(+r[k], LEAN_UNITS[k])); });
    var stmt = 'Laws { ' + f.join(', ') + ' } ' + Math.max(1, at.L | 0) + ' ' + Math.max(0, at.m | 0);
    var h = 2166136261; for (var i = 0; i < stmt.length; i++) { h ^= stmt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return { key: (h >>> 0).toString(36), statement: stmt };
  }

  root.ELY_PHYS = { opened: opened, turned: turned, may: may, canTake: canTake, TAKES: TAKES, TAKEN: TAKEN, OFF: OFF, hm: hm, MECH_WORDS: MECH_WORDS, scale: scale, C: C, MECH: M, FIELDS: F, SHAPES: SHAPES, budget: budget, reach: reach, placed: placed, pace: pace, rate: rate, gatherS: gatherS, ctl: ctl, density: density, grip: grip, scatter: scatter, onTarget: onTarget, shapeOf: shapeOf, grown: grown, hone: hone, fmtKg: fmtKg, defaults: defaults, parse: parse, examples: examples, check: check, toSpell: toSpell, lawsOfText: lawsOfText, fmtJ: fmtJ, leanForm: leanForm, budgetJ: budgetJ, isqrt: isqrt };
})(typeof window !== 'undefined' ? window : globalThis);
