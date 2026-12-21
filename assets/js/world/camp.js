/* Camps, in the world: the fire (stones, logs, embers, flames sized by its power, smoke, its light), the lean-to or the
   hide tent, the bedroll, and the deadwood lying under the trees. And the body's heat, every frame: the air around you,
   the wind, the fires and the bodies near you, wet clothes, what you are doing; the core temperature drifts by the net
   watts over the body's heat capacity, and the ready store drains by the metabolic watts.
   The rules and numbers are elysium-camp.js's (ELY_CAMP); this file runs them per frame and draws them.
   Pooled: at most 8 camps drawn, 2 fire lights, 24 piles of deadwood; nothing is allocated per frame. */
import * as THREE from 'three';

const CR = () => window.ELY_CAMP;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const MAX_CAMPS = 8, MAX_PILES = 24, LIGHTS = 2;

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export function createCamp(o) {
  const { scene, G, player, me, inter, dig, combat, bodies } = o;
  const ground = (x, z) => (dig && dig.drawnGround ? dig.drawnGround(x, z) : G.height(x, z));

  /* ───── shared geometry and materials ───── */
  const stoneG = new THREE.DodecahedronGeometry(0.1, 0), logG = new THREE.CylinderGeometry(0.045, 0.06, 0.62, 6);
  const stoneM = new THREE.MeshStandardMaterial({ color: '#4a4650', roughness: 0.95 }), logM = new THREE.MeshStandardMaterial({ color: '#3d2a1c', roughness: 0.9 });
  const charM = new THREE.MeshStandardMaterial({ color: '#141010', roughness: 1 });
  const emberG = new THREE.CircleGeometry(0.26, 12).rotateX(-Math.PI / 2);
  const emberM = new THREE.MeshStandardMaterial({ color: '#160a06', emissive: new THREE.Color('#ff4a12'), emissiveIntensity: 1.4, roughness: 1 });
  const ashM = new THREE.MeshStandardMaterial({ color: '#3a3634', roughness: 1 });
  const flameG = new THREE.ConeGeometry(0.11, 1, 8, 1, true).translate(0, 0.5, 0);
  const flameM = new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const coreM = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const smokeG = new THREE.IcosahedronGeometry(0.18, 0);
  const smokeM = new THREE.MeshBasicMaterial({ color: '#5a5660', transparent: true, opacity: 0.22, depthWrite: false });
  const poleG = new THREE.CylinderGeometry(0.04, 0.05, 1, 5).translate(0, 0.5, 0), poleM = new THREE.MeshStandardMaterial({ color: '#4b3624', roughness: 0.9 });
  const boughG = new THREE.BoxGeometry(0.5, 0.04, 0.9), boughM = new THREE.MeshStandardMaterial({ color: '#23402c', roughness: 0.95 });
  const hideM = new THREE.MeshStandardMaterial({ color: '#7d5e40', roughness: 0.85, side: THREE.DoubleSide });
  const bedG = new THREE.BoxGeometry(0.72, 0.08, 1.85), bedM = new THREE.MeshStandardMaterial({ color: '#6a2e28', roughness: 0.95 });
  const rollG = new THREE.CylinderGeometry(0.12, 0.12, 0.72, 8).rotateZ(Math.PI / 2);
  // the tent: a prism of hide, open at the front
  const tentG = (() => {
    const L = 2.2, W = 0.85, H = 1.25, v = [-W, 0, 0, 0, H, 0, 0, H, L, -W, 0, 0, 0, H, L, -W, 0, L, W, 0, 0, W, 0, L, 0, H, L, W, 0, 0, 0, H, L, 0, H, 0, -W, 0, 0, W, 0, 0, 0, H, 0];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g.translate(0, 0, -L / 2);
  })();

  /* ───── a drawn camp ───── */
  const drawn = new Map(); // id -> { g, sig, fire parts, smoke }
  function build(cp) {
    const g = new THREE.Group(), h = hash(String(cp.id)), ang = (h % 628) / 100, yx = cp.x, yz = cp.z, y0 = ground(yx, yz);
    g.position.set(yx, y0, yz);
    // the ring of stones and the logs
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, s = new THREE.Mesh(stoneG, stoneM); s.position.set(Math.cos(a) * 0.4, 0.04, Math.sin(a) * 0.4); s.rotation.set(a, a * 2, 0); s.scale.setScalar(0.8 + ((h >> i) & 3) * 0.15); s.castShadow = true; g.add(s); }
    const logs = new THREE.Group(); g.add(logs);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, l = new THREE.Mesh(logG, i % 2 ? logM : charM); l.position.set(Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14); l.rotation.set(0, -a, 0); l.rotateZ(0.62); l.castShadow = true; logs.add(l); }
    const ember = new THREE.Mesh(emberG, emberM.clone()); ember.position.y = 0.03; g.add(ember);
    const flames = new THREE.Group(); g.add(flames);
    for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(flameG, i ? flameM : coreM); f.position.set((i - 1) * 0.07, 0.05, ((i * 7) % 3 - 1) * 0.06); f.scale.set(i ? 1 : 0.6, 0.4, i ? 1 : 0.6); flames.add(f); }
    const smoke = []; for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(smokeG, smokeM.clone()); s.visible = false; s.userData.t = i / 7; g.add(s); smoke.push(s); }
    // shelter, set back from the fire with its open side towards it
    const sx = Math.cos(ang) * 1.9, sz = Math.sin(ang) * 1.9, face = Math.atan2(-sx, -sz);
    if (cp.shelter === 'leanto') {
      const L = new THREE.Group(); L.position.set(sx, ground(yx + sx, yz + sz) - y0, sz); L.rotation.y = face; g.add(L);
      for (const px of [-1.1, 1.1]) { const p = new THREE.Mesh(poleG, poleM); p.position.set(px, 0, 0); p.scale.y = 1.4; L.add(p); }
      const ridge = new THREE.Mesh(poleG, poleM); ridge.rotation.z = Math.PI / 2; ridge.position.set(1.2, 1.35, 0); ridge.scale.y = 2.4; L.add(ridge);
      for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(poleG, poleM); const x = -1.05 + i * 0.26; b.position.set(x, 0, -1.55); b.rotation.x = 0.72; b.scale.y = 2.05; b.castShadow = true; L.add(b); }
      for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(boughG, boughM); b.position.set(-0.9 + i * 0.45, 0.72, -0.78); b.rotation.x = 0.85 + ((h >> i) & 1) * 0.08; b.rotation.y = ((h >> (i + 3)) & 3) * 0.08 - 0.12; b.castShadow = true; L.add(b); }
    } else if (cp.shelter === 'tent') {
      const T = new THREE.Mesh(tentG, hideM); T.position.set(sx * 1.25, ground(yx + sx * 1.25, yz + sz * 1.25) - y0, sz * 1.25); T.rotation.y = face; T.castShadow = true; g.add(T);
      const p = new THREE.Mesh(poleG, poleM); p.scale.y = 1.3; p.position.copy(T.position).add(new THREE.Vector3(Math.sin(face) * 1.1, 0, Math.cos(face) * 1.1)); g.add(p);
    }
    if (cp.bed) {
      const bx = cp.shelter ? sx * (cp.shelter === 'tent' ? 1.25 : 1.05) : sx * 0.7, bz = cp.shelter ? sz * (cp.shelter === 'tent' ? 1.25 : 1.05) : sz * 0.7;
      const B = new THREE.Group(); B.position.set(bx, ground(yx + bx, yz + bz) - y0 + 0.04, bz); B.rotation.y = face + Math.PI / 2; g.add(B);
      const m = new THREE.Mesh(bedG, bedM); m.rotation.y = Math.PI / 2; m.receiveShadow = true; B.add(m);
      const r = new THREE.Mesh(rollG, bedM); r.rotation.y = Math.PI / 2; r.position.set(-0.85, 0.08, 0); B.add(r);
    }
    scene.add(g);
    return { g, logs, ember, flames, smoke, own: [ember.material].concat(smoke.map((s) => s.material)), sig: sigOf(cp), seed: h, phase: (h % 1000) / 160 };
  }
  const sigOf = (cp) => [cp.x, cp.z, cp.shelter || '', cp.bed ? 1 : 0].join('|');
  function drop(id) { const d = drawn.get(id); if (!d) return; scene.remove(d.g); d.own.forEach((m) => m.dispose()); drawn.delete(id); }

  /* ───── fire light: a small pool of point lights, moved to the nearest lit fires ───── */
  const lights = [];
  for (let i = 0; i < LIGHTS; i++) { const l = new THREE.PointLight('#ff8a3a', 0, 26, 2); l.castShadow = false; scene.add(l); lights.push(l); }

  /* ───── the camps known: your own (from your sheet) and everyone else’s (from the realm’s list) ───── */
  let others = []; // raw camp rows { id, alias, kit: { camp } } from the roster
  let list = [];   // campView with id, alias, mine
  function refresh() {
    const C = CR(); if (!C) return;
    const now = Date.now(), rows = others.filter((r) => String(r.id) !== String(me.id)).concat([{ id: me.id, alias: me.alias, kit: { camp: me.kit && me.kit.camp } }]);
    list = C.camps(rows, now).map((v) => Object.assign(v, { mine: String(v.id) === String(me.id) }));
    list.sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z));
    const keep = new Set(list.slice(0, MAX_CAMPS).map((c) => String(c.id)));
    for (const id of Array.from(drawn.keys())) if (!keep.has(id)) drop(id);
    for (const cp of list.slice(0, MAX_CAMPS)) { const id = String(cp.id), d = drawn.get(id); if (d && d.sig !== sigOf(cp)) drop(id); if (!drawn.has(id)) drawn.set(id, build(cp)); }
  }
  function setCamps(rows) { others = (rows || []).filter((r) => r && r.kit && r.kit.camp).map((r) => ({ id: r.id, alias: r.alias, kit: { camp: r.kit.camp } })); refresh(); }

  /* ───── deadwood under the trees ───── */
  const stickG = new THREE.CylinderGeometry(0.035, 0.05, 1, 5).rotateZ(Math.PI / 2), stickM = new THREE.MeshStandardMaterial({ color: '#5a4430', roughness: 0.95 });
  const logBigG = new THREE.CylinderGeometry(0.11, 0.14, 1.6, 7).rotateZ(Math.PI / 2);
  const piles = [];
  for (let i = 0; i < MAX_PILES; i++) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(stickG, stickM); s.castShadow = false; g.add(s); }
    const big = new THREE.Mesh(logBigG, logM); g.add(big);
    piles.push({ g, key: null, kg: 0, x: 0, z: 0 });
  }
  let pileT = 0;
  function takenIn(key, gen) { const c = me.kit && me.kit.gather && me.kit.gather.cells && me.kit.gather.cells[key]; return c && c.gen === gen ? c.kg : 0; }
  function pileTick(dt) {
    pileT -= dt; if (pileT > 0) return; pileT = 0.5;
    const C = CR(); if (!C) return;
    const now = Date.now(), W = C.WCELL, ci = Math.floor(player.pos.x / W), cj = Math.floor(player.pos.z / W), found = [];
    for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) {
      const df = C.deadfall((ci + di + 0.5) * W, (cj + dj + 0.5) * W, now); if (!(df.kg > 0)) continue;
      const left = df.kg - takenIn(df.key, df.gen); if (left > 0.1) found.push({ key: df.key, x: df.x, z: df.z, kg: Math.round(left * 10) / 10, d: Math.hypot(df.x - player.pos.x, df.z - player.pos.z) });
    }
    found.sort((a, b) => a.d - b.d);
    for (let i = 0; i < MAX_PILES; i++) {
      const p = piles[i], f = found[i];
      if (!f) { p.g.visible = false; p.key = null; continue; }
      if (p.key !== f.key || Math.abs(p.kg - f.kg) > 0.05) {
        const h = hash(f.key), n = clamp(Math.round(f.kg / 2.5), 1, 5);
        p.key = f.key; p.kg = f.kg; p.x = f.x; p.z = f.z; p.g.visible = true;
        p.g.position.set(f.x, ground(f.x, f.z) + 0.04, f.z); p.g.rotation.y = (h % 628) / 100;
        p.g.children.forEach((s, j) => {
          if (j === 5) { s.visible = f.kg >= 8; s.position.set(0, 0.08, 0.35); return; }
          s.visible = j < n; s.position.set(((h >> (j * 3)) & 7) / 14 - 0.25, 0.04 + j * 0.035, ((h >> (j * 2 + 1)) & 7) / 14 - 0.25); s.rotation.set(0, ((h >> j) & 15) / 5, ((h >> (j + 4)) & 3) * 0.06); s.scale.set(0.7 + ((h >> (j + 7)) & 3) * 0.25, 1, 1);
        });
      }
    }
  }

  /* ───── prompts ───── */
  // forage: bushes with fruit, tufts with roots, one spot per cell that has any (elysium-camp.js forageAt), gone once picked
  const MAX_BUSH = 16, bushG = new THREE.IcosahedronGeometry(0.45, 0), bushM = new THREE.MeshStandardMaterial({ color: '#2f5a2a', roughness: 0.9, flatShading: true });
  const fruitG = new THREE.SphereGeometry(0.07, 6, 5), fruitM = new THREE.MeshStandardMaterial({ color: '#c23a3a', roughness: 0.5, emissive: '#3a0808' }), rootM = new THREE.MeshStandardMaterial({ color: '#8a6a3c', roughness: 0.9 });
  const bushes = [];
  for (let i = 0; i < MAX_BUSH; i++) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const b = new THREE.Mesh(bushG, bushM); b.scale.set(1, 0.7, 1); b.position.y = 0.3; g.add(b);
    for (let j = 0; j < 6; j++) { const f = new THREE.Mesh(fruitG, fruitM); f.position.set(Math.cos(j * 1.05) * 0.38, 0.32 + (j % 3) * 0.1, Math.sin(j * 1.05) * 0.38); g.add(f); }
    bushes.push({ g, key: null, x: 0, z: 0, id: null });
  }
  const forageEntry = { kind: 'forage', x: 0, z: 0, r: 2.2, label: null, act: () => { if (window.ELY_CAMPUI) window.ELY_CAMPUI.forage(forageEntry.x, forageEntry.z); } };
  let bushT = 0, bushList = [];
  function bushTick(dt) {
    bushT -= dt; if (bushT > 0) return; bushT = 0.7;
    const C = CR(); if (!C || !C.forageAt) return;
    const now = Date.now(), W = C.WCELL, ci = Math.floor(player.pos.x / W), cj = Math.floor(player.pos.z / W), fc = (me.kit && me.kit.gather && me.kit.gather.fcells) || {}, found = [];
    for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) {
      const cx = (ci + di + 0.5) * W, cz = (cj + dj + 0.5) * W, fa = C.forageAt(cx, cz, now); if (!fa.id || fc[fa.key]) continue;
      const h = hash('b' + fa.key + '|' + fa.gen), x = cx + ((h & 255) / 255 - 0.5) * W * 0.6, z = cz + (((h >> 8) & 255) / 255 - 0.5) * W * 0.6;
      found.push({ key: fa.key, id: fa.id, n: fa.n, x, z, d: Math.hypot(x - player.pos.x, z - player.pos.z) });
    }
    found.sort((a, b) => a.d - b.d); bushList = found;
    for (let i = 0; i < MAX_BUSH; i++) {
      const b = bushes[i], f = found[i];
      if (!f) { b.g.visible = false; b.key = null; continue; }
      if (b.key !== f.key) {
        b.key = f.key; b.x = f.x; b.z = f.z; b.id = f.id; b.g.visible = true; b.g.position.set(f.x, ground(f.x, f.z), f.z);
        const fruit = f.id === 'wild fruit'; b.g.children[0].scale.set(fruit ? 1 : 0.55, fruit ? 0.7 : 0.35, fruit ? 1 : 0.55);
        b.g.children.forEach((m, j) => { if (j) { m.material = fruit ? fruitM : rootM; m.visible = j <= (fruit ? 6 : 3); m.position.y = fruit ? 0.32 + (j % 3) * 0.1 : 0.05; } });
      }
    }
  }
  const woodEntry = { kind: 'wood', x: 0, z: 0, r: 2.4, label: null, act: () => { if (window.ELY_CAMPUI) window.ELY_CAMPUI.gather(); } };
  const campEntry = { kind: 'camp', x: 0, z: 0, r: 3.2, label: null, act: () => { if (window.ELY_CAMPUI) window.ELY_CAMPUI.open(); } };
  if (inter) inter.push(woodEntry, campEntry, forageEntry);
  function nearestPile(r) { let best = null, bd = r || 2.4; for (const p of piles) { if (!p.key) continue; const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); if (d < bd) { bd = d; best = p; } } return best ? { key: best.key, x: best.x, z: best.z, kg: best.kg, d: bd } : null; }
  function nearestCamp(r) { let best = null, bd = r || 3.2; for (const c of list) { const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z); if (d < bd) { bd = d; best = c; } } return best ? Object.assign({ d: bd }, best) : null; }

  /* ───── the body ───── */
  const C0 = CR(), kb = (me.kit && me.kit.body) || {};
  const body = { T: kb.T && kb.T > 30 ? kb.T : 37, wet: 0, E: kb.E != null ? kb.E : (C0 ? C0.STORE0 : 8000) };
  let burn = 0, envT = 0, env = null, last = null, eff = { speed: 1, stamina: 1, hp: 0, label: 'warm' }, rest = null;
  function setE(E, since) { if (isFinite(E)) body.E = Math.max(0, E - (since || 0)); }
  function takeBurn() { const b = burn; burn = 0; return b; }
  const bodyList = [];
  function tick(dt) {
    const C = CR(); if (!C) return;
    const now = Date.now();
    envT -= dt;
    if (envT <= 0 || !env) {
      envT = 0.25; refresh();
      bodyList.length = 0; for (const p of (bodies ? bodies() : [])) bodyList.push(p);
      env = C.envAt({ x: player.pos.x, z: player.pos.z, y: player.pos.y, now, M: player.mass, camps: list, bodies: bodyList });
    }
    const M = C.bodyMass(me), clo = C.clothesOf(me), v = player.dead ? 0 : Math.hypot(player.vel.x, player.vel.z);
    const act = { v: rest ? 0 : v, climb: Math.max(0, (player.grade || 0) * v), load: window.ELY_DIG ? window.ELY_DIG.load(me) : 0, fight: combat ? combat() : false, dig: dig && dig.busy ? 100 : 0, swim: !!player.swim, sleep: !!rest };
    const bedHere = !!(rest && rest.bed);
    const st = C.heatStep(body, M, clo, { Ta: env.Ta, wind: env.wind, rad: env.rad, shelterWind: env.shelterWind, dTa: env.dTa, water: !!player.swim, Tw: env.Tw, bed: bedHere }, act, dt);
    if (window.ELY_SYS && window.ELY_SYS.isOwner(me)) { st.T = 37; st.E = body.E; st.wet = 0; }
    body.T = st.T; body.wet = st.wet; burn += Math.max(0, body.E - st.E); body.E = st.E; last = st;
    eff = C.effects(body.T, body.E);
    if (!player.dead) {
      // cold or hunger: breath comes back slower (the world adds 22/s at rest; take a share of it back)
      if (eff.stamina < 1 && player.stamina < 100 && v < 5.5) player.stamina = Math.max(0, player.stamina - (1 - eff.stamina) * 22 * dt);
      if (eff.hp > 0) player.hp -= eff.hp * player.maxHp * dt;
    }
    if (rest) { // sitting by the fire: walking away (or a blow) wakes you
      player.st.crouch = 1;
      if (Math.hypot(player.pos.x - rest.x, player.pos.z - rest.z) > 0.7 || player.dead || (combat && combat())) { const r = rest; rest = null; player.st.crouch = 0; if (o.emit) o.emit('camp-wake', r); }
    }
    pileTick(dt); bushTick(dt); draw(dt, now);
    { const f = bushList.length && Math.hypot(bushList[0].x - player.pos.x, bushList[0].z - player.pos.z) < 2.2 && !rest ? bushList[0] : null;
      if (f) { forageEntry.x = f.x; forageEntry.z = f.z; forageEntry.label = (f.id === 'wild fruit' ? 'Pick wild fruit' : 'Dig up roots') + ' · ' + f.n; } else forageEntry.label = null; }
    // prompts
    const pl = nearestPile(2.4); if (pl && !rest) { woodEntry.x = pl.x; woodEntry.z = pl.z; woodEntry.label = 'Gather deadwood · ' + pl.kg + ' kg here'; } else woodEntry.label = null;
    const cp = nearestCamp(3.2); if (cp && !rest) { campEntry.x = cp.x; campEntry.z = cp.z; campEntry.label = (cp.mine ? 'Your camp' : cp.alias + '’s camp') + (cp.fire.lit ? ' · fire ' + cp.fire.kg + ' kg' : ' · fire out') + ' · B'; } else campEntry.label = null;
  }
  let flick = 0;
  function draw(dt, now) {
    flick += dt;
    const lit = [];
    for (const cp of list) {
      const d = drawn.get(String(cp.id)); if (!d) continue;
      const f = cp.fire, on = f.lit, t = flick + d.phase;
      d.flames.visible = on; d.ember.material.emissiveIntensity = on ? 1.1 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 17.1) : 0;
      d.ember.material.color.set(on ? '#160a06' : '#2a2624');
      d.logs.scale.setScalar(on ? clamp(0.55 + f.kg / 8, 0.55, 1.4) : 0.6);
      if (on) {
        const L = f.flame || 0.2;
        d.flames.children.forEach((m, i) => { const k = 1 + 0.18 * Math.sin(t * (9 + i * 3.1) + i) + 0.1 * Math.sin(t * 23 + i * 2); m.scale.y = L * (i ? 1 : 0.6) * k; m.rotation.y = t * (0.6 + i * 0.3); m.rotation.z = 0.06 * Math.sin(t * 5 + i); });
        lit.push({ cp, d: Math.hypot(cp.x - player.pos.x, cp.z - player.pos.z), y: d.g.position.y });
      }
      // smoke rises at about half a metre a second, spreading and thinning
      for (const s of d.smoke) {
        if (!on) { s.visible = false; continue; }
        s.userData.t += dt / 6; if (s.userData.t > 1) s.userData.t -= 1;
        const u = s.userData.t, y = 0.4 + u * 3.2; s.visible = true;
        s.position.set(Math.sin(u * 5 + d.seed) * 0.15 * (1 + u * 3), y, Math.cos(u * 4 + d.seed) * 0.15 * (1 + u * 3)); s.scale.setScalar(0.6 + u * 3.5);
        s.material.opacity = 0.2 * Math.sin(Math.PI * u) * clamp(f.kg / 2, 0.3, 1);
      }
    }
    lit.sort((a, b) => a.d - b.d);
    for (let i = 0; i < LIGHTS; i++) {
      const l = lights[i], x = lit[i];
      if (!x) { l.intensity = 0; continue; }
      const P = x.cp.fire.P || 0, t = flick * 11 + i;
      l.position.set(x.cp.x, x.y + 0.45 + (x.cp.fire.flame || 0.2) * 0.4, x.cp.z);
      l.intensity = (P / 1000) * 1.6 * (1 + 0.08 * Math.sin(t) + 0.05 * Math.sin(t * 2.7));
    }
  }

  /* ───── beasts and fire ───── */
  const _p = new THREE.Vector3();
  function fearOf(x, z) { // the strongest pull away from a fire at (x, z): { dx, dz, k }
    const C = CR(); let best = null;
    for (const cp of list) { if (!cp.fire.lit) continue; const R = C.fearRadius(cp.fire.P), d = Math.hypot(x - cp.x, z - cp.z); if (d < R + 0.5) { const k = (R + 0.5 - d) / (R + 0.5); if (!best || k > best.k) best = { dx: (x - cp.x) / Math.max(0.3, d), dz: (z - cp.z) / Math.max(0.3, d), k }; } }
    return best;
  }
  function shy(e, want) {
    const C = CR(); if (!C || !C.fireShy(e.fam)) return;
    const f = fearOf(e.pos.x, e.pos.z); if (!f) return;
    want.x += f.dx * f.k * 2.5; want.z += f.dz * f.k * 2.5;
    const L = Math.hypot(want.x, want.z); if (L > 1) { want.x /= L; want.z /= L; }
  }
  function nearFire(x, z, r) { for (const cp of list) if (cp.fire.lit && Math.hypot(x - cp.x, z - cp.z) < r) return true; return false; }
  function aggroK(e) {
    const C = CR(); if (!C) return 1;
    if (C.fireShy(e.fam)) { const f = fearOf(player.pos.x, player.pos.z); if (f && f.k > 0.15) return 0; } // you sit in the firelight: it will not come in
    return C.beastK(e.fam, Date.now()).aggro;
  }
  function speedK(e) { const C = CR(); return C ? C.beastK(e.fam, Date.now()).speed : 1; }

  /* ───── where you wake after a fall: the camp you last slept at, if it still stands ───── */
  function home() {
    const h = me.kit && me.kit.home; if (!h || Date.now() > h.until) return null;
    refresh(); const cp = list.find((c) => String(c.id) === String(h.host)); if (!cp) return null;
    return { x: cp.x + 1.6, z: cp.z - 3, camp: true }; // the world adds 3 m to z
  }

  return {
    tick, refresh, setCamps, setE, takeBurn, nearestPile, nearestCamp, shy, nearFire, aggroK, speedK, home,
    speedFactor() { return eff.speed; },
    regenK() { return clamp(Math.min(1, (body.T - 33.5) / 2.5) * (body.E > 0 ? 1 : 0.3), 0.2, 1); }, // a cold or starving body heals slowly
    rest(on, info) { if (on) { rest = Object.assign({ x: player.pos.x, z: player.pos.z, t0: Date.now() }, info || {}); player.vel.set(0, 0, 0); player.st.crouch = 1; } else { rest = null; player.st.crouch = 0; } },
    get resting() { return rest; },
    get body() { return { T: body.T, wet: body.wet, E: body.E }; },
    get camps() { return list.slice(); },
    get state() {
      const C = CR(); if (!C || !env || !last) return null;
      return { air: env.Ta, felt: env.Ta + env.dTa, wind: env.wind, night: env.night, shelter: env.shelter, fires: env.fires, rad: Math.round(env.rad), T: body.T, wet: body.wet, E: body.E, cap: C.STORE_CAP,
        met: Math.round(last.met), loss: Math.round(last.loss), net: Math.round(last.net), shiver: Math.round(last.shiver), label: eff.label, speed: eff.speed, clo: C.clothesOf(me), resting: !!rest };
    },
    debug: { body, set(T, E, wet) { if (T != null) body.T = T; if (E != null) body.E = E; if (wet != null) body.wet = wet; } }
  };
}
