/* Lastlight (v22): the beginning everyone shares. A hamlet at the edge of the forest, a sick child, an old ent with one leaf worth having, and a storm.
   The rules only: which chapter you are on, what you fight, what each chapter gives (once). The words are in elysium-story-ui.js and the place in world/hamlet.js.
   Why it happens: a mana storm reinforces whatever soul it meets, and too much makes a monster of it. The leaf healed Wren by filling her soul. Then the storm came. */
(function (root) {
  'use strict';
  var SYS = function () { return root.ELY_SYS; }, TECH = function () { return root.ELY_TECH; };
  /* the chapters in order. fight: the encounter that must be over first */
  var STEPS = [
    { id: 'wake' }, { id: 'arms', tech: ['dodge', 'block'] }, { id: 'road', fight: 'stray', coin: 8, xp: 1.05 }, { id: 'ent', fight: 'ent', xp: 0.6, item: 'sacred leaf' }, { id: 'leaf', gives: 'sacred leaf', coin: 12, bread: 2 },
    { id: 'storm' }, { id: 'wren', fight: 'wren', xp: 0.5, item: 'wren’s ribbon', failed: 1 }, { id: 'road2' }, { id: 'king', xp: 0.3 }
  ];
  var STAND = 30; // the level at which you can stand in a storm beside somebody
  var IDX = {}; STEPS.forEach(function (s, i) { IDX[s.id] = i; });
  function st(k) { return k.story || null; }
  function at(k) { var s = st(k); return s && s.s < STEPS.length ? STEPS[s.s].id : null; }
  function done(k) { return !!(st(k) && st(k).s >= STEPS.length); }
  /* the first time through is the only life you get: on the God's board, and in Lastlight until the last chapter. Never the owner, never a second walk */
  /* v28: how many times you may still die in it. Easy: as often as you like. Normal: three. Hell: once */
  function diff(k) { return ((k.tl || k.clear || k.board || {}).d) || null; }
  function lives(c) { var k = (c && c.kit) || {}, d = diff(k); return d === 'easy' ? Infinity : d === 'hell' ? 1 : Math.max(1, 3 - ((k.tl || {}).n || 0)); }
  /* nobody leaves the tutorial, by any door, without knowing how to dodge and how to block */
  function basics(k, c) { if (!TECH() || SYS().isOwner(c)) return []; k.tech = k.tech || {}; return ['dodge', 'block'].filter(function (id) { if (k.tech[id]) return false; TECH().learn(c, id); return true; }).map(function (id) { return TECH().BY[id].name; }); }
  function mortal(c) { var d = diff((c && c.kit) || {}); return d !== 'easy' && !!d && inside(c); }
  function inside(c) { var k = c && c.kit; if (!k || SYS().isOwner(c)) return false; var s = st(k); if (s) return !!(at(k) && s.fresh && !s.skipped && !(s.paid || {}).king); return !k.path && !((k.tut || 0) > 0) && (c.level || 1) === 1; }
  function foe(c, k, who, fail) {
    if (at(k) !== who && !(who === 'stray' && at(k) === 'road')) fail('That is not where you are in the story.');
    var L = SYS().isOwner(c) ? 1 : Math.max(1, Math.min(60, c.level || 1)), f;
    if (who === 'stray') { f = SYS().monster({ name: 'Raptorling', g: '🦖', c: '#7aa06a', school: 'Kinetic', moves: [['Snap', 14], ['Pounce', 24]] }, L, 'normal', 0); f.st.hp = Math.round(f.st.hp * 0.8); f.skills.forEach(function (m) { m.p = Math.round(m.p * 2.5); }); }
    else if (who === 'ent') { f = SYS().monster({ name: 'Old Hollowbark', g: '🌳', c: '#7d9a5c', school: 'Kinetic', moves: [['Root and Branch', 30], ['Falling Trunk', 44]] }, L, 'boss', 0); f.fam = 'ents'; f.size = 1.5; f.body = 'normal'; f.st.hp = Math.round(f.st.hp * 2); f.skills.forEach(function (m) { m.p = Math.round(m.p * 4.5); }); if ((k.found || []).indexOf('shrine-edge') >= 0) { f.mercy = 1; f.st.hp = Math.round(f.st.hp * 0.75); } } // knelt at its shrine first: it does not want to win
    else if (who === 'wren') { f = SYS().monster({ name: '???', g: '🌀', c: '#b46bff', school: 'Electromagnetic', moves: [['Reach for you', 24], ['Cry out', 36]] }, L, 'boss', 0); f.fam = 'humanoid'; f.st.hp = Math.round(f.st.hp * 1.6); f.skills.forEach(function (m) { m.p = Math.round(m.p * 4); }); }
    else fail('Fight what?');
    f.story = who; return f;
  }
  function need() { return 0; } // v31: a story fight that you won is won
  function after(c, k, e, result) { var s = st(k), w = e.foe && e.foe.story; if (s) { s.f = s.f || {}; if (result === 'win' || (w === 'wren' && result === 'lose')) s.f[w] = 1; } return { xp: 0 }; } // she runs either way: nobody wins that one
  var RANK = { S: 1.5, A: 1.25, B: 1, C: 0.75 }; // v32: the rank is part of the pay
  function pay(c, k, S, owner, rank) { // once in a lifetime, however often you walk it again
    var s = st(k), out = {}; s.paid = s.paid || {}; if (S.gives && k.mats) { k.mats[S.gives] = 0; delete k.mats[S.gives]; }
    if (S.item) { k.mats = k.mats || {}; k.mats[S.item] = 1; out.item = S.item; }
    if (s.paid[S.id] || owner) return out; s.paid[S.id] = 1;
    if (S.tech && TECH()) { k.tech = k.tech || {}; out.tech = S.tech.filter(function (id) { if (k.tech[id]) return false; TECH().learn(c, id); return true; }).map(function (id) { return TECH().BY[id].name; }); }
    var kr = RANK[rank] || 1; out.k = kr; if (S.coin) { var co = Math.round(S.coin * kr); c.manicules = (c.manicules || 0) + co; out.coin = co; } if (S.bread) { k.mats = k.mats || {}; k.mats.bread = (k.mats.bread || 0) + S.bread; out.bread = S.bread; }
    if (S.xp) { var g = SYS().addXp(c, SYS().needAt(c.level) * S.xp * Math.max(1, kr)); out.xp = g.gained; } if (S.failed) { s.failed = 1; out.title = 'The One Who Failed the Tutorial'; }
    return out;
  }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; COOL.story = 0.3;
  EXT.story = function (c, k, a, ctx, tl) {
    var s = st(k);
    if (a.go === 'begin') { if (k.tl) k.tl.n = 0; /* the lives come back with the ground */ if (!s) k.story = { s: 0, f: {}, paid: {}, fresh: (k.tut || 0) < 1 ? 1 : 0 }; else if (s.s >= STEPS.length) { s.s = 0; s.f = {}; } return { at: at(k) }; }
    if (!s) tl.fail('Your story has not begun.');
    /* the end of it (v26): she waits at the Heart, and somebody has to stand next to her and take the weight */
    if (a.go === 'stand' || a.go === 'home') {
      if (!(s.paid || {}).king && !s.skipped && !done(k)) tl.fail('That is not where you are in the story.'); if (s.home) tl.fail('She is home.'); if (!tl.owner && (c.level || 1) < STAND) tl.fail('Not yet. You would go up like paper. (Level ' + STAND + ')');
      if (a.go === 'stand') { s.stood = tl.now; return { stand: 1 }; }
      if (!s.stood || tl.now - s.stood < 40000 || tl.now - s.stood > 30 * 60000) tl.fail('You have to stand there the whole time.');
      s.home = tl.now; s.stood = 0; var gh = tl.owner ? { gained: 0 } : SYS().addXp(c, SYS().needAt(c.level) * 1.5); k.g = k.g || {}; k.g.storm = (k.g.storm || 0) + 1; k.storms = (k.storms || 0) + 1; return { home: 1, xp: gh.gained };
    }
    if (a.go === 'skip') { s.s = STEPS.length; s.skipped = 1; s.fresh = 0; return { skipped: 1, tech: basics(k, c) }; }
    if (a.go === 'next') { var N0 = STEPS[s.s]; if (!N0) tl.fail('There is nothing left to skip.'); s.s++; if (N0.id === 'arms') basics(k, c); if (done(k)) { s.skipped = 1; s.fresh = 0; basics(k, c); } return { at: at(k), done: done(k) }; } // one step passed over: it gives nothing
    var S = STEPS[s.s]; if (!S || S.id !== a.done) tl.fail('The story is not there.'); if (S.fight && !(s.f || {})[S.fight]) tl.fail('That is not over yet.');
    var got = pay(c, k, S, tl.owner, /^[SABC]$/.test(a.rank || '') ? a.rank : 'B'); s.s++; if (/^[SABC]$/.test(a.rank || '')) { s.rank = s.rank || {}; s.rank[S.id] = a.rank; } if (S.id === 'king') k.tut = Math.max(0, k.tut || 0);
    return { got: got, at: at(k), done: done(k) };
  };
  root.ELY_STORY = { STEPS: STEPS, IDX: IDX, at: at, done: done, foe: foe, need: need, after: after, mortal: mortal, lives: lives, diff: diff, basics: basics, STAND: STAND };
  (root.ELY_ACT_HOOKS = root.ELY_ACT_HOOKS || []).push({ after: function (c, k, action, a, ctx, res) { var s = k && k.story; if (s && (s.skipped || s.s >= STEPS.length) && !(k.tech && k.tech.dodge && k.tech.block)) basics(k, c); } });
})(typeof window !== 'undefined' ? window : globalThis);
