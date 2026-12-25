/* Elysium: what a technique physically does to the world, drawn. No glitter: dust, stone, heat, frost, current, light.
   Every effect here is sized by its energy in joules. Everything is pooled: a fixed set of meshes made once, reused,
   and no allocation in the per-frame loops. main.js decides what happens (damage, knockback); this file shows it. */
import * as THREE from 'three';
import G from './geo.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const GRAV = 9.81;
const col = (hex) => new THREE.Color(hex);
const C = {
  WOUND: col('#4a0c0c'), CORR: col('#3b3a1c'), TOX: col('#2b2036'), FROST: col('#dfeaf3'), CHAR: col('#1c1512'),
  STEAM: col('#b9bec4'), SMOKE: col('#2e2a2b'), ACID: col('#6f7c3c'), ACID2: col('#4a4128'), BLOOD: col('#7a1012'),
  FLAME0: col('#ffb347'), FLAME1: col('#c2340c'), DRIP0: col('#fff0c0'), DRIP1: col('#ff7a20'), WHITE: col('#ffffff'),
  SKIN_GLOW: col('#fff3dc'), ARC: col('#cfe0ff'), BEAM: col('#fff7ea'), BEAM_OUT: col('#ffd9a0'), RING: col('#ece6da'), WARD: col('#cfe6ff'),
  ICE: col('#cfe6f2'), DEBRIS: col('#4a4553'), GLOB: col('#55702a'), THORN: col('#2a2a1c'), SPECK: col('#222222')
};
const DUST = { city: col('#5e5962'), edge: col('#4d4838'), hollows: col('#58505a'), jungle: col('#3a3226'), grove: col('#40392c'), heart: col('#36423a'), downs: col('#5a5236'), steppe: col('#7a6a44'), pine: col('#4a3e30'), crag: col('#6a645c'), snow: col('#e4ebf2'), marsh: col('#3a3626'), dunes: col('#c9a263'), wilds: col('#42382a'), glass: col('#d6cfda'), ash: col('#2c2628'), sea: col('#5e6a70') };
const ROCKC = { city: col('#4a4553'), edge: col('#4b4640'), hollows: col('#4d4752'), jungle: col('#3e3a30'), grove: col('#433d33'), heart: col('#3c4642'), downs: col('#6d695c'), steppe: col('#776c52'), pine: col('#5a5d56'), crag: col('#6a625a'), snow: col('#8b96a2'), marsh: col('#4d5244'), dunes: col('#b0884e'), wilds: col('#555c4b'), glass: col('#cfc6d2'), ash: col('#352e30'), sea: col('#5a6266') };

/* black-body colour (Tanner Helland's fit), written into `out` */
function blackbody(T, out) {
  const t = Math.max(8, T / 100);
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return out.setRGB(clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255, THREE.SRGBColorSpace);
}
export { blackbody };

const PVERT = `attribute float size; attribute vec4 rgba; varying vec4 vC; uniform float uScale;
  #include <fog_pars_vertex>
  void main(){ vC = rgba; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.1, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
  }`;
const PFRAG = `varying vec4 vC; uniform float uBoost;
  #include <fog_pars_fragment>
  void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || vC.a <= 0.0) discard; float q = 1.0 - r * 2.0; gl_FragColor = vec4(vC.rgb * uBoost, vC.a * q * q);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  }`;
