/* The board (v13): a chessboard hung in the sky over the City, where the God of Games teaches the souls he has summoned.
   This file is the place and the games played on it; the story and its words are in elysium-saga.js. */
import * as THREE from 'three';
import * as M from './models.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a);

export function createBoard({ scene, G, player, HQ, emit, makeEntity, dropEntity, setTarget, MF, setView }) {
  const A = G.place('arrival'), X = A.x, Z = A.z, Y = G.CITY.top + 300, T = 5, HALF = 20;
  const root = new THREE.Group(); root.position.set(X, Y, Z); scene.add(root);
  const D = new THREE.Object3D(), C = new THREE.Color(), dark = M.mat('#17131f', { roughness: 0.5, metalness: 0.3 }), pale = M.mat('#d9cfbb', { roughness: 0.45, metalness: 0.15 }), gold = M.glow('#ffd98a', 1.7);
  const add = (g, m, x, y, z, par = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = HQ; o.receiveShadow = true; par.add(o); return o; };

  /* the squares, the slab they sit in, and the rock it was torn from */
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(T - 0.12, 0.5, T - 0.12), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.35, metalness: 0.25 }), 64); tiles.receiveShadow = true;
  const sq = (i, j) => [(i - 3.5) * T, (j - 3.5) * T];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const [x, z] = sq(i, j); D.position.set(x, -0.25, z); D.updateMatrix(); tiles.setMatrixAt(i * 8 + j, D.matrix); tiles.setColorAt(i * 8 + j, C.set((i + j) % 2 ? '#cfc4ae' : '#2b2438')); } root.add(tiles);
  add(new THREE.BoxGeometry(HALF * 2 + 1.6, 1.4, HALF * 2 + 1.6), dark, 0, -1.25, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(HALF * 2 + 1.8, 0.16, 0.25), gold, 0, -0.45, s * (HALF + 0.75)); add(new THREE.BoxGeometry(0.25, 0.16, HALF * 2 + 1.8), gold, s * (HALF + 0.75), -0.45, 0); }
  { const g = new THREE.ConeGeometry(25, 30, 9, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rnd(0.8, 1.15), p.getY(i) * rnd(0.9, 1.1), p.getZ(i) * rnd(0.8, 1.15)); g.computeVertexNormals(); const o = add(g, M.mat('#3a3244', { roughness: 1, flatShading: true }), 0, -17, 0); o.rotation.x = Math.PI; }

  /* pieces, turned on a lathe */
  const P = { pawn: [[0, 0], [1, 0], [1, 0.25], [0.7, 0.45], [0.42, 1.0], [0.36, 1.6], [0.62, 1.75], [0.3, 1.85], [0.52, 2.2], [0.5, 2.55], [0.25, 2.85], [0, 2.9]], bishop: [[0, 0], [1.1, 0], [1.1, 0.3], [0.7, 0.55], [0.42, 1.6], [0.36, 2.7], [0.7, 2.9], [0.34, 3.05], [0.62, 3.7], [0.4, 4.4], [0.12, 4.75], [0.16, 4.95], [0, 5.05]], rook: [[0, 0], [1.2, 0], [1.2, 0.35], [0.8, 0.6], [0.6, 1.8], [0.62, 2.8], [0.95, 3], [0.95, 3.7], [0.6, 3.7], [0.6, 3.4], [0, 3.4]], queen: [[0, 0], [1.25, 0], [1.25, 0.35], [0.8, 0.65], [0.45, 2.2], [0.4, 3.6], [0.85, 3.85], [0.38, 4.05], [0.75, 5.1], [0.95, 5.3], [0.5, 5.35], [0.3, 5.7], [0, 5.8]] };
  const lathe = {}; for (const k in P) lathe[k] = new THREE.LatheGeometry(P[k].map((q) => new THREE.Vector2(q[0], q[1])), 20);
  const piece = (k, m, x, z, s = 1, par = root) => { const o = add(lathe[k], m, x, 0, z, par); o.scale.setScalar(s); return o; };
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => piece(i % 2 ? 'queen' : 'rook', i % 2 ? pale : dark, a * (HALF + 5), b * (HALF + 5), 2.2).position.y = -4 + i * 1.5);

  /* the God of Games, leaning over his board */
  const god = M.humanoid({ skin: '#2a2140', hair: 'hood', outfit: 'scholar', outCol: '#1c1534', trim: '#ffd98a', eyes: 'glow', eyeCol: '#ffe9a8', acc: 'circlet' }, 'Human', { height: 52, god: true });
  god.position.set(0, -32, -46); root.add(god); god.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.frustumCulled = false; } });
  const dice = [0, 1].map((i) => { const g = new THREE.Group(); add(new THREE.BoxGeometry(3, 3, 3), i ? dark : pale, 0, 0, 0, g); const pip = new THREE.SphereGeometry(0.3, 8, 6), pm = i ? gold : dark; [[0, 0, 1], [1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, -1]].forEach((n, f) => { const L = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]][f]; L.forEach(([a, b]) => { const v = n[0] ? [n[0] * 1.5, a * 0.8, b * 0.8] : n[1] ? [a * 0.8, n[1] * 1.5, b * 0.8] : [a * 0.8, b * 0.8, n[2] * 1.5]; add(pip, pm, v[0], v[1], v[2], g); }); }); root.add(g); return g; });
  const lamp = new THREE.PointLight('#ffe2b0', 900, 90, 1.5); lamp.position.set(0, 20, -8); root.add(lamp);

  /* the other souls he has called: they arrive one by one, in light */
  const LOOKS = ['Human', 'Elf-kin', 'Mer-folk', 'Giant'], HA = ['crop', 'curls', 'long', 'braids', 'topknot', 'bob', 'mohawk', 'none'], CO = ['#7a3b22', '#2a4f6a', '#3b6a3a', '#6a2a4a', '#8a6a2a', '#3a3a66'], SK = ['#f6cfa6', '#d39a6a', '#9a5e3a', '#6a4028', '#e6c3a0'];
  const souls = Array.from({ length: HQ ? 13 : 7 }, (_, i) => { const sp = LOOKS[i % 7 === 6 ? 3 : i % 3], m = M.humanoid({ skin: SK[i % 5], hair: HA[i % 8], hairCol: ['#1b1b2f', '#6b3a1e', '#c8c8d8'][i % 3], outfit: ['coat', 'monk', 'scholar', 'leather'][i % 4], outCol: CO[i % 6], trim: '#e9b65c' }, sp); const side = i % 2 ? 1 : -1, x = side * (HALF - 1.8 - (i % 3) * 1.6), z = -HALF + 6 + Math.floor(i / 2) * 5 + rnd(-1, 1); m.position.set(x, 0, z); m.rotation.y = -side * Math.PI / 2; m.visible = false; root.add(m); return { m, at: 1.2 + i * 0.45, st: { speed: 0 }, y: 0, vy: 0, yaw: m.rotation.y }; });
  const beamM = new THREE.MeshBasicMaterial({ color: '#ffe9b8', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), beamG = new THREE.CylinderGeometry(1, 1, 60, 16, 1, true).translate(0, 30, 0);
  const beam = (r) => { const b = new THREE.Mesh(beamG, beamM.clone()); b.scale.set(r, 1, r); b.visible = false; root.add(b); return b; };
  const soulBeams = [beam(0.7), beam(0.7), beam(0.7)], mark = beam(1.7), pad = new THREE.Mesh(new THREE.BoxGeometry(T - 0.1, 0.06, T - 0.1), M.glow('#ffd98a', 1.4)); pad.visible = false; root.add(pad);
  const ringG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), warn = [0.2, 0.42].map((o) => { const q = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#ff3b2e', transparent: true, opacity: o, depthWrite: false })); q.visible = false; q.renderOrder = 5; root.add(q); return q; });
  let on = false, t = 0, game = null, prompt = null, falling = null, safe = { x: 0, z: 12 }, leaving = false, gesture = 0;
  const local = () => ({ x: player.pos.x - X, z: player.pos.z - Z }), dist = (x, z) => { const p = local(); return Math.hypot(p.x - x, p.z - z); };
  const show = (x, z) => { mark.position.set(x, 0, z); pad.position.set(x, 0.03, z); mark.visible = pad.visible = true; }, hide = () => { mark.visible = pad.visible = false; warn.forEach((w) => { w.visible = false; }); };
  const put = (x, z, yaw) => { player.pos.set(X + x, Y + 0.05, Z + z); player.vel.set(0, 0, 0); if (yaw != null) { player.yaw = player.vyaw = yaw; setView(yaw + Math.PI, 0.16); } MF.flash(player.pos.clone().setY(Y + 1), 900, true); };
  const thud = (x, z, big) => { MF.dust(X + x, Y + 0.1, Z + z, big ? 26 : 12, 1.6, 2.4, 'city', null, 0.4); emit('sound', { k: 'burst', pos: { x: X + x, z: Z + z } }); };
  const say = (k, v) => emit('saga', { k, v });

  /* ───── the games ───── each returns { tick(dt) → true when won, end() } */
  const GAMES = {
    walk() { const L = [sq(5, 5), sq(2, 4), sq(4, 2)]; let i = 0; show(...L[0]); say('count', '0 of 3'); return { tick() { if (dist(...L[i]) < 2.3) { i++; emit('sound', { k: 'chime', n: i }); say('count', i + ' of 3'); if (i >= L.length) return true; show(...L[i]); } } }; },
    race() { const L = [sq(1, 6), sq(6, 5), sq(1, 3), sq(6, 1), sq(3, 4)]; let i = 0, left = 17, go = false; show(...L[0]); return { tick(dt) { if (go) left -= dt; say('count', i + ' of 5 · ' + Math.max(0, left).toFixed(1) + ' s'); if (left <= 0) { i = 0; left = 17; go = false; show(...L[0]); say('fail', 'race'); return; } if (dist(...L[i]) < 2.4) { go = true; i++; emit('sound', { k: 'chime', n: i }); if (i >= L.length) return true; show(...L[i]); } } }; },
    statues() { // grandmother's footsteps, with a bishop
      const w = new THREE.Group(); root.add(w); piece('bishop', dark, 0, 0, 1.15, w); const eye = add(new THREE.SphereGeometry(0.42, 14, 10), M.glow('#ff4b3a', 2.6), 0, 4.2, 0.55, w); w.position.set(0, 0, -15); put(0, 16, Math.PI); let look = false, u = 3, turn = 0; say('count', 'It is not looking');
      return { end() { root.remove(w); }, tick(dt) {
        u -= dt; const v = Math.hypot(player.vel.x, player.vel.z), d = dist(0, -15);
        if (!look && v > 2.7 && d < 26 && turn > 0.95 && u > 0.35) { u = 0.35; say('count', 'It heard you!'); }
        if (u <= 0) { look = !look; u = look ? rnd(1.6, 2.4) : rnd(2.2, 3.8); emit('sound', { k: look ? 'windup' : 'whoosh', fam: 'ents', pos: { x: X, z: Z - 15 } }); say('count', look ? 'It is looking. Do not move.' : 'It is not looking'); }
        turn += ((look ? 0 : 1) - turn) * Math.min(1, dt * 9); w.rotation.y = turn * Math.PI; eye.scale.setScalar(look ? 1.25 : 0.7);
        if (look && turn < 0.12 && v > 0.45) { put(0, 16, Math.PI); say('fail', 'statues'); look = false; u = 3; } return d < 2.6;
      } }; },
    dodge() { let n = 0, u = -1.2, x = 0, z = 0; const q = piece('queen', pale, 0, 0, 1.3); q.visible = false; put(0, 4, Math.PI); say('count', '0 of 4'); const R = 3.5, TT = 1.35;
      return { end() { root.remove(q); }, tick(dt) {
        if (u < 0) { u += dt; if (u >= 0) { const p = local(); x = p.x; z = p.z; emit('sound', { k: 'windup', fam: 'ents', heavy: true, pos: player.pos }); } return; }
        u += dt; const k = clamp(u / TT, 0, 1); warn.forEach((w, i) => { w.visible = true; w.position.set(x, 0.08 + i * 0.01, z); w.scale.setScalar(R * (i ? k : 1)); }); q.visible = true; q.position.set(x, 34 * (1 - k * k * k), z);
        if (k >= 1) { warn.forEach((w) => { w.visible = false; }); q.visible = false; const hit = dist(x, z) < R; thud(x, z, true); u = -0.75; if (hit) { const p = local(), L = Math.hypot(p.x - x, p.z - z) || 1; player.vel.set((p.x - x) / L * 7, 4, (p.z - z) / L * 7); player.onGround = false; say('fail', 'dodge'); } else n++; say('count', n + ' of 4'); if (n >= 4) return true; }
      } }; },
    strike() { const m = new THREE.Group(); piece('pawn', pale, 0, 0, 0.72, m); const [x, z] = sq(4, 3); const e = pawn(m, x, z); let n = 0, tip = -1; put(x, z + 6, Math.PI); say('count', '0 of 3');
      return { hit() { if (tip < 0) { n++; say('count', Math.min(3, n) + ' of 3'); if (n >= 3) { tip = 0; thud(x, z); } } }, end() { dropEntity(e); }, tick(dt) { if (tip >= 0) { tip += dt; m.rotation.x = -Math.min(1.5, tip * tip * 4); return tip > 1.1; } } }; },
    weave() { const m = new THREE.Group(); piece('pawn', dark, 0, 0, 0.9, m); const [x, z] = sq(4, 2); const e = pawn(m, x, z); let cast = false, u = 0; put(x, z + 7, Math.PI); say('count', 'F · describe it');
      return { cast() { cast = true; }, end() { dropEntity(e); }, tick(dt) { if (cast) { u += dt; if (u > 1.6) m.rotation.x = -Math.min(1.5, (u - 1.6) * (u - 1.6) * 5); return u > 3; } } }; },
    choose() { put(0, 14, Math.PI); say('count', 'Stand on one, then E'); const O = [['fist', 'pawn', '#ff7a5c', 'the Fist'], ['word', 'bishop', '#7ab8ff', 'the Word'], ['road', 'rook', '#7be08a', 'the Road'], ['hand', 'queen', '#ffd1e6', 'the Hand']]; let picked = null;
      const g = new THREE.Group(); root.add(g); const L = O.map((o, i) => { const x = (i - 1.5) * 8, z = -4; const p = piece(o[1], M.glow(o[2], 0.55), x, z - 3.4, 1, g), f = add(new THREE.BoxGeometry(T - 0.3, 0.08, T - 0.3), M.glow(o[2], 1.1), x, 0.04, z, g); return { id: o[0], name: o[3], x, z, p, f }; });
      return { end() { root.remove(g); }, tick() { let b = null; L.forEach((o, i) => { const near = dist(o.x, o.z) < 2.7; o.p.position.y = 0.4 + Math.sin(t * 1.6 + i) * 0.25 + (near ? 0.7 : 0); o.p.rotation.y = t * (near ? 1.6 : 0.4); if (near) b = o; }); if ((b && b.id) !== (prompt && prompt.id)) { prompt = b ? { id: b.id, label: 'Take your first step: ' + b.name, act: () => { picked = b.id; } } : null; say('look', b && b.id); } if (picked) { say('picked', picked); return true; } } }; }
  };
  function pawn(m, x, z) { const e = makeEntity({ id: 'pawn', kind: 'post', name: 'A pawn', level: 1, type: 'normal', practice: true, post: true, model: m, H: 2.3, r: 0.7, mass: 300, hp: 1, maxHp: 1 }); e.pos.set(X + x, Y, Z + z); m.position.copy(e.pos); setTarget(e); return e; }
  let won = null;
  return {
    get on() { return on; }, get falling() { return !!falling; }, get prompt() { return prompt; }, X, Y, Z,
    ground(x, z) { return on && Math.abs(x - X) < HALF + 0.8 && Math.abs(z - Z) < HALF + 0.8 ? Y : null; },
    begin() { on = true; t = 0; put(0, 12, Math.PI); setView(0, 0.02); },
    play(id) { if (game && game.end) game.end(); hide(); prompt = null; return new Promise((res) => { won = res; game = GAMES[id](); game.id = id; }); },
    did(what) { if (!game) return; if (game.hit && /^hit:/.test(what)) game.hit(); if (game.cast && what === 'attempt') game.cast(); },
    gesture() { gesture = 1; },
    /* he lifts his hand, and the board is not under you any more */
    drop(place) { return new Promise((res) => { leaving = true; prompt = null; hide(); on = false; const p = place || { x: X, z: Z }; if (place) { player.pos.x = p.x; player.pos.z = p.z; } player.pos.y = Y - 3; player.vel.set(0, -6, 0); player.onGround = false; setView(player.yaw + Math.PI, 0.95); falling = { res, t: 0, w: 0 }; }); },
    fall(dt, gy) { // called while falling: the last stretch is caught, as if by a hand
      if (!falling) return; falling.t += dt; const h = player.pos.y - gy; player.vel.y = Math.max(player.vel.y - 6 * dt, -(5 + Math.max(0, h - 1) * 1.15), -75); player.vel.x *= 0.98; player.vel.z *= 0.98;
      if ((falling.w -= dt) <= 0) { falling.w = 0.22; emit('sound', { k: 'whoosh' }); } if (h < 0.3 || player.onGround) { const r = falling.res; falling = null; MF.dust(player.pos.x, player.pos.y, player.pos.z, 34, 1.5, 3, 'city', null, 0.6); emit('sound', { k: 'land' }); r(); }
    },
    tick(dt) {
      t += dt; root.visible = on || falling || leaving; if (!root.visible) return; if (leaving && !falling && !on) { leaving = false; root.visible = false; return; }
      const u = god.userData, p = local(); M.animate(god, dt * 0.5, { speed: 0 }); gesture = Math.max(0, gesture - dt * 0.35); const g = Math.sin(Math.min(1, gesture) * Math.PI);
      u.head.rotation.y = clamp(Math.atan2(p.x, p.z + 46), -0.5, 0.5); u.head.rotation.x = 0.42; u.chest.rotation.x = 0.3; u.arms[0].sh.rotation.x = -0.9 - g * 0.5; u.arms[1].sh.rotation.x = -0.95 - g; u.arms[0].el.rotation.x = -1.0; u.arms[1].el.rotation.x = -0.9 + g * 0.5; u.arms[0].sh.rotation.z = -0.5; u.arms[1].sh.rotation.z = 0.5;
      dice.forEach((d, i) => { const a = t * 0.35 + i * Math.PI; d.position.set(Math.cos(a) * 24, 12 + Math.sin(t * 0.7 + i) * 2, -24 + Math.sin(a) * 9); d.rotation.set(t * 0.5 + i, t * 0.7, 0); });
      souls.forEach((s, i) => { if (t > s.at && !s.m.visible && on) { s.m.visible = true; const b = soulBeams[i % 3]; b.position.copy(s.m.position); b.visible = true; b.userData.t = 0.9; emit('sound', { k: 'chime', n: i % 5, pos: { x: X + s.m.position.x, z: Z + s.m.position.z } }); } if (!s.m.visible) return; if (leaving) { s.vy -= 9.8 * dt; s.m.position.y += s.vy * dt; } M.animate(s.m, dt, { speed: 0, air: leaving }); });
      soulBeams.forEach((b) => { if (b.visible) { b.userData.t -= dt; b.material.opacity = 0.5 * clamp(b.userData.t, 0, 1); if (b.userData.t <= 0) b.visible = false; } }); mark.material.opacity = 0.22 + 0.1 * Math.sin(t * 4); mark.rotation.y = t;
      if (!on) return; if (player.onGround && Math.abs(p.x) < HALF && Math.abs(p.z) < HALF) { safe = p; } if (player.pos.y < Y - 14) { put(clamp(safe.x, -15, 15), clamp(safe.z, -15, 15)); say('fail', 'edge'); }
      if (game && game.tick(dt) === true) { const g0 = game, r = won; game = null; won = null; if (g0.end) g0.end(); hide(); prompt = null; emit('sound', { k: 'chime', n: 7 }); r(); }
    }
  };
}
