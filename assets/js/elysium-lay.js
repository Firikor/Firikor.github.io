/* Laying (v24): energy does not have to be thrown. It can be put somewhere and kept there.
   A laid part is four answers: what energy (force, heat, cold, current, light, dark, acid, poison, antimatter), where it lives (in your
   body, in your weapon, in the space round you, in a space out there), for how long, and how much. Everything else follows from those:
   there is no list of buffs. How much of it goes wrong is your precision: force you cannot place finely goes into your own bones.
   Loaded after elysium-phys.js and before elysium-weave.js; the same on the server, which prices every fight with it. */
(function (root) {
  'use strict';
  var P = root.ELY_PHYS, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var EL = {
    force: { name: 'Put force', schools: ['Kinetic'], stuff: 'force', from: ['press', 'launch', 'haste', 'ward'], col: '#d9dde6' },
    warm: { name: 'Put heat', schools: ['Thermal'], stuff: 'heat', from: ['heat'], fx: 'burn', col: '#ff8a3a' },
    chill: { name: 'Keep heat out', schools: ['Thermal'], stuff: 'cold', from: ['cool'], fx: 'slow', col: '#9fe4ff', dev: 1 },
    volt: { name: 'Hold charge apart', schools: ['Electromagnetic'], stuff: 'current', from: ['current'], fx: 'shock', col: '#a9c4ff' },
    glow: { name: 'Put light', schools: ['Electromagnetic'], stuff: 'light', from: ['light'], fx: 'blind', col: '#fff3cf' },
    dark: { name: 'Take light in', schools: ['Electromagnetic'], stuff: 'darkness', from: [], col: '#050308', dev: 1 },
    sour: { name: 'Put acid', schools: ['Chemistry'], stuff: 'acid', from: ['react'], fx: 'corrode', col: '#c6ff5a' },
    venom: { name: 'Put poison', schools: ['Chemistry'], stuff: 'poison', from: ['toxin'], fx: 'poison', col: '#8bd35a' },
    mana: { name: 'Put mana', schools: ['Manipulation'], stuff: 'mana', from: ['mana'], fx: 'weaken', col: '#9fdcff' },
    draw: { name: 'Draw manicules in', schools: ['Kinetic', 'Thermal', 'Electromagnetic', 'Chemistry', 'Antimatter', 'Healing', 'Manipulation', 'Demon'], stuff: 'manicules', from: ['draw'], col: '#cfe6ff' }, // what every soul does all day, done on purpose
    void: { name: 'Put antimatter', schools: ['Antimatter'], stuff: 'antimatter', from: ['annihilate'], col: '#e6b8ff' }
  };
  var AT = { me: 'in your body', blade: 'in your weapon', around: 'round you', there: 'where they stand' }, WAY = { out: 'pushing outward', in: 'pulling inward', down: 'pressing down', up: 'holding you up' };
  var BY = {}; Object.keys(EL).forEach(function (k) {
    EL[k].id = k; EL[k].from.forEach(function (m) { BY[m] = k; });
    P.MECH['l_' + k] = { name: EL[k].name + ' somewhere, and keep it there', schools: EL[k].schools, fields: ['energy', 'lasts'], self: 1, lay: k, law: 'E = P · t', E: function (r) { return r.energy; } };
  });
  P.FIELDS.energy = { label: 'energy', unit: 'J', min: 1, max: 1e15 }; P.FIELDS.lasts = { label: 'time it is kept', unit: 's', min: 0.05, max: 60 };
  function el(r) { var m = r && P.MECH[r.mech]; return m && m.lay ? EL[m.lay] : null; }

  /* ───── reading ───── where the words put the energy; null if they throw it */
  var N = '(\\d+(?:\\.\\d+)?|a|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)', NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
  var BODY = /\b(my|your|the) (own |whole |entire )?(body|skin|limbs?|legs?|arms?|muscles?|bones?|nerves?|movements?|moves?|motions?|steps?|strides?|jumps?|leaps?|self|feet)\b|\bmyself\b|\b(coat|cover|cloak|wrap|clad|surround|shroud|enhance|empower|strengthen|reinforce|fill|charge|infuse|make|let) me\b|\bmy speed\b|\bi (glow|shine|dazzle|burn|radiate|become|turn|am) /,
    BLADE = /\b(my|the|your) (own )?((left|right|both) )?(weapons?|swords?|blades?|spears?|axes?|hammers?|daggers?|kni(?:fe|ves)|bow|arrows?|shield|fists?|hands?|knuckles|punch(es)?|kicks?|strikes?|blows?|hits?|attacks?|swings?|edge)\b/,
    KEEP = /\b(enhanc|strengthen|empower|reinforc|boost|amplif|increas|add|coat|cover|cloak|wrap|clad|clothe|infus|imbu|fill|surround|sheath|shroud|envelop|charg|enchant|heat(s|ing)? up|heat|warm|cool|chill|electrif|energi[sz]|load|lace|keep|make|let|give|put|lay|set|light|poison|ignit|behind|absorb|drink|swallow|radiat|glow|shin|dazzl|run|flow|carr|gain|hold|land|have|has|burn)\w*\b/,
    BETTER = /\b(jump|leap|run|move|walk|sprint|dodge|dash|climb|step)(s|ing)? (much |even |a lot |far )?(higher|faster|harder|further|farther|quicker|stronger)\b|\b(more|extra|added) (force|strength|power|momentum) (to|in|into|behind) (all |every |each )?(of )?(my |the )?(movements?|moves?|steps?|body)\b|\bforce of my (movements?|moves?|body|steps?|legs)\b/,
    HARDER = /\b(punch|hit|strike|kick|swing|attack)(es|s|ing)? (much |even |a lot |far )?(harder|stronger|heavier|faster)\b/,
    FLY = /\b(fly|flying|hover\w*|glid\w*|float\w*|levitat\w* (myself|me|my body)|(hold|lift|keep|carry|push) (me|myself|my body) (up|in the air|off the ground|above)|walk on (the )?air|make (me|myself|my body) (lighter|weightless)|weightless|wings?)\b/,
    ROUND = /\b(around|about|round|near) (me|myself|my body|us)\b|\bfrom my (whole |entire )?body\b|\b(in|to) (every|all) directions?\b|\bevery(one|thing|body) (around|near|close)\b|\b(aura|radius|dome|bubble|sphere of influence)\b|\bpeople (around|near)\b|\bon (every|all) sides?\b/,
    THERE = /\b(around|over|round|on|under) (it|them|him|her|the (enemy|target|foe|beast))\b|\bwhere (it|they|he|she) (stands?|is|are)\b|\bover there\b/,
    SPACE = /\b(space|spaces|area|zone|field|cloud|region|patch|pool|room|fog|mist|haze|place|void|domain)\b/,
    FLASH = /\b(flash\w*|flare|glare|burst of (\w+ )?light|blinding (\w+ )?light|pulse of (\w+ )?light|blinds? (every|all|them|it|people|anyone))\b/,
    DARK = /\b(darkness|dark|shadows?|black(ness|out)?|pitch|void of light|unseen|invisib\w*|vanish\w*|unlit)\b|\b(absorb|swallow|drink|eat|take|devour|draw|suck|remove|steal)\w* (in )?(all |every |any )?(of )?(the )?(\w+ )?light\b|\bblock (out )?(all |the )?light\b/;
  function dark(t) { return DARK.test(t) && !/\bdark (blue|red|green|purple|matter|energy)\b/.test(t) && !/\b(black|dark) (ball|spear|sword|flame|fire|lightning|stone)/.test(t); }
  function secs(t) { var m = t.match(new RegExp('\\b(?:for|lasts?|lasting|over|during)(?: for)?(?: the)?(?: next| about| around)? ' + N + ' ?(s|secs?|seconds?|minutes?|mins?)\\b')); if (m) return (NUM[m[1]] != null ? NUM[m[1]] : +m[1]) * (/^min/.test(m[2]) ? 60 : 1); return null; }
  function radius(t) { var m = t.match(/(\d+(?:\.\d+)?) ?(?:m|met(?:re|er)s?)\b(?! ?(?:\/|per|a second))/); return m ? +m[1] : null; }
  function mechFor(c, t) { // words about your own body or weapon that name no energy: it is your own kind
    if (dark(t) || /\b(glow|shin|gleam|dazzl|bright|radian)\w*\b/.test(t)) return 'light'; if (FLY.test(t) || BETTER.test(t) || HARDER.test(t)) return 'press'; if (!(BODY.test(t) || BLADE.test(t)) || !/\b(enhanc|strengthen|empower|reinforc|boost|amplif|infus|imbu|coat|charg|enchant)\w*\b/.test(t)) return null;
    var S = root.ELY_SYS, sc = S ? S.schoolsOf(c)[0] : (c || {}).affinity; return { Thermal: 'heat', Electromagnetic: 'current', Chemistry: 'react', Antimatter: 'annihilate' }[sc] || 'press';
  }
  function read(t, mech) {
    var d = dark(t), k = d ? 'dark' : BY[mech]; if (!k) return null; if (k === 'draw') return { el: 'draw', at: 'me', lasts: clamp(secs(t) || 10, 1, 60) }; var T = secs(t), full = /\buntil\b.*\b(mana|soul|energy|reserves?)\b.*\b(full|maximum|max|capacity|back|restored)\b|\buntil (i am|i'm) full\b/.test(t), o = { el: k }, thrown = /\b(throw|hurl|shoot|fling|launch|(?:i|and) fire|send|cast|beam|laser|bolt|ball|spear of|ray|lance|orb)\w*\b(?! (up|light in))/.test(t), leap = /\b(leap|dash|lunge|pounce|throw|launch|hurl) ?(myself|at|back|forward|to|towards?|up|over|away)\b/.test(t);
    if (k === 'force') {
      if (FLY.test(t) && !/\b(birds?|butterfl)/.test(t) && !/\b(make|let|send|it|them)\b.*\bfly\b/.test(t.replace(/\b(make|let) (me|myself)\b/g, ''))) { o.at = 'me'; o.way = 'up'; }
      else if (leap && !T) return null;
      else if (BETTER.test(t)) o.at = 'me'; else if (HARDER.test(t)) o.at = 'blade';
      else if (BODY.test(t) && KEEP.test(t) && !thrown) o.at = 'me'; else if (BLADE.test(t) && KEEP.test(t) && !thrown && !/\bwith (my|the) (hands?|fists?)\b/.test(t)) o.at = 'blade';
      else if ((ROUND.test(t) || SPACE.test(t)) && (T || /\b(field|aura|zone|gravity|dome|bubble)\b/.test(t))) o.at = THERE.test(t) ? 'there' : 'around'; else return null;
      if (o.at === 'around' || o.at === 'there') o.way = /\b(pull|draw|inward|suck|drag|towards? me)\w*\b/.test(t) ? 'in' : /\b(down|gravity|heav|pin|crush|slow|hold)\w*\b/.test(t) ? 'down' : 'out';
    } else if (k === 'glow' && FLASH.test(t) && !/\b(beam|laser|ray|bolt|lance)\b/.test(t)) { o.at = THERE.test(t) && !ROUND.test(t) ? 'there' : 'around'; if (!T) T = 0.1; }
    else if (k === 'dark') o.at = BLADE.test(t) && !BODY.test(t) ? 'blade' : (SPACE.test(t) || ROUND.test(t)) && !/\b(from|of|off|on) my (whole |entire )?(body|skin)\b/.test(t) ? (THERE.test(t) || !ROUND.test(t) && /\b(on|over|at) (it|them|the)\b/.test(t) ? 'there' : 'around') : THERE.test(t) ? 'there' : 'me';
    else if (thrown && !T) return null;
    else if (BLADE.test(t) && KEEP.test(t) && !/\b(from|with|in|between|out of) (my|both|the) (own |both )?(hands?|fists?)\b/.test(t)) o.at = 'blade';
    else if (ROUND.test(t) && !/\b(ring|wave|circle|wall|spirals?)\b/.test(t)) o.at = 'around';
    else if (BODY.test(t) && (KEEP.test(t) || k === 'mana') && !/\bfrom my\b/.test(t)) o.at = 'me';
    else if (SPACE.test(t) && (T || THERE.test(t) || /\b(cloud|pool|zone|fog|mist)\b/.test(t))) o.at = THERE.test(t) || !/\baround me\b/.test(t) ? 'there' : 'around';
    else return null;
    if (full && k === 'dark') { o.full = 1; T = 60; } o.lasts = clamp(T || (o.way === 'up' ? 12 : o.at === 'me' ? 6 : o.at === 'blade' ? 8 : 4), 0.05, 60); if (o.at === 'around' || o.at === 'there') { var R = radius(t); if (R) o.rad = clamp(R, 1, 60); } return o;
  }
  var WORDS = /^(chunk|lump|manic|manac|prana|opponent|enhanc|strengthen|empower|reinforc|boost|amplif|increas|add|coat|cover|cloak|wrap|clad|infus|imbu|fill|surround|sheath|shroud|envelop|charg|enchant|keep|give|put|lay|absorb|drink|swallow|radiat|glow|movement|motion|limb|muscle|bone|skin|weapon|blade|sword|knuckle|jump|run|higher|harder|faster|stronger|further|around|aura|radius|dome|bubble|space|zone|cloud|region|flash|flare|glare|blind|dark|shadow|black|void|unseen|invisib|vanish|until|full|capacity|reach|maximum|instantan|extreme|intens|bleed|burn|request|spell|skill|release|people|everyone|opponent|kinetic|base|hover|glid|float|levitat|weightless|lighter|wing|come|coming|leaving|stop|instead|leave|during|next|edge|swing|kick|punch|gravity|creat|but|wide|inward|outward|stand|shine|shining|bright|dazzl|nobody|anyone|look|see|blow|carr|force)\w*$/;
  function budget(c, r) { var e = el(r), S = root.ELY_SYS, mine = S ? S.schoolsOf(c) : [], sc = e.schools.filter(function (s) { return mine.indexOf(s) >= 0; })[0], B = P.budget(c, sc || e.schools[0]) * (sc ? 1 : P.OFF || 0.25); return isFinite(B) ? B : 1e7; }
  function make(c, o) { var r = { mech: 'l_' + o.el, shape: 'touch', distance: 0, at: o.at, lasts: o.lasts, energy: 1 }; if (o.way) r.way = o.way; if (o.full) r.full = 1; if (o.rad) r.rad = o.rad; var B = budget(c, r), E = B * (o.el === 'draw' ? 0.02 * o.lasts : o.way === 'up' ? 0.7 : o.full ? 0.15 : 0.35);
    if (o.el === 'draw') { r.energy = Number(Math.max(1, Math.min(E, B * 0.6)).toPrecision(3)); return r; }
    if (r.way !== 'up' && (r.at === 'me' || r.at === 'blade')) { r.energy = E; E = Math.min(E, holds(c, EL[o.el]) * Math.max(1, r.lasts * 2) / (r.at === 'blade' ? 1.25 : 1)); } // as much as you can place without hurting yourself, unless you ask for more
    else if (r.at !== 'me') { var R = o.rad || 9; if (o.el === 'dark' || o.el === 'glow') E = Math.min(E, o.el === 'dark' ? 14 * R * R * R : o.lasts <= 0.5 ? 11 * R * R * R * 4 : 12 * R * R * R * r.lasts); else if (!o.rad && 12 * R * R * R * r.lasts < E) r.rad = R; } // more than fills nine metres makes it thicker, not wider
    r.energy = Number(Math.max(1, E).toPrecision(3)); return r; }
  function holds(c, e) { return root.ELY_PHYS && String((c || {}).alias || '').toLowerCase() === 'i de bez' ? 1e9 : (root.ELY_REALM ? root.ELY_REALM.sideK(c).fine : 1) * 300 * Math.pow(1 + P.ctl(c).pre / 20, 1.3) * (1 + mast(c, e) / 150); }
  function keep(a, r) { r.at = AT[a.at] ? a.at : 'me'; if (WAY[a.way]) r.way = a.way; if (a.full && r.mech === 'l_dark') r.full = 1; if (+a.rad > 0) r.rad = clamp(+a.rad, 1, 60); r.lasts = clamp(+r.lasts || 4, 0.05, 60); return r; }

  /* ───── what it does ───── the same numbers for the words, the world and the server */
  function mast(c, e) { return Math.max.apply(null, e.schools.map(function (s) { return ((c && c.masteries) || {})[s] || 0; })); }
  function work(c, r) {
    var e = el(r), E = +r.energy || 0, T = +r.lasts || 1, B = budget(c, r), own = root.ELY_BODY && String((c || {}).alias || '').toLowerCase() === 'i de bez', o = { el: e.id, at: r.at, way: r.way, T: T, E: E, W: E / T, full: r.full ? 1 : 0, fx: e.fx || null, col: r.col || e.col };
    if (e.id === 'draw') { o.at = 'me'; o.fx = null; o.mult = 1; o.drink = own ? 0.2 : DRAW * (1 - Math.exp(-40 * E / T / B)); return o; } // the harder you pull, the less each joule brings
    if (e.id === 'dark' && r.at === 'me') o.drink = DRINK;
    if (r.at === 'me' || r.at === 'blade') {
      if (r.way === 'up') { o.pool = E; o.stray = own ? 0 : clamp(0.6 - Math.log(1 + P.ctl(c).pre / 20) * 0.35, 0, 0.6); return o; }
      o.per = E / Math.max(1, T * 2) * (r.at === 'blade' ? 1.25 : 1); // what each movement carries, at two movements a second
      o.hold = holds(c, e); o.use = Math.min(o.per, o.hold * 10); // what you can place exactly where it belongs
      o.stray = e.id === 'dark' || e.id === 'glow' || e.id === 'chill' ? 0 : clamp(1 - o.hold / Math.max(1, o.per), 0, 0.95);
      o.harm = o.stray * 0.05 * clamp(Math.sqrt(o.per / o.hold) / 2.2, 0.3, 2.2) * (e.id === 'force' ? 1 : 0.6); // share of your life, each time
      o.mult = e.id === 'force' ? clamp(Math.sqrt(1 + o.use / 600), 1, 2.6) : e.id === 'dark' ? 1.15 : e.id === 'glow' ? 1 : clamp(Math.sqrt(1 + o.use / (e.id === 'void' ? 500 : 1500)), 1, e.id === 'void' ? 2.6 : 1.8);
      if (e.id === 'mana' && P.opened(c, 'Manipulation').training) { o.mult = 1; o.fx = null; o.train = 1; o.harm = o.stray = 0; }
      if (r.at === 'me' && e.id !== 'force') o.mult = 1 + (o.mult - 1) * 0.5; if (e.id === 'chill' && o.per > 800) o.fx = 'freeze';
      return o;
    }
    var flash = e.id === 'glow' && T <= 0.5, R0 = flash ? Math.cbrt(E / 11) : e.id === 'dark' ? Math.cbrt(E / 14) : clamp(Math.cbrt(E / T / 12), 1.5, 40); o.flash = flash; o.R = clamp(r.rad || R0, 1, 60); o.k = clamp(Math.pow(R0 / o.R, 1.5), 0.15, 3);
    o.p = /^(glow|dark)$/.test(e.id) ? 0 : Math.round(clamp((6 + 54 * Math.sqrt(clamp(E / B, 0, 1))) * 0.9 * Math.min(1.4, o.k) * (e.id === 'force' ? 0.45 : e.id === 'void' ? 1.25 : 1), 0, 70)); return o;
  }
  /* a flash: how much reaches an eye at d metres, against what blinds it. It falls with the cube of the distance */
  function glare(w, d) { return w.E / Math.pow(Math.max(1, d), 3) / 11; }
  function blindFor(g) { return g < 1 ? 0 : clamp(2 + 2.2 * Math.log(g), 2, 10); }
  function stunFor(g, agi) { return g < 1 ? 0 : clamp(Math.cbrt(g) * 14 / Math.max(4, agi || 13) - 0.7, 0, 2.6); } // quick eyes shut in time
  function blow(w, s) { // what a blow becomes with this laid in the arm behind it
    var fx = (s.fx || []).slice(); if (w.el === 'warm') fx = fx.filter(function (f) { return f !== 'bleed'; }); if (w.fx && fx.indexOf(w.fx) < 0) fx.push(w.fx); return Object.assign({}, s, { fx: fx, laid: w.el });
  }
  /* the server's side: what is laid at time t, and what it is worth to the blows after it */
  function judge(L, c, s, t, foe, hit) { // L: list kept through one fight. Returns extra damage
    var add = 0; if (!s.recipe || !root.ELY_WEAVE) return 0;
    root.ELY_WEAVE.parts(s.recipe).forEach(function (r) { if (!el(r)) return; var w = work(c, r); if (w.at === 'me' || w.at === 'blade') { if (w.el === 'draw') L.forEach(function (x) { if (x.el === 'draw') x.till = Math.min(x.till, t); }); L.push({ till: t + w.T * 1000 + 1200, el: w.el, mult: w.mult || 1, burn: /^(burn|poison)$/.test(w.fx || ''), drink: w.drink || 0, from: t }); } else if (w.p) { add += hit({ p: w.p, school: el(r).schools[0], fx: [] }); if (/^(burn|poison)$/.test(w.fx || '')) L.dot = 1; } }); return add;
  }
  function multAt(L, t) { return L.reduce(function (m, x) { if (x.till < t || x.from > t) return m; if (x.burn) L.dot = 1; return Math.max(m, x.mult); }, 1); }
  function drank(L, a, b, max) { return L.reduce(function (s, x) { return s + (x.drink ? Math.max(0, Math.min(b, x.till) - Math.max(a, x.from)) / 1000 * x.drink * max : 0); }, 0); }
  var DRAW = 0.045, DRINK = 0.05; // light taken in comes back as mana: this share of your pool each second, in full day

  /* ───── saying it back ───── */
  function n1(x) { return x >= 10 ? Math.round(x) : Math.round(x * 10) / 10; }
  function when(T) { return T <= 0.5 ? 'for an instant' : 'for ' + n1(T) + ' s'; }
  function tell(r, c) {
    var e = el(r), w = work(c || {}, r), J = P.fmtJ(w.E), t = when(w.T);
    if (e.id === 'draw') { var S = root.ELY_SYS, mx = S && c && c.stats ? S.stats(c).mp : 100; return 'your soul pulls the manicules out of the air about ' + n1(1 + w.drink / 0.015) + ' times as fast ' + t + ': some ' + Math.round(w.drink * w.T * mx) + ' mana more than you would have had.'; }
    if (w.train) return 'you take hold of the mana already in you and turn it round in your body ' + t + '. It does nothing to anybody. It is how you learn to hold it.';
    if (w.way === 'up') return 'force holds you up: hold jump to rise, let go to glide down, until ' + J + ' is spent or ' + n1(w.T) + ' s are gone.';
    if (r.at === 'me') return { force: 'every movement you make carries ' + P.fmtJ(w.per) + ' more ' + t + ': you jump higher, run faster and hit harder.', dark: 'your body gives back no light ' + (r.full ? 'until your mana is full' : t) + ': you are a black shape that is hard to see, and the light you take in becomes mana.', glow: 'light pours off you ' + t + ': it is hard to look at you, and hard to miss you.', mana: 'raw mana runs through your body ' + t + ': your blows carry it past the flesh and into the soul.' }[e.id] || e.stuff + ' runs through your body ' + t + ': your blows carry it, and so does anything that touches you.';
    if (r.at === 'blade') return { force: 'your blows carry ' + P.fmtJ(w.per) + ' more ' + t + '.', warm: 'your weapon burns hot ' + t + ': wounds are seared shut, so nothing bleeds, but everything it touches burns.', chill: 'your weapon drinks heat ' + t + ': what it touches slows' + (w.fx === 'freeze' ? ', then freezes' : '') + '.', dark: 'your weapon gives back no light ' + t + ': they cannot see it coming.', glow: 'your weapon is too bright to look at ' + t + '.', mana: 'your weapon carries raw mana ' + t + ': what it touches feels it in the soul, and hits back softer.' }[e.id] || 'your weapon carries ' + e.stuff + ' ' + t + '.';
    var pl = r.at === 'there' ? 'where they stand' : 'round you', R = n1(w.R) + ' m';
    if (w.flash) return 'light bursts out ' + (r.at === 'there' ? 'where they stand' : 'of you') + ' in one instant. It blinds everything that sees within ' + R + ', worst close by, and stuns whatever is too slow to shut its eyes.';
    if (e.id === 'dark') return 'a space ' + R + ' wide each way ' + pl + ' has no light in it ' + t + '. Nothing can see in, out or through.'; if (e.id === 'glow') return 'the air ' + pl + ' blazes ' + t + ', ' + R + ' each way. Nothing in it can see.';
    if (e.id === 'force') return 'force fills the space ' + pl + ', ' + R + ' each way, ' + ({ in: 'dragging everything to the middle', down: 'so that everything in it is pressed down and slowed', out: 'throwing everything out' }[r.way || 'out']) + ' ' + t + '.'; return e.stuff + ' fills the space ' + pl + ' ' + t + ', ' + R + ' each way.';
  }
  function costs(c, r) { // what it will do to you, said before you do it
    var w = work(c, r); if (w.el === 'draw') return 'Doing it again starts it afresh: the air has only so much in it. Any soul can do this.'; if (r.at === 'around' && !w.flash && !/^(dark|glow|force)$/.test(w.el)) return 'It leaves a hollow where you stand.'; if (!(w.stray > 0.02) || w.way === 'up' && w.stray < 0.05) return w.per || w.pool ? 'You can place this exactly where it belongs. It does not hurt you.' : '';
    if (w.way === 'up') return 'Your hold is rough: ' + Math.round(w.stray * 100) + '% of it only shakes you about.'; return 'You can place ' + P.fmtJ(w.hold) + ' of that finely. The rest goes into your own ' + (r.at === 'blade' ? 'hands' : 'legs and hands') + ': about ' + Math.max(1, Math.round(w.harm * 100)) + '% of your life ' + (r.at === 'blade' ? 'each blow' : 'each jump, dash or blow') + '. Precision, or less energy, cures that.';
  }
  root.ELY_LAY = { fly: function (t) { return FLY.test(t); }, EL: EL, AT: AT, WAY: WAY, el: el, dark: dark, read: read, make: make, keep: keep, mechFor: mechFor, WORDS: WORDS, work: work, glare: glare, blindFor: blindFor, stunFor: stunFor, blow: blow, judge: judge, multAt: multAt, drank: drank, DRINK: DRINK, tell: tell, costs: costs };
})(typeof window !== 'undefined' ? window : globalThis);
