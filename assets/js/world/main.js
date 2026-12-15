/* Elysium in three dimensions: the ground, the sky, the bodies on it, and the fights between them.
   This file only simulates and draws. Every reward still comes from the server (elysium-act), which checks the log of each fight. */
import * as THREE from 'three';
import G from './geo.js';
import * as M from './models.js';
import * as I3 from './items3d.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SYS = () => window.ELY_SYS, PHYS = () => window.ELY_PHYS, DATA = () => window.ELY_DATA;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const SCHOOL_COL = { Thermal: '#ff7a3d', Kinetic: '#d6dde8', Electromagnetic: '#ffe36b', Chemistry: '#9dff6b', Antimatter: '#b38bff', Healing: '#6bffb8', Manipulation: '#d46bff', Demon: '#ff3b4b', Divine: '#ffd98a' };
const FAM_SPEED = { wolves: 7.5, raptors: 8.5, ents: 2.6, vines: 0, serpents: 4.2, wyverns: 9, swarms: 5.5, malformed: 6, humanoid: 4.6 };
const FAM_RANGE = { wolves: 2.6, raptors: 2.4, ents: 4.2, vines: 6, serpents: 13, wyverns: 16, swarms: 1.8, malformed: 3, humanoid: 14 };
const AGGRO = { normal: 18, boss: 28, micro: 9 };

