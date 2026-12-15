/* Elysium actions: every change to a character goes through here.
   Online, this file runs on the server (Supabase Edge Function `elysium-act`) and the browser only shows the result,
   so progress cannot be edited in the browser. Offline, the browser runs the same file for its own local realm. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA, SYS = root.ELY_SYS, PHYS = root.ELY_PHYS;
  var SCH = D.schools;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var isOwner = SYS.isOwner;
  var OWNER_STATS = { hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999 };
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
  var COOL = { hunt: 9, train: 5, lift: 5, explore: 6, spar: 5, duel: 5, storm: 3, forge: 3, judge: 2 };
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
  function newCharacter(alias, pick) {
    var sp = D.species[pick.species] || D.species.Human, h = hash(alias.toLowerCase()), j = function (n, r) { return n + ((h >>> r) % 7) - 3; };
    var c = { alias: alias, affinity: pick.school, species: pick.species, origin: pick.origin, school2: null,
      xp: 0, gold: 20, manicules: 20, prana: 0, wins: 0, losses: 0, masteries: {},
      skills: schoolSkills(pick.school, true, alias),
      stats: { hp: j(sp.s.hp, 2), mp: j(sp.s.mp, 5), str: j(sp.s.str, 9), int: j(sp.s.int, 13), agi: j(sp.s.agi, 17) }, level: 1 };
    var k = SYS.kit(c); k.look = cleanLook(pick.look, c, true);
    if (pick.tree && D.trees[pick.tree] && D.trees[pick.tree].school === pick.school) SYS.buyNode(c, pick.tree, 0);
    return c;
  }
  /* the same limits the database trigger enforces */
  function guard(c) {
    if (isOwner(c)) { c.level = SYS.GOD_LEVEL; c.species = 'God'; c.affinity = 'Divine'; c.stats = Object.assign({}, OWNER_STATS); c.skills = OWNER_SKILLS.slice(); SYS.kit(c); return c; }
    c.level = SYS.levelFor(c.xp);
    c.skills = (c.skills || []).filter(function (s) { return !s.sovereign && s.power <= 80; });
    var cap = { hp: 400, mp: 200, str: 60, int: 60, agi: 60 };
    for (var k in cap) c.stats[k] = Math.min(cap[k], c.stats[k] || 0);
    c.masteries = c.masteries || {}; for (var m in c.masteries) c.masteries[m] = Math.min(10000, c.masteries[m] | 0);
    c.prana = Math.min(999, c.prana | 0);
    SYS.kit(c);
    return c;
  }

  /* ───── what a player may choose freely: looks, habits, companion ───── */
  var LOOK_KEYS = ['skin', 'hair', 'hairCol', 'eyes', 'eyeCol', 'outfit', 'outCol', 'trim', 'mark', 'acc', 'hab'];
  function cleanLook(look, c, fresh) {
    if (!look || typeof look !== 'object') return null;
    var o = {}, k = c.kit || {};
    LOOK_KEYS.forEach(function (key) { var v = look[key]; if (typeof v === 'string' && v.length <= 24 && /^[#\w -]+$/.test(v)) o[key] = v; });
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
  function zoneOf(id) { var z = D.region.zones.filter(function (x) { return x.id === id; })[0]; if (!z) fail('No such place.'); return z; }
  function strip(out) { return { result: out.result, events: out.events, A: { max: out.A.max, prof: out.A.prof }, B: { max: out.B.max } }; }
  function masteryFrom(c, out) { var m = Object.assign({}, c.masteries || {}); Object.keys(out.A.schoolUse).forEach(function (s) { m[s] = Math.min(10000, (m[s] || 0) + out.A.schoolUse[s]); }); c.masteries = m; }

  /* the City's sparring monks, built at your level */
  function monkAt(m, me) {
    var c = newCharacter(m.alias, { species: 'Human', origin: 'The Main Continent', school: m.school, tree: m.tree, look: m.look });
    c.id = 'monk:' + m.alias; c.level = isOwner(me) ? 50 : me.level; c.xp = SYS.xpFor(c.level); c.masteries = {}; c.masteries[m.school] = Math.min(10000, c.level * 12);
    var k = SYS.kit(c); k.habits = m.style.map(function (x) { return Object.assign({ on: true }, x); });
    for (var i = 1; i < 5; i++) SYS.buyNode(c, m.tree, i);
    while (SYS.sp(c).free > 0) SYS.spendBody(c);
    var st = 0, n = 0; while (SYS.pointsFree(c) > 0 && n++ < 5000) { SYS.alloc(c, SYS.STATS[st % 5], 1); st++; }
    SYS.skills(c).forEach(function (s) { k.sk[s.id] = { lv: Math.max(1, Math.round(c.level * .8)), xp: 0 }; });
    return c;
  }
  function spawn(c, z, rnd) {
    var roll = rnd(), type = roll < 0.06 ? 'micro' : roll < 0.06 + z.boss ? 'boss' : 'normal';
    var pool = z.monsters.filter(function (m) { return m.type === type; });
    if (!pool.length) { type = 'normal'; pool = z.monsters.filter(function (m) { return m.type === 'normal'; }); }
    var m = pool[Math.floor(rnd() * pool.length)];
    var L = isOwner(c) ? z.lv[1] : c.level, M = Math.max(z.lv[0], Math.min(z.lv[1], L + Math.floor(rnd() * 6) - 2));
    return { m: m, M: M, type: type };
  }
  function huntIn(c, z, now, rnd, world) {
    var k = SYS.kit(c), owner = isOwner(c);
    var sp = spawn(c, z, rnd), mon = SYS.monster(sp.m, sp.M, sp.type, world.count), terrain = D.zoneTerrain[z.id];
    var out = SYS.fight(JSON.parse(JSON.stringify(c)), mon, { terrain: terrain, rnd: rnd });
    var before = c.level, r = owner ? { xp: 0 } : SYS.afterHunt(c, out, mon);
    k.prof = Object.assign(k.prof || {}, out.A.prof);
    SYS.tally(c, out);
    var lost = out.result === 'lose';
    if (!lost) c.manicules = (c.manicules || 0) + Math.round(4 + mon.level * 1.2);
    if (lost) { k.cd = k.cd || {}; k.cd.rest = now + LOSS_REST * 1000; }
    c.last_venture = new Date(now).toISOString();
    return { mon: mon, terrain: terrain, out: strip(out), r: r, before: before };
  }
  function habitSlots(c) { return isOwner(c) ? 12 : Math.min(12, 4 + Math.floor(c.level / 10)); }
  function refreshTitles(c, roster) {
    if (isOwner(c)) return;
    var k = SYS.kit(c), list = (roster || []).map(function (p) { return String(p.id) === String(c.id) ? c : p; });
    if (!list.some(function (p) { return String(p.id) === String(c.id); })) list.push(c);
    var t = SYS.titles(c, list);
    t.forEach(function (x) { if (k.everTitles.indexOf(x.id) < 0) k.everTitles.push(x.id); });
    k.titles = t;
  }

  /* ───── the actions ─────
     ctx: { now, rnd, world: {count}, roster: [rows] (for titles), foe: row (for duels), judged: recipe from an AI reader (optional) } */
  function run(me, action, a, ctx) {
    a = a || {}; ctx = ctx || {};
    var now = ctx.now || Date.now(), rnd = ctx.rnd || Math.random, world = ctx.world || { count: 0 };
    var c = me, k = SYS.kit(c), owner = isOwner(c), res = {};
    switch (action) {
      case 'create': fail('Characters are created with ACT.create.');
      case 'prefs': {
        if (a.look !== undefined) k.look = cleanLook(a.look, c);
        if (a.habits !== undefined) { k.habits = cleanHabits(a.habits); if (k.habits.length > habitSlots(c)) fail('You can hold ' + habitSlots(c) + ' habits at your level.'); }
        if (a.pet !== undefined) k.pet = clamp(a.pet | 0, 0, Math.max(0, k.tamed.length - 1));
        if (a.petOn !== undefined) k.petOn = !!a.petOn;
        if (a.hideSteps !== undefined) k.hideSteps = !!a.hideSteps;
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
      case 'alloc': if (owner || SYS.STATS.indexOf(a.stat) < 0 || !SYS.alloc(c, a.stat, a.d > 0 ? 1 : -1)) fail('Cannot move that point.'); break;
      case 'body': if (owner || !SYS.spendBody(c)) fail('No SP to spend.'); break;
      case 'node': { var st = SYS.nodeState(c, a.tree, a.i | 0); if (owner || !st.ok) fail(st.why || 'Cannot learn that.'); SYS.buyNode(c, a.tree, a.i | 0); break; }
      case 'second': {
        var s2 = a.school;
        if (owner || c.school2 || !SCH[s2] || s2 === c.affinity || s2 === 'Divine' || world.count < 1 || c.level < 5) fail('You cannot take a second magic type yet.');
        c.school2 = s2; c.skills = (c.skills || []).concat(schoolSkills(s2, false, c.alias)); break;
      }
      case 'gate': { var g = SYS.gate(c); if (!SYS.passGate(c)) fail('The bottleneck holds.'); res.level = g.level; break; }
      case 'claim': { var cb = SYS.claimBounty(c, a.id); if (!cb) fail('Nothing to claim.'); res = cb; break; }
      case 'hunt': {
        rest(c, now); var z = zoneOf(a.zone); if (z.safe) fail('Nothing to hunt in the City.');
        cool(c, 'hunt', now);
        res = huntIn(c, z, now, rnd, world); break;
      }
      case 'spar': {
        var md = D.monks[a.monk | 0]; if (!md) fail('No such monk.');
        cool(c, 'spar', now);
        var monk = monkAt(md, c), o2 = SYS.fight(JSON.parse(JSON.stringify(c)), JSON.parse(JSON.stringify(monk)), { terrain: 'city', rnd: rnd });
        var win = o2.result === 'win', r2 = { gained: 0 };
        if (!owner) {
          masteryFrom(c, o2);
          Object.keys(o2.A.used).forEach(function (id) { SYS.skillXp(c, id, o2.A.used[id] * SYS.skNeed((k.sk[id] || { lv: 1 }).lv) / 14); });
          if (win) r2 = SYS.addXp(c, SYS.needAt(c.level) * .04);
        }
        SYS.tally(c, o2);
        res = { foe: monk, out: strip(o2), r: r2 }; break;
      }
      case 'duel': {
        var foe = ctx.foe; if (!foe || String(foe.id) === String(c.id)) fail('No one to duel.');
        cool(c, 'duel', now);
        var o3 = SYS.fight(JSON.parse(JSON.stringify(c)), JSON.parse(JSON.stringify(foe)), { terrain: 'city', rnd: rnd });
        var w3 = o3.result === 'win', gain = w3 ? 30 + Math.min(foe.level, 998) * 5 : 8;
        if (!owner) { SYS.addXp(c, gain); masteryFrom(c, o3); }
        c.wins = (c.wins || 0) + (w3 ? 1 : 0); c.losses = (c.losses || 0) + (w3 ? 0 : 1);
        SYS.tally(c, o3);
        res = { foe: foe, out: strip(o3), gain: gain }; break;
      }
      case 'storm': {
        if (owner) fail('Storms bend around you.');
        if (k.stormSeen != null && k.stormSeen >= world.count) fail('No storm is raging.');
        cool(c, 'storm', now);
        if (k.stormSeen == null || !a.stand) { k.stormSeen = world.count; res = { sheltered: true }; break; }
        var beast = SYS.stormBeast(c, world.count), o4 = SYS.fight(JSON.parse(JSON.stringify(c)), beast, { terrain: 'city', rnd: rnd });
        k.stormSeen = world.count; if (o4.result === 'win') SYS.stormSurvived(c);
        SYS.tally(c, o4);
        res = { foe: beast, out: strip(o4) }; break;
      }
      case 'train': {
        if (owner) fail('Gods do not drill.');
        cool(c, 'train', now);
        var tr = SYS.train(c, String(a.skill || ''), clamp(+a.acc || 0, 0, 1)); if (!tr) fail('No such skill.');
        res = tr; break;
      }
      case 'lift': {
        if (owner) fail('The stone would not survive you.');
        cool(c, 'lift', now);
        res = SYS.lift(c, clamp(+a.acc || 0, 0, 1)); break;
      }
      case 'explore': {
        rest(c, now); var ze = zoneOf(a.zone); if (ze.safe) fail('You know the City by heart.');
        cool(c, 'explore', now);
        res = SYS.explore(c, ze, rnd); c.last_venture = new Date(now).toISOString();
        if (res.kind === 'ambush') res.hunt = huntIn(c, ze, now, rnd, world);
        break;
      }
      case 'judge': { // read a description into a recipe and check it (nothing is saved)
        var recipe = ctx.judged || PHYS.parse(c, String(a.text || '').slice(0, 600));
        if (a.recipe) recipe = a.recipe;
        res = PHYS.check(c, recipe, a.text); res.recipe = res.recipe || recipe; return { me: c, res: res, nosave: true };
      }
      case 'bind': {
        cool(c, 'forge', now);
        var chk = PHYS.check(c, a.recipe || PHYS.parse(c, String(a.text || '')), String(a.text || ''));
        if (!chk.ok) fail(chk.why[0]);
        if (k.forged.length >= SYS.slots(c)) fail('No free slot: master a tree to its fourth node for another.');
        var spell = PHYS.toSpell(String(a.name || '').trim() || 'Unnamed', a.text, chk);
        k.forged.push(spell); res = { spell: spell }; break;
      }
      case 'unbind': {
        var i = a.i | 0; if (!k.forged[i]) fail('No such spell.');
        k.forged.splice(i, 1);
        var sk = {}; Object.keys(k.sk).forEach(function (id) { var m = /^f:(\d+)$/.exec(id); if (!m) { sk[id] = k.sk[id]; return; } var n = +m[1]; if (n < i) sk[id] = k.sk[id]; else if (n > i) sk['f:' + (n - 1)] = k.sk[id]; });
        k.sk = sk; break;
      }
      case 'titles': refreshTitles(c, ctx.roster); res = { titles: k.titles }; break;
      default: fail('Unknown action.');
    }
    if (ctx.roster && action !== 'titles') refreshTitles(c, ctx.roster);
    guard(c);
    return { me: c, res: res };
  }
  function create(id, alias, pick) {
    alias = String(alias || '').trim();
    if (!ALIAS_RE.test(alias)) fail('That alias will not do.');
    pick = pick || {};
    if (!isOwner({ alias: alias })) {
      if (!SCH[pick.school] || pick.school === 'Divine') fail('Choose a magic type.');
      if (!validPick(pick.species, pick.origin)) fail('That species cannot start there.');
    }
    var c = newCharacter(alias, { species: pick.species || 'Human', origin: pick.origin || 'The Main Continent', school: pick.school || 'Kinetic', tree: pick.tree, look: pick.look });
    c.id = id;
    return guard(c);
  }
  var ACTIONS_WITH_ROSTER = { hunt: 1, spar: 1, duel: 1, storm: 1, lift: 1, titles: 1 };

  root.ELY_ACT = { run: run, create: create, monkAt: monkAt, habitSlots: habitSlots, guard: guard, newCharacter: newCharacter, schoolSkills: schoolSkills, validPick: validPick, hash: hash, cleanLook: cleanLook,
    OWNER_STATS: OWNER_STATS, OWNER_SKILLS: OWNER_SKILLS, COOL: COOL, ALIAS_RE: ALIAS_RE, ACTIONS_WITH_ROSTER: ACTIONS_WITH_ROSTER };
})(typeof window !== 'undefined' ? window : globalThis);
