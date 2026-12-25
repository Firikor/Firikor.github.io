/* Elysium content: fighting-style habits, terrain, looks, materials, titles.
   Pure data. Names are placeholders; edit freely. Loaded after elysium-data.js. */
(function (D) {

  /* ── Fighting styles: habits ──
     Each habit is a condition and an action. The first enabled habit whose condition holds, and whose action is possible, fires. */
  D.conditions = [
    { id: 'always', label: 'always' },
    { id: 'first', label: 'the fight has just begun' },
    { id: 'selfHp<', label: 'my health below', v: [30, 50, 70] },
    { id: 'selfHp>', label: 'my health above', v: [50, 80] },
    { id: 'foeHp<', label: 'enemy health below', v: [25, 50] },
    { id: 'selfMp<', label: 'my mana below', v: [20, 40] },
    { id: 'foeCharging', label: 'enemy is about to strike hard' },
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
    { id: 'guard', label: 'hold back while mana returns' },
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
    hair: ['none', 'crop', 'short', 'fade', 'slick', 'curtain', 'curls', 'coils', 'locs', 'waves', 'long', 'bob', 'braids', 'pony', 'bun', 'buns', 'topknot', 'mohawk', 'hood'],
    beard: ['none', 'stubble', 'moustache', 'goatee', 'short', 'full', 'long', 'braid'], mouth: ['soft', 'smile', 'grin', 'smirk', 'frown'],
    /* v33: the whole body. A figure for each, 0 to 8, 4 in the middle, in this order, as one word: body '444444444444', face '4444444444'. It is how you look and nothing more: it changes no strength, reach or weight */
    shape: [['tall', 'Height'], ['heft', 'Weight'], ['brawn', 'Muscle'], ['shoulder', 'Shoulders'], ['chest', 'Chest'], ['waist', 'Waist'], ['hip', 'Hips'], ['arm', 'Arms'], ['thigh', 'Legs'], ['leg', 'Leg length'], ['neck', 'Neck'], ['head', 'Head']],
    features: [['eye', 'Eyes'], ['gap', 'Eyes apart'], ['brow', 'Brows'], ['nose', 'Nose length'], ['noseW', 'Nose width'], ['mouthW', 'Mouth width'], ['lip', 'Lips'], ['jaw', 'Jaw'], ['cheek', 'Cheeks'], ['ear', 'Ears']],
    legs: ['trousers', 'loose', 'tight', 'shorts', 'skirt', 'long'], feet: ['boots', 'shoes', 'sandals', 'wraps', 'bare'], hands: ['none', 'gloves', 'half', 'wraps', 'bracers', 'rings'], back: ['none', 'cape', 'short', 'scarf', 'pack'],
    eyes: ['round', 'almond', 'narrow', 'sleepy', 'fierce', 'glow'],
    outfit: [
      { id: 'monk', name: 'Monk robe' }, { id: 'coat', name: 'Traveller coat' }, { id: 'scholar', name: 'Scholar robe' }, { id: 'leather', name: 'Leathers' }, { id: 'tunic', name: 'Tunic' }, { id: 'vest', name: 'Open vest' }, { id: 'jacket', name: 'Short jacket' }, { id: 'wrap', name: 'Wrapped robe' },
      { id: 'pelt', name: 'Wolf-pelt cloak', cost: { pelt: 10 } }, { id: 'bark', name: 'Heartwood armour', cost: { heartwood: 10 } },
      { id: 'scale', name: 'Scale mantle', cost: { scale: 12 } }, { id: 'wyvern', name: 'Wyvern mantle', cost: { 'wyvern scale': 6 } }],
    marks: ['none', 'freckles', 'scar', 'patches', 'lines', 'dots', 'sigil', 'paint', 'sleeves'],
    acc: ['none', 'circlet', 'band', 'hoops', 'glasses', 'eyepatch', 'mask', 'flower', 'straw', 'horns'],
    habitat: ['meadow', 'forest', 'hills', 'riverbank', 'grove']
  };

  /* ── Titles ── (feat ladders are measured across all players; buffs are small and specific) */
  D.feats = [
    { id: 'speed', stat: 'agi', names: ['Speedster', 'Ruler of Speed', 'Speed God'], buff: 'reflex' },
    { id: 'strength', stat: 'str', names: ['Strongarm', 'Ruler of Strength', 'Strength God'], buff: 'might' },
    { id: 'control', stat: 'int', names: ['Adept', 'Ruler of Control', 'Control God'], buff: 'control' }
  ];
  /* Sparring monks: practice partners at your level, each with a style worth learning to counter. */
  D.monks = [
    { alias: 'Monk of the Still Palm', school: 'Manipulation', look: { skin: '#d39a6a', hair: 'none', hairCol: '#1b1b2f', eyes: 'sleepy', eyeCol: '#3d2a1e', outfit: 'monk', outCol: '#ff8a3d', trim: '#ffc53d', mark: 'dots', acc: 'none', hab: 'hills' },
      style: [{ c: 'foeCharging', a: 'interrupt' }, { c: 'foeLacks', v: 'weaken', a: 'cheapest' }, { c: 'always', a: 'strongest' }] },
    { alias: 'Monk of the Ember', school: 'Thermal', look: { skin: '#9a5e3a', hair: 'topknot', hairCol: '#1b1b2f', eyes: 'fierce', eyeCol: '#ff4b2b', outfit: 'monk', outCol: '#ff4b2b', trim: '#1b1b2f', mark: 'lines', acc: 'none', hab: 'forest' },
      style: [{ c: 'foeLacks', v: 'burn', a: 'cheapest' }, { c: 'selfMp<', v: 20, a: 'guard' }, { c: 'always', a: 'strongest' }] },
    { alias: 'Monk of the Wall', school: 'Healing', look: { skin: '#f6cfa6', hair: 'crop', hairCol: '#c8c8d8', eyes: 'round', eyeCol: '#19b48a', outfit: 'monk', outCol: '#19b48a', trim: '#fffaf0', mark: 'none', acc: 'circlet', hab: 'riverbank' },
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
})((typeof window !== 'undefined' ? window : globalThis).ELY_DATA);
