/* The wide world (v33). The valley you wake in is the middle of an island 32 km across. Nothing out there is stored: height, country, town, road and river are
   all worked out from the same sums on every machine, so everybody stands on the same ground however many people there are and wherever they go.
   Pure maths, no drawing: the server reads it too. Where the towns and the bends of the roads lie is found once by tools/atlas-gen.mjs and kept in atlas-data.js. */
import { TOWNS, ROADS, SPOTS } from './atlas-data.js';

export function widen(G, { hash2, vnoise, fbm, ridged, sst, lerp }) {
  const HOME = 850, CELL = 3000, N = 5, COAST = 14500;
  G.HOME = HOME; G.REACH = 1700 * 19 / 2; G.LIMIT = 16000;
  /* ───── countries ───── one to a square of a loose grid, each with its own weather, shape and people */
  G.BIOMES = {
    downs: { name: 'downs', col: '#5b7a3c', path: '#7a6242', like: 'edge' }, steppe: { name: 'grassland', col: '#8f8a48', path: '#8a744c', like: 'grove' }, pine: { name: 'pine forest', col: '#33523c', path: '#5a4a38', like: 'edge' },
    crag: { name: 'high crags', col: '#6d675f', path: '#6a5c50', like: 'hollows' }, snow: { name: 'snow', col: '#dfe6ee', path: '#a9adb5', like: 'hollows' }, marsh: { name: 'marsh', col: '#4d5a3a', path: '#6a5a3c', like: 'jungle' },
    dunes: { name: 'desert', col: '#cfa766', path: '#b08a54', like: 'hollows' }, wilds: { name: 'deep jungle', col: '#2d6a42', path: '#6b5236', like: 'jungle' }, glass: { name: 'salt flats', col: '#c9c4cf', path: '#a89fa8', like: 'heart' }, ash: { name: 'ash fields', col: '#3a3336', path: '#4f443f', like: 'hollows' }, sea: { name: 'sea', col: '#2b3f4a', path: '#2b3f4a', like: 'jungle' }
  };
  const NAMES = {
    downs: ['The Skirts', 'Hollin', 'Barley Reach', 'Three Mothers', 'Sallow', 'Merrow Down', 'The Nibbled Hills', 'Oxlip', 'Tarrow', 'Penny Vale', 'Lark’s Turning', 'Ashwell'],
    steppe: ['The Long Grass', 'Harrow', 'Windle', 'The Combing', 'Hare’s Reach', 'Low Ember', 'Sundry', 'The Open Hand', 'Tamarack Plain', 'Bellwether', 'Idle Mile', 'Ossery'],
    pine: ['Needlewold', 'The Quiet Mile', 'Fenrow', 'Tallow Wood', 'Grey Aisles', 'Hushing', 'Marten', 'The Leaning Wood', 'Coldwick', 'Ravel', 'Splinter Hey', 'Dimmet'],
    crag: ['The Broken Stair', 'Kestrel', 'Tor Wen', 'The Teeth', 'Hammerfell Edge', 'Scarp', 'Old Shoulder', 'Ledger', 'Cairn Hallow', 'The Anvils', 'Rook’s Drop', 'Staves'],
    snow: ['Whitherward', 'The Long Breath', 'Sile', 'Hoar', 'The Sleeping Giants', 'Numb', 'Lantern Ice', 'Vigil', 'The Last Warm House', 'Skarn', 'Blind Pass', 'Ullen'],
    marsh: ['The Seep', 'Eel Country', 'Mirrow', 'Low Sorrow', 'Reedmother', 'The Sinking Mile', 'Quagg', 'Heron’s Table', 'Slake', 'Bittern', 'Wade', 'The Soft Road'],
    dunes: ['The Slow Sea', 'Tessarine', 'Red Hourglass', 'Amber Waste', 'Dun', 'The Walking Hills', 'Sorrel Sands', 'Thirst', 'Kiln', 'The Buried Bells', 'Ochre', 'Mirage'],
    wilds: ['The Green Throat', 'Verdigris', 'Tangle', 'Many Rivers', 'The Steaming', 'Orchid Dark', 'Low Thunder', 'Canopy', 'The Strangling', 'Parrot Hills', 'Rootfall', 'Mangrave'],
    glass: ['The Pan', 'Bright Nothing', 'Salter', 'Mirrorfield', 'The Ringing Flats', 'Lens', 'Pale', 'Shard Country', 'The White Table', 'Halite'],
    ash: ['Cinderhold', 'The Furnace', 'Grey Mother', 'Smoulder', 'Burnt Acre'], sea: ['The Sea']
  };
  const land0 = (x, z) => 1 - (Math.hypot(x, z) + fbm(x * 0.00022 + 5, z * 0.00022 - 8, 3) * 2700) / COAST; // above nought it is land
  G.landness = land0;
  const LANDS = [], BY = new Map(), used = {};
  function climate(x, z, i, j) {
    if (i === 4 && j === -2 || i === -3 && j === 3) return 'ash';
    const t = z / 13600 + vnoise(i * 0.7 + 40, j * 0.7) * 0.22, w = vnoise(i * 0.61 + 9.3, j * 0.61 - 4.1) * 0.5 + (hash2(i + 70, j + 20) - 0.5) * 1.5;
    if (t < -0.6) return 'snow'; if (t < -0.22) return w > -0.1 ? 'pine' : 'crag'; if (t < 0.24) return w > 0.36 ? 'marsh' : w > -0.12 ? 'downs' : 'steppe'; if (t < 0.55) return w > 0.2 ? 'wilds' : w < -0.34 ? 'glass' : w < 0 ? 'steppe' : 'downs'; return w > 0.24 ? 'wilds' : 'dunes';
  }
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    const home = !i && !j, cx = home ? 0 : i * CELL + (hash2(i * 13 + 5, j * 7 + 3) - 0.5) * 1300, cz = home ? 0 : j * CELL + (hash2(i * 5 + 11, j * 17 + 1) - 0.5) * 1300, wet = land0(cx, cz) < 0.05, b = home ? 'downs' : wet ? 'sea' : climate(cx, cz, i, j), L = NAMES[b], u = used[b] = used[b] || 0; used[b]++;
    const far = Math.max(Math.abs(i), Math.abs(j)), turn = hash2(i * 31 + 7, j * 29 + 13), lo = home ? 4 : Math.round([0, 8, 34, 75, 125, 180][far] + turn * [0, 40, 60, 70, 80, 90][far]);
    const l = { i, j, n: LANDS.length, id: home ? 'l-home' : 'l' + i + '_' + j, x: cx, z: cz, biome: b, name: b === 'sea' ? 'The Sea' : (u >= L.length ? 'Far ' : '') + (u >= L.length ? L[u % L.length].replace(/^The /, '') : L[u]), lv: [lo, Math.round(lo * 1.35 + 14)], seed: Math.floor(hash2(i + 900, j - 400) * 1e6), home };
    LANDS.push(l); BY.set(i + ',' + j, l);
  }
  G.LANDS = LANDS;
  const wob = (x, z) => fbm(x * 0.0011 + 17, z * 0.0011 - 23, 2) * 420;
  /* the two nearest countries, and how far you are from the line between them */
  const NB = { a: null, b: null, k: 1 };
  function near2(x, z) {
    const wx = x + wob(x, z), wz = z + wob(z + 777, x), i0 = Math.round(wx / CELL), j0 = Math.round(wz / CELL); let a = null, b = null, da = 1e18, db = 1e18;
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const l = BY.get(i + ',' + j); if (!l) continue; const d = (l.x - wx) ** 2 + (l.z - wz) ** 2; if (d < da) { b = a; db = da; a = l; da = d; } else if (d < db) { b = l; db = d; } }
    da = Math.sqrt(da); db = Math.sqrt(db); NB.a = a || BY.get('0,0'); NB.b = b || NB.a; NB.k = 0.5 + 0.5 * sst(0, 420, db - da); return NB; // half and half on the line, all one country 420 m in
  }
  const SEA = { id: 'sea', biome: 'sea', name: 'The Sea', lv: [60, 95], sea: true, x: 0, z: 0 };
  G.landAt = function (x, z) { const l = near2(x, z).a; return l.biome === 'sea' || land0(x, z) < 0.004 ? SEA : l; };
  G.isHome = (x, z) => Math.abs(x) < HOME && Math.abs(z) < HOME;

  /* ───── the shape of each kind of country ───── */
  function shape(l, x, z) {
    switch (l.biome) {
      case 'steppe': return 15 + fbm(x * 0.0016, z * 0.0016, 3) * 26 + fbm(x * 0.013, z * 0.013, 2) * 2;
      case 'pine': return 24 + Math.pow(ridged(x * 0.0012 + 3, z * 0.0012, 4), 2.4) * 105 + fbm(x * 0.012, z * 0.012, 3) * 4;
      case 'crag': { const r = Math.pow(ridged(x * 0.0011 - 9, z * 0.0011 + 2, 5), 2.6) * 250, t = r / 26, f = Math.floor(t); return 26 + lerp(r, (f + sst(0.55, 1, t - f)) * 26, 0.62) + fbm(x * 0.02, z * 0.02, 2) * 3; } // it stands in shelves
      case 'snow': return 40 + Math.pow(ridged(x * 0.00085 + 21, z * 0.00085 - 6, 5), 3) * 430 + fbm(x * 0.011, z * 0.011, 3) * 5;
      case 'marsh': return 1.5 + fbm(x * 0.0042, z * 0.0042, 3) * 4.4 + fbm(x * 0.03, z * 0.03, 2) * 0.9;
      case 'dunes': { const w = fbm(x * 0.0019, z * 0.0019, 2) * 5, a = Math.abs(((x * 0.0062 + z * 0.0031 + w) % 1 + 1) % 1 * 2 - 1); return 13 + fbm(x * 0.0009, z * 0.0009, 2) * 22 + Math.pow(a, 1.6) * 17 + fbm(x * 0.03, z * 0.03, 2) * 0.7; }
      case 'wilds': { const s = vnoise(x * 0.0052 + 11, z * 0.0052); return 17 + fbm(x * 0.0026, z * 0.0026, 4) * 38 - (s > 0.72 ? sst(0.72, 0.8, s) * 34 : 0); } // and here and there the roof of a cave has fallen in
      case 'glass': return 7 + fbm(x * 0.0011, z * 0.0011, 2) * 5 + Math.pow(Math.max(0, vnoise(x * 0.0062, z * 0.0062)), 3) * 26;
      case 'ash': { const d = Math.hypot(x - l.x, z - l.z), c = d < 170 ? 400 - (1 - sst(40, 170, d)) * 90 : 400 * Math.pow(Math.max(0, 1 - (d - 170) / 1500), 2.1); return 22 + c + Math.pow(ridged(x * 0.0024, z * 0.0024, 4), 2.6) * 46; }
      case 'sea': return -26 + fbm(x * 0.002, z * 0.002, 2) * 8;
      default: return 17 + fbm(x * 0.0021 + 3, z * 0.0021, 4) * 34 + fbm(x * 0.016, z * 0.016, 2) * 2.4;
    }
  }
  const PASS = G.PASSES = [{ id: 'north', name: 'The north pass', x: -20, z: -850, dx: 0, dz: -1 }, { id: 'east', name: 'The east pass', x: 850, z: 70, dx: 1, dz: 0 }, { id: 'south', name: 'The south pass', x: 60, z: 850, dx: 0, dz: 1 }, { id: 'west', name: 'The west pass', x: -850, z: 330, dx: -1, dz: 0 }];
  G.passAt = function (x, z) { let k = 0; for (const p of PASS) { const al = (x - p.x) * p.dx + (z - p.z) * p.dz, ac = Math.abs((x - p.x) * p.dz - (z - p.z) * p.dx); if (al < -230 || al > 1000 || ac > 120) continue; k = Math.max(k, (1 - sst(20, 110, ac)) * sst(-230, -90, al)); } return k; };
  const river = (x, z) => Math.abs(fbm(x * 0.00021 + 31, z * 0.00021 - 17, 2) + fbm(x * 0.0016, z * 0.0016, 2) * 0.012);
  /* the land before anybody built on it. Rivers cut down to the level of the sea, so every one of them reaches it */
  function raw(x, z) {
    const n = near2(x, z), a = n.a, b = n.b, k = n.k; let h = shape(a, x, z); if (k < 1) h = lerp(shape(b, x, z), h, k);
    const ln = land0(x, z); if (ln < 0.075) h = lerp(-22, h, sst(-0.03, 0.075, ln));
    const e = Math.max(Math.abs(x), Math.abs(z)), hr = sst(1250, 2300, e), rv = hr > 0 ? river(x, z) : 1; if (rv < 0.085) { const w = sst(0.0045, 0.085, rv); h = lerp(h, lerp(-2.6, h, w * w * (h > 90 ? 0.55 + 0.45 * w : 1)), hr); }
    if (e < 1650) { const f = sst(HOME, 1650, e), H = G.homeBase(x, z), rim = 140 * (0.7 + 0.3 * fbm(x * 0.01, z * 0.01, 3)) * (1 - sst(HOME, 1650, e)), p = G.passAt(x, z); h = lerp(H, h, f) + rim * (1 - p); if (p > 0 && h < 6) h = lerp(h, 6, p); }
    return h;
  }
  G.outerRaw = raw; G.river = river; G.vnoise = vnoise;

  /* ───── what has been built ───── towns stand on levelled ground; roads are cut into hills, banked over hollows and carried over water on bridges */
  const GRID = 200, segs = new Map(), sites = new Map(), decks = new Map(), gk = (x, z) => Math.floor(x / GRID) * 4096 + Math.floor(z / GRID);
  const put = (M, x0, z0, x1, z1, v) => { for (let i = Math.floor(Math.min(x0, x1) / GRID); i <= Math.floor(Math.max(x0, x1) / GRID); i++) for (let j = Math.floor(Math.min(z0, z1) / GRID); j <= Math.floor(Math.max(z0, z1) / GRID); j++) { const k = i * 4096 + j; if (!M.has(k)) M.set(k, []); M.get(k).push(v); } };
  const PL = G.OUTER_PLACES = [], ID = new Map(), cells = new Map(); // every place out there, by id and by where it is
  const addPlace = (p) => { PL.push(p); ID.set(p.id, p); put(cells, p.x, p.z, p.x, p.z, p); return p; };
  const lay = G.OUTER_ROADS = ROADS.map((r, n) => { const P = []; for (let i = 0; i < r.length - 2; i += 2) { // a smooth line through the bends
      const g = (k) => [r[Math.max(0, Math.min(r.length - 2, k))], r[Math.max(1, Math.min(r.length - 1, k + 1))]], p0 = g(i - 2), p1 = g(i), p2 = g(i + 2), p3 = g(i + 4), L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), m = Math.max(1, Math.round(L / 24));
      for (let q = 0; q < m; q++) { const t = q / m, t2 = t * t, t3 = t2 * t, c = (a, b, d, e) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (3 * b - a - 3 * d + e) * t3); P.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]); } }
    P.push([r[r.length - 2], r[r.length - 1]]); const R = { n, P, y: null, wet: null }; for (let i = 0; i < P.length - 1; i++) put(segs, P[i][0] - 40, P[i][1] - 40, P[i + 1][0] + 40, P[i + 1][1] + 40, [R, i]); return R; });
  const flat = []; const site = (x, z, r) => { const s = { x, z, r, y: null }; flat.push(s); put(sites, x - r - 60, z - r - 60, x + r + 60, z + r + 60, s); return s; };
  function level(R) { // the road's own height at each of its points: the land's, with the bumps taken out, never steeper than a cart can climb
    const n = R.P.length, y = R.P.map((p) => { const h = raw(p[0], p[1]), k = sites.get(gk(p[0], p[1])); if (k) for (const s of k) { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < s.r + 10) return siteY(s); } return h; }); R.wet = y.map((h) => h < 0.7); const t = y.map((h) => Math.max(h, 2.6));
    for (let pass = 0; pass < 3; pass++) { const c = t.slice(); for (let i = 1; i < n - 1; i++) t[i] = (c[i - 1] + c[i] * 2 + c[i + 1]) / 4; }
    for (let i = 1; i < n; i++) { const d = Math.hypot(R.P[i][0] - R.P[i - 1][0], R.P[i][1] - R.P[i - 1][1]) * 0.34; t[i] = Math.max(t[i - 1] - d, Math.min(t[i - 1] + d, t[i])); } for (let i = n - 2; i >= 0; i--) { const d = Math.hypot(R.P[i][0] - R.P[i + 1][0], R.P[i][1] - R.P[i + 1][1]) * 0.34; t[i] = Math.max(t[i + 1] - d, Math.min(t[i + 1] + d, t[i])); }
    R.wet = R.P.map((p, i) => { const h = raw(p[0], p[1]); return h < 0.7 || t[i] - h > 7.5; }); R.y = t; // over water, or over a drop, it is a bridge
  }
  const siteY = (s) => { if (s.y == null) s.y = Math.max(3, raw(s.x, s.z)); return s.y; };
  const RD = { d: 1e9, y: 0, wet: false, R: null, i: 0, t: 0 };
  function roadAt(x, z, far = 40) { RD.d = 1e9; const L = segs.get(gk(x, z)); if (!L) return RD; for (const [R, i] of L) { const a = R.P[i], b = R.P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / q)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < RD.d && d < far) { RD.d = d; RD.R = R; RD.i = i; RD.t = t; } } if (RD.R && RD.d < 1e9) { if (!RD.R.y) level(RD.R); RD.y = lerp(RD.R.y[RD.i], RD.R.y[RD.i + 1], RD.t); RD.wet = RD.R.wet[RD.i] || RD.R.wet[RD.i + 1]; } return RD; }
  G.mixAt = near2;
  /* the pieces of road that begin in this square: [road, i], heights worked out */
  G.roadsIn = function (x0, z0, x1, z1) { const out = [], seen = new Set(); for (let i = Math.floor(x0 / GRID); i <= Math.floor(x1 / GRID); i++) for (let j = Math.floor(z0 / GRID); j <= Math.floor(z1 / GRID); j++) for (const e of segs.get(i * 4096 + j) || []) { const p = e[0].P[e[1]]; if (seen.has(e) || p[0] < x0 || p[0] >= x1 || p[1] < z0 || p[1] >= z1) continue; seen.add(e); if (!e[0].y) level(e[0]); out.push(e); } return out; };
  G.roadNear = (x, z) => { const r = roadAt(x, z); return r.d; };
  G.deckAt = function (x, z) { const r = roadAt(x, z, 3.4); return r.d < 3.4 && r.wet ? r.y : null; }; // the planks of a bridge, if there is one over this spot
  G.outerBed = function (x, z) {
    let h = raw(x, z); const L = sites.get(gk(x, z)); let on = 0;
    if (L) for (const s of L) { const d = Math.hypot(x - s.x, z - s.z), w = s.r + Math.min(60, 12 + Math.abs(h - siteY(s)) * 1.3); if (d < w) { const k = 1 - sst(s.r, w, d); h = lerp(h, siteY(s) + fbm(x * 0.05, z * 0.05, 2) * 0.25, k); on = Math.max(on, k); } }
    if (on < 1) { const r = roadAt(x, z); if (r.d < 40 && !r.wet) { const w = 5.5 + Math.min(32, Math.abs(h - r.y) * 1.5 + 4); if (r.d < w) h = lerp(h, r.y - 0.05, (1 - sst(4.2, w, r.d)) * (1 - on)); } }
    return h;
  };

  /* ───── towns, wells, sights ───── */
  const KINDS = { ruin: 'ruin', colossus: 'colossus', arch: 'stone arch', tower: 'watchtower', circle: 'ring of stones', wreck: 'wreck', mill: 'windmill', spire: 'crystal spires', bones: 'bones', falls: 'hanging gardens', beacon: 'lighthouse', lair: 'lair' };
  G.SIGHT = KINDS; const byN = {}; LANDS.forEach((l) => { byN[l.id] = l; }); G.landById = (id) => byN[id] || (id === 'sea' ? SEA : null);
  TOWNS.forEach(([lid, x, z, name]) => { const l = byN[lid]; l.town = addPlace({ id: 't:' + lid, kind: 'town', land: lid, zone: l.biome, name, x, z, clear: 74, r: 62 }); site(x, z, 62); addPlace({ id: 'w:' + lid, kind: 'well', land: lid, zone: l.biome, name: name + ' well', x, z, clear: 0, inTown: 1 }); });
  SPOTS.forEach(([lid, kind, x, z, name, extra], n) => { const l = byN[lid], id = (kind === 'well' ? 'w:' : kind === 'cache' ? 'cache:' : 's:') + lid + ':' + n; const p = addPlace({ id, kind: kind === 'well' || kind === 'cache' ? kind : 'sight', sight: kind, land: lid, zone: l.biome, name, x, z, clear: { lair: 30, colossus: 20, ruin: 24, tower: 12, mill: 14, circle: 16, falls: 26, spire: 18, bones: 22, arch: 16, wreck: 18, beacon: 12, well: 9, cache: 4 }[kind] || 12, king: extra }); if (kind === 'lair') l.lair = p; if (/ruin|lair|circle|mill|tower|colossus|well|beacon/.test(kind)) site(x, z, kind === 'well' ? 7 : kind === 'ruin' || kind === 'lair' ? 22 : 11); (l.sights = l.sights || []).push(p); });
  PASS.forEach((p) => { const x = p.x + p.dx * 60 + p.dz * 11, z = p.z + p.dz * 60 + p.dx * 11; addPlace({ id: 'w:pass:' + p.id, kind: 'well', land: 'l-home', zone: 'downs', name: p.name, x, z, clear: 9, pass: 1 }); });
  G.outerPlace = (id) => ID.get(id) || null;
  /* the places within r of here */
  G.placesNear = function (x, z, r) { const out = []; for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i++) for (let j = Math.floor((z - r) / GRID); j <= Math.floor((z + r) / GRID); j++) { const L = cells.get(i * 4096 + j); if (L) for (const p of L) if (Math.hypot(p.x - x, p.z - z) <= r) out.push(p); } return out; };
  G.outerPathDist = function (x, z) { let d = roadAt(x, z).d; const L = sites.get(gk(x, z)); if (L) for (const s of L) d = Math.min(d, Math.max(0, Math.hypot(x - s.x, z - s.z) - s.r * 0.8)); return d; };
  /* the way along the roads, for the compass: from one town's or pass's end of the network to another */
  let NET = null; function net() { if (NET) return NET; const key = (p) => Math.round(p[0] / 30) + ',' + Math.round(p[1] / 30), V = new Map(), id = (p) => { const k = key(p); if (!V.has(k)) V.set(k, { p, e: [] }); return V.get(k); }; lay.forEach((R) => { const a = id(R.P[0]), b = id(R.P[R.P.length - 1]); let L = 0; for (let i = 1; i < R.P.length; i++) L += Math.hypot(R.P[i][0] - R.P[i - 1][0], R.P[i][1] - R.P[i - 1][1]); a.e.push([b, L, R, 1]); b.e.push([a, L, R, -1]); }); return (NET = [...V.values()]); }
  G.outerWay = function (ax, az, bx, bz) {
    const V = net(), D = new Map(), P = new Map(), done = new Set(), near = (x, z) => { let best = null, bd = 1e9; for (const R of lay) for (let i = 0; i < R.P.length; i += 2) { const d = Math.hypot(R.P[i][0] - x, R.P[i][1] - z); if (d < bd) { bd = d; best = [R, i, d]; } } return best; }, s = near(ax, az), g = near(bx, bz), far = Math.hypot(bx - ax, bz - az); if (!s || !g || far < 260 || s[2] + g[2] > far) return null;
    if (s[0] === g[0]) { const st = s[1] < g[1] ? 1 : -1, o = []; for (let i = s[1]; i !== g[1]; i += st) o.push(s[0].P[i]); return thin(o.concat([[bx, bz]])); }
    const ends = (h) => { let L = 0; const R = h[0], c = [0]; for (let i = 1; i < R.P.length; i++) c.push(L += Math.hypot(R.P[i][0] - R.P[i - 1][0], R.P[i][1] - R.P[i - 1][1])); return [[V.find((v) => v.e.some((e) => e[2] === R && e[3] === 1)), c[h[1]]], [V.find((v) => v.e.some((e) => e[2] === R && e[3] === -1)), L - c[h[1]]]]; }, S = ends(s), E = ends(g);
    S.forEach(([v, d]) => D.set(v, d)); for (;;) { let u = null; for (const [v, d] of D) if (!done.has(v) && (!u || d < D.get(u))) u = v; if (!u) break; done.add(u); for (const [v, L, R, w] of u.e) if (D.get(u) + L < (D.get(v) ?? 1e12)) { D.set(v, D.get(u) + L); P.set(v, [u, R, w]); } }
    const f = E.filter(([v]) => D.has(v)).sort((a, b) => D.get(a[0]) + a[1] - D.get(b[0]) - b[1])[0]; if (!f) return null; let o = [], v = f[0]; while (P.has(v)) { const [u, R, w] = P.get(v); o = (w > 0 ? R.P.slice() : R.P.slice().reverse()).concat(o); v = u; }
    const leg = (h, v0, out) => { const R = h[0], first = V.find((q) => q.e.some((e) => e[2] === R && e[3] === 1)) === v0, L = first ? R.P.slice(0, h[1] + 1).reverse() : R.P.slice(h[1]); return out ? L : L.slice().reverse(); }; return thin(leg(s, v, true).concat(o, leg(g, f[0], false), [[bx, bz]]));
    function thin(L) { return L.filter((p, i) => i === L.length - 1 || i % 2 === 0); }
  };
}
