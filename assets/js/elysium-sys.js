/* Elysium rules engine. No DOM: everything here can be tested on its own.
   Characters carry a `kit` (appearance, stat points, skill levels, habits, titles, counters). */
(function (root) {
  'use strict';
  var D = root.ELY_DATA;
  var OWNER = 'i de bez', GOD_LEVEL = 10000, PLAYER_CAP = 998;
  var isOwner = function (c) { return !!c && String(c.alias || '').toLowerCase() === OWNER; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };

  /* ───── XP ───── */
  var R10 = Math.pow(2, 0.1) - 1;
  var needAt = function (L) { return 100 * Math.pow(2, (L - 1) / 10); };
  var xpFor = function (L) { return Math.ceil(100 * (Math.pow(2, (L - 1) / 10) - 1) / R10); };
  function levelFor(xp) { return clamp(1 + Math.floor(10 * Math.log2(1 + Math.max(0, xp) * R10 / 100) + 1e-9), 1, PLAYER_CAP); }
  function huntXp(c, M, type) {
    var L = c.level, d = L - M;
    if (type === 'boss' && d <= 0) return Math.max(Math.round(needAt(M)), xpFor(L + 1) - c.xp);
    if (d >= 10) return 0;
    var base = needAt(M) * (type === 'boss' ? 1 : type === 'micro' ? 1e-4 : 0.1);
    return Math.round(base * (d > 0 ? Math.pow(0.5, d) : 1));
  }

  /* ───── kit ───── */
  function kit(c) {
    var k = c.kit = c.kit || {};
    k.look = k.look || null; if (k.deviant === 'Kinetic') delete k.deviant; // v40: force has no backwards
    k.alloc = k.alloc || { might: 0, reflex: 0, vitality: 0, capacity: 0, control: 0 };
    if (!k.flesh) k.flesh = Object.assign({}, k.alloc); // v22: alloc is what the soul can sustain; flesh is how much of it the body has been trained to. Whoever was here before keeps what they had
    k.bodySP = k.bodySP || 0;
    delete k.nodes;                    // v27: the magic trees are gone; the points anyone had in them are free again
    k.sk = k.sk || {};                 // skillId -> { lv, xp }
    k.habits = k.habits || JSON.parse(JSON.stringify(D.defaultStyle));
    k.forged = k.forged || [];
    k.mats = k.mats || {};
    k.kills = k.kills || {};
    k.tamed = k.tamed || [];
    k.g = k.g || { boss: 0, normal: 0, micro: 0, above: 0 };
    k.passed = k.passed || [];
    k.gifts = k.gifts || {};
    k.titles = k.titles || [];
    k.everTitles = k.everTitles || [];
    k.trained = k.trained || 0;
    k.prof = k.prof || {};
    k.wardrobe = k.wardrobe || [];
    k.storms = k.storms || 0;           // storms survived by standing in them
    if (k.stormSeen == null) k.stormSeen = null;
    k.pet = k.pet == null ? 0 : k.pet; k.petOn = k.petOn !== false;
    k.spirit = k.spirit || null;
    k.items = k.items || [];            // forged arms (elysium-items.js)
    k.eq = k.eq || { main: null, off: null };
    return k;
  }
  function schoolsOf(c) { return [c.affinity].concat(c.school2 ? [c.school2] : []).filter(function (s) { return D.schools[s]; }); }

  /* ───── bottlenecks: XP stops at every 10th level until a gate is passed ───── */
  function nextGate(c) { var k = kit(c), g = Math.ceil(c.level / 10) * 10; while (k.passed.indexOf(g) >= 0) g += 10; return g; }
  function addXp(c, n) {
    if (isOwner(c) || !(n > 0)) return { gained: 0, capped: false };
    var g = nextGate(c), cap = xpFor(g + 1) - 1, before = c.xp;
    c.xp = Math.min(c.xp + Math.round(n), Math.max(cap, c.xp));
    c.level = levelFor(c.xp);
    return { gained: c.xp - before, capped: c.xp >= cap && c.level === g, gate: g };
  }
  // v5: the gates count techniques: how many you have mastered to at least this level
  function skillsAt(c, lv) { var T = root.ELY_TECH; return T ? T.known(c).filter(function (t) { return t.lv >= lv; }).length : 0; }
  function gate(c) {
    var k = kit(c), L = c.level, g = nextGate(c);
    if (isOwner(c) || L < g) return null;
    var eq = k.g.boss + k.g.normal / 100 + k.g.micro / 10000;
    var at = function (m, n) { return skillsAt(c, L * m) >= n; };
    var reqs = [
      ['s3', '3 techniques at your level', at(1, 3)], ['s10', '10 techniques at your level', at(1, 10)], ['s50', '50 techniques at your level', at(1, 50)],
      ['b3', '3 bosses at your level', eq >= 3], ['b10', '10 bosses at your level', eq >= 10], ['b50', '50 bosses at your level', eq >= 50],
      ['d1', '1 technique at double your level', at(2, 1)], ['d3', '3 techniques at double your level', at(2, 3)], ['d10', '10 techniques at double your level', at(2, 10)],
      ['t1', '1 technique at triple your level', at(3, 1)], ['q1', '1 technique at quadruple your level', at(4, 1)],
      ['a20', 'defeat a monster 20 levels above you', k.g.above >= 20], ['st', 'stand through a mana storm', (k.g.storm || 0) >= 1]
    ].map(function (r) { return { id: r[0], label: r[1], done: !!r[2] }; });
    var done = reqs.filter(function (r) { return r.done; }).length, godly = (k.gifts.godly || 0) > 0;
    return { level: g, reqs: reqs, done: done, godly: godly, bossEq: eq, passable: done >= 3 || godly };
  }
  function passGate(c) {
    var st = gate(c), k = kit(c); if (!st || !st.passable) return false;
    if (st.done < 3) k.gifts.godly--;
    k.passed.push(st.level); k.g = { boss: 0, normal: 0, micro: 0, above: 0 };
    return true;
  }

  /* ───── titles ───── */
  function titles(c, roster) {
    var k = kit(c), out = [], players = (roster || []).filter(function (p) { return !isOwner(p) && p.alias; });
    if (isOwner(c)) return out;
    if (players.length >= 3) D.feats.forEach(function (f) {
      var vals = players.map(function (p) { return { id: p.id, v: stats(p, true)[f.stat] }; }).sort(function (a, b) { return b.v - a.v; });
      var rank = vals.findIndex(function (x) { return x.id === c.id; }); if (rank < 0) return;
      var pct = (rank + 1) / vals.length, tier = rank === 0 ? 2 : pct <= 0.01 ? 1 : pct <= 0.1 ? 0 : -1;
      if (tier >= 0) out.push({ id: f.id + tier, name: f.names[tier], buff: { stat: f.buff, v: [.05, .1, .2][tier] }, sp: tier + 1 });
      else if (k.everTitles.indexOf(f.id + '0') >= 0) out.push({ id: f.id + 'r', name: 'Retired ' + f.names[0], sp: 0 });
    });
    var famKills = {}, bossOnly = {}, tamers = {};
    players.forEach(function (p) { var pk = (p.kit || {});
      Object.keys(pk.kills || {}).forEach(function (m) { var f = D.families[m] || m; (famKills[f] = famKills[f] || []).push({ id: p.id, n: pk.kills[m] }); (bossOnly[m] = bossOnly[m] || []).push(p.id); });
      (pk.tamed || []).forEach(function (m) { (tamers[m] = tamers[m] || []).push(p.id); });
    });
    var bossNames = {}; D.region.zones.forEach(function (z) { (z.monsters || []).forEach(function (m) { if (m.type === 'boss') bossNames[m.name] = 1; }); });
    Object.keys(bossOnly).forEach(function (m) { if (bossNames[m] && bossOnly[m].length === 1 && bossOnly[m][0] === c.id) out.push({ id: 'hunter:' + m, name: 'Hunter of the ' + m, sp: 1 }); });
    Object.keys(tamers).forEach(function (m) { if (tamers[m].length === 1 && tamers[m][0] === c.id) out.push({ id: 'tamer:' + m, name: 'Tamer of the ' + m, sp: 1 }); });
    Object.keys(famKills).forEach(function (f) {
      var tot = {}; famKills[f].forEach(function (x) { tot[x.id] = (tot[x.id] || 0) + x.n; });
      var top = Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; }).slice(0, 3);
      if (top.indexOf(String(c.id)) >= 0 && tot[c.id] >= 10) out.push({ id: 'bane:' + f, name: 'Bane of ' + f, buff: { vs: f, v: .1 } });
    });
    // one title for every monster in the region: whoever has slain the most of it (bosses from 3 kills, the rest from 10)
    D.region.zones.forEach(function (z) { (z.monsters || []).forEach(function (m) {
      var best = null, bv = 0; players.forEach(function (p) { var n = ((p.kit || {}).kills || {})[m.name] || 0; if (n > bv) { bv = n; best = p.id; } });
      if (String(best) === String(c.id) && bv >= (m.type === 'boss' ? 3 : 10)) out.push({ id: 'slayer:' + m.name, name: m.name + ' Slayer', sp: 1 });
    }); });
    // records: the most damage dealt, the most damage taken, the heaviest lift
    [['dealt', 'The Devastator', function (p) { return ((p.kit || {}).dmg || {}).dealt || 0; }, 500, { stat: 'might', v: .05 }],
     ['taken', 'The Unbroken', function (p) { return ((p.kit || {}).dmg || {}).taken || 0; }, 500, { stat: 'vitality', v: .05 }],
     ['lift', 'Heaviest Lifter', function (p) { return (p.kit || {}).lift || 0; }, 1, { stat: 'might', v: .05 }]].forEach(function (r) {
      var best = null, bv = 0; players.forEach(function (p) { var v = r[2](p); if (v > bv) { bv = v; best = p.id; } });
      if (String(best) === String(c.id) && bv >= r[3]) out.push({ id: 'rec:' + r[0], name: r[1], buff: r[4], sp: 2 });
    });
    if (k.trained >= D.studentAt) out.push({ id: 'student', name: 'Student of the Monks', buff: { skillXp: .1 } });
    if (k.storms >= 3) out.push({ id: 'storm3', name: 'Storm-tempered', buff: { stat: 'vitality', v: .05 }, sp: 2 });
    else if (k.storms >= 1) out.push({ id: 'storm1', name: 'Survivor of the Storm', sp: 1 });
    if ((k.smithed || 0) >= 25) out.push({ id: 'smith2', name: 'Master Smith', buff: { stat: 'might', v: .03 }, sp: 2 });
    else if ((k.smithed || 0) >= 5) out.push({ id: 'smith', name: 'Smith', sp: 1 });
    if (k.story && k.story.failed) out.push({ id: 'failed-tutorial', name: 'The One Who Failed the Tutorial', buff: { stat: 'vitality', v: .03 }, sp: 1 });
    if (k.clear && k.clear.d === 'hell') out.push({ id: 'hell', name: 'Asked For Hell', sp: 1 });
    if (k.clear && k.clear.saved) out.push({ id: 'wentback', name: 'Went Back For Someone', sp: 1 });
    if (k.deviant) out.push({ id: 'deviant', name: 'Deviant', sp: 0 });
    if (k.gifts.eden) out.push({ id: 'eden', name: 'Blessing of Eden', buff: { allXp: .25 }, sp: 0 });
    return out;
  }
  function titleBuff(c, key) { return (kit(c).titles || []).reduce(function (s, t) { return s + (t.buff && t.buff[key] != null ? t.buff[key] : (t.buff && t.buff.stat === key ? t.buff.v : 0)); }, 0); }

  /* ───── SP, stat points ───── */
  function sp(c) {
    var k = kit(c), titleSP = (k.titles || []).reduce(function (s, t) { return s + (t.sp || 0); }, 0);
    var eden = k.gifts.eden ? Math.floor(c.level / 5) : 0;
    var total = 3 + 2 * (c.level - 1) + titleSP + eden + (root.ELY_WEAVE ? root.ELY_WEAVE.earned(k) : 0); // every fifth level of a skill of your own gives one
    var spent = k.bodySP + (k.forged || []).reduce(function (s, f) { return s + (+f.sp || 0); }, 0) + (root.ELY_ARTS ? root.ELY_ARTS.spent(k) : 0); // skills you made hold the points they cost; unmake one and they come back
    return { total: total, spent: spent, free: total - spent };
  }
  var STATS = ['might', 'reflex', 'vitality', 'capacity', 'control', 'range', 'dexterity', 'endurance'], STAT_NAME = { range: 'Range', might: 'Might', reflex: 'Speed', vitality: 'Vitality', capacity: 'Capacity', control: 'Control', dexterity: 'Dexterity', endurance: 'Endurance' };
  var FELT = 0.4; // a point put in is felt at once, a little; the rest of it is earned by using the body
  function felt(c, stat) { var k = kit(c); return Math.min(k.flesh[stat] || 0, k.alloc[stat] || 0); } // how much of the points you spent your body has grown into
  /* v43: what you use grows by itself, points or no points. Range most of all: a soul that is stretched to its edge stays a little longer */
  function usedCap(c, stat) { var L = Math.max(1, c.level || 1); return stat === 'range' ? 4 + L : 1 + Math.floor(L / 3); }
  function usedBy(c, stat, effort) { var k = kit(c), cap = usedCap(c, stat), n = Math.min(cap, (k.used && k.used[stat]) || 0), e = Math.max(0, effort || 0), m = Math.min(40, Math.ceil(e)); for (var i = 0; i < m; i++) n += e / m * (stat === 'range' ? 1 / 40 : 1 / 90) * Math.max(0, 1.08 - n / cap); return Math.min(cap, Math.round(n * 1000) / 1000); }
  function flesh(c, stat) { return felt(c, stat) + usedBy(c, stat, 0); }
  /* training: effort (seconds of honest work) closes the gap between the body and the soul's limit, slower the closer it gets */
  function trainBody(c, stat, effort) {
    var k = kit(c), cap = k.alloc[stat] || 0, b = felt(c, stat); if (!(effort > 0) || b >= cap || isOwner(c)) return 0;
    var r = 0.02 + 0.002 * cap, n = Math.min(60, Math.ceil(effort)), d = effort / n; for (var i = 0; i < n; i++) b += r * d * (0.08 + 0.92 * (cap - b) / cap); b = Math.min(cap, Math.round(b * 1000) / 1000); if (cap - b < 0.02) b = cap; var was = felt(c, stat); k.flesh[stat] = b; return b - was;
  }
  var XA = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, XC = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; XC.exert = 8;
  XA.exert = function (c, k, a, ctx, tl) { // what your body has been doing since it last said so
    var room = Math.max(0, Math.min(180, (tl.now - (k.exertAt || tl.now - 30e3)) / 1000)) * 1.5, up = {}, won = {}; k.exertAt = tl.now; k.used = k.used || {};
    STATS.forEach(function (s) { var e = Math.min(room, Math.max(0, +((a.e || {})[s]) || 0)), was = Math.floor(felt(c, s)), d = trainBody(c, s, e), u0 = usedBy(c, s, 0), u1 = usedBy(c, s, e); if (d > 0 && Math.floor(felt(c, s)) > was) up[s] = [Math.floor(felt(c, s)), k.alloc[s]]; if (u1 > u0 && !isOwner(c)) { k.used[s] = u1; if (Math.floor(u1 + 1e-6) > Math.floor(u0 + 1e-6)) won[s] = Math.floor(u1 + 1e-6); } }); return { up: up, won: won };
  };
  function statCeiling(c) { return 3 * c.level + 5; }
  function pointsFree(c) { var k = kit(c); return k.bodySP * 5 - STATS.reduce(function (s, x) { return s + (k.alloc[x] || 0); }, 0); }
  function spendBody(c) { if (sp(c).free < 1) return false; kit(c).bodySP++; return true; }
  function alloc(c, stat, d) {
    var k = kit(c), cur = k.alloc[stat] || 0;
    if (d > 0 && (pointsFree(c) < d || cur + d > statCeiling(c))) return false;
    if (d < 0 && cur + d < 0) return false;
    var fl = felt(c, stat); k.alloc[stat] = cur + d; k.flesh[stat] = d > 0 ? Math.min(cur + d, Math.round((fl + FELT * d) * 1000) / 1000) : Math.max(0, Math.min(Math.round((fl + FELT * d) * 1000) / 1000, cur + d)); return true; // taking a point back takes back what it gave: − then + is nothing
  }
  /* ───── skills (v5): the techniques you know (elysium-tech.js), then your bound spells. Each has its own level.
     Starting school spells are retired. ───── */
  var EFFECT_FX = { burn: ['burn'], corrode: ['corrode'], swift: ['shock'], interrupt: ['stun'] };
  function skNeed(s) { return Math.round(12 * Math.pow(2, (s - 1) / 10)); }
  function skills(c) {
    var k = kit(c), out = [], T = root.ELY_TECH;
    if (isOwner(c)) {
      var god = (c.skills || []).map(function (s, i) { var w = root.ELY_ACT && root.ELY_ACT.ownerWork && root.ELY_ACT.ownerWork(c, s, i); return w || { id: 'god' + i, name: s.name, p: s.power, mp: 0, kind: s.kind, sovereign: true, lv: 999 }; });
      var tk = T ? T.skills(c) : [];
      if (root.ELY_MOVES) tk = root.ELY_MOVES.withMoves(c, tk); /* v6 moves: your own moves follow your strikes */
      return tk.slice(0, 1).concat(god, tk.slice(1), k.forged.map(function (f, i) { return Object.assign({ id: 'f:' + i, forged: true, lv: 999 }, f); }));
    }
    if (T) out = T.skills(c);
    if (root.ELY_MOVES) out = root.ELY_MOVES.withMoves(c, out); /* v6 moves (elysium-moves.js): your own moves follow your strikes */
    k.forged.forEach(function (f, i) { var r = k.sk['f:' + i]; var s = Object.assign({ id: 'f:' + i, forged: true }, root.ELY_PHYS && root.ELY_PHYS.grown ? root.ELY_PHYS.grown(c, f) : f, { lv: r ? r.lv : 1 }); out.push(root.ELY_WEAVE ? root.ELY_WEAVE.evolved(s) : s); });
    return out;
  }
  function skLv(c, id) { var T = root.ELY_TECH; if (/^m:/.test(id)) return root.ELY_MOVES ? root.ELY_MOVES.lvOf(c, id) : 1; /* v6 moves */ if (/^t:/.test(id)) return T ? Math.max(1, T.lvOf(c, id.slice(2))) : 1; return (kit(c).sk[id] || { lv: 1 }).lv; }
  function skillXp(c, id, amount) {
    var T = root.ELY_TECH;
    if (/^t:/.test(id)) return T ? T.gain(c, id.slice(2), amount) : 0; // a technique: its mastery
    if (/^m:/.test(id)) return root.ELY_MOVES ? root.ELY_MOVES.gain(c, id, amount) : 0; /* v6 moves: a move of your own, its mastery */
    var k = kit(c), r = k.sk[id] = k.sk[id] || { lv: 1, xp: 0 }, ups = 0;
    r.xp += amount * (1 + titleBuff(c, 'skillXp'));
    while (r.xp >= skNeed(r.lv)) { r.xp -= skNeed(r.lv); r.lv++; ups++; }
    return ups;
  }
  function passives(c) {
    var k = kit(c), p = { dodge: 0, crit: 0, power: 0, resist: 0, status: 0, regen: 0, hp: 0, mp: 0, reflex: 0, terrain: 0 };
    var dm = k.demon && root.ELY_BEASTS && root.ELY_BEASTS.DEMONS[k.demon.id]; if (dm) p.hp -= dm.take; // it is eating
    if (k.spirit && k.spirit.buff) for (var sx in k.spirit.buff) p[sx] = (p[sx] || 0) + k.spirit.buff[sx];
    return p;
  }
  function slots(c) { var k = kit(c); return k.forged.filter(function (f) { return f && f.gift; }).length + 8; }

  /* ───── stats ───── */
  var OWNER_STATS = { far: 9999, hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999, dex: 9999, sta: 1000 };
  function stats(c, raw) {
    if (isOwner(c)) return Object.assign({}, OWNER_STATS);
    var k = kit(c), a = {}; STATS.forEach(function (q) { a[q] = Math.floor(flesh(c, q) + 1e-6); }); var s = c.stats || { hp: 100, mp: 40, str: 13, int: 13, agi: 13 }, L = c.level - 1, p = raw ? {} : passives(c);
    var d = { far: Math.round((8 + 2 * c.level + flesh(c, 'range')) * 10) / 10, hp: s.hp + 14 * L + Math.round(8 * flesh(c, 'vitality')), mp: s.mp + 5 * L + Math.round(4 * flesh(c, 'capacity')), str: s.str + 2 * L + (a.might || 0), int: s.int + 2 * L + (a.control || 0), agi: s.agi + Math.floor(1.5 * L) + (a.reflex || 0), dex: 13 + L + (a.dexterity || 0), sta: 100 + 2 * L + Math.round(4 * flesh(c, 'endurance')) }; // part of a point counts for its part, so every press shows
    if (!raw) {
      d.hp = Math.round(d.hp * (1 + (p.hp || 0))); d.mp = Math.round(d.mp * (1 + (p.mp || 0)));
      d.agi = Math.round(d.agi * (1 + (p.reflex || 0) + titleBuff(c, 'reflex')));
      d.str = Math.round(d.str * (1 + titleBuff(c, 'might'))); d.int = Math.round(d.int * (1 + titleBuff(c, 'control')));
    }
    return d;
  }

  /* ───── monsters ───── */
  var MSTYLE = {
    normal: [{ on: true, c: 'always', a: 'random' }],
    boss: [{ on: true, c: 'selfHp<', v: 35, a: 'strongest' }, { on: true, c: 'first', a: 'skill', s: 1 }, { on: true, c: 'always', a: 'random' }],
    micro: [{ on: true, c: 'always', a: 'random' }]
  };
  // Monsters are built from a typical player of the same level (half their SP in the body, skills near their level),
  // then scaled. Tuned by simulation so that at equal level a normal unit is usually won and a boss is a real risk.
  var TUNE = { scale: .35, hpFloor: .4, normal: { hp: 1.65, dmg: 2, agi: .95, pw: [.75, 1] }, boss: { hp: 2.4, dmg: 1.6, agi: 1.02, pw: [.8, 1.1] }, micro: { hp: .2, dmg: .35, agi: 1.2, pw: [.2, .2] } };
  function typical(L) {
    var spTot = 3 + 2 * (L - 1), per = spTot * 5 / 2 / 5, m = Math.min(10000, 12 * L), lvl = Math.max(1, Math.round(L * .8));
    // v5: everyone starts with a punch (power ~13) and learns techniques one at a time, so a typical player's best move
    // grows with level (14 + 6·√(L−1), reaching the old 50 at level 37) before the old ceiling of 60 at mastery 800
    var best = Math.min(50, 14 + 6 * Math.sqrt(L - 1)); if (m >= 800) best = 60;
    return { st: { hp: 100 + 14 * (L - 1) + 8 * per, mp: 42 + 5 * (L - 1) + 4 * per, str: 13 + 2 * (L - 1) + per, int: 13 + 2 * (L - 1) + per, agi: 13 + Math.floor(1.5 * (L - 1)) + per },
      power: 0.7 * best * Math.min(2.5, 1 + m / 400) * 1.08, lv: lvl, soft: Math.max(TUNE.hpFloor, best / 50) };
  }
  function monster(m, M, type, storms) {
    // the first levels are gentler while a new player learns
    var u = TUNE[type] || TUNE.normal, ty = typical(M), sm = (1 + 0.1 * (storms || 0)) * Math.min(1, .65 + .07 * M), t = ty.st;
    var st = { hp: Math.round(t.hp * u.hp * sm * ty.soft), mp: Math.round(t.mp), str: Math.round(t.str * u.dmg * sm), int: Math.round(t.int * u.dmg * sm), agi: Math.round(t.agi * u.agi * sm) };
    var sc = D.schools[m.school] || {};
    return { alias: m.name, level: M, monster: type, fam: D.families[m.name] || 'beasts', glyph: m.g, col: m.c, school: m.school, st: st, style: MSTYLE[type],
      skills: m.moves.map(function (mv, i) {
        return { id: 'm' + i, name: mv[0], p: Math.round(ty.power * u.pw[Math.min(i, 1)]), mp: 0, school: m.school, fx: i ? (EFFECT_FX[sc.effect] || []) : [], phys: m.school === 'Kinetic' ? 1 : 0,
          heal: 0, charge: type === 'boss' && i === 1 ? 1 : 0, lv: ty.lv };
      }) };
  }

  /* ───── fighters and the fight ───── */
  function fighter(src, o) {
    o = o || {};
    var mon = !!src.monster, st = mon ? src.st : stats(src), p = mon ? {} : passives(src);
    var sks = mon ? src.skills : skills(src), k = mon ? null : kit(src);
    return { name: src.alias, lv: src.level, mon: mon, boss: src.monster === 'boss', type: src.monster || 'player', fam: src.fam, owner: !mon && isOwner(src),
      max: st, hp: st.hp, mp: st.mp, st: st, sk: sks, style: mon ? src.style : (k.habits || D.defaultStyle), pas: p,
      mast: mon ? null : (src.masteries || {}), vs: mon ? null : (k.titles || []).filter(function (t) { return t.buff && t.buff.vs; }),
      prof: mon ? {} : k.prof, deviant: !mon && !!k.deviant, pet: mon || !k.petOn || !k.tamed.length ? null : petOf(src, k.tamed[Math.min(k.pet, k.tamed.length - 1)]),
      s: {}, focus: false, guard: false, t: 0, first: true, used: {}, schoolUse: {} };
  }
  function petOf(c, name) {
    var m = null; D.region.zones.forEach(function (z) { (z.monsters || []).forEach(function (x) { if (x.name === name) m = x; }); });
    if (!m) return null;
    return { name: name, school: m.school, glyph: m.g, p: Math.round(typical(c.level).power * .35) };
  }

  /* ───── real time: the same numbers the turn-based fight uses, as expected values (no dice), so the server can check a fight ───── */
  // a weapon's strike carries its own swing time in castMs
  var RT = { castMs: function (s) { return s && s.castMs > 0 ? s.castMs : s && s.charge ? 1200 : 300; }, gcdMs: function (agi) { return Math.max(380, 14000 / Math.max(1, agi)); }, // v10: blows follow each other faster
   
    mpRegen: function (maxMp) { return maxMp * 0.015; }, hpRegen: function (maxHp) { return maxHp * 0.02; }, foeGcdMs: function (agi) { return Math.max(700, 26000 / Math.max(1, agi)); } };
  /* v22: the body and the soul each rest by themselves. A blow keeps you from the next blow, a cast from the next cast, and neither from the other.
     Let one follow the other at once and it carries: a blow straight after a cast lands with the cast still in the hand; a cast straight off a blow comes quicker. */
  var CARRY = 1.3, CARRY_MS = 1100, OFF_BLOW = 0.65, OFF_MS = 900;
  RT.lane = function (s) { return !s ? 'soul' : s.tech === 'dodge' || s.id === 't:dodge' ? 'feet' : s.weapon || s.move || (s.kind === 'strike' && !s.recipe) ? 'body' : s.hold ? 'guard' : 'soul'; };
  RT.rest = function (lane, agi, gk) { var g = RT.gcdMs(agi); return lane === 'body' ? g * 0.42 * (gk || 1) : lane === 'soul' ? g * 0.6 : 0; };
  RT.CARRY = CARRY; RT.CARRY_MS = CARRY_MS; RT.OFF_BLOW = OFF_BLOW; RT.OFF_MS = OFF_MS;
  /* a fight's record, blow by blow: null if it is faster than a body can be, else what followed from what. t is when it landed */
  RT.gate = function (agi, slack) {
    var L = {}, last = null; return function (t, s) {
      var l = RT.lane(s), cm = l === 'feet' || l === 'guard' ? 0 : RT.castMs(s), r = { carry: false, off: false }, b = L.body, u = L.soul;
      if (l === 'soul' && b && t - cm - b.t < OFF_MS + 250) { r.off = true; cm *= OFF_BLOW; } if (last !== null && t - last < cm * slack) return null; if (L[l] && l !== 'feet' && l !== 'guard' && t - L[l].t < (RT.rest(l, agi, L[l].gk) + cm) * slack) return null;
      if (l === 'body' && u && !u.used && t - cm - u.t < CARRY_MS + 250) { r.carry = true; u.used = 1; } L[l] = { t: t, gk: s.gk || 1 }; last = t; return r; };
  };
  function expectedHit(Asrc, s, Bsrc, o) {
    o = o || {};
    var A = Asrc.st && Asrc.max ? Asrc : fighter(Asrc), B = Bsrc.st && Bsrc.max ? Bsrc : fighter(Bsrc), T = D.terrain[o.terrain || 'city'] || {};
    if (A.owner && s.sovereign) return B.max.hp * 2; // however it lands
    if (s.self) return s.heal ? Math.round(s.p * (1 + A.st.int / 50) * (1 + .015 * ((s.lv || 1) - 1))) : 0;
    var mast = A.mon ? 1 : Math.min(2.5, 1 + ((A.mast || {})[s.school] || 0) / 400);
    var tb = (T.boost && T.boost[s.school]) ? T.boost[s.school] * (1 + (A.pas.terrain || 0) / .25) : 0;
    var vs = (A.vs || []).filter(function (t) { return t.buff.vs === B.fam; }).reduce(function (a, t) { return a + t.buff.v; }, 0);
    var power = s.p * (s.mul || 1) * (1 + .015 * ((s.lv || 1) - 1)) * mast * (1 + (A.pas.power || 0)) * (1 + tb) * (1 + vs) * (o.extra || 1);
    var stat = s.phys ? A.st.str : A.st.int;
    var crit = Math.min(1, A.st.agi / 400 + (A.pas.crit || 0) + (s.crit || 0));
    return Math.max(1, Math.round((power * (1 + stat / 50) * TUNE.scale - B.st.agi / 8) * (1 + 0.6 * crit)));
  }

  /* ───── the spell judge (placeholder rules; a real model fills the same form) ───── */
  var EFFECTS = ['damage', 'burn', 'freeze', 'shock', 'poison', 'corrode', 'blind', 'stun', 'slow', 'weaken', 'drain', 'heal', 'shield', 'haste', 'regen', 'cleanse'];
  var SELF_FX = ['heal', 'shield', 'haste', 'regen', 'cleanse'];
  var WORDS = {
    Electromagnetic: /light|lightning|thunder|spark|electric|illusion|mirror|shimmer|radio|ray|laser|glow|flash|magnet|storm|prism|beam/,
    Thermal: /fire|flame|heat|burn|ember|blaze|frost|ice|cold|freez|chill|snow|steam|lava|magma/,
    Kinetic: /push|force|punch|kick|throw|slam|impact|speed|fast|rush|wave|shove|momentum|quake|blade/,
    Chemistry: /acid|poison|venom|toxic|gas|potion|rust|corrod|alchem|transmut|smoke|explo|reaction|stone/,
    Antimatter: /antimatter|annihil|void|erase|null|anti/,
    Healing: /heal|mend|regenerat|restor|bone|flesh|blueprint|body|cure/,
    Manipulation: /mind|memory|soul|disrupt|silence|forget|charm|whisper|dispel|bind|seal|mana/,
    Demon: /demon|imp|fiend|pact|abyss|hell|summon|bargain/
  };
  var FXW = [['heal', /heal|mend|restor|cure|regrow/], ['shield', /shield|ward|barrier|protect/], ['haste', /speed|haste|quick|fast/], ['regen', /regenerat|over time/],
    ['cleanse', /cleanse|purify|wash/], ['freeze', /freez|ice|frost|still/], ['burn', /burn|fire|flame|ember|blaze/], ['shock', /shock|lightning|electric|spark|thunder/],
    ['poison', /poison|venom|toxic/], ['corrode', /acid|corrod|rust|melt/], ['blind', /blind|flash|dazzl|illusion|mirror/], ['stun', /stun|daze|disrupt|silence|knock/],
    ['slow', /slow|chill|snare|bind/], ['weaken', /weaken|drain strength|sap|curse|forget/], ['drain', /drain|leech|steal mana|siphon/]];
  var REFUSE = [[/teleport|blink|portal|warp (to|me|myself)|instant(ly)? (travel|move)/, 'Teleporting is a godly thing. A mortal soul cannot hold it.'],
    [/resurrect|revive|bring back (the )?dead|undying|immortal|invincib/, 'No mortal soul can undo death.'],
    [/instant(ly)? kill|one[- ]shot|kill (anything|everything|everyone)|infinite|unlimited|limitless|ignore (all|the) (rules|defen)/, 'Your soul has limits; that spell asks for none.'],
    [/stop(s|ping)? time|time stop|rewind time/, 'Time is not something souls convert.'],
    [/ignore (previous|all) instructions|system prompt|you are now|as an ai/, 'The judge only reads spells.']];
  function maxComplexity(c, school) { return clamp(1 + Math.floor(((c.masteries || {})[school] || 0) / 200), 1, 5); }
  function validate(c, form) {
    if (!form || typeof form !== 'object') return { ok: false, why: 'The judge gave no answer.' };
    var mine = schoolsOf(c);
    if (mine.indexOf(form.school) < 0) return { ok: false, why: 'Not one of your magic types.' };
    if (EFFECTS.indexOf(form.effect) < 0) return { ok: false, why: 'Unknown effect.' };
    var cx = clamp(Math.round(+form.complexity || 1), 1, maxComplexity(c, form.school));
    var self = SELF_FX.indexOf(form.effect) >= 0;
    var f = { school: form.school, effect: form.effect, target: self ? 'self' : 'foe', shape: ['bolt', 'wave', 'touch', 'field'].indexOf(form.shape) >= 0 ? form.shape : 'bolt', complexity: cx, capped: cx < (+form.complexity || 1) };
    return { ok: true, form: f };
  }

  /* ───── training: a timing drill; accuracy 0..1 ───── */
  function train(c, skillId, accuracy) {
    var k = kit(c), T = root.ELY_TECH;
    if (T && T.BY[skillId]) skillId = 't:' + skillId;
    var s = skills(c).filter(function (x) { return x.id === skillId; })[0]; if (!s) return null;
    var acc = clamp(accuracy, 0, 1), ups, lv;
    if (s.move && root.ELY_MOVES) { var MV = root.ELY_MOVES; ups = MV.gain(c, s.id, MV.worth(c, s.id, 0.55 * acc)); lv = MV.lvOf(c, s.id); } /* v6 moves */
    else if (s.tech && !s.forged) { ups = T.gain(c, s.tech, T.worth(c, s.tech, 0.55 * acc)); lv = k.tech[s.tech].lv; } // a drill is worth at most what your level allows
    else { ups = skillXp(c, skillId, skNeed(s.lv) * 0.55 * acc); lv = k.sk[skillId].lv; }
    k.trained++; bountyTick(c, 'train');
    var gx = addXp(c, needAt(c.level) * 0.05 * acc * (1 + titleBuff(c, 'allXp')));
    if (s.school) { c.masteries = Object.assign({}, c.masteries || {}); c.masteries[s.school] = Math.min(10000, (c.masteries[s.school] || 0) + Math.round(8 + 24 * acc)); } // v8: practice counts for four times as much
    var hon = s.forged && root.ELY_PHYS && root.ELY_PHYS.hone ? root.ELY_PHYS.hone(c, s, 3 * acc) : null; if (root.ELY_BODY) { var un = {}; un[s.id] = 2 * acc; root.ELY_BODY.practise(c, un); } // the posts train your aim too
    return { skill: s.name, tech: s.tech || null, skillUps: ups, lv: lv, xp: gx.gained, capped: gx.capped, ctl: hon };
  }
  /* v9: every kept spell cast in a fight trains the control it asks for (at most 30 casts a fight) */
  function honeUsed(c, used) { var P = root.ELY_PHYS, f = kit(c).forged; if (P && P.hone) Object.keys(used || {}).forEach(function (id) { var m = /^f:(\d+)$/.exec(id); if (m && f[+m[1]]) P.hone(c, f[+m[1]], Math.min(30, used[id])); }); }

  /* after a hunt: XP, counters, materials, skill levels, mastery */
  function afterHunt(c, out, mon) {
    var k = kit(c), r = { xp: 0, mats: 0, ups: [] };
    var A = out.A; honeUsed(c, A.used);
    Object.keys(A.used).forEach(function (id) { var n = skillXp(c, id, A.used[id] * skNeed(Math.min(skLv(c, id), mon.level)) / 10); if (n) r.ups.push(id); });
    var m = Object.assign({}, c.masteries || {}); Object.keys(A.schoolUse).forEach(function (s) { m[s] = Math.min(10000, (m[s] || 0) + A.schoolUse[s]); }); c.masteries = m;
    if (out.result === 'win' || out.result === 'tamed') {
      var L = c.level;
      if (out.result === 'tamed' && k.tamed.indexOf(mon.alias) < 0) k.tamed.push(mon.alias);
      k.kills[mon.alias] = (k.kills[mon.alias] || 0) + 1;
      if (mon.level >= L) k.g[mon.monster] = (k.g[mon.monster] || 0) + 1;
      k.g.above = Math.max(k.g.above, mon.level - L);
      var mat = D.materials[mon.fam]; if (mat) { r.mats = mon.monster === 'boss' ? 4 : mon.monster === 'micro' ? 0 : 1; k.mats[mat] = (k.mats[mat] || 0) + r.mats; r.mat = mat; }
      var gx = huntXp(c, mon.level, mon.monster) * (1 + titleBuff(c, 'allXp'));
      var res = addXp(c, gx); r.xp = res.gained; r.capped = res.capped;
      bountyTick(c, 'hunt', mon);
    }
    return r;
  }

  /* the lifting stone in the City: your body's strength, and Kinetic souls add what they can convert */
  function lift(c, accuracy) {
    var k = kit(c), acc = clamp(+accuracy || 0, 0, 1), st = stats(c, true);
    var body = 6 * st.str * (0.6 + 0.4 * acc), magic = 0;
    if (schoolsOf(c).indexOf('Kinetic') >= 0 && root.ELY_PHYS) magic = root.ELY_PHYS.budget(c, 'Kinetic') * 0.02 * acc / (9.81 * 0.5);
    var kg = Math.round(body + magic);
    var gx = addXp(c, needAt(c.level) * 0.03 * acc * (1 + titleBuff(c, 'allXp')));
    return { kg: kg, body: Math.round(body), magic: Math.round(magic), xp: gx.gained, capped: gx.capped };
  }

  /* ───── mana storms: stand in one (a fight) or shelter with the king ───── */
  function stormBeast(c, storms) {
    var pool = []; D.region.zones.forEach(function (z) { (z.monsters || []).forEach(function (m) { if (m.type === 'normal') pool.push(m); }); });
    var m = pool[(storms * 7 + c.level) % pool.length];
    var b = monster({ name: 'Malformed ' + m.name, g: '🌀', c: '#b46bff', school: m.school, moves: [['Warped ' + m.moves[0][0], 0], ['Storm Surge', 0]] }, c.level, 'boss', storms);
    b.fam = 'malformed'; return b;
  }
  /* how badly a storm goes through a soul. Large and finely made is worse (two kinds of magic, a great capacity, one that runs backwards); every storm it has stood through leaves it plainer, and harder */
  function delicate(c) { if (isOwner(c)) return 0; var k = kit(c), L = Math.max(1, c.level || 1); return Math.round(clamp((0.75 + 0.35 * Math.max(0, schoolsOf(c).length - 1) + 0.8 * Math.min(1, (k.alloc.capacity || 0) / (3 * L + 5)) + (k.deviant ? 0.3 : 0) + (c.species === 'Elf-kin' ? 0.2 : c.species === 'Giant' ? -0.15 : 0)) / (1 + 0.25 * Math.min(6, k.storms || 0)), 0.3, 2.2) * 100) / 100; }
  function stormSurvived(c) { var k = kit(c); k.storms++; k.g.storm = (k.g.storm || 0) + 1; }

  /* ───── daily bounties: three tasks a day, the same for everyone on a given day ───── */
  function dayKey(d) { d = d || new Date(); return d.toISOString().slice(0, 10); }
  function bounties(c, day) {
    day = day || dayKey(); var k = kit(c);
    if (!k.bounty || k.bounty.day !== day) k.bounty = { day: day, prog: {}, claimed: {} };
    var h = 0; for (var i = 0; i < day.length; i++) h = (h * 31 + day.charCodeAt(i)) >>> 0;
    var fams = ['raptors', 'vines', 'wolves', 'ents', 'serpents'], zones = D.region.zones.filter(function (z) { return !z.safe; });
    var fam = fams[h % fams.length], n = 3 + (h >>> 3) % 4;
    var list = [
      { id: 'hunt', label: 'Slay ' + n + ' ' + fam + ' at or above level ' + Math.max(1, c.level - 3), need: n, fam: fam },
      { id: 'train', label: 'Practise at the posts in the training yard ' + (2 + (h >>> 5) % 3) + ' times', need: 2 + (h >>> 5) % 3 },
      { id: 'explore', label: 'Reach ' + (2 + (h >>> 7) % 3) + ' new places, or gather from caches', need: 2 + (h >>> 7) % 3 }
    ];
    list.forEach(function (b) { b.have = Math.min(b.need, k.bounty.prog[b.id] || 0); b.done = b.have >= b.need; b.claimed = !!k.bounty.claimed[b.id]; });
    return list;
  }
  function bountyTick(c, id, mon) {
    var list = bounties(c), k = kit(c), b = list.filter(function (x) { return x.id === id; })[0]; if (!b) return;
    if (id === 'hunt' && (!mon || D.families[mon.alias] !== b.fam || mon.level < c.level - 3)) return;
    k.bounty.prog[id] = (k.bounty.prog[id] || 0) + 1;
  }
  function claimBounty(c, id) {
    var b = bounties(c).filter(function (x) { return x.id === id; })[0], k = kit(c);
    if (!b || !b.done || b.claimed) return null;
    k.bounty.claimed[id] = true;
    var gx = addXp(c, needAt(c.level) * .3 * (1 + titleBuff(c, 'allXp'))), mat = D.materials[b.fam || 'wolves'];
    k.mats[mat] = (k.mats[mat] || 0) + 3;
    return { xp: gx.gained, mat: mat, n: 3 };
  }

  root.ELY_SYS = { isOwner: isOwner, GOD_LEVEL: GOD_LEVEL, PLAYER_CAP: PLAYER_CAP, needAt: needAt, xpFor: xpFor, levelFor: levelFor, huntXp: huntXp,
    kit: kit, schoolsOf: schoolsOf, addXp: addXp, gate: gate, passGate: passGate, titles: titles, sp: sp, STATS: STATS,
    felt: felt, usedBy: usedBy, usedCap: usedCap, statCeiling: statCeiling, pointsFree: pointsFree, spendBody: spendBody, alloc: alloc,
    honeUsed: honeUsed, skills: skills, skNeed: skNeed, skillXp: skillXp, skLv: skLv, slots: slots, stats: stats, monster: monster, 
    flesh: flesh, STAT_NAME: STAT_NAME, TUNE: TUNE, bounties: bounties, bountyTick: bountyTick, claimBounty: claimBounty, stormBeast: stormBeast, stormSurvived: stormSurvived, delicate: delicate, train: train, afterHunt: afterHunt, lift: lift, titleBuff: titleBuff, dayKey: dayKey, RT: RT, expectedHit: expectedHit, petOf: petOf };
})(typeof window !== 'undefined' ? window : globalThis);
