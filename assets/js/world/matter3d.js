/* The world's matter, drawn and lived in (v14). The laws are in elysium-matter.js; this shows what they do (dry growth, pools, burnt and broken ground,
   loose rocks, logs, fire), tells the engine who is standing where, and keeps the record the server replays. */
import * as THREE from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
import { createLoose } from './loose3d.js';
import { createField } from './field3d.js';
export function createMatter({ scene, G, player, me, HQ, ground, solidAt, entities, emit, mark, MF, hurt, active, trees, camera, soulOf }) {
  const MT = window.ELY_MATTER, sim = MT.World({ blocked: (x, y, z) => solidAt(x, y, z), now: Date.now() }), D = new THREE.Object3D(), C = new THREE.Color();
  sim.groundAt = ground; const LOOSE = createLoose({ scene, HQ, sim, ground, emit, MF, G, camera }), FIELD = createField({ licks: LOOSE.licks || [], scene, HQ, sim, ground, emit, MF, camera, player, find: (id) => entities.find((q) => q.id === id) || (player.id === id ? player : null), soulOf });
  const R = HQ ? 30 : 20, CAP = (2 * R + 1) * (2 * R + 1), P = player.pos;
  const inst = (g, m, n, sh) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.count = 0; im.castShadow = !!sh && HQ; im.receiveShadow = true; scene.add(im); return im; };
  /* dry growth: tall pale stalks, so you can see where a fire would go */
  const strawG = (() => { const v = [], n = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.06 + (i % 4) * 0.09, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.55 + (i % 3) * 0.16, lx = Math.cos(a * 1.7) * 0.18, lz = Math.sin(a * 1.7) * 0.18, w = 0.016; v.push(x - w, 0, z, x + w, 0, z, x + lx, h, z + lz, x + w, 0, z, x - w, 0, z, x + lx, h, z + lz); for (let q = 0; q < 6; q++) n.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
  const PER = HQ ? 3 : 1, straw = inst(strawG, new THREE.MeshLambertMaterial({ color: '#ffffff' }), Math.ceil(CAP * PER * 0.6)); straw.setColorAt(0, C.set('#fff'));
  const logM = inst(new THREE.CylinderGeometry(0.2, 0.25, 1.9, 7).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6d5138', roughness: 1, flatShading: true }), 40, true);
  const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.9 + 0.16 * G.hash2(Math.round(x * 40) + 7, Math.round(y * 40) * 31 + Math.round(z * 40)); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; })();
  const rockM = inst(rockG, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }), 90, true); rockM.setColorAt(0, C.set('#fff'));
  /* what lies on the ground, a square metre at a time: pools, wet, burnt, broken, frozen */
  const sheet = (mat, n) => { const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 12), col = new Float32Array(n * 16), nor = new Float32Array(n * 12), ix = []; for (let i = 0; i < n; i++) { ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3); for (let q = 0; q < 4; q++) nor[i * 12 + q * 3 + 1] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setIndex(ix); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; scene.add(m); return { g, pos, col, n: 0, max: n }; };
  const poly = { transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  const stain = sheet(new THREE.MeshLambertMaterial({ ...poly }), CAP), wet = sheet(new THREE.MeshStandardMaterial({ ...poly, roughness: 0.08, metalness: 0.35 }), CAP);
  function quad(s, i, j, up, f) { if (s.n >= s.max) return; const k = s.n++; for (let q = 0; q < 4; q++) { const x = i + (q & 1), z = j + (q >> 1); s.pos.set([x, ground(x, z) + up, z], k * 12 + q * 3); s.col.set(f(i + (q & 1), j + (q >> 1)), k * 16 + q * 4); } }
  const around = (x, z, f) => (f(sim.cell(x, z)) + f(sim.cell(x - 1, z)) + f(sim.cell(x, z - 1)) + f(sim.cell(x - 1, z - 1))) / 4; // corners share their neighbours, so edges are soft
  const waterC = [0.16, 0.24, 0.38], iceC = [0.78, 0.88, 0.95];
  function flush(s) { s.g.setDrawRange(0, s.n * 6); s.g.attributes.position.needsUpdate = true; s.g.attributes.color.needsUpdate = true; }
  const STRAW = { wilds: '#5f9446', pine: '#8c8c56', marsh: '#7f8a4c', steppe: '#d8bc62', downs: '#a9ac5c', crag: '#a39a6a', snow: '#cfd6d8', dunes: '#c9a860', ash: '#7a6a5a' };
  let ci = 1e9, cj = 1e9, dirty = false, dirtyT = 0;
  function lay() {
    ci = Math.round(P.x); cj = Math.round(P.z); dirty = false; const tone = STRAW[G.zoneAt(P.x, P.z)]; let n = 0, l = 0; stain.n = wet.n = 0; const seen = new Set();
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (a * a + b * b > R * R) continue; const c = sim.cell(ci + a, cj + b); if (c.paved && !c.W && !c.ash) continue;
      if (c.F > 0.02 && c.fuel === 'grass') for (let q = 0; q < PER && n < straw.instanceMatrix.count; q++) { const r1 = G.hash2(c.i * 3 + q, c.j), r2 = G.hash2(c.i, c.j * 3 + q), x = c.i + r1, z = c.j + r2, k = Math.sqrt(c.F / 0.5) * (0.75 + r1 * 0.6) * (1 - Math.max(0, (a * a + b * b) / (R * R) - 0.7) * 2.6); if (k < 0.15) continue; D.position.set(x, ground(x, z) - 0.03, z); D.rotation.set(0, r2 * 6.28, 0); D.scale.set(1 + r2 * 0.6, k, 1 + r2 * 0.6); D.updateMatrix(); straw.setMatrixAt(n, D.matrix); straw.setColorAt(n++, C.set(tone || (c.wet > 0.4 ? '#8d8a4c' : '#cdb26a')).lerp(_blk, c.ash * 0.8)); }
      const near = (f) => f(c) || f(sim.cell(c.i + 1, c.j)) || f(sim.cell(c.i, c.j + 1)) || f(sim.cell(c.i + 1, c.j + 1)) || f(sim.cell(c.i - 1, c.j)) || f(sim.cell(c.i, c.j - 1)) || f(sim.cell(c.i - 1, c.j - 1));
      if (near((x) => x.ash > 0.05 || x.dug > 0.03)) quad(stain, c.i, c.j, 0.035, (x, z) => { const s = around(x, z, (k) => clamp(k.ash * 1.1, 0, 0.88)), d = around(x, z, (k) => clamp(k.dug * 3, 0, 0.85)), t = Math.max(s, d), w = s > d ? 0.03 : 0.1; return [w, w * 0.75, w * 0.55, t]; });
      if (c.y > 0.05 && near((x) => sim.pool(x) > 0.5 || x.ice > 0.2)) quad(wet, c.i, c.j, 0.05, (x, z) => { const w = around(x, z, (k) => clamp((sim.pool(k) + k.ice) / 14, 0, 1)), ic = around(x, z, (k) => k.ice > 0.2 ? 1 : 0); return [0, 1, 2].map((q) => waterC[q] * (1 - ic) + iceC[q] * ic).concat(w * 0.8); });
    }
    for (let a = Math.floor((ci - R) / 14); a <= Math.floor((ci + R) / 14); a++) for (let b = Math.floor((cj - R) / 14); b <= Math.floor((cj + R) / 14); b++) { const L = MT.log(a, b); if (!L || l >= 40) continue; const c = sim.at(L.x + 0.5, L.z + 0.5); if (c.fuel !== 'wood' || c.F < 0.5) continue; const k = 0.5 + 0.5 * Math.sqrt(c.F / c.F0); D.position.set(L.x, ground(L.x, L.z) + 0.16 * k, L.z); D.rotation.set(0, L.rot, 0); D.scale.set(1 + L.kg / 120, k * (0.8 + L.kg / 160), k * (0.8 + L.kg / 160)); D.updateMatrix(); logM.setMatrixAt(l++, D.matrix); }
    straw.count = n; logM.count = l; straw.instanceMatrix.needsUpdate = true; straw.instanceColor.needsUpdate = true; logM.instanceMatrix.needsUpdate = true; flush(stain); flush(wet); rocksNow = sim.rocksNear(P.x, P.z, HQ ? 60 : 40);
  }
  const _blk = new THREE.Color('#1a1512'); let rocksNow = [];
  /* fire: tongues that lean and flicker, as many as there is power for */
  const flameU = { uT: { value: 0 } }, flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: flameU,
    vertexShader: 'uniform float uT; varying vec2 vU; varying float vS; void main(){ vU = uv; vec3 o = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; vS = o.x * 1.7 + o.z * 2.3; vec3 p = position; float h = uv.y * uv.y; p.x += h * 0.28 * sin(uT * 7. + vS); p.z += h * 0.2 * sin(uT * 5.3 + vS * 1.3); p.y *= 0.8 + 0.25 * sin(uT * 11. + vS * 2.); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float uT; varying vec2 vU; varying float vS; void main(){ float x = abs(vU.x - .5) * 2., w = (1. - vU.y) * (.75 + .25 * sin(vU.y * 9. - uT * 13. + vS)); float a = smoothstep(w, w * .35, x) * smoothstep(0., .08, vU.y) * (1. - vU.y * .55); vec3 c = mix(vec3(1.,.86,.45), vec3(1.,.28,.05), clamp(vU.y * 1.3 + x * .5, 0., 1.)); gl_FragColor = vec4(c * a * 1.25, a); }' });
  const fg = (() => { const a = new THREE.PlaneGeometry(0.8, 1).translate(0, 0.5, 0), b = a.clone().rotateY(Math.PI / 2), p = [...a.attributes.position.array, ...b.attributes.position.array], u = [...a.attributes.uv.array, ...b.attributes.uv.array], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]); return g; })();
  const flames = inst(fg, flameM, 360), lamps = [0, 1].map(() => { const l = new THREE.PointLight('#ff9a4a', 0, 26, 1.6); scene.add(l); return l; });
  let arcs = [];
  const bolt = (() => { const m = new THREE.LineBasicMaterial({ color: '#bfe0ff', transparent: true, opacity: 0 }); return Array.from({ length: 6 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)); const l = new THREE.Line(g, m); l.frustumCulled = false; l.visible = false; scene.add(l); return l; }); })(); let boltT = 0;
  function crackle(e) { boltT = 0.4; bolt.forEach((l, q) => { const A = l.geometry.attributes.position, s = (q - 2.5) * 0.7; for (let i = 0; i < 12; i++) { const u = i / 11, w = Math.sin(u * Math.PI) * s * 1.6 + (i && i < 11 ? (Math.random() - 0.5) * 0.5 : 0), dx = e.x - e.fx, dz = e.z - e.fz, L = Math.hypot(dx, dz) || 1, x = e.fx + dx * u - dz / L * w, z = e.fz + dz * u + dx / L * w; A.setXYZ(i, x, ground(x, z) + 0.07, z); } A.needsUpdate = true; l.visible = true; }); }

  /* ───── time ───── */
  let acc = 0, bodies = [], track = null, log = [], fe = [], burnT = 0, burnt = new Map();
  const foeOf = () => { const a = active(); return a && a.foe; };
  function gather() {
    bodies = []; for (const e of entities) { if (e.dead || e.hidden || (e.practice && !e.studio) || e.gone || (e.kind !== 'player' && e.kind !== 'monster' && e.kind !== 'foe' && !(e.kind === 'remote' && (foeOf() === e || sim.fd && sim.fd.live.some((w) => w.r.mech === 'mend' && w.e.id === e.id))))) continue; if (Math.abs(e.pos.x - P.x) > 45 || Math.abs(e.pos.z - P.z) > 45) continue;
      bodies.push({ id: e.id, m: e.mass || 70, fam: e === player ? 'humanoid' : e.fam || 'humanoid', r: e.r || 0.45, x: e.pos.x, z: e.pos.z, vx: e.vel.x, vz: e.vel.z, air: Math.max(0, e.pos.y - ground(e.pos.x, e.pos.z)), y: e.pos.y, h: e.H || 1.7, lv: e.level || (e === player ? me.level : 1) || 1, hurtT: e.hurt > 0 ? 1 : 0, lx: Math.sin(e.yaw), lz: Math.cos(e.yaw), noeyes: !!(e.fam === 'vines' || e.fam === 'swarms' || e.lost && e.lost.blind > 1), e }); }
    return bodies;
  }
  function harmed(list) { for (const h of list) { const e = h.o.e; if (!e) continue;
    if (h.k === 'fire') { const b = burnt.get(e) || { d: 0 }; b.d += h.d; burnt.set(e, b); } else hurt(e, h); } }
  function sounds() {
    for (const e of sim.ev.splice(0)) { const y = ground(e.x, e.z), pos = { x: e.x, y, z: e.z }; if (Math.hypot(e.x - P.x, e.z - P.z) > 60) continue;
      if (e.k === 'light') { dirty = true; if (e.v > 0.02) MF.dust(e.x, y + 0.2, e.z, 3, 0.4, 0.6, C.set('#3a3330'), null, 1.2); }
      else if (e.k === 'steam') { MF.dust(e.x, y + 0.2, e.z, 4 + Math.min(14, e.v * 60), 0.5, 1, C.set('#dfe6ec'), null, 1.6); dirty = true; }
      else if (e.k === 'splash') { MF.dust(e.x, y + 0.3, e.z, 14, 1.1, 2.4, C.set('#9db8d8'), null, 1.4); emit('sound', { k: 'step', pos, zone: 'jungle', v: 1 }); dirty = true; }
      else if (e.k === 'dug') { MF.dust(e.x, y + 0.1, e.z, 10, 0.9, 1.8, C.set('#5a4634'), null, 1.2); emit('sound', { k: 'hit', pos }); dirty = true; }
      else if (e.k === 'crack') { MF.dust(e.x, y + 0.2, e.z, 6, 0.5, 1, C.set('#8d8894'), null, 0.8); emit('sound', { k: 'hit', pos }); }
      else if (e.k === 'split' || e.k === 'thud') { MF.dust(e.x, y + 0.4, e.z, e.k === 'split' ? 26 : 8, 1, 2.6, C.set('#77717f'), null, 1.2); emit('sound', { k: 'hit', pos, heavy: 1 }); rocksNow = sim.rocksNear(P.x, P.z, 60); }
      else if (e.k === 'rock') { emit('sound', { k: 'hit', pos }); MF.dust(e.x, y + 0.1, e.z, 8, 0.6, 1.2, C.set('#5a4a3c'), null, 0.8); }
      else if (e.k === 'rock-holds') emit('float', { text: 'it rocks, and settles back', pos: new THREE.Vector3(e.x, y + 1.2, e.z), col: '#c9c2d4' });
      else if (e.k === 'chop') { emit('sound', { k: 'hit', pos }); MF.dust(e.x, y + 0.6, e.z, 8, 0.4, 1.4, C.set('#8a6a45'), null, 0.8); emit('float', { text: 'cut ' + Math.round(e.v * 100) + '% through', pos: new THREE.Vector3(e.x, y + 2, e.z), col: '#d8b98a' }); }
      else if (e.k === 'creak') { emit('sound', { k: 'hit', pos, heavy: 1 }); emit('float', { text: 'it is going over', pos: new THREE.Vector3(e.x, y + 3, e.z), col: '#ffd98a' }); topple(e.t); }
      else if (e.k === 'felled') { const q = e.t || (e.o && e.o.t); if (mark && q) mark({ k: 'felled', x: q.x, z: q.z, h: q.h, a: Math.atan2(e.fx != null ? e.fx : e.o ? e.o.fx : e.x - q.x, e.fz != null ? e.fz : e.o ? e.o.fz : e.z - q.z) }); MF.dust(e.x, y + 0.4, e.z, 40, 3, 3, C.set('#5a4c3c'), null, 1.2); emit('sound', { k: 'fall', pos, heavy: 1 }); dirty = true; }
      else if (FIELD.heard(e, y)) dirty = dirty || e.k === 'hiss';
      else if (LOOSE.heard(e, y)) dirty = dirty || e.k === 'settle' || e.k === 'take' || e.k === 'taken';
      else if (e.k === 'ice') dirty = true; else if (e.k === 'current') crackle(e);
    }
  }
  function tick(dt) {
    const T = performance.now() / 1000; flameU.uT.value = T; acc = Math.min(0.5, acc + dt);
    sim.now = Date.now() - sim.n * 100;
    while (acc >= 0.1) { acc -= 0.1; const a = active();
      if (a && a.mt == null) { a.mt = sim.n; a.w0 = Date.now(); track = []; fe = []; } if (a && a.foe && (sim.n - a.mt) % 5 === 0 && track && track.length < 1300) track.push(+a.foe.pos.x.toFixed(2), +a.foe.pos.z.toFixed(2));
      if (sim.busy()) { harmed(sim.step(gather())); dirtyT += 0.1; if (dirtyT > 0.6 && sim.act.size) { dirtyT = 0; dirty = true; } } else sim.n++;
    }
    burnT += dt; if (burnT > 0.5) { burnT = 0; burnt.forEach((b, e) => { if (b.d >= 0.5) hurt(e, { k: 'fire', d: b.d }); }); burnt.clear(); for (const e of entities) if (e.kind === 'player' || e.kind === 'monster' || e.kind === 'foe') { if (e.dead || Math.hypot(e.pos.x - P.x, e.pos.z - P.z) > 40) { e.sunk = 0; continue; } e.sunk = e.onGround === false ? 0 : sim.mired(e.id) / 420 + sim.sink(e.pos.x, e.pos.z, e.mass || 70, e === player ? 'humanoid' : e.fam || 'humanoid'); e.ice = sim.at(e.pos.x, e.pos.z).ice > 0.5; } }
    LOOSE.draw(dt, acc / 0.1); FIELD.draw(dt); treesTick(); sky(dt); sounds(); if (Math.hypot(P.x - ci, P.z - cj) > 5 || dirty) lay();
    // rocks
    let n = 0; for (const r of rocksNow) { if (n >= 90) break; if (sim.rocks.get(r.id) !== r) continue; const y = ground(r.x, r.z); r.dx = r.dx == null ? r.x : r.dx + (r.x - r.dx) * Math.min(1, dt * 14); r.dz = r.dz == null ? r.z : r.dz + (r.z - r.dz) * Math.min(1, dt * 14); const v = Math.hypot(r.vx, r.vz); if (r.live && v > 0.1) { r.q = r.q || new THREE.Quaternion(); r.q.premultiply(_q.setFromAxisAngle(_a.set(r.vz / v, 0, -r.vx / v), v / r.r * dt)); }
      D.position.set(r.dx, ground(r.dx, r.dz) + r.r * (r.seat > 0 ? 0.62 : 0.88), r.dz); if (r.q) D.quaternion.copy(r.q); else D.rotation.set(r.m % 6, r.m % 5, 0); D.scale.setScalar(r.r); D.updateMatrix(); rockM.setMatrixAt(n, D.matrix); const kn = MT.know(me, 'stone'); rockM.setColorAt(n++, C.set('#7d7686').offsetHSL(0, 0, (r.m % 1) * 0.08 - 0.04 - (kn >= 20 ? r.crack * 0.12 : 0))); }
    rockM.count = n; rockM.instanceMatrix.needsUpdate = true; rockM.instanceColor.needsUpdate = true;
    // flames
    let f = 0, best = [null, null], bp = [0, 0]; sim.act.forEach((c) => { if (c.fi < 0.004 || f >= 358) return; const m = MT.MAT[c.fuel], pw = c.fi / m.tau * m.H / 1000, k = clamp(Math.pow(pw, 0.4) * 0.17, 0.2, 2.4); if (pw > bp[0]) { bp[1] = bp[0]; best[1] = best[0]; bp[0] = pw; best[0] = c; } else if (pw > bp[1] && Math.hypot(c.i - best[0].i, c.j - best[0].j) > 5) { bp[1] = pw; best[1] = c; }
      for (let q = 0; q < (HQ && pw > 60 ? 2 : 1); q++) { const x = c.i + 0.25 + 0.5 * G.hash2(c.i + q, c.j), z = c.j + 0.25 + 0.5 * G.hash2(c.i, c.j + q); D.position.set(x, ground(x, z), z); D.rotation.set(0, G.hash2(c.j, c.i) * 3 + q, 0); D.scale.set(0.5 + k * 0.5, k, 0.5 + k * 0.5); D.updateMatrix(); flames.setMatrixAt(f++, D.matrix); } if (Math.random() < dt * 0.5) MF.dust(c.i + 0.5 + sim.W.x * 0.4, c.y + k, c.j + 0.5 + sim.W.z * 0.4, 1, 0.4, 0.5 + sim.W.U * 0.3, C.set('#2b2622'), _a.set(sim.W.x, 0, sim.W.z).normalize().clone(), 1.8); });
    flames.count = f; flames.instanceMatrix.needsUpdate = true; lamps.forEach((l, i) => { const c = best[i]; l.intensity += ((c ? Math.min(60, 6 + bp[i] * 0.12) * (0.85 + 0.15 * Math.sin(T * 17 + i)) : 0) - l.intensity) * Math.min(1, dt * 6); if (c) l.position.set(c.i + 0.5, c.y + 1.4, c.j + 0.5); });
    if (boltT > 0) { boltT -= dt; bolt[0].material.opacity = Math.max(0, boltT / 0.4); if (boltT <= 0) bolt.forEach((l) => { l.visible = false; }); }
  }
  const _q = new THREE.Quaternion(), _a = new THREE.Vector3();

  /* ───── a cast ───── where it would act: null if there is none of it there */
  function find(s, tgt) {
    const r = s.recipe; if (!r || (!r.on && !r.of)) return {}; const d = clamp(r.distance || 6, 1.5, 40), x = tgt && tgt !== player ? tgt.pos.x : P.x + Math.sin(player.yaw) * d, z = tgt && tgt !== player ? tgt.pos.z : P.z + Math.cos(player.yaw) * d;
    if (r.of) { const c = sim.nearest(r.of, P.x, P.z, 10); return c ? { x, z, fx: c.i + 0.5, fz: c.j + 0.5 } : null; }
    if (r.on === 'ground') return { x, z };
    if (r.on === 'stone') { let b = null, bd = 1e9; const reach = window.ELY_PHYS.reach(me); for (const q of sim.rocksNear(P.x, P.z, Math.min(26, reach + 1))) { const a = Math.hypot(q.x - P.x, q.z - P.z), c = Math.hypot(q.x - x, q.z - z), k = a * 0.6 + c; if (k < bd) { bd = k; b = q; } } const far = !tgt || tgt === player; return b ? { x: b.x, z: b.z, r: b.id, tx: far ? b.x + Math.sin(player.yaw) * 20 : x, tz: far ? b.z + Math.cos(player.yaw) * 20 : z } : null; } // with nobody to send it at, it goes where you face
    if (r.on === 'tree') { const reach = Math.min(26, window.ELY_PHYS.reach(me) + 1), foe = tgt && tgt !== player; let b = null, bd = 1e9; for (const t of trees) { if (t.down) continue; const a = Math.hypot(t.x - P.x, t.z - P.z); if (a > reach) continue; const f = Math.hypot(t.x - x, t.z - z), k = foe ? (f > t.h ? 60 : 0) + (f < 1.2 ? 20 : 0) + t.r * 25 + a * 0.4 : f + a * 0.3 + t.r * 4; if (k < bd) { bd = k; b = t; } }
      return b ? { x: b.x, z: b.z, tree: [b.x, b.z, b.r, b.h].map((v) => +v.toFixed(2)), tx: foe ? x : b.x + Math.sin(player.yaw) * 20, tz: foe ? z : b.z + Math.cos(player.yaw) * 20, t: b } : null; }
    const c = sim.nearest(r.on, x, z, 8); return c ? { x: c.i + 0.5, z: c.j + 0.5 } : null;
  }
  function cast(s, tgt, o) { // o.miss: nobody was there to take it
    const w = find(s, tgt); if (!w) return null; const at = Object.assign({ n: sim.n, x: o && o.at ? o.at.x : tgt && tgt !== player ? tgt.pos.x : P.x, z: o && o.at ? o.at.z : tgt && tgt !== player ? tgt.pos.z : P.z, fx: o && o.spring ? o.spring.x : P.x, fz: o && o.spring ? o.spring.z : P.z, miss: o && o.miss ? 1 : 0, hgt: tgt && tgt !== player ? tgt.H : 1.75 }, w), e = MT.event(me, (o && o.full) || s, Object.assign(at, { part: (o && o.part) || 0 })); if (!e) return null;
    const f2 = (v) => v == null ? null : +(+v).toFixed(2); log.push([at.n, s.tech && !s.forged ? s.tech : s.id, f2(at.x), f2(at.z), f2(at.fx), f2(at.fz), at.r == null ? null : at.r, f2(at.tx), f2(at.tz), at.miss, at.tree || null, at.part]); if (log.length > 400) log.shift(); if (at.t) { at.t.sim = sim.tree({ x: at.tree[0], z: at.tree[1], r: at.tree[2], h: at.tree[3] }); at.t.sim.view = at.t; }
    if (e.mech === 'work' || e.mech === 'field') { e.own = player.id; e.who = tgt && tgt !== player && !tgt.dead ? tgt.id : null; e.tx = Math.sin(player.yaw); e.tz = Math.cos(player.yaw); if (!e.who) { const d = clamp(s.recipe.distance || 7, 2, 14); if (!(o && o.at)) { e.x = e.fx + e.tx * d; e.z = e.fz + e.tz * d; } } if (!(o && o.quiet)) emit('worked', { r: s.recipe, x: +e.x.toFixed(2), z: +e.z.toFixed(2), fx: +e.fx.toFixed(2), fz: +e.fz.toFixed(2) }); }
    sim.apply(e, gather()); harmed(sim.takeHarm()); dirty = true; sounds(); rocksNow = sim.rocksNear(P.x, P.z, HQ ? 60 : 40); return e;
  }
  function foeCast(mech, E, foe, at) { const e = { n: sim.n, mech, E, x: at ? at.x : P.x, z: at ? at.z : P.z, fx: foe.pos.x, fz: foe.pos.z, mass: 0.03 }, a = active(); if (a && a.mt != null && fe.length < 120) fe.push([sim.n - a.mt, mech, Math.round(E), +e.x.toFixed(2), +e.z.toFixed(2), +e.fx.toFixed(2), +e.fz.toFixed(2)]); sim.apply(e, gather()); harmed(sim.takeHarm()); dirty = true; }
  function record(enc) { const mt = enc.mt; if (mt == null || !track) return null; const ev = log.filter((a) => a[0] >= mt - 900).map((a) => [a[0] - mt].concat(a.slice(1))); return ev.length ? { ev, tr: track, fe, t0: enc.w0 } : null; }

  /* a tree going over: the one that stood there is lifted out of the forest and turned about its foot */
  const down = [], _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4(), _ax = new THREE.Vector3();
  function topple(s) { const t = s.view; if (!t || t.down || !t.mx._im) return; t.down = true; const parts = t.mx._im.map(([im, i]) => { im.setMatrixAt(i, _m.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; const q = new THREE.Mesh(im.geometry, im.material); q.matrixAutoUpdate = false; q.castShadow = HQ; q.frustumCulled = false; scene.add(q); return q; }); t.col.top = -1e9; down.push({ s, t, parts, y: ground(t.x, t.z) }); }
  function treesTick() { for (const d of down) { if (d.still) continue; const f = d.s.fall || d.last; if (!f) continue; d.last = { x: f.x, z: f.z, a: f.a }; const a = Math.min(1.5, d.s.down ? 1.5 : f.a); d.v = d.v == null ? a : d.v + (a - d.v) * 0.35; _r.makeRotationAxis(_ax.set(f.z, 0, -f.x), d.v); _m.makeTranslation(d.t.x, d.y, d.t.z).multiply(_r).multiply(_t.makeTranslation(-d.t.x, -d.y, -d.t.z)).multiply(d.t.mx); d.parts.forEach((p) => p.matrix.copy(_m)); if (d.s.down && Math.abs(a - d.v) < 0.004) d.still = true; } }
  /* rain: streaks that fall with the wind; and what the smoke is like where you stand */
  const RN = HQ ? 900 : 350, rainG = new THREE.BufferGeometry(), rp = new Float32Array(RN * 6), rs = Array.from({ length: RN }, (_, i) => [G.hash2(i, 1) * 26 - 13, G.hash2(i, 2) * 14, G.hash2(i, 3) * 26 - 13]); rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainL = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#a9bcd6', transparent: true, opacity: 0, depthWrite: false })); rainL.frustumCulled = false; rainL.visible = false; scene.add(rainL); let rainK = 0, smokeK = 0, skyT = 0;
  function sky(dt) {
    skyT -= dt; if (skyT <= 0) { skyT = 0.5; const now = Date.now(); if (!sim.busy()) { sim.W = MT.wind(P.x, P.z, now); sim.damp = MT.damp(now); sim.rain = MT.rain(now); } sim.smokeAt = sim.act.size ? sim.smoke(P.x, P.z) : 0; }
    rainK += ((sim.rain || 0) - rainK) * Math.min(1, dt * 0.5); smokeK += ((sim.smokeAt || 0) - smokeK) * Math.min(1, dt * 2); rainL.visible = rainK > 0.03; if (!rainL.visible) return;
    const n = Math.floor(RN * rainK), cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, wx = sim.W.x * 0.6, wz = sim.W.z * 0.6; for (let i = 0; i < n; i++) { const r = rs[i]; r[1] -= 11 * dt; if (r[1] < 0) r[1] += 14; const x = ((r[0] + wx * -r[1] / 11 - cx) % 26 + 39) % 26 - 13 + cx, z = ((r[2] + wz * -r[1] / 11 - cz) % 26 + 39) % 26 - 13 + cz, y = cy - 7 + r[1], k = i * 6; rp[k] = x; rp[k + 1] = y; rp[k + 2] = z; rp[k + 3] = x - wx * 0.04; rp[k + 4] = y + 0.45; rp[k + 5] = z - wz * 0.04; } rainG.setDrawRange(0, n * 2); rainG.attributes.position.needsUpdate = true; rainL.material.opacity = 0.18 + 0.22 * rainK;
  }
  function sightK(e) { let k = 1 - 0.35 * rainK; if (sim.lo && sim.lo.bits.length) k *= 1 - 0.95 * sim.lo.veil(e.pos, P, e.pos.y + (e.H || 1.6) * 0.8, P.y + 1.3); if (sim.act.size) k *= 1 - 0.75 * Math.max(sim.smoke((e.pos.x + P.x) / 2, (e.pos.z + P.z) / 2), smokeK); return k; }

  /* ───── looking closely ───── what is within arm's reach, nearest first */
  function around3() {
    const out = [], r = sim.rocksNear(P.x, P.z, 3.6).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0], c = sim.at(P.x, P.z); if (r) out.push({ id: 'stone', rock: r, c, x: r.x, z: r.z, name: r.m > 900 ? 'A boulder' : r.m > 150 ? 'A big loose rock' : 'A loose rock' });
    for (const k of ['wood', 'grass', 'water']) { const q = sim.nearest(k, P.x, P.z, 3); if (q) out.push({ id: k, c: q, x: q.i + 0.5, z: q.j + 0.5, name: { wood: 'A fallen log', grass: 'Dry growth', water: q.ice > 1 ? 'Ice' : 'Standing water' }[k] }); }
    { let b = null, bd = 3; for (const t of trees) { const d = Math.hypot(t.x - P.x, t.z - P.z) - t.r; if (!t.down && d < bd) { bd = d; b = t; } } if (b) out.push({ id: 'wood', c, tree: sim.tree(b), x: b.x, z: b.z, name: 'A standing tree' }); }
    out.push({ id: c.soil, c, x: P.x, z: P.z, name: c.paved ? 'Paving' : 'The ground: ' + MT.MAT[c.soil].name.toLowerCase() }); return out.map((o) => Object.assign(o, { facts: MT.facts(me, sim, o), know: MT.know(me, o.id) }));
  }
  /* put everything back: growth, water, rocks and trees */
  /* somebody else's working: the same matter flies here too. It can get in your eyes; what it does to them is theirs to say */
  function show(m, from) { if (window.ELY_FIELD && window.ELY_FIELD.is(m.r)) { const q = window.ELY_FIELD.keep({ alias: 'I de beZ' }, m.r), v = [m.x, m.z, m.fx, m.fz].map(Number); if (!v.every(isFinite) || Math.hypot(v[2] - from.pos.x, v[3] - from.pos.z) > 9 || Math.hypot(v[0] - v[2], v[1] - v[3]) > 60) return; sim.apply({ mech: 'field', E: 1, w: q, x: v[0], z: v[1], fx: v[2], fz: v[3], tx: 0, tz: 1, hgt: 1.75, own: from.id, who: q.who === 'me' ? from.id : null, lv: 1, mute: 1 }, gather()); sim.takeHarm(); return; } const K = window.ELY_WORK, r = K.keep({ alias: 'I de beZ' }, m.r || {}), n = [m.x, m.z, m.fx, m.fz].map(Number); if (!n.every(isFinite) || Math.hypot(n[2] - from.pos.x, n[3] - from.pos.z) > 9 || Math.hypot(n[0] - n[2], n[1] - n[3]) > 60) return; r.kg = Math.min(r.kg, 4000); sim.apply({ mech: 'work', E: 1, w: r, x: n[0], z: n[1], fx: n[2], fz: n[3], tx: 0, tz: 1, hgt: 1.75, own: from.id, who: null, mute: 1 }, gather()); sim.takeHarm(); }
  function mend() { sim.reset(); LOOSE.clear(); FIELD.clear(); log.length = 0; burnt.clear(); for (const d of down) { d.parts.forEach((p) => scene.remove(p)); d.t.down = false; d.t.sim = null; d.t.col.top = ground(d.t.x, d.t.z) + 6; d.t.mx._im.forEach(([im, i]) => { im.setMatrixAt(i, d.t.mx); im.instanceMatrix.needsUpdate = true; }); } down.length = 0; for (const e of entities) { e.sunk = 0; e.ice = false; } ci = 1e9; dirty = true; }
  /* one that somebody else brought down while you were away: it is simply not standing */
  /* v32: hands and blades. A share of what it takes to bring it down, and which way you were facing */
  function chop(t, k, dx, dz) { if (t.down) return false; const s = t.sim = sim.tree({ x: t.x, z: t.z, r: t.r, h: t.h }); s.view = t; sim.notch(s, s.need * k, dx, dz); sounds(); return !!s.fall; }
  function smash(r) { sim.rocks.set(r.id, null); rocksNow = sim.rocksNear(P.x, P.z, HQ ? 60 : 40); dirty = true; }
  const logs = () => down.filter((d) => d.still && !d.taken);
  function clearLog(d) { d.taken = 1; d.parts.forEach((p) => scene.remove(p)); }
  function gone(t) { if (t.down || !t.mx._im) return; t.down = true; t.mx._im.forEach(([im, i]) => { im.setMatrixAt(i, _m.makeScale(0, 0, 0)); im.instanceMatrix.needsUpdate = true; }); t.col.top = -1e9; }
  return { reach(dt) { LOOSE.draw(dt, 0); FIELD.draw(dt); }, chop, smash, logs, clearLog, mend, gone, get rain() { return rainK; }, show, loose: LOOSE, field: FIELD, solid: (x, y, z) => !!(sim.lo && sim.lo.held.length && sim.lo.solid(x, y, z)), get smokeHere() { return Math.max(smokeK, LOOSE.breath); }, sightK, sim, tick, cast, find, foeCast, record, look: around3, touch() { dirty = true; },
    hazard: (e, x, z) => { if (!sim.act.size) return false; const q = sim.flux(x, z); return q > 6000 && q > sim.flux(e.pos.x, e.pos.z) * 0.9; },
    footing: (e) => (e.sunk > 0 ? 1 / (1 + e.sunk * 4) : 1),
    push(e) { for (const r of rocksNow) { if (r.r < 0.3 || r.live || sim.rocks.get(r.id) !== r) continue; const dx = e.pos.x - r.x, dz = e.pos.z - r.z, d = Math.hypot(dx, dz), m = r.r * 0.9 + (e.r || 0.45); if (d < m && d > 1e-4 && e.pos.y < ground(r.x, r.z) + r.r * 1.3) { e.pos.x = r.x + dx / d * m; e.pos.z = r.z + dz / d * m; } } } };
}
