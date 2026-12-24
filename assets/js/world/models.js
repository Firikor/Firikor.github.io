/* Bodies and buildings for Elysium, built from simple solids so they load instantly and animate by joints. */
import * as THREE from 'three';
import G from './geo.js';
import { BUILD } from './beasts3d.js';

const mats = new Map();
export function mat(col, o = {}) {
  const key = col + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(col), roughness: 0.82, metalness: 0.04, flatShading: true }, o)));
  return mats.get(key);
}
export function glow(col, intensity = 1.6, o = {}) { return mat(col, Object.assign({ emissive: new THREE.Color(col), emissiveIntensity: intensity, roughness: 0.4 }, o)); }
function mesh(geo, m, x = 0, y = 0, z = 0) { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; return me; }
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const sph = (r, w = 10, hh = 8) => new THREE.SphereGeometry(r, w, hh);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
const mix = (a, b, t) => { const c = new THREE.Color(a).lerp(new THREE.Color(b), t); return '#' + c.getHexString(); };

/* ───────────── people ───────────── */
const LONG = { monk: 1, scholar: 1, pelt: 0.75, bark: 0.6, scale: 0.8, wyvern: 0.85 };
export function humanoid(look, species, o = {}) {
  look = look || {};
  const b = G.bodyOf(species), H = (o.height || b.height), wide = species === 'Giant' ? 1.3 : species === 'Elf-kin' ? 0.9 : 1;
  const skin = look.skin || '#d9a77a', out = look.outCol || '#3b3550', trim = look.trim || '#e9b65c', hairC = look.hairCol || '#1b1b2f';
  const root = new THREE.Group(), legL = H * 0.47, torsoL = H * 0.3, headR = H * 0.068;
  const mSkin = mat(skin), mOut = mat(shade(out, 0.85)), mTrim = mat(trim, { metalness: 0.5, roughness: 0.45 }), mHair = mat(hairC), mDark = mat('#1a1620');
  const hips = new THREE.Group(); hips.position.y = legL; root.add(hips);
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(side * 0.09 * H * wide, 0, 0); hips.add(thigh);
    thigh.add(mesh(cyl(0.05 * H * wide, 0.042 * H * wide, legL * 0.5), mOut, 0, -legL * 0.25, 0));
    const knee = new THREE.Group(); knee.position.y = -legL * 0.5; thigh.add(knee);
    knee.add(mesh(cyl(0.04 * H * wide, 0.032 * H * wide, legL * 0.5), mDark, 0, -legL * 0.25, 0));
    knee.add(mesh(box(0.07 * H * wide, 0.04 * H, 0.15 * H), mDark, 0, -legL * 0.5 + 0.02 * H, 0.03 * H));
    legs.push({ thigh, knee });
  }
  const chest = new THREE.Group(); hips.add(chest);
  chest.add(mesh(cyl(0.14 * H * wide, 0.11 * H * wide, torsoL, 10), mOut, 0, torsoL / 2, 0));
  chest.add(mesh(cyl(0.118 * H * wide, 0.118 * H * wide, 0.035 * H, 10), mTrim, 0, 0.03 * H, 0));
  const long = LONG[look.outfit] || 0;
  if (long) { const skirt = mesh(cyl(0.115 * H * wide, 0.2 * H * wide, legL * long, 12, 1), mOut, 0, -legL * long / 2 + 0.02 * H, 0); hips.add(skirt); }
  // mantle on the shoulders
  chest.add(mesh(cyl(0.1 * H * wide, 0.17 * H * wide, 0.06 * H, 10), mat(shade(out, 0.6)), 0, torsoL - 0.01 * H, 0));
  const neck = new THREE.Group(); neck.position.y = torsoL; chest.add(neck);
  neck.add(mesh(cyl(0.03 * H, 0.035 * H, 0.05 * H), mSkin, 0, 0.025 * H, 0));
  const head = new THREE.Group(); head.position.y = 0.05 * H + headR; neck.add(head);
  head.add(mesh(sph(headR, 12, 10), mSkin));
  // eyes
  const eyeM = look.eyes === 'glow' || o.god ? glow(look.eyeCol || '#ffd98a', 3) : glow(look.eyeCol || '#3d2a1e', 0.6);
  for (const s of [-1, 1]) head.add(mesh(sph(headR * 0.13, 6, 5), eyeM, s * headR * 0.38, headR * 0.1, headR * 0.86));
  // hair
  const cap = () => { const g = new THREE.SphereGeometry(headR * 1.06, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); return mesh(g, mHair, 0, headR * 0.04, -headR * 0.04); };
  switch (look.hair) {
    case 'crop': head.add(cap()); break;
    case 'curls': for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; head.add(mesh(sph(headR * 0.36, 6, 5), mHair, Math.cos(a) * headR * 0.72, headR * 0.55 + (i % 2) * headR * 0.15, Math.sin(a) * headR * 0.72 - headR * 0.1)); } break;
    case 'coils': head.add(mesh(sph(headR * 1.35, 10, 8), mHair, 0, headR * 0.35, -headR * 0.2)); break;
    case 'long': head.add(cap()); head.add(mesh(box(headR * 1.8, headR * 2.6, headR * 0.5), mHair, 0, -headR * 0.9, -headR * 0.7)); break;
    case 'braids': head.add(cap()); for (const s of [-1, 1]) head.add(mesh(cyl(headR * 0.16, headR * 0.12, headR * 3), mHair, s * headR * 0.8, -headR * 1.2, -headR * 0.2)); break;
    case 'topknot': head.add(cap()); head.add(mesh(sph(headR * 0.42, 8, 6), mHair, 0, headR * 1.15, -headR * 0.15)); break;
    case 'mohawk': head.add(mesh(box(headR * 0.3, headR * 0.6, headR * 1.9), mHair, 0, headR * 1.0, -headR * 0.05)); break;
    case 'bob': head.add(cap()); head.add(mesh(cyl(headR * 1.12, headR * 1.16, headR * 1.1, 12), mHair, 0, -headR * 0.15, -headR * 0.12)); break;
    case 'hood': head.add(mesh(new THREE.ConeGeometry(headR * 1.5, headR * 3.1, 10, 1, true), mat(shade(out, 0.7), { side: THREE.DoubleSide }), 0, headR * 0.55, -headR * 0.25)); break;
  }
  if (species === 'Elf-kin') for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(headR * 0.18, headR * 0.9, 5), mSkin, s * headR * 1.02, headR * 0.25, 0); e.rotation.z = -s * 1.2; head.add(e); }
  if (species === 'Mer-folk') for (const s of [-1, 1]) { const f = mesh(new THREE.ConeGeometry(headR * 0.4, headR * 0.9, 3), mat(mix(skin, '#4fd6c4', 0.4)), s * headR * 1.0, headR * 0.1, -headR * 0.2); f.rotation.z = -s * 1.4; head.add(f); }
  if (look.acc === 'circlet' || o.god) { const t = mesh(new THREE.TorusGeometry(headR * 1.05, headR * 0.08, 6, 20), o.god ? glow('#ffd98a', 2.2) : mTrim, 0, headR * 0.45, 0); t.rotation.x = Math.PI / 2; head.add(t); }
  if (look.acc === 'mask') head.add(mesh(box(headR * 1.7, headR * 0.6, headR * 0.3), mDark, 0, headR * 0.1, headR * 0.88));
  // arms
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * 0.17 * H * wide, torsoL * 0.92, 0); chest.add(sh);
    sh.add(mesh(cyl(0.042 * H * wide, 0.036 * H * wide, H * 0.17), mOut, 0, -H * 0.085, 0));
    const el = new THREE.Group(); el.position.y = -H * 0.17; sh.add(el);
    el.add(mesh(cyl(0.032 * H * wide, 0.027 * H * wide, H * 0.15), mSkin, 0, -H * 0.075, 0));
    el.add(mesh(sph(0.036 * H * wide, 7, 6), mSkin, 0, -H * 0.16, 0));
    sh.rotation.z = side * 0.12;
    arms.push({ sh, el });
  }
  // a hand-light for casting
  const castLight = mesh(sph(0.028 * H, 8, 6), glow('#ffd98a', 1.5)); castLight.visible = false; arms[1].el.add(castLight); castLight.position.y = -H * 0.2;
  root.userData = { kind: 'humanoid', H, legs, arms, hips, chest, head, castLight, phase: Math.random() * 6 };
  compact(root);
  root.traverse((m) => { if (m.isMesh) m.userData.owner = root; });
  return root;
}

