/* Lastlight (v22): the beginning everyone shares. A hamlet at the edge of the forest, a sick child, an old ent with one leaf worth having, and a storm.
   The rules only: which chapter you are on, what you fight, what each chapter gives (once). The words are in elysium-story-ui.js and the place in world/hamlet.js.
   Why it happens: a mana storm reinforces whatever soul it meets, and too much makes a monster of it. The leaf healed Wren by filling her soul. Then the storm came. */
(function (root) {
  'use strict';
  var SYS = function () { return root.ELY_SYS; }, TECH = function () { return root.ELY_TECH; };
  /* the chapters in order. fight: the encounter that must be over first */
  var STEPS = [
    { id: 'wake' }, { id: 'arms', tech: ['dodge', 'block'] }, { id: 'road', fight: 'stray', coin: 8 }, { id: 'ent', fight: 'ent', xp: 0.6, item: 'sacred leaf' }, { id: 'leaf', gives: 'sacred leaf', coin: 12, bread: 2 },
    { id: 'storm' }, { id: 'wren', fight: 'wren', xp: 0.5, item: 'wren’s ribbon', failed: 1 }, { id: 'road2' }, { id: 'king', xp: 0.3 }
  ];
  var IDX = {}; STEPS.forEach(function (s, i) { IDX[s.id] = i; });
  function st(k) { return k.story || null; }
  function at(k) { var s = st(k); return s && s.s < STEPS.length ? STEPS[s.s].id : null; }
  function done(k) { return !!(st(k) && st(k).s >= STEPS.length); }
  function foe(c, k, who, fail) {
    if (at(k) !== who && !(who === 'stray' && at(k) === 'road')) fail('That is not where you are in the story.');
    var L = SYS().isOwner(c) ? 1 : Math.max(1, Math.min(60, c.level || 1)), f;
    if (who === 'stray') { f = SYS().monster({ name: 'Raptorling', g: '🦖', c: '#7aa06a', school: 'Kinetic', moves: [['Snap', 14], ['Pounce', 24]] }, L, 'normal', 0); f.st.hp = Math.round(f.st.hp * 0.8); f.skills.forEach(function (m) { m.p = Math.round(m.p * 2.5); }); }
    else if (who === 'ent') { f = SYS().monster({ name: 'Old Hollowbark', g: '🌳', c: '#7d9a5c', school: 'Kinetic', moves: [['Root and Branch', 30], ['Falling Trunk', 44]] }, L, 'boss', 0); f.fam = 'ents'; f.size = 1.5; f.body = 'normal'; f.st.hp = Math.round(f.st.hp * 2); f.skills.forEach(function (m) { m.p = Math.round(m.p * 4.5); }); if ((k.found || []).indexOf('shrine-edge') >= 0) { f.mercy = 1; f.st.hp = Math.round(f.st.hp * 0.75); } } // knelt at its shrine first: it does not want to win
    else if (who === 'wren') { f = SYS().monster({ name: '???', g: '🌀', c: '#b46bff', school: 'Electromagnetic', moves: [['Reach for you', 24], ['Cry out', 36]] }, L, 'boss', 0); f.fam = 'humanoid'; f.st.hp = Math.round(f.st.hp * 1.6); f.skills.forEach(function (m) { m.p = Math.round(m.p * 4); }); }
    else fail('Fight what?');
    f.story = who; return f;
  }
  function need(f) { return f && f.story === 'wren' ? 0.45 : 0.8; }
  function after(c, k, e, result) { var s = st(k), w = e.foe && e.foe.story; if (s) { s.f = s.f || {}; if (result === 'win' || (w === 'wren' && result === 'lose')) s.f[w] = 1; } return { xp: 0 }; } // she runs either way: nobody wins that one
  function pay(c, k, S, owner) { // once in a lifetime, however often you walk it again
    var s = st(k), out = {}; s.paid = s.paid || {}; if (S.gives && k.mats) { k.mats[S.gives] = 0; delete k.mats[S.gives]; }
    if (S.item) { k.mats = k.mats || {}; k.mats[S.item] = 1; out.item = S.item; }
    if (s.paid[S.id] || owner) return out; s.paid[S.id] = 1;
    if (S.tech && TECH()) { k.tech = k.tech || {}; out.tech = S.tech.filter(function (id) { if (k.tech[id]) return false; TECH().learn(c, id); return true; }).map(function (id) { return TECH().BY[id].name; }); }
    if (S.coin) { c.manicules = (c.manicules || 0) + S.coin; out.coin = S.coin; } if (S.bread) { k.mats = k.mats || {}; k.mats.bread = (k.mats.bread || 0) + S.bread; out.bread = S.bread; }
    if (S.xp) { var g = SYS().addXp(c, SYS().needAt(c.level) * S.xp); out.xp = g.gained; } if (S.failed) { s.failed = 1; out.title = 'The One Who Failed the Tutorial'; }
    return out;
  }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; COOL.story = 0.3;
  EXT.story = function (c, k, a, ctx, tl) {
    var s = st(k);
    if (a.go === 'begin') { if (!s) k.story = { s: 0, f: {}, paid: {}, fresh: (k.tut || 0) < 1 ? 1 : 0 }; else if (s.s >= STEPS.length) { s.s = 0; s.f = {}; } return { at: at(k) }; }
    if (!s) tl.fail('Your story has not begun.');
    if (a.go === 'skip') { s.s = STEPS.length; s.skipped = 1; s.fresh = 0; return { skipped: 1 }; }
    var S = STEPS[s.s]; if (!S || S.id !== a.done) tl.fail('The story is not there.'); if (S.fight && !(s.f || {})[S.fight]) tl.fail('That is not over yet.');
    var got = pay(c, k, S, tl.owner); s.s++; if (/^[SABC]$/.test(a.rank || '')) { s.rank = s.rank || {}; s.rank[S.id] = a.rank; } if (S.id === 'king') k.tut = Math.max(0, k.tut || 0);
    return { got: got, at: at(k), done: done(k) };
  };
  root.ELY_STORY = { STEPS: STEPS, IDX: IDX, at: at, done: done, foe: foe, need: need, after: after };
})(typeof window !== 'undefined' ? window : globalThis);
