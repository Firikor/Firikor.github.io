/* Elysium in three dimensions: the ground, the sky, the bodies on it, and the fights between them.
   This file only simulates and draws. Every reward still comes from the server (elysium-act), which checks the log of each fight. */
import { dragonStair } from './stair.js';
import * as THREE from 'three';
import G from './geo.js';
import * as M from './models.js';
import * as I3 from './items3d.js';
import { createDig } from './dig.js'; // digging and the pack's weight (v5-dig)
import { createCamp } from './camp.js'; // v6-camp: body heat, food, fires, shelters, night beasts
import { createManifest } from './manifest.js';
import { createStorm } from './storm3d.js';
import { createBoard } from './board.js'; // v13: the God of Games' board
import { createMatter } from './matter3d.js'; // v13: the God of Games' board
import { createForms } from './forms3d.js';
import { createLay } from './lay3d.js';
import { createSouls } from './souls3d.js';
import { createRealm } from './realm3d.js';
import { createHabits, SPEED as SPEED2, RANGE as RANGE2, SIZE as SIZE2 } from './beasts3d.js';
import { createGesture } from './gesture3d.js';
import { createAttacks } from './attacks3d.js';
import { createDragon } from './dragon3d.js';
import { createRide } from './ride3d.js'; // v33: horses
import { createLands } from './lands.js'; // v33: everything beyond the mountains
import { createHamlet } from './hamlet.js'; // v22: Lastlight, where the story begins
import { createArts } from './arts3d.js'; // v21: weapon arts, and what is thrown
import { createStudio } from './studio3d.js';
import { createWeave } from './weave3d.js'; // v11: how a gathering cast looks
import { createLife } from './life.js'; // v10: grass, lanterns, harmless creatures
import { bodyK, air } from './ballistics.js'; // v31: gravity and the air, the same for everything
import * as MV3 from './moves3d.js'; // moves of your own design (v6)
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const SYS = () => window.ELY_SYS, PHYS = () => window.ELY_PHYS, DATA = () => window.ELY_DATA;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const SCHOOL_COL = { Thermal: '#ff7a3d', Kinetic: '#d6dde8', Electromagnetic: '#ffe36b', Chemistry: '#9dff6b', Antimatter: '#b38bff', Healing: '#6bffb8', Manipulation: '#d46bff', Demon: '#ff3b4b', Divine: '#ffd98a' };
const FAM_SPEED = { wolves: 7.5, raptors: 8.5, ents: 2.6, vines: 0, serpents: 4.2, wyverns: 9, swarms: 5.5, malformed: 6, humanoid: 4.6 };
const FAM_RANGE = { wolves: 2.6, raptors: 2.4, ents: 4.2, vines: 6, serpents: 13, wyverns: 16, swarms: 1.8, malformed: 3, humanoid: 14 };
Object.assign(FAM_SPEED, SPEED2); Object.assign(FAM_RANGE, RANGE2);
const AGGRO = { normal: 18, boss: 28, micro: 9 };