/* fewer draw calls: meshes that share a parent and a material move together, so they become one mesh */
export function compact(root) {
  const keep = new Set(), parents = [];
  root.traverse((o) => { parents.push(o); for (const v of Object.values(o.userData || {})) { if (v && v.isObject3D) keep.add(v); else if (Array.isArray(v)) v.forEach((x) => { if (x && x.isObject3D) keep.add(x); else if (x && typeof x === 'object') Object.values(x).forEach((y) => { if (y && y.isObject3D) keep.add(y); }); }); } });
  for (const par of parents) {
    const groups = new Map();
    for (const c of par.children) {
      if (!c.isMesh || c.isInstancedMesh || c.children.length || keep.has(c) || Array.isArray(c.material) || c.material.transparent || c.material.vertexColors || !c.visible) continue;
      c.updateMatrix(); if (c.matrix.determinant() < 0) continue;
      const k = c.material.uuid + (c.castShadow ? 'c' : '') + (c.receiveShadow ? 'r' : '');
      if (!groups.has(k)) groups.set(k, []); groups.get(k).push(c);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const parts = list.map((c) => { const g0 = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry, g = new THREE.BufferGeometry(); g.setAttribute('position', g0.attributes.position.clone()); g.setAttribute('normal', g0.attributes.normal.clone()); g.applyMatrix4(c.matrix); return g; });
      const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
      list.forEach((c) => par.remove(c)); par.add(m);
    }
  }
  return root;
}

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/* walk / run / idle / jump / cast / punch / guard / hurt / dead, driven every frame.
   st.punch: 0 → 1 over the cast (wind-up, then the fist drives out; contact at 1); st.recoil: seconds of pull-back left (0.3); st.pside: which fist;
   st.guard: 0 → 1 the guard raised; st.sidestep: a lean for a plain sidestep */
