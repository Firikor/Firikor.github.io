/* Elysium: who lives in the wide world (v33). The land itself is world/atlas.js; this is what walks on it.
   Beasts: each kind of country has its own, made from the families everybody already knows, so what you learnt about wolves is still true of white ones.
   Kings: one to a country, in its lair, with a name. They are the hardest thing there, and they come back after half an hour (a rumour is never quite dead).
   People: four to a town. They know their own town, its neighbours, its king and the old things nearby, and what they tell you goes on your map.
   Nothing here is stored: a town's people are worked out from the town, the same on every machine. The server reads this file too. */
(function (root) {
  var D = root.ELY_DATA; if (!D) return;
  var G = function () { return root.ELY_GEO; };
  function hash(s) { s = String(s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function of(L, k) { return L[hash(k) % L.length]; }

  /* ───── beasts ───── [name, type, family, school, colour, two moves, what you find out by looking at it afterwards] */
  var FAUNA = {
    downs: ['The downs', [
      ['Hill Wolf', 'normal', 'wolves', 'Kinetic', '#a08a68', ['Drag Down', 'Run You Out'], 'Thin, long in the leg. It was built to follow something for a whole day and be there when it stopped.'],
      ['Hedge Gleaner', 'normal', 'gleaners', 'Healing', '#b99a6a', ['Nibble', 'Cheekful'], 'Its cheeks are full of barley, buttons and one very small shoe.'],
      ['Bramble', 'normal', 'vines', 'Kinetic', '#5e7a36', ['Snag', 'Hold On'], 'It has grown round a gatepost. It has grown round several.'],
      ['Midge Cloud', 'micro', 'swarms', 'Chemistry', '#cdbb8c', ['Itch', 'Itch Again'], 'Hundreds of them, and every one personally annoyed.'],
      ['Barrow Ent', 'boss', 'ents', 'Kinetic', '#6a6a3e', ['Shrug', 'Bury'], 'There is a grave under its roots, very old, tidily kept.']]],
    steppe: ['The grass', [
      ['Grass Raptor', 'normal', 'raptors', 'Kinetic', '#b39a4e', ['Slash Low', 'Out of the Grass'], 'The stripes are exactly as wide as the grass is.'],
      ['Long Stag', 'normal', 'stags', 'Electromagnetic', '#d8d2b0', ['Antler', 'Run Through'], 'You can see the grass through it, bent.'],
      ['Tumbler', 'normal', 'rollers', 'Kinetic', '#8a7a52', ['Shoulder', 'Downwind'], 'It goes where the wind goes. It has been to more places than you have.'],
      ['Chaff', 'micro', 'swarms', 'Kinetic', '#e0cf90', ['Sting', 'Sting'], 'You took it for dust. That is how it gets you.'],
      ['Thunder Stag', 'boss', 'stags', 'Electromagnetic', '#e6e0ff', ['Antler', 'Strike Twice'], 'Its antlers are melted at the ends, and not by any fire.']]],
    pine: ['The pines', [
      ['Grey Wolf', 'normal', 'wolves', 'Kinetic', '#7c848c', ['Bite', 'Circle and Bite'], 'The rest of them are watching you look at it.'],
      ['Needle Ent', 'normal', 'ents', 'Kinetic', '#3c5a40', ['Swing', 'Drop a Branch'], 'Rings: ninety-one. The narrow ones are the bad winters.'],
      ['Tar Mite', 'micro', 'swarms', 'Chemistry', '#4a3a2a', ['Stick', 'Stick More'], 'It will come off with oil. So the needles say.'],
      ['Lamp in the Pines', 'normal', 'mimics', 'Thermal', '#d08a3a', ['Shut', 'Pour'], 'The oil inside is real, and somebody else’s.'],
      ['Cold Uncle', 'boss', 'wolves', 'Thermal', '#c8d4dc', ['Breathe', 'All of Them at Once'], 'Its breath froze its own whiskers. It did not seem to mind.']]],
    crag: ['The crags', [
      ['Scree Roller', 'normal', 'rollers', 'Kinetic', '#77706a', ['Shoulder', 'The Quick Way Down'], 'Half of it is animal. You could not say which half.'],
      ['Ledge Raptor', 'normal', 'raptors', 'Kinetic', '#8d7f74', ['Peck', 'Kick You Off'], 'Its nest is one stone wide. It does not have many children, but they are careful.'],
      ['Cliff Wyvern', 'normal', 'wyverns', 'Kinetic', '#6e7c86', ['Stoop', 'Throw'], 'Hollow bones, like a bird. Everything about it is trying to be light.'],
      ['Grit', 'micro', 'swarms', 'Kinetic', '#a49a8e', ['In the Eye', 'In the Other'], 'You will be finding these in your boots until spring.'],
      ['The Overhang', 'boss', 'rollers', 'Kinetic', '#5c5650', ['Lean', 'Fall On Purpose'], 'It had moss on it. It had a bird’s nest on it. It had waited years.']]],
    snow: ['The snow', [
      ['White Wolf', 'normal', 'wolves', 'Thermal', '#e8eef4', ['Cold Bite', 'Whiteout'], 'Warm underneath. All the cold is on the outside, where it is useful.'],
      ['Rime Stag', 'normal', 'stags', 'Thermal', '#d2ecfa', ['Antler', 'Shatter'], 'The points of its horns are ice. It grows them again every night.'],
      ['Hoar Ent', 'normal', 'ents', 'Thermal', '#8fa2a8', ['Swing', 'Let the Snow Go'], 'It was asleep. It had been asleep since before the snow.'],
      ['Diamond Dust', 'micro', 'swarms', 'Thermal', '#ffffff', ['Prick', 'Prick'], 'Pretty, for something that eats noses.'],
      ['Avalanche Wyvern', 'boss', 'wyverns', 'Thermal', '#c4d6e6', ['Stoop', 'Bring It All Down'], 'It learnt that shouting works. After that it hardly had to fight at all.']]],
    marsh: ['The marsh', [
      ['Bell Toad', 'normal', 'toads', 'Kinetic', '#7f8a4a', ['Slap', 'Ring'], 'The throat is tuned. You can hear another one, a mile off, and it is flat.'],
      ['Eel Mother', 'normal', 'serpents', 'Electromagnetic', '#4a5a4e', ['Touch', 'Hold and Touch'], 'Stacks of little plates down each side, like coins. That is where it keeps it.'],
      ['Sinking Lamp', 'normal', 'mimics', 'Thermal', '#a8c86a', ['Shut', 'Pour'], 'It was hung where the path should have been.'],
      ['Leech Rain', 'micro', 'swarms', 'Healing', '#5a2a34', ['Drink', 'Drink'], 'They were very glad to meet you.'],
      ['Old Slow Water', 'boss', 'serpents', 'Chemistry', '#38483a', ['Coil', 'Let It In'], 'You measured it. You ran out of string.']]],
    dunes: ['The sand', [
      ['Sidewinder', 'normal', 'serpents', 'Chemistry', '#d6b070', ['Strike', 'From Below'], 'The scales point sideways. It has never once gone straight at anything.'],
      ['Dune Raptor', 'normal', 'raptors', 'Kinetic', '#c79a5a', ['Slash', 'Sand in the Face'], 'Wide feet. It runs on the crust and lets you find out where the crust ends.'],
      ['Sun Wyvern', 'normal', 'wyverns', 'Thermal', '#e0a050', ['Stoop', 'Out of the Sun'], 'It always came from the same side as the light. That is all it ever knew, and it was enough.'],
      ['Sandfly', 'micro', 'swarms', 'Kinetic', '#e8cf98', ['Bite', 'Bite'], 'It weighs nothing. There are nine thousand.'],
      ['The Well That Walks', 'boss', 'mimics', 'Chemistry', '#b89058', ['Close', 'Down You Go'], 'There is a bucket in it. There is a rope. There are, further down, some hats.']]],
    wilds: ['The jungle', [
      ['Fern Raptor', 'normal', 'raptors', 'Chemistry', '#4f9a4e', ['Slash', 'Spit'], 'The spit is for the eyes. The claws are for after.'],
      ['Strangler', 'normal', 'vines', 'Healing', '#3f7a3a', ['Wrap', 'Drink You'], 'It was holding up the tree. The tree had been dead for years.'],
      ['Canopy Wyvern', 'normal', 'wyverns', 'Kinetic', '#3e8a6a', ['Drop', 'Drop Something Else'], 'It never learnt to land. It never needed to.'],
      ['Sweat Bee', 'micro', 'swarms', 'Chemistry', '#ffe27a', ['Sip', 'Sip'], 'It only wanted the salt.'],
      ['The Undergrowth', 'boss', 'vines', 'Chemistry', '#2c5a2c', ['Rise', 'Close Over'], 'You thought that was the ground.']]],
    glass: ['The flats', [
      ['Salt Stag', 'normal', 'stags', 'Electromagnetic', '#f2eef6', ['Antler', 'Glare'], 'It is hollow. It rings, if you flick it.'],
      ['Halite', 'normal', 'rollers', 'Chemistry', '#d9d0dc', ['Shoulder', 'Dry You Out'], 'A cube, more or less, with worn corners. It licks things until they are gone.'],
      ['The Other One', 'normal', 'humanoid', 'Kinetic', '#d8d0e0', ['Your Line', 'Your Best One'], 'There is no one there. There is a very flat, very bright piece of ground, and you.'],
      ['Glint', 'micro', 'swarms', 'Electromagnetic', '#ffffff', ['Flash', 'Flash'], 'Each one is a grain of salt with an opinion.'],
      ['White Noon', 'boss', 'stags', 'Electromagnetic', '#ffffff', ['Antler', 'Nowhere to Look'], 'The shadow under it was the only one for miles.']]],
    ash: ['The ash', [
      ['Cinder Wolf', 'normal', 'wolves', 'Thermal', '#7a3a2a', ['Hot Bite', 'Kick Up the Embers'], 'The fur is singed at the tips and nowhere else. It likes it here.'],
      ['Charcoal Ent', 'normal', 'ents', 'Thermal', '#2e2a2a', ['Swing', 'Catch Again'], 'It burnt down once already. It has decided that this was the worst it could do.'],
      ['Slag Serpent', 'normal', 'serpents', 'Thermal', '#5a3a34', ['Strike', 'Glow'], 'It drinks from the vents. It is not water in there.'],
      ['Ember Fly', 'micro', 'swarms', 'Thermal', '#ff9a4a', ['Singe', 'Singe'], 'They only live an hour. They make it everybody’s hour.'],
      ['The Kiln', 'boss', 'ents', 'Thermal', '#4a2620', ['Open', 'Everything In'], 'It had been keeping something warm. You did not look at what.']]],
    sea: ['The sea', [
      ['Shore Serpent', 'normal', 'serpents', 'Chemistry', '#3e6a78', ['Strike', 'Pull'], 'It had a harbour bell round its neck. It must have been small once.'],
      ['Spray', 'micro', 'swarms', 'Kinetic', '#dff4ff', ['Sting', 'Sting'], 'Salt, wings and spite.'],
      ['The Tide', 'boss', 'serpents', 'Kinetic', '#2a4a5a', ['Come In', 'Go Out'], 'Twice a day, they said. They did not say it was this.']]]
  };
  var GL = { wolves: '🐺', raptors: '🦖', vines: '🌿', ents: '🌳', serpents: '🐍', wyverns: '🐉', swarms: '·', mimics: '🏮', gleaners: '🐇', toads: '🐸', rollers: '🪨', stags: '🦌', humanoid: '🎭' };
  var KIN = { downs: 'forest', steppe: 'forest', pine: 'forest', crag: 'rock', snow: 'rock', marsh: 'swamp', dunes: 'rock', wilds: 'swamp', glass: 'ancient', ash: 'rock', sea: 'swamp' };
  if (!D.wide) { D.wide = 1; Object.keys(FAUNA).forEach(function (z) {
    D.region.zones.push({ id: z, name: FAUNA[z][0], lv: [8, 260], boss: 0.07, wide: 1, monsters: FAUNA[z][1].map(function (m) { D.families[m[0]] = m[2]; return { name: m[0], type: m[1], g: GL[m[2]], c: m[4], school: m[3], moves: [[m[5][0], 20], [m[5][1], 32]] }; }) }); D.zoneTerrain[z] = KIN[z]; }); }

  /* ───── kings ───── */
  var KINGS = 'Old Ninefold,Mother Latch,The Tax,Sweet Ruin,Uncle Hunger,Grist,Half-Past,The Widow’s Dog,Tall Enough,Nobody’s Fault,Threepenny,The Long No,Patience,Gallowglass,Mister Under,The Second Thought,Hush,Auntie Teeth,The Last Word,Bad Weather,Kettleblack,Once Bitten,The Landlord,Sorry Tom,Dread Margery,The Unpaid Debt,Slow Poison,Good Morning,The Big One,Grandmother Flint,Hollow Jack,The Other Shoe,Lord of the Ditch,Rust,What Barnaby Saw,Crooked Mile,The Interval,Seven Winters,Honest Work,The Quiet Neighbour,Lady Avalanche,No Relation,Grim Tuesday,The Toll,Bone Idle,Mostly Mouth,Father Thicket,The Drop,Still Waters,Everybody’s Problem,Marrow,The Cold Shoulder,Little Mercy,The Rent,Long Division,Black Butter,The Reason We Moved,Tooth Fairy,Sunday Best,The Undertow,His Nibs,The Usual,Last Orders,Thank You Kindly'.split(',');
  var KFAM = { downs: ['wolves', 'ents', 'gleaners'], steppe: ['stags', 'raptors', 'rollers'], pine: ['wolves', 'ents'], crag: ['wyverns', 'rollers'], snow: ['wyverns', 'wolves', 'ents'], marsh: ['serpents', 'toads'], dunes: ['serpents', 'wyverns', 'raptors'], wilds: ['wyverns', 'raptors', 'vines'], glass: ['stags', 'rollers'], ash: ['ents', 'serpents', 'wolves'] };
  /* what the people nearby have noticed about each kind. All of it is true */
  var HINT = { wolves: 'It never comes at your face. It goes round. Put something behind you, a wall or a big rock, and it has to think.', ents: 'It is a tree. It is slow, it is dry in summer, and it does not bend. I will let you finish that thought.', gleaners: 'It eats. When it eats it grows. Do not leave anything dead lying about.', stags: 'Light goes straight through it. Do not throw light at it. Throw something blunt.', raptors: 'All legs. Take the legs and it is only a loud chicken.', rollers: 'Nothing gets through the shell. But it has to come out of the shell to roll, and it cannot roll uphill.', wyverns: 'It is lighter than it looks. Wind bothers it. A wing is easier to hit than a heart, and it falls the same.', serpents: 'It feels you walking. Stand very still and it has to guess.', toads: 'It gives back what you throw at it. So think about what you throw.', vines: 'It cannot leave. You can. People forget that about it.', mimics: 'If something useful is standing on its own in the middle of nowhere, it is not something useful.' };
  var kingsOf = null;
  function kings() {
    if (kingsOf) return kingsOf; var g = G(); if (!g || !g.LANDS) return {}; kingsOf = {}; var n = 0;
    g.LANDS.forEach(function (l) { if (l.biome === 'sea' || l.home || !l.lair) return; var fam = of(KFAM[l.biome], 'kf' + l.seed), zone = FAUNA[l.biome][1], m = zone.filter(function (q) { return q[2] === fam; })[0] || zone[0], name = KINGS[(n * 29 + 7) % KINGS.length]; n++;
      D.families[name] = fam; kingsOf[l.id] = { land: l.id, name: name, fam: fam, L: Math.round(l.lv[1] + 4), x: l.lair.x, z: l.lair.z, hint: HINT[fam], def: { name: name, type: 'boss', g: GL[fam], c: m[4], school: m[3], moves: [[m[5][0], 26], [m[5][1], 40]] } }; });
    return kingsOf;
  }
  function king(id) { return kings()[id] || null; }
  var KING_MS = 30 * 60e3;
  function kingUp(k, id, now) { var t = (k.kings || {})[id]; return !t || now - t.at > KING_MS; }
  /* the levels here, for whoever is asking */
  function levels(x, z) { var g = G(), l = g && g.landAt ? g.landAt(x, z) : null; return l ? l.lv : null; }

  /* ───── people ───── */
  var FIRST = 'Ada,Bram,Cissy,Dorrit,Ewan,Fenna,Gil,Hester,Ivo,Jory,Keir,Lettice,Milo,Nell,Osric,Petra,Quentin,Rhoda,Silas,Thea,Ulric,Verity,Wat,Yara,Zeb,Agnes,Barnaby,Clover,Dilys,Edda,Fitch,Greta,Hob,Imogen,Jago,Kit,Lorcan,Maud,Ned,Odile,Percy,Rook,Saffi,Tobias,Una,Vesper,Winnow,Alder,Bess,Corwin,Delphine,Ellis,Farrah,Gideon,Hana,Idris,Juno,Kasper,Lena,Magnus,Noor,Otto,Pim,Roisin'.split(',');
  var LAST = 'Ashdown,Barley,Cobb,Dray,Eel,Farrier,Gale,Hatch,Ironmonger,Juniper,Kestle,Lamb,Mallow,Nettle,Oxley,Pike,Quarry,Rudd,Sedge,Thorn,Underhay,Vetch,Wicket,Yarrow,Applin,Brock,Crane,Dunn,Emberly,Flint'.split(',');
  var SKIN = ['#e8cdb4', '#d9a57e', '#c98d5e', '#8a5a3a', '#6b4530', '#b98a68', '#f0d8c4'], HAIR = ['#2a2a30', '#6a5a4a', '#5a3a2a', '#1e1612', '#b9a58c', '#a8583a', '#d8d4cc'], CUT = ['short', 'long', 'bun', 'slick', 'none'], EYE = ['round', 'narrow', 'sleepy'];
  var DYE = { downs: ['#7a6a4a', '#4a5a3a'], steppe: ['#a8823a', '#7a4a2a'], pine: ['#3a4a3a', '#5a4a3a'], crag: ['#5a5a62', '#6a5040'], snow: ['#6a7a8a', '#8a4a3a'], marsh: ['#4a5040', '#5a5a3a'], dunes: ['#d8c090', '#a85a3a'], wilds: ['#3a7a5a', '#b06a3a'], glass: ['#e0d8e4', '#7a6a8a'], ash: ['#3a3236', '#7a3a2a'] };
  /* what each does, by country: the reeve who keeps the place, one with a trade, one who walks the roads, and one with time to talk */
  var TRADE = {
    downs: ['beekeeper', 'Bees. Forty hives. They know me by my walk. If you want to be left alone, be boring: that is the whole of beekeeping.'], steppe: ['horse-breaker', 'Horses. I do not break them, whatever it says over the door. I stand there until they are curious.'],
    pine: ['charcoal burner', 'Charcoal. You burn wood without letting it breathe. Too much air and you have ash; too little and you have wood. I sit up with it all night.'], crag: ['quarrywoman', 'Stone. It has a grain, like wood. Hit it along the grain and a child could split it. Hit it across and you will need a new hammer.'],
    snow: ['ice cutter', 'Ice. We cut it in blocks and it goes south in straw. It travels five weeks and arrives as ice. People do not believe in straw.'], marsh: ['eel-catcher', 'Eels. In winter they stack up in the deep pools. Never put a wet hand on a big one. It is not the teeth.'],
    dunes: ['glassblower', 'Glass. It is only sand that was frightened badly enough. You can see where it was hottest: that is the clear part.'], wilds: ['rope-maker', 'Rope. Out of the vines, once they are dead. Always check that they are dead.'],
    glass: ['salt-raker', 'Salt. You let the water in, you let the sun have it, and what is left is money. Shut your eyes at noon. All of us have forgotten once.'], ash: ['smelter', 'Iron. The mountain does half of it for me. The heat is free; it is the air you have to work for.']
  };
  var PLACE = {
    downs: 'Sheep, wind and opinions. You can see trouble coming from an hour away, which is nice, because then you have an hour.', steppe: 'It is all sky here. The first month you feel like something on a plate. Then you go indoors anywhere else and cannot breathe.', pine: 'Quiet. The needles eat the noise. If you can hear your own feet, stop, because that means everything else has.',
    crag: 'We built it on the only flat bit. The only flat bit was not very big.', snow: 'Ten months of winter and two of bad roads. We keep one lamp lit in every window, and we count them at night.', marsh: 'It moves a little every year. My mother’s doorstep is forty paces that way, under the reeds.', dunes: 'We dig the houses out on the first of the month. It is a sort of festival.', wilds: 'It is always growing. If you put a chair down for the summer you had better not be fond of it.',
    glass: 'White in the day, stars at night. When the water lies on it, you cannot tell which way up you are. People get married out there.', ash: 'Warm floors, black washing. The ground shakes on Tuesdays. Not really on Tuesdays. It is just that we all remember that Tuesday.'
  };
  var TALE = {
    ruin: 'Nobody knows who built it. The stones are cut better than anything we can do now, and they left the kettle on the hook. They did not run. They just went.', colossus: 'Everyone says it is a king. My grandmother cleaned the moss off the hands once, and it had a baker’s burns.', arch: 'If you stand under it and speak very quietly, somebody at the other end can hear you. We found that out the bad way.',
    tower: 'They built it to watch for something coming. Whatever it was, they were looking the wrong way: all the windows face the town.', circle: 'Count the stones going round one way and you get one number. Count them the other way and you get another. We do not count them any more.', wreck: 'It is a ship, and it is further from the water than any ship should be. The sea was here. So it could come back; that is all I am saying.',
    mill: 'It turns when there is no wind. My uncle went to find out why, and now he works there. He says it is a good job. He does not say who pays him.', spire: 'They sing at dawn, when the sun warms one side first. If you know which note belongs to which, you can tell the time by it.', bones: 'It is bigger than anything alive. So either they have gone, or they are being very polite.', falls: 'Somebody planted that, on purpose, in steps. The fruit still grows. It is very good, and it makes you dream about stairs.',
    beacon: 'It is lit every night. We used to take turns. Then one winter nobody went, and it was lit anyway.', lair: ''
  };
  var MAGIC = { snow: 'Mana? You feel it better in the cold. Everything else has gone quiet.', dunes: 'You pull heat out of a stone here and the whole dune leans on you. There is plenty of it. That is not the same as it being easy.', marsh: 'Do not throw lightning while you are standing in water. I should not have to say it. I have had to say it.', wilds: 'Everything here is alive, so everything is already holding on to its own. Ask first. I am quite serious.', ash: 'Fire is easy here. It is the putting out that you want to practise.', glass: 'Light bounces. You bend it once out there and it comes back to you from everywhere. Wear a hat.', crag: 'A stone at the top of a hill has already done most of the work. I have always thought that was what magic is.', _: 'My cousin could do it. She said you have to know what a thing is before it will do anything for you. Then she turned the milk.' };
  var ROLE = ['reeve', 'trade', 'road', 'sitter'];
  var JOB = { reeve: 'reeve', road: 'drover', sitter: 'sits by the well' };
  function compass(dx, dz) { return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360) / 45) % 8]; }
  function walk(d) { var m = d / 5.2 / 60; return m < 1.5 ? 'a minute’s run' : m < 12 ? Math.round(m) + ' minutes if you run' : 'a good long way'; }
  var nears = {};
  function around(lid) { // what lies about a town: the next towns, the old things, nearest first
    if (nears[lid]) return nears[lid]; var g = G(), l = g.landById(lid), t = l.town, d = function (p) { return Math.hypot(p.x - t.x, p.z - t.z); };
    var towns = g.LANDS.filter(function (q) { return q.town && q.id !== lid; }).map(function (q) { return q.town; }).sort(function (a, b) { return d(a) - d(b); }).slice(0, 3), sights = (l.sights || []).filter(function (p) { return p.kind === 'sight' && p.sight !== 'lair'; }).sort(function (a, b) { return d(a) - d(b); });
    return (nears[lid] = { l: l, t: t, towns: towns, sights: sights, d: d, dir: function (p) { return compass(p.x - t.x, p.z - t.z); } });
  }
  var made = {};
  function person(id) {
    if (made[id]) return made[id]; var m = /^tw:([\w-]+):([0-3])$/.exec(id), g = G(); if (!m || !g || !g.landById) return null; var l = g.landById(m[1]); if (!l || !l.town) return null;
    var n = +m[2], r = ROLE[n], b = l.biome, s = 'p' + l.seed + n, nm = FIRST[(hash('f' + l.seed) + n * 17) % FIRST.length] + ' ' + of(LAST, s), other = [0, 1, 2, 3].filter(function (q) { return q !== n; }), dye = DYE[b];
    var P = { name: nm, job: r === 'trade' ? TRADE[b][0] : JOB[r], role: r, land: l.id, bold: 30 + hash(s + 'b') % 60, purse: 8 + hash(s + 'c') % 30, wide: 1, cares: /\b(town|road|winter|harvest|family|children|child|home|help|safe|king|beast|well)\w*\b/, kin: {}, friends: other.map(function (q) { return 'tw:' + l.id + ':' + q; }),
      look: { skin: of(SKIN, s + 1), hair: of(CUT, s + 2), hairCol: r === 'sitter' ? '#d8d4cc' : of(HAIR, s + 3), outfit: r === 'reeve' ? 'robe' : r === 'road' ? 'coat' : of(['coat', 'robe', 'scholar'], s + 4), outCol: of(dye, s + 5), trim: of(['#e9c98a', '#c9d9d0', '#d9c9a0', '#e9e4dc'], s + 6), eyes: of(EYE, s + 7) },
      hi: { reeve: ['Welcome to ' + l.town.name + '. Wipe your feet, or whatever you came on.', 'You came by the road? On purpose?'], trade: ['Mind where you stand. That is this week’s work.', 'Yes? Talk while I work, I do not mind.'], road: ['You have road all over you. Sit.', 'Which way did you come in? No, do not tell me. I can smell it.'], sitter: ['Oh, good. A new one.', 'Sit down, sit down. Nobody here has said anything new since spring.'] }[r],
      topics: [], up: ['Well. That is kindly said.', 'Ha. All right.'], down: ['We do not talk like that here.'], no: 'No. Sorry.' };
    P.answer = function (idd, me, low, mm, M, all, S) { return answer(id, P, low, M, S, mm); }; P.suggest = function (idd, me, M, tag) { return suggest(id, P, M, tag); };
    made[id] = P; return P;
  }
  function slain(S, lid) { return S && S.kings && S.kings[lid]; }
  function answer(id, P, low, M, S, mm) {
    var A = around(P.land), l = A.l, b = l.biome, K = king(l.id), done = slain(S, l.id), r = P.role, say = function (line, k, o) { return Object.assign({ line: line, warm: 2, tag: { k: k } }, o || {}); }, turn = function (key, L) { var o = M.tn = M.tn || {}, i = (o[key] || 0) % L.length; o[key] = i + 1; return L[i]; };
    var whoN = [0, 1, 2, 3].map(function (q) { return 'tw:' + l.id + ':' + q; }).filter(function (q) { return q !== id && new RegExp('\\b' + person(q).name.split(' ')[0].toLowerCase() + '\\b').test(low); })[0];
    if (whoN) { var Q = person(whoN); return say({ reeve: Q.name.split(' ')[0] + ' keeps the books, settles the fences, and has not slept properly since the roof of the hall went.', trade: Q.name.split(' ')[0] + ' is the best ' + Q.job + ' this side of ' + A.towns[0].name + '. There is only the one, but still.', road: Q.name.split(' ')[0] + ' has been everywhere and brought back a cough. Ask about the roads.', sitter: Q.name.split(' ')[0] + ' knows every story there is, and tells them until you leave.' }[Q.role], 'people'); }
    if (/\b(magic|mana|spell|soul|power|cast)\b/.test(low)) return say(MAGIC[b] || MAGIC._, 'magic');
    if (/\b(your name|who are you|introduce)\b/.test(low)) return say('' + P.name + '. ' + (r === 'reeve' ? 'I am the reeve. It means that when something goes wrong they come and look at me.' : r === 'trade' ? 'I am the ' + P.job + '.' : r === 'road' ? 'I take things from here to ' + A.towns[0].name + ' and bring other things back.' : 'I used to do a great deal. Now I sit by the well and it is much more interesting.'), 'me');
    if (/\b(king|lair|monster|beast|danger|dangerous|afraid|careful|kill|hunt|worst|big one)\b/.test(low) && K) { if (done && turn('kd', [1, 0]) ) return say(K.name + '? That was you? …The children are playing outside the wall. I had forgotten what that sounds like.', 'king', { warm: 9 }); return say(turn('king', ['That will be ' + K.name + '. It lies up to the ' + A.dir(l.lair) + ', ' + walk(A.d(l.lair)) + '. ' + ({ wolves: 'A wolf, more or less.', ents: 'A tree, if you like. It walks.', gleaners: 'You will laugh when you see it. You will stop.', stags: 'A stag. Beautiful. Stay away from it.', raptors: 'A raptor, only too much of it.', rollers: 'You would take it for a boulder. Everyone does.', wyverns: 'It has wings, so mind the sky.', serpents: 'It is very long. Nobody has seen both ends.', toads: 'A toad the size of a barn. Yes, I know how it sounds.', vines: 'It looks like a wood. It is not a wood.' }[K.fam] || ''), K.hint, 'I have told you all I know about ' + K.name + '. The rest you find out by being there, and I would rather not.']), 'king', { mark: l.lair.id }); }
    if (/\b(hint|weak|fight it|beat it|how do (i|you)|kill it|advice)\b/.test(low) && K) return say(K.hint, 'king', { mark: l.lair.id });
    if (/\b(road|roads|next|town|towns|village|where (do|does|can|should)|go from here|travel|way|neighbour|neighbours|lost)\b/.test(low) && !/\b(this|here)\b/.test(low.replace(/from here/, ''))) { var T = A.towns[(M.tn && M.tn.rd || 0) % A.towns.length]; M.tn = M.tn || {}; M.tn.rd = (M.tn.rd || 0) + 1; var tl = G().landById(T.land), worse = tl.lv[0] > l.lv[0] + 8 ? ' It is harder country than this. Go in your good boots.' : tl.lv[0] < l.lv[0] - 8 ? ' You will find it restful, after here.' : ''; return say('Follow the road ' + A.dir(T) + ' and you come to ' + T.name + ', in ' + tl.name + '. ' + walk(A.d(T) * 1.15).replace(/^./, function (c) { return c.toUpperCase(); }) + '.' + worse, 'road', { mark: T.id }); }
    if (/\b(see|sight|story|stories|tale|old|strange|ruin|statue|stones|legend|another|look at|interesting)\b/.test(low) && A.sights.length) { M.tn = M.tn || {}; var i = M.tn.st || 0, p = A.sights[(i + ROLE.indexOf(r)) % A.sights.length]; M.tn.st = i + 1; return say(p.name + '. ' + A.dir(p).replace(/^./, function (c) { return c.toUpperCase(); }) + ' of here, ' + walk(A.d(p)) + '. ' + TALE[p.sight], 'tale', { mark: p.id }); }
    if (/\b(what (do|are) you|your (work|job|trade)|for a living|do here|all day)\b/.test(low)) return say(r === 'trade' ? TRADE[b][1] : r === 'reeve' ? 'Fences, mostly. Whose, and why, and since when. I came to it because I was the only one who could count and keep my temper.' : r === 'road' ? 'I drive the cart to ' + A.towns[0].name + ' and back. The trick is to know where the water is. The rest is singing.' : 'Me? I watch. You would be amazed at how much happens if you stay in one place.', 'own');
    if (/\b(city|monks?|valley|dragon|azarius|wren|storm)\b/.test(low)) return say(turn('city', ['You are from the valley? With the wall of mountains round it? We thought that was a story. We thought it was a story about us, in fact.', 'We had one of your monks here once. He sat by the well for a week. He said the water was the same water. We were very proud.', 'The storms start there, they say, and come out over us when they are tired.']), 'city');
    if (/\b(town|village|place|here|live|like it|home|country|land)\b/.test(low)) return say(turn('pl', [PLACE[b], 'It is called ' + l.town.name + ' and the country is ' + l.name + '. My family has been here since before it was called either.']), 'town');
    if (/\b(help|work|need|do for you|anything i can)\b/.test(low)) return done ? say('You have done more for us than we can put on a table. Drink from the well. It is yours as much as ours.', 'king', { warm: 5 }) : say('You could do something about ' + K.name + '. Nobody has asked you to. I am not asking you to. I am just saying its name, out loud, to somebody with a weapon.', 'king', { mark: l.lair.id });
    if (/\b(news|new|happening|hear)\b/.test(low)) return done ? say(K.name + ' is down. That is all the news there is. I have told it to everybody twice.', 'king') : say(turn('nw', [K.name + ' came as near as the last fence. We have moved the last fence.', 'The well has gone sweet. Nobody knows why. We are all being very careful not to ask it.', 'Somebody went by in the night without a light. Good boots, by the sound.']), 'news');
    if (/\b(how are you|are you well|are you all right|how is it going)\b/.test(low)) return say({ reeve: 'Tired, but in an organised way.', trade: 'Busy. It is the good kind.', road: 'My feet have opinions. The rest of me is well.', sitter: 'Better for the company.' }[r], 'me', { warm: 3 });
    if (/\b(family|children|married|wife|husband|mother|father)\b/.test(low)) return say({ reeve: 'Two girls, both cleverer than me. One wants to be a monk and one wants to be a wolf.', trade: 'My father did this, and his mother did this. My son writes poems. I am not worried. Someone always ends up doing this.', road: 'A wife in ' + l.town.name + '. A very good friend in ' + A.towns[0].name + '. Same woman. She moves about more than I do.', sitter: 'All grown. They come on the feast days and tell me to wear a scarf.' }[r], 'own', { warm: 4 });
    if (/\b(thank|thanks)\b/.test(low)) return say('Go carefully. Come back and tell me how it ends.', 'bye', { warm: 3 });
    if (mm && (mm.praise || mm.sorry || mm.hi || mm.bye || mm.beg || mm.promise) || /\?\s*$/.test(low)) return null;
    if (/\b(lovely|nice|beautiful|good|great|kind|like (it|you)|wonderful|pretty)\b/.test(low)) return say({ reeve: 'Careful. I will put that in the minutes.', trade: 'Say it again when the roof is on.', road: 'You say that now. You have not heard me sing.', sitter: 'I was, you know. In my day people walked into things.' }[r], 'me', { warm: 5 });
    return say(turn('ms', [done ? 'It is quieter since you did for ' + K.name + '. I keep noticing birds.' : 'Well. As long as ' + (K ? K.name : 'the weather') + ' stays where it is, we get by.', 'You sound like the people from ' + A.towns[0].name + '. They talk like that as well.', 'I will think about that tonight, when I should be asleep.', 'My grandmother used to say the same, and she was right about half the time. We never found out which half.']), 'town');
  }
  function suggest(id, P, M, tag) {
    var A = around(P.land), k = tag ? tag.k : 'greet', o = [0, 1, 2, 3].map(function (q) { return 'tw:' + P.land + ':' + q; }).filter(function (q) { return q !== id; }), nm = person(o[(M.n || 0) % 3]).name.split(' ')[0];
    var L = k === 'cross' ? ['I am sorry.', 'Goodbye.'] : k === 'greet' ? [P.role === 'road' ? 'Where does the road go?' : P.role === 'sitter' ? 'Tell me an old story.' : 'What is this place?', 'Is there anything dangerous near here?', 'Who are you?'] : k === 'king' ? ['How do I beat it?', 'Does it have a weak place?', 'Is there somewhere else I could go?'] : k === 'road' ? ['Is there another town?', 'Is there anything strange to see on the way?', 'Is it dangerous?'] : k === 'tale' ? ['Have you got another story?', 'What do you think it is?', 'Where does the road go?'] : k === 'own' ? ['Have you got a family?', 'What about ' + nm + '?', 'What is the news?'] : k === 'people' ? ['Do you need any help?', 'What is the news?', 'What do you do here?'] : ['Where does the road go?', 'What do you do here?', 'Is there anything old to see near here?'];
    var been = M.said || [], nz = function (q) { return q.toLowerCase().replace(/[^a-z ]/g, '').trim(); }, fresh = L.filter(function (q) { return been.indexOf(nz(q)) < 0; }); ['What do you do here?', 'What do you know about magic?', 'Do you know the valley?', 'What is the news?', 'What about ' + nm + '?', 'Tell me an old story.', 'Where does the road go?'].forEach(function (q) { if (fresh.length < 3 && fresh.indexOf(q) < 0 && been.indexOf(nz(q)) < 0) fresh.push(q); }); return fresh.length ? fresh.slice(0, 3) : ['Goodbye.'];
  }
  /* what a person of a town truthfully knows, in a line, for the model that speaks for them */
  function knows(id, S) { var P = person(id); if (!P) return ''; var A = around(P.land), l = A.l, K = king(l.id); return 'You are ' + P.name + ', ' + P.job + ' of ' + l.town.name + ' in ' + l.name + ' (' + G().BIOMES[l.biome].name + '), far outside the valley. ' + PLACE[l.biome] + ' ' + (P.role === 'trade' ? TRADE[l.biome][1] + ' ' : '') + (slain(S, l.id) ? K.name + ', the beast that ruled here, was killed by the speaker. ' : 'A beast called ' + K.name + ' rules this country from its lair to the ' + A.dir(l.lair) + '. ' + K.hint + ' ') + 'The roads go ' + A.towns.map(function (t) { return A.dir(t) + ' to ' + t.name; }).join(', ') + '. ' + A.sights.slice(0, 2).map(function (p) { return p.name + ' is to the ' + A.dir(p) + ': ' + TALE[p.sight]; }).join(' '); }

  /* ───── the wells ───── the water under every one of them is the same water. Drink from two, and you may go down one and come up the other;
     or come up at whichever is nearest to somebody you walk with, even if you have never been there */
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}, ROWS = root.ELY_ACT_ROWS = root.ELY_ACT_ROWS || {};
  function wellsAll() { var g = G(); return g.allPlaces().concat(g.OUTER_PLACES || []).filter(function (p) { return p.kind === 'well'; }); }
  function nearestWell(x, z) { var b = null, bd = 1e12; wellsAll().forEach(function (p) { var d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } }); return b; }
  COOL.horse = 1; EXT.horse = function (c, k, a, x, tl) { // the first one you take is the one that comes when you whistle
    if (k.horse) return {}; var g = tl.GEO(), px = +a.x, pz = +a.z, ok = (g.placesNear(px, pz, 110) || []).some(function (p) { return p.kind === 'town' || p.pass; }) || (g.PASSES || []).some(function (p) { return Math.hypot(p.x - p.dx * 150 - px, p.z - p.dz * 150 - pz) < 30; }); if (!ok) tl.fail('There is no rail here.'); k.horse = tl.now; return { horse: 1 };
  };
  COOL.well = 4; ROWS.well = function (c, a) { return a && a.mate ? [String(a.mate)] : []; };
  EXT.well = function (c, k, a, x, tl) {
    var g = tl.GEO(), from = g.place(String(a.from || '')), to = null; if (!from || from.kind !== 'well') tl.fail('You need to be at a well.'); if (!tl.owner && !(Math.hypot(+a.x - from.x, +a.z - from.z) < 16)) tl.fail('You need to be at the well.');
    if (a.mate) { var P = root.ELY_PARTY, m = (x.rows || {})[String(a.mate)], mp = m && m.kit && m.kit.party, mine = k.party; if (!m || !mine || !mp || mp.id !== mine.id) tl.fail('You only know the way to people you walk with.'); var f = (m.kit.ppos || []).slice(-1)[0]; if (!f || tl.now - f.at > 6 * 60e3) tl.fail(m.alias + ' is not in the world just now.'); to = nearestWell(f.x, f.z); }
    else { to = g.place(String(a.to || '')); if (!to || to.kind !== 'well') tl.fail('There is no such well.'); if (!tl.owner && to.id !== 'well' && (k.wells || []).indexOf(to.id) < 0) tl.fail('You have never drunk from that one.'); }
    if (to.id === from.id) tl.fail(a.mate ? 'This is already the nearest one.' : 'You are there.'); if (root.ELY_CAMP) { root.ELY_CAMP.travel(k, +a.x, +a.z, tl.now, tl.owner, tl.fail); root.ELY_CAMP.mark(k, to.x, to.z, tl.now); } k.ppos = [];
    return { to: { id: to.id, name: to.name, x: to.x, z: to.z } };
  };

  var STORY = {}; Object.keys(FAUNA).forEach(function (z) { FAUNA[z][1].forEach(function (m) { STORY[m[0]] = m[6]; }); }); if (root.ELY_BEASTS) Object.assign(root.ELY_BEASTS.STORY, STORY);
  root.ELY_LANDS = { wellsAll: wellsAll, nearestWell: nearestWell, FAUNA: FAUNA, STORY: STORY, kings: kings, king: king, kingUp: kingUp, KING_MS: KING_MS, levels: levels, person: person, around: around, knows: knows, compass: compass, HINT: HINT };
})(typeof window !== 'undefined' ? window : globalThis);