export function createWorld(opt) {
  const hooks = opt.hooks || {}, emit = (k, v) => { if (hooks[k]) try { return hooks[k](v); } catch (e) { console.error(e); } };
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const Q = opt.quality || (phone ? 'low' : 'high');
  const HQ = Q === 'high';
  const container = opt.container;
  const renderer = new THREE.WebGLRenderer({ antialias: HQ, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, HQ ? 1.75 : 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = HQ; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.className = 'world-canvas';
  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#2a2143');
  scene.fog = new THREE.FogExp2(FOG, HQ ? 0.0024 : 0.0034);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  let composer = null, bloom = null, usingBloom = true;
  function resize() { const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setSize(w, h); } }
  if (HQ) {
    composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.6, 0.82); composer.addPass(bloom); composer.addPass(new OutputPass());
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  /* ───── sky: an eternal dusk, the sun caged with Mugi inside it, mana drifting in the high air ───── */
  const SUN_DIR = new THREE.Vector3(0.62, 0.2, -0.76).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR }, uT: { value: 0 }, uStorm: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform float uT; uniform float uStorm;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 zen = vec3(0.012,0.01,0.035), mid = vec3(0.09,0.06,0.2), hor = vec3(0.42,0.2,0.28), gold = vec3(1.0,0.66,0.3);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.28, y)); c = mix(c, zen, smoothstep(0.25, 0.9, y));
        c = mix(c, vec3(0.06,0.04,0.08), smoothstep(0.0, -0.25, y));
        float sd = max(dot(d, uSun), 0.0);
        c += gold * pow(sd, 9.0) * 0.55 + gold * pow(sd, 90.0) * 0.8;
        // the caged sun: a bright disc with a dark ring of glyphs turning across it
        float disc = smoothstep(0.9993, 0.9996, sd); c = mix(c, vec3(1.0,0.9,0.7), disc);
        float ang = acos(clamp(sd, -1.0, 1.0));
        vec3 sx = normalize(cross(uSun, vec3(0,1,0))), sy = cross(sx, uSun); float a = atan(dot(d, sy), dot(d, sx));
        float ring = smoothstep(0.0012, 0.0, abs(ang - 0.05)) * step(0.35, fract(a * 6.0 / 3.14159 + uT * 0.02));
        c = mix(c, vec3(0.03,0.02,0.05), ring * 0.9);
        float ring2 = smoothstep(0.0009, 0.0, abs(ang - 0.065)); c += vec3(1.0,0.75,0.35) * ring2 * 0.6;
        // stars
        vec2 sp = vec2(atan(d.z, d.x) * 160.0, y * 160.0); vec2 cell = floor(sp); float st = step(0.993, h(cell)) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * smoothstep(0.08, 0.5, y);
        c += vec3(0.9,0.85,1.0) * st * (0.6 + 0.4 * sin(uT * 2.0 + h(floor(sp)) * 40.0));
        // mana streams: slow bands of jade and violet in the high air
        float band = n(vec2(atan(d.z,d.x) * 3.0 + uT * 0.015, y * 6.0 - uT * 0.03)) * n(vec2(atan(d.z,d.x) * 7.0 - uT * 0.01, y * 13.0));
        float m = smoothstep(0.35, 0.75, band) * smoothstep(0.12, 0.45, y) * (1.0 - smoothstep(0.7, 1.0, y));
        c += mix(vec3(0.1,0.9,0.6), vec3(0.6,0.3,1.0), n(vec2(a, y * 3.0))) * m * (0.22 + uStorm * 0.8);
        // a vast pale world hanging over the eastern horizon
        vec3 pd = normalize(vec3(0.95, 0.32, 0.15)); float pdot = dot(d, pd);
        float planet = smoothstep(0.9655, 0.9665, pdot); vec3 pc = vec3(0.32,0.28,0.42) * (0.55 + 0.45 * n(vec2(d.x * 40.0, d.y * 18.0))) * (0.6 + 0.6 * max(dot(d - pd, -uSun) * 8.0 + 0.4, 0.0));
        c = mix(c, pc, planet * 0.92);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  /* ───── light ───── */
  scene.add(new THREE.HemisphereLight('#8f84d6', '#3a2a30', 1.7));
  const sun = new THREE.DirectionalLight('#ffc98a', 3.4); sun.position.copy(SUN_DIR).multiplyScalar(200);
  sun.castShadow = HQ; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 500 }); sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.AmbientLight('#3a2e5a', 0.35));

  /* ───── the ground ───── */
  const SEG = HQ ? 300 : 170;
  const tg = new THREE.PlaneGeometry(G.SIZE, G.SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position, tcol = new Float32Array(tp.count * 3), C = new THREE.Color();
  const EARTH = new THREE.Color('#5a4632');
  const ZC = { city: '#3b3743', edge: '#3a5a3a', hollows: '#5a5262', jungle: '#2a5e4c', grove: '#3a5534', heart: '#2f5a52' };
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), y = G.height(x, z); tp.setY(i, y);
    const zn = G.zoneAt(x, z), nrm = G.normal(x, z), slope = 1 - nrm[1];
    C.set(ZC[zn]);
    const v = G.fbm(x * 0.05, z * 0.05, 3); C.offsetHSL(0, 0, v * 0.05);
    if (zn === 'city' && y > G.CITY.top - 2) { const t = (Math.floor(x / 2.4) + Math.floor(z / 2.4)) % 2 ? 0.03 : 0; C.set('#46404f').offsetHSL(0, 0, t + v * 0.03); }
    if (slope > 0.32) C.lerp(new THREE.Color('#2a2630'), clamp((slope - 0.32) * 3, 0, 1));
    if (y < 1.2) C.lerp(new THREE.Color('#1a2c2c'), clamp(1.2 - y, 0, 1));
    if (zn !== 'city') { const pd = G.pathDist(x, z); if (pd < 4) C.lerp(EARTH, clamp((4 - pd) / 2.2, 0, 0.85)); }
    if (Math.max(Math.abs(x), Math.abs(z)) > G.EDGE - 30 && y > 40) C.lerp(new THREE.Color('#5a5466'), clamp((y - 40) / 80, 0, 0.6));
    tcol[i * 3] = C.r; tcol[i * 3 + 1] = C.g; tcol[i * 3 + 2] = C.b;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3)); tg.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: !HQ });
  // detail on the ground: noise you can see up close, and flagstones on the plateau
  terrainMat.onBeforeCompile = (sh) => {
    sh.uniforms.uCity = { value: new THREE.Vector3(G.CITY.x, G.CITY.z, G.CITY.top) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform vec3 uCity;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float dn = vn(vWP.xz * 0.35) * 0.6 + vn(vWP.xz * 2.1) * 0.4;
      diffuseColor.rgb *= 0.78 + 0.42 * dn;
      if (length(vWP.xz - uCity.xy) < 112.0 && vWP.y > uCity.z - 1.5) {
        vec2 q = vWP.xz / vec2(3.2, 1.8); q.x += floor(q.y) * 0.5; vec2 t = fract(q);
        float line = 1.0 - smoothstep(0.0, 0.05, min(min(t.x, 1.0 - t.x), min(t.y, 1.0 - t.y)) * 1.6);
        diffuseColor.rgb *= 1.0 - 0.45 * line; diffuseColor.rgb *= 0.92 + 0.16 * hh(floor(q));
      }`);
  };
  const terrain = new THREE.Mesh(tg, terrainMat);
  terrain.receiveShadow = true; scene.add(terrain);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(G.SIZE, G.SIZE).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1b2344', roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.86, emissive: '#0b1a2a', emissiveIntensity: 0.4 }));
  water.position.y = 0.02; scene.add(water);

  /* ───── colliders on a grid: trees, rocks, walls ───── */
  const grid = new Map(), CELL = 16;
  const key = (i, j) => i * 100003 + j;
  function addCollider(c) { const i = Math.floor(c.x / CELL), j = Math.floor(c.z / CELL); const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  function solidAt(x, y, z) {
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!list) return false;
    for (const c of list) {
      if (c.top != null && y > c.top) continue;
      if (c.w) { const cs = Math.cos(-c.rot || 0), sn = Math.sin(-c.rot || 0), dx = x - c.x, dz = z - c.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.w / 2 - 0.6 && Math.abs(lz) < c.d / 2 - 0.6 && y < G.height(c.x, c.z) + 14) return true; }
      else if (c.r > 1 && Math.hypot(x - c.x, z - c.z) < c.r - 0.2) return true;
    }
    return false;
  }
  function collide(p, r) {
    const i0 = Math.floor((p.x - 8) / CELL), i1 = Math.floor((p.x + 8) / CELL), j0 = Math.floor((p.z - 8) / CELL), j1 = Math.floor((p.z + 8) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = grid.get(key(i, j)); if (!list) continue;
      for (const c of list) {
        if (c.top != null && p.y > c.top) continue;
        if (c.w) { // box (axis aligned after rotation into its frame)
          const cs = Math.cos(-c.rot || 0), sn = Math.sin(-c.rot || 0), dx = p.x - c.x, dz = p.z - c.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
          const hx = c.w / 2 + r, hz = c.d / 2 + r;
          if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
            const ox = hx - Math.abs(lx), oz = hz - Math.abs(lz); let nx = 0, nz = 0;
            if (ox < oz) nx = Math.sign(lx) * ox; else nz = Math.sign(lz) * oz;
            const cs2 = Math.cos(c.rot || 0), sn2 = Math.sin(c.rot || 0); p.x += nx * cs2 - nz * sn2; p.z += nx * sn2 + nz * cs2;
          }
        } else {
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
          if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; }
        }
      }
    }
  }

  /* ───── vegetation, instanced ───── */
  const rng = (n) => G.hash2(n, 7771);
  const dummyObj = new THREE.Object3D();
  function forest(spec) {
    const { count, zones, scale, place, colR } = spec;
    let { trunk, crown } = spec;
    // a plain trunk and crown become one coloured mesh: one draw instead of two
    if (crown && crown.g && !(crown.m.emissiveIntensity > 0 && crown.m.emissive.getHex())) { trunk = { g: paint([[trunk.g, trunk.m.color], [crown.g, crown.m.color]]), m: VCOL }; crown = null; }
    const trunkG = trunk.g, crownG = crown && crown.g;
    const cells = new Map();
    let n = 0;
    for (let k = 0; k < count * 12 && n < count; k++) {
      const x = (rng(k * 3 + spec.seed) - 0.5) * (G.SIZE - 60), z = (rng(k * 3 + 1 + spec.seed) - 0.5) * (G.SIZE - 60);
      const zn = G.zoneAt(x, z); if (!zones[zn]) continue;
      if (rng(k * 3 + 2 + spec.seed) > zones[zn]) continue;
      const y = G.height(x, z); if (y < 0.4) continue;
      if (Math.abs(z - G.RAMP.z) < 12 && x > G.RAMP.x0 - 10 && x < G.RAMP.x1 + 30) continue;
      if (Math.max(Math.abs(x), Math.abs(z)) > G.EDGE + 10) continue;
      if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < 9)) continue;
      if (Math.hypot(x - G.TREE.x, z - G.TREE.z) < G.TREE.r + 12) continue;
      if (colR && G.pathDist(x, z) < 4 + colR * 2) continue; // keep the worn paths open
      const nrm = G.normal(x, z); if (place && !place(x, z, y, nrm)) continue;
      const s = scale[0] + (scale[1] - scale[0]) * rng(k * 7 + 5), ry = rng(k * 11) * 6.28;
      dummyObj.position.set(x, y - 0.2, z); dummyObj.rotation.set((rng(k) - 0.5) * 0.08, ry, (rng(k + 9) - 0.5) * 0.08); dummyObj.scale.setScalar(s); dummyObj.updateMatrix();
      const ck = Math.floor(x / VEG_CELL) + ',' + Math.floor(z / VEG_CELL); if (!cells.has(ck)) cells.set(ck, []); cells.get(ck).push(dummyObj.matrix.clone());
      if (colR) addCollider({ x, z, r: colR * s, top: y + 6 * s });
      n++;
    }
    const shadow = HQ && spec.shadow !== false;
    for (const list of cells.values()) {
      const parts = [new THREE.InstancedMesh(trunkG, trunk.m, list.length)].concat(crownG ? [new THREE.InstancedMesh(crownG, crown.m, list.length)] : []);
      for (const im of parts) {
        list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
        vegChunks.push({ mesh: im, c: im.boundingSphere.center, r: im.boundingSphere.radius, far: spec.far || 1e9 });
      }
    }
  }
  const VEG_CELL = 240, vegChunks = [];
  const VCOL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, flatShading: true });
  function paint(list) {
    const parts = list.map(([g, col]) => { const n = g.index ? g.toNonIndexed() : g, c = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; } return [n, c]; });
    const N = parts.reduce((a, [g]) => a + g.attributes.position.count, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), colr = new Float32Array(N * 3); let o = 0;
    for (const [g, c] of parts) { pos.set(g.attributes.position.array, o * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3); colr.set(c, o * 3); o += g.attributes.position.count; }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    return out;
  }
  const dens = HQ ? 1 : 0.55;
  const trunkM = M.mat('#2a2026'), trunkG = new THREE.CylinderGeometry(0.18, 0.32, 4, 6).translate(0, 2, 0);
  const pineG = (() => { const a = new THREE.ConeGeometry(1.9, 5, 7).translate(0, 5.2, 0), b = new THREE.ConeGeometry(1.4, 3.6, 7).translate(0, 7.4, 0); return mergeGeos([a, b]); })();
  forest({ seed: 11, count: Math.round(1700 * dens), zones: { edge: 0.55, hollows: 0.06, grove: 0.25 }, trunk: { g: trunkG, m: trunkM }, crown: { g: pineG, m: M.mat('#1f3a2a') }, scale: [0.8, 1.8], colR: 0.45 });
  const broadG = mergeGeos([new THREE.IcosahedronGeometry(2.6, 0).translate(0, 6, 0), new THREE.IcosahedronGeometry(1.9, 0).translate(1.4, 7.2, 0.6), new THREE.IcosahedronGeometry(1.7, 0).translate(-1.2, 7.0, -0.8)]);
  forest({ seed: 23, count: Math.round(1500 * dens), zones: { jungle: 0.7, grove: 0.35, edge: 0.08 }, trunk: { g: trunkG.clone().scale(1.2, 1.6, 1.2), m: M.mat('#2c2420') }, crown: { g: broadG, m: M.mat('#174535') }, scale: [0.9, 1.7], colR: 0.55 });
  const giantG = mergeGeos([new THREE.IcosahedronGeometry(6, 0).translate(0, 22, 0), new THREE.IcosahedronGeometry(4.5, 0).translate(4, 25, 2), new THREE.IcosahedronGeometry(4.8, 0).translate(-4, 24, -3)]);
  forest({ seed: 37, count: Math.round(520 * dens), zones: { grove: 0.5, heart: 0.75 }, trunk: { g: new THREE.CylinderGeometry(0.9, 1.6, 22, 7).translate(0, 11, 0), m: M.mat('#241c24') }, crown: { g: giantG, m: M.glow('#1f5a48', 0.18) }, scale: [0.9, 2.1], colR: 1.6 });
  const deadG = mergeGeos([new THREE.CylinderGeometry(0.05, 0.12, 3, 4).rotateZ(0.9).translate(0.9, 4.2, 0), new THREE.CylinderGeometry(0.05, 0.12, 2.5, 4).rotateZ(-1.0).translate(-0.8, 3.6, 0)]);
  forest({ seed: 41, count: Math.round(420 * dens), zones: { hollows: 0.5, edge: 0.03 }, trunk: { g: trunkG.clone().scale(0.8, 1.3, 0.8), m: M.mat('#3a3038') }, crown: { g: deadG, m: M.mat('#3a3038') }, scale: [0.8, 1.6], colR: 0.3 });
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  forest({ seed: 53, count: Math.round(900 * dens), zones: { hollows: 0.6, edge: 0.15, grove: 0.12, heart: 0.12, jungle: 0.08 }, trunk: { g: rockG, m: M.mat('#3c3744', { roughness: 1 }) }, scale: [0.5, 3.2], colR: 0.85, far: 420, place: (x, z, y, n) => true });
  const fernG = mergeGeos([0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.08, 1.4, 3).rotateZ(0.7).rotateY(i * 1.25).translate(0, 0.5, 0)));
  forest({ seed: 61, count: Math.round(2600 * dens), zones: { jungle: 0.9, grove: 0.6, heart: 0.6, edge: 0.4 }, trunk: { g: fernG, m: M.mat('#24553a') }, scale: [0.8, 2], colR: 0, far: 150, shadow: false });
  const shroomG = mergeGeos([new THREE.CylinderGeometry(0.06, 0.08, 0.6, 5).translate(0, 0.3, 0), new THREE.SphereGeometry(0.3, 7, 4, 0, 6.3, 0, 1.4).translate(0, 0.55, 0)]);
  forest({ seed: 71, count: Math.round(900 * dens), zones: { heart: 0.9, grove: 0.3, jungle: 0.2 }, trunk: { g: shroomG, m: M.glow('#7dffd0', 0.9) }, scale: [0.6, 2.4], colR: 0, far: 190, shadow: false });

  /* ───── the City of Monks ───── */
  const statics = [];
  function put(obj, x, z, rotY = 0, yOff = 0) { obj.position.set(x, G.height(x, z) + yOff, z); obj.rotation.y = rotY; scene.add(obj); statics.push(obj); return obj; }
  const facing = (x, z) => Math.atan2(G.CITY.x + 20 - x, G.CITY.z - z);
  for (const p of G.CITY_PLACES) {
    if (p.w) {
      const rot = Math.atan2(p.door[0] - p.x, p.door[1] - p.z), obj = M.hall(p.w, p.d, p.h, { tiers: p.kind === 'library' || p.kind === 'guild', banner: p.col || null });
      put(obj, p.x, p.z, rot); addCollider({ x: p.x, z: p.z, w: p.w + 2, d: p.d + 2, rot: -rot });
    }
  }
  const pg = M.pagoda(5, 20); put(pg, G.PEAK.x, G.PEAK.z, 0); addCollider({ x: G.PEAK.x, z: G.PEAK.z, w: 24, d: 24 });
  const drag = M.dragon(17, 40); drag.position.set(G.PEAK.x, G.height(G.PEAK.x, G.PEAK.z) + 6, G.PEAK.z); scene.add(drag);
  const tor = M.torii(12, 11); put(tor, G.RAMP.x0 + 2, G.RAMP.z, Math.PI / 2);
  addCollider({ x: G.RAMP.x0 + 2, z: G.RAMP.z - 6, r: 0.7 }); addCollider({ x: G.RAMP.x0 + 2, z: G.RAMP.z + 6, r: 0.7 });
  // a parapet round the cliff edge, broken by the gate
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2, x = G.CITY.x + Math.cos(a) * (G.CITY.r - 4), z = G.CITY.z + Math.sin(a) * (G.CITY.r - 4);
    if (Math.abs(z - G.RAMP.z) < 9 && x > G.CITY.x) continue;
    if (Math.hypot(x - G.PEAK.x, z - G.PEAK.z) < 60) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.3, 1.1), M.mat(M.COLOURS.BASALT2)); seg.castShadow = seg.receiveShadow = true;
    put(seg, x, z, -a + Math.PI / 2, 0.55); addCollider({ x, z, w: 11.2, d: 1.6, rot: a - Math.PI / 2, top: G.CITY.top + 1.3 });
    if (i % 4 === 0) put(M.lantern(), x - Math.cos(a) * 1.5, z - Math.sin(a) * 1.5);
  }
  for (let k = 0; k < 14; k++) { const t = k / 13, z = -24 - t * (Math.abs(G.PEAK.z) - 36); for (const s of [-1, 1]) put(M.lantern(), G.PEAK.x + s * 5.5, z); }
  const wellObj = put(M.well(), G.place('well').x, G.place('well').z); addCollider({ x: wellObj.position.x, z: wellObj.position.z, r: 2.4 });
  // four obelisks round the well, carved with gold
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = wellObj.position.x + Math.cos(a) * 13, z = wellObj.position.z + Math.sin(a) * 13; put(M.obelisk(14), x, z, a); addCollider({ x, z, r: 1.4 }); }
  const C0 = G.CITY;
  // the ways are paved: the avenue, the plaza, and a path to every door (leading lines you can follow without a map)
  const paveM = M.mat('#5d5560', { roughness: 0.95 }), edgeM = M.mat('#2a2530');
  function pave(ax, az, bx, bz, w) {
    const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, rot = Math.atan2(bx - ax, bz - az);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, L), paveM); slab.receiveShadow = true; put(slab, mx, mz, rot, 0.03);
    for (const sd of [-1, 1]) { const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, L), edgeM); kerb.receiveShadow = true; put(kerb, mx + Math.cos(rot) * sd * w / 2, mz - Math.sin(rot) * sd * w / 2, rot, 0.05); }
  }
  G.EDGES.forEach(([a, b]) => { const A = G.NODES[a], B = G.NODES[b], main = /^(gate|arrival|av-|plaza-e)/.test(a) && /^(arrival|av-|plaza)/.test(b); pave(A[0], A[1], B[0], B[1], main ? 9 : 4); });
  { const disc = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.12, 40), paveM); disc.receiveShadow = true; put(disc, C0.x, C0.z, 0, 0.02); }
  // carved signposts at the junctions, each board pointing the way it names
  function sign(node, dests) {
    const [x, z] = G.NODES[node], post = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.2, 6), M.mat('#3a2a20')); pole.position.y = 1.6; pole.castShadow = true; post.add(pole);
    dests.forEach((d, i) => {
      const p = G.place(d), to = G.NODES[G.PLACE_NODE[d]] || [p.x, p.z], ang = Math.atan2(to[0] - x, to[1] - z);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 1.9), M.mat('#4a3426')); board.position.set(Math.sin(ang) * 0.95, 2.85 - i * 0.42, Math.cos(ang) * 0.95); board.rotation.y = ang; board.castShadow = true; post.add(board);
      for (const sd of [-1, 1]) { const face = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.3), new THREE.MeshStandardMaterial({ map: signTex(p.name, p.col), roughness: 0.9 })); face.position.copy(board.position).add(new THREE.Vector3(Math.cos(ang) * 0.035 * sd, 0, -Math.sin(ang) * 0.035 * sd)); face.rotation.y = ang + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); post.add(face); }
    });
    post.position.set(x + 5.5, G.height(x + 5.5, z + 5.5), z + 5.5); scene.add(post); addCollider({ x: x + 5.5, z: z + 5.5, r: 0.3 });
  }
  sign('arrival', ['well', 'training', 'stones', 'gate']); sign('av-guild', ['guild', 'well', 'gate']); sign('plaza-e', ['dojo', 'library', 'smithy', 'tailor', 'pagoda']);
  // stone lanterns along every way; the ones on your way ahead are lit (a breadcrumb trail of real fire)
  const guidePosts = [], flameG = new THREE.ConeGeometry(0.16, 0.5, 6).translate(0, 0.25, 0), flameM = M.glow('#ffa84a', 3, { fog: false });
  G.EDGES.forEach(([a, b]) => {
    const A = G.NODES[a], B = G.NODES[b], L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.floor(L / 9)), nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L;
    for (let i = 0; i <= n; i++) { const t = (i + 0.5) / (n + 1), side = i % 2 ? 1 : -1, off = /^(gate|arrival|av-)/.test(a) ? 5.6 : 3; const x = A[0] + (B[0] - A[0]) * t + nx * off * side, z = A[1] + (B[1] - A[1]) * t + nz * off * side;
      const postM = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 6), M.mat(M.COLOURS.BASALT2)); postM.castShadow = true; put(postM, x, z, 0, 0.55); guidePosts.push({ a, b, x, z, y: G.height(x, z) + 1.12 }); }
  });
  const flames = new THREE.InstancedMesh(flameG, flameM, guidePosts.length); flames.frustumCulled = false; scene.add(flames);
  function lightRoute(nodes) {
    const on = new Set(); for (let i = 0; i < nodes.length - 1; i++) { on.add(nodes[i] + '|' + nodes[i + 1]); on.add(nodes[i + 1] + '|' + nodes[i]); }
    guidePosts.forEach((g, i) => { dummyObj.position.set(g.x, g.y, g.z); dummyObj.rotation.set(0, 0, 0); dummyObj.scale.setScalar(on.has(g.a + '|' + g.b) ? 1 : 0.0001); dummyObj.updateMatrix(); flames.setMatrixAt(i, dummyObj.matrix); });
    flames.instanceMatrix.needsUpdate = true;
  }
  lightRoute([]);
  let objective = null, objNode = null, objT = 0;
  function objPos() { if (!objective) return null; if (objective.npc) { const n = npcs.find((x) => x.id === objective.npc); return n ? { x: n.pos.x, z: n.pos.z } : null; } if (objective.place) { const p = G.place(objective.place); return p ? { x: (p.door || [p.x])[0], z: p.door ? p.door[1] : p.z } : null; } return { x: objective.x, z: objective.z }; }
  function updateRoute() {
    const o = objPos(); if (!o) { if (objNode !== null) { lightRoute([]); objNode = null; } return; }
    if (G.zoneAt(player.pos.x, player.pos.z) !== 'city') { if (objNode !== 'out') { lightRoute([]); objNode = 'out'; } return; }
    const from = G.nearestNode(player.pos.x, player.pos.z), to = objective.place && G.PLACE_NODE[objective.place] ? G.PLACE_NODE[objective.place] : G.nearestNode(o.x, o.z), key = from + '>' + to;
    if (key !== objNode) { objNode = key; lightRoute(from === to ? [] : G.route(from, to)); }
  }
  // houses of the monks round the rim, braziers at the plaza, trees in stone planters along the avenue
  [[-86, -40, 14, 10], [-92, 30, 12, 10], [-70, 72, 12, 9], [-14, 84, 14, 10], [40, 76, 12, 9], [96, 52, 12, 10], [102, -44, 14, 10], [24, -74, 12, 10], [-70, -76, 12, 10]].forEach((hh, i) => {
    const x = C0.x + hh[0], z = C0.z + hh[1]; if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < 18)) return;
    const rot = Math.atan2(C0.x - x, C0.z - z); put(M.hall(hh[2], hh[3], 6 + (i % 3) * 1.5, { roofH: 4 }), x, z, rot); addCollider({ x, z, w: hh[2] + 2, d: hh[3] + 2, rot: -rot });
  });
  for (let i = 0; i < 9; i++) { const x = G.RAMP.x0 - 6 - i * 10, z = G.RAMP.z; for (const sd of [-1, 1]) { put(M.banner(i % 2 ? '#5e1d24' : '#1f3e4a'), x, z + sd * 7.5, Math.PI / 2); } }
  [[17, 17], [-17, 17], [17, -17], [-17, -17]].forEach((b) => { put(M.brazier(), C0.x + b[0], C0.z + b[1]); addCollider({ x: C0.x + b[0], z: C0.z + b[1], r: 0.8 }); });
  [30, 44, 58, 72, 96, 104].forEach((dx, i) => { for (const sd of [-1, 1]) { const x = C0.x + dx, z = C0.z + sd * 9.5; if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue; put((i + (sd > 0 ? 1 : 0)) % 2 ? M.blossom() : M.bonsai(), x, z, i); addCollider({ x, z, r: 1.2 }); } });
  // stairs you can see, and gates along the climb to the pagoda
  for (let zz = -24; zz > G.PEAK.z + 14; zz -= 1.2) { const st = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 1.3), M.mat(M.COLOURS.BASALT2)); st.receiveShadow = true; st.position.set(G.PEAK.x, G.height(G.PEAK.x, zz) - 0.2, zz); scene.add(st); statics.push(st); }
  [-30, -50, -68].forEach((zz) => put(M.torii(9, 7), G.PEAK.x, zz, 0));
  const dummies = G.DUMMIES.map((d) => { const o = put(M.dummy(), d.x, d.z, Math.PI); addCollider({ x: d.x, z: d.z, r: 0.5 }); return Object.assign({ obj: o, hp: 1 }, d); });
  const stones = G.STONES.map((s) => { const o = put(M.stone(s.kg), s.x, s.z); addCollider({ x: s.x, z: s.z, r: o.userData.r * 1.1 }); return Object.assign({ obj: o }, s); });

  /* ───── the forest's places ───── */
  const placeObjs = {};
  for (const p of G.WORLD_PLACES) {
    let o = null;
    if (p.kind === 'well') o = M.well(); else if (p.kind === 'shrine') o = M.shrine(); else if (p.kind === 'tablet') o = M.tablet(); else if (p.kind === 'cache') o = M.cache();
    else if (p.kind === 'guild') { o = M.hall(p.w, p.d, p.h, { banner: '#e9b65c' }); addCollider({ x: p.x, z: p.z, w: p.w + 2, d: p.d + 2 }); }
    if (!o) continue;
    put(o, p.x, p.z, p.kind === 'guild' ? 0 : G.hash2(p.x | 0, p.z | 0) * 6.28);
    if (p.kind === 'well' || p.kind === 'shrine') addCollider({ x: p.x, z: p.z, r: 2.4 });
    placeObjs[p.id] = o;
  }
  const bones = M.ribs(); bones.position.set(G.BONES.x, G.height(G.BONES.x, G.BONES.z) - 8, G.BONES.z); bones.rotation.y = 0.6; scene.add(bones);
  const wt = M.worldTree(); wt.position.set(G.TREE.x, G.height(G.TREE.x, G.TREE.z) - 2, G.TREE.z); scene.add(wt); addCollider({ x: G.TREE.x, z: G.TREE.z, r: G.TREE.r });

  statics.push(bones, wt);
  bakeStatics(statics, new Set(dummies.map((d) => d.obj).concat(stones.map((s) => s.obj))));
  function bakeStatics(roots, skip) {
    scene.updateMatrixWorld(true);
    const buckets = new Map();
    for (const root of roots) {
      if (skip.has(root)) continue;
      const dyn = new Set(Object.values(root.userData).filter((v) => v && v.isObject3D)), take = [];
      root.traverse((m) => {
        if (!m.isMesh || m.isInstancedMesh || !m.geometry || Array.isArray(m.material)) return;
        const mt = m.material; if (mt.transparent || mt.map || mt.vertexColors || m.matrixWorld.determinant() < 0) return;
        for (let a = m; a; a = a.parent) if (dyn.has(a)) return;
        take.push(m);
      });
      for (const m of take) {
        const k = mt0(m) + '|' + Math.floor(root.position.x / 160) + ',' + Math.floor(root.position.z / 160);
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, out = new THREE.BufferGeometry();
        out.setAttribute('position', g.attributes.position.clone()); if (g.attributes.normal) out.setAttribute('normal', g.attributes.normal.clone()); else out.computeVertexNormals();
        out.applyMatrix4(m.matrixWorld);
        if (!buckets.has(k)) buckets.set(k, { m, list: [] }); buckets.get(k).list.push(out);
        m.parent.remove(m);
      }
    }
    for (const { m, list } of buckets.values()) {
      const n = list.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.computeBoundingSphere();
      const merged = new THREE.Mesh(geo, m.material); merged.castShadow = m.castShadow; merged.receiveShadow = m.receiveShadow; merged.matrixAutoUpdate = false; scene.add(merged);
    }
    function mt0(m) { return m.material.uuid + (m.castShadow ? 'c' : '') + (m.receiveShadow ? 'r' : ''); }
  }

  /* ───── motes of mana in the air around you ───── */
  const MOTES = HQ ? 900 : 360, mg = new THREE.BufferGeometry(), mpos = new Float32Array(MOTES * 3), mseed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) { mpos[i * 3] = (Math.random() - 0.5) * 120; mpos[i * 3 + 1] = Math.random() * 40; mpos[i * 3 + 2] = (Math.random() - 0.5) * 120; mseed[i] = Math.random(); }
  mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: '#ffe2a6', map: dotTex(), size: HQ ? 0.45 : 0.6, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(motes);

  /* ───────────── bodies ───────────── */
  const me = opt.me, meSys = () => SYS().stats(me), body = G.bodyOf(me.species);
  const entities = [];
  function makeEntity(o) { const e = Object.assign({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, onGround: true, st: {}, status: {}, r: 0.45 }, o); entities.push(e); if (e.model) scene.add(e.model); return e; }
  const startPlace = G.place(opt.spawnAt || 'arrival') || G.place('arrival');
  const player = makeEntity({ id: 'me', kind: 'player', model: M.humanoid(me.kit && me.kit.look, me.species, { god: SYS().isOwner(me) }), mass: body.mass, H: body.height, r: 0.42 * (body.height / 1.76) });
  player.pos.set(startPlace.x, G.height(startPlace.x, startPlace.z), startPlace.z);
  const ST = meSys();
  player.maxHp = ST.hp; player.maxMp = ST.mp; player.hp = opt.hp != null ? opt.hp : ST.hp; player.mp = ST.mp; player.stamina = 100; player.yaw = -Math.PI / 2;

  /* NPCs of the City */
  const npcs = [];
  function npc(id, name, look, species, x, z, yaw, talk) {
    const e = makeEntity({ id, kind: 'npc', name, model: M.humanoid(look, species), mass: 70, talk });
    e.pos.set(x, G.height(x, z), z); e.yaw = yaw; e.home = { x, z }; npcs.push(e); if (id !== 'guide') addCollider({ x, z, r: 0.5, npc: e });
    e.model.userData.ent = e; e.model.traverse((m) => { m.userData.ent = e; }); return e;
  }
  const D0 = DATA();
  npc('guide', 'Brother Ilo', { skin: '#c98d5e', hair: 'none', outfit: 'monk', outCol: '#7a3b22', trim: '#e9b65c', eyes: 'sleepy' }, 'Human', G.place('arrival').x - 6, G.place('arrival').z + 3, -Math.PI / 2, 'guide');
  npc('strategist', 'Strategist Veyl', { skin: '#e6c3a0', hair: 'long', hairCol: '#c8c8d8', outfit: 'scholar', outCol: '#2a2f55', trim: '#e9b65c', eyes: 'narrow', acc: 'circlet' }, 'Elf-kin', G.place('guild').door[0] + 4, G.place('guild').door[1] + 3, Math.PI, 'strategist');
  npc('clerk', 'Guild clerk', { skin: '#9a5e3a', hair: 'bob', hairCol: '#1b1b2f', outfit: 'coat', outCol: '#3a2a20', trim: '#e9b65c' }, 'Human', G.place('guild').door[0] - 4, G.place('guild').door[1] + 3, Math.PI, 'guild');
  npc('spellwright', 'Spellwright Oru', { skin: '#7a4528', hair: 'braids', hairCol: '#e9d3a8', outfit: 'scholar', outCol: '#1f3e4a', trim: '#5effc8', eyes: 'glow', eyeCol: '#5effc8' }, 'Human', G.place('library').door[0] + 5, G.place('library').door[1] + 4, 0, 'spellwright');
  npc('librarian', 'Archivist', { skin: '#f6cfa6', hair: 'hood', outfit: 'scholar', outCol: '#2b2440', trim: '#c46bff' }, 'Human', G.place('library').door[0], G.place('library').door[1] + 3, 0, 'library');
  npc('tailor', 'Tailor', { skin: '#d39a6a', hair: 'topknot', hairCol: '#2a1810', outfit: 'coat', outCol: '#5e1d24', trim: '#e9b65c' }, 'Human', G.place('tailor').door[0], G.place('tailor').door[1] + 3, 0, 'tailor');
  (D0.monks || []).forEach((m, i) => { const d = G.place('dojo'); npc('monk' + i, m.alias, m.look, 'Human', d.door[0] - 6 + i * 6, d.door[1] + 5, Math.PI, 'monk:' + i); });
  { // the smithy: a smith at his anvil, a forge glowing in the yard
    const sm = G.place('smithy');
    if (sm) {
      const sx = sm.door[0], sz = sm.door[1];
      const s0 = npc('smith', 'Smith Ogan', { skin: '#8a5a3a', hair: 'crop', hairCol: '#2a1810', outfit: 'leather', outCol: '#3a2a20', trim: '#c46b2b', eyes: 'fierce', eyeCol: '#ff8a3d' }, 'Human', sx + 3, sz + 2.5, Math.PI / 2, 'smith');
      I3.attach(s0.model, { form: 'hammer', mat: 'steel', L: 0.45, w: 0.04, t: 0.1 }, null, { work: true });
      put(I3.anvil(), sx + 4.1, sz + 2.5, 0); addCollider({ x: sx + 4.1, z: sz + 2.5, r: 0.45 });
      put(I3.forge(), sx + 2, sz - 4.5, Math.PI / 2); addCollider({ x: sx + 2, z: sz - 4.5, w: 1.6, d: 1.8 });
    }
  }
  { const az = npc('azarius', 'Azarius', null, 'Human', G.PEAK.x, G.PEAK.z + 16, 0, 'azarius'); az.hidden = true; az.model.visible = false; }
  const remotes = new Map();

  /* ───────────── input ───────────── */
  const keys = {}; let lookDrag = null, yawCam = player.yaw + Math.PI, pitch = 0.32, dist = phone ? 7.5 : 6.5, locked = null;
  const joy = { x: 0, y: 0, active: false };
  // how this player likes to move (kept on this device): walk with keys or by clicking the ground; a free, following or captured camera; A/D strafe or turn; running held, toggled or always
  const CTL = Object.assign({ move: 'keys', cam: 'free', ad: 'strafe', run: 'hold', invertY: false }, (() => { try { return JSON.parse(localStorage.getItem('ely.ctl') || '{}'); } catch (e) { return {}; } })());
  let moveTo = null, runToggle = false;
  const moveMark = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.8, fog: false, depthWrite: false }));
  moveMark.visible = false; scene.add(moveMark);
  const canvas = renderer.domElement;
  let enabled = opt.mode !== 'flyover', paused = false;
  function onKey(e, down) {
    if (!enabled || paused) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    const k = e.code; keys[k] = down;
    if (!down) return;
    if (k === 'Space') { e.preventDefault(); jump(); }
    else if (k === 'KeyQ') roll();
    else if ((k === 'ShiftLeft' || k === 'ShiftRight') && CTL.run === 'toggle') runToggle = !runToggle;
    else if (k === 'KeyE') interact();
    else if (k === 'KeyF') emit('menu', 'spell');
    else if (k === 'KeyL') { if (document.pointerLockElement) document.exitPointerLock(); else if (canvas.requestPointerLock) canvas.requestPointerLock(); }
    else if (k === 'Tab') { e.preventDefault(); cycleTarget(); }
    else if (/^Digit[1-8]$/.test(k)) cast(+k.slice(5) - 1);
    else if (k === 'KeyT') tame();
    else if (k === 'KeyR') strikeKey();
    else if (k === 'KeyC' || k === 'KeyI') emit('menu', 'status');
    else if (k === 'KeyM') emit('menu', 'map');
    else if (k === 'KeyK') emit('menu', 'controls');
    else if (k === 'Enter') emit('menu', 'chat');
    else if (k === 'Escape') { if (document.pointerLockElement) document.exitPointerLock(); emit('menu', 'escape'); }
  }
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let sens = +(localStorage.getItem('ely.sens') || 1), lastLook = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || paused) return;
    if (document.pointerLockElement === canvas) { if (e.button === 0) cast(selSlot); else if (e.button === 2) roll(); return; }
    if (CTL.cam === 'mouse' && e.pointerType === 'mouse' && canvas.requestPointerLock) { canvas.requestPointerLock(); return; }
    lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, button: e.button, touch: e.pointerType !== 'mouse' };
    try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    const iy = CTL.invertY ? -1 : 1;
    if (document.pointerLockElement === canvas) { yawCam -= e.movementX * 0.0032 * sens; pitch = clamp(pitch + e.movementY * 0.0026 * sens * iy, -0.7, 1.3); lastLook = performance.now(); return; }
    if (lookDrag && e.pointerId === lookDrag.id) {
      const dx = e.clientX - lookDrag.x, dy = e.clientY - lookDrag.y, k = (lookDrag.touch ? 0.009 : 0.0055) * sens;
      lookDrag.moved += Math.abs(dx) + Math.abs(dy); yawCam -= dx * k; pitch = clamp(pitch + dy * k * 0.85 * iy, -0.7, 1.3);
      lookDrag.x = e.clientX; lookDrag.y = e.clientY; lastLook = performance.now(); emit('did', 'look');
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id) return;
    const quick = lookDrag.moved < 8 && performance.now() - lookDrag.t < 350, b = lookDrag.button; lookDrag = null;
    if (quick) { if (b === 2) roll(); else if (!pickAt(e) && CTL.move === 'click') walkTo(e); }
  });
  canvas.addEventListener('wheel', (e) => { dist = clamp(dist + Math.sign(e.deltaY) * 0.8, 2.6, 16); }, { passive: true });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // click or tap the ground to walk there
  function walkTo(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); ray.far = 160;
    const hit = ray.intersectObject(terrain, false)[0]; ray.far = Infinity; if (!hit) return;
    moveTo = hit.point.clone(); moveMark.position.set(moveTo.x, moveTo.y + 0.08, moveTo.z); moveMark.visible = true; emit('did', 'walkto');
  }
  function pickAt(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const cands = entities.filter((x) => x !== player && x.model && x.model.visible && !x.dead && (x.kind === 'monster' || x.kind === 'foe' || x.kind === 'npc' || x.kind === 'remote'));
    const hits = ray.intersectObjects(cands.map((x) => x.model), true);
    if (!hits.length) return false;
    let o = hits[0].object; while (o && !o.userData.ent) o = o.parent;
    const ent = o && o.userData.ent; if (!ent) return false;
    if (ent.kind === 'monster' || ent.kind === 'foe') { setTarget(ent); return true; }
    if (ent.kind === 'npc' && ent.pos.distanceTo(player.pos) < 6) { emit('talk', ent.talk); return true; }
    emit('inspect', ent); return true;
  }

  /* ───────────── movement and the laws of motion ───────────── */
  const g = G.g;
  function jumpHeight() { const s = meSys(); return 0.55 + s.str / 140 + (SYS().isOwner(me) ? 6 : 0); }
  function jump() { if (player.dead) return; if (player.onGround || player.swim) { player.vel.y = Math.sqrt(2 * g * jumpHeight()); player.onGround = false; player.jumped = true; emit('did', 'jump'); } }
  function roll() {
    if (player.dead || player.rollT > 0 || player.stamina < 22) return;
    player.stamina -= 22; player.rollT = 0.5; player.iframes = 0.38;
    const f = moveDir(); if (f.lengthSq() < 0.01) f.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    player.rollDir = f.normalize(); emit('did', 'roll');
  }
  const tmpV = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function moveDir() {
    const turn = CTL.ad === 'turn' && !phone;
    const fx = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy.y, sx = turn ? joy.x : (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.x;
    if (Math.abs(fx) + Math.abs(sx) > 0.05 || (turn && (keys.KeyA || keys.KeyD))) { if (moveTo) { moveTo = null; moveMark.visible = false; } }
    else if (moveTo) {
      const v = new THREE.Vector3(moveTo.x - player.pos.x, 0, moveTo.z - player.pos.z), d = v.length();
      if (d < 0.7) { moveTo = null; moveMark.visible = false; return new THREE.Vector3(); }
      return v.multiplyScalar(1 / d);
    }
    const fwd = new THREE.Vector3(-Math.sin(yawCam), 0, -Math.cos(yawCam)), right = new THREE.Vector3().crossVectors(fwd, up);
    const v = fwd.multiplyScalar(clamp(fx, -1, 1)).add(right.multiplyScalar(clamp(sx, -1, 1)));
    if (v.lengthSq() > 1) v.normalize();
    return v;
  }
  function groundAt(x, z) { return G.height(x, z); }
  function stepBody(e, want, speed, dt, o = {}) {
    // horizontal: steer towards the wanted velocity (less control in the air)
    const ctrl = e.onGround ? 12 : e.swim ? 4 : 2;
    e.vel.x += (want.x * speed - e.vel.x) * Math.min(1, ctrl * dt);
    e.vel.z += (want.z * speed - e.vel.z) * Math.min(1, ctrl * dt);
    if (!o.fly) e.vel.y -= g * dt;
    const nx = e.pos.x + e.vel.x * dt, nz = e.pos.z + e.vel.z * dt;
    // too steep to walk up: the slope pushes back
    const gh = groundAt(nx, nz), here = groundAt(e.pos.x, e.pos.z);
    if (e.onGround && gh - here > 0.65 * Math.hypot(nx - e.pos.x, nz - e.pos.z) + 0.35 && !o.fly) { e.vel.x *= 0.2; e.vel.z *= 0.2; }
    else { e.pos.x = nx; e.pos.z = nz; }
    e.pos.y += e.vel.y * dt;
    collide(e.pos, e.r || 0.45);
    const gy = groundAt(e.pos.x, e.pos.z), lim = G.EDGE + 40;
    e.pos.x = clamp(e.pos.x, -lim, lim); e.pos.z = clamp(e.pos.z, -lim, lim);
    e.swim = gy < -0.6 && e.pos.y < 0.2;
    if (e.swim) { e.pos.y = Math.max(e.pos.y, -0.9); if (e.vel.y < 0) e.vel.y *= 0.5; e.onGround = false; return 0; }
    if (o.fly) { e.pos.y = Math.max(e.pos.y, gy + (o.hover || 0)); return 0; }
    if (e.pos.y <= gy) {
      const impact = -e.vel.y; e.pos.y = gy; e.vel.y = 0; const was = e.onGround; e.onGround = true;
      return was ? 0 : impact;
    }
    if (e.pos.y > gy + 0.25) e.onGround = false; else if (e.vel.y <= 0) { e.pos.y = gy; e.vel.y = 0; e.onGround = true; }
    return 0;
  }

  /* ───────────── fights ───────────── */
  let skills = [], selSlot = 0, gcdUntil = 0, castState = null, enc = null, lastManual = 0, combatT = 0;
  const projectiles = [];
  function refreshSkills() {
    const all = SYS().skills(me), forged = all.filter((x) => x.forged), rest = all.filter((x) => !x.forged);
    skills = rest.slice(0, Math.max(3, 8 - forged.length)).concat(forged).slice(0, 8);
    const w = armsOf(); if (w) skills = [w].concat(skills).slice(0, 8); // a forged weapon's strike leads the hotbar
    emit('skills', skills);
  }
  /* forged arms: what you hold is drawn in your hands, and its strike is a skill like any other (elysium-items.js) */
  function armsOf() {
    const IT = window.ELY_ITEMS; if (!IT) return null;
    I3.attach(player.model, IT.equipped(me, 'main'), IT.equipped(me, 'off'));
    return IT.strike(me);
  }
  function blow(cs) {
    const s = cs.s, t = cs.tgt; player.st.follow = 0.35;
    if (enc && t === enc.foe) enc.casts.push({ t: Math.round(performance.now() - enc.t0), w: s.item });
    if (practice && t && t.practice) { practice.shots++; practice.skill = s.id; emit('practice', practice); }
    if (!t || t.dead || t.pos.distanceTo(player.pos) - (t.r || 0.5) > s.reach + 0.6) { emit('float', { text: 'missed', pos: player.pos.clone().setY(player.pos.y + 2), col: '#999' }); return; }
    burst(t.pos.clone().setY(t.pos.y + Math.min(1.3, (t.H || 1.6) * 0.6)), s.hit === 'blunt' ? '#ffd9a0' : '#fff2c8', 18, 3);
    shake = Math.max(shake, s.hit === 'blunt' ? 0.18 : 0.08);
    applyHit(player, t, s, 1);
  }
  function strikeKey() { const i = skills.findIndex((x) => x.weapon); if (i >= 0) cast(i); else emit('toast', 'Nothing in your hand. The smith in the City forges arms.'); }
  refreshSkills();
  function setTarget(t) { locked = t; emit('target', t ? targetInfo(t) : null); if (t && t.kind === 'monster' && !t.engaged && !t.dead && !t.practice) engage(t); }
  function cycleTarget() {
    const list = entities.filter((e) => (e.kind === 'monster' || e.kind === 'foe') && !e.dead && e.model.visible && e.pos.distanceTo(player.pos) < 140)
      .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
    if (!list.length) { setTarget(null); return; }
    const i = list.indexOf(locked); setTarget(list[(i + 1) % list.length]);
  }
  function targetInfo(t) { return { name: t.name, level: t.level, type: t.type, hp: Math.max(0, Math.round(t.hp)), maxHp: t.maxHp, dist: Math.round(t.pos.distanceTo(player.pos)), status: Object.keys(t.status).filter((k) => t.status[k] > 0), charging: !!t.windup && t.windup.heavy, engaged: !!t.engaged, fam: t.fam, mass: t.mass }; }
  async function engage(t) {
    if (enc || t.engaging || t.dead) return;
    t.engaging = true;
    const r = await emit('engage', t.spawn ? { kind: 'hunt', spawn: t.spawn.id } : t.engageArgs);
    t.engaging = false;
    if (!r || !r.foe) { t.cool = 6; return; }
    enc = { id: r.enc, t0: performance.now(), casts: [], taken: 0, foe: t, pet: !!pet };
    t.engaged = true; Object.assign(t, statsFor(r.foe)); t.src = r.foe;
    combatT = 0; emit('combat', { on: true, foe: targetInfo(t) });
  }
  function statsFor(src) { const st = src.st || SYS().stats(src); return { maxHp: st.hp, hp: st.hp, mp: st.mp, maxMp: st.mp, agi: st.agi }; }
  function skillById(id) { return skills.find((s) => s.id === id) || SYS().skills(me).find((s) => s.id === id); }
  function cast(slot, auto, improv) {
    if (player.dead || paused) return;
    const s = improv || skills[slot]; if (!s) return;
    if (!improv) { selSlot = slot; emit('slot', slot); }
    const now = performance.now(); if (now < gcdUntil || castState) return;
    if (player.status.stun > 0 || player.status.freeze > 0) { emit('toast', player.status.freeze > 0 ? 'Frozen.' : 'Stunned.'); return; }
    const owner = SYS().isOwner(me);
    if (!s.self && !locked) cycleTarget();
    const tgt = s.self ? player : locked;
    if (!tgt) { emit('toast', 'No target. Press Tab, or tap one.'); return; }
    if (s.weapon) { if (tgt.pos.distanceTo(player.pos) - (tgt.r || 0.5) > s.reach) { if (!auto) emit('toast', 'Too far for a blow: it reaches ' + s.reach.toFixed(1) + ' m.'); return; } }
    else if (!s.self && tgt.pos.distanceTo(player.pos) > PHYS().reach(me) * (s.charge ? 1 : 1)) { emit('toast', 'Beyond your soul’s reach (' + Math.round(PHYS().reach(me)) + ' m).'); return; }
    const cost = s.soul ? 0 : (s.mp || 0);
    if (!owner && player.mp < cost) { emit('toast', 'Not enough mana.'); return; }
    if (!owner && s.soul && player.hp <= player.maxHp * (s.soul + 0.02)) { emit('toast', 'Your life is too thin to pay for that.'); return; }
    if (!auto) lastManual = now;
    if (s.weapon) player.yaw = Math.atan2(tgt.pos.x - player.pos.x, tgt.pos.z - player.pos.z); // square up to what you strike
    const castMs = SYS().RT.castMs(s);
    castState = { s, tgt, until: now + castMs, start: now, slot };
    player.st.charge = !!s.charge;
    gcdUntil = now + castMs + SYS().RT.gcdMs(meSys().agi);
    if (!owner) player.mp -= cost;
    if (s.soul && !owner) player.hp -= player.maxHp * s.soul;
    emit('cast', { slot, ms: castMs, gcd: SYS().RT.gcdMs(meSys().agi) });
    if (tgt !== player && tgt.kind === 'monster' && !tgt.engaged) engage(tgt);
  }
  function release(cs) {
    if (cs.s.weapon) return blow(cs);
    const s = cs.s, col = SCHOOL_COL[s.school] || '#ffd98a';
    player.st.charge = false; player.st.cast = 0.35; player.st.castCol = col;
    if (enc && (cs.tgt === enc.foe || cs.tgt === player)) enc.casts.push(s.improv ? { t: Math.round(performance.now() - enc.t0), r: s.recipe } : { t: Math.round(performance.now() - enc.t0), s: s.id });
    if (s.improv) emit('did', 'improv');
    if (practice && cs.tgt && cs.tgt.practice) { practice.shots++; practice.skill = s.id; emit('practice', practice); }
    if (s.self || cs.tgt === player) { applyHit(player, player, s, 1); burst(player.pos.clone().setY(player.pos.y + 1), col, 30, 3); return; }
    const from = player.pos.clone().add(new THREE.Vector3(Math.sin(player.yaw) * 0.6, player.H * 0.75, Math.cos(player.yaw) * 0.6));
    const speed = s.school === 'Electromagnetic' ? 0 : s.school === 'Antimatter' ? 0 : (s.recipe && s.recipe.speed ? Math.min(s.recipe.speed, 400) : s.phys ? 38 : 26);
    const heavy = s.phys && s.recipe && s.recipe.mass > 0.5;
    if (!speed) { beam(from, cs.tgt.pos.clone().setY(cs.tgt.pos.y + 1), col, s.school === 'Antimatter'); applyHit(player, cs.tgt, s, falloff(s, cs.tgt)); return; }
    const p = { pos: from, vel: new THREE.Vector3(), s, tgt: cs.tgt, col, life: 4, gravity: heavy, from: player, mesh: new THREE.Mesh(new THREE.SphereGeometry(heavy ? 0.22 : 0.28, 10, 8), M.glow(col, heavy ? 0.6 : 3, { fog: false })) };
    const aim = cs.tgt.pos.clone().setY(cs.tgt.pos.y + (cs.tgt.H || 1) * 0.6);
    p.vel.copy(heavy ? ballistic(from, aim, speed) : aim.sub(from).normalize().multiplyScalar(speed));
    if (heavy) p.mesh.material = M.mat('#6a6474');
    p.mesh.position.copy(from); scene.add(p.mesh);
    const light = HQ ? new THREE.PointLight(col, 6, 9) : null; if (light) p.mesh.add(light);
    projectiles.push(p);
  }
  function ballistic(from, to, v) {
    const d = to.clone().sub(from), dx = Math.hypot(d.x, d.z), dy = d.y, v2 = v * v, disc = v2 * v2 - g * (g * dx * dx + 2 * dy * v2);
    const ang = disc >= 0 ? Math.atan((v2 - Math.sqrt(disc)) / (g * dx)) : Math.PI / 4; // out of range: it falls short
    const hz = new THREE.Vector3(d.x, 0, d.z).normalize();
    return hz.multiplyScalar(Math.cos(ang) * v).setY(Math.sin(ang) * v);
  }
  function falloff(s, tgt) {
    if (!s.recipe || !PHYS()) return 1;
    const eff = (dd) => s.recipe.shape === 'touch' ? 1 : s.recipe.shape === 'wave' ? 0.6 / (1 + Math.pow(dd / 5, 2)) : 0.9 * Math.exp(-dd / 40);
    const d = tgt.pos.distanceTo(player.pos); return clamp(eff(d) / eff(s.recipe.distance || 3), 0.25, 1);
  }
  function applyHit(atk, def, s, k) {
    if (def.dead) return;
    if (def.practice) { if (practice && atk === player) { practice.hits++; emit('practice', practice); } emit('float', { text: 'hit', pos: def.pos.clone().setY(def.pos.y + 2), col: '#ffd98a' }); return; }
    const atkSrc = atk === player ? me : atk.src, defSrc = def === player ? me : def.src;
    if (!atkSrc || !defSrc) return;
    if (def === player && player.iframes > 0) { emit('float', { text: 'dodged', pos: player.pos.clone(), col: '#bfe3ff' }); return; }
    if (s.self) {
      if (s.heal) { const h = SYS().expectedHit(atkSrc, s, atkSrc); atk.hp = Math.min(atk.maxHp, atk.hp + h); emit('float', { text: '+' + h, pos: atk.pos.clone(), col: '#6bffb8' }); }
      (s.fx || []).forEach((f) => { if (f === 'shield') atk.shield = atk.maxHp * 0.2; else atk.status[f] = f === 'haste' ? 5 : 5; });
      return;
    }
    if (atk.status.blind > 0 && Math.random() < 0.4) { emit('float', { text: 'miss', pos: def.pos.clone(), col: '#999' }); return; }
    let dmg = SYS().expectedHit(atkSrc, s, defSrc, { terrain: terrainHere(def.pos) }) * k * (atk.status.weaken > 0 ? 0.75 : 1);
    if (def === player && atk !== player && window.ELY_ITEMS) { const gd = window.ELY_ITEMS.guardOf(me); if (gd > 0 && Math.abs(((Math.atan2(atk.pos.x - player.pos.x, atk.pos.z - player.pos.z) - player.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.2) { dmg *= 1 - gd; emit('float', { text: 'blocked', pos: player.pos.clone().setY(player.pos.y + 2.2), col: '#e9d3a8' }); } } // a shield takes part of a blow from the front
    if (def.shield > 0) { const ab = Math.min(def.shield, dmg); def.shield -= ab; dmg -= ab; }
    dmg = Math.round(dmg); if (!(dmg >= 0)) return;
    def.hp -= dmg; def.hurt = 0.25;
    if (def === player && enc) enc.taken += dmg;
    if (def === player) emit('hurt', dmg);
    emit('float', { text: String(dmg), pos: def.pos.clone().setY(def.pos.y + (def.H || 1.6)), col: def === player ? '#ff6b6b' : '#fff2c8' });
    for (const f of (s.fx || [])) {
      if (Math.random() > 0.65) continue;
      if ((f === 'stun' || f === 'freeze' || f === 'shock') && def.windup && def.windup.heavy) { def.windup = null; emit('float', { text: 'interrupted', pos: def.pos.clone().setY(def.pos.y + 2.4), col: '#ffd98a' }); emit('did', 'interrupt'); }
      def.status[f] = f === 'stun' || f === 'freeze' ? 1.6 : 3;
      if (f === 'drain') { const dr = Math.min(def.mp || 0, (def.maxMp || 0) * 0.15); def.mp -= dr; atk.mp = Math.min(atk.maxMp, atk.mp + dr); }
    }
    if (def !== player && def.hp <= 0) kill(def);
    if (def === player && player.hp <= 0) die();
  }
  function terrainHere(p) { return DATA().zoneTerrain[G.zoneAt(p.x, p.z)] || 'city'; }
  function beam(a, b, col, implode) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]), l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1, fog: false }));
    scene.add(l); fx.push({ obj: l, life: 0.25, fade: true });
    burst(b, col, implode ? 60 : 30, implode ? -6 : 5);
  }
  const fx = [];
  function burst(p, col, n, sp) {
    const geo = new THREE.BufferGeometry(), arr = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(Math.abs(sp) * (0.4 + Math.random())); if (sp < 0) { arr[i * 3] += -v.x * 0.5; arr[i * 3 + 1] += -v.y * 0.5; arr[i * 3 + 2] += -v.z * 0.5; } vel.push(v); }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, map: dotTex(), size: 0.5, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    scene.add(pts); fx.push({ obj: pts, life: 0.7, vel, fade: true, implode: sp < 0 });
  }
  function kill(t) {
    t.dead = true; t.hp = 0; t.deadT = 0; burst(t.pos.clone().setY(t.pos.y + 1), '#ffd98a', 80, 6);
    if (locked === t) setTarget(null);
    if (enc && enc.foe === t) finish('win');
  }
  function die() {
    if (player.dead) return; player.dead = true; player.st.dead = true; player.hp = 0;
    if (enc) finish('lose');
    emit('died', {});
  }
  function tame() {
    if (!enc || !locked || locked !== enc.foe || locked.type === 'boss' || locked.kind !== 'monster') return;
    if (locked.hp / locked.maxHp > 0.25) { emit('toast', 'Wear it down below a quarter of its health first.'); return; }
    finish('tamed');
  }
  async function finish(result) {
    const e = enc; if (!e) return; enc = null;
    const log = { enc: e.id, result, casts: e.casts, taken: Math.round(e.taken), dur: Math.round(performance.now() - e.t0), pet: e.pet };
    if (e.foe) { e.foe.engaged = false; if (result !== 'win') { e.foe.cool = 8; if (result === 'tamed') { e.foe.dead = true; e.foe.hidden = true; e.foe.model.visible = false; } } }
    emit('combat', { on: false });
    const r = await emit('resolve', log);
    if (result === 'tamed' && r && r.tamedFailed && e.foe) { e.foe.dead = true; }
    if (r && r.me) { Object.assign(me, r.me); refreshSkills(); refreshPet(); }
  }
  function respawn(at) {
    const p = at || nearestWell(); player.pos.set(p.x, G.height(p.x, p.z) + 1, p.z + 3); player.vel.set(0, 0, 0);
    player.dead = false; player.st.dead = false; player.hp = Math.max(1, Math.round(player.maxHp * 0.3)); player.mp = player.maxMp * 0.5; locked = null; emit('target', null);
  }
  function nearestWell() {
    const known = (me.kit && me.kit.wells) || [];
    const wells = [G.place('well')].concat(G.WORLD_PLACES.filter((p) => p.kind === 'well' && known.includes(p.id)));
    return wells.sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
  }

  /* ───── monsters: spawned from the server's scouting list; each one engaged becomes a checked encounter ───── */
  const monsters = new Map();
  function addMonster(sp) {
    if (monsters.has(sp.id)) return;
    const zone = DATA().region.zones.find((z) => (z.monsters || []).some((m) => m.name === sp.n));
    const md = zone && zone.monsters.find((m) => m.name === sp.n); if (!md) return;
    const fam = DATA().families[sp.n] || 'beasts';
    const src = SYS().monster(md, sp.L, sp.t, 0);
    const e = makeEntity({ id: sp.id, kind: 'monster', name: sp.n, level: sp.L, type: sp.t, fam, spawn: sp, src, model: M.beast(sp.n, fam, md.c, sp.t), r: (fam === 'ents' ? 1.1 : fam === 'wolves' ? 0.8 : 0.6) * (sp.t === 'boss' ? 2.2 : sp.t === 'micro' ? 0.5 : 1), H: (fam === 'ents' ? 4.5 : 1.6) * (sp.t === 'boss' ? 2.3 : sp.t === 'micro' ? 0.5 : 1) });
    Object.assign(e, statsFor(src));
    e.mass = { wolves: 240, raptors: 180, ents: 2500, vines: 400, serpents: 150, wyverns: 900, swarms: 2 }[fam] * Math.pow(sp.t === 'boss' ? 2.3 : sp.t === 'micro' ? 0.5 : 1, 3);
    e.pos.set(sp.x, G.height(sp.x, sp.z), sp.z); e.home = { x: sp.x, z: sp.z }; e.wander = { x: sp.x, z: sp.z, t: 0 };
    e.model.userData.ent = e; e.model.traverse((m) => { m.userData.ent = e; });
    monsters.set(sp.id, e);
  }
  function clearMonsters(keep) { for (const [id, e] of monsters) { if (keep && keep(e)) continue; freeModel(e.model); entities.splice(entities.indexOf(e), 1); monsters.delete(id); } }
  function freeModel(o) { if (!o) return; scene.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
  /* foes that are not wild beasts: sparring monks, duel opponents, storm beasts */
  function spawnFoe(src, kind, args) {
    const isBeast = !!src.monster;
    const model = isBeast ? M.beast(src.alias, src.fam || 'wolves', src.col, src.monster) : M.humanoid((src.kit && src.kit.look) || null, src.species || 'Human');
    const e = makeEntity({ id: 'foe:' + kind, kind: 'foe', name: src.alias, level: src.level, type: src.monster || 'player', fam: isBeast ? (src.fam || 'wolves') : 'humanoid', src, model, H: isBeast ? 1.6 : 1.8, r: 0.5 });
    Object.assign(e, statsFor(src)); e.engageArgs = args; e.mass = isBeast ? 400 : G.bodyOf(src.species).mass;
    const a = player.yaw; e.pos.set(player.pos.x + Math.sin(a) * 10, 0, player.pos.z + Math.cos(a) * 10); e.pos.y = G.height(e.pos.x, e.pos.z);
    e.home = { x: e.pos.x, z: e.pos.z }; e.wander = { x: e.pos.x, z: e.pos.z, t: 99 }; model.userData.ent = e; model.traverse((m) => { m.userData.ent = e; });
    return e;
  }
  function ai(e, dt) {
    if (e.dead) { e.deadT += dt; e.model.position.y -= dt * 0.6; e.model.rotation.z = Math.min(1.4, e.deadT * 2); if (e.deadT > 3) { e.hidden = true; e.model.visible = false; } return; }
    for (const k in e.status) if (e.status[k] > 0) { e.status[k] -= dt; if (k === 'burn') e.hp -= e.maxHp * 0.04 * dt; if (k === 'poison') e.hp -= e.maxHp * 0.03 * dt; }
    if (e.hp <= 0 && !e.dead) { kill(e); return; }
    if (e.cool > 0) e.cool -= dt;
    const toP = new THREE.Vector3(player.pos.x - e.pos.x, 0, player.pos.z - e.pos.z), d = toP.length();
    const engaged = enc && enc.foe === e, fam = e.fam, sp = (FAM_SPEED[fam] ?? 5) * (e.status.slow > 0 || e.status.shock > 0 ? 0.6 : 1), range = fam === 'humanoid' ? Math.min(14, PHYS().reach(e.src) * 0.85) : (FAM_RANGE[fam] || 3);
    let want = new THREE.Vector3();
    if (!engaged && !player.dead && e.kind === 'monster' && !e.cool && d < (AGGRO[e.type] || 18) && !enc) engage(e);
    if (engaged && !player.dead) {
      const stunned = e.status.stun > 0 || e.status.freeze > 0;
      if (e.windup) {
        e.windup.t -= dt; e.st.windup = 1;
        if (e.windup.t <= 0) { const w = e.windup; e.windup = null; e.st.windup = 0; e.st.cast = 0.3; strike(e, w); }
      } else if (!stunned) {
        e.st.windup = 0;
        const kite = fam === 'humanoid' || fam === 'serpents' || fam === 'wyverns';
        if (d > range * (kite ? 0.85 : 0.9)) want.copy(toP).normalize();
        else if (kite && d < range * 0.45) want.copy(toP).normalize().multiplyScalar(-1);
        e.atk = (e.atk || 0) - dt;
        if (d < range && e.atk <= 0) {
          const moves = e.src.monster ? e.src.skills : SYS().skills(e.src).filter((x) => !x.self && !x.sovereign || x.sovereign);
          const heavy = moves.length > 1 && Math.random() < (e.type === 'boss' ? 0.4 : 0.25);
          const s = heavy ? moves[1] : moves[0];
          e.windup = { s, t: heavy ? 1.35 : 0.75, heavy: heavy && !!s.charge || heavy && e.type === 'boss' };
          e.atk = SYS().RT.foeGcdMs(e.agi || 13) / 1000 * (heavy ? 1.4 : 1);
          emit('telegraph', { heavy: e.windup.heavy, name: s.name });
        }
      }
      if (fam === 'vines') want.set(0, 0, 0);
      if (d > 70) { finish('flee'); }
    } else if (!e.engaged) {
      // wander near home
      e.wander.t -= dt;
      if (e.wander.t <= 0) { e.wander.t = 3 + Math.random() * 6; const a = Math.random() * 6.28, r = Math.random() * 14; e.wander.x = e.home.x + Math.cos(a) * r; e.wander.z = e.home.z + Math.sin(a) * r; }
      const w = new THREE.Vector3(e.wander.x - e.pos.x, 0, e.wander.z - e.pos.z); if (w.length() > 1) want.copy(w.normalize().multiplyScalar(0.35));
      if (fam === 'vines') want.set(0, 0, 0);
    }
    if (want.lengthSq() > 0.001) e.yaw = Math.atan2(want.x, want.z); else if (engaged) e.yaw = Math.atan2(toP.x, toP.z);
    const fly = e.model.userData.flying;
    stepBody(e, want, sp, dt, { fly, hover: fly ? 5 + Math.sin(performance.now() / 700) : 0 });
    e.st.speed = Math.hypot(e.vel.x, e.vel.z);
  }
  function strike(e, w) {
    const d = e.pos.distanceTo(player.pos), range = (e.fam === 'humanoid' ? PHYS().reach(e.src) : (FAM_RANGE[e.fam] || 3)) * 1.15;
    const ranged = e.fam === 'humanoid' || e.fam === 'serpents' || e.fam === 'wyverns' || e.fam === 'vines';
    if (ranged) {
      const col = SCHOOL_COL[w.s.school] || '#ff6b6b', from = e.pos.clone().setY(e.pos.y + (e.H || 1.5) * 0.7);
      const p = { pos: from, vel: player.pos.clone().setY(player.pos.y + 1).sub(from).normalize().multiplyScalar(22), s: w.s, tgt: player, col, life: 3, from: e, mesh: new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), M.glow(col, 3, { fog: false })) };
      p.mesh.position.copy(from); scene.add(p.mesh); projectiles.push(p); return;
    }
    const ang = Math.abs(((Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z) - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < range && ang < 1.3) applyHit(e, player, w.s, w.heavy ? 1.3 : 1);
    else emit('float', { text: 'evaded', pos: player.pos.clone().setY(player.pos.y + 2), col: '#bfe3ff' });
    if (w.heavy) shake = 0.4;
  }

  /* ───── companions ───── */
  let pet = null;
  function refreshPet() {
    if (pet) { scene.remove(pet.model); entities.splice(entities.indexOf(pet), 1); pet = null; }
    const k = me.kit || {}; if (!k.petOn || !(k.tamed || []).length) return;
    const name = k.tamed[Math.min(k.pet || 0, k.tamed.length - 1)], fam = DATA().families[name] || 'wolves';
    const src = SYS().petOf(me, name); if (!src) return;
    pet = makeEntity({ id: 'pet', kind: 'pet', name, model: M.beast(name, fam, '#8a8a8a', 'micro'), r: 0.3, src });
    pet.model.scale.setScalar(0.6); pet.pos.copy(player.pos).add(new THREE.Vector3(1.5, 0, 1.5)); pet.atk = 2;
  }
  refreshPet();

  /* ───── interaction, discovery ───── */
  const known = new Set([].concat((me.kit && me.kit.found) || []));
  let promptFor = null;
  function interactables() {
    const out = [];
    for (const n of npcs) out.push({ kind: 'npc', ent: n, x: n.pos.x, z: n.pos.z, r: 3.2, label: 'Talk to ' + n.name, act: () => emit('talk', n.talk) });
    for (const s of stones) out.push({ kind: 'stone', x: s.x, z: s.z, r: 2.2 + s.obj.userData.r, label: 'Lift the ' + fmtKg(s.kg) + ' stone', act: () => emit('lift', s) });
    out.push({ kind: 'training', x: G.place('training').x, z: G.place('training').z + 6, r: 9, label: 'Practise on the dummies', act: () => emit('practice-start', null) });
    for (const p of G.CITY_PLACES) if (p.door) out.push({ kind: 'door', place: p, x: p.door[0], z: p.door[1], r: 3.5, label: 'Enter ' + p.name, act: () => emit('enter', p) });
    for (const p of G.WORLD_PLACES) {
      if (p.kind === 'guild') out.push({ kind: 'door', place: p, x: p.door[0], z: p.door[1], r: 3.5, label: 'Enter the ' + p.name, act: () => emit('enter', p) });
      else if (p.kind === 'tablet') out.push({ kind: 'tablet', place: p, x: p.x, z: p.z, r: 3.5, label: 'Read ' + p.name.toLowerCase(), act: () => emit('discover', p) });
      else if (p.kind === 'shrine') out.push({ kind: 'shrine', place: p, x: p.x, z: p.z, r: 4, label: 'Kneel at the ' + p.name, act: () => emit('discover', p) });
      else if (p.kind === 'cache') out.push({ kind: 'cache', place: p, x: p.x, z: p.z, r: 2.8, label: 'Gather', act: () => emit('discover', p) });
      else if (p.kind === 'well') out.push({ kind: 'well', place: p, x: p.x, z: p.z, r: 4, label: 'Drink from the ' + p.name, act: () => emit('discover', p) });
    }
    out.push({ kind: 'pagoda', x: G.PEAK.x, z: G.PEAK.z + 15, r: 6, label: 'Speak to Azarius', act: () => emit('talk', 'azarius') });
    return out;
  }
  const INTER = interactables();
  function fmtKg(kg) { return kg >= 1000 ? (kg / 1000) + ' t' : kg + ' kg'; }
  function interact() { if (promptFor && promptFor.act) promptFor.act(); }

  /* ───── remote players (live presence) ───── */
  function setRemote(p) {
    if (p.id === me.id) return;
    let r = remotes.get(p.id);
    if (!r) { r = makeEntity({ id: p.id, kind: 'remote', name: p.alias, model: M.humanoid(p.look, p.species, { god: SYS().isOwner(p) }), target: new THREE.Vector3() }); r.model.traverse((m) => { m.userData.ent = r; }); r.model.userData.ent = r; remotes.set(p.id, r); r.pos.set(p.x, p.y, p.z); }
    r.target.set(p.x, p.y, p.z); r.yawT = p.yaw; r.level = p.level; r.species = p.species; r.anim = p.anim; r.seen = performance.now();
  }
  function dropRemote(id) { const r = remotes.get(id); if (!r) return; freeModel(r.model); entities.splice(entities.indexOf(r), 1); remotes.delete(id); }

  /* ───────────── camera ───────────── */
  let shake = 0;
  const camPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  function updateCamera(dt) {
    if (opt.mode === 'flyover' && !enabled) {
      const t = performance.now() / 1000 * 0.025, R = 170;
      camPos.set(G.CITY.x + Math.cos(t) * R, G.CITY.top + 55 + Math.sin(t * 2) * 8, G.CITY.z + Math.sin(t) * R);
      camera.position.lerp(camPos, 0.05); camera.lookAt(G.CITY.x, G.CITY.top + 20, G.CITY.z - 30); return;
    }
    if (keys.ArrowLeft) yawCam += dt * 2.2 * sens; if (keys.ArrowRight) yawCam -= dt * 2.2 * sens;
    if (CTL.ad === 'turn' && !phone && enabled && !paused) { const tr = ((keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)) * dt * 2.4; if (tr) { yawCam += tr; player.yaw += tr; lastLook = 0; } }
    // walking forward, the camera drifts back behind you unless you have just looked around yourself
    if (player.st.speed > 1 && performance.now() - lastLook > (CTL.cam === 'follow' ? 350 : 1200) && CTL.cam !== 'mouse' && !lookDrag && !(locked && enc) && !keys.KeyS && !(joy.y < -0.2)) {
      const behind = player.yaw + Math.PI; yawCam = lerpAngle(yawCam, behind, 1 - Math.pow(0.35, dt));
    }
    const head = player.pos.clone().setY(player.pos.y + player.H * 0.86);
    const off = new THREE.Vector3(Math.sin(yawCam) * Math.cos(pitch), Math.sin(pitch), Math.cos(yawCam) * Math.cos(pitch)).multiplyScalar(dist);
    camPos.copy(head).add(off);
    const side = new THREE.Vector3(Math.cos(yawCam), 0, -Math.sin(yawCam)).multiplyScalar(phone ? 0 : 0.55); camPos.add(side);
    // walls come between you and the camera: pull it in front of them
    { const steps = Math.ceil(dist / 0.4); let hit = 1;
      for (let i = 2; i <= steps; i++) { const f = i / steps, x = head.x + (camPos.x - head.x) * f, y = head.y + (camPos.y - head.y) * f, z = head.z + (camPos.z - head.z) * f; if (solidAt(x, y, z)) { hit = Math.max(0.12, (i - 1.5) / steps); break; } }
      if (hit < 1) { camPos.lerpVectors(head, camPos, hit); camera.position.lerp(camPos, 0.6); } }
    const gy = G.height(camPos.x, camPos.z) + 0.6; if (camPos.y < gy) camPos.y = gy;
    camera.position.lerp(camPos, 1 - Math.pow(0.0001, dt));
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt); }
    lookAt.copy(head).add(side);
    if (locked && !locked.dead && enc) lookAt.lerp(locked.pos.clone().setY(locked.pos.y + 1), 0.25);
    camera.lookAt(lookAt);
  }

  /* ───────────── the loop ───────────── */
  const perf = { tick: 0, render: 0, frame: 0 };
  let cullT = 0, viewFar = 1e9;
  function cull() {
    const dd = clamp(2.25 / scene.fog.density, 300, 1400);
    if (Math.abs(dd - viewFar) > viewFar * 0.04) { viewFar = dd; camera.far = dd + 60; camera.updateProjectionMatrix(); sky.scale.setScalar(dd * 0.92 / 3000); }
    const cx = camera.position.x, cz = camera.position.z;
    for (const v of vegChunks) v.mesh.visible = Math.hypot(v.c.x - cx, v.c.z - cz) - v.r < Math.min(v.far, dd);
    for (const e of entities) if (e.model && e !== player) { e.far = Math.hypot(e.pos.x - cx, e.pos.z - cz) > Math.min(160, dd); e.model.visible = !e.far && !e.hidden; }
  }
  let last = performance.now(), raf = 0, hudT = 0, zone = null, presenceT = 0, regenT = 0, fps = 60, alive = true;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
    skyMat.uniforms.uT.value = now / 1000;
    const t0 = performance.now();
    if (enabled && !paused) tick(dt, now);
    const t1 = performance.now(); perf.tick = perf.tick * 0.95 + (t1 - t0) * 0.05;
    updateCamera(dt);
    sky.position.copy(camera.position);
    cullT -= dt; if (cullT <= 0) { cullT = 0.2; cull(); }
    sun.position.copy(player.pos).add(SUN_DIR.clone().multiplyScalar(220)); sun.target.position.copy(player.pos);
    // motes drift upwards around the camera
    const mp = mg.attributes.position;
    for (let i = 0; i < MOTES; i++) { let y = mp.getY(i) + dt * (0.4 + mseed[i]); if (y > 40) y = 0; mp.setY(i, y); }
    mp.needsUpdate = true; motes.position.set(Math.round(camera.position.x / 10) * 10, G.height(camera.position.x, camera.position.z) - 5, Math.round(camera.position.z / 10) * 10);
    drag.rotation.y = Math.sin(now / 9000) * 0.12; drag.userData.head.rotation.z = Math.sin(now / 1300) * 0.05;
    for (const id in placeObjs) { const o = placeObjs[id]; if (o.userData.orb) o.userData.orb.position.y = 2.6 + Math.sin(now / 600 + o.position.x) * 0.25; }
    const t2 = performance.now(); renderer.info.reset();
    if (composer && usingBloom) composer.render(); else renderer.render(scene, camera);
    perf.render = perf.render * 0.95 + (performance.now() - t2) * 0.05; perf.frame = perf.frame * 0.95 + (performance.now() - t0) * 0.05;
    adapt(dt);
  }
  // levels from best to cheapest; a level that has failed twice is not tried again
  const PR0 = Math.min(devicePixelRatio, HQ ? 1.75 : 1);
  const LEVELS = [{ pr: PR0, bloom: true, sh: true }, { pr: Math.max(1, PR0 - 0.5), bloom: true, sh: true }, { pr: 1, bloom: false, sh: true }, { pr: 1, bloom: false, sh: false }, { pr: 0.8, bloom: false, sh: false }, { pr: 0.65, bloom: false, sh: false }];
  const fails = LEVELS.map(() => 0); let lvl = 0, aT = 0, aN = 0, aSum = 0, good = 0, settle = 2;
  function setLevel(i) {
    lvl = i; const L = LEVELS[i];
    renderer.setPixelRatio(L.pr); usingBloom = !!(composer && L.bloom);
    if (renderer.shadowMap.enabled !== (HQ && L.sh)) { renderer.shadowMap.enabled = HQ && L.sh; scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; }); }
    resize(); settle = 2;
  }
  function adapt(dt) {
    if (opt.adaptive === false || document.hidden) return;
    aT += dt; aN++; aSum += dt; if (aT < 1.5) return;
    const avg = aSum / aN; aT = 0; aN = 0; aSum = 0;
    if (settle > 0) { settle--; return; }
    if (avg > 1 / 48 && lvl < LEVELS.length - 1) { fails[lvl]++; good = 0; setLevel(lvl + 1); }
    else if (avg < 1 / 57) { good++; if (good >= 4 && lvl > 0 && fails[lvl - 1] < 2) { good = 0; setLevel(lvl - 1); } }
    else good = 0;
  }
  function tick(dt, now) {
    const s = meSys();
    // the player
    if (player.dead) { player.vel.multiplyScalar(0.9); }
    let want = player.dead || castState && castState.s.charge || player.status.stun > 0 || player.status.freeze > 0 ? new THREE.Vector3() : moveDir();
    const shift = keys.ShiftLeft || keys.ShiftRight, wantRun = CTL.run === 'always' ? !shift : CTL.run === 'toggle' ? runToggle : shift;
    if (player.stamina <= 1 && CTL.run === 'toggle') runToggle = false;
    const sprint = (wantRun || joy.sprint) && want.lengthSq() > 0.1 && player.stamina > 1;
    let speed = (4.2 + s.agi * 0.02) * (sprint ? 1.65 : 1) * (player.status.haste > 0 ? 1.3 : 1) * (player.status.slow > 0 || player.status.shock > 0 ? 0.6 : 1) * (player.swim ? 0.45 : 1) * (SYS().isOwner(me) ? 2.2 : 1);
    if (player.rollT > 0) { player.rollT -= dt; want = player.rollDir.clone(); speed = 10; player.st.roll = 1 - player.rollT / 0.5; } else player.st.roll = 0;
    if (player.iframes > 0) player.iframes -= dt;
    player.stamina = clamp(player.stamina + (sprint ? -18 : 22) * dt, 0, 100);
    if (want.lengthSq() > 0.01 && player.rollT <= 0) player.yaw = lerpAngle(player.yaw, Math.atan2(want.x, want.z), 1 - Math.pow(0.001, dt));
    else if (locked && enc) player.yaw = lerpAngle(player.yaw, Math.atan2(locked.pos.x - player.pos.x, locked.pos.z - player.pos.z), 1 - Math.pow(0.01, dt));
    const impact = stepBody(player, want, speed, dt);
    if (impact > G.SAFE_IMPACT && !player.dead) {
      const dmg = Math.round(G.impactDamage(player.mass, impact)); player.hp -= dmg; shake = Math.min(0.8, impact / 40);
      emit('float', { text: '−' + dmg + ' fall', pos: player.pos.clone().setY(player.pos.y + 2), col: '#ff6b6b' });
      emit('impact', { v: impact, dmg, J: Math.round(0.5 * player.mass * impact * impact) });
      if (player.hp <= 0) die();
    }
    player.st.speed = Math.hypot(player.vel.x, player.vel.z); player.st.air = !player.onGround && !player.swim;
    if (player.st.cast > 0) player.st.cast -= dt;
    for (const k in player.status) if (player.status[k] > 0) { player.status[k] -= dt; if (k === 'regen') player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.06 * dt); if (k === 'burn') player.hp -= player.maxHp * 0.04 * dt; if (k === 'poison') player.hp -= player.maxHp * 0.03 * dt; }
    if (player.hp <= 0 && !player.dead) die();
    // regeneration (faster out of a fight)
    player.mp = Math.min(player.maxMp, player.mp + SYS().RT.mpRegen(player.maxMp) * dt);
    if (!enc && !player.dead) player.hp = Math.min(player.maxHp, player.hp + SYS().RT.hpRegen(player.maxHp) * dt);
    // casting
    if (castState && now >= castState.until) { const cs = castState; castState = null; release(cs); }
    player.st.swing = castState && castState.s.weapon ? clamp((now - castState.start) / (castState.until - castState.start), 0, 1) : null; if (player.st.follow > 0) player.st.follow -= dt;
    // habits take over when you stop acting, once a strategist has taught you
    if (enc && me.kit && me.kit.style && !castState && now >= gcdUntil && now - lastManual > 2500 && locked && !player.dead) autoHabit();
    if (enc) combatT += dt;
    // projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i]; p.life -= dt;
      if (p.gravity) p.vel.y -= g * dt;
      else if (p.tgt && !p.tgt.dead) { const want2 = p.tgt.pos.clone().setY(p.tgt.pos.y + (p.tgt.H || 1.6) * 0.6).sub(p.pos).normalize().multiplyScalar(p.vel.length()); p.vel.lerp(want2, Math.min(1, dt * 2.5)); }
      p.pos.addScaledVector(p.vel, dt); p.mesh.position.copy(p.pos);
      const tp = p.tgt && p.tgt.pos.clone().setY(p.tgt.pos.y + (p.tgt.H || 1.6) * 0.6);
      const hitT = tp && p.pos.distanceTo(tp) < 0.9 + (p.tgt.r || 0.5);
      const hitG = p.pos.y < G.height(p.pos.x, p.pos.z);
      if (hitT || hitG || p.life <= 0) {
        if (hitT) applyHit(p.from, p.tgt, p.s, p.from === player ? falloff(p.s, p.tgt) : 1);
        burst(p.pos.clone(), p.col, 26, 4); scene.remove(p.mesh); p.mesh.geometry.dispose(); projectiles.splice(i, 1);
        if (!hitT && p.from === player && hitG) emit('float', { text: 'fell short', pos: p.pos.clone(), col: '#aaa' });
      }
    }
    // training dummies count hits from your casts
    // monsters, foes, pets, NPCs
    for (const e of entities) {
      if (e === player) continue;
      if ((e.kind === 'monster' || e.kind === 'foe') && !e.practice) ai(e, dt);
      else if (e.kind === 'pet') petTick(e, dt);
      else if (e.kind === 'remote') { e.pos.lerp(e.target, 1 - Math.pow(0.02, dt)); e.yaw = lerpAngle(e.yaw, e.yawT || 0, 0.2); e.st.speed = e.anim === 'run' ? 5 : e.anim === 'walk' ? 2 : 0; if (now - e.seen > 15000) dropRemote(e.id); }
      else if (e.kind === 'npc') {
        const d = e.pos.distanceTo(player.pos); e.st.speed = 0;
        if (e.path && e.path.length) {
          // leading the way: walk to the next point, but wait for you if you fall behind
          const [tx, tz] = e.path[0], dx = tx - e.pos.x, dz = tz - e.pos.z, L = Math.hypot(dx, dz);
          if (L < 0.6) { e.path.shift(); if (!e.path.length) { emit('npc-arrived', e.id); } }
          else if (d < 13) { const v = Math.min(L, (d < 5 ? 3.4 : 2.4) * dt); e.pos.x += dx / L * v; e.pos.z += dz / L * v; e.pos.y = G.height(e.pos.x, e.pos.z); e.yaw = lerpAngle(e.yaw, Math.atan2(dx, dz), 0.15); e.st.speed = v / dt; }
          else e.yaw = lerpAngle(e.yaw, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), 0.08);
        } else if (d < 7) e.yaw = lerpAngle(e.yaw, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), 0.08);
      }
    }
    for (const e of entities) {
      if (!e.model || e.far) continue;
      e.model.position.copy(e.pos); if (!e.dead) e.model.rotation.y = e.yaw;
      if (e.hurt > 0) { e.hurt -= dt; e.st.hurt = e.hurt * 4; } else e.st.hurt = 0;
      M.animate(e.model, dt, e.st);
      if (e.model.userData.held) I3.pose(e.model, e.st);
    }
    // effects
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.life -= dt;
      if (f.vel) { const a = f.obj.geometry.attributes.position; for (let k = 0; k < f.vel.length; k++) { a.setXYZ(k, a.getX(k) + f.vel[k].x * dt * (f.implode ? -1 : 1), a.getY(k) + f.vel[k].y * dt * (f.implode ? -1 : 1), a.getZ(k) + f.vel[k].z * dt * (f.implode ? -1 : 1)); f.vel[k].y -= f.implode ? 0 : 3 * dt; } a.needsUpdate = true; }
      if (f.fade) f.obj.material.opacity = Math.max(0, f.life * 1.6);
      if (f.life <= 0) { scene.remove(f.obj); f.obj.geometry.dispose(); if (f.obj.isLine || f.obj.isPoints) f.obj.material.dispose(); fx.splice(i, 1); }
    }
    // what is near enough to use
    let best = null, bd = 1e9;
    for (const it of INTER) { if (!it.label) continue; const d = Math.hypot(it.x - player.pos.x, it.z - player.pos.z); if (d < it.r && d < bd) { bd = d; best = it; } }
    if (best !== promptFor) { promptFor = best; emit('prompt', best ? best.label : null); }
    // wells announce themselves as you pass
    for (const p of G.WORLD_PLACES) if (p.kind === 'well' && !known.has(p.id) && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 7) { known.add(p.id); emit('discover', p); }
    // the air changes with the land
    const zn0 = G.zoneAt(player.pos.x, player.pos.z), airC = AIR[zn0] || AIR.city;
    scene.fog.color.lerp(airC.c, Math.min(1, dt * 0.6)); scene.fog.density += ((HQ ? airC.d : airC.d * 1.35) - scene.fog.density) * Math.min(1, dt * 0.6);
    // zones
    const zn = G.zoneAt(player.pos.x, player.pos.z);
    if (zn !== zone) { zone = zn; emit('zone', zn); }
    objT -= dt; if (objT <= 0) { objT = 0.5; updateRoute(); }
    // the HUD, ten times a second
    hudT -= dt; if (hudT <= 0) { hudT = 0.1; emit('hud', hud()); }
    presenceT -= dt; if (presenceT <= 0) { presenceT = 0.25; emit('presence', { x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(2), anim: player.st.speed > 4 ? 'run' : player.st.speed > 0.5 ? 'walk' : 'idle' }); }
  }
  function petTick(p, dt) {
    const tgt = enc && locked && !locked.dead ? locked : null;
    const goal = tgt ? tgt.pos : player.pos.clone().add(new THREE.Vector3(Math.sin(player.yaw + 2.3) * 2, 0, Math.cos(player.yaw + 2.3) * 2));
    const w = new THREE.Vector3(goal.x - p.pos.x, 0, goal.z - p.pos.z), d = w.length();
    stepBody(p, d > (tgt ? 1.8 : 1.2) ? w.normalize() : new THREE.Vector3(), d > 10 ? 9 : 5, dt);
    if (d > 0.3) p.yaw = Math.atan2(w.x, w.z); p.st.speed = Math.hypot(p.vel.x, p.vel.z);
    p.atk -= dt;
    if (tgt && d < 2.4 && p.atk <= 0) { p.atk = 2; const s = { id: 'pet', name: p.name, p: p.src.p, mp: 0, school: p.src.school, phys: 1, fx: [] }; applyHit(player, tgt, s, 1); }
  }
  function autoHabit() {
    const hs = (me.kit && me.kit.habits) || [], f = { hp: player.hp, max: player.maxHp, mp: player.mp, maxMp: player.maxMp }, foe = locked;
    for (const h of hs) {
      if (h.on === false) continue;
      let ok = false;
      switch (h.c) { case 'always': ok = true; break; case 'first': ok = enc && enc.casts.length === 0; break; case 'selfHp<': ok = f.hp / f.max * 100 < h.v; break; case 'selfHp>': ok = f.hp / f.max * 100 > h.v; break;
        case 'foeHp<': ok = foe.hp / foe.maxHp * 100 < h.v; break; case 'selfMp<': ok = f.mp / Math.max(1, f.maxMp) * 100 < h.v; break; case 'foeCharging': ok = !!(foe.windup && foe.windup.heavy); break;
        case 'foeHas': ok = foe.status[h.v] > 0; break; case 'foeLacks': ok = !(foe.status[h.v] > 0); break; case 'selfHas': ok = player.status[h.v] > 0; break; case 'selfLacks': ok = !(player.status[h.v] > 0); break;
        case 'foeBoss': ok = foe.type === 'boss'; break; case 'foeFaster': ok = (foe.agi || 0) > meSys().agi; break; case 'terrain': ok = terrainHere(player.pos) === h.v; break; }
      if (!ok) continue;
      const aff = skills.map((s, i) => ({ s, i })).filter((x) => (x.s.soul ? player.hp > player.maxHp * (x.s.soul + 0.02) : player.mp >= (x.s.mp || 0)) && (!x.s.weapon || foe.pos.distanceTo(player.pos) - (foe.r || 0.5) <= x.s.reach));
      const off = aff.filter((x) => !x.s.self);
      let pick = null;
      switch (h.a) {
        case 'skill': pick = aff.find((x) => x.s.id === h.s || x.i === h.s); break;
        case 'strongest': pick = off.sort((a, b) => b.s.p - a.s.p)[0]; break;
        case 'cheapest': pick = off.sort((a, b) => (a.s.mp || 0) - (b.s.mp || 0))[0]; break;
        case 'random': pick = off[Math.floor(Math.random() * off.length)]; break;
        case 'interrupt': pick = off.find((x) => (x.s.fx || []).some((e) => e === 'stun' || e === 'shock' || e === 'freeze') && !x.s.charge); break;
        case 'heal': pick = player.hp < player.maxHp ? aff.filter((x) => x.s.heal).sort((a, b) => b.s.p - a.s.p)[0] : null; break;
        case 'guard': return; // standing still lets mana return
        case 'tame': if (foe.hp / foe.maxHp < 0.25 && foe.type !== 'boss') { tame(); return; } break;
      }
      if (pick) { cast(pick.i, true); return; }
    }
  }
  function hud() {
    const s = meSys(), v = Math.hypot(player.vel.x, player.vel.y, player.vel.z), m = player.mass;
    const school = SYS().schoolsOf(me)[0], B = PHYS() ? PHYS().budget(me, school) : 0, jPerMp = isFinite(B) ? B / (0.45 * Math.max(1, player.maxMp)) : Infinity;
    return {
      hp: player.hp, maxHp: player.maxHp, mp: player.mp, maxMp: player.maxMp, stamina: player.stamina, zone, dead: player.dead,
      x: player.pos.x, y: player.pos.y, z: player.pos.z, v, vy: player.vel.y, heading: ((-yawCam * 180 / Math.PI) % 360 + 540) % 360, mass: m,
      ke: 0.5 * m * v * v, pe: m * g * player.pos.y, manaJ: player.mp * jPerMp, budget: B, reach: PHYS() ? PHYS().reach(me) : 0, jump: jumpHeight(),
      gcd: Math.max(0, gcdUntil - performance.now()), casting: castState ? { name: castState.s.name, p: 1 - (castState.until - performance.now()) / SYS().RT.castMs(castState.s) } : null,
      target: locked ? targetInfo(locked) : null, combat: !!enc, objective: (() => { const o = objPos(); return o ? { label: objective.label || '', x: o.x, z: o.z, d: Math.hypot(o.x - player.pos.x, o.z - player.pos.z) } : null; })(), fps: Math.round(fps), status: Object.keys(player.status).filter((k) => player.status[k] > 0), shield: player.shield || 0
    };
  }
  const AIR = { city: { c: new THREE.Color('#2a2143'), d: 0.0022 }, edge: { c: new THREE.Color('#25283a'), d: 0.0032 }, hollows: { c: new THREE.Color('#2c2433'), d: 0.0042 }, jungle: { c: new THREE.Color('#14302c'), d: 0.0055 }, grove: { c: new THREE.Color('#1d2b24'), d: 0.0045 }, heart: { c: new THREE.Color('#123236'), d: 0.0036 } };
  const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; };
  // compile the shaders a first fight will need now, so the first spell does not stutter
  try {
    const warm = new THREE.Group(); warm.position.copy(camera.position).add(new THREE.Vector3(0, 0, -5).applyQuaternion(camera.quaternion));
    warm.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), M.glow('#ffffff', 3, { fog: false })), new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), M.glow('#fffffe', 0.6, { fog: false })), new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), M.glow('#fffffd', 4)));
    warm.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 1, fog: false })));
    const wp = new THREE.BufferGeometry(); wp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    warm.add(new THREE.Points(wp, new THREE.PointsMaterial({ color: '#fff', map: dotTex(), size: 0.5, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })));
    scene.add(warm); renderer.compile(scene, camera); scene.remove(warm);
  } catch (e) { console.warn(e); }
  raf = requestAnimationFrame(frame);

  /* ───── training dummies: your casts at them are counted ───── */
  let practice = null;
  function startPractice(skillIdx) {
    practice = { hits: 0, shots: 0 };
    const d = dummies.slice().sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
    const e = makeEntity({ id: 'dummy', kind: 'foe', name: 'Training dummy', level: 1, type: 'dummy', fam: 'vines', src: SYS().monster({ name: 'Dummy', moves: [['—', 0]], school: 'Kinetic' }, 1, 'normal', 0), model: new THREE.Group(), r: 0.6, H: 1.6 });
    e.pos.set(d.x, G.height(d.x, d.z), d.z); e.maxHp = e.hp = 1e6; e.practice = true; setTarget(e);
    return e;
  }

  return {
    renderer, scene, camera, player,
    get state() { return hud(); },
    setMode(m) { opt.mode = m; enabled = m !== 'flyover'; },
    pause(p) { paused = !!p; for (const k in keys) keys[k] = false; if (p && document.pointerLockElement) document.exitPointerLock(); },
    setObjective(o) { objective = o || null; objNode = undefined; updateRoute(); },
    npcGoTo(id, placeOrXZ) {
      const e = npcs.find((x) => x.id === id); if (!e) return;
      let to = placeOrXZ; if (typeof to === 'string') { const n = G.PLACE_NODE[to]; to = n ? G.NODES[n] : [G.place(to).x, G.place(to).z]; }
      const a = G.nearestNode(e.pos.x, e.pos.z), b = G.nearestNode(to[0], to[1]);
      e.path = (a === b ? [] : G.route(a, b).map((k) => G.NODES[k])).concat([[to[0] + 1.5, to[1] + 1.5]]);
    },
    npcAt(id) { const e = npcs.find((x) => x.id === id); return e ? { x: e.pos.x, z: e.pos.z, moving: !!(e.path && e.path.length) } : null; },
    get controls() { return Object.assign({}, CTL); },
    setControls(o) { Object.assign(CTL, o || {}); try { localStorage.setItem('ely.ctl', JSON.stringify(CTL)); } catch (e) {} if (CTL.cam !== 'mouse' && document.pointerLockElement) document.exitPointerLock(); if (CTL.move !== 'click') { moveTo = null; moveMark.visible = false; } },
    setJoystick(x, y, sprint) { joy.x = x; joy.y = y; joy.sprint = !!sprint; },
    jump, roll, interact, cast, cycleTarget, tame, strike: strikeKey, get hotbar() { return skills; },
    get _scene() { return scene; },
    stats() { const i = renderer.info; return { lvl, viewFar: Math.round(viewFar), fps: Math.round(fps), tickMs: +perf.tick.toFixed(2), renderMs: +perf.render.toFixed(2), frameMs: +perf.frame.toFixed(2), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs ? i.programs.length : 0, objs: (() => { let n = 0; scene.traverse(() => n++); return n; })() }; },
    castSpell(spell) { cast(-1, false, Object.assign({ id: 'imp', improv: true, lv: 1 }, spell)); },
    setSensitivity(v) { sens = v; localStorage.setItem('ely.sens', String(v)); },
    get target() { return locked; },
    setMe(m) { Object.assign(me, m); const s = meSys(); player.maxHp = s.hp; player.maxMp = s.mp; refreshSkills(); refreshPet(); },
    setSpawns(list) { clearMonsters((e) => e.engaged || list.some((s) => s.id === e.id)); list.forEach((s) => { if (!s.used) addMonster(s); }); },
    spawnFoe(src, kind, args) { const e = spawnFoe(src, kind, args); return e; },
    engageFoe(e) { setTarget(e); engage(e); },
    removeFoe(e) { if (!e) return; freeModel(e.model); const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); },
    respawn, nearestWell, setRemote, dropRemote,
    setView(y, p, d) { yawCam = y; pitch = p; if (d) dist = d; },
    teleportTo(id) { const p = G.place(id); if (p) { player.pos.set(p.x, G.height(p.x, p.z) + 0.5, p.z); player.vel.set(0, 0, 0); } },
    stormLevel(v) { skyMat.uniforms.uStorm.value = v; },
    startPractice, practice: () => practice, stopPractice() { const p = practice; practice = null; const d = entities.find((e) => e.practice); if (d) { if (locked === d) setTarget(null); entities.splice(entities.indexOf(d), 1); } return p; },
    liftStone(s, ok) { const o = s.obj.userData.rock; if (!o) return; const y0 = o.position.y; const t0 = performance.now(); const h = ok ? 0.9 : 0.06; (function up() { const t = (performance.now() - t0) / 1600; o.position.y = y0 + Math.sin(Math.min(1, t) * Math.PI) * h; if (t < 1) requestAnimationFrame(up); else o.position.y = y0; })(); player.st.charge = true; setTimeout(() => { player.st.charge = false; }, 1500); },
    known: () => Array.from(known),
    markKnown(id) { known.add(id); },
    get encounter() { return enc; },
    finishEncounter: finish,
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (composer) composer.dispose && composer.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} canvas.remove(); }
  };
}

let DOT = null;
function dotTex() {
  if (DOT) return DOT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  DOT = new THREE.CanvasTexture(c); return DOT;
}
function mergeGeos(list) {
  // a small merge for non-indexed copies of simple geometries
  const parts = list.map((g) => g.index ? g.toNonIndexed() : g);
  const total = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3); let o = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.computeVertexNormals();
  return out;
}

/* portraits: the same bodies, lit like a shrine, rendered once and kept */
let PR = null;
const PCACHE = new Map();
export function portrait(look, species, god) {
  const key = JSON.stringify([look, species, !!god]);
  if (PCACHE.has(key)) return PCACHE.get(key);
  try {
    if (!PR) {
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 320;
      const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 256 / 320, 0.1, 50);
      sc.add(new THREE.HemisphereLight('#a99cf0', '#24161c', 1.6));
      const key1 = new THREE.DirectionalLight('#ffd09a', 3.2); key1.position.set(1.5, 2, 2.5); sc.add(key1);
      const rim = new THREE.DirectionalLight('#7fe0ff', 2.2); rim.position.set(-2, 1.5, -2); sc.add(rim);
      PR = { r, sc, cam, canvas };
    }
    const m = M.humanoid(look || {}, species, { god });
    const H = m.userData.H; m.rotation.y = 0.35;
    PR.sc.add(m);
    PR.cam.position.set(0, H * 0.86, H * 1.25); PR.cam.lookAt(0, H * 0.8, 0);
    PR.r.setClearColor(0x000000, 0); PR.r.render(PR.sc, PR.cam);
    const url = PR.canvas.toDataURL('image/png');
    PR.sc.remove(m);
    PCACHE.set(key, url);
    return url;
  } catch (e) { return null; }
}
/* a carved name on a signboard: pale letters cut into dark wood, with the district's colour as a band */
const SIGNS = new Map();
function signTex(name, col) {
  const key = name + (col || '');
  if (SIGNS.has(key)) return SIGNS.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 86; const x = c.getContext('2d');
  x.fillStyle = '#3a2a20'; x.fillRect(0, 0, 512, 86);
  if (col) { x.fillStyle = col; x.fillRect(0, 0, 12, 86); }
  x.fillStyle = '#efe2c4'; x.font = '600 46px "Cormorant Garamond", Georgia, serif'; x.textBaseline = 'middle'; x.fillText(name, 26, 46, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; SIGNS.set(key, t); return t;
}
