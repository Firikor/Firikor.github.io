/* Elysium digging and the pack: the ground has layers, every spadeful has a mass, every kilogram you carry is felt.
   A dig moves one spit (20 cm) of earth out of a small pit. Its mass is volume × the soil's density; its work is lifting
   that mass out of the pit (m·g·h) plus cutting it loose (a specific energy per kilogram of each soil, divided by how well
   your tool bites it). Your body delivers about 100 W for as long as you keep at it, more with Might; a Kinetic soul can
   pour some of its own energy into the earth. The time it takes is the work over the power, and that time is the wait
   before you can dig again. What turns up is seeded by the ground itself (the cell, the depth, the cell's refill), so the
   same spit of the same pit always holds the same thing.
   The pack: everything you carry has a mass. A body carries a quarter of its own mass comfortably (more with Might), twice
   that at most; past the comfortable load you slow and tire.
   No DOM. Runs in the browser, in Node and in Deno (the server). ES5. Registers its actions on ELY_ACT_EXT. */
(function (root) {
  'use strict';
  var G0 = 9.81;
  var GEO = function () { return root.ELY_GEO; }, SYS = function () { return root.ELY_SYS; }, ITEMS = function () { return root.ELY_ITEMS; };
  var TECH = function () { return root.ELY_TECH; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var r1 = function (x) { return Math.round(x * 10) / 10; }, r2 = function (x) { return Math.round(x * 100) / 100; };

  /* ───── the pit ───── */
  var CELL = 4;            // m: the ground is kept in 4 m cells; each dig in a cell deepens that cell's pit
  var STEP = 0.2;          // m: one spit (a spade's depth)
  var MAX_STEPS = 8;       // 1.6 m: deeper than that, one body alone cannot keep the walls up
  var SIDE0 = 0.4, SIDE_GROW = 0.02; // m: the pit's side; it widens as it deepens, so you have room to work
  var OVER = 0.5;          // m: every spadeful is raised over the lip and thrown onto the heap
  var P0 = 100;            // W: what a body sustains digging, at Might 13
  var REFILL_MS = 6 * 3600e3; // a pit left alone slumps back and grows over in six hours
  var DAY_MS = 864e5, DAY_CAP = 150, RARE_CAP = 2, CELLS_KEPT = 40;
  var BULK = 1.25;         // dug earth takes a quarter more room than it did in the ground
  var TRAVEL = 12;         // m/s: no one runs faster than this between two digs (wells excepted)

  /* ───── soils ─────
     rho: in-place density, kg/m³. cut: the energy to cut a kilogram loose with a good spade, J/kg (it includes the
     body's own losses). cls: soft (hands work), firm (a spade, better a pick), rock (a pick only). */
  var SOILS = {
    loam:   { name: 'Loam', rho: 1500, cut: 35, cls: 'soft', col: '#4f3a29', note: 'Dark topsoil: sand, silt, clay and rotted leaves.' },
    sand:   { name: 'Sand', rho: 1600, cut: 15, cls: 'soft', col: '#b39a64', note: 'River sand. No cohesion: it pours.' },
    peat:   { name: 'Peat', rho: 1100, cut: 25, cls: 'soft', col: '#2a2016', note: 'Wet, half-rotted plant matter from the mire. Light, and it holds water like a sponge.' },
    clay:   { name: 'Clay', rho: 1800, cut: 90, cls: 'firm', col: '#86563a', note: 'Sticky subsoil. It clings to the blade; every cut takes twice the push.' },
    gravel: { name: 'Gravel', rho: 1900, cut: 70, cls: 'firm', col: '#6e675c', note: 'Stones in a sandy matrix, dropped by old water.' },
    path:   { name: 'Path earth', rho: 1750, cut: 120, cls: 'firm', col: '#5e4c3a', note: 'Earth packed hard by every foot that walked to the forest.' },
    scree:  { name: 'Scree', rho: 1800, cut: 60, cls: 'firm', col: '#565061', note: 'Broken basalt and grit shed by the Hollows’ ridges.' },
    yard:   { name: 'Yard earth', rho: 1700, cut: 45, cls: 'firm', col: '#6a5a48', note: 'Sand tamped into the training yard by monks’ feet.' },
    rock:   { name: 'Fractured basalt', rho: 2600, cut: 120, cls: 'rock', col: '#38353f', note: 'The bedrock, cracked by frost and roots. It comes out in blocks, with a pick.' }
  };
  /* the layers under each zone: [bottom of the layer (m), soil] */
  var PROFILE = {
    edge: [[0.6, 'loam'], [1.2, 'clay'], [9, 'gravel']],
    jungle: [[0.8, 'peat'], [9, 'clay']],
    bank: [[1.0, 'sand'], [9, 'clay']],          // the jungle's river banks
    grove: [[0.4, 'loam'], [1.2, 'clay'], [9, 'gravel']],
    heart: [[0.6, 'loam'], [1.4, 'clay'], [9, 'gravel']],
    hollows: [[0.4, 'scree'], [9, 'rock']],
    downs: [[0.5, 'loam'], [1.4, 'clay'], [9, 'gravel']], steppe: [[0.7, 'loam'], [9, 'clay']], pine: [[0.4, 'loam'], [1.0, 'peat'], [9, 'gravel']], crag: [[0.3, 'scree'], [9, 'rock']],
    snow: [[0.5, 'scree'], [9, 'rock']], marsh: [[1.6, 'peat'], [9, 'clay']], dunes: [[4, 'sand'], [9, 'gravel']], wilds: [[0.4, 'loam'], [1.2, 'peat'], [9, 'clay']], glass: [[0.6, 'sand'], [9, 'clay']], ash: [[1.1, 'gravel'], [9, 'rock']], sea: [[2, 'sand'], [9, 'clay']],
    yard: [[0.4, 'yard'], [9, 'rock']]            // the City's only earth: the training yard
  };
  /* tools: how well each bites each class of ground (a share of a good spade on soft earth) */
  var TOOLS = {
    hands: { name: 'Bare hands', kg: 0, eff: { soft: 0.25, firm: 0, rock: 0 } },
    spade: { name: 'Spade', kg: 2.1, eff: { soft: 1, firm: 0.75, rock: 0 }, price: 14, mat: 'steel', note: 'A steel blade on an ash haft. Cuts and lifts.' },
    pick:  { name: 'Pick', kg: 2.8, eff: { soft: 0.5, firm: 1.1, rock: 1 }, price: 20, mat: 'steel', note: 'A steel head on an oak haft: one point to split rock, one blade to grub clay.' }
  };

  /* ───── what the ground holds ─────
     kind: find (kept as itself, with a mass), mat (goes to your materials, kg), coin (coins), tool.
     value: coins a trader would give. */
  var FINDS = {
    flint:        { name: 'Flint nodule', kg: 0.4, value: 2, col: '#34333a', shape: 'stone', note: 'A knuckle of flint in a white rind. Knapped, it takes an edge finer than steel.' },
    'iron-ore':   { name: 'Iron ore', kg: 1.5, value: 6, col: '#7a3e22', shape: 'stone', note: 'Bog iron and haematite: rust-red and heavy for its size. The bloomery smelts it.' },
    'copper-ore': { name: 'Copper ore', kg: 1.0, value: 10, col: '#2f7a5e', shape: 'stone', note: 'Green malachite banded through the rock. Copper, for bronze.' },
    fossil:       { name: 'Fossil', kg: 1.2, value: 18, col: '#a89a80', shape: 'shell', note: 'A coiled shell turned to stone. There were seas here before there were forests.' },
    amber:        { name: 'Amber', kg: 0.05, value: 30, col: '#c9841f', shape: 'drop', note: 'Resin from a tree that fell before the City was built. A gnat is still inside it.' },
    crystal:      { name: 'Mana-bearing crystal', kg: 0.3, value: 150, col: '#9fb1e8', shape: 'crystal', rare: 1,
                    note: 'Quartz grown slowly in mana-soaked ground. It holds a charge the way a stone holds the sun’s heat; your soul feels it from a pace away.' },
    // relics: one of each, ever. Lore in the planet's own register.
    'relic-greave': { name: 'A greave too long for any man', kg: 3.2, value: 60, col: '#5f7a4a', shape: 'relic', relic: 1,
      lore: ['Bronze, green to the core, shaped for a shin as long as your arm. Something wore armour here, and it was not a giant.', 'The dents are on the inside.'] },
    'relic-tablet': { name: 'A fired clay tablet', kg: 0.9, value: 45, col: '#9a6a48', shape: 'relic', relic: 1,
      lore: ['Rows of pressed marks, older than the City’s script. Most of it is a count of something: days, or dead.', 'The last line is in a different hand: “It did not stop when we stopped.”'] },
    'relic-lens': { name: 'A ground crystal lens', kg: 0.15, value: 70, col: '#cfd8e8', shape: 'relic', relic: 1,
      lore: ['Polished to a curve no hand on this continent can grind today.', 'Held up to the sky it brings the sun’s cage close enough to see the bars.'] },
    'relic-tooth': { name: 'A tooth the length of a forearm', kg: 2.4, value: 55, col: '#e2d6b8', shape: 'relic', relic: 1,
      lore: ['Serrated, and still sharp. Whatever it grew in hunted the things that hunt wolves.', 'The root is snapped off clean, as if by something larger.'] },
    'relic-ring': { name: 'A ring of black glass', kg: 0.02, value: 80, col: '#141018', shape: 'relic', relic: 1,
      lore: ['Obsidian without a flaw, sized for a child’s finger.', 'It is warm when you take it from the earth, and it stays warm.'] },
    'relic-blade': { name: 'A broken blade of no known steel', kg: 1.1, value: 75, col: '#aab4c4', shape: 'relic', relic: 1,
      lore: ['Not a spot of rust after however many centuries in wet ground.', 'The break is not a break. Something cut the metal through, straight, and the cut is mirror-bright.'] },
    'relic-bell': { name: 'A bell without a clapper', kg: 0.4, value: 40, col: '#a8823e', shape: 'relic', relic: 1,
      lore: ['Monks’ bronze, cast before the Pagoda had a roof.', 'When the wind crosses its mouth it sounds one low note, and the beasts of the forest turn towards it.'] },
    'relic-mask': { name: 'A mask of beaten copper', kg: 0.7, value: 50, col: '#b06a3a', shape: 'relic', relic: 1,
      lore: ['The eye-holes sit too far apart for any face in Elysium.', 'Inside, a name has been scratched out, many times, by different tools.'] }
  };
  var RELICS = Object.keys(FINDS).filter(function (id) { return FINDS[id].relic; });
  /* materials: the kilograms a unit of each weighs (beasts' parts are pieces; the smithy's stock and soils are kilograms) */
  var MAT_KG = { pelt: 2.5, scale: 0.25, fibre: 0.3, venom: 0.05, dust: 0.1 };
  var MAT_VALUE = { pelt: 5, scale: 4, fibre: 1, venom: 6, dust: 2, loam: 0, sand: 0, peat: 0, clay: 1, gravel: 0 };
  var MAT_NAME = { pelt: 'Pelt', scale: 'Scale', fibre: 'Fibre', venom: 'Venom', dust: 'Swarm dust' };

  /* ───── hashing: the ground's own dice ───── */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ───── where you stand: the ground and its layers ───── */
  function cellOf(x, z) { var i = Math.floor(x / CELL), j = Math.floor(z / CELL); return { i: i, j: j, key: i + ',' + j }; }
  function ground(x, z) {
    var g = GEO(); if (!g) return { ok: false, why: 'The world has not loaded.' };
    if (!isFinite(x) || !isFinite(z) || Math.abs(x) > (g.LIMIT || g.SIZE / 2) || Math.abs(z) > (g.LIMIT || g.SIZE / 2)) return { ok: false, why: 'There is no ground there.' };
    if (Math.max(Math.abs(x), Math.abs(z)) > g.EDGE - 30 && g.isHome && g.isHome(x, z) && !(g.passAt(x, z) > 0.4)) return { ok: false, why: 'These are the mountains’ roots: solid rock, and no end to it.' };
    var zone = g.zoneAt(x, z), h = g.height(x, z), prof;
    if (h < 0.15) return { ok: false, why: 'Water. You cannot dig a hole in a river.' };
    if (g.onStair && g.onStair(x, z)) return { ok: false, why: 'This is the great stair. It is all stone, and somebody would notice.' };
    if (zone === 'city') {
      var tp = g.place && g.place('training');
      if (!tp || Math.hypot(x - tp.x, z - tp.z) > 12) return { ok: false, why: 'The City is paved with basalt. The only earth inside the walls is the training yard.' };
      prof = 'yard';
    } else if (zone === 'jungle' && h < 1.6) prof = 'bank';
    else prof = PROFILE[zone] ? zone : 'edge';
    var path = zone !== 'city' && g.pathDist && g.pathDist(x, z) < 2.2;
    return { ok: true, zone: zone, h: h, profile: prof, path: !!path };
  }
  function soilAt(gr, step) {
    var mid = (step + 0.5) * STEP, L = PROFILE[gr.profile];
    if (gr.path && step === 0) return 'path';
    for (var i = 0; i < L.length; i++) if (mid < L[i][0]) return L[i][1];
    return L[L.length - 1][1];
  }
  function layers(gr) { return PROFILE[gr.profile].map(function (l) { return { to: l[0], soil: l[1], col: SOILS[l[1]].col }; }); }
  function sideAt(step) { return SIDE0 + SIDE_GROW * step; }

  /* ───── the body ───── */
  function bodyMass(c) { var g = GEO(); if (g && g.bodyOf) return g.bodyOf(c && c.species).mass; var I = ITEMS(); return I ? I.body(c).M : 70; }
  function might(c) { return SYS() ? SYS().stats(c).str : 13; }
  function power(c) { return SYS() && SYS().isOwner(c) ? 1e6 : P0 * Math.max(0.3, might(c) / 13); }
  /* a Kinetic soul's help: the share of its budget it can put into the earth, from the best of push off, driven punch and hurl */
  var SOUL_TECH = { hurl: [0.05, 0.01, 0.3, 1], 'driven-punch': [0.04, 0.01, 0.3, 0.9], 'push-off': [0.03, 0.006, 0.25, 0.6] };
  function soulHelp(c) {
    var T = TECH(), S = SYS(); if (!T || !S) return null;
    if (S.schoolsOf(c).indexOf('Kinetic') < 0 && !S.isOwner(c)) return null;
    var best = null;
    Object.keys(SOUL_TECH).forEach(function (id) {
      if (!T.knows(c, id)) return; var a = SOUL_TECH[id], lv = T.lvOf(c, id), sh = Math.min(a[2], a[0] + a[1] * (lv - 1)) * a[3];
      if (!best || sh > best.share) best = { tech: id, name: T.BY[id].name, lv: lv, share: sh };
    });
    if (!best) return null;
    var P = root.ELY_PHYS, B = P ? P.budget(c, 'Kinetic') : 20000; if (!isFinite(B)) B = 1e9; // the soul's budget for one cast, as techniques use it
    best.B = B; best.J = best.share * B; return best;
  }

  /* ───── the plan of one dig: what it moves, what it costs, how long it takes ───── */
  function plan(c, x, z, tool, soul, cellRec) {
    var gr = ground(x, z); if (!gr.ok) return { ok: false, why: gr.why };
    var step = cellRec ? cellRec.d : 0;
    if (step >= MAX_STEPS) return { ok: false, why: 'This pit is ' + r1(MAX_STEPS * STEP) + ' m deep: as deep as one body can dig before the walls come in. Try fresh ground.', full: true };
    var top = step * STEP, bottom = top + STEP;
    if (gr.h - bottom < 0.1) return { ok: false, why: 'Water seeps in from the sides: below ' + r1(top) + ' m this ground is under the water table.' };
    var soil = soilAt(gr, step), S = SOILS[soil], t = TOOLS[tool] ? tool : 'hands', eff = TOOLS[t].eff[S.cls];
    if (!eff) return { ok: false, why: S.cls === 'rock' ? S.name + ': a spade will not bite it, and hands less. You need a pick.' : S.name + ' is too hard for bare hands. You need a spade or a pick.', soil: soil, needTool: true };
    var side = sideAt(step), V = side * side * STEP, m = V * S.rho;
    var lift = m * G0 * ((top + bottom) / 2 + OVER), cut = m * S.cut / eff, W = lift + cut;
    var owner = SYS() && SYS().isOwner(c), P = power(c), sh = soul ? soulHelp(c) : null, soulJ = 0, mp = 0;
    if (soul && !sh && !owner) return { ok: false, why: 'Only a Kinetic soul that knows Push off, Driven punch or Hurl can put its own energy into the earth.' };
    if (sh) { soulJ = Math.min(sh.J, 0.8 * W); mp = owner ? 0 : Math.max(1, Math.round(SYS().stats(c).mp * (0.04 + 0.45 * soulJ / sh.B))); }
    var T = Math.max(owner ? 0.5 : 2, (W - soulJ) / P);
    return { ok: true, zone: gr.zone, h: gr.h, profile: gr.profile, path: gr.path, layers: layers(gr), soil: soil, soilName: S.name, cls: S.cls, tool: t, eff: eff,
      step: step, top: r2(top), depth: r2(bottom), side: r2(side), V: Math.round(V * 10000) / 10000, kg: r1(m), heap: Math.round(V * BULK * 10000) / 10000,
      J: { lift: Math.round(lift), cut: Math.round(cut), soul: Math.round(soulJ), total: Math.round(W) }, P: Math.round(P), t: r1(T), mp: mp, soul: sh ? sh.name : null };
  }
  /* which tool you would choose for that ground (the best you own that bites it) */
  function bestTool(c, x, z, cellRec) {
    var owned = toolsOf(c), cands = ['hands'].concat(['spade', 'pick'].filter(function (t) { return owned[t]; }));
    var best = null;
    cands.forEach(function (t) { var p = plan(c, x, z, t, false, cellRec); if (p.ok && (!best || p.t < best.t)) best = { tool: t, t: p.t }; });
    return best ? best.tool : (owned.pick ? 'pick' : owned.spade ? 'spade' : 'hands');
  }

  /* ───── the roll: what one spit holds ───── */
  function table(gr, soil, step, tool, k) {
    var zone = gr.zone, S = SOILS[soil], soft = S.cls !== 'rock', out = [];
    var add = function (id, w, min, kind) { if (step + 1 >= min && w > 0) out.push({ id: id, w: w * (1 + 0.35 * (step + 1 - min)), kind: kind || 'find' }); };
    add('nothing', 34 - 2 * step, 0, 'none');
    if (['clay', 'sand', 'loam', 'peat', 'gravel'].indexOf(soil) >= 0) add('sample', 22, 0, 'sample');
    if (/edge|grove|heart|downs|steppe|pine/.test(zone) && /loam|clay|gravel|path/.test(soil)) add('flint', 9, 1);
    if (/scree|rock|yard/.test(soil)) add('basalt', soil === 'yard' ? 6 : 22, 0, 'mat');
    if (soil === 'rock') add('obsidian', 6, 3, 'mat');
    if (soft) add('bone', 7, 1, 'mat');
    if (soil === 'peat') add('iron-ore', 9, 1); else if (soil === 'rock') add('iron-ore', 8, 2); else if (soil === 'clay') add('iron-ore', 3, 3);
    if (/hollows|grove|heart|crag|snow|ash|dunes/.test(zone) && /rock|gravel/.test(soil)) add('copper-ore', 5, 3);
    if (/clay|rock/.test(soil)) add('fossil', 4, 3);
    if (/grove|heart|jungle|pine|marsh|wilds/.test(zone) && /peat|loam|clay/.test(soil)) add('amber', 3, 2);
    if (soft || soil === 'path') add('coins', gr.path ? 10 : 5, 1, 'coin');
    add('relic', 2.5, 4, 'relic');
    if (zone !== 'city') add('crystal', /heart|hollows|snow|crag/.test(zone) ? 2 : zone === 'glass' ? 6 : 1, 5);
    // the old spade: bare hands that keep at it turn one up sooner or later
    if (tool === 'hands' && !toolsOf({ kit: k }).spade && (k.dig.bare || 0) >= 7) add('old-spade', (k.dig.bare - 6) * 6, 0, 'tool');
    return out;
  }
  function roll(c, k, gr, soil, step, tool, cellKey, gen) {
    var R = rng(hash('ely-dig|' + cellKey + '|' + step + '|' + gen)), L = table(gr, soil, step, tool, k), tot = 0;
    L.forEach(function (e) { tot += e.w; });
    var x = R() * tot, pick = L[L.length - 1];
    for (var i = 0; i < L.length; i++) { x -= L[i].w; if (x < 0) { pick = L[i]; break; } }
    var q = R();
    if ((k.dig.bare || 0) >= 22 && tool === 'hands' && !toolsOf({ kit: k }).spade) pick = { id: 'old-spade', kind: 'tool' }; // sooner, not never
    switch (pick.kind) {
      case 'none': return null;
      case 'sample': return { kind: 'mat', id: soil, n: 1, kg: 1, name: '1 kg of ' + SOILS[soil].name.toLowerCase() };
      case 'mat': {
        var n = pick.id === 'basalt' ? 2 + Math.floor(q * 3) : pick.id === 'bone' ? 1 + Math.floor(q * 2) : 1;
        var I = ITEMS(), nm = I && I.MAT[pick.id] ? I.MAT[pick.id].name : pick.id;
        return { kind: 'mat', id: pick.id, n: n, kg: n, name: n + ' kg of ' + nm.toLowerCase() };
      }
      case 'coin': { var mn = 2 + Math.floor(q * 8); return { kind: 'coin', id: 'coins', n: mn, kg: 0, name: mn + ' old coins' }; }
      case 'tool': return { kind: 'tool', id: 'spade', n: 1, kg: 2.4, name: 'An old bronze spade', old: true };
      case 'relic': {
        var have = k.dig.relics || [], start = Math.floor(q * RELICS.length);
        for (var j = 0; j < RELICS.length; j++) { var rid = RELICS[(start + j) % RELICS.length]; if (have.indexOf(rid) < 0) return findOf(rid, 1); }
        return findOf('fossil', 1);
      }
      default: return findOf(pick.id, 1);
    }
  }
  function findOf(id, n) { var f = FINDS[id]; return { kind: 'find', id: id, n: n, kg: r2(f.kg * n), name: f.name, value: f.value, relic: !!f.relic, rare: !!f.rare }; }

  /* ───── what you carry ───── */
  function toolsOf(c) { var o = {}; ((c.kit || {}).tools || []).forEach(function (t) { o[t.kind] = t; }); return o; }
  function matKg(id) { return MAT_KG[id] != null ? MAT_KG[id] : 1; }
  function matName(id) { if (SOILS[id]) return SOILS[id].name; var I = ITEMS(); if (I && I.MAT[id]) return I.MAT[id].name; return MAT_NAME[id] || (id.charAt(0).toUpperCase() + id.slice(1)); }
  var massCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function itemKg(it) {
    var I = ITEMS(); if (!I) return 1;
    if (massCache && massCache.has(it)) return massCache.get(it);
    var m = 1; try { m = I.massProps(it).m; } catch (e) { m = 1; }
    if (massCache) massCache.set(it, m); return m;
  }
  function load(c) {
    var k = c.kit || {}, kg = 0, id;
    for (id in (k.mats || {})) kg += Math.max(0, k.mats[id] || 0) * matKg(id);
    for (id in (k.finds || {})) if (FINDS[id]) kg += Math.max(0, k.finds[id] || 0) * FINDS[id].kg;
    (k.items || []).forEach(function (it) { kg += itemKg(it); });
    (k.tools || []).forEach(function (t) { kg += t.kg || 0; });
    return kg;
  }
  function capacity(c) {
    var M = bodyMass(c), comfy = 0.25 * M * Math.sqrt(Math.max(1, might(c)) / 13);
    return { body: M, comfy: comfy, max: 2 * comfy };
  }
  /* how your load feels: f multiplies walking and running speed (1 up to the comfortable load, 0.45 at the most you can carry) */
  function encumbrance(c) {
    var L = load(c), cap = capacity(c), owner = SYS() && SYS().isOwner(c), f = 1;
    if (!owner && L > cap.comfy) f = L > cap.max ? 0.3 : 1 - 0.55 * (L - cap.comfy) / (cap.max - cap.comfy);
    return { load: r2(L), comfy: r1(cap.comfy), max: r1(cap.max), body: cap.body, f: r2(f), over: !owner && L > cap.comfy, beyond: !owner && L > cap.max };
  }
  // called every frame by the world: cached per character sheet (a new sheet arrives after every action)
  var spLast = null, spF = 1, spT = 0;
  function speedFactor(c) {
    if (!c) return 1;
    var k = c.kit, now = Date.now();
    if (k === spLast && now - spT < 3000) return spF;
    spLast = k; spT = now; spF = encumbrance(c).f; return spF;
  }
  function value(kind, id) {
    if (kind === 'find') return FINDS[id] ? FINDS[id].value : 0;
    if (kind === 'tool') return TOOLS[id] ? Math.round((TOOLS[id].price || 10) / 2) : 0;
    if (kind === 'mat') { var I = ITEMS(); if (I && I.MAT[id] && I.MAT[id].price) return I.MAT[id].price; if (MAT_VALUE[id] != null) return MAT_VALUE[id]; return I && I.MAT[id] ? 8 : 1; }
    return 0;
  }
  function tradeValue(kind, id) { var T = root.ELY_TRADE; if (T && typeof T.value === 'function') { try { var v = T.value(kind, id); if (typeof v === 'number' && isFinite(v)) return v; } catch (e) { /* theirs */ } } return value(kind, id); }
  /* the pack, grouped for the inventory panel */
  function inventory(c) {
    var k = c.kit || {}, I = ITEMS(), eq = k.eq || {};
    var mats = Object.keys(k.mats || {}).filter(function (id) { return k.mats[id] > 0; }).map(function (id) {
      var n = k.mats[id], per = matKg(id); return { kind: 'mat', id: id, name: matName(id), n: n, unit: MAT_KG[id] != null ? 'piece' : 'kg', kg: r2(n * per), each: per, value: tradeValue('mat', id), col: SOILS[id] ? SOILS[id].col : I && I.MAT[id] ? I.MAT[id].col : '#8a7a66' };
    });
    var finds = Object.keys(k.finds || {}).filter(function (id) { return k.finds[id] > 0 && FINDS[id]; }).map(function (id) {
      var f = FINDS[id], n = k.finds[id]; return { kind: 'find', id: id, name: f.name, n: n, kg: r2(n * f.kg), each: f.kg, value: tradeValue('find', id), col: f.col, relic: !!f.relic, lore: f.lore || null, note: f.note || null };
    });
    var arms = (k.items || []).map(function (it) { return { kind: 'item', id: it.id, name: it.name, n: 1, kg: r2(itemKg(it)), each: r2(itemKg(it)), value: 0, col: I && I.MAT[it.mat] ? I.MAT[it.mat].col : '#999', on: eq.main === it.id || eq.off === it.id, form: it.form, mat: it.mat }; })
      .concat((k.tools || []).map(function (t) { return { kind: 'tool', id: t.id, name: t.name, n: 1, kg: t.kg, each: t.kg, value: tradeValue('tool', t.kind), col: t.old ? '#8a6a3a' : '#9aa0aa', tool: t.kind }; }));
    var st = k.stash || {}, stash = [];
    Object.keys(st.mats || {}).forEach(function (id) { if (st.mats[id] > 0) stash.push({ kind: 'mat', id: id, name: matName(id), n: st.mats[id], kg: r2(st.mats[id] * matKg(id)), value: tradeValue('mat', id) }); });
    Object.keys(st.finds || {}).forEach(function (id) { if (st.finds[id] > 0 && FINDS[id]) stash.push({ kind: 'find', id: id, name: FINDS[id].name, n: st.finds[id], kg: r2(st.finds[id] * FINDS[id].kg), value: tradeValue('find', id), relic: !!FINDS[id].relic, lore: FINDS[id].lore || null }); });
    (st.items || []).forEach(function (it) { stash.push({ kind: 'item', id: it.id, name: it.name, n: 1, kg: r2(itemKg(it)), value: 0 }); });
    (st.tools || []).forEach(function (t) { stash.push({ kind: 'tool', id: t.id, name: t.name, n: 1, kg: t.kg, value: tradeValue('tool', t.kind) }); });
    return { mats: mats, finds: finds, arms: arms, stash: stash, stashKg: r1(stashKg(k)), stashCap: STASH_KG, enc: encumbrance(c) };
  }

  /* ───── the stash at the Guild: it does not weigh on you, but it is a room, not a void ───── */
  var STASH_KG = 300;
  function stashKg(k) {
    var st = k.stash || {}, kg = 0, id;
    for (id in (st.mats || {})) kg += (st.mats[id] || 0) * matKg(id);
    for (id in (st.finds || {})) if (FINDS[id]) kg += (st.finds[id] || 0) * FINDS[id].kg;
    (st.items || []).forEach(function (it) { kg += itemKg(it); });
    (st.tools || []).forEach(function (t) { kg += t.kg || 0; });
    return kg;
  }
  function stashOf(k) { var s = k.stash = k.stash || {}; s.mats = s.mats || {}; s.finds = s.finds || {}; s.items = s.items || []; s.tools = s.tools || []; return s; }
  function digKit(k) {
    var d = k.dig = k.dig || {}; d.cells = d.cells || {}; d.relics = d.relics || [];
    d.n = d.n || 0; d.rare = d.rare || 0; d.bare = d.bare || 0; d.total = d.total || 0; d.kg = d.kg || 0; d.J = d.J || 0;
    k.finds = k.finds || {}; k.tools = k.tools || [];
    return d;
  }
  function prune(d, now) {
    var keys = Object.keys(d.cells);
    keys.forEach(function (key) { if (now - (d.cells[key].t || 0) > REFILL_MS) delete d.cells[key]; });
    keys = Object.keys(d.cells);
    if (keys.length > CELLS_KEPT) keys.sort(function (a, b) { return d.cells[a].t - d.cells[b].t; }).slice(0, keys.length - CELLS_KEPT).forEach(function (key) { delete d.cells[key]; });
  }
  /* pits you have dug that have not yet slumped back (for the world to draw) */
  function pits(c, now) {
    var d = (c.kit || {}).dig; if (!d || !d.cells) return [];
    now = now || Date.now();
    return Object.keys(d.cells).map(function (key) { var r = d.cells[key]; return { key: key, x: r.x, z: r.z, d: r.d, t: r.t }; })
      .filter(function (p) { return now - p.t <= REFILL_MS && p.x != null; }).sort(function (a, b) { return a.t - b.t; });
  }

  /* ───── the actions ───── */
  function addThing(c, k, th, fail) {
    if (th.kind === 'mat') k.mats[th.id] = (k.mats[th.id] || 0) + th.n;
    else if (th.kind === 'find') { k.finds[th.id] = (k.finds[th.id] || 0) + th.n; if (FINDS[th.id].relic && k.dig.relics.indexOf(th.id) < 0) k.dig.relics.push(th.id); }
    else if (th.kind === 'coin') c.manicules = (c.manicules || 0) + th.n;
    else if (th.kind === 'tool') { k.itemN = (k.itemN || 0) + 1; k.tools.push({ id: 't' + k.itemN.toString(36), kind: th.id, name: th.old ? 'Old bronze spade' : TOOLS[th.id].name, kg: th.kg, mat: th.old ? 'bronze' : 'steel', old: !!th.old }); }
  }
  function digAct(c, k, a, ctx, tl) {
    var fail = tl.fail, now = tl.now, d = digKit(k), owner = tl.owner, x = +a.x, z = +a.z;
    if (!isFinite(x) || !isFinite(z)) fail('Dig where?');
    var day = Math.floor(now / DAY_MS); if (d.day !== day) { d.day = day; d.n = 0; d.rare = 0; }
    if (!owner && d.n >= DAY_CAP) fail('Your hands are blistered raw: ' + DAY_CAP + ' digs is a day’s work. Rest until tomorrow.');
    if (!owner && encumbrance(c).beyond) fail('You are carrying more than you can bear. Drop or stash something before you dig.');
    // you cannot be in two places faster than legs carry you (waking at a well is the exception)
    if (!owner && d.last && d.last.t) {
      var dist = Math.hypot(x - d.last.x, z - d.last.z), dt = Math.max(0, now - d.last.t) / 1000, g = GEO();
      var nearWell = g && (g.isHome && !g.isHome(x, z) ? g.placesNear(x, z, 120) : g.allPlaces()).some(function (p) { return p.kind === 'well' && Math.hypot(p.x - x, p.z - z) < 120; });
      if (dist > TRAVEL * dt + 40 && !nearWell) fail('You could not have walked there since your last dig.');
    }
    prune(d, now);
    var cl = cellOf(x, z), rec = d.cells[cl.key] || null;
    var tool = String(a.tool || 'hands'); if (!TOOLS[tool]) fail('Dig with what?');
    if (tool !== 'hands' && !toolsOf(c)[tool] && !owner) fail('You have no ' + TOOLS[tool].name.toLowerCase() + '. The Smith sells them.');
    var p = plan(c, x, z, tool, !!a.soul, rec); if (!p.ok) fail(p.why);
    // the wait before the next dig is the time this one takes
    k.cd = k.cd || {}; k.cd.dig = now + Math.round(p.t * 1000);
    if (!rec) rec = d.cells[cl.key] = { d: 0, t: now, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, g: Math.floor(now / REFILL_MS) };
    var step = rec.d, gr = ground(x, z);
    rec.d = step + 1; rec.t = now;
    prune(d, now); // at most 40 pits are remembered
    var th = roll(c, k, gr, p.soil, step, tool, cl.key, rec.g), left = false;
    if (th && th.kind === 'find' && FINDS[th.id].rare) { if (!owner && d.rare >= RARE_CAP) th = { kind: 'mat', id: p.soil === 'rock' ? 'basalt' : p.soil, n: 1, kg: 1, name: '1 kg of ' + SOILS[p.soil].name.toLowerCase() }; else d.rare++; }
    if (th && th.kg > 0 && !owner) {
      var e = encumbrance(c);
      if (e.load + th.kg > e.max) { left = true; rec.left = { kind: th.kind, id: th.id, n: th.n, kg: th.kg, name: th.name, old: th.old }; }
    }
    if (th && !left) addThing(c, k, th, fail);
    d.n++; d.total++; d.kg = Math.round(d.kg + p.kg); d.J = Math.round(d.J + p.J.total); if (tool === 'hands') d.bare++;
    d.last = { x: Math.round(x), z: Math.round(z), t: now };
    var out = Object.assign({}, p);
    out.cell = cl.key; out.x = rec.x; out.z = rec.z; out.steps = rec.d; out.find = th; out.left = left; out.today = d.n; out.cap = DAY_CAP; out.enc = encumbrance(c);
    out.lore = th && th.kind === 'find' && FINDS[th.id].lore ? FINDS[th.id].lore : null;
    return out;
  }
  function takeAct(c, k, a, ctx, tl) {
    var d = digKit(k), cl = cellOf(+a.x, +a.z), rec = d.cells[cl.key];
    if (!rec || !rec.left) tl.fail('Nothing is lying in that pit.');
    var th = rec.left, e = encumbrance(c);
    if (!tl.owner && e.load + th.kg > e.max) tl.fail('Still too much to carry: ' + r1(e.load) + ' kg on you, ' + th.kg + ' kg more, ' + e.max + ' kg at most.');
    addThing(c, k, th, tl.fail); delete rec.left;
    return { find: th, enc: encumbrance(c) };
  }
  /* what a drop, stash or unstash moves: { kind: mat | find | item | tool, id, n } */
  function takeOut(c, k, a, fail, from) { // removes from the pack (or the stash) and returns what was removed
    var kind = String(a.kind || ''), id = String(a.id || ''), n, src = from || k;
    if (kind === 'mat') {
      var have = (src.mats || {})[id] || 0; if (have <= 0) fail('You have no ' + matName(id).toLowerCase() + '.');
      n = a.n == null ? have : Math.floor(+a.n); if (!(n >= 1)) fail('How much?'); n = Math.min(n, have);
      src.mats[id] = have - n; if (!src.mats[id]) delete src.mats[id];
      return { kind: kind, id: id, n: n, kg: r2(n * matKg(id)), name: matName(id) };
    }
    if (kind === 'find') {
      var hf = (src.finds || {})[id] || 0; if (hf <= 0 || !FINDS[id]) fail('You have no such find.');
      n = a.n == null ? 1 : Math.floor(+a.n); if (!(n >= 1)) fail('How many?'); n = Math.min(n, hf);
      src.finds[id] = hf - n; if (!src.finds[id]) delete src.finds[id];
      return { kind: kind, id: id, n: n, kg: r2(n * FINDS[id].kg), name: FINDS[id].name };
    }
    if (kind === 'item') {
      var it = (src.items || []).filter(function (x) { return x.id === id; })[0]; if (!it) fail('You do not have that.');
      src.items = src.items.filter(function (x) { return x.id !== id; }); if (src === k) { var eq = k.eq || {}; if (eq.main === id) eq.main = null; if (eq.off === id) eq.off = null; }
      return { kind: kind, id: id, n: 1, kg: r2(itemKg(it)), name: it.name, item: it };
    }
    if (kind === 'tool') {
      var tt = (src.tools || []).filter(function (x) { return x.id === id; })[0]; if (!tt) fail('You do not have that.');
      src.tools = src.tools.filter(function (x) { return x.id !== id; });
      return { kind: kind, id: id, n: 1, kg: tt.kg, name: tt.name, tool: tt };
    }
    fail('Drop what?');
  }
  function putIn(dst, th) {
    if (th.kind === 'mat') { dst.mats = dst.mats || {}; dst.mats[th.id] = (dst.mats[th.id] || 0) + th.n; }
    else if (th.kind === 'find') { dst.finds = dst.finds || {}; dst.finds[th.id] = (dst.finds[th.id] || 0) + th.n; }
    else if (th.kind === 'item') { dst.items = dst.items || []; dst.items.push(th.item); }
    else if (th.kind === 'tool') { dst.tools = dst.tools || []; dst.tools.push(th.tool); }
  }
  function strip(th) { return { kind: th.kind, id: th.id, n: th.n, kg: th.kg, name: th.name }; }
  function dropAct(c, k, a, ctx, tl) { digKit(k); var th = takeOut(c, k, a, tl.fail); return { dropped: strip(th), enc: encumbrance(c) }; }
  function stashAct(c, k, a, ctx, tl) {
    digKit(k); var st = stashOf(k), th = takeOut(c, k, a, tl.fail);
    if (stashKg(k) + th.kg > STASH_KG && !tl.owner) tl.fail('Your stash holds ' + STASH_KG + ' kg; it has ' + r1(stashKg(k)) + ' kg in it.');
    putIn(st, th); return { stashed: strip(th), enc: encumbrance(c), stashKg: r1(stashKg(k)) };
  }
  function unstashAct(c, k, a, ctx, tl) {
    digKit(k); var st = stashOf(k), th = takeOut(c, k, a, tl.fail, st), e = encumbrance(c), I = ITEMS();
    if (!tl.owner && e.load + th.kg > e.max) tl.fail('Too much to carry: ' + r1(e.load) + ' kg on you, ' + r1(th.kg) + ' kg more, ' + e.max + ' kg at most.');
    if (th.kind === 'item' && I && (k.items || []).length >= I.CAP) tl.fail('You can carry ' + I.CAP + ' pieces of arms.');
    putIn(k, th); return { took: strip(th), enc: encumbrance(c), stashKg: r1(stashKg(k)) };
  }
  function toolAct(c, k, a, ctx, tl) { // the Smith's tools
    digKit(k); var kind = String(a.kind || ''), T = TOOLS[kind];
    if (!T || !T.price) tl.fail('The Smith makes spades and picks.');
    if (toolsOf(c)[kind]) tl.fail('You already carry a ' + T.name.toLowerCase() + '.');
    if (!tl.owner && (c.manicules || 0) < T.price) tl.fail('A ' + T.name.toLowerCase() + ' costs ' + T.price + ' coins; you have ' + (c.manicules || 0) + '.');
    var e = encumbrance(c); if (!tl.owner && e.load + T.kg > e.max) tl.fail('You could not carry it: ' + r1(e.load) + ' kg on you already.');
    if (!tl.owner) c.manicules -= T.price;
    addThing(c, k, { kind: 'tool', id: kind, n: 1, kg: T.kg }, tl.fail);
    return { tool: k.tools[k.tools.length - 1], paid: tl.owner ? 0 : T.price, enc: encumbrance(c) };
  }

  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {};
  EXT.dig = digAct; COOL.dig = 1;        // the real wait is set by the dig itself: its own duration
  EXT.take = takeAct; COOL.take = 0.5;
  EXT.drop = dropAct; COOL.drop = 0.3;
  EXT.stash = stashAct; COOL.stash = 0.3;
  EXT.unstash = unstashAct; COOL.unstash = 0.3;
  EXT.tool = toolAct; COOL.tool = 1;
  // a trader, if one has set up shop, may want to know what the ground gives
  if (root.ELY_TRADE && typeof root.ELY_TRADE.register === 'function') { try { root.ELY_TRADE.register('find', FINDS); } catch (e) { /* theirs */ } }

  root.ELY_DIG = { layers: layers, CELL: CELL, STEP: STEP, MAX_STEPS: MAX_STEPS, SIDE0: SIDE0, SIDE_GROW: SIDE_GROW, OVER: OVER, P0: P0, REFILL_MS: REFILL_MS, DAY_CAP: DAY_CAP, RARE_CAP: RARE_CAP, BULK: BULK, STASH_KG: STASH_KG,
    SOILS: SOILS, PROFILE: PROFILE, TOOLS: TOOLS, FINDS: FINDS, RELICS: RELICS, MAT_KG: MAT_KG,
    cellOf: cellOf, ground: ground, soilAt: soilAt, sideAt: sideAt, plan: plan, bestTool: bestTool, soulHelp: soulHelp, power: power, hash: hash,
    load: load, capacity: capacity, encumbrance: encumbrance, speedFactor: speedFactor, value: value, inventory: inventory, toolsOf: toolsOf, matKg: matKg, matName: matName, pits: pits };
})(typeof window !== 'undefined' ? window : globalThis);