const RIMV = `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const rimF = (c, a0, a1, p) => `varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), ${p}); gl_FragColor = vec4(vec3(${c}) * (0.5 + f), ${a0} + ${a1} * f);
  #include <colorspace_fragment>
  }`;

export function createManifest(o) {
  const { scene, camera, renderer, container } = o, HQ = !!o.HQ;
  const say = o.float || (() => {}), fmtJ = o.fmtJ || ((j) => Math.round(j) + ' J');
  const T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), T4 = new THREE.Vector3(), TC = new THREE.Color(), TC2 = new THREE.Color(), V2 = new THREE.Vector2();
  const dummy = new THREE.Object3D();
  const all = []; // every pooled object, for the shader warm-up
  const zone = (x, z) => G.zoneAt(x, z);
  const ground = (x, z) => (G.drawn && !G.isHome(x, z) ? G.drawn(x, z) : G.height(x, z));

  /* ───── particles: one draw for all dust, smoke, steam, blood (normal blending); one for flame and molten drips (additive) ───── */
  function particles(cap, additive, boost) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(cap * 3), rgba = new Float32Array(cap * 4), size = new Float32Array(cap);
    const aP = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aC = new THREE.BufferAttribute(rgba, 4).setUsage(THREE.DynamicDrawUsage), aS = new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', aP); geo.setAttribute('rgba', aC); geo.setAttribute('size', aS);
    const mat = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 500 }, uBoost: { value: boost } }]), vertexShader: PVERT, fragmentShader: PFRAG,
      transparent: true, depthWrite: false, fog: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 2; scene.add(pts); all.push(pts);
    const vel = new Float32Array(cap * 3), life = new Float32Array(cap), max = new Float32Array(cap), s0 = new Float32Array(cap), s1 = new Float32Array(cap);
    const c0 = new Float32Array(cap * 3), c1 = new Float32Array(cap * 3), a0 = new Float32Array(cap), grav = new Float32Array(cap), drag = new Float32Array(cap);
    let cur = 0, live = 0;
    function spawn(x, y, z, vx, vy, vz, L, sa, sb, ca, a, gr, dr, cb) {
      const i = cur; cur = (cur + 1) % cap;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      life[i] = max[i] = L; s0[i] = sa; s1[i] = sb; a0[i] = a; grav[i] = gr; drag[i] = dr;
      c0[i * 3] = ca.r; c0[i * 3 + 1] = ca.g; c0[i * 3 + 2] = ca.b; const e = cb || ca; c1[i * 3] = e.r; c1[i * 3 + 1] = e.g; c1[i * 3 + 2] = e.b;
      live = Math.max(live, 1); pts.visible = true;
    }
    function update(dt) {
      if (!live) return;
      let n = 0;
      for (let i = 0; i < cap; i++) {
        if (life[i] <= 0) { if (size[i] !== 0) { size[i] = 0; rgba[i * 4 + 3] = 0; } continue; }
        n++; life[i] -= dt; const k = 1 - Math.max(0, life[i]) / max[i], j = i * 3;
        const d = Math.max(0, 1 - drag[i] * dt);
        vel[j] *= d; vel[j + 1] = vel[j + 1] * d - grav[i] * dt; vel[j + 2] *= d;
        pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        if (grav[i] > 0) { const gy = ground(pos[j], pos[j + 2]); if (pos[j + 1] < gy + 0.02) { pos[j + 1] = gy + 0.02; vel[j] *= 0.3; vel[j + 1] = 0; vel[j + 2] *= 0.3; } }
        size[i] = s0[i] + (s1[i] - s0[i]) * k;
        rgba[i * 4] = c0[j] + (c1[j] - c0[j]) * k; rgba[i * 4 + 1] = c0[j + 1] + (c1[j + 1] - c0[j + 1]) * k; rgba[i * 4 + 2] = c0[j + 2] + (c1[j + 2] - c0[j + 2]) * k;
        rgba[i * 4 + 3] = a0[i] * (k < 0.1 ? k * 10 : 1 - (k - 0.1) / 0.9);
        if (life[i] <= 0) { size[i] = 0; rgba[i * 4 + 3] = 0; }
      }
      live = n; aP.needsUpdate = aC.needsUpdate = aS.needsUpdate = true;
      if (!n) pts.visible = false;
    }
    return { spawn, update, mat, get live() { return live; } };
  }
  const PM = particles(HQ ? 900 : 520, false, 1), PH = particles(HQ ? 320 : 200, true, 1.5);

  /* ───── rocks: hurled stones, debris, thrown globs, all one instanced mesh with its own colour per instance ───── */
  const RCAP = 72, rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, flatShading: true });
  const rockIM = new THREE.InstancedMesh(rockGeo, rockMat, RCAP); rockIM.castShadow = HQ; rockIM.receiveShadow = true; rockIM.frustumCulled = false; rockIM.visible = false;
  rockIM.setColorAt(0, C.WHITE); rockIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(rockIM); all.push(rockIM);
  dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < RCAP; i++) rockIM.setMatrixAt(i, dummy.matrix);
  const rocks = Array.from({ length: RCAP }, () => ({ on: false, ph: '', pos: new THREE.Vector3(), vel: new THREE.Vector3(), a: new THREE.Vector3(), w: new THREE.Vector3(), from: new THREE.Vector3(), r: 0.1, m: 1, t: 0, rest: 6, tgt: null, onHit: null, v: 0, kind: 'stone', sq: 1 }));
  let rockLive = 0;
  function rock(x, y, z, r, c, kind) {
    let k = rocks.findIndex((q) => !q.on); if (k < 0) { k = rocks.findIndex((q) => q.ph === 'rest' || q.ph === 'sink'); if (k < 0) return null; }
    const q = rocks[k]; q.on = true; q.ph = 'fly'; q.pos.set(x, y, z); q.vel.set(0, 0, 0); q.a.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.w.set(0, 0, 0);
    q.r = r; q.t = 0; q.rest = 6; q.tgt = null; q.onHit = null; q.kind = kind || 'debris'; q.sq = kind === 'glob' ? 0.8 : 0.85 + Math.random() * 0.3; q.i = k;
    rockIM.setColorAt(k, c); rockIM.instanceColor.needsUpdate = true; rockIM.visible = true; rockLive++;
    return q;
  }
  function debris(x, y, z, n, E, zc, up) {
    const c = ROCKC[zc] || ROCKC.city, sp = clamp(Math.sqrt(E) / 6, 2, 9);
    for (let i = 0; i < n; i++) {
      const q = rock(x + (Math.random() - 0.5) * 0.4, y + 0.05, z + (Math.random() - 0.5) * 0.4, 0.025 + Math.random() * 0.05 * clamp(Math.cbrt(E / 500), 0.6, 2.5), c, 'debris'); if (!q) break;
      const a = Math.random() * 6.283; q.vel.set(Math.cos(a) * sp * (0.3 + Math.random() * 0.5), sp * (up || 0.8) * (0.6 + Math.random() * 0.6), Math.sin(a) * sp * (0.3 + Math.random() * 0.5));
      q.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6); q.rest = 5 + Math.random() * 3;
    }
  }
  function ballistic(from, to, v, out) {
    const dx = to.x - from.x, dz = to.z - from.z, h = Math.hypot(dx, dz), dy = to.y - from.y, v2 = v * v, disc = v2 * v2 - GRAV * (GRAV * h * h + 2 * dy * v2);
    const ang = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (GRAV * Math.max(0.01, h))) : Math.PI / 4;
    return out.set(dx / Math.max(0.01, h) * Math.cos(ang) * v, Math.sin(ang) * v, dz / Math.max(0.01, h) * Math.cos(ang) * v);
  }
  const center = (e, out) => out.set(e.pos.x, e.pos.y + (e.H || 1.6) * 0.55, e.pos.z);
  function updateRocks(dt) {
    if (!rockLive) return;
    let n = 0;
    for (const q of rocks) {
      if (!q.on) continue; n++; q.t += dt;
      if (q.ph === 'lift') { // rising out of its pit to the hand
        const k = clamp(q.t / 0.16, 0, 1); q.pos.lerpVectors(q.from, q.lift, k * k * (3 - 2 * k));
        if (k >= 1) { q.ph = 'fly'; q.t = 0; if (q.tgt) ballistic(q.pos, center(q.tgt, T1), q.v, q.vel); }
      } else if (q.ph === 'fly') {
        q.vel.y -= GRAV * dt; q.pos.addScaledVector(q.vel, dt); q.a.addScaledVector(q.w, dt);
        if (q.kind !== 'debris') smokeTrail(q, dt);
        if (q.tgt && !q.tgt.dead && q.pos.distanceTo(center(q.tgt, T1)) < q.r + (q.tgt.r || 0.5) + 0.25) {
          const hit = q.onHit, t = q.tgt; q.tgt = null; q.onHit = null;
          if (hit) hit(t, q.vel.length(), q.m, q.pos);
          if (q.kind === 'glob' || q.kind === 'speck') { q.on = false; hide(q); continue; }
          q.vel.multiplyScalar(-0.15); q.vel.y = 1.5; q.w.multiplyScalar(0.5);
        }
        const gy = ground(q.pos.x, q.pos.z);
        if (q.pos.y - q.r * 0.6 < gy) {
          const sp = q.vel.length();
          if (q.kind === 'glob' || q.kind === 'speck' || q.kind === 'thorn') { if (q.onLand) q.onLand(q.pos); q.onLand = null; if (q.kind !== 'thorn') { q.on = false; hide(q); continue; } }
          if (sp > 3 && q.kind !== 'thorn') {
            q.pos.y = gy + q.r * 0.6; q.vel.y = Math.abs(q.vel.y) * 0.28; q.vel.x *= 0.55; q.vel.z *= 0.55; q.w.multiplyScalar(0.6);
            if (q.r > 0.06) dust(q.pos.x, gy, q.pos.z, Math.min(14, 2 + q.m * sp * sp / 400), 0.6 + q.r * 2, sp * 0.15, zone(q.pos.x, q.pos.z));
          } else { q.ph = 'rest'; q.t = 0; q.vel.set(0, 0, 0); q.pos.y = gy + q.r * (q.kind === 'thorn' ? 0.2 : 0.55); }
        }
        if (q.t > 8) { q.ph = 'rest'; q.t = 0; }
      } else if (q.ph === 'rest') { if (q.t > q.rest) { q.ph = 'sink'; q.t = 0; } }
      else if (q.ph === 'sink') { q.pos.y -= dt * q.r * 0.8; if (q.t > 1.6) { q.on = false; hide(q); continue; } }
      dummy.position.copy(q.pos); dummy.rotation.set(q.a.x, q.a.y, q.a.z);
      if (q.kind === 'thorn') { dummy.scale.set(q.r * 0.25, q.r * 0.25, q.r * 2.2); if (q.ph === 'fly') dummy.lookAt(T2.copy(q.pos).add(q.vel)); }
      else dummy.scale.set(q.r * 1.1, q.r * q.sq, q.r);
      dummy.updateMatrix(); rockIM.setMatrixAt(q.i, dummy.matrix);
    }
    rockLive = n; rockIM.instanceMatrix.needsUpdate = true; if (!n) rockIM.visible = false;
  }
  function hide(q) { dummy.scale.setScalar(0); dummy.updateMatrix(); rockIM.setMatrixAt(q.i, dummy.matrix); }
  function smokeTrail(q, dt) {
    q.trail = (q.trail || 0) + dt;
    if (q.kind === 'glob' && q.trail > 0.02) { q.trail = 0; PM.spawn(q.pos.x, q.pos.y, q.pos.z, 0, 0.4, 0, 0.9, 0.18, 0.7, C.ACID, 0.18, -0.2, 1.5, C.ACID2); }
  }

  /* ───── ice shards (instanced) and ice shells ───── */
  const iceMat = new THREE.MeshStandardMaterial({ color: '#d7ecf7', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.82, flatShading: true });
  const ICAP = 48, iceIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), iceMat, ICAP); iceIM.frustumCulled = false; iceIM.visible = false; iceIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(iceIM); all.push(iceIM);
  dummy.scale.setScalar(0); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); for (let i = 0; i < ICAP; i++) iceIM.setMatrixAt(i, dummy.matrix);
  const shards = Array.from({ length: ICAP }, (_, i) => ({ on: false, i, pos: new THREE.Vector3(), dir: new THREE.Vector3(), len: 0.2, t: 0, life: 3 }));
  let iceLive = 0;
  function shard(x, y, z, dx, dy, dz, len, life) {
    const s = shards.find((q) => !q.on) || shards[Math.floor(Math.random() * ICAP)];
    s.on = true; s.pos.set(x, y, z); s.dir.set(dx, dy, dz).normalize(); s.len = len; s.t = 0; s.life = life; iceIM.visible = true; iceLive++;
  }
  function updateIce(dt) {
    if (!iceLive) return; let n = 0;
    for (const s of shards) {
      if (!s.on) continue; s.t += dt; n++;
      const grow = clamp(s.t / 0.35, 0, 1), melt = clamp((s.life - s.t) / 1.0, 0, 1), k = grow * melt;
      dummy.position.copy(s.pos); T1.copy(s.pos).add(s.dir); dummy.lookAt(T1); dummy.rotateX(Math.PI / 2);
      dummy.scale.set(s.len * 0.22 * k, s.len * k, s.len * 0.22 * k); dummy.updateMatrix(); iceIM.setMatrixAt(s.i, dummy.matrix);
      if (s.t >= s.life) { s.on = false; dummy.scale.setScalar(0); dummy.updateMatrix(); iceIM.setMatrixAt(s.i, dummy.matrix); }
    }
    iceLive = n; iceIM.instanceMatrix.needsUpdate = true; if (!n) iceIM.visible = false;
  }
  const shells = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), iceMat.clone()); m.material.opacity = 0.4; m.visible = false; scene.add(m); all.push(m); return { m, ent: null, t: 0, life: 0 }; });

  /* ───── decals on the ground: a pit, cracks, scorch; conformed to the terrain when placed ───── */
  function canvasTex(draw, n = 256) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); draw(x, n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  const rnd = (s) => { s = Math.sin(s * 127.1) * 43758.5453; return s - Math.floor(s); };
  const TEX = {
    pit: canvasTex((x, n) => {
      const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(12,9,8,.95)'); g.addColorStop(0.45, 'rgba(22,17,15,.9)'); g.addColorStop(0.62, 'rgba(60,50,44,.75)'); g.addColorStop(0.8, 'rgba(40,34,30,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, r = n * (0.36 + 0.1 * rnd(i + 3)); x.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); } x.fill();
      for (let i = 0; i < 40; i++) { const a = rnd(i) * 6.283, r = n * (0.38 + 0.12 * rnd(i + 9)); x.fillStyle = 'rgba(30,25,22,.7)'; x.fillRect(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, 3 + rnd(i + 1) * 5, 3 + rnd(i + 2) * 5); }
    }, 128),
    crack: canvasTex((x, n) => {
      x.strokeStyle = 'rgba(14,11,10,.92)'; x.lineCap = 'round';
      for (let i = 0; i < 26; i++) { // jagged cracks running outward, forking
        let a = i / 26 * 6.283 + rnd(i) * 0.2, r = n * 0.04, px = n / 2 + Math.cos(a) * r, py = n / 2 + Math.sin(a) * r; x.lineWidth = 3.2; x.beginPath(); x.moveTo(px, py);
        while (r < n * 0.48) { r += n * (0.02 + 0.03 * rnd(r + i)); a += (rnd(r * 3 + i) - 0.5) * 0.5; px = n / 2 + Math.cos(a) * r; py = n / 2 + Math.sin(a) * r; x.lineTo(px, py); x.lineWidth = Math.max(0.8, x.lineWidth * 0.93); if (rnd(r + i * 7) > 0.92) { x.stroke(); x.beginPath(); x.moveTo(px, py); } }
        x.stroke();
      }
      for (let k = 1; k < 4; k++) { x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, r = n * (0.14 * k + 0.02 * rnd(i * k)); if (rnd(i + k * 31) > 0.55) x.moveTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); else x.lineTo(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); } x.stroke(); }
    }),
    scorch: canvasTex((x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(10,8,8,.85)'); g.addColorStop(0.5, 'rgba(20,16,14,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }, 128)
  };
  const DVERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const DFRAG = `varying vec2 vUv; uniform sampler2D map; uniform float uOp; uniform float uR; void main(){ vec4 t = texture2D(map, vUv); float d = length(vUv - 0.5) * 2.0; float a = t.a * uOp * (1.0 - smoothstep(uR - 0.06, uR, d)); if (a < 0.004) discard; gl_FragColor = vec4(t.rgb, a);
    #include <colorspace_fragment>
    }`;
  const decals = Array.from({ length: 8 }, () => {
    const g = new THREE.PlaneGeometry(1, 1, 14, 14); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: TEX.pit }, uOp: { value: 1 }, uR: { value: 1 } }, vertexShader: DVERT, fragmentShader: DFRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); all.push(m); return { m, on: false, t: 0, life: 0, grow: 0 };
  });
  function decal(tex, x, z, S, life, grow) {
    const d = decals.find((q) => !q.on) || decals.reduce((a, b) => (a.life - a.t < b.life - b.t ? a : b));
    const p = d.m.geometry.attributes.position, base = d.m.geometry.userData.base || (d.m.geometry.userData.base = p.array.slice());
    for (let i = 0; i < p.count; i++) { const lx = base[i * 3] * S, lz = base[i * 3 + 2] * S; p.setXYZ(i, lx, ground(x + lx, z + lz) + 0.035, lz); }
    p.needsUpdate = true; d.m.geometry.computeBoundingSphere();
    d.m.position.set(x, 0, z); d.m.material.uniforms.map.value = TEX[tex]; d.m.material.uniforms.uOp.value = 1; d.m.material.uniforms.uR.value = grow ? 0 : 1.1;
    d.m.visible = true; d.on = true; d.t = 0; d.life = life; d.grow = grow || 0;
    return d;
  }
  function updateDecals(dt) {
    for (const d of decals) {
      if (!d.on) continue; d.t += dt;
      if (d.grow) d.m.material.uniforms.uR.value = Math.min(1.1, d.t / d.grow);
      d.m.material.uniforms.uOp.value = clamp((d.life - d.t) / 2, 0, 1);
      if (d.t >= d.life) { d.on = false; d.m.visible = false; }
    }
  }

  /* ───── rings: a pressure wave in the air (condensation), a shock along the ground ───── */
  const ringGeo = new THREE.RingGeometry(0.955, 1, 64);
  const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: C.RING, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; scene.add(m); all.push(m); return { m, on: false, t: 0, life: 0.3, R: 1, a: 0.5 }; });
  function ring(x, y, z, nx, ny, nz, R, life, a) {
    const r = rings.find((q) => !q.on) || rings[0];
    r.m.position.set(x, y, z); T1.set(x + nx, y + ny, z + nz); r.m.lookAt(T1); r.m.scale.setScalar(0.05); r.m.material.opacity = a; r.m.visible = true;
    r.on = true; r.t = 0; r.life = life; r.R = R; r.a = a;
  }
  function updateRings(dt) {
    for (const r of rings) {
      if (!r.on) continue; r.t += dt; const k = clamp(r.t / r.life, 0, 1), e = 1 - Math.pow(1 - k, 3);
      r.m.scale.setScalar(Math.max(0.05, r.R * e)); r.m.material.opacity = r.a * (1 - k);
      if (k >= 1) { r.on = false; r.m.visible = false; }
    }
  }

  /* ───── ribbons: camera-facing strips for arcs and beams ───── */
  const RSEG = 110;
  const ribbons = Array.from({ length: 4 }, () => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(RSEG * 6 * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m); all.push(m);
    return { m, on: false, t: 0, life: 0, kind: '', pts: Array.from({ length: 64 }, () => new THREE.Vector3()), np: 0, paths: [], from: new THREE.Vector3(), fromEnt: null, to: null, toP: new THREE.Vector3(), regen: 0, w: 0.04, E: 0 };
  });
  function strip(rb, start, count, w, off) {
    const p = rb.m.geometry.attributes.position.array; let o = off;
    const put = (x, y, z) => { p[o++] = x; p[o++] = y; p[o++] = z; };
    for (let i = 0; i < count - 1 && o < RSEG * 18; i++) {
      const a = rb.pts[start + i], b = rb.pts[start + i + 1];
      T1.subVectors(b, a); T2.subVectors(camera.position, a); T3.crossVectors(T1, T2).normalize();
      const wa = w * (1 - i / count * 0.6), wb = w * (1 - (i + 1) / count * 0.6);
      const ax = T3.x * wa, ay = T3.y * wa, az = T3.z * wa, bx = T3.x * wb, by = T3.y * wb, bz = T3.z * wb;
      put(a.x - ax, a.y - ay, a.z - az); put(a.x + ax, a.y + ay, a.z + az); put(b.x + bx, b.y + by, b.z + bz);
      put(a.x - ax, a.y - ay, a.z - az); put(b.x + bx, b.y + by, b.z + bz); put(b.x - bx, b.y - by, b.z - bz);
    }
    return o;
  }
  const JA = new THREE.Vector3(), JB = new THREE.Vector3(), JD = new THREE.Vector3(), JU = new THREE.Vector3(), JW = new THREE.Vector3();
  function jag(rb, i0, a, b, n, amp) { // a randomised path from a to b; returns the index after it
    JA.copy(a); JB.copy(b); JD.subVectors(JB, JA); const L = JD.length(); JU.set(-JD.z, 0, JD.x); if (JU.lengthSq() < 1e-6) JU.set(1, 0, 0); JU.normalize(); JW.crossVectors(JD, JU).normalize();
    let ox = 0, oy = 0;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), env = Math.sin(k * Math.PI);
      ox = ox * 0.55 + (Math.random() - 0.5) * amp * L * 0.5; oy = oy * 0.55 + (Math.random() - 0.5) * amp * L * 0.5;
      rb.pts[i0 + i].copy(JA).addScaledVector(JD, k).addScaledVector(JU, ox * env).addScaledVector(JW, oy * env);
    }
    return i0 + n;
  }
  function buildArc(rb) {
    const a = rb.fromEnt ? hand(rb.fromEnt, rb.from) : rb.from, b = rb.to ? center(rb.to, rb.toP) : rb.toP;
    let i = jag(rb, 0, a, b, 26, 0.22), o = strip(rb, 0, 26, rb.w, 0);
    for (let k = 0; k < 3; k++) { // forks that die out in the air
      const at = rb.pts[4 + Math.floor(Math.random() * 18)], end = T3.copy(at).add(T4.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.4 + Math.random() * a.distanceTo(b) * 0.25));
      const s = i; i = jag(rb, i, at, end, 8, 0.35); o = strip(rb, s, 8, rb.w * 0.55, o);
    }
    rb.m.geometry.attributes.position.needsUpdate = true; rb.m.geometry.setDrawRange(0, o / 3);
  }
  function buildBeam(rb) {
    const a = rb.fromEnt ? hand(rb.fromEnt, rb.from) : rb.from, b = rb.to ? center(rb.to, rb.toP) : rb.toP;
    rb.pts[0].copy(a); rb.pts[1].copy(b); const k = 1 - rb.t / rb.life;
    let o = strip(rb, 0, 2, rb.w * k, 0); rb.pts[2].copy(a); rb.pts[3].copy(b); o = strip(rb, 2, 2, rb.w * 0.3 * k, o);
    rb.m.geometry.attributes.position.needsUpdate = true; rb.m.geometry.setDrawRange(0, o / 3);
  }
  function ribbon(kind, fromEnt, fromP, toEnt, toP, life, w, c) {
    const rb = ribbons.find((q) => !q.on) || ribbons[0];
    rb.on = true; rb.kind = kind; rb.fromEnt = fromEnt; if (fromP) rb.from.copy(fromP); rb.to = toEnt; if (toP) rb.toP.copy(toP); rb.t = 0; rb.life = life; rb.w = w; rb.regen = 0;
    rb.m.material.color.copy(c); rb.m.material.opacity = 1; rb.m.visible = true;
    (kind === 'arc' ? buildArc : buildBeam)(rb);
    return rb;
  }
  function updateRibbons(dt) {
    for (const rb of ribbons) {
      if (!rb.on) continue; rb.t += dt; rb.regen -= dt;
      if (rb.kind === 'arc') { if (rb.regen <= 0) { rb.regen = 0.045; buildArc(rb); } rb.m.material.opacity = Math.random() < 0.25 ? 0.25 : 1; }
      else buildBeam(rb);
      if (rb.t >= rb.life) { rb.on = false; rb.m.visible = false; }
    }
  }
  const hand = (e, out) => { const u = e.model && e.model.userData; if (u && u.arms) { const q = u.arms[u.castArm === 0 ? 0 : 1].el; q.updateWorldMatrix(true, false); return out.set(0, -(u.H || 1.7) * 0.17, 0).applyMatrix4(q.matrixWorld); } return out.set(e.pos.x + Math.sin(e.yaw || 0) * 0.5, e.pos.y + (e.H || 1.6) * 0.7, e.pos.z + Math.cos(e.yaw || 0) * 0.5); };

  /* ───── lights (pooled, always in the scene so no shader ever recompiles), the flash, the screen whiteout ───── */
  const lights = Array.from({ length: HQ ? 2 : 1 }, () => { const l = new THREE.PointLight('#ffffff', 0, 12, 2); scene.add(l); return { l, t: 0, life: 0, I: 0, ent: null, mode: '', T: 0 }; });
  function light(c, I, dist, life, mode, ent, pos) {
    const L = lights.reduce((a, b) => (a.I * (1 - a.t / Math.max(1e-3, a.life)) < b.I * (1 - b.t / Math.max(1e-3, b.life)) ? a : b));
    L.l.color.copy(c); L.l.distance = dist; L.I = I; L.t = 0; L.life = life; L.mode = mode || 'decay'; L.ent = ent || null; L.fwd = 0; if (pos) L.l.position.copy(pos); if (ent) center(ent, L.l.position);
    return L;
  }
  function updateLights(dt) {
    for (const L of lights) {
      if (L.life <= 0) { L.l.intensity = 0; continue; }
      L.t += dt; const k = clamp(L.t / L.life, 0, 1);
      if (L.ent) { center(L.ent, L.l.position); if (L.fwd) { L.l.position.x += Math.sin(L.ent.yaw || 0) * L.fwd; L.l.position.z += Math.cos(L.ent.yaw || 0) * L.fwd; } }
      L.l.intensity = L.mode === 'flicker' ? L.I * (Math.random() < 0.3 ? 0.2 : 1) * (1 - k) : L.mode === 'hold' ? L.I * Math.min(1, (1 - k) * 4) : L.I * (1 - k) * (1 - k);
      if (k >= 1) { L.life = 0; L.l.intensity = 0; }
    }
  }
  const flashM = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  flashM.visible = false; scene.add(flashM); all.push(flashM); let flashT = 0, flashR = 1;
  const white = document.createElement('div'); white.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;'; if (container) container.appendChild(white);
  let whiteA = 0;
  function screenFlash(a) { whiteA = Math.max(whiteA, clamp(a, 0, 1)); white.style.opacity = whiteA.toFixed(3); }

  /* ───── a mana-shield ripple, and heat haze ───── */
  const WARDF = `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform vec3 uHit; uniform float uT;
    void main(){ float d = acos(clamp(dot(normalize(vP), uHit), -1.0, 1.0)); float ring = smoothstep(0.16, 0.0, abs(d - uT * 2.4)) * (1.0 - uT);
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0) * 0.18 * (1.0 - uT); float a = ring * 0.42 + f + smoothstep(0.5, 0.0, d) * 0.25 * (1.0 - uT) * (1.0 - uT);
    gl_FragColor = vec4(0.82, 0.9, 1.0, a);
    #include <colorspace_fragment>
    }`;
  const wards = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ uniforms: { uHit: { value: new THREE.Vector3(0, 0, 1) }, uT: { value: 0 } }, vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }', fragmentShader: WARDF, transparent: true, depthWrite: false })); m.visible = false; scene.add(m); all.push(m); return { m, ent: null, t: 0 }; });
  const HAZEF = `varying vec2 vUv; uniform float uT; uniform float uA;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 q = vUv * vec2(6.0, 10.0) + vec2(0.0, -uT * 2.2); float w = n(q + n(q * 0.7 + uT) * 2.0); float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
      float s = (w - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.5 + 0.5 * s), abs(s) * uA * edge);
      #include <colorspace_fragment>
    }`;
  const hazes = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: HAZEF, transparent: true, depthWrite: false })); m.visible = false; m.renderOrder = 4; scene.add(m); all.push(m); return { m, ent: null }; });

  /* ───── materials of a body, tinted by what is happening to it (cloned only while something is) ───── */
  const INVIS = new THREE.ShaderMaterial({ vertexShader: RIMV, fragmentShader: rimF('0.78, 0.86, 0.95', '0.05', '0.5', '2.5'), transparent: true, depthWrite: false });
  const GHOST = new THREE.ShaderMaterial({ vertexShader: RIMV, fragmentShader: rimF('0.45, 1.0, 0.82', '0.03', '0.55', '2.0'), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const recs = new Map();
  function rec(e) { let r = recs.get(e); if (!r) { r = { e, T: 300, cover: 1, melt: 0, frost: 0, corr: 0, tox: 0, wound: 0, glow: 0, glowI: 0, heal: 0, twitch: 0, stagger: 0, mats: null, haze: null, light: null, acc: 0 }; recs.set(e, r); } return r; }
  const look = (e) => e.look || e.model;
  const slotGet = (m) => m.userData._invis ? m.userData._invis : m.material;
  const slotSet = (m, x) => { if (m.userData._invis) m.userData._invis = x; else m.material = x; };
  function clones(r) {
    if (r.mats) return r.mats; r.mats = [];
    const o = look(r.e); if (!o) return r.mats;
    const skip = o.userData && o.userData.castLight;
    o.traverse((m) => {
      if (!m.isMesh || m === skip || m.isInstancedMesh) return; const orig = slotGet(m); if (!orig || !orig.isMeshStandardMaterial) return;
      const c = orig.clone(); slotSet(m, c);
      r.mats.push({ m, orig, c, c0: orig.color.clone(), e0: orig.emissive.clone().multiplyScalar(orig.emissiveIntensity) });
    });
    return r.mats;
  }
  function unclone(r) { if (!r.mats) return; for (const x of r.mats) { if (slotGet(x.m) === x.c) slotSet(x.m, x.orig); x.c.dispose(); } r.mats = null; }
  function tint(r) {
    const mats = clones(r), hot = clamp((r.T - 700) / 900, 0, 1.6), k = Math.pow(hot, 1.5) * 2.2 * r.cover, char = clamp((r.T - 450) / 700, 0, 0.55);
    if (k > 0) blackbody(r.T, TC); if (r.glow > 0) TC2.copy(C.SKIN_GLOW).multiplyScalar(r.glowI * Math.min(1, r.glow * 3));
    for (const x of mats) {
      const m = x.c; m.color.copy(x.c0);
      if (r.wound > 0) m.color.lerp(C.WOUND, r.wound * 0.5);
      if (r.corr > 0) m.color.lerp(C.CORR, r.corr * 0.6);
      if (r.tox > 0) m.color.lerp(C.TOX, r.tox * 0.55);
      if (char > 0) m.color.lerp(C.CHAR, char);
      if (r.frost > 0) m.color.lerp(C.FROST, r.frost * 0.75);
      m.emissive.copy(x.e0); m.emissiveIntensity = 1;
      if (k > 0) m.emissive.r += TC.r * k, m.emissive.g += TC.g * k, m.emissive.b += TC.b * k;
      if (r.glow > 0) m.emissive.add(TC2);
      m.roughness = r.frost > 0.3 ? 0.35 : x.orig.roughness;
    }
  }
  function updateRecs(dt, t) {
    for (const r of recs.values()) {
      const e = r.e, o = look(e);
      r.T = 300 + (r.T - 300) * Math.exp(-dt / (r.melt ? 5 : 3.5));
      r.frost = Math.max(0, r.frost - dt / ((e.status && (e.status.freeze > 0 || e.status.slow > 0)) ? 9 : 4));
      r.corr = Math.max(0, r.corr - dt / 9); r.tox = Math.max(0, r.tox - dt / 9);
      r.wound = r.heal > 0 ? r.wound * Math.exp(-dt * 3.5) : Math.max(0, r.wound - dt * 0.012); r.heal = Math.max(0, r.heal - dt);
      r.glow = Math.max(0, r.glow - dt); r.twitch = Math.max(0, r.twitch - dt);
      if (e.dead && e.hidden) { r.T = 300; r.frost = r.corr = r.tox = r.wound = r.glow = 0; }
      center(e, T1); const H = e.H || 1.6, R = (e.r || 0.5);
      // what rises off a hot body: steam, then smoke, then flame past ignition; molten drips when melted
      r.acc += dt;
      if (r.acc > 0.04) {
        const a = r.acc; r.acc = 0;
        const rx = () => (Math.random() - 0.5) * R * 1.6;
        if (r.T > 373 && Math.random() < clamp((r.T - 373) / 300, 0.15, 1) * a * 25) PM.spawn(T1.x + rx(), T1.y + (Math.random() - 0.3) * H * 0.5, T1.z + rx(), 0, 0.8, 0, 1.4, 0.3, 1.2, C.STEAM, 0.2, -0.3, 1.2);
        if (r.T > 520 && Math.random() < clamp((r.T - 520) / 400, 0.1, 1) * a * 20) PM.spawn(T1.x + rx(), T1.y + H * 0.3, T1.z + rx(), 0, 1.1, 0, 2.0, 0.35, 1.6, C.SMOKE, 0.35, -0.25, 0.8);
        if (r.T > 573 && Math.random() < clamp((r.T - 573) / 500, 0.25, 1) * a * 22) PH.spawn(T1.x + rx() * 0.6, T1.y - H * 0.2 + Math.random() * H * 0.4, T1.z + rx() * 0.6, (Math.random() - 0.5) * 0.2, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 0.55 + Math.random() * 0.25, 0.55 * Math.sqrt(r.cover), 0.15, C.FLAME0, 0.5, -1.2, 0.6, C.FLAME1); // flame past ignition
        if (r.melt && r.T > 900 && Math.random() < a * 18) PH.spawn(T1.x + rx() * 0.6, T1.y - H * 0.1, T1.z + rx() * 0.6, 0, -0.2, 0, 1.2, 0.07, 0.05, C.DRIP0, 1, GRAV, 0, C.DRIP1);
        if (r.corr > 0.05 && Math.random() < r.corr * a * 30) PM.spawn(T1.x + rx(), T1.y + (Math.random() - 0.5) * H * 0.6, T1.z + rx(), (Math.random() - 0.5) * 0.3, 0.5, (Math.random() - 0.5) * 0.3, 1.6, 0.25, 1.1, C.ACID, 0.45, -0.15, 1.2, C.ACID2);
        if (r.frost > 0.2 && Math.random() < r.frost * a * 6) PM.spawn(T1.x + rx(), T1.y - H * 0.3, T1.z + rx(), 0, -0.15, 0, 1.6, 0.25, 0.6, C.STEAM, 0.16, -0.05, 1.5); // cold air sinking
      }
      // heat haze above it, light from it once it glows
      if (r.T > 360 && !r.haze) { r.haze = hazes.find((h) => !h.ent); if (r.haze) { r.haze.ent = e; r.haze.m.visible = true; } }
      if (r.haze) {
        const hm = r.haze.m; hm.position.set(T1.x, T1.y + H * 0.35, T1.z); hm.quaternion.copy(camera.quaternion); hm.scale.set(R * 3.2, H * 1.4, 1);
        hm.material.uniforms.uT.value = t; hm.material.uniforms.uA.value = clamp((r.T - 360) / 900, 0, 0.35);
        if (r.T <= 360) { r.haze.ent = null; hm.visible = false; r.haze = null; }
      }
      if (r.T > 800) { blackbody(r.T, TC); if (!r.light || r.light.ent !== e || r.light.life <= 0) r.light = light(TC, 0, 9, 1e9, 'hold', e); r.light.l.color.copy(TC); r.light.I = Math.min(30, (r.T - 800) / 40); r.light.t = 0; r.light.life = 0.3; }
      // the ice shell follows what it holds
      // a twitch from current, a stagger from poison or a braced blow
      if (o && (r.twitch > 0 || r.stagger > 0 || r.leaned || r.twd)) {
        if (r.twitch > 0) { o.rotation.z = (Math.random() - 0.5) * 0.12; r.twd = true; } else if (r.twd) { o.rotation.z = 0; r.twd = false; }
        if (r.stagger > 0) { r.stagger -= dt; o.rotation.x = -Math.sin(Math.min(1, r.stagger) * Math.PI) * 0.22; r.leaned = true; } else if (r.leaned) { o.rotation.x = 0; r.leaned = false; }
      }
      const vis = r.wound > 0.005 || r.corr > 0.005 || r.tox > 0.005 || r.frost > 0.005 || r.T > 460 || r.glow > 0;
      if (vis) tint(r);
      if (!vis && r.T < 361 && !r.haze && r.twitch <= 0 && r.stagger <= 0 && !r.leaned && !r.twd) { unclone(r); recs.delete(e); }
    }
    for (const s of shells) {
      if (!s.ent) continue; s.t += dt; const e = s.ent, k = clamp(s.t / 0.3, 0, 1), out = clamp((s.life - s.t) / 0.4, 0, 1);
      center(e, s.m.position); s.m.scale.set((e.r || 0.5) * 1.6 * k, (e.H || 1.6) * 0.62 * k, (e.r || 0.5) * 1.6 * k); s.m.material.opacity = 0.42 * out;
      if (s.t >= s.life || e.dead) { // the shell cracks away
        for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28; shard(s.m.position.x + Math.cos(a) * 0.4, ground(s.m.position.x, s.m.position.z) + 0.05, s.m.position.z + Math.sin(a) * 0.4, Math.cos(a), 0.2, Math.sin(a), 0.12 + Math.random() * 0.12, 2); }
        s.ent = null; s.m.visible = false;
      }
    }
    for (const w of wards) { if (!w.ent) continue; w.t += dt; const e = w.ent; center(e, w.m.position); const R = Math.max((e.H || 1.6) * 0.62, (e.r || 0.5) * 1.8); w.m.scale.set(R * 0.75, R, R * 0.75); w.m.material.uniforms.uT.value = clamp(w.t / 0.5, 0, 1); if (w.t >= 0.5) { w.ent = null; w.m.visible = false; } }
  }

  /* ───── small helpers for everyone ───── */
  function dust(x, y, z, n, spread, speed, zc, dir, up) {
    const c = DUST[zc] || DUST.city;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.4 + Math.random() * 0.8);
      let vx = Math.cos(a) * s, vz = Math.sin(a) * s; if (dir) { vx = vx * 0.35 + dir.x * s; vz = vz * 0.35 + dir.z * s; }
      PM.spawn(x + Math.cos(a) * spread * Math.random() * 0.5, y + 0.1 + Math.random() * 0.2, z + Math.sin(a) * spread * Math.random() * 0.5, vx, (up || 0.4) * s + Math.random() * 0.4, vz, 1.1 + Math.random() * 1.2, 0.35 + spread * 0.15, 1.1 + spread * 0.7, c, 0.32, 0.6, 2.2);
    }
  }
  const emitters = [];
  function emitter(life, rate, fn) { emitters.push({ life, rate, fn, acc: 0, t: 0 }); }
  function updateEmitters(dt) {
    for (let i = emitters.length - 1; i >= 0; i--) { const m = emitters[i]; m.t += dt; m.acc += dt * m.rate; while (m.acc >= 1) { m.acc -= 1; m.fn(m.t / m.life); } if (m.t >= m.life) emitters.splice(i, 1); }
  }
  const J = (E, pos, extra) => say({ text: (extra ? extra + ' · ' : '') + fmtJ(E), pos: pos.clone(), col: '#c9c2b4', small: true });

  /* ═════════════ the mechanisms ═════════════ */
  const M = {
    J, dust, ring, decal, light, screenFlash, debris, center, hand,
    /* a fist meets a body: it jolts; a driven punch also kicks dust and a short pressure ring at contact, scaled by energy */
    punch(e, dir, E, driven) {
      center(e, T1); const zc = zone(e.pos.x, e.pos.z);
      T1.addScaledVector(dir, -(e.r || 0.5) * 0.8);
      PM.spawn(T1.x, T1.y, T1.z, dir.x * 1.5, 0.3, dir.z * 1.5, 0.35, 0.08, 0.35, DUST[zc] || DUST.city, 0.3, 0, 4);
      if (driven) {
        const R = 0.35 + 0.28 * Math.cbrt(E / 100);
        ring(T1.x, T1.y, T1.z, dir.x, dir.y, dir.z, R, 0.18 + R * 0.05, 0.55);
        dust(e.pos.x, e.pos.y, e.pos.z, Math.round(clamp(E / 120, 6, 36)), R * 1.4, clamp(Math.sqrt(E) / 12, 1.2, 6), zc, dir, 0.25);
        if (E > 3000) ring(e.pos.x, e.pos.y + 0.08, e.pos.z, 0, 1, 0, R * 1.6, 0.35, 0.35);
      }
      rec(e).twitch = Math.max(rec(e).twitch, 0.12);
    },
    /* a body pushed by its own soul: dust thrown back from the feet */
    impulse(e, dir, E, spring) {
      const zc = zone(e.pos.x, e.pos.z), n = Math.round(clamp(E / 60, 6, 34));
      T2.set(-dir.x, 0, -dir.z);
      dust(e.pos.x, e.pos.y, e.pos.z, n, 0.6, clamp(Math.sqrt(E) / 9, 1.5, 7), zc, spring ? null : T2, spring ? 0.15 : 0.2);
      if (spring) { ring(e.pos.x, e.pos.y + 0.06, e.pos.z, 0, 1, 0, 0.6 + Math.cbrt(E) / 18, 0.3, 0.4); if (E > 2000) debris(e.pos.x, e.pos.y, e.pos.z, 3, E * 0.2, zc, 0.6); }
    },
    /* tear a stone out of the ground by the caster, lift it, throw it on a ballistic arc; it lands and stays */
    hurl(caster, tgt, E, m, onHit, onLand) {
      const zc = zone(caster.pos.x, caster.pos.z), r = clamp(Math.cbrt(3 * m / (4 * Math.PI * 2600)), 0.03, 0.6), v = Math.sqrt(2 * E / m);
      const yaw = caster.yaw || 0, px = caster.pos.x + Math.sin(yaw) * 0.9 + Math.cos(yaw) * 0.35, pz = caster.pos.z + Math.cos(yaw) * 0.9 - Math.sin(yaw) * 0.35, gy = ground(px, pz);
      decal('pit', px, pz, r * 3.4 + 0.25, 22);
      debris(px, gy, pz, Math.round(clamp(2 + r * 14, 3, 9)), Math.min(E, 4000), zc, 0.9);
      dust(px, gy, pz, Math.round(clamp(r * 40, 5, 22)), r * 3, 1.5, zc, null, 0.6);
      const q = rock(px, gy - r * 0.5, pz, r, ROCKC[zc] || ROCKC.city, 'stone'); if (!q) return null;
      q.ph = 'lift'; q.from.copy(q.pos); q.lift = q.lift || new THREE.Vector3(); hand(caster, q.lift).add(T1.set(Math.sin(yaw) * 0.25, 0.1, Math.cos(yaw) * 0.25));
      q.tgt = tgt; q.onHit = onHit; q.onLand = onLand; q.v = v; q.m = m; q.rest = 24; q.w.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4);
      return { m, v, r };
    },
    /* something thrown by hand or spat: a stone, a glob of acid or venom, a thorn, a speck */
    thrown(fromP, tgt, kind, m, v, onHit, onLand) {
      const c = kind === 'glob' ? C.GLOB : kind === 'thorn' ? C.THORN : kind === 'speck' ? C.SPECK : (ROCKC[zone(fromP.x, fromP.z)] || ROCKC.city);
      const r = kind === 'speck' ? 0.012 : kind === 'glob' ? clamp(Math.cbrt(3 * m / (4 * Math.PI * 1200)), 0.04, 0.2) : kind === 'thorn' ? 0.14 : clamp(Math.cbrt(3 * m / (4 * Math.PI * 2600)), 0.03, 0.4);
      const q = rock(fromP.x, fromP.y, fromP.z, r, c, kind); if (!q) return null;
      q.m = m; q.tgt = tgt; q.onHit = onHit; q.onLand = onLand; q.rest = kind === 'thorn' ? 8 : 18; q.w.set(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5);
      center(tgt, T1); if (tgt.vel) { const tt = fromP.distanceTo(T1) / v * 0.8; T1.x += tgt.vel.x * tt; T1.z += tgt.vel.z * tt; } // aimed where it will be
      ballistic(fromP, T1, v, q.vel);
      return q;
    },
    /* pressed at a distance: the body is pushed, dust streams from its feet */
    shove(e, dir, E) {
      const zc = zone(e.pos.x, e.pos.z); dust(e.pos.x, e.pos.y, e.pos.z, Math.round(clamp(E / 150, 5, 24)), 0.6, clamp(Math.sqrt(E) / 10, 1.2, 5), zc, dir, 0.15);
      center(e, T1); ring(T1.x - dir.x * 0.6, T1.y, T1.z - dir.z * 0.6, dir.x, 0, dir.z, 0.5 + Math.cbrt(E) / 25, 0.25, 0.3); rec(e).stagger = 0.5;
    },
    /* a pressure wave through the ground: a ring of cracks and dust running outward */
    quake(x, z, E, R) {
      const zc = zone(x, z), y = ground(x, z), T = 0.55;
      decal('crack', x, z, R * 2, 14, T);
      ring(x, y + 0.12, z, 0, 1, 0, R, T, 0.14);
      emitter(T, 70, (k) => { const a = Math.random() * 6.283, rr = R * k, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; PM.spawn(px, ground(px, pz) + 0.1, pz, Math.cos(a) * 1.5, 0.9 + Math.random(), Math.sin(a) * 1.5, 1.6 + Math.random(), 0.6, 2.4, DUST[zc] || DUST.city, 0.3, 0.5, 1.6); });
      debris(x, y, z, Math.round(clamp(R, 4, 12)), Math.min(E, 6000), zc, 1);
    },
    /* heat: the surface reaches T kelvin; black-body glow, haze, steam, smoke, flame past ignition; melt drips */
    heat(e, T, melt, cover) { const r = rec(e); if (T > r.T) { r.T = T; r.cover = cover || 1; } if (melt) r.melt = 1; }, // cover: the share of the surface that reached T (a melted spot is small)
    /* cool: frost spreads, ice shards grow; an ice shell when it freezes */
    cool(e, dT, freeze) {
      const r = rec(e); r.frost = Math.min(1, Math.max(r.frost, dT / 25)); r.T = Math.min(r.T, 300);
      center(e, T1); const H = e.H || 1.6, R = e.r || 0.5, n = Math.round(3 + r.frost * 7);
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, h = (Math.random() - 0.6) * H * 0.7; shard(T1.x + Math.cos(a) * R * 0.85, T1.y + h, T1.z + Math.sin(a) * R * 0.85, Math.cos(a), 0.3 + Math.random() * 0.6, Math.sin(a), 0.1 + r.frost * 0.22 * Math.random() + 0.05, 2.5 + r.frost * 3); }
      if (freeze) { const s = shells.find((q) => q.ent === e) || shells.find((q) => !q.ent) || shells[0]; s.ent = e; s.t = 0; s.life = 1.8; s.m.visible = true; }
    },
    /* current: a jagged branching arc along ionised air, flickering for its duration; the body twitches */
    arc(from, tgt, E, touch) {
      const dur = clamp(0.18 + E / 40000, 0.18, 0.9);
      ribbon('arc', from, null, tgt, null, dur, touch ? 0.025 : clamp(0.025 + Math.cbrt(E) / 900, 0.03, 0.08), C.ARC);
      light(C.ARC, clamp(Math.sqrt(E) / 4, 6, 60), 14, dur, 'flicker', tgt);
      rec(tgt).twitch = dur + 0.35;
    },
    /* a beam: a hard thin line with a hot core; where it lands, the surface heats */
    beam(from, tgt, E) { ribbon('beam', from, null, tgt, null, 0.22, clamp(0.03 + Math.cbrt(E) / 700, 0.04, 0.12), C.BEAM); light(C.BEAM_OUT, clamp(Math.sqrt(E) / 3, 8, 60), 10, 0.25, 'decay', tgt); },
    /* light from the skin: a glow while held or for a while; a flash */
    glow(e, I, dur) { const r = rec(e); r.glow = Math.max(r.glow, dur); r.glowI = I; const L = light(C.SKIN_GLOW, 3 + I * 8, 14, dur, 'hold', e); L.fwd = 1.2; return L; },
    flash(pos, E, noOrb) { if (noOrb) { light(C.WHITE, clamp(Math.sqrt(E), 20, 200), 30, 0.12, 'decay', null, pos); return; } flashM.position.copy(pos); flashT = 0.001; flashR = clamp(0.12 + Math.cbrt(E) / 90, 0.12, 1.5); flashM.visible = true; light(C.WHITE, clamp(Math.sqrt(E), 20, 200), 30, 0.12, 'decay', null, pos); },
    corrode(e, amt) { const r = rec(e); r.corr = Math.min(1, r.corr + amt); },
    toxin(e, amt) { const r = rec(e); r.tox = Math.min(1, r.tox + amt); r.stagger = Math.max(r.stagger, 0.9); },
    /* a speck of matter meets its antimatter: one sharp white flash, a shock ring, a crater's dust; no sparkle */
    annihilate(pos, E) {
      const x = pos.x, z = pos.z, gy = ground(x, z), zc = zone(x, z), R = clamp(Math.cbrt(E) / 9, 0.8, 12);
      M.flash(pos, E); screenFlash(0);
      ring(pos.x, pos.y, pos.z, camera.position.x - pos.x, camera.position.y - pos.y, camera.position.z - pos.z, R * 0.8, 0.22, 0.7);
      ring(x, gy + 0.1, z, 0, 1, 0, R, 0.4, 0.5);
      if (pos.y - gy < 2.5) { decal('scorch', x, z, R * 0.7, 16); dust(x, gy, z, Math.round(clamp(R * 6, 8, 40)), R * 0.6, clamp(R * 1.6, 2, 9), zc, null, 0.7); debris(x, gy, z, Math.round(clamp(R * 2, 3, 10)), Math.min(E, 8000), zc, 1.1); }
      else PM.spawn(pos.x, pos.y, pos.z, 0, 0.3, 0, 1.2, 0.2, R * 0.8, C.SMOKE, 0.3, -0.1, 1);
    },
    heal(e) { const r = rec(e); r.heal = 1.2; r.frost *= 0.5; },
    wound(e, frac) { const r = rec(e); r.wound = Math.min(1, r.wound + frac * 2.5); },
    /* a mana shield is invisible until something hits it; then a ripple runs from where it struck */
    ward(e, from) {
      const w = wards.find((q) => !q.ent) || wards[0]; w.ent = e; w.t = 0; w.m.visible = true;
      center(e, T1); w.m.material.uniforms.uHit.value.subVectors(from || T2.set(T1.x, T1.y, T1.z + 1), T1).normalize();
    },
    /* the cast in their hand goes out like a snuffed lamp */
    snuff(e) {
      const u = e.model && e.model.userData; if (u && u.castLight) u.castLight.visible = false; if (e.st) { e.st.cast = 0; e.st.charge = false; }
      hand(e, T1); for (let i = 0; i < 6; i++) PM.spawn(T1.x, T1.y, T1.z, (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4, 1.2, 0.06, 0.35, C.SMOKE, 0.45, -0.1, 1.5);
    },
    /* mana drawn out of them: a faint pull of air and dust towards whoever draws it */
    drain(from, to, E) {
      emitter(0.7, 40, () => {
        center(from, T1); hand(to, T2); const a = Math.random() * 6.283, d = 0.4 + Math.random() * 0.6;
        const x = T1.x + Math.cos(a) * d, y = T1.y + (Math.random() - 0.5), z = T1.z + Math.sin(a) * d, L = Math.hypot(T2.x - x, T2.y - y, T2.z - z) || 1, s = clamp(L * 1.4, 1, 8);
        PM.spawn(x, y, z, (T2.x - x) / L * s, (T2.y - y) / L * s, (T2.z - z) / L * s, Math.min(1.2, L / s), 0.08, 0.04, DUST[zone(x, z)] || DUST.city, 0.3, 0, 0);
      });
    },
    /* the caster's own blood, paid for a strike */
    blood(e, frac) {
      hand(e, T1); center(e, T3); const n = Math.round(clamp(frac * 600, 10, 40));
      for (let i = 0; i < n; i++) { const src = i % 2 ? T1 : T3; PM.spawn(src.x + (Math.random() - 0.5) * 0.2, src.y + (Math.random() - 0.5) * 0.3, src.z + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.8, Math.random() * 0.6, (Math.random() - 0.5) * 0.8, 1.4, 0.085, 0.07, C.BLOOD, 1, GRAV, 0.2); }
      M.wound(e, frac * 2);
    },
    puff: PM.spawn, ember: PH.spawn,
    twitch(e, t) { rec(e).twitch = Math.max(rec(e).twitch, t); },
    stagger(e, t) { rec(e).stagger = Math.max(rec(e).stagger, t); },
    fall(e) { dust(e.pos.x, e.pos.y, e.pos.z, Math.round(clamp((e.mass || 70) / 15, 6, 30)), (e.r || 0.5) * 2, 1.4, zone(e.pos.x, e.pos.z), null, 0.2); },
    /* invisibility: the body becomes a faint refraction outline */
    invisible(e, on) {
      const o = look(e); if (!o) return;
      o.traverse((m) => {
        if (!m.isMesh) return;
        if (on && !m.userData._invis) { m.userData._invis = m.material; m.userData._cs = m.castShadow; m.material = INVIS; m.castShadow = false; }
        else if (!on && m.userData._invis) { m.material = m.userData._invis; m.castShadow = m.userData._cs; delete m.userData._invis; }
      });
    },
    /* sense mana: souls, wells, caches drawn as outlines through walls; main renders layer 1 with GHOST after the scene */
    GHOST, senseOn: false,
    ghost(obj, on) { if (!obj) return; obj.traverse((m) => { if (m.isMesh) { if (on) m.layers.enable(1); else m.layers.disable(1); } }); },
    proxy(kind) { const m = new THREE.Mesh(kind === 'well' ? new THREE.CylinderGeometry(2.1, 2.1, 1.2, 20, 1, true) : new THREE.OctahedronGeometry(0.8, 0), GHOST); m.layers.set(1); m.visible = false; scene.add(m); return m; },
    /* sense light: shadows deepen and every source of light stands out a little */
    senseLight: 0, _sl: 0,
    stats() { return { particles: PM.live + PH.live, rocks: rockLive, ice: iceLive, recs: recs.size }; },
    rec,
    update(dt, t) {
      PM.mat.uniforms.uScale.value = PH.mat.uniforms.uScale.value = renderer.getDrawingBufferSize(V2).y / (2 * Math.tan(camera.fov * Math.PI / 360));
      updateEmitters(dt); PM.update(dt); PH.update(dt); updateRocks(dt); updateIce(dt); updateDecals(dt); updateRings(dt); updateRibbons(dt); updateLights(dt); updateRecs(dt, t);
      if (flashT > 0) { flashT += dt; const k = flashT / 0.09; flashM.scale.setScalar(flashR * (0.4 + Math.min(1, k * 3))); flashM.material.opacity = Math.max(0, 1 - k); if (k >= 1) { flashT = 0; flashM.visible = false; } }
      if (whiteA > 0) { whiteA = Math.max(0, whiteA - dt * 1.4); white.style.opacity = whiteA.toFixed(3); }
      if (o.lights) { const s = M._sl += ((M.senseLight ? 1 : 0) - M._sl) * Math.min(1, dt * 3), L = o.lights; if (L.hemi) L.hemi.intensity = L.hemiI * (1 - 0.4 * s); if (L.sun) L.sun.intensity = L.sunI * (1 + 0.3 * s); if (L.bloom) L.bloom.strength = L.bloomS + 0.35 * s; }
    },
    warm(on) { for (const x of all) x.visible = on; },
    dispose() { white.remove(); for (const r of recs.values()) unclone(r); recs.clear(); }
  };
  return M;
}
