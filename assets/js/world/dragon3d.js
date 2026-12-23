/* Azarius, when he gets up (v23). The oldest thing in the City keeps one rule in it: nobody twenty levels apart may fight there.
   Break it and he leaves the peak and hunts you, until you are out of the City or on the ground. You can hit him. He will not mind.
   Three attacks, in an order you can learn, each drawn on the ground first like everything else that fights: the pass, the breath, the claw. */
import * as THREE from 'three';
import * as M from './models.js';
import { createZones, inside } from './attacks3d.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), S = Math.sin, C = Math.cos, N = 30, GAP = 1.75;
const ATK = {
  pass: { t: 'line', L: 40, w: 2.6, tell: 1.35, hold: 0.45, act: 0.62, k: 0.2, back: 20, high: 7 },
  breath: { t: 'cone', r: 21, a: 0.44, tell: 1.4, hold: 0.45, act: 0.75, k: 0.16, back: 13, high: 6 },
  claw: { t: 'circle', r: 5.2, tell: 1.1, hold: 0.4, act: 0.25, k: 0.18, back: 6, high: 9 }
};
const ORDER = ['pass', 'claw', 'breath', 'pass', 'claw', 'claw', 'breath'];

export function createDragon({ scene, G, perch, ground, player, MF, emit, hit, quake }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const head = M.dragonHead(); head.traverse((m) => { if (m.isMesh) m.castShadow = true; }); root.add(head);
  const skin = M.mat('#1f5c4e', { roughness: 0.45, metalness: 0.25 }), gold = M.glow('#ffd98a', 0.9), D = new THREE.Object3D();
  const body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), skin, N), fins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 1.5, 4), gold, N); body.castShadow = true; for (const m of [body, fins]) { m.frustumCulled = false; root.add(m); }
  const legs = [4, 5, 13, 14].map((i, n) => { const g = new THREE.Group(), s = n % 2 ? 1 : -1; const a = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.28, 2.4, 7).translate(0, -1.2, 0), skin); g.add(a); for (const q of [-0.35, 0, 0.35]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.9, 5).rotateX(Math.PI), gold); c.position.set(q, -2.7, 0.2); g.add(c); } root.add(g); return { g, i: i - (n % 2), s }; });
  const seg = Array.from({ length: N }, () => new THREE.Vector3()), pos = new THREE.Vector3(), vel = new THREE.Vector3(), want = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3();
  const Z = createZones(scene, ground, 1);
  let on = false, mode = 'home', t = 0, who = null, mine = false, step = 0, atk = null, wait = 0, passes = 0, orbit = 0, beat = 0;
  const home = () => tmp.set(perch.position.x + 11, perch.position.y + 40, perch.position.z);
  const target = () => (who ? who.pos : null);
  /* the ones who broke the rule: you (mine), or somebody you are watching get chased */
  function wake(e, isMine, o = {}) {
    if (on && mine && !isMine) return; if (!on) { pos.copy(home()); seg.forEach((s, i) => s.set(pos.x - i * 0.6, pos.y - i * 1.2, pos.z)); vel.set(0, 6, 0); } on = true; root.visible = true; perch.visible = false; who = e; mine = isMine; mode = 'come'; t = 0; step = 0; atk = null; passes = o.passes || 0; emit('sound', { k: 'growl', pos: e.pos, fam: 'wyverns' });
  }
  function rest(why) { if (!on || mode === 'back') return; mode = 'back'; t = 0; atk = null; Z.hide(); if (mine) emit('dragon', { k: why }); }
  function steer(dt, sp, tight) { tmp.subVectors(want, pos); const d = tmp.length() || 1; tmp.multiplyScalar(Math.min(sp, d * 3.2) / d); vel.lerp(tmp, 1 - Math.exp(-tight * dt)); pos.addScaledVector(vel, dt); }
  function begin(id) {
    const A = ATK[id], p = target(); const a = Math.atan2(p.x - pos.x, p.z - pos.z); atk = { id, A, t: 0, b: { t: A.t, L: A.L, w: A.w, r: A.r, a: A.a, y: a, x: p.x, z: p.z }, y: a, hit: false, lock: false }; emit('sound', { k: 'windup', pos, fam: 'wyverns', heavy: true });
  }
  function aim() { const p = target(), b = atk.b, A = atk.A; b.y = atk.y = Math.atan2(p.x - pos.x, p.z - pos.z) || 0; if (atk.id === 'pass') { b.x = p.x - S(b.y) * 15; b.z = p.z - C(b.y) * 15; } else if (atk.id === 'breath') { b.x = p.x - S(b.y) * A.back; b.z = p.z - C(b.y) * A.back; } else { b.x = p.x; b.z = p.z; } }
  function land() { if (atk.hit) return; if (mine && !player.dead && inside(atk.b, player.pos.x, player.pos.z, 0.25)) { atk.hit = true; hit(atk.A.k, atk.id, pos); } }
  function act(dt) {
    const A = atk.A, b = atk.b, y0 = ground(b.x, b.z); atk.t += dt; const u = atk.t - A.tell;
    if (u < 0) { if (!atk.lock) { aim(); if (-u <= A.hold) { atk.lock = true; emit('sound', { k: 'glint', pos }); } }
      if (atk.id === 'pass') want.set(b.x - S(b.y) * 9, y0 + A.high, b.z - C(b.y) * 9); else if (atk.id === 'breath') want.set(b.x, y0 + A.high, b.z); else want.set(b.x - S(b.y) * 4, y0 + A.high + 3, b.z - C(b.y) * 4);
      steer(dt, 34, 5); look.set(b.x + S(b.y) * 12, y0 + 1, b.z + C(b.y) * 12); Z.draw(Z.zones[0], b, clamp(atk.t / A.tell, 0.01, 1), atk.lock ? 1 : 0, 0, 1); return; }
    const k = clamp(u / A.act, 0, 1); if (u < 0.16) Z.draw(Z.zones[0], b, 1, 1, 1 - u / 0.16, 1 - u / 0.2); else Z.hide();
    if (atk.id === 'pass') { const f = -9 + k * (A.L + 9), x = b.x + S(b.y) * f, z = b.z + C(b.y) * f; if (u - dt <= 0) { emit('sound', { k: 'whoosh', pos }); atk.from = pos.clone(); } want.set(x, ground(x, z) + 1.7 + 9 * Math.pow(Math.abs(k - 0.5) * 2, 3), z); tmp.copy(pos); pos.lerp(want, clamp(k * 6, 0.25, 1)); vel.subVectors(pos, tmp).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 62); look.copy(pos).add(vel);
      if (!atk.hit && Math.hypot(pos.x - player.pos.x, pos.z - player.pos.z) < 5) land(); if (MF && Math.random() < 0.6) MF.dust(pos.x, ground(pos.x, pos.z) + 0.1, pos.z, 3, 1, 1.6, 'city', null, 0.3); }
    else if (atk.id === 'breath') { if (u - dt <= 0) emit('sound', { k: 'burst', pos }); for (let i = 0; i < 9; i++) { const q = b.y + (Math.random() - 0.5) * 2 * A.a, v = 20 + Math.random() * 10; MF.ember(pos.x + S(b.y) * 3, pos.y - 0.6, pos.z + C(b.y) * 3, S(q) * v, -(pos.y - y0 - 1) * 1.5, C(q) * v, 0.85, 0.5, 2, '#eafff4', 0.7, 0, 0.5, '#49c79a'); } if (k > 0.25) land(); steer(dt, 6, 3); }
    else { want.set(b.x, y0 + 2, b.z); pos.lerp(want, 1 - Math.exp(-26 * dt)); vel.set(0, -20, 0); look.set(b.x + S(b.y) * 5, y0, b.z + C(b.y) * 5); if (k > 0.45 && !atk.shook) { atk.shook = 1; quake(b.x, b.z); emit('sound', { k: 'thunder', pos }); land(); } }
    if (u >= A.act) { land(); atk = null; Z.hide(); vel.y = Math.max(vel.y, 14); wait = 0.95; passes = passes ? passes - 1 : 0; if (passes === 0 && one) rest('warned'); }
  }
  let one = false;
  function tick(dt) {
    if (!on) return; dt = Math.min(dt, 0.05); t += dt; const p = target();
    if (mode === 'back') { want.copy(home()); steer(dt, 70, 2.4); look.copy(pos).add(vel); if (pos.distanceTo(want) < 6 || t > 9) { on = false; mode = 'home'; root.visible = false; perch.visible = true; who = null; mine = false; return; } }
    else if (mine && player.dead) rest('down'); else if (!p) rest('left'); else if (!one && G.zoneAt(p.x, p.z) !== 'city') rest('left');
    else if (mode === 'come') { want.set(p.x, ground(p.x, p.z) + 15, p.z); steer(dt, 78, 2.6); look.copy(p); if (Math.hypot(pos.x - p.x, pos.z - p.z) < 22 || t > 4.5) { mode = 'hunt'; wait = 0.7; } }
    else if (atk) act(dt);
    else { orbit += dt * 0.9; want.set(p.x + S(orbit) * 17, ground(p.x, p.z) + 11 + S(t * 1.3) * 2, p.z + C(orbit) * 17); steer(dt, 30, 2.6); look.copy(p); if ((wait -= dt) <= 0) begin(ORDER[step++ % ORDER.length]); }
    { const g = ground(pos.x, pos.z) + 1.4; if (pos.y < g) pos.y = g; }
    head.position.copy(pos); look.y += 0.001; head.lookAt(look); { const j = head.userData.jaw, w = atk && atk.id !== 'claw' && atk.t > atk.A.tell - 0.5 ? 0.85 : 0.2; j.rotation.x += (w - j.rotation.x) * Math.min(1, dt * 9); } // the rest of him follows his neck
    let a = pos; for (let i = 0; i < N; i++) { const s = seg[i]; tmp.subVectors(s, a); const l = tmp.length() || 1; s.copy(a).addScaledVector(tmp, GAP / l); s.y += S(t * 3 - i * 0.55) * 0.9 * dt * 2; const g = ground(s.x, s.z) + 0.8; if (s.y < g) s.y = g; const r = 1.5 * Math.min(1, 0.72 + i * 0.09) * clamp((N - i) / 15, 0.16, 1); D.position.copy(s); D.lookAt(a); D.scale.set(r, r, 1.45); D.updateMatrix(); body.setMatrixAt(i, D.matrix); D.translateY(r * 1.05); D.rotateX(-0.5); D.scale.setScalar(r * 0.8); D.updateMatrix(); fins.setMatrixAt(i, D.matrix); a = s; }
    legs.forEach((L) => { const s = seg[L.i], n = seg[L.i - 1]; L.g.position.copy(s); L.g.lookAt(n); L.g.translateX(L.s * 1.1); L.g.rotateZ(L.s * 0.45); L.g.rotateX(0.5 + S(t * 5 + L.i) * 0.35 - (atk && atk.id === 'claw' ? 0.9 : 0)); });
    body.instanceMatrix.needsUpdate = fins.instanceMatrix.needsUpdate = true;
  }
  return { get on() { return on && mode !== 'back'; }, get mine() { return on && mine && mode !== 'back'; }, get mode() { return mode; }, get atk() { return atk; }, get who() { return who; }, pos, root, tick, rest,
    wake(e, isMine, once) { one = !!once; wake(e, isMine, { passes: once ? 1 : 0 }); }, lost(e) { if (who === e) rest('left'); } };
}
