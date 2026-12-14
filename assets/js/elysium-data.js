/* Elysium game data. Edit freely: schools, species, starting locations, codex.
   Keep the species/origin pairs in step with supabase/migration-002.sql. */
window.ELY_DATA = {
  /* Magic types. effect: burn | corrode | crit | swift | annihilate | heal | interrupt | soulcost */
  schools: {
    Electromagnetic: { c: '#ffd84d', g: 'λ', effect: 'swift',      skills: [['Infrared Burn', 16, 3], ['Ultraviolet Lance', 30, 9]] },
    Kinetic:         { c: '#7fd1ff', g: '➶', effect: 'crit',       skills: [['Kinetic Push', 17, 3], ['Impact Wave', 31, 9]] },
    Thermal:         { c: '#ff6a3d', g: '♨', effect: 'burn',       skills: [['Heat Draw', 15, 3], ['Thermal Surge', 30, 9]] },
    Chemistry:       { c: '#8bea5a', g: '⚗', effect: 'corrode',    skills: [['Corrode', 14, 3], ['Reaction Cascade', 29, 9]] },
    Antimatter:      { c: '#e04dff', g: '⊖', effect: 'annihilate', skills: [['Annihilation Spark', 22, 6], ['Pair Burst', 40, 14]] },
    Healing:         { c: '#7affc7', g: '✚', effect: 'heal',       skills: [['Soul Blueprint', 18, 4], ['Restoration', 34, 9]] },
    Manipulation:    { c: '#c6a8ff', g: '⌬', effect: 'interrupt',  skills: [['Spell Disruption', 12, 4], ['Soul Lock', 24, 9]] },
    Demon:           { c: '#ff3b5c', g: '⛧', effect: 'soulcost',   skills: [['Demon Bite', 30, 0], ['Pact Unleashed', 48, 0]] }
  },
  sealed: ['Spatial'], // wanted in the lore, too difficult to learn for now

  /* Playable species. tend = magic types their souls lean towards (+25% mastery gain). */
  species: {
    'Human':    { s: { hp: 100, mp: 44, str: 13, int: 14, agi: 13 }, tend: [] },
    'Giant':    { s: { hp: 150, mp: 34, str: 20, int: 9,  agi: 8  }, tend: ['Kinetic', 'Thermal'] },
    'Elf-kin':  { s: { hp: 88,  mp: 54, str: 10, int: 18, agi: 17 }, tend: ['Electromagnetic', 'Healing'] },
    'Mer-folk': { s: { hp: 104, mp: 50, str: 12, int: 15, agi: 16 }, tend: ['Chemistry', 'Manipulation'] }
  },

  /* Starting locations and which species may begin there. */
  origins: {
    'Londonis Archipelago':      { species: ['Human', 'Elf-kin', 'Mer-folk'] },
    'The Main Continent':        { species: ['Human', 'Giant', 'Elf-kin'] },
    "The Leviathan King's waters": { species: ['Mer-folk'] }
  },

  /* Codex: the truer account, from the world bible. unlock = level needed to read it. */
  codex: [
    { title: 'Souls', unlock: 1,
      text: 'Brains work as conduits to extra-dimensional objects known as souls, built out of a hardened, other form of energy able to move in many dimensions. As well as holding personality, memories and thinking, souls convert ambient manicules into other forms of energy, often tuned to different frequencies.' },
    { title: 'The energy ladder', unlock: 10,
      text: 'Magic energy rises in density: manicules, ambient everywhere; then mana; then prana, which most spirits\u2019 souls are made of; then the stuff that makes the souls of the gods.' },
    { title: 'Mana storms', unlock: 40,
      text: 'One of the primordial gods used Mugi\u2019s allies to trap Mugi in the sun. When he tries to escape he releases a massive pulse of extremely dense mana: a mana storm. The first one destroyed the large, delicate souls of the Oegis, leaving only survivors with simple souls, reinforced and charred. That is why a soul can only safely hold one or two magic types.' },
    { title: 'Demons, spirits and angels', unlock: 30,
      text: 'Purely soul entities, mostly created by a god. A demon feeds on part of your soul for energy, often as a deal to fight for you. A spirit doesn\u2019t eat souls and binds to people at little cost. An angel is a spirit or demon with a good reputation.' }
  ]
};
