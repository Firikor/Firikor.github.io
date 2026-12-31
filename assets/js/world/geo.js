/* Elysium's ground: where everything is. Pure maths, no drawing, so the server can use it too.
   Units are metres. +x runs east (towards the Heart), +z runs south, y is up. Water lies at y = 0. */
import { widen } from './atlas.js';
const G = {};

/* ───── noise ───── */
function hash2(x, z) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function smooth(t) { return t * t * (3 - 2 * t); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = smooth(xf), v = smooth(zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
function fbm(x, z, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s; }
function ridged(x, z, o = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(vnoise(x * f, z * f))); f *= 2.1; a *= 0.5; } return s; }
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
G.fbm = fbm; G.hash2 = hash2;

/* ───── the layout ───── */
G.SIZE = 1700;                 // the playable square, centred on the origin
G.EDGE = 780;                  // beyond this the world walls itself in with mountains
G.CITY = { x: -480, z: 0, r: 118, top: 58 };          // the City of Monks: a basalt plateau above the forest
G.PEAK = { x: -480, z: -96, top: 96 };                // Azarius's mountain, the pagoda on top
G.RAMP = { x0: -366, x1: -248, z: 0, w: 6, wall: 7.2, top: 58, foot: 5, flights: 5, land: 5, slab: 11 }; // the great stair down to the forest: five flights, four landings, a stone apron at each end
/* its height under your feet: a smooth line through the middle of every step (the steps themselves are drawn by the world) */
G.rampY = function (x) {
  const R = G.RAMP, run = (R.x1 - R.x0 - (R.flights - 1) * R.land) / R.flights, rise = (R.top - R.foot) / R.flights, u = x - R.x0;
  if (u <= 0) return R.top; if (x >= R.x1) return R.foot;
  const i = Math.floor(u / (run + R.land)), v = Math.min(run, u - i * (run + R.land)); return R.top - rise * (i + v / run);
};
G.onStair = function (x, z) { const R = G.RAMP; return Math.abs(z - R.z) <= R.wall && x >= R.x0 - R.slab && x <= R.x1 + R.slab; };
/* v32: the dragon's stair: four flights and three wide landings, from the well plaza to the pagoda's door */
G.CLIMB = { x: -480, z0: -20, z1: -80, z2: -87, w: 5, wall: 6.5, flights: 4, land: 4, wide: 11 };
G.climbY = function (z) {
  const R = G.CLIMB, run = (R.z0 - R.z1 - (R.flights - 1) * R.land) / R.flights, rise = (G.PEAK.top - G.CITY.top) / R.flights, u = R.z0 - z;
  if (u <= 0) return G.CITY.top; if (z <= R.z1) return G.PEAK.top;
  const i = Math.floor(u / (run + R.land)), v = Math.min(run, u - i * (run + R.land)); return G.CITY.top + rise * (i + v / run);
};
G.landing = function (z) { const R = G.CLIMB, run = (R.z0 - R.z1 - (R.flights - 1) * R.land) / R.flights, u = R.z0 - z, i = Math.floor(u / (run + R.land)), v = u - i * (run + R.land); return u > 0 && i < R.flights - 1 && v >= run; };
G.onClimb = function (x, z) { const R = G.CLIMB, d = Math.abs(x - R.x); return z <= R.z0 + 2 && z >= R.z2 && (d <= R.wall || d <= R.wide && (z <= R.z1 || G.landing(z))); };
G.TREE = { x: 640, z: 0, r: 26, h: 150 };              // the world-tree at the Heart: the landmark you see from everywhere
G.RIVER = function (x) { return 205 + 55 * Math.sin(x / 95) + 18 * Math.sin(x / 31); };
G.BONES = { x: -30, z: -300 };                          // the ribs of something vast, half sunk in the Hollows

