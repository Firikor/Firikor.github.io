/* The wide world, drawn (v33). Only what is near you exists. The ground is a quadtree of tiles: fine ones round your feet, each ring further out twice as coarse, so 6 km of view costs about as many
   triangles as the valley alone. Trees, towns and old things are put up as you come near and taken down behind you. All of it is made a few milliseconds at a time, between frames,
   out of G (atlas.js); nothing is downloaded, and two people standing in the same place have made the same place. */
import * as THREE from 'three';
import { Pile, SIGHTS, town, bridge } from './lands-build.js';

export function createLands(o) {
  const { scene, G, HQ, player, emit, terrainMat, VCOL, addCollider, removeCollider, TREES, PROPS, INTER, npc, dropNpc, king, light, wind } = o;
  const N = HQ ? 40 : 26, T0 = 212.5, X0 = -G.REACH, VIEW = HQ ? 2700 : 1250, NEAR = HQ ? 440 : 215, FARV = HQ ? 1250 : 520, SITE = HQ ? 1150 : 560, NG = N + 3, NV = N + 1, B = G.BIOMES;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), hash = G.hash2, _c = new THREE.Color(), _d = new THREE.Color();

  /* ───── the ground ───── */
  const index = (() => { const I = [], v = (a, b) => b * NV + a; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) I.push(v(a, b), v(a, b + 1), v(a + 1, b), v(a, b + 1), v(a + 1, b + 1), v(a + 1, b)); const base = NV * NV, edge = [(k) => v(k, 0), (k) => v(k, N), (k) => v(0, k), (k) => v(N, k)]; edge.forEach((f, e) => { for (let k = 0; k < N; k++) { const a = f(k), b = f(k + 1), c = base + e * NV + k, d = c + 1; if (e === 0 || e === 3) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); } }); return new THREE.BufferAttribute(new Uint16Array(I), 1); })(); // the last four strips hang down like a skirt and hide the seams
  const cols = {}, ROCK = {}; for (const k in B) { cols[k] = [new THREE.Color(B[k].col), new THREE.Color(B[k].path)]; ROCK[k] = new THREE.Color({ snow: '#6f7884', dunes: '#b98c52', glass: '#a79fb0', ash: '#241d20', crag: '#565049', wilds: '#4a5040', marsh: '#3e4032' }[k] || '#5d584c'); }
  const SNOW = new THREE.Color('#e6edf4'), SAND = new THREE.Color('#a8946c'), DEEP = new THREE.Color('#1f3436'), LAVA = new THREE.Color('#e0561c');
  const grids = new Map(), gridK = (i, j) => i * 1024 + j; // heights of the finest tiles, for feet
  function* tile(t) {
    const size = T0 * (1 << t.L), s = size / N, ox = X0 + t.i * size, oz = X0 + t.j * size, H = new Float32Array(NG * NG);
    for (let b = 0; b < NG; b++) { for (let a = 0; a < NG; a++) H[b * NG + a] = G.bed(ox + (a - 1) * s, oz + (b - 1) * s); if (b % 5 === 4) yield; }
    if (t.L === 0 && !grids.has(gridK(t.i, t.j))) { const g = new Float32Array(NV * NV); for (let b = 0; b < NV; b++) for (let a = 0; a < NV; a++) g[b * NV + a] = H[(b + 1) * NG + a + 1]; keepGrid(t.i, t.j, g); }
    const cnt = NV * NV + NV * 4, P = new Float32Array(cnt * 3), Q = new Float32Array(cnt * 3), K = new Float32Array(cnt * 3);
    for (let b = 0; b < NV; b++) {
      for (let a = 0; a < NV; a++) {
        const n = b * NV + a, k = (b + 1) * NG + a + 1, y = H[k], x = ox + a * s, z = oz + b * s, nx = (H[k - 1] - H[k + 1]) / (2 * s), nz = (H[k - NG] - H[k + NG]) / (2 * s), l = 1 / Math.sqrt(nx * nx + 1 + nz * nz); P[n * 3] = a * s; P[n * 3 + 1] = y; P[n * 3 + 2] = b * s; Q[n * 3] = nx * l; Q[n * 3 + 1] = l; Q[n * 3 + 2] = nz * l;
        const m = G.mixAt(x, z), za = m.a.biome, zb = m.b.biome, kk = m.k; _c.copy(cols[za][0]); if (kk < 1) _c.lerp(cols[zb][0], (1 - kk)); const patch = G.fbm(x * 0.006, z * 0.006, 2) - 0.5, v = G.vnoise(x * 0.045, z * 0.045) - 0.5; _c.offsetHSL(patch * 0.05, patch * 0.1, 0).multiplyScalar(1 + patch * 0.55 + v * 0.28);
        const slope = 1 - l; if (za === 'snow' ? slope > 0.24 : slope > 0.16) _c.lerp(ROCK[za], clamp((slope - (za === 'snow' ? 0.24 : 0.16)) * 4.5, 0, 0.92)); if ((za === 'crag' || za === 'pine') && y > 130) _c.lerp(SNOW, clamp((y - 130 - v * 40) / 60, 0, 1) * clamp(1.3 - slope * 4, 0, 1));
        if (za === 'ash' && y > 250 && Math.hypot(x - m.a.x, z - m.a.z) < 110) _c.lerp(LAVA, 0.85); if (y < 3 && za !== 'marsh') _c.lerp(SAND, clamp((3 - y) / 2.4, 0, 0.8)); if (y < 0.4) _c.lerp(DEEP, clamp((0.4 - y) / 2, 0, 0.9));
        const pd = G.outerPathDist(x, z); if (pd < 5.5 && y > 0.3) _c.lerp(cols[za][1], clamp((5.5 - pd) / 2.6, 0, 0.92)); K[n * 3] = _c.r; K[n * 3 + 1] = _c.g; K[n * 3 + 2] = _c.b;
      }
      if (b % 6 === 5) yield;
    }
    const drop = 3 + s * 1.6; for (let e = 0; e < 4; e++) for (let k = 0; k < NV; k++) { const f = e === 0 ? k : e === 1 ? N * NV + k : e === 2 ? k * NV : k * NV + N, n = NV * NV + e * NV + k; for (let q = 0; q < 3; q++) { P[n * 3 + q] = P[f * 3 + q]; Q[n * 3 + q] = Q[f * 3 + q]; K[n * 3 + q] = K[f * 3 + q]; } P[n * 3 + 1] -= drop; }
    const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, terrainMat); mesh.position.set(ox, 0, oz); mesh.receiveShadow = t.L === 0; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); scene.add(mesh); t.mesh = mesh; t.ready = true;
  }
  function keepGrid(i, j, g) { if (grids.size > 220) { let n = 60; for (const k of grids.keys()) { grids.delete(k); if (!--n) break; } } grids.set(gridK(i, j), g); }
  function grid(i, j) { let g = grids.get(gridK(i, j)); if (g) return g; g = new Float32Array(NV * NV); const s = T0 / N, ox = X0 + i * T0, oz = X0 + j * T0; for (let b = 0; b < NV; b++) for (let a = 0; a < NV; a++) g[b * NV + a] = G.bed(ox + a * s, oz + b * s); keepGrid(i, j, g); return g; }
  const inside = (x, z) => Math.abs(x) < G.HOME && Math.abs(z) < G.HOME;
  function bedAt(x, z) { // the drawn triangle under your feet
    const i = Math.floor((x - X0) / T0), j = Math.floor((z - X0) / T0), s = T0 / N, g = grid(i, j), fi = (x - X0 - i * T0) / s, fj = (z - X0 - j * T0) / s, a = Math.min(N - 1, Math.max(0, Math.floor(fi))), b = Math.min(N - 1, Math.max(0, Math.floor(fj))), u = fi - a, v = fj - b, k = b * NV + a, hb = g[k + NV], hd = g[k + 1]; if (u + v <= 1) return g[k] + u * (hd - g[k]) + v * (hb - g[k]); const hc = g[k + NV + 1]; return hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
  }
  function groundAt(x, z) { const h = bedAt(x, z), d = G.deckAt(x, z); if (d == null || d < h) return h; return player.pos.y > d - 1.7 || Math.hypot(x - player.pos.x, z - player.pos.z) > 4 ? d : h; }

  /* ───── which tiles ───── */
  const tiles = new Map(), queue = []; let job = null, wantT = 0, stamp = 0;
  const tk = (L, i, j) => L * 1e6 + i * 1000 + j;
  function tileAt(L, i, j) { const k = tk(L, i, j); let t = tiles.get(k); if (!t) { const s = T0 * (1 << L); t = { L, i, j, x: X0 + (i + 0.5) * s, z: X0 + (j + 0.5) * s, s, ready: false, mesh: null, used: 0 }; tiles.set(k, t); } return t; }
  const away = (t, x, z) => Math.hypot(Math.max(0, Math.abs(x - t.x) - t.s / 2), Math.max(0, Math.abs(z - t.z) - t.s / 2));
  function ask(t, x, z) { if (t.ready || t.asked) return; t.asked = true; t.pri = away(t, x, z) + t.L * 60; queue.push({ pri: t.pri, run: () => tile(t), t }); }
  function visit(t, x, z, dd, show) { // draws this square, in pieces if it is near and the pieces are ready
    if (t.L === 3 && t.i === 9 && t.j === 9) return true; // the valley has its own ground
    const d = away(t, x, z); if (d > dd) return true; t.used = stamp; let split = t.L > 0 && d < t.s * (HQ ? 0.9 : 0.62), all = true;
    if (split) { const ch = []; for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) ch.push(tileAt(t.L - 1, t.i * 2 + a, t.j * 2 + b)); for (const c of ch) { c.used = stamp; if (!c.ready && away(c, x, z) <= dd) { ask(c, x, z); all = false; } } if (all) { for (const c of ch) visit(c, x, z, dd, show); return true; } }
    if (t.ready) show.add(t); else ask(t, x, z); return t.ready;
  }
  let shown = new Set();
  function choose(x, z, dd) {
    stamp++; const show = new Set(), S3 = 1700; for (let j = Math.max(0, Math.floor((z - dd - X0) / S3)); j <= Math.min(18, Math.floor((z + dd - X0) / S3)); j++) for (let i = Math.max(0, Math.floor((x - dd - X0) / S3)); i <= Math.min(18, Math.floor((x + dd - X0) / S3)); i++) visit(tileAt(3, i, j), x, z, dd, show);
    for (const t of shown) if (!show.has(t) && t.mesh) t.mesh.visible = false; for (const t of show) t.mesh.visible = true; shown = show;
    if (tiles.size > 260) for (const [k, t] of tiles) if (stamp - t.used > 40 && !(t.asked && !t.ready)) { if (t.mesh) { scene.remove(t.mesh); t.mesh.geometry.dispose(); } tiles.delete(k); }
  }

  /* ───── what grows ───── low shapes: there are thousands. [geometry, height for felling, trunk radius] */
  const sh = { trunk: flat(new THREE.CylinderGeometry(0.55, 1, 1, 5, 1, true)), cone: flat(new THREE.ConeGeometry(1, 1, 7, 1, true)), leafy: flat(new THREE.IcosahedronGeometry(1, 0)), blade: flat(new THREE.ConeGeometry(1, 1, 3, 1, true)), rock: flat(new THREE.DodecahedronGeometry(1, 0)), oct: flat(new THREE.OctahedronGeometry(1, 0)) };
  function flat(g) { return g.index ? g.toNonIndexed() : g; }
  const geo = (f) => { const p = new Pile(); f(p); return p.geo(); }, S = Math.sin, C = Math.cos;
  const palm = (p) => { p.add(sh.trunk, '#7a6248', 0.25, 2.2, 0, 0.26, 4.6, 0.26, 0, 0, -0.12).add(sh.trunk, '#836a4e', 0.95, 6, 0, 0.18, 3.9, 0.18, 0, 0, -0.24); for (let i = 0; i < 7; i++) { const a = i * 0.9; p.add(sh.leafy, i % 2 ? '#5f9a3c' : '#4f8636', 1.4 + S(a) * 1.7, 7.6 - (i % 3) * 0.16, C(a) * 1.7, 0.36, 0.09, 2, a, 0.36); } };
  const KIND = {
    pine: { g: geo((p) => p.add(sh.trunk, '#4a3728', 0, 1.6, 0, 0.32, 3.4, 0.32).add(sh.cone, '#2c4a34', 0, 3.6, 0, 2.3, 4, 2.3).add(sh.cone, '#345a3c', 0, 5.8, 0, 1.75, 3.6, 1.75, 0.4).add(sh.cone, '#3f6a45', 0, 8, 0, 1.15, 3.2, 1.15, 0.8)), col: 0.45, tree: [0.3, 9.4], s: [0.8, 1.75] },
    snowpine: { g: geo((p) => p.add(sh.trunk, '#3f332c', 0, 1.4, 0, 0.3, 3, 0.3).add(sh.cone, '#2f4a42', 0, 3.3, 0, 2.1, 3.6, 2.1).add(sh.cone, '#e9f0f6', 0, 3.95, 0, 1.72, 2.6, 1.72, 0.3).add(sh.cone, '#35544a', 0, 5.6, 0, 1.5, 3, 1.5, 0.6).add(sh.cone, '#f2f6fa', 0, 6.25, 0, 1.2, 2.4, 1.2, 0.9).add(sh.cone, '#ffffff', 0, 7.7, 0, 0.75, 2.2, 0.75)), col: 0.45, tree: [0.28, 8.6], s: [0.7, 1.7] },
    broad: { g: geo((p) => p.add(sh.trunk, '#5a4634', 0, 2.2, 0, 0.42, 4.6, 0.42).add(sh.leafy, '#5f8a3c', 0, 6, 0, 2.7, 2.3, 2.7).add(sh.leafy, '#6f9a44', 1.5, 7.1, 0.7, 1.9, 1.6, 1.9, 1).add(sh.leafy, '#54803a', -1.4, 6.7, -0.8, 1.9, 1.6, 1.9, 2)), col: 0.55, tree: [0.36, 8.4], s: [0.8, 1.7] },
    poplar: { g: geo((p) => p.add(sh.trunk, '#6a5a44', 0, 1.5, 0, 0.26, 3, 0.26).add(sh.leafy, '#9a9a48', 0, 5.4, 0, 1.15, 3.9, 1.15).add(sh.leafy, '#b0a850', 0.2, 7.2, 0.1, 0.8, 2.6, 0.8, 1)), col: 0.4, tree: [0.24, 9.6], s: [0.8, 1.5] },
    willow: { g: geo((p) => { p.add(sh.trunk, '#4b4032', 0, 2, 0, 0.55, 4.2, 0.55).add(sh.leafy, '#6a7a42', 0, 5.2, 0, 3, 1.7, 3); for (let i = 0; i < 8; i++) p.add(sh.cone, i % 2 ? '#76864a' : '#60703c', S(i * 0.785) * 2.5, 3.4, C(i * 0.785) * 2.5, 0.8, 3.6, 0.8, i, Math.PI); }), col: 0.65, tree: [0.45, 6.6], s: [0.8, 1.6] },
    dead: { g: geo((p) => p.add(sh.trunk, '#5c5148', 0, 2.4, 0, 0.3, 5, 0.3, 0, 0.06).add(sh.trunk, '#665a50', 0.9, 4.2, 0, 0.12, 2.6, 0.12, 0, 0, -0.95).add(sh.trunk, '#5c5148', -0.8, 3.5, 0.3, 0.11, 2.2, 0.11, 0, 0.2, 1).add(sh.trunk, '#665a50', 0.1, 4.9, -0.7, 0.09, 1.9, 0.09, 0, -0.9)), col: 0.32, tree: [0.24, 5.4], s: [0.7, 1.7] },
    burnt: { g: geo((p) => p.add(sh.trunk, '#231d1e', 0, 2.6, 0, 0.36, 5.4, 0.36, 0, 0.05).add(sh.trunk, '#2c2425', 0.8, 4, 0, 0.13, 2.2, 0.13, 0, 0, -0.9).add(sh.trunk, '#7a2f1a', 0, 0.3, 0, 0.38, 0.7, 0.38)), col: 0.36, tree: [0.28, 5.4], s: [0.7, 1.8] },
    palm: { g: geo(palm), col: 0.3, tree: [0.22, 7.6], s: [0.8, 1.5] },
    kapok: { g: geo((p) => { p.add(sh.trunk, '#6a5a44', 0, 9, 0, 1.3, 19, 1.3); for (let i = 0; i < 5; i++) p.add(sh.blade, '#5d4e3a', S(i * 1.257) * 1.5, 1.6, C(i * 1.257) * 1.5, 0.9, 4, 1.5, i * 1.257); p.add(sh.leafy, '#3f7a42', 0, 20, 0, 7.4, 3, 7.4).add(sh.leafy, '#4c8a46', 4.6, 22, 2, 4.4, 2.2, 4.4, 1).add(sh.leafy, '#377040', -4.4, 21.4, -2.6, 4.8, 2.2, 4.8, 2); }), col: 1.7, tree: [1.2, 23], s: [0.7, 1.5] },
    jungle: { g: geo((p) => p.add(sh.trunk, '#5a4a38', 0, 3.6, 0, 0.42, 7.4, 0.42).add(sh.leafy, '#2f7a42', 0, 8.6, 0, 3.4, 1.7, 3.4).add(sh.leafy, '#3c8a48', 1.8, 10, 0.4, 2.2, 1.4, 2.2, 1).add(sh.leafy, '#276a3a', -1.7, 7.4, 0.8, 2, 1.3, 2, 2).add(sh.blade, '#4a7a3a', 1.5, 5.6, 1.5, 0.1, 4.6, 0.1, 0, Math.PI)), col: 0.55, tree: [0.36, 10.5], s: [0.7, 1.7] },
    bush: { g: geo((p) => p.add(sh.leafy, '#5a7d38', 0, 0.55, 0, 1, 0.75, 1).add(sh.leafy, '#6c8c42', 0.6, 0.5, 0.4, 0.65, 0.55, 0.65, 1)), s: [0.7, 1.9] },
    scrub: { g: geo((p) => { for (let i = 0; i < 6; i++) p.add(sh.blade, i % 2 ? '#9a8a4a' : '#7e7a40', S(i) * 0.3, 0.5, C(i) * 0.3, 0.06, 1.2, 0.06, 0, C(i) * 0.6, -S(i) * 0.6); }), s: [0.7, 1.6] },
    fern: { g: geo((p) => { for (let i = 0; i < 7; i++) p.add(sh.leafy, i % 2 ? '#3f8a44' : '#2f7438', S(i * 0.9) * 0.8, 0.6, C(i * 0.9) * 0.8, 0.2, 0.05, 1, i * 0.9, 0.35); }), s: [0.8, 2.3], gets: 'fern' },
    reed: { g: geo((p) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i) * 0.24, h = 1.5 + (i % 3) * 0.5; p.add(sh.blade, i % 2 ? '#8a8a4c' : '#707a40', S(a) * d, h / 2, C(a) * d, 0.05, h, 0.05, 0, C(a) * 0.12, -S(a) * 0.12); if (i % 3 === 0) p.add(sh.leafy, '#6a4a30', S(a) * d * 1.2, h, C(a) * d * 1.2, 0.07, 0.24, 0.07); } }), s: [0.8, 1.7] },
    cactus: { g: geo((p) => p.add(sh.trunk, '#5f8a52', 0, 1.7, 0, 0.42, 3.6, 0.42).add(sh.leafy, '#6c9a5c', 0, 3.4, 0, 0.3, 0.4, 0.3).add(sh.trunk, '#5f8a52', 0.75, 1.7, 0, 0.2, 1, 0.2, 0, 0, -1.4).add(sh.trunk, '#6c9a5c', 1.15, 2.4, 0, 0.2, 1.4, 0.2).add(sh.trunk, '#6c9a5c', -0.7, 2.3, 0, 0.18, 1.3, 0.18).add(sh.leafy, '#ff8fa8', 0.1, 3.8, 0, 0.14, 0.14, 0.14)), col: 0.4, s: [0.7, 1.5] },
    rock: { g: geo((p) => p.add(sh.rock, '#ffffff', 0, 0.15, 0, 1, 0.8, 0.9)), col: 0.85, s: [0.5, 2.8], gets: 'rock', tint: ROCK },
    salt: { g: geo((p) => p.add('box', '#f6f2f4', 0, 0.5, 0, 1.3, 1.3, 1.3, 0.4, 0.2, 0.12).add('box', '#e6dfe8', 0.9, 0.3, 0.5, 0.8, 0.8, 0.8, 1.2, 0.3)), col: 0.8, s: [0.5, 1.9], gets: 'rock' },
    crystal: { g: geo((p) => p.add(sh.oct, '#a9d8ee', 0, 1.2, 0, 0.5, 1.9, 0.5).add(sh.oct, '#c4b4f0', 0.6, 0.7, 0.2, 0.32, 1.1, 0.32, 0, 0.2, -0.4).add(sh.oct, '#b8f0e0', -0.4, 0.6, 0.4, 0.28, 0.9, 0.28, 0, 0.3, 0.4)), col: 0.6, s: [0.6, 2.1], glow: 1 }
  };
  const BY = { // how many of each stand in one square of 212 m
    downs: { broad: 26, poplar: 5, bush: 34, rock: 8 }, steppe: { poplar: 9, scrub: 70, rock: 5, bush: 8 }, pine: { pine: 185, dead: 6, rock: 12, bush: 14, fern: 34 }, crag: { rock: 62, pine: 20, dead: 6, scrub: 16 }, snow: { snowpine: 58, rock: 20, dead: 5 }, marsh: { willow: 17, reed: 150, dead: 14, bush: 12 }, dunes: { cactus: 9, scrub: 22, rock: 7, palm: 5 }, wilds: { jungle: 112, kapok: 9, palm: 18, fern: 120, bush: 24 }, glass: { salt: 24, crystal: 10 }, ash: { burnt: 30, rock: 34 }
  };
  const CLUMP = { broad: 0.5, pine: 0.34, snowpine: 0.46, bush: 0.42, palm: 0.42, reed: 0.44, jungle: 0.22, poplar: 0.5, willow: 0.35 }, IDS = Object.keys(KIND), lod = HQ ? 1 : 0.55;
  const GLOWM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1, emissive: '#5a7a9a', emissiveIntensity: 0.35, flatShading: true }), LAMPM = new THREE.MeshBasicMaterial({ vertexColors: true }), SHINE = new THREE.MeshBasicMaterial({ vertexColors: true });
  const D = new THREE.Object3D(), farGeo = {}; for (const k of ['pine', 'snowpine', 'broad', 'poplar', 'willow', 'palm', 'kapok', 'jungle', 'dead', 'burnt']) farGeo[k] = KIND[k].g;
  /* the plants of one square, always the same: [kind, x, z, size, turn, tint] */
  function plants(i, j, far) {
    const ox = X0 + i * T0, oz = X0 + j * T0, cx = ox + T0 / 2, cz = oz + T0 / 2, out = []; if (inside(cx, cz)) return out; const near = G.placesNear(cx, cz, T0 * 0.71 + 90), seen = {}; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) seen[G.zoneAt(ox + a * T0, oz + b * T0)] = 1;
    for (const zn in seen) { const L = BY[zn]; if (!L) continue; for (const kind in L) { if (far && !farGeo[kind]) continue; const n = Math.round(L[kind] * (KIND[kind].col ? (HQ ? 1 : 0.7) : lod) * (far ? 0.5 : 1)), sd = IDS.indexOf(kind) * 977 + i * 131 + j * 7919, cl = CLUMP[kind];
      for (let q = 0; q < n; q++) { const x = ox + hash(sd + q * 3, 11) * T0, z = oz + hash(sd + q * 3 + 1, 23) * T0; if (cl && G.vnoise(x * 0.013 + IDS.indexOf(kind) * 7, z * 0.013) < cl * 0.9 && hash(q, sd) > 0.12) continue; if (G.zoneAt(x, z) !== zn) continue; if (G.outerPathDist(x, z) < 5 + (KIND[kind].col || 0) * 2) continue; if (near.some((p) => Math.hypot(p.x - x, p.z - z) < p.clear)) continue; const y = far ? G.bed(x, z) : bedAt(x, z); if (y < (kind === 'reed' ? -0.4 : 0.6) || kind === 'reed' && y > 3) continue; if (kind === 'palm' && zn === 'dunes' && y > 14) continue; if (y > 230 && /pine/.test(kind)) continue;
        const sx = far ? 0 : Math.abs(bedAt(x + 2, z) - bedAt(x - 2, z)) + Math.abs(bedAt(x, z + 2) - bedAt(x, z - 2)); if (sx > (kind === 'rock' ? 9 : 4.6)) continue; const K = KIND[kind], r = hash(sd + q, 57); out.push([kind, x, y, z, K.s[0] + (K.s[1] - K.s[0]) * r * r, hash(q, sd + 3) * 6.283, zn]); } } }
    return out;
  }
  const cells = new Map();
  function* cell(c) {
    const L = plants(c.i, c.j, c.far); yield; const by = {}; for (const p of L) (by[p[0]] = by[p[0]] || []).push(p); c.objs = []; c.cols = []; c.trees = []; c.props = [];
    for (const kind in by) { const K = KIND[kind], list = by[kind], im = new THREE.InstancedMesh(K.g, K.glow ? GLOWM : VCOL, list.length); list.forEach(([, x, y, z, s, a, zn], n) => { D.position.set(x, y - 0.15 * s, z); D.rotation.set((hash(n, c.i) - 0.5) * 0.1, a, (hash(n, c.j) - 0.5) * 0.1); D.scale.setScalar(s); D.updateMatrix(); im.setMatrixAt(n, D.matrix); if (K.tint) im.setColorAt(n, _d.copy(K.tint[zn] || K.tint.downs).offsetHSL(0, 0, (hash(n, 4) - 0.5) * 0.08)); if (c.far) return;
        const mx = D.matrix.clone(); mx._im = [[im, n]]; let col = null; if (K.col) { col = { x, z, r: K.col * s, top: y + 6 * s }; addCollider(col); c.cols.push(col); } if (K.tree) { const t = { x, z, r: K.tree[0] * s, h: K.tree[1] * s, col, mx, ims: null, wide: 1 }; TREES.push(t); c.trees.push(t); } if (K.gets) { const t = { k: K.gets, x, y, z, s, r: (K.col || 0.3) * s, col, mx }; PROPS.push(t); c.props.push(t); } });
      im.castShadow = HQ && !c.far && !!K.col; im.receiveShadow = !c.far; im.computeBoundingSphere(); im.visible = false; scene.add(im); c.objs.push(im); }
    if (!c.far) { const rd = G.roadsIn(X0 + c.i * T0, X0 + c.j * T0, X0 + (c.i + 1) * T0, X0 + (c.j + 1) * T0); if (rd.some(([R, i]) => R.wet[i] || R.wet[i + 1])) { const A = new Pile(), W = new Pile(); bridge(A, W, rd, (x, z) => G.bed(x, z)); put(c, A, W); } }
    c.ready = true; for (const m of c.objs) m.visible = true; if (c.old) { const q = c.old; c.old = null; drop(q); } if (!c.far && o.regrown) o.regrown(c.trees);
  }
  function put(c, A, W, shine) { const add = (P, m, sh2) => { if (P.empty) return; const x = P.P[0], y = P.P[1], z = P.P[2], g = P.geo(x, y, z), q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = sh2; q.receiveShadow = sh2; q.updateMatrix(); q.matrixAutoUpdate = false; scene.add(q); c.objs.push(q); c.own = (c.own || []).concat([g]); return q; }; add(A, VCOL, HQ); add(W, shine ? SHINE : LAMPM, false); }
  function drop(c) { for (const m of c.objs || []) { scene.remove(m); if (m.isInstancedMesh) m.dispose(); } (c.own || []).forEach((g) => g.dispose()); (c.cols || []).forEach(removeCollider); for (const [A, L] of [[TREES, c.trees], [PROPS, c.props]]) if (L && L.length) { const S2 = new Set(L); let w = 0; for (let r = 0; r < A.length; r++) if (!S2.has(A[r])) A[w++] = A[r]; A.length = w; } c.objs = c.cols = c.trees = c.props = c.own = []; c.gone = true; }
  function grow(x, z) { // near squares have everything; further ones only their trees
    const R = Math.ceil(FARV / T0), ci = Math.floor((x - X0) / T0), cj = Math.floor((z - X0) / T0), want = new Set();
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { if (i < 0 || j < 0 || i > 151 || j > 151) continue; const cx = X0 + (i + 0.5) * T0, cz = X0 + (j + 0.5) * T0, d = Math.hypot(Math.max(0, Math.abs(cx - x) - T0 / 2), Math.max(0, Math.abs(cz - z) - T0 / 2)); if (d > FARV || inside(cx, cz)) continue; const k = gridK(i, j), was = cells.get(k), far = d > (was && !was.far ? NEAR + 60 : NEAR); want.add(k); if (was && was.far === far) continue; const c = { i, j, far, old: was || null }; if (was && was.old) { drop(was.old); was.old = null; } if (was && !was.ready) { was.dead = true; c.old = null; } cells.set(k, c); queue.push({ pri: d + (far ? 500 : 20), run: () => cell(c), c }); }
    for (const [k, c] of cells) if (!want.has(k)) { cells.delete(k); c.dead = true; if (c.old) drop(c.old); if (c.ready) drop(c); }
  }

  /* ───── what stands ───── towns, wells and old things */
  const sites = new Map(), told = new Set();
  const local = (p, rot, s) => (c) => { const lx = c.lx * s, lz = c.lz * s, cs = Math.cos(rot), sn = Math.sin(rot), q = { x: p.x + lx * cs + lz * sn, z: p.z - lx * sn + lz * cs, top: 1e9 }; if (c.w) Object.assign(q, { w: c.w * s, d: c.d * s, rot: -rot, wall: true }); else q.r = c.r * s; return q; };
  function* raise(st) {
    const p = st.p, A = new Pile(), W = new Pile(), y = G.bed(p.x, p.z), n0 = Math.round(p.x * 7 + p.z * 13), r = (n) => hash(n0, Math.round(n * 97)); st.objs = []; st.cols = []; const solid = (c) => { addCollider(c); st.cols.push(c); };
    if (p.kind === 'town') { for (const q of town(A, W, p, G, (x, z) => bedAt(x, z), r, solid)) if (q) st.spots = (st.spots || []).concat([q]); yield; put(st, A, W); }
    else if (p.kind === 'well') { A.at(p.x, y, p.z); W.at(p.x, y, p.z); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; A.add('box', i % 2 ? '#6d6874' : '#7a7480', S(a) * 1.9, 0.45, C(a) * 1.9, 1.25, 1, 0.6, a); } for (const s of [-1, 1]) A.add('box', '#5a4632', s * 1.7, 1.8, 0, 0.18, 2.8, 0.18); A.add('gable', '#7a5038', 0, 3.1, 0, 2.6, 0.9, 4.2, Math.PI / 2).add('cyl', '#5a4632', 0, 2.6, 0, 0.12, 3.6, 0.12, 0, 0, Math.PI / 2); W.add('cyl', '#3fae98', 0, 0.72, 0, 1.68, 0.12, 1.68); put(st, A, W, 1); solid({ x: p.x, z: p.z, r: 2.3, top: y + 1 }); }
    else if (p.kind === 'cache') { A.at(p.x, y, p.z); W.at(p.x, y, p.z); A.add('rock', '#5c5a62', 0, 0.15, 0, 0.8, 0.6, 0.8); for (let i = 0; i < 5; i++) W.add('oct', '#5fae8a', C(i * 1.3) * 0.5, 0.5 + (i % 3) * 0.2, S(i * 1.3) * 0.5, 0.2, 0.62, 0.2, 0, 0, (i - 2) * 0.25); put(st, A, W, 1); }
    else { const f = SIGHTS[p.sight], rot = p.sight === 'lair' || p.sight === 'colossus' ? Math.atan2((G.landById(p.land).town || p).x - p.x, (G.landById(p.land).town || p).z - p.z) : r(77) * 6.283, base = p.sight === 'wreck' || p.sight === 'bones' || p.sight === 'arch' || p.sight === 'spire' ? Math.min(y, G.bed(p.x + 7, p.z), G.bed(p.x - 7, p.z), G.bed(p.x, p.z + 7), G.bed(p.x, p.z - 7)) : y; A.at(p.x, base, p.z, rot); W.at(p.x, base, p.z, rot); const at = local(p, rot, 1); if (f) f(A, W, p, r, (c) => solid(at(c))); put(st, A, W, /spire|circle/.test(p.sight));
      if (p.sight === 'mill') { const V = new Pile(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; V.add('box', '#5a4632', S(a) * 4, C(a) * 4, 0, 0.2, 8, 0.2, 0, 0, -a).add('box', '#e9dfc6', S(a) * 4.6 + C(a) * 0.75, C(a) * 4.6 - S(a) * 0.75, 0, 1.4, 6.2, 0.05, 0, 0, -a); } const m = new THREE.Mesh(V.geo(), VCOL); m.castShadow = HQ; m.position.set(p.x + S(rot) * 3.9, base + 10.4, p.z + C(rot) * 3.9); m.rotation.y = rot; scene.add(m); st.objs.push(m); st.own.push(m.geometry); st.sail = m; } }
    st.ready = true;
  }
  const seenPlace = (p) => { const k = o.kit(); return (k.found || []).includes(p.id) || (k.wells || []).includes(p.id); };
  function stand(x, z, dt) {
    const near = G.placesNear(x, z, SITE), ids = new Set(); for (const p of near) { const d = Math.hypot(p.x - x, p.z - z); if (p.kind === 'cache' && d > 260 || p.inTown && false) continue; ids.add(p.id); if (!sites.has(p.id)) { const st = { p, ready: false }; sites.set(p.id, st); queue.push({ pri: d * 0.8, run: () => raise(st), c: st }); } }
    for (const [id, st] of sites) { const p = st.p, d = Math.hypot(p.x - x, p.z - z); if (!ids.has(id) && d > SITE + 120 || p.kind === 'cache' && d > 320) { sites.delete(id); st.dead = true; if (st.ready) drop(st); leave(st); st.folk && st.folk.forEach(dropNpc); if (st.king) king.off(st); continue; } if (!st.ready) continue;
      if (d < 130 && !st.inter) enter(st); else if (d > 170 && st.inter) leave(st);
      if (p.kind === 'town') { if (d < 230 && !st.folk) { people(st); const r = railAt(p); if (r) o.rail(p.id, r[0], r[1], r[2]); } else if (d > 330 && st.folk) { st.folk.forEach(dropNpc); st.folk = null; o.unrail(p.id); } }
      if (p.pass && st.inter && !st.rail) { st.rail = 1; const ps = G.PASSES.find((q) => 'w:pass:' + q.id === p.id); if (ps) o.rail(p.id, p.x + ps.dz * 6, p.z + ps.dx * 6, Math.atan2(ps.dx, ps.dz)); } else if (p.pass && !st.inter && st.rail) { st.rail = 0; o.unrail(p.id); }
      if (p.sight === 'lair') { if (d < 170) king.on(st); else if (d > 260) king.off(st); }
      if (d < p.clear + (p.kind === 'town' ? 6 : 14) && p.kind !== 'cache' && p.kind !== 'well' && !told.has(id)) { told.add(id); if (!seenPlace(p)) emit('discover', p); else if (p.kind === 'town') emit('arrive', p); } if (d > 400) told.delete(id); }
  }
  function enter(st) { const p = st.p; if (p.kind === 'well') st.inter = [{ kind: 'well', place: p, x: p.x, z: p.z, r: 4.6, get label() { return seenPlace(p) ? 'Go down the well' : 'Drink from ' + p.name; }, act: () => (seenPlace(p) ? emit('well', p) : emit('discover', p)) }]; else if (p.kind === 'cache') st.inter = [{ kind: 'cache', place: p, x: p.x, z: p.z, r: 2.8, label: 'Gather', act: () => emit('discover', p) }]; else st.inter = []; INTER.push(...st.inter); }
  function leave(st) { (st.inter || []).forEach((q) => { const i = INTER.indexOf(q); if (i >= 0) INTER.splice(i, 1); }); st.inter = null; }
  function railAt(p) { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832 + p.x, x = p.x + S(a) * 60, z = p.z + C(a) * 60, d = G.roadNear(x, z); if (d > 6 && d < 10) return [x, z, a]; } return null; }
  function people(st) { const p = st.p, L = window.ELY_LANDS; st.folk = []; if (!L) return; const hall = p.hall || [p.x, p.z + 12], R = [[p.x + (hall[0] - p.x) * 0.5, p.z + (hall[1] - p.z) * 0.5], null, null, [p.x + 4.4, p.z + 3.2]]; [13.5, 30].forEach((d, q) => { for (let k = 0; k < 14; k++) { const a = k * 0.9 + q * 2 + p.x, x = p.x + S(a) * d, z = p.z + C(a) * d; if ((st.spots || []).every((s) => Math.hypot(s[0] - x, s[1] - z) > (s[2] || 5) + 1.6)) { R[q + 1] = [x, z]; break; } } });
    for (let n = 0; n < 4; n++) { const id = 'tw:' + p.land + ':' + n, P = L.person(id), at = R[n]; if (!P || !at) continue; st.folk.push(npc(id, P.name, P.look, 'Human', at[0], at[1], Math.atan2(p.x - at[0], p.z - at[1]) + (n === 3 ? Math.PI : 0), 'say:' + id)); } }

  /* ───── every frame ───── */
  let on = false, thinkT = 0, spin = 0;
  function work(ms) { const end = performance.now() + ms; do { if (!job) { if (!queue.length) return false; let b = 0; for (let i = 1; i < queue.length; i++) if (queue[i].pri < queue[b].pri) b = i; const q = queue[b]; queue[b] = queue[queue.length - 1]; queue.pop(); if (q.c && q.c.dead || q.t && stamp - q.t.used > 12 && !q.t.ready) { if (q.t) { q.t.asked = false; } continue; } job = { it: q.run(), q }; } const r = job.it.next(); if (r.done) { const c = job.q.c; if (c && c.dead && c.ready && !c.gone) drop(c); job = null; } } while (performance.now() < end); return true; }
  function think(x, z) { const dd = Math.min(VIEW, o.view()); choose(x, z, inside(x, z) ? Math.min(dd, 1100) : dd); grow(x, z); stand(x, z); }
  function tick(dt) {
    const x = player.pos.x, z = player.pos.z, e = Math.max(Math.abs(x), Math.abs(z)), was = on; on = e > (on ? 500 : 560); if (!on) { if (was) { for (const t of shown) if (t.mesh) t.mesh.visible = false; shown = new Set(); } return; }
    thinkT -= dt; if (thinkT <= 0 || !was) { thinkT = 0.25; think(x, z); } const under = tiles.get(tk(0, Math.floor((x - X0) / T0), Math.floor((z - X0) / T0))); work(!inside(x, z) && !(under && under.ready) ? 14 : HQ ? 3.2 : 2.6);
    const d = light(); LAMPM.color.setScalar(0.42 + 1.5 * (1 - clamp(d * 1.5, 0, 1))); SHINE.color.setScalar(0.9 + 0.6 * (1 - d)); spin += dt * (0.25 + wind(x, z) * 0.12); for (const st of sites.values()) if (st.sail) { st.sail.rotation.z = -spin; }
  }
  /* you are about to be somewhere else: make what is there first */
  function prime(x, z, ms = 900) { const p = player.pos.clone(); player.pos.set(x, p.y, z); on = true; const end = performance.now() + ms; do { think(x, z); if (!work(60)) break; } while (performance.now() < end); player.pos.copy(p); }
  function clear() { queue.length = 0; job = null; for (const t of tiles.values()) if (t.mesh) { scene.remove(t.mesh); t.mesh.geometry.dispose(); } tiles.clear(); for (const c of cells.values()) drop(c); cells.clear(); for (const st of sites.values()) { drop(st); leave(st); } sites.clear(); }
  return { groundAt, tick, prime, clear, VIEW, get on() { return on; }, get stats() { return { tiles: tiles.size, shown: shown.size, cells: cells.size, sites: sites.size, queue: queue.length, trees: TREES.length }; }, sites, get busy() { return queue.length > 0 || !!job; } };
}
