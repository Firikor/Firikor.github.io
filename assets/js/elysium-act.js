/* Elysium actions: every change to a character goes through here.
   Online, this file runs on the server (Supabase Edge Function `elysium-act`) and the browser only shows the result,
   so progress cannot be edited in the browser. Offline, the browser runs the same file for its own local realm. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA, SYS = root.ELY_SYS, PHYS = root.ELY_PHYS;
  var ITEMS = function () { return root.ELY_ITEMS; }; // arms and the smithy (elysium-items.js), looked up when used
  var TECH = function () { var t = root.ELY_TECH; if (!t) fail('The techniques have not loaded.'); return t; }; // elysium-tech.js
  var SCH = D.schools;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var isOwner = SYS.isOwner;
  var OWNER_STATS = { hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999 };
  /* what a god does is the same physics as everybody's, with no end to the mana (the database keeps the names; what they are is here) */
  var OWNER_WORKS = {
    manifest: { text: 'Energy is mass: E = m·c². You pour mana in until it weighs something: forty tonnes of iron, in the air over them. Then you let it go.', recipe: { mech: 'work', m: 'iron', kg: 4e4, v: 200, from: 'sky', ah: 0.6, fan: 0, d: 0.5, sz: 1, distance: 14 } },
    blackhole: { text: 'A small moon’s worth of mass in your knuckles, squeezed until it is a nanometre across and light cannot leave it. Everything near falls into the punch and is crushed. Then you take the mass away, and what was crushed springs back out, white hot.', recipe: { mech: 'push', N: 2e10, dur: 1.2, sz: 7, rad: -1, brace: 1, ah: 0.6, distance: 6, then: [{ mech: 'push', N: 2e10, dur: 0.15, sz: 5, rad: 1, brace: 1, ah: 0.6, wait: 1.2, distance: 6 }, { mech: 'ray', W: 6e10, wd: 3, dur: 0.15, wait: 1.2, ah: 0.7, distance: 6 }] } },
    'delete': { text: 'A gram of antimatter, set against a gram of them. Both stop being matter: E = 2·m·c², and all of it leaves as light.', recipe: { mech: 'annihilate', mass: 1e-3, distance: 14 } },
    steal: { text: 'You take hold of their soul, pull it off the body it drives, and draw the mana out of it into yours. What they were casting has nothing left to run on, and the body falls down.', recipe: { mech: 'soul', who: 'them', flow: -5e8, tie: -1, shake: 0.6, dur: 2.5, distance: 14 } }
  }, ownWorks = {};
  function ownerWork(c, s, i) { // one of them, as a spell
    var w = OWNER_WORKS[s.kind], q = ownWorks[s.kind]; if (!w) return null; if (!q) { var ck = PHYS.check(c, JSON.parse(JSON.stringify(w.recipe)), w.text); if (!ck.ok) return null; q = ownWorks[s.kind] = PHYS.toSpell(s.name, w.text, ck); } return Object.assign({}, q, { id: 'god' + i, name: s.name, p: s.power, mp: 0, soul: 0, castMs: 120, sovereign: true, lv: 999 });
  }
  var OWNER_SKILLS = [
    { name: 'Manifest into Reality', power: 99999, cost: 0, kind: 'manifest', sovereign: true },
    { name: 'Black Hole Punch', power: 250000, cost: 0, kind: 'blackhole', sovereign: true },
    { name: 'Deletion Protocol', power: 999999999, cost: 0, kind: 'delete', sovereign: true },
    { name: 'Power Steal', power: 50000, cost: 0, kind: 'steal', sovereign: true }
  ];
  var PRE = ['Echoing', 'Gilded', 'Hollow', 'Woven', 'Silent', 'Feral', 'Astral', 'Mirrored', 'Ashen', 'Gleaming', 'Wandering', 'Fractured'];
  var NOUN = ['Comet', 'Requiem', 'Lantern', 'Oath', 'Tempest', 'Sigil', 'Choir', 'Labyrinth', 'Ember', 'Mirror', 'Crown', 'Tide'];
  var ALIAS_RE = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$/;

  /* seconds you must wait between actions of a kind (the browser's own waits are a little longer) */
  var DRAGON_GAP = 20; // levels: Azarius lets people fight whom they please, until it is no longer a fight
  var COOL = { train: 5, lift: 4, storm: 3, forge: 3, smith: 1.5, judge: 2, engage: 1.5, scout: 2, discover: 0.8, learn: 2, did: 0.5 };
  var COOL_EXT = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; // cooldowns (s) for extension actions, set by their files
  var SCOUT_MS = 15 * 60e3, ENC_MS = 10 * 60e3;
  var GEO = function () { var g = root.ELY_GEO; if (!g) fail('The world has not loaded.'); return g; };
  var LOSS_REST = 30;

  function fail(msg) { var e = new Error(msg); e.game = true; throw e; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function schoolSkills(school, unique, alias) {
    var sc = SCH[school]; if (!sc) return [];
    var out = sc.skills.map(function (k) { return { name: k[0], power: k[1], cost: k[2], kind: 'basic', school: school }; });
    if (unique) { var h = hash(alias.toLowerCase());
      out.push({ name: PRE[h % PRE.length] + ' ' + NOUN[(h >>> 8) % NOUN.length], power: 40 + (h >>> 16) % 20, cost: school === 'Demon' ? 0 : 12, kind: 'unique', school: school }); }
    return out;
  }
  function validPick(species, origin) { var o = D.origins[origin]; return !!(o && o.species.indexOf(species) >= 0); }
  /* v28: nobody chooses their magic. It falls the way it falls for their species (D.species[…].lean) */
  function born(species) { var sp = D.species[species] || D.species.Human, L = sp.lean || {}, ks = Object.keys(L).filter(function (k) { return SCH[k] && k !== 'Demon' && k !== 'Divine' && !(D.later || {})[k]; }), all = ks.reduce(function (n, k) { return n + L[k]; }, 0), r = Math.random() * all; for (var i = 0; i < ks.length; i++) { r -= L[ks[i]]; if (r < 0) return ks[i]; } return ks[0]; }
  function newCharacter(alias, pick) {
    var sp = D.species[pick.species] || D.species.Human, h = hash(alias.toLowerCase()), j = function (n, r) { return n + ((h >>> r) % 7) - 3; };
    var c = { alias: alias, affinity: pick.school, species: pick.species, origin: pick.origin, school2: null,
      xp: 0, gold: 20, manicules: 20, prana: 0, wins: 0, losses: 0, masteries: {},
      skills: [], // v5: no starting spells; techniques live in kit.tech
      stats: { hp: j(sp.s.hp, 2), mp: j(sp.s.mp, 5), str: j(sp.s.str, 9), int: j(sp.s.int, 13), agi: j(sp.s.agi, 17) }, level: 1 };
    var k = SYS.kit(c); k.b = 41; k.look = cleanLook(pick.look, c, true);
    k.tech = { punch: { lv: 1, xp: 0 } }; // the only thing anyone starts with
    return c;
  }
  /* the same limits the database trigger enforces */
  function guard(c) {
    if (isOwner(c)) { c.level = SYS.GOD_LEVEL; c.species = 'God'; c.affinity = 'Divine'; c.stats = Object.assign({}, OWNER_STATS); c.skills = OWNER_SKILLS.slice(); SYS.kit(c); return c; }
    c.level = SYS.levelFor(c.xp);
    c.skills = []; // v5: retired (the column stays an empty list)
    var kt = SYS.kit(c); kt.tech = kt.tech || {}; if (!kt.tech.punch) kt.tech.punch = { lv: 1, xp: 0 };
    var cap = { hp: 400, mp: 200, str: 60, int: 60, agi: 60 };
    for (var k in cap) c.stats[k] = Math.min(cap[k], c.stats[k] || 0);
    c.masteries = c.masteries || {}; for (var m in c.masteries) c.masteries[m] = Math.min(10000, c.masteries[m] | 0);
    c.prana = Math.min(999, c.prana | 0);
    SYS.kit(c);
    return c;
  }

  /* ───── what a player may choose freely: looks, habits, companion ───── */
  var LOOK_KEYS = ['skin', 'hair', 'hairCol', 'eyes', 'eyeCol', 'outfit', 'outCol', 'trim', 'mark', 'acc', 'hab'];
  var LOOK_OF = { beard: 'beard', mouth: 'mouth', legs: 'legs', feet: 'feet', hands: 'hands', back: 'back' }, LOOK_COL = ['legCol', 'footCol', 'handCol', 'backCol', 'accCol', 'markCol']; // v33: a piece from the list, or a colour, or the figures of a body
  function cleanLook(look, c, fresh) {
    if (!look || typeof look !== 'object') return null;
    var o = {}, k = c.kit || {};
    LOOK_KEYS.forEach(function (key) { var v = look[key]; if (typeof v === 'string' && v.length <= 24 && /^[#\w -]+$/.test(v)) o[key] = v; });
    Object.keys(LOOK_OF).forEach(function (key) { if (D.look[LOOK_OF[key]].indexOf(look[key]) >= 0) o[key] = look[key]; }); LOOK_COL.forEach(function (key) { if (typeof look[key] === 'string' && /^#[0-9a-f]{6}$/i.test(look[key])) o[key] = look[key]; });
    if (typeof look.body === 'string' && /^[0-8]{12}$/.test(look.body)) o.body = look.body; if (typeof look.face === 'string' && /^[0-8]{10}$/.test(look.face)) o.face = look.face;
    var oc = D.look.outfit.filter(function (x) { return x.id === o.outfit; })[0];
    if (o.outfit && !oc) delete o.outfit;
    if (oc && oc.cost && (fresh || (k.wardrobe || []).indexOf(oc.id) < 0)) fail('Craft the ' + oc.name + ' first.');
    return o;
  }
  var CONDS = {}, ACTS = {}; D.conditions.forEach(function (x) { CONDS[x.id] = 1; }); D.actions.forEach(function (x) { ACTS[x.id] = 1; });
  function cleanHabits(list) {
    if (!Array.isArray(list)) fail('Habits must be a list.');
    return list.slice(0, 12).map(function (h) {
      if (!h || !CONDS[h.c] || !ACTS[h.a]) fail('Unknown habit.');
      var o = { on: h.on !== false, c: h.c, a: h.a };
      if (typeof h.v === 'number' && isFinite(h.v)) o.v = clamp(h.v, 0, 100); else if (typeof h.v === 'string' && h.v.length <= 24) o.v = h.v;
      if (typeof h.s === 'number' && isFinite(h.s)) o.s = h.s | 0; else if (typeof h.s === 'string' && h.s.length <= 80) o.s = h.s;
      return o;
    });
  }

  /* ───── cooldowns, kept on the character where the browser cannot reset them ───── */
  function cool(c, kind, now, extra) {
    var k = SYS.kit(c), cd = k.cd = k.cd || {}, until = cd[kind] || 0;
    if (now < until) fail('Not yet: ' + Math.ceil((until - now) / 1000) + 's.');
    cd[kind] = now + (COOL[kind] || 0) * 1000 + (extra || 0);
  }
  function rest(c, now) { var k = SYS.kit(c); if ((k.cd || {}).rest > now) fail('Still recovering: ' + Math.ceil((k.cd.rest - now) / 1000) + 's.'); }
  function masteryFrom(c, out) { SYS.honeUsed(c, out.A.used); var m = Object.assign({}, c.masteries || {}); Object.keys(out.A.schoolUse).forEach(function (s) { m[s] = Math.min(10000, (m[s] || 0) + out.A.schoolUse[s]); }); c.masteries = m; }

  /* the City's sparring monks, built at your level */
  function monkAt(m, me) {
    var c = newCharacter(m.alias, { species: 'Human', origin: 'The Main Continent', school: m.school, look: m.look });
    c.id = 'monk:' + m.alias; c.level = isOwner(me) ? 50 : me.level; c.xp = SYS.xpFor(c.level); c.masteries = {}; c.masteries[m.school] = Math.min(10000, c.level * 12);
    var k = SYS.kit(c); k.habits = m.style.map(function (x) { return Object.assign({ on: true }, x); });
    while (SYS.sp(c).free > 0) SYS.spendBody(c);
    var st = 0, n = 0; while (SYS.pointsFree(c) > 0 && n++ < 5000) { SYS.alloc(c, SYS.STATS[st % 5], 1); st++; }
    // their techniques, at their level: the body's basics, and the first touch of their own school
    var mlv = Math.max(1, Math.round(c.level * .8)), T = TECH(), kitT = ['punch', 'block', 'dodge', 'driven-punch'];
    var own = T.LIST.filter(function (t) { return t.school === m.school && t.teacher === 'spellwright'; })[0]; if (own) kitT.push(own.id);
    k.tech = {}; kitT.forEach(function (id) { k.tech[id] = { lv: mlv, xp: 0 }; });
    return c;
  }
  /* does a fight's log add up? casts must be affordable and spaced by real cast times; damage is the expected value of each */
  /* entries: {t, k: techId} (and {t, k, hold: ms} for held techniques, which spend mana per second);
     {t, s: 't:techId'} is read the same way; {t, s: 'f:i'} a bound spell; {t, w: itemId} a weapon blow.
  */
  /* a running blow: closing speed u (m/s) adds to the fist's speed, and a share of the body's mass M follows the fist in.
     Returns how many times the standing blow's energy it carries (1 to 4). Shared with the world (main.js). */
  root.ELY_RUSH = function (s, u, M) {
    if (!s || s.kind !== 'strike' || !(u > 0)) return 1;
    var m = s.m || 0.6, v = s.v || Math.sqrt(2 * (s.E || 75) / m), E0 = 0.5 * m * v * v;
    var E = 0.5 * m * (v + u) * (v + u) + 0.5 * 0.08 * (M || 70) * u * u;
    return Math.max(1, Math.min(4, E / E0));
  };
  /* v32: how well it was done is part of what it pays. S: hardly touched, and quick. A: one of the two, nearly the other. C: you only just lived */
  var GRADE = { S: 1.5, A: 1.25, B: 1, C: 0.75 };
  function grade(hurt, ms, foe) { var slow = foe && foe.monster === 'boss' ? 3 : 1, n = (hurt <= 0.06 ? 2 : hurt <= 0.35 ? 1 : hurt > 0.8 ? -1 : 0) + (ms <= 14000 * slow ? 1 : ms > 60000 * slow ? -1 : 0); return n >= 3 ? 'S' : n === 2 ? 'A' : n >= 0 ? 'B' : 'C'; }
  function checkFight(c, e, casts, dur, pet, wd, woven, slam) {
    var sks = SYS.skills(c), byId = {}; sks.forEach(function (s) { byId[s.id] = s; });
    // v16: spells woven by hand in the fight: each description is checked again here, against your soul as it is
    Object.keys(woven || {}).slice(0, 16).forEach(function (id) { if (!/^r:[a-z0-9]{1,12}$/.test(id) || !woven[id] || typeof woven[id] !== 'object') return; var ck = PHYS.check(c, woven[id], ''); if (ck.ok) byId[id] = Object.assign({ id: id, woven: 1, lv: 1 }, PHYS.toSpell('Woven', '', ck)); });
    var st = SYS.stats(c), owner = isOwner(c), foe = e.foe, foeHp = foe.st ? foe.st.hp : SYS.stats(foe).hp;
    var gate = SYS.RT.gate(st.agi, 0.82), mp = st.mp, back = PHYS.turned(c), low = 0, last = null, used = {}, schoolUse = {}, dmg = 0, best = 0, heldN = 0, terrain = D.zoneTerrain[e.zone] || 'city', blows = {}, BD = root.ELY_BODY, aimed = 0, slack = 0;
    var ART = root.ELY_ARTS, seq = { n: 0 }, arts = {}, LAY = root.ELY_LAY, laid = [];
    var bad = []; casts.forEach(function (x) { try { cast1(x); } catch (err) { if (!err.game) throw err; bad.push(err.message); } }); // v31: one cast that does not add up is left out. It no longer costs you the whole fight
    // v43: beside a well the air is thick with manicules, and a soul fills faster there. The track of the fight says where it was
    var thick = (function () { var g = root.ELY_GEO, k = 1; if (!g || !g.air || !wd || !Array.isArray(wd.tr) || wd.tr.length < 2) return 1.8; for (var i = 0; i + 1 < wd.tr.length && i < 2600; i += 8) { var q = g.air(+wd.tr[i], +wd.tr[i + 1]); if (isFinite(q)) k = Math.max(k, q); } return Math.min(1.8, k * 1.06); })();
    function cast1(x) {
      if (!x || typeof x !== 'object') fail('A cast in that fight is not one of your skills.');
      var s = null, holdMp = 0, tid = x.k != null ? String(x.k) : typeof x.s === 'string' && /^t:/.test(x.s) ? x.s.slice(2) : null;
      if (tid != null) {
        s = /^m:/.test(tid) ? byId[tid] || null /* v6 moves: recomputed from its stored keyframes (elysium-moves.js) */ : TECH().knows(c, tid) ? byId['t:' + tid] || TECH().skill(c, tid) : null;
        if (!s) fail('A move in that fight is a technique you do not know.');
        if (s.hold) { var hms = clamp(+x.hold || 0, 0, 120000); holdMp = (s.mps || 0) * hms / 1000; }
      } else if (x.s != null) s = byId[String(x.s)] && !/^t:/.test(x.s) ? byId[String(x.s)] : null;
      // a blow with a forged weapon: its power and swing time are recomputed here from the weapon's recipe and your body
      if (!s && x.w != null) { s = ITEMS() && ITEMS().strike(c, String(x.w)); if (!s) fail('A blow in that fight came from a weapon you do not have.'); blows[s.item] = (blows[s.item] || 0) + 1; }
      if (!s) fail('A cast in that fight is not one of your skills.');
      if (ART && (s.weapon || tid === 'punch')) { var ast = s.weapon ? ART.styleOf(s.form) : 'fist', as = ART.judge(c, s, ast, x, seq, +x.t || 0); if (!as) fail('Your ' + (s.name || 'weapon').toLowerCase() + ' had not come back to your hand.'); s = as; arts[ast] = (arts[ast] || 0) + 1; }
      var t = +x.t; if (!(t >= 0) || t > dur + 1000) fail('That fight’s timings do not add up.');
      if (x.h) { if (!(s.recipe && s.recipe.when) || ++heldN > 3) fail('Nothing was waiting.'); used[s.id] = (used[s.id] || 0) + 1; dmg += SYS.expectedHit(c, s, foe, { terrain: terrain }) * 0.9; return; } // v33: set before the fight began, and paid for then
      var fl = gate(t, s); if (!fl) fail('You cannot move that fast.');
      if (last !== null) {
        var seep = (t - last) / 1000 * SYS.RT.mpRegen(st.mp), dk = LAY.drank(laid, last, t, st.mp); mp = Math.min(st.mp, mp + (back ? 0 : seep * thick) + dk); low = clamp(low - seep + dk, 0, st.mp); // low: the least a soul that runs backwards can be holding
      }
      var cost = s.soul ? 0 : (s.mp || 0) + holdMp;
      if (!owner && mp + 0.5 < cost * 0.95) fail('You did not have the mana for that.');
      if (back && s.gain && low + s.gain * 0.5 > st.mp + 0.5) fail('Your soul was full.');
      mp = Math.min(st.mp, mp - cost + (s.gain || 0)); low = Math.max(0, Math.min(st.mp, low - cost + (s.gain || 0)));
      last = t; used[s.id] = (used[s.id] || 0) + 1; if (s.school) schoolUse[s.school] = (schoolUse[s.school] || 0) + 1;
      dmg += LAY.judge(laid, c, s, t, foe, function (q) { var z = SYS.expectedHit(c, q, foe, { terrain: terrain }); best = Math.max(best, z); return z; }); // v24: what is laid round them, in your arm or in your weapon
      if (!s.self && !s.heal && s.kind !== 'sense' && !(s.recipe && s.recipe.on)) { var h = SYS.expectedHit(c, s, foe, { terrain: terrain }) * root.ELY_RUSH(s, clamp(+x.u || 0, 0, 12), 70) * (fl.carry ? SYS.RT.CARRY : 1) * (SYS.RT.lane(s) === 'body' ? LAY.multAt(laid, t) : 1);
        if (BD) { var aimId = x.a != null ? String(x.a) : null, am = BD.aim(c, foe, aimId, s); if (am.part) aimed++; slack = Math.max(slack, h * (am.mult - am.miss) * 0.5); h *= am.chance * am.mult + (1 - am.chance) * am.miss; } // v11: weak points, on average
        if (s.recipe) h *= clamp(x.g == null ? 0.85 : +x.g || 0.7, 0.6, 1.25); // how cleanly the cast was let go
        dmg += h; best = Math.max(best, h); if ((s.fx || []).some(function (f) { return f === 'burn' || f === 'poison'; })) dmg += foeHp * 0.1; }
    }
    if (laid.dot) dmg += foeHp * 0.1; if (e.help) dmg += foeHp * e.help; // a beast you once let live
    slam = clamp(+slam || 0, 0, foeHp * 0.4); dmg += slam; // v26: walls, trees and falls
    var k = SYS.kit(c);
    if (pet && k.tamed.length && k.petOn) { var pp = SYS.petOf(c, k.tamed[Math.min(k.pet || 0, k.tamed.length - 1)]); if (pp) dmg += Math.floor(dur / 2000) * SYS.expectedHit(c, { p: pp.p, phys: 1, school: pp.school, fx: [] }, foe, { terrain: terrain }); }
    // v14: what the world did to them: the same casts run through the same matter (elysium-matter.js)
    var ws = { d: 0, mats: {} }; if (root.ELY_MATTER && wd) try { sks.forEach(function (s) { if (s.tech) byId[s.tech] = byId[s.tech] || s; }); ws = root.ELY_MATTER.judge(c, foe, wd, byId, used, dur, st, SYS.RT.mpRegen(st.mp) * thick, e.at); dmg += ws.d * 1.1; best = Math.max(best, ws.d); } catch (err) { ws = { d: 0, mats: {} }; }
    var hand = {}; Object.keys(used).forEach(function (id) { if (/^r:/.test(id)) { hand[id] = { n: used[id], s: byId[id] }; delete used[id]; } });
    return { bad: bad, slam: slam, arts: arts, hand: hand, world: ws.d, mats: ws.mats, dmg: dmg + slack, best: best, aimed: aimed, used: used, schoolUse: schoolUse, foeHp: foeHp, blows: blows };
  }
  /* beasts leave something for the smithy */
  function dropFrom(c, mon, rnd, r) {
    // v6-camp: other engine files add to a kill's spoils (elysium-camp.js: meat, an ent's wood). Each is fn(c, mon, rnd, r)
    (root.ELY_ACT_SPOILS || []).forEach(function (f) { try { f(c, mon, rnd, r); } catch (e) { /* theirs */ } });
    var dr = ITEMS() && ITEMS().drop(mon, rnd); if (!dr) return;
    var k = SYS.kit(c); k.mats[dr.mat] = (k.mats[dr.mat] || 0) + dr.n; if (r) r.drop = dr;
  }
  /* every blow wears the weapon that struck it */
  function wearFrom(c, blows) {
    Object.keys(blows || {}).forEach(function (id) { var it = ITEMS() && ITEMS().item(c, id); if (it) it.wear = (it.wear || 0) + blows[id]; });
  }
  function smith() { var I = ITEMS(); if (!I) fail('The smithy is cold.'); return I; }
  function habitSlots(c) { return isOwner(c) ? 12 : Math.min(12, 4 + Math.floor(c.level / 10)); }
  function refreshTitles(c, roster) {
    if (isOwner(c)) return;
    var k = SYS.kit(c), list = (roster || []).map(function (p) { return String(p.id) === String(c.id) ? c : p; });
    if (!list.some(function (p) { return String(p.id) === String(c.id); })) list.push(c);
    var t = SYS.titles(c, list);
    t.forEach(function (x) { if (k.everTitles.indexOf(x.id) < 0) k.everTitles.push(x.id); });
    k.titles = t;
  }

  function fightXp(c, used, per) { Object.keys(used || {}).forEach(function (id) { SYS.skillXp(c, id, used[id] * SYS.skNeed(SYS.skLv(c, id)) / per); }); }
  /* Veyl teaches whoever has won a bout, of any kind, or has stood through three */
  function veylReady(c) { var k = c.kit || {}; return isOwner(c) || (k.sparWins || 0) > 0 || (c.wins || 0) > 0 || (k.sparBouts || 0) >= 3; }
  function teacherOf(npc) {
    npc = String(npc || '').toLowerCase(); var T = D.teachers || {};
    if (T[npc]) return npc;
    if (/^monk/.test(npc)) return 'dojo'; // the sparring monks speak for the Sparring Hall
    for (var id in T) if ((T[id].aka || []).indexOf(npc) >= 0) return id;
    return null;
  }
  /* ───── a spell of your own: what was described, checked against your soul, kept as a skill ───── */
  function recipeKey(r) {
    if (!r || !PHYS.MECH[r.mech]) return '';
    var self = PHYS.MECH[r.mech].self, f = PHYS.MECH[r.mech].fields.concat(self ? [] : ['distance']), o = [r.mech, self ? '' : PHYS.SHAPES.indexOf(r.shape) >= 0 ? r.shape : 'bolt'];
    f.forEach(function (x) { o.push(x + '=' + (+r[x]).toPrecision(3)); }); if (r.organ) o.push(r.organ); if (r.on) o.push('on ' + r.on + (r.brk ? '!' : '')); if (r.of) o.push('of ' + r.of); if (root.ELY_WEAVE) { var sh = root.ELY_WEAVE.shape(r); Object.keys(sh).sort().forEach(function (k) { o.push(k + sh[k]); }); if (Array.isArray(r.then)) r.then.slice(0, 3).forEach(function (q) { o.push('then ' + recipeKey(q)); }); }
    return o.join('|');
  }
  function boundAs(c, recipe) { var key = recipeKey(recipe), k = SYS.kit(c); for (var i = 0; i < k.forged.length; i++) if (key && recipeKey(k.forged[i].recipe) === key) return k.forged[i].name; return null; }
  function withTech(c, recipe, text, fromWords) {
    var T = TECH(), id = recipe && recipe.tech && T.BY[recipe.tech] ? recipe.tech : T.fromText(text), t = T.BY[id];
    if (!t || !t.mech) return recipe;
    if (recipe.mech !== t.mech) { if (!fromWords) return recipe; recipe = PHYS.defaults(c, t.mech); }
    recipe = Object.assign({}, recipe, { tech: id });
    if (fromWords && (t.tier === 'touch' || t.tier === 'self')) { recipe.shape = 'touch'; recipe.distance = PHYS.MECH[t.mech].self ? 0 : Math.min(+recipe.distance || 1, 1); }
    return recipe;
  }
  function bindSpell(c, a, ctx, now) {
    var T = TECH(), k = SYS.kit(c), owner = isOwner(c), text = String(a.text || '').slice(0, 600);
    var recipe = a.recipe && typeof a.recipe === 'object' ? Object.assign({}, a.recipe) : ctx.judged || PHYS.parse(c, text);
    recipe = withTech(c, recipe, text, !a.recipe && !ctx.judged);
    if (!PHYS.MECH[recipe.mech]) fail('Pick what your soul does.');
    if (a.replace != null && (k.forged[a.replace | 0] || {}).gift) fail('That one was put there by somebody else. It will not be told.');
    var old = a.replace != null ? k.forged[a.replace | 0] : null, back = old ? +old.sp || 0 : 0; // reshaping one you have gives its points back first
    var was = boundAs(c, recipe); if (was && !(old && old.name === was)) fail('You already bound that: ' + was + '. Cast it from your hand.');
    var ck = PHYS.check(c, recipe, text), rq = T.required(c, recipe);
    var match = rq.ok && rq.tech && !T.knows(c, rq.tech) && rq.learn ? rq.tech : null, slot = owner || !!old || k.forged.length < SYS.slots(c), cost = owner || !root.ELY_WEAVE ? 0 : root.ELY_WEAVE.sp(recipe, c); if (old && root.ELY_WEAVE && old.recipe && root.ELY_WEAVE.kind(old.recipe) === root.ELY_WEAVE.kind(recipe)) cost = 0; // the same thing with other numbers costs nothing
    if (ck.ok && slot && cost > 0 && cost > SYS.sp(c).free + back) fail('To have that as a skill at once takes ' + cost + ' SP, and you have ' + (SYS.sp(c).free + back) + '. Or cast it ' + Math.ceil(root.ELY_WEAVE.need(recipe) - root.ELY_WEAVE.done(c, recipe)) + ' more times and it is yours for nothing.');
    if (ck.ok && !slot && !match) fail('No free slot to bind it: unbind a spell first.');
    cool(c, 'forge', now);
    if (!ck.ok) { // v7: no daily limit and no technique gate; only the physics and your soul's budget say no
      // not thrown: the spent attempt must be saved. why is one plain sentence (the technique first, then the physics)
      var laws = ck.ok ? [] : ck.why.filter(function (w) { return !/^That takes /.test(w) || rq.ok; }); // the school is said once
      var why = [rq.ok || !rq.tech ? '' : rq.why].concat(laws).filter(Boolean).join(' ');
      return { ok: false, why: why, laws: laws, need: rq.need || [], tech: rq.tech, facts: ck.facts, recipe: ck.recipe || recipe };
    }
    var out = { ok: true, spell: null, learnt: null, facts: ck.facts, recipe: ck.recipe, tech: rq.tech };
    if (slot) {
      var spell = PHYS.toSpell(String(a.name || '').trim() || 'Unnamed', text, ck);
      spell.at = { L: c.level, m: Math.floor((c.masteries || {})[ck.school] || 0) }; // the soul that bound it, for the Lean proof
      if (rq.tech) spell.tech = rq.tech;
      if (cost) spell.sp = cost; if (old && root.ELY_WEAVE && old.recipe && old.recipe.mech === spell.recipe.mech) { if (old.evo) { spell.evo = old.evo; } if (cost === 0 || old.evo) spell.sp = Math.max(+spell.sp || 0, back); } if (old) k.forged[a.replace | 0] = spell; else k.forged.push(spell); out.spell = spell;
    } else out.unbound = 'No free slot: it was not bound.';
    if (match) { T.learn(c, match); out.learnt = match; out.name = T.BY[match].name; }
    else if (rq.tech && rq.ok && !owner) T.gain(c, rq.tech, T.worth(c, rq.tech, 0.25));
    return out;
  }
  /* ───── learning by doing: the client reports a deed, the server checks it is plausible ───── */
  function didEvent(c, a, now) {
    var T = TECH(), ev = String(a.event || ''), spec = T.events()[ev]; if (!spec) fail('Nothing to learn from that.');
    var k = SYS.kit(c), d = k.doing = k.doing || {}, rec = d[ev] = d[ev] || { n: 0, at: 0 };
    var since = rec.at ? (now - rec.at) / 1000 : Infinity, n = clamp(a.n | 0 || 1, 1, 5);
    // no more deeds than the time since the last one allows
    n = Math.min(n, Math.floor(since / spec.every + 1e-9)); if (n < 1) fail('Not yet: ' + Math.ceil(spec.every - since) + 's.');
    cool(c, 'did', now);
    rec.at = now;
    var out = { event: ev, n: n, learnt: null, count: 0 };
    var cands = T.doingFor(c, ev), reach = cands.filter(function (t) { return !T.knows(c, t.id) && T.canLearn(c, t.id).ok; })[0];
    if (reach) {
      rec.n += n; out.progress = Math.min(rec.n, reach.doing.count); out.count = reach.doing.count; out.tech = reach.id;
      if (rec.n >= reach.doing.count) { T.learn(c, reach.id); rec.n = 0; out.learnt = reach.id; out.name = reach.name; }
      return out;
    }
    // already known: the deed is practice
    var kn = cands.filter(function (t) { return T.knows(c, t.id); })[0];
    if (kn && !isOwner(c)) { out.tech = kn.id; out.ups = T.gain(c, kn.id, T.worth(c, kn.id, 0.1 * n)); }
    else if (cands[0]) { out.tech = cands[0].id; out.why = T.canLearn(c, cands[0].id).why; }
    return out;
  }

  /* ───── the actions ─────
     ctx: { now, rnd, world: {count}, roster: [rows] (for titles), foe: row (for duels), judged: recipe from an AI reader (optional) } */
  function run(me, action, a, ctx) {
    a = a || {}; ctx = ctx || {};
    var now = ctx.now || Date.now(), rnd = ctx.rnd || Math.random, world = ctx.world || { count: 0 };
    var c = me, k = SYS.kit(c), owner = isOwner(c), res = {}; if (root.ELY_REALM && root.ELY_REALM.USES[action]) ctx.realm = root.ELY_REALM.fresh(ctx.realm, now);
    // hooks from other engine files (elysium-party.js): before(c, k, action, a, ctx) → state; after(c, k, action, a, ctx, res, state, tools)
    var HOOKS = root.ELY_ACT_HOOKS || [], pre = HOOKS.map(function (x) { return x.before ? x.before(c, k, action, a, ctx) : null; });
    switch (action) {
      case 'create': fail('Characters are created with ACT.create.');
      case 'prefs': {
        if (a.look !== undefined) k.look = cleanLook(a.look, c);
        if (a.habits !== undefined && !k.style && !owner && (!Array.isArray(a.habits) || a.habits.some(function (x) { return !x || x.a !== 'skill'; }))) fail('Habits for a slot are yours; the strategist teaches the rest (heal, guard, strongest…).');
        if (a.habits !== undefined) { k.habits = cleanHabits(a.habits); if (k.habits.length > habitSlots(c)) fail('You can hold ' + habitSlots(c) + ' habits at your level.'); }
        if (a.off !== undefined) { if (!Array.isArray(a.off)) fail('Which ones?'); var has = {}; SYS.skills(c).forEach(function (s) { has[s.id] = 1; }); k.off = a.off.map(String).filter(function (id, i, L) { return has[id] && id !== 't:punch' && L.indexOf(id) === i; }).slice(0, 80); if (!k.off.length) delete k.off; else if (k.habits) k.habits = k.habits.filter(function (h) { return !(h.a === 'skill' && k.off.indexOf(h.s) >= 0); }); }
        if (a.pet !== undefined) k.pet = clamp(a.pet | 0, 0, Math.max(0, k.tamed.length - 1));
        if (a.petOn !== undefined) k.petOn = !!a.petOn;
        if (a.hideSteps !== undefined) k.hideSteps = !!a.hideSteps;
        if (a.tut !== undefined) k.tut = clamp(a.tut | 0, k.tut || 0, 99);
        break;
      }
      case 'craft': {
        var o = D.look.outfit.filter(function (x) { return x.id === a.id; })[0];
        if (!o || !o.cost) fail('Nothing to craft.');
        if (k.wardrobe.indexOf(o.id) >= 0) fail('Already yours.');
        Object.keys(o.cost).forEach(function (m) { if ((k.mats[m] || 0) < o.cost[m]) fail('Needs ' + o.cost[m] + ' ' + m + '.'); });
        Object.keys(o.cost).forEach(function (m) { k.mats[m] -= o.cost[m]; });
        k.wardrobe.push(o.id); res.crafted = o.name; break;
      }
      case 'distribute': { // v28: the whole plan at once. add: { stat: points }, minus takes back; soul points are spent as they are needed
        if (owner || !a.add || typeof a.add !== 'object') fail('Nothing to place.'); var plan = SYS.STATS.map(function (s) { return [s, Math.round(+a.add[s] || 0)]; }).filter(function (x) { return x[1] && Math.abs(x[1]) < 1e4; }).sort(function (x, y) { return x[1] - y[1]; });
        var want = plan.reduce(function (n, x) { return n + x[1]; }, 0) - SYS.pointsFree(c); while (want > 0) { if (!SYS.spendBody(c)) fail('You do not have that many points.'); want -= 5; }
        plan.forEach(function (x) { if (!SYS.alloc(c, x[0], x[1])) fail(x[1] > 0 ? 'At your level one stat can hold ' + SYS.statCeiling(c) + '.' : 'There is not that much to take back.'); }); break;
      }
      case 'body': if (owner || !SYS.spendBody(c)) fail('No SP to spend.'); break;
      case 'second': {
        var s2 = a.school;
        if (owner || c.school2 || s2 === 'Demon' || !SCH[s2] || s2 === c.affinity || s2 === 'Divine' || world.count < 1 || c.level < 5) fail('You cannot take a second magic type yet.'); var op = PHYS.opened(c, s2); if (!op.ok) fail(op.say);
        c.school2 = s2; break;
      }
      case 'gate': { var g = SYS.gate(c); if (!SYS.passGate(c)) fail('The bottleneck holds.'); res.level = g.level; break; }
      case 'claim': { var cb = SYS.claimBounty(c, a.id); if (!cb) fail('Nothing to claim.'); res = cb; break; }
      case 'storm': {
        if (owner) fail('Storms bend around you.');
        if (k.stormSeen != null && k.stormSeen >= world.count) fail('No storm is raging.');
        cool(c, 'storm', now);
        k.stormSeen = world.count; res = { sheltered: true }; break; // standing in it is a real fight now: engage {kind: 'storm'}
      }
      case 'train': {
        if (owner) fail('Gods do not drill.');
        cool(c, 'train', now);
        var acc0 = a.shots != null ? (a.shots >= 3 ? clamp((a.hits | 0) / Math.max(1, a.shots | 0), 0, 1) : fail('Cast at the dummies at least three times.')) : clamp(+a.acc || 0, 0, 1);
        if (String(a.skill) === 'arms') { // a weapon drill: the skill of arms, whatever you hold
          var sw = ITEMS() && ITEMS().strike(c); if (!sw) fail('Hold a weapon first.');
          var upsA = SYS.skillXp(c, 'arms', SYS.skNeed((k.sk.arms || { lv: 1 }).lv) * 0.55 * acc0); k.trained++; SYS.bountyTick(c, 'train');
          var gxA = SYS.addXp(c, SYS.needAt(c.level) * 0.05 * acc0 * (1 + SYS.titleBuff(c, 'allXp')));
          res = { skill: sw.name, skillUps: upsA, lv: k.sk.arms.lv, xp: gxA.gained, capped: gxA.capped }; break;
        }
        var tid = String(a.tech || a.skill || ''); if (TECH().BY[tid]) tid = 't:' + tid;
        if (/^t:/.test(tid) && !TECH().knows(c, tid.slice(2))) fail('You do not know that technique.');
        var tr = SYS.train(c, tid, acc0); if (!tr) fail('No such skill.');
        res = tr; break;
      }
      case 'lift': {
        if (owner) fail('The stone would not survive you.');
        cool(c, 'lift', now);
        res = SYS.lift(c, clamp(+a.acc || 0, 0, 1));
        var stn = a.stone != null ? GEO().STONES[a.stone | 0] : null;
        if (stn) { res.stone = stn.kg; res.ok = res.kg >= stn.kg; res.work = Math.round(stn.kg * 9.81 * 0.9); if (res.ok && stn.kg > (k.lift || 0)) { k.lift = stn.kg; res.record = true; } }
        else if (res.kg > (k.lift || 0)) { k.lift = res.kg; res.record = true; }
        res.best = k.lift || 0; break;
      }
      case 'scout': {
        var zid = String(a.zone || ''), zd = D.region.zones.filter(function (z) { return z.id === zid; })[0];
        if (!zd || zd.safe) fail('Nothing roams here.');
        cool(c, 'scout', now);
        var sc = k.scout;
        var ax = +a.x, az = +a.z, near = isFinite(ax) && isFinite(az), WL = root.ELY_LANDS, lvz = zd.lv; if (zd.wide) { if (!near || !WL || GEO().zoneAt(ax, az) !== zid) fail('Nothing roams here.'); lvz = WL.levels(ax, az) || zd.lv; } /* v33: the wide world. The land decides how hard it is */
        var far = sc && near && sc.cx != null && Math.hypot(ax - sc.cx, az - sc.cz) > 220;
        if (!sc || sc.zone !== zid || now - sc.at > SCOUT_MS || far || sc.list.filter(function (x) { return !x.used; }).length < 3) {
          var count = { edge: 11, hollows: 10, jungle: 10, grove: 8, heart: 7, sea: 3 }[zid] || 8 /* v10: rarer, about two thirds */, list = [];
          for (var q = 0; q < count; q++) {
            var roll = rnd(), ty = roll < 0.06 ? 'micro' : roll < 0.06 + zd.boss ? 'boss' : 'normal';
            var pool = zd.monsters.filter(function (m) { return m.type === ty; }); if (!pool.length) { ty = 'normal'; pool = zd.monsters.filter(function (m) { return m.type === 'normal'; }); }
            var md = pool[Math.floor(rnd() * pool.length)], L0 = owner ? lvz[1] : c.level, ML = Math.max(lvz[0], Math.min(lvz[1], L0 + Math.floor(rnd() * 6) - 2));
            var pt = null;
            if (near) for (var tries = 0; tries < 30 && !pt; tries++) { var ang = rnd() * 6.283, rad = 35 + rnd() * 150, px = ax + Math.cos(ang) * rad, pz = az + Math.sin(ang) * rad; if (GEO().zoneAt(px, pz) === zid && !GEO().water(px, pz) && (zd.wide ? !GEO().isHome(px, pz) && !GEO().placesNear(px, pz, 95).some(function (q) { return q.kind === 'town' || q.sight === 'lair'; }) : Math.max(Math.abs(px), Math.abs(pz)) < GEO().EDGE - 60)) pt = { x: px, z: pz }; } if (!pt && zd.wide) continue;
            if (!pt) pt = GEO().pointIn(zid, function () { return rnd(); }); if (!pt) continue;
            list.push({ id: zid + '-' + now.toString(36) + '-' + q, n: md.name, t: ty, L: ML, x: Math.round(pt.x), z: Math.round(pt.z) });
          }
          k.scout = sc = { zone: zid, at: now, list: list, cx: near ? Math.round(ax) : null, cz: near ? Math.round(az) : null };
        }
        res = { zone: zid, list: sc.list }; break;
      }
      case 'engage': {
        if (a.kind !== 'story' && a.kind !== 'law') rest(c, now); // a story does not wait for you to get your breath back
        if (!(a.kind === 'duel' && a.live)) cool(c, 'engage', now); // somebody hitting you does not wait for you to be ready
        var kind = a.kind, foe = null, ez = null;
        if (kind === 'hunt') {
          var spn = ((k.scout || {}).list || []).filter(function (x) { return x.id === a.spawn && !x.used; })[0]; if (!spn) fail('That beast is gone.');
          var zz = D.region.zones.filter(function (z) { return z.id === k.scout.zone; })[0], mdef = zz.monsters.filter(function (m) { return m.name === spn.n; })[0];
          foe = SYS.monster(mdef, spn.L, spn.t, world.count); if (root.ELY_BEASTS) root.ELY_BEASTS.fed(foe, a.fed); spn.used = true; ez = k.scout.zone;
        } else if (kind === 'spar') { var mk = D.monks[a.monk | 0]; if (!mk) fail('No such monk.'); foe = monkAt(mk, c); ez = 'city'; }
        else if (kind === 'story') { foe = root.ELY_STORY.foe(c, k, String(a.who || ''), fail); ez = 'edge'; if (a.who === 'wren' && k.story) { k.story.f = k.story.f || {}; k.story.f.wren = 1; } /* she runs whichever way it goes, so it can only ever happen once */ }
        else if (kind === 'duel') { var fr = ctx.foe; if (!fr || String(fr.id) === String(c.id)) fail('No one to duel.'); if (Math.abs((fr.level || 1) - (c.level || 1)) >= DRAGON_GAP) { res = { dragon: { foe: fr.id, weaker: (fr.level || 1) < (c.level || 1) ? fr.id : c.id } }; break; } // the king does not allow it
          foe = { id: fr.id, alias: fr.alias, level: fr.level, species: fr.species, affinity: fr.affinity, school2: fr.school2, stats: fr.stats, skills: fr.skills, masteries: fr.masteries, kit: { look: fr.kit.look, habits: fr.kit.habits, sk: fr.kit.sk, alloc: fr.kit.alloc, flesh: fr.kit.flesh, bodySP: fr.kit.bodySP, forged: fr.kit.forged, titles: fr.kit.titles, spirit: fr.kit.spirit, tamed: [], prof: {}, tech: fr.kit.tech, items: fr.kit.items, eq: fr.kit.eq } }; ez = 'city'; }
        else if (kind === 'storm') { if (owner) fail('Storms bend around you.'); if (k.stormSeen != null && k.stormSeen >= world.count) fail('No storm is raging.'); foe = SYS.stormBeast(c, world.count); ez = 'city'; }
        else if (kind === 'king') { var KN = root.ELY_LANDS && root.ELY_LANDS.king(String(a.land || '')); if (!KN) fail('There is no king there.'); if (!root.ELY_LANDS.kingUp(k, KN.land, now)) fail('It is dead. Give the rumour half an hour.'); foe = SYS.monster(KN.def, KN.L, 'boss', world.count); foe.king = KN.land; ez = GEO().landById(KN.land).biome; } // v33
        else if (kind === 'law') { if (!((k.wanted || 0) >= 1)) fail('Nobody is after you.'); foe = root.ELY_REALM.hunter(c, k, !!a.city, monkAt, D); ez = a.city ? 'city' : 'edge'; } // v31: the Quiet Rope, or the watch
        else fail('Engage what?');
        k.enc = { id: now.toString(36) + Math.floor(rnd() * 1e6).toString(36), kind: kind, at: now, foe: foe, zone: ez }; if (kind === 'duel' && a.live) k.enc.live = 1;
        res = { enc: k.enc.id, foe: foe }; break;
      }
      case 'resolve': {
        var e = k.enc; if (!e || e.id !== a.enc) fail('That fight is already over.');
        if (now - e.at > ENC_MS) { k.enc = null; res = { result: 'flee', stale: true }; break; }
        var result = ['win', 'lose', 'flee', 'tamed'].indexOf(a.result) >= 0 ? a.result : 'flee';
        var casts = Array.isArray(a.casts) ? a.casts.slice(0, 800) : [], dur = clamp(+a.dur || 0, 0, now - e.at + 3000);
        var chk = checkFight(c, e, casts, dur, !!a.pet, a.world, a.woven && typeof a.woven === 'object' ? a.woven : null, a.phys);
        if ((result === 'win' || result === 'tamed') && !owner && chk.dmg < chk.foeHp * (e.kind === 'spar' ? 0.35 : e.kind === 'law' ? 0.45 : e.kind === 'story' ? 0 : e.live ? 0.12 : 0.55)) fail(e.live ? 'They were already on their knees when you struck. That one does not count.' : 'That fight does not add up: your casts could not have done ' + Math.round(chk.foeHp) + ' damage.' + (chk.bad.length ? ' (' + chk.bad[0] + ')' : ''));
        k.enc = null; if (root.ELY_BEASTS && !owner) root.ELY_BEASTS.resolved(c, k, e, result, chk, a);
        if (!owner) wearFrom(c, chk.blows);
        if (!owner && root.ELY_WEAVE) Object.keys(chk.used).forEach(function (id) { var f = /^f:/.test(id) && k.forged[+id.slice(2)]; if (f && f.recipe) root.ELY_WEAVE.practised(c, f.recipe, Math.min(12, chk.used[id])); }); // v24: a kept skill gathers faster the more it is used
        if (!owner && root.ELY_ARTS) { res.arts = {}; Object.keys(chk.arts).forEach(function (st) { var up = root.ELY_ARTS.gain(c, st, Math.min(60, chk.arts[st])); res.arts[st] = { lv: root.ELY_ARTS.level(c, st), ups: up }; }); }
        if (!owner) Object.keys(chk.hand).forEach(function (id) { var hw = chk.hand[id], f = root.ELY_BODY && root.ELY_BODY.FIELD_OF[hw.s.recipe.mech]; if (PHYS.hone) PHYS.hone(c, hw.s, Math.min(20, hw.n)); if (root.ELY_WEAVE) root.ELY_WEAVE.practised(c, hw.s.recipe, Math.min(12, hw.n * 2)); /* a real fight counts double */ if (f) root.ELY_BODY.learn(c, 'f', f, Math.min(4, 0.6 * hw.n)); }); // weaving by hand teaches as much as a kept skill
        if (root.ELY_BODY && !owner) Object.keys(chk.mats || {}).forEach(function (id) { root.ELY_BODY.learn(c, 'm', id, Math.min(4, 1.5 * chk.mats[id])); }); // using it teaches you what books cannot
        if (root.ELY_BODY) root.ELY_BODY.practise(c, chk.used, e.foe, chk.aimed, result === 'win' && e.kind === 'hunt');
        var out2 = { result: result, A: { used: chk.used, schoolUse: chk.schoolUse, prof: k.prof } }, r3 = { xp: 0 };
        if (result === 'tamed') { k.prof.tame = (k.prof.tame || 0) + 1; if (e.foe.monster === 'boss' || rnd() > 0.3 + k.prof.tame * 0.02 + 0.15) { out2.result = result = 'win'; res.tameFailed = true; } }
        var stt = SYS.stats(c), gr = result === 'win' || result === 'tamed' ? grade(clamp(+a.taken || 0, 0, 1e9) / Math.max(1, stt.hp), dur, e.foe) : null; if (gr) res.grade = gr;
        if (e.kind === 'hunt' || e.kind === 'king') {
          r3 = owner ? { xp: 0 } : SYS.afterHunt(c, out2, e.foe);
          if (gr && !owner && r3.xp > 0 && GRADE[gr] > 1) { var more = SYS.addXp(c, Math.round(r3.xp * (GRADE[gr] - 1))); r3.xp += more.gained; }
          if (gr) { r3.coin = Math.round((4 + e.foe.level * 1.2) * GRADE[gr]); c.manicules = (c.manicules || 0) + r3.coin; }
          if (result === 'win' && !owner) dropFrom(c, e.foe, rnd, r3);
          if (e.kind === 'king' && (result === 'win' || result === 'tamed')) { k.kings = k.kings || {}; var kf = k.kings[e.foe.king], nk = !kf; k.kings[e.foe.king] = { at: now, n: (kf ? kf.n : 0) + 1 }; res.king = { land: e.foe.king, first: nk, n: Object.keys(k.kings).length }; if (nk && !owner) { var kx = SYS.addXp(c, Math.max(r3.xp, SYS.needAt(c.level) * 0.35)); r3.xp += kx.gained; var kc = 60 + e.foe.level * 6; r3.coin = (r3.coin || 0) + kc; c.manicules = (c.manicules || 0) + kc; } }
          c.last_venture = new Date(now).toISOString();
        } else if (e.kind === 'spar') {
          if (result === 'win' || result === 'lose' && dur > 5000) k.sparBouts = (k.sparBouts || 0) + 1; // walking away does not count
          res.bouts = k.sparBouts || 0;
          if (!owner) { masteryFrom(c, out2); Object.keys(chk.used).forEach(function (id) { SYS.skillXp(c, id, chk.used[id] * SYS.skNeed(SYS.skLv(c, id)) / 14); }); if (result === 'win') { r3 = SYS.addXp(c, SYS.needAt(c.level) * .04); r3.xp = r3.gained; k.sparWins = (k.sparWins || 0) + 1; } }
        } else if (e.kind === 'story') { r3 = root.ELY_STORY.after(c, k, e, result, chk, now, owner); if (!owner) fightXp(c, chk.used, 14);
        } else if (e.kind === 'duel') {
          var gn = result === 'win' ? 30 + Math.min(e.foe.level, 998) * 5 : 8; if (!owner) { SYS.addXp(c, gn); masteryFrom(c, out2); fightXp(c, chk.used, 14); } r3 = { xp: gn };
          c.wins = (c.wins || 0) + (result === 'win' ? 1 : 0); c.losses = (c.losses || 0) + (result === 'win' || (e.live && result === 'flee') ? 0 : 1); // between people, walking away or losing the line is nobody's loss
        } else if (e.kind === 'law') { if (!owner) { masteryFrom(c, out2); fightXp(c, chk.used, 14); }
        } else if (e.kind === 'storm') { k.stormSeen = world.count; if (!owner) fightXp(c, chk.used, 14); if (result === 'win') { SYS.stormSurvived(c); dropFrom(c, e.foe, rnd, r3); } }
        var d2 = k.dmg = k.dmg || { dealt: 0, taken: 0, best: 0 };
        d2.dealt += Math.round(Math.min(chk.dmg, chk.foeHp)); d2.taken += Math.round(clamp(+a.taken || 0, 0, stt.hp * 3)); d2.best = Math.max(d2.best, Math.round(chk.best));
        if (result === 'lose') { k.cd = k.cd || {}; k.cd.rest = now + LOSS_REST * 1000; }
        res = Object.assign(res, { result: result, kind: e.kind, r: r3, foe: { alias: e.foe.alias, level: e.foe.level }, foeId: e.live ? e.foe.id : undefined }); break;
      }
      case 'discover': {
        var pl = GEO().place(String(a.id || '')); if (!pl) fail('Nothing there.');
        cool(c, 'discover', now);
        if (pl.land) { var px3 = +a.x, pz3 = +a.z; if (!owner && !(Math.hypot(px3 - pl.x, pz3 - pl.z) < 40 + (pl.clear || 0))) fail('You are not there.'); if (root.ELY_CAMP) { root.ELY_CAMP.travel(k, px3, pz3, now, owner, fail); root.ELY_CAMP.mark(k, px3, pz3, now); } k.told = (k.told || []).filter(function (q) { return q !== pl.id; }); if (pl.sight === 'lair') pl = Object.assign({}, pl, { name: (root.ELY_LANDS.king(pl.land) || {}).name }); }
        k.found = k.found || []; k.wells = k.wells || []; k.lore = k.lore || []; k.caches = k.caches || {};
        var first = k.found.indexOf(pl.id) < 0; res = { id: pl.id, kind: pl.kind, first: first };
        if (pl.kind === 'well' && k.wells.indexOf(pl.id) < 0) k.wells.push(pl.id);
        if (pl.kind === 'tablet' && pl.codex && k.lore.indexOf(pl.codex) < 0) { k.lore.push(pl.codex); res.codex = pl.codex; }
        if (pl.kind === 'shrine') { var spr = D.spirits[pl.zone]; if (spr && (!k.spirit || k.spirit.name !== spr.name)) { k.spirit = spr; res.spirit = spr; } }
        if (pl.kind === 'cache') {
          if (k.caches[pl.id] && now - k.caches[pl.id] < 20 * 60e3) fail('Already gathered. It grows back in ' + Math.ceil((20 * 60e3 - (now - k.caches[pl.id])) / 60e3) + ' min.');
          k.caches[pl.id] = now;
          var zd2 = D.region.zones.filter(function (z) { return z.id === pl.zone; })[0], fam2 = D.families[(zd2.monsters.filter(function (m) { return m.type === 'normal'; })[0] || {}).name] || 'wolves';
          if (pl.land && zd2) fam2 = D.families[zd2.monsters.filter(function (m) { return m.type === 'normal'; })[Math.floor(rnd() * 3)].name] || fam2; var mat = D.materials[fam2], nn = 2 + Math.floor(rnd() * 3); k.mats[mat] = (k.mats[mat] || 0) + nn; res.mat = mat; res.n = nn;
          var ff = ITEMS() && ITEMS().cacheFind(pl.zone, rnd); if (ff) { k.mats[ff.mat] = (k.mats[ff.mat] || 0) + ff.n; res.forge = ff; }
          SYS.bountyTick(c, 'explore');
        }
        if (first) {
          k.found.push(pl.id);
          if (!owner) { var gx2 = SYS.addXp(c, SYS.needAt(c.level) * 0.05 * (1 + SYS.titleBuff(c, 'allXp'))); res.xp = gx2.gained; }
          if (pl.kind !== 'cache') SYS.bountyTick(c, 'explore');
        }
        break;
      }
      case 'learnStyle': {
        if (k.style) fail('You already fight with intent.');
        if (!veylReady(c)) fail('Win a bout first, or stand through three in the Sparring Hall. You have stood through ' + (k.sparBouts || 0) + '.');
        k.style = true; res = { style: true }; break;
      }
      case 'bind': { res = bindSpell(c, a, ctx, now); break; }
      case 'learn': { // from a teacher: one technique per visit, free, once its needs are met
        if (Array.isArray(a.id)) fail('One technique at a time.');
        var lt = TECH().BY[String(a.id || '')]; if (!lt) fail('There is no such technique.');
        if (!lt.teacher || teacherOf(a.npc) !== lt.teacher) fail(lt.teacher ? 'Only ' + TECH().teacherName(lt.teacher) + ' teaches ' + lt.name + '.' : 'No one teaches ' + lt.name + '. It must be done or discovered.');
        var cl = TECH().canLearn(c, lt.id); if (!cl.ok) fail(cl.why);
        cool(c, 'learn', now);
        TECH().learn(c, lt.id); res = { learnt: lt.id, name: lt.name, by: 'teacher' }; break;
      }
      case 'did': { res = didEvent(c, a, now); break; }
      case 'meditate': { // v31: sitting still with the sense of mana held open. Counted by the clock, a minute or two at a time
        if (owner) fail('You are what other people meditate on.'); if (!TECH().knows(c, 'sense-mana')) fail('You cannot feel mana at all yet, so there is nothing to sit with. The Archivist teaches Sense mana, in the Library.');
        var md = k.med = k.med || { m: 0, at: 0 }, gone = md.at ? (now - md.at) / 60e3 : 0, mins = gone > 0 && gone < 2.6 ? gone : 0; md.m = Math.round((md.m + mins) * 100) / 100; md.at = a.op === 'rise' ? 0 : now;
        if (mins) { res.ups = TECH().gain(c, 'sense-mana', 16 * mins); if (root.ELY_BODY) root.ELY_BODY.learn(c, 'f', 'soul', 0.12 * mins, 20); } res.m = md.m; res.sense = k.tech['sense-mana'].lv; break;
      }
      case 'unbind': {
        var i = a.i | 0; if (!k.forged[i]) fail('No such spell.'); if (k.forged[i].gift) fail(k.forged[i].demon ? 'That one is not yours. It goes when the contract does.' : 'That one was put there by somebody else. It does not come out.');
        k.forged.splice(i, 1);
        var sk = {}; Object.keys(k.sk).forEach(function (id) { var m = /^f:(\d+)$/.exec(id); if (!m) { sk[id] = k.sk[id]; return; } var n = +m[1]; if (n < i) sk[id] = k.sk[id]; else if (n > i) sk['f:' + (n - 1)] = k.sk[id]; });
        k.sk = sk; if (k.off) { k.off = k.off.map(function (id) { var m = /^f:(\d+)$/.exec(id); return !m || +m[1] < i ? id : +m[1] === i ? null : 'f:' + (m[1] - 1); }).filter(Boolean); if (!k.off.length) delete k.off; } break;
      }
      /* ───── the smithy: forge, equip, scrap, repair. The recipe is all the client sends; every number is recomputed here. ───── */
      case 'forge': {
        var IT = smith(), cr = IT.clean(a.recipe); if (!cr.ok) fail(cr.why);
        var fph = IT.physics(c, cr.recipe); if (!fph.ok) fail(fph.why[0]);
        if (k.items.length >= IT.CAP) fail('You can carry ' + IT.CAP + ' pieces. Scrap one first.');
        var cst = IT.cost(cr.recipe), buy = 0, bought = {};
        if (!owner) {
          Object.keys(cst.mats).forEach(function (m) {
            var short = cst.mats[m] - (k.mats[m] || 0); if (short <= 0) return;
            if (!a.buy || !IT.MAT[m].price) fail('Needs ' + cst.mats[m] + ' kg of ' + IT.MAT[m].name.toLowerCase() + '; you have ' + (k.mats[m] || 0) + '.');
            bought[m] = short; buy += short * IT.MAT[m].price;
          });
          var total = cst.fee + buy; if ((c.manicules || 0) < total) fail('That costs ' + total + ' coins; you have ' + (c.manicules || 0) + '.');
        }
        cool(c, 'smith', now);
        if (!owner) { Object.keys(cst.mats).forEach(function (m) { k.mats[m] = (k.mats[m] || 0) + (bought[m] || 0) - cst.mats[m]; }); c.manicules -= total; res.paid = total; res.bought = bought; }
        k.itemN = (k.itemN || 0) + 1;
        var nit = Object.assign({ id: 'i' + k.itemN.toString(36), at: now, wear: 0 }, cr.recipe);
        k.items.push(nit); k.smithed = (k.smithed || 0) + 1; res.item = nit; break;
      }
      case 'equip': {
        var IE = smith(), ie = IE.item(c, String(a.id || '')); if (!ie) fail('You do not have that.');
        var eph = IE.physics(c, ie); if (!eph.ok) fail(eph.why[0]);
        if (IE.FORMS[ie.form].off) { var mh = IE.equipped(c, 'main'); if (mh && IE.two(mh)) fail('Both your hands are on the ' + mh.name + '.'); k.eq.off = ie.id; }
        else { k.eq.main = ie.id; if (IE.two(ie)) k.eq.off = null; }
        res.equipped = ie.id; break;
      }
      case 'unequip': if (a.slot === 'both') { res.put = [k.eq.main, k.eq.off]; k.eq.main = k.eq.off = null; } else k.eq[a.slot === 'off' ? 'off' : 'main'] = null; break;
      case 'scrap': {
        var IS = smith(), is = IS.item(c, String(a.id || '')); if (!is) fail('You do not have that.');
        var back = {}, sc0 = is.lent ? { mats: {} } : IS.cost(is); // the yard's own iron goes back on the rack
        Object.keys(sc0.mats).forEach(function (m) { var n = Math.ceil(sc0.mats[m] / 2); if (n > 0) { back[m] = n; k.mats[m] = (k.mats[m] || 0) + n; } });
        k.items = k.items.filter(function (x) { return x.id !== is.id; });
        if (k.eq.main === is.id) k.eq.main = null; if (k.eq.off === is.id) k.eq.off = null;
        res.back = back; break;
      }
      case 'repair': {
        var IR = smith(), ir = IR.item(c, String(a.id || '')); if (!ir) fail('You do not have that.');
        if (!ir.wear) fail('It needs no work.');
        var rc = IR.repairCost(ir); if (!owner && (c.manicules || 0) < rc) fail('Regrinding costs ' + rc + ' coins; you have ' + (c.manicules || 0) + '.');
        if (!owner) c.manicules -= rc; ir.wear = 0; res.paid = owner ? 0 : rc; break;
      }
      case 'titles': refreshTitles(c, ctx.roster); res = { titles: k.titles }; break;
      default: {
        // actions added by other engine files (elysium-trade.js, elysium-dig.js, …): EXT[name](c, k, a, ctx, tools) returns res
        var ext = root.ELY_ACT_EXT && root.ELY_ACT_EXT[action];
        if (!ext) fail('Unknown action.');
        if (COOL_EXT[action]) cool(c, action, now, COOL_EXT[action] * 1000);
        res = ext(c, k, a, ctx, { fail: fail, now: now, rnd: rnd, owner: owner, SYS: SYS, D: D, isOwner: isOwner, GEO: GEO }) || {};
      }
    }
    HOOKS.forEach(function (x, i) { if (x.after) x.after(c, k, action, a, ctx, res, pre[i], { fail: fail, now: now, rnd: rnd, owner: owner }); });
    if (ctx.roster && action !== 'titles') refreshTitles(c, ctx.roster);
    guard(c);
    return { me: c, res: res, realm: ctx.realm };
  }
  function create(id, alias, pick, rnd) {
    alias = String(alias || '').trim();
    if (!ALIAS_RE.test(alias)) fail('That alias will not do.');
    pick = pick || {};
    if (!isOwner({ alias: alias })) {
      if (!D.species[pick.species] || pick.species === 'God') fail('Choose a species.'); if (!pick.origin) pick.origin = validPick(pick.species, 'The Main Continent') ? 'The Main Continent' : Object.keys(D.origins).filter(function (o) { return validPick(pick.species, o); })[0];
      if (!pick.school) pick.school = born(pick.species); if (!SCH[pick.school] || pick.school === 'Divine') fail('Choose a magic type.');
      if (pick.school === 'Demon') fail('Nobody is born with demon magic. Demons are somebody you meet.');
      if (!validPick(pick.species, pick.origin)) fail('That species cannot start there.');
    }
    var c = newCharacter(alias, { species: pick.species || 'Human', origin: pick.origin || 'The Main Continent', school: pick.school || 'Kinetic', look: pick.look });
    c.id = id; if (!isOwner(c) && PHYS.TAKEN[c.affinity] && (rnd || Math.random)() < 0.01) SYS.kit(c).deviant = c.affinity; // one soul in a hundred runs backwards
    return guard(c);
  }
  var ACTIONS_WITH_ROSTER = { lift: 1, titles: 1, resolve: 1, forge: 1, story: 1 };

  root.ELY_ACT = { veylReady: veylReady, run: run, create: create, monkAt: monkAt, habitSlots: habitSlots, guard: guard, newCharacter: newCharacter, schoolSkills: schoolSkills, validPick: validPick, checkFight: checkFight, teacherOf: teacherOf, hash: hash, cleanLook: cleanLook,
    OWNER_STATS: OWNER_STATS, OWNER_SKILLS: OWNER_SKILLS, ownerWork: ownerWork, COOL: COOL, ALIAS_RE: ALIAS_RE, ACTIONS_WITH_ROSTER: ACTIONS_WITH_ROSTER };
})(typeof window !== 'undefined' ? window : globalThis);