G.ZONES = ['city', 'edge', 'hollows', 'jungle', 'grove', 'heart'];
function cityDist(x, z) { return Math.hypot(x - G.CITY.x, z - G.CITY.z); }
G.zoneAt = function (x, z) {
  if (Math.abs(x) >= 850 || Math.abs(z) >= 850) return G.landAt(x, z).biome; // out of the valley
  if (cityDist(x, z) < G.CITY.r + 14) return 'city';
  if (x < -170) return 'edge';
  if (x < 160) return z < 0 ? 'hollows' : 'jungle';
  if (x < 460) return 'grove';
  return 'heart';
};
/* soft membership so heights blend at the borders */
function weights(x, z) {
  const w = { edge: 0, hollows: 0, jungle: 0, grove: 0, heart: 0 };
  const a = 1 - sst(-200, -140, x), b = sst(-200, -140, x) * (1 - sst(130, 190, x)), c = sst(130, 190, x) * (1 - sst(430, 490, x)), d = sst(430, 490, x);
  const s = sst(-40, 40, z);
  w.edge = a; w.hollows = b * (1 - s); w.jungle = b * s; w.grove = c; w.heart = d;
  return w;
}
function zoneHeight(zone, x, z) {
  switch (zone) {
    case 'edge': return 6 + fbm(x * 0.007, z * 0.007) * 6 + fbm(x * 0.03, z * 0.03, 3) * 1.5;
    case 'hollows': { const r = ridged(x * 0.006 + 7, z * 0.006 - 3); return 2 + Math.pow(r, 2.2) * 46 + fbm(x * 0.04, z * 0.04, 3) * 2; }
    case 'jungle': {
      const base = 3.4 + fbm(x * 0.008 + 3, z * 0.008, 4) * 4, rd = Math.abs(z - G.RIVER(x));
      return base - (1 - sst(6, 26, rd)) * (base + 3.5);
    }
    case 'grove': return 12 + fbm(x * 0.005 - 9, z * 0.005 + 4) * 12 + Math.max(0, fbm(x * 0.012, z * 0.012, 3)) * 10;
    case 'heart': {
      const t = Math.hypot(x - G.TREE.x, z - G.TREE.z);
      return 12 + fbm(x * 0.006 + 2, z * 0.006 - 7) * 10 + (1 - sst(20, 120, t)) * 22 + Math.abs(fbm(x * 0.05, z * 0.05, 2)) * 3;
    }
  }
  return 0;
}
const HCACHE = new Map();
G.homeBase = function (x, z) { const w = weights(x, z); let h = 0; for (const k in w) if (w[k] > 0.001) h += w[k] * zoneHeight(k, x, z); return h; };
function rawHeight(x, z) {
  // the world wall
  const e = Math.max(Math.abs(x), Math.abs(z));
  let h = 0;
  const w = weights(x, z);
  for (const k in w) if (w[k] > 0.001) h += w[k] * zoneHeight(k, x, z);
  // the plateau and its cliffs
  const d = cityDist(x, z), m = 1 - sst(G.CITY.r - 6, G.CITY.r + 10, d);
  const top = G.CITY.top + fbm(x * 0.02, z * 0.02, 3) * 0.6;
  h = lerp(h, top, m);
  // terraces climbing to the peak
  const pd = Math.hypot(x - G.PEAK.x, z - G.PEAK.z);
  if (pd < 90) {
    const raw = (G.PEAK.top - G.CITY.top) * Math.pow(1 - sst(0, 90, pd), 1.3);
    const step = Math.floor(raw / 9) * 9 + sst(0.75, 1, (raw / 9) % 1) * 9; // stepped like terraces
    h += Math.max(raw * 0.25, step) * m + (pd < 14 ? (G.PEAK.top - G.CITY.top) - Math.max(raw * 0.25, step) : 0) * m;
  }
  // the stair to the pagoda (north from the plaza)
  { const R = G.CLIMB, dx = Math.abs(x - R.x); // the shoulder of the hill it is laid on
    if (dx < 34 && z < R.z0 + 1 && z > R.z2 - 5) {
      const inn = z < R.z0 - 1 && z > R.z2 - 1, bed = G.climbY(z) - (inn ? 1.7 : 0.1), hw = R.wide + 0.6, side = 1 - sst(hw, hw + Math.max(5, Math.abs(h - bed) * 1.1), dx);
      h = lerp(h, bed, side);
    } }
  // the great stair down to the forest
  { const R = G.RAMP, dz = Math.abs(z - R.z); // the spur of earth it is laid on: a little lower than the stone, falling away at the sides
    if (dz < 60 && x > R.x0 - 24 && x < R.x1 + 30) {
      const bed = G.rampY(x) - (x > R.x0 && x < R.x1 + 1 ? 1.3 : 0.12), side = 1 - sst(10.5, 10.5 + Math.max(6, Math.abs(h - bed) * 0.75), dz);
      h = lerp(h, bed, side * sst(R.x0 - 24, R.x0 - 12, x) * (1 - sst(R.x1 + 13, R.x1 + 30, x)));
    } }
  // the world-tree's mound
  // mountains at the world's edge
  h += Math.pow(sst(G.EDGE - 80, G.EDGE + 60, e), 2) * 140 * (0.7 + 0.3 * fbm(x * 0.01, z * 0.01, 3)) * (1 - G.passAt(x, z)); // and four ways through them (v33)
  if (e > 600) { const p = G.passAt(x, z); if (p > 0 && h < 6) h = lerp(h, 6, p); }
  return h;
}
widen(G, { hash2, vnoise, fbm, ridged, sst, lerp }); // everything beyond the mountains (v33): atlas.js
/* levelled ground (v22): the hamlet of Lastlight, where the story begins, and the old ent's glade by the Sapling shrine */
G.LASTLIGHT = { x: -212, z: 128, r: 24 }; G.GLADE = { x: -276, z: -124, r: 17 };
G.MILL = { x: -304, z: 238, r: 20 }; G.GATE = { x: -372, z: 312, r: 17 }; G.GAP = { x: -236, z: 292, L: 62, w: 7.5, d: 9 }; // Underfold (v25): a drowned mill, a shut granary, and a cut where a bridge was
const FLAT = [G.LASTLIGHT, G.GLADE, G.MILL, G.GATE];
G.height = function (x, z) { return G.onStair(x, z) ? G.rampY(x) : G.onClimb(x, z) ? G.climbY(z) : G.bed(x, z); };
G.bed = function (x, z) { // the earth itself, without the stone laid on it
  if (Math.abs(x) >= 850 || Math.abs(z) >= 850) return G.outerBed(x, z);
  let h = rawHeight(x, z);
  for (const f of FLAT) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 12) { if (f.y == null) f.y = Math.max(3, rawHeight(f.x, f.z)); h = lerp(h, f.y + fbm(x * 0.09, z * 0.09, 2) * 0.12, 1 - sst(f.r, f.r + 12, d)); } }
  { const c = G.GAP, dx = Math.abs(x - c.x), dz = Math.abs(z - c.z); if (dx < c.L && dz < c.w + 2) h -= c.d * (1 - sst(c.w - 4, c.w, dz)) * (1 - sst(c.L - 14, c.L, dx)); }
  return h;
};
G.normal = function (x, z) {
  const e = 0.75, hx = G.height(x + e, z) - G.height(x - e, z), hz = G.height(x, z + e) - G.height(x, z - e);
  const n = [-hx, 2 * e, -hz], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l];
};
G.water = function (x, z) { return G.height(x, z) < 0; };

