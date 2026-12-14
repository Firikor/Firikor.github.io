/* Elysium content: magic trees, fighting-style habits, terrain, looks, materials, titles.
   Pure data. Names are placeholders; edit freely. Loaded after elysium-data.js. */
(function (D) {
  /* ── Magic trees ──
     Each tree belongs to a magic type. Nodes, in order: a spell, a passive, a spell, a custom-spell slot, a capstone.
     Spell: p = power, mp = mana, fx = statuses it applies, charge = takes a turn to gather (can be interrupted),
     phys = uses Might instead of Control, self = targets yourself. Passive: bonuses (see SYS.passiveKeys). */
  var T = function (school, name, c, n) { return { school: school, name: name, c: c, nodes: n }; };
  D.trees = {
    illusionist: T('Electromagnetic', 'Illusionist', '#ffcf33', [
      ['Mirror Image', { p: 12, mp: 4, fx: ['blind'] }], ['Shimmering Veil', { dodge: .08 }],
      ['Prismatic Lance', { p: 30, mp: 9 }], ['Weaver’s Slot'], ['Thousand Reflections', { p: 56, mp: 22, charge: 1, fx: ['blind', 'stun'] }]]),
    stormcaller: T('Electromagnetic', 'Stormcaller', '#4fb3ff', [
      ['Spark', { p: 15, mp: 4, fx: ['shock'] }], ['Conductor', { terrain: .25 }],
      ['Chain Lightning', { p: 34, mp: 11, fx: ['shock'] }], ['Storm Slot'], ['Thunderhead', { p: 64, mp: 24, charge: 1, fx: ['shock', 'stun'] }]]),
    flame: T('Thermal', 'Flame mage', '#ff5a2b', [
      ['Ember', { p: 14, mp: 4, fx: ['burn'] }], ['Kindled Soul', { power: .08 }],
      ['Fire Lash', { p: 32, mp: 10, fx: ['burn'] }], ['Hearth Slot'], ['Pyre', { p: 62, mp: 24, charge: 1, fx: ['burn', 'weaken'] }]]),
    frost: T('Thermal', 'Frost mage', '#7fe3ff', [
      ['Chill', { p: 12, mp: 4, fx: ['slow'] }], ['Cold Blood', { resist: .1 }],
      ['Ice Spear', { p: 30, mp: 10, fx: ['freeze'] }], ['Rime Slot'], ['Absolute Stillness', { p: 54, mp: 22, charge: 1, fx: ['freeze', 'slow'] }]]),
    force: T('Kinetic', 'Force mage', '#ff8a3d', [
      ['Shove', { p: 15, mp: 3, phys: 1 }], ['Momentum', { crit: .08 }],
      ['Impact Wave', { p: 33, mp: 9, phys: 1, fx: ['stun'] }], ['Force Slot'], ['Meteor Fist', { p: 66, mp: 22, charge: 1, phys: 1 }]]),
    speedster: T('Kinetic', 'Speedster', '#ffe14d', [
      ['Quickstep', { p: 0, mp: 4, self: 1, fx: ['haste'] }], ['Light Feet', { dodge: .06, reflex: .08 }],
      ['Flurry', { p: 28, mp: 8, phys: 1, hits: 3 }], ['Rush Slot'], ['Blur', { p: 50, mp: 18, phys: 1, fx: ['haste'], hits: 4 }]]),
    alchemist: T('Chemistry', 'Alchemist', '#7ee05a', [
      ['Acid Splash', { p: 13, mp: 4, fx: ['corrode'] }], ['Steady Hands', { mp: .1 }],
      ['Transmute Flesh', { p: 30, mp: 10, fx: ['weaken'] }], ['Crucible Slot'], ['Philosopher’s Fire', { p: 58, mp: 22, charge: 1, fx: ['corrode', 'burn'] }]]),
    poisoner: T('Chemistry', 'Poisoner', '#b46bff', [
      ['Venom Dart', { p: 10, mp: 3, fx: ['poison'] }], ['Toxic Blood', { status: .1 }],
      ['Miasma', { p: 26, mp: 9, fx: ['poison', 'blind'] }], ['Vial Slot'], ['Black Bloom', { p: 52, mp: 20, charge: 1, fx: ['poison', 'weaken'] }]]),
    annihilator: T('Antimatter', 'Annihilator', '#e04dff', [
      ['Null Spark', { p: 20, mp: 7 }], ['Event Horizon', { power: .1 }],
      ['Pair Burst', { p: 42, mp: 15 }], ['Void Slot'], ['Erasure', { p: 80, mp: 32, charge: 1 }]]),
    filter: T('Antimatter', 'Filter', '#c8a0ff', [
      ['Cleanse', { p: 0, mp: 5, self: 1, fx: ['cleanse'] }], ['Clean Soul', { resist: .15 }],
      ['Matter Ward', { p: 0, mp: 9, self: 1, fx: ['shield'] }], ['Filter Slot'], ['Perfect Filter', { p: 0, mp: 20, self: 1, fx: ['shield', 'cleanse', 'regen'] }]]),
    mender: T('Healing', 'Mender', '#5cffb0', [
      ['Knit', { p: 18, mp: 5, self: 1, heal: 1 }], ['Living Blueprint', { regen: .02 }],
      ['Renewal', { p: 0, mp: 9, self: 1, fx: ['regen'] }], ['Blueprint Slot'], ['Second Life', { p: 60, mp: 24, self: 1, heal: 1, fx: ['regen', 'shield'] }]]),
    shaper: T('Healing', 'Shaper', '#ff9ec4', [
      ['Bone Spur', { p: 16, mp: 4, phys: 1 }], ['Dense Body', { hp: .1 }],
      ['Reshape', { p: 0, mp: 8, self: 1, fx: ['haste', 'shield'] }], ['Form Slot'], ['Perfect Form', { p: 48, mp: 20, phys: 1, fx: ['weaken'] }]]),
    spellbreaker: T('Manipulation', 'Spellbreaker', '#a98bff', [
      ['Disrupt', { p: 10, mp: 4, fx: ['stun'] }], ['Unravel', { status: .1 }],
      ['Mana Rend', { p: 24, mp: 8, fx: ['drain'] }], ['Breaker Slot'], ['Silence', { p: 40, mp: 20, fx: ['stun', 'drain', 'weaken'] }]]),
    mind: T('Manipulation', 'Mind mage', '#ff6bd6', [
      ['Whisper', { p: 11, mp: 4, fx: ['weaken'] }], ['Inner Eye', { crit: .05, dodge: .04 }],
      ['Forget', { p: 26, mp: 10, fx: ['blind', 'slow'] }], ['Memory Slot'], ['Puppet', { p: 46, mp: 22, charge: 1, fx: ['stun', 'weaken'] }]]),
    pactbound: T('Demon', 'Pactbound', '#ff3b5c', [
      ['Demon Bite', { p: 26, mp: 0, soul: .03 }], ['Hunger', { power: .12 }],
      ['Pact Unleashed', { p: 46, mp: 0, soul: .05 }], ['Pact Slot'], ['Abyssal Contract', { p: 90, mp: 0, soul: .09, charge: 1 }]]),
    summoner: T('Demon', 'Summoner', '#ff7a3d', [
      ['Imp Swarm', { p: 14, mp: 0, soul: .02, hits: 3 }], ['Binding Circle', { resist: .08 }],
      ['Call Fiend', { p: 34, mp: 0, soul: .04, fx: ['burn'] }], ['Circle Slot'], ['Legion', { p: 60, mp: 0, soul: .08, hits: 5 }]])
  };
  // Starting trees per magic type (the creator offers these).
  D.treesBySchool = {};
  Object.keys(D.trees).forEach(function (k) { var s = D.trees[k].school; (D.treesBySchool[s] = D.treesBySchool[s] || []).push(k); });
  // Node rules by position: SP cost and mastery needed in that magic type.
  D.nodeRules = [{ sp: 1, mastery: 0 }, { sp: 1, mastery: 40 }, { sp: 2, mastery: 150 }, { sp: 2, mastery: 300 }, { sp: 4, mastery: 800 }];

  /* ── Fighting styles: habits ──
     Each habit is a condition and an action. The first enabled habit whose condition holds, and whose action is possible, fires. */
  D.conditions = [
    { id: 'always', label: 'always' },
    { id: 'first', label: 'first turn' },
    { id: 'selfHp<', label: 'my health below', v: [30, 50, 70] },
    { id: 'selfHp>', label: 'my health above', v: [50, 80] },
    { id: 'foeHp<', label: 'enemy health below', v: [25, 50] },
    { id: 'selfMp<', label: 'my mana below', v: [20, 40] },
    { id: 'foeCharging', label: 'enemy is gathering a spell' },
    { id: 'foeHas', label: 'enemy has', v: ['burn', 'poison', 'shock', 'corrode', 'stun', 'freeze', 'weaken'] },
    { id: 'foeLacks', label: 'enemy lacks', v: ['burn', 'poison', 'shock', 'corrode', 'blind', 'weaken', 'slow'] },
    { id: 'selfHas', label: 'I have', v: ['burn', 'poison', 'slow', 'weaken', 'blind'] },
    { id: 'selfLacks', label: 'I lack', v: ['shield', 'haste', 'regen'] },
    { id: 'foeBoss', label: 'enemy is a boss' },
    { id: 'foeFaster', label: 'enemy is faster' },
    { id: 'terrain', label: 'terrain is', v: ['forest', 'water', 'rock', 'swamp', 'ancient'] }
  ];
  D.actions = [
    { id: 'skill', label: 'use' },
    { id: 'strongest', label: 'use my strongest spell' },
    { id: 'cheapest', label: 'use my cheapest spell' },
    { id: 'interrupt', label: 'interrupt (stun, shock or freeze)' },
    { id: 'heal', label: 'heal myself' },
    { id: 'guard', label: 'guard and recover mana' },
    { id: 'focus', label: 'focus (next spell ×1.6)' },
    { id: 'terrain', label: 'use the terrain' },
    { id: 'tame', label: 'try to tame (weak non-boss)' }
  ];
  D.defaultStyle = [
    { on: true, c: 'foeCharging', a: 'interrupt' },
    { on: true, c: 'selfHp<', v: 40, a: 'heal' },
    { on: true, c: 'selfMp<', v: 20, a: 'guard' },
    { on: true, c: 'always', a: 'strongest' }
  ];

  /* ── Terrain: only what physics supports ── */
  D.terrain = {
    city:   { name: 'stone hall' },
    forest: { name: 'dry forest', boost: { Thermal: .2 }, strike: ['Falling branch', 16, 'Kinetic'], spread: 'burn' },
    rock:   { name: 'rocky ground', boost: { Kinetic: .15 }, strike: ['Hurled stone', 18, 'Kinetic'] },
    swamp:  { name: 'jungle swamp', boost: { Electromagnetic: .2, Chemistry: .15 }, strike: ['Mire pull', 12, 'Chemistry'], spread: 'shock' },
    ancient:{ name: 'ancient roots', boost: { Healing: .2 }, strike: ['Root snare', 14, 'Kinetic'] }
  };
  D.zoneTerrain = { edge: 'forest', hollows: 'rock', jungle: 'swamp', grove: 'forest', heart: 'ancient', city: 'city' };
  D.families = { Raptorling: 'raptors', 'Jungle Raptor': 'raptors', 'Elder Raptor': 'raptors', 'Stinging Vine': 'vines', 'Strangler Vine': 'vines',
    'Giant Wolf': 'wolves', 'Shade Wolf': 'wolves', 'Hollow Alpha': 'wolves', 'Bark Wolf': 'wolves', 'Sapling Ent': 'ents', 'Ent Beast': 'ents', 'Elder Ent': 'ents', 'Ancient Ent': 'ents',
    'Mire Serpent': 'serpents', 'Jungle Wyvern': 'wyverns', 'Heart Wyvern': 'wyverns', 'Gnat Swarm': 'swarms', 'Bloodfly': 'swarms', 'Spore Mite': 'swarms' };

  /* ── Materials: dropped by monster family; spent in the wardrobe ── */
  D.materials = { raptors: 'scale', vines: 'fibre', wolves: 'pelt', ents: 'heartwood', serpents: 'venom', wyverns: 'wyvern scale', swarms: 'dust' };

  /* ── Looks (presets, not sliders; lore colours plus an all-colours pool) ── */
  D.look = {
    skin: {
      common: ['#ffe3c8', '#f6cfa6', '#e9b98a', '#d39a6a', '#b97a4c', '#9a5e3a', '#7a4528', '#5a321e', '#40220f', '#2e1a0e'],
      'Elf-kin': ['#f3e6ff', '#e6f0e0', '#dfe9ff'], 'Mer-folk': ['#9fd6d0', '#6fb8c9', '#5aa08a', '#7a9fe0', '#c0e8e0'], 'Giant': ['#c9b8a0', '#9aa0a8', '#b08060']
    },
    allColours: ['#ff4b2b', '#ff8a3d', '#ffc53d', '#ffe14d', '#b5e05a', '#19b48a', '#4fd6c4', '#4fb3ff', '#2f4bff', '#7a5cff', '#c46bff', '#ff6bd6', '#ff9ec4', '#ffffff', '#c8c8d8', '#6b6b80', '#1b1b2f', '#8a5a3a', '#e9d3a8', '#3d2a1e'],
    hair: ['none', 'crop', 'curls', 'coils', 'long', 'braids', 'topknot', 'mohawk', 'bob', 'hood'],
    eyes: ['round', 'almond', 'narrow', 'sleepy', 'fierce', 'glow'],
    outfit: [
      { id: 'monk', name: 'Monk robe' }, { id: 'coat', name: 'Traveller coat' }, { id: 'scholar', name: 'Scholar robe' }, { id: 'leather', name: 'Leathers' },
      { id: 'pelt', name: 'Wolf-pelt cloak', cost: { pelt: 10 } }, { id: 'bark', name: 'Heartwood armour', cost: { heartwood: 10 } },
      { id: 'scale', name: 'Scale mantle', cost: { scale: 12 } }, { id: 'wyvern', name: 'Wyvern mantle', cost: { 'wyvern scale': 6 } }],
    marks: ['none', 'freckles', 'scar', 'lines', 'dots', 'sigil'],
    acc: ['none', 'circlet', 'hoops', 'eyepatch', 'flower', 'mask'],
    banner: ['stripes', 'chevron', 'quarters', 'bend', 'plain']
  };

  /* ── Titles ── (feat ladders are measured across all players; buffs are small and specific) */
  D.feats = [
    { id: 'speed', stat: 'agi', names: ['Speedster', 'Ruler of Speed', 'Speed God'], buff: 'reflex' },
    { id: 'strength', stat: 'str', names: ['Strongarm', 'Ruler of Strength', 'Strength God'], buff: 'might' },
    { id: 'control', stat: 'int', names: ['Adept', 'Ruler of Control', 'Control God'], buff: 'control' }
  ];
  /* Sparring monks: practice partners at your level, each with a style worth learning to counter. */
  D.monks = [
    { alias: 'Monk of the Still Palm', school: 'Manipulation', tree: 'spellbreaker', look: { skin: '#d39a6a', hair: 'none', hairCol: '#1b1b2f', eyes: 'sleepy', eyeCol: '#3d2a1e', outfit: 'monk', outCol: '#ff8a3d', trim: '#ffc53d', mark: 'dots', acc: 'none', ban: 'plain', banA: '#ffc53d', banB: '#fffaf0' },
      style: [{ c: 'foeCharging', a: 'interrupt' }, { c: 'foeLacks', v: 'weaken', a: 'cheapest' }, { c: 'always', a: 'strongest' }] },
    { alias: 'Monk of the Ember', school: 'Thermal', tree: 'flame', look: { skin: '#9a5e3a', hair: 'topknot', hairCol: '#1b1b2f', eyes: 'fierce', eyeCol: '#ff4b2b', outfit: 'monk', outCol: '#ff4b2b', trim: '#1b1b2f', mark: 'lines', acc: 'none', ban: 'stripes', banA: '#ff4b2b', banB: '#ffc53d' },
      style: [{ c: 'foeLacks', v: 'burn', a: 'cheapest' }, { c: 'selfMp<', v: 20, a: 'guard' }, { c: 'always', a: 'strongest' }] },
    { alias: 'Monk of the Wall', school: 'Healing', tree: 'mender', look: { skin: '#f6cfa6', hair: 'crop', hairCol: '#c8c8d8', eyes: 'round', eyeCol: '#19b48a', outfit: 'monk', outCol: '#19b48a', trim: '#fffaf0', mark: 'none', acc: 'circlet', ban: 'quarters', banA: '#19b48a', banB: '#fffaf0' },
      style: [{ c: 'selfHp<', v: 50, a: 'heal' }, { c: 'selfMp<', v: 30, a: 'guard' }, { c: 'always', a: 'strongest' }] }
  ];
  D.studentAt = 25;
  /* Spirits met while exploring: one bond per soul, at little cost. */
  D.spirits = {
    edge: { name: 'a sapling spirit', buff: { regen: .01 } },
    hollows: { name: 'a moon-howl spirit', buff: { crit: .04 } },
    jungle: { name: 'a mire spirit', buff: { resist: .08 } },
    grove: { name: 'an old bark spirit', buff: { hp: .06 } },
    heart: { name: 'a heartwood spirit', buff: { power: .06 } }
  }; // training sessions in the City for Student of the Monks
})(window.ELY_DATA);