export function createWorld(opt) {
  const hooks = opt.hooks || {}, emit = (k, v) => { if (hooks[k]) try { return hooks[k](v); } catch (e) { console.error(e); } };
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const Q = opt.quality || (phone ? 'low' : 'high');
  const HQ = Q === 'high'; let LANDS = null, FLOOR = null, HEAP = null, RIDE = null;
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
  const camera = new THREE.PerspectiveCamera(74, 1, 0.06, 4000);
  let slowUntil = 0, stopUntil = 0, fovT = 74; // title slow-motion, hit-stop, speed FOV
  let composer = null, bloom = null, usingBloom = true;
  function resize() { const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (composer) { composer.setSize(w, h); } }
  if (HQ) {
    composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.45, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass()); // only what emits light blooms: fire, hot metal, arcs, lanterns, the sun
  }
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  /* ───── sky: an eternal dusk, the sun caged with Mugi inside it, mana drifting in the high air ───── */
  const SUN_DIR = new THREE.Vector3(0.62, 0.2, -0.76).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR }, uT: { value: 0 }, uStorm: { value: 0 }, uDay: { value: 0.3 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform float uT; uniform float uStorm; uniform float uDay;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 zen = vec3(0.012,0.01,0.035), mid = vec3(0.09,0.06,0.2), hor = vec3(0.42,0.2,0.28), gold = vec3(1.0,0.66,0.3);
        // the planet turns: a pale violet day, the long dusk, a deep night
        float day = clamp(uDay, 0.0, 1.0), night = smoothstep(0.08, -0.25, uSun.y);
        zen = mix(zen, vec3(0.10,0.17,0.50), day); mid = mix(mid, vec3(0.34,0.42,0.80), day); hor = mix(hor, vec3(0.92,0.76,0.70), day);
        zen = mix(zen, vec3(0.008,0.012,0.040), night); mid = mix(mid, vec3(0.028,0.038,0.115), night); hor = mix(hor, vec3(0.095,0.105,0.21), night);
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
        c += vec3(0.9,0.85,1.0) * st * (0.6 + 0.4 * sin(uT * 2.0 + h(floor(sp)) * 40.0)) * (1.0 - day * 0.9);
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
  const hemi = new THREE.HemisphereLight('#8f84d6', '#3a2a30', 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffc98a', 3.4); sun.position.copy(SUN_DIR).multiplyScalar(200);
  sun.castShadow = HQ; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 500 }); sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  const amb = new THREE.AmbientLight('#3a2e5a', 0.35); scene.add(amb);

  /* ───── the ground ───── */
  const SEG = HQ ? 300 : 170;
  const tg = new THREE.PlaneGeometry(G.SIZE, G.SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position, tcol = new Float32Array(tp.count * 3), C = new THREE.Color();
  const EARTH = new THREE.Color('#5a4632');
  const ZC = { city: '#3b3743', edge: '#3a5a3a', hollows: '#5a5262', jungle: '#2a5e4c', grove: '#3a5534', heart: '#2f5a52' };
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), y = G.bed(x, z); tp.setY(i, y);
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
  function removeCollider(c) { const k = key(Math.floor(c.x / CELL), Math.floor(c.z / CELL)), L = grid.get(k), i = L ? L.indexOf(c) : -1; if (i >= 0) L.splice(i, 1); }
  function solidAt(x, y, z) {
    if (y > G.CITY.top + 90) return false;
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!list) return false;
    for (const c of list) {
      if (c.top != null && y > c.top) continue;
      if (c.w) { const cs = Math.cos(-c.rot || 0), sn = Math.sin(-c.rot || 0), dx = x - c.x, dz = z - c.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.w / 2 - (c.wall ? -0.15 : 0.6) && Math.abs(lz) < c.d / 2 - (c.wall ? -0.15 : 0.6) && y < G.height(c.x, c.z) + 14) return true; }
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
        if (c.npc && c.npc.hidden) continue; // someone who is not there does not stop you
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
  const dummyObj = new THREE.Object3D(), TREES = [], PROPS = [];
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
      if (Math.abs(z - G.RAMP.z) < 15 && x > G.RAMP.x0 - 10 && x < G.RAMP.x1 + 26) continue;
      if (Math.max(Math.abs(x), Math.abs(z)) > G.EDGE + 10) continue;
      if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < (p.clear || 9))) continue;
      if (Math.hypot(x - G.TREE.x, z - G.TREE.z) < G.TREE.r + 12) continue;
      if (colR && G.pathDist(x, z) < 4 + colR * 2) continue; // keep the worn paths open
      const nrm = G.normal(x, z); if (place && !place(x, z, y, nrm)) continue;
      const s = scale[0] + (scale[1] - scale[0]) * rng(k * 7 + 5), ry = rng(k * 11) * 6.28;
      dummyObj.position.set(x, y - 0.2, z); dummyObj.rotation.set((rng(k) - 0.5) * 0.08, ry, (rng(k + 9) - 0.5) * 0.08); dummyObj.scale.setScalar(s); dummyObj.updateMatrix();
      const ck = Math.floor(x / VEG_CELL) + ',' + Math.floor(z / VEG_CELL); if (!cells.has(ck)) cells.set(ck, []); const mx = dummyObj.matrix.clone(); cells.get(ck).push(mx);
      if (colR) { const col = { x, z, r: colR * s, top: y + 6 * s }; addCollider(col); if (spec.tree) TREES.push({ x, z, r: spec.tree[0] * s, h: spec.tree[1] * s, col, mx, ims: null }); if (spec.gets) PROPS.push({ k: spec.gets, x, y, z, s, r: colR * s, col, mx }); } else if (spec.gets) PROPS.push({ k: spec.gets, x, y, z, s, r: 0.3 * s, col: null, mx });
      n++;
    }
    const shadow = HQ && spec.shadow !== false;
    for (const list of cells.values()) {
      const parts = [new THREE.InstancedMesh(trunkG, trunk.m, list.length)].concat(crownG ? [new THREE.InstancedMesh(crownG, crown.m, list.length)] : []);
      for (const im of parts) {
        list.forEach((m, i) => { im.setMatrixAt(i, m); (m._im = m._im || []).push([im, i]); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im);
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
  forest({ seed: 11, count: Math.round(1700 * dens), zones: { edge: 0.55, hollows: 0.06, grove: 0.25 }, trunk: { g: trunkG, m: trunkM }, crown: { g: pineG, m: M.mat('#1f3a2a') }, scale: [0.8, 1.8], colR: 0.45, tree: [0.26, 9] });
  const broadG = mergeGeos([new THREE.IcosahedronGeometry(2.6, 0).translate(0, 6, 0), new THREE.IcosahedronGeometry(1.9, 0).translate(1.4, 7.2, 0.6), new THREE.IcosahedronGeometry(1.7, 0).translate(-1.2, 7.0, -0.8)]);
  forest({ seed: 23, count: Math.round(1500 * dens), zones: { jungle: 0.7, grove: 0.35, edge: 0.08 }, trunk: { g: trunkG.clone().scale(1.2, 1.6, 1.2), m: M.mat('#2c2420') }, crown: { g: broadG, m: M.mat('#174535') }, scale: [0.9, 1.7], colR: 0.55, tree: [0.31, 8.8] });
  const giantG = mergeGeos([new THREE.IcosahedronGeometry(6, 0).translate(0, 22, 0), new THREE.IcosahedronGeometry(4.5, 0).translate(4, 25, 2), new THREE.IcosahedronGeometry(4.8, 0).translate(-4, 24, -3)]);
  forest({ seed: 37, count: Math.round(520 * dens), zones: { grove: 0.5, heart: 0.75 }, trunk: { g: new THREE.CylinderGeometry(0.9, 1.6, 22, 7).translate(0, 11, 0), m: M.mat('#241c24') }, crown: { g: giantG, m: M.glow('#1f5a48', 0.18) }, scale: [0.9, 2.1], colR: 1.6, tree: [1.2, 27] });
  const deadG = mergeGeos([new THREE.CylinderGeometry(0.05, 0.12, 3, 4).rotateZ(0.9).translate(0.9, 4.2, 0), new THREE.CylinderGeometry(0.05, 0.12, 2.5, 4).rotateZ(-1.0).translate(-0.8, 3.6, 0)]);
  forest({ seed: 41, count: Math.round(420 * dens), zones: { hollows: 0.5, edge: 0.03 }, trunk: { g: trunkG.clone().scale(0.8, 1.3, 0.8), m: M.mat('#3a3038') }, crown: { g: deadG, m: M.mat('#3a3038') }, scale: [0.8, 1.6], colR: 0.3, tree: [0.2, 5.4] });
  const rockG = new THREE.DodecahedronGeometry(1, 0);
  forest({ seed: 53, count: Math.round(900 * dens), zones: { hollows: 0.6, edge: 0.15, grove: 0.12, heart: 0.12, jungle: 0.08 }, trunk: { g: rockG, m: M.mat('#3c3744', { roughness: 1 }) }, scale: [0.5, 3.2], colR: 0.85, far: 420, gets: 'rock', place: (x, z, y, n) => true });
  const fernG = mergeGeos([0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.08, 1.4, 3).rotateZ(0.7).rotateY(i * 1.25).translate(0, 0.5, 0)));
  forest({ seed: 61, count: Math.round(2600 * dens), zones: { jungle: 0.9, grove: 0.6, heart: 0.6, edge: 0.4 }, trunk: { g: fernG, m: M.mat('#24553a') }, scale: [0.8, 2], colR: 0, far: 150, gets: 'fern', shadow: false });
  const shroomG = mergeGeos([new THREE.CylinderGeometry(0.06, 0.08, 0.6, 5).translate(0, 0.3, 0), new THREE.SphereGeometry(0.3, 7, 4, 0, 6.3, 0, 1.4).translate(0, 0.55, 0)]);
  forest({ seed: 71, count: Math.round(900 * dens), zones: { heart: 0.9, grove: 0.3, jungle: 0.2 }, trunk: { g: shroomG, m: M.glow('#7dffd0', 0.9) }, scale: [0.6, 2.4], colR: 0, far: 190, gets: 'cap', shadow: false });

  /* ───── the City of Monks ───── */
  const statics = [];
  function hallWalls(obj, px, pz, rot) { // a hollow hall's walls as colliders, long ones in pieces of ≤ 6 m so the grid finds them
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (const [lx, lz, ww, dd] of obj.userData.walls) {
      const along = ww >= dd, L = along ? ww : dd, n = Math.max(1, Math.ceil(L / 6));
      for (let k = 0; k < n; k++) { const o = -L / 2 + (k + 0.5) * L / n, x = lx + (along ? o : 0), z = lz + (along ? 0 : o);
        addCollider({ x: px + x * cr + z * sr, z: pz - x * sr + z * cr, w: along ? L / n + 0.05 : ww, d: along ? dd : L / n + 0.05, rot: -rot, wall: true }); }
    }
  }
  function put(obj, x, z, rotY = 0, yOff = 0) { obj.position.set(x, G.height(x, z) + yOff, z); obj.rotation.y = rotY; scene.add(obj); statics.push(obj); return obj; }
  /* the great stair (v23): stone steps you can count, a wall to lean on, a landing with lamps every ten metres down, a gate at each end */
  function greatStair() {
    const R = G.RAMP, run = (R.x1 - R.x0 - (R.flights - 1) * R.land) / R.flights, n = 34, rn = run / n, stone = M.mat('#8b8391', { roughness: 0.92 }), wallM = M.mat(M.COLOURS.BASALT2), cap = M.mat('#a79f98', { roughness: 0.85 }), D = new THREE.Object3D(), C = new THREE.Color();
    const st = new THREE.InstancedMesh(new THREE.BoxGeometry(rn + 0.05, 0.9, R.w * 2), M.mat('#ffffff', { roughness: 0.92 }), n * R.flights), ed = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.06, R.w * 2), cap, n * R.flights); st.receiveShadow = ed.receiveShadow = true; let k = 0; // each step has a worn, paler edge
    const flat = (a, b, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(b - a, 1.6, R.wall * 2), stone); o.receiveShadow = true; o.position.set((a + b) / 2, y - 0.8, R.z); scene.add(o); statics.push(o); const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, R.w * 2 - 1), cap); for (const x of [a + 0.7, b - 0.7]) { const q = l.clone(); q.position.set(x, y + 0.01, R.z); scene.add(q); statics.push(q); } };
    for (let f = 0; f < R.flights; f++) { const x0 = R.x0 + f * (run + R.land); for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * rn; D.position.set(x, G.rampY(x) - 0.45, R.z); D.updateMatrix(); st.setMatrixAt(k, D.matrix); D.position.x += rn / 2 - 0.03; D.position.y = G.rampY(x) + 0.0; D.updateMatrix(); ed.setMatrixAt(k, D.matrix); st.setColorAt(k++, C.set('#8b8391').offsetHSL(0, 0, (G.hash2(f * 40 + i, 5) - 0.5) * 0.07 + (i % 2 ? 0.012 : -0.012))); }
      if (f < R.flights - 1) flat(x0 + run, x0 + run + R.land, G.rampY(x0 + run + 1)); }
    for (const q of [st, ed]) { q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); scene.add(q); } flat(R.x0 - R.slab, R.x0, R.top); flat(R.x1, R.x1 + R.slab, R.foot);
    // the walls follow the steps: one long shape for each side, a paler stone along the top
    const pts = [R.x0]; for (let f = 0; f < R.flights; f++) { const x0 = R.x0 + f * (run + R.land); pts.push(x0 + run); if (f < R.flights - 1) pts.push(x0 + run + R.land); }
    const band = (up, dn, d, m, z) => { const s = new THREE.Shape(); pts.forEach((x, i) => s[i ? 'lineTo' : 'moveTo'](x, G.rampY(x) + up)); pts.slice().reverse().forEach((x) => s.lineTo(x, G.rampY(x) - dn)); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), m); o.castShadow = o.receiveShadow = true; o.position.z = z - d / 2; scene.add(o); statics.push(o); };
    for (const sd of [-1, 1]) { const z = R.z + sd * (R.w + 0.6); band(0.95, 3.4, 1, wallM, z); band(1.14, -0.94, 1.3, cap, z);
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = Math.ceil((b - a) / 5); for (let j = 0; j < m; j++) { const x = a + (b - a) * (j + 0.5) / m; addCollider({ x, z, w: (b - a) / m, d: 1.1, rot: 0, top: G.rampY(a + (b - a) * j / m) + 1.0 }); } }
      pts.forEach((x, i) => { const y = G.rampY(x), p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5, 1.5), wallM), t = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 1.8), cap); p.position.set(x, y - 0.75, z); t.position.set(x, y + 1.85, z); p.castShadow = true; scene.add(p, t); statics.push(p, t); addCollider({ x, z, w: 1.5, d: 1.5, rot: 0, top: y + 1.75 }); const l = M.lantern(); l.scale.setScalar(0.62); put(l, x, z); l.position.y = y + 1.95; if (i % 4 === 1) { const b = M.banner(i % 8 === 1 ? '#5e1d24' : '#1f3e4a'); put(b, x + R.land / 2, R.z + sd * (R.w + 2.1), Math.PI / 2); b.position.y = G.rampY(x + 1) - 0.8; } }); }
    for (const [x, h] of [[R.x0 - 4, 11], [R.x1 + 5, 9.5]]) { put(M.torii(R.w * 2 + 0.6, h), x, R.z, Math.PI / 2); for (const sd of [-1, 1]) addCollider({ x, z: R.z + sd * (R.w + 0.3), r: 0.7 }); }
  }
  const facing = (x, z) => Math.atan2(G.CITY.x + 20 - x, G.CITY.z - z);
  for (const p of G.CITY_PLACES) {
    if (p.w) {
      const rot = Math.atan2(p.door[0] - p.x, p.door[1] - p.z), obj = M.hall(p.w, p.d, p.h, { tiers: p.kind === 'library' || p.kind === 'guild', banner: p.col || null });
      put(obj, p.x, p.z, rot);
      hallWalls(obj, p.x, p.z, rot);
    }
  }
  const pg = M.pagoda(6, 16); put(pg, G.PEAK.x, G.PEAK.z, 0); addCollider({ x: G.PEAK.x, z: G.PEAK.z, w: 21, d: 21 });
  const drag = M.dragon(15, 44); drag.position.set(G.PEAK.x, G.height(G.PEAK.x, G.PEAK.z) + 6, G.PEAK.z); scene.add(drag);
  greatStair(); dragonStair({ THREE, scene, G, M, put, statics, addCollider, HQ });
  // a parapet round the cliff edge, broken by the gate
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2, x = G.CITY.x + Math.cos(a) * (G.CITY.r - 4), z = G.CITY.z + Math.sin(a) * (G.CITY.r - 4);
    if (Math.abs(z - G.RAMP.z) < 13 && x > G.CITY.x) continue;
    if (Math.hypot(x - G.PEAK.x, z - G.PEAK.z) < 60) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.3, 1.1), M.mat(M.COLOURS.BASALT2)); seg.castShadow = seg.receiveShadow = true;
    put(seg, x, z, -a + Math.PI / 2, 0.55); addCollider({ x, z, w: 11.2, d: 1.6, rot: a - Math.PI / 2, top: G.CITY.top + 1.3 });
    if (i % 4 === 0) put(M.lantern(), x - Math.cos(a) * 1.5, z - Math.sin(a) * 1.5);
  }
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
  let marker = null; /* a place you picked on the map yourself (v33): it goes before what the story wants */
  function objPos() { if (marker) return marker; if (!objective) return null; if (objective.npc) { const n = npcs.find((x) => x.id === objective.npc); return n ? { x: n.pos.x, z: n.pos.z } : null; } if (objective.place) { const p = G.place(objective.place); return p ? { x: (p.door || [p.x])[0], z: p.door ? p.door[1] : p.z } : null; } return { x: objective.x, z: objective.z }; }
  /* v27: outside the City the way is marked too: small lamps on stones, standing along the path from where you are to where you are going. They stay put as you walk; they only light and go out */
  let way = [], wayLen = 0, wayNext = null, wayOf = null; const LAMPS = 44, lampS = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.2, 0.9, 6).translate(0, 0.45, 0), M.mat(M.COLOURS.BASALT2), LAMPS), lampF = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15, 0).scale(1, 1.5, 1).translate(0, 1.2, 0), M.glow('#ffc56a', 3.2, { fog: false }), LAMPS); [lampS, lampF].forEach((q) => { q.count = 0; q.frustumCulled = false; scene.add(q); });
  const goalMark = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 30); g.beginPath(); g.moveTo(0, 26); g.lineTo(-17, -2); g.lineTo(0, -22); g.lineTo(17, -2); g.closePath(); g.fillStyle = '#ffd98a'; g.strokeStyle = '#1a1208'; g.lineWidth = 5; g.stroke(); g.fill(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, transparent: true })); s.scale.setScalar(0.05); s.center.set(0.5, 0); s.renderOrder = 50; s.visible = false; scene.add(s); return s; })();
  // and a shaft of the same light standing on the place itself, so that it can be found from a hill
  const goalBeam = (() => { const g = new THREE.CylinderGeometry(0.55, 0.55, 46, 14, 1, true).translate(0, 23, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uK: { value: 1 } }, vertexShader: 'varying float vH; void main(){ vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vH; uniform float uK; void main(){ float a = pow(1. - vH, 1.5) * .62 * uK; gl_FragColor = vec4(1., .74, .26, a); }' }), b = new THREE.Mesh(g, m), r = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, 36).rotateX(Math.PI / 2), M.glow('#ffc56a', 2.4, { fog: false })); b.frustumCulled = false; b.add(r); r.position.y = 0.12; b.visible = false; scene.add(b); return b; })();
  function updateWay() {
    const o = objPos(), px = player.pos.x, pz = player.pos.z, up = boarded() || !!(BOARD && BOARD.falling); goalMark.visible = goalBeam.visible = !!o && !up && Math.hypot(o.x - px, o.z - pz) > 5; if (!o || up) { way = []; wayNext = null; wayLen = 0; lampS.count = lampF.count = 0; return; }
    if (wayOf && wayOf.x === o.x && wayOf.z === o.z && Math.hypot(wayOf.px - px, wayOf.pz - pz) < 14 && way.length > 1) { while (way.length > 1 && Math.hypot(way[0][0] - px, way[0][1] - pz) < 9) way.shift(); } else { way = G.way(px, pz, o.x, o.z); wayOf = { x: o.x, z: o.z, px, pz }; } if (marker && Math.hypot(o.x - px, o.z - pz) < 24 + (marker.r || 0)) { emit('reached', marker); marker = null; wayOf = null; } goalMark.position.set(o.x, Math.max(0, G.height(o.x, o.z)) + 3, o.z); goalBeam.position.copy(goalMark.position).setY(goalMark.position.y - 3); goalBeam.material.uniforms.uK.value = clamp((Math.hypot(o.x - px, o.z - pz) - 6) / 14, 0, 1); let x = px, z = pz, L = 0, n = 0; wayNext = null;
    way.forEach((w, i) => { const d = Math.hypot(w[0] - x, w[1] - z); if (!wayNext && L + d >= 15) { const k = d ? (15 - L) / d : 1; wayNext = [x + (w[0] - x) * k, z + (w[1] - z) * k]; } L += d; x = w[0]; z = w[1]; if (!w[2] || i === way.length - 1 || n >= LAMPS) return; const q = way[i + 1], dx = q[0] - x, dz = q[1] - z, l = Math.hypot(dx, dz) || 1, s = (Math.round(x * 3 + z * 7) & 1 ? 1 : -1) * 2.1, lx = x + dz / l * s, lz = z - dx / l * s; if (Math.hypot(lx - G.LASTLIGHT.x, lz - G.LASTLIGHT.z) < 4) return; dummyObj.position.set(lx, G.height(lx, lz), lz); dummyObj.rotation.set(0, i, 0); dummyObj.scale.setScalar(1); dummyObj.updateMatrix(); lampS.setMatrixAt(n, dummyObj.matrix); lampF.setMatrixAt(n++, dummyObj.matrix); });
    if (!wayNext) wayNext = [o.x, o.z]; wayLen = L; lampS.count = lampF.count = n; lampS.instanceMatrix.needsUpdate = lampF.instanceMatrix.needsUpdate = true;
  }
  function updateRoute() {
    updateWay(); const o = objPos(); if (!o) { if (objNode !== null) { lightRoute([]); objNode = null; } return; }
    if (G.zoneAt(player.pos.x, player.pos.z) !== 'city') { if (objNode !== 'out') { lightRoute([]); objNode = 'out'; } return; }
    const from = G.nearestNode(player.pos.x, player.pos.z), to = !marker && objective && objective.place && G.PLACE_NODE[objective.place] ? G.PLACE_NODE[objective.place] : G.nearestNode(o.x, o.z), key = from + '>' + to;
    if (key !== objNode) { objNode = key; lightRoute(from === to ? [] : G.route(from, to)); }
  }
  // houses of the monks round the rim, braziers at the plaza, trees in stone planters along the avenue
  [[-86, -40, 14, 10], [-92, 30, 12, 10], [-70, 72, 12, 9], [-14, 84, 14, 10], [40, 76, 12, 9], [96, 52, 12, 10], [102, -44, 14, 10], [24, -74, 12, 10], [-70, -76, 12, 10]].forEach((hh, i) => {
    const x = C0.x + hh[0], z = C0.z + hh[1]; if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < 18)) return;
    const rot = Math.atan2(C0.x - x, C0.z - z); const hl = put(M.hall(hh[2], hh[3], 6 + (i % 3) * 1.5, { roofH: 4 }), x, z, rot); hallWalls(hl, x, z, rot);
  });
  for (let i = 0; i < 9; i++) { const x = G.RAMP.x0 - 6 - i * 10, z = G.RAMP.z; for (const sd of [-1, 1]) { put(M.banner(i % 2 ? '#5e1d24' : '#1f3e4a'), x, z + sd * 7.5, Math.PI / 2); } }
  [[17, 17], [-17, 17], [17, -17], [-17, -17]].forEach((b) => { put(M.brazier(), C0.x + b[0], C0.z + b[1]); addCollider({ x: C0.x + b[0], z: C0.z + b[1], r: 0.8 }); });
  [30, 44, 58, 72, 96, 104].forEach((dx, i) => { for (const sd of [-1, 1]) { const x = C0.x + dx, z = C0.z + sd * 9.5; if (G.allPlaces().some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue; put((i + (sd > 0 ? 1 : 0)) % 2 ? M.blossom() : M.bonsai(), x, z, i); addCollider({ x, z, r: 1.2 }); } });
  // stairs you can see, and gates along the climb to the pagoda
  const dummies = G.DUMMIES.map((d) => { const o = put(M.dummy(), d.x, d.z, Math.PI); addCollider({ x: d.x, z: d.z, r: 0.5 }); return Object.assign({ obj: o, hp: 1 }, d); });
  const stones = G.STONES.map((s) => { const o = put(M.stone(s.kg), s.x, s.z); addCollider({ x: s.x, z: s.z, r: o.userData.r * 1.1 }); return Object.assign({ obj: o }, s); });

  /* ───── the forest's places ───── */
  const placeObjs = {};
  for (const p of G.WORLD_PLACES) {
    let o = null;
    if (p.kind === 'well') o = M.well(); else if (p.kind === 'shrine') o = M.shrine(); else if (p.kind === 'tablet') o = M.tablet(); else if (p.kind === 'cache') o = M.cache();
    else if (p.kind === 'guild') { o = M.hall(p.w, p.d, p.h, { banner: '#e9b65c' }); o.userData.hallRot = Math.atan2(p.door[0] - p.x, p.door[1] - p.z); }
    if (!o) continue;
    put(o, p.x, p.z, p.kind === 'guild' ? o.userData.hallRot : G.hash2(p.x | 0, p.z | 0) * 6.28);
    if (p.kind === 'guild') hallWalls(o, p.x, p.z, o.userData.hallRot);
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

  /* ───────────── bodies ───────────── */
  const me = opt.me, meSys = () => SYS().stats(me), body = G.bodyOf(me.species);
  const SKY = { hold: null, storm: 0, k: null }; // the story can hold the hour, and let the storm in
  const entities = [];
  function makeEntity(o) { const e = Object.assign({ pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, onGround: true, st: {}, status: {}, r: 0.45 }, o); entities.push(e); if (e.model) scene.add(e.model); return e; }
  const startPlace = G.place(opt.spawnAt || 'arrival') || G.place('arrival');
  const player = makeEntity({ id: 'me', kind: 'player', model: M.humanoid(me.kit && me.kit.look, me.species, { god: SYS().isOwner(me) }), mass: body.mass, H: body.height, r: 0.42 * (body.height / 1.76) });
  player.pos.set(startPlace.x, G.height(startPlace.x, startPlace.z), startPlace.z);
  const ST = meSys();
  player.maxHp = ST.hp; player.maxMp = ST.mp; player.hp = opt.hp != null ? opt.hp : ST.hp; const backwards = () => !!(PHYS() && PHYS().turned(me)), fresh = () => (backwards() ? 0 : player.maxMp); player.mp = fresh(); player.maxSta = ST.sta || 100; player.stamina = player.maxSta; player.yaw = -Math.PI / 2; player.wounds = { legs: 0, arms: 0, ribs: 0, head: 0, eyes: 0, ears: 0 };

  /* NPCs of the City */
  const npcs = [];
  function npc(id, name, look, species, x, z, yaw, talk) {
    const e = makeEntity({ id, kind: 'npc', name, model: M.humanoid(look, species), mass: 70, talk });
    e.pos.set(x, LANDS && !G.isHome(x, z) ? groundAt(x, z) : G.height(x, z), z); e.yaw = yaw; e.home = { x, z }; npcs.push(e); if (id !== 'guide') { e.col = { x, z, r: 0.5, npc: e }; addCollider(e.col); }
    e.model.userData.ent = e; e.model.traverse((m) => { m.userData.ent = e; }); return e;
  }
  function dropNpc(e) { let i = npcs.indexOf(e); if (i >= 0) npcs.splice(i, 1); i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); i = INTER.indexOf(e.inter); if (i >= 0) INTER.splice(i, 1); if (e.col) removeCollider(e.col); if (locked === e) setTarget(null); freeModel(e.model); }
  const D0 = DATA();
  npc('guide', 'Brother Ilo', { skin: '#c98d5e', hair: 'none', outfit: 'monk', outCol: '#7a3b22', trim: '#e9b65c', eyes: 'sleepy' }, 'Human', G.place('arrival').x - 6, G.place('arrival').z + 3, -Math.PI / 2, 'guide');
  npc('strategist', 'Strategist Veyl', { skin: '#e6c3a0', hair: 'long', hairCol: '#c8c8d8', outfit: 'scholar', outCol: '#2a2f55', trim: '#e9b65c', eyes: 'narrow', acc: 'circlet' }, 'Elf-kin', G.place('guild').door[0] + 4, G.place('guild').door[1] + 3, Math.PI, 'strategist');
  npc('clerk', 'Guild clerk', { skin: '#9a5e3a', hair: 'bob', hairCol: '#1b1b2f', outfit: 'coat', outCol: '#3a2a20', trim: '#e9b65c' }, 'Human', G.place('guild').door[0] - 4, G.place('guild').door[1] + 3, Math.PI, 'guild');
  npc('spellwright', 'Spellwright Oru', { skin: '#7a4528', hair: 'braids', hairCol: '#e9d3a8', outfit: 'scholar', outCol: '#1f3e4a', trim: '#5effc8', eyes: 'glow', eyeCol: '#5effc8' }, 'Human', G.place('library').door[0] + 5, G.place('library').door[1] + 4, 0, 'spellwright');
  npc('librarian', 'Archivist', { skin: '#f6cfa6', hair: 'hood', outfit: 'scholar', outCol: '#2b2440', trim: '#c46bff' }, 'Human', G.place('library').door[0], G.place('library').door[1] + 3, 0, 'library');
  npc('tailor', 'Tailor', { skin: '#d39a6a', hair: 'topknot', hairCol: '#2a1810', outfit: 'coat', outCol: '#5e1d24', trim: '#e9b65c' }, 'Human', G.place('tailor').door[0], G.place('tailor').door[1] + 3, 0, 'tailor');
  (D0.monks || []).forEach((m, i) => { const d = G.place('dojo'); npc('monk' + i, m.alias, m.look, 'Human', d.x - 8 + i * 8, d.z + 5.4, Math.PI, 'monk:' + i); }); // inside, along the far wall, clear of the doorway
  { // the sparring mat, and a light over it
    const d = G.place('dojo'), y = G.height(d.x, d.z) + 0.235, mat = new THREE.Mesh(new THREE.CircleGeometry(6.4, 40).rotateX(-Math.PI / 2), M.mat('#8a2f2c', { roughness: 0.95 })), rim = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.75, 40).rotateX(-Math.PI / 2), M.mat('#e9d6a8', { roughness: 0.9 })); mat.position.set(d.x, y, d.z - 1.5); rim.position.copy(mat.position); mat.receiveShadow = rim.receiveShadow = true; scene.add(mat, rim);
    const l = new THREE.PointLight('#ffc98a', 90, 24, 1.5); l.position.set(d.x, y + 6.5, d.z - 1); scene.add(l); }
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
  { // Pell the Haggler's stall, between the plaza's east and south ways (elysium-trade.js, elysium-trader-ui.js)
    const wl = G.place('well'), sx = wl.x + 16, sz = wl.z + 9.5, yaw = Math.atan2(wl.x - sx, wl.z - sz), fx = Math.sin(yaw), fz = Math.cos(yaw);
    put(M.stall(), sx, sz, yaw); addCollider({ x: sx, z: sz, w: 3.9, d: 1.1, rot: -yaw });
    npc('trader', 'Pell', (globalThis.ELY_TRADE || {}).TRADER ? globalThis.ELY_TRADE.TRADER.look : { skin: '#e0a878', hair: 'curls', hairCol: '#6b3a1e', outfit: 'coat', outCol: '#7a5a1e', trim: '#ffd98a', acc: 'hoops' }, 'Human', sx - fx * 1.25, sz - fz * 1.25, yaw, 'trader');
  }
  { const az = npc('azarius', 'Azarius', null, 'Human', G.PEAK.x, G.PEAK.z + 13, 0, 'azarius'); az.hidden = true; az.model.visible = false; }
  const remotes = new Map();

  /* ───────────── input ───────────── */
  const keys = {}; let lookDrag = null, yawCam = player.yaw + Math.PI, pitch = 0.05, locked = null; // v31: you see out of your own eyes. pitch: down is positive
  const joy = { x: 0, y: 0, active: false };
  // kept on this device: how you run, and which way up the mouse is. The camera is your eyes, for everybody
  const CTL = Object.assign({ run: 'hold', invertY: false, focus: false, face: true }, (() => { try { const c = JSON.parse(localStorage.getItem('ely.ctl') || '{}'); return { run: c.run || 'hold', invertY: !!c.invertY, focus: !!c.focus, face: c.face !== false }; } catch (e) { return {}; } })());
  let runToggle = false;
  const canvas = renderer.domElement;
  let enabled = opt.mode !== 'flyover', paused = false, frozen = false;
  function onKey(e, down) {
    if (!enabled || paused) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    const k = e.code; keys[k] = down;
    if (!down) { // letting go of a held technique
      if (k === 'KeyR') drawBow(false);
      if (/^Digit[1-8]$/.test(k)) { drawBow(false); const i = +k.slice(5) - 1; if (holding && holding.byKey && holding.slot === i) holdEnd(); }
      else if (k === 'KeyX') guardKey(false);
      else if (k === 'KeyH') throwKey(false);
      return;
    }
    if (k === 'Space') { e.preventDefault(); jump(); }
    else if (k === 'KeyQ') roll();
    else if ((k === 'ShiftLeft' || k === 'ShiftRight') && CTL.run === 'toggle') runToggle = !runToggle;
    else if (k === 'KeyE') interact();
    else if (k === 'KeyF') { if (castState && castState.weave) letGo(); else emit('menu', 'spell'); }
    else if (k === 'KeyV') cycleAim();
    else if (k === 'KeyL') { if (!e.repeat) focusKey(); }
    else if (k === 'KeyZ') { sneaking = !sneaking; emit('toast', sneaking ? 'You go quietly. What does not see you will not hear you.' : 'You stand up.'); }
    else if (k === 'Backquote' || k === 'IntlBackslash') { if (!e.repeat) setView(camL ? 0 : camWas); }
    else if (k === 'Digit0' || k === 'Numpad0') { if (!e.repeat) emit('menu', 'hands'); } // put away what you hold, or take it up again
    else if (k === 'KeyN') emit('menu', 'study');
    else if (k === 'KeyU') emit('menu', 'look');
    else if (k === 'Equal' || k === 'NumpadAdd') emit('menu', 'stronger');
    else if (k === 'KeyJ') emit('menu', 'realm');
    else if (k === 'KeyO') emit('menu', 'studio');
    else if (k === 'Tab') { e.preventDefault(); cycleTarget(); }
    else if (/^Digit[1-8]$/.test(k)) { // held techniques last while the key is down
      if (e.repeat) return; const i = +k.slice(5) - 1, s = skills[i];
      if (s && s.ranged && s.weapon) { selSlot = i; emit('slot', i); drawBow(true); }
      else if (s && s.hold) { selSlot = i; emit('slot', i); if (!holding || holding.s !== s) { holdStart(s, i); if (holding) holding.byKey = true; } }
      else cast(i);
    }
    else if (k === 'KeyX') { if (!e.repeat) guardKey(true); }
    else if (k === 'KeyH') { if (!e.repeat) throwKey(true); }
    else if (k === 'KeyY') emit('menu', 'arms');
    else if (k === 'KeyT') { if (enc) tame(); else if (RIDE) RIDE.whistle(); }
    else if (k === 'Digit9' || k === 'Numpad9') { if (FORMS3) FORMS3.happen('call', locked) || emit('toast', 'Nothing of yours is waiting to be called.'); }
    else if (k === 'KeyR') { if (bowed()) { if (!e.repeat) drawBow(true); } else strikeKey(); }
    else if (k === 'KeyC') emit('menu', 'status');
    else if (k === 'KeyI') { if (window.ELY_INV) window.ELY_INV.toggle(); else emit('menu', 'status'); } // the pack (elysium-inventory-ui.js)
    else if (k === 'KeyG') { if (window.ELY_INV) window.ELY_INV.dig(); } // dig where you stand
    else if (k === 'KeyM') emit('menu', 'map');
    else if (k === 'Equal' || k === 'NumpadAdd') { if (!e.repeat) admire(); } // look at yourself
    else if (k === 'KeyK') emit('menu', 'controls');
    else if (k === 'Enter') emit('menu', 'chat');
    else if (k === 'Escape') { if (document.pointerLockElement) document.exitPointerLock(); emit('menu', 'escape'); }
  }
  const kd = (e) => onKey(e, true), ku = (e) => onKey(e, false);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let sens = +(localStorage.getItem('ely.sens') || 1), lastLook = 0;
  /* mouse look, like any shooter: click once and the mouse is your head; Esc gives it back, and so does anything you have to click. Left hits, right guards. A finger drags the view instead */
  let noLock = !canvas.requestPointerLock, wantLock = false, freed = false; const isLocked = () => document.pointerLockElement === canvas;
  function lock() { if (noLock || phone || isLocked()) return; try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotSupportedError') { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } else if (e && e.name === 'SecurityError' && /sandbox|permission/i.test(e.message)) noLock = true; }); } catch (e) { noLock = true; } }
  function unlock(keep) { if (isLocked()) { wantLock = !!keep; document.exitPointerLock(); } }
  function turn(dx, dy) { yawCam -= dx; pitch = clamp(pitch + dy * (CTL.invertY ? -1 : 1), -1.5, 1.5); lastLook = performance.now(); }
  const onDown = (e) => { if (!isLocked() || !enabled || paused) return; if (e.button === 0) { if (bowed()) drawBow(true); else strikeKey(); } else if (e.button === 2) guardKey(true); else if (e.button === 1) { e.preventDefault(); focusKey(); } }, onUp = (e) => { if (e.button === 0) drawBow(false); else if (e.button === 2) guardKey(false); };
  canvas.addEventListener('mousedown', onDown); addEventListener('mouseup', onUp);
  const onMove = (e) => { if (isLocked() && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { turn(e.movementX * 0.0022 * sens, e.movementY * 0.0022 * sens); emit('did', 'look'); } }; document.addEventListener('mousemove', onMove);
  canvas.addEventListener('pointerdown', (e) => {
    if (!enabled || paused || isLocked()) return;
    if (e.pointerType === 'mouse' && !noLock) { if (e.button === 0) lock(); return; }
    lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, button: e.button, touch: e.pointerType !== 'mouse' };
    try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id) return;
    const dx = e.clientX - lookDrag.x, dy = e.clientY - lookDrag.y, k = (lookDrag.touch ? 0.0075 : 0.005) * sens;
    lookDrag.moved += Math.abs(dx) + Math.abs(dy); turn(dx * k, dy * k); lookDrag.x = e.clientX; lookDrag.y = e.clientY; emit('did', 'look');
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id) return;
    const quick = lookDrag.moved < 8 && performance.now() - lookDrag.t < 350, b = lookDrag.button; lookDrag = null; if (quick && b === 0) pickAt(e);
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickAt(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const cands = entities.filter((x) => x !== player && x.model && x.model.visible && !x.dead && (x.kind === 'monster' || x.kind === 'foe' || x.kind === 'npc' || x.kind === 'remote' || x.kind === 'thing' && !x.hidden && flatDist(x, player) < 26));
    const hits = ray.intersectObjects(cands.map((x) => x.model), true);
    if (!hits.length) return false;
    let o = hits[0].object; while (o && !o.userData.ent) o = o.parent;
    const ent = o && o.userData.ent; if (!ent) return false;
    if (ent.kind === 'thing') { setTarget(ent); if (flatDist(ent, player) - ent.r <= touchR(punchDesc()) + 0.3) strikeKey(); return true; }
    if (ent.kind === 'remote') emit('inspect', ent);
    if (ent.kind === 'monster' || ent.kind === 'foe' || ent.kind === 'remote') { setTarget(ent); if (flatDist(ent, player) - (ent.r || 0.5) <= touchR(punchDesc()) + 0.3) strikeKey(); return true; } // click what you can reach: punch it
    if (ent.kind === 'npc' && ent.pos.distanceTo(player.pos) < 6) { emit('talk', ent.talk); return true; }
    emit('inspect', ent); return true;
  }

  /* ───────────── movement and the laws of motion ───────────── */
  const g = G.g;
  /* a soul where its spell takes effect (world/souls3d.js). Everyone near sees it, whoever cast it */
  let SOULS = null, soulT = 0;
  function soulAt(e, at, E, key, o) { if (!SOULS) return; const c = SOULS.manifest(e, at, E, Object.assign({ key: key ? (e === player ? 'me' : e.id) + key : null }, o || {})); if (c && e === player && remotes.size && gms - soulT > 250) { soulT = gms; const p = typeof at === 'function' ? at() : at; if (p) emit('pvp', { k: 'soul', p: [p.x, p.y, p.z].map((x) => Math.round(x * 10) / 10), R: Math.round(c.R * 10) / 10 }); } return c; }
  let REALM = null;
  let LAYS = null; // what is laid in your body, your weapon and the space round you (world/lay3d.js)
  function jumpHeight() { const s = meSys(), load = window.ELY_DIG && ELY_DIG.load ? ELY_DIG.load(me) : 0; return 0.45 * Math.sqrt(Math.max(1, s.str) / 13) * Math.cbrt(70 / player.mass) * (player.mass / (player.mass + load)) + (SYS().isOwner(me) ? 6 : 0); }
  function jump() { if (player.dead) return; if (player.onGround || player.swim) { player.vel.y = Math.sqrt(2 * g * jumpHeight()); if (LAYS) { player.vel.y = LAYS.jumpV(player.vel.y); LAYS.moved('jump'); } player.onGround = false; player.jumped = true; emit('did', 'jump'); } }
  function roll() { if (RIDE && RIDE.on) return RIDE.off('down'); // Dodge, once learnt, is a fast roll (out of reach in half a second); untaught, a short sidestep
    if (player.dead || player.rollT > 0 || !player.onGround && !player.swim && player.airT > 0.12) return; /* nothing to push against up there */ player.rolledAt = performance.now(); player.rolledG = gms; sweat.reflex += 3; sweat.endurance += 1.5;
    const dz = techs.get('dodge'), can = !!dz || legacy() || boarded(), cost = (can ? 38 : 22) * tr().rollCost;
    if (player.stamina < cost) return;
    player.stamina -= cost;
    if (castState && castState.s.recipe && window.ELY_WEAVE && window.ELY_WEAVE.steady && window.ELY_WEAVE.steady(me, castState.s.recipe).step < 3) { const c0 = castState; castState = null; if (!SYS().isOwner(me)) player.mp = Math.min(player.maxMp, player.mp + (c0.s.soul ? 0 : c0.s.mp || 0)); ready.soul = Math.min(ready.soul, gms + 150); if (GEST) GEST.stop(); emit('float', { text: 'you let it go', pos: player.pos.clone().setY(player.pos.y + player.H + 0.3), col: '#9fdcff' }); } // not yet: the mana comes back to you
    if (LAYS) LAYS.moved('dash'); emit('sound', { k: 'whoosh' }); const f = moveDir(); if (f.lengthSq() < 0.01) f.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    player.rollDir = f.normalize(); player.rolling = can; player.rollT = player.rollLen = can ? 0.5 : 0.24;
    player.sideSign = Math.sign(-Math.cos(player.yaw) * f.x + Math.sin(player.yaw) * f.z) || 1;
    if (can) player.iframes = dz && dz.iframes ? dz.iframes / 1000 : 0.38;
    if (dz && enc) enc.casts.push({ t: Math.round(performance.now() - enc.t0), k: 'dodge' });
    if (holding && holding.pose) holdEnd();
    MF.dust(player.pos.x, player.pos.y, player.pos.z, can ? 8 : 4, 0.5, 1.2, G.zoneAt(player.pos.x, player.pos.z), _q.set(-f.x, 0, -f.z), 0.2);
    emit('did', 'roll'); if (dz) emit('did', 'use:dodge');
  }
  const tmpV = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function moveDir() {
    const fx = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy.y, sx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
    const fwd = new THREE.Vector3(-Math.sin(yawCam), 0, -Math.cos(yawCam)), right = new THREE.Vector3().crossVectors(fwd, up);
    const v = fwd.multiplyScalar(clamp(fx, -1, 1)).add(right.multiplyScalar(clamp(sx, -1, 1)));
    if (v.lengthSq() > 1) v.normalize();
    return v;
  }
  // the ground your feet find is the ground you see: the drawn triangle, not the formula behind it (stairs keep their steps' height)
  const GS = G.SIZE / SEG, GW = SEG + 1;
  let BOARD = null; const boarded = () => !!(BOARD && BOARD.on);
  function groundAt(x, z, bare) { // bare: without what somebody has built on it
    if (BOARD && BOARD.on) { const b = BOARD.ground(x, z); if (b != null) return b; }
    if (HEAP && bare !== 1) { const q = HEAP(x, z); if (q > 0.12) return groundAt(x, z, 1) + q; }
    if (FLOOR && bare !== 1) { const t = FLOOR(x, z, player.pos.y); if (t != null) { const h = groundAt(x, z, 1); return t > h ? t : h; } }
    if (G.onStair(x, z)) return G.rampY(x); if (REALM) { const b = REALM.floor(x, z, player.pos.y); if (b != null) return b; }
    if (LANDS && !G.isHome(x, z)) return LANDS.groundAt(x, z); if (G.onClimb(x, z)) return G.climbY(z);
    const fi = (x + G.SIZE / 2) / GS, fj = (z + G.SIZE / 2) / GS, i = Math.floor(fi), j = Math.floor(fj); if (i < 0 || j < 0 || i >= SEG || j >= SEG) return G.height(x, z);
    const u = fi - i, v = fj - j, k = j * GW + i, hb = tp.getY(k + GW), hd = tp.getY(k + 1);
    if (u + v <= 1) { const ha = tp.getY(k); return ha + u * (hd - ha) + v * (hb - ha); }
    const hc = tp.getY(k + GW + 1); return hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
  }
  /* v26: a fast body moves in short steps, so nothing passes through a wall between two frames; what a wall takes from it, it feels */
  function stepBody(e, want, speed, dt, o = {}) {
    const v0 = Math.hypot(e.vel.x, e.vel.y, e.vel.z), n = Math.min(8, Math.max(1, Math.ceil(v0 * dt / 0.4))); let hit = 0; for (let i = 0; i < n; i++) hit = Math.max(hit, stepOnce(e, want, speed, dt / n, o)); return hit;
  }
  const MU = 0.42, MU_FEET = 1.05; // sliding on earth, and what a foot can hold
  function slam(e, v, nx, nz) { // it met something that did not move
    if ((e.slamT || 0) > gms || e.dead) return; e.slamT = gms + 500; const m = e.mass || 70, E = 0.5 * m * v * v, d = Math.min((e.maxHp || 100) * (e === player ? 0.12 : 0.2), 0.5 * m * (v * v - 20) / 55 * Math.pow(70 / Math.max(40, m), 0.3)); if (!(d > 0)) return;
    MF.dust(e.pos.x - nx * (e.r || 0.5), e.pos.y + (e.H || 1.6) * 0.4, e.pos.z - nz * (e.r || 0.5), Math.min(30, 6 + E / 400), 0.8, 2, G.zoneAt(e.pos.x, e.pos.z), null, 0.6); if (e !== player && HABIT) HABIT.slam(e, v); if (e !== player && e.act) ATTK.cancel(e);
    e.status.stun = Math.max(e.status.stun || 0, e === player ? 0.35 : clamp(v / 9, 0.5, 1.6)); MF.stagger(e, 0.6); emit('sound', { k: 'hit', pos: e.pos, heavy: 1 }); shake = Math.max(shake, e === player ? 0.35 : 0.16); worldHurt(e, { k: 'slam', d, J: E }); if (enc && enc.foe === e) enc.phys = (enc.phys || 0) + d;
  }
  function shoulder(e) { // a thrown body goes into the next one: bowls, not ghosts
    const v = Math.hypot(e.vel.x, e.vel.z); if (v < 4.5) return; for (const q of entities) { if (q === e || q.dead || q.hidden || q.practice || q.kind !== 'monster' && q.kind !== 'foe' || Math.abs(q.pos.y - e.pos.y) > 1.6) continue; const dx = q.pos.x - e.pos.x, dz = q.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 0.01, R = (e.r || 0.5) + (q.r || 0.5); if (d > R || (q.bowled || 0) > gms) continue;
      const ux = dx / d, uz = dz / d, rel = e.vel.x * ux + e.vel.z * uz; if (rel < 3) continue; q.bowled = gms + 700; const m1 = e.mass || 70, m2 = q.mass || 70, j = 1.2 * rel * m1 * m2 / (m1 + m2); e.vel.x -= ux * j / m1; e.vel.z -= uz * j / m1; knock(q, _q.set(ux, 0, uz), j / m2, 0.6); const Ed = 0.5 * m1 * m2 / (m1 + m2) * rel * rel; emit('sound', { k: 'hit', pos: q.pos, heavy: 1 }); worldHurt(q, { k: 'slam', d: Math.min((q.maxHp || 100) * 0.15, Ed / 60), J: Ed }); if (e !== player) { const d2 = Math.min((e.maxHp || 100) * 0.1, Ed / 90); worldHurt(e, { k: 'slam', d: d2, J: Ed }); if (enc && enc.foe === e) enc.phys = (enc.phys || 0) + d2; } } }
  function stepOnce(e, want, speed, dt, o) {
    // horizontal: steer towards the wanted velocity (less control in the air)
    // v31: legs push on the ground and nothing else. In the air you keep the speed you left with; only gravity and the air act on you, unless a force of yours is holding you up
    const lifted = o.fly || e === player && LAYS && LAYS.up && LAYS.up(), grounded = e.onGround && !o.fly;
    let ctrl = grounded ? (want.x || want.z ? 9 : 11) : e.swim ? 4 : lifted ? 2 : 0, grip = e.rollT > 0 ? 1e9 : (e === player ? 1.6 : 2.6) * g; // the most a foot can shove sideways
    if (MATT && e.onGround) { speed *= MATT.footing(e); if (e.ice) { ctrl = Math.min(ctrl, 4); grip = 0.12 * g; } if (e.kind === 'monster' && (want.x || want.z) && MATT.hazard(e, e.pos.x + want.x * 1.8, e.pos.z + want.z * 1.8)) speed = 0; } // mud, ice, and no beast walks into a fire
    const ox = e.vel.x, oy = e.vel.y, oz = e.vel.z;
    if (e.slide > 0) { // thrown or lunging: the legs are not under it yet, and the ground only rubs: μ g, whatever it weighs
      e.slide -= dt; if (grounded) { const v = Math.hypot(e.vel.x, e.vel.z), f = v > 1e-3 ? Math.max(0, 1 - (e.ice ? 0.03 : MU) * g * dt / v) : 0; e.vel.x *= f; e.vel.z *= f; }
    } else if (ctrl) { let ax = (want.x * speed - e.vel.x) * ctrl, az = (want.z * speed - e.vel.z) * ctrl; const a = Math.hypot(ax, az), k = Math.min(1, ctrl * dt) / (ctrl * dt) * (grounded && a > grip ? grip / a : 1); e.vel.x += ax * k * dt; e.vel.z += az * k * dt; }
    if (!o.fly) e.vel.y -= g * dt;
    if (!e.swim) air(e.vel, e.airK || (e.airK = bodyK(e)), dt); // the air, against the way you move, with the square of your speed
    if (e.onGround && !o.fly && !e.swim && (e === player || e.slide > 0) && !(BOARD && (BOARD.on || BOARD.falling)) && !G.onStair(e.pos.x, e.pos.z) && !G.onClimb(e.pos.x, e.pos.z)) { // gravity along the slope: a thrown body goes further downhill, and feet do not hold on a cliff
      const sx = groundAt(e.pos.x + 0.5, e.pos.z) - groundAt(e.pos.x - 0.5, e.pos.z), sz = groundAt(e.pos.x, e.pos.z + 0.5) - groundAt(e.pos.x, e.pos.z - 0.5), gr = Math.hypot(sx, sz), hold = e.slide > 0 ? MU : MU_FEET; if (gr > hold && gr < 6) { const a = g * (gr - hold) / (1 + gr * gr); e.vel.x -= sx / gr * a * dt; e.vel.z -= sz / gr * a * dt; if (e.slide > 0 && gr > MU) e.slide = Math.max(e.slide, 0.08); } }
    const flying = !grounded && !e.swim, mx = flying ? (ox + e.vel.x) / 2 : e.vel.x, mz = flying ? (oz + e.vel.z) / 2 : e.vel.z, nx = e.pos.x + mx * dt, nz = e.pos.z + mz * dt; // the mean of the two speeds: a jump rises exactly v²/2g
    // too steep to walk up: the slope pushes back
    const gh = groundAt(nx, nz), here = groundAt(e.pos.x, e.pos.z);
    if (e.onGround && gh - here > 1.25 * Math.hypot(nx - e.pos.x, nz - e.pos.z) + 0.02 && !o.fly) { // slide along a wall of earth instead of stuttering against it
      const gx = groundAt(e.pos.x + 0.5, e.pos.z) - groundAt(e.pos.x - 0.5, e.pos.z), gz = groundAt(e.pos.x, e.pos.z + 0.5) - groundAt(e.pos.x, e.pos.z - 0.5), gl = Math.hypot(gx, gz) || 1, into = Math.max(0, (e.vel.x * gx + e.vel.z * gz) / gl);
      e.vel.x -= gx / gl * into; e.vel.z -= gz / gl * into; e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
    }
    else { e.pos.x = nx; e.pos.z = nz; }
    e.pos.y += (o.fly ? e.vel.y : (oy + e.vel.y) / 2) * dt;
    if (!(BOARD && (BOARD.on || BOARD.falling) && e === player)) { const bx = e.pos.x, bz = e.pos.z; collide(e.pos, e.r || 0.45); const cx = e.pos.x - bx, cz = e.pos.z - bz, cl = Math.hypot(cx, cz); if (cl > 1e-4 && cl < 3) { const ux = cx / cl, uz = cz / cl, into = -(e.vel.x * ux + e.vel.z * uz); if (into > 0) { e.vel.x += ux * into; e.vel.z += uz * into; if (into > 4.5 && e.slide > 0 && !(e === player && player.rollT > 0)) slam(e, into, ux, uz); } } if (e.slide > 0) shoulder(e); if (MATT) MATT.push(e); if (FORMS3) FORMS3.push(e); }
    const gy = groundAt(e.pos.x, e.pos.z), lim = LANDS ? G.LIMIT : G.EDGE + 40;
    e.pos.x = clamp(e.pos.x, -lim, lim); e.pos.z = clamp(e.pos.z, -lim, lim);
    e.swim = gy < -0.6 && e.pos.y < 0.2;
    if (e.swim) { e.pos.y = Math.max(e.pos.y, -0.9); if (e.vel.y < 0) e.vel.y *= 0.5; e.onGround = false; return 0; }
    if (o.fly) { e.pos.y = Math.max(e.pos.y, gy + (o.hover || 0)); return 0; }
    if (e.pos.y <= gy) {
      const impact = -e.vel.y; e.pos.y = gy; e.vel.y = 0; const was = e.onGround; e.onGround = true;
      return was ? 0 : impact;
    }
    if (e.pos.y > gy + 0.25) e.onGround = false; else if (e.vel.y <= 0 && e.onGround) { e.pos.y = gy; e.vel.y = 0; } // feet follow the ground downhill; a body in the air falls all the way
    return 0;
  }

  /* ───────────── fights ───────────── */
  // Techniques come from the engine as hotbar descriptors (elysium-tech.js): { id: 't:punch', tech, kind: strike|move|guard|sense|spell|heal, mech, tier: self|touch|thrown|reach|field,
  // E (joules), p, mp, castMs, range, fx, self, hold, mps, and per technique m, v, dv, h, guard, iframes, jpm, dT, P, sense }. Bound spells ('f:…') carry a recipe; weapons a {weapon} strike.
  // The fight log: {t, k: techId} per use, {t, k, hold: ms} for held techniques, {t, s} bound spells, {t, w} weapon strikes. Times in t are wall-clock ms from the encounter's start;
  // everything else here runs on the game clock `gms` (which only advances while the world runs), so a stepped or paused world stays consistent.
  let skills = [], allSk = [], selSlot = 0, ready = { body: 0, soul: 0 }, lastBlow = -1e9, lastCast = null, castState = null, queued = null, enc = null, lastManual = 0, combatT = 0, holding = null, gms = 0, punchSide = 0;
  const techs = new Map();
  const LIGHTS = { hemi, hemiI: hemi.intensity, sun, sunI: sun.intensity, bloom, bloomS: bloom ? bloom.strength : 0 };
  /* v11: where you aim, what is hurt, and how cleanly you let a cast go */
  let aimSel = null, aimAcc = {}, TR = null, trAt = 0, swingAim = null;
  const tr = () => { const n = performance.now(); if (!TR || n - trAt > 700) { TR = window.ELY_BODY ? window.ELY_BODY.traits(me) : { knock: 1, stagger: 0.15, guard: 0, pace: 1, roll: 1, rollCost: 1, breath: 1, wound: 1, mend: 1, window: 120 }; trAt = n; } return TR; };
  const reticle = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(32, 32, 22, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 4, 0, 7); x.fill(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false })); s.renderOrder = 9; s.visible = false; scene.add(s); return s; })();
  function aimables(t) { const B = window.ELY_BODY; if (!B || !t || !t.src) return []; const A = B.anatomy(me, B.famOf(t.src)); return B.parts(t.src).filter((p) => B.canAim(me, t.src, p)); }
  function cycleAim() {
    if (!locked || locked.dead) cycleTarget();
    const L = aimables(locked); if (!L.length) { aimSel = null; const B = window.ELY_BODY; emit('toast', !locked ? 'No target near.' : B.aimSkill(me) < 3 ? 'You cannot place a blow yet: you swing at the body. Every blow trains your aim (' + B.aimSkill(me).toFixed(1) + ' of 3), and so do the posts in the yard.' : 'You do not know this body.'); return; }
    const i = L.findIndex((p) => p.id === aimSel); aimSel = i + 1 >= L.length ? null : L[i + 1].id;
    const a = aimSel && window.ELY_BODY.aim(me, locked.src, aimSel, null); emit('toast', a && a.part ? 'Aiming for the ' + a.part.name + ': ' + Math.round(a.chance * 100) + '% to land there, ×' + a.mult + ' harm' : 'Aiming for the body');
  }
  function reticleTick() {
    const t = locked, p = t && !t.dead && aimSel && t.src && window.ELY_BODY ? window.ELY_BODY.part(t.src, aimSel) : null; reticle.visible = !!p && flatDist(t, player) < 30; if (!reticle.visible) return;
    reticle.position.set(p.at[0], p.at[1], p.at[2]); t.model.localToWorld(reticle.position); reticle.scale.setScalar(clamp(camera.position.distanceTo(reticle.position) * 0.045, 0.16, 0.8));
  }
  /* the clean moment: a woven cast is let go by pressing again just as it is full. Early is ragged; never pressing is passable. */
  const sweat = { range: 0, might: 0, reflex: 0, vitality: 0, capacity: 0, control: 0, dexterity: 0, endurance: 0 }; let sweatT = 0; // what the body has been doing, for training
  function letGo() {
    const cs = castState; if (!cs || !cs.weave || cs.q != null) return; const left = cs.until - gms, whole = cs.until - cs.start, w = tr().window * (player.wounds.head > 0 ? 0.5 : 1); if (1 - left / whole < 0.3) return;
    if (left <= w) { cs.q = 1.25; cs.until = gms; emit('float', { text: 'clean', pos: player.pos.clone().setY(player.pos.y + player.H + 0.5), col: '#fff0c8' }); emit('released', 1.25); }
    else { cs.q = 0.7; emit('float', { text: 'too soon', pos: player.pos.clone().setY(player.pos.y + player.H + 0.5), col: '#b9a99a' }); emit('released', 0.7); }
  }
  const PART_FX = { stun: 0.9, slow: 4, weaken: 5 };
  /* senses are lost for real: one eye, then both; one ear, then both; a brain that no longer knows where it is */
  function ruin(def, fx) {
    const L = def.lost || (def.lost = { blind: 0, deaf: 0 }); if (fx === 'daze') { def.status.stun = Math.max(def.status.stun || 0, 1.6); def.status.dazed = 6; def.windup = null; return 'dazed'; }
    L[fx]++; def.status[fx] = L[fx] > 1 ? 1e6 : fx === 'blind' ? 7 : 9; return fx === 'blind' ? (L.blind > 1 ? 'blinded for good' : 'an eye lost') : L.deaf > 1 ? 'deafened for good' : 'an ear lost';
  }
  /* what a creature knows of where you are: sight ahead of it, the noise you make, and for some a nose */
  const NOSE = { wolves: 5, raptors: 2.5, malformed: 3 }, FEELS = { serpents: 5, vines: 8, ents: 4, swarms: 3 };
  function noiseOf() { const v = Math.hypot(player.vel.x, player.vel.z); return player.dead ? 0 : (sneaking ? 0.5 + v * 0.7 : 1 + v * 2.3) + (castState ? 7 : 0) + (gms - lastLoud < 700 ? 12 : 0); }
  function perceives(e, d, sight) {
    if (MATT) sight *= MATT.sightK(e); if (LAYS) sight *= LAYS.sight(e, daylight); // smoke and rain hide you, and so does having no light on you
    if (e.status.dazed > 0) return false; if (d < 1.5 + (e.r || 0.5)) return true;
    const a = Math.abs(angDiff(e.yaw, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z))), half = e.lost && e.lost.blind === 1;
    if (!(e.status.blind > 0) && !player.invis && d < sight && a < (half ? 0.8 : 1.35)) return true;
    if (!(e.status.deaf > 0) && d < noiseOf()) return true;
    return d < (NOSE[e.fam] || 0) || (d < (FEELS[e.fam] || 0) && noiseOf() > 1.5);
  }
  let sneaking = false, lastLoud = -1e9;
  function strikePart(def, s, dmg) { // which part the blow finds: chances add up blow by blow, so luck never cheats you for long
    const B = window.ELY_BODY; if (!B || !def.src) return dmg; const a = B.aim(me, def.src, s._aim || null, s), key = (a.part ? a.part.id : '*') + (s.recipe ? 's' : 'b'); aimAcc[key] = (aimAcc[key] == null ? 0.5 : aimAcc[key]) + a.chance;
    if (aimAcc[key] < 1) return dmg * a.miss; aimAcc[key] -= 1;
    let p = a.part; if (!p) { const L = B.parts(def.src).filter((x) => x.mult > 1.3); p = L[Math.floor(Math.random() * L.length)] || null; }
    const at = p ? def.model.localToWorld(new THREE.Vector3(p.at[0], p.at[1], p.at[2])) : def.pos.clone(); emit('float', { text: (p ? p.name : 'soft spot') + ' ×' + a.mult, pos: at.setY(at.y + 0.35), col: '#ffb03a' }); emit('did', 'vital');
    emit('sound', { k: 'vital', pos: def.pos });
    if (p && a.part && /^(blind|deaf|daze)$/.test(p.fx)) emit('float', { text: ruin(def, p.fx), pos: at.clone().setY(at.y + 0.4), col: '#9fd0ff' });
    else if (p && a.part && PART_FX[p.fx]) { def.status[p.fx] = Math.max(def.status[p.fx] || 0, PART_FX[p.fx]); if (p.fx === 'stun' && def.windup) def.windup = null; if (def.fam === 'wyverns' && p.id === 'legs') def.grounded = 6; }
    return dmg * a.mult;
  }
  const HURTS = { eyes: ['your eyes', 'you can barely see'], ears: ['your ears', 'you hear nothing but a ringing'], legs: ['your leg', 'you limp'], arms: ['your arm', 'your blows are slower'], ribs: ['your ribs', 'your breath is short'], head: ['your head', 'your focus swims'] };
  function woundMe(dmg) { // a hard blow can hurt one part of you for a while; Vitality resists it
    const f = dmg / Math.max(1, player.maxHp); if (f < 0.07 || Math.random() > f * 2.4 * tr().wound) return; const k = Object.keys(HURTS)[Math.floor(Math.random() * 6)], w = player.wounds; w[k] = Math.max(w[k], k === 'eyes' ? 11 : k === 'ears' ? 22 : 45); emit('toast', 'Hit in ' + HURTS[k][0] + ': ' + HURTS[k][1] + ' until it closes. Rest, or heal.');
  }
  const MF = createManifest({ scene, camera, renderer, container, HQ, float: (o) => emit('float', o), fmtJ: (j) => fmtJ(j), lights: LIGHTS });
  const fmtJ = (j) => PHYS() ? PHYS().fmtJ(j) : Math.round(j) + ' J';
  const EMK = (e) => (e && e.fam === 'humanoid' && !(e.src && e.src.species === 'Mer-folk') ? 'light' : 'current'); // only mer-folk, and some beasts of the storm, pull charge apart
  const SCHOOL_MECH = { Thermal: 'heat', Kinetic: 'launch', Electromagnetic: 'current', Chemistry: 'react', Antimatter: 'annihilate', Healing: 'heal', Manipulation: 'disrupt', Demon: 'pact', Divine: 'light' };
  const THROWN_MECH = { launch: 1, react: 1, annihilate: 1 };
  /* what a skill physically is: a technique says so itself; a bound spell, a forged spell or an old skill is read as a spell (the dev fallback until every skill is a descriptor) */
  function norm(s) {
    if (s._n) return s._n;
    let kind = s.sovereign ? null : s.kind, mech = s.mech !== undefined ? s.mech : null, tier = s.tier, E = s.E;
    if (!kind) {
      let r = s.recipe; if (r && !s.self && s.parts && s.parts.length > 1 && window.ELY_WEAVE) r = window.ELY_WEAVE.parts(r)[Math.max(0, s.parts.findIndex((q) => !q.self))] || r; // a weave reaches as far as the part of it that is meant for them
      mech = r ? r.mech : SCHOOL_MECH[s.school] || 'press';
      kind = s.heal ? 'heal' : 'spell';
      tier = s.self ? 'self' : r ? (r.shape === 'touch' ? 'touch' : r.shape === 'wave' ? 'field' : THROWN_MECH[mech] ? 'thrown' : 'reach') : THROWN_MECH[mech] ? 'thrown' : 'reach';
      E = s.joules;
    }
    if (!(E > 0)) E = s.joules > 0 ? s.joules : blowJ(s);
    return (s._n = { kind, mech, tier, E, tech: s.tech || null });
  }
  const blowJ = (s) => s.E > 0 ? s.E : s.joules > 0 ? s.joules : 20 + 2000 * Math.pow(Math.max(0, ((s.p || 6) - 6) / 54), 2); // the energy a power stands for (2 kJ at power 60)
  const legacy = () => !allSk.some((x) => x.kind && !x.sovereign);
  function refreshSkills() {
    allSk = SYS().skills(me); techs.clear(); allSk.forEach((x) => { if (x.tech) techs.set(x.tech, x); });
    const off = (me.kit && me.kit.off) || [], on = allSk.filter((x) => !off.includes(x.id)), forged = on.filter((x) => x.forged), rest = on.filter((x) => !x.forged);
    skills = rest.slice(0, Math.max(3, 8 - forged.length)).concat(forged).slice(0, 8);
    const w = armsOf(); if (w) skills = [w].concat(skills).slice(0, 8); // a forged weapon's strike leads the hotbar
    if (holding && !skills.includes(holding.s) && !allSk.includes(holding.s)) holdEnd();
    emit('skills', skills);
  }
  /* forged arms: what you hold is drawn in your hands, and its strike is a skill like any other (elysium-items.js) */
  function armsOf() {
    const IT = window.ELY_ITEMS; if (!IT) return null;
    let main = IT.equipped(me, 'main'); if (main && ART3 && ART3.out(main.id)) main = null; // it is out there, not in your hand
    I3.attach(player.model, main, IT.equipped(me, 'off'));
    return main ? IT.strike(me) : null;
  }
  // everyone can punch; until the engine lists it, this is the same physics (elysium-tech.js: fist 0.6 kg at a speed set by Might)
  function punchDesc() {
    if (techs.has('punch')) return techs.get('punch');
    const st = meSys(), m = 0.6 * player.mass / 70, v = 10.5 * Math.pow(Math.max(1, st.str) / 13, 0.4);
    return { id: 't:punch', tech: 'punch', name: 'Punch', lv: 1, kind: 'strike', mech: null, tier: 'touch', E: 0.5 * m * v * v, m, v, p: 6, mp: 0, castMs: 300, range: 1.5 * player.H / 1.76, fx: [], phys: 1 };
  }
  const flatDist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
  const touchR = (s) => (s.range > 0 && s.range < 4 ? s.range : 1.5 * player.H / 1.76);
  const dirTo = (a, b, out) => { out.set(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z); const l = out.length(); return l > 1e-4 ? out.multiplyScalar(1 / l) : out.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); };
  let seated = false; const yieldAt = (e) => { const a = e && e.engageArgs; return !a ? 0 : a.kind === 'spar' ? 0.4 : a.kind === 'law' ? 0.25 : a.kind === 'story' && a.who === 'wren' ? 0.35 : 0; }; // some fights are to the yield. Nobody can kill Wren
  function knock(e, dir, dv, up) { // momentum handed to a body: it slides rather than walks for a moment
    if (!e || e.practice || e.dead || !(dv > 0)) return;
    dv = Math.min(dv, 14); e.vel.x += dir.x * dv; e.vel.z += dir.z * dv; if (up) { e.vel.y += up; e.onGround = false; }
    e.slide = Math.max(e.slide || 0, clamp(dv / 6, 0.12, 0.9));
  }
  function blow(cs) {
    const s = cs.s, t = cs.tgt; player.st.follow = 0.35; if (s.art) ART3.hit();
    if (s.throw || s.ranged) return loose(s, t);
    emit('sound', { k: 'whoosh' });
    if (enc && t === enc.foe) logBlow(s);
    emit('did', 'use:arms');
    if (!enc && (!t || t.dead || flatDist(t, player) - (t.r || 0.5) > s.reach + 0.6) && harvest(s.joules || blowJ(s), (window.ELY_ITEMS && (window.ELY_ITEMS.equipped(me, 'main') || {}).form) || 'fist')) return;
    if (!t) { if (s.art) emit('art', { name: s.label, flow, on: s.art }); return; } // practising on the air
    if (t.dead || flatDist(t, player) - (t.r || 0.5) > s.reach + 0.6) { emit('float', { text: 'missed', pos: player.pos.clone().setY(player.pos.y + 2), col: '#999' }); return; }
    const E = s.joules || blowJ(s), dir = dirTo(player, t, new THREE.Vector3());
    MF.punch(t, dir, E, s.hit === 'blunt' && E > 600);
    drillAt(t, s); knock(t, dir, Math.sqrt(2 * 1.5 * E) / (t.mass || 70) * (s.push || 1));
    shake = Math.max(shake, s.hit === 'blunt' ? 0.18 : 0.08);
    hitT(t, s, 1, { J: E, tech: 'arms' });
  }
  /* v32: everything breaks. A blow that is not meant for anybody lands on whatever is in front of you: trees, trunks, boulders, ferns. What comes off is yours, if the realm agrees */
  const TOOL = { axe: [6, 2], sword: [3.2, 1], hammer: [2, 6], mace: [2, 5], spear: [2, 1.4], dagger: [2, 0.8], staff: [1.6, 1.2] }, _zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function inReach() {
    if (!MATT || enc || boarded() || STUDIO && STUDIO.on || player.dead) return null; const px = player.pos.x, pz = player.pos.z, fx = Math.sin(player.yaw), fz = Math.cos(player.yaw); let best = null, bk = 1e9;
    const at = (o, x, z, r, far) => { const dx = x - px, dz = z - pz, L = Math.hypot(dx, dz), d = L - r; if (d > far) return; const c = L < 0.4 ? 1 : (dx * fx + dz * fz) / L; if (c < 0.4) return; const k = Math.max(0, d) + (1 - c) * 2; if (k < bk) { bk = k; best = Object.assign({ x, z, r }, o); } };
    for (const t of TREES) if (!t.down && Math.abs(t.x - px) < 7 && Math.abs(t.z - pz) < 7) at({ k: 'tree', t }, t.x, t.z, t.r, 2.1);
    for (const p of PROPS) if (!p.gone && Math.abs(p.x - px) < 6 && Math.abs(p.z - pz) < 6) at({ k: p.k, p }, p.x, p.z, p.r, p.k === 'rock' ? 1.9 : 1.6);
    for (const r of MATT.sim.rocksNear(px, pz, 3.6)) if (r && r.r > 0.24 && !r.live) at({ k: 'rock', rk: r }, r.x, r.z, r.r, 1.8);
    for (const d of MATT.logs()) { const f = d.s.fall || d.last || { x: 0, z: 1 }, s = clamp((px - d.t.x) * f.x + (pz - d.t.z) * f.z, 0.8, d.t.h * 0.95); at({ k: 'log', d }, d.t.x + f.x * s, d.t.z + f.z * s, d.t.r, 1.8); }
    return best;
  }
  function harvest(E, form) {
    const h = inReach(); if (!h) return false; const tf = TOOL[form] || [2.4, 1.5], dx = Math.sin(player.yaw), dz = Math.cos(player.yaw), y = groundAt(h.x, h.z); player.st.follow = 0.3;
    const chips = (col, n, v) => { MF.dust(h.x - dx * (h.r || 0), y + 0.9, h.z - dz * (h.r || 0), n, 0.4, v, new THREE.Color(col), null, 0.8); };
    if (h.k === 'tree') { const need = 3e4 * Math.PI * h.t.r * h.t.r, big = h.t.r > 1; emit('sound', { k: 'hit', pos: player.pos }); chips('#8a6a45', 10, 1.8); shake = Math.max(shake, 0.06); if (MATT.chop(h.t, clamp(E * tf[0] / need, big ? 1 / 20 : 1 / 7, 1 / 3), dx, dz)) { const t = h.t; setTimeout(() => emit('gather', { k: 'tree', x: t.x, z: t.z }), 2600); } return true; }
    const o = h.p || h.rk || h.d, hard = h.k === 'rock' ? clamp(E * tf[1] / (900 * Math.max(0.3, h.r)), 1 / 7, 1 / 2) : h.k === 'log' ? 0.34 : 1; o.cut = (o.cut || 0) + hard; const done = o.cut >= 0.999;
    emit('sound', { k: h.k === 'rock' ? 'hit' : 'whoosh', pos: player.pos }); chips(h.k === 'rock' ? '#8d8794' : h.k === 'log' ? '#8a6a45' : h.k === 'cap' ? '#7dffd0' : '#3f7a4c', done ? 26 : 9, done ? 2.6 : 1.6); if (h.k === 'rock') shake = Math.max(shake, 0.08);
    if (!done) { emit('float', { text: Math.round(o.cut * 100) + '%', pos: new THREE.Vector3(h.x, y + 1.3, h.z), col: '#d8b98a' }); return true; }
    if (h.p) { h.p.gone = 1; h.p.mx._im.forEach(([im, i]) => { im.setMatrixAt(i, _zero); im.instanceMatrix.needsUpdate = true; }); if (h.p.col) h.p.col.top = -1e9; } else if (h.rk) MATT.smash(h.rk); else { h.d.n = (h.d.n || 0) + 1; h.d.cut = 0; if (h.d.n >= 2) MATT.clearLog(h.d); }
    emit('gather', { k: h.k, x: h.k === 'log' ? h.d.t.x : h.x, z: h.k === 'log' ? h.d.t.z : h.z }); return true;
  }
  function strikeKey() { const i = skills.findIndex((x) => x.weapon); if (i >= 0) return cast(i); const pd = punchDesc(), j = skills.indexOf(pd); if (j >= 0) { selSlot = j; emit('slot', j); } fire(pd, false); }
  /* ───── the arts (elysium-arts.js, world/arts3d.js): one button; how you are moving when you press it decides the movement ───── */
  const ARTS = window.ELY_ARTS; let ART3 = null, flow = 0, linkAt = -1e9, link = 0, answerT = 0, guardEnd = -1e9, aimT = 0, drills = { n: 0, st: null, at: 0 };
  function artOf(s) {
    const now = gms, st = s.weapon ? ARTS.styleOf(s.form) : 'fist', md = moveDir(), mv = md.lengthSq() > 0.05; let want = 'n';
    if (now < answerT) want = 'answer'; else if (player.rollT <= 0 && gms - (player.rolledG == null ? -1e9 : player.rolledG) < 1100) want = 'roll'; else if (!player.onGround && !player.swim && (player.airT || 0) > 0.1) want = 'air';
    else if (mv) { const T = locked && !locked.dead && flatDist(locked, player) < 12 ? dirTo(player, locked, new THREE.Vector3()) : new THREE.Vector3(-Math.sin(yawCam), 0, -Math.cos(yawCam)), f = md.x * T.x + md.z * T.z; want = f > 0.5 ? (player.st.speed > 5.4 ? 'run' : 'fwd') : f < -0.5 ? 'back' : 'side'; }
    if (now - linkAt > ARTS.LINK_MS - 700) { flow = 0; link = 0; } let on = ARTS.choose(me, st, want, link % 3); if (want === 'answer') answerT = 0;
    link = on === 'n1' ? 1 : on === 'n2' ? 2 : on === 'n3' ? 0 : link; const r = ARTS.apply(me, s, st, on, flow); linkAt = now + r.castMs; if (r.E) r.E *= ARTS.ON[on].k; if (r.joules) r.joules *= ARTS.ON[on].k; return r;
  }
  function artStep(s, tgt) { // the feet: into it, away from it, or the half pace that was missing
    if (!player.onGround) return; const T = s.castMs / 1000, reach = s.weapon ? s.reach : touchR(s), gap = tgt ? flatDist(tgt, player) - (tgt.r || 0.5) - reach * 0.8 : null; if (s.ranged) return;
    const L = s.go < 0 ? s.go : s.go > 0 ? (gap == null ? s.go * 0.55 : clamp(gap, 0, s.go)) : gap != null ? clamp(gap, 0, 1.7) : 0; if (Math.abs(L) < 0.08) return;
    const d = tgt ? dirTo(player, tgt, _q) : _q.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)), v = clamp(L / T * 1.15, -9, 11); player.vel.x = d.x * v; player.vel.z = d.z * v; player.slide = Math.max(player.slide || 0, T);
  }
  /* the bow (v29): hold to draw, look where it should go, let go. The middle of the screen is where it goes; close to somebody is close enough, and it leads them for you */
  const DRAW_MS = 450; let drawing = null, aimShot = null, told = false;
  const bowed = () => { const i = ARTS ? skills.findIndex((x) => x.weapon && x.ranged) : -1; return i >= 0 ? { s: skills[i], i } : null; };
  function drawBow(down) {
    if (down && RIDE && RIDE.on) RIDE.off('hand');
    if (!down) { if (drawing && !drawing.off) { drawing.off = gms; } return; }
    const b = bowed(); if (!b || drawing || player.dead || paused || castState || player.rollT > 0) return; if (holding && !holding.sense) holdEnd();
    drawing = { t: gms, at: performance.now(), p0: pitch, k: 0 }; ART3.aim('shoot'); emit('sound', { k: 'whoosh' }); if (!told) { told = true; emit('toast', phone ? 'Hold the bow to aim, let go to shoot.' : 'Hold the left mouse button to aim. Let go to shoot.'); }
  }
  function undraw() { if (drawing) { drawing = null; ART3.cancel(); } }
  let seenAt = null; const _ro = new THREE.Vector3(), _rd = new THREE.Vector3(), _rc = new THREE.Vector3();
  const chest = (e) => new THREE.Vector3(e.pos.x, e.pos.y + (e.H || 1.6) * 0.58, e.pos.z);
  canvas.addEventListener('wheel', (e) => { if (!enabled || paused || arr) return; e.preventDefault(); setView(camL === 0 ? (e.deltaY > 0 ? 1.8 : 0) : camL * (e.deltaY > 0 ? 1.12 : 0.88)); }, { passive: false });
  function underCross(wide) { // what is under the cross, or near enough to it
    camera.updateMatrixWorld(); _ro.copy(camera.position); camera.getWorldDirection(_rd); let best = null, bs = 1; const L = entities;
    for (const e of L) { if (e === player || e.dead || e.hidden || !e.pos || e.kind === 'npc' || e.model && !e.model.visible || e.kind === 'remote' && e !== locked && !(e.engaged || flatDist(e, player) < 3)) continue; const d0 = flatDist(e, player); if (d0 > 90) continue; _rc.set(e.pos.x, e.pos.y + (e.H || 1.6) * 0.58, e.pos.z).sub(_ro); const d = _rc.length(), along = _rc.dot(_rd); if (along < 1 + lead() * 0.92 && d0 > 1.2) continue; const a = Math.acos(clamp(along / d, -1, 1)), lim = (wide || (e === locked ? 0.11 : 0.05)) * (phone ? 1.8 : 1) + (e.r || 0.5) / d; if (a / lim < bs) { bs = a / lim; best = e; } }
    if (best) return { e: best, p: chest(best) }; const p = new THREE.Vector3(); for (let s = 3 + lead(); s < 96; s += 0.75) { p.copy(_rd).multiplyScalar(s).add(_ro); if (flatDist({ pos: p }, player) > 1.5 && (p.y <= groundAt(p.x, p.z) || solidAt(p.x, p.y, p.z))) return { p }; } return { p };
  }
  /* a blow or a spell goes where you look. Close to somebody is close enough for a fist; a spell wants a little more care */
  function gaze(s, n) {
    const near = s.weapon || n.tier === 'touch', q = underCross(near ? 0.5 : 0.09); if (q.e && (!near || flatDist(q.e, player) - (q.e.r || 0.5) < (s.reach || touchR(s)) + 3)) return q;
    if (locked && !locked.dead && locked !== player && !locked.hidden) { _rc.set(locked.pos.x, locked.pos.y + (locked.H || 1.6) * 0.58, locked.pos.z).sub(_ro).normalize(); if (_rc.dot(_rd) > (near ? 0.5 : phone ? 0.75 : 0.9)) return { e: locked, p: chest(locked) }; }
    return { p: q.p };
  }
  function bowTick(dt) {
    if (!drawing) return; const b = bowed(); if (!b || player.dead || player.rollT > 0 || player.status.stun > 0 || player.status.freeze > 0) return undraw();
    drawing.k = clamp((gms - drawing.t) / DRAW_MS, 0, 1); ART3.draw(drawing.k); 
    if (drawing.off && drawing.k >= 1 && !castState && gms >= (ready.body || 0)) { const at = underCross(); if (at.e && at.e !== locked && at.e.kind !== 'thing' && !at.e.post) setTarget(at.e); aimShot = at; const ok = fire(b.s, false, b.i); aimShot = null; drawing = null; if (!ok) ART3.cancel(); }
  }
  function logBlow(s, th) { if (!enc) return; enc.casts.push(Object.assign({ t: Math.round(performance.now() - enc.t0), w: s.item }, th ? { th: 1 } : s.art ? { v: s.art, f: s.flow } : {})); if (!th) flowUp(s); }
  function flowUp(s) { if (!s.art) return; flow = Math.min(ARTS.FLOW_MAX, flow + 1); emit('art', { name: s.label, flow, on: s.art }); }
  function drillAt(t, s) { if (!s.art) return; if (!enc) flowUp(s); if (t && (t.post || t.practice || t.studio)) { if (drills.st && drills.st !== s.style) flushDrill(); drills.st = s.style; drills.n++; drills.at = gms; } }
  function flushDrill() { const d = drills; drills = { n: 0, st: null, at: 0 }; if (d.n) emit('drill', { style: d.st, n: d.n }); }
  /* throwing: hold to draw the arm back, let go to let go. It flies as far as your arm sends it, stays where it lands, and is yours again when you reach it */
  function throwKey(down) {
    const IT = window.ELY_ITEMS; if (!ARTS || !IT || player.dead || paused) return; const it = IT.equipped(me, 'main');
    if (!down) { if (!aimT) return; aimT = 0; const base = it && !ART3.out(it.id) && IT.strike(me); if (!base) return ART3.cancel(); if (!fire(ARTS.thrown(me, it, base), false, -1)) ART3.cancel(); return; }
    if (!it) { emit('toast', 'Your hands are empty. Press Y for the rack.'); return; } if (ART3.out(it.id)) { emit('toast', 'It is still out there. Walk to it to take it back.'); return; } if (!ARTS.FLY[it.form]) { emit('toast', 'A bow is for shooting. Hold R to aim, let go to shoot.'); return; }
    if (castState) return; if (holding && !holding.sense) holdEnd(); aimT = gms; ART3.aim(ARTS.thrown(me, it, IT.strike(me)).shape); 
  }
  function loose(s, t) { // it leaves the hand; what it does depends on what it meets
    const IT = window.ELY_ITEMS, it = IT.item(me, s.item), ph = IT.physics(me, it, it.wear), far = t && flatDist(t, player) > s.reach * 1.25; if (!s.throw) s.vel = ph.vTip; if (enc && t === enc.foe) { logBlow(s, s.throw); s._logged = 1; }
    emit('sound', { k: 'whoosh' }); emit('did', 'use:arms'); emit('did', s.throw ? 'throw' : 'shoot');
    const a = s._bow ? ART3.launch(s, t || { pos: s._bow.p, H: 0.001 }, player.yaw, 0, it) : ART3.launch(s, far ? null : t, t ? player.yaw : yawCam + Math.PI, clamp(-pitch, -1.4, 1.4), it); if (s.throw) { emit('art', { name: s.label, flow, on: 'throw' }); refreshSkills(); }
  }
  function flown(e, a, dir) { // a thrown thing arrives
    const s = a.s, E = 0.5 * (s.mass || 0.04) * a.vel.lengthSq(); if (!s._logged && enc && e === enc.foe) logBlow(s, s.throw);
    MF.punch(e, dir, E, /hammer|staff/.test(s.form) && !!s.throw); knock(e, dir, (s.mass || 0.04) * a.vel.length() / (e.mass || 70)); shake = Math.max(shake, s.throw ? 0.14 : 0.05); drillAt(e, s); hitT(e, s, 1, { J: E, tech: 'arms' }); if (e.kind === 'monster' && !e.engaged) engage(e);
  }
  function parried(atk) { sweat.dexterity += 4; if (atk.kind === 'remote') emit('pvp', { k: 'parry', to: atk.id }); answerT = gms + 1400; emit('float', { text: 'parried', pos: player.pos.clone().setY(player.pos.y + player.H + 0.3), col: '#ffe9b0' }); emit('sound', { k: 'glint', pos: player.pos }); emit('did', 'parry'); MF.sparks && MF.sparks(player.pos.x + Math.sin(player.yaw) * 0.6, player.pos.y + 1.2, player.pos.z + Math.cos(player.yaw) * 0.6); stopUntil = performance.now() + 120; shake = Math.max(shake, 0.12);
    if (flatDist(atk, player) < 5) { atk.status.stun = Math.max(atk.status.stun || 0, 1.1); MF.stagger(atk, 1); if (atk.windup) atk.windup = null; atk.recPlus = (atk.recPlus || 0) + 0.6; knock(atk, dirTo(player, atk, _q), 1.6); } }
  const G_SHIELD = { id: 'arms-guard', armsguard: 1, name: 'Shield', guard: 0.86, hold: true, mp: 0 }, G_BLADE = { id: 'arms-guard', armsguard: 1, name: 'Guard', guard: 0.55, hold: true, mp: 0 };
  function guardKey(down) {
    if (down && RIDE && RIDE.on) RIDE.off('hand');
    if (!down) { if (holding && holding.key) holdEnd(); return; }
    const IT = window.ELY_ITEMS, sh = IT && IT.guardOf(me) > 0, wp = IT && armsOf(); let d = techs.get('brace') || techs.get('block'); if (sh || (wp && !d)) d = sh ? G_SHIELD : G_BLADE; if (aimT) { aimT = 0; ART3.cancel(); } undraw();
    if (!d) { emit('toast', legacy() ? 'Blocking is learnt from Brother Ilo.' : 'You have not learnt to block yet: Brother Ilo teaches it once your punch is at 2.'); return; }
    if (!holding || holding.s !== d) { holdStart(d, skills.indexOf(d)); if (holding) holding.key = true; }
  }
  refreshSkills();
  function setTarget(t) { locked = t; emit('target', t ? targetInfo(t) : null); if (t && t.kind === 'monster' && !t.engaged && !t.dead && !t.practice) engage(t); }
  function cycleTarget(auto) { // auto: something was thrown with nothing chosen. It never picks a person for you, unless they are right in front of you
    const dOf = (e) => e.pos.distanceTo(player.pos) + (e.kind === 'remote' && !e.engaged ? 200 : 0); // people come last, unless you are already fighting one
    const list = entities.filter((e) => ((e.kind === 'monster' || e.kind === 'foe') && !(e.st && e.st.hide) && e.pos.distanceTo(player.pos) < 140 || e.kind === 'remote' && (auto && !e.engaged ? flatDist(e, player) < 3 && Math.abs(angDiff(player.yaw, Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z))) < 0.9 : e.pos.distanceTo(player.pos) < 30)) && !e.dead && e.model.visible)
      .sort((a, b) => dOf(a) - dOf(b));
    if (!list.length || auto && list[0].pos.distanceTo(player.pos) > 22) { const th = entities.filter((e) => (e.kind === 'thing' || e.kind === 'post') && !e.hidden && flatDist(e, player) - e.r < 18 && Math.abs(angDiff(player.yaw, Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z))) < 0.8).sort((a, b) => flatDist(a, player) - flatDist(b, player))[0]; if (th) { setTarget(th); return; } }
    if (!list.length) { setTarget(null); return; }
    const i = list.indexOf(locked); setTarget(list[(i + 1) % list.length]);
  }
  let numsAt = 0, numsOn = false; const nums = () => { if (performance.now() - numsAt > 2000) { numsAt = performance.now(); try { numsOn = localStorage.getItem('ely.nums') === '1' || SYS().isOwner(me) || STUDIO.on; } catch (x) {} } return numsOn; }; // joules are for whoever asked for them
  function mineNow() { const o = []; for (const k in player.status) if (player.status[k] > 0.05) o.push([k, player.status[k]]); if (MATT && MATT.field && MATT.field.burns && MATT.field.burns(player)) o.push(['fire', 0]); return o; }
  function targetInfo(t) { const rg = PHYS() ? PHYS().reach(me) : 0; return { grow: isFinite(rg) && rg && SYS().usedBy ? (SYS().usedBy(me, 'range', sweat.range) + 1e-6) % 1 : null, reach: isFinite(rg) && rg && !boarded() ? Math.round(rg) : 0, name: t.name, level: t.level, type: t.type, hp: Math.max(0, Math.round(t.hp)), maxHp: t.maxHp, dist: Math.round(t.pos.distanceTo(player.pos)), status: Object.keys(t.status).filter((k) => t.status[k] > 0), charging: !!t.windup && t.windup.heavy, engaged: !!t.engaged, mark: yieldAt(t), fam: t.fam, mass: t.mass }; }
  let person = 0;
  async function engage(t) {
    if (enc || t.engaging || t.dead || (t.kind !== 'remote' && gms < person)) return; if (t.kind === 'remote') person = gms + 2500; // beasts wait their turn
    t.engaging = true; if (settling) { try { await settling; } catch (e) { /* it was refused; go on */ } if (enc) { t.engaging = false; return false; } }
    const r = await emit('engage', t.spawn && t.spawn.king ? { kind: 'king', land: t.spawn.king } : t.spawn ? { kind: 'hunt', spawn: t.spawn.id, fed: t.fed || undefined } : t.engageArgs);
    t.engaging = false;
    if (r && r.dragon) { t.cool = 6; wrath(t); return false; }
    if (!r || !r.foe) { t.cool = 6; return false; }
    if (enc || entities.indexOf(t) < 0) return false;
    enc = { id: r.enc, t0: performance.now(), casts: [], taken: 0, foe: t, pet: !!pet };
    t.engaged = true; if (HABIT) HABIT.begin(t); enc.low = 1; if (CTL.face && newHere() && t.kind !== 'remote' && Math.abs(angDiff(yawCam, Math.atan2(player.pos.x - t.pos.x, player.pos.z - t.pos.z))) > 0.7) faceTo(t); /* it has found you, and you turn round */ Object.assign(t, statsFor(r.foe)); t.src = r.foe; if (t.kind === 'remote') { t.hp = Math.max(1, Math.round(t.maxHp * (t.hpK || 1))); if (!locked) setTarget(t); }
    aimAcc = {}; combatT = 0; emit('combat', { on: true, foe: targetInfo(t) }); return true;
  }
  function statsFor(src) { const st = src.st || SYS().stats(src); return { maxHp: st.hp, hp: st.hp, mp: st.mp, maxMp: st.mp, agi: st.agi }; }
  function skillById(id) { return skills.find((s) => s.id === id) || allSk.find((s) => s.id === id); }
  /* a hotbar slot (or a descriptor): held techniques toggle from a click, everything else is fired */
  function cast(slot, auto, desc) {
    if (RIDE && RIDE.on) RIDE.off('hand');
    if (player.dead || paused) return;
    const s = desc || skills[slot]; if (!s) return;
    if (!desc) { selSlot = slot; emit('slot', slot); }
    if (s.weapon && s.ranged && !auto) { drawBow(true); drawBow(false); return; } // a tap: draw, and let go as soon as it is drawn
    if (s.hold) { if (holding && holding.s === s) holdEnd(); else holdStart(s, desc ? -1 : slot); return; }
    fire(s, auto, desc ? -1 : slot);
  }
  // the training posts are bodies like any other: a fist, an arrow or a spell lands on one, and the drills hear of it
  dummies.forEach((d) => { const e = makeEntity({ id: 'post', kind: 'post', name: 'Training post', type: 'post', practice: true, post: true, H: 2.2, r: 0.45, mass: 40, hp: 1, maxHp: 1, look: d.obj, model: d.obj }); e.pos.set(d.x, G.height(d.x, d.z), d.z); e.yaw = d.obj.rotation.y; });
  function postNear(R) {
    let best = null, bd = R;
    for (const q of entities.filter((e) => (e.kind === 'thing' || e.kind === 'post') && !e.hidden)) { const d = flatDist(q, player) - q.r; if (d < bd && Math.abs(lerpAngle(player.yaw, Math.atan2(q.pos.x - player.pos.x, q.pos.z - player.pos.z), 1) - player.yaw) < 1.3) { bd = d; best = q; } }
    return best;
  }
  function fire(s, auto, slot) { if (RIDE && RIDE.on) RIDE.off('hand');
    if (castState && castState.weave && !auto) { letGo(); return true; }
    const now = gms, lane = SYS().RT.lane(s); if (castState || now < (ready[lane] || 0) || (lane === 'body' && player.rollT > 0.16)) { if (!auto) queued = { s, slot, at: now }; return false; } // each of body and soul rests by itself; a blow asked for in a roll comes out of the end of it
    if (lane === 'body' && player.rollT > 0) player.rollT = 0;
    if (player.status.stun > 0 || player.status.freeze > 0) { emit('toast', player.status.freeze > 0 ? 'Frozen.' : 'Stunned.'); return false; }
    if (ART3 && !s.art && (s.weapon || s.tech === 'punch') && !player.model.userData.beast) s = artOf(s); if (aimShot) s = Object.assign({}, s, { castMs: 70, _bow: aimShot });
    const owner = SYS().isOwner(me), n = norm(s);
    if (n.tech === 'dodge') { roll(); return true; }
    const friend = s.ally && s.recipe && s.recipe.mech === 'mend' ? (locked && locked.kind === 'remote' && !locked.dead ? locked : entities.filter((e) => e.kind === 'remote' && !e.dead && !e.hidden && flatDist(e, player) < 16).sort((a, b) => flatDist(a, player) - flatDist(b, player))[0]) : null; if (s.ally && s.recipe && s.recipe.mech === 'mend' && !friend) { emit('toast', 'There is nobody near enough to mend.'); return false; }
    const selfish = friend ? false : s.weapon ? false : n.tier === 'self' || !!s.self || n.kind === 'move' || (n.kind === 'heal' && !(s.ally && locked && locked.kind === 'remote')) || n.tier === 'field';
    let tgt = selfish ? (n.tier === 'field' ? locked : player) : null, chosen = true;
    if (friend) tgt = friend; else if (aimShot) { tgt = aimShot.e || null; chosen = false; } else if (!selfish) { if (auto) { if (!locked || locked.dead) { cycleTarget(true); chosen = false; } tgt = locked; } else { let q = gaze(s, n); if (!q.e && CTL.face && !s.ranged && !s.throw && (s.weapon || n.tech === 'punch')) { const f = beside(s); if (f) { faceTo(f); q = { e: f, p: chest(f) }; } } seenAt = q.p || null; if (q.e) { if (q.e !== locked) setTarget(q.e); tgt = q.e; } else { tgt = null; chosen = false; } if (s.throw) s = Object.assign({}, s, { _bow: q }); } }
    if (!s.weapon && !selfish && n.tier === 'touch' && (!tgt || flatDist(tgt, player) - (tgt.r || 0.5) > touchR(s) + 0.3)) { const q = postNear(touchR(s) + 0.4); if (q) tgt = q; }
    if (s.weapon && (!tgt || flatDist(tgt, player) - (tgt.r || 0.5) > s.reach)) { const q = postNear(s.reach + 0.3); if (q) tgt = q; }
    if (!selfish && !tgt && n.kind !== 'strike' && !s.weapon && !s.recipe) { emit('toast', 'Look at something first.'); return false; }
    if (s.weapon) { const d = tgt ? flatDist(tgt, player) - (tgt.r || 0.5) : 1e9; if (auto && d > s.reach) return false; if (d > (s.throw || s.ranged ? 90 : s.reach + Math.max(1.7, s.go || 0) + 0.4)) tgt = null; } // out of reach, the movement is still yours to make
    else if (tgt && tgt !== player && n.tier === 'touch') {
      const d = flatDist(tgt, player) - (tgt.r || 0.5);
      if (d > touchR(s) + 0.3) { if ((n.kind === 'strike' && !auto) || n.mech === 'light') tgt = null; else { if (!auto) emit('toast', 'Too far to touch: ' + d.toFixed(1) + ' m. Close in.'); return false; } } // a punch at nothing is still a punch
    } else if (tgt && !selfish) {
      const R = s.recipe && !PHYS().placed(s.recipe) ? 90 : s.range > 0 && !s.recipe ? s.range : PHYS().reach(me, s.school);
      if (flatDist(tgt, player) > R && s.recipe && (s.recipe.on || s.recipe.form === 'wall' || !chosen)) { tgt = null; if (!chosen) setTarget(null); } else if (flatDist(tgt, player) > R) { if (!auto) emit('toast', 'Your soul reaches ' + Math.round(R) + ' m, and that is ' + Math.round(flatDist(tgt, player)) + '. Get closer, or put points in Range.'); return false; }
    }
    // a strike steps into its reach: a pace or two short, you close the gap as the blow is thrown
    if (!auto && !s.art && locked && !locked.dead && locked !== player && (n.kind === 'strike') && player.onGround && player.rollT <= 0) { const gap = flatDist(locked, player) - (locked.r || 0.5) - touchR(s) + 0.15;
      if (gap > 0 && gap < 2.4) { tgt = locked; const T = Math.max(0.16, SYS().RT.castMs(s) / 1000); knock(player, dirTo(player, locked, _q), Math.min(7.5, gap / T * 1.15)); } }
    const lacks = MATT && s.recipe && (window.ELY_WEAVE ? window.ELY_WEAVE.parts(s.recipe) : [s.recipe]).find((r) => (r.on || r.of) && !MATT.find({ recipe: r }, tgt));
    if (lacks) { const q = lacks.on || lacks.of; emit('toast', { stone: 'There is no loose rock within your reach.', water: 'There is no water near enough.', wood: 'There is no fallen wood there.', tree: 'There is no tree within your reach.', grass: 'Nothing dry grows there.' }[q] || 'There is no ' + q + ' near enough.'); return false; }
    const cost = s.soul ? 0 : (s.mp || 0);
    if (!owner && player.mp < cost) { emit('toast', backwards() ? 'Your soul is empty. Take something in first.' : 'Not enough mana.'); return false; }
    if (!owner && s.gain && player.mp + s.gain * 0.5 > player.maxMp) { emit('toast', 'Your soul is full. Spend some on your mana shield, or let it leak away.'); return false; }
    if (!owner && s.soul && player.hp <= player.maxHp * (s.soul + 0.02)) { emit('toast', 'Your life is too thin to pay for that.'); return false; }
    if (!auto) lastManual = now;
    if (tgt && tgt !== player) player.yaw = Math.atan2(tgt.pos.x - player.pos.x, tgt.pos.z - player.pos.z); // square up to what you strike
    if (holding && !holding.sense && !(holding.s === G_SHIELD && s.weapon && !s.throw)) holdEnd(); // (a shield stays up while the other hand works) striking drops the guard and breaks the light held at the skin
    const RT = SYS().RT, off = lane === 'soul' && now - lastBlow < RT.OFF_MS; // thrown straight off a blow
    if (lane === 'body' && lastCast && now - lastCast.at < RT.CARRY_MS) { const c = lastCast; lastCast = null; s = Object.assign({}, s, { carry: RT.CARRY, fx: (s.fx || []).concat((c.fx || []).filter((f) => (s.fx || []).indexOf(f) < 0)).slice(0, 4), label: (s.label || s.name) + ' + ' + c.name }); if (enc) enc.linked = (enc.linked || 0) + 1; } // the cast is still in the hand when the blow lands
    const weave = !!s.recipe && (!s.self || !!(window.ELY_LAY && window.ELY_LAY.el(s.recipe))) && !s.weapon && !s.soul, castMs = (off ? RT.OFF_BLOW : 1) * SYS().RT.castMs(s) * (player.wounds.arms > 0 && (n.kind === 'strike' || s.weapon) ? 1.35 : 1);
    // v6 moves: your own move costs breath, plays its recorded keyframes, lands at the end of its strike keyframe (hitMs); castMs is the whole move
    if (s.move) { if (!owner && player.stamina < s.stamina) { emit('toast', 'Too winded for ' + s.name + ': it takes ' + s.stamina + ' breath.'); return false; } if (!owner) player.stamina -= s.stamina; player.st.pose = MV3.driver(s, () => gms, me.species); }
    if (s.art) { if (!tgt && !locked) { const f = moveDir(); player.yaw = f.lengthSq() > 0.05 && s.art !== 'back' && s.art !== 'side' ? Math.atan2(f.x, f.z) : s.throw || s.ranged ? yawCam + Math.PI : player.yaw; } if (!s.throw) artStep(s, tgt && tgt !== player ? tgt : null); ART3.begin(s); }
    if (remotes.size) emit('pvp', s.art ? { k: 'act', shape: s.shape, ms: s.castMs } : { k: 'act', ms: 400 });
    castState = { weave, s, n, tgt, until: now + (s.move ? s.hitMs : castMs), start: now, slot };
    player.st.charge = !!s.charge && !s.recipe; if (GEST && s.recipe) GEST.begin(s, s.move ? s.hitMs : castMs); // the body has its own way with each weave
    if (n.kind === 'strike' && !s.weapon) { punchSide ^= 1; player.st.pside = player.model.userData.held ? 1 : punchSide; }
    ready[lane] = now + castMs + RT.rest(lane, meSys().agi, s.gk); if (off) emit('art', { name: s.name + ', off the blow', flow, on: 'cast' });
    if (lane === 'body') { sweat.might += 2; sweat.dexterity += s.move ? 3 : s.art && !/^n/.test(s.art) ? 2 : 0.7; sweat.endurance += 0.5; } else if (lane === 'soul') { sweat.capacity += 2; sweat.control += 2; }
    if (!owner) { player.mp = Math.min(player.maxMp, player.mp - cost + (s.gain || 0)); if (lane === 'soul') drew(cost); }
    if (s.soul && !owner) player.hp -= player.maxHp * s.soul;
    emit('cast', { slot, ms: castMs, gcd: SYS().RT.gcdMs(meSys().agi) });
    if (tgt && tgt !== player && tgt.kind === 'monster' && !tgt.engaged) engage(tgt);
    return true;
  }
  /* where your soul goes for a cast (v42), and how long it has to stay there. Nothing leaves your hand: the soul stretches out of your head to the place, and the mana that runs along it is turned into something there */
  function soulSpot(cs, r) {
    const s = cs.s, tg = cs.tgt && !cs.tgt.dead && cs.tgt !== player ? cs.tgt : null, at = r.at || '', y0 = () => player.pos.y, fwd = (d, h) => () => new THREE.Vector3(player.pos.x + Math.sin(player.yaw) * d, y0() + h, player.pos.z + Math.cos(player.yaw) * d);
    if (r.mech === 'work') return r.from ? null : { to: fwd(0.9, 0.12), r: 0.35 }; if (r.mech === 'ray' || r.mech === 'launch' || r.form && /^(bridge|stairs|platform|dome|wall)$/.test(r.form)) return null;
    if (at === 'me' && (r.mech === 'fire' || r.mech === 'push') || r.from === 'round' || at === 'around') return { ring: clamp(r.wide || r.rad > 0 && at === 'around' && r.rad || r.sz || 3, 0.9, 9), to: () => new THREE.Vector3(player.pos.x, y0() + 0.7, player.pos.z) };
    if (r.who === 'me' || s.self || at === 'me' || at === 'blade') return null; if (at === 'ahead') return { to: fwd(1.9, 1.1), r: clamp(r.sz || 0.6, 0.2, 1.4) };
    const low = at === 'ground' || r.from === 'ground' || r.on, high = r.from === 'sky', R = clamp(r.wide || (r.mech === 'push' || r.mech === 'fire' ? r.sz : r.mech === 'brew' ? 0.5 : r.R) || 0.35, 0.16, 2.4); if (!tg) cs.aim = cs.aim || aimAt(s); const g = tg || cs.aim; if (!g || !g.pos) return null;
    return { to: () => new THREE.Vector3(g.pos.x, g.pos.y + (high ? Math.max(5.5, (g.H || 1.7) * 2.2) : low ? 0.1 : (g.H || 1.7) * (r.ah == null ? 0.62 : r.ah)), g.pos.z), r: R };
  }
  function soulOut(cs, f) { const r = cs.s.recipe && window.ELY_WEAVE ? window.ELY_WEAVE.parts(cs.s.recipe)[0] : null; WEAVE.quiet = !!r && PHYS().placed(r); if (!r || !MATT || !MATT.field.thread) return; const q = cs.spot === undefined ? (cs.spot = soulSpot(cs, r)) : cs.spot; if (!q) return; if (remotes.size && !cs.told) { cs.told = 1; const p = q.to(), W0 = window.ELY_WEAVE, g = W0.gestures ? W0.gestures({ recipe: cs.s.recipe, text: cs.s.text, evo: cs.s.evo })[0] : null; if (p) emit('pvp', { k: 'reach', p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], on: cs.tgt && cs.tgt.kind === 'remote' ? cs.tgt.id : undefined, r: +(q.r || 0.3).toFixed(2), ring: q.ring ? +q.ring.toFixed(1) : 0, ms: Math.round(cs.until - cs.start), hold: Math.min(12, +(r.dur || r.lasts || 0.3)), take: /^(cool|still|quiet|drain|l_chill|l_dark|l_draw)$/.test(r.mech) || r.flow < 0 ? 1 : 0, c: SCHOOL_COL[cs.s.school] || '#d6dde8', g: g && g.id }); } MATT.field.thread(player, Object.assign({ f, take: /^(cool|still|quiet|drain|l_chill|l_dark|l_draw)$/.test(r.mech) || r.flow < 0, c: _sc.set(SCHOOL_COL[cs.s.school] || '#d6dde8').clone() }, q)); }
  function soulStay(cs) { const r = cs.s.recipe && window.ELY_WEAVE ? window.ELY_WEAVE.parts(cs.s.recipe)[0] : null; if (r && r.mech === 'fire' && boarded() && cs.tgt && !cs.tgt.dead && cs.tgt !== player && MATT && MATT.field.warm) MATT.field.warm(player, cs.tgt, r); if (r && r.mech === 'brew' && r.m !== 'fume' && !r.from || r && r.from === 'on' && r.m !== 'fume') { const t = cs.tgt && !cs.tgt.dead && cs.tgt !== player ? cs.tgt : null; if (t && MATT && MATT.field.fizz) MATT.field.fizz(t, r.m); } if (r && MATT && MATT.field.letGo) MATT.field.letGo(player, clamp((r.dur || r.lasts || 0.3) + (r.wait || 0) + (r.n > 1 ? r.n * (r.gap || 0.2) : 0), 0.3, 12)); }
  const _sc = new THREE.Color();
  /* mana is only manicules, packed (v43). They come out of the air you stand in: cast a lot in one place and it is thin there for a while; a few steps away it is not */
  const drawn = []; let airK = 1, airT = 0, thinSaid = false;
  function drew(cost) { if (!(cost > 0) || boarded()) return; const q = drawn.find((p) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 2.5), k = 0.85 * cost / Math.max(40, player.maxMp); if (q) q.k = Math.min(0.9, q.k + k); else drawn.push({ x: player.pos.x, z: player.pos.z, k }); if (drawn.length > 12) drawn.shift(); }
  function airTick(dt) { for (let i = drawn.length - 1; i >= 0; i--) if ((drawn[i].k *= Math.exp(-dt / 22)) < 0.02) drawn.splice(i, 1); if ((airT -= dt) > 0) return; airT = 0.25; let k = 0; for (const p of drawn) k += p.k * Math.exp(-((p.x - player.pos.x) ** 2 + (p.z - player.pos.z) ** 2) / 45); airK = boarded() ? 1 : (G.air ? G.air(player.pos.x, player.pos.z) : 1) * (1 - Math.min(0.7, k)); if (airK < 0.5 && !thinSaid) { thinSaid = true; emit('did', 'thin-air'); } }
  const _sv = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
  function release(cs) {
    // what this blow is aimed at, and how cleanly it was let go, travel with it and into the fight's record
    { const B = window.ELY_BODY, foe = cs.tgt && cs.tgt !== player && cs.tgt.src, a = B && foe ? B.aim(me, foe, aimSel, cs.s) : null, q = cs.weave ? (cs.q || 0.85) : null; cs.s = Object.assign({}, cs.s, { _aim: a && a.part ? a.part.id : null, _q: q });
      const n0 = enc ? enc.casts.length : 0; release2(cs); if (enc && enc.casts.length > n0) { const x = enc.casts[enc.casts.length - 1]; if (cs.s._aim) x.a = cs.s._aim; if (q != null) x.g = q; }
      if (MATT && !boarded() && cs.s.recipe && !cs.s.recipe.on && !cs.s.self && !(FORMS3 && FORMS3.wants(cs.s))) MATT.cast(cs.s, cs.tgt && !cs.tgt.dead ? cs.tgt : null, { miss: !cs.tgt || cs.tgt.dead }); else if (MATT && !boarded() && !cs.s.recipe && cs.n && cs.n.tier === 'field' && cs.n.mech === 'press') MATT.cast(cs.s, player); // what does not land on them lands on the world
      if (cs.weave) { MF.hand(player, _p); WEAVE.release(_p, cs.n.E, SCHOOL_COL[cs.s.school] || '#d6dde8', q); if (!WEAVE.quiet) LIFE.press(player.pos, 1, Math.cbrt(Math.max(1, cs.n.E)) / 3); } }
  }
  function release2(cs) {
    const s = cs.s, ln = SYS().RT.lane(s); if (ln === 'soul' && cs.tgt && cs.tgt !== player && PHYS() && !cs.s.weapon) { const rg = PHYS().reach(me, cs.s.school); if (isFinite(rg) && (!cs.s.recipe || PHYS().placed(cs.s.recipe))) sweat.range += 5 * Math.min(1, flatDist(cs.tgt, player) / rg) ** 2; } if (ln === 'body') { lastBlow = gms; if (LAYS) LAYS.moved('blow'); } else if (ln === 'soul') { lastBlow = -1e9; lastCast = { at: gms, name: s.name, fx: (s.fx || []).filter((f) => /^(burn|slow|shock|freeze|stun|bleed|blind|weaken|drain|poison)$/.test(f)) }; if (cs.q > 1) sweat.control += 2; } if (s.weapon) return blow(cs);
    const n = cs.n || norm(s), tech = s.forged ? s.id : n.tech || s.id; let t = cs.tgt && !cs.tgt.dead ? cs.tgt : null;
    // a running blow: the closing speed adds to the fist and some of the body's mass follows it in (window.ELY_RUSH)
    const uC = t && t !== player && n.kind === 'strike' ? Math.max(0, (player.vel.x - (t.vel ? t.vel.x : 0)) * (t.pos.x - player.pos.x) + (player.vel.z - (t.vel ? t.vel.z : 0)) * (t.pos.z - player.pos.z)) / Math.max(0.3, flatDist(player, t)) : 0;
    const rush = window.ELY_RUSH ? window.ELY_RUSH(n, uC, player.mass) : 1, E = n.E * rush;
    player.st.charge = false;
    if (s.move && s.stagger > 0 && !SYS().isOwner(me)) { player.status.stun = Math.max(player.status.stun || 0, s.stagger); MF.stagger(player, s.stagger); emit('float', { text: s.balance, pos: player.pos.clone().setY(player.pos.y + player.H + 0.2), col: '#c99' }); } // v6 moves: off balance
    if (GEST && s.recipe) GEST.go(0);
    if (cs.weave) soulStay(cs);
    if (s.art) ART3.hit(); else if (n.kind === 'strike') player.st.recoil = 0.3; else { player.st.cast = 0.35; player.st.castCol = SCHOOL_COL[s.school] || '#ffd98a'; if (s.school === 'Kinetic' || n.kind === 'move' || !s.school || s.recipe && WEAVE.quiet) player.st.cast = 0; } // matter moved by the body shows no light in the hand
    if (remotes.size && s.recipe && window.ELY_LAY) window.ELY_WEAVE.parts(s.recipe).forEach((r) => { if (r.at === 'around' || r.at === 'there') emit('pvp', { k: 'lay', r: { mech: r.mech, at: r.at, way: r.way, rad: r.rad, lasts: r.lasts, energy: r.energy, col: r.col } }); });
    if (s.improv && s.recipe && !STUDIO.on) emit('wove', { name: s.name, text: s.text, recipe: s.recipe, fight: !!enc });
    if (enc && s.improv && s.recipe && (!t || t === enc.foe || t === player)) { enc.woven = enc.woven || {}; const js = JSON.stringify(s.recipe); let h = 5381; for (let i = 0; i < js.length; i++) h = Math.imul(h, 33) ^ js.charCodeAt(i); s.id = 'r:' + (h >>> 0).toString(36); if (Object.keys(enc.woven).length < 16) enc.woven[s.id] = s.recipe; enc.casts.push({ t: Math.round(performance.now() - enc.t0), s: s.id }); }
    if (enc && !s.improv && (!t || t === enc.foe || t === player)) enc.casts.push(Object.assign(s.tech && !s.forged ? { t: Math.round(performance.now() - enc.t0), k: s.tech } : { t: Math.round(performance.now() - enc.t0), s: s.id }, uC > 0.3 ? { u: Math.round(uC * 10) / 10 } : {}, s.art ? { v: s.art, f: s.flow } : {})); if (s.art && enc && t === enc.foe) flowUp(s);
    if (s.improv) emit('did', 'improv');
    emit('did', 'use:' + (s.forged ? s.id : tech));
    if (FORMS3 && FORMS3.wants(s)) return FORMS3.perform(s, t);
    if (MATT && s.recipe && s.recipe.on) { if (!boarded()) { const e0 = MATT.cast(s, t); if (e0) { soulAt(player, new THREE.Vector3(e0.x, groundAt(e0.x, e0.z) + 1, e0.z), e0.E, 'world'); emit('did', 'world:' + (s.recipe.on)); MF.J(e0.E, new THREE.Vector3(e0.x, groundAt(e0.x, e0.z) + 1.3, e0.z)); if (n.mech === 'light') MF.beam(player, { pos: new THREE.Vector3(e0.x, groundAt(e0.x, e0.z), e0.z), H: 0.4, r: 0.3 }, E); } } return; }
    const dir = t && t !== player ? dirTo(player, t, _d) : _d.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    const at = t && t !== player ? MF.center(t, _p) : MF.hand(player, _p);
    const reachT = (x) => x && x !== player && flatDist(x, player) - (x.r || 0.5) <= touchR(s) + 0.5;
    switch (n.kind === 'strike' ? 'strike' : n.kind === 'move' ? 'move' : n.kind === 'heal' ? 'heal' : n.kind === 'sense' ? 'sense' : n.mech) {
      case 'strike': { // punch, driven punch, blood price: the fist meets the body
        if (n.mech === 'pact') MF.blood(player, s.soul || 0.03);
        if (!reachT(t) && harvest(E, 'fist')) return;
        if (!reachT(t)) { if (n.mech === 'press') { MF.hand(player, _q); MF.ring(_q.x, _q.y, _q.z, dir.x, 0, dir.z, 0.3 + 0.2 * Math.cbrt(E / 100), 0.2, 0.4); } emit('float', { text: 'missed', pos: player.pos.clone().setY(player.pos.y + 2), col: '#999' }); return; }
        const mf = s.m || 0.6;
        MF.punch(t, dir, E, n.mech === 'press' || n.mech === 'pact');
        if (s.art) drillAt(t, s); knock(t, dir, Math.sqrt(2 * mf * E) / (t.mass || 70) * tr().knock * (s.push || 1)); // p = √(2mE)
        shake = Math.max(shake, clamp(E / 6000, 0.04, 0.35));
        if (rush > 1.05) emit('float', { text: 'rush ×' + rush.toFixed(1), pos: player.pos.clone().setY(player.pos.y + player.H + 0.5), col: '#ffb070' });
        return hitT(t, s, rush, { J: E, tech });
      }
      case 'move': { // push off, spring: the body itself accelerates, Δv = √(2E/m)
        const m = player.mass, dv = s.dv || Math.sqrt(2 * E / m), mv = moveDir(), f = mv.lengthSq() > 0.01 ? mv.normalize() : _q.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
        if (s.jump || n.tech === 'spring') {
          if (!player.onGround && !player.swim) { emit('toast', 'Nothing under you to push off.'); return; }
          player.vel.y += dv * 0.8; player.vel.x += f.x * dv * 0.6; player.vel.z += f.z * dv * 0.6; player.onGround = false; player.jumped = true; player.slide = 0.6;
        } else { player.vel.x += f.x * dv; player.vel.z += f.z * dv; player.slide = clamp(dv / 5, 0.25, 1.2); } // a push sideways does nothing about the fall
        MF.impulse(player, f, E, !!(s.jump || n.tech === 'spring'));
        if (s.fx && s.fx.includes('haste') && !s.tech) player.status.haste = 5;
        MF.J(E, player.pos.clone().setY(player.pos.y + player.H + 0.3), '+' + dv.toFixed(1) + ' m/s');
        return;
      }
      case 'heal': { const who = s.ally && t && t.kind === 'remote' ? t : player; soulAt(player, () => MF.center(who, _sv), E, 'heal'); if (who === player) applyHit(player, player, Object.assign({}, s, { self: 1, heal: 1 }), 1); MF.heal(who); MF.J(E, who.pos.clone().setY(who.pos.y + (who.H || 2))); return; }
      case 'sense': return senseTouch(s, t);
      case 'launch': { // a real stone torn from the ground, thrown on a ballistic arc
        if (!t) t = aimAt(s);
        const m = s.m || clamp(2 * E / 625, 0.2, 400);
        MF.hurl(player, t, E, m, (ent, v, mm, pos) => { const k = falloff(s, ent), Ek = 0.5 * mm * v * v; knock(ent, dirTo(player, ent, _q), mm * v / (mm + (ent.mass || 70))); shake = Math.max(shake, clamp(Ek / 20000, 0.05, 0.4)); hitT(ent, s, k, { J: Ek, tech }); });
        return;
      }
      case 'press': {
        if (n.tier === 'field') { // quake: a pressure wave through the ground
          const R = s.range > 0 ? s.range : clamp(2 + Math.cbrt(E) / 4, 3, 25);
          MF.quake(player.pos.x, player.pos.z, E, R); shake = Math.max(shake, clamp(E / 15000, 0.2, 0.9)); MF.J(E, player.pos.clone().setY(player.pos.y + 2.2));
          for (const e of entities) if ((e.kind === 'monster' || e.kind === 'foe' || e.kind === 'remote') && !e.dead && (e === t || e === (enc && enc.foe) || e.practice) && flatDist(e, player) < R) {
            const k = 0.6 / (1 + Math.pow(flatDist(e, player) / 5, 2)) / 0.6; knock(e, dirTo(player, e, _q), Math.sqrt(2 * E * k / (e.mass || 70)) * 0.5, 1.2); MF.stagger(e, 0.8); hitT(e, s, clamp(k, 0.25, 1), { J: E * k, tech, quiet: true });
          }
          return;
        }
        if (!t) return;
        if (n.tier === 'touch') { MF.punch(t, dir, E, true); knock(t, dir, Math.sqrt(2 * 0.6 * E) / (t.mass || 70)); return hitT(t, s, 1, { J: E, tech }); }
        const dv = Math.sqrt(2 * E / (t.mass || 70)); MF.shove(t, dir, E); knock(t, dir, dv); return hitT(t, s, falloff(s, t), { J: E, tech }); // shove at a distance
      }
      case 'heat': {
        if (!t) t = aimAt(s); const r = s.recipe || {}, melt = n.tech === 'melt' || (r.dT >= 1000 && n.tier === 'touch');
        const T = 300 + (s.dT || r.dT || (melt ? 1200 : E / (0.05 * 3500)));
        MF.heat(t, T, melt, melt ? 0.2 : 1); return hitT(t, s, falloff(s, t), { J: E, tech, extra: Math.round(T) + ' K' });
      }
      case 'cool': {
        if (!t) t = aimAt(s); const dT = Math.min(290, s.dT || (s.recipe && s.recipe.dT) || E / (0.05 * 3500)), freeze = (s.fx || []).includes('freeze') || dT >= 20;
        MF.cool(t, dT, freeze); t.status.slow = Math.max(t.status.slow || 0, 3); if (freeze && dT >= 20) t.status.freeze = Math.max(t.status.freeze || 0, 1.6);
        return hitT(t, s, falloff(s, t), { J: E, tech, extra: '−' + Math.round(dT) + ' K' });
      }
      case 'current': if (!t) return; MF.arc(player, t, E, n.tier === 'touch'); return hitT(t, s, falloff(s, t), { J: E, tech });
      case 'light': {
        if (n.tier === 'reach' && !t) t = aimAt(s);
        if (n.tier === 'reach' && t) { MF.beam(player, t, E); MF.heat(t, 300 + Math.min(2600, E / (0.02 * 3500)), false, 0.4); return hitT(t, s, falloff(s, t), { J: E, tech }); }
        MF.glow(player, clamp(Math.cbrt(E) / 45, 0.12, 0.7), clamp((s.recipe && s.recipe.duration) || 1.2, 0.3, 30)); // a lamp lasts as long as you pay for
        if (s.flash || (s.fx || []).includes('blind')) { MF.hand(player, _q); MF.flash(_q, E, true); MF.screenFlash(clamp(E / 60000, 0.08, 0.35)); }
        if (t && t !== player && flatDist(t, player) <= (s.range > 0 ? s.range : 6)) return hitT(t, s, 1, { J: E, tech });
        MF.J(E, player.pos.clone().setY(player.pos.y + player.H + 0.3)); return;
      }
      case 'react': {
        if (!t) return; const amt = clamp(0.35 + E / 15000, 0.35, 1);
        MF.corrode(t, amt); return hitT(t, s, n.tier === 'touch' ? 1 : falloff(s, t), { J: E, tech }); // made where they are, not thrown (v42)
      }
      case 'toxin': if (!t) return; MF.toxin(t, clamp(0.4 + E / 15000, 0.4, 1)); return hitT(t, s, 1, { J: E, tech });
      case 'annihilate': {
        if (!t) return;
        const boom = (ent) => { MF.annihilate(MF.center(ent, _q), E); knock(ent, dirTo(player, ent, _q), Math.sqrt(2 * E * 0.02) / (ent.mass || 70) * 3, 0.5); shake = Math.max(shake, clamp(E / 8000, 0.1, 0.8)); hitT(ent, s, falloff(s, ent), { J: E, tech }); };
        return boom(t); // antimatter is gone with the first thing it touches, so it is made in the place it is for (v42)
      }
      case 'still': case 'quiet': {
        if (!t) return; if (t.windup) { t.windup = null; t.st.windup = 0; } MF.drain(t, player, E); if (n.mech === 'quiet') MF.snuff(t); else if (t.vel) { t.vel.x *= 0.1; t.vel.z *= 0.1; t.status.stun = Math.max(t.status.stun || 0, clamp(E / ((t.mass || 70) * 29), 0.3, 2)); }
        return hitT(t, s, falloff(s, t), { J: E, tech });
      }
      case 'disrupt': case 'drain': {
        if (!t) return;
        MF.snuff(t); if (t.windup) { t.windup = null; t.st.windup = 0; emit('float', { text: 'interrupted', pos: t.pos.clone().setY(t.pos.y + 2.4), col: '#ffd98a' }); emit('did', 'interrupt'); }
        if (n.mech === 'drain') MF.drain(t, player, E);
        return hitT(t, s, falloff(s, t), { J: E, tech });
      }
      case 'pact': if (!t) return; MF.blood(player, s.soul || 0.03); MF.punch(t, dir, E, true); return hitT(t, s, 1, { J: E, tech });
      case 'ward': case 'haste': case 'regen': applyHit(player, player, s, 1); if (n.mech === 'regen') MF.heal(player); MF.J(E, player.pos.clone().setY(player.pos.y + player.H + 0.3)); return;
      default: if (s.self || !t) { applyHit(player, player, s, 1); return; } return hitT(t, s, falloff(s, t), { J: E, tech });
    }
  }
  // touch to sense: what something is made of, or the state of its flesh
  const MATTER = { wolves: 'flesh, fur, bone', raptors: 'flesh, scale, bone', ents: 'wood, water, sap', vines: 'fibre, sap', serpents: 'flesh, scale', wyverns: 'flesh, scale, stormglass in the blood', swarms: 'chitin', mimics: 'wood, iron, a wick', gleaners: 'flesh, fur, somebody else', toads: 'flesh, one great drumskin', rollers: 'shell, slate, soft underneath', stags: 'glass, and one warm thing', malformed: 'flesh that should not hold together', humanoid: 'flesh, bone, cloth' };
  function senseTouch(s, t) {
    const who = t && t !== player && flatDist(t, player) - (t.r || 0.5) <= touchR(s) + 0.5 ? t : player;
    let txt;
    if (s.sense === 'matter' || s.tech === 'taste-matter') txt = who === player ? 'you: flesh, bone, water' : (MATTER[who.fam] || 'flesh') + (who.practice ? '' : '');
    else { const f = who.maxHp ? who.hp / who.maxHp : 1, st = Object.keys(who.status || {}).filter((k) => who.status[k] > 0); txt = (who === player ? 'you: ' : '') + Math.round(f * 100) + '% whole' + (st.length ? ' · ' + st.join(', ') : ''); }
    if (who.practice) txt = 'wood and straw';
    emit('float', { text: txt, pos: who.pos.clone().setY(who.pos.y + (who.H || 1.6) + 0.4), col: '#cfe6dc' });
    if (who !== player) emit('did', 'hit:' + (s.tech || s.id));
  }
  /* held techniques: block, brace, mana shield, invisibility, sense mana, sense light. Press and hold (a key) or click to toggle (a slot). */
  let sensed = new Set(), senseT = 0, proxies = null;
  function holdStart(s, slot) {
    if (player.dead || paused) return;
    if (holding) holdEnd();
    const owner = SYS().isOwner(me), n = norm(s);
    if (castState) return;
    if (!owner && (s.mp || 0) > player.mp) { emit('toast', 'Not enough mana.'); return; }
    if (!owner) player.mp -= s.mp || 0;
    holding = { s, n, slot, t0: gms, keen: gms - guardEnd > 380, w0: performance.now(), pose: s.guard != null || s.tech === 'block' || s.tech === 'brace', shield: s.jpm > 0 || s.tech === 'mana-shield', invis: s.tech === 'invisibility', sense: s.sense || (n.kind === 'sense' ? 'mana' : null) };
    if (holding.invis) { MF.invisible(player, true); player.invis = true; }
    if (holding.sense === 'mana') { MF.senseOn = true; MF.senseLight = 1; senseT = 0; }
    if (holding.sense === 'light' || holding.sense === 'spectrum') MF.senseLight = 1;
    if (slot >= 0) emit('slot', slot);
    emit('did', 'use:' + (s.tech || s.id));
  }
  function holdEnd() {
    const h = holding; if (!h) return; holding = null; if (h.pose) guardEnd = gms; if (h.s.armsguard) return;
    const ms = Math.round(gms - h.t0), now = performance.now();
    if (enc && ms > 0) { const t = Math.max(0, Math.round(h.w0 - enc.t0)); enc.casts.push({ t, k: h.s.tech || h.s.id, hold: Math.min(ms, Math.round(now - enc.t0 - t) || ms) }); }
    if (h.invis) { MF.invisible(player, false); player.invis = false; }
    if (h.sense === 'mana') senseClear();
    if (h.sense === 'light' || h.sense === 'spectrum' || h.sense === 'mana') MF.senseLight = 0;
  }
  function holdTick(dt) {
    const h = holding; if (!h) return;
    const owner = SYS().isOwner(me), s = h.s;
    if (!owner) { player.mp -= (s.mps || 0) * dt; if (h.pose) player.stamina -= 6 * dt; }
    if (!owner && ((s.mps > 0 && player.mp <= 0) || (h.pose && player.stamina <= 0))) { player.mp = Math.max(0, player.mp); emit('toast', s.mps > 0 && player.mp <= 0 ? 'Your mana is spent.' : 'Your arms are spent.'); holdEnd(); return; }
    if (h.sense === 'mana') { senseT -= dt; if (senseT <= 0) { senseT = 0.3; senseScan(s.range > 0 ? s.range : 10 + 2 * (s.lv || 1)); } }
  }
  function senseScan(R) {
    const now = new Set();
    for (const e of entities) if (e !== player && e.model && !e.dead && !e.hidden && !e.practice && (e.kind === 'monster' || e.kind === 'foe' || e.kind === 'npc' || e.kind === 'remote' || e.kind === 'pet') && e.pos.distanceTo(player.pos) < R) now.add(e);
    for (const e of sensed) if (!now.has(e)) MF.ghost(e.model, false);
    for (const e of now) if (!sensed.has(e)) MF.ghost(e.model, true);
    sensed = now; if (SOULS) SOULS.sense(new Set([...now, player]));
    if (!proxies) proxies = [G.place('well')].concat(G.WORLD_PLACES.filter((p) => p.kind === 'well' || p.kind === 'cache')).filter(Boolean).map((p) => { const m = MF.proxy(p.kind === 'cache' ? 'cache' : 'well'); m.position.set(p.x, G.height(p.x, p.z) + (p.kind === 'cache' ? 0.7 : 0.6), p.z); return { p, m }; });
    for (const x of proxies) x.m.visible = Math.hypot(x.p.x - player.pos.x, x.p.z - player.pos.z) < R;
  }
  function senseClear() { for (const e of sensed) MF.ghost(e.model, false); sensed.clear(); if (SOULS) SOULS.sense(null); if (proxies) proxies.forEach((x) => { x.m.visible = false; }); MF.senseOn = false; }
  function ghostPass() { // what you sense, drawn over the frame through walls and fog
    const ac = renderer.autoClear, su = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = MF.GHOST; camera.layers.set(1);
    renderer.render(scene, camera);
    camera.layers.set(0); scene.overrideMaterial = null; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = su;
  }
  function falloff(s, tgt) {
    if (!s.recipe || !PHYS()) return 1;
    const eff = (dd) => s.recipe.shape === 'touch' ? 1 : s.recipe.shape === 'wave' ? 0.6 / (1 + Math.pow(dd / 5, 2)) : 0.9 * Math.exp(-dd / 40);
    const d = tgt.pos.distanceTo(player.pos); const aim = PHYS().onTarget ? PHYS().onTarget(me, s.recipe, d) / PHYS().onTarget(me, s.recipe) : 1;
    return clamp(eff(d) * aim / eff(s.recipe.distance || 3), 0.1, 1);
  }
  // the player's blow lands: damage (server-checked rules), and the tutorial hears of it
  // no target: the cast goes where you face, at its distance, onto the ground (a stone thrown at nothing still flies)
  function aimAt(s) { if (seenAt) { const v = seenAt.clone().sub(player.pos), L = v.length(), R = PHYS() ? Math.min(60, s.recipe && !PHYS().placed(s.recipe) ? 60 : PHYS().reach(me, s.school)) : 40, q = L > R ? player.pos.clone().addScaledVector(v, R / L) : seenAt.clone(), sc = PHYS() && PHYS().scatter ? PHYS().scatter(me, Math.min(L, R)) * Math.sqrt(Math.random()) : 0, sa = Math.random() * 6.283; q.x += Math.cos(sa) * sc; q.z += Math.sin(sa) * sc; q.y = Math.max(q.y, G.height(q.x, q.z)); seenAt = null; return { ghost: true, pos: q, vel: new THREE.Vector3(), status: {}, mass: 1e6, r: 0.4, H: 0.05, hp: 1, maxHp: 1 }; }
    const d = clamp((s.recipe && s.recipe.distance) || 6, 1.5, 60), sc = PHYS() && PHYS().scatter ? PHYS().scatter(me, d) * Math.sqrt(Math.random()) : 0, sa = Math.random() * 6.283, x = player.pos.x + Math.sin(player.yaw) * d + Math.cos(sa) * sc, z = player.pos.z + Math.cos(player.yaw) * d + Math.sin(sa) * sc; // it lands within your scatter
    return { ghost: true, pos: new THREE.Vector3(x, G.height(x, z), z), vel: new THREE.Vector3(), status: {}, mass: 1e6, r: 0.4, H: 0.4, hp: 1, maxHp: 1 }; }
  function hitT(def, s, k, o) { if (def && def.ghost) return null; if (def && def !== player && s && !(o && o.tech === 'space') && SYS().RT.lane(s) === 'soul') soulAt(player, () => MF.center(def, _sv), (o && o.J) || 300, 'on' + (def.id || def.name)); else if (def && s && s.laid) soulAt(player, () => MF.center(def, _sv), 400, 'on' + (def.id || def.name)); if (s.carry) k *= s.carry; const r = applyHit(player, def, s, k, o); if (r && r.landed && o && o.J > 60 && !def.practice) stopUntil = performance.now() + clamp(25 + Math.sqrt(o.J) * 0.9, 35, 130); if (r && r.landed) emit('did', 'hit:' + ((o && o.tech) || s.tech || s.id)); return r; }
  /* v33: what two kinds of magic do where they meet. A body carries what has touched it for a few seconds; the next thing to arrive finds it there (elysium-meet.js says what comes of it) */
  function met(def, s) {
    const T = window.ELY_MEET, r = s.recipe || (s.mech ? s : null); if (!T || !r || def === player || def.thing || !def.pos) return; const now = T.halves(r); if (!now.length && !s.weapon) return; if (s.weapon && !now.includes('stone')) now.push('stone');
    const m = def.mt = def.mt || {}, on = {}; for (const h in m) if (gms - m[h] < (h === 'wet' || h === 'iron' || h === 'sand' ? 9000 : 5200)) on[h] = 1; if (def.status.freeze > 0) on.ice = 1; if (def.glass > gms) on.glassy = 1; if (MATT && (MATT.rain > 0.3 || def.swim || MATT.sim && MATT.sim.pool && (() => { try { return MATT.sim.pool(MATT.sim.cell(Math.floor(def.pos.x), Math.floor(def.pos.z))) > 1; } catch (e) { return false; } })())) on.wet = 1;
    for (const q of T.meets(on, now)) { if ((def.mc || (def.mc = {}))[q.id] > gms) continue; def.mc[q.id] = gms + 6000; happened(def, q); } if (on.glassy && now.includes('stone')) { def.glass = 0; happened(def, T.BY.shatter, 'the glass goes in'); } for (const h of now) m[h] = gms;
  }
  function happened(def, q, say) {
    const p = def.pos, top = p.clone().setY(p.y + (def.H || 1.6) + 0.75), near = (R) => entities.filter((e) => e !== def && !e.dead && !e.hidden && (e.kind === 'monster' || e.kind === 'foe') && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < R), cy = p.y + (def.H || 1.6) * 0.5, puff = (c, n, w, v) => MF.dust(p.x, cy, p.z, n, w, v, new THREE.Color(c), null, 1.4), stun = (e, t) => { e.status.stun = Math.max(e.status.stun || 0, t); if (e.windup && !e.windup.heavy) { e.windup = null; e.st.windup = 0; } };
    emit('float', { text: say || q.name, pos: top, col: '#fff0c0', life: 1700 }); emit('sound', { k: 'hit', pos: p, heavy: 1 }); shake = Math.max(shake, 0.22); if (!def.studio) emit('met', q.id);
    switch (q.id) {
      case 'crack': puff('#e8f4ff', 22, 0.7, 4); def.status.corrode = 6; MF.stagger(def, 1); break; case 'steam': puff('#eef2f5', 46, 1.8, 3.4); [def, ...near(4)].forEach((e) => { e.status.blind = Math.max(e.status.blind || 0, 3); knock(e, dirTo(player, e, new THREE.Vector3()), 3.4, 1.6); }); break;
      case 'through': MF.screenFlash(0.18); stun(def, 1.3); near(7).filter((e) => (e.mt || {}).wet && gms - e.mt.wet < 9000 || MATT && MATT.rain > 0.3 || e.swim).slice(0, 4).forEach((e) => { stun(e, 1); if (FORMS3) FORMS3.bolt('current', p.clone().setY(cy), e.pos.clone().setY(e.pos.y + 0.8), 0.8, 0.12); worldHurt(e, { k: 'meet', d: (e.maxHp || 100) * q.d * 0.7, label: q.name }); }); break;
      case 'set': def.status.freeze = Math.max(def.status.freeze || 0, 2.6); puff('#d8f0ff', 20, 0.6, 1.2); MF.cool(def, 80, true); break; case 'burnoff': puff('#ffb050', 34, 1.4, 6); puff('#5a4a3a', 16, 1.6, 2.4); MF.quake(p.x, p.z, 900, 3); [def, ...near(4)].forEach((e) => { e.status.burn = 4; knock(e, dirTo(def === e ? player : def, e, new THREE.Vector3()), 4, 2); if (e !== def) worldHurt(e, { k: 'meet', d: (e.maxHp || 100) * q.d * 0.6, label: q.name }); }); break;
      case 'bellows': puff('#ff8a30', 30, 1.1, 4.5); MF.heat(def, 900, false, 1); def.status.burn = 8; near(3.6).forEach((e) => { e.status.burn = 4; MF.heat(e, 600, false, 0.6); }); break; case 'rod': MF.screenFlash(0.24); stun(def, 1.6); if (FORMS3) FORMS3.bolt('current', p.clone().setY(p.y + 13), p.clone().setY(cy), 1.6, 0.1); break;
      case 'prism': MF.screenFlash(0.3); def.status.blind = 5; near(9).slice(0, 3).forEach((e) => { e.status.blind = 4; if (FORMS3) FORMS3.bolt('light', p.clone().setY(cy), e.pos.clone().setY(e.pos.y + 1), 0.7, 0.1); worldHurt(e, { k: 'meet', d: (e.maxHp || 100) * q.d * 0.6, label: q.name }); }); break;
      case 'bite': puff('#b8d850', 20, 0.8, 1.8); def.status.corrode = 9; def.status.weaken = Math.max(def.status.weaken || 0, 5); break; case 'glass': puff('#d8f4ea', 16, 0.6, 1); def.glass = gms + 7000; def.status.slow = Math.max(def.status.slow || 0, 4); break; case 'shatter': puff('#e6f6ff', 36, 0.7, 7); def.status.freeze = 0; MF.stagger(def, 1.2); break; case 'pits': puff('#a86a40', 18, 0.7, 1.6); def.status.corrode = 8; break;
    }
    if (def.studio || def.kind === 'remote' || def.practice) return; const cap = (def.maxHp || 100) * 0.28 - (def.metD || 0), d = Math.min(Math.max(0, cap), (def.maxHp || 100) * q.d * (def.type === 'boss' ? 0.6 : 1)); if (d >= 1) { def.metD = (def.metD || 0) + d; setTimeout(() => { if (!def.dead) worldHurt(def, { k: 'meet', d, label: say || q.name }); }, 90); }
  }
  function applyHit(atk, def, s, k, o = {}) {
    if (def.dead || def.ghost) return null; if (atk === player && LAYS && LAYS.live.length && !s.laid && !s.self && SYS().RT.lane(s) === 'body') { const b = LAYS.blow(s); s = b.s; k *= b.m; }
    if (def === player && atk !== player && atk.pos && LAYS && LAYS.live.length && flatDist(atk, player) - (atk.r || 0.5) < 3) LAYS.thorn(atk);
    if (def.kind === 'remote') return atk === player && !s.self ? pvpHit(def, s, k, o) : null;
    const J = nums() ? (o.J ? ' · ' + fmtJ(o.J) + (o.extra ? ' · ' + o.extra : '') : '') : '';
    if (atk === player && !s.self && !s.heal && (def.studio || !def.practice)) met(def, s);
    if (def.studio) { const h = SYS().expectedHit(me, s, def.src, { terrain: terrainHere(def.pos) }) * k * (s._q != null ? s._q : 0.95); STUDIO.took(h); emit('float', { text: (h >= 1 ? Math.round(h) : h.toFixed(1)) + J, pos: def.pos.clone().setY(def.pos.y + (def.H || 1.8)), col: '#fff2c8' }); def.hurt = 0.2; def.hitDir = dirTo(atk, def, new THREE.Vector3()); emit('sound', { k: 'hit', pos: def.pos, kk: 0.3 }); for (const f of (s.fx || [])) if (/^(stun|freeze|slow|shock)$/.test(f)) def.status[f] = 1.4; return { landed: true, dmg: h }; }
    if (def.practice) { if (def.onHit && atk === player) { def.onHit(s, k, o); if (def.thing) { if (!o.quiet) emit('float', { text: fmtJ((o.J || s.joules || 200)), pos: def.pos.clone().setY(def.pos.y + 2.2), col: '#ffd98a' }); emit('sound', { k: 'hit', pos: def.pos, kk: 0.2 }); return { landed: true, dmg: 0 }; } } if (!o.quiet || J) emit('float', { text: 'hit' + J, pos: def.pos.clone().setY(def.pos.y + 2), col: '#ffd98a' }); return { landed: true, dmg: 0 }; }
    const atkSrc = atk === player ? me : atk.src, defSrc = def === player ? me : def.src;
    if ((!atkSrc && o.fixed == null) || !defSrc) return null;
    // (no invulnerable frames: a dodge works only by your body not being where the blow or the thrown thing arrives)
    if (s.self) {
      if (s.heal) { if (atk === player) for (const w in player.wounds) player.wounds[w] = Math.max(0, player.wounds[w] - 30); const h = SYS().expectedHit(atkSrc, s, atkSrc); atk.hp = Math.min(atk.maxHp, atk.hp + h); emit('float', { text: '+' + h + J, pos: atk.pos.clone(), col: '#6bffb8' }); MF.heal(atk); }
      (s.fx || []).forEach((f) => { if (f === 'shield') atk.shield = atk.maxHp * 0.2; else if (f !== 'guard' && f !== 'evade') atk.status[f] = 5; });
      return { landed: true, dmg: 0 };
    }
    if (atk === player && atk.status.blind > 0 && Math.random() < 0.25) { emit('float', { text: 'miss', pos: def.pos.clone(), col: '#999' }); return null; }
    let dmg = o.fixed != null ? o.fixed : SYS().expectedHit(atkSrc, s, defSrc, { terrain: terrainHere(def.pos) }) * k * (atk.status.weaken > 0 ? 0.75 : 1), blocked = 0, tag = '';
    const front = (a, d) => Math.abs(((Math.atan2(a.pos.x - d.pos.x, a.pos.z - d.pos.z) - d.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.2;
    if (def === player && atk !== player && window.ELY_ITEMS && !o.soul) { const gd = window.ELY_ITEMS.guardOf(me); if (gd > 0 && front(atk, player)) { dmg *= 1 - gd; blocked = gd; tag = 'blocked'; } } // a shield takes part of a blow from the front
    if (def === player && holding && atk !== player) {
      const h = holding, hs = h.s;
      // (v43) a shield does nothing against heat that is put inside you. What keeps a soul out is a soul: yours, drawn in tight
      if (o.soul && h.pose) {
        const F = MATT && MATT.field; if (h.keen && gms - h.t0 < 300) { parried(atk); atk.status.stun = Math.max(atk.status.stun || 0, 1.1); MF.stagger(atk, 1); if (F && F.snap) F.snap(atk, player); emit('float', { text: 'thrown back out', pos: atk.pos.clone().setY(atk.pos.y + (atk.H || 1.7) + 0.3), col: '#9fdcff' }); return { landed: false, dmg: 0 }; }
        const need = player.maxMp * (o.heavy ? 0.11 : 0.07), f = SYS().isOwner(me) ? 1 : clamp(player.mp / Math.max(1, need), 0, 1), sh = clamp(0.55 + 0.03 * ((me.level || 1) - (atk.level || 1)) + 0.012 * SYS().flesh(me, 'control'), 0.25, 0.9) * f; if (!SYS().isOwner(me)) player.mp -= need * f;
        dmg *= 1 - sh; blocked = Math.max(blocked, sh); tag = 'your soul keeps out ' + Math.round(sh * 100) + '%'; emit('did', 'blocked'); sweat.control += 3; if (F && F.snap) F.snap(null, player);
      } else {
      if (h.pose && h.keen && gms - h.t0 < 260 && front(atk, player)) { parried(atk); return { landed: false, dmg: 0 }; } // raised at the last moment: turned aside altogether
      if (h.pose && hs.armsguard && front(atk, player) && !SYS().isOwner(me)) { player.stamina -= 13; if (player.stamina <= 0) { player.stamina = 0; holdEnd(); player.status.stun = Math.max(player.status.stun || 0, 0.7); emit('float', { text: 'guard broken', pos: player.pos.clone().setY(player.pos.y + player.H + 0.4), col: '#ff9a7a' }); } }
      if (h.pose && front(atk, player)) { // the guard: the arms take the blow over a longer stopping distance
        const sh = Math.min(0.92, (hs.guard != null ? hs.guard : 0.5) + tr().guard); dmg *= 1 - sh; blocked = Math.max(blocked, sh); tag = 'blocked ' + Math.round(sh * 100) + '%'; emit('did', 'blocked');
        MF.punch(player, _q.set(player.pos.x - atk.pos.x, 0, player.pos.z - atk.pos.z).normalize(), (o.J || blowJ(s)) * 0.3, false);
        if (hs.tech === 'brace' || (hs.mech === 'ward' && hs.guard != null)) { // brace: push back, the striker staggers
          const Eb = norm(hs).E; atk.status.stun = Math.max(atk.status.stun || 0, 0.7); MF.stagger(atk, 0.8);
          knock(atk, dirTo(player, atk, _q), Math.sqrt(2 * Eb / (atk.mass || 70))); MF.shove(atk, _q, Eb); tag += ' · braced';
          if (atk.windup) atk.windup = null;
        }
      } }
      if (h.shield && dmg > 0) { // raw mana at the skin: 1 mana per jpm joules
        const Jb = (o.J || blowJ(s)) * (1 - blocked), need = Jb / (hs.jpm || 50), f = clamp(player.mp / Math.max(1e-6, need), 0, 1);
        player.mp -= need * f; dmg *= 1 - f; MF.ward(player, atk.pos.clone().setY(atk.pos.y + (atk.H || 1.6) * 0.6)); tag = (tag ? tag + ' · ' : '') + 'shield ' + fmtJ(Jb * f);
        if (f < 1) holdEnd();
      }
    }
    if (def.shield > 0) { const ab = Math.min(def.shield, dmg); def.shield -= ab; dmg -= ab; if (ab > 0) MF.ward(def, atk.pos.clone().setY(atk.pos.y + 1)); }
    if (atk === player && def !== player && HABIT && BUILT[def.fam]) dmg *= HABIT.struck(def, s, o.J);
    if (atk === player && def !== player) { dmg = strikePart(def, s, dmg) * (s._q != null ? s._q : s.recipe ? 0.85 : 1); if (!def.engaged && def.kind !== 'pet') dmg = Math.min(dmg, Math.max(0, def.hp - 1)); }
    dmg = Math.round(dmg); if (!(dmg >= 0)) return null; if (def === player && atk !== player && dmg > 0 && FORMS3) setTimeout(() => FORMS3.happen('struck', atk), 60);
    if (def === player && !(enc && enc.foe && enc.foe.engageArgs)) woundMe(dmg);
    lastLoud = gms; emit('sound', { k: 'hit', pos: def.pos, k2: 0, kk: dmg / Math.max(1, def.maxHp) }); if (def !== player && dmg > def.maxHp * 0.06) emit('sound', { k: 'hurt', pos: def.pos, fam: def.fam });
    def.hp -= dmg; def.hurt = 0.25; def.hitDir = dirTo(atk, def, new THREE.Vector3());
    if (def !== player && def.windup && !def.windup.heavy && dmg > def.maxHp * tr().stagger) { def.windup = null; def.atk = Math.max(def.atk || 0, 0.5); emit('float', { text: 'staggered', pos: def.pos.clone().setY(def.pos.y + (def.H || 1.6) + 0.5), col: '#ffd98a' }); }
    MF.wound(def, dmg / Math.max(1, def.maxHp));
    if (def === player && dmg > 0 && !tag) { flow = 0; link = 0; } if (def === player) { sweat.vitality += tag ? 2 : 4; if (tag) sweat.endurance += 1; }
    if (def === player && enc) { enc.taken += dmg; enc.low = Math.min(enc.low == null ? 1 : enc.low, Math.max(0.001, player.hp / player.maxHp)); }
    if (def === player) emit('hurt', dmg);
    emit('float', { text: (tag ? tag + ' · ' : '') + String(dmg) + J, pos: def.pos.clone().setY(def.pos.y + (def.H || 1.6)), col: def === player ? '#ff6b6b' : '#fff2c8' });
    for (const f of (s.fx || [])) {
      if (Math.random() > 0.65 || f === 'guard' || f === 'evade') continue;
      if ((f === 'stun' || f === 'freeze' || f === 'shock') && def.windup && def.windup.heavy) { def.windup = null; emit('float', { text: 'interrupted', pos: def.pos.clone().setY(def.pos.y + 2.4), col: '#ffd98a' }); emit('did', 'interrupt'); }
      def.status[f] = Math.max(def.status[f] || 0, f === 'stun' || f === 'freeze' ? 1.6 : 3);
      if (f === 'drain') { const dr = Math.min(def.mp || 0, (def.maxMp || 0) * 0.15); def.mp -= dr; atk.mp = Math.min(atk.maxMp, atk.mp + dr); }
      if (f === 'blind' && def === player) { MF.screenFlash(0.9); player.wounds.eyes = Math.max(player.wounds.eyes, 7); }
      if (f === 'blind' && def !== player && !(def.lost && def.lost.blind > 1)) def.status.blind = 5;
    }
    if (enc && def === enc.foe && yieldAt(def) && def.hp <= def.maxHp * yieldAt(def)) { def.hp = Math.max(1, def.hp); def.windup = null; emit('float', { text: def.engageArgs.who === 'wren' ? 'she knows you' : 'yields', pos: def.pos.clone().setY(def.pos.y + 2.2), col: '#ffd98a' }); finish('win'); return { landed: true, dmg, blocked }; } // a bout is to the yield
    if (def !== player && def.hp <= 0) kill(def);
    if (def === player && player.hp <= 0) die();
    return { landed: true, dmg, blocked };
  }
  function terrainHere(p) { return DATA().zoneTerrain[G.zoneAt(p.x, p.z)] || 'city'; }
  function kill(t) {
    t.dead = true; t.hp = 0; t.deadT = 0; if (HABIT) HABIT.dead(t); MF.fall(t); emit('sound', { k: 'fall', pos: t.pos, fam: t.fam });
    if (locked === t) setTarget(null);
    if (enc && enc.foe === t) finish('win');
  }
  function die() {
    if (player.dead) return;
    if (enc && enc.foe && enc.foe.engageArgs && /^(spar|duel|law)$/.test(enc.foe.engageArgs.kind)) { const lawK = enc.foe.engageArgs.kind; player.hp = Math.max(1, player.maxHp * 0.4); if (enc.foe.kind === 'remote') emit('pvp', { k: 'yield', to: enc.foe.id }); finish('lose'); emit('yield', { kind: lawK }); return; } // a bout ends when you yield, not when you die
    player.dead = true; player.st.dead = true; player.hp = 0; if (LAYS) LAYS.clear();
    if (enc) finish('lose');
    emit('died', {});
  }
  function tame() {
    if (!enc || !locked || locked !== enc.foe || locked.type === 'boss' || locked.kind !== 'monster') return;
    if (locked.hp / locked.maxHp > 0.25) { emit('toast', 'Wear it down below a quarter of its health first.'); return; }
    finish('tamed');
  }
  let settling = null; // the last fight has to be written down before the next one begins
  /* v32: thirty metres apart and it is over. One that began from further off than that (a long shot) lasts until you have been close, or to seventy */
  const FAR = 30; function tooFar(e) { const d = flatDist(e, player); if (enc) enc.near = Math.min(enc.near == null ? 1e9 : enc.near, d); if (d < (enc && enc.near < FAR - 4 ? FAR : 70)) { if (enc && enc.near < FAR - 4 && d > FAR - 8 && !enc.warned) { enc.warned = 1; emit('toast', 'You are getting away: at 30 m the fight is over.'); } if (enc && d < FAR - 12) enc.warned = 0; return false; } return true; }
  async function finish(result) {
    const e = enc; if (!e) return; enc = null; queued = null;
    if (e.foe && e.foe.kind === 'foe') { const f = e.foe; setTimeout(() => endBout(f), 2200); } // a sparring partner bows out; the monk goes back to his place
    const log = { enc: e.id, result, casts: e.casts, taken: Math.round(e.taken), dur: Math.round(performance.now() - e.t0), pet: e.pet, phys: Math.round(e.phys || 0), low: +(e.low == null ? 1 : e.low).toFixed(3), world: MATT ? MATT.record(e) : null, woven: e.woven };
    if (e.foe) { e.foe.engaged = false; if (result !== 'win') { e.foe.cool = e.foe.kind === 'remote' ? 4 : 8; if (result === 'tamed') { e.foe.dead = true; e.foe.hidden = true; e.foe.model.visible = false; } } }
    emit('combat', { on: false });
    const settle = Promise.resolve(emit('resolve', log)); settling = settle; const r = await settle; if (settling === settle) settling = null;
    if (result === 'tamed' && r && r.tamedFailed && e.foe) { e.foe.dead = true; }
    if (r && r.me) { Object.assign(me, r.me); refreshSkills(); refreshPet(); }
  }
  function respawn(at) {
    const p = at || CAMP.home() || nearestWell(); if (LANDS && !G.isHome(p.x, p.z)) LANDS.prime(p.x, p.z + 3); player.pos.set(p.x, G.height(p.x, p.z + 3) + 1, p.z + 3); player.vel.set(0, 0, 0);
    player.dead = false; player.st.dead = false; player.hp = Math.max(1, Math.round(player.maxHp * 0.3)); player.mp = fresh() * 0.5; locked = null; emit('target', null);
  }
  function nearestWell() {
    const known = (me.kit && me.kit.wells) || [];
    const wells = [G.place('well')].concat(G.WORLD_PLACES.concat(G.OUTER_PLACES).filter((p) => p.kind === 'well' && known.includes(p.id)));
    return wells.sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
  }

  /* ───── monsters: spawned from the server's scouting list; each one engaged becomes a checked encounter ───── */
  const monsters = new Map();
  function addMonster(sp) {
    if (monsters.has(sp.id)) return;
    const zone = DATA().region.zones.find((z) => (z.monsters || []).some((m) => m.name === sp.n));
    const md = sp.md || zone && zone.monsters.find((m) => m.name === sp.n); if (!md) return;
    const fam = DATA().families[sp.n] || 'beasts';
    const src = SYS().monster(md, sp.L, sp.t, 0);
    const e = makeEntity({ id: sp.id, kind: 'monster', name: sp.n, level: sp.L, type: sp.t, fam, spawn: sp, src, model: fam === 'humanoid' ? M.humanoid(me.kit && me.kit.look, me.species) : M.beast(sp.n, fam, md.c, sp.t), r: SIZE2[fam] ? SIZE2[fam][0] : fam === 'humanoid' ? 0.5 : (fam === 'ents' ? 1.1 : fam === 'wolves' ? 0.8 : 0.6) * (sp.t === 'boss' ? 2.2 : sp.t === 'micro' ? 0.5 : 1), H: SIZE2[fam] ? SIZE2[fam][1] : fam === 'humanoid' ? 1.8 : (fam === 'ents' ? 4.5 : 1.6) * (sp.t === 'boss' ? 2.3 : sp.t === 'micro' ? 0.5 : 1) });
    Object.assign(e, statsFor(src));
    const kg = fam !== 'humanoid' && window.ELY_MATTER && window.ELY_MATTER.KG[fam]; if (!kg) e.mass = 70; else e.mass = kg * Math.pow(sp.t === 'boss' ? 2.3 : sp.t === 'micro' ? 0.5 : 1, 3);
    e.pos.set(sp.x, G.height(sp.x, sp.z), sp.z); e.home = { x: sp.x, z: sp.z }; e.wander = { x: sp.x, z: sp.z, t: 0 };
    e.model.userData.ent = e; e.model.traverse((m) => { m.userData.ent = e; });
    monsters.set(sp.id, e); return e;
  }
  function clearMonsters(keep) { for (const [id, e] of monsters) { if (keep && keep(e)) continue; if (locked === e) setTarget(null); freeModel(e.model); entities.splice(entities.indexOf(e), 1); monsters.delete(id); } }
  function freeModel(o) { if (!o) return; scene.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); }
  /* foes that are not wild beasts: sparring monks, duel opponents, storm beasts */
  function endBout(f) { if (!f || f.gone) return; f.gone = true; if (locked === f) setTarget(null); const i = entities.indexOf(f); if (i >= 0) { entities.splice(i, 1); freeModel(f.model); } if (f.stands) { f.stands.hidden = false; f.stands.model.visible = true; } }
  /* a bout on the mat: the monk himself steps out to fight you, and nobody is deleted while the server is still answering */
  async function startBout(i, src) {
    if (enc || player.dead) return false; const n = npcs.find((x) => x.id === 'monk' + i), d = G.place('dojo'), y = G.height(d.x, d.z) + 0.2;
    player.pos.set(d.x, y, d.z - 5.4); player.vel.set(0, 0, 0); player.yaw = 0; yawCam = Math.PI; pitch = 0; lastLook = performance.now();
    const f = spawnFoe(src, 'spar', { kind: 'spar', monk: i }); f.stands = n || null; f.pos.set(d.x, y, d.z + 1.8); f.yaw = f.vyaw = Math.PI; f.home = { x: d.x, z: d.z }; if (n) { n.hidden = true; n.model.visible = false; }
    return bout(f);
  }
  async function bout(f) { setTarget(f); let ok = false; try { ok = await engage(f); } catch (e) { console.error(e); } if (!ok) endBout(f); return ok; }
  function spawnFoe(src, kind, args, o = {}) {
    const isBeast = !!src.monster;
    const model = o.model ? o.model : isBeast ? M.beast(src.alias, src.fam || 'wolves', src.col, src.body || src.monster) : M.humanoid((src.kit && src.kit.look) || null, src.species || 'Human');
    const e = makeEntity({ id: 'foe:' + kind, kind: 'foe', name: src.alias, level: src.level, type: src.monster || 'player', fam: isBeast ? (src.fam || 'wolves') : 'humanoid', src, model, H: o.H || (isBeast ? 1.6 : 1.8), r: o.r || 0.5 });
    Object.assign(e, statsFor(src)); e.engageArgs = args; e.mass = isBeast ? 400 : G.bodyOf(src.species).mass;
    const a = player.yaw; e.pos.set(player.pos.x + Math.sin(a) * 10, 0, player.pos.z + Math.cos(a) * 10); e.pos.y = G.height(e.pos.x, e.pos.z);
    e.home = { x: e.pos.x, z: e.pos.z }; e.wander = { x: e.pos.x, z: e.pos.z, t: 99 }; model.userData.ent = e; model.traverse((m) => { m.userData.ent = e; });
    return e;
  }
  const _dead = new THREE.Vector3();
  function ai(e, dt) {
    if (e.dead) { e.deadT += dt; const stay = e.kind === 'monster' && !e.studied && !SYS().isOwner(me) ? 60 : 0.4; if (e.deadT < 3 && !e.hidden && e.deadT < stay + 0.1) { if (e.slide > 0 || !e.onGround || e.model.userData.flying) stepBody(e, _dead.set(0, 0, 0), 0, dt); e.model.position.set(e.pos.x, e.pos.y - (e.sunkV || 0), e.pos.z); } if (e.deadT > stay) e.model.position.y -= dt * 0.6; { e.st.dying = clamp(e.deadT / 0.75, 0, 1); const q = clamp((e.deadT - 0.12) / 0.62, 0, 1), side = e.fallSide || (e.fallSide = Math.random() < 0.5 ? 1 : -1); e.model.rotation.z = /^(ents|vines|serpents|swarms)$/.test(e.fam) ? (e.fam === 'ents' ? 0.5 * q * q * side : 0) : side * (q < 1 ? 1.35 * q * q : 1.35 - Math.sin(Math.min(1, (e.deadT - 0.74) / 0.28) * Math.PI) * 0.1); } if (e.deadT > stay + 3) { e.hidden = true; e.model.visible = false; } return; }
    for (const k in e.status) if (e.status[k] > 0) { e.status[k] -= dt; if (k === 'burn') e.hp -= e.maxHp * 0.04 * dt; if (k === 'poison') e.hp -= e.maxHp * 0.03 * dt; }
    if (e.hp <= 0 && !e.dead) { kill(e); return; }
    if (e.cool > 0) e.cool = Math.max(0, e.cool - dt); if (e.beat > 0) e.beat = Math.max(0, e.beat - dt);
    if (e.st.recoil > 0) e.st.recoil -= dt;
    let toP = new THREE.Vector3(player.pos.x - e.pos.x, 0, player.pos.z - e.pos.z), d = toP.length();
    const engaged = enc && enc.foe === e, fam = e.fam, sp = (FAM_SPEED[fam] ?? 5) * CAMP.speedK(e) * (e.status.slow > 0 || e.status.shock > 0 ? 0.6 : 1) * (e.status.freeze > 0 ? 0 : 1), range = fam === 'humanoid' ? (e.closeIn ? 2.2 : Math.min(e.stands ? 7 : 14, PHYS().reach(e.src) * 0.85)) : (FAM_RANGE[fam] || 3);
    if (HABIT) HABIT.tick(e, dt, engaged); const appetite = e.spawn && e.spawn.king ? 1 : HABIT ? HABIT.aggro(e) : 1;
    const fake = engaged ? fooled(e, d, dt) : null; e.fool = fake ? { x: fake.x, z: fake.z } : null;
    const knows = !fake && d < 60 && perceives(e, d, engaged ? 45 : (AGGRO[e.type] || 18) * CAMP.aggroK(e)), unseen = false;
    if (engaged) { // it goes for where it last knew you to be; lost, it casts about and strikes at sounds that are not there
      if (knows) { e.last = { x: player.pos.x, z: player.pos.z }; e.lostT = 0; }
      else if (fake) { e.last = { x: fake.x, z: fake.z }; e.castT = 1; e.lostT = 0; toP = new THREE.Vector3(fake.x - e.pos.x, 0, fake.z - e.pos.z); d = toP.length(); }
      else { e.lostT = (e.lostT || 0) + dt; e.castT = (e.castT || 0) - dt; const near = !e.last || Math.hypot(e.last.x - e.pos.x, e.last.z - e.pos.z) < 1.6; if (near && e.castT <= 0) { const a = e.yaw + (Math.random() - 0.5) * 3.4, r = 2.5 + Math.random() * 4; e.last = { x: e.pos.x + Math.sin(a) * r, z: e.pos.z + Math.cos(a) * r }; e.castT = 1.1; }
        const real = d; toP = new THREE.Vector3(e.last.x - e.pos.x, 0, e.last.z - e.pos.z); d = toP.length(); if (e.lostT > 1 && e.lostT - dt <= 1) emit('float', { text: 'it has lost you', pos: e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.5), col: '#9fd0ff' }); if (real > 25 && e.lostT > 8) { finish('flee'); return; } }
    }
    let want = new THREE.Vector3();
    if (!engaged && !player.dead && e.kind === 'monster' && !e.cool && !(HAMLET && HAMLET.step) && knows && d < (AGGRO[e.type] || 18) * CAMP.aggroK(e) * appetite && CAMP.aggroK(e) > 0 && !enc) { emit('sound', { k: 'growl', pos: e.pos, fam }); engage(e); } // v6-camp: night hunters see further; nothing comes into firelight
    if (engaged && !player.dead) {
      const stunned = e.status.stun > 0 || e.status.freeze > 0;
      if (stunned || e.grabbed) { if (e.windup || e.act) ATTK.cancel(e); }
      else if (ATTK.tick(e, dt, unseen)) { /* the attack has the body */ }
      else {
        e.st.windup = 0; e.st.punch = null; const A = ATTK.wants(e), R = ATTK.reach(e, A), n = toP.clone().normalize(); e.atk = (e.atk || 0) - dt;
        if (unseen) { /* it lost you: it stands and listens */ }
        else if (d > R[1] * 0.92) want.copy(n); // it goes to where its next attack begins from
        else if (d < R[0] * 1.05 && fam !== 'ents') { want.copy(n).multiplyScalar(-0.8); e.backT = (e.backT || 0) + dt; }
        else if (e.atk > 0.2 && fam !== 'ents') { e.sideT = (e.sideT || 0) - dt; if (e.sideT <= 0) { e.sideT = 1.2 + Math.random() * 1.4; e.side = Math.random() < 0.5 ? -1 : 1; } want.set(-n.z * e.side * 0.42, 0, n.x * e.side * 0.42); }
        if (e.atk <= 0 && !unseen && (d >= R[0] && d <= R[1] || e.backT > 1.2)) { e.backT = 0; if (ATTK.begin(e, d)) e.atk = Math.max(0.3, SYS().RT.foeGcdMs(e.agi || 13) / 1000 * 0.55 - 0.3) * (e.angry ? 0.7 : 1); }
      }
      if (fam === 'vines') want.set(0, 0, 0);
      if (tooFar(e)) { finish('flee'); return; }
    } else if (!e.engaged) {
      if (e.act || e.st.tk || e.rec > 0 || e.st.open) { ATTK.cancel(e); e.st.open = 0; }
      // wander near home
      if (!(HABIT && HABIT.idle(e, dt, want, d))) {
      e.wander.t -= dt;
      if (e.wander.t <= 0) { e.wander.t = 3 + Math.random() * 6; const a = Math.random() * 6.28, r = Math.random() * 14; e.wander.x = e.home.x + Math.cos(a) * r; e.wander.z = e.home.z + Math.sin(a) * r; }
      const w = new THREE.Vector3(e.wander.x - e.pos.x, 0, e.wander.z - e.pos.z); if (w.length() > 1) want.copy(w.normalize().multiplyScalar(0.35)); }
      if (e.beat > 0) want.copy(toP).normalize().multiplyScalar(-1.1); // it has had enough of what you threw at the other one
      if (fam === 'vines') want.set(0, 0, 0);
    }
    if (e.kind === 'monster') CAMP.shy(e, want); // v6-camp: beasts keep away from fire
    // it commits: for the last third of a wind-up it can no longer turn, so stepping aside works
    if (engaged && !unseen) { if (!(e.windup && e.windup.lock) && !e.act && !(e.rec > 0)) e.yaw = lerpAngle(e.yaw, Math.atan2(toP.x, toP.z), 1 - Math.exp(-10 * dt)); } else if (want.lengthSq() > 0.001) e.yaw = lerpAngle(e.yaw, Math.atan2(want.x, want.z), 1 - Math.exp(-5 * dt));
    if (e.grounded > 0) e.grounded -= dt; const fly = e.model.userData.flying && !(e.grounded > 0);
    if (fam === 'rollers') e.slope = G.height(e.pos.x + Math.sin(e.yaw), e.pos.z + Math.cos(e.yaw)) - G.height(e.pos.x, e.pos.z);
    const drop = stepBody(e, want, sp, dt, { fly, hover: fly ? 5 + Math.sin(gms / 700) : 0 }); if (!fly && drop > G.SAFE_IMPACT) { const fd = Math.min(e.maxHp * 0.35, G.impactDamage(e.mass || 70, drop)); worldHurt(e, { k: 'fall', d: fd, J: 0.5 * (e.mass || 70) * drop * drop }); if (engaged) enc.phys = (enc.phys || 0) + fd; }
    e.st.speed = Math.hypot(e.vel.x, e.vel.z);
    // two bodies cannot stand in one place: they meet, and the lighter one gives more ground
    if (!fly && !player.dead && fam !== 'swarms') {
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, dd = Math.hypot(dx, dz) || 0.01, min = (e.r || 0.5) + player.r + (fam === 'wolves' || fam === 'raptors' ? 0.35 : 0.1);
      if (dd < min && Math.abs(e.pos.y - player.pos.y) < 2) { const k = min - dd, share = player.mass / (player.mass + (e.mass || 100)), ux = dx / dd, uz = dz / dd; e.pos.x += ux * k * share; e.pos.z += uz * k * share; player.pos.x -= ux * k * (1 - share); player.pos.z -= uz * k * (1 - share);
        const vr = (e.vel.x - player.vel.x) * ux + (e.vel.z - player.vel.z) * uz; if (vr < 0) { e.vel.x -= ux * vr * share; e.vel.z -= uz * vr * share; player.vel.x += ux * vr * (1 - share); player.vel.z += uz * vr * (1 - share); } }
    }
  }
  /* a foe's blow, physically: a beast lunges and its weight goes into you; a ranged foe throws something real (or uses its school as you would) */
  const LUNGE = { wolves: 6, raptors: 7, ents: 2, swarms: 3, malformed: 5, humanoid: 3.5 };
  const HEAD = { wolves: 0.15, raptors: 0.15, ents: 0.06, swarms: 0.5, malformed: 0.15, humanoid: 0.04 }; // share of the body behind the bite or blow
  function strike(e, w) {
    const d = flatDist(e, player), range = (e.fam === 'humanoid' ? PHYS().reach(e.src) : (FAM_RANGE[e.fam] || 3)) * 1.15;
    const ranged = !w.melee && (e.fam === 'humanoid' || e.fam === 'serpents' || e.fam === 'wyverns' || e.fam === 'vines');
    const E = blowJ(w.s) * (w.heavy ? 1.6 : 1), toP = dirTo(e, player, new THREE.Vector3());
    if (FORMS3 && FORMS3.stops(e.pos, player.pos, E)) { emit('float', { text: 'your wall takes it', pos: player.pos.clone().setY(player.pos.y + 2.2), col: '#bfe3ff' }); MF.dust((e.pos.x + player.pos.x) / 2, e.pos.y + 1, (e.pos.z + player.pos.z) / 2, 10, 0.6, 1.6, new THREE.Color('#77717f'), null, 0.6); emit('sound', { k: 'hit', pos: e.pos }); return; }
    if (ranged) { if (e.lostT > 0) { emit('float', { text: 'at nothing', pos: e.pos.clone().setY(e.pos.y + 2), col: '#999' }); return; } return throwAt(e, w, E); }
    // melee: the lunge, then contact
    const vl = (LUNGE[e.fam] || 4) * (w.heavy ? 1.3 : 1);
    knock(e, _q.set(Math.sin(e.yaw), 0, Math.cos(e.yaw)), vl);
    const ang = Math.abs(((Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z) - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < range + 0.6 && ang < 1.3) {
      const r = applyHit(e, player, w.s, w.heavy ? 1.3 : 1, { J: E });
      if (r && !r.dodged) {
        const p = (HEAD[e.fam] || 0.1) * (e.mass || 100) * vl;
        knock(player, toP, clamp(p / player.mass, 0.4, 8) * (1 - (r.blocked || 0)), w.heavy ? 1.5 : 0.4);
        MF.punch(player, toP, E, w.heavy);
      }
    } else { emit('float', { text: player.rollT > 0 ? 'dodged' : 'evaded', pos: player.pos.clone().setY(player.pos.y + 2), col: '#bfe3ff' }); if (player.rollT > 0 || performance.now() - (player.rolledAt || 0) < 700) {
      emit('did', 'dodged'); // slipped at the last moment: the world slows, your breath returns, and it is open to you
      slowUntil = performance.now() + 260; player.stamina = Math.min(player.maxSta, player.stamina + 30); e.status.stun = Math.max(e.status.stun || 0, 0.9); MF.stagger(e, 0.9);
      emit('float', { text: 'opening!', pos: e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.4), col: '#9fe6ff' }); } }
    if (w.heavy) shake = 0.4;
  }
  function throwAt(e, w, E) {
    const s = w.s, sc = s.school, from = MF.hand(e, new THREE.Vector3());
    const land = (ent, v, m) => { if (player.dead) return; const r = applyHit(e, player, s, w.heavy ? 1.3 : 1, { J: m ? 0.5 * m * v * v : E }); if (r && !r.dodged && m) knock(player, dirTo(e, player, _q), clamp(m * v / player.mass, 0.2, 6) * (1 - (r.blocked || 0))); return r; };
    if (e.fam === 'vines') { MF.thrown(from, player, 'thorn', 0.05, 32, land); return; }
    if (e.fam === 'serpents') { MF.thrown(from, player, 'glob', 0.08, 15, (ent, v, m) => { const r = land(ent, v, m); if (r && r.landed) MF.toxin(player, 0.4); }); return; }
    if (e.fam === 'wyverns') { MF.thrown(from, player, 'glob', 0.2, 20, (ent, v, m) => { const r = land(ent, v, m); if (r && r.landed) MF.heat(player, 650); }); return; }
    if (MATT && /^(Thermal|Electromagnetic|Kinetic)$/.test(sc)) setTimeout(() => { if (!player.dead && enc && enc.foe === e) MATT.foeCast({ Thermal: 'heat', Electromagnetic: EMK(e), Kinetic: 'launch' }[sc], E * 0.5, e); }, 260); // their magic is bound by the same world
    switch (sc) {
      case 'Electromagnetic': MF.arc(e, player, E); land(); return;
      case 'Thermal': { const r = land(); if (r && r.landed) MF.heat(player, 300 + Math.min(900, E / (0.05 * 3500))); return; }
      case 'Chemistry': { const r = land(); if (r && r.landed) MF.corrode(player, 0.5); return; }
      case 'Antimatter': MF.annihilate(MF.center(player, _q), E); land(); return;
      case 'Manipulation': MF.snuff(player); if (castState && castState.s.charge) { castState = null; emit('float', { text: 'your cast is scrambled', pos: player.pos.clone().setY(player.pos.y + 2.4), col: '#d46bff' }); } land(); return;
      default: { const m = clamp(2 * E / 576, 0.3, 8); MF.thrown(from, player, 'stone', m, Math.sqrt(2 * E / m), land); } // a stone, thrown hard
    }
  }

  const STUDIO = createStudio({ scene, player, ground: groundAt, get MATT() { return MATT; }, entities, makeEntity, freeModel, stepBody, setTarget: (t) => setTarget(t), setView: (y, p2, d) => { yawCam = y; pitch = p2 * 0.4; }, cast: (s) => { castState = null; ready.body = ready.soul = 0; queued = null; cast(-1, false, Object.assign({ id: 'imp', improv: true, lv: 1 }, s)); }, monster: () => SYS().monster({ name: 'Straw', moves: [['—', 0]], school: 'Kinetic' }, me.level || 1, 'normal', 0), camera });
  /* v20: how foes attack (world/attacks3d.js). What the ground shows is what lands. */
  const FOE_COL = (e) => e.fam === 'wyverns' ? [new THREE.Color('#fff0a8'), new THREE.Color('#ff5a18')] : [new THREE.Color('#ffffff'), new THREE.Color(SCHOOL_COL[(e.src && e.src.affinity) || 'Thermal'] || '#ff9a4a')];
  const ATTK = createAttacks({ scene, player, ground: groundAt, emit, MF, knock, flatDist, MATT: null, souls: () => (MATT && MATT.field.thread ? MATT.field : null), colOf: FOE_COL, shakeIt: (k) => { shake = Math.max(shake, k); },
    foresight: (e) => (BODY() ? BODY().foresight(me, e.agi) : 1), gesture: window.ELY_WEAVE ? (e) => createGesture({ player: e, me }) : null,
    gap: { moves: (e) => SYS().skills(e.src).filter((x) => !x.self && !x.hold && !x.weapon && x.kind !== 'sense' && x.kind !== 'move') },
    hit(e, a, k) {
      const s = a.s, E = blowJ(s) * (a.heavy ? 1.6 : 1); if (FORMS3 && FORMS3.stops(e.pos, player.pos, E)) { emit('float', { text: 'your wall takes it', pos: player.pos.clone().setY(player.pos.y + 2.2), col: '#bfe3ff' }); emit('sound', { k: 'hit', pos: e.pos }); return; }
      const r = applyHit(e, player, s, k * 1.1, { J: E, soul: a.A.cast === 'place', heavy: a.heavy }), toP = dirTo(e, player, new THREE.Vector3()); if (!r || r.dodged) return; const cast = a.A.cast, sc = cast === 'place' && e.bySoul || s.school;
      if (cast) { if (e.fam === 'wyverns' || sc === 'Thermal') MF.heat(player, 650, false, 0.6); else if (e.fam === 'serpents') MF.toxin(player, 0.4); else if (sc === 'Chemistry') MF.corrode(player, 0.5); else if (sc === 'Antimatter') MF.annihilate(MF.center(player, _q).clone(), Math.min(E, 2e4)); knock(player, toP, clamp(Math.sqrt(E) / 40, 0.6, 5) * (1 - (r.blocked || 0)), 0.4); }
      else { const v = (LUNGE[e.fam] || 4) * (a.heavy ? 1.4 : 1); knock(player, toP, clamp((HEAD[e.fam] || 0.1) * (e.mass || 100) * v / player.mass, 0.6, 8) * (1 - (r.blocked || 0)), a.heavy ? 1.5 : 0.4); MF.punch(player, toP, E, a.heavy); if (a.heavy) shake = Math.max(shake, 0.4); }
    },
    dodged(e, over) {
      emit('float', { text: over ? 'over it' : player.rollT > 0 ? 'dodged' : 'evaded', pos: player.pos.clone().setY(player.pos.y + 2), col: '#bfe3ff' });
      if (over || player.rollT > 0 || performance.now() - (player.rolledAt || 0) < 700) { emit('did', 'dodged'); slowUntil = performance.now() + 260; player.stamina = Math.min(player.maxSta, player.stamina + 14); e.recPlus = 0.6; emit('float', { text: 'opening!', pos: e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.4), col: '#9fe6ff' }); }
    },
    throwAt(e, a, kind, b) { // what is thrown goes where the ground said, not after you
      if (kind === 'place') { const sk = e.bySoul || a.s.school; if (MATT && MATT.field.put) MATT.field.put(e, b.x, b.z, b.r, sk, blowJ(a.s)); emit('sound', { k: 'weave', pos: { x: b.x, y: groundAt(b.x, b.z), z: b.z }, fam: { Thermal: 'heat', Chemistry: 'react', Antimatter: 'annihilate' }[sk] || 'mana', zone: 'hit', kk: 0 }); if (MATT && sk === 'Thermal') MATT.foeCast('heat', blowJ(a.s) * 0.5, e, new THREE.Vector3(b.x, groundAt(b.x, b.z), b.z)); return; }
      const sc = e.fam === 'serpents' ? 'Chemistry' : a.s.school, E = blowJ(a.s) * (a.heavy ? 1.6 : 1), spot = { pos: new THREE.Vector3(b.t === 'line' ? player.pos.x : b.x, 0, b.t === 'line' ? player.pos.z : b.z), H: 1.6, r: 0.4, vel: new THREE.Vector3(), status: {}, ghost: true }; if (b.t === 'line') { const L = clamp(flatDist(e, player), 2, b.L); spot.pos.x = e.pos.x + Math.sin(b.y) * L; spot.pos.z = e.pos.z + Math.cos(b.y) * L; } spot.pos.y = groundAt(spot.pos.x, spot.pos.z);
      const from = MF.hand(e, new THREE.Vector3()), T = Math.max(0.12, b.at), D0 = Math.max(1, from.distanceTo(spot.pos)); if (kind === 'fall') { from.copy(spot.pos).setY(spot.pos.y + 9); }
      if (kind === 'fall' && FORMS3) { FORMS3.bolt({ Thermal: 'heat', Electromagnetic: EMK(e), Kinetic: 'launch', Chemistry: 'react', Antimatter: 'annihilate', Manipulation: 'disrupt' }[sc] || 'launch', from, spot.pos, 1.7); }
      else if (FORMS3) FORMS3.bolt({ Thermal: 'heat', Electromagnetic: EMK(e), Kinetic: 'launch', Chemistry: 'react', Antimatter: 'annihilate', Manipulation: 'disrupt' }[sc] || 'launch', from, MF.center(spot, new THREE.Vector3()), 1, T);
      if (MATT && /^(Thermal|Electromagnetic|Kinetic)$/.test(sc)) setTimeout(() => { if (!player.dead && enc && enc.foe === e) MATT.foeCast({ Thermal: 'heat', Electromagnetic: EMK(e), Kinetic: 'launch' }[sc], E * 0.5, e, spot.pos); }, T * 1000);
    } });
  /* the ground under a coming blow: a red wedge that fills as the wind-up runs out */
  const tellG = new THREE.CircleGeometry(1, 28, Math.PI / 2 - 1.3, 2.6).rotateX(-Math.PI / 2).rotateY(Math.PI), tellM = [0.16, 0.34].map((o) => new THREE.MeshBasicMaterial({ color: '#ff3b2e', transparent: true, opacity: o, depthWrite: false, depthTest: false, fog: false })), tell = tellM.map((m) => { const q = new THREE.Mesh(tellG, m); q.visible = false; q.renderOrder = 5; scene.add(q); return q; });
  function tellTick() {
    const e = enc && enc.foe, w = e && !e.dead && e.windup, melee = w && !w.A && (w.melee || !['humanoid', 'serpents', 'wyverns', 'vines'].includes(e.fam)); tell.forEach((q) => { q.visible = !!melee; }); if (!melee) return;
    const R = (e.fam === 'humanoid' ? 2.8 : (FAM_RANGE[e.fam] || 3) * 1.15 + 0.6), k = clamp(1 - w.t / w.t0, 0.02, 1);
    tell.forEach((q, i) => { q.position.set(e.pos.x, e.pos.y + 0.12, e.pos.z); q.rotation.y = e.yaw; q.scale.setScalar(R * (i ? k : 1)); tellM[i].color.set(w.heavy ? '#ff2a1a' : '#ff8a3a'); });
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
    if (window.ELY_REALM) { const sh = G.WORLD_PLACES.find((p) => p.id === 'shrine-edge'); out.push({ kind: 'sun', x: sh.x + 5, z: sh.z + 5, r: 3, label: 'Turn your face to the sun', act: () => emit('vow', 'sun') }); }
    for (const n of npcs) out.push({ kind: 'npc', ent: n, x: n.pos.x, z: n.pos.z, r: 3.2, label: 'Talk to ' + n.name, act: () => emit('talk', n.talk) }); // the ones who teach and sell; the rest are in realm3d.js
    for (const s of stones) out.push({ kind: 'stone', x: s.x, z: s.z, r: 2.2 + s.obj.userData.r, label: 'Lift the ' + fmtKg(s.kg) + ' stone', act: () => emit('lift', s) });
    if (window.ELY_ARTS) out.push({ kind: 'rack', x: G.place('training').x - 7, z: G.place('training').z + 9, r: 3, label: 'Take arms from the rack', act: () => emit('menu', 'arms') });
    for (const p of G.CITY_PLACES) if (p.door && p.w) out.push({ kind: 'door', place: p, x: p.door[0], z: p.door[1], r: 3.5, label: 'Enter ' + p.name, act: () => emit('enter', p) });
    for (const p of G.WORLD_PLACES) {
      if (p.kind === 'guild') out.push({ kind: 'door', place: p, x: p.door[0], z: p.door[1], r: 3.5, label: 'Enter the ' + p.name, act: () => emit('enter', p) });
      else if (p.kind === 'tablet') out.push({ kind: 'tablet', place: p, x: p.x, z: p.z, r: 3.5, label: 'Read ' + p.name.toLowerCase(), act: () => emit('discover', p) });
      else if (p.kind === 'shrine') out.push({ kind: 'shrine', place: p, x: p.x, z: p.z, r: 4, label: 'Kneel at the ' + p.name, act: () => emit('discover', p) });
      else if (p.kind === 'cache') out.push({ kind: 'cache', place: p, x: p.x, z: p.z, r: 2.8, label: 'Gather', act: () => emit('discover', p) });
      else if (p.kind === 'well') out.push({ kind: 'well', place: p, x: p.x, z: p.z, r: 4, get label() { return known.has(p.id) ? 'Go down the well' : 'Drink from the ' + p.name; }, act: () => emit(known.has(p.id) ? 'well' : 'discover', p) });
    }
    { const p = G.place('well'); out.push({ kind: 'well', place: p, x: p.x, z: p.z, r: 4, get label() { return ((me.kit || {}).wells || []).length ? 'Go down the well' : null; }, act: () => emit('well', p) }); }
    out.push({ kind: 'pagoda', x: G.PEAK.x, z: G.PEAK.z + 13, r: 6, label: 'Speak to Azarius', act: () => emit('talk', 'azarius') });
    return out;
  }
  const INTER = [];
  let storyT = 0;
  /* what a storm does to a body: a share of its health, more for a finer soul. It does not kill you; what finds you afterwards might */
  /* what a king does (v43): stand in a storm with your soul spread out, and it breaks on you before it reaches whoever is under it. As wide as half your range, and as strong as your soul is large */
  function shelterOf() { if (!holding || !holding.pose || !STORM.active || boarded() || !SYS().isOwner(me) && player.mp <= 0) return null; const R = clamp((PHYS().reach(me) || 10) * 0.5, 4, 30); return { x: player.pos.x, z: player.pos.z, R, s: clamp(0.35 + 0.012 * SYS().flesh(me, 'capacity') + 0.008 * (me.level || 1), 0.35, 0.85) }; }
  function shelterAt(e) { let k = 0; const see = (q) => { if (!q) return; const d = Math.hypot(q.x - e.pos.x, q.z - e.pos.z); if (d <= q.R) k = Math.max(k, q.s * (1 - 0.4 * d / q.R)); }; see(shelterOf()); for (const r of remotes.values()) if (r.shelter && performance.now() - r.shelter.at < 1200) see({ x: r.pos.x, z: r.pos.z, R: r.shelter.R, s: r.shelter.s }); if (k > 0 && e !== player && !e.dead && !e.kept) { e.kept = 1; setTimeout(() => { e.kept = 0; }, 9000); emit('float', { text: 'sheltered', pos: e.pos.clone().setY(e.pos.y + (e.H || 1.7) + 0.3), col: '#9fdcff' }); } return k; }
  let shelT = 0, shelN = 0;
  function shelterTick(dt) { const q = shelterOf(); if (!q) return; if (!SYS().isOwner(me)) player.mp = Math.max(0, player.mp - player.maxMp * 0.06 * dt); sweat.range += 1.2 * dt; sweat.capacity += dt; if (MATT && MATT.field.thread) MATT.field.thread(player, { f: 1, ring: q.R, to: () => new THREE.Vector3(player.pos.x, player.pos.y + 0.7, player.pos.z), c: _sc.set('#b58cff').clone() }); if (remotes.size && (shelT -= dt) <= 0) { shelT = 0.5; emit('pvp', { k: 'shelter', R: +q.R.toFixed(1), s: +q.s.toFixed(2) }); } }
  const STORM = createStorm({ scene, HQ, ground: groundAt, player, MF, emit, sky: SKY, knock, shakeIt: (v) => { shake = Math.max(shake, v); }, sound: (o) => emit('sound', o), bodies: () => [player].concat(entities.filter((e) => !e.dead && e.pos && e.maxHp && e !== player)), harm(e, f, why, floor) {
    f *= 1 - shelterAt(e); if (e === player) { if (player.dead || STUDIO && STUDIO.on || boarded()) return; const k = SYS().delicate(me) * (Math.hypot(player.pos.x + 420, player.pos.z + 20) < 120 && !enc ? 0.35 : 1), d = Math.min(player.hp - Math.max(1, player.maxHp * (floor || 0)), player.maxHp * f * k); if (soulT + 400 < gms) soulAt(player, () => player.pos, 0, 'storm', { T: 0.8, R: 1.4 }); if (d < 0.5) return; player.hp -= d; emit('hurt', Math.round(d)); return; }
    const kin = e.kind === 'storm' || e.fam === 'malformed' ? 0 : /^(ents|stags)$/.test(e.fam) ? 1.4 : /^(swarms|rollers)$/.test(e.fam) ? 0.6 : 1; if (!kin || e.kind === 'remote' || e.kind === 'dummy') return; MF.stagger(e, 0.5); if (enc && enc.foe === e) return; e.hp = Math.max(1, e.hp - e.maxHp * f * kin); } });
  const HAMLET = window.ELY_STORY && opt.mode === 'play' ? createHamlet({ me, scene, G, M, player, ground: groundAt, emit, npc, addCollider, INTER, spawnFoe, bout, endFoe: endBout, MF, sky: SKY, storm: STORM, shakeIt: (v) => { shake = Math.max(shake, v); }, knock, sound: (o) => emit('sound', o) }) : null;
  INTER.push(...interactables());
  if (window.ELY_ARTS) { // the yard's rack: one of each, standing
    const t = G.place('training'), rk = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#5a4028', roughness: 0.95, flatShading: true }), bar = (w, h2, d, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h2, d), wood); q.position.set(x, y, z); q.castShadow = true; rk.add(q); };
    bar(3.4, 0.08, 0.1, 0, 1.15, 0); bar(3.4, 0.08, 0.34, 0, 0.12, 0.08); bar(0.1, 1.3, 0.1, -1.7, 0.6, 0); bar(0.1, 1.3, 0.1, 1.7, 0.6, 0);
    Object.keys(ELY_ARTS.KIT).forEach((k, i) => { const q = I3.weaponModel(ELY_ARTS.KIT[k]), r = ELY_ARTS.KIT[k], up = /axe|hammer/.test(k) ? 0.75 : /spear|staff/.test(k) ? 0.95 : k === 'bow' ? 0.85 : 0.95; if (k === 'shield') { q.rotation.x = Math.PI / 2 - 0.15; q.position.set(-1.45 + i * 0.41, 0.52, 0.2); } else { q.rotation.z = /sword|dagger/.test(k) ? -Math.PI / 2 : Math.PI / 2; q.position.set(-1.45 + i * 0.41, /sword|dagger/.test(k) ? 1.22 : up, 0.12); } rk.add(q); });
    rk.position.set(t.x - 7, G.height(t.x - 7, t.z + 9), t.z + 9); rk.rotation.y = Math.PI * 0.75; scene.add(rk);
  }
  const corpseEntry = { kind: 'corpse', x: 0, z: 0, r: 3, label: null, act: () => { const e = corpseEntry.of; if (!e || e.studied) return; e.studied = true; e.deadT = 0; player.st.crouch = 1; setTimeout(() => { player.st.crouch = 0; }, 1600); emit('study-body', { fam: e.fam, name: e.name }); } }; INTER.push(corpseEntry);
  const DIG = createDig({ scene, G, player, me, terrain, inter: INTER, emit, lights: { sun, hemi } }); // digging (dig.js): pits, heaps, the pose, finds
  // v6-camp: camps and the body's heat (camp.js)
  const CAMP = createCamp({ scene, G, player, me, inter: INTER, emit, dig: DIG, combat: () => !!enc, bodies: () => { const o = []; for (const r of remotes.values()) o.push(r.pos); if (pet) o.push(pet.pos); return o; } });
  const HABIT = createHabits({ player, me, emit, MF, entities, flatDist, ground: groundAt, shake: (v) => { shake = Math.max(shake, v); }, rain: () => (MATT ? MATT.rain : 0), sensing: () => sensed.size > 0, cancel: (e) => ATTK.cancel(e) }), BUILT = SIZE2;
  /* v14: the matter of the world. What it does to a body, whoever set it going. */
  const MATT = window.ELY_MATTER ? createMatter({ scene, G, player, me, HQ, soulOf: (e, at, E, live, R) => SOULS && SOULS.manifest(e, at, E, { R, live, key: 'tie' + e.id, T: 0.4 }), ground: groundAt, solidAt, entities, emit, mark: (m) => REALM && !boarded() && REALM.leave(m), MF, trees: TREES, camera, active: () => enc, hurt: worldHurt }) : null; if (MATT && MATT.loose.rise) HEAP = MATT.loose.rise;
  /* v34: a handful of something real has met somebody */
  function touched(e, h, d, top) {
    if (e.fam === 'swarms' && h.dv) h.dv *= 0.2; // it closes up again behind whatever went through it
    if (e.studio && h.k === 'eyes') STUDIO.saw && STUDIO.saw(h);
    const M0 = window.ELY_WORK.M[h.m] || {}, far = e === player ? 0 : flatDist(e, player), say = (t, col) => { if (far < 40) emit('float', { text: t, pos: top, col: col || '#e8dcc4' }); }, once = (k, ms) => { const q = e.told = e.told || {}; if (gms - (q[k] || -1e9) < ms) return false; q[k] = gms; return true; };
    if (h.k === 'eyes') { let s = h.s; if ((e.st.guard || 0) > 0.5) s *= 0.2; if (s < 0.25) return true; const was = Math.max(0, e.status.blind || 0); e.status.blind = Math.min(6, Math.sqrt(was * was + s * s)); if (e.status.blind > 0.7 && once('eyes', 900)) { say((M0.name || 'dirt') + ' in ' + (e === player ? 'your' : 'its') + ' eyes · ' + e.status.blind.toFixed(1) + ' s', '#ffe3a0'); emit('sound', { k: 'hurt', pos: e.pos, fam: e.fam }); if (e !== player && e.status.blind > 1.2) { ATTK.cancel(e); e.windup = null; e.st.windup = 0; e.lostT = Math.max(e.lostT || 0, 0.01); MF.stagger(e, 0.5); } emit('did', 'world:eyes'); } if (e === player) emit('grit', { s: e.status.blind, col: M0.col }); return true; }
    if (h.k !== 'eyes' && !(e.practice && !e.studio)) { const kn = { flame: { mech: 'heat', boom: 1 }, light: { mech: 'light' }, ice: { mech: 'launch', made: 'ice' }, snow: { mech: 'launch', made: 'ice' }, water: { mech: 'launch', made: 'water' }, iron: { mech: 'launch', made: 'iron' }, glass: { mech: 'launch', made: 'glass' }, sand: { mech: 'launch', made: 'sand' }, stone: { mech: 'launch' } }[h.m] || (h.k === 'burnt' ? { mech: 'heat' } : h.k === 'wet' ? { mech: 'launch', made: 'water' } : null); if (kn && once('met' + h.m, 350)) met(e, { recipe: kn }); } // hot on cold, wet on hot: what they do to each other they do however they got there
    if (h.k === 'gust') { if (h.dv > 0.3) knock(e, _q.set(h.nx, 0, h.nz), Math.min(8, h.dv), h.dv > 4 ? 0.6 : 0); return true; }
    if (h.k === 'wet') { (e.mt = e.mt || {}).wet = gms; return true; } if (h.k === 'stuck') return true;
    if (h.k === 'choke') { if (e === player) return true; if (h.v > 0.45) { e.status.slow = Math.max(e.status.slow || 0, 0.5); if (once('choke', 4000)) say('it cannot breathe in that', '#cfc6b4'); } return true; }
    if (h.k === 'chill') { if (h.v > 1.5) e.status.slow = Math.max(e.status.slow || 0, 1.2); return true; }
    if (h.thru && once('thru', 2500)) say('it goes between them: try something that spreads', '#cfc6b4');
    if (h.dv > 0.25) { knock(e, _q.set(h.nx, 0, h.nz), Math.min(9, h.dv), h.big && h.dv > 2 ? 1 : 0); if (h.big && h.dv > 1.6) { MF.stagger(e, 0.7); e.status.stun = Math.max(e.status.stun || 0, 0.6); } }
    if (h.big || !h.heat && !h.own_fire && h.J > 60 && once('thud', 120)) emit('sound', { k: 'hit', pos: e.pos, heavy: h.J > 1500 ? 1 : 0, kk: Math.min(1, h.J / 4000) }); (e.mt = e.mt || {})[{ ground: 'earth', loam: 'earth', mud: 'earth', clay: 'earth', peat: 'earth', gravel: 'earth', stone: 'earth' }[h.m] || h.m || 'earth'] = gms;
    const pile = e.piled = e.piled || { d: 0 }; pile.d += h.d; if (pile.d < 0.5) return true; h.d = pile.d; pile.d = 0; h.label = h.k === 'burnt' ? (h.heat ? (h.q > 63 ? 'boiled' : h.q > 20 ? 'scalded' : 'reddened') + ', ' + Math.round((37 + h.q) / 5) * 5 + ' °C' : h.own_fire ? 'burning' : h.fire ? 'burned' : 'scorched') + ' · ' + fmtJ(h.J) : (M0.name || 'matter') + (h.zone === 'head' || h.zone === 'eyes' ? ' to the head' : h.zone === 'legs' ? ' to the legs' : '') + ' · ' + fmtJ(h.J); h.dv = 0; if (h.zone === 'legs' && h.d > 6) e.status.slow = Math.max(e.status.slow || 0, 1.5);
    worldHurt(e, { k: 'told', d: h.d, J: h.J, label: h.label }); return true;
  }
  /* v35: what potential, force, acid and a hand on the soul do to a body (elysium-field.js worked it out) */
  function done(e, h, top) {
    const mine = h.own === player.id, once = (k, ms) => { const q = e.told = e.told || {}; if (gms - (q[k] || -1e9) < ms) return false; q[k] = gms; return true; }, say = (t, col) => { if (e === player || flatDist(e, player) < 40) emit('float', { text: t, pos: top, col: col || '#e8dcc4' }); };
    const stop = (all) => { if (e === player) { if (castState && castState.s.recipe) { castState = null; say('your cast falls apart', '#c6a8ff'); } return; } const w = e.windup || e.act; if (w && (all || !(w.s && w.s.phys))) { ATTK.cancel(e); e.windup = null; e.st.windup = 0; if (once('stop', 900)) { say('interrupted', '#ffd98a'); emit('did', 'interrupt'); } } };
    const pile = (d, label, gap) => { const q = e.piles = e.piles || {}, z = q[h.k] = q[h.k] || { d: 0, t: -1e9 }; z.d += d; const go = () => { z.q = 0; if (z.d < 0.5 || e.dead) return; z.t = gms; const n = z.d; z.d = 0; worldHurt(e, { k: 'told', d: n, J: h.J, label }); }; if (!gap || gms - z.t >= gap && z.t > 0) return go(); if (!z.t || z.t < 0) z.t = 1; if (!z.q) { z.q = 1; setTimeout(go, gap); } };
    if (!e.practice || e.studio) { const kn = { volt: { mech: 'current' }, acid: { mech: 'react' }, venom: { mech: 'toxin' }, shove: h.back || !(h.dv > 2) ? null : { mech: 'press', dir: h.pin > 0.4 ? 'down' : 'away' } }[h.k]; if (kn && once('met' + h.k, 500)) met(e, { recipe: kn }); }
    if (h.k === 'volt') { if (h.lock > 0.12) { e.status.stun = Math.max(e.status.stun || 0, h.lock); stop(true); MF.stagger(e, Math.min(1, h.lock)); } if (e === player) { shake = Math.max(shake, 0.3); MF.screenFlash(0.2); } pile(h.d, 'lightning' + (h.wet > 0.4 ? ', and wet' : '') + ' · ' + fmtJ(h.J)); return; }
    if (h.k === 'shove') { if (h.back) { knock(player, _q.set(h.nx, 0, h.nz), h.dv, 0); if (h.dv > 1.5 && once('back', 4000)) say('it pushes back', '#cfd8e6'); return; } if (h.dv > 0.05 || h.up > 0.05) { knock(e, _q.set(h.nx, 0, h.nz), Math.max(0.001, h.dv), Math.max(0, h.up)); if (h.v > 4) { MF.stagger(e, 0.7); stop(true); } } if (h.pin > 0.25) { e.vel.x *= 1 - h.pin * 0.8; e.vel.z *= 1 - h.pin * 0.8; e.status.slow = Math.max(e.status.slow || 0, 0.25); if (h.pin > 0.6) { e.status.stun = Math.max(e.status.stun || 0, 0.22); stop(true); if (once('pin', 2500)) say('it cannot move', '#cfd8e6'); } } pile(h.d, 'force · ' + fmtJ(h.J), 260); return; }
    if (h.k === 'acid') { if (h.on) { if (once('acid', 2500)) { say('it eats', '#c6ff5a'); emit('sound', { k: 'hurt', pos: e.pos, fam: e.fam }); } e.status.corrode = Math.max(e.status.corrode || 0, 4); return; } pile(h.d, 'acid', 420); return; }
    if (h.k === 'venom') { if (h.on) { if (once('venom', 3000)) say('it is in the blood', '#c8a0ff'); return; } if (h.left > 0) e.status.slow = Math.max(e.status.slow || 0, 0.3); pile(h.d, 'poison', 700); return; }
    if (h.k === 'soul') {
      if (h.out > 0 && e.maxMp > 0) { const q = Math.min(e.mp || 0, e.maxMp * h.out); e.mp = (e.mp || 0) - q; if (mine && e !== player) player.mp = Math.min(player.maxMp, player.mp + q * 0.6); if (e !== player && once('drain', 900)) say('its mana comes away', '#9fdcff'); }
      if (h.in > 0 && e === player && h.mine) player.mp = Math.min(player.maxMp, player.mp); if (h.shake > 0.12 || h.full > 0.2) { if (once('shake', 1600)) { MF.snuff(e); stop(true); if (h.shake > 0.4 || h.full > 0.5) e.status.stun = Math.max(e.status.stun || 0, 0.6); } } if (h.still > 0.3) { stop(false); if (once('still', 3000)) say(e === player ? 'something holds your soul' : 'its soul is held', '#c6a8ff'); }
      if (h.slack > 0.1) { e.status.weaken = Math.max(e.status.weaken || 0, 1); e.status.slow = Math.max(e.status.slow || 0, 0.4); if (h.slack > 0.45 && once('slack', 6000)) { e.status.stun = Math.max(e.status.stun || 0, 1.4); stop(true); MF.stagger(e, 1); say('its body goes slack', '#c6a8ff'); } } if (h.d > 0) pile(h.d, 'the soul · ' + fmtJ(h.J), 260); return;
    }
    // mend: the body goes back to the shape the soul remembers, and the flesh for it comes from somewhere
    if (e.kind === 'remote') { const q = e.sent = (e.sent || 0) + h.hp; if (q > 0.5 && once('sendheal', 300)) { emit('pvp', { k: 'mend', to: e.id, hp: +q.toFixed(1) }); e.sent = 0; } if (once('mended', 1200)) say('mending', '#7affc7'); return; }
    const k = e === player ? Math.min(1, 0.35 + player.stamina / Math.max(1, player.maxSta)) : 1, got = Math.min(h.hp * k, Math.max(0, e.maxHp - e.hp)); e.hp = Math.min(e.maxHp, e.hp + h.hp * k); if (e === player) { player.stamina = Math.max(0, player.stamina - 45 * h.hp / Math.max(1, player.maxHp)); const W0 = player.wounds, wk = Object.keys(W0).filter((q) => W0[q] > 0), own = h.part && wk.includes(h.part) ? [h.part] : wk; own.forEach((q) => { W0[q] = Math.max(0, W0[q] - 160 * h.hp / Math.max(1, player.maxHp) / own.length * h.clear); }); player.crook = (player.crook || 0) + h.bad; if (player.crook > player.maxHp * 0.05) { player.crook = 0; const q = h.part && h.part in W0 ? h.part : 'ribs'; W0[q] = Math.max(W0[q] || 0, 14); say('it heals crooked: keep still', '#ffb56b'); } else if (h.clear < 0.5 && once('blur', 2500)) say('you are moving: the shape blurs', '#ffe3a0'); }
    const z = e.healed = e.healed || { d: 0 }; z.d += got; if (z.d >= 1 && once('hpup', 600)) { emit('float', { text: '+' + Math.round(z.d), pos: top, col: '#6bffb8' }); z.d = 0; }
  }
  /* a picture made of light: whatever hunts by sight goes for it, until it has bitten nothing */
  function fooled(e, d, dt) {
    const F = MATT && MATT.field && MATT.field.figures; if (!F || !F.length || e.fam === 'wolves' || e.fam === 'ents' || e.fam === 'vines' || e.fam === 'swarms' || e.status.blind > 0 || d < 1.6 + (e.r || 0.5) || d < (NOSE[e.fam] || 0) || d < (FEELS[e.fam] || 0)) return null;
    let b = null, bd = 24; for (const f of F) { if (e.wise === f.w.id) continue; const q = Math.hypot(f.x - e.pos.x, f.z - e.pos.z); if (q < bd) { bd = q; b = f; } } if (!b) return null; if (bd < (e.r || 0.5) + 1.6) { e.near = (e.near || 0) + dt; if (e.near > 2.2) { e.near = 0; e.wise = b.w.id; emit('float', { text: 'there is nothing there', pos: e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.5), col: '#ffe9a0' }); return null; } } return b;
  }
  function worldHurt(e, h) {
    const d = Math.max(0, Math.round(h.d)), top = e.pos.clone().setY(e.pos.y + (e.H || 1.6) + 0.2); if (e === player && SYS().isOwner(me)) return;
    if (/^(volt|shove|acid|venom|soul|mend)$/.test(h.k)) return done(e, h, top);
    if (/^(eyes|gust|wet|stuck|choke|chill|matter|burnt)$/.test(h.k) && touched(e, h, d, top)) return;
    if (h.dv) { knock(e, _q.set(h.nx, 0, h.nz), Math.min(9, h.dv), h.dv > 2 ? 1 : 0); MF.stagger(e, 0.7); if (h.dv > 1.5) e.status.stun = Math.max(e.status.stun || 0, 0.7); emit('sound', { k: 'hit', pos: e.pos, heavy: 1 }); }
    if (h.k === 'shock' && h.J > 20) { e.status.stun = Math.max(e.status.stun || 0, Math.min(1.6, 0.5 + h.J / 200)); if (e.windup) { e.windup = null; e.st.windup = 0; } }
    if (!d) return; emit('float', { text: d + ' · ' + (h.label || { slam: 'into something hard · ' + fmtJ(h.J), fall: 'the fall · ' + fmtJ(h.J), fire: 'burning', rock: 'crushed · ' + fmtJ(h.J), shock: 'current · ' + fmtJ(h.J), tree: 'felled on · ' + fmtJ(h.J) }[h.k]), pos: top, col: e === player ? '#ff6b6b' : '#ffb56b' });
    e.hurt = 0.2; e.hitDir = e.hitDir || new THREE.Vector3(1, 0, 0);
    if (e === player) { if (player.dead || (BOARD && (BOARD.on || BOARD.falling))) return; player.hp -= d; if (enc) enc.taken += d; emit('hurt', d); if (h.dv) shake = Math.max(shake, 0.35); if (player.hp <= 0) die(); return; }
    if (e.studio) { STUDIO.took(h.d); return; } if (e.kind === 'remote') { emit('pvp', { k: 'hit', to: e.id, d, J: Math.round(h.J || 0), fx: e.status.blind > 0.8 ? ['blind'] : [], n: h.label || 'matter' }); e.hp = Math.max(1, e.hp - d); return; }
    const mine = enc && enc.foe === e; if (!mine) { const was = e.hp; e.hp = Math.max(1, e.hp - d); if (e.kind === 'monster' && was > 1 && e.hp <= 1 && enc) { e.cool = 25; e.beat = 6; emit('float', { text: 'it has had enough: it goes', pos: top, col: '#9fd0ff' }); } else if (e.kind === 'monster' && !e.engaged && !enc && !(e.cool > 0) && !player.dead) engage(e); return; }
    e.hp -= d; MF.wound(e, d / Math.max(1, e.maxHp)); emit('did', 'world:' + h.k);
    if (yieldAt(e) && e.hp <= e.maxHp * yieldAt(e)) { e.hp = Math.max(1, e.hp); e.windup = null; finish('win'); } else if (e.hp <= 0) kill(e);
  }
  ART3 = ARTS ? createArts({ scene, player, ground: groundAt, solidAt, entities, emit, me, land: flown, lost: (a, far) => { refreshSkills(); emit('sound', { k: 'land', pos: player.pos }); if (far) emit('toast', 'Someone brings your ' + a.rec.form + ' back to you.'); } }) : null;
  const GEST = window.ELY_WEAVE ? createGesture({ player, me }) : null;
  SOULS = createSouls({ scene, player, me, HQ, isOwner: (c) => SYS().isOwner(c) });
  LAYS = window.ELY_LAY ? createLay({ scene, G, player, me, ground: groundAt, MF, emit, mark: (m) => REALM && !STUDIO.on && !boarded() && REALM.leave(m), hit: hitT, knock, entities, getTarget: () => (locked && !locked.dead ? locked : player), techAgi: (e) => (e.src && SYS().stats(e.src).agi) || 13, quake: (k) => { shake = Math.max(shake, k); }, keys, dieNow: () => die(), remoteFoe: () => (enc && enc.foe.kind === 'remote' ? enc.foe : null), soul: soulAt }) : null;
  const FORMS3 = window.ELY_WEAVE ? createForms({ mark: (m) => REALM && !STUDIO.on && !boarded() && REALM.leave(m), lay: () => LAYS, soul: (at, E, k, o) => soulAt(player, at, E, k || (typeof at === 'function' ? 'f' : 'at' + Math.round(at.x / 3) + ',' + Math.round(at.z / 3)), o), gesture: GEST, scene, player, me, HQ, ground: groundAt, MF, emit, MATT, hit: hitT, strike: applyHit, knock, aimAt, solidAt, falloff, entities,
    tell: (b, life) => { if (remotes.size) emit('pvp', { k: 'build', b, life }); }, fightId: () => (enc ? enc.id : null),
    freed: (s, was, t) => { if (!enc || was === enc.id || t && t !== enc.foe) return; if (s.improv && s.recipe) { enc.woven = enc.woven || {}; const js = JSON.stringify(s.recipe); let h = 5381; for (let i = 0; i < js.length; i++) h = Math.imul(h, 33) ^ js.charCodeAt(i); s.id = 'r:' + (h >>> 0).toString(36); if (Object.keys(enc.woven).length < 16) enc.woven[s.id] = s.recipe; } enc.casts.push({ t: Math.round(performance.now() - enc.t0), s: s.id, h: 1 }); } // it was set before this fight began
  }) : null; if (FORMS3) FLOOR = FORMS3.floor;
  const BODY = () => window.ELY_BODY, WEAVE = createWeave({ scene, ground: groundAt, HQ });
  if (window.ELY_REALM && opt.mode === 'play') REALM = createRealm({ scene, G, player, me, ground: groundAt, emit, npc, addCollider, removeCollider, INTER, makeEntity, MF, entities, knock, DIG, MATT, trees: TREES, forms: FORMS3, sneak: () => sneaking, lays: () => LAYS, foe: () => enc ? { enc: enc.id, foe: enc.foe } : null,
    dropEntity(e, keep) { if (locked === e) setTarget(null); const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); if (!keep) freeModel(e.model); }, hurtMe(n, why) { if (player.dead || SYS().isOwner(me)) return; player.hp -= n; emit('hurt', n); emit('float', { text: '−' + n + ' ' + why, pos: player.pos.clone().setY(player.pos.y + 2), col: '#ff6b6b' }); if (player.hp <= 0) die(); },
    call: (a, o, q) => Promise.resolve(emit('realmCall', [a, o, q])), land: (rev, id) => Promise.resolve(emit('realmLand', [rev, id])) });
  if (opt.mode === 'play') LANDS = createLands({ scene, G, HQ, player, emit, terrainMat, VCOL, addCollider, removeCollider, TREES, PROPS, INTER, dropNpc, kit: () => me.kit || {}, view: () => viewFar, light: () => daylight, wind: (x, z) => { const M2 = window.ELY_MATTER; return M2 && M2.wind ? M2.wind(x, z, Date.now()).U : 2.5; },
    rail: (...q) => RIDE && RIDE.rail(...q, INTER), unrail: (id) => RIDE && RIDE.unrail(id),
    npc: (...q) => { const e = npc(...q); e.inter = { kind: 'npc', ent: e, x: e.pos.x, z: e.pos.z, r: 3.2, label: 'Talk to ' + e.name, act: () => emit('talk', e.talk) }; INTER.push(e.inter); return e; },
    regrown: (L) => { if (REALM && REALM.felled) REALM.felled(L); },
    king: { on(st) { const L = window.ELY_LANDS, K = L && L.king(st.p.land); if (st.king && entities.includes(st.king) || !K || !L.kingUp(me.kit || {}, K.land, Date.now())) return; st.king = addMonster({ id: 'king:' + K.land, n: K.name, L: K.L, t: 'boss', x: K.x, z: K.z, king: K.land, md: K.def }); if (st.king && !st.said) { st.said = 1; emit('king', K); } }, off(st) { const e = st.king; if (!e || e.engaged) return; st.king = null; st.said = 0; if (monsters.get(e.id) === e) { if (locked === e) setTarget(null); freeModel(e.model); const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); monsters.delete(e.id); } } } });
  G.drawn = LANDS ? groundAt : null;
  const LIFE = createLife({ scene, G, player, HQ, ground: groundAt, inter: INTER, emit, combat: () => !!enc, light: () => daylight });
  if (opt.mode === 'play') { RIDE = createRide({ scene, G, player, ground: groundAt, emit, horse: LIFE.horse, busy: () => !!enc || boarded() || !!(HAMLET && HAMLET.step), kit: () => me.kit || {}, call: () => emit('horse', { x: Math.round(player.pos.x), z: Math.round(player.pos.z) }) }); G.PASSES.forEach((p) => RIDE.rail('in:' + p.id, p.x - p.dx * 150 + p.dz * 7, p.z - p.dz * 150 + p.dx * 7, Math.atan2(p.dx, p.dz), INTER)); }
  function fmtKg(kg) { return kg >= 1000 ? (kg / 1000) + ' t' : kg + ' kg'; }
  function interact() { if (promptFor && promptFor.act) promptFor.act(); }

  /* ───── people against people (v22): anyone may strike anyone. You work out the harm you do and say so; they take it on their own body, with their own guard.
     The realm checks who may fight whom: twenty levels apart, the dragon comes down instead. ───── */
  let lastPvp = 0;
  function armLite() { const I = window.ELY_ITEMS; if (!I) return undefined; const q = (i) => (i ? { form: i.form, mat: i.mat, L: i.L, w: i.w, t: i.t } : null), m = I.equipped(me, 'main'), o = I.equipped(me, 'off'); return m || o ? [q(m), q(o)] : undefined; }
  function pvpHit(def, s, k, o) {
    if (def.party && me.kit && me.kit.party && def.party === me.kit.party.id) return null; // not your own party
    if (me.kit && me.kit.side === 'sun' && !def.engaged && G.zoneAt(player.pos.x, player.pos.z) === 'city') { wrath(def); return null; } // you answered the other one
    def.hurt = 0.25; def.hitDir = dirTo(player, def, new THREE.Vector3()); if (!def.engaged) { if (enc && enc.foe.kind !== 'remote') { if (locked !== def) return null; finish('flee'); } // a wide swing at a beast is not a declaration of war; choosing a person is
      if (!enc && def.cool > 0 && gms - (def.saidT || -1e9) > 1500) { def.saidT = gms; emit('toast', 'It is only just over. Again in ' + Math.ceil(def.cool) + ' s.'); }
      if (!enc && !(def.cool > 0) && !def.engaging) { emit('toast', 'You strike at ' + def.name + '.'); engage(def).then((ok) => { if (ok && remotes.get(def.id) === def) pvpHit(def, s, k, o); }); } else if (enc && gms - (def.saidT || -1e9) > 4000) { def.saidT = gms; emit('toast', 'You are already fighting ' + enc.foe.name + '.'); } return { landed: true, dmg: 0 }; }
    if (!enc || enc.foe !== def) return null; const dmg = Math.max(1, Math.round(SYS().expectedHit(me, s, def.src, { terrain: terrainHere(def.pos) }) * k * (player.status.weaken > 0 ? 0.75 : 1) * (s._q != null ? s._q : s.recipe ? 0.85 : 1)));
    emit('pvp', { k: 'hit', to: def.id, d: dmg, J: Math.round(o.J || 0), fx: (s.fx || []).slice(0, 3), n: s.label || s.name }); emit('sound', { k: 'hit', pos: def.pos, kk: dmg / Math.max(1, def.maxHp) }); def.hp = Math.max(1, def.hp - dmg); MF.wound(def, dmg / Math.max(1, def.maxHp));
    emit('float', { text: String(dmg) + (o.J && nums() ? ' · ' + fmtJ(o.J) : ''), pos: def.pos.clone().setY(def.pos.y + 1.9), col: '#fff2c8' }); return { landed: true, dmg };
  }
  function soulsOfOthers() { const F = MATT && MATT.field; if (!F || !F.thread) return; for (const r of remotes.values()) { const q = r.soulGo; if (q) { const f = (performance.now() - q.t0) / q.ms; if (f >= 1 || r.dead || r.hidden) { F.letGo(r, q.hold); if (r.gest) r.gest.go(0); r.soulGo = null; } else F.thread(r, { f, r: q.r, ring: q.ring, take: q.take, c: q.c, to: () => (q.to ? q.to.pos.clone().setY(q.to.pos.y + 1.1) : q.at) }); } else if (r.shelter && performance.now() - r.shelter.at < 900) F.thread(r, { f: 1, ring: r.shelter.R, to: () => r.pos.clone().setY(r.pos.y + 0.7) }); } }
  function pvp(m) { // what someone else's body says to yours
    if (!m) return; const r = remotes.get(m.id); if (m.k === 'dragon') { if (r && !DRG.mine) DRG.wake(r, false, +m.on === 2); if (r && m.to === me.id) emit('dragon', { k: 'yours', foe: r.name }); return; } if (!r) return;
    if (m.k === 'act') { const ms = clamp(+m.ms || 400, 120, 4000); if (m.shape && r.model.userData.arms) { r.arts = r.arts || createArts({ scene, player: r, ground: groundAt, solidAt, entities: [], emit: () => {}, me: {}, land: () => {}, lost: () => {} }); r.arts.begin({ shape: String(m.shape), castMs: ms }); setTimeout(() => r.arts.hit(), ms); } else r.st.cast = 0.4; emit('sound', { k: 'whoosh', pos: r.pos }); return; }
    if (m.k === 'shelter') { r.shelter = { R: clamp(+m.R || 0, 0, 30), s: clamp(+m.s || 0, 0, 0.85), at: performance.now() }; return; }
    if (m.k === 'reach') { const n = (v, a, b, d) => { v = +v; return isFinite(v) ? clamp(v, a, b) : d; }, p = Array.isArray(m.p) && m.p.length === 3 && m.p.every((x) => isFinite(+x)) ? new THREE.Vector3(+m.p[0], +m.p[1], +m.p[2]) : null; if (!p || p.distanceTo(r.pos) > 90 || boarded()) return; // their soul, going where they send it
      r.soulGo = { t0: performance.now(), ms: n(m.ms, 100, 6000, 500), hold: n(m.hold, 0.2, 12, 0.3), at: p, to: m.on === me.id ? player : null, r: n(m.r, 0.1, 3, 0.35), ring: n(m.ring, 0, 9, 0), take: !!m.take, c: new THREE.Color(/^#[0-9a-f]{6}$/i.test(m.c || '') ? m.c : '#d6dde8') };
      if (/^[a-z]{3,8}$/.test(m.g || '') && r.model.userData.arms && window.ELY_WEAVE) { r.gest = r.gest || createGesture({ player: r, me: {} }); r.gest.begin({ recipe: { mech: 'press' }, text: 'x (moving: ' + m.g + ')' }, r.soulGo.ms); } return; }
    if (m.k === 'realm') { if (REALM) REALM.soon(); return; }
    if (m.k === 'soul') { if (SOULS && Array.isArray(m.p) && m.p.length === 3 && m.p.every((x) => isFinite(+x)) && !boarded()) { const at = new THREE.Vector3(+m.p[0], +m.p[1], +m.p[2]); if (at.distanceTo(r.pos) < 80) SOULS.manifest(r, at, 0, { key: r.id + 's', R: clamp(+m.R || 1, 0.3, 8) }); } return; }
    if (m.k === 'build') { const b = m.b || {}; if (FORMS3 && !boarded() && /^(bridge|stairs|platform|dome)$/.test(b.form) && [b.x, b.z, b.a, b.L, b.h, b.w].every((x) => isFinite(+x)) && Math.hypot(b.x - r.pos.x, b.z - r.pos.z) < 30) FORMS3.raise({ form: b.form, x: +b.x, z: +b.z, a: +b.a, L: clamp(+b.L, 0, 46), h: clamp(+b.h, 0, 22), w: clamp(+b.w, 0.5, 7), stuff: /^[a-z]{3,6}$/.test(b.stuff || '') ? b.stuff : 'stone', col: /^#[0-9a-f]{6}$/i.test(b.col || '') ? b.col : undefined }, { life: clamp(+m.life || 20, 2, 120) }); return; }
    if (m.k === 'work') { if (MATT && !boarded() && m.r && typeof m.r === 'object') MATT.show(m, r); return; }
    if (m.k === 'lay') { if (LAYS && m.r && typeof m.r === 'object' && window.ELY_LAY.el(m.r) && !boarded()) { const q = window.ELY_LAY.keep(m.r, { mech: m.r.mech, energy: clamp(+m.r.energy || 1, 1, 1e7), lasts: +m.r.lasts }); if (/^#[0-9a-f]{6}$/i.test(m.r.col || '')) q.col = m.r.col; if (q.at !== 'me' && q.at !== 'blade') LAYS.begin(q, q.energy, r); } return; }
    if (m.to !== me.id) return;
    if (m.k === 'mend') { if (!player.dead && flatDist(r, player) < 30 && gms - (r.mendT || -1e9) > 250) { r.mendT = gms; const q = clamp(+m.hp || 0, 0, player.maxHp * 0.06); player.hp = Math.min(player.maxHp, player.hp + q); if (gms - (r.mendS || -1e9) > 1500) { r.mendS = gms; emit('float', { text: r.name + ' is mending you', pos: player.pos.clone().setY(player.pos.y + 2.1), col: '#6bffb8' }); } } return; }
    if (m.k === 'hit') {
      const now = performance.now(); if (boarded() || player.dead || now - lastPvp < 110 || Math.abs((r.level || 1) - (me.level || 1)) >= 20 || flatDist(r, player) > 60) return; lastPvp = now; if (paused) emit('attacked', r);
      if (enc && enc.foe.kind !== 'remote') finish('flee'); if (!enc) { if (!r.engaging) emit('toast', r.name + ' attacks you.'); engage(r); } if (player.rollT > 0) { emit('float', { text: 'dodged', pos: player.pos.clone().setY(player.pos.y + 1.9), col: '#9fe0ff' }); return; }
      applyHit(r, player, { id: 'pvp', name: String(m.n || 'blow').slice(0, 30), p: 1, mp: 0, phys: 1, fx: (Array.isArray(m.fx) ? m.fx : []).filter((f) => /^(stun|slow|shock|burn|bleed|weaken|blind|freeze)$/.test(f)).slice(0, 3) }, 1, { fixed: clamp(+m.d || 0, 0, player.maxHp * 0.5), J: clamp(+m.J || 0, 0, 1e7) });
      knock(player, dirTo(r, player, new THREE.Vector3()), 2.4); emit('pvp', { k: 'hp', to: r.id, hp: +(player.hp / player.maxHp).toFixed(3) });
    } else if (m.k === 'hp') { r.hpK = clamp(+m.hp || 0, 0, 1); if (r.maxHp) r.hp = Math.max(1, Math.round(r.maxHp * r.hpK)); } else if (m.k === 'yield') { r.hpK = 0.4; if (enc && enc.foe === r) { emit('float', { text: 'yields', pos: r.pos.clone().setY(r.pos.y + 2.2), col: '#ffd98a' }); finish('win'); } }
    else if (m.k === 'parry') { player.status.stun = Math.max(player.status.stun || 0, 0.9); emit('float', { text: 'turned aside', pos: player.pos.clone().setY(player.pos.y + 2), col: '#ffe9b0' }); castState = null; }
  }
  /* Azarius (world/dragon3d.js): whoever broke his rule in the City has him to deal with. Outside it he comes past once, to be sure you noticed. */
  const DRG = createDragon({ scene, G, perch: drag, ground: groundAt, player, MF, emit, quake: (x, z) => { MF.quake(x, z, 14000, 5); shake = Math.max(shake, 0.6); },
    hit(k, id, from) { const e = { kind: 'azarius', name: 'Azarius', pos: from.clone(), status: {}, mass: 9000, H: 3, yaw: Math.atan2(player.pos.x - from.x, player.pos.z - from.z), st: {} };
      const o = applyHit(e, player, { id: 'azarius', name: 'Azarius', p: 1, mp: 0, phys: 1, fx: [] }, 1, { fixed: player.maxHp * k * (0.9 + Math.random() * 0.2) }); shake = Math.max(shake, 0.6); if (!player.dead && o && o.landed) { const v = new THREE.Vector3(player.pos.x - from.x, 0, player.pos.z - from.z); if (v.lengthSq() < 0.01) v.set(1, 0, 0); knock(player, v.normalize(), 6.5); player.vel.y = 3; player.onGround = false; player.slide = 0.35; } } });
  function wrath(t) { // you struck across twenty levels
    const inCity = G.zoneAt(player.pos.x, player.pos.z) === 'city'; queued = null; castState = null; if (DRG.mine) return; if (enc && enc.foe.kind === 'remote') finish('flee');
    DRG.wake(player, true, !inCity); emit('dragon', { k: inCity ? 'come' : 'once', foe: t && t.name }); emit('pvp', { k: 'dragon', to: t && t.id, on: inCity ? 1 : 2 });
  }
  /* ───── remote players (live presence) ───── */
  function setRemote(p) {
    if (p.id === me.id) return;
    let r = remotes.get(p.id);
    if (!r) { r = makeEntity({ id: p.id, kind: 'remote', name: p.alias, H: 1.8, mass: 75, engageArgs: { kind: 'duel', foe: p.id, live: 1 }, model: M.humanoid(p.look, p.species, { god: SYS().isOwner(p) }), target: new THREE.Vector3() }); r.model.traverse((m) => { m.userData.ent = r; }); r.model.userData.ent = r; remotes.set(p.id, r); r.pos.set(p.x, p.y, p.z); }
    { const dtp = (performance.now() - (r.seen || 0)) / 1000, dx = p.x - (r.px != null ? r.px : p.x), dz = p.z - (r.pz != null ? r.pz : p.z), L = Math.hypot(dx, dz); r.px = p.x; r.pz = p.z; r.tv = p.anim !== 'idle' && dtp > 0.05 && dtp < 2.6 && L < 45 * dtp ? [dx / dtp, dz / dtp] : null; if (Math.hypot(p.x - r.pos.x, p.z - r.pos.z) > 60) r.pos.set(p.x, p.y, p.z); } // v33: they say where they are less often when there are many; between times they go on the way they were going
    if (p.look && p.look !== r.look0) { const k = JSON.stringify(p.look); if (r.lookK && r.lookK !== k) { M.redress(r.model, p.look, p.species, { god: SYS().isOwner(p) }); r.armK = null; } r.look0 = p.look; r.lookK = k; } // they have changed their clothes
    r.target.set(p.x, p.y, p.z); r.yawT = p.yaw; r.level = p.level; r.affinity = p.affinity; r.species = p.species; r.anim = p.anim; r.seen = performance.now(); r.party = p.party || null; if (p.hp != null) { r.hpK = clamp(+p.hp || 0, 0, 1); if (r.maxHp) r.hp = Math.max(1, Math.round(r.maxHp * r.hpK)); } r.st.guard = p.g ? 1 : 0; r.ride = !!p.ride;
    const ak = JSON.stringify(p.arm || null); if (ak !== r.armK && ak.length < 400) { r.armK = ak; const ok = (q) => (q && window.ELY_ITEMS && window.ELY_ITEMS.FORMS[q.form] && window.ELY_ITEMS.MAT[q.mat] ? { form: q.form, mat: q.mat, L: clamp(+q.L || 1, 0.1, 4), w: clamp(+q.w || 0, 0, 0.4), t: clamp(+q.t || 0.01, 0.002, 0.2) } : null); try { I3.attach(r.model, ok((p.arm || [])[0]), ok((p.arm || [])[1])); } catch (e) { /* bare hands */ } }
  }
  let here = new Set(); // who the channel says is still connected, even if their window is hidden for a moment
  function dropRemote(id) { const r = remotes.get(id); if (!r) return; if (enc && enc.foe === r) { emit('toast', r.name + ' is gone.'); finish('flee'); } if (locked === r) setTarget(null); DRG.lost(r); if (RIDE) RIDE.gone(r); freeModel(r.model); entities.splice(entities.indexOf(r), 1); remotes.delete(id); }

  /* ───────────── camera ───────────── */
  let shake = 0, camHit = 1;
  const camPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  const EYE = phone ? 72 : 74;
  function fovKick(dt) { // a run opens the view a little; a drawn bow narrows it
    const sp = Math.hypot(player.vel.x, player.vel.z), want = drawing ? 54 : EYE + (player.slide > 0 || player.rollT > 0 ? 0 : clamp((sp - 5) * 1.5, 0, 8));
    fovT += (want - fovT) * Math.min(1, dt * 7); if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov = fovT; camera.updateProjectionMatrix(); }
  }
  const now0 = () => performance.now();
  /* v31: you, from inside. The head is not drawn, the hands come up when they have something in them or something to do, and they go where you look */
  let eyeY = null, busy = 0, raised = 0, outside = false, faceT = null; const _eye = new THREE.Vector3(), _hold = new THREE.Vector3(), _hWant = new THREE.Vector3(), _hEul = new THREE.Euler();
  /* v32: over the shoulder, or out of your own eyes. The wheel brings you in and out; ` switches. The cross in the middle is what you act on, whichever it is */
  let camL = (() => { try { const v = +localStorage.getItem('ely.view'); return v === 0 && localStorage.getItem('ely.view') != null ? 0 : clamp(v || 3.6, 1.6, 6); } catch (e) { return 3.6; } })(), camWas = camL || 3.6, camD = 0.1, conv = 14, camSide = 1;
  function setView(L) { const was = camL > 0; camL = L < 1.3 ? 0 : clamp(L, 1.6, 6); if (camL) camWas = camL; if (!was && camL) camD = 0.4; try { localStorage.setItem('ely.view', String(camL)); } catch (e) {} if (was !== camL > 0) emit('view', { eyes: !camL }); }
  /* v33: a look at yourself. You stay as you are and the view walks round you, until you move */
  let adm = null; function admire(on) { on = on == null ? !adm : !!on; if (on === !!adm) return !!adm; if (on) { if (enc || player.dead || !enabled || arr || (RIDE && RIDE.on)) { emit('toast', 'Not now.'); return false; } adm = { yaw: player.yaw }; emit('admire', true); yawCam = player.yaw + 0.4; pitch = 0.08; emit('toast', phone ? 'Drag to walk round yourself. Move to carry on.' : 'Look about to walk round yourself. Move to carry on.'); } else { yawCam = adm.yaw + Math.PI; pitch = 0; adm = null; emit('admire', false); } return !!adm; }
  const inside = () => !adm && enabled && opt.mode !== 'flyover' && !arr && !player.dead && (camL === 0 || camD < 0.75);
  const lead = () => inside() ? 0 : camD; // how far in front of the camera you are
  function ownBody(dt) {
    const u = player.model.userData; if (!u.arms || !u.head) return; const inn = inside(); u.head.visible = u.head.parent.visible = !inn; if (!inn) { u.arms.forEach((a, i) => { if (a.y0 != null) a.sh.position.y = a.y0; }); return; }
    const at = u.gest || player.st.cast > 0 || castState || drawing || player.st.recoil > 0 || (ART3 && ART3.now) || (holding && holding.pose) || aimT, arms = !!u.held, up1 = arms || enc || boarded() ? 1 : 0; busy += ((at ? 1 : 0) - busy) * (1 - Math.exp(-(at ? 22 : 7) * dt)); raised += (up1 - raised) * (1 - Math.exp(-7 * dt));
    const calm = 1 - busy, b = Math.sin(performance.now() / 620) * 0.02 + Math.sin((u.phase || 0) * 2) * 0.03 * Math.min(1, player.st.speed / 4); const side = drawing ? 1 : 0.45; u.chest.rotation.x *= 0.25; u.chest.rotation.y *= side; if (u.chest.rotation.z) u.chest.rotation.z *= 0.3;
    const bk = 0.1 + 0.3 * Math.max(0, Math.sin(pitch)); player.model.position.x += Math.sin(yawCam) * bk; player.model.position.z += Math.cos(yawCam) * bk; // your chest is behind your eyes, and further behind them when you bend to look down
    u.arms.forEach((a, i) => { if (a.y0 == null) a.y0 = a.sh.position.y; a.sh.position.y = a.y0 + player.H * 0.045 * Math.max(busy, raised); a.sh.rotation.x += clamp(pitch, -1.2, 1.1) * busy; });
    const k = calm * raised; if (k > 0.01) { // at rest the hands are held where you can see them, and stay there wherever you look
      const h = player.H / 1.75, held = u.held, form = held && held.rec && held.hand && held.rec.form, deg = pitch * 57.3; player.model.updateWorldMatrix(true, true);
      u.arms.forEach((a, i) => { const right = i === 0, w = held ? (right ? form ? k : 0 : held.shield ? k : held.two && form !== 'bow' ? 0 : 0) : k; if (w < 0.01) return; const sx = right ? 1 : -1;
        _hold.set(sx * (form === 'bow' ? 0.3 : 0.27) * h, (form ? -0.3 : held ? -0.36 : -0.34) * h + b, -0.52 * h).applyEuler(_hEul.set(-pitch, yawCam, 0, 'YXZ')); _hold.x += player.pos.x; _hold.y += (player.vy0 != null ? player.vy0 : player.pos.y) + (eyeY || player.H * 0.93); _hold.z += player.pos.z; u.chest.worldToLocal(_hold);
        I3.reach(a, _hold, a.el.position.length(), player.H * 0.16, _hWant.set(a.sh.position.x > 0 ? 0.55 : -0.55, -0.75, -0.3).normalize(), w); if (right && form) I3.point(u, held, (form === 'bow' ? 74 : held.thrust ? 30 : 50) - deg, (a.sh.position.x > 0 ? -1 : 1) * (form === 'bow' ? 6 : 9), form === 'bow' ? 24 : 0, w); });
    }
  }
  /* v40: whoever is on you and within reach, when you swing and are looking somewhere else: the blow goes to them, and so do your eyes (K turns it off) */
  function beside(s) { let b = null, bd = (s.reach || touchR(s)) + 1.4; for (const e of entities) { if (e === player || e.dead || e.hidden || !(e.engaged || BOARD && BOARD.on && e.practice)) continue; const d = flatDist(e, player) - (e.r || 0.5); if (d < bd) { bd = d; b = e; } } return b; }
  /* the first few blows. Somebody who has not yet learnt to be elsewhere is given the time to: as it comes down everything slows, and the way out is lit (elysium-ease.js) */
  const COACH = { got: 0, shown: 0, until: 0, seen: new WeakSet(), key: 'ely.coach.' + (me && me.id) }; try { const c = JSON.parse(localStorage.getItem(COACH.key) || '{}'); COACH.got = c.got | 0; COACH.shown = c.shown | 0; } catch (e) {}
  const newHere = () => !SYS().isOwner(me) && (me.level || 1) < 6;
  function coming(all) { // the soonest blow that lands where you are standing
    let b = null; const see = (t, of, low) => { if (t > 0.05 && (!b || t < b.t)) b = { t, of, low }; };
    if (BOARD && BOARD.on) { const q = BOARD.coming(); if (q) see(q.t, q.of, false); }
    for (const e of entities) { if (e === player || e.dead || e.kind === 'remote' && !all) continue; const w = e.windup || e.act && e.act.w; if (!w || !w.beats) continue; for (const a of w.beats) if (ATTK.inside(a, player.pos.x, player.pos.z, 0.2)) see(e.windup ? w.t + (a.at || 0) : (a.at || 0) - e.act.t, w, !!a.low); }
    return b;
  }
  function coach(now) {
    if (COACH.until) { const out = player.rollT > 0 || COACH.low && !player.onGround; if (!out && now < COACH.until && !player.dead && !player.model.userData.beast && coming()) return; COACH.until = 0; if (out) COACH.got++; try { localStorage.setItem(COACH.key, JSON.stringify({ got: COACH.got, shown: COACH.shown })); } catch (e) {} emit('coach', null); return; }
    if (COACH.got >= 4 || COACH.shown >= 10 || !newHere() || player.dead || player.rollT > 0 || !player.onGround || (player.st.guard || 0) > 0.4 || RIDE && RIDE.on || enc && enc.foe.kind === 'remote') return;
    const c = coming(); if (!c || c.t > 0.5 || COACH.seen.has(c.of) || player.stamina < (techs.get('dodge') || boarded() ? 38 : 22) * tr().rollCost) return;
    COACH.seen.add(c.of); COACH.shown++; COACH.low = c.low && c.t > 0.2; COACH.until = now + 2600; emit('coach', { low: COACH.low });
  }
  function faceTo(e) { if (e) faceT = { e, t: 0.28 }; } // a finger cannot whip round like a wrist: choosing somebody turns you to them
  /* v31: eyes on them. While it is on, the view goes wherever they go, and the mouse is still free to pick a spot on them. Tab chooses another, L or the mouse wheel lets go */
  let foc = null;
  function focusKey() { CTL.focus = !CTL.focus; foc = null; try { localStorage.setItem('ely.ctl', JSON.stringify(CTL)); } catch (e) {} emit('did', 'focus'); if (CTL.focus && !focusOf()) { cycleTarget(true); if (!focusOf()) emit('toast', 'Your eyes will stay on whatever you fight. ' + (phone ? 'Tap it again' : 'Press L again') + ' to look freely.'); } }
  function focusOf() { const ok = (e) => e && e !== player && !e.dead && !e.hidden && e.model && e.model.visible && (e.kind === 'monster' || e.kind === 'foe' || e.kind === 'remote' && (e.engaged || enc && enc.foe === e)) && flatDist(e, player) < 45;
    if (ok(locked)) return locked; if (enc && ok(enc.foe)) return enc.foe; let b = null, bd = 25; for (const e of entities) if (e.engaged && ok(e)) { const d = flatDist(e, player); if (d < bd) { bd = d; b = e; } } return b; }
  function focusTick(dt) {
    const e = !CTL.focus || player.dead || arr || faceT || !enabled || paused || (player.status.blind || 0) > 0.5 || player.wounds.eyes > 5 ? null : focusOf(); if (!e) { foc = null; return; }
    const d = flatDist(e, player), y = Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), p = clamp(Math.atan2((player.vy0 != null ? player.vy0 : player.pos.y) + player.H * 0.93 - e.pos.y - (e.H || 1.6) * 0.62, Math.max(0.9, d)), -1.2, 1.2), near = clamp((d - 0.4) / 1.4, 0.1, 1), cap = 9 * dt * near;
    if (!foc || foc.e !== e) { foc = { e, y, p, t: 0 }; if (e !== locked) setTarget(e); } foc.t += dt;
    yawCam += clamp(angDiff(foc.y, y), -cap, cap); pitch += clamp(p - foc.p, -cap, cap); foc.y = y; foc.p = p; // it moves, and your head moves with it
    const free = foc.t < 0.45 ? 0 : phone ? 0.09 : 0.15, k = (1 - Math.exp(-10 * dt)) * near, oy = angDiff(y, yawCam), op = pitch - p; // you can look about on it, not away from it
    if (Math.abs(oy) > free) yawCam -= (oy - Math.sign(oy) * free) * k; if (Math.abs(op) > free) pitch -= (op - Math.sign(op) * free) * k; pitch = clamp(pitch, -1.5, 1.5);
  }
  /* what is about to hit you, and from where: your eyes point one way only */
  function threats() { const L = []; if (player.dead) return L; for (const e of entities) { const w = e.windup || e.act && e.act.w; if (!w || !w.beats || e === player || e.dead) continue; const on = w.beats.some((b) => ATTK.inside(b, player.pos.x, player.pos.z, 0.2)), a = angDiff(yawCam, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z)); if (on || Math.abs(a) > 0.6 && flatDist(e, player) < 14) L.push({ a, on, k: e.windup ? clamp(1 - w.t / w.t0, 0, 1) : 1, low: !!w.beats[0].low }); } if (BOARD && BOARD.on && BOARD.under) L.push({ a: null, on: true, k: 1 }); return L; }
  let arr = null; const _arr = new THREE.Vector3();
  function updateCamera(dt) {
    if (enabled) fovKick(dt);
    if (opt.mode === 'flyover' && !enabled) {
      const t = performance.now() / 1000 * 0.025, R = 170;
      camPos.set(G.CITY.x + Math.cos(t) * R, G.CITY.top + 55 + Math.sin(t * 2) * 8, G.CITY.z + Math.sin(t) * R);
      camera.position.lerp(camPos, 0.05); camera.lookAt(G.CITY.x, G.CITY.top + 20, G.CITY.z - 30); return;
    }
    focusTick(dt); if (faceT) { const e = faceT.e, k = 1 - Math.exp(-14 * dt); if (lookDrag || e.dead || (faceT.t -= dt) <= 0) faceT = null; else { yawCam = lerpAngle(yawCam, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z), k); pitch += (clamp(Math.atan2(player.pos.y + player.H * 0.93 - e.pos.y - (e.H || 1.6) * 0.6, flatDist(e, player)), -1, 1) - pitch) * k; } }
    const H = player.H, rolling = player.rollT > 0 && player.rolling ? Math.sin((1 - player.rollT / player.rollLen) * Math.PI) : 0, low = Math.max(rolling * 0.42, (player.st.crouch || 0) * 0.3, Math.min(0.9, player.st.land || 0) * 0.16), base = player.vy0 != null ? player.vy0 : player.pos.y, wantY = H * (0.93 - low) + (RIDE ? RIDE.lift : 0);
    eyeY = eyeY == null ? wantY : eyeY + (wantY - eyeY) * (1 - Math.exp(-18 * dt)); const head = _eye.set(player.pos.x, base + eyeY, player.pos.z), dist = 5;
    if (player.dead) { // out of it: you see yourself lying there
      const off = new THREE.Vector3(Math.sin(yawCam), 0.55, Math.cos(yawCam)).normalize(); let L = 4.5; for (let q = 1; q < 4.5; q += 0.3) if (solidAt(head.x + off.x * q, base + 1 + off.y * q, head.z + off.z * q)) { L = q - 0.3; break; }
      camPos.set(player.pos.x + off.x * L, Math.max(G.height(player.pos.x + off.x * L, player.pos.z + off.z * L) + 0.5, base + 1 + off.y * L), player.pos.z + off.z * L); camera.position.lerp(camPos, 1 - Math.exp(-4 * dt)); camera.lookAt(player.pos.x, base + 0.6, player.pos.z); outside = true; return;
    }
    const side = new THREE.Vector3(0, 0, 0); camPos.copy(head).add(new THREE.Vector3(Math.sin(yawCam) * Math.cos(pitch), Math.sin(pitch), Math.cos(yawCam) * Math.cos(pitch)).multiplyScalar(0.02));
    if (arr) { // coming in: down out of the high air, slowing, until it is simply behind you
      arr.t += dt * 1000; const u = clamp(arr.t / arr.T, 0, 1), e = u * u * u * (u * (u * 6 - 15) + 10), a = yawCam + (1 - e) * 0.9, r = dist + (1 - e) * 34, y = (1 - e) * 26, fx = head.x + Math.sin(a) * r, fz = head.z + Math.cos(a) * r;
      _arr.set(fx, Math.max(head.y + y + Math.sin(pitch) * dist, G.height(fx, fz) + 1.5), fz).lerp(camPos, e); camera.position.copy(_arr); lookAt.copy(head).add(side.multiplyScalar(e)); camera.lookAt(lookAt); if (u >= 1) arr = null; return;
    }
    if (adm) { const ty = base + H * 0.52, fx = Math.sin(yawCam) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yawCam) * Math.cos(pitch), far = clamp(H * (camera.aspect < 0.8 ? 2.1 : 1.35) * (camL || 3.6) / 3.6, 1.3, 6); let L = far; for (let q = 0.5; q < far; q += 0.15) if (solidAt(player.pos.x + fx * q, ty + fy * q, player.pos.z + fz * q) || ty + fy * q < groundAt(player.pos.x + fx * q, player.pos.z + fz * q) + 0.15) { L = Math.max(0.9, q - 0.25); break; }
      camPos.set(player.pos.x + fx * L, ty + fy * L, player.pos.z + fz * L); camera.position.lerp(camPos, 1 - Math.exp(-16 * dt)); camera.up.set(0, 1, 0); camera.lookAt(player.pos.x, ty, player.pos.z); outside = true; return; }
    if (camL > 0) { // over the shoulder
      const cp = Math.cos(pitch), fx = -Math.sin(yawCam) * cp, fy = -Math.sin(pitch), fz = -Math.cos(yawCam) * cp, rx = Math.cos(yawCam), rz = -Math.sin(yawCam), wide = clamp(camera.aspect, 0.45, 1.6), sx0 = (0.34 + 0.36 * wide) * Math.min(1, camL / 2.4) * camSide, up = 0.16 + Math.max(0, pitch) * 0.25;
      const blocked = (x, y, z) => y < groundAt(x, z) + 0.22 || solidAt(x, y, z); let sx = sx0; for (let q = 1; q <= 4; q++) if (blocked(head.x + rx * sx0 * q / 4, head.y + up, head.z + rz * sx0 * q / 4)) { sx = sx0 * (q - 1) / 4; break; }
      const px = head.x + rx * sx, py = head.y + up, pz = head.z + rz * sx; let L = camL; for (let q = 0.3; q <= camL + 0.2; q += 0.14) if (blocked(px - fx * q, py - fy * q, pz - fz * q)) { L = Math.max(0.12, q - 0.34); break; }
      camD = L < camD ? L : camD + (L - camD) * (1 - Math.exp(-6 * dt));
      const on = locked && !locked.dead && locked !== player ? locked : enc && enc.foe, w = on ? clamp(flatDist(on, player), 2.2, 40) : 14; conv += (w - conv) * (1 - Math.exp(-8 * dt)); // the two lines of sight meet at what you are looking at
      camera.rotation.order = 'YXZ'; camera.position.set(px - fx * camD, py - fy * camD, pz - fz * camD); camera.up.set(0, 1, 0); camera.lookAt(head.x + fx * conv, head.y + fy * conv, head.z + fz * conv); outside = !inside();
      if (shake > 0) { const q = Math.min(0.02, shake * 0.06); camera.position.x += (Math.random() - 0.5) * q * 2; camera.position.y += (Math.random() - 0.5) * q * 2; shake = Math.max(0, shake - dt); } return;
    }
    // the body moves you; nothing else does. No swing, no lag, no hand on your neck
    camera.position.copy(head); camera.rotation.order = 'YXZ'; camera.rotation.set(-pitch, yawCam, 0); outside = false;
    if (shake > 0) { const q = Math.min(0.012, shake * 0.04); camera.rotation.x += (Math.random() - 0.5) * q; camera.rotation.z = (Math.random() - 0.5) * q; shake = Math.max(0, shake - dt); }
  }

  /* ───────────── the loop ───────────── */
  const perf = { tick: 0, render: 0, frame: 0 };
  // one game day (the same hour-long day the attempts reset on): the sun rises in the east, crosses the south, sets in the west
  const DAY_MS = (DATA() && DATA().gameDayMs) || 3600000, _sunV = new THREE.Vector3(), _sunC = new THREE.Color(), DUSK = new THREE.Color('#ffb070'), NOON = new THREE.Color('#fff0dc'), MOON = new THREE.Color('#b3bfe2');
  let dayT = 0, daylight = 0.5;
  function dayPhase() { return SKY.k != null ? SKY.k : (Date.now() % DAY_MS) / DAY_MS; } // 0 sunrise, .25 noon, .5 sunset, .75 midnight
  const SKY_N = new THREE.Color('#a3b2dc'), SKY_D = new THREE.Color('#b9bdf2'), GND_N = new THREE.Color('#3b4258'), GND_D = new THREE.Color('#5c4a44'), FOG_E = new THREE.Color('#5d4263'), FOG_D = new THREE.Color('#a99fc9'), FOG_N = new THREE.Color('#1b2344'), FOG_NOW = new THREE.Color('#5d4263');
  function sunCourse() {
    const ph = dayPhase(), a = ph * Math.PI * 2, el = Math.asin(0.82 * Math.sin(a));
    SUN_DIR.set(Math.cos(a) * Math.cos(el), Math.sin(el), 0.45 * Math.cos(el) * Math.sin(a) + 0.2).normalize();
    const up = SUN_DIR.y; daylight = clamp((up + 0.05) / 0.45, 0, 1);
    skyMat.uniforms.uDay.value = daylight;
    // v30: noon is bright, dusk is gold, and night is moonlit. At no hour are you unable to see what is in front of you
    const nightK = clamp((0.06 - up) / 0.24, 0, 1), low = clamp(Math.abs(up + 0.02) / 0.12, 0, 1); // the light changes hands from sun to moon as they pass, and the sky carries it meanwhile
    if (up > -0.02) { sun.color.copy(DUSK).lerp(NOON, clamp(up / 0.45, 0, 1)); LIGHTS.sunI = sun.intensity = (1.6 + 2.5 * clamp(up / 0.3, 0, 1)) * low; }
    else { sun.color.copy(MOON); LIGHTS.sunI = sun.intensity = 2.3 * low; }
    LIGHTS.hemiI = hemi.intensity = 2.0 + 0.5 * daylight + 0.7 * (1 - low); amb.intensity = 0.5; renderer.toneMappingExposure = 1.42 + 0.3 * nightK;
    hemi.color.copy(SKY_N).lerp(SKY_D, daylight); hemi.groundColor.copy(GND_N).lerp(GND_D, daylight);
    FOG_NOW.copy(FOG_E).lerp(FOG_D, daylight).lerp(FOG_N, nightK); // the far hills take the colour of the sky behind them
  }
  function clock() { const ph = dayPhase(), mins = Math.floor(((ph * 24 + 6) % 24) * 60); return { day: Math.floor(Date.now() / DAY_MS) % 10000, h: Math.floor(mins / 60), m: mins % 60, light: daylight }; }
  let cullT = 0, viewFar = 1e9;
  function cull() {
    const wild = LANDS && !G.isHome(player.pos.x, player.pos.z), dd = clamp(2.25 / scene.fog.density, 300, wild ? LANDS.VIEW : 1400);
    if (Math.abs(dd - viewFar) > viewFar * 0.04) { viewFar = dd; camera.near = wild ? 0.12 : 0.06; camera.far = dd + 60; camera.updateProjectionMatrix(); sky.scale.setScalar(dd * 0.92 / 3000); }
    const cx = camera.position.x, cz = camera.position.z;
    for (const v of vegChunks) v.mesh.visible = Math.hypot(v.c.x - cx, v.c.z - cz) - v.r < Math.min(v.far, wild ? 700 : dd);
    { const w = wild ? dd * 2.1 / G.SIZE : 1; water.scale.set(w, 1, w); water.position.x = wild ? Math.round(cx / 40) * 40 : 0; water.position.z = wild ? Math.round(cz / 40) * 40 : 0; }
    for (const e of entities) if (e.model && e !== player) { e.far = Math.hypot(e.pos.x - cx, e.pos.z - cz) > Math.min(160, dd); e.model.visible = !e.far && !e.hidden; }
  }
  let last = performance.now(), raf = 0, hudT = 0, zone = null, landK = null, presenceT = 0, regenT = 0, fps = 60, alive = true;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; fps = fps * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
    skyMat.uniforms.uT.value = now / 1000;
    const t0 = performance.now();
    // a new title: the world slows to a crawl for a moment, then eases back
    if (enabled && !paused) coach(now); const ts = now < stopUntil ? 0.04 : COACH.until ? 0.08 : now < slowUntil ? Math.max(0.15, 1 - Math.min(1, (slowUntil - now) / 600) * 0.85) : 1, sdt = dt * ts * STUDIO.rate;
    if (enabled && !paused && !frozen) { gms += sdt * 1000; tick(sdt, gms); }
    const t1 = performance.now(); perf.tick = perf.tick * 0.95 + (t1 - t0) * 0.05;
    updateCamera(dt);
    sky.position.copy(camera.position);
    cullT -= dt; if (cullT <= 0) { cullT = 0.2; cull(); }
    if (SKY.hold != null) { if (SKY.k == null) SKY.k = SKY.hold; let d = SKY.hold - SKY.k; d -= Math.round(d); SKY.k = (SKY.k + d * Math.min(1, dt * 0.5) + 1) % 1; dayT = Math.min(dayT, 0.1); } else SKY.k = null; if (SKY.storm || SKY.was) { skyMat.uniforms.uStorm.value = SKY.storm; SKY.was = SKY.storm; }
    dayT -= dt; if (dayT <= 0) { dayT = 0.5; sunCourse(); }
    sun.position.copy(player.pos).add(_sunV.copy(SUN_DIR).multiplyScalar(SUN_DIR.y < -0.02 ? -220 : 220)); sun.target.position.copy(player.pos);
    drag.rotation.y = Math.sin(now / 9000) * 0.12; drag.userData.head.rotation.z = Math.sin(now / 1300) * 0.05;
    const t2 = performance.now(); renderer.info.reset();
    if (composer && usingBloom) composer.render(); else renderer.render(scene, camera);
    if (MF.senseOn) ghostPass();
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
    if (locked && !castState && locked !== (enc && enc.foe) && locked.pos.distanceTo(player.pos) > 95) setTarget(null); // nobody needs the name of something a street away
    const hold3 = castState && castState.s.recipe && window.ELY_WEAVE && window.ELY_WEAVE.steady ? (castState.steady == null ? (castState.steady = window.ELY_WEAVE.steady(me, castState.s.recipe).step) : castState.steady) : 3; // how much of a cast you can carry about with you
    let want = player.dead || castState && castState.s.charge && !castState.s.recipe || player.status.stun > 0 || player.status.freeze > 0 ? new THREE.Vector3() : moveDir();
    const shift = keys.ShiftLeft || keys.ShiftRight, wantRun = CTL.run === 'always' ? !shift : CTL.run === 'toggle' ? runToggle : shift;
    if (player.stamina <= 1 && CTL.run === 'toggle') runToggle = false;
    const guarding = holding && holding.pose, sprint = (wantRun || joy.sprint) && want.lengthSq() > 0.1 && player.stamina > 1 && !guarding && !drawing && hold3 > 1; if (hold3 < 2 && want.lengthSq() > 0.3 && !castState.shown) { castState.shown = 1; emit('steady', { step: hold3 }); }
    let grade = 0; if (want.lengthSq() > 0.01 && player.onGround && !player.swim) { const wl = Math.sqrt(want.lengthSq()); grade = (G.height(player.pos.x + want.x / wl, player.pos.z + want.z / wl) - G.height(player.pos.x, player.pos.z)); }
    if (G.onStair(player.pos.x, player.pos.z) || G.onClimb(player.pos.x, player.pos.z)) grade *= 0.35; // that is what steps are for
    const slopeK = grade > 0 ? clamp(1 - grade * 2.2, 0.3, 1) : clamp(1 - grade * 0.4, 1, 1.12); // Tobler-like: a 1-in-4 climb roughly halves your pace
    player.grade = grade;
    if (sneaking && (sprint || enc && player.st.speed > 5)) sneaking = false; player.st.crouch = CAMP.resting || seated ? 1 : player.st.crouch > 0.9 && !sneaking ? player.st.crouch : sneaking ? 0.85 : 0;
    let speed = 4.35 * (sneaking ? 0.45 : 1) * tr().pace * (player.wounds.legs > 0 ? 0.7 : 1) * slopeK * (window.ELY_DIG && ELY_DIG.speedFactor ? ELY_DIG.speedFactor(me) : 1) * CAMP.speedFactor() * (sprint ? 1.65 : 1) * (player.status.haste > 0 ? 1.3 : 1) * (player.status.slow > 0 || player.status.shock > 0 ? 0.6 : 1) * (player.swim ? 0.45 : 1) * (SYS().isOwner(me) ? 2.2 : 1) * (guarding || drawing ? 0.55 : 1) * (hold3 > 1 ? 1 : hold3 ? 0.62 : 0.2); bowTick(dt); if (LAYS && want.lengthSq() > 0.05) speed = LAYS.runV(speed); if (RIDE && RIDE.on) speed = RIDE.speed(sprint, G.pathDist(player.pos.x, player.pos.z) < 5) * clamp(slopeK + 0.15, 0.4, 1.1);
    if (player.rollT > 0) { // a roll (Dodge) or, untaught, a plain sidestep
      player.rollT -= dt; want = player.rollDir.clone(); speed = (player.rolling ? 10 : 6.5) * tr().roll; if (LAYS) speed = LAYS.dashV(speed); const k = 1 - player.rollT / player.rollLen;
      player.st.roll = player.rolling ? k : 0; player.st.sidestep = player.rolling ? 0 : Math.sin(Math.min(1, k) * Math.PI) * 0.3 * player.sideSign;
    } else { player.st.roll = 0; player.st.sidestep = 0; }
    if (player.iframes > 0) player.iframes -= dt;
    if (MATT && MATT.smokeHere > 0.35 && !player.dead) player.stamina -= 26 * MATT.smokeHere * dt; // smoke takes your breath
    player.stamina = clamp(player.stamina + (RIDE && RIDE.on ? 9 : sprint ? -18 * tr().breath * (1 + Math.max(0, player.grade || 0) * 3) : player.rollT > 0 || gms - (player.rolledG || -1e9) < 900 ? 0 : (player.wounds.ribs > 0 ? 11 : 22) * player.maxSta / 100) * dt, 0, player.maxSta); if (sprint && !(RIDE && RIDE.on)) { sweat.reflex += 0.7 * dt; sweat.endurance += dt; }
    for (const w in player.wounds) if (player.wounds[w] > 0) player.wounds[w] -= dt * tr().mend * (enc ? 0.3 : player.st.speed < 0.3 ? 2 : 1);
    const squared = true; if (adm && (want.lengthSq() > 0.02 && speed > 0.2 || enc || player.dead || castState || player.rollT > 0)) admire(false); if (!player.dead) player.yaw = adm ? adm.yaw : yawCam + Math.PI; // your body is under your eyes
    const impact = stepBody(player, want, speed, dt);
    if (BOARD) { if (BOARD.falling) BOARD.fall(dt, groundAt(player.pos.x, player.pos.z)); BOARD.tick(dt); }
    if (impact > G.SAFE_IMPACT && !player.dead && !(BOARD && (BOARD.on || BOARD.falling))) {
      const dmg = Math.round(G.impactDamage(player.mass, impact) * (LAYS ? LAYS.soft() : 1)); player.hp -= dmg; shake = Math.min(0.8, impact / 40);
      emit('float', { text: '−' + dmg + ' fall', pos: player.pos.clone().setY(player.pos.y + 2), col: '#ff6b6b' });
      emit('impact', { v: impact, dmg, J: Math.round(0.5 * player.mass * impact * impact) });
      if (player.hp <= 0) die();
    }
    if (impact > 4) emit('sound', { k: 'land' });
    { const ph = Math.floor((player.model.userData.phase || 0) / Math.PI); if (ph !== player.stepN) { player.stepN = ph; if (player.st.speed > 0.8 && player.onGround) emit('sound', { k: 'step', zone, v: sneaking ? 0.25 : Math.min(1.4, player.st.speed / 4.5) }); } }
    if (impact > 2.5) player.st.land = clamp(impact / 9, 0.2, 0.9); player.st.land = Math.max(0, (player.st.land || 0) - dt * 3.5);
    { const v = Math.hypot(player.vel.x, player.vel.z), a = v > 0.4 ? angDiff(player.yaw, Math.atan2(player.vel.x, player.vel.z)) : 0; player.st.fwd = Math.cos(a);
      player.st.strafe = squared && v > 0.4 ? clamp(player.st.fwd < -0.3 ? angDiff(0, a + Math.PI) : a, -1.2, 1.2) : 0; player.st.acc = (v - (player.v0 || 0)) / Math.max(dt, 1e-3) * (player.st.fwd < 0 ? -1 : 1); player.v0 = v; player.st.speed = v; }
    player.airT = player.onGround || player.swim ? 0 : (player.airT || 0) + dt; player.st.air = player.airT > 0.11;
    if (player.st.cast > 0) player.st.cast -= dt;
    holdTick(dt);
    player.st.guard = clamp((player.st.guard || 0) + ((holding && holding.pose ? 1 : 0) - (player.st.guard || 0)) * Math.min(1, dt * 14), 0, 1);
    for (const k in player.status) if (player.status[k] > 0) { player.status[k] -= dt; if (k === 'regen') player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.06 * dt); if (k === 'burn') player.hp -= player.maxHp * 0.04 * dt; if (k === 'poison') player.hp -= player.maxHp * 0.03 * dt; }
    if (player.hp <= 0 && !player.dead) die();
    // regeneration (faster out of a fight)
    airTick(dt); player.mp = clamp(player.mp + SYS().RT.mpRegen(player.maxMp) * dt * (backwards() ? -1 : airK), 0, player.maxMp); // manicules seep into a soul by themselves. Out of one that runs backwards, they seep away
    if (!enc && !player.dead) player.hp = Math.min(player.maxHp, player.hp + SYS().RT.hpRegen(player.maxHp) * dt * CAMP.regenK());
    // a press that came a moment too early is kept, not lost
    if (queued && now - queued.at > 620) queued = null; else if (queued && !castState && now >= (ready[SYS().RT.lane(queued.s)] || 0) && !(player.rollT > 0.16 && SYS().RT.lane(queued.s) === 'body')) { const q = queued; queued = null; fire(q.s, false, q.slot); }
    // casting
    if (castState && now >= castState.until) { const cs = castState; castState = null; release(cs); }
    player.st.punch = castState && !castState.s.art && !castState.s.weapon && castState.n && castState.n.kind === 'strike' ? clamp((now - castState.start) / Math.max(1, castState.until - castState.start), 0, 1) : null;
    if (player.st.recoil > 0) player.st.recoil -= dt;
    if (drills.n && (drills.n >= 20 || now - drills.at > 3500)) flushDrill(); if (aimT && locked && !locked.dead) player.yaw = lerpAngle(player.yaw, Math.atan2(locked.pos.x - player.pos.x, locked.pos.z - player.pos.z), 0.25);
    player.st.swing = castState && castState.s.weapon && !castState.s.art ? clamp((now - castState.start) / (castState.until - castState.start), 0, 1) : null; if (player.st.follow > 0) player.st.follow -= dt;
    // habits take over when you stop acting, once a strategist has taught you
    if (enc && me.kit && (me.kit.style || (me.kit.habits || []).some((x) => x.a === 'skill' && x.on !== false)) && habitsOn() && !castState && !holding && now >= Math.max(ready.body, ready.soul) && now - lastManual > 2500 && locked && !player.dead) autoHabit();
    if (enc) combatT += dt;
    sweatT += dt; if (sweatT > 20 && !boarded()) { sweatT = 0; let n = 0; const o = {}; for (const q in sweat) { o[q] = +sweat[q].toFixed(2); n += sweat[q]; sweat[q] = 0; } if (n > 1) emit('exert', o); }
    // monsters, foes, pets, NPCs
    for (const e of entities) {
      if (e === player) continue;
      if (STUDIO.on && (e.kind === 'monster' || e.kind === 'pet')) continue;
      if ((e.kind === 'monster' || e.kind === 'foe') && !e.practice) ai(e, dt);
      else if (e.kind === 'pet') petTick(e, dt);
      else if (e.kind === 'remote') { if (e.tv && performance.now() - e.seen < 2300) { e.target.x += e.tv[0] * dt; e.target.z += e.tv[1] * dt; const gy = groundAt(e.target.x, e.target.z); if (Math.abs(gy - e.target.y) < 2.6) e.target.y = gy; } e.pos.lerp(e.target, 1 - Math.pow(0.02, dt)); e.yaw = lerpAngle(e.yaw, e.yawT || 0, 0.2); e.st.speed = e.anim === 'run' ? 5 : e.anim === 'walk' ? 2 : 0; if (e.cool > 0) e.cool -= dt; for (const q in e.status) if (e.status[q] > 0) e.status[q] -= dt; if (enc && enc.foe === e && tooFar(e)) finish('flee'); if (now - e.seen > 15000) dropRemote(e.id); }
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
      // drawn a breath behind the body: steps in the ground and sudden turns are eased, what you hit is unchanged
      const dy = e.pos.y - (e.vy0 == null ? e.pos.y : e.vy0); e.vy0 = Math.abs(dy) > 1.6 || !e.onGround || e.swim ? e.pos.y : e.vy0 + dy * (1 - Math.exp(-16 * dt)); if (e.vy0 == null || !isFinite(e.vy0)) e.vy0 = e.pos.y;
      const dya = angDiff(e.vyaw == null ? e.yaw : e.vyaw, e.yaw), ty = dya * (1 - Math.exp(-(e === player ? 18 : 9) * dt)); e.vyaw = (e.vyaw == null ? e.yaw : e.vyaw) + ty; if (e === player && !player.dead) e.vyaw = e.yaw; e.st.turn = ty / Math.max(dt, 1e-3); if (e !== player && e.model.userData.kind === 'beast') { const lk = !e.dead && !(e.st && e.st.hide) && !(e.lost && e.lost.blind > 1) && flatDist(e, player) < (e.engaged ? 40 : 13) && !player.invis; e.st.look = lk ? angDiff(e.vyaw, Math.atan2(player.pos.x - e.pos.x, player.pos.z - e.pos.z)) : null; e.st.engaged = !!e.engaged; e.st.ground = e.grounded > 0 ? 1 : 0; }
      if (!e.dead) { e.sunkV = (e.sunkV || 0) + (Math.min(0.5, e.sunk || 0) - (e.sunkV || 0)) * Math.min(1, dt * 5); e.model.position.set(e.pos.x, e.vy0 - e.sunkV, e.pos.z); e.model.rotation.y = e.vyaw; if (e.hurt > 0 && e.hitDir) { const k = Math.sin(clamp(e.hurt / 0.25, 0, 1) * Math.PI) * 0.16; e.model.position.x += e.hitDir.x * k; e.model.position.z += e.hitDir.z * k; } } else { e.model.position.x = e.pos.x; e.model.position.z = e.pos.z; }
      if (e.hurt > 0) { e.hurt -= dt; e.st.hurt = e.hurt * 4; } else e.st.hurt = 0;
      M.animate(e.model, dt, e.st);
      if (e.model.userData.held) I3.pose(e.model, e.st); if (RIDE && (e === player || e.kind === 'remote')) RIDE.pose(e); if (e === player) ownBody(dt);
    }
    DIG.tick(dt); // digging, and the weight of the pack on your breath
    if (!boarded()) CAMP.tick(dt); // v6-camp: heat, food, fires
    if (MATT && !boarded() && !(BOARD && BOARD.falling)) MATT.tick(dt); else if (MATT && MATT.reach) MATT.reach(dt); // the board is stone and nothing in it moves, but a soul still reaches
    if (HAMLET && HAMLET.step && !boarded() && (storyT -= dt) <= 0) { storyT = 1; const H = HAMLET.HEART; clearMonsters((e) => e.engaged || e.dead || !(e.pos.x > -350 && e.pos.x < 60 && Math.abs(e.pos.z) < 240 || HAMLET.standing && Math.hypot(e.pos.x - H.x, e.pos.z - H.z) < 70)); } // nothing wild walks into the middle of the story
    if (HAMLET && !boarded()) HAMLET.tick(dt); if (!boarded()) { STORM.tick(dt); shelterTick(dt); soulsOfOthers(); } DRG.tick(dt);
    STUDIO.tick(dt); if (ART3) ART3.tick(dt); if (FORMS3) { FORMS3.tick(dt); const wf = enc && enc.foe, wu = wf && wf.windup; if (wu && !wu.seen && (wu.t == null || wu.t < 0.45)) { wu.seen = 1; FORMS3.happen('swing', wf); } }
    if (!boarded() && !(BOARD && BOARD.falling)) LIFE.tick(dt); tellTick(); ATTK.show(enc && enc.foe, dt, camera); reticleTick();
    if (enc && entities.indexOf(enc.foe) < 0) finish('flee'); // never fight something that is not there
    { let c = null, cd = 3; for (const e of entities) if (e.kind === 'monster' && e.dead && !e.studied && e.deadT > 1.2 && !e.hidden) { const d = flatDist(e, player); if (d < cd) { cd = d; c = e; } } corpseEntry.of = c; if (c) { corpseEntry.x = c.pos.x; corpseEntry.z = c.pos.z; corpseEntry.label = 'Study the fallen ' + c.name.toLowerCase(); } else corpseEntry.label = null; }
    if (LAYS) LAYS.tick(dt, now / 1000, daylight, camera.position);
    if (SOULS) SOULS.tick(dt, now / 1000, renderer);
    if (REALM && !boarded()) REALM.tick(dt); if (locked && (locked.kind === 'thing' || locked.kind === 'post') && (locked.hidden || flatDist(locked, player) > 30) || locked && flatDist(locked, player) > 150) { if (enc && enc.foe === locked) finish('flee'); setTarget(null); }
    { const cs = castState && castState.weave ? castState : null, f = cs ? clamp((now - cs.start) / Math.max(1, cs.until - cs.start), 0, 1) : 0, ready = !!cs && cs.q == null && cs.until - now <= tr().window * (player.wounds.head > 0 ? 0.5 : 1); MF.hand(player, _p); if (MATT && MATT.field.edge && locked && !locked.dead && !boarded() && locked.kind !== 'npc' && PHYS()) { const rg = PHYS().reach(me), d = flatDist(locked, player); if (isFinite(rg) && d > rg * 0.72 && d < rg + 14) MATT.field.edge(player, Math.atan2(locked.pos.x - player.pos.x, locked.pos.z - player.pos.z), rg, d > rg ? 0.95 : 0.5); } if (holding && holding.pose && MATT && MATT.field.hug && enc && enc.foe && enc.foe.windup && enc.foe.windup.A && enc.foe.windup.A.cast === 'place') MATT.field.hug(player); WEAVE.update(dt, now / 1000, !!cs, player.pos, _p, f * f * f, cs ? cs.n.E : WEAVE.E || 1, cs ? SCHOOL_COL[cs.s.school] || '#d6dde8' : '#d6dde8', ready); if (cs) { WEAVE.E = cs.n.E; soulOut(cs, f); if (!WEAVE.quiet) { LIFE.press(player.pos, f * 0.6, 1.5 + Math.cbrt(cs.n.E) / 8); player.st.cast = Math.max(player.st.cast || 0, 0.12); } } }
    // what techniques do to the world: dust, stone, heat, frost, current, light
    MF.update(dt, now / 1000);
    // what is near enough to use
    let best = null, bd = 1e9;
    if (boarded()) best = BOARD.prompt; else if (!(BOARD && BOARD.falling)) for (const it of INTER) { if (enc && !it.fight) continue; if (!it.label || (it.ent && it.ent.hidden)) continue; // in a fight there is nothing to talk to or pick up
      const ix = it.ent ? it.ent.pos.x : it.x, iz = it.ent ? it.ent.pos.z : it.z, d = Math.hypot(ix - player.pos.x, iz - player.pos.z) * (it.kind === 'corpse' ? 0.4 : it.kind === 'story' ? 0.15 : 1); const off = d > 0.05 ? 1 + (Math.sin(yawCam) * (ix - player.pos.x) + Math.cos(yawCam) * (iz - player.pos.z)) / Math.max(0.05, Math.hypot(ix - player.pos.x, iz - player.pos.z)) : 1, w = d * (it.kind === 'creature' ? 1.8 : 1) * (0.6 + off * 0.5); if (d < it.r * (it.kind === 'story' ? 0.15 : 1) && w < bd) { bd = w; best = it; } } // of the things in reach, the one you are looking at; and people before cats
    if (best !== promptFor) { promptFor = best; emit('prompt', best ? best.label : null); }
    // wells announce themselves as you pass
    for (const p of G.WORLD_PLACES) if (p.kind === 'well' && !known.has(p.id) && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 7) { known.add(p.id); emit('discover', p); }
    if (LANDS) LANDS.tick(dt); if (RIDE) RIDE.tick(dt);
    // the air changes with the land
    const zn0 = G.zoneAt(player.pos.x, player.pos.z), airC = AIR[zn0] || AIR.city;
    scene.fog.color.lerp(_sunC.copy(FOG_NOW).lerp(airC.c, zn0 === 'city' ? 0 : 0.3), Math.min(1, dt * 0.6)); // each land tints it
    scene.fog.density += ((HQ ? airC.d : airC.d * (G.isHome(player.pos.x, player.pos.z) ? 1.35 : 2)) * (MATT ? 1 + MATT.rain * 1.6 + MATT.smokeHere * 14 : 1) - scene.fog.density) * Math.min(1, dt * 0.6);
    // zones
    const zn = G.zoneAt(player.pos.x, player.pos.z);
    const lk = G.isHome(player.pos.x, player.pos.z) ? zn : G.landAt(player.pos.x, player.pos.z).id; if (lk !== landK) { landK = lk; zone = zn; emit('zone', zn); } else zone = zn;
    objT -= dt; if (objT <= 0) { objT = 0.5; updateRoute(); }
    // the HUD, ten times a second
    hudT -= dt; if (hudT <= 0) { hudT = 0.1; emit('hud', hud()); }
    presenceT -= dt; if (presenceT <= 0) { presenceT = enc && enc.foe.kind === 'remote' ? 0.14 : 0.25; for (const q of [...remotes.values()]) { const gone = performance.now() - q.seen; if (gone > (here.has(q.id) ? 60000 : 9000)) dropRemote(q.id); } emit('presence', { ride: RIDE && RIDE.on ? 1 : undefined, fight: enc && enc.foe.kind === 'remote' ? 1 : undefined, level: me.level, hp: +(player.hp / player.maxHp).toFixed(2), g: holding && holding.pose ? 1 : 0, party: me.kit && me.kit.party ? me.kit.party.id : undefined, arm: armLite(), x: +player.pos.x.toFixed(2), y: +player.pos.y.toFixed(2), z: +player.pos.z.toFixed(2), yaw: +player.yaw.toFixed(2), anim: player.st.speed > 4 ? 'run' : player.st.speed > 0.5 ? 'walk' : 'idle' }); }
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
      if (h.on === false || (!me.kit.style && h.a !== 'skill')) continue;
      let ok = false;
      switch (h.c) { case 'always': ok = true; break; case 'first': ok = enc && enc.casts.length === 0; break; case 'selfHp<': ok = f.hp / f.max * 100 < h.v; break; case 'selfHp>': ok = f.hp / f.max * 100 > h.v; break;
        case 'foeHp<': ok = foe.hp / foe.maxHp * 100 < h.v; break; case 'selfMp<': ok = f.mp / Math.max(1, f.maxMp) * 100 < h.v; break; case 'foeCharging': ok = !!(foe.windup && foe.windup.heavy); break;
        case 'foeHas': ok = foe.status[h.v] > 0; break; case 'foeLacks': ok = !(foe.status[h.v] > 0); break; case 'selfHas': ok = player.status[h.v] > 0; break; case 'selfLacks': ok = !(player.status[h.v] > 0); break;
        case 'foeBoss': ok = foe.type === 'boss'; break; case 'foeFaster': ok = (foe.agi || 0) > meSys().agi; break; case 'terrain': ok = terrainHere(player.pos) === h.v; break; }
      if (!ok) continue;
      const aff = skills.map((s, i) => ({ s, i })).filter((x) => !x.s.hold && (x.s.soul ? player.hp > player.maxHp * (x.s.soul + 0.02) : player.mp >= (x.s.mp || 0)) && (!x.s.weapon || foe.pos.distanceTo(player.pos) - (foe.r || 0.5) <= x.s.reach));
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
      if (pick) { emit('habit', { i: pick.i, h }); emit('float', { text: '⟳ ' + pick.s.name, pos: player.pos.clone().setY(player.pos.y + player.H + 0.6), col: '#9fe6ff' }); cast(pick.i, true); return; }
    }
  }
  function habitsOn() { try { return localStorage.getItem('ely.habits') !== '0'; } catch (e) { return true; } }
  function hud() {
    const s = meSys(), v = Math.hypot(player.vel.x, player.vel.y, player.vel.z), m = player.mass;
    const school = SYS().schoolsOf(me)[0], B = PHYS() ? PHYS().budget(me, school) : 0, jPerMp = isFinite(B) ? B / (0.45 * Math.max(1, player.maxMp)) : Infinity;
    return {
      hp: player.hp, maxHp: player.maxHp, mp: player.mp, maxMp: player.maxMp, stamina: player.stamina, zone, dead: player.dead,
      x: player.pos.x, y: player.pos.y, z: player.pos.z, v, vy: player.vel.y, heading: ((-yawCam * 180 / Math.PI) % 360 + 360) % 360 /* v27: this was half a turn out */, mass: m,
      air: airK, ke: 0.5 * m * v * v, pe: m * g * player.pos.y, manaJ: player.mp * jPerMp, budget: B, reach: PHYS() ? PHYS().reach(me) : 0, jump: jumpHeight(),
      draw: drawing ? drawing.k : null, loose: !phone && !noLock && !paused && enabled && !isLocked(), gcd: Math.max(0, Math.max(ready.body, ready.soul) - gms), lanes: { body: Math.max(0, ready.body - gms), soul: Math.max(0, ready.soul - gms) }, maxSta: player.maxSta, casting: castState ? { name: castState.s.name, mech: (castState.s.recipe || castState.s).mech || null, made: (castState.s.recipe || {}).made || null, p: clamp((gms - castState.start) / Math.max(1, castState.until - castState.start), 0, 1), win: castState.weave && castState.q == null ? tr().window * (player.wounds.head > 0 ? 0.5 : 1) / Math.max(1, castState.until - castState.start) : 0 } : null, sneak: sneaking, senses: { blind: clamp(Math.max(player.wounds.eyes / 6, (player.status.blind || 0) / 2), 0, 1), deaf: clamp(player.wounds.ears / 5, 0, 1) }, near: entities.filter((e) => e.kind === 'monster' && !e.dead && flatDist(e, player) < 45), day: daylight, yaw: yawCam + Math.PI, laid: LAYS ? LAYS.list() : [], wounds: Object.keys(player.wounds).filter((w) => player.wounds[w] > 0),
      aim: (() => { const B = BODY(); if (!locked || !locked.src || !B || locked.dead) return null; const a = B.aim(me, locked.src, aimSel, null); return a.part ? { name: a.part.name, ch: Math.round(a.chance * 100), mult: a.mult } : { name: 'the body', ch: 0, n: aimables(locked).length }; })(),
      holding: holding ? { name: holding.s.name, tech: holding.s.tech || null, ms: Math.round(gms - holding.t0) } : null, guard: !!(holding && holding.pose), invisible: !!player.invis, sensing: !!MF.senseOn,
      mine: mineNow(), clock: clock(), threats: threats(), focus: foc ? 2 : CTL.focus ? 1 : 0, target: locked ? targetInfo(locked) : null, combat: !!enc, objective: (() => { const o = objPos(); return o ? { label: (marker || objective || {}).label || '', x: o.x, z: o.z, d: Math.hypot(o.x - player.pos.x, o.z - player.pos.z), way, len: wayLen, next: wayNext } : null; })(), fps: Math.round(fps), status: Object.keys(player.status).filter((k) => player.status[k] > 0), shield: player.shield || 0
    };
  }
  const AIR = { city: { c: new THREE.Color('#2a2143'), d: 0.0022 }, edge: { c: new THREE.Color('#25283a'), d: 0.0032 }, hollows: { c: new THREE.Color('#2c2433'), d: 0.0042 }, jungle: { c: new THREE.Color('#14302c'), d: 0.0055 }, grove: { c: new THREE.Color('#1d2b24'), d: 0.0045 }, heart: { c: new THREE.Color('#123236'), d: 0.0036 },
    /* v33: out there you can see for miles */ downs: { c: new THREE.Color('#33475a'), d: 0.00092 }, steppe: { c: new THREE.Color('#5a5438'), d: 0.00086 }, pine: { c: new THREE.Color('#2a3e46'), d: 0.0013 }, crag: { c: new THREE.Color('#4a4a58'), d: 0.0009 }, snow: { c: new THREE.Color('#7f93a8'), d: 0.0011 }, marsh: { c: new THREE.Color('#3f4a3c'), d: 0.0022 }, dunes: { c: new THREE.Color('#8a6a48'), d: 0.001 }, wilds: { c: new THREE.Color('#2a4a3a'), d: 0.0017 }, glass: { c: new THREE.Color('#7a7488'), d: 0.00088 }, ash: { c: new THREE.Color('#4a332c'), d: 0.0014 }, sea: { c: new THREE.Color('#33505e'), d: 0.001 } };
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };
  const lerpAngle = (a, b, t) => a + angDiff(a, b) * t;
  // compile the shaders a first fight will need now, so the first spell does not stutter
  try {
    const warm = new THREE.Group(); warm.position.copy(camera.position).add(new THREE.Vector3(0, 0, -5).applyQuaternion(camera.quaternion));
    warm.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), MF.GHOST));
    scene.add(warm); MF.warm(true); STORM.warm(true); renderer.compile(scene, camera); STORM.warm(false); MF.warm(false); scene.remove(warm); warm.children[0].geometry.dispose();
  } catch (e) { console.warn(e); }
  raf = requestAnimationFrame(frame);


  return {
    renderer, scene, camera, player, dig: DIG, camp: CAMP,
    get state() { return hud(); }, life: LIFE,
    get board() { return BOARD; }, matter: MATT, trees: TREES, props: PROPS, inReach, harvest, forms: FORMS3, attacks: ATTK, studio: STUDIO, gesture: GEST,
    makeBoard() { if (!BOARD) BOARD = createBoard({ scene, G, player, HQ, emit, MF, setTarget, getTarget: () => locked, makeEntity, dropEntity(e) { if (locked === e) setTarget(null); const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); freeModel(e.model); }, setView(y, p) { yawCam = y; pitch = clamp(p * 0.4, -1.4, 1.4); } }); return BOARD; },
    radar(R) { const o = []; for (const e of entities) if (e !== player && !e.dead && !e.hidden && !e.practice && e.kind !== 'npc' && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < R) o.push([e.pos.x, e.pos.z, e.kind, e.type]); return o; },
    setMode(m) { opt.mode = m; enabled = m !== 'flyover'; },
    pause(p) { paused = !!p; for (const k in keys) keys[k] = false; if (p) { holdEnd(); undraw(); unlock(true); } else if (wantLock) { wantLock = false; lock(); } },
    /* something on the screen has to be clicked: give the mouse back while it is there */
    cursor(on) { if (on) { if (isLocked()) { freed = true; unlock(); } } else if (freed) { freed = false; if (!paused) lock(); } },
    get marker() { return marker; }, setMarker(p) { marker = p ? { x: p.x, z: p.z, r: p.clear || 0, label: p.label || p.name || 'There', id: p.id } : null; wayOf = null; objNode = undefined; updateRoute(); },
    setObjective(o) { objective = o || null; objNode = undefined; updateRoute(); },
    npcGoTo(id, placeOrXZ) {
      const e = npcs.find((x) => x.id === id); if (!e) return;
      let to = placeOrXZ; if (typeof to === 'string') { const n = G.PLACE_NODE[to]; to = n ? G.NODES[n] : [G.place(to).x, G.place(to).z]; }
      const a = G.nearestNode(e.pos.x, e.pos.z), b = G.nearestNode(to[0], to[1]);
      e.path = (a === b ? [] : G.route(a, b).map((k) => G.NODES[k])).concat([[to[0] + 1.5, to[1] + 1.5]]);
      // do not walk back to a junction already behind you
      while (e.path.length > 1 && Math.hypot(e.path[1][0] - e.pos.x, e.path[1][1] - e.pos.z) < Math.hypot(e.path[1][0] - e.path[0][0], e.path[1][1] - e.path[0][1])) e.path.shift();
    },
    npcAt(id) { const e = npcs.find((x) => x.id === id); return e ? { x: e.pos.x, z: e.pos.z, moving: !!(e.path && e.path.length) } : null; },
    get controls() { return Object.assign({}, CTL); },
    setControls(o) { Object.assign(CTL, o || {}); try { localStorage.setItem('ely.ctl', JSON.stringify(CTL)); } catch (e) {} },
    setJoystick(x, y, sprint) { joy.x = x; joy.y = y; joy.sprint = !!sprint; },
    /* what is worth a button just now */
    get rivals() { let n = 0; for (const e of entities) if (e !== player && !e.dead && !e.hidden && (e.kind === 'monster' || e.kind === 'foe' || e.engaged) && flatDist(e, player) < 26) n++; return n; }, get armed() { return skills.find((x) => x.weapon) || null; }, get flies() { const IT = window.ELY_ITEMS, it = IT && !SYS().isOwner(me) && IT.equipped(me, 'main'); return !!(it && ARTS && ARTS.FLY[it.form] && ART3 && !ART3.out(it.id)); }, get closest() { const f = enc && enc.foe; return f && !f.dead ? flatDist(f, player) - (f.r || 0.5) : null; }, coming, get coached() { return COACH.until > 0; }, _coach: COACH,
    jump, roll, interact, cast, focus: focusKey, admire, get admiring() { return !!adm; }, get eyes() { return camL === 0; }, zoomTo: setView, swapView() { setView(camL ? 0 : camWas); }, cycleTarget() { cycleTarget(); if (phone && locked && !CTL.focus) faceTo(locked); }, tame, get ride() { return RIDE; }, release: () => FORMS3 && (FORMS3.happen('call', locked) || emit('toast', 'Nothing of yours is waiting to be called.')), strike: () => bowed() ? (drawBow(true), drawBow(false)) : strikeKey(), bow: drawBow, lookBy(dx, dy) { turn(dx * 0.006 * sens, dy * 0.005 * sens); }, get bowed() { return bowed(); }, get hotbar() { return skills; },
    get _scene() { return scene; }, get bodies() { return entities; }, get story() { return HAMLET; }, pvp, wrath, get dragon() { return DRG.on; }, azarius: DRG, sky: SKY, place(x, z, yaw) { if (LANDS && !G.isHome(x, z)) LANDS.prime(x, z); player.pos.set(x, G.height(x, z) + 0.1, z); player.vel.set(0, 0, 0); if (yaw != null) { player.yaw = yaw; yawCam = yaw + Math.PI; } },
    stats() { const i = renderer.info; return { lvl, viewFar: Math.round(viewFar), fps: Math.round(fps), tickMs: +perf.tick.toFixed(2), renderMs: +perf.render.toFixed(2), frameMs: +perf.frame.toFixed(2), calls: i.render.calls, tris: i.render.triangles, geos: i.memory.geometries, tex: i.memory.textures, progs: i.programs ? i.programs.length : 0, objs: (() => { let n = 0; scene.traverse(() => n++); return n; })() }; },

    castSpell(spell) { const J = JSON.stringify(spell.recipe), own = spell.recipe && allSk.find((x) => x.forged && JSON.stringify(x.recipe) === J); if (own) return cast(-1, false, own); // one you have kept counts like any other
      cast(-1, false, Object.assign({ id: 'imp', improv: true, lv: 1 }, spell)); }, // a successful attempt's one demonstration: not logged
    /* techniques (v5): fire or hold any descriptor; R/X/Q as functions; the held technique; a frozen, steppable clock for tests and screenshots */
    use(desc) { cast(-1, false, desc); }, punch: strikeKey, guard: guardKey, throwArm: throwKey, get arts() { return ART3; }, get flow() { return flow; }, get casting() { return castState && castState.s; },
    hold(desc, on) { if (on) { if (!holding || holding.s !== desc) holdStart(desc, skills.indexOf(desc)); } else if (holding && (!desc || holding.s === desc)) holdEnd(); },
    get holding() { return holding ? { name: holding.s.name, tech: holding.s.tech || null, ms: Math.round(gms - holding.t0) } : null; },
    get techniques() { return allSk.filter((x) => x.tech); },
    debug: { manifest: MF, freeze(on) { frozen = !!on; }, tick(dt) { gms += dt * 1000; tick(dt, gms); }, sim(dt) { gms += dt * 1000; tick(dt, gms); updateCamera(dt); if (SKY.k != null) sunCourse(); }, get gms() { return gms; },
      step(ms, dt = 1 / 30) { const n = Math.max(1, Math.round(ms / 1000 / dt)); for (let i = 0; i < n; i++) { gms += dt * 1000; tick(dt, gms); } updateCamera(dt); sky.position.copy(camera.position); cull(); renderer.info.reset(); if (composer && usingBloom) composer.render(); else renderer.render(scene, camera); if (MF.senseOn) ghostPass(); } },
    setSensitivity(v) { sens = v; localStorage.setItem('ely.sens', String(v)); },
    get target() { return locked; },
    setMe(m) {
      { const a = JSON.stringify((m && m.kit && m.kit.look) || null), b = JSON.stringify((me.kit && me.kit.look) || null); if (m && a !== b && a !== 'null') { M.redress(player.model, m.kit.look, me.species, { god: SYS().isOwner(me) }); } }
      const had = new Set(((me.kit && me.kit.titles) || []).map((t) => t.id)), got = ((m && m.kit && m.kit.titles) || []).filter((t) => !had.has(t.id) && !/r$/.test(t.id));
      if (had.size || (me.kit && me.kit.titles)) for (const t of got) { slowUntil = performance.now() + 2600; emit('title', t); }
      const up = m && m.level > me.level; Object.assign(me, m); CAMP.refresh(); const s = meSys(); player.maxHp = s.hp; player.maxMp = s.mp; player.maxSta = s.sta || 100; if (up && !player.dead) { player.hp = player.maxHp; if (!backwards()) player.mp = player.maxMp; player.stamina = player.maxSta; Object.keys(player.wounds || {}).forEach((w) => { if (typeof player.wounds[w] === 'number') player.wounds[w] = 0; }); } refreshSkills(); refreshPet(); },
    setSpawns(list) { clearMonsters((e) => e.engaged || e.spawn && e.spawn.king || list.some((s) => s.id === e.id)); list.forEach((s) => { if (HAMLET && HAMLET.step && s.x > -350 && Math.abs(s.z) < 240) return; /* the story has its own beasts */ if (!s.used && !CAMP.nearFire(s.x, s.z, 30)) addMonster(s); }); }, // v6-camp: nothing settles near a fire
    spawnFoe(src, kind, args) { const e = spawnFoe(src, kind, args); return e; }, endFoe: endBout, startBout, engageFoe: bout, cycleAim, get aim() { return aimSel; }, letGo, npc: (id) => npcs.find((x) => x.id === id) || null, get wounds() { return player.wounds; },
    removeFoe(e) { if (!e || e.gone) return; if (e.stands) return endBout(e); freeModel(e.model); const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1); },
    get lands() { return LANDS; }, respawn, nearestWell, setRemote, dropRemote, setTarget, hop(d) { keys.Space = !!d; }, get lays() { return LAYS; }, get souls() { return SOULS; }, get realm() { return REALM; }, G, landChanged() { emit('pvp', { k: 'realm' }); }, holdStart, holdEnd, perceives, present(ids) { here = new Set(ids); },
    sit(v) { seated = !!v; }, setView(y, p) { yawCam = y; pitch = clamp(p * 0.4, -1.4, 1.4); }, look(y, p) { yawCam = y; pitch = p; }, get view() { return { yaw: yawCam, pitch, locked: isLocked() }; }, arrive(T) { arr = { t: 0, T }; },
    teleportTo(id) { const p = G.place(id); if (p) { player.pos.set(p.x, G.height(p.x, p.z) + 0.5, p.z); player.vel.set(0, 0, 0); } },
    storm: STORM,
    stormLevel(v) { skyMat.uniforms.uStorm.value = v; },
    liftStone(s, ok) { const o = s.obj.userData.rock; if (!o) return; const y0 = o.position.y; const t0 = performance.now(); const h = ok ? 0.9 : 0.06; (function up() { const t = (performance.now() - t0) / 1600; o.position.y = y0 + Math.sin(Math.min(1, t) * Math.PI) * h; if (t < 1) requestAnimationFrame(up); else o.position.y = y0; })(); player.st.charge = true; setTimeout(() => { player.st.charge = false; }, 1500); },
    known: () => Array.from(known),
    markKnown(id) { known.add(id); },
    get encounter() { return enc; },
    finishEncounter: finish,
    dispose() { alive = false; MF.dispose(); cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('mouseup', onUp); document.removeEventListener('mousemove', onMove); if (isLocked()) document.exitPointerLock(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (composer) composer.dispose && composer.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} canvas.remove(); }
  };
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

export { doll, thumb } from './doll.js';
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
