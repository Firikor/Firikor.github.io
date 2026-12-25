/* The harmless half of the world (v10): grass and flowers round you, lanterns on the forest paths, and creatures that
   mean you no harm. Everything here is only drawn: nothing is fought, nothing is sent to the server. */
import * as THREE from 'three';
import * as M from './models.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const angTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };

export function createLife({ scene, G, player, HQ, ground, inter, emit, combat, light }) {
  const P = player.pos, D = new THREE.Object3D(), C = new THREE.Color(), uT = { value: 0 }, uP = { value: new THREE.Vector4(0, 0, 0, 1) }; let pressK = 0;

  /* ───── grass and flowers: a carpet that follows you, each tuft fixed to its own spot of ground ───── */
  const R = HQ ? 40 : 24, STEP = HQ ? 1.55 : 2.1, N = Math.floor(R / STEP), MAXG = (2 * N + 1) * (2 * N + 1);
  const DENS = { edge: 0.85, grove: 0.8, jungle: 0.75, heart: 0.75, hollows: 0.22, downs: 0.9, steppe: 1, pine: 0.35, crag: 0.2, marsh: 0.7, wilds: 0.85, dunes: 0.03, snow: 0.03 };
  const TINT = { edge: '#5f8a4a', grove: '#5c8446', jungle: '#3f8564', heart: '#4a9484', hollows: '#80758a', downs: '#7a9a48', steppe: '#b8a850', pine: '#4f7048', crag: '#8a8664', marsh: '#6f7a40', wilds: '#3f8a44', dunes: '#b09a58', snow: '#c4d0d8' };
  const BLOOM = { edge: ['#f2e6a0', '#e8a0b8', '#ffffff'], grove: ['#f4c25e', '#b9a0ff', '#ffffff'], jungle: ['#ff8fa8', '#ffd98a', '#8fe0ff'], heart: ['#9dffe0', '#c9b0ff', '#ffffff'], hollows: ['#b9a7c9', '#e0d0f0', '#8f86b0'], downs: ['#ffffff', '#f4d850', '#e06a5a'], steppe: ['#e0603a', '#f0c040', '#d8c8f0'], pine: ['#c8b0ff', '#ffffff', '#ffd98a'], crag: ['#d0a0e0', '#ffffff', '#f0d070'], marsh: ['#f0f0b0', '#e0a0c0', '#ffffff'], wilds: ['#ff6a8a', '#ffb040', '#b080ff'], dunes: ['#ff9ab0', '#ffe080', '#ffffff'], snow: ['#a0c8ff', '#ffffff', '#c0b0ff'] };
  function sway(m) { m.onBeforeCompile = (sh) => { sh.uniforms.uT = uT; sh.uniforms.uP = uP; sh.vertexShader = 'uniform float uT; uniform vec4 uP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 ip = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float b = position.y * position.y * 1.6; transformed.x += b * 0.16 * sin(uT * 1.7 + ip.x * 0.35 + ip.z * 0.2); transformed.z += b * 0.1 * sin(uT * 1.3 + ip.z * 0.4); vec2 dp = ip.xz - uP.xy; float dl = length(dp) + 0.01, pk = uP.z * smoothstep(uP.w, 0.0, dl); mat3 im = mat3(instanceMatrix); vec3 lp = vec3(dp.x / dl, 0.0, dp.y / dl) * im / max(0.01, dot(im[0], im[0])); transformed.xz += lp.xz * position.y * 1.5 * pk; transformed.y *= 1.0 - 0.7 * pk; }`); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; return m; }
  const bladeG = (() => { const v = [], n = []; for (let i = 0; i < 10; i++) { const a = i * 0.9, r = 0.08 + (i % 3) * 0.13, x = Math.cos(a * 2.3) * r, z = Math.sin(a * 2.3) * r, h = 0.24 + (i % 4) * 0.08, w = 0.026, dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = Math.cos(a + 1.5) * 0.12, lz = Math.sin(a + 1.5) * 0.12; v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + lx, h, z + lz); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
  const grass = new THREE.InstancedMesh(bladeG, sway(new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide })), MAXG);
  const headG = new THREE.IcosahedronGeometry(0.075, 0).scale(1, 0.6, 1).translate(0, 0.42, 0);
  const flowers = new THREE.InstancedMesh(headG, sway(new THREE.MeshLambertMaterial({ color: '#ffffff' })), Math.ceil(MAXG / 5));
  for (const im of [grass, flowers]) { im.frustumCulled = false; im.count = 0; im.receiveShadow = false; im.setColorAt(0, C.set('#fff')); scene.add(im); }
  let gi = 1e9, gj = 1e9;
  function carpet() {
    const ci = Math.round(P.x / STEP), cj = Math.round(P.z / STEP); if (Math.abs(ci - gi) < 3 && Math.abs(cj - gj) < 3) return; gi = ci; gj = cj;
    let n = 0, f = 0; const maxF = flowers.instanceMatrix.count;
    if (G.zoneAt(P.x, P.z) !== 'city' || Math.hypot(P.x - G.CITY.x, P.z - G.CITY.z) > G.CITY.r - 20) for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
      const d2 = (i * i + j * j) / (N * N); if (d2 > 1) continue;
      const a = ci + i, b = cj + j, r1 = G.hash2(a, b), r2 = G.hash2(a + 5113, b), r3 = G.hash2(a, b + 7919);
      const x = (a + r1 - 0.5) * STEP, z = (b + r2 - 0.5) * STEP, zn = G.zoneAt(x, z), dn = DENS[zn]; if (!dn || r3 > dn) continue;
      const pd = G.pathDist(x, z); if (pd < 2.6 || (pd < 4 && r2 < 0.5)) continue;
      if (G.onStair(x, z)) continue; const y = ground(x, z); if (y < 0.5) continue;
      const e = 0.8, sl = Math.abs(ground(x + e, z) - y) + Math.abs(ground(x, z + e) - y); if (sl > 0.9) continue;
      const s = (0.7 + r2 * 0.8) * (1 - Math.max(0, d2 - 0.6) * 2.2); if (s < 0.12) continue; // it thins out before it ends
      D.position.set(x, y - 0.03, z); D.rotation.set(0, r1 * 6.28, 0); D.scale.set(s, s * (0.8 + r3), s); D.updateMatrix();
      grass.setMatrixAt(n, D.matrix); grass.setColorAt(n, C.set(TINT[zn]).offsetHSL((r1 - 0.5) * 0.05, 0, (r3 - 0.4) * 0.1)); n++;
      if (f < maxF && G.fbm(x * 0.035 + 11, z * 0.035, 2) > 0.12 && r2 > 0.45) { const L = BLOOM[zn]; D.scale.setScalar(0.9 + r1 * 0.7); D.updateMatrix(); flowers.setMatrixAt(f, D.matrix); flowers.setColorAt(f, C.set(L[Math.floor(r1 * 97) % L.length])); f++; }
    }
    grass.count = n; flowers.count = f;
    for (const im of [grass, flowers]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }

  /* ───── lanterns along the worn paths, so the way can be read by night ───── */
  const posts = [];
  for (const pl of G.PATHS) { let left = 10, side = 1; for (let i = 0; i < pl.length - 1; i++) { const [ax, az] = pl[i], [bx, bz] = pl[i + 1], L = Math.hypot(bx - ax, bz - az); let t = left;
    for (; t < L; t += 27) { const x = ax + (bx - ax) * t / L + (bz - az) / L * 3.6 * side, z = az + (bz - az) * t / L - (bx - ax) / L * 3.6 * side; side = -side; if (!G.water(x, z) && !posts.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) posts.push({ x, z, y: ground(x, z) }); }
    left = t - L; } }
  const poleI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 2.3, 6).translate(0, 1.15, 0), M.mat('#2c2026'), posts.length), boxI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.46, 0.34).translate(0, 2.4, 0), M.glow('#ffb45c', 1.7), posts.length), capI = new THREE.InstancedMesh(new THREE.ConeGeometry(0.36, 0.26, 4).rotateY(Math.PI / 4).translate(0, 2.76, 0), M.mat('#1c2b33'), posts.length);
  posts.forEach((p, i) => { D.position.set(p.x, p.y - 0.05, p.z); D.rotation.set(0, i * 1.3, 0); D.scale.setScalar(1); D.updateMatrix(); for (const im of [poleI, boxI, capI]) im.setMatrixAt(i, D.matrix); });
  for (const im of [poleI, boxI, capI]) { im.frustumCulled = false; scene.add(im); }
  const lamps = [0, 1].map(() => { const l = new THREE.PointLight('#ffab5a', 0, 20, 1.6); scene.add(l); return l; });
  function lampTick() {
    const near = posts.map((p) => [Math.hypot(p.x - P.x, p.z - P.z), p]).sort((a, b) => a[0] - b[0]);
    lamps.forEach((l, i) => { const q = near[i]; if (!q || q[0] > 55) { l.intensity = 0; return; } l.position.set(q[1].x, q[1].y + 2.4, q[1].z); l.intensity = 34 * (1 - light()) * clamp((55 - q[0]) / 20, 0, 1); });
  }

  /* ───── creatures ───── */
  const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = HQ; return o; };
  const ball = (r, sx, sy, sz) => new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz), rod = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 6).translate(0, -h / 2, 0), dark = M.mat('#1b1512');
  function quad(o) { // a four-legged body from a few measures: l length, h leg height, w girth
    const g = new THREE.Group(), body = new THREE.Group(), m = M.mat(o.col), m2 = M.mat(o.belly || o.col); g.add(body);
    body.add(mesh(ball(1, o.w, o.w * 1.05, o.l / 2), m, 0, o.h + o.w * 0.6, 0));
    body.add(mesh(ball(1, o.w * 0.8, o.w * 0.6, o.l * 0.4), m2, 0, o.h + o.w * 0.25, 0));
    const neck = new THREE.Group(); neck.position.set(0, o.h + o.w * 0.9, o.l * 0.42); body.add(neck);
    if (o.neck) { const n = mesh(new THREE.CylinderGeometry(o.w * 0.34, o.w * 0.55, o.neck, 7).translate(0, o.neck / 2, 0), m, 0, 0, 0); n.rotation.x = 0.55; neck.add(n); }
    const head = new THREE.Group(); head.position.set(0, (o.neck || 0) * 0.86 + (o.hy || 0), (o.neck || 0) * 0.52 + (o.hz || 0)); neck.add(head);
    head.add(mesh(ball(o.head, 0.85, 0.85, 1.15), m, 0, 0, 0)); head.add(mesh(ball(o.head * 0.55, 0.8, 0.7, 1.3), m2, 0, -o.head * 0.25, o.head * 0.95)); head.add(mesh(ball(o.head * 0.17, 1, 1, 1), dark, 0, -o.head * 0.12, o.head * 1.62));
    for (const s of [-1, 1]) { head.add(mesh(ball(o.head * 0.15, 1, 1, 1), dark, s * o.head * 0.62, o.head * 0.22, o.head * 0.62)); const e = mesh(new THREE.ConeGeometry(o.ear[0], o.ear[1], 5).translate(0, o.ear[1] / 2, 0), m, s * o.head * 0.5, o.head * 0.6, -o.head * 0.25); e.rotation.z = -s * o.ear[2]; head.add(e); }
    if (o.antler) for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * o.head * 0.35, o.head * 0.7, -o.head * 0.1); const am = M.mat('#c9b48c'); const main = mesh(new THREE.CylinderGeometry(0.012, 0.024, 0.5, 5).translate(0, 0.25, 0), am, 0, 0, 0); a.add(main); for (const k of [0.18, 0.34]) { const t = mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.22, 4).translate(0, 0.11, 0), am, 0, k, 0); t.rotation.x = 0.9; a.add(t); } a.rotation.z = -s * 0.5; a.rotation.x = -0.25; head.add(a); }
    if (o.spots) for (let i = 0; i < 12; i++) body.add(mesh(ball(0.028, 1, 1, 1), M.mat('#f4e6cc'), (i % 2 ? 1 : -1) * o.w * (0.72 + (i % 3) * 0.08), o.h + o.w * (0.85 + (i % 4) * 0.13), -o.l * 0.32 + i * o.l * 0.055));
    const tail = new THREE.Group(); tail.position.set(0, o.h + o.w * 0.95, -o.l * 0.46); body.add(tail);
    { const t = mesh(ball(1, o.tail[0], o.tail[0], o.tail[1] / 2), o.tailCol ? M.mat(o.tailCol) : m, 0, 0, -o.tail[1] * 0.42); tail.add(t); tail.rotation.x = o.tail[2]; }
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([s, f]) => { const l = new THREE.Group(); l.position.set(s * o.w * 0.55, o.h + o.w * 0.3, f * o.l * 0.32); l.add(mesh(rod(o.leg, o.leg * 0.65, o.h + o.w * 0.3), o.legCol ? M.mat(o.legCol) : m, 0, 0, 0)); body.add(l); return l; });
    g.userData = { body, neck, head, tail, legs, hop: !!o.hop }; M.compact(g); return g;
  }
  function bird() {
    const g = new THREE.Group(), body = new THREE.Group(), m = M.mat(['#8fa3c0', '#c98a5a', '#d6c08a', '#7fb0a0'][Math.floor(Math.random() * 4)]), wings = []; g.add(body);
    body.add(mesh(ball(0.1, 0.8, 0.85, 1.4), m, 0, 0.14, 0)); body.add(mesh(ball(0.06, 1, 1, 1), m, 0, 0.24, 0.11)); const bk = mesh(new THREE.ConeGeometry(0.018, 0.06, 4).rotateX(Math.PI / 2), M.mat('#e9b65c'), 0, 0.235, 0.19); body.add(bk);
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.05, 0.18, 0); w.add(mesh(new THREE.BoxGeometry(0.24, 0.012, 0.13).translate(s * 0.12, 0, 0), m, 0, 0, 0)); body.add(w); wings.push(w); }
    g.userData = { body, wings }; return g;
  }
  const KIND = {
    deer: { name: 'deer', zones: { edge: 3, grove: 4, heart: 2, downs: 3, steppe: 5, pine: 4, crag: 1 }, group: [2, 4], shy: 11, walk: 1.1, run: 9.5, stride: 1.7, tame: true, make: (i) => quad({ col: '#a8733f', belly: '#dcc09a', legCol: '#7d5430', l: 1.15, h: 0.62, w: 0.25, neck: 0.42, head: 0.13, ear: [0.045, 0.17, 0.9], tail: [0.055, 0.2, 0.7], tailCol: '#f2e6d0', leg: 0.045, antler: i === 0, spots: i > 1 }) },
    rabbit: { name: 'rabbit', zones: { edge: 4, jungle: 3, grove: 3, hollows: 1, downs: 5, steppe: 3, pine: 2, snow: 3, dunes: 2 }, group: [2, 3], shy: 7, walk: 0.9, run: 7, stride: 0.9, tame: true, make: () => quad({ col: ['#b59a7a', '#d8cfc0', '#8c7a68'][Math.floor(Math.random() * 3)], belly: '#efe6d6', l: 0.36, h: 0.07, w: 0.11, hy: 0.06, hz: 0.03, head: 0.075, ear: [0.02, 0.17, 0.18], tail: [0.04, 0.07, 0], tailCol: '#ffffff', leg: 0.024, hop: true }) },
    fox: { name: 'fox', zones: { edge: 2, grove: 2, hollows: 2, downs: 2, pine: 3, snow: 2, steppe: 1, dunes: 2 }, group: [1, 1], shy: 9, walk: 1.3, run: 8.5, stride: 1.1, tame: true, make: () => quad({ col: '#c8652c', belly: '#f0dcc4', legCol: '#2c1c18', l: 0.68, h: 0.26, w: 0.12, hy: 0.08, hz: 0.08, head: 0.095, ear: [0.04, 0.11, 0.25], tail: [0.075, 0.44, 0.25], leg: 0.026 }) },
    capybara: { name: 'capybara', zones: { jungle: 4, marsh: 4, wilds: 4 }, group: [3, 5], shy: 3, walk: 0.7, run: 5, stride: 1.1, tame: true, make: () => quad({ col: '#8a6238', belly: '#a57c4e', l: 0.95, h: 0.2, w: 0.25, hy: 0.06, hz: 0.12, head: 0.16, ear: [0.03, 0.05, 0.5], tail: [0.03, 0.04, 0], leg: 0.05 }) },
    cat: { name: 'temple cat', zones: { city: 5 }, group: [1, 1], shy: 1.6, walk: 0.9, run: 5, stride: 0.7, tame: true, make: () => quad({ col: ['#2a2530', '#d9a062', '#cfc6bb', '#6c6470'][Math.floor(Math.random() * 4)], l: 0.42, h: 0.17, w: 0.08, hy: 0.05, hz: 0.06, head: 0.07, ear: [0.025, 0.06, 0.2], tail: [0.02, 0.36, -0.7], leg: 0.018 }) },
    bird: { name: 'bird', zones: { city: 4, edge: 3, grove: 3, jungle: 3, heart: 3, downs: 4, steppe: 4, pine: 2, crag: 3, marsh: 4, wilds: 5, sea: 5, glass: 2 }, group: [4, 7], shy: 6.5, walk: 0.5, run: 0, stride: 0.3, flies: true, make: bird }
  };
  const WANT = HQ ? 17 : 9, all = [];
  let still = 0, spawnT = 0.5, lampT = 0, petted = 0;
  function pick(zone) { const L = []; for (const k in KIND) for (let i = 0; i < (KIND[k].zones[zone] || 0); i++) if (!all.some((a) => a.kind === k && zone !== 'city') || Math.random() < 0.35) L.push(k); return L[Math.floor(Math.random() * L.length)]; }
  const okAt = (x, z) => ground(x, z) > 0.5 && Math.abs(ground(x + 1, z) - ground(x - 1, z)) + Math.abs(ground(x, z + 1) - ground(x, z - 1)) < 1.7;
  function spawn() {
    const zone = G.zoneAt(P.x, P.z), k = pick(zone); if (!k) return; const K = KIND[k], n = K.group[0] + Math.floor(Math.random() * (K.group[1] - K.group[0] + 1));
    let x, z, ok = false; for (let t = 0; t < 12 && !ok; t++) { const a = Math.random() * 6.283, r = zone === 'city' ? 14 + Math.random() * 40 : 30 + Math.random() * 38; x = P.x + Math.cos(a) * r; z = P.z + Math.sin(a) * r; ok = G.zoneAt(x, z) === zone && okAt(x, z) && !G.allPlaces().some((p) => p.w && Math.hypot(p.x - x, p.z - z) < p.w * 0.75); }
    if (!ok) return;
    for (let i = 0; i < n && all.length < WANT + 4; i++) {
      const cx = x + (Math.random() - 0.5) * 5, cz = z + (Math.random() - 0.5) * 5; if (!okAt(cx, cz)) continue;
      const model = K.make(i), s = K.flies ? 1 : i > 1 ? 0.7 : 0.92 + Math.random() * 0.16; model.scale.setScalar(s); scene.add(model);
      all.push({ kind: k, K, model, x: cx, z: cz, y: ground(cx, cz), yaw: Math.random() * 6.28, v: 0, ph: Math.random() * 6, home: { x, z }, tx: cx, tz: cz, t: Math.random() * 4, mode: 'graze', trust: 0, up: 0, gone: 0, nod: 0, size: s });
    }
  }
  function drop(a) { scene.remove(a.model); a.model.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); all.splice(all.indexOf(a), 1); }
  const entry = { kind: 'creature', x: 0, z: 0, r: 2.3, label: null, act: () => {
    const a = entry.of; if (!a) return; a.love = 2.6; a.trust = 1; petted++; emit('did', 'stroke');
    player.stamina = player.maxSta || 100; emit('float', { text: '♥', pos: new THREE.Vector3(a.x, a.y + 0.9 * a.size, a.z), col: '#ff9ab0' });
    emit('toast', { deer: 'It leans its warm neck into your hand.', rabbit: 'It goes still, nose twitching, and lets you.', fox: 'It thinks about it, then lies against your boot.', capybara: 'It does not mind at all. It has never minded anything.', cat: 'It purrs like a small mill.' }[a.kind] + ' You catch your breath.');
  } };
  if (inter) inter.push(entry);
  function step(a, dt, now) {
    const K = a.K, dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz), pv = Math.hypot(player.vel.x, player.vel.z);
    if (d > 95 || a.gone > 9) { drop(a); return; }
    a.t -= dt;
    // it bolts from running, fighting and crowding; it comes to those who stand still
    const scare = combat() ? 22 : K.shy * (pv > 5.5 ? 1.5 : pv > 2.5 ? 0.85 : pv > 0.4 ? 0.45 : 0.12) * (1 - a.trust * 0.75);
    if (d < scare && a.mode !== 'flee') { a.mode = 'flee'; a.t = 2.4 + Math.random() * 2; a.trust *= 0.5; for (const o of all) if (o !== a && o.kind === a.kind && Math.hypot(o.x - a.x, o.z - a.z) < 9 && o.mode !== 'flee') { o.mode = 'flee'; o.t = 2 + Math.random() * 2; } }
    let want = 0, dir = a.yaw;
    if (a.mode === 'flee') { want = K.run * a.size; const w = Math.sin(now * 2 + a.ph) * 0.5; dir = Math.atan2(-dx, -dz) + w; if (a.t <= 0) { a.mode = 'graze'; a.home = { x: a.x, z: a.z }; a.t = 3; } }
    else if (K.tame && still > 3.5 && d < 26 && !combat() && (a.lead || !all.some((o) => o !== a && o.lead))) { // curiosity: one of them comes to look at you
      a.lead = true; a.trust = Math.min(1, a.trust + dt * 0.08); dir = Math.atan2(dx, dz); want = d > 1.7 ? K.walk * (d > 8 ? 1.6 : 0.8) : 0;
    } else {
      a.lead = false; a.trust = Math.max(0, a.trust - dt * 0.02);
      if (a.t <= 0) { if (a.mode === 'graze' && Math.random() < 0.6) { a.mode = 'walk'; const an = Math.random() * 6.283, r = 2 + Math.random() * 9; a.tx = a.home.x + Math.cos(an) * r; a.tz = a.home.z + Math.sin(an) * r; a.t = 9; } else { a.mode = 'graze'; a.t = 3 + Math.random() * 6; } }
      if (a.mode === 'walk') { const lx = a.tx - a.x, lz = a.tz - a.z; if (Math.hypot(lx, lz) < 0.5) { a.mode = 'graze'; a.t = 3 + Math.random() * 5; } else { dir = Math.atan2(lx, lz); want = K.walk; } }
    }
    const u = a.model.userData;
    if (K.flies) { // birds: up and away when startled, then gone over the trees
      if (a.mode === 'flee' || a.up > 0) { a.up = Math.min(1, a.up + dt * 2); a.gone += dt; a.v += (9 - a.v) * dt * 2; if (!a.fy) a.fy = Math.atan2(-dx, -dz) + (Math.random() - 0.5); a.yaw += angTo(a.yaw, a.fy) * Math.min(1, dt * 4); a.x += Math.sin(a.yaw) * a.v * dt; a.z += Math.cos(a.yaw) * a.v * dt; a.y += dt * 3.6 * a.up;
        u.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(now * 26 + a.ph) * 1.0; }); u.body.rotation.x = -0.25; a.model.position.set(a.x, a.y, a.z); a.model.rotation.y = a.yaw; if (a.gone > 7) drop(a); return; }
      u.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * 1.35; });
    }
    a.v += (want - a.v) * Math.min(1, dt * (want > a.v ? 5 : 7));
    a.yaw += angTo(a.yaw, dir) * Math.min(1, dt * (a.mode === 'flee' ? 7 : 2.6));
    const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
    if (a.v > 0.02) { if (okAt(nx, nz)) { a.x = nx; a.z = nz; } else { a.home = { x: a.x - Math.sin(a.yaw) * 6, z: a.z - Math.cos(a.yaw) * 6 }; a.yaw += dt * 3.5; a.tx = a.home.x; a.tz = a.home.z; } }
    a.y += (ground(a.x, a.z) - a.y) * Math.min(1, dt * 14);
    a.model.position.set(a.x, a.y, a.z); a.model.rotation.y = a.yaw;
    if (d > 60) return;
    a.ph += a.v / (K.stride * a.size * (1 + a.v * 0.09)) * 6.283 * dt;
    const amp = Math.min(1, a.v / 1.2) * (0.42 + Math.min(0.5, a.v * 0.06)), gallop = a.v > 4;
    if (a.love > 0) { a.love -= dt; if (Math.random() < dt * 2.2) emit('float', { text: '♥', pos: new THREE.Vector3(a.x + Math.random() * 0.4 - 0.2, a.y + 0.9 * a.size, a.z), col: '#ff9ab0' }); }
    if (K.flies) { const pk = a.mode === 'graze' ? Math.max(0, Math.sin(now * 5 + a.ph * 3)) * 0.8 : 0; u.body.rotation.x += (pk - u.body.rotation.x) * Math.min(1, dt * 14); u.body.position.y = Math.abs(Math.sin(a.ph)) * 0.05 * Math.min(1, a.v * 3); return; }
    if (u.hop) { const hp = Math.max(0, Math.sin(a.ph)); u.body.position.y = hp * 0.16 * Math.min(1, a.v); u.body.rotation.x = -Math.cos(a.ph) * 0.22 * Math.min(1, a.v); u.legs.forEach((l, i) => { l.rotation.x = (i > 1 ? 1 : -1) * hp * 0.9 * Math.min(1, a.v); }); }
    else { u.legs.forEach((l, i) => { const off = gallop ? (i > 1 ? 2.6 : 0) + (i % 2) * 0.5 : (i === 0 || i === 3 ? 0 : Math.PI); l.rotation.x = Math.sin(a.ph + off) * amp; }); u.body.position.y = (gallop ? Math.abs(Math.sin(a.ph)) * 0.1 : Math.abs(Math.sin(a.ph)) * 0.015) * a.size; u.body.rotation.x = gallop ? Math.sin(a.ph + 0.6) * 0.09 : 0; }
    // heads down to graze, up to look; looking at you when you are near
    const alert = d < K.shy * 1.6 || a.lead, nod = a.mode === 'graze' && !alert ? 1.05 + Math.sin(now * 2 + a.ph) * 0.06 : a.love > 0 ? 0.25 : 0;
    a.nod += (nod - a.nod) * Math.min(1, dt * 3.5); u.neck.rotation.x = a.nod; const look = alert ? clamp(angTo(a.yaw, Math.atan2(dx, dz)), -1.1, 1.1) : Math.sin(now * 0.5 + a.ph) * 0.25; u.neck.rotation.y += (look - u.neck.rotation.y) * Math.min(1, dt * 5);
    u.tail.rotation.y = Math.sin(now * (a.love > 0 ? 9 : 2.4) + a.ph) * (a.love > 0 ? 0.6 : 0.2);
  }

  /* ───── butterflies by day, fireflies by night ───── */
  const NF = HQ ? 60 : 26, wingG = new THREE.PlaneGeometry(0.16, 0.12).rotateX(-Math.PI / 2), flyM = new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, fog: true }), motes = new THREE.InstancedMesh(wingG, flyM, NF); motes.frustumCulled = false; scene.add(motes);
  const mo = Array.from({ length: NF }, (_, i) => ({ x: 0, z: 0, s: Math.random() * 100, c: ['#ffd36b', '#ff9ab8', '#9fd0ff', '#ffffff', '#c9a0ff'][i % 5], on: false }));
  function moteTick(now) {
    const day = light(), night = day < 0.12, zone = G.zoneAt(P.x, P.z), show = night ? NF : day > 0.35 ? Math.floor(NF * 0.3) : 0;
    mo.forEach((m, i) => {
      if (!m.on || Math.hypot(m.x - P.x, m.z - P.z) > 30) { const a = Math.random() * 6.283, r = 6 + Math.random() * 22; m.x = P.x + Math.cos(a) * r; m.z = P.z + Math.sin(a) * r; m.y0 = ground(m.x, m.z); m.on = true; }
      const t = now + m.s, x = m.x + Math.sin(t * 0.5) * 2.2 + Math.sin(t * 1.7) * 0.4, z = m.z + Math.cos(t * 0.42) * 2.2, y = Math.max(0.2, m.y0) + (night ? 0.9 : 0.75) + Math.sin(t * 1.1) * 0.45;
      const vis = i < show && zone !== 'city' && m.y0 > 0, blink = night ? Math.max(0, Math.sin(t * 1.5)) : 1, s = !vis ? 0.0001 : night ? 0.35 * blink + 0.0001 : 1;
      D.position.set(x, y, z); D.rotation.set(night ? 0 : 0.2, t * 0.6, night ? 0 : Math.sin(t * 16) * 1.0); D.scale.set(s, s, s); D.updateMatrix(); motes.setMatrixAt(i, D.matrix);
      motes.setColorAt(i, night ? C.setRGB(1.8, 2.6, 0.7) : C.set(m.c));
    });
    motes.instanceMatrix.needsUpdate = true; if (motes.instanceColor) motes.instanceColor.needsUpdate = true;
  }

  return {
    horse: (col) => { const g = quad({ col, belly: col, legCol: '#2c221c', l: 1.95, h: 0.98, w: 0.37, neck: 0.92, head: 0.16, hy: 0.0, hz: 0.12, ear: [0.035, 0.12, 0.12], tail: [0.07, 0.95, -1.15], tailCol: '#1e1614', leg: 0.08 }), u = g.userData, dk = M.mat('#1e1614'); u.head.scale.set(0.92, 1, 1.75); u.head.rotation.x = 0.45; for (let i = 0; i < 5; i++) { const q = mesh(new THREE.BoxGeometry(0.07, 0.24, 0.2), dk, 0, 0.16 + i * 0.19, -0.04 + i * 0.105); q.rotation.x = 0.55; u.neck.add(q); } return g; }, get creatures() { return all; }, get petted() { return petted; },
    press(p, k, r) { uP.value.set(p.x, p.z, uP.value.z, Math.max(1, r)); pressK = Math.max(pressK, k); },
    spawnNow() { for (let i = 0; i < 6; i++) spawn(); },
    tick(dt) {
      const now = performance.now() / 1000; uT.value = now; carpet(); uP.value.z += (pressK - uP.value.z) * Math.min(1, dt * (pressK > uP.value.z ? 14 : 3)); pressK = 0;
      still = Math.hypot(player.vel.x, player.vel.z) < 0.3 && !combat() ? still + dt : 0;
      spawnT -= dt; if (spawnT <= 0) { spawnT = 2.2; if (all.length < WANT) spawn(); }
      for (const a of all.slice()) step(a, dt, now);
      let best = null, bd = 2.3; for (const a of all) { if (!a.K.tame || a.mode === 'flee') continue; const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < bd) { bd = d; best = a; } }
      entry.of = best; if (best) { entry.x = best.x; entry.z = best.z; entry.label = combat() ? null : 'Stroke the ' + best.K.name; } else entry.label = null;
      moteTick(now); lampT -= dt; if (lampT <= 0) { lampT = 0.4; lampTick(); }
    }
  };
}
