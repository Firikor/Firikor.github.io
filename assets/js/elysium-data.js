/* Elysium game data. Edit freely: schools, species, starting locations, codex.
   Keep the species/origin pairs in step with supabase/migration-002.sql. */
(typeof window !== 'undefined' ? window : globalThis).ELY_DATA = {
  /* Magic types. effect: burn | corrode | crit | swift | annihilate | heal | interrupt | soulcost */
  schools: {
    Electromagnetic: { plain: 'light', charged: 'lightning, and light', c: '#ffd84d', g: 'λ', effect: 'swift',      skills: [['Infrared Burn', 16, 3], ['Ultraviolet Lance', 30, 9]] },
    Kinetic:         { plain: 'throwing, pushing and moving things', c: '#7fd1ff', g: '➶', effect: 'crit',       skills: [['Kinetic Push', 17, 3], ['Impact Wave', 31, 9]] },
    Thermal:         { plain: 'fire and heat', c: '#ff6a3d', g: '♨', effect: 'burn',       skills: [['Heat Draw', 15, 3], ['Thermal Surge', 30, 9]] },
    Chemistry:       { plain: 'acid and poison', c: '#8bea5a', g: '⚗', effect: 'corrode',    skills: [['Corrode', 14, 3], ['Reaction Cascade', 29, 9]] },
    Antimatter:      { plain: 'antimatter, which is rare and hits hardest', c: '#e04dff', g: '⊖', effect: 'annihilate', skills: [['Annihilation Spark', 22, 6], ['Pair Burst', 40, 14]] },
    Healing:         { plain: 'drawing a soul down into its body, so that the body goes back to its shape', c: '#7affc7', g: '✚', effect: 'heal',       skills: [['Soul Blueprint', 18, 4], ['Restoration', 34, 9]] },
    Manipulation:    { plain: 'mana itself, and the souls it is in', c: '#c6a8ff', g: '⌬', effect: 'interrupt',  skills: [['Spell Disruption', 12, 4], ['Soul Lock', 24, 9]] },
    Demon:           { plain: 'paying with your own life', c: '#ff3b5c', g: '⛧', effect: 'soulcost',   skills: [['Demon Bite', 30, 0], ['Pact Unleashed', 48, 0]] }
  },
  sealed: ['Spatial'], // wanted in the lore, too difficult to learn for now
  /* v31: force, heat and light come naturally. These four do not, and no level hands them to you.
     train: you hone the sense of mana, sit with it for hours, and then may only practise it until it holds. after: grows out of another one.
     teach: somebody has to show you, and you have to be ready. away: whoever could teach it is not in this part of the world */
  later: {
    Manipulation: { train: { sense: 50, sit: 300, mastery: 100 }, why: 'Mana itself, before a soul has made anything of it. You cannot move what you cannot feel, and you can only feel it by sitting still for a very long time.', until: 'Until then your soul has to turn mana into something before it can throw it: force, heat or light.' },
    Healing: { after: { of: 'Manipulation', mastery: 200 }, study: { life: 15 }, why: 'A soul hangs on its body by a tie, and it remembers the shape. Draw it down into the body, hold it still, let mana run through, and the body goes back to that shape. So it is something you do to a soul, and first you have to be able to take hold of one.', until: 'Until then, food, rest and healers mend you.' },
    Chemistry: { teach: 'ysolde', mastery: { Electromagnetic: 300 }, helps: 'Thermal', least: 150, study: { matter: 12 }, why: 'What holds matter together is electric. To make it let go and take hold of something else, you need a very fine hand with charge or with light, and heat to help it along. Without that all you can do is burn things.', until: 'Until then what you get is fire.' },
    Antimatter: { away: 1, level: 60, why: 'It destroys whatever holds it. Nobody works it out alone and lives, so somebody who has survived it has to teach you, and only the very strongest souls can use it at all.', until: 'Until then, force packed tight is the nearest thing.' }
  },

  /* v5: one in-game day is an hour of real time. Free-magic attempts are counted per game day (elysium-tech.js). */
  gameDayMs: 3600000,
  attemptsAt: [[1000, 3], [100, 2], [1, 1]],   // [from level, attempts per game day]
  /* who teaches techniques (the ids are the world's NPC ids; aka = other names the client may send) */
  teachers: {
    guide:       { name: 'Brother Ilo' },
    dojo:        { name: 'the Sparring Hall master', aka: ['master', 'sparring'] },
    librarian:   { name: 'the Archivist', aka: ['library', 'archivist'] },
    spellwright: { name: 'Spellwright Oru' },
    smith:       { name: 'Smith Ogan' }
  },

  /* Playable species. lean = how souls of each species tend to fall, as a share of everyone born (per cent).
     It is only a statistic: anyone can be born to any magic. Giants are the exception that proves it: their souls
     almost always convert kinetic energy, because they never stop holding their own huge bodies up. */
  species: {
    'Human':    { s: { hp: 100, mp: 44, str: 13, int: 14, agi: 13 }, lean: { Electromagnetic: 14, Kinetic: 15, Thermal: 15, Chemistry: 14, Antimatter: 6, Healing: 14, Manipulation: 14 } },
    'Giant':    { s: { hp: 150, mp: 34, str: 20, int: 9,  agi: 8  }, lean: { Kinetic: 94, Thermal: 2, Electromagnetic: 1, Chemistry: 1, Healing: 1, Manipulation: 1, Antimatter: 0 }, innate: 'Kinetic',
                  // a giant's soul never stops holding its body up: pushing that body about comes easier (mastery XP ×1.5)
                  techXp: { 'push-off': 1.5, spring: 1.5, brace: 1.5 } },
    'Elf-kin':  { s: { hp: 88,  mp: 54, str: 10, int: 18, agi: 17 }, lean: { Electromagnetic: 24, Healing: 22, Manipulation: 14, Chemistry: 10, Thermal: 9, Kinetic: 8, Antimatter: 8 } },
    // v35: charge parts in salt water, and only a mer-folk soul ever learnt to hold it apart. Everybody else's Electromagnetic comes out as light (elysium-field.js, charged)
    'Mer-folk': { s: { hp: 104, mp: 50, str: 12, int: 15, agi: 16 }, lean: { Electromagnetic: 52, Manipulation: 14, Healing: 10, Chemistry: 8, Thermal: 6, Kinetic: 6, Antimatter: 4 } }
  },

  /* Starting locations and which species may begin there. */
  origins: {
    'Londonis Archipelago':      { species: ['Human', 'Elf-kin', 'Mer-folk'] },
    'The Main Continent':        { species: ['Human', 'Giant', 'Elf-kin'] },
    "The Leviathan King's waters": { species: ['Mer-folk'] }
  },

  /* The first map: the City of Monks and the forest around it.
     type: normal | boss | micro. lv: [min, max]. boss: chance an encounter is a boss here.
     moves: [name, power]. school picks the fight effect (see schools above). */
  region: {
    name: 'The City of Monks',
    king: { name: 'Azarius', title: 'dragon monk · king' },
    zones: [
      { id: 'city', name: 'The City of Monks', safe: true },
      { id: 'edge', name: 'Forest Edge', lv: [1, 14], boss: .08, monsters: [
        { name: 'Raptorling', type: 'normal', g: '🦖', c: '#a8d48a', school: 'Kinetic', moves: [['Snap', 14], ['Pounce', 24]] },
        { name: 'Stinging Vine', type: 'normal', g: '🌿', c: '#8bea5a', school: 'Chemistry', moves: [['Lash', 12], ['Sting', 22]] },
        { name: 'Gnat Swarm', type: 'micro', g: '·', c: '#d8e6c8', school: 'Kinetic', moves: [['Bite', 4]] },
        { name: 'Sapling Ent', type: 'boss', g: '🌳', c: '#7fbf6a', school: 'Healing', moves: [['Root Slam', 22], ['Bark Crush', 34]] } ] },
      { id: 'hollows', name: 'Wolf Hollows', lv: [10, 32], boss: .1, monsters: [
        { name: 'Giant Wolf', type: 'normal', g: '🐺', c: '#b9c4d6', school: 'Kinetic', moves: [['Maul', 18], ['Rend', 28]] },
        { name: 'Shade Wolf', type: 'normal', g: '🐺', c: '#8a90b8', school: 'Electromagnetic', moves: [['Shadow Bite', 16], ['Vanish Strike', 30]] },
        { name: 'Bloodfly', type: 'micro', g: '·', c: '#e0a0a0', school: 'Chemistry', moves: [['Prick', 4]] },
        { name: 'Hollow Alpha', type: 'boss', g: '🐺', c: '#e9e4ff', school: 'Kinetic', moves: [['Alpha Howl', 24], ['Pack Fury', 38]] } ] },
      { id: 'jungle', name: 'Strangler Jungle', lv: [25, 58], boss: .1, monsters: [
        { name: 'Strangler Vine', type: 'normal', g: '🌿', c: '#5fd068', school: 'Chemistry', moves: [['Constrict', 18], ['Acid Sap', 28]] },
        { name: 'Jungle Raptor', type: 'normal', g: '🦖', c: '#6fbf8a', school: 'Kinetic', moves: [['Rake', 20], ['Leap', 30]] },
        { name: 'Mire Serpent', type: 'normal', g: '🐍', c: '#7fc9b0', school: 'Chemistry', moves: [['Venom', 18], ['Coil', 26]] },
        { name: 'Spore Mite', type: 'micro', g: '·', c: '#c8e6a0', school: 'Chemistry', moves: [['Spore', 4]] },
        { name: 'Jungle Wyvern', type: 'boss', g: '🐉', c: '#7fe0b0', school: 'Thermal', moves: [['Searing Breath', 26], ['Tail Barb', 40]] } ] },
      { id: 'grove', name: 'Ent Grove', lv: [45, 96], boss: .14, monsters: [
        { name: 'Ent Beast', type: 'normal', g: '🌳', c: '#6fa56a', school: 'Healing', moves: [['Trunk Swing', 22], ['Thorn Volley', 30]] },
        { name: 'Bark Wolf', type: 'normal', g: '🐺', c: '#a3b58a', school: 'Kinetic', moves: [['Splinter Bite', 22], ['Charge', 30]] },
        { name: 'Elder Ent', type: 'boss', g: '🌳', c: '#c9e7a8', school: 'Healing', moves: [['Earthen Grip', 30], ['Ancient Wrath', 46]] } ] },
      { id: 'heart', name: 'The Heart', lv: [90, 160], boss: .65, monsters: [
        { name: 'Elder Raptor', type: 'normal', g: '🦖', c: '#9fd6a8', school: 'Kinetic', moves: [['Rend', 26], ['Frenzy', 36]] },
        { name: 'Ancient Ent', type: 'boss', g: '🌳', c: '#e6f5c8', school: 'Healing', moves: [['Worldroot', 34], ['Canopy Fall', 52]] },
        { name: 'Heart Wyvern', type: 'boss', g: '🐉', c: '#a8f0d8', school: 'Thermal', moves: [['Verdant Flame', 32], ['Skyfall', 50]] } ] }
    ]
  },

  /* Codex: the truer account, from the world bible. unlock = level needed to read it. */
  codex: [
    { title: 'Souls', unlock: 1,
      text: 'Brains work as conduits to extra-dimensional objects known as souls, built out of a hardened, other form of energy able to move in many dimensions. As well as holding personality, memories and thinking, souls convert ambient manicules into other forms of energy, often tuned to different frequencies.' },
    { title: 'The energy ladder', unlock: 10,
      text: 'Magic energy rises in density: manicules, ambient everywhere; then mana; then prana, which most spirits\u2019 souls are made of; then the stuff that makes the souls of the gods.' },
    { title: 'Mana storms', unlock: 40,
      text: 'One of the primordial gods used Mugi\u2019s allies to trap Mugi in the sun. When he tries to escape he releases a massive pulse of extremely dense mana: a mana storm. The first one destroyed the large, delicate souls of the Oegis, leaving only survivors with simple souls, reinforced and charred. That is why a soul can only safely hold one or two magic types.' },
    { title: 'The City of Monks', unlock: 1,
      text: 'The only king in the area is the dragon monk Azarius. Around the city is a forest home to ent beasts, giant wolf monsters and other jungle-like evil monsters.' },
    { title: 'Kings', unlock: 5,
      text: 'Kings are beings who can protect other people\u2019s souls during a storm by expanding their stronger souls around them. A storm reinforces whatever soul you already have, so some cultures make standing out in one a coming-of-age ceremony.' },
    { title: 'Healing', unlock: 12,
      text: 'Healing is a type of soul magic. You read the image of how someone\u2019s soul says they should look and use it as a blueprint, slowly creating matter while an antimatter filter removes the antimatter produced. It takes time.' },
    { title: 'The Oegis', unlock: 20,
      text: 'The Oegis are the great common ancestor species of Elysium. When they learnt any type of magic they slowly improved at it: their souls cycled mana through themselves, and manicules rubbing inefficiently against the part of the soul converting them made them better at it. For them there was no limit.' },
    { title: 'Deviants', unlock: 25,
      text: 'Deviants are people whose souls are a bit backwards: instead of turning manicules into other forms of energy, they convert other forms of energy into magic. A frost dragon is one.' },
    { title: 'Demons, spirits and angels', unlock: 5,
      text: 'Purely soul entities, mostly created by a god. A demon feeds on part of your soul for energy, often as a deal to fight for you. A spirit doesn\u2019t eat souls and binds to people at little cost. An angel is a spirit or demon with a good reputation. Nobody is born with demon magic: you meet the demon, and you sign. Travellers speak of a table with one candle on it where the path bends into the Hollows, of a desk in the long grass at the edge of the jungle, and of singing under the roots before the Heart.' }
    ,{ title: 'What souls cannot do', unlock: 50,
      text: 'Teleporting is much closer to a godly thing than anything a mortal soul can do. Spatial magic can only aid movement, by encouraging a change in potential energy and reversing entropy in a strange way.' },
    { title: 'Dragons', unlock: 60,
      text: 'Dragons are very strong beings, but nowhere near god level. Most strong characters cap off at dragon level.' }
  ]
};
