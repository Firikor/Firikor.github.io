/* Six new creatures and the titles for doing odd things (v26).
   Each creature has one rule you can work out by watching it; the body and the behaviour are in world/beasts3d.js.
   Loaded after the rules it adds to (data, content, sys, body, matter, items, camp, story, realm) and before elysium-act.js. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA, SYS = root.ELY_SYS, B = root.ELY_BODY, M = root.ELY_MATTER; if (!D || !SYS) return;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  /* where, kind, colour, school, moves · fam: how it is built · story: what you find out once you have been inside one */
  var NEW = [
    { zone: 'edge', name: 'Lantern That Moved', type: 'normal', g: '🏮', c: '#c98a3a', school: 'Thermal', moves: [['Shut', 14], ['Pour', 24]], fam: 'mimics', kg: 90, story: 'There is a wick in here, and somebody has trimmed it. It was a real one, once. It got tired of being walked past.' },
    { zone: 'hollows', name: 'Gleaner', type: 'normal', g: '🐇', c: '#b9a58c', school: 'Healing', moves: [['Nibble', 13], ['Mouthful', 26]], fam: 'gleaners', kg: 14, story: 'The stomach goes on further than the animal does. Nothing in there is its own.' },
    { zone: 'hollows', name: 'The Understudy', type: 'boss', g: '🎭', c: '#c8b8d8', school: 'Kinetic', moves: [['Your Line', 20], ['Your Best One', 32]], fam: 'humanoid', kg: 70, story: 'There is no face under the face. There is a very small stage, and it is swept.' },
    { zone: 'jungle', name: 'Drum Toad', type: 'normal', g: '🐸', c: '#7a9a4a', school: 'Kinetic', moves: [['Slap', 18], ['Everything Back', 34]], fam: 'toads', kg: 320, story: 'The throat is one great skin with nothing behind it. Every blow it was ever dealt is still in there, looking for the way out.' },
    { zone: 'grove', name: 'Pilgrim', type: 'normal', g: '🐚', c: '#6f7a8c', school: 'Kinetic', moves: [['Shoulder', 20], ['The Long Way Down', 34]], fam: 'rollers', kg: 900, story: 'Its feet have never been used for anything but turning round. It has been going downhill for a hundred years and it is very close.' },
    { zone: 'heart', name: 'Glass Stag', type: 'normal', g: '🦌', c: '#cfe6f0', school: 'Electromagnetic', moves: [['Antler', 26], ['Splinter', 38]], fam: 'stags', kg: 210, story: 'You can read through the heart. It is still going, a little, like a bell somebody has put a hand on.' }
  ];
  var FAM = { mimics: { n: 'Lanterns', like: 'vines' }, gleaners: { n: 'Gleaners', like: 'wolves' }, toads: { n: 'Drum toads', like: 'serpents' }, rollers: { n: 'Pilgrims', like: 'wolves' }, stags: { n: 'Glass stags', like: 'wolves' } };
  var STORY = {};
  D.zones_v26 = 1; NEW.forEach(function (m) { STORY[m.name] = m.story; D.families[m.name] = m.fam; var z = D.region.zones.filter(function (q) { return q.id === m.zone; })[0]; if (z && !z.monsters.some(function (q) { return q.name === m.name; })) z.monsters.push({ name: m.name, type: m.type, g: m.g, c: m.c, school: m.school, moves: m.moves }); });
  /* anatomy: [id, name, needed, size, times, kg, effect, where] */
  var P = function (id, name, need, size, mult, kg, fx, at) { return { id: id, name: name, need: need, size: size, mult: mult, kg: kg, fx: fx, at: at }; };
  if (B) {
    Object.assign(B.PARTS, {
      mimics: [P('head', 'lid', 0, 0.4, 1.4, 6, 'stun', [0, 2.2, 0.1]), P('legs', 'foot of the post', 0, 0.6, 1.1, 9, 'slow', [0, 0.3, 0]), P('eyes', 'flame', 8, 0.3, 1.9, 0.02, 'blind', [0, 1.9, 0]), P('heart', 'wick', 25, 0.22, 2.7, 0.05, 'weaken', [0, 1.8, 0])],
      gleaners: [P('head', 'skull', 0, 0.4, 1.6, 0.4, 'stun', [0, 0.75, 0.45]), P('legs', 'hind leg', 0, 0.6, 1.05, 0.5, 'slow', [0.15, 0.2, -0.2]), P('belly', 'full belly', 5, 0.55, 1.8, 1, 'weaken', [0, 0.4, 0]), P('ears', 'ears', 5, 0.35, 1.3, 0.05, 'deaf', [0.1, 1.1, 0.3]), P('heart', 'heart', 25, 0.25, 2.5, 0.05, 'weaken', [0, 0.5, 0.2])],
      toads: [P('head', 'skull', 0, 0.4, 1.5, 6, 'stun', [0, 1.3, 0.7]), P('belly', 'drum of the throat', 0, 0.55, 1.2, 4, 'weaken', [0, 0.7, 0.9]), P('eyes', 'eyes', 12, 0.26, 1.6, 0.05, 'blind', [0.35, 1.5, 0.6]), P('legs', 'haunch', 0, 0.6, 1.05, 20, 'slow', [0.6, 0.5, -0.4]), P('heart', 'heart', 25, 0.26, 2.6, 0.8, 'weaken', [0, 0.8, 0])],
      rollers: [P('head', 'shield', 0, 0.55, 1.0, 40, 'slow', [0, 1.1, 0.9]), P('belly', 'soft underside', 0, 0.3, 2.2, 20, 'weaken', [0, 0.35, 0]), P('legs', 'small feet', 0, 0.5, 1.1, 2, 'slow', [0.4, 0.2, 0.4]), P('heart', 'heart', 25, 0.24, 2.6, 2, 'weaken', [0, 0.6, 0])],
      stags: [P('head', 'antlers', 0, 0.45, 1.6, 8, 'stun', [0, 2.3, 1.1]), P('legs', 'foreleg', 0, 0.6, 1.3, 5, 'slow', [0.25, 0.6, 0.6]), P('eyes', 'eyes', 15, 0.2, 1.6, 0.05, 'blind', [0.12, 1.95, 1.2]), P('heart', 'heart you can see', 0, 0.26, 2.2, 1.5, 'weaken', [0, 1.3, 0.4])]
    });
    Object.keys(FAM).forEach(function (f) { B.FAMS[f] = FAM[f].n; });
  }
  if (M && M.BODY) { Object.assign(M.BODY, { mimics: [0.002, 0.2], gleaners: [0.002, 1.3], toads: [0.004, 0.4], rollers: [0.002, 0.3], stags: [0.0016, 0.1] }); NEW.forEach(function (m) { if (m.fam !== 'humanoid') M.KG[m.fam] = m.kg; }); }
  Object.assign(D.materials, { mimics: 'dust', gleaners: 'pelt', toads: 'scale', rollers: 'scale', stags: 'dust' });

  /* a gleaner that has eaten: the more it has had, the more of it there is */
  function fed(foe, n) { n = clamp(n | 0, 0, 3); if (!n || foe.fam !== 'gleaners') return foe; ['hp', 'str', 'int'].forEach(function (s) { foe.st[s] = Math.round(foe.st[s] * (1 + 0.28 * n)); }); foe.fed = n; foe.level += n; return foe; }

  /* ───── what you did, remembered ───── */
  function feat(k) { var f = k.feat = k.feat && typeof k.feat === 'object' ? k.feat : {}; f.by = f.by || {}; return f; }
  function up(f, id, n) { f[id] = (f[id] || 0) + (n || 1); }
  function resolved(c, k, e, result, chk, a) {
    var f = feat(k), foe = e.foe || {}, hunt = e.kind === 'hunt', name = String(foe.alias || ''), boss = foe.monster === 'boss', hp = Math.max(1, chk.foeHp || 1);
    if (result === 'lose') { if (e.kind !== 'spar') up(f, 'lost'); if (hunt) { f.by[name] = (f.by[name] || 0) + 1; if (foe.monster === 'micro') f.gnat = 1; if (Object.keys(f.by).length > 40) delete f.by[Object.keys(f.by)[0]]; } return; }
    if (result !== 'win' || !hunt) return;
    if (!(+a.taken > 0) && foe.level >= (c.level || 1) - 2 && foe.monster !== 'micro') up(f, 'clean');
    if ((chk.world || 0) >= hp * 0.45) up(f, 'world'); if ((chk.slam || 0) >= hp * 0.1) up(f, 'slam');
    if (+a.low > 0 && +a.low < 0.06) up(f, 'close'); if (boss && +a.dur < 6000) up(f, 'quick'); if (foe.monster === 'micro') up(f, 'micro');
    if (foe.level - (c.level || 1) >= 12) up(f, 'giant'); var u = Object.keys(chk.used || {}); if (boss && !Object.keys(chk.blows || {}).length && !Object.keys(chk.hand || {}).length && u.every(function (x) { return x === 't:punch' || x === 'punch'; })) up(f, 'bare');
    if ((f.by[name] || 0) >= 3) { up(f, 'grudge'); f.by[name] = 0; } if (foe.fed >= 3) up(f, 'host');
  }

  /* id, name, what it says to you, the test, what it is worth (some cost you something), skill points */
  var kills = function (k, n) { return (k.kills || {})[n] || 0; };
  var DEEDS = [
    ['gnat', 'Beaten By A Gnat', 'You lost a fight to something you could have breathed in. Have a point. You need it.', function (k, f) { return f.gnat; }, null, 1],
    ['grudge', 'It Was Personal', 'It killed you three times. You went back. It had stopped worrying about you.', function (k, f) { return f.grudge; }, { might: 0.04 }, 0],
    ['clean', 'Never There', 'Ten fights, and not one thing touched you. You have got quite bad at being touched.', function (k, f) { return f.clean >= 10; }, { reflex: 0.06, vitality: -0.03 }, 0],
    ['close', 'One More Step', 'Three times you won with almost nothing left. Nobody is telling you to stop. Somebody should.', function (k, f) { return f.close >= 3; }, { vitality: 0.05 }, 0],
    ['world', 'The Floor Did It', 'Five times the ground, the fire or a falling tree did half your work. You stood near it looking responsible.', function (k, f) { return f.world >= 5; }, { control: 0.05 }, 0],
    ['slam', 'Interior Decorator', 'You have put ten living things into ten hard surfaces.', function (k, f) { return f.slam >= 10; }, { might: 0.05, control: -0.02 }, 0],
    ['quick', 'Is That It?', 'A great beast, in under six seconds. It had a whole speech.', function (k, f) { return f.quick; }, { reflex: 0.03 }, 0],
    ['bare', 'No Tools Required', 'You beat a great beast with your hands. Only your hands. Wash them.', function (k, f) { return f.bare; }, { might: 0.05 }, 1],
    ['giant', 'Somebody Else’s Problem', 'It was twelve levels above you and it was not looking for you. Nobody made you do that.', function (k, f) { return f.giant; }, { allXp: 0.05 }, 0],
    ['micro', 'Hates Small Things', 'A hundred of them. They had families. They were families.', function (k, f) { return f.micro >= 100; }, { reflex: 0.03 }, 0],
    ['lost', 'Professional Loser', 'Twenty-five defeats. Most people stop at one.', function (k, f) { return f.lost >= 25; }, { vitality: 0.06 }, 1],
    ['lantern', 'Checks The Lanterns', 'You have opened three that were not. You will never again walk home relaxed.', function (k) { return kills(k, 'Lantern That Moved') >= 3; }, { reflex: 0.03 }, 0],
    ['host', 'Overfed It', 'You let it have thirds.', function (k, f) { return f.host; }, { vitality: 0.03 }, 1],
    ['self', 'Upstaged', 'You beat yourself, and you were not even the good one.', function (k) { return kills(k, 'The Understudy') >= 1; }, { control: 0.04 }, 1],
    ['drum', 'Percussionist', 'Five toads. They heard you coming. Everyone heard you coming.', function (k) { return kills(k, 'Drum Toad') >= 5; }, { might: 0.03 }, 0],
    ['way', 'In The Way', 'Three Pilgrims set out. You have changed the ending.', function (k) { return kills(k, 'Pilgrim') >= 3; }, { vitality: 0.04 }, 0],
    ['glass', 'Seven Years', 'You broke three of them. That is twenty-one years, if anybody is counting.', function (k) { return kills(k, 'Glass Stag') >= 3; }, { might: 0.07, vitality: -0.04 }, 0],
    ['wanted', 'Known To The Watch', 'They have a drawing of you. It is not a good drawing. It is good enough.', function (k) { return (k.wanted || 0) > 0; }, null, 0],
    ['soft', 'Soft Touch', 'You have let three of them walk away. They talk about it.', function (k) { return (k.spared || []).length >= 3; }, { vitality: 0.03 }, 1],
    ['talker', 'Could Sell A Gate', 'Two troubles, and you never took your hands out of your pockets.', function (k) { return (k.solved || []).filter(function (s) { return /talked|tricked|scared|sluice|paid/.test(s.way); }).length >= 2; }, { control: 0.03 }, 1],
    ['underfold', 'Underfold Owes You', 'A mill, a road and a granary. They will never be able to pay you, and they know it.', function (k) { return ['mill', 'gap', 'gate'].every(function (p) { return (k.solved || []).some(function (s) { return s.id === p; }); }); }, { allXp: 0.05 }, 1],
    ['honest', 'Honest Work', 'You have a trade. Your mother can stop lying to people.', function (k) { var t = k.tr || {}; return ['smith', 'cook', 'healer', 'builder'].some(function (q) { return t[q] >= 20; }); }, { skillXp: 0.05 }, 1],
    ['nobody', 'Has Not Hurt Anybody', 'Level five, and nothing is dead because of you. It can be done. You are the proof.', function (k, f, c) { return (c.level || 1) >= 5 && !Object.keys(k.kills || {}).length; }, { allXp: 0.08, might: -0.05 }, 2],
    ['home', 'Brought Somebody Home', 'You stood next to her and took the weight of it. That is all anybody has ever done for anybody.', function (k) { return k.story && k.story.home; }, { vitality: 0.08, allXp: 0.05 }, 3],
    ['first', 'Still On The First One', 'One life in the tutorial, and you brought it out with you.', function (k) { var s = k.story; return s && s.fresh && !s.skipped && s.paid && s.paid.king; }, { vitality: 0.03 }, 1]
  ];
  var WHY = {}; DEEDS.forEach(function (d) { WHY['deed:' + d[0]] = d[2]; });
  var orig = SYS.titles; SYS.titles = function (c, roster) { var t = orig(c, roster); if (SYS.isOwner(c)) return t; var k = SYS.kit(c), f = feat(k); DEEDS.forEach(function (d) { if (d[3](k, f, c)) { var o = { id: 'deed:' + d[0], name: d[1], sp: d[5] || 0 }; if (d[4]) o.buff = d[4]; t.push(o); } }); return t; };
  var NAMES = { might: 'might', vitality: 'vitality', reflex: 'reflex', control: 'control', allXp: 'all xp', skillXp: 'skill xp' };
  function worth(t) { var b = t.buff || {}, o = []; if (b.stat) o.push([b.stat, b.v]); else if (b.vs) o.push(['against ' + b.vs, b.v]); else Object.keys(b).forEach(function (q) { o.push([q, b[q]]); }); return o.map(function (x) { return (x[1] > 0 ? '+' : '−') + Math.round(Math.abs(x[1]) * 100) + '% ' + (NAMES[x[0]] || x[0]); }).concat(t.sp ? ['+' + t.sp + ' SP'] : []).join(' · '); }

  /* ───── what the God of Games puts into the soul of somebody who lived through Hell (v27) ─────
     It costs nothing and takes no room. It sleeps until you understand enough of everything; then it is a skill like any other, and it keeps up with your soul. */
  var GIFT = { name: 'The Rook Comes Down', what: 'What is under them holds them where they stand. A rook the size of a house comes down on the square. The square burns.', text: 'the ground holds them where they stand, then a rook comes down out of the sky on them and breaks, then a ring of fire bursts up out of the ground where it fell', need: { force: 40, heat: 40, light: 30, matter: 30, soul: 30, life: 20 } };
  function giftOf(c) { // null, or how near it is to waking
    var k = SYS.kit(c); if (!k || SYS.isOwner(c) || !k.clear || k.clear.d !== 'hell' || !B) return null; var F = Object.keys(GIFT.need).map(function (f) { return { id: f, name: B.FIELDS[f].name, have: B.field(c, f), need: GIFT.need[f] }; }), i = -1; (k.forged || []).forEach(function (s, n) { if (s && s.gift) i = n; });
    return { fields: F, ready: F.every(function (f) { return f.have >= f.need; }), at: i };
  }
  function needLine() { return Object.keys(GIFT.need).map(function (f) { return B.FIELDS[f].name + ' ' + GIFT.need[f]; }).join(' · '); }
  function giftSpell(c) { // the whole of what your soul can turn over in one cast, in three parts
    var P0 = root.ELY_PHYS, r = { mech: 'press', force: 4000, travel: 0.5, distance: 9, shape: 'bolt', dir: 'hold', then: [{ mech: 'launch', mass: 400, speed: 20, distance: 9, shape: 'bolt', form: 'rook', from: 'sky', size: 3, boom: 1, wait: 0.5 }, { mech: 'heat', mass: 0.6, dT: 300, distance: 9, shape: 'bolt', form: 'ring', from: 'ground', size: 2.4, wait: 0.9 }] }, parts = [r].concat(r.then), share = [0.16, 0.5, 0.28];
    parts.forEach(function (q, i) { var m = P0.MECH[q.mech], bud = P0.budget(c, m.schools[0]), mine = SYS.schoolsOf(c), s = m.schools.filter(function (x) { return mine.indexOf(x) >= 0; })[0]; bud = P0.budget(c, s || m.schools[0]) * (s ? 1 : 0.5); P0.scale(q, q.mech, bud * share[i] / m.E(q, bud)); });
    var L = r.then[0]; if (L.speed > 60) { L.mass *= L.speed * L.speed / 3600; L.speed = 60; } // it does not need to be fast. It is a rook
    parts.forEach(function (q) { ['force', 'mass', 'speed', 'dT'].forEach(function (x) { if (q[x]) q[x] = Number(q[x].toPrecision(3)); }); }); var ck = P0.check(c, r, GIFT.text); if (!ck.ok) return { why: ck.why };
    var sp = P0.toSpell(GIFT.name, GIFT.text, ck); sp.gift = c.level || 1; sp.p = Math.min(150, Math.round((sp.p || 0) * 1.5)); return { spell: sp };
  }
  function settle(c, k) { // wakes it, and lets it grow when you have
    var g = giftOf(c); if (!g || g.at < 0 && !g.ready) return 0; var old = g.at >= 0 ? k.forged[g.at] : null; if (old && (c.level || 1) < old.gift * 1.15 + 1) return 0; var s = giftSpell(c).spell; if (!s) return 0; if (old) { if (old.evo) s.evo = old.evo; k.forged[g.at] = s; return 0; } k.forged.push(s); return 1;
  }
  (root.ELY_ACT_HOOKS = root.ELY_ACT_HOOKS || []).push({ after: function (c, k, action, a, ctx, res) { if (k && k.clear && k.clear.d === 'hell' && settle(c, k) && res) res.woke = GIFT.name; } });

  root.ELY_BEASTS = { GIFT: GIFT, giftOf: giftOf, needLine: needLine, giftSpell: giftSpell, NEW: NEW, STORY: STORY, FAM: FAM, fed: fed, resolved: resolved, DEEDS: DEEDS, WHY: WHY, worth: worth, SLAM: 0.3 };
})(typeof window !== 'undefined' ? window : globalThis);
