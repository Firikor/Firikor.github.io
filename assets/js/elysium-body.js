/* Elysium: bodies and understanding (v11). Runs in the browser, in Node and on the server. ES5, no DOM. Load after elysium-phys.js.
   1. Every kind of body has parts, some of them vital. A blow at a part you can find does more there.
   2. Finding them is a skill: anatomy, learnt for each kind of body by studying the fallen, by books, by aiming.
   3. Making anything with your soul is easier if you understand it: six fields of study. Without study a cast is ragged.
   4. What each stat does to your body, in one place, so the world, the status sheet and the server agree. */
(function (root) {
  'use strict';
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var SYS = function () { return root.ELY_SYS; }, PHYS = function () { return root.ELY_PHYS; };
  function isOwner(c) { return !!c && String(c.alias || '').toLowerCase() === 'i de bez'; }
  function lg(v, base) { return Math.max(0, Math.log(Math.max(base, v || base) / base) / Math.LN2); } // doublings above a newcomer's

  /* parts: need = anatomy needed to aim there; size = how easy it is to hit; mult = harm there; kg = the organ's mass; fx = what a good hit does;
     at = where it is on the model, metres [side, up, forward]. The same ids are used across bodies so words like "heart" work on all of them. */
  var P = function (id, name, need, size, mult, kg, fx, at) { return { id: id, name: name, need: need, size: size, mult: mult, kg: kg, fx: fx, at: at }; };
  var PARTS = {
    humanoid: [P('head', 'head', 0, 0.42, 1.7, 4.5, 'stun', [0, 1.62, 0.05]), P('legs', 'knee', 0, 0.7, 1.05, 3, 'slow', [0.1, 0.45, 0.06]), P('belly', 'liver', 8, 0.5, 1.5, 1.5, 'weaken', [0.08, 1.05, 0.12]), P('eyes', 'eyes', 15, 0.2, 1.6, 0.015, 'blind', [0.04, 1.65, 0.13]), P('heart', 'heart', 25, 0.3, 2.6, 0.3, 'weaken', [-0.05, 1.27, 0.12]), P('spine', 'spine', 35, 0.24, 2.4, 0.06, 'stun', [0, 1.2, -0.12]), P('ears', 'ears', 10, 0.26, 1.3, 0.02, 'deaf', [0.075, 1.64, 0.02]), P('brain', 'brain', 40, 0.17, 3.4, 1.4, 'daze', [0, 1.68, 0.04])],
    wolves: [P('head', 'skull', 0, 0.42, 1.6, 4, 'stun', [0, 1.4, 1.1]), P('legs', 'foreleg', 0, 0.65, 1.05, 3, 'slow', [0.32, 0.6, 0.65]), P('belly', 'soft belly', 8, 0.42, 1.7, 3, 'weaken', [0, 0.72, 0]), P('eyes', 'eyes', 15, 0.2, 1.6, 0.015, 'blind', [0.14, 1.45, 1.35]), P('heart', 'heart', 25, 0.3, 2.6, 1.6, 'weaken', [0.35, 1.0, 0.5]), P('spine', 'spine', 35, 0.26, 2.4, 0.25, 'stun', [0, 1.45, -0.2]), P('ears', 'ears', 10, 0.26, 1.3, 0.02, 'deaf', [0.18, 1.7, 0.95]), P('brain', 'brain', 40, 0.17, 3.4, 0.12, 'daze', [0, 1.55, 1.05])],
    raptors: [P('head', 'skull', 0, 0.35, 1.7, 2.5, 'stun', [0, 2.15, 1.0]), P('legs', 'shin', 0, 0.65, 1.1, 4, 'slow', [0.25, 0.6, 0.05]), P('belly', 'throat', 8, 0.35, 1.9, 0.8, 'weaken', [0, 1.75, 0.75]), P('eyes', 'eyes', 15, 0.2, 1.6, 0.02, 'blind', [0.14, 2.23, 1.1]), P('heart', 'heart', 25, 0.3, 2.6, 0.9, 'weaken', [0.28, 1.2, 0.35]), P('spine', 'tail root', 35, 0.3, 2.2, 0.4, 'stun', [0, 1.35, -0.7]), P('ears', 'ears', 10, 0.26, 1.3, 0.02, 'deaf', [0.16, 2.2, 0.85]), P('brain', 'brain', 40, 0.17, 3.4, 0.05, 'daze', [0, 2.25, 0.9])],
    ents: [P('head', 'face', 0, 0.5, 1.4, 60, 'stun', [0, 3.0, 0.55]), P('legs', 'root-knee', 0, 0.65, 1.1, 90, 'slow', [0.35, 0.8, 0.3]), P('belly', 'sap vein', 10, 0.35, 1.8, 6, 'weaken', [0.25, 2.0, 0.55]), P('eyes', 'eye knots', 15, 0.2, 1.5, 0.3, 'blind', [0.2, 3.0, 0.5]), P('heart', 'heartwood', 30, 0.26, 2.8, 25, 'weaken', [0, 2.4, 0.5]), P('spine', 'crown stem', 35, 0.26, 2.2, 12, 'stun', [0, 3.9, 0])],
    vines: [P('head', 'bulb', 0, 0.55, 1.4, 12, 'weaken', [0, 0.6, 0.2]), P('legs', 'runner', 0, 0.6, 1.1, 2, 'slow', [0.4, 0.3, 0.3]), P('eyes', 'light spot', 12, 0.25, 1.7, 0.05, 'blind', [0, 0.75, 0.6]), P('heart', 'growing heart', 25, 0.3, 2.8, 0.5, 'weaken', [0, 0.45, 0]), P('spine', 'taproot', 35, 0.28, 2.3, 3, 'stun', [0, 0.1, 0])],
    serpents: [P('head', 'skull', 0, 0.38, 1.7, 2, 'stun', [0, 0.5, 0.5]), P('belly', 'venom gland', 10, 0.3, 1.8, 0.1, 'weaken', [0.16, 0.45, 0.25]), P('eyes', 'eyes', 15, 0.2, 1.6, 0.01, 'blind', [0.16, 0.55, 0.65]), P('heart', 'heart', 25, 0.28, 2.6, 0.4, 'weaken', [0, 0.35, -1.3]), P('spine', 'spine', 20, 0.4, 2.0, 0.8, 'slow', [0, 0.6, -2.4]), P('brain', 'brain', 40, 0.15, 3.2, 0.01, 'daze', [0, 0.58, 0.4])],
    wyverns: [P('head', 'skull', 0, 0.35, 1.6, 9, 'stun', [0, 1.05, 1.65]), P('legs', 'wing joint', 0, 0.45, 1.3, 6, 'slow', [0.5, 0.3, 0.2]), P('belly', 'fire sac', 12, 0.35, 1.9, 4, 'weaken', [0, -0.1, 0.7]), P('eyes', 'eyes', 15, 0.18, 1.6, 0.03, 'blind', [0.16, 1.15, 1.9]), P('heart', 'heart', 25, 0.28, 2.6, 4, 'weaken', [0, 0, 0.3]), P('spine', 'spine', 35, 0.28, 2.3, 1.2, 'stun', [0, 0.45, -0.5]), P('ears', 'ears', 10, 0.26, 1.3, 0.02, 'deaf', [0.17, 1.1, 1.5]), P('brain', 'brain', 40, 0.17, 3.4, 0.2, 'daze', [0, 1.2, 1.55])],
    swarms: [P('head', 'thickest part', 0, 0.6, 1.2, 0.4, 'slow', [0, 1.2, 0]), P('heart', 'queen', 20, 0.18, 3.2, 0.01, 'weaken', [0.1, 1.3, 0.1])]
  };
  PARTS.malformed = PARTS.wolves;
  var FAMS = { humanoid: 'People', wolves: 'Wolves', raptors: 'Raptors', ents: 'Ents', vines: 'Vines', serpents: 'Serpents', wyverns: 'Wyverns', swarms: 'Swarms' };
  /* words in a weave that name an organ; and the anatomy needed to know where such a thing lies at all */
  var ORGANS = [['brain', /\bbrain|cortex|\bmind\b|cerebell/], ['ears', /\bears?\b|ear-?drum|hearing|cochlea/], ['heart', /\bheart|heartwood|aorta/], ['spine', /\bspine|spinal|backbone|taproot/], ['eyes', /\beyes?\b|retina|\bsight\b|blind it|optic/], ['head', /\bskull|\bhead\b/], ['belly', /\bliver|\bbelly|\bgut|\bthroat|\bgland|\blungs?\b|kidney/], ['legs', /\blegs?\b|\bknees?\b|\bankles?\b|\btendon|\bwings?\b/]];
  var ORGAN_NEED = { head: 0, legs: 0, belly: 8, ears: 10, brain: 40, eyes: 15, heart: 25, spine: 35 };
  function famOf(foe) { var f = (foe && foe.fam) || 'humanoid'; return PARTS[f] ? f : f === 'beasts' ? 'wolves' : 'humanoid'; }
  function parts(foe) { return PARTS[typeof foe === 'string' ? (PARTS[foe] ? foe : 'humanoid') : famOf(foe)]; }
  function part(foe, id) { return parts(foe).filter(function (p) { return p.id === id; })[0] || null; }

  /* ───── study ───── */
  var FIELDS = {
    force: { name: 'Force', what: 'throwing, pressing, bracing, moving yourself', mechs: ['work', 'push', 'launch', 'press', 'haste', 'ward', 'still', 'l_force'] },
    heat: { name: 'Heat', what: 'heating, and for deviant souls cooling', mechs: ['fire', 'heat', 'cool', 'l_warm', 'l_chill'] },
    light: { name: 'Light and current', what: 'light, beams, electricity', mechs: ['ray', 'volt', 'light', 'current', 'quiet', 'l_glow', 'l_volt', 'l_dark'] },
    matter: { name: 'Matter', what: 'reactions, toxins, annihilation', mechs: ['purge', 'brew', 'react', 'toxin', 'annihilate', 'l_sour', 'l_venom', 'l_void'] },
    life: { name: 'Life', what: 'rebuilding flesh', mechs: ['mend', 'heal', 'regen'] },
    soul: { name: 'Souls', what: 'mana, and the souls that hold it', mechs: ['soul', 'disrupt', 'drain', 'pact', 'mana', 'l_mana', 'l_draw'] }
  };
  var FIELD_OF = {}; Object.keys(FIELDS).forEach(function (f) { FIELDS[f].mechs.forEach(function (m) { FIELD_OF[m] = f; }); });
  var BASE = { l_force: 4, l_warm: 10, l_volt: 14, l_glow: 10, l_chill: 16, l_dark: 44, l_sour: 18, l_venom: 26, l_void: 70, haste: 4, work: 3, fire: 6, push: 4, ray: 6, volt: 10, brew: 14, soul: 20, mend: 16, launch: 6, press: 8, heat: 8, light: 8, ward: 10, cool: 14, current: 14, react: 16, heal: 18, regen: 22, toxin: 26, disrupt: 28, drain: 32, mana: 22, l_mana: 24, l_draw: 2, purge: 14, still: 8, quiet: 10, annihilate: 70, pact: 0 };
  var MAX = 100, BOOK_CAP = 25, SLACK = 32; // SLACK: how far past your understanding a cast can still be forced
  function rec(c) { var s = (c && c.kit && c.kit.study) || {}; return { f: s.f || {}, b: s.b || {}, corpse: s.corpse || {}, s: s.s || {}, bookAt: s.bookAt || 0 }; }
  function field(c, f) { return isOwner(c) ? MAX : clamp(+rec(c).f[f] || 0, 0, MAX); }
  function anatomy(c, fam) { // what you know of people carries over a little to anything with bones
    if (isOwner(c)) return MAX;
    var b = rec(c).b, own = +b[fam] || 0, carry = /^(wolves|raptors|serpents|wyverns|malformed)$/.test(fam) ? 0.4 * (+b.humanoid || 0) : 0;
    return clamp(Math.max(own, carry), 0, MAX);
  }
  function bestAnatomy(c) { return Object.keys(FAMS).reduce(function (m, f) { return Math.max(m, anatomy(c, f)); }, 0); }
  function store(c) { c.kit = c.kit || {}; var s = c.kit.study = c.kit.study || {}; s.f = s.f || {}; s.b = s.b || {}; s.corpse = s.corpse || {}; s.s = s.s || {}; s.m = s.m || {}; return s; }
  function learn(c, kind, id, amount, cap) { // each step is harder than the last
    if (isOwner(c)) return 0; if (kind === 'f' && root.ELY_INSIGHT) { var top = root.ELY_INSIGHT.cap(c, id); cap = cap == null ? top : Math.min(cap, top); } // v32: practice alone only goes so far; past that you have to know why
    var t = store(c)[kind], x = +t[id] || 0; if (cap != null && x >= cap) return 0;
    t[id] = Math.round(Math.min(cap != null ? cap : MAX, x + amount / (1 + x / 25)) * 100) / 100; return Math.round((t[id] - x) * 100) / 100;
  }
  /* how hard a cast is, and what your understanding makes of it */
  function difficulty(r, E) {
    var d = BASE[r.mech] == null ? 10 : BASE[r.mech]; if (r.mech === 'pact') return 0;
    if (E > 2000) d += 6 * Math.log(E / 2000) / Math.LN10;
    if (r.shape === 'bolt' && r.distance > 3) d += 0.8 * (r.distance - 3); if (r.shape === 'wave') d += 5;
    if (r.organ) d += 10; return d;
  }
  function grasp(c, r, E) { // eff: the share of the cast that holds together; ok: whether you can force it at all
    var D = difficulty(r, E), f = FIELD_OF[r.mech] || 'force', S = field(c, f), P0 = PHYS(); if (P0 && P0.turned && P0.turned(c) && P0.TAKES[r.mech] === P0.turned(c)) D = Math.max(4, D - 34); // to them it is as natural as breathing in
    if (isOwner(c)) return { D: D, S: S, f: f, eff: 1, ok: true };
    return { D: D, S: S, f: f, eff: D <= S ? 1 : clamp(0.55 + 0.45 * S / Math.max(1, D), 0.55, 1), ok: D <= S + SLACK, need: Math.ceil(D - SLACK) };
  }
  function organIn(text) { var t = String(text || '').toLowerCase(); for (var i = 0; i < ORGANS.length; i++) if (ORGANS[i][1].test(t)) return ORGANS[i][0]; return null; }

  /* ───── aiming: the chance that a blow lands on the part it is meant for, and what that does ─────
     aimId null: you swing at the body, and now and then something soft is in the way. */
  /* the hand and the eye: aiming is itself trained. Every blow teaches a little, aimed blows more. Small things need a surer hand before you can even try. */
  function aimSkill(c) { return isOwner(c) ? MAX : clamp(+rec(c).s.aim || 0, 0, MAX); }
  function aimNeed(p) { return Math.max(3, Math.round((0.6 - p.size) * 50)); }
  function canAim(c, foe, p) { return anatomy(c, famOf(foe)) >= p.need && aimSkill(c) >= aimNeed(p); }
  function aim(c, foe, aimId, s) {
    var fam = famOf(foe), A = anatomy(c, fam), st = SYS() ? SYS().stats(c) : { agi: 13, int: 13 }, spell = !!(s && s.recipe), organ = spell && s.recipe.organ;
    var p = aimId ? part(foe, organ || aimId) : organ ? part(foe, organ) : null;
    if (!p || A < p.need || (!organ && aimSkill(c) < aimNeed(p))) return { part: null, chance: clamp(0.06 + lg(st.agi, 13) * 0.03, 0.06, 0.2), mult: 1.5, miss: 1, unknown: !!p };
    var sk = (A - p.need) / 90 + aimSkill(c) / 110 + 0.07 * lg(spell ? st.int : st.agi, 13), ch = p.size * (0.7 + sk);
    if (spell && PHYS() && PHYS().grip) { var g = PHYS().grip(c); if (organ && g > p.kg) ch *= Math.max(0.15, Math.sqrt(p.kg / g)); } // a grip wider than the organ spills round it
    return { part: p, chance: clamp(ch, 0.04, 0.92), mult: p.mult, miss: 0.9 };
  }
  function avg(c, foe, aimId, s) { var a = aim(c, foe, aimId, s); return a.chance * a.mult + (1 - a.chance) * a.miss; }

  /* ───── what your stats do ───── */
  function traits(c) {
    var s = SYS().stats(c), m = lg(s.str, 13), r = lg(s.agi, 13), v = lg(s.hp, 100), k = lg(s.mp, 40), t = lg(s.int, 13);
    return {
      knock: 1 + 0.2 * m, stagger: 0.15 / (1 + 0.45 * m), jump: Math.sqrt(Math.max(1, s.str) / 13), guard: Math.min(0.2, 0.05 * m),
      pace: 1 + Math.min(0.35, 0.07 * r), roll: 1 + Math.min(0.3, 0.07 * r), rollCost: 1 / (1 + 0.15 * r),
      breath: 1 / (1 + 0.28 * v), wound: 1 / (1 + 0.5 * v), mend: 1 + 0.25 * v,
      gather: 1 + 0.15 * k, window: 110 + 28 * t, fine: 1 + 0.22 * t, agi: s.agi
    };
  }
  /* how much slower a foe's wind-up looks to you: your Reflex against theirs */
  function foresight(c, foeAgi) { return clamp(1 + 0.28 * Math.log(Math.max(1, SYS().stats(c).agi) / Math.max(1, foeAgi || 13)) / Math.LN2, 0.8, 1.6); }
  function explain(c) {
    var t = traits(c), pc = function (x) { x = Math.round((x - 1) * 100); return (x >= 0 ? '+' : '−') + Math.abs(x) + '%'; };
    return {
      might: 'physical blows; ' + pc(t.knock) + ' push behind a hit, staggers a foe with ' + Math.round(t.stagger * 100) + '% of its health in one blow, ' + pc(t.jump) + ' leap',
      reflex: pc(t.pace) + ' pace, ' + pc(t.roll) + ' longer rolls for ' + pc(t.rollCost) + ' breath; quicker blows; you see slower foes’ wind-ups for longer; surer aim',
      vitality: 'health; running costs ' + pc(t.breath) + ' breath, wounds take you ' + pc(t.wound) + ' as often and close ' + pc(t.mend) + ' faster',
      capacity: 'mana; your soul gathers a cast ' + pc(t.gather) + ' faster',
      range: 'how far your soul stretches: ' + Math.round(8 + 2 * ((c && c.level) || 1) + (SYS() && SYS().flesh ? SYS().flesh(c, 'range') : 0)) + ' m. All of a cast arrives close by, half of it at the edge. Casting far out is what trains it',
      control: 'spell strength; the clean moment of a cast lasts ' + Math.round(t.window) + ' ms, your grip is ' + pc(t.fine) + ' finer and straighter; surer aim with spells',
      dexterity: 'how many frames you can shape in a move of your own (' + (root.ELY_MOVES ? root.ELY_MOVES.framesOf(c) : 4) + ')',
      endurance: 'breath: how long you can run, roll, guard and throw your own moves'
    };
  }

  /* ───── actions ───── */
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {};
  COOL.study = 1.5;
  EXT.study = function (c, k, a, ctx, tl) {
    var s = store(c), id = String(a.id || '');
    if (tl.owner) tl.fail('You made them. There is nothing to study.');
    if (a.what === 'corpse') {
      if (!FAMS[id]) tl.fail('There is nothing to learn from that.');
      if (!(s.corpse[id] > 0)) tl.fail('You have learnt what this one can teach.');
      s.corpse[id]--; var g = learn(c, 'b', id, 8); return { what: 'corpse', id: id, gain: g, now: s.b[id], known: PARTS[id].filter(function (p) { return p.need <= s.b[id] && p.need > s.b[id] - g; }).map(function (p) { return p.name; }) };
    }
    var MT = root.ELY_MATTER;
    if (a.what === 'matter') { // look closely at something that is really there; the next look has to be somewhere else
      if (!MT || !MT.MAT[id]) tl.fail('There is nothing to learn from that.'); var x = +a.x, z = +a.z; if (!isFinite(x + z) || Math.abs(x) > 850 || Math.abs(z) > 850) tl.fail('There is nothing there.');
      var last = (s.mAt = s.mAt || {})[id]; if (last && Math.hypot(last[0] - x, last[1] - z) < 5) tl.fail('You have seen what this one has to show. Find some more of it, a little way off.');
      var wd = MT.World(), there = id === 'stone' && wd.rocksNear(x, z, 4).length || MT.soilAt(x, z) === id || wd.nearest(id, x, z, 3); if (!there && !((k.camp || {}).x != null && id === 'wood') && !(id === 'wood' && root.ELY_GEO.zoneAt(x, z) !== 'city')) tl.fail('It is not there any more.');
      s.mAt[id] = [Math.round(x), Math.round(z)]; var g3 = learn(c, 'm', id, 4, 40); return { what: 'matter', id: id, gain: g3, now: s.m[id] || 0 };
    }
    if (a.what === 'book') {
      var kind = FIELDS[id] ? 'f' : MT && MT.MAT[id] ? 'm' : id === 'humanoid' ? 'b' : null; if (!kind) tl.fail('The Library has no such book.');
      if (s.bookAt > tl.now) tl.fail('Let it settle first: ' + Math.ceil((s.bookAt - tl.now) / 1000) + ' s.');
      if ((+s[kind][id] || 0) >= BOOK_CAP) tl.fail('You have read all the Library has on this. The rest is practice.');
      s.bookAt = tl.now + 40e3; var g2 = learn(c, kind, id, 5, BOOK_CAP); return { what: 'book', id: id, gain: g2, now: s[kind][id] };
    }
    tl.fail('Study what?');
  };
  /* the first step (v13): chosen once, on the God of Games' board. Each begins you a little further along one road. */
  var PATHS = { fist: 1, word: 1, road: 1, hand: 1 }; COOL.saga = 1;
  EXT.saga = function (c, k, a, ctx, tl) {
    if (a.again) { // v40: Normal and Hell are for later, from the Guild's board. Losing costs nothing, so nothing here can hurt a character; winning puts the better spell in the place of the one you had
      var BE = root.ELY_BEASTS, R0 = { easy: 1, normal: 2, hell: 3 }, q = a.clear || {}; if (tl.owner) tl.fail('It is your board.'); if (!(root.ELY_STORY.done(k) || !k.story && k.path)) tl.fail('Finish what is in front of you first.');
      if (a.begin) { if (!/^(normal|hell)$/.test(a.begin)) tl.fail('There is no such board.'); k.board = { d: a.begin, at: tl.now, again: 1 }; return { begun: a.begin }; }
      var bd = k.board; if (!bd || !bd.again || bd.d !== q.d || tl.now - bd.at < 165e3) tl.fail('That was not three minutes.'); delete k.board; var downs = Math.max(0, q.downs | 0); if (downs >= (bd.d === 'hell' ? 1 : 3)) tl.fail('You fell.');
      if (k.clear && (R0[k.clear.d] || 0) >= R0[bd.d]) return { again: 1 }; k.clear = { d: bd.d, saved: q.saved ? 1 : 0, downs: downs }; (k.forged || []).forEach(function (s) { if (s && s.gift && !s.demon) s.gift = -1; }); /* settle() makes it afresh, in the same slot */ return { again: 1, up: BE.GIFTS[bd.d].name };
    }
    if (a.begin && /^(easy|normal|hell)$/.test(a.begin)) { if (!k.path) { k.board = { d: a.begin, at: tl.now }; k.tl = { d: a.begin, n: 0 }; } return { begun: a.begin }; }
    if (a.died) { if (!k.tl) k.tl = { d: 'normal', n: 0 }; k.tl.n = Math.min(9, (k.tl.n || 0) + 1); return { lives: root.ELY_STORY.lives(c) }; } // v28: easy never runs out, normal has three, hell has one
    if (a.skip) { if (tl.owner) tl.fail('It is your board.'); if (!k.path) k.path = 'fist'; delete k.board; k.story = Object.assign({ f: {}, paid: {} }, k.story, { s: root.ELY_STORY.STEPS.length, skipped: 1, fresh: 0 }); return { skipped: 1, tech: root.ELY_STORY.basics(k, c) }; } // v27: what the board gives you depends on having been on it for as long as it lasts
    var p = String(a.path || ''); if (tl.owner) tl.fail('It is your board.'); if (!PATHS[p]) tl.fail('There is no such step.'); if (k.path) tl.fail('You have already taken your first step.');
    k.path = p; if (a.clear && k.board && k.board.d === a.clear.d && tl.now - k.board.at > 165e3) k.clear = { d: a.clear.d, saved: a.clear.saved ? 1 : 0, downs: Math.max(0, a.clear.downs | 0) }; delete k.board; k.mats = k.mats || {}; k.mats.firesteel = (k.mats.firesteel || 0) + 1; store(c);
    if (p === 'fist') learn(c, 's', 'aim', 3); if (p === 'word') Object.keys(FIELDS).forEach(function (f) { learn(c, 'f', f, 4, BOOK_CAP); });
    if (p === 'road') { k.mats.bread = (k.mats.bread || 0) + 3; k.mats.wood = (k.mats.wood || 0) + 4; } if (p === 'hand') { learn(c, 'b', 'humanoid', 10, BOOK_CAP); learn(c, 'f', 'life', 8, BOOK_CAP); }
    return { path: p };
  };
  /* practice: every kept spell cast teaches its field; aimed blows teach the body they land on; a kill leaves something to study */
  function practise(c, used, foe, aimed, won) {
    if (isOwner(c)) return; store(c); var blows = 0; Object.keys(used || {}).forEach(function (id) { if (!/^t:(block|dodge|sense|brace|mana-shield)/.test(id)) blows += used[id]; });
    learn(c, 's', 'aim', Math.min(20, blows) * 0.25 + Math.min(20, aimed || 0) * 0.45); var f = (c.kit && c.kit.forged) || [];
    Object.keys(used || {}).forEach(function (id) { var m = /^f:(\d+)$/.exec(id), s = m && f[+m[1]]; if (s && s.recipe && FIELD_OF[s.recipe.mech]) learn(c, 'f', FIELD_OF[s.recipe.mech], Math.min(12, used[id]) * 0.8); });
    if (!foe) return; var fam = famOf(foe); if (aimed > 0) learn(c, 'b', fam, Math.min(12, aimed) * 0.35);
    if (won && fam !== 'humanoid') { var s2 = store(c); s2.corpse[fam] = Math.min(3, (s2.corpse[fam] || 0) + 1); }
  }
  root.ELY_BODY = { PARTS: PARTS, FAMS: FAMS, FIELDS: FIELDS, FIELD_OF: FIELD_OF, ORGAN_NEED: ORGAN_NEED, BOOK_CAP: BOOK_CAP, famOf: famOf, parts: parts, part: part, field: field, anatomy: anatomy, bestAnatomy: bestAnatomy, learn: learn,
    difficulty: difficulty, grasp: grasp, organIn: organIn, aim: aim, avg: avg, aimSkill: aimSkill, aimNeed: aimNeed, canAim: canAim, traits: traits, foresight: foresight, explain: explain, practise: practise, rec: rec };
})(typeof window !== 'undefined' ? window : globalThis);
