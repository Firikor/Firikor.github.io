/* Elysium: where two kinds of magic meet (v33). Nobody made a list of combinations. A thing that is hot is one state, a thing that is wet is another, and there is only one way
   those two can go. Each of these is what really happens; finding one out is worth something the first time, and works whether you know it or not.
   The world does the meeting (world/main.js: met). This says what there is, and what you have seen. The same on the server. */
(function (root) {
  /* what a thing carries after it has been touched: which halves there are, and how you come by them */
  var HALF = { heat: ['heat', 'Fire, or anything hot'], cold: ['cold', 'Cold, or ice'], wet: ['wet', 'Water: throw it, stand them in it, or wait for rain'], current: ['current', 'Lightning'], light: ['light', 'Light'], stone: ['rock', 'Stone, or any hard blow'], iron: ['sword', 'Iron: a thrown blade, needle or hammer'], sand: ['sand', 'Sand'], wind: ['push', 'Wind, or a push'], poison: ['skull', 'Poison'], acid: ['chem', 'Acid'], ice: ['ice', 'Ice on them'] };
  var MEET = [
    { id: 'crack', a: 'heat', b: 'cold', name: 'The Crack', d: 0.1, what: 'Hot things are bigger. Cool one at once and the outside shrinks round an inside that has not heard yet. It cracks.' },
    { id: 'steam', a: 'heat', b: 'wet', name: 'Steam', d: 0.05, what: 'Water turned to steam wants seventeen hundred times the room. It takes it.' },
    { id: 'through', a: 'current', b: 'wet', name: 'Through the Water', d: 0.08, what: 'Current goes where it is let. Water lets it, and so does everybody else standing in it.' },
    { id: 'set', a: 'cold', b: 'wet', name: 'Set Fast', d: 0.04, what: 'Wet, and then cold. What was running down them is now holding them.' },
    { id: 'burnoff', a: 'heat', b: 'poison', name: 'Burn-off', d: 0.1, what: 'Most things that poison you also burn, and in the air they burn all at once.' },
    { id: 'bellows', a: 'heat', b: 'wind', name: 'Bellows', d: 0.07, what: 'A fire is only as big as its breath. You gave it more.' },
    { id: 'rod', a: 'current', b: 'iron', name: 'The Rod', d: 0.1, what: 'There was iron in them. Lightning was always going to find it.' },
    { id: 'prism', a: 'light', b: 'ice', name: 'Prism', d: 0.07, what: 'Light goes into ice as one thing and comes out as several, in every direction, and some of those directions have eyes.' },
    { id: 'bite', a: 'acid', b: 'heat', name: 'Quicker, Warmer', d: 0.09, what: 'Every ten degrees, a reaction goes about twice as fast. You gave it a hundred.' },
    { id: 'glass', a: 'heat', b: 'sand', name: 'Glass', d: 0.05, what: 'Sand, melted, is glass. They are wearing it. The next hard blow will be a bad one.' },
    { id: 'shatter', a: 'stone', b: 'ice', name: 'Shatter', d: 0.12, what: 'Frozen things do not bend. That is the whole of the trick: they do not bend.' },
    { id: 'pits', a: 'acid', b: 'iron', name: 'Eaten Iron', d: 0.07, what: 'Acid and iron make rust, and a gas that likes a flame. The iron was in them at the time.' }
  ], BY = {}; MEET.forEach(function (m) { BY[m.id] = m; });
  /* which halves a thing you cast leaves on what it touches */
  function halves(r) {
    if (!r) return []; switch (r.mech) { case 'heat': case 'l_warm': return ['heat']; case 'cool': case 'l_chill': return ['cold', 'ice']; case 'volt': case 'current': case 'l_volt': return ['current']; case 'ray': return r.lam > 750 ? ['heat'] : ['light']; case 'push': return (r.el || 0) < -50 || (r.rad || 0) < -0.5 ? ['stone'] : ['wind']; case 'brew': return r.m === 'acid' ? ['acid'] : ['poison']; case 'light': case 'l_glow': return ['light']; case 'react': case 'l_sour': return ['acid']; case 'toxin': case 'l_venom': return ['poison']; case 'press': case 'l_force': return r.dir === 'down' || r.dir === 'hold' ? ['stone'] : ['wind'];
      case 'launch': return r.of === 'water' || r.made === 'water' ? ['wet'] : ({ ice: ['cold', 'ice'], iron: ['iron', 'stone'], sand: ['sand'], air: ['wind'] })[r.made] || ['stone']; } return [];
  }
  /* what meets, given what is on them already (half → how fresh, 0 to 1) and what has just arrived */
  function meets(on, now) { var out = []; MEET.forEach(function (m) { if (now.indexOf(m.a) >= 0 && on[m.b] || now.indexOf(m.b) >= 0 && on[m.a]) out.push(m); }); return out; }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; COOL.met = 0.5;
  EXT.met = function (c, k, a, x, tl) {
    var m = BY[String(a.id || '')]; if (!m) tl.fail('Nothing like that has ever happened.'); k.met = k.met || {}; if (k.met[m.id]) return { id: m.id, n: Object.keys(k.met).length }; k.met[m.id] = tl.now; var S = root.ELY_SYS, xp = 0; if (!tl.owner) xp = S.addXp(c, S.needAt(c.level) * 0.08).gained;
    if (root.ELY_BODY && !tl.owner) ['heat', 'cold', 'current', 'light', 'acid'].forEach(function (h) { if (m.a !== h && m.b !== h) return; var f = root.ELY_BODY.FIELD_OF[{ heat: 'heat', cold: 'cool', current: 'current', light: 'light', acid: 'react' }[h]]; if (f) root.ELY_BODY.learn(c, 'f', f, 1.2); }); return { id: m.id, first: 1, xp: xp, n: Object.keys(k.met).length };
  };
  root.ELY_MEET = { HALF: HALF, MEET: MEET, BY: BY, halves: halves, meets: meets };
})(typeof window !== 'undefined' ? window : globalThis);