/* ───── places ───── */
const C = G.CITY;
/* The City is laid out to be read at a glance: where you fall is on one straight avenue that runs from the great stair
   west to the well plaza, the hub. Every building opens onto the avenue or the plaza; the Pagoda on the peak stands over
   all of it as the landmark. Each district keeps one colour: Guild gold, Sparring Hall red, Library blue, Smithy iron. */
G.CITY_PLACES = [
  { id: 'arrival', name: 'Where you fell', x: C.x + 88, z: C.z },
  { id: 'well', name: 'The well plaza', x: C.x, z: C.z, kind: 'well' },
  { id: 'guild', name: 'Adventurers’ Guild', x: C.x + 50, z: C.z - 36, door: [C.x + 50, C.z - 21], w: 30, d: 22, h: 16, kind: 'guild', col: '#e9b65c' },
  { id: 'dojo', name: 'Sparring Hall', x: C.x + 14, z: C.z + 42, door: [C.x + 14, C.z + 28], w: 28, d: 20, h: 13, kind: 'dojo', col: '#ff4b4b' },
  { id: 'library', name: 'The Library', x: C.x - 40, z: C.z - 36, door: [C.x - 40, C.z - 23], w: 24, d: 18, h: 18, kind: 'library', col: '#5b8cff' },
  { id: 'smithy', name: 'Smithy', x: C.x - 54, z: C.z + 2, door: [C.x - 43, C.z + 2], w: 16, d: 13, h: 9, kind: 'smithy', col: '#c46b2b' },
  { id: 'tailor', name: 'Tailor', x: C.x - 34, z: C.z + 42, door: [C.x - 34, C.z + 30], w: 16, d: 14, h: 10, kind: 'tailor', col: '#b06bd4' },
  { id: 'training', name: 'Training yard', x: C.x + 64, z: C.z + 24, kind: 'training' },
  { id: 'stones', name: 'Lifting stones', x: C.x + 80, z: C.z - 20, kind: 'stones' },
  { id: 'gate', name: 'The great stair', x: G.RAMP.x0 + 4, z: G.RAMP.z, kind: 'gate' },
  { id: 'pagoda', name: 'Azarius’s Pagoda', x: G.PEAK.x, z: G.PEAK.z, door: [G.PEAK.x, G.PEAK.z + 13], kind: 'pagoda' }
];
G.STONES = [50, 200, 1000, 5000, 25000].map((kg, i) => ({ id: 'stone' + i, kg, x: C.x + 68 + i * 7, z: C.z - 20 - (i % 2) * 3, r: 0.32 * Math.cbrt(kg / 2600) * 1.6 + 0.2 }));
G.DUMMIES = [0, 1, 2, 3].map((i) => ({ id: 'dummy' + i, x: C.x + 52 + i * 8, z: C.z + 30 }));
/* the walkable graph of the City: junctions and the lines between them (for lit routes and signposts) */
G.NODES = {
  gate: [C.x + 112, C.z], arrival: [C.x + 88, C.z], 'av-stones': [C.x + 80, C.z], 'av-train': [C.x + 64, C.z], 'av-guild': [C.x + 50, C.z], 'plaza-e': [C.x + 20, C.z],
  plaza: [C.x + 6, C.z + 6], 'plaza-n': [C.x, C.z - 20], 'plaza-nw': [C.x - 16, C.z - 14], 'plaza-w': [C.x - 20, C.z], 'plaza-sw': [C.x - 16, C.z + 16], 'plaza-s': [C.x + 14, C.z + 16],
  'door-guild': [C.x + 50, C.z - 19], 'door-dojo': [C.x + 14, C.z + 26], 'door-library': [C.x - 40, C.z - 21], 'door-smithy': [C.x - 41, C.z + 2], 'door-tailor': [C.x - 34, C.z + 28],
  training: [C.x + 64, C.z + 18], stones: [C.x + 80, C.z - 14], stair: [C.x, C.z - 18]
};
G.EDGES = [['gate', 'arrival'], ['arrival', 'av-stones'], ['av-stones', 'av-train'], ['av-train', 'av-guild'], ['av-guild', 'plaza-e'], ['plaza-e', 'plaza'],
  ['av-stones', 'stones'], ['av-train', 'training'], ['av-guild', 'door-guild'], ['plaza', 'plaza-n'], ['plaza-n', 'stair'], ['plaza', 'plaza-nw'], ['plaza-nw', 'door-library'],
  ['plaza', 'plaza-w'], ['plaza-w', 'door-smithy'], ['plaza', 'plaza-sw'], ['plaza-sw', 'door-tailor'], ['plaza', 'plaza-s'], ['plaza-s', 'door-dojo']];
