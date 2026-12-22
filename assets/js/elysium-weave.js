/* Weaving (v16): a description becomes a list of parts, each one thing your soul does, one after another or together.
   Nothing is guessed. What is read is shown; what cannot be done is said, with why; what was not read is said too.
   A part is a recipe (elysium-phys.js: what energy, how much, into what) with a shape in the world:
     n how many · form what it looks like · from where it starts · path how it travels · dir which way it pushes · size · pace · wait · last · col
   Loaded after elysium-phys.js, whose parse and check it takes over; the same on the server. */
(function (root) {
  'use strict';
  var P = root.ELY_PHYS, one = P.check, parse1 = P.parse, clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, MAXP = 4, MAXN = 24;
  var FORMS = { ball: 'a ball', spear: 'a spear', sword: 'a sword', blade: 'a crescent', needle: 'a needle', hammer: 'a hammer', disc: 'a disc', hand: 'a hand', serpent: 'a serpent', bird: 'a bird', beam: 'a beam', wall: 'a wall', ring: 'a ring', cone: 'a breath', burst: 'a burst', pillar: 'a pillar' };
  var MANY = { ball: 'balls', spear: 'spears', sword: 'swords', blade: 'crescents', needle: 'needles', hammer: 'hammers', disc: 'discs', hand: 'hands', serpent: 'serpents', bird: 'birds', beam: 'beams', wall: 'walls', ring: 'rings', cone: 'breaths', burst: 'bursts', pillar: 'pillars' };
  var FROM = { hand: 'from your hand', sky: 'out of the sky', ground: 'up out of the ground', behind: 'from behind them', sides: 'from every side' };
  var PATH = { straight: 'straight', arc: 'in an arc', curve: 'curving in', spiral: 'spiralling', seek: 'following them' };
  var DIR = { away: 'away from you', pull: 'towards you', up: 'up into the air', down: 'down into the ground', hold: 'so that they cannot move' };
  var LEAP = { to: 'at them', away: 'back, away from them', up: 'up into the air', on: 'the way you face' };
  var COLS = { red: '#ff4a3a', orange: '#ff9a3a', yellow: '#ffe05a', gold: '#ffd07a', golden: '#ffd07a', green: '#5fe07a', emerald: '#3fd89a', cyan: '#6ff0ff', blue: '#5a9bff', purple: '#a86bff', violet: '#a86bff', pink: '#ff8fd0', white: '#ffffff', black: '#1a1424', silver: '#cfd8e6', crimson: '#d8283a' };
  var STUFF = { heat: 'fire', cool: 'cold', launch: 'stone', press: 'force', current: 'lightning', light: 'light', react: 'acid', toxin: 'poison', annihilate: 'antimatter', disrupt: 'disruption', drain: 'hunger' };
  var NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, 'a dozen': 12, dozen: 12, dozens: 24, hundred: 24, hundreds: 24, thousand: 24, thousands: 24, several: 5, many: 10, 'a few': 3, few: 3, swarm: 14, volley: 8, barrage: 12, flurry: 8, hail: 16, storm: 16, handful: 5, pair: 2 };
  var THING = '(stones?|rocks?|boulders?|spears?|lances?|javelins?|needles?|shards?|splinters?|icicles?|blades?|crescents?|slashes|balls?|orbs?|spheres?|bolts?|arrows?|darts?|kni(?:fe|ves)|daggers?|swords?|beams?|rays?|birds?|ravens?|phoenix(?:es)?|snakes?|serpents?|dragons?|hammers?|hands?|fists?|bullets?|pellets?|missiles?|spikes?|drops?|sparks?|flames?|discs?|disks?|pillars?|columns?|walls?|rings?|fireballs?|bombs?|meteors?|comets?|stars?|threads?|whips?|tendrils?|chains?|axes?|waves?|explosions?|bursts?)';
  var FORM = [['wall', /\b(walls?|barricade|rampart|curtain)\b/], ['ring', /\b(rings?|circles?|halos?)\b/], ['pillar', /\b(pillars?|columns?|geysers?|spikes? (erupt|burst|rise|shoot|come) )/], ['cone', /\b(breath|breathe|cone|spray|fan of|spew)\b/], ['beam', /\b(beams?|rays?|lasers?)\b/], ['serpent', /\b(serpents?|snakes?|dragons?|whips?|tendrils?|chains?|threads?)\b/], ['bird', /\b(birds?|ravens?|phoenix(es)?|hawks?|eagles?|crows?)\b/], ['sword', /\b(swords?|kni(fe|ves)|daggers?|katanas?)\b/], ['hammer', /\b(hammers?|axes?|maces?)\b/], ['hand', /\b(giant |huge |stone |fiery )?(fists?|hands? (made )?(out )?of|claws?)\b/], ['needle', /\b(needles?|splinters?|darts?|pins)\b/], ['spear', /\b(spears?|lances?|javelins?|arrows?|icicles?|shards?|spikes?|bolts?)\b/], ['blade', /\b(blades?|crescents?|slash(es)?|scythes?)\b/], ['disc', /\b(discs?|disks?|chakrams?|saws?)\b/], ['burst', /\b(explod\w*|explosions?|bursts?|blast(s|ed|ing)?|detonat\w*|bombs?|shockwaves?|nova)\b/], ['ball', /\b(balls?|orbs?|spheres?|fireballs?|bullets?|pellets?|missiles?|meteors?|comets?|globes?)\b/]];
  var FROMW = [['sky', /\b(from|out of) (the )?(sky|above|overhead|heavens?|clouds?)\b|\brain(s|ing|ed)?\b(?! and)|\b(falls?|falling|drops?|dropping|crash(es|ing)?) (down )?(on|onto|upon|from)\b|\bmeteors?\b|\babove (it|them|him|her|their|its)\b/], ['ground', /\b(from|out of|up from) (the )?(below|beneath|under(neath)?|ground|earth|floor)\b|\berupt\w*|\bunder (its|their|his|her) feet\b|\bbeneath (it|them|him|her)\b/], ['behind', /\bfrom behind\b|\bbehind (it|them|him|her)\b|\bin the back\b/], ['sides', /\b(from )?(all|every|both) (sides?|directions?|angles?)\b|\bsurround\w*|\bconverg\w*|\bencircl\w*|\ball around (it|them|him|her)\b/]];
  var PATHW = [['seek', /\bhoming\b|\bseek\w*|\b(follow|track|chas|hunt)\w* (it|them|him|her|the|down)\b|\bnever miss\w*/], ['spiral', /\bspiral\w*|\bcorkscrew\w*|\btwist\w*|\bspinning round\b/], ['curve', /\bcurv\w*|\bswerv\w*|\bbend\w* (round|around)\b|\baround (its|their|his|her) (guard|shield)\b/], ['arc', /\barc(s|ing)?\b|\blob\w*/]];
  /* things no energy does. Said plainly, with what could be done instead. */
  var CANNOT = [
    [/\b(stop|freeze|slow|reverse|rewind|turn back)\w* (down )?time\b|\btime (stops?|freezes?|slows?)\b/, 'Time is not made of anything you can push on. You can hold them still instead: “I hold it in place”.'],
    [/\bteleport\w*|\bblink\b|\bwarp\b|\bappear behind\b|\bportals?\b/, 'Nothing gets from here to there without crossing between. Throw yourself: “I leap at it at 12 m/s”.'],
    [/\b(turn|transform|change|morph)\w* (it|them|him|her|the \w+|myself|me) into\b|\bpolymorph\w*|\bpetrif\w*/, 'You can heat, break, push or poison a body. You cannot tell it to be another one.'],
    [/\b(summon|conjure|create|make|call)\w* (a |an |the |my |some |\w+ ){0,3}(wolf|wolves|beast|creature|monster|minion|army|soldier|skeleton|golem|demon|ghost|spirit|clone|copy|double|pet)s?\b|\bclones?\b|\braise the dead\b|\bresurrect\w*/, 'You cannot make something that lives. You can give a cast its shape: “a serpent of fire”, “three birds of light”.'],
    [/\b(control|read|take over|enter|charm)\w* (its|their|his|her|the) (mind|thoughts|body)\b|\bmind control\b|\bhypnoti\w*|\bpossess\w*|\bput (it|them|him|her) to sleep\b/, 'A mind is not a lever. You can scramble a soul for a moment: “I disrupt 30% of their mana”.'],
    [/\billusions?\b|\bdecoy\b|\binvisib\w*|\bunseen\b|\bvanish\w*/, 'You cannot weave a picture of something, or its absence, yet.'],
    [/\b(shadows?|darkness)\b/, 'Darkness is only where light is not: there is nothing there to throw. You can blind them with light.'],
    [/\bblack holes?\b|\bsingularit\w*/, 'That takes more mass than this world has.'],
    [/\b(kill|destroy|end|erase)\w* (it|them|him|her|everything|everyone) (instantly|at once|in one)\b|\binstant(ly)? kill\w*|\binfinite\b|\bunlimited\b|\binvincib\w*|\bimmortal\w*/, 'It takes the energy it takes. Say what you do to them, and how hard.'],
    [/\b(grow|shrink|enlarge)\w* (it|them|him|her|me|myself)\b|\bgiant form\b/, 'A body has the mass it has.'],
    [/\b(steal|take)\w* (its|their|his|her) (weapon|item|armou?r|strength|power|soul)\b/, 'You can drain mana. The rest stays theirs.']
  ];
  var PLAIN = /^(i|my|me|myself|the|a|an|of|to|at|it|its|them|their|they|him|his|her|he|she|and|or|then|so|that|which|with|by|in|on|into|onto|from|for|as|is|are|be|will|would|use|using|make|makes|made|let|send|sends|cast|casts|soul|mana|energy|power|magic|will|hand|hands|palm|front|toward|towards|against|through|over|up|down|out|off|around|round|this|these|those|some|all|every|each|other|another|same|time|times|one|two|enemy|enemies|foe|foes|target|beast|monster|monk|opponent|creature|body|bodies|hit|hits|hitting|strike|strikes|attack|attacks|very|really|just|more|most|much|hard|harder|strong|strongly|powerful|sharp|dry|wet|hot|cold|air|when|while|until|after|before|once|if|not|no|do|does|goes|go|going|come|comes|coming|get|gets|turn|turns|also|again|now|next|finally|first|second|seconds|metres?|meters?|about|degrees?|joules?|per|away|back|high|low|long|small|big|large|huge|giant|tiny|massive|enormous|fast|quick|quickly|slow|slowly|have|has|having|can|could|want|like|shape|shaped|form|forms|into|made|legs?|arms?|feet|foot|face|head|chest|nearest|near|nearby|has|been|speed|point|tip|end|side|sides|place|ground|there|here|where|what|both|only|still|part|matter)$/;

  function pick(list, t) { for (var i = 0; i < list.length; i++) if (list[i][1].test(t)) return list[i][0]; return null; }
  function num(w) { w = String(w).trim(); return NUM[w] != null ? NUM[w] : /^\d+$/.test(w) ? +w : null; }
  /* which kind of energy a clause names; null if it names none */
  var EXTRA = [['haste', /\b(leap|dash|lunge|jump|pounce|rush|charge|fly|throw myself|launch myself|hurl myself|propel (me|myself)|step back|dodge back)\w*\b/], ['press', /\b(pull|drag|yank|reel|lift|raise|levitate|hoist|hold|pin|bind|root|trap|immobili[sz]e|gravity|heavier|weigh|wind|gust|gale|air|telekin\w*|force|shockwave|push|shove|knock)\w*\b/], ['launch', /\b(sword|needle|dagger|kni(fe|ves)|hammer|axe|metal|iron|steel|glass|meteor|bullet|spike|shard|arrow|dart|spear|javelin|sand|boulder)s?\b/]];
  function mechOf(c, t) {
    if (new RegExp(THING + ' (made )?(out )?of (solid |raw |sharp |loose )?(stone|rock|earth|sand|mud|clay|metal|iron|steel|glass|water)\\b').test(t) || new RegExp('\\b(stone|rock|earthen|iron|steel|metal|glass) ' + THING).test(t) && !/\b(break|crack|push|roll|shatter)\w*/.test(t)) return 'launch';
    if (/\bexplo\w*/.test(t) && !/\b(reaction|chemical|acid|corro)\w*/.test(t)) { t = t.replace(/\bexplo\w*/g, ' '); var q = mechOf(c, t); return q || (/\bexplosion|\bexplosive/.test(t) ? 'heat' : null); }
    if (/\b(leap|dash|lunge|pounce|throw myself|launch myself|hurl myself|propel (me|myself)|step back|jump)\w*\b/.test(t) && !/\b(make|let) (it|them)\b/.test(t)) return 'haste';
    var L = P.MECH_WORDS, i; for (i = 0; i < L.length; i++) if (L[i][1].test(t) && !(L[i][0] === 'light' && /\blight(ly|er)?\b(?= (touch|push|tap))/.test(t)) && !(L[i][0] === 'launch' && /\b(pull|lift|hold|drag)\b/.test(t))) return L[i][0];
    for (i = 0; i < EXTRA.length; i++) if (EXTRA[i][1].test(t)) return EXTRA[i][0]; return null;
  }
  function modifiers(t, mech) {
    var o = {}, m = t.match(new RegExp('\\b(\\d+|' + Object.keys(NUM).filter(function (k) { return !/^(a|an|one)$/.test(k); }).join('|') + ')\\b(?: of)?(?: (?!kg|g|m|s|j|kj|n|kn|w|kw|degrees)[a-z-]+){0,3}? ' + THING + '\\b')); if (m) { var n = num(m[1]); if (n > 1) o.n = Math.min(MAXN, n); }
    if (!o.n && /\brain(s|ing)?\b/.test(t)) o.n = 14; if (!o.n && /\b(needles|shards|spears|swords|arrows|stones|rocks|orbs|bolts|birds|blades|spikes|knives|daggers|meteors|sparks|fireballs|bullets)\b/.test(t)) o.n = 3;
    var f = pick(FORM, t), fr = pick(FROMW, t), p = pick(PATHW, t); if (f && !(f === 'ball' && mech === 'launch')) o.form = f; if (fr) o.from = fr; if (p) o.path = p;
    if (/\b(explod|detonat|burst|blow up|blows up)\w*/.test(t) && o.form !== 'burst') o.boom = 1; else if (o.form === 'burst' && /\b(ball|orb|sphere|spear|arrow|needle|stone|rock|throw|hurl|shoot|fire at)\w*\b/.test(t)) { o.boom = 1; delete o.form; var f2 = pick(FORM.filter(function (x) { return x[0] !== 'burst'; }), t); if (f2) o.form = f2; }
    if (/\bspikes?\b/.test(t) && o.from === 'ground') o.form = 'pillar'; if (o.form === 'hand' && mech !== 'launch' && !/fists?|hands? (made )?(out )?of|claws?/.test(t)) delete o.form;
    if (/\b(tiny|minuscule)\b/.test(t)) o.size = 0.5; else if (/\bsmall\b/.test(t)) o.size = 0.7; else if (/\b(huge|giant|massive|enormous|colossal|gigantic)\b/.test(t)) o.size = 2.4; else if (/\b(big|large)\b/.test(t)) o.size = 1.6;
    if (/\bslow(ly)?\b/.test(t) && mech !== 'cool') o.pace = 0.5; else if (/\b(fast|quick|quickly|swift|swiftly|instant|instantly|speeding)\b/.test(t)) o.pace = 1.7;
    m = t.match(/\b(?:after|wait(?:s|ing)?(?: for)?|delay(?:ed)?(?: by| of)?|in) (\d+(?:\.\d+)?|a|one|two|three|four) ?(?:s|secs?|seconds?)\b/); if (m) o.wait = NUM[m[1]] != null ? NUM[m[1]] : +m[1]; else if (/\b(a moment|moments) later\b|\bafter a moment\b/.test(t)) o.wait = 0.8;
    m = t.match(/\b(?:for|lasts?(?: for)?|lasting|stays?(?: for)?|staying(?: for)?) (\d+(?:\.\d+)?|a|one|two|three|four|five) ?(?:s|secs?|seconds?)\b/); if (m) o.last = NUM[m[1]] != null ? NUM[m[1]] : +m[1];
    if (mech === 'press') { o.dir = /\b(pull|drag|yank|reel)\w*|\btowards? me\b|\bto me\b/.test(t) ? 'pull' : /\b(hold|pin|bind|root|trap|immobili)\w*|\bin place\b|\bcannot move\b/.test(t) ? 'hold' : /\b(lift|raise|levitat|hoist)\w*|\binto the air\b|\bupwards?\b|\bup in the air\b/.test(t) ? 'up' : /\bslam\w*|\bgravity\b|\bheavier\b|\bdown\b|\binto the ground\b/.test(t) ? 'down' : 'away'; }
    if (mech === 'haste') { var lp = /\b(leap|dash|lunge|jump|pounce|rush|charge|fly|myself|step back)\w*\b/.test(t); if (lp) o.leap = /\b(back|away|out of)\w*\b/.test(t) ? 'away' : /\b(up|high|into the air|over)\b/.test(t) ? 'up' : /\b(at|to|toward|towards|into|behind) (it|them|him|her|the \w+|my)\b/.test(t) ? 'to' : 'on'; }
    for (var k in COLS) if (new RegExp('\\b' + k + '\\b').test(t)) { o.col = COLS[k]; break; }
    return o;
  }
  function strip(t) { return t.replace(/\b(?:after|wait(?:s|ing)?(?: for)?|delay(?:ed)?(?: by| of)?|in) (\d+(?:\.\d+)?|a|one|two|three|four) ?(?:s|secs?|seconds?)\b/g, ' '); }

  /* the reading: { recipe, cannot: [{ w, why }], idle: [words that changed nothing], none } */
  function read(c, text) {
    var t = ' ' + String(text || '').toLowerCase().replace(/[’‘]/g, "'").replace(/,(\d{3})/g, '$1').replace(/\s+/g, ' ') + ' ', out = { recipe: null, cannot: [], idle: [], none: false };
    CANNOT.forEach(function (x) { var m = t.match(x[0]); if (m) { out.cannot.push({ w: m[0].trim(), why: x[1] }); t = t.replace(m[0], ' '); } });
    var bits = t.split(/\s*(?:[;,]|\.(?!\d)|\b(?:and then|then|and|while|before|which|followed by|as well as|so that|so)\b)\s*/).filter(function (x) { return x && x.trim(); }), seq = [], lead = '', marks = t.match(/\b(?:and then|then|followed by|before)\b/g) || [];
    bits.forEach(function (b) {
      var mech = mechOf(c, b), last = seq[seq.length - 1], at = t.indexOf(b), then = last && /\b(then|followed by|before)\b/.test(t.slice(last.end, at + 1)); if (!mech) { if (/^\s*(wait|after|pause)\b/.test(b)) { lead += ' ' + b; return; } if (last) { last.t += ' ' + b; last.end = at + b.length; } else lead += ' ' + b; return; }
      if (last && !then && mech === 'press' && /\b(strik|hit|punch|slam)\w*\b/.test(b) && !/\b(push|pull|crush|press|lift|hold|shove|force|down|ground|fist|kick|my|i)\b/.test(b)) { last.t += ' ' + b; last.end = at + b.length; return; } // "and strikes from behind" is about what was already sent
      if (last && mech === 'press' && last.mech === 'press' && modifiers(b, 'press').dir !== modifiers(last.t, 'press').dir) then = then || 1; // lifted, and then slammed: two things
      // the same thing said again is more about the same thing, unless you say "then" or name something new
      if (last && last.mech === mech && !then && !/\b(another|second|more)\b/.test(b)) { last.t += ' ' + b; last.end = at + b.length; return; }
      // "throw it", "and it explodes": the verb belongs to what was already named
      if (last && !then && mech === 'launch' && /\b(it|them|this|that)\b/.test(b) && !/stone|rock|boulder|spear|arrow|sword|needle|kni|dagger|water|earth|sand/.test(b)) { last.t += ' ' + b; last.end = at + b.length; return; }
      seq.push({ mech: mech, t: lead + ' ' + b, then: then, end: at + b.length }); lead = '';
    });
    if (!seq.length) { out.none = true; if (!t.trim()) out.empty = true; }
    if (seq.length > MAXP) { out.cannot.push({ w: seq.slice(MAXP).map(function (x) { return x.t.trim(); }).join(', '), why: 'One weave holds ' + MAXP + ' parts at most.' }); seq = seq.slice(0, MAXP); }
    var parts = seq.map(function (s) { var r = parse1(c, strip(s.t), null, s.mech), o = modifiers(s.t, s.mech); for (var k in o) r[k] = o[k]; if (r.on && s.mech === 'launch' && (o.form || o.n || o.from)) delete r.on; if (r.on) { delete r.form; delete r.from; delete r.n; delete r.path; delete r.dir; } if (s.then && !r.wait) r.wait = 0.45; if (r.leap && !/m\/s|metres per|mph|km/.test(s.t)) r.speed = 10; r._said = /\d/.test(strip(s.t)); return r; });
    // a push, a pull or a lift is worth nothing without weight behind it; how hard you say it counts everywhere
    var amt = /\b(gently|softly|lightly|a little|weakly)\b/.test(t) ? 0.12 : /\b(with everything|everything i have|all (of )?my (strength|power|might|energy|soul|mana)|as hard as i can|full (power|force))\b/.test(t) ? 0.94 : 0;
    parts.forEach(function (r) { if (r._said || r.on || r.mech === 'haste' || r.mech === 'pact') return; var f = frac(c, r), w = amt ? amt / parts.length : r.mech === 'press' ? 0.4 / parts.length : 0; if (w && f > 0) P.scale(r, r.mech, w / f); });
    // together they must fit one soul: what you gave no number for is made smaller
    var sum = 0, free = 0, use = parts.map(function (r) { var e = frac(c, r); if (r._said) sum += e; else free += e; return e; }); if (sum + free > 0.96 && free > 0) { var k = Math.max(0.05, (0.94 - Math.min(0.85, sum)) / free); if (k < 1) parts.forEach(function (r) { if (!r._said) P.scale(r, r.mech, k); }); }
    parts.forEach(function (r) { delete r._said; for (var q in r) if (typeof r[q] === 'number') r[q] = Number(r[q].toPrecision(3)); });
    if (parts.length) { out.recipe = parts[0]; if (parts.length > 1) out.recipe.then = parts.slice(1); }
    var seen = {}; (t.match(/[a-z][a-z'-]{2,}/g) || []).forEach(function (w) { if (PLAIN.test(w) || seen[w] || NUM[w] != null || COLS[w]) return; seen[w] = 1; if (P.MECH_WORDS.concat(EXTRA, FORM, FROMW, PATHW).some(function (x) { return x[1].test(w) || x[1].test(' ' + w + ' it'); })) return; if (new RegExp('^' + THING + '$').test(w) || root.ELY_BODY && root.ELY_BODY.organIn(w) || root.ELY_MATTER && root.ELY_MATTER.read('the ' + w, 'press').on) return; if (/^(rain|falls?|erupts?|kg|kilograms?|grams?|watts?|newtons?|kelvin|celsius|percent|behind|above|below|beneath|under|directions?|angles?|sky|slams?|leaves|explodes?|lasts?|lasting|stays?|spins?|spinning|throws?|flies|flying|waits?|moment|later|touch|wave|field|area|everywhere|swarm|volley|between|set|sets|blood|inside|burning|sharpened|enough|sent|gently|softly|lightly|little|weakly|everything|strength|might|full)$/.test(w)) return; out.idle.push(w); });
    return out;
  }
  function parse(c, text) { var r = read(c, text); return r.recipe || parse1(c, text); }
  function frac(c, r) { var m = P.MECH[r.mech]; if (!m) return 0; var mine = root.ELY_SYS ? root.ELY_SYS.schoolsOf(c) : [], sc = m.schools.filter(function (s) { return mine.indexOf(s) >= 0; })[0], B = P.budget(c, sc || m.schools[0]) * (sc ? 1 : 0.5); return isFinite(B) ? m.E(r, B) / B : 0; }
  function partsOf(r) { return r ? [r].concat(Array.isArray(r.then) ? r.then.slice(0, MAXP - 1) : []) : []; }
  function shapeOf(r) { // only what a shape can carry
    var o = {}, n = Math.round(+r.n || 1); if (n > 1) o.n = clamp(n, 2, MAXN); if (FORMS[r.form]) o.form = r.form; if (FROM[r.from] && r.from !== 'hand') o.from = r.from; if (PATH[r.path] && r.path !== 'straight') o.path = r.path; if (r.mech === 'press' && DIR[r.dir] && !r.on) o.dir = r.dir; if (r.mech === 'haste' && LEAP[r.leap]) o.leap = r.leap;
    if (r.boom && !r.on && !/^(haste|ward|heal|regen|pact|disrupt|drain)$/.test(r.mech)) o.boom = 1; [['size', 0.4, 3, 1], ['pace', 0.4, 2, 1], ['wait', 0, 5, 0], ['last', 0.5, 8, 0]].forEach(function (x) { var v = +r[x[0]]; if (isFinite(v) && v > 0 && v !== x[3]) o[x[0]] = Math.round(clamp(v, x[1], x[2]) * 100) / 100; }); if (/^#[0-9a-f]{6}$/i.test(r.col || '')) o.col = r.col; return o;
  }
  function plain(r) { return !partsOf(r).some(function (x) { var s = shapeOf(x); return Object.keys(s).some(function (k) { return !(k === 'dir' && s.dir === 'away'); }); }) && !(r.then && r.then.length); }
  function check(c, recipe, text) {
    var ps = partsOf(recipe); if (!ps.length) return one(c, recipe, text); var ck = ps.map(function (r, i) { return one(c, r, ''); }); // the words were judged when they were read; here only the physics is
    ck.forEach(function (k, i) { if (k.recipe) Object.assign(k.recipe, shapeOf(ps[i])); });
    if (ps.length === 1) { if (ck[0].ok) ck[0].spell.parts = part1(ck, 1); return ck[0]; }
    var why = [], facts = [], use = 0, E = 0; ck.forEach(function (k, i) { var nm = 'Part ' + (i + 1); k.why.forEach(function (w) { why.push(nm + ': ' + w); }); k.facts.forEach(function (f) { if (!/^(Costs|While it|Your soul converts)/.test(f)) facts.push(nm + ' · ' + f); }); use += isFinite(k.budget) && k.budget ? k.E / k.budget : 0; E += k.E || 0; });
    var r = Object.assign({}, ck[0].recipe || ps[0]); delete r.then; r.then = ck.slice(1).map(function (k, i) { return k.recipe || ps[i + 1]; });
    if (use > 1.0001) why.push('Together the parts take ' + Math.round(use * 100) + '% of what your soul can convert in one cast.');
    var base = { ok: !why.length, why: why, facts: facts, recipe: r, E: E, budget: use > 0 ? E / use : ck[0].budget, school: ck[0].school, use: use }; if (why.length) return base;
    var atk = ck.filter(function (k) { return !k.spell.self; }), main = atk[0] || ck[0], p2 = atk.reduce(function (s, k) { return s + k.spell.p * k.spell.p; }, 0), fx = []; ck.forEach(function (k) { k.spell.fx.forEach(function (f) { if (fx.indexOf(f) < 0 && !k.spell.self) fx.push(f); }); });
    var mp = ck.reduce(function (s, k) { return s + k.spell.mp; }, 0) + ps.length - 1, castMs = ck.reduce(function (s, k) { return s + k.spell.castMs; }, 0); if (castMs > 8000) { base.ok = false; base.why = ['Gathering all of it would take ' + (castMs / 1000).toFixed(1) + ' s. Ask for less, or practise.']; return base; }
    facts.push('It takes ' + (castMs / 1000).toFixed(1) + ' s to gather, all parts together.'); facts.push('Costs ' + mp + ' mana · power ' + (Math.round(Math.sqrt(p2)) || '—'));
    base.delivered = ck.reduce(function (s, k) { return s + (k.delivered || 0); }, 0);
    base.spell = Object.assign({}, main.spell, { p: Math.min(Math.round(Math.sqrt(p2)), 130), mp: mp, castMs: castMs, fx: atk.length ? fx : ck[0].spell.fx, self: atk.length ? 0 : 1, heal: atk.length ? 0 : ck[0].spell.heal, charge: castMs >= 900 ? 1 : 0, soul: ck.reduce(function (s, k) { return s + k.spell.soul; }, 0), parts: part1(ck, p2) });
    base.school = main.school; return base;
  }
  function part1(ck, p2) { return ck.map(function (k) { return { w: ck.length === 1 ? 1 : k.spell.self || !p2 ? 0 : Math.round(k.spell.p * k.spell.p / p2 * 1000) / 1000, p: k.spell.p, E: k.E, fx: k.spell.fx, self: k.spell.self, heal: k.spell.heal, dT: k.spell.dT, school: k.school }; }); }
  /* what will happen, in words: this is the promise, and the world keeps it (world/forms3d.js) */
  function tell(r) {
    var m = P.MECH[r.mech], J = P.fmtJ(m.E(r, 2e4)), s, n = r.n > 1 ? r.n : 1, of = r.mech === 'launch' ? (r.of ? r.of : 'stone') : STUFF[r.mech], when = r.wait ? (r.wait + ' s later, ') : '';
    if (r.on) s = { heat: 'you heat', cool: 'you chill', current: 'you drive a current through', light: 'you burn with light', press: r.brk ? 'you break' : r.on === 'tree' ? 'you cut through' : 'you push', launch: 'you throw' }[r.mech] + ' the ' + { ground: 'ground under them', stone: 'nearest loose rock', tree: 'nearest tree', grass: 'dry growth by them', wood: 'fallen wood by them' }[r.on] ; if (r.on && !s.match(/undefined/)) return when + s + ' with ' + J + '. The world does the rest.'; if (r.on) return when + 'you act on the ' + r.on + ' by them with ' + J + '. The world does the rest.';
    if (r.mech === 'haste') return when + (r.leap ? 'you throw yourself ' + LEAP[r.leap] + ' at ' + Math.min(25, r.speed) + ' m/s.' : 'your body is quickened for a while.'); if (r.mech === 'ward') return when + 'a ward closes round you and soaks up ' + P.fmtJ(r.absorb) + '.'; if (r.mech === 'heal') return when + 'your torn flesh closes.'; if (r.mech === 'regen') return when + 'your flesh keeps mending for a while.'; if (r.mech === 'pact') return when + 'you pay ' + r.soul + '% of your life and it is torn out of them.';
    if (r.mech === 'press' && !(r.form && r.form !== 'burst' && r.form !== 'wall')) return when + (r.form === 'wall' ? 'the ground heaves up into a wall between you, ' + (r.last || 4) + ' s.' : r.form === 'burst' ? 'force bursts out where they stand, ' + J + '.' : 'they are pressed ' + DIR[r.dir || 'away'] + ' with ' + J + '.');
    if (r.organ && !r.form && !r.n && !r.from && r.mech !== 'launch') return when + 'it happens inside them: ' + of + ' in the ' + r.organ + ', ' + J + (r.dT ? ', ' + Math.round(r.dT) + ' degrees' : '') + '.';
    if (r.mech === 'disrupt' || r.mech === 'drain') return when + (r.mech === 'drain' ? 'you draw ' : 'you scramble ') + r.share + '% of their mana.';
    var f = r.form || (r.mech === 'light' ? 'beam' : r.mech === 'current' ? 'beam' : r.shape === 'wave' ? 'ring' : 'ball'), sz = r.size >= 2 ? 'huge ' : r.size > 1 ? 'big ' : r.size < 0.6 ? 'tiny ' : r.size < 1 ? 'small ' : '', col = ''; for (var k in COLS) if (r.col === COLS[k]) { col = k + ' '; break; }
    if (f === 'wall') return when + 'a ' + sz + 'wall of ' + col + of + ' stands between you for ' + (r.last || 4) + ' s. ' + (/launch|cool/.test(r.mech) ? 'Nothing walks through it.' : 'Whatever crosses it pays.'); if (f === 'ring') return when + 'a ' + sz + 'ring of ' + col + of + ' runs outward from you.'; if (f === 'cone') return when + 'you breathe ' + col + of + ' in front of you.'; if (f === 'burst') return when + col + of + ' bursts where they stand and catches what is near.';
    return when + (n > 1 ? n + ' ' + sz + MANY[f] : FORMS[f].replace(/^a /, sz ? 'a ' + sz : 'a ')) + ' of ' + col + of + (f === 'beam' && !r.from ? ' from your hand to them' : ' ' + (n > 1 ? 'come' : 'comes') + ' ' + FROM[r.from || 'hand']) + (r.path && r.path !== 'straight' ? ', ' + PATH[r.path] : '') + (r.pace > 1 ? ', fast' : r.pace < 1 ? ', slowly' : '') + (r.boom ? ', and ' + (n > 1 ? 'burst' : 'bursts') + ' where ' + (n > 1 ? 'they land' : 'it lands') : '') + (r.organ ? ', aimed at the ' + r.organ : '') + '. ' + J + (n > 1 ? ' between them.' : '.');
  }
  /* ───── skill points ───── they bridge what you imagine and what you can already do. Nothing needs them.
     Weave the same kind of thing often enough and it is a skill, for nothing; a point buys the practice you have not done.
     A skill used enough evolves by itself; points let it evolve sooner. Every fifth level of a skill gives a point back. */
  var TIERS = ['Common', 'Rare', 'Epic', 'Legendary'], EVO_AT = [5, 12, 25], EVO_SELF = [8, 20, 40], EVO_SP = [1, 2, 4];
  var EVOS = { force: { name: 'Heavier', what: 'a sixth more power', p: 7 / 6 }, thrift: { name: 'Leaner', what: 'a fifth less mana', mp: 0.8 }, swift: { name: 'Quicker', what: 'a quarter less time to gather', castMs: 0.75 } };
  function kind(r) { return partsOf(r).map(function (q) { var s = shapeOf(q); return [q.mech, s.form || '', s.from || '', s.path || '', s.dir || '', s.leap || '', q.on || '', q.of || '', s.n > 1 ? 'n' : ''].join('.'); }).join('+'); } // the numbers may change: it is the same thing you are practising
  function need(r) { return 6 + 6 * partsOf(r).length; }
  function done(c, r) { var w = ((c && c.kit) || {}).wove || {}; return Math.min(need(r), (w[kind(r)] || {}).n || 0); }
  function sp(r, c) { var n = partsOf(r).length; return c ? Math.ceil(n * (1 - done(c, r) / need(r)) - 1e-9) : n; }
  function practised(c, r, n) { var k = c.kit = c.kit || {}, w = k.wove = k.wove || {}, id = kind(r); if (!id || id.length > 220) return; var x = w[id] = w[id] || { n: 0 }; x.n = Math.min(99, Math.round((x.n + n) * 10) / 10); x.at = (k.woveN = (k.woveN || 0) + 1); var ids = Object.keys(w); if (ids.length > 24) { ids.sort(function (a, b) { return (w[a].at || 0) - (w[b].at || 0); }); delete w[ids[0]]; } }
  /* a kept skill: { tier, evo: ['force', …] } */
  function evolve(f, lv) { var t = (f.evo || []).length; if (t >= 3) return { tier: 3, full: 1 }; return { tier: t, next: TIERS[t + 1], at: EVO_AT[t], self: EVO_SELF[t], sp: lv >= EVO_SELF[t] ? 0 : EVO_SP[t], can: lv >= EVO_AT[t], lv: lv }; }
  function evolved(s) { (s.evo || []).slice(0, 3).forEach(function (e) { var x = EVOS[e]; if (!x) return; if (x.p && s.p) s.p = Math.round(s.p * x.p); if (x.mp) s.mp = Math.max(1, Math.round(s.mp * x.mp)); if (x.castMs) s.castMs = Math.max(300, Math.round(s.castMs * x.castMs)); }); return s; }
  function earned(k) { return (k.forged || []).reduce(function (n, f, i) { return n + Math.floor((((k.sk || {})['f:' + i] || {}).lv || 1) / 5); }, 0); }
  /* ───── the book of skills ───── every skill anyone makes is written down once, by its kind: what it is, what it was called, the words that
     made it. Say one of those words, or its name, and the work of shaping it is already done; it is only fitted to your own soul. */
  function hash(t) { var a = 5381, b = 52711; for (var i = 0; i < t.length; i++) { a = Math.imul(a, 33) ^ t.charCodeAt(i); b = Math.imul(b, 31) + t.charCodeAt(i); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function bookKey(r) { return 'skill:' + hash(kind(r)); }
  function words(t) { return String(t || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' .-]+/g, ' ').replace(/\s+/g, ' ').replace(/^i (will |would |cast |use )?/, '').trim().slice(0, 140); }
  function entry(old, c, s) { // the page for this kind, with this making added to it
    var e = old && old.kind === kind(s.recipe) ? old : { kind: kind(s.recipe), name: String(s.name || 'Unnamed').slice(0, 40), by: String(c.alias || ''), at: Date.now(), made: [], words: [], recipe: s.recipe, share: partsOf(s.recipe).map(function (r) { return Math.round(clamp(frac(c, r), 0, 1) * 1000) / 1000; }) };
    if (e.made.indexOf(c.alias) < 0) { e.n = (e.n || 0) + 1; e.made = e.made.concat([c.alias]).slice(-40); } [words(s.name), words(s.text)].forEach(function (w) { if (w.length > 2 && e.words.indexOf(w) < 0) e.words = e.words.concat([w]).slice(-12); }); return e;
  }
  function fit(c, e) { // the same skill at the strength your soul has
    var r = JSON.parse(JSON.stringify(e.recipe)), sum = (e.share || []).reduce(function (a, b) { return a + b; }, 0), k = sum > 0.94 ? 0.94 / sum : 1; partsOf(r).forEach(function (p, i) { var f = frac(c, p), w = (e.share || [])[i]; if (f > 0 && w > 0 && p.mech !== 'pact') P.scale(p, p.mech, w * k / f); for (var q in p) if (typeof p[q] === 'number') p[q] = Number(p[q].toPrecision(3)); }); return r;
  }
  function find(book, text) { var w = words(text), hit = null; if (w.length < 3) return null; (book || []).forEach(function (e) { if (e && e.recipe && Array.isArray(e.words) && e.words.indexOf(w) >= 0 && (!hit || (e.n || 0) > (hit.n || 0))) hit = e; }); return hit; }
  function inBook(book, r) { var k = kind(r); return (book || []).filter(function (e) { return e && e.kind === k; })[0] || null; }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}; COOL.wove = 2; COOL.evolve = 1;
  EXT.wove = function (c, k, a, x, tl) { // practice outside a fight: no more of it than there was time for
    if (tl.owner) return {}; var L = Array.isArray(a.list) ? a.list.slice(0, 6) : [], room = clamp((tl.now - (k.woveAt || tl.now - 6e4)) / 2500, 0, 40), out = []; k.woveAt = tl.now;
    L.forEach(function (q) { if (!q || !q.recipe || !(q.n > 0)) return; var ck = check(c, q.recipe, ''); if (!ck.ok) return; var n = Math.min(Math.floor(+q.n), Math.floor(room)); room -= n; if (n > 0) practised(c, ck.recipe, n); out.push({ kind: kind(ck.recipe), n: done(c, ck.recipe), need: need(ck.recipe) }); }); return { list: out };
  };
  EXT.evolve = function (c, k, a, x, tl) {
    var f = k.forged[a.i | 0]; if (!f || !f.recipe) tl.fail('There is no such skill.'); if (!EVOS[a.to]) tl.fail('It does not grow that way.'); var lv = ((k.sk || {})['f:' + (a.i | 0)] || { lv: 1 }).lv, e = evolve(f, lv); if (e.full) tl.fail('It is as far as it goes.'); if (!e.can && !tl.owner) tl.fail('It evolves from level ' + e.at + '. Use it more.');
    var cost = tl.owner ? 0 : e.sp, S = root.ELY_SYS; if (cost > 0 && cost > S.sp(c).free) tl.fail('That takes ' + cost + ' SP now. At level ' + e.self + ' it will evolve for nothing.'); f.evo = (f.evo || []).concat([a.to]); f.sp = (+f.sp || 0) + cost; return { name: f.name, tier: TIERS[f.evo.length], to: a.to, cost: cost };
  };
  P.check = check; P.parse = parse;
  root.ELY_WEAVE = { bookKey: bookKey, entry: entry, fit: fit, find: find, inBook: inBook, words: words, kind: kind, need: need, done: done, practised: practised, evolve: evolve, evolved: evolved, earned: earned, EVOS: EVOS, TIERS: TIERS, read: read, parts: partsOf, shape: shapeOf, plain: plain, tell: tell, sp: sp, frac: frac, FORMS: FORMS, FROM: FROM, PATH: PATH, DIR: DIR, LEAP: LEAP, COLS: COLS, STUFF: STUFF, MAXP: MAXP, MAXN: MAXN };
})(typeof window !== 'undefined' ? window : globalThis);
