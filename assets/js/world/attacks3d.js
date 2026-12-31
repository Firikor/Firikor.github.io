/* How a foe attacks (v20). One rule holds everywhere: the shape on the ground is exactly where the blow lands, and when it is full, it lands.
     amber   it is still turning with you: watch
     red     it has committed and can no longer turn: move
   Every kind of creature has a few attacks of its own and strings them in an order you can learn. After each it is open for a while.
   Attack: tell (s) · hold: the committed last part of it · act: how long the blow runs · rec: how long it is open · need: [from, to] distance it starts from
   beats: [{ at: seconds after the tell, t: cone|line|circle|ring, …, on: 'you' (placed where you stand) , low: a jump clears it }] */
import * as THREE from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), V = (x, y, z) => new THREE.Vector3(x, y, z), S = Math.sin, C = Math.cos;
import { ATTACKS } from './beasts3d.js';
const cone = (r, a, o) => Object.assign({ t: 'cone', r, a, at: 0 }, o), line = (L, w, o) => Object.assign({ t: 'line', L, w, at: 0 }, o), circle = (r, o) => Object.assign({ t: 'circle', r, at: 0 }, o);
const ATT = {
  wolves: { bite: { tell: 0.62, hold: 0.26, act: 0.16, rec: 0.6, need: [0, 2.9], pose: 'snap', beats: [cone(3, 0.75)] }, pounce: { tell: 0.95, hold: 0.4, act: 0.42, rec: 1.15, need: [3, 8.5], pose: 'crouch', heavy: 1, dash: 1, beats: [line(8, 0.95)] }, worry: { tell: 0.8, hold: 0.3, act: 0.62, rec: 0.95, need: [0, 3], pose: 'snap', k: 0.6, beats: [cone(3, 0.75), cone(3.4, 0.75, { at: 0.48 })] },
    order: ['bite', 'pounce', 'bite', 'worry'], angry: ['worry', 'pounce', 'pounce', 'bite'] },
  raptors: { snap: { tell: 0.5, hold: 0.22, act: 0.14, rec: 0.5, need: [0, 2.7], pose: 'snap', beats: [cone(2.8, 0.6)] }, leap: { tell: 0.9, hold: 0.42, act: 0.5, rec: 1.1, need: [3, 9], pose: 'crouch', heavy: 1, leap: 1, beats: [circle(1.75, { on: 'you', at: 0.5 })] }, tail: { tell: 0.72, hold: 0.3, act: 0.34, rec: 0.8, need: [0, 3], pose: 'spin', beats: [circle(3.3, { low: 1, at: 0.12 })] },
    order: ['snap', 'snap', 'leap', 'tail'], angry: ['leap', 'snap', 'tail', 'leap'] },
  ents: { slam: { tell: 1.2, hold: 0.45, act: 0.2, rec: 1.5, need: [0, 5.4], pose: 'rear', heavy: 1, shake: 1, beats: [line(6.2, 1.25)] }, sweep: { tell: 0.95, hold: 0.36, act: 0.3, rec: 1.05, need: [0, 4.4], pose: 'sweep', beats: [cone(4.9, 1.45, { low: 1 })] }, roots: { tell: 1.1, hold: 0.3, act: 1.1, rec: 1, need: [5, 15], pose: 'rear', k: 0.6, spike: 1, beats: [circle(1.3, { step: 0.3 }), circle(1.4, { step: 0.62, at: 0.35 }), circle(1.6, { step: 1, at: 0.7 })] },
    order: ['sweep', 'slam', 'roots', 'slam'], angry: ['roots', 'sweep', 'slam', 'sweep'] },
  vines: { lash: { tell: 0.75, hold: 0.32, act: 0.18, rec: 0.7, need: [0, 7.2], pose: 'rear', beats: [line(7.4, 0.55)] }, thorns: { tell: 1.05, hold: 0.4, act: 0.3, rec: 1.1, need: [0, 3.6], pose: 'swell', heavy: 1, spike: 1, beats: [circle(3.7, { low: 1 })] }, cross: { tell: 0.95, hold: 0.36, act: 0.75, rec: 1, need: [0, 7], pose: 'sweep', k: 0.65, beats: [line(7.2, 0.5, { yaw: 0.35 }), line(7.2, 0.5, { yaw: -0.35, at: 0.5 })] },
    order: ['lash', 'lash', 'cross', 'thorns'], angry: ['cross', 'lash', 'thorns', 'lash'] },
  serpents: { strike: { tell: 0.7, hold: 0.28, act: 0.18, rec: 0.7, need: [0, 5], pose: 'rear', beats: [line(5.4, 0.7)] }, spit: { tell: 0.85, hold: 0.35, act: 0.5, rec: 0.8, need: [4, 14], pose: 'rear', cast: 'glob', beats: [circle(1.6, { on: 'you', at: 0.5 })] }, coil: { tell: 1, hold: 0.4, act: 0.3, rec: 1.2, need: [0, 3.2], pose: 'spin', heavy: 1, beats: [circle(3.2, { low: 1 })] },
    order: ['spit', 'strike', 'spit', 'coil'], angry: ['spit', 'spit', 'strike', 'coil'] },
  wyverns: { breath: { tell: 1.1, hold: 0.42, act: 0.9, rec: 1, need: [0, 13], pose: 'inhale', cast: 'breath', k: 0.6, beats: [cone(13, 0.42, { at: 0.15 }), cone(13, 0.42, { at: 0.6 })] }, dive: { tell: 1.05, hold: 0.5, act: 0.6, rec: 1.7, need: [6, 18], pose: 'crouch', heavy: 1, dash: 1, land: 1, shake: 1, beats: [line(17, 1.5)] }, barb: { tell: 0.8, hold: 0.32, act: 0.3, rec: 1, need: [0, 5], pose: 'spin', land: 1, beats: [circle(4.6, { low: 1 })] },
    order: ['breath', 'dive', 'barb', 'dive'], angry: ['dive', 'breath', 'dive', 'breath'] },
  swarms: { sting: { tell: 0.55, hold: 0.2, act: 0.2, rec: 0.55, need: [0, 2], pose: 'swell', beats: [circle(1.5, { on: 'you', near: 2.2 })] }, order: ['sting'], angry: ['sting'] },
  malformed: { flail: { tell: 0.8, hold: 0.3, act: 0.7, rec: 0.95, need: [0, 3.2], pose: 'sweep', k: 0.65, beats: [cone(3.5, 1.1), cone(3.5, 1.1, { at: 0.45 })] }, rush: { tell: 1, hold: 0.42, act: 0.5, rec: 1.3, need: [3, 9], pose: 'crouch', heavy: 1, dash: 1, beats: [line(9, 1.1)] }, order: ['flail', 'rush', 'flail'], angry: ['rush', 'flail', 'rush'] },
  humanoid: { jab: { tell: 0.55, hold: 0.24, act: 0.12, rec: 0.42, need: [0, 2.5], man: 'thrust', beats: [cone(2.7, 0.55)] }, palm: { tell: 0.9, hold: 0.36, act: 0.2, rec: 0.95, need: [0, 3.6], man: 'push', heavy: 1, step: 2.6, beats: [line(4, 0.75)] }, low: { tell: 0.75, hold: 0.3, act: 0.22, rec: 0.8, need: [0, 2.7], man: 'spin', beats: [circle(2.7, { low: 1 })] }, bolt: { tell: 0.85, hold: 0.34, act: 0.4, rec: 0.6, need: [3, 14], man: 'throw', cast: 'bolt', beats: [line(15, 0.55, { at: 0.28 })] }, fall: { tell: 1.25, hold: 0.5, act: 0.3, rec: 1.1, need: [3, 14], man: 'raise', heavy: 1, cast: 'fall', beats: [circle(2.1, { on: 'you' })] },
    place: { tell: 1, hold: 0.36, act: 0.3, rec: 0.7, need: [0, 14], man: 'reach', cast: 'place', beats: [circle(1.35, { on: 'you' })] }, flood: { tell: 1.35, hold: 0.5, act: 0.35, rec: 1.1, need: [0, 14], man: 'set', heavy: 1, cast: 'place', beats: [circle(2.4, { on: 'you' })] },
    order: ['bolt', 'jab', 'jab', 'low', 'fall', 'palm'], angry: ['jab', 'palm', 'bolt', 'low', 'fall'] }
};
Object.assign(ATT, ATTACKS);
const SAY = { cone: 'step round it or back', line: 'step aside', circle: 'get out of it', low: 'jump it or back away', you: 'move off the spot' };

