/* Elysium techniques (v5): honed physical actions instead of abilities. See docs/elysium-v5.md, sections 1–3.
   A technique is a thing your body (and, for most, your soul) does to matter. Each has a mastery level, raised by using it.
   The table below is data; the engine reads it and never names a technique in its logic, except punch (everyone's first).
   Every technique's energy E (joules) is computed here from the character: Might (str), mastery, body mass, the soul's budget.
   No DOM. Runs in the browser, in Node and in Deno (the server). ES5. Load after elysium-sys.js and elysium-phys.js. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA;
  var SYS = function () { return root.ELY_SYS; }, PHYS = function () { return root.ELY_PHYS; };
  var G = 9.81, C = 299792458, E0 = 2000; // E0: the blow every power is measured against (the same 2 kJ weapons use)

  /* body sizes: the same numbers as world/geo.js SPECIES_BODY (mass kg, height m) */
  var BODY = { Human: { mass: 70, height: 1.76 }, Giant: { mass: 320, height: 2.9 }, 'Elf-kin': { mass: 62, height: 1.92 }, 'Mer-folk': { mass: 82, height: 1.82 }, God: { mass: 90, height: 2.2 } };

  /* ───── the table ─────
     school: the magic type that must be yours (null = any body, any soul). kind: strike | move | guard | sense | spell | heal.
     mech: the PHYS mechanism it is (null = body or perception only). tier: self | touch | thrown | reach | field.
     needs: { techId: mastery } before it can be learnt. teacher: NPC id (D.teachers). doing: { what: event, count, every: s }.
     body: the body's own energy (punch | guard | roll). soul: [share of the soul's budget at mastery 1, + per level, max].
     hold: 1 if it is held; mps: [share of your mana pool per second at mastery 1] (falls with mastery).
     fx: statuses in the turn-based fight. words: text that names it in a free-magic attempt. */
  var LIST = [
    { id: 'punch', name: 'Punch', school: null, kind: 'strike', mech: null, tier: 'touch', needs: {}, body: 'punch', castMs: 300, phys: 1,
      what: 'fist (about 0.6 kg with the forearm) at a speed set by Might: E = ½mv²' },
    { id: 'block', name: 'Block', school: null, kind: 'guard', mech: null, tier: 'self', needs: { punch: 2 }, teacher: 'guide', doing: { what: 'block-hit', count: 3, every: 1.5 },
      body: 'guard', hold: 1, mps: [0], fx: ['guard'], castMs: 150, what: 'the guard up: the arms take a blow over a longer stopping distance' },
    { id: 'dodge', name: 'Dodge', school: null, kind: 'move', mech: null, tier: 'self', needs: { punch: 2 }, teacher: 'guide', doing: { what: 'dodge-hit', count: 3, every: 1.5 },
      body: 'roll', fx: ['evade'], castMs: 350, what: 'a fast roll that carries your body out of where the blow will land' },
    { id: 'sense-mana', name: 'Sense mana', school: null, kind: 'sense', mech: null, tier: 'self', needs: { punch: 1 }, teacher: 'librarian', doing: { what: 'well-stand', count: 1, every: 20 },
      hold: 1, mps: [0.004], sense: 'mana', castMs: 200, what: 'feel mana within (10 + 2·mastery) m, through walls and fog: wells, caches, and souls as they really are, which is more dimensions than you have' },
    { id: 'mana-shield', name: 'Mana shield', school: null, kind: 'guard', mech: 'ward', tier: 'self', needs: { 'sense-mana': 5 }, teacher: 'spellwright',
      hold: 1, mps: [0.006], shield: 1, fx: ['shield'], castMs: 250, what: 'raw mana held at the skin absorbs energy: 1 mana per 50 J, more with mastery' },
    { id: 'push-off', name: 'Push off', school: 'Kinetic', kind: 'move', mech: 'haste', tier: 'self', needs: { punch: 3 }, teacher: 'guide', doing: { what: 'gap-jump', count: 1, every: 3 },
      soul: [0.03, 0.006, 0.25], fx: ['haste'], castMs: 200, what: 'add kinetic energy to your own body in one direction: impulse √(2E/m)' },
    { id: 'driven-punch', name: 'Driven punch', school: 'Kinetic', kind: 'strike', mech: 'press', tier: 'touch', needs: { punch: 8, 'push-off': 3 }, teacher: 'dojo', doing: { what: 'sprint-punch', count: 3, every: 2 },
      body: 'punch', soul: [0.04, 0.01, 0.3], phys: 1, castMs: 400, what: 'push extra kinetic energy through the fist at the moment of contact' },
    { id: 'spring', name: 'Spring', school: 'Kinetic', kind: 'move', mech: 'haste', tier: 'self', needs: { 'push-off': 5 }, teacher: 'dojo', doing: { what: 'high-jump', count: 3, every: 2 },
      soul: [0.03, 0.006, 0.25], jump: 1, fx: ['haste'], castMs: 250, what: 'push off the ground: a higher, longer jump' },
    { id: 'brace', name: 'Brace', school: 'Kinetic', kind: 'guard', mech: 'ward', tier: 'self', needs: { block: 5, 'push-off': 5 }, teacher: 'dojo', doing: { what: 'block-punch', count: 3, every: 2 },
      body: 'guard', soul: [0.03, 0.006, 0.2], hold: 1, mps: [0.01], fx: ['guard', 'shield'], castMs: 200, what: 'push back against a blow while blocking: absorb more, stagger the striker' },
    { id: 'hurl', name: 'Hurl', school: 'Kinetic', kind: 'spell', mech: 'launch', tier: 'thrown', needs: { 'driven-punch': 10 }, teacher: 'smith', doing: { what: 'stone-throw', count: 5, every: 2 },
      soul: [0.05, 0.008, 0.35], phys: 1, what: 'tear loose matter (a stone from the ground) and throw it' },
    { id: 'shove', name: 'Shove at a distance', school: 'Kinetic', kind: 'spell', mech: 'press', tier: 'reach', needs: { hurl: 15 }, soul: [0.05, 0.008, 0.4], phys: 1, fx: ['slow'],
      what: 'press on a body you are not touching' },
    { id: 'quake', name: 'Quake', school: 'Kinetic', kind: 'spell', mech: 'press', tier: 'field', needs: { shove: 25 }, soul: [0.08, 0.01, 0.6], phys: 1, fx: ['stun'],
      words: /quake|tremor|earthquake|shake the ground/, what: 'a pressure wave through the ground around you' },
    { id: 'warm-touch', name: 'Warm touch', school: 'Thermal', kind: 'spell', mech: 'heat', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', doing: { what: 'fire-touch', count: 3, every: 3 },
      soul: [0.04, 0.008, 0.3], fx: ['burn'], what: 'heat what you touch' },
    { id: 'melt', name: 'Melt', school: 'Thermal', kind: 'spell', mech: 'heat', tier: 'touch', needs: { 'warm-touch': 12 }, soul: [0.1, 0.01, 0.5], fx: ['burn', 'weaken'],
      words: /\bmelt/, what: 'heat a small mass past its melting point by touch (metal glows, drips)' },
    { id: 'chill-touch', name: 'Chill touch', school: 'Thermal', kind: 'spell', mech: 'cool', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', soul: [0.04, 0.008, 0.3], fx: ['slow'],
      what: 'pull heat out of what you touch, and keep it: frost, then ice (deviant souls)' },
    { id: 'still-touch', name: 'Stilling touch', school: 'Kinetic', kind: 'spell', mech: 'still', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', soul: [0.05, 0.008, 0.35], fx: ['slow'],
      what: 'take the motion out of what you touch, and keep it' },
    { id: 'quiet-touch', name: 'Quieting touch', school: 'Electromagnetic', kind: 'spell', mech: 'quiet', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', soul: [0.05, 0.008, 0.35], fx: ['weaken'],
      what: 'take the current out of the nerves you touch, and keep it (deviant souls)' },
    { id: 'heat-reach', name: 'Heat at a distance', school: 'Thermal', kind: 'spell', mech: 'heat', tier: 'reach', needs: { melt: 15 }, soul: [0.06, 0.008, 0.45], fx: ['burn'],
      what: 'heat matter you are not touching' },
    { id: 'sense-light', name: 'Sense light', school: 'Electromagnetic', kind: 'sense', mech: null, tier: 'self', needs: { punch: 1 }, teacher: 'librarian', doing: { what: 'light-stand', count: 1, every: 20 },
      hold: 1, mps: [0.003], sense: 'light', castMs: 200, what: 'feel the light that falls on your skin: direction, colour, brightness' },
    { id: 'release-light', name: 'Release light', school: 'Electromagnetic', kind: 'spell', mech: 'light', tier: 'touch', needs: { 'sense-light': 5 }, soul: [0.02, 0.005, 0.25], fx: ['blind'], flash: 1,
      words: /\bglow|flash/, what: 'emit light from your skin: a glow, a flash that blinds' },
    { id: 'static-touch', name: 'Static touch', school: 'Electromagnetic', kind: 'spell', mech: 'current', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', soul: [0.04, 0.008, 0.3], fx: ['shock'],
      what: 'drive a current through what you touch' },
    { id: 'spectrum', name: 'Wide spectrum', school: 'Electromagnetic', kind: 'sense', mech: null, tier: 'self', needs: { 'release-light': 20 }, hold: 1, mps: [0.005], sense: 'spectrum', castMs: 200,
      words: /infra-?red|ultra-?violet|spectrum|wavelength/, what: 'sense and release beyond visible light: infrared, ultraviolet' },
    { id: 'arc', name: 'Arc', school: 'Electromagnetic', kind: 'spell', mech: 'current', tier: 'reach', needs: { 'static-touch': 15 }, soul: [0.06, 0.008, 0.45], fx: ['shock'],
      words: /\barc\b|lightning/, what: 'current through the air to a target, along ionised air' },
    { id: 'beam', name: 'Beam', school: 'Electromagnetic', kind: 'spell', mech: 'light', tier: 'reach', needs: { 'release-light': 25, spectrum: 5 }, soul: [0.08, 0.01, 0.6], fx: ['burn'],
      words: /\bbeam|laser/, what: 'a focused beam of light' },
    { id: 'invisibility', name: 'Invisibility', school: 'Electromagnetic', kind: 'guard', mech: 'light', tier: 'self', needs: { 'sense-light': 60, 'release-light': 60, spectrum: 40 },
      hold: 1, mps: [0.03], P: 2000, words: /invisib|unseen|vanish|disappear|cloak of light/,
      what: 'sense all light hitting you and re-release it just past your skin; emit none of your own' },
    { id: 'taste-matter', name: 'Taste matter', school: 'Chemistry', kind: 'sense', mech: null, tier: 'touch', needs: { punch: 1 }, teacher: 'librarian', doing: { what: 'touch-matter', count: 5, every: 2 },
      sense: 'matter', castMs: 400, what: 'sense what something is made of by touch' },
    { id: 'corrode-touch', name: 'Corroding touch', school: 'Chemistry', kind: 'spell', mech: 'react', tier: 'touch', needs: { 'taste-matter': 5, punch: 3 }, teacher: 'spellwright',
      soul: [0.04, 0.008, 0.3], fx: ['corrode'], what: 'force a corroding reaction where you touch' },
    { id: 'toxin-touch', name: 'Poison touch', school: 'Chemistry', kind: 'spell', mech: 'toxin', tier: 'touch', needs: { 'corrode-touch': 10 }, soul: [0.04, 0.008, 0.3], fx: ['poison'],
      what: 'build a toxin in what you touch' },
    { id: 'acid-throw', name: 'Acid', school: 'Chemistry', kind: 'spell', mech: 'react', tier: 'thrown', needs: { 'corrode-touch': 15 }, soul: [0.06, 0.008, 0.45], fx: ['corrode'],
      what: 'throw a reacting mass' },
    { id: 'sense-body', name: 'Sense the body', school: 'Healing', kind: 'sense', mech: null, tier: 'touch', needs: { punch: 1 }, teacher: 'librarian', doing: { what: 'rest-hurt', count: 1, every: 10 },
      sense: 'body', castMs: 400, what: 'feel the state of flesh you touch, your own first' },
    { id: 'mend', name: 'Mend', school: 'Healing', kind: 'heal', mech: 'heal', tier: 'self', needs: { 'sense-body': 5 }, teacher: 'spellwright', soul: [0.04, 0.008, 0.35], heal: 1,
      castMs: 600, what: 'rebuild your own torn flesh' },
    { id: 'mend-other', name: 'Mend another', school: 'Healing', kind: 'heal', mech: 'heal', tier: 'touch', needs: { mend: 10 }, soul: [0.04, 0.008, 0.35], heal: 1, ally: 1,
      castMs: 600, words: /heal (him|her|them|another|my friend)|mend (him|her|them|another)/, what: 'rebuild someone else’s flesh by touch' },
    { id: 'regenerate', name: 'Regenerate', school: 'Healing', kind: 'heal', mech: 'regen', tier: 'self', needs: { mend: 20 }, soul: [0.05, 0.008, 0.4], heal: 1, fx: ['regen'],
      castMs: 600, what: 'keep rebuilding over time' },
    { id: 'disrupt-touch', name: 'Disrupting touch', school: 'Manipulation', kind: 'spell', mech: 'disrupt', tier: 'touch', needs: { 'sense-mana': 8 }, teacher: 'spellwright',
      soul: [0.04, 0.008, 0.3], fx: ['stun'], what: 'scramble the mana of a soul you touch (interrupts a cast)' },
    { id: 'drain-touch', name: 'Draining touch', school: 'Manipulation', kind: 'spell', mech: 'drain', tier: 'touch', needs: { 'disrupt-touch': 10 }, soul: [0.04, 0.008, 0.3], fx: ['drain'],
      what: 'draw mana from a soul you touch' },
    { id: 'disrupt-reach', name: 'Disrupt at a distance', school: 'Manipulation', kind: 'spell', mech: 'disrupt', tier: 'reach', needs: { 'disrupt-touch': 20 }, soul: [0.06, 0.008, 0.45], fx: ['stun'],
      what: 'scramble a soul’s mana without touching it' },
    { id: 'speck', name: 'Annihilate a speck', school: 'Antimatter', kind: 'spell', mech: 'annihilate', tier: 'touch', needs: { punch: 5, 'sense-mana': 5 }, teacher: 'spellwright',
      soul: [0.04, 0.008, 0.3], mul: 1.25, what: 'annihilate a speck of matter against what you touch' },
    { id: 'speck-throw', name: 'Thrown speck', school: 'Antimatter', kind: 'spell', mech: 'annihilate', tier: 'thrown', needs: { speck: 20 }, soul: [0.06, 0.008, 0.6], mul: 1.25,
      what: 'the same, thrown' },
    { id: 'blood-price', name: 'Blood price', school: 'Demon', kind: 'strike', mech: 'pact', tier: 'touch', needs: { punch: 3 }, teacher: 'spellwright', body: 'punch', life: [0.02, 0.001, 0.08], phys: 1,
      castMs: 400, what: 'pay with your own life for a strike' }
  ];
  var BY = {}; LIST.forEach(function (t, i) { t.i = i; BY[t.id] = t; });

  /* free magic → technique (design §2): for each mechanism, which technique does it by shape.
     any: every shape. hot: a touch heat past ~1000 K. Kinetic: a ward when your soul is Kinetic. */
  var FAMILY = {
    launch: { any: 'hurl' }, press: { touch: 'driven-punch', bolt: 'shove', wave: 'quake' }, haste: { any: 'push-off' },
    ward: { any: 'mana-shield', Kinetic: 'brace' }, heat: { touch: 'warm-touch', hot: 'melt', bolt: 'heat-reach', wave: 'heat-reach' },
    cool: { any: 'chill-touch' }, still: { any: 'still-touch' }, quiet: { any: 'quiet-touch' }, current: { touch: 'static-touch', bolt: 'arc', wave: 'arc' }, light: { touch: 'release-light', bolt: 'beam', wave: 'release-light' },
    react: { touch: 'corrode-touch', bolt: 'acid-throw', wave: 'acid-throw' }, toxin: { any: 'toxin-touch' }, heal: { any: 'mend' }, regen: { any: 'regenerate' },
    disrupt: { touch: 'disrupt-touch', bolt: 'disrupt-reach', wave: 'disrupt-reach' }, drain: { any: 'drain-touch' },
    annihilate: { touch: 'speck', bolt: 'speck-throw', wave: 'speck-throw' }, pact: { any: 'blood-price' }
  };
  var MELT_K = 1000;          // a touch heat this many kelvin past room temperature needs Melt
  var WAVE_MIN = 20;          // a wave needs the reach technique at this mastery
  var NEED_PER_SHARE = 30;    // required mastery = ceil(30 · E / B)
  var TOUCH = 1.5;            // m: arm's reach for a 1.76 m body

  /* ───── helpers ───── */
  function isOwner(c) { return SYS() ? SYS().isOwner(c) : false; }
  function kit(c) { var k = SYS() ? SYS().kit(c) : (c.kit = c.kit || {}); k.tech = k.tech || {}; return k; }
  function bodyOf(c) { return BODY[c && c.species] || BODY.Human; }
  function xpNeed(lv) { return Math.round(12 * Math.pow(2, (lv - 1) / 10)); }
  function share(a, lv) { return a ? Math.min(a[2], a[0] + a[1] * (lv - 1)) : 0; }
  function mine(c) { return SYS() ? SYS().schoolsOf(c) : [c.affinity]; }
  function schoolOk(c, t) { var P0 = PHYS(), d = P0 && P0.turned(c); if (d && t.mech && t.mech !== 'ward') return P0.may(c, t.mech); if (t.mech === 'still' && !isOwner(c)) return false; if (t.mech === 'cool' && !isOwner(c) && P0 && !P0.canTake(c, 'cool')) return false; return !t.school || isOwner(c) || mine(c).indexOf(t.school) >= 0; }
  function stats(c) { return SYS() ? SYS().stats(c) : { hp: 100, mp: 44, str: 13, int: 13, agi: 13 }; }
  function budget(c, school) { var B = PHYS() ? PHYS().budget(c, school || c.affinity) : 20000; return isFinite(B) ? B : 1e9; }
  function r1(x) { return Math.round(x * 10) / 10; }
  function fmtJ(E) { return PHYS() ? PHYS().fmtJ(E) : Math.round(E) + ' J'; }
  function lvOf(c, id) {
    if (isOwner(c)) return 100;
    var r = kit(c).tech[id]; return r ? r.lv : 0;
  }
  function knows(c, id) { return !!BY[id] && (isOwner(c) || !!kit(c).tech[id]); }
  function needsList(c, t) {
    return Object.keys(t.needs || {}).map(function (id) { return { id: id, name: BY[id] ? BY[id].name : id, lv: t.needs[id], have: lvOf(c, id) }; });
  }
  function needsMet(c, t) { return needsList(c, t).every(function (n) { return n.have >= n.lv; }); }
  function aSchool(s) { return (/^[AEIOU]/.test(s) ? 'an ' : 'a ') + s; }
  function teacherName(id) { var t = D.teachers && D.teachers[id]; return t ? t.name : id; }

  /* ───── the energy of one technique, from the character ───── */
  function physics(c, t, lv) {
    var b = bodyOf(c), st = stats(c), M = b.mass, H = b.height, out = { Eb: 0, Es: 0, facts: [] };
    var school = t.school || (t.soul || t.mech ? c.affinity : null), B = budget(c, school);
    out.B = B;
    // the body's own work
    if (t.body === 'punch') {
      var m = 0.6 * (M / 70) * (1 + Math.min(1, (lv - 1) / 40)); // the hips and shoulder join in as the punch is mastered
      var v = 10.5 * Math.pow(Math.max(1, st.str) / 13, 0.4);
      out.Eb = 0.5 * m * v * v; out.m = Math.round(m * 100) / 100; out.v = r1(v);
      out.facts.push('Fist ' + out.m + ' kg at ' + out.v + ' m/s: ½mv² = ' + fmtJ(out.Eb));
    } else if (t.body === 'guard') {
      var F = 20 * st.str * (H / 1.76), d = Math.min(0.4, 0.15 + 0.005 * (lv - 1));
      out.Eb = F * d; out.guard = Math.min(0.7, 0.3 + 0.01 * (lv - 1));
      out.facts.push('Arms push ' + Math.round(F) + ' N over ' + Math.round(d * 100) + ' cm: they soak ' + fmtJ(out.Eb) + ' of a blow and take ' + Math.round(out.guard * 100) + '% off it');
    } else if (t.body === 'roll') {
      var vr = 2.5 * (1 + st.agi / 100) * (1 + Math.min(0.5, (lv - 1) / 60));
      out.Eb = 0.5 * M * vr * vr; out.iframes = Math.min(600, 250 + 10 * (lv - 1)); out.v = r1(vr);
      out.facts.push('A ' + M + ' kg body rolls at ' + out.v + ' m/s; untouchable for ' + out.iframes + ' ms');
    }
    // the soul's share
    var sh = share(t.soul, lv);
    if (sh > 0) {
      var Es = sh * B;
      switch (t.mech) {
        case 'haste': var dv = Math.min(30, Math.sqrt(2 * Es / M)); Es = 0.5 * M * dv * dv; out.dv = r1(dv);
          if (t.jump) { out.h = r1(dv * dv / (2 * G)); out.facts.push('Pushes ' + M + ' kg off the ground at ' + out.dv + ' m/s: ' + out.h + ' m higher'); }
          else out.facts.push('Impulse √(2E/m): ' + M + ' kg gains ' + out.dv + ' m/s'); break;
        case 'launch': var ms = Math.min(5, 0.2 + 0.02 * (lv - 1)), vs = Math.min(1000, Math.sqrt(2 * Es / ms)); Es = 0.5 * ms * vs * vs; out.m = Math.round(ms * 100) / 100; out.v = Math.round(vs);
          out.facts.push('A ' + out.m + ' kg stone at ' + out.v + ' m/s'); break;
        case 'press': out.F = Math.round(Es / 0.1); out.facts.push(Math.round(out.F) + ' N pressed over 10 cm'); break;
        case 'heat': if (t.id === 'melt') { out.m = Es / (3500 * 1200); out.facts.push(Math.round(out.m * 1e4) / 10 + ' g taken 1200 K past melting'); }
          else { out.dT = Math.round(Es / (0.05 * 3500)); out.facts.push('50 g of them heated by ' + out.dT + ' K'); } break;
        case 'cool': out.dT = Math.min(290, Math.round(Es / (0.05 * 3500))); out.facts.push('50 g of them cooled by ' + out.dT + ' K'); break;
        case 'current': case 'light': out.P = Math.round(Es / 0.1); out.facts.push(fmtJ(out.P).replace('J', 'W') + ' for 0.1 s'); break;
        case 'react': out.mg = Math.round(Es / 2e6 * 1e6); out.facts.push(out.mg + ' mg made to react'); break;
        case 'toxin': out.mg = Math.round(Es / 5e7 * 1e6); out.facts.push(out.mg + ' mg of toxin'); break;
        case 'annihilate': out.ng = r1(Es / (2 * C * C) * 1e12); out.facts.push(out.ng + ' ng annihilated: E = 2mc²'); break;
        case 'heal': case 'regen': out.mg = Math.round(Es / 2e7 * 1e6); out.facts.push(out.mg + ' mg of flesh rebuilt'); break;
        case 'disrupt': case 'drain': out.facts.push(Math.round(sh * 100) + '% of a soul’s cast scrambled'); break;
        case 'ward': out.facts.push('Pushes back with ' + fmtJ(Es)); break;
      }
      out.Es = Es; out.share = sh;
    }
    if (t.life) { out.life = share(t.life, lv); out.facts.push('Paid with ' + r1(out.life * 100) + '% of your life'); }
    if (t.shield) { out.jpm = Math.round(50 * (1 + (lv - 1) / 20)); out.Es = out.jpm * st.mp; out.facts.push('1 mana absorbs ' + out.jpm + ' J; a full pool soaks ' + fmtJ(out.Es)); }
    if (t.P) { out.Es = t.P; out.facts.push('Re-releases about ' + fmtJ(t.P).replace('J', 'W') + ' of light over the skin'); }
    return out;
  }

  /* ───── the hotbar descriptor ───── */
  function rangeOf(c, t, lv) {
    var b = bodyOf(c), touch = TOUCH * (b.height / 1.76), reach = PHYS() ? PHYS().reach(c) : 10;
    if (!isFinite(reach)) reach = 1e4;
    if (t.sense === 'mana') return 10 + 2 * lv;
    if (t.sense === 'light' || t.sense === 'spectrum') return Math.min(reach, 20 + 2 * lv);
    if (t.flash) return r1(Math.min(reach, touch + 0.25 * lv));
    switch (t.tier) {
      case 'self': return 0;
      case 'touch': return r1(touch);
      case 'thrown': case 'reach': return r1(Math.min(reach, Math.max(touch, 2 * lv))); // reach beyond touch needs distance/2 mastery
      case 'field': return r1(Math.min(reach, 2 + 0.5 * lv));
    }
    return 0;
  }
  function skill(c, id, atLv) {
    var t = BY[id]; if (!t) return null;
    var lv = atLv || lvOf(c, id); if (!lv) return null;
    var ph = physics(c, t, lv), st = stats(c), B = ph.B, eff = t.tier === 'field' ? 0.6 : t.tier === 'thrown' || t.tier === 'reach' ? 0.9 : 1;
    var ratio = ph.Es > 0 && !t.hold ? ph.Es / B : 0;
    var self = t.tier === 'self' ? 1 : 0, heal = t.heal ? 1 : 0, offensive = !self && !heal && t.kind !== 'sense';
    var p = 0;
    if (offensive) p = Math.min(60, Math.round(6 + 54 * Math.sqrt(ph.Eb / E0 + eff * ratio + (ph.life ? ph.life * 10 * 0.4 : 0))));
    else if (heal) p = Math.min(60, Math.round(6 + 54 * Math.sqrt(ratio)));
    var mp = 0;
    if (t.soul && !t.hold) mp = Math.max(1, Math.round(st.mp * (0.04 + 0.45 * ratio)));
    else if (t.hold && (t.soul || t.mech)) mp = Math.max(1, Math.round(st.mp * 0.02));
    var mps = t.hold && t.mps && t.mps[0] > 0 ? Math.max(0.1, r1(st.mp * t.mps[0] / (1 + (lv - 1) / 30))) : 0;
    // a giant's soul is always holding its body up, so enhancing that body costs it half the mana (as in PHYS.check)
    if (c && c.species === 'Giant' && t.school === 'Kinetic' && self) { if (mp > 1) mp = Math.max(1, Math.ceil(mp / 2)); if (mps) mps = r1(mps / 2); }
    var charge = ratio >= 0.6 ? 1 : 0;
    var castMs = charge ? 1200 : t.castMs || Math.round(300 + 600 * ratio);
    var E = ph.Eb + ph.Es;
    var s = { id: 't:' + t.id, tech: t.id, name: t.name, lv: lv, kind: t.kind, mech: t.mech, tier: t.tier, school: t.school,
      E: Math.round(E * 100) / 100, p: p, mp: mp, castMs: castMs, range: rangeOf(c, t, lv), fx: (t.fx || []).slice(),
      self: self, hold: t.hold ? 1 : 0, mps: mps, heal: heal, phys: t.phys ? 1 : 0, charge: charge, mul: t.mul || 1, soul: ph.life || 0, crit: 0,
      law: t.what, facts: ph.facts };
    if (t.ally) s.ally = 1;
    var P1 = PHYS(); if (P1 && P1.turned && P1.turned(c) && P1.TAKES[t.mech] === P1.turned(c)) { s.gain = Math.max(2, Math.round(s.mp * 0.8)); s.mp = 0; }
    ['m', 'v', 'dv', 'h', 'guard', 'iframes', 'jpm', 'F', 'dT', 'P'].forEach(function (key) { if (ph[key] != null) s[key] = ph[key]; });
    if (t.sense) s.sense = t.sense;
    if (t.mech === 'press' && ratio >= 0.3 && s.fx.indexOf('stun') < 0) s.fx.push('stun');
    return s;
  }
  /* every technique this character knows, as hotbar descriptors, in the table's order (punch first) */
  function skills(c) { return LIST.filter(function (t) { return knows(c, t.id); }).map(function (t) { return skill(c, t.id); }); }

  /* ───── what you know, and what is in reach ───── */
  function known(c) {
    if (isOwner(c)) return LIST.map(function (t) { return { id: t.id, lv: 100, xp: 0 }; });
    var k = kit(c); return LIST.filter(function (t) { return k.tech[t.id]; }).map(function (t) { return { id: t.id, lv: k.tech[t.id].lv, xp: k.tech[t.id].xp }; });
  }
  function stateOf(c, t) { return knows(c, t.id) ? 'known' : schoolOk(c, t) && needsMet(c, t) ? 'reach' : 'locked'; }
  function tree(c) {
    var k = kit(c);
    return LIST.map(function (t) {
      var r = isOwner(c) ? { lv: 100, xp: 0 } : k.tech[t.id], state = stateOf(c, t);
      return { id: t.id, name: t.name, school: t.school, kind: t.kind, tier: t.tier, state: state, lv: r ? r.lv : 0, xp: r ? Math.floor(r.xp) : 0,
        need: r ? Math.max(0, Math.ceil(xpNeed(r.lv) - r.xp)) : 0, needs: needsList(c, t), teacher: t.teacher || null,
        teacherName: t.teacher ? teacherName(t.teacher) : null, doing: t.doing ? { what: t.doing.what, count: t.doing.count } : null, what: t.what };
    });
  }
  function canLearn(c, id) {
    var t = BY[id];
    if (!t) return { ok: false, why: 'There is no such technique.' };
    if (knows(c, id)) return { ok: false, why: 'You already know ' + t.name + '.' };
    if (!schoolOk(c, t)) return { ok: false, why: t.name + ' is ' + aSchool(t.school) + ' technique; your soul converts ' + mine(c).join(' and ') + '.' };
    if (t.mech === 'current' && root.ELY_FIELD && !root.ELY_FIELD.charged(c)) return { ok: false, why: t.name + ' needs charge pulled apart, and only mer-folk souls can do that. Yours makes light.' };
    var miss = needsList(c, t).filter(function (n) { return n.have < n.lv; });
    if (miss.length) return { ok: false, why: t.name + ' needs ' + missText(miss) + '.', need: miss };
    return { ok: true, why: '' };
  }
  function missText(list) {
    return list.map(function (n) { return n.name + ' ' + n.lv + (n.have ? ' (yours is ' + n.have + ')' : ' (you have not learnt it)'); }).join(', ');
  }
  function learn(c, id) { var k = kit(c); k.tech[id] = { lv: 1, xp: 0 }; return BY[id]; }

  /* ───── mastery: XP per level grows like skill levels, 12·2^((lv−1)/10) ───── */
  function gain(c, id, amount) {
    var k = kit(c), r = k.tech[id]; if (!r || !(amount > 0) || isOwner(c)) return 0;
    var bonus = ((D.species[c.species] || {}).techXp || {})[id] || 1, tb = SYS() ? SYS().titleBuff(c, 'skillXp') : 0, ups = 0;
    r.xp += amount * bonus * (1 + tb);
    while (r.xp >= xpNeed(r.lv)) { r.xp -= xpNeed(r.lv); r.lv++; ups++; }
    r.xp = Math.round(r.xp * 1000) / 1000;
    return ups;
  }
  /* how much one use, drill or deed is worth: a share of the next level, never more than the character's own level allows */
  function worth(c, id, share_) { var r = kit(c).tech[id]; return r ? xpNeed(Math.min(r.lv, Math.max(1, c.level || 1))) * share_ : 0; }

  /* ───── learning by doing ───── */
  function doingFor(c, event) {
    return LIST.filter(function (t) { return t.doing && t.doing.what === event; });
  }
  function events() { var o = {}; LIST.forEach(function (t) { if (t.doing) o[t.doing.what] = { count: t.doing.count, every: t.doing.every || 1, tech: t.id }; }); return o; }

  /* ───── the technique check for a free-magic recipe (design §2) ───── */
  function fromText(text) {
    var t = String(text || '').toLowerCase();
    for (var i = 0; i < LIST.length; i++) if (LIST[i].words && LIST[i].words.test(t)) return LIST[i].id;
    return null;
  }
  function techFor(c, recipe) {
    var mech = recipe.mech, f = FAMILY[mech]; if (!f) return null;
    if (recipe.tech && BY[recipe.tech] && BY[recipe.tech].mech === mech) return recipe.tech;
    var shape = recipe.shape === 'touch' || recipe.shape === 'wave' ? recipe.shape : 'bolt';
    if (f.Kinetic && mine(c)[0] === 'Kinetic' && PHYS() && PHYS().MECH[mech].schools.filter(function (s) { return mine(c).indexOf(s) >= 0; })[0] === 'Kinetic') return f.Kinetic;
    if (f.any) return f.any;
    if (shape === 'touch' && f.hot && mech === 'heat') {
      var dT = +recipe.dT; if (isFinite(dT) && dT >= MELT_K) return f.hot;
    }
    return f[shape] || f.bolt || f.touch;
  }
  function energyOf(c, recipe, B) {
    var P = PHYS(); if (!P || !P.MECH[recipe.mech]) return 0;
    var r = {}; Object.keys(recipe).forEach(function (k) { r[k] = typeof recipe[k] === 'string' && k !== 'mech' && k !== 'shape' && k !== 'tech' ? +recipe[k] : recipe[k]; });
    var E = P.MECH[recipe.mech].E(r, B); return isFinite(E) && E > 0 ? E : 0;
  }
  function required(c, recipe) {
    recipe = recipe || {};
    var id = techFor(c, recipe), t = BY[id];
    if (!t) return { ok: false, tech: null, need: [], why: 'No technique does that.' };
    if (isOwner(c)) return { ok: true, tech: id, need: [], why: '', learn: false };
    if (!schoolOk(c, t)) return { ok: false, tech: id, need: needsList(c, t).filter(function (n) { return n.have < n.lv; }), school: t.school,
      why: t.name + ' is ' + aSchool(t.school) + ' technique; your soul converts ' + mine(c).join(' and ') + '.' };
    var B = budget(c, t.school || c.affinity), E = recipe.mech === 'pact' ? 0 : energyOf(c, recipe, B);
    var need = [], known_ = knows(c, id), inReach = known_ || needsMet(c, t);
    if (!known_) needsList(c, t).forEach(function (n) { if (n.have < n.lv) need.push(n); });
    var lv = Math.max(1, Math.ceil(NEED_PER_SHARE * E / B - 1e-9));
    if (recipe.mech === 'pact') lv = Math.max(1, Math.ceil((+recipe.soul || 0) - 1)); // a pact: one mastery per % of life past the first
    var dist = +recipe.distance || 0;
    if ((t.tier === 'thrown' || t.tier === 'reach') && dist > TOUCH) lv = Math.max(lv, Math.ceil(dist / 2));
    if (recipe.shape === 'wave' && t.tier !== 'field' && t.tier !== 'self' && t.tier !== 'touch') lv = Math.max(lv, WAVE_MIN);
    var have = known_ ? lvOf(c, id) : inReach ? 1 : 0;
    if (inReach && have < lv) need.push({ id: id, name: t.name, lv: lv, have: known_ ? have : 0 }); // its own level counts once its needs are met
    var ok = !need.length;
    return { ok: ok, tech: id, need: need, E: E, budget: B, lv: lv, learn: ok && !known_,
      why: ok ? '' : 'Needs ' + missText(need) + '.' };
  }

  root.ELY_TECH = { LIST: LIST, BY: BY, FAMILY: FAMILY, BODY: BODY, E0: E0,
    tree: tree, known: known, knows: knows, canLearn: canLearn, skill: skill, skills: skills, 
    required: required, techFor: techFor, fromText: fromText, learn: learn, gain: gain, worth: worth, xpNeed: xpNeed, lvOf: lvOf, physics: physics,
    doingFor: doingFor, events: events, needsList: needsList, needsMet: needsMet, stateOf: stateOf, missText: missText, teacherName: teacherName };
})(typeof window !== 'undefined' ? window : globalThis);