/* which node stands for each place */
G.PLACE_NODE = { arrival: 'arrival', well: 'plaza', guild: 'door-guild', dojo: 'door-dojo', library: 'door-library', smithy: 'door-smithy', tailor: 'door-tailor', training: 'training', stones: 'stones', gate: 'gate', pagoda: 'stair' };
G.nearestNode = function (x, z) { let best = null, bd = 1e9; for (const k in G.NODES) { const n = G.NODES[k], d = Math.hypot(n[0] - x, n[1] - z); if (d < bd) { bd = d; best = k; } } return best; };
G.route = function (from, to) { // shortest path through the graph, as a list of node ids
  const adj = {}; G.EDGES.forEach(([a, b]) => { const d = Math.hypot(G.NODES[a][0] - G.NODES[b][0], G.NODES[a][1] - G.NODES[b][1]); (adj[a] = adj[a] || []).push([b, d]); (adj[b] = adj[b] || []).push([a, d]); });
  const dist = { [from]: 0 }, prev = {}, todo = new Set(Object.keys(G.NODES));
  while (todo.size) { let u = null; for (const k of todo) if (dist[k] != null && (u == null || dist[k] < dist[u])) u = k; if (u == null) break; todo.delete(u); if (u === to) break; for (const [v, d] of adj[u] || []) if (dist[u] + d < (dist[v] ?? 1e9)) { dist[v] = dist[u] + d; prev[v] = u; } }
  const out = [to]; while (out[0] !== from && prev[out[0]]) out.unshift(prev[out[0]]); return out[0] === from ? out : [from, to];
};
/* worn paths through the forest, from the foot of the great stair to the wells and on to the Tree */
G.PATHS = [
  [[G.RAMP.x1 + 4, G.RAMP.z], [-240, 40], [-150, 80], [-40, 110], [30, 120]],
  [[-240, 40], [-200, -60], [-90, -170], [-10, -224]],
  [[-240, 40], [-228, 84], [-214, 112]], [[-214, 144], [-230, 196], [-236, 282]], [[-230, 196], [-286, 226]], [[-286, 226], [-336, 268], [-364, 298]], [[-200, -60], [-244, -92], [-268, -116]],
  [[30, 120], [160, 80], [292, 48]],
  [[292, 48], [280, -30]],
  [[292, 48], [420, 60], [516, 70], [600, 20]],
  /* v33: and one to each of the four passes */
  [[-10, -224], [-34, -400], [-24, -620], [-20, -850], [-20, -912]], [[516, 70], [640, 84], [760, 74], [850, 70], [912, 70]], [[30, 120], [52, 330], [58, 560], [60, 850], [60, 912]], [[-364, 298], [-470, 326], [-650, 332], [-850, 330], [-912, 330]]
];
/* v27: the way from here to there along what is actually walkable: the streets of the City, the great stair and the worn paths, as one graph.
   Off the path costs more than on it, so the way joins the path early and leaves it late. Returns [[x, z, inTheWild], …] ending at the goal. */
