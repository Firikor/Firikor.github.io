/* The bodies and the habits of the creatures in elysium-beasts.js (v26). Each has one rule:
   a lantern keeps still until you are close · a gleaner eats the dead and grows · a drum toad keeps your blows and gives them back · a pilgrim rolls, and does not stop for walls
   · a glass stag is there whether or not you see it · the Understudy is you, nearly */
const S = Math.sin, C = Math.cos, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/* K: the solids of models.js. Each returns its animation */
export const BUILD = {
  mimics({ THREE, body, mesh, cyl, box, sph, mat, glow }) {
    const post = mat('#3c2a1e'), iron = mat('#4a4c55', { metalness: 0.5 }), fire = glow('#ffb45c', 2.2), tooth = mat('#e8dcc4'), foot = new THREE.Group(); body.add(foot); foot.add(mesh(cyl(0.07, 0.1, 1.7), post, 0, 0.85, 0));
    const cage = new THREE.Group(); cage.position.y = 1.72; body.add(cage); cage.add(mesh(box(0.44, 0.07, 0.44), iron, 0, 0, 0), mesh(box(0.3, 0.36, 0.3), fire, 0, 0.24, 0)); const lid = new THREE.Group(); lid.position.set(0, 0.46, -0.24); cage.add(lid); lid.add(mesh(new THREE.ConeGeometry(0.36, 0.26, 4), iron, 0, 0.12, 0.24));
    for (let i = 0; i < 7; i++) { const a = mesh(new THREE.ConeGeometry(0.035, 0.16, 4), tooth, -0.18 + i * 0.06, 0, 0.44); a.rotation.x = Math.PI; lid.add(a); } const legs = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.position.y = 0.5; g.rotation.y = i * Math.PI / 2 + 0.78; const q = mesh(cyl(0.05, 0.02, 0.75, 5), post, 0, -0.18, 0.28); q.rotation.x = -0.95; g.add(q); g.scale.setScalar(0.01); foot.add(g); legs.push(g); }
    let o = 0, ph = 0; return (dt, st, t) => { const on = st.hide ? 0 : 1; o += (on - o) * Math.min(1, dt * 7); ph += dt * (3 + (st.speed || 0) * 2); legs.forEach((l, i) => { l.scale.setScalar(Math.max(0.01, o)); l.rotation.x = S(ph + i * 1.6) * 0.4 * Math.min(1, st.speed || 0); }); lid.rotation.x = -o * (st.windup ? 1.5 : st.cast ? 0.05 : 0.35 + S(t * 5) * 0.12); cage.rotation.x = o * (st.windup ? -0.35 : st.cast ? 0.6 : 0); body.position.y = o * Math.abs(S(ph)) * 0.22 * Math.min(1, st.speed || 0); body.rotation.z = o * S(ph * 0.5) * 0.08; };
  },
  gleaners({ THREE, body, mesh, cyl, sph, box, mat, M, D, E }) {
    const pale = mat('#e6dcc6'), belly = mesh(sph(0.3, 10, 8), M, 0, 0.42, -0.05); belly.scale.set(0.85, 0.85, 1.2); body.add(belly); const head = new THREE.Group(); head.position.set(0, 0.62, 0.3); body.add(head); head.add(mesh(sph(0.2, 8, 6), M, 0, 0.08, 0.1)); const jaw = new THREE.Group(); jaw.position.set(0, 0, 0.08); head.add(jaw); jaw.add(mesh(box(0.22, 0.07, 0.3), D, 0, -0.03, 0.12)); for (let i = 0; i < 6; i++) jaw.add(mesh(new THREE.ConeGeometry(0.018, 0.08, 4), pale, -0.08 + (i % 3) * 0.08, 0.04, 0.12 + (i > 2 ? 0.13 : 0)));
    const ears = []; for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 0.09, 0.22, 0.02); g.add(mesh(box(0.08, 0.5, 0.04), M, 0, 0.24, 0)); head.add(g); ears.push(g); head.add(mesh(sph(0.035, 6, 5), E, s * 0.13, 0.12, 0.24)); } const legs = []; [[-0.16, 0.2], [0.16, 0.2], [-0.18, -0.22], [0.18, -0.22]].forEach(([x, z], i) => { const l = new THREE.Group(); l.position.set(x, 0.34, z); l.add(mesh(cyl(i > 1 ? 0.09 : 0.05, 0.04, 0.34), D, 0, -0.17, 0)); body.add(l); legs.push(l); });
    let ph = 0; return (dt, st, t) => { const s = Math.min(1, (st.speed || 0) / 4); ph += dt * (4 + (st.speed || 0) * 1.6); body.position.y = Math.abs(S(ph)) * 0.32 * s; body.rotation.x = -C(ph) * 0.2 * s; legs.forEach((l, i) => { l.rotation.x = (i > 1 ? 1 : -1) * S(ph) * 0.8 * s; }); ears.forEach((e, i) => { e.rotation.x = -s * 0.9 + S(t * 1.7 + i * 2) * 0.1; e.rotation.z = (i ? -1 : 1) * 0.12; }); jaw.rotation.x = st.eat ? Math.abs(S(t * 13)) * 0.8 : st.windup ? 1.5 : st.cast ? 0 : 0.05; belly.scale.setScalar(0.9 + (st.fed || 0) * 0.22 + S(t * 2) * 0.02); };
  },
  toads({ THREE, body, mesh, cyl, sph, mat, M, D, E }) {
    const skin = mat('#d8c88a', { roughness: 0.4 }), trunk = mesh(sph(0.8, 12, 9), M, 0, 0.75, -0.1); trunk.scale.set(1.05, 0.72, 1.1); body.add(trunk); const drum = mesh(sph(0.5, 14, 10), skin, 0, 0.62, 0.62); body.add(drum); const top = mesh(sph(0.5, 10, 7), M, 0, 1.05, 0.5); top.scale.set(1.25, 0.5, 0.9); body.add(top); for (const s of [-1, 1]) { body.add(mesh(sph(0.16, 8, 6), M, s * 0.36, 1.32, 0.55), mesh(sph(0.09, 7, 6), E, s * 0.38, 1.36, 0.66)); }
    const legs = []; for (const s of [-1, 1]) for (const z of [0.4, -0.6]) { const g = new THREE.Group(); g.position.set(s * 0.65, 0.55, z); const q = mesh(cyl(0.17, 0.1, 0.62), D, s * 0.12, -0.25, 0); q.rotation.z = s * 0.35; g.add(q); body.add(g); legs.push(g); }
    let f = 0, ph = 0; return (dt, st, t) => { f += ((st.drum || 0) - f) * Math.min(1, dt * 6); const s = Math.min(1, st.speed || 0); ph += dt * (2 + (st.speed || 0)); body.position.y = Math.max(0, S(ph)) * 0.5 * s; const v = 0.7 + f * 1.05 + S(t * (3 + f * 22)) * (0.03 + f * 0.05); drum.scale.set(v, v, v); legs.forEach((l, i) => { l.rotation.x = S(ph) * 0.6 * s * (i % 2 ? -1 : 1); }); trunk.rotation.x = st.windup ? -0.25 : 0; };
  },
  rollers({ THREE, body, mesh, cyl, sph, mat, M, D, E }) {
    const shell = new THREE.Group(); shell.position.y = 0.95; body.add(shell); const soft = mat('#c9a58c'), plates = []; for (let i = 0; i < 7; i++) { const g = new THREE.Group(), p = mesh(new THREE.SphereGeometry(0.95, 12, 5, 0, Math.PI * 2, 0, 0.62), i % 2 ? M : D); p.scale.set(1, 0.9, 0.8); g.add(p); shell.add(g); plates.push(g); } const under = mesh(sph(0.66, 10, 8), soft, 0, 0, 0); shell.add(under); for (const s of [-1, 1]) { const e = mesh(sph(0.07, 6, 5), E, s * 0.22, -0.12, 0.86); shell.add(e); } const feet = []; for (let i = 0; i < 8; i++) { const q = mesh(cyl(0.06, 0.03, 0.4, 5), soft, (i % 2 ? 1 : -1) * 0.42, -0.72, -0.55 + (i >> 1) * 0.36); shell.add(q); feet.push(q); }
    let c = 0, a = 0; return (dt, st, t) => { const curl = st.curl ? 1 : 0; c += (curl - c) * Math.min(1, dt * 9); if (c > 0.6) a += dt * (st.speed || 0) / 0.95; else a = a % 6.283 * Math.max(0, 1 - dt * 6); plates.forEach((g, i) => { g.rotation.x = (i - 3) * (0.33 + c * 0.57); }); shell.rotation.x = a; shell.scale.set(1, 1, 1.25 - c * 0.25); feet.forEach((q, i) => { q.visible = c < 0.5; q.rotation.x = S(t * 9 + i) * 0.5 * Math.min(1, st.speed || 0); }); shell.rotation.z = st.flip ? Math.PI : 0; shell.position.y = st.flip ? 0.9 + Math.abs(S(t * 7)) * 0.05 : 0.95; };
  },
  stags({ THREE, root, body, mesh, cyl, sph, box, col }) {
    const g = new THREE.MeshPhysicalMaterial({ color: col || '#cfe6f0', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.1, flatShading: true, depthWrite: false }), heart = new THREE.MeshStandardMaterial({ color: '#ff8f9c', emissive: '#ff5a70', emissiveIntensity: 1.6, transparent: true, opacity: 0.35 }); root.userData.glass = g; root.userData.heartM = heart;
    const torso = mesh(sph(0.5, 9, 7), g, 0, 1.35, 0); torso.scale.set(0.75, 0.8, 1.6); body.add(torso); const h = mesh(sph(0.13, 8, 6), heart, 0, 1.32, 0.35); body.add(h); const neck = new THREE.Group(); neck.position.set(0, 1.6, 0.65); body.add(neck); neck.add(mesh(cyl(0.13, 0.2, 0.75), g, 0, 0.3, 0.12), mesh(box(0.22, 0.24, 0.5), g, 0, 0.7, 0.32)); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = mesh(cyl(0.012, 0.035, 0.55 - i * 0.07, 4), g, s * (0.12 + i * 0.13), 1.0 + i * 0.17, 0.2 - i * 0.05); q.rotation.z = -s * (0.5 + (i % 2) * 0.7); neck.add(q); }
    const legs = []; [[-0.25, 0.55], [0.25, 0.55], [-0.25, -0.55], [0.25, -0.55]].forEach(([x, z]) => { const l = new THREE.Group(); l.position.set(x, 1.15, z); l.add(mesh(cyl(0.09, 0.045, 1.15, 5), g, 0, -0.57, 0)); body.add(l); legs.push(l); }); root.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    let ph = 0; return (dt, st, t) => { const s = Math.min(1, (st.speed || 0) / 5); ph += dt * (3 + (st.speed || 0) * 1.3); legs.forEach((l, i) => { l.rotation.x = S(ph + (i % 3 ? Math.PI : 0)) * 0.6 * s; }); neck.rotation.x = st.windup ? 0.75 : st.cast ? 0.2 : S(t) * 0.05; const b = 1 + Math.pow(Math.max(0, S(t * 5)), 6) * 0.35; h.scale.setScalar(b); };
  }
};
export const SPEED = { mimics: 5.2, gleaners: 7, toads: 4.4, rollers: 2.4, stags: 9.4 }, RANGE = { mimics: 2.2, gleaners: 2, toads: 3.6, rollers: 3, stags: 3 }, SIZE = { mimics: [0.4, 2.3], gleaners: [0.35, 0.9], toads: [0.9, 1.5], rollers: [0.95, 1.9], stags: [0.7, 2.3] };
const cone = (r, a, o) => Object.assign({ t: 'cone', r, a, at: 0 }, o), line = (L, w, o) => Object.assign({ t: 'line', L, w, at: 0 }, o), circle = (r, o) => Object.assign({ t: 'circle', r, at: 0 }, o);
export const ATTACKS = {
  mimics: { shut: { tell: 0.55, hold: 0.24, act: 0.14, rec: 0.7, need: [0, 2.6], pose: 'snap', beats: [cone(2.7, 0.6)] }, pour: { tell: 1, hold: 0.4, act: 0.5, rec: 1.1, need: [0, 6], pose: 'rear', heavy: 1, cast: 'breath', k: 0.7, beats: [cone(6, 0.5, { at: 0.2 })] }, order: ['shut', 'pour', 'shut'], angry: ['pour', 'shut', 'shut'] },
  gleaners: { nip: { tell: 0.45, hold: 0.2, act: 0.12, rec: 0.45, need: [0, 2], pose: 'snap', beats: [cone(2.1, 0.7)] }, bound: { tell: 0.8, hold: 0.36, act: 0.45, rec: 1, need: [2.4, 8], pose: 'crouch', heavy: 1, leap: 1, beats: [circle(1.5, { on: 'you', at: 0.45 })] }, order: ['nip', 'nip', 'bound'], angry: ['bound', 'nip'] },
  toads: { slap: { tell: 0.75, hold: 0.3, act: 0.2, rec: 0.8, need: [0, 3.6], pose: 'sweep', beats: [cone(3.8, 0.8)] }, squash: { tell: 1, hold: 0.42, act: 0.6, rec: 1.3, need: [3, 10], pose: 'crouch', leap: 1, shake: 1, beats: [circle(2.2, { on: 'you', at: 0.6 })] }, boom: { tell: 1.25, hold: 0.45, act: 0.3, rec: 1.7, need: [0, 9], pose: 'swell', heavy: 1, shake: 1, beats: [circle(7.5, { low: 1 })] }, order: ['slap', 'squash', 'slap'], angry: ['squash', 'slap', 'squash'], full: 'boom' },
  rollers: { shoulder: { tell: 0.85, hold: 0.34, act: 0.2, rec: 0.9, need: [0, 3], pose: 'snap', beats: [cone(3.2, 0.7)] }, roll: { tell: 1.2, hold: 0.5, act: 1.5, rec: 1.2, need: [3, 22], pose: 'crouch', heavy: 1, dash: 1, beats: [line(20, 1.05)] }, order: ['roll', 'shoulder', 'roll'], angry: ['roll', 'roll', 'shoulder'] },
  stags: { antler: { tell: 0.7, hold: 0.3, act: 0.2, rec: 0.7, need: [0, 3.2], pose: 'snap', beats: [cone(3.4, 0.65)] }, charge: { tell: 1, hold: 0.42, act: 0.55, rec: 1.2, need: [4, 13], pose: 'crouch', heavy: 1, dash: 1, beats: [line(12, 0.9)] }, splinter: { tell: 0.95, hold: 0.36, act: 0.3, rec: 0.9, need: [3, 11], pose: 'rear', cast: 'glob', beats: [circle(1.6, { on: 'you', at: 0.5 })] }, order: ['charge', 'antler', 'splinter'], angry: ['splinter', 'charge', 'antler'] }
};

