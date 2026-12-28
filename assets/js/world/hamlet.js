/* Lastlight (v22): the hamlet, the ent's glade, and what happens there. The rules are elysium-story.js, the words elysium-story-ui.js;
   this is the place and the bodies: houses, people, Wren, the sleeping ent, the leaf, the storm that goes through it, Pell's cart. */
import * as THREE from 'three';
const S = Math.sin, C = Math.cos, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const WREN = { skin: '#e8bf98', hair: 'bob', hairCol: '#8a4a22', outfit: 'coat', outCol: '#7c3b3f', trim: '#f0d9a0', eyes: 'round', eyeCol: '#3d5a3a' };

export function createHamlet({ scene, G, M, player, ground, emit, npc, addCollider, INTER, spawnFoe, bout, endFoe, me, MF, sky, storm, shakeIt, knock, sound }) {
  const L = G.LASTLIGHT, GL = G.GLADE, root = new THREE.Group(); scene.add(root); let step = null, t = 0;
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }, box = (a, b, c) => new THREE.BoxGeometry(a, b, c), cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n);
  const wood = M.mat('#6a4a30'), dark = M.mat('#3c2a1e'), plaster = M.mat('#a8967a'), thatch = M.mat('#8a7140'), stone = M.mat('#6d6a70'), lit = M.glow('#ffb45c', 1.1), cloth = M.mat('#b9a98a'), red = M.mat('#a63a34');

  /* ───── houses ───── */
  function cottage(w, d, h, open) { // timber and thatch; an open one has no front wall
    const g = new THREE.Group(), T = 0.22; g.add(mesh(box(w + 0.5, 0.3, d + 0.5), stone, 0, 0.1, 0));
    const wall = (ww, dd, x, z) => { g.add(mesh(box(ww, h, dd), plaster, x, 0.2 + h / 2, z)); };
    wall(T, d, -w / 2, 0); wall(T, d, w / 2, 0); wall(w, T, 0, -d / 2); if (!open) { wall(w, T, 0, d / 2); g.add(mesh(box(1, 2, 0.1), dark, -w * 0.18, 1.2, d / 2 + 0.12)); g.add(mesh(box(0.8, 0.7, 0.1), lit, w * 0.22, 1.7, d / 2 + 0.12)); }
    for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) g.add(mesh(box(0.28, h + 0.1, 0.28), dark, x, 0.2 + h / 2, z)); g.add(mesh(box(w + 0.3, 0.24, 0.28), dark, 0, h + 0.2, d / 2)); g.add(mesh(box(w + 0.3, 0.24, 0.28), dark, 0, h + 0.2, -d / 2));
    const rh = w * 0.52, sl = Math.hypot(w / 2 + 0.5, rh), an = Math.atan2(rh, w / 2 + 0.5); for (const s of [-1, 1]) { const r = mesh(box(sl, 0.26, d + 1.1), thatch, s * (w / 4 + 0.22), h + 0.24 + rh / 2, 0); r.rotation.z = -s * an; g.add(r); }
    for (const z of [-d / 2, d / 2]) { if (open && z > 0) continue; const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, rh * w / (w + 1)); const q = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#a8967a', roughness: 0.9, side: THREE.DoubleSide }), 0, h + 0.2, z); g.add(q); }
    g.add(mesh(box(0.6, 1.6, 0.6), stone, w * 0.28, h + rh * 0.8, -d * 0.2)); return g;
  }
  const at = (o, x, z, r = 0) => { o.position.set(x, ground(x, z), z); o.rotation.y = r; root.add(o); return o; };
  const wallBox = (x, z, w, d, rot) => addCollider({ x, z, w, d, rot: -rot });
  const house = cottage(7, 5.4, 2.7, true), hx = L.x, hz = L.z + 13; at(house, hx, hz, Math.PI);
  wallBox(hx - 3.5, hz, 0.4, 5.4, 0); wallBox(hx + 3.5, hz, 0.4, 5.4, 0); wallBox(hx, hz + 2.7, 7, 0.4, 0);
  { const b = new THREE.Group(); b.add(mesh(box(1.1, 0.35, 2.1), wood, 0, 0.45, 0), mesh(box(1, 0.16, 2), cloth, 0, 0.68, 0), mesh(box(0.7, 0.14, 0.35), M.mat('#e6dcc6'), 0, 0.8, -0.78)); house.add(b); b.position.set(-1.9, 0.05, -0.9);
    house.add(mesh(box(1.6, 0.1, 0.8), wood, 1.9, 1, -1.9)); for (const x of [1.3, 2.5]) house.add(mesh(box(0.1, 0.8, 0.6), wood, x, 0.6, -1.9)); for (let i = 0; i < 5; i++) house.add(mesh(cyl(0.07, 0.09, 0.2 + (i % 3) * 0.06), i % 2 ? M.mat('#4d7a68') : M.mat('#8a5a3a'), 1.3 + i * 0.28, 1.15, -1.9)); for (let i = 0; i < 6; i++) house.add(mesh(new THREE.ConeGeometry(0.1, 0.4, 5), M.mat(['#6f7d3c', '#8a6a7c', '#a08a40'][i % 3]), -2.6 + i, 2.6, -1.4));
    house.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), M.glow('#ffcf8a', 2.4), 0.2, 2.4, 0.4)); } const lamp = new THREE.PointLight('#ffb870', 26, 13, 1.6); lamp.position.set(hx, ground(hx, hz) + 2.4, hz - 0.6); scene.add(lamp);
  [[-17, -3, Math.PI / 2, 5, 4.4], [16, -2, -Math.PI / 2, 5.4, 4.6], [-15, 12, Math.PI * 0.7, 4.6, 4.2], [15, 12, -Math.PI * 0.72, 5, 4.4]].forEach(([dx, dz, r, w, d]) => { at(cottage(w, d, 2.5, false), L.x + dx, L.z + dz, r); wallBox(L.x + dx, L.z + dz, w, d, r); });
  // the fire in the middle, logs to sit on, the woodcutter's block and stack
  const fire = new THREE.Group(); for (let i = 0; i < 8; i++) fire.add(mesh(new THREE.IcosahedronGeometry(0.22, 0), stone, C(i * 0.785) * 0.85, 0.1, S(i * 0.785) * 0.85)); for (let i = 0; i < 4; i++) { const q = mesh(cyl(0.07, 0.08, 1.1, 5), dark, 0, 0.22, 0); q.rotation.set(1.2, i * 1.57, 0); fire.add(q); }
  const flames = [0, 1, 2].map((i) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.26 - i * 0.06, 0.8 - i * 0.12, 5), M.glow(['#ff7a2a', '#ffb04a', '#ffe09a'][i], 2.2)); f.position.y = 0.5; fire.add(f); return f; }); at(fire, L.x, L.z); addCollider({ x: L.x, z: L.z, r: 0.8 });
  const fl = new THREE.PointLight('#ff9a4a', 34, 17, 1.6); fl.position.set(L.x, ground(L.x, L.z) + 1.3, L.z); scene.add(fl);
  [[2.6, 0.4, 0.3], [-2.4, 1, 2.2], [0.4, -2.7, 1.5]].forEach(([x, z, r]) => { const q = mesh(cyl(0.24, 0.26, 1.7, 7), wood); q.rotation.set(0, r, Math.PI / 2); q.position.set(L.x + x, ground(L.x + x, L.z + z) + 0.24, L.z + z); root.add(q); });
  const yard = { x: L.x + 9, z: L.z - 11 }; { const g = new THREE.Group(); g.add(mesh(cyl(0.42, 0.46, 0.6, 9), wood, 0, 0.3, 0)); for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const q = mesh(cyl(0.16, 0.16, 1.2, 6), i % 2 ? wood : dark, 2.6 + (i + r / 2) * 0.33, 0.18 + r * 0.29, -0.4); q.rotation.x = Math.PI / 2; g.add(q); } at(g, yard.x, yard.z); addCollider({ x: yard.x, z: yard.z, r: 0.5 }); }
  // a fence that shows where the light stops
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, x = L.x + C(a) * 25, z = L.z + S(a) * 25; if (G.pathDist(x, z) < 4.5 || (a > 1.7 && a < 2.4)) continue; const p = new THREE.Group(); p.add(mesh(cyl(0.07, 0.09, 1.1, 5), dark, 0, 0.5, 0), mesh(box(0.06, 0.09, 4), wood, 0, 0.75, 1.9)); at(p, x, z, -a); }

  /* ───── the people ───── */
  const maren = npc('st-maren', 'Maren', { skin: '#c98d5e', hair: 'bun', hairCol: '#5a4a44', outfit: 'robe', outCol: '#4d5a3a', trim: '#e6dcc6', eyes: 'soft' }, 'Human', L.x + 1.2, L.z + 11, Math.PI, 'st:maren'), dun = npc('st-dunstan', 'Dunstan', { skin: '#d9a77a', hair: 'crop', hairCol: '#7a3b22', outfit: 'leather', outCol: '#5a4028', trim: '#a08a60', eyes: 'fierce' }, 'Human', yard.x - 1.4, yard.z + 0.6, -2.2, 'st:dunstan');
  npc('st-osk', 'Old Osk', { skin: '#b98a68', hair: 'none', outfit: 'coat', outCol: '#4a4a55', trim: '#8a8a90', eyes: 'sleepy' }, 'Human', L.x - 2.6, L.z - 1.4, 0.9, 'st:osk');
  const look = (globalThis.ELY_TRADE || {}).TRADER ? globalThis.ELY_TRADE.TRADER.look : {}, CART = { x: -231, z: 56 }, pell = npc('st-pell', 'Pell', look, 'Human', CART.x + 2.2, CART.z + 0.8, 1.2, 'st:pell');
  const cart = new THREE.Group(); { cart.add(mesh(box(1.7, 0.14, 2.9), wood, 0, 0.85, 0)); for (const s of [-1, 1]) { cart.add(mesh(box(0.08, 0.5, 2.9), wood, s * 0.85, 1.1, 0)); for (const z of [-0.85, 0.85]) { const w = mesh(new THREE.TorusGeometry(0.48, 0.07, 5, 14), dark, s * 1, 0.5, z); w.rotation.y = Math.PI / 2; cart.add(w); for (let k = 0; k < 3; k++) { const q = mesh(box(0.05, 0.9, 0.06), dark, s * 1, 0.5, z); q.rotation.x = k * 1.05; cart.add(q); } } cart.add(mesh(box(0.07, 0.07, 1.9), dark, s * 0.4, 0.8, 2.3)); }
    [['#8a2330', -0.4, 0.4], ['#c9b27a', 0.35, 0.7], ['#4d7a68', -0.2, -0.5], ['#6b4a2b', 0.3, -0.8]].forEach(([c, x, z], i) => cart.add(mesh(box(0.7, 0.5 + (i % 2) * 0.2, 0.65), M.mat(c), x, 1.2, z)));
    const goat = M.beast('goat', 'goats', '#d8d0c0', 'normal'); goat.position.z = 3; cart.add(goat); cart.userData.goat = goat; }
  at(cart, CART.x, CART.z, Math.atan2(-240 - CART.x, 40 - CART.z)); const off = (e, h) => { e.hidden = h; e.model.visible = !h; };

  /* ───── Wren ───── */
  const wren = { m: M.humanoid(WREN, 'Human', { height: 1.12 }), st: { speed: 0 }, mode: 'bed', x: 0, z: 0, yaw: 0, k: 0 }; { const b = new THREE.Group(); b.add(mesh(box(0.2, 0.07, 0.05), red, -0.09, 0, 0), mesh(box(0.2, 0.07, 0.05), red, 0.09, 0, 0)); b.position.set(0, 1.07, -0.09); wren.m.add(b); } scene.add(wren.m);
  const giantLook = Object.assign({}, WREN, { skin: '#b9a6d8', hairCol: '#5a3a6a', eyes: 'glow', eyeCol: '#e6b8ff', outCol: '#5e2f44' });
  function monsterModel() { const m = M.humanoid(giantLook, 'Human', { height: 2.7 }), u = m.userData; if (u.arms) u.arms.forEach((a) => a.sh.scale.setScalar(1.35)); if (u.head) u.head.scale.setScalar(1.25); const b = new THREE.Group(); b.add(mesh(box(0.34, 0.12, 0.07), red, -0.15, 0, 0), mesh(box(0.34, 0.12, 0.07), red, 0.15, 0, 0)); b.position.set(0, 2.62, -0.2); m.add(b); return m; } // the same coat, the same ribbon
  function wrenTick(dt) {
    const w = wren, m = w.m; m.visible = w.mode !== 'gone'; if (w.mode === 'gone') return; const y = ground(w.x, w.z);
    if (w.mode === 'bed') { const bx = hx + 1.9, bz = hz + 0.9; m.position.set(bx, ground(bx, bz) + 0.86, bz + 0.95); m.rotation.set(-Math.PI / 2, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = 0; m.scale.y = 1 + S(t * 2.3) * 0.006; w.st.speed = 0; M.animate(m, dt, w.st); return; }
    m.scale.y = 1; m.rotation.order = 'XYZ'; if (w.to) { const dx = w.to[0] - w.x, dz = w.to[1] - w.z, d = Math.hypot(dx, dz); if (d < 0.4) { w.to = null; w.st.speed = 0; if (w.then) { const f = w.then; w.then = null; f(); } } else { const v = Math.min(d, w.v * dt); w.x += dx / d * v; w.z += dz / d * v; w.yaw = Math.atan2(dx, dz); w.st.speed = w.v; } } else if (w.mode === 'up') { const d = Math.hypot(player.pos.x - w.x, player.pos.z - w.z); if (d < 9) w.yaw = Math.atan2(player.pos.x - w.x, player.pos.z - w.z); }
    m.position.set(w.x, y + (w.lift || 0), w.z); m.rotation.set(0, w.yaw, 0); M.animate(m, dt, w.st); const u = m.userData; if (w.mode === 'storm' && u.arms) u.arms.forEach((a, i) => { a.sh.rotation.x = -2.4 + S(t * 1.3 + i) * 0.1; a.sh.rotation.z = (i ? 1 : -1) * 0.5; });
  }

  /* ───── the old ent, asleep ───── */
  const SLEEP = { x: GL.x - 5, z: GL.z - 6 }; let ent = null, entK = 0;
  function sleeper(show) { if (show && !ent) { ent = { m: M.beast('Old Hollowbark', 'ents', '#7d9a5c', 'normal'), st: { speed: 0, sleep: 1 } }; ent.m.scale.setScalar(1.5); scene.add(ent.m); entK = 0; ent.m.position.set(SLEEP.x, ground(SLEEP.x, SLEEP.z) - 1.1, SLEEP.z); ent.m.rotation.y = Math.atan2(GL.x + 10 - SLEEP.x, GL.z + 14 - SLEEP.z); } else if (!show && ent) { scene.remove(ent.m); ent = null; } }
  { for (let i = 0; i < 9; i++) { const a = i * 0.7, q = mesh(new THREE.DodecahedronGeometry(0.7 + G.hash2(i, 5) * 0.5, 0), stone); const x = GL.x + C(a) * 15.5, z = GL.z + S(a) * 15.5; if (G.pathDist(x, z) < 3.5) continue; q.position.set(x, ground(x, z) + 0.3, z); q.scale.y = 1.7; q.rotation.y = i; root.add(q); addCollider({ x, z, r: 0.8 }); } }
  const leaf = new THREE.Group(); { const sh = new THREE.Shape(); sh.moveTo(0, -0.42); sh.quadraticCurveTo(0.34, -0.05, 0, 0.46); sh.quadraticCurveTo(-0.34, -0.05, 0, -0.42); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), new THREE.MeshStandardMaterial({ color: '#d9e88a', emissive: '#b9d84a', emissiveIntensity: 1.1, side: THREE.DoubleSide })); const v = new THREE.Mesh(box(0.012, 0.86, 0.01), M.mat('#7a8a3a')); leaf.add(m, v); const l = new THREE.PointLight('#d6f08a', 14, 9, 1.6); leaf.add(l); leaf.visible = false; scene.add(leaf); }
  const iLeaf = { kind: 'story', x: 0, z: 0, r: 4, label: null, act: () => { if (!iLeaf.label) return; iLeaf.label = null; leaf.visible = false; sound({ k: 'chime', n: 4 }); emit('story', { k: 'leaf' }); } }; INTER.push(iLeaf);
  const iEnt = { kind: 'story', x: SLEEP.x + 1.5, z: SLEEP.z + 2, r: 7, label: null, act: () => emit('story', { k: 'wake-ent' }) }; INTER.push(iEnt);

  /* ───── the storm ───── */
  const TRAIL = [[hx + 5.5, hz - 7], [hx + 7.5, hz + 0.5], [hx + 4, hz + 8], [-217, 152], [-229, 160], [-244, 177], [-254, 197]], FIELD = { x: -261, z: 216 }; let stormT = 0, storming = 0, trailI = -1;
  const strips = TRAIL.map(([x, z]) => { const g = new THREE.Group(); g.add(mesh(cyl(0.03, 0.05, 1.3, 5), dark, 0, 0.6, 0)); const r = mesh(box(0.5, 0.09, 0.02), red, 0.25, 1.15, 0); g.add(r); g.userData.r = r; at(g, x, z); g.visible = false; return g; });
  /* one lamp for all the ribbons, always in the scene: the number of lights must never change while you play, or every material on the screen is built again and the game stops for most of a second */
  const ribbonLamp = new THREE.PointLight('#ff8a70', 0, 7, 1.6); scene.add(ribbonLamp);
  function ribbonLit() { const s = step === 'storm' ? strips[trailI] : null; ribbonLamp.intensity = s ? 5 : 0; if (s) ribbonLamp.position.set(s.position.x, s.position.y + 1.3, s.position.z); }
  function stormTick(dt) { ribbonLit(); // it comes through the village as a wave, and goes on (storm3d.js)
    storming += ((stormOn ? 1 : 0) - storming) * Math.min(1, dt * 0.6); sky.storm = storming > 0.01 ? storming : 0; const v = stormOn === 2 ? 2 : 0; if (v !== stormT) { stormT = v; storm.on(v, { every: 8, first: 0.5, from: 110, floor: 0.25, dir: 0.5 }); }
  }
  let stormOn = 0;

  /* ───── the Heart ───── she has been sitting under the great tree since the storm. To stand beside her: stay close, and jump the waves that come off her */
  const HT = { x: G.TREE.x - 58, z: G.TREE.z + 34 }, kitS = () => { const s = me && me.kit && me.kit.story; return s || {}; }, waiting = () => { const s = kitS(); return !!(s.paid && s.paid.king || s.skipped) && !s.home; };
  let big = null, bigK = 0, stand = null; const waveM = new THREE.MeshBasicMaterial({ color: '#d9b4ff', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), wave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.55, 56, 1, true), waveM); wave.visible = false; scene.add(wave); let wr = 0;
  const iHeart = { kind: 'story', x: HT.x, z: HT.z, r: 7, label: null, act: () => emit('story', { k: 'heart' }) }; INTER.push(iHeart); const iWren = { kind: 'npc', x: 0, z: 0, r: 3, label: null, act: () => emit('talk', 'st:wren') }; INTER.push(iWren);
  function heartTick(dt) {
    const d = Math.hypot(player.pos.x - HT.x, player.pos.z - HT.z), here = d < 190 && waiting(); iHeart.label = here && !stand ? 'Wren' : null; if (!here && !stand) { if (big) { scene.remove(big.m); big = null; } return; }
    if (!big) { const m = monsterModel(); scene.add(m); big = { m, st: { speed: 0, crouch: 1 } }; } bigK += dt; const y = ground(HT.x, HT.z), left = stand ? clamp(stand.left / stand.of, 0, 1) : 1, sc = 0.45 + 0.55 * left; big.m.scale.setScalar(sc); big.m.position.set(HT.x, y - (stand ? 0 : 0.55) + S(bigK * 0.7) * 0.03, HT.z); big.m.rotation.y = d < 30 ? Math.atan2(player.pos.x - HT.x, player.pos.z - HT.z) : 1.2; M.animate(big.m, dt * 0.6, big.st);
    if (!stand) return; const near = d < 7.5; stand.t += dt; if (player.dead) { const f = stand.done; stand = null; stormOn = 0; wave.visible = false; step = null; sky.hold = null; f(false); return; }
    if (near) { stand.left -= dt; if (!stand.safe) player.hp = Math.max(1, player.hp - player.maxHp * 0.006 * dt); if (Math.random() < dt * 9) { const a = Math.random() * 6.28; MF.ember(HT.x + C(a) * 0.8, y + 1 + Math.random() * 1.6, HT.z + S(a) * 0.8, (player.pos.x - HT.x) * 0.9, 0.6, (player.pos.z - HT.z) * 0.9, 1.1, 0.16, 0.2, new THREE.Color('#d9b4ff'), 0.5, 0, 0.5, new THREE.Color('#ffffff')); } }
    if (!wave.visible && (stand.next -= dt) <= 0) { wave.visible = true; wr = 1; stand.next = 2.2 + 2.6 * left; sound({ k: 'thunder', pos: new THREE.Vector3(HT.x, y, HT.z) }); shakeIt(0.12); { const bx = HT.x + (Math.random() - 0.5) * 26, bz = HT.z + (Math.random() - 0.5) * 26; storm.burst(bx, ground(bx, bz) + 0.5, bz, 9000, 2.2); } }
    if (wave.visible) { const was = wr; wr += dt * 8.5; wave.scale.set(wr, 1, wr); wave.position.set(HT.x, y + 0.3, HT.z); waveM.opacity = 0.85 * (1 - wr / 17); if (was < d && wr >= d && !player.dead) { if (player.pos.y - ground(player.pos.x, player.pos.z) < 0.45) { const h = Math.round(player.maxHp * 0.1); player.hp = Math.max(0, player.hp - h); emit('hurt', h); emit('float', { text: 'the weight of it', pos: player.pos.clone().setY(player.pos.y + 2), col: '#d9b4ff' }); knock(player, new THREE.Vector3(player.pos.x - HT.x, 0, player.pos.z - HT.z).normalize(), 6); if (player.hp <= 0) { player.hp = 1; stand.down = (stand.down || 0) + 1; if (stand.down > 2) { const f = stand.done; stand = null; stormOn = 0; wave.visible = false; step = null; sky.hold = null; f(false); return; } player.hp = player.maxHp * 0.35; emit('story', { k: 'heart-down', n: stand.down }); } } else sound({ k: 'chime', n: 3 }); } if (wr > 17) wave.visible = false; }
    emit('story', { k: 'heart-time', left: stand.left, near }); if (stand.left <= 0) { const f = stand.done; stand = null; stormOn = 0; wave.visible = false; step = null; sky.hold = null; MF.screenFlash(0.95); shakeIt(0.6); scene.remove(big.m); big = null; const w = wren; w.mode = 'up'; w.x = HT.x; w.z = HT.z; w.lift = 0; w.yaw = 0; w.away = 1; f(true); }
  }

  /* ───── moving the story along ───── */
  const HOLD = { stand: 0.74, wake: 0.36, arms: 0.38, road: 0.41, ent: 0.45, leaf: 0.5, storm: 0.74, wren: 0.76, road2: 0.045, king: 0.09 };
  function set(id) { // the world as it is at this chapter
    step = id; sky.hold = id ? HOLD[id] : null; const W = wren; iLeaf.label = null; leaf.visible = false; if (id !== 'storm' && id !== 'wren') stormOn = 0; strips.forEach((s) => { s.visible = false; });
    W.to = null; W.lift = 0; W.mode = !id || id === 'wake' || id === 'arms' || id === 'road' || id === 'ent' || id === 'leaf' ? (id ? 'bed' : 'gone') : 'gone'; sleeper(id === 'wake' || id === 'arms' || id === 'road' || id === 'ent'); iEnt.label = id === 'ent' ? 'Wake the old ent' : null;
    off(maren, false); off(pell, id !== 'road2'); cart.visible = id === 'road2'; if (id === 'storm') { stormOn = 2; trailI = 0; strips[0].visible = true; W.mode = 'storm'; W.x = FIELD.x; W.z = FIELD.z; W.yaw = 0.4; } if (id === 'wren') { W.mode = 'storm'; W.x = FIELD.x; W.z = FIELD.z; stormOn = 1; }
  }
  const api = {
    set, get step() { return step; }, FIELD, TRAIL, CART, SLEEP, maren, dunstan: dun, wren,
    get trail() { return trailI; }, target() { return trailI >= 0 && trailI < TRAIL.length ? { x: TRAIL[trailI][0], z: TRAIL[trailI][1] } : { x: FIELD.x, z: FIELD.z }; },
    heal() { wren.mode = 'up'; wren.x = hx + 1.2; wren.z = hz - 2.2; wren.yaw = Math.PI; wren.v = 3.2; wren.to = [L.x + 1.9, L.z + 2]; sound({ k: 'chime', n: 6 }); }, storm(v) { stormOn = v; }, wrenGone() { wren.mode = 'gone'; }, HEART: HT, get standing() { return !!stand; }, stand(done) { step = 'stand'; sky.hold = 0.74; stormOn = 1; stand = { left: 48, of: 48, t: 0, next: 2.5, done }; }, homeNow() { const w = wren; w.away = 0; w.mode = 'up'; w.x = hx - 1.4; w.z = hz - 5; w.yaw = Math.PI; },
    fight(who, src) { let f; if (who === 'wren') { f = spawnFoe(src, 'story', { kind: 'story', who }, { model: monsterModel(), H: 2.7, r: 0.7 }); f.closeIn = true; f.mass = 160; f.pos.set(wren.x, ground(wren.x, wren.z), wren.z); wren.mode = 'gone'; }
      else if (who === 'ent') { f = spawnFoe(src, 'story', { kind: 'story', who }, { H: 6.4, r: 1.5 }); f.model.scale.setScalar(1.5); f.mass = 5200; f.pos.set(SLEEP.x, ground(SLEEP.x, SLEEP.z), SLEEP.z); sleeper(false); iEnt.label = null; MF.quake(SLEEP.x, SLEEP.z, 9000, 6); shakeIt(0.5); }
      else { f = spawnFoe(src, 'story', { kind: 'story', who }); const a = Math.atan2(player.pos.x - L.x, player.pos.z - L.z); f.pos.set(player.pos.x + S(a) * 11, 0, player.pos.z + C(a) * 11); f.pos.y = ground(f.pos.x, f.pos.z); f.mass = 180; }
      f.home = { x: f.pos.x, z: f.pos.z }; f.yaw = f.vyaw = Math.atan2(player.pos.x - f.pos.x, player.pos.z - f.pos.z); return bout(f); },
    get leafAt() { return leaf.visible ? { x: leaf.position.x, z: leaf.position.z } : null; },
    dropLeaf() { iLeaf.x = GL.x; iLeaf.z = GL.z; leaf.position.set(GL.x, ground(GL.x, GL.z) + 5, GL.z); leaf.visible = true; sleeper(false); iEnt.label = null; api._fall = 1; }, wakeAgain() { if (step === 'ent' && !leaf.visible) { sleeper(true); iEnt.label = 'Wake the old ent'; } },
    change(then) { // the storm goes into her
      stormOn = 1; const W = wren; W.mode = 'storm'; api._ch = { t: 0, then }; }, flee(from) { const m = monsterModel(); scene.add(m); api._run = { m, x: from.x, z: from.z, t: 0, st: { speed: 0 } }; },
    tick(dt) {
      t += dt; const d = Math.hypot(player.pos.x - L.x, player.pos.z - L.z), near = d < 190 || Math.hypot(player.pos.x - GL.x, player.pos.z - GL.z) < 120; root.visible = d < 420; wren.m.visible = false; if (step || storming > 0.01) stormTick(dt); heartTick(dt); if (!step && kitS().home && wren.mode === 'gone') api.homeNow(); iWren.label = wren.mode === 'up' && !step && !wren.away ? 'Talk to Wren' : null; iWren.x = wren.x; iWren.z = wren.z; if (wren.away) wrenTick(dt); if (!near) return;
      flames.forEach((f, i) => { f.scale.set(1 + S(t * 9 + i) * 0.12, 1 + S(t * 13 + i * 2) * 0.2, 1); }); fl.intensity = (storming > 0.4 ? 6 : 34) * (0.9 + S(t * 11) * 0.1);
      wrenTick(dt); if (cart.visible) M.animate(cart.userData.goat, dt, cart.userData.gst || (cart.userData.gst = { speed: 0 }));
      if (ent) { entK += dt; ent.m.position.y = ground(SLEEP.x, SLEEP.z) - 1.1 + S(t * 0.8) * 0.12; if ((ent.zz = (ent.zz || 0) - dt) < 0) { ent.zz = 7.85; if (Math.hypot(player.pos.x - SLEEP.x, player.pos.z - SLEEP.z) < 70) sound({ k: 'growl', fam: 'ents', pos: ent.m.position }); } /* it snores */ M.animate(ent.m, dt * 0.25, ent.st); }
      if (leaf.visible) { const gy = ground(leaf.position.x, leaf.position.z) + 1.15; if (leaf.position.y > gy) { leaf.position.y -= dt * 2; leaf.position.x += S(t * 2) * dt * 0.8; } if (leaf.position.y < gy + 1.4 && !iLeaf.label) { iLeaf.x = leaf.position.x; iLeaf.z = leaf.position.z; iLeaf.label = 'Take the leaf'; } if (iLeaf.label && Math.hypot(player.pos.x - leaf.position.x, player.pos.z - leaf.position.z) < 1.7 && !player.dead) iLeaf.act(); leaf.rotation.set(S(t * 1.7) * 0.5, t * 0.9, C(t * 1.3) * 0.4); }
      if (step === 'storm') { if (trailI < TRAIL.length) { const q = TRAIL[trailI]; strips[trailI].userData.r.rotation.y = S(t * 7) * 0.5; if (Math.hypot(player.pos.x - q[0], player.pos.z - q[1]) < 3.2) { sound({ k: 'chime', n: trailI }); trailI++; if (strips[trailI]) strips[trailI].visible = true; emit('story', { k: 'trail', n: trailI }); } } else if (Math.hypot(player.pos.x - FIELD.x, player.pos.z - FIELD.z) < 9) { stormOn = 1; emit('story', { k: 'found' }); } }
      if (api._ch) { const c = api._ch; c.t += dt; wren.lift = clamp((c.t - 0.6) / 2.4, 0, 1) * 1.7; wren.m.scale.setScalar(1 + clamp((c.t - 2) / 1.4, 0, 1) * 1.1); if (c.t > 0.6 && !c.a) { c.a = 1; storm.wave({ from: 60, floor: 0.25, dir: 0.5 }); storm.burst(wren.x + 1.4, ground(wren.x, wren.z) + 1.2, wren.z, 4000, 0.9); } if (c.t > 1.7 && !c.b) { c.b = 1; storm.burst(wren.x, ground(wren.x, wren.z) + 2.4, wren.z, 9000, 1.4); } if (c.t > 3.5) { api._ch = null; wren.m.scale.setScalar(1); wren.lift = 0; MF.screenFlash(0.95); shakeIt(0.7); c.then(); } }
      if (api._run) { const r = api._run; r.t += dt; const g = r.t > 2.6; r.st.speed = g ? 9 : 0; if (g) { r.x += dt * 10; r.z -= dt * 3; } r.m.position.set(r.x, ground(r.x, r.z), r.z); r.m.rotation.y = g ? 1.86 : Math.atan2(player.pos.x - r.x, player.pos.z - r.z); M.animate(r.m, dt, r.st); if (!g && r.m.userData.chest) r.m.userData.chest.rotation.x = 0.6; if (r.t > 8) { scene.remove(r.m); api._run = null; } }
    }
  };
  set(null); return api;
}