export function animate(model, dt, st) {
  const u = model.userData; if (!u) return;
  const sp = st.speed || 0, t = (u.t = (u.t || 0) + dt);
  if (u.kind === 'humanoid') {
    // v10: every joint eases towards its pose instead of jumping to it, and the stride matches the ground covered
    const K = u.k || (u.k = {}), to = (key, target, rate) => (K[key] = K[key] == null ? target : K[key] + (target - K[key]) * (1 - Math.exp(-rate * dt)));
    const gs = to('gs', sp, 12), back = st.fwd != null && st.fwd < -0.3 ? -1 : 1, size = u.H / 1.76;
    u.phase += gs > 0.15 ? dt * back * 6.283 * gs / (size * (1.25 + 0.3 * gs)) : 0;
    const s = Math.min(1, gs / 1.6), run = Math.max(0, Math.min(1, (gs - 3.6) / 3.4)), sw = Math.sin(u.phase), sw2 = Math.cos(u.phase);
    const air = to('air', st.air ? 1 : 0, st.air ? 9 : 16), land = to('land', Math.max(st.land || 0, (st.crouch || 0) * 0.62), 20), rolling = st.roll > 0 && st.roll < 1;
    const A = (0.42 + 0.34 * run) * s * (1 - air), kn = (0.62 + 0.75 * run) * s * (1 - air), th = [], kk = [], tuck = to('tuck', rolling ? 1 : 0, 22);
    for (const i of [0, 1]) { const q = i ? 1 : -1; // the swinging leg folds, the standing leg is nearly straight
      th[i] = q * sw * A - 0.1 * run * s - air * (i ? 0.25 : 0.75) - land * 0.55; kk[i] = Math.max(0, -q * sw2) * kn + 0.07 * s + air * (i ? 0.45 : 0.95) + land * 1.05;
      th[i] += (-1.75 - th[i]) * tuck; kk[i] += (2.1 - kk[i]) * tuck; u.legs[i].thigh.rotation.x = th[i]; u.legs[i].knee.rotation.x = kk[i]; }
    // the hips ride at the height the longer leg gives them, so the standing foot stays on the ground
    const L2 = u.H * 0.235, stand = L2 * Math.max(Math.cos(th[0]) + Math.cos(th[0] + kk[0]), Math.cos(th[1]) + Math.cos(th[1] + kk[1]));
    const plant = 0.8 - 0.55 * run, hy = u.H * 0.462 + (stand - u.H * 0.462) * Math.max(plant, land * 0.9); // walking plants each foot; running floats between them
    u.hips.position.y = (hy + (u.H * 0.47 - hy) * air) * (1 - tuck) + u.H * 0.27 * tuck + run * s * Math.abs(sw2) * 0.035 * u.H * (1 - air);
    u.chest.rotation.x = (0.05 + 0.2 * run) * s + (st.hurt || 0) * -0.35 + to('acc', Math.max(-0.16, Math.min(0.2, (st.acc || 0) * 0.02)), 7) + land * 0.25 + tuck * 0.7;
    const strafe = to('strafe', st.strafe || 0, 9);
    u.chest.rotation.y = sw * (0.09 + 0.09 * run) * s - strafe * 0.85;
    const breathe = Math.sin(t * 1.6) * 0.02;
    const sA = (0.38 + 0.45 * run) * s; let aL = sw * sA + breathe - air * 0.5, aR = -sw * sA - breathe - air * 0.3, eL = 0.2 + (0.2 + 0.95 * run) * s + air * 0.4, eR = eL, zL = 0, zR = 0, twist = 0, lean = 0;
    if (st.cast > 0) { aR = -1.4 - st.cast * 0.3; eR = 0.1; }
    if (st.charge) { aR = -2.6; aL = -2.4; eR = 0; }
    // the guard: forearms up before the face (block, brace), and the off hand while punching
    const pun = st.punch != null || st.recoil > 0, ps = st.pside ? 1 : 0, gd = Math.max(st.guard || 0, pun ? 1 : 0);
    if (gd > 0) {
      if (!(pun && ps === 0)) { aL = lerp(aL, -1.1, gd); eL = lerp(eL, 2.05, gd); zL = 0.32 * gd; }
      if (!(pun && ps === 1)) { aR = lerp(aR, -1.15, gd); eR = lerp(eR, 2.0, gd); zR = -0.32 * gd; }
      lean += 0.08 * (st.guard || 0);
    }
    // a punch: wind up (elbow back, shoulder turned away), drive the fist out straight with the hips turning in, recoil to the guard
    if (pun) {
      const side = ps ? 1 : -1; let sh, el, tw, z;
      if (st.punch != null) {
        const p = st.punch;
        if (p < 0.4) { const k = ease(p / 0.4); sh = lerp(-1.1, -0.5, k); el = lerp(2.05, 2.45, k); tw = lerp(0, 0.38, k); z = 0.32; }
        else { const k = (p - 0.4) / 0.6, k2 = Math.pow(k, 1.4); sh = lerp(-0.5, -1.62, k2); el = lerp(2.45, 0.05, k2); tw = lerp(0.38, -0.42, k2); z = lerp(0.32, 0.12, k2); lean += 0.14 * k2; }
      } else { const f = ease(st.recoil / 0.3); sh = lerp(-1.1, -1.62, f); el = lerp(2.05, 0.05, f); tw = -0.42 * f; z = lerp(0.32, 0.12, f); lean += 0.14 * f; }
      if (ps) { aR = sh; eR = el; zR = -z; } else { aL = sh; eL = el; zL = z; }
      twist = side * tw;
    }
    u.chest.rotation.x += lean; u.chest.rotation.y += twist;
    const ra = pun ? 45 : 17; if (tuck > 0.01) { aL += (-1.3 - aL) * tuck; aR += (-1.3 - aR) * tuck; eL += (1.9 - eL) * tuck; eR += (1.9 - eR) * tuck; }
    u.arms[0].sh.rotation.y = u.arms[1].sh.rotation.y = 0; u.arms[0].sh.rotation.x = to('aL', aL, ra); u.arms[1].sh.rotation.x = to('aR', aR, ra); u.arms[0].el.rotation.x = -to('eL', eL, ra); u.arms[1].el.rotation.x = -to('eR', eR, ra);
    u.arms[0].sh.rotation.z = to('zL', -0.12 + zL - air * 0.35, ra); u.arms[1].sh.rotation.z = to('zR', 0.12 + zR + air * 0.35, ra);
    u.castLight.visible = !!(st.cast > 0 || st.charge);
    if (st.castCol) u.castLight.material = glow(st.castCol, 1.5);
    u.hips.rotation.set(rolling ? ease(st.roll) * Math.PI * 2 : 0, strafe * 0.85, (st.sidestep || 0) + to('bank', Math.max(-0.2, Math.min(0.2, (st.turn || 0) * -0.035 * Math.min(1, gs / 4))), 7));
    model.rotation.z = 0;
    if (st.pose && st.pose(u, model, dt) === false) st.pose = null; // v6 moves: a move of your own design overrides the joints (world/moves3d.js)
    if (st.dead) { u.hips.rotation.x = Math.min(1.45, (u.dead = (u.dead || 0) + dt * 2.2)); u.hips.position.y = Math.max(0.15, u.hips.position.y - u.dead * 0.4); }
    else u.dead = 0;
    return;
  }
  if (u.anim) u.anim(dt, st, t);
  if (u.pose) { // v20: the whole body says what is coming, throws itself into it, and sags after
    const p = u.pose, q = u.q || (u.q = { x: 0, y: 0, z: 0, h: 0, s: 1 }), k = st.windup && st.tell != null ? st.tell : 0, a = !st.windup && st.actK > 0 ? st.actK : 0, o = !st.windup && !a ? st.open || 0 : 0; let x = 0, y = 0, z = 0, h = 0, s = 1, r = 12;
    const e = 1 - (1 - k) * (1 - k), hit = a ? Math.sin(Math.min(1, a * 1.6) * Math.PI) : 0;
    switch (st.tk) { case 'snap': x = -0.32 * e + 0.42 * hit; h = -0.06 * e; break; case 'crouch': x = 0.2 * e - 0.3 * hit; h = -0.34 * e + 0.1 * hit; s = 1 + 0.05 * e; break; case 'rear': x = -0.5 * e + 0.6 * (a ? 1 - a * 0.4 : 0); h = 0.14 * e; break; case 'sweep': y = -0.95 * e + (a ? 0.95 + 1.1 * Math.min(1, a * 1.8) : 0); z = 0.1 * e; break; case 'spin': y = -0.7 * e + (a ? 0.7 + 6.283 * Math.min(1, a * 1.15) : 0); h = -0.16 * e; break; case 'swell': s = 1 + 0.2 * e + 0.25 * hit; break; case 'inhale': x = -0.42 * e + (a ? 0.62 : 0); s = 1 + 0.07 * e; break; }
    if (k > 0.55) { x += Math.sin(t * 46) * 0.012 * k; z += Math.sin(t * 39) * 0.014 * k; } if (o > 0) { x += 0.2 * o; h -= 0.1 * o; z += Math.sin(t * 7) * 0.03 * o; } if (a) r = 26;
    const c = 1 - Math.exp(-r * dt); if (a && (st.tk === 'spin' || st.tk === 'sweep')) q.y = y; else { if (Math.abs(q.y) > 3.2) q.y %= 6.283; if (q.y > 3.15) q.y -= 6.283; q.y += (y - q.y) * c; } q.x += (x - q.x) * c; q.z += (z - q.z) * c; q.h += (h - q.h) * c; q.s += (s - q.s) * c; p.rotation.set(q.x, q.y, q.z); p.position.y = q.h; p.scale.setScalar(q.s);
  }
}

