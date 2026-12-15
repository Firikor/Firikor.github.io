/* Elysium's ground: where everything is. Pure maths, no drawing, so the server can use it too.
   Units are metres. +x runs east (towards the Heart), +z runs south, y is up. Water lies at y = 0. */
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
G.PEAK = { x: -480, z: -96, top: 128 };                // Azarius's mountain, the pagoda on top
G.RAMP = { x0: -362, x1: -270, z: 0, w: 7 };           // the great stair down to the forest
G.TREE = { x: 640, z: 0, r: 26, h: 150 };              // the world-tree at the Heart: the landmark you see from everywhere
G.RIVER = function (x) { return 205 + 55 * Math.sin(x / 95) + 18 * Math.sin(x / 31); };
G.BONES = { x: -30, z: -300 };                          // the ribs of something vast, half sunk in the Hollows

G.ZONES = ['city', 'edge', 'hollows', 'jungle', 'grove', 'heart'];
function cityDist(x, z) { return Math.hypot(x - G.CITY.x, z - G.CITY.z); }
G.zoneAt = function (x, z) {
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
G.height = function (x, z) {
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
  if (Math.abs(x - G.PEAK.x) < 4 && z < -22 && z > G.PEAK.z + 12) {
    const t = sst(-22, G.PEAK.z + 12, z);
    h = Math.max(h, G.CITY.top + (G.PEAK.top - G.CITY.top) * t);
  }
  // the great stair down to the forest
  if (Math.abs(z - G.RAMP.z) < G.RAMP.w && x > G.RAMP.x0 - 6 && x < G.RAMP.x1) {
    const ground = zoneHeight('edge', G.RAMP.x1, G.RAMP.z) * 0 + 4, t = sst(G.RAMP.x0 - 6, G.RAMP.x1, x);
    const stair = lerp(G.CITY.top, ground, t), k = 1 - sst(G.RAMP.w - 2, G.RAMP.w, Math.abs(z - G.RAMP.z));
    h = lerp(h, Math.floor(stair * 2) / 2, k);
  }
  // the world-tree's mound
  // mountains at the world's edge
  h += Math.pow(sst(G.EDGE - 80, G.EDGE + 60, e), 2) * 140 * (0.7 + 0.3 * fbm(x * 0.01, z * 0.01, 3));
  return h;
};
G.normal = function (x, z) {
  const e = 0.75, hx = G.height(x + e, z) - G.height(x - e, z), hz = G.height(x, z + e) - G.height(x, z - e);
  const n = [-hx, 2 * e, -hz], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l];
};
G.water = function (x, z) { return G.height(x, z) < 0; };

/* ───── places ───── */
const C = G.CITY;
G.CITY_PLACES = [
  { id: 'arrival', name: 'Where you fell', x: C.x + 70, z: C.z + 18 },
  { id: 'well', name: 'The City well', x: C.x + 25, z: C.z + 2, kind: 'well' },
  { id: 'guild', name: 'Adventurers’ Guild', x: C.x + 48, z: C.z - 48, door: [C.x + 48, C.z - 33], w: 30, d: 22, h: 16, kind: 'guild' },
  { id: 'dojo', name: 'Sparring Hall', x: C.x + 50, z: C.z + 58, door: [C.x + 50, C.z + 44], w: 28, d: 20, h: 13, kind: 'dojo' },
  { id: 'library', name: 'The Library', x: C.x - 45, z: C.z - 40, door: [C.x - 45, C.z - 27], w: 24, d: 18, h: 18, kind: 'library' },
  { id: 'smithy', name: 'Smithy', x: C.x - 84, z: C.z - 10, door: [C.x - 72, C.z - 10], w: 16, d: 13, h: 9, kind: 'smithy' },
  { id: 'tailor', name: 'Tailor', x: C.x - 46, z: C.z + 50, door: [C.x - 46, C.z + 39], w: 16, d: 14, h: 10, kind: 'tailor' },
  { id: 'training', name: 'Training ground', x: C.x - 4, z: C.z + 72, kind: 'training' },
  { id: 'stones', name: 'Lifting stones', x: C.x + 82, z: C.z + 60, kind: 'stones' },
  { id: 'gate', name: 'The great stair', x: G.RAMP.x0 + 4, z: G.RAMP.z, kind: 'gate' },
  { id: 'pagoda', name: 'Azarius’s Pagoda', x: G.PEAK.x, z: G.PEAK.z, kind: 'pagoda' }
];
G.STONES = [50, 200, 1000, 5000, 25000].map((kg, i) => ({ id: 'stone' + i, kg, x: C.x + 70 + i * 7, z: C.z + 66 - (i % 2) * 3, r: 0.32 * Math.cbrt(kg / 2600) * 1.6 + 0.2 }));
G.DUMMIES = [0, 1, 2, 3].map((i) => ({ id: 'dummy' + i, x: C.x - 18 + i * 10, z: C.z + 84 }));
/* out in the forest: wells (where you wake after falling), shrines (one spirit each), tablets (lore), caches (materials), the guild outpost */
G.WORLD_PLACES = [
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
G.place = function (id) { return G.CITY_PLACES.concat(G.WORLD_PLACES).find((p) => p.id === id) || null; };
G.allPlaces = function () { return G.CITY_PLACES.concat(G.WORLD_PLACES); };

/* ───── bodies ───── */
G.g = 9.81;
G.SPECIES_BODY = { Human: { mass: 70, height: 1.76 }, Giant: { mass: 320, height: 2.9 }, 'Elf-kin': { mass: 62, height: 1.92 }, 'Mer-folk': { mass: 82, height: 1.82 }, God: { mass: 90, height: 2.2 } };
G.bodyOf = function (species) { return G.SPECIES_BODY[species] || G.SPECIES_BODY.Human; };
/* the largest impact speed a body takes without harm, and what the rest costs */
G.SAFE_IMPACT = 9.5;   // m/s, about a 4.6 m fall
G.impactDamage = function (mass, v) { return v <= G.SAFE_IMPACT ? 0 : 0.5 * mass * (v * v - G.SAFE_IMPACT * G.SAFE_IMPACT) / 55 * (70 / Math.max(40, mass)) ** 0.3; };

globalThis.ELY_GEO = G;
export default G;