/* habits: what the ordinary mind of a beast does not cover */
export function createHabits({ player, me, emit, MF, entities, flatDist, ground, shake, rain, sensing, cancel }) {
  const up = (e, t, col) => emit('float', { text: t, pos: e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.5), col: col || '#ffd98a' });
  return {
    /* unengaged: returns true if it has decided what to do itself */
    idle(e, dt, want, dist) {
      if (e.fam === 'mimics') { e.st.hide = 1; e.yaw = e.home.yaw = e.home.yaw || 0; return true; }
      if (e.fam === 'gleaners' && (e.fed || 0) < 3) {
        if (!e.meal || e.meal.hidden || e.meal.studied) e.meal = entities.filter((q) => q.kind === 'monster' && q.dead && !q.hidden && !q.studied && q.fam !== 'swarms' && Math.hypot(q.pos.x - e.pos.x, q.pos.z - e.pos.z) < 70).sort((a, b) => a.pos.distanceToSquared(e.pos) - b.pos.distanceToSquared(e.pos))[0] || null;
        const m = e.meal; e.st.eat = 0; if (m) { const dx = m.pos.x - e.pos.x, dz = m.pos.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 1.3) want.set(dx / d, 0, dz / d); else { e.st.eat = 1; e.yaw = Math.atan2(dx, dz); e.ate = (e.ate || 0) + dt; if (Math.random() < dt * 5) MF.dust(m.pos.x, m.pos.y + 0.4, m.pos.z, 3, 0.4, 0.8, 'edge', null, 0.2);
          if (e.ate > 4) { e.ate = 0; e.meal = null; m.studied = true; m.deadT = 99; e.fed = (e.fed || 0) + 1; e.level += 1; e.st.fed = e.fed; e.model.scale.multiplyScalar(1.38); e.r *= 1.38; e.H *= 1.38; e.mass *= 2.6; up(e, ['it is bigger', 'it is much bigger', 'it is looking at you'][e.fed - 1], '#ff9a7a'); emit('sound', { k: 'growl', pos: e.pos, fam: 'gleaners' }); } } return true; }
      }
      return false;
    },
    aggro(e) { return e.fam === 'mimics' ? 0.26 : e.fam === 'gleaners' ? (e.fed || 0) * 0.45 : e.fam === 'stags' ? 0.7 : 1; },
    begin(e) { if (e.st.hide) { e.st.hide = 0; up(e, 'that is not a lantern', '#ffb45c'); shake(0.25); emit('sound', { k: 'growl', pos: e.pos, fam: e.fam, heavy: 1 }); e.atk = 0.4; } if (e.name === 'The Understudy' && !e.spoke) { e.spoke = 1; e.lines = [me.alias + '. That is my name. What is yours?', 'I have been watching how you do that.', 'Wait. What was the next line?']; up(e, e.lines[0], '#e6d6ff'); } if (e.fam === 'gleaners') e.st.eat = 0; },
    /* a blow of yours lands. Returns what to multiply it by */
    struck(e, s, J) {
      const mech = s.recipe && s.recipe.mech, sharp = /^(sword|dagger|spear|axe|bow|glaive|halberd)$/.test(s.form || '') || /heat|light|current|react|annihilate|toxin/.test(mech || '');
      if (e.fam === 'toads') { const f = e.st.drum || 0; if (sharp && f > 0.45) { e.st.drum = 0; e.status.stun = 2.4; cancel(e); up(e, 'it bursts', '#ffe07a'); MF.quake(e.pos.x, e.pos.z, 6000 * f, 4); emit('sound', { k: 'fall', pos: e.pos, heavy: 1 }); return 1 + 2.2 * f; } if (!sharp) { e.st.drum = clamp(f + 0.16 + Math.min(0.2, (J || 200) / 9000), 0, 1); if (e.st.drum >= 1 && !e.full) { e.full = 1; up(e, 'it cannot hold any more', '#ff9a7a'); } return 0.45; } return 1; }
      if (e.fam === 'rollers') { if (e.st.flip) return 1.9; if (e.st.curl) { up(e, 'rings off the shell', '#bcd'); return 0.25; } return 0.7; }
      if (e.fam === 'stags') { e.seen = 3; if (mech === 'light') { up(e, 'straight through', '#dff'); if (Math.random() < 0.5) MF.screenFlash(0.35); return 0.2; } if (!sharp) return 1.35; }
      return 1;
    },
    /* a full toad has only one thing left to do */
    pick(e, F) { if (F.full && e.full) { e.full = 0; return F.full; } return null; },
    tick(e, dt, engaged) {
      if (e.fam === 'rollers') { const a = e.act; e.st.curl = !!(a && a.A.dash) || !!(e.windup && e.windup.A && e.windup.A.dash); if (e.st.flip > 0) { e.st.flip -= dt; if (e.st.flip <= 0) e.st.flip = 0; } if (a && a.A.dash && e.slope) { a.dash *= 1 + clamp(-e.slope, -0.4, 0.6) * dt; } }
      if (e.fam === 'stags' && e.model.userData.glass) { e.seen = Math.max(0, (e.seen || 0) - dt); const R = rain(), k = clamp(0.05 + (e.seen > 0 ? 0.45 : 0) + R * 0.4 + (e.windup || e.act ? 0.22 : 0) + (sensing() ? 0.3 : 0), 0, 0.62), g = e.model.userData.glass; g.opacity += (k - g.opacity) * Math.min(1, dt * 5); e.model.userData.heartM.opacity = 0.18 + g.opacity; }
      if (e.fam === 'toads' && e.act && e.act.A === ATTACKS.toads.boom && e.st.drum > 0.2) e.st.drum = 0;
      if (engaged && e.lines) { const n = e.hp < e.maxHp * 0.3 ? 2 : e.hp < e.maxHp * 0.65 ? 1 : 0; if (n > (e.line || 0)) { e.line = n; up(e, e.lines[n], '#e6d6ff'); } }
    },
    /* it met something harder than it is */
    slam(e, v) { if (e.fam !== 'rollers' || !e.act) return; cancel(e); e.st.curl = false; e.st.flip = 3.2; e.status.stun = 3.2; up(e, 'on its back', '#ffe07a'); },
    dead(e) { if (e.fam === 'stags') { for (let i = 0; i < 3; i++) MF.dust(e.pos.x, e.pos.y + 1 + i * 0.4, e.pos.z, 26, 1.2, 4, 'city', null, 0.3); emit('sound', { k: 'chime', n: 7, pos: e.pos }); if (e.model.userData.glass) e.model.userData.glass.opacity = 0.5; } if (e.st.flip) e.st.flip = 0; }
  };
}