/* soft patches of mesh laid over the land, a shape drawn in each: what is about to be hit (v23: anything may borrow them) */
export function createZones(scene, ground, n = 4) {
  const N = 14, zones = Array.from({ length: n }, () => { const g = new THREE.PlaneGeometry(1, 1, N, N).rotateX(-Math.PI / 2), base = g.attributes.position.array.slice(), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uS: { value: new THREE.Vector4() }, uK: { value: 0 }, uL: { value: 0 }, uF: { value: 0 }, uE: { value: 1 } }, vertexShader: 'attribute vec2 q; varying vec2 vQ; void main(){ vQ = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec4 uS; uniform float uK, uL, uF, uE; varying vec2 vQ;
        void main(){ float d, f; float r = length(vQ), a = abs(atan(vQ.x, vQ.y));
          if (uS.x < .5) { d = max(r - uS.y, (a - uS.z) * r * .9); f = r / uS.y; } else if (uS.x < 1.5) { d = max(max(-vQ.y, vQ.y - uS.y), abs(vQ.x) - uS.z); f = vQ.y / uS.y; } else { d = r - uS.y; f = r / uS.y; }
          if (d > .06) discard; float edge = smoothstep(.13, .02, abs(d + .04)), fill = step(f, uK), front = smoothstep(.09, .0, abs(f - uK)) * step(uK, .995);
          vec3 c = mix(vec3(1., .62, .18), vec3(1., .13, .08), uL); float al = .08 + .2 * fill + .75 * edge + .5 * front + uF * .5; gl_FragColor = vec4(c * (1. + edge * .5 + uF), al * uE); }` });
    g.setAttribute('q', new THREE.BufferAttribute(new Float32Array(base.length / 3 * 2), 2)); const q = new THREE.Mesh(g, m); q.visible = false; q.frustumCulled = false; q.renderOrder = 5; scene.add(q); return { q, g, m, base }; });
  function draw(z, b, k, lock, flash, fade) { const { g, base, m, q } = z, W = b.t === 'line' ? b.w + 0.2 : b.r + 0.2, z0 = b.t === 'line' ? -0.2 : -b.r - 0.2, z1 = (b.t === 'line' ? b.L : b.r) + 0.2, p = g.attributes.position, uv = g.attributes.q, s = S(b.y), c = C(b.y); for (let i = 0; i < p.count; i++) { const lx = base[i * 3] * 2 * W, lz = z0 + (0.5 - base[i * 3 + 2]) * (z1 - z0), x = b.x + lx * c + lz * s, zz = b.z - lx * s + lz * c; p.setXYZ(i, x, ground(x, zz) + 0.09, zz); uv.setXY(i, lx, lz); } p.needsUpdate = true; uv.needsUpdate = true; m.uniforms.uS.value.set(b.t === 'cone' ? 0 : b.t === 'line' ? 1 : 2, b.t === 'line' ? b.L : b.r, b.t === 'line' ? b.w : b.a || 0, 0); m.uniforms.uK.value = k; m.uniforms.uL.value = lock; m.uniforms.uF.value = flash; m.uniforms.uE.value = fade; q.visible = true; }
  return { zones, draw, hide() { zones.forEach((z) => { z.q.visible = false; }); } };
}
const local = (b, x, z) => { const dx = x - b.x, dz = z - b.z; return [dx * C(b.y) - dz * S(b.y), dx * S(b.y) + dz * C(b.y)]; };
export function inside(b, x, z, pad) { const [lx, lz] = local(b, x, z), r = Math.hypot(lx, lz); if (b.t === 'line') return lz > -0.3 && lz < b.L + pad && Math.abs(lx) < b.w + pad; if (b.t === 'circle') return r < b.r + pad; return r < b.r + pad && (r < 0.7 || Math.abs(Math.atan2(lx, lz)) < b.a + pad / Math.max(0.6, r)); }

export function createAttacks({ scene, player, ground, emit, MF, hit, knock, flatDist, throwAt, foresight, gap, gesture, stops, MATT, shakeIt, dodged, school, colOf, souls }) {
  let w0soul = null;
  /* the ground says where: one patch of soft mesh for each zone, laid over the land, the shape drawn in it */
  const { zones, draw } = createZones(scene, ground, 4);
  /* the glint: the instant it commits */
  const glintM = new THREE.MeshBasicMaterial({ color: '#fff3d8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }), glint = new THREE.Group(); for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.05), glintM); m.rotation.z = i * Math.PI / 2; m.renderOrder = 9; glint.add(m); } glint.visible = false; scene.add(glint); let glT = 0;
  const eyes = (e) => V(e.pos.x + S(e.yaw) * (e.r || 0.5) * 1.3, e.model.position.y + (e.H || 1.6) * (e.fam === 'humanoid' ? 0.92 : 0.95), e.pos.z + C(e.yaw) * (e.r || 0.5) * 1.3);
  let shown = null; let seen = {}; try { seen = JSON.parse(localStorage.getItem('ely.tells') || '{}'); } catch (x) {}
  const of = (e) => ATT[e.fam] || ATT.malformed, size = (e) => clamp(Math.sqrt((e.type === 'boss' ? 1.55 : e.type === 'micro' ? 0.7 : 1)), 0.75, 1.3);

  /* which one is next: its own order, not a throw of dice; angrier below half its health */
  function next(e) { const F = of(e), angry = e.hp < e.maxHp * 0.5; if (angry && !e.angry) { e.angry = true; e.step = 0; emit('sound', { k: 'growl', pos: e.pos, fam: e.fam }); emit('float', { text: e.fam === 'humanoid' ? 'it stops holding back' : 'it is angry now', pos: eyes(e).setY(e.pos.y + (e.H || 1.6) + 0.7), col: '#ff9a7a' }); } if (F.full && e.full) return F.full; const L = angry ? F.angry : F.order; e.step = (e.step || 0) % L.length; return L[e.step]; }
  /* heat, acid, antimatter and mana are not thrown: that foe's soul comes to where you stand, and you can see it come (v42) */
  const BYSOUL = /^(Thermal|Chemistry|Antimatter|Manipulation|Healing|Demon)$/, soulful = (e) => { if (e.fam !== 'humanoid') return false; if (e.bySoul == null) { const M = e.src.monster ? e.src.skills : gap.moves(e), k = e.src.school || e.src.affinity || (M && M[0] && M[0].school) || ''; e.bySoul = BYSOUL.test(k) ? k : ''; } return !!e.bySoul; }, real = (e, id) => (id === 'bolt' || id === 'fall') && soulful(e) ? (id === 'bolt' ? 'place' : 'flood') : id;
  function wants(e) { const F = of(e), id = real(e, next(e)); return Object.assign({ id }, F[id]); }
  const reach = (e, A) => [A.need[0], A.need[1] * (A.need[1] > 9 ? 1 : size(e))];
  function begin(e, d) {
    const F = of(e), L = e.angry ? F.angry : F.order; let id = real(e, next(e)), A = F[id], n = 0; while (n++ < L.length) { const r = reach(e, A); if (d >= r[0] && d <= r[1]) break; e.step = (e.step + 1) % L.length; id = real(e, L[e.step]); A = F[id]; } if (id === F.full) e.full = 0; { const r = reach(e, A); if (d < r[0] || d > r[1]) return false; } e.step = (e.step + 1) % L.length;
    const M = e.src.monster ? e.src.skills : gap.moves(e), s = (A.heavy ? M[1] : M[0]) || M[0] || { id: 'm0', name: 'Strike', p: 6, mp: 0, fx: [], phys: 1 }, T = A.tell * foresight(e) * (e.angry ? 0.9 : 1), sz = size(e);
    e.windup = { s, t: T, t0: T, heavy: !!A.heavy, melee: false, A, id, hold: Math.min(A.hold, T * 0.55), beats: A.beats.map((b) => Object.assign({}, b, b.L ? { L: b.L * (b.L > 9 ? 1 : sz), w: b.w * sz } : { r: b.r * (b.r > 9 ? 1 : sz) })), lock: false };
    aim(e, e.windup); if (A.man && gesture) { e.gest = e.gest || gesture(e); e.gest.begin({ recipe: { mech: 'press' }, text: 'x (moving: ' + A.man + ')' }, T * 1000); }
    emit('sound', { k: 'windup', pos: e.pos, fam: e.fam, heavy: !!A.heavy }); const b0 = A.beats[0], key = e.fam + '.' + id; seen[key] = (seen[key] || 0) + 1; if (seen[key] <= 4) try { localStorage.setItem('ely.tells', JSON.stringify(seen)); } catch (x) {}
    emit('float', { text: s.name + (seen[key] <= 3 ? ' · ' + (b0.low ? SAY.low : A.cast === 'place' ? 'move, or guard' : b0.on ? SAY.you : SAY[b0.t]) : ''), pos: V(e.pos.x, e.pos.y + (e.H || 1.6) + 0.55, e.pos.z), col: A.heavy ? '#ff8f7a' : '#ffcf8a' }); emit('telegraph', { heavy: !!A.heavy && e.type === 'boss', name: s.name }); return true;
  }
  function aim(e, w) { w.beats.forEach((b) => { b.y = e.yaw + (b.yaw || 0); if (b.on === 'you') { const T = e.fool || player.pos, dx = T.x - e.pos.x, dz = T.z - e.pos.z, L = Math.hypot(dx, dz) || 1, m = Math.min(L, b.near || 99); b.x = e.pos.x + dx / L * m; b.z = e.pos.z + dz / L * m; } else if (b.step) { const L = Math.max(3, flatDist(e, player)); b.x = e.pos.x + S(e.yaw) * L * b.step; b.z = e.pos.z + C(e.yaw) * L * b.step; } else { b.x = e.pos.x; b.z = e.pos.z; } }); }
  /* each frame of a fight. Returns true while the attack has the body: then it does nothing else. */
  function tick(e, dt, blind) {
    const w = e.windup, a = e.act; e.st.tk = null;
    if (w && w.A) { w.t -= dt; w0soul = souls && souls(); if (w.A.cast === 'place' && w0soul) { const b = w.beats[0]; w0soul.thread(e, { f: clamp(1.15 * (1 - w.t / w.t0), 0, 1), foe: true, r: b.r * 0.6, to: () => V(b.x, ground(b.x, b.z) + 1, b.z) }); } e.st.windup = 1; e.st.tk = w.A.pose; e.st.tell = clamp(1 - w.t / w.t0, 0, 1);
      if (!w.lock) { if (!blind) aim(e, w); if (w.t <= w.hold) { w.lock = true; glT = 0.22; glint.position.copy(eyes(e)); emit('sound', { k: 'glint', pos: e.pos }); } }
      if (w.t <= 0) { e.windup = null; e.st.windup = 0; e.act = { A: w.A, s: w.s, w, t: 0, done: {}, from: V(e.pos.x, 0, e.pos.z), heavy: w.heavy }; start(e, e.act); } return true; }
    if (a) { a.t += dt; const A = a.A; if (a.t < A.act || a.w.beats.some((b, i) => !a.done[i])) { e.st.tk = A.pose; e.st.actK = clamp(a.t / A.act, 0, 1); run(e, a, dt); return true; } e.act = null; e.rec = A.rec * (e.angry ? 0.85 : 1) + (e.recPlus || 0); e.recPlus = 0; e.recT = e.rec; e.st.actK = 0; }
    if (e.rec > 0) { e.rec -= dt; e.st.open = clamp(e.rec / Math.max(0.1, e.recT), 0, 1); return true; } e.st.open = 0; return false;
  }
  function start(e, a) { const A = a.A, b = a.w.beats[0]; if (A.man && e.gest) e.gest.go(0); else e.st.cast = 0.3; emit('sound', { k: 'whoosh', pos: e.pos });
    if (A.dash) { a.dash = Math.max(2, Math.min(b.L - 0.6, b.L)); if (A.land) e.grounded = A.act + A.rec; } if (A.leap) { const L = Math.max(0.4, Math.hypot(b.x - e.pos.x, b.z - e.pos.z) - 0.4); a.v = L / b.at; a.yaw = Math.atan2(b.x - e.pos.x, b.z - e.pos.z); e.vel.y = 9.81 * b.at / 2; e.onGround = false; } if (A.step) { a.v = A.step / 0.2; a.yaw = e.yaw; }
    if (A.land && !A.dash) e.grounded = A.act + A.rec; if (A.cast === 'place' && w0soul) w0soul.letGo(e, 0.35); if (A.cast === 'glob' || A.cast === 'bolt' || A.cast === 'fall' || A.cast === 'place') throwAt(e, a, A.cast, b); }
  function run(e, a, dt) {
    const A = a.A, w = a.w;
    if (A.dash) { const v = a.dash / A.act, k = a.t < A.act; e.vel.x = k ? S(w.beats[0].y) * v : e.vel.x * 0.8; e.vel.z = k ? C(w.beats[0].y) * v : e.vel.z * 0.8; e.slide = 0.12; if (!a.done[0]) { const b = w.beats[0]; if (inside(b, player.pos.x, player.pos.z, 0.25) && flatDist(e, player) < (e.r || 0.5) + 1.25) { a.done[0] = 1; land(e, a, b); } else if (a.t >= A.act) { a.done[0] = 1; miss(e, a, b); } } return; }
    if ((A.leap && a.t < w.beats[0].at) || (A.step && a.t < 0.2)) { e.vel.x = S(a.yaw) * a.v; e.vel.z = C(a.yaw) * a.v; e.slide = 0.1; }
    if (A.cast === 'breath') { const p = eyes(e), y = w.beats[0].y, col = colOf(e); for (let i = 0; i < 5; i++) { const q = y + (Math.random() - 0.5) * 0.8, v = 13 + Math.random() * 5; MF.ember(p.x, p.y, p.z, S(q) * v, -p.y * 0 - Math.max(0, p.y - ground(p.x, p.z) - 1) * 1.1 + Math.random(), C(q) * v, 0.85, 0.3, 1.5, col[0], 0.6, 0, 0.6, col[1]); } }
    w.beats.forEach((b, i) => { if (a.done[i] || a.t < b.at) return; a.done[i] = 1; if (A.spike || A.shake || A.leap) { const x = b.t === 'line' ? b.x + S(b.y) * b.L * 0.6 : b.x, z = b.t === 'line' ? b.z + C(b.y) * b.L * 0.6 : b.z; MF.quake(x, z, A.heavy ? 5000 : 1500, b.r || 2.4); if (A.shake) shakeIt(0.4); }
      if (inside(b, player.pos.x, player.pos.z, 0.2) && !(b.low && player.pos.y > ground(player.pos.x, player.pos.z) + 0.55)) land(e, a, b); else miss(e, a, b); });
    w.flash = 1;
  }
  function land(e, a, b) { if (player.dead) return; const k = (a.heavy ? 1.3 : 1) * (a.A.k || 1); hit(e, a, k, b); }
  function miss(e, a, b) { if (player.dead) return; const near = inside(b, player.pos.x, player.pos.z, 1.5); if (near && !a.told) { a.told = 1; dodged(e, !!(b.low && player.pos.y > ground(player.pos.x, player.pos.z) + 0.55)); } }
  function show(e, dt, cam) { // drawn after everything has moved
    zones.forEach((z) => { z.q.visible = false; }); if (glT > 0) { glT -= dt; glint.visible = glT > 0; const k = S(clamp(glT / 0.22, 0, 1) * Math.PI); glint.scale.setScalar((0.3 + 1.5 * k) * clamp(cam.position.distanceTo(glint.position) / 7, 0.2, 1)); /* a glint, not a wall of light, when it is on top of you */ glint.quaternion.copy(cam.quaternion); if (e) glint.position.copy(eyes(e)); }
    if (!e || e.dead) return; const w = e.windup && e.windup.A ? e.windup : e.act && e.act.w, a = e.act; if (!w) return;
    w.beats.forEach((b, i) => { if (i > 3) return; const T = w.t0 + b.at, t = a ? w.t0 + a.t : w.t0 - w.t, k = clamp(t / T, 0.01, 1), gone = a && a.done[i], late = t - T; if (gone && late > 0.16) return; draw(zones[i], b, k, w.lock || a ? 1 : 0, gone ? 1 - late / 0.16 : 0, gone ? 1 - late / 0.2 : 1); });
  }
  return { tick, begin, wants, reach, show, inside, cancel(e) { e.windup = null; e.act = null; e.rec = 0; e.st.windup = 0; e.st.tk = null; e.st.actK = 0; if (e.gest) e.gest.stop(); } };
}