let WAYS = null;
function ways() {
  if (WAYS) return WAYS; const N = [], E = [], R = G.RAMP, id = (x, z) => { let i = N.findIndex((n) => Math.hypot(n[0] - x, n[1] - z) < 1.5); if (i < 0) { i = N.length; N.push([x, z, G.onStair(x, z) ? 1 : G.zoneAt(x, z) === 'city' ? 0 : 2]); E.push([]); } return i; };
  const line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 10)); let p = id(a[0], a[1]); for (let i = 1; i <= n; i++) { const q = id(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), d = L / n; if (q === p) continue; E[p].push([q, d]); E[q].push([p, d]); p = q; } };
  G.EDGES.forEach(([a, b]) => line(G.NODES[a], G.NODES[b])); line(G.NODES.stair, [G.CLIMB.x, G.CLIMB.z0 - 1]); line([G.CLIMB.x, G.CLIMB.z0 - 1], [G.PEAK.x, G.PEAK.z + 13]); /* the dragon's stair is a street like any other */ line(G.NODES.gate, [R.x1 + 4, R.z]); G.PATHS.forEach((pl) => { for (let i = 0; i < pl.length - 1; i++) line(pl[i], pl[i + 1]); });
  const L = G.LASTLIGHT; line([-214, 112], [L.x - 6, L.z]); line([L.x - 6, L.z], [-214, 144]); // round the fire
  return (WAYS = { N, E });
}
G.way = function (ax, az, bx, bz) { // v33: over the mountains, it goes by whichever pass is shorter
  const ha = G.isHome(ax, az), hb = G.isHome(bx, bz); if (ha && hb) return homeWay(ax, az, bx, bz); const len = (x, z, L) => { let d = 0; for (const p of L) { d += Math.hypot(p[0] - x, p[1] - z); x = p[0]; z = p[1]; } return d; }, out = (a, b, c, d) => (G.outerWay(a, b, c, d) || [[c, d]]).map((p) => [p[0], p[1], 1]);
  if (!ha && !hb) return out(ax, az, bx, bz); let best = null, bd = 1e12;
  for (const p of G.PASSES) { const x = p.x + p.dx * 62, z = p.z + p.dz * 62, rough = Math.hypot(ax - x, az - z) + Math.hypot(bx - x, bz - z); if (rough > bd) continue; const L = ha ? homeWay(ax, az, x, z).concat(out(x, z, bx, bz)) : out(ax, az, x, z).concat(homeWay(x, z, bx, bz)), d = len(ax, az, L); if (d < bd) { bd = d; best = L; } } return best;
};
const homeWay = function (ax, az, bx, bz) {
  const { N, E } = ways(), far = Math.hypot(bx - ax, bz - az), side = (x, z) => G.onStair(x, z) ? 1 : G.zoneAt(x, z) === 'city' ? 0 : 2, sa = side(ax, az), sb = side(bx, bz), end = [bx, bz, sb === 2 ? 1 : 0]; if (far < 16) return [end];
  const OFF = 2.4, ok = (s, n) => Math.abs(s - n) < 2, n = N.length, D = new Float64Array(n), P = new Int32Array(n).fill(-1), done = new Uint8Array(n); let best = ok(sa, sb) ? far * OFF : 1e9, last = -1;
  for (let i = 0; i < n; i++) D[i] = ok(sa, N[i][2]) ? Math.hypot(N[i][0] - ax, N[i][1] - az) * OFF : 1e9;
  for (;;) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && D[i] < 1e9 && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || D[u] >= best) break; done[u] = 1; if (ok(sb, N[u][2])) { const c = D[u] + Math.hypot(N[u][0] - bx, N[u][1] - bz) * OFF; if (c < best) { best = c; last = u; } } for (const [v, d] of E[u]) if (D[u] + d < D[v]) { D[v] = D[u] + d; P[v] = u; } }
  const out = [end]; for (let u = last; u >= 0; u = P[u]) out.unshift([N[u][0], N[u][1], N[u][2] === 2 ? 1 : 0]); return out;
};
G.pathDist = function (x, z) {
  if (Math.abs(x) >= 850 || Math.abs(z) >= 850) return G.outerPathDist(x, z);
  let best = Math.max(0, Math.min(Math.hypot(x - G.LASTLIGHT.x, z - G.LASTLIGHT.z) - 15, Math.hypot(x - G.GLADE.x, z - G.GLADE.z) - 6)); // feet have worn the hamlet bare
  for (const pl of G.PATHS) for (let i = 0; i < pl.length - 1; i++) {
    const [ax, az] = pl[i], [bx, bz] = pl[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
};
/* out in the forest: wells (where you wake after falling), shrines (one spirit each), tablets (lore), caches (materials), the guild outpost */
G.WORLD_PLACES = [
  { id: 'lastlight', kind: 'hamlet', zone: 'edge', name: 'Lastlight', x: G.LASTLIGHT.x, z: G.LASTLIGHT.z, clear: 27 },
  { id: 'glade', kind: 'glade', zone: 'edge', name: 'The old ent’s glade', x: G.GLADE.x, z: G.GLADE.z, clear: 17 },
  { id: 'mill', kind: 'site', zone: 'edge', name: 'Underfold mill', x: G.MILL.x, z: G.MILL.z, clear: 22 },
  { id: 'gap', kind: 'site', zone: 'edge', name: 'The gap', x: G.GAP.x, z: G.GAP.z, clear: 17 },
  { id: 'granary', kind: 'site', zone: 'edge', name: 'Casimir’s granary', x: G.GATE.x, z: G.GATE.z, clear: 18 },
  { id: 'well-edge', kind: 'well', zone: 'edge', name: 'Edge well', x: -240, z: 46 },
  { id: 'well-hollows', kind: 'well', zone: 'hollows', name: 'Hollow well', x: -10, z: -230 },
  { id: 'well-jungle', kind: 'well', zone: 'jungle', name: 'Mire well', x: 30, z: 120 },
  { id: 'well-grove', kind: 'well', zone: 'grove', name: 'Grove well', x: 270, z: -40 },
  { id: 'well-heart', kind: 'well', zone: 'heart', name: 'Heart well', x: 520, z: 70 },
  { id: 'outpost', kind: 'guild', zone: 'grove', name: 'Guild outpost', x: 300, z: 40, door: [300, 52], w: 18, d: 14, h: 11 },
  { id: 'shrine-edge', kind: 'shrine', zone: 'edge', name: 'Sapling shrine', x: -300, z: -150 },
  { id: 'shrine-hollows', kind: 'shrine', zone: 'hollows', name: 'Moon-howl shrine', x: 90, z: -380 },
  { id: 'shrine-jungle', kind: 'shrine', zone: 'jungle', name: 'Mire shrine', x: -110, z: 330 },
  { id: 'shrine-grove', kind: 'shrine', zone: 'grove', name: 'Bark shrine', x: 400, z: 220 },
  { id: 'shrine-heart', kind: 'shrine', zone: 'heart', name: 'Root shrine', x: 700, z: -160 },
  { id: 'bones', kind: 'tablet', zone: 'hollows', name: 'The ribs', x: G.BONES.x + 14, z: G.BONES.z + 30, codex: 'Mana storms' },
  { id: 'tablet-souls', kind: 'tablet', zone: 'edge', name: 'A carved stone', x: -330, z: 90, codex: 'Souls' },
  { id: 'tablet-ladder', kind: 'tablet', zone: 'jungle', name: 'A drowned stele', x: 120, z: 300, codex: 'The energy ladder' },
  { id: 'tablet-kings', kind: 'tablet', zone: 'grove', name: 'A root-bound slab', x: 230, z: 160, codex: 'Kings' },
  { id: 'tablet-tree', kind: 'tablet', zone: 'heart', name: 'At the foot of the tree', x: G.TREE.x - 40, z: G.TREE.z + 10, codex: 'The City of Monks' }
];
/* a random dry point inside a zone, given a random source r(k) in [0,1) */
G.pointIn = function (zone, r) {
  const box = { edge: [-460, -180, -420, 420], hollows: [-160, 150, -560, -40], jungle: [-160, 150, 40, 560], grove: [170, 450, -520, 520], heart: [470, 740, -460, 460] }[zone];
  if (!box) return null;
  for (let k = 0; k < 40; k++) {
    const x = box[0] + (box[1] - box[0]) * r(k * 2), z = box[2] + (box[3] - box[2]) * r(k * 2 + 1);
    if (G.zoneAt(x, z) === zone && !G.water(x, z) && Math.max(Math.abs(x), Math.abs(z)) < G.EDGE - 60) return { x, z };
  }
  return null;
};
// material caches: fixed spots, a few per zone
(function () {
  const per = { edge: 6, hollows: 6, jungle: 6, grove: 6, heart: 5 }; let n = 0;
  for (const z in per) for (let i = 0; i < per[z]; i++) {
    let tries = 0, p;
    do { p = G.pointIn(z, (a) => hash2(n * 31 + tries * 7 + a, 911 + i)); tries++; } while (tries < 30 && (p == null || G.water(p.x, p.z)));
    if (p) G.WORLD_PLACES.push({ id: 'cache-' + z + '-' + i, kind: 'cache', zone: z, name: 'A cache', x: Math.round(p.x), z: Math.round(p.z) });
    n++;
  }
})();
G.place = function (id) { return G.CITY_PLACES.concat(G.WORLD_PLACES).find((p) => p.id === id) || G.outerPlace(id); };
G.allPlaces = function () { return G.CITY_PLACES.concat(G.WORLD_PLACES); };

/* ───── bodies ───── */
G.g = 9.81;
G.SPECIES_BODY = { Human: { mass: 70, height: 1.76 }, Giant: { mass: 320, height: 2.9 }, 'Elf-kin': { mass: 62, height: 1.92 }, 'Mer-folk': { mass: 82, height: 1.82 }, God: { mass: 90, height: 2.2 } };
G.bodyOf = function (species) { return G.SPECIES_BODY[species] || G.SPECIES_BODY.Human; };
/* the largest impact speed a body takes without harm, and what the rest costs */
G.SAFE_IMPACT = 9.5;   // m/s, about a 4.6 m fall
G.impactDamage = function (mass, v) { return v <= G.SAFE_IMPACT ? 0 : 0.5 * mass * (v * v - G.SAFE_IMPACT * G.SAFE_IMPACT) / 55 * (70 / Math.max(40, mass)) ** 0.3; };

/* v43: manicules are everywhere, and thicker where they come up out of the ground. 1 is ordinary air; beside a well nearly twice that */
G.air = function (x, z) { let k = 0; for (const p of G.WORLD_PLACES) if (p.kind === 'well') { const d = Math.hypot(p.x - x, p.z - z); if (d < 45) k = Math.max(k, Math.exp(-(d / 13) * (d / 13))); } return 1 + 0.8 * k; };
globalThis.ELY_GEO = G;
export default G;