/* ───────────── beasts ───────────── */
export function beast(name, fam, col, type) {
  const root = new THREE.Group(), pose = new THREE.Group(), body = new THREE.Group(); root.add(pose); pose.add(body);
  const base = mix(col || '#8a8a8a', '#1d1a24', 0.45), dark = mix(base, '#0a0810', 0.5), eyeC = { wolves: '#9fd2ff', raptors: '#ffcf4d', ents: '#7dffb0', vines: '#d6ff6b', serpents: '#ff6b6b', wyverns: '#ffb347', swarms: '#ffe9a0' }[fam] || '#ff4b4b';
  const M = mat(base), D = mat(dark), E = glow(eyeC, 3);
  const scale = type === 'boss' ? 2.3 : type === 'micro' ? 0.5 : 1;
  if (fam === 'humanoid') return humanoid(null, 'Human');
  let anim = null; const gait = { ph: Math.random() * 6 }; // the gait's own clock: speeding up never makes the legs jump
  if (fam === 'wolves') {
    const torso = mesh(sph(0.55, 10, 8), M); torso.scale.set(0.8, 0.75, 1.6); torso.position.y = 1.05; body.add(torso);
    const neck = new THREE.Group(); neck.position.set(0, 1.25, 0.8); body.add(neck);
    neck.add(mesh(sph(0.36, 8, 6), M, 0, 0.1, 0.25));
    const snout = mesh(box(0.26, 0.22, 0.5), D, 0, 0.0, 0.6); neck.add(snout);
    for (const s of [-1, 1]) { neck.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 4), D, s * 0.18, 0.45, 0.15)); neck.add(mesh(sph(0.055, 6, 5), E, s * 0.14, 0.18, 0.5)); }
    const tail = mesh(cyl(0.08, 0.03, 0.9), M, 0, 1.15, -0.95); tail.rotation.x = -0.9; body.add(tail);
    const legs = [];
    [[-0.32, 0.65], [0.32, 0.65], [-0.32, -0.65], [0.32, -0.65]].forEach((p) => { const l = new THREE.Group(); l.position.set(p[0], 0.95, p[1]); l.add(mesh(cyl(0.12, 0.07, 0.95), D, 0, -0.47, 0)); body.add(l); legs.push(l); });
    anim = (dt, st, t) => { const s = Math.min(1, (st.speed || 0) / 5), ph = (gait.ph += dt * (4 + (st.speed || 0) * 1.6)); legs.forEach((l, i) => l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 * s); body.position.y = Math.abs(Math.sin(ph)) * 0.08 * s; neck.rotation.x = st.windup ? -0.5 : st.cast ? 0.4 : Math.sin(t * 2) * 0.05; tail.rotation.z = Math.sin(t * 6) * 0.3; };
  } else if (fam === 'raptors') {
    const torso = mesh(sph(0.45, 10, 8), M); torso.scale.set(0.75, 0.8, 1.5); torso.position.y = 1.2; body.add(torso);
    const neck = new THREE.Group(); neck.position.set(0, 1.45, 0.6); body.add(neck);
    neck.add(mesh(cyl(0.12, 0.18, 0.7), M, 0, 0.3, 0.1));
    const head = mesh(box(0.3, 0.3, 0.6), M, 0, 0.7, 0.35); neck.add(head);
    neck.add(mesh(box(0.26, 0.08, 0.5), D, 0, 0.53, 0.4));
    for (const s of [-1, 1]) neck.add(mesh(sph(0.05, 6, 5), E, s * 0.14, 0.78, 0.5));
    const tail = mesh(new THREE.ConeGeometry(0.22, 1.6, 6), M, 0, 1.3, -1.2); tail.rotation.x = -Math.PI / 2 - 0.15; body.add(tail);
    const legs = [];
    for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.25, 1.1, 0); l.add(mesh(cyl(0.13, 0.06, 1.1), D, 0, -0.55, 0)); l.add(mesh(box(0.14, 0.06, 0.4), D, 0, -1.08, 0.15)); body.add(l); legs.push(l); }
    anim = (dt, st, t) => { const s = Math.min(1, (st.speed || 0) / 6), ph = (gait.ph += dt * (5 + (st.speed || 0) * 1.4)); legs[0].rotation.x = Math.sin(ph) * 0.9 * s; legs[1].rotation.x = -Math.sin(ph) * 0.9 * s; body.position.y = Math.abs(Math.sin(ph)) * 0.1 * s; neck.rotation.x = st.windup ? -0.6 : st.cast ? 0.5 : 0; tail.rotation.y = Math.sin(t * 3) * 0.2; };
  } else if (fam === 'ents') {
    const bark = mat(mix(base, '#3a2a1c', 0.5)), leaf = mat(mix(col || '#6fa56a', '#16301f', 0.35));
    const trunk = mesh(cyl(0.45, 0.7, 3.2, 9), bark, 0, 2.2, 0); body.add(trunk);
    for (const s of [-1, 1]) body.add(mesh(sph(0.09, 6, 5), E, s * 0.2, 3.0, 0.45));
    const arms = [];
    for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.55, 3.2, 0); a.add(mesh(cyl(0.16, 0.1, 2.2, 6), bark, 0, -1.1, 0)); a.add(mesh(sph(0.5, 7, 5), leaf, 0, -2.1, 0)); a.rotation.z = s * 0.35; body.add(a); arms.push(a); }
    for (let i = 0; i < 5; i++) body.add(mesh(new THREE.IcosahedronGeometry(1 + (i % 2) * 0.4, 0), leaf, Math.cos(i * 1.3) * 0.9, 4.2 + (i % 3) * 0.4, Math.sin(i * 1.3) * 0.9));
    const legs = [];
    for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.35, 0.9, 0); l.add(mesh(cyl(0.3, 0.42, 1.0, 7), bark, 0, -0.45, 0)); body.add(l); legs.push(l); }
    anim = (dt, st, t) => { const s = Math.min(1, (st.speed || 0) / 3), ph = (gait.ph += dt * (2 + (st.speed || 0))); legs[0].rotation.x = Math.sin(ph) * 0.4 * s; legs[1].rotation.x = -Math.sin(ph) * 0.4 * s; arms.forEach((a, i) => a.rotation.x = st.windup ? -2.2 : st.cast ? -0.4 : Math.sin(t + i) * 0.1); body.rotation.z = Math.sin(t * 0.7) * 0.03; };
  } else if (fam === 'vines') {
    const bulb = mesh(sph(0.7, 9, 7), M, 0, 0.5, 0); bulb.scale.y = 0.7; body.add(bulb);
    body.add(mesh(sph(0.12, 6, 5), E, 0, 0.75, 0.55));
    const ten = [];
    for (let i = 0; i < 6; i++) {
      const chain = []; let parent = body; const a = i / 6 * Math.PI * 2;
      for (let k = 0; k < 6; k++) { const g = new THREE.Group(); if (k === 0) g.position.set(Math.cos(a) * 0.45, 0.7, Math.sin(a) * 0.45); else g.position.y = 0.38; g.add(mesh(cyl(0.07 - k * 0.009, 0.08 - k * 0.009, 0.4, 5), k > 3 ? D : M, 0, 0.2, 0)); parent.add(g); parent = g; chain.push(g); }
      parent.add(mesh(new THREE.ConeGeometry(0.06, 0.25, 4), E, 0, 0.45, 0)); ten.push({ chain, a });
    }
    anim = (dt, st, t) => ten.forEach((tt, i) => tt.chain.forEach((g, k) => { g.rotation.x = Math.sin(t * 2.4 + i + k * 0.6) * 0.35 + (st.windup ? 0.25 : 0); g.rotation.z = Math.cos(t * 1.9 + i * 2 + k * 0.5) * 0.3 + (k === 0 ? Math.cos(tt.a) * 0.4 : 0); }));
  } else if (fam === 'serpents') {
    const segs = []; let prev = null;
    for (let i = 0; i < 16; i++) { const r = 0.32 * (1 - i / 22); const s = mesh(sph(r, 8, 6), i % 3 ? M : D, 0, r, -i * 0.42); body.add(s); segs.push(s); }
    const head = mesh(box(0.45, 0.3, 0.7), M, 0, 0.45, 0.4); body.add(head);
    for (const s of [-1, 1]) head.add(mesh(sph(0.05, 6, 5), E, s * 0.16, 0.1, 0.25));
    anim = (dt, st, t) => { const ph = (gait.ph += dt * (3 + (st.speed || 0))); segs.forEach((s, i) => { s.position.x = Math.sin(ph - i * 0.5) * 0.35 * (i / 16 + 0.2); }); head.position.x = Math.sin(ph + 0.5) * 0.08; head.position.y = st.windup ? 1.2 : 0.45; head.rotation.x = st.windup ? -0.4 : 0; };
  } else if (fam === 'wyverns') {
    const torso = mesh(sph(0.6, 10, 8), M); torso.scale.set(0.8, 0.7, 1.8); torso.position.y = 0; body.add(torso);
    const neck = new THREE.Group(); neck.position.set(0, 0.2, 1.0); body.add(neck);
    neck.add(mesh(cyl(0.14, 0.25, 1.1), M, 0, 0.35, 0.3)); const hd = mesh(box(0.36, 0.3, 0.8), D, 0, 0.85, 0.65); neck.add(hd);
    for (const s of [-1, 1]) { neck.add(mesh(sph(0.06, 6, 5), E, s * 0.16, 0.95, 0.9)); neck.add(mesh(new THREE.ConeGeometry(0.05, 0.4, 4), D, s * 0.12, 1.1, 0.35)); }
    const tail = mesh(new THREE.ConeGeometry(0.25, 2.4, 6), M, 0, 0, -2.0); tail.rotation.x = -Math.PI / 2; body.add(tail);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.4, 0.3, 0.2); body.add(w);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, s * 3.4, 0.2, -0.6, 0, 0, -1.3, s * 2.4, -0.1, -1.6], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.computeVertexNormals();
      w.add(new THREE.Mesh(g, mat(mix(base, '#3a1220', 0.3), { side: THREE.DoubleSide, transparent: true, opacity: 0.92 }))); wings.push({ w, s });
    }
    anim = (dt, st, t) => { const f = Math.sin(gait.ph += dt * (3.5 + Math.min(1, (st.speed || 0) / 3) * 2.5)); wings.forEach((x) => x.w.rotation.z = x.s * f * 0.7); body.position.y = Math.sin(t * 3.5) * 0.15; neck.rotation.x = st.windup ? -0.5 : 0; };
  } else if (BUILD[fam]) anim = BUILD[fam]({ THREE, root, body, mesh, cyl, sph, box, mat, glow, mix, col, M, D, E }); else { // swarms
    const n = 26, g = new THREE.TetrahedronGeometry(0.06), im = new THREE.InstancedMesh(g, glow(eyeC, 2.5), n); body.add(im);
    const seeds = Array.from({ length: n }, (_, i) => [Math.random() * 6, 0.4 + Math.random() * 0.6, Math.random() * 6]);
    const m4 = new THREE.Matrix4();
    anim = (dt, st, t) => { seeds.forEach((s, i) => { m4.makeTranslation(Math.cos(t * 3 + s[0]) * s[1], 1.2 + Math.sin(t * 4 + s[2]) * 0.4, Math.sin(t * 2.6 + s[0]) * s[1]); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; };
  }
  root.scale.setScalar(scale);
  root.userData = { kind: 'beast', pose, fam, anim, scale, flying: fam === 'wyverns' };
  compact(root);
  root.traverse((m) => { if (m.isMesh) m.userData.owner = root; });
  return root;
}

/* ───────────── architecture: basalt, lacquer and gold ───────────── */
const BASALT = '#38343f', BASALT2 = '#4a4552', LACQUER = '#6e2128', GOLD = '#e9b65c', ROOF = '#1c2b33', PAPER = '#ffb45c';
function roof(w, d, h) {
  const g = new THREE.Group();
  const r = mesh(new THREE.CylinderGeometry(0.1, 1, 1, 4, 1), mat(ROOF, { roughness: 0.6 })); r.rotation.y = Math.PI / 4; r.scale.set(w * 0.78, h, d * 0.78); r.position.y = h / 2; g.add(r);
  const eave = mesh(box(w * 1.12, 0.25, d * 1.12), mat(ROOF)); eave.position.y = 0.05; g.add(eave);
  const trim = mesh(box(w * 1.14, 0.12, d * 1.14), mat(GOLD, { metalness: 0.7, roughness: 0.35 })); trim.position.y = -0.1; g.add(trim);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const tip = mesh(new THREE.ConeGeometry(0.18, 1.1, 4), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), sx * w * 0.56, 0.35, sz * d * 0.56); tip.rotation.set(sz * 0.7, 0, -sx * 0.7); g.add(tip); }
  return g;
}
export function hall(w, d, h, o = {}) { // hollow: walls you can walk inside, a door gap 3 m wide, a floor, a ceiling and lamps
  const g = new THREE.Group(), B = 0.15, T = 0.6, DW = 3, DH = 4.2, wm = mat(BASALT);
  g.add(mesh(box(w + 2, B, d + 2), mat(BASALT2), 0, B / 2, 0));
  g.add(mesh(box(w - 2 * T, 0.05, d - 2 * T), mat('#5a4030', { roughness: 0.8 }), 0, B + 0.03, 0)); // a plank floor
  g.add(mesh(box(T, h, d), wm, -w / 2 + T / 2, B + h / 2, 0)); g.add(mesh(box(T, h, d), wm, w / 2 - T / 2, B + h / 2, 0));
  g.add(mesh(box(w, h, T), wm, 0, B + h / 2, -d / 2 + T / 2));
  const sw = (w - DW) / 2; // the front wall, either side of the door, and the lintel over it
  g.add(mesh(box(sw, h, T), wm, -(DW / 2 + sw / 2), B + h / 2, d / 2 - T / 2)); g.add(mesh(box(sw, h, T), wm, DW / 2 + sw / 2, B + h / 2, d / 2 - T / 2));
  g.add(mesh(box(DW, h - DH, T), wm, 0, B + DH + (h - DH) / 2, d / 2 - T / 2));
  g.add(mesh(box(w, 0.4, d), mat('#2a2026'), 0, B + h - 0.2, 0)); // the ceiling, seen from inside
  const lamp = glow('#ffd98a', 1.6);
  for (const lx of [-w / 4, w / 4]) for (const lz of [-d / 4, d / 4]) { g.add(mesh(box(0.08, 1.2, 0.08), mat('#111'), lx, B + h - 1, lz)); g.add(mesh(sph(0.45, 10, 8), lamp, lx, B + h - 1.8, lz)); }
  g.add(mesh(box(w * 0.4, 0.9, 1.2), mat('#4a3020'), 0, B + 0.45, -d / 2 + 2.5)); // a counter or altar at the back
  const n = Math.max(2, Math.round(w / 5));
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; g.add(mesh(cyl(0.35, 0.4, h, 8), mat(LACQUER), x, B + h / 2, d / 2 + 0.6)); }
  const win = glow(PAPER, 0.75);
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; if (Math.abs(x) < 2.5) continue; g.add(mesh(box(1.6, 2.2, 0.15), win, x, B + h * 0.55, d / 2 + 0.05)); g.add(mesh(box(1.6, 2.2, 0.15), win, x, B + h * 0.55, d / 2 - T - 0.05)); }
  g.add(mesh(box(3.6, 0.35, 0.4), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), 0, B + DH + 0.2, d / 2 + 0.1));
  const rf = roof(w + 3, d + 3, o.roofH || h * 0.55); rf.position.y = B + h + 0.2; g.add(rf);
  if (o.tiers) { const r2 = roof(w * 0.6, d * 0.6, h * 0.35); r2.position.y = B + h + (o.roofH || h * 0.55) * 0.8; g.add(r2); }
  if (o.banner) { const b = mesh(box(2.2, 6, 0.1), mat(o.banner), w / 2 - 1.5, B + h - 3.5, d / 2 + 0.8); g.add(b); const b2 = b.clone(); b2.position.x = -w / 2 + 1.5; g.add(b2); }
  // the walls as boxes in the hall's own frame (x across, z towards the door), for colliders
  g.userData.walls = [[-w / 2 + T / 2, 0, T, d], [w / 2 - T / 2, 0, T, d], [0, -d / 2 + T / 2, w, T], [-(DW / 2 + sw / 2), d / 2 - T / 2, sw, T], [DW / 2 + sw / 2, d / 2 - T / 2, sw, T], [0, -d / 2 + 2.5, w * 0.4, 1.2]];
  return g;
}
export function pagoda(tiers = 5, base = 18) {
  const g = new THREE.Group(); let y = 0, w = base;
  g.add(mesh(box(base + 6, 2, base + 6), mat(BASALT2), 0, 1, 0)); y = 2;
  for (let i = 0; i < tiers; i++) {
    const h = i === 0 ? 7 : 5.2;
    g.add(mesh(box(w, h, w), mat(i % 2 ? BASALT : '#241f2a'), 0, y + h / 2, 0));
    for (const s of [-1, 1]) for (const a of [0, 1]) { const p = mesh(box(a ? 0.5 : w * 0.7, h * 0.6, a ? w * 0.7 : 0.5), glow(PAPER, 0.55), a ? s * w / 2 : 0, y + h * 0.55, a ? 0 : s * w / 2); g.add(p); }
    const r = roof(w + 4, w + 4, 3.2); r.position.y = y + h + 0.1; g.add(r);
    y += h + 3; w *= 0.8;
  }
  const spire = mesh(cyl(0.2, 0.6, 12, 6), mat(GOLD, { metalness: 0.8, roughness: 0.3 }), 0, y + 6, 0); g.add(spire);
  const orb = mesh(sph(1.1, 12, 10), glow('#ffd98a', 3, { fog: false }), 0, y + 12.5, 0); g.add(orb);
  g.userData.top = y + 12.5;
  return g;
}
/* Azarius: a dragon coiled about the pagoda's crown */
export function dragonHead() {
  const head = new THREE.Group(), skin = mat('#1f5c4e', { roughness: 0.45 }), dark = mat('#173f37'), horn = mat(GOLD, { metalness: 0.7, roughness: 0.35 }), bone = mat('#efe6cf', { roughness: 0.6 });
  const wedge = (w, h, d, k) => { const g = box(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setXYZ(i, p.getX(i) * k, p.getY(i) * (k + 0.15), p.getZ(i)); g.computeVertexNormals(); return g; };
  head.add(mesh(wedge(2.7, 2.1, 2.6, 0.82), skin, 0, 0.15, 0.6)); head.add(mesh(wedge(1.9, 1.05, 2.9, 0.62), skin, 0, 0.05, 3.1));
  const jaw = new THREE.Group(); jaw.position.set(0, -0.65, 1.2); jaw.rotation.x = 0.24; jaw.add(mesh(wedge(1.7, 0.5, 3.4, 0.55), dark, 0, 0, 1.6)); head.add(jaw); head.userData.jaw = jaw;
  for (const s of [-1, 1]) {
    head.add(mesh(sph(0.34, 9, 7), glow('#ffd98a', 4, { fog: false }), s * 0.98, 0.72, 1.75)); const brow = mesh(box(0.95, 0.3, 1.3), dark, s * 0.95, 1.12, 1.6); brow.rotation.set(0.25, 0, s * 0.38); head.add(brow);
    head.add(mesh(sph(0.16, 6, 5), dark, s * 0.38, 0.45, 4.45));
    const h = mesh(new THREE.ConeGeometry(0.32, 3.6, 6), horn, s * 0.95, 1.9, -0.9); h.rotation.x = -1.0; h.rotation.z = -s * 0.25; head.add(h);
    for (let i = 0; i < 4; i++) { const t = mesh(new THREE.ConeGeometry(0.12, i ? 0.42 : 0.75, 5), bone, s * (0.6 + (3 - i) * -0.0 + i * 0.07), -0.6, 4.2 - i * 0.62); t.rotation.x = Math.PI; head.add(t); }
    for (let i = 0; i < 4; i++) { const m = mesh(new THREE.ConeGeometry(0.3, 2.2 - i * 0.25, 4), dark, s * (1.45 - i * 0.1), 0.9 - i * 0.6, -0.9); m.rotation.set(-1.35, 0, -s * (0.5 + i * 0.12)); head.add(m); }
    const w = mesh(cyl(0.06, 0.02, 4.5), glow('#ffd98a', 1.5), s * 1.6, -0.2, 4.0); w.rotation.set(1.2, 0, s * 0.9); head.add(w);
  }
  return head;
}
export function dragon(radius = 16, height = 34) {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * Math.PI * 5.2; pts.push(new THREE.Vector3(Math.cos(a) * (radius - t * 6), t * height, Math.sin(a) * (radius - t * 6))); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 240, 1.6, 10, false);
  // taper towards the tail (start) and neck (end)
  const pos = tube.attributes.position, tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const seg = Math.floor(i / 11) / 240, k = Math.min(1, seg * 4) * (seg > 0.92 ? 0.7 : 1);
    const c = curve.getPoint(seg); tmp.fromBufferAttribute(pos, i).sub(c).multiplyScalar(0.25 + 0.75 * k).add(c); pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  tube.computeVertexNormals();
  g.add(mesh(tube, mat('#1f5c4e', { roughness: 0.45, metalness: 0.25 })));
  // dorsal glow
  const fin = new THREE.TubeGeometry(curve, 240, 0.35, 5, false); const f = mesh(fin, glow('#ffd98a', 0.9)); f.position.y = 1.4; g.add(f);
  const end = curve.getPoint(1), dir = curve.getTangent(1);
  const head = dragonHead(); head.position.copy(end); head.lookAt(end.clone().add(new THREE.Vector3(dir.x, 0.2, dir.z))); g.add(head);
  g.userData.head = head;
  return g;
}
export function torii(w = 14, h = 11) {
  const g = new THREE.Group(), L = mat(LACQUER), Bk = mat('#120e14');
  for (const s of [-1, 1]) g.add(mesh(cyl(0.55, 0.65, h, 10), L, s * w / 2, h / 2, 0));
  g.add(mesh(box(w + 4, 0.9, 1.2), Bk, 0, h + 0.2, 0));
  g.add(mesh(box(w + 1, 0.6, 0.8), L, 0, h - 2, 0));
  g.add(mesh(box(2.4, 2.2, 0.3), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), 0, h - 0.9, 0.45));
  return g;
}
export function lantern() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.08, 0.1, 3.2, 6), mat('#120e14'), 0, 1.6, 0));
  g.add(mesh(box(0.55, 0.75, 0.55), glow(PAPER, 1.1), 0, 3.4, 0));
  g.add(mesh(new THREE.ConeGeometry(0.5, 0.35, 4), mat(ROOF), 0, 3.95, 0));
  return g;
}
export function well(kind = 'well') {
  const g = new THREE.Group();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, b = mesh(box(1.2, 0.9, 0.6), mat(BASALT2), Math.cos(a) * 1.9, 0.45, Math.sin(a) * 1.9); b.rotation.y = -a + Math.PI / 2; g.add(b); }
  g.add(mesh(cyl(1.7, 1.7, 0.2, 18), glow('#2f7f6c', 0.32, { roughness: 0.12, metalness: 0.3 }), 0, 0.75, 0)); // water, faintly lit by the mana in it
  return g;
}
export function shrine() {
  const g = new THREE.Group(), S = mat(BASALT2);
  for (const s of [-1, 1]) g.add(mesh(box(0.9, 5, 0.9), S, s * 2, 2.5, 0));
  g.add(mesh(box(5.6, 0.8, 1.2), S, 0, 5.2, 0));
  // a bronze bell hung from the lintel
  const bronze = mat('#6e5a34', { metalness: 0.75, roughness: 0.4 });
  g.add(mesh(cyl(0.03, 0.03, 0.9, 5), mat('#120e14'), 0, 4.35, 0)); g.add(mesh(cyl(0.22, 0.55, 0.9, 12), bronze, 0, 3.5, 0)); g.add(mesh(cyl(0.56, 0.58, 0.08, 12), bronze, 0, 3.05, 0));
  return g;
}
export function tablet() {
  const g = new THREE.Group();
  const s = mesh(box(1.8, 3.2, 0.5), mat(BASALT), 0, 1.5, 0); s.rotation.z = 0.06; g.add(s);
  g.add(mesh(box(1.1, 1.6, 0.05), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), 0, 1.8, 0.27));
  return g;
}
export function cache() {
  const g = new THREE.Group(), m = mat('#5fae8a', { roughness: 0.18, metalness: 0.1, emissive: new THREE.Color('#5fae8a'), emissiveIntensity: 0.12 });
  for (let i = 0; i < 5; i++) { const c = mesh(new THREE.OctahedronGeometry(0.35 + (i % 2) * 0.2, 0), m, Math.cos(i * 1.3) * 0.5, 0.4 + (i % 3) * 0.2, Math.sin(i * 1.3) * 0.5); c.scale.y = 2; c.rotation.z = (i - 2) * 0.25; g.add(c); }
  g.add(mesh(new THREE.DodecahedronGeometry(0.7, 0), mat(BASALT2), 0, 0.2, 0));
  return g;
}
export function dummy() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.12, 0.14, 2, 6), mat('#3b2a1c'), 0, 1, 0));
  g.add(mesh(box(1.4, 0.18, 0.18), mat('#3b2a1c'), 0, 1.5, 0));
  g.add(mesh(sph(0.35, 8, 6), mat('#6b5236'), 0, 2.25, 0));
  const t = mesh(cyl(0.6, 0.6, 0.1, 18), mat('#e7dcc4'), 0, 1.4, 0.2); t.rotation.x = Math.PI / 2; g.add(t);
  const r = mesh(cyl(0.38, 0.38, 0.12, 18), mat('#a42828'), 0, 1.4, 0.22); r.rotation.x = Math.PI / 2; g.add(r);
  return g;
}
export function stone(kg) {
  const r = Math.cbrt(3 * kg / (4 * Math.PI * 2600)); // basalt: 2,600 kg per cubic metre
  const g = new THREE.Group(), s = mesh(new THREE.DodecahedronGeometry(r, 0), mat('#4a4553', { roughness: 0.95 }), 0, r * 0.85, 0);
  s.scale.set(1.15, 0.85, 1); g.add(s); g.userData.r = r; g.userData.rock = s;
  return g;
}
/* the ribs of something that died here long before the monks came */
export function ribs() {
  const g = new THREE.Group(), m = mat('#bdb3a3', { roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = t * Math.PI * 0.95; pts.push(new THREE.Vector3(Math.cos(a) * 28, Math.sin(a) * 42 - 6, 0)); }
    const c = new THREE.CatmullRomCurve3(pts), tb = mesh(new THREE.TubeGeometry(c, 30, 1.4 - i * 0.06, 6), m);
    tb.position.z = i * 9 - 36; tb.rotation.y = 0.12 * (i - 4) * 0.2; g.add(tb);
    const mirror = tb.clone(); mirror.scale.x = -1; g.add(mirror);
  }
  const spine = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 34, -46), new THREE.Vector3(0, 37, 0), new THREE.Vector3(0, 33, 44)]), 40, 2.2, 8), m); g.add(spine);
  return g;
}
export function worldTree() {
  const g = new THREE.Group(), T = G.TREE;
  const bark = mat('#2a2230', { roughness: 0.95 });
  g.add(mesh(cyl(T.r * 0.55, T.r, T.h * 0.75, 16), bark, 0, T.h * 0.375, 0));
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rt = mesh(cyl(1.5, 5, 45, 7), bark, Math.cos(a) * T.r * 1.1, 6, Math.sin(a) * T.r * 1.1); rt.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); g.add(rt); }
  const leaf = glow('#3fbf94', 0.55, { fog: false, roughness: 0.9 });
  for (let i = 0; i < 26; i++) { const a = i * 2.39, rr = 20 + (i % 5) * 14; const c = mesh(new THREE.IcosahedronGeometry(22 + (i % 4) * 7, 0), leaf, Math.cos(a) * rr, T.h * 0.78 + (i % 6) * 9, Math.sin(a) * rr); g.add(c); }
  return g;
}
export function obelisk(h = 14) {
  const g = new THREE.Group();
  g.add(mesh(box(2.4, 1, 2.4), mat(BASALT2), 0, 0.5, 0));
  const o = mesh(new THREE.CylinderGeometry(0.55, 1.05, h, 4), mat('#2a2632', { roughness: 0.6 }), 0, h / 2 + 1, 0); o.rotation.y = Math.PI / 4; g.add(o);
  for (let i = 0; i < 5; i++) g.add(mesh(box(0.12, 0.9, 1.5 - i * 0.12), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), 0.62 - i * 0.05, 3 + i * 2.2, 0));
  g.add(mesh(new THREE.OctahedronGeometry(0.5, 0), mat(GOLD, { metalness: 0.8, roughness: 0.3 }), 0, h + 1.4, 0));
  return g;
}
export function banner(col) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.08, 0.1, 9, 6), mat('#120e14'), 0, 4.5, 0));
  g.add(mesh(box(1.8, 0.12, 0.12), mat(GOLD, { metalness: 0.7 }), 0, 8.6, 0));
  g.add(mesh(box(1.5, 5.2, 0.06), mat(col, { side: THREE.DoubleSide }), 0, 5.9, 0.05));
  g.add(mesh(box(0.6, 0.6, 0.07), mat(GOLD, { metalness: 0.7, roughness: 0.35 }), 0, 6.6, 0.1));
  return g;
}
export function brazier() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.25, 0.4, 1.1, 8), mat('#1a1418'), 0, 0.55, 0));
  g.add(mesh(cyl(0.75, 0.45, 0.45, 10), mat('#2a2026', { metalness: 0.4 }), 0, 1.3, 0));
  const f = mesh(new THREE.ConeGeometry(0.5, 1.3, 7), glow('#ff9a3d', 3.2, { transparent: true, opacity: 0.9, fog: false }), 0, 2.1, 0); g.add(f); g.userData.flame = f;
  g.add(mesh(new THREE.ConeGeometry(0.28, 0.8, 6), glow('#ffe2a0', 4, { fog: false }), 0, 1.95, 0));
  return g;
}
export function blossom() {
  const g = new THREE.Group();
  g.add(mesh(box(2.6, 0.8, 2.6), mat(BASALT2), 0, 0.4, 0));
  const t = mesh(cyl(0.18, 0.32, 4.2, 6), mat('#2a1c20'), 0, 2.6, 0); t.rotation.z = 0.15; g.add(t);
  const pet = glow('#ffc6e0', 0.35, { roughness: 0.9 });
  [[0, 5.2, 0, 1.8], [1.1, 4.8, 0.6, 1.3], [-1.0, 4.9, -0.5, 1.4], [0.3, 5.9, -0.8, 1.1]].forEach((c) => g.add(mesh(new THREE.IcosahedronGeometry(c[3], 0), pet, c[0], c[1], c[2])));
  return g;
}
export function bonsai() {
  const g = new THREE.Group();
  g.add(mesh(box(2.2, 0.8, 2.2), mat(BASALT2), 0, 0.4, 0));
  const t = mesh(cyl(0.16, 0.3, 3, 6), mat('#2a1c20'), 0.2, 2.1, 0); t.rotation.z = -0.35; g.add(t);
  [[0.9, 3.4, 0, 1.3], [-0.4, 3.9, 0.3, 1.0], [0.4, 4.4, -0.3, 0.8]].forEach((c) => { const m = mesh(new THREE.SphereGeometry(c[3], 7, 5), mat('#1f3a2a'), c[0], c[1], c[2]); m.scale.y = 0.45; g.add(m); });
  return g;
}
/* Pell the trader's market stall: a counter of goods under a striped awning. The front (+z) faces his customers. */
export function stall() {
  const g = new THREE.Group(), wood = mat('#4a3426'), dark = mat('#2a1c14');
  g.add(mesh(box(3.6, 0.95, 0.9), wood, 0, 0.475, 0));                       // the counter
  g.add(mesh(box(3.8, 0.08, 1.05), dark, 0, 0.99, 0.02));                     // its top
  g.add(mesh(box(3.4, 0.5, 0.04), mat(LACQUER), 0, 0.55, 0.47));             // a red skirt on the front
  for (const [x, z, h] of [[-1.8, 0.5, 2.5], [1.8, 0.5, 2.5], [-1.8, -1.9, 3.1], [1.8, -1.9, 3.1]]) g.add(mesh(cyl(0.06, 0.07, h, 6), dark, x, h / 2, z));
  const stripe = [mat('#8a2330'), mat('#e9d3a8')];                            // the awning, sloping down to the front
  for (let i = 0; i < 7; i++) { const a = mesh(box(0.56, 0.05, 2.7), stripe[i % 2], -1.68 + i * 0.56, 2.8, -0.7); a.rotation.x = -0.22; g.add(a); }
  for (let i = 0; i < 7; i++) g.add(mesh(new THREE.ConeGeometry(0.28, 0.3, 3), stripe[i % 2], -1.68 + i * 0.56, 2.38, 0.66));
  // goods: ingots, a crate, turnips, a jar of fog and a boot
  [['#c3cad6', -1.3], ['#6d6c74', -1.0], ['#b5874a', -0.7]].forEach(([c, x]) => { for (let k = 0; k < 3; k++) g.add(mesh(box(0.26, 0.08, 0.12), mat(c, { metalness: 0.7, roughness: 0.35 }), x, 1.07 + k * 0.08, 0.15 - (k % 2) * 0.05)); });
  g.add(mesh(box(0.5, 0.36, 0.42), mat('#6b4a2b'), 0.1, 1.21, -0.05));
  for (let k = 0; k < 4; k++) g.add(mesh(sph(0.09, 6, 5), mat('#d9c7e6'), 0.6 + (k % 2) * 0.17, 1.11 + Math.floor(k / 2) * 0.1, 0.12 - (k % 2) * 0.12));
  g.add(mesh(cyl(0.12, 0.12, 0.3, 10), mat('#cfe3ea', { transparent: true, opacity: 0.55, roughness: 0.1 }), 1.15, 1.18, 0.05));
  g.add(mesh(box(0.14, 0.3, 0.12), mat('#3b2a1c'), 1.45, 1.18, -0.1)); g.add(mesh(box(0.14, 0.1, 0.3), mat('#3b2a1c'), 1.45, 1.08, 0.0));
  g.add(mesh(box(0.42, 0.5, 0.05), glow(PAPER, 0.9), 1.8, 2.05, 0.52));       // a lit paper sign on the post
  return g;
}
export const COLOURS = { BASALT, BASALT2, LACQUER, GOLD, ROOF, PAPER };
