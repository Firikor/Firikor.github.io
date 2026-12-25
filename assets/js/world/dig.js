/* Digging, in the world: the body at work with a spade (or a pick, or bare hands), the pit it opens, the spoil heap
   beside it, the clods in the air, and whatever the ground gave up, thrown out onto the grass.
   The rules (how much earth, how many joules, how long, what is found) are elysium-dig.js's; this file only shows them.

   The pit is a real hole in what you see: its walls and floor are drawn below the ground and written into the depth
   buffer as if they were at the opening (a ray from the eye through each fragment, cut by the ground's plane), so the
   terrain no longer covers them there while anything standing in front of the hole still does.
   Pooled: at most 40 pits, 48 clods and a few finds and dropped piles; nothing is allocated per frame. */
import * as THREE from 'three';

const MAX_PITS = 40, MAX_CLODS = 48, MAX_PILES = 16, MAX_FINDS = 4;
const DIGR = () => window.ELY_DIG;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const PIT_VS = `
varying vec3 vW; varying vec3 vN;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PIT_FS = `
uniform vec3 uP0; uniform vec3 uN; uniform float uR; uniform mat4 uPV;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec2 uL;
uniform vec3 uSun; uniform vec2 uLight;
varying vec3 vW; varying vec3 vN;
#include <fog_pars_fragment>
float hh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  float above = dot(uN, vW - uP0);
  if (above > 0.0) discard;                       // above the ground: the ground itself is there
  vec3 dir = vW - cameraPosition;
  float den = dot(uN, dir);
  if (abs(den) < 1e-6) discard;
  float t = dot(uN, uP0 - cameraPosition) / den;
  if (t <= 0.0 || t >= 1.0) discard;
  vec3 hit = cameraPosition + dir * t;            // where the eye's ray crosses the ground's plane
  vec3 off = hit - uP0; off -= uN * dot(off, uN);
  if (length(off) > uR) discard;                  // seen through solid ground, not through the opening
  vec4 cp = uPV * vec4(hit, 1.0);
  gl_FragDepth = clamp((cp.z / cp.w) * 0.5 + 0.5, 0.0, 1.0);
  float dep = -above;
  vec3 col = dep < uL.x ? uC0 : (dep < uL.y ? uC1 : uC2);
  col *= 0.82 + 0.3 * hh(floor(vW * 22.0)) + 0.1 * sin(dep * 60.0);
  vec3 n = gl_FrontFacing ? normalize(vN) : -normalize(vN);
  float lam = max(0.0, dot(n, uSun));
  float ao = mix(1.0, 0.28, clamp(dep / 1.1, 0.0, 1.0));
  gl_FragColor = vec4(col * (uLight.x + uLight.y * lam) * ao, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createDig(o) {
  const { scene, G, player, me, terrain, inter, emit, lights } = o;
  const H = player.H || 1.76;
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), tmpE = new THREE.Euler();
  const sunDir = new THREE.Vector3(0.6, 0.6, -0.5).normalize();
  const sharedPV = { value: new THREE.Matrix4() }, sharedSun = { value: sunDir }, sharedLight = { value: new THREE.Vector2(0.3, 0.5) };

  /* ───── the ground as drawn: the terrain mesh is a grid of triangles through G.height at its vertices ───── */
  const tparams = terrain && terrain.geometry && terrain.geometry.parameters;
  const SEG = tparams ? tparams.widthSegments : 300, SIZE = tparams ? tparams.width : G.SIZE, S = SIZE / SEG;
  const vh = (i, j) => G.height(-SIZE / 2 + i * S, -SIZE / 2 + j * S);
  function drawnGround(x, z, outN) { // the height of the drawn triangle under (x, z), and its normal
    if (G.drawn && !G.isHome(x, z)) { const y = G.drawn(x, z); if (outN) outN.set(-(G.drawn(x + 1, z) - G.drawn(x - 1, z)) / 2, 1, -(G.drawn(x, z + 1) - G.drawn(x, z - 1)) / 2).normalize(); return y; }
    const fi = (x + SIZE / 2) / S, fj = (z + SIZE / 2) / S, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const ha = vh(i, j), hb = vh(i, j + 1), hc = vh(i + 1, j + 1), hd = vh(i + 1, j);
    let y;
    if (u + v <= 1) { y = ha + u * (hd - ha) + v * (hb - ha); if (outN) outN.set(-(hd - ha) / S, 1, -(hb - ha) / S).normalize(); }
    else { y = hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc); if (outN) outN.set(-(hc - hb) / S, 1, -(hc - hd) / S).normalize(); }
    return y;
  }

  /* ───── shared pieces ───── */
  const pitBase = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uP0: { value: new THREE.Vector3() }, uN: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: 0.3 }, uPV: { value: null },
      uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uL: { value: new THREE.Vector2(0.6, 1.2) },
      uSun: { value: null }, uLight: { value: null } }]),
    vertexShader: PIT_VS, fragmentShader: PIT_FS, fog: true, side: THREE.BackSide
  });
  const pitGeo = new THREE.CylinderGeometry(1, 0.86, 1, 14, 3, false).translate(0, -0.5, 0); // top at 0, floor at −1; seen from inside
  const ringGeo = (() => { // disturbed earth around the opening, fading out over the grass
    const g = new THREE.RingGeometry(1, 2.1, 20, 2).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), a = clamp((2.1 - r) / 1.1, 0, 1); c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = 0.92 * a * a; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
  })();
  const heapGeo = (() => { // a mound of loose earth: a low dome, lumpy
    const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(x * 9.1 + z * 4.3) * Math.cos(z * 7.7 - x * 2.9) * (y < 0.98 ? 1 : 0); p.setXYZ(i, x * n, y * n, z * n); }
    g.computeVertexNormals(); return g;
  })();
  const soilMats = new Map();
  const soilMat = (col) => { if (!soilMats.has(col)) soilMats.set(col, new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 1, metalness: 0, flatShading: true })); return soilMats.get(col); };
  const decalMat = (col) => new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 1, metalness: 0, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  /* ───── the pits ───── */
  const pits = [];
  function newPit() {
    const mat = pitBase.clone(); mat.uniforms.uPV = sharedPV; mat.uniforms.uSun = sharedSun; mat.uniforms.uLight = sharedLight;
    const pit = new THREE.Mesh(pitGeo, mat); pit.renderOrder = 1;
    pit.onBeforeRender = (r, s, cam) => { sharedPV.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); };
    const ring = new THREE.Mesh(ringGeo, decalMat('#3a2a1c')); ring.renderOrder = 2; ring.receiveShadow = true;
    const heap = new THREE.Mesh(heapGeo, soilMat('#4f3a29')); heap.castShadow = true; heap.receiveShadow = true;
    const p = { key: null, x: 0, z: 0, y0: 0, n: new THREE.Vector3(0, 1, 0), steps: 0, depth: 0, side: 0.4, heapV: 0, t: 0, pit, ring, heap, heapX: 0, heapZ: 0, soil: null, prof: null };
    pit.visible = ring.visible = heap.visible = false;
    scene.add(pit, ring, heap); pits.push(p); return p;
  }
  function pitFor(key, x, z) {
    let p = pits.find((q) => q.key === key);
    if (p) return p;
    p = pits.length < MAX_PITS ? newPit() : pits.slice().sort((a, b) => a.t - b.t)[0]; // the oldest makes way
    p.key = key; p.x = x; p.z = z; p.steps = 0; p.depth = 0; p.heapV = 0; p.t = performance.now();
    p.y0 = drawnGround(x, z, p.n) + 0.015;
    // the heap goes beside the pit, on the side away from the slope's fall if there is one, else to the right
    const ang = Math.atan2(p.n.x, p.n.z) + (Math.hypot(p.n.x, p.n.z) > 0.05 ? 0 : 1.2);
    p.heapX = x + Math.sin(ang) * 0.95; p.heapZ = z + Math.cos(ang) * 0.95;
    const gr = DIGR() && DIGR().ground(x, z);
    p.prof = gr && gr.ok ? DIGR().PROFILE[gr.profile] : [[0.6, 'loam'], [1.2, 'clay'], [9, 'gravel']];
    const U = p.pit.material.uniforms, SO = DIGR() ? DIGR().SOILS : {};
    const col = (i) => (SO[(p.prof[Math.min(i, p.prof.length - 1)] || [])[1]] || { col: '#4f3a29' }).col;
    U.uC0.value.set(gr && gr.path ? SO.path.col : col(0)); U.uC1.value.set(col(1)); U.uC2.value.set(col(2));
    U.uL.value.set(gr && gr.path ? 0.2 : p.prof[0][0], p.prof.length > 1 ? p.prof[1][0] : 99);
    p.ring.material.color.set(gr && gr.ok ? col(0) : '#3a2a1c').multiplyScalar(0.8);
    shape(p, 0, 0);
    return p;
  }
  // draw a pit at a depth, with a heap of a volume
  function shape(p, depth, heapV) {
    p.depth = depth; p.heapV = heapV;
    const R = DIGR(), side = R ? R.sideAt(Math.max(0, Math.round(depth / R.STEP) - 1)) : 0.4, r = Math.max(0.22, side * 0.62);
    const show = depth > 0.005;
    p.pit.visible = p.ring.visible = show; p.heap.visible = heapV > 0.002;
    const U = p.pit.material.uniforms; U.uP0.value.set(p.x, p.y0, p.z); U.uN.value.copy(p.n); U.uR.value = r * (1 - 0.14 * 0.35 / (depth + 0.35)); // the wall's own radius where it meets the ground
    p.pit.position.set(p.x, p.y0 + 0.35, p.z); p.pit.scale.set(r, depth + 0.35, r); p.pit.updateMatrix();
    p.ring.position.set(p.x, p.y0 + 0.006, p.z); p.ring.quaternion.setFromUnitVectors(UP, p.n); p.ring.scale.setScalar(r); p.ring.updateMatrix();
    // a dome of loose earth: V = ⅔·π·r²·h with h = 0.55 r (about the angle loose earth rests at)
    const hr = Math.cbrt(Math.max(heapV, 1e-6) / (2 / 3 * Math.PI * 0.55));
    p.heap.position.set(p.heapX, drawnGround(p.heapX, p.heapZ) - 0.03, p.heapZ); p.heap.scale.set(hr, hr * 0.55, hr * 0.92); p.heap.rotation.y = p.x * 3.7; p.heap.updateMatrix();
  }
  function heapVolume(steps) { const R = DIGR(); let v = 0; for (let s = 0; s < steps; s++) { const sd = R.sideAt(s); v += sd * sd * R.STEP * R.BULK; } return v; }

  /* ───── clods in the air ───── */
  const clodGeo = new THREE.DodecahedronGeometry(1, 0), clodMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true });
  const clods = new THREE.InstancedMesh(clodGeo, clodMat, MAX_CLODS); clods.frustumCulled = false; clods.castShadow = true;
  const C0 = new THREE.Color('#4f3a29'); for (let i = 0; i < MAX_CLODS; i++) clods.setColorAt(i, C0);
  const cl = Array.from({ length: MAX_CLODS }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0.05, rest: 0, rot: 0, floor: 0 }));
  const M4 = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX_CLODS; i++) clods.setMatrixAt(i, ZERO);
  scene.add(clods);
  let clodNext = 0;
  function throwClods(p, n, col, kgEach, rho) {
    C0.set(col);
    for (let k = 0; k < n; k++) {
      const c = cl[clodNext], i = clodNext; clodNext = (clodNext + 1) % MAX_CLODS;
      c.on = true; c.rest = 0; c.rot = Math.random() * 6;
      c.r = clamp(Math.cbrt(3 * (kgEach * (0.4 + Math.random() * 0.9)) / (4 * Math.PI * rho)), 0.025, 0.09); // a real lump of that soil
      c.p.set(p.x + (Math.random() - 0.5) * 0.2, p.y0 + 0.05, p.z + (Math.random() - 0.5) * 0.2);
      // a ballistic arc onto the heap: flight time T, so v = Δ/T and vy = Δy/T + gT/2
      const tx = p.heapX + (Math.random() - 0.5) * 0.5, tz = p.heapZ + (Math.random() - 0.5) * 0.5, T = 0.5 + Math.random() * 0.15;
      c.floor = drawnGround(tx, tz) + 0.04;
      c.v.set((tx - c.p.x) / T, (c.floor + 0.25 - c.p.y) / T + 9.81 * T / 2, (tz - c.p.z) / T);
      clods.setColorAt(i, C0);
    }
    if (clods.instanceColor) clods.instanceColor.needsUpdate = true;
  }
  function clodTick(dt) {
    let any = false;
    for (let i = 0; i < MAX_CLODS; i++) {
      const c = cl[i]; if (!c.on) continue; any = true;
      if (c.rest > 0) { c.rest -= dt; if (c.rest <= 0) { c.on = false; clods.setMatrixAt(i, ZERO); continue; } }
      else {
        c.v.y -= 9.81 * dt; c.p.addScaledVector(c.v, dt); c.rot += dt * 7;
        if (c.p.y <= c.floor + c.r * 0.5 && c.v.y < 0) { c.p.y = c.floor + c.r * 0.3; c.v.set(0, 0, 0); c.rest = 1.6; }
      }
      tmpE.set(c.rot, c.rot * 0.7, 0); tmpQ.setFromEuler(tmpE); tmpV2.set(c.r, c.r * 0.8, c.r);
      M4.compose(c.p, tmpQ, tmpV2); clods.setMatrixAt(i, M4);
    }
    if (any) clods.instanceMatrix.needsUpdate = true;
  }

  /* ───── tools in the hands, and what the ground gives ───── */
  const steel = new THREE.MeshStandardMaterial({ color: '#b9c0cc', metalness: 0.6, roughness: 0.35, flatShading: true });
  const bronze = new THREE.MeshStandardMaterial({ color: '#7d6a3e', metalness: 0.5, roughness: 0.55, flatShading: true });
  const ash = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.8, flatShading: true });
  function spadeModel(old) { // the grip at the origin, the haft down −y, the blade at the end, its face towards +z
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.95, 6).translate(0, -0.475, 0), ash));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 6).rotateZ(Math.PI / 2), ash));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.27, 0.006).translate(0, -0.95 - 0.135, 0), old ? bronze : steel); blade.rotation.x = 0; g.add(blade);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.08, 6).translate(0, -0.93, 0), old ? bronze : steel));
    return g;
  }
  function pickModel() { // the grip at the origin, the haft along +y, the head across it at the top
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.85, 6).translate(0, 0.425, 0), ash));
    const head = new THREE.Group(); head.position.y = 0.84; g.add(head);
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), steel));
    head.add(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.26, 5).rotateX(Math.PI / 2).translate(0, 0, 0.17), steel));
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.22).translate(0, 0, -0.14), steel));
    return g;
  }
  const tools = { spade: spadeModel(false), oldspade: spadeModel(true), pick: pickModel() };
  for (const k in tools) { tools[k].visible = false; tools[k].traverse((m) => { if (m.isMesh) m.castShadow = true; }); player.model.add(tools[k]); }

  const findGeos = {}, findMats = {};
  function findMesh(th) { // to scale: a find's size follows from its mass and what it is made of
    const R = DIGR(), F = th.kind === 'find' ? R.FINDS[th.id] : null;
    const key = th.kind + ':' + th.id;
    if (!findGeos[key]) {
      let g, col = '#7a6a58', opt = {};
      const rr = (kg, rho) => clamp(Math.cbrt(3 * kg / (4 * Math.PI * rho)), 0.018, 0.2);
      if (th.kind === 'coin') { g = new THREE.CylinderGeometry(0.012, 0.012, 0.0025, 10); col = '#8c7a46'; opt = { metalness: 0.6, roughness: 0.5 }; }
      else if (th.kind === 'tool') { g = null; }
      else if (th.kind === 'mat') { const I = window.ELY_ITEMS, so = R.SOILS[th.id], m = I && I.MAT[th.id]; const rho = so ? so.rho : m ? m.rho : 2000; col = so ? so.col : m ? m.col : '#d8ccb0'; g = th.id === 'bone' ? new THREE.CylinderGeometry(0.018, 0.022, 0.3, 6).rotateZ(1.3) : new THREE.DodecahedronGeometry(rr(th.n, rho), 0); }
      else if (F) {
        col = F.col; const r = rr(F.kg, F.shape === 'drop' ? 1080 : F.shape === 'crystal' ? 2650 : 2600);
        switch (th.id) {
          case 'fossil': g = new THREE.TorusGeometry(0.05, 0.022, 6, 12); break;
          case 'amber': g = new THREE.SphereGeometry(r, 8, 6).scale(1, 0.7, 1.2); opt = { transparent: true, opacity: 0.85, roughness: 0.2 }; break;
          case 'crystal': g = new THREE.OctahedronGeometry(1, 0).scale(0.022, 0.07, 0.022); opt = { transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.1 }; break;
          case 'relic-greave': g = new THREE.CylinderGeometry(0.07, 0.06, 0.48, 10, 1, true, 0, Math.PI); opt = { side: THREE.DoubleSide, metalness: 0.5, roughness: 0.6 }; break;
          case 'relic-tablet': g = new THREE.BoxGeometry(0.13, 0.03, 0.18); break;
          case 'relic-lens': g = new THREE.SphereGeometry(0.035, 12, 6).scale(1, 0.25, 1); opt = { transparent: true, opacity: 0.6, roughness: 0.02 }; break;
          case 'relic-tooth': g = new THREE.ConeGeometry(0.035, 0.32, 6).rotateZ(1.4); break;
          case 'relic-ring': g = new THREE.TorusGeometry(0.009, 0.0025, 6, 14); opt = { roughness: 0.1 }; break;
          case 'relic-blade': g = new THREE.BoxGeometry(0.35, 0.004, 0.04); opt = { metalness: 0.8, roughness: 0.15 }; break;
          case 'relic-bell': g = new THREE.CylinderGeometry(0.02, 0.045, 0.07, 10, 1, true); opt = { side: THREE.DoubleSide, metalness: 0.6, roughness: 0.4 }; break;
          case 'relic-mask': g = new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1.25, 0.5); opt = { side: THREE.DoubleSide, metalness: 0.55, roughness: 0.45 }; break;
          default: g = new THREE.DodecahedronGeometry(r, 0);
        }
      }
      findGeos[key] = g; findMats[key] = new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(col), roughness: 0.7, metalness: 0.05, flatShading: true }, opt));
    }
    if (th.kind === 'tool') { const s = spadeModel(!!th.old); s.rotation.z = Math.PI / 2; const w = new THREE.Group(); w.add(s); w.userData.own = true; return w; }
    const grp = new THREE.Group(), n = th.kind === 'coin' ? Math.min(9, th.n) : 1;
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(findGeos[key], findMats[key]); m.castShadow = true; if (n > 1) { m.position.set((Math.random() - 0.5) * 0.06, i * 0.003, (Math.random() - 0.5) * 0.06); m.rotation.y = Math.random() * 3; } grp.add(m); }
    return grp;
  }
  const flying = []; // finds in the air or lying beside the pit, and piles you dropped
  function addFlying(obj, from, to, after, life) {
    scene.add(obj); obj.position.copy(from);
    const T = 0.75, v = new THREE.Vector3((to.x - from.x) / T, (to.y - from.y) / T + 9.81 * T / 2, (to.z - from.z) / T);
    const f = { obj, v, floor: to.y, rest: 0, life, after, spin: 4 + Math.random() * 3, own: !!obj.userData.own };
    flying.push(f);
    while (flying.filter((x) => !x.pile).length > MAX_FINDS) { const old = flying.find((x) => !x.pile); dropFlying(old); }
    return f;
  }
  function dropFlying(f) { const i = flying.indexOf(f); if (i >= 0) flying.splice(i, 1); scene.remove(f.obj); if (f.own) f.obj.traverse((m) => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); } // shared shapes stay
  function flyTick(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      if (f.rest === 0) {
        f.v.y -= 9.81 * dt; f.obj.position.addScaledVector(f.v, dt); f.obj.rotation.x += f.spin * dt; f.obj.rotation.z += f.spin * 0.6 * dt;
        if (f.obj.position.y <= f.floor && f.v.y < 0) { f.obj.position.y = f.floor; f.obj.rotation.x = f.obj.rotation.z = 0; f.rest = 1e-6; if (f.after) { const a = f.after; f.after = null; a(); } }
      } else if (f.life > 0) { f.rest += dt; if (f.rest > f.life) { const k = clamp(1 - (f.rest - f.life) / 0.6, 0, 1); f.obj.scale.setScalar(Math.max(0.001, k)); if (k <= 0) dropFlying(f); } }
    }
  }

  /* ───── the work: one dig, played out over the time it really takes ───── */
  let job = null;
  const stance = new THREE.Vector3();
  function play(res, done) {
    const R = DIGR(); if (!R || !res) { if (done) done(res); return; }
    if (job) finish(true);
    const p = pitFor(res.cell, res.x, res.z);
    const d0 = (res.steps - 1) * R.STEP, d1 = res.steps * R.STEP;
    if (p.steps < res.steps - 1) { p.steps = res.steps - 1; shape(p, d0, heapVolume(p.steps)); }
    p.t = performance.now();
    // stand at the edge, facing the pit (keep the side you came from)
    let ax = player.pos.x - p.x, az = player.pos.z - p.z; const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
    const back = Math.max(0.55, res.side * 0.62 + 0.38);
    stance.set(p.x + ax * back, G.height(p.x + ax * back, p.z + az * back), p.z + az * back);
    player.pos.copy(stance); player.vel.set(0, 0, 0); player.yaw = Math.atan2(-ax, -az);
    const tool = res.tool === 'spade' ? (findTool('spade') || {}).old ? 'oldspade' : 'spade' : res.tool;
    const T = Math.max(1.5, +res.t || 3), period = tool === 'pick' ? 1.7 : tool === 'hands' ? 1.1 : 1.45;
    job = { res, p, d0, d1, v0: heapVolume(res.steps - 1), v1: heapVolume(res.steps), T, el: 0, period, strokes: Math.max(1, Math.floor(T / period)), done, tool, last: -1,
      soil: R.SOILS[res.soil] || R.SOILS.loam, side: Math.sign(Math.sin(p.x * 13.1)) || 1 };
    const held = player.model.userData.held; job.heldWas = held && held.hand ? held.hand.visible : null; if (held && held.hand) held.hand.visible = false;
    for (const k in tools) tools[k].visible = k === tool;
  }
  function findTool(kind) { return ((me.kit && me.kit.tools) || []).find((t) => t.kind === kind); }
  function finish(abort) {
    const j = job; if (!j) return; job = null;
    shape(j.p, j.d1, j.v1); j.p.steps = j.res.steps;
    for (const k in tools) tools[k].visible = false;
    const held = player.model.userData.held; if (held && held.hand && j.heldWas != null) held.hand.visible = j.heldWas;
    player.st.dig = null;
    const th = j.res.find;
    if (th && !j.res.left) {
      // the last spadeful turns it up: out of the pit's floor, over the lip, onto the grass at your feet
      const obj = findMesh(th), from = tmpV.set(j.p.x, j.p.y0 - j.d1 + 0.05, j.p.z).clone();
      const sx = player.pos.x + Math.cos(player.yaw) * 0.55, sz = player.pos.z - Math.sin(player.yaw) * 0.55;
      addFlying(obj, from, new THREE.Vector3(sx, drawnGround(sx, sz) + 0.02, sz), () => { if (j.done) j.done(j.res); }, 6);
      if (abort && j.done) { const d = j.done; j.done = null; d(j.res); }
    } else if (j.done) j.done(j.res);
  }
  // arms reaching for a point given in the model's own space (the model faces +z)
  const aim = new THREE.Vector3(), chestQ = new THREE.Quaternion();
  function reach(u, arm, side, gx, gy, gz) {
    const a = 0.17 * H, b = 0.16 * H, sh = u.arms[arm].sh;
    chestQ.setFromEuler(u.chest.rotation).invert();
    aim.set(gx, gy - u.hips.position.y, gz).applyQuaternion(chestQ);
    aim.x -= sh.position.x; aim.y -= sh.position.y; aim.z -= sh.position.z;
    const d = clamp(aim.length(), 0.25 * H, a + b - 1e-3); aim.normalize();
    const ce = clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1), e = Math.PI - Math.acos(-ce) ; // elbow flexion
    const alpha = Math.atan2(b * Math.sin(e), a + b * Math.cos(e));
    sh.rotation.x = Math.atan2(-aim.z, -aim.y) + alpha; sh.rotation.z = Math.asin(clamp(aim.x, -1, 1)); sh.rotation.y = 0;
    u.arms[arm].el.rotation.x = -e;
  }
  function pose(dt) {
    const j = job, u = player.model.userData; if (!u || u.kind !== 'humanoid') return;
    const ph = (j.el % j.period) / j.period; let lean, crouch, twist = 0, gy, gz, gx = 0, tilt;
    const tool = tools[j.tool];
    if (j.tool === 'hands') {
      // kneel at the lip and scoop: both hands down into the pit, then out to the side
      const sc = Math.sin(ph * Math.PI * 2);
      lean = 0.95 + 0.1 * sc; crouch = 0.42; twist = ph > 0.55 && ph < 0.9 ? 0.5 * j.side * Math.sin((ph - 0.55) / 0.35 * Math.PI) : 0;
      gx = 0; gy = 0.12 * H - 0.08 * sc; gz = 0.5 + 0.06 * sc;
      reach(u, 0, -1, gx - 0.08, gy, gz); reach(u, 1, 1, gx + 0.08, gy, gz);
    } else if (j.tool === 'pick') {
      // a swing over the shoulder and down into the rock, then a pry
      let ang; // haft angle from straight up, positive tips the head forward and down
      if (ph < 0.45) { const k = ease(ph / 0.45); ang = lerp(0.4, -0.5, k); gy = lerp(0.62, 0.95, k) * H; gz = lerp(0.3, 0.05, k); }
      else if (ph < 0.6) { const k = (ph - 0.45) / 0.15; ang = lerp(-0.5, 2.6, k * k); gy = lerp(0.95, 0.4, k) * H; gz = lerp(0.05, 0.25, k); }
      else if (ph < 0.85) { const k = ease((ph - 0.6) / 0.25); ang = 2.6 - 0.35 * Math.sin(k * Math.PI); gy = 0.4 * H; gz = 0.25; }
      else { const k = ease((ph - 0.85) / 0.15); ang = lerp(2.6, 0.4, k); gy = lerp(0.4, 0.62, k) * H; gz = lerp(0.25, 0.3, k); }
      lean = 0.2 + 0.35 * clamp(ang / 2.6, 0, 1); crouch = 0.12 + 0.12 * clamp(ang / 2.6, 0, 1);
      tool.position.set(0, gy, gz); tool.rotation.set(ang, 0, 0);
      reach(u, 0, -1, -0.03, gy, gz); reach(u, 1, 1, 0.03, gy + 0.12 * Math.cos(ang), gz + 0.12 * Math.sin(ang));
    } else {
      // drive the blade in, lever back, lift, turn and throw onto the heap, come back
      let k;
      if (ph < 0.28) { k = ease(ph / 0.28); gy = lerp(0.66, 0.5, k); gz = lerp(0.28, 0.42, k); tilt = lerp(0.42, 0.15, k); }
      else if (ph < 0.45) { k = ease((ph - 0.28) / 0.17); gy = lerp(0.5, 0.44, k); gz = lerp(0.42, 0.16, k); tilt = lerp(0.15, 0.55, k); }
      else if (ph < 0.72) { k = ease((ph - 0.45) / 0.27); gy = lerp(0.44, 0.62, k); gz = lerp(0.16, 0.3, k); tilt = lerp(0.55, 0.95, k); twist = 0.85 * k; }
      else if (ph < 0.84) { k = ease((ph - 0.72) / 0.12); gy = lerp(0.62, 0.7, k); gz = lerp(0.3, 0.42, k); tilt = lerp(0.95, 1.35, k); twist = 0.85 + 0.25 * k; }
      else { k = ease((ph - 0.84) / 0.16); gy = lerp(0.7, 0.66, k); gz = lerp(0.42, 0.28, k); tilt = lerp(1.35, 0.42, k); twist = lerp(1.1, 0, k); }
      gy *= H; twist *= j.side;
      lean = 0.18 + 0.32 * (1 - gy / (0.7 * H)) * 2; crouch = 0.1 + 0.12 * (1 - gy / (0.7 * H)) * 3;
      // the spade turns with the shoulders: its grip and blade are carried round towards the heap
      const cs = Math.cos(twist), sn = Math.sin(twist), x0 = gx, z0 = gz;
      gx = x0 * cs + z0 * sn; gz = -x0 * sn + z0 * cs;
      tool.position.set(gx, gy, gz); tool.rotation.set(-tilt, twist, 0, 'YXZ');
      const hx = gx + Math.sin(twist) * Math.sin(tilt) * 0.42, hy = gy - Math.cos(tilt) * 0.42, hz = gz + Math.cos(twist) * Math.sin(tilt) * 0.42;
      u.chest.rotation.y = twist * 0.55;
      reach(u, 1, 1, gx, gy, gz); reach(u, 0, -1, hx, hy, hz);
    }
    u.chest.rotation.x = lean; if (j.tool !== 'spade') u.chest.rotation.y = twist;
    u.hips.position.y = u.H * 0.47 - crouch * 0.3 * u.H;
    const knee = crouch * 2.2; u.legs[0].thigh.rotation.x = -knee * 0.55; u.legs[1].thigh.rotation.x = -knee * 0.4; u.legs[0].knee.rotation.x = knee; u.legs[1].knee.rotation.x = knee * 0.8;
  }
  function jobTick(dt) {
    const j = job;
    if (Math.hypot(player.pos.x - stance.x, player.pos.z - stance.z) > 0.3) { finish(true); return; } // you walked away
    player.vel.x = player.vel.z = 0;
    j.el += dt;
    const k = clamp(j.el / j.T, 0, 1);
    // the stroke's throw: the earth it carries leaves the blade
    const stroke = Math.floor(j.el / j.period), ph = (j.el % j.period) / j.period, tossAt = j.tool === 'pick' ? 0.55 : j.tool === 'hands' ? 0.75 : 0.8;
    if (ph >= tossAt && stroke !== j.last && stroke < j.strokes) {
      j.last = stroke;
      const kgStroke = j.res.kg / j.strokes;
      throwClods(j.p, j.tool === 'pick' ? 2 : 4, j.soil.col, kgStroke / 5, j.soil.rho);
    }
    // the pit deepens and the heap grows as the strokes go
    const kk = clamp((j.last + 1) / j.strokes, 0, 1) * 0.92 + k * 0.08;
    shape(j.p, lerp(j.d0, j.d1, kk), lerp(j.v0, j.v1, kk));
    if (j.el >= j.T) finish(false); else pose(dt);
  }

  /* ───── a prompt at your own pits ───── */
  const entry = { kind: 'dig', x: 0, z: 0, r: 1.7, label: null, act: () => { if (window.ELY_INV && window.ELY_INV.dig) window.ELY_INV.dig(); } };
  if (inter) inter.push(entry);
  let near = null, nearT = 0;
  function nearTick(dt) {
    nearT -= dt; if (nearT > 0) return; nearT = 0.25;
    let best = null, bd = 2.2; const R = DIGR();
    for (const p of pits) { if (!p.key || p.depth <= 0) continue; const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); if (d < bd) { bd = d; best = p; } }
    near = best;
    if (best && !job) { entry.x = best.x; entry.z = best.z; entry.label = best.steps >= (R ? R.MAX_STEPS : 8) ? null : 'Dig deeper (' + (best.depth).toFixed(1) + ' m down) · G'; }
    else entry.label = null;
  }

  /* ───── what you put down stays where you put it (for this visit) ───── */
  function pile(th) {
    if (!th) return;
    const piles = flying.filter((f) => f.pile); if (piles.length >= MAX_PILES) dropFlying(piles[0]);
    let obj;
    if (th.kind === 'mat') { const R = DIGR(), so = R.SOILS[th.id], I = window.ELY_ITEMS, m = I && I.MAT[th.id]; const rho = so ? so.rho : m ? m.rho : 1500;
      obj = new THREE.Mesh(heapGeo, soilMat(so ? so.col : m ? m.col : '#8a7a66')); const V = th.kg / rho * 1.3, r = Math.cbrt(V / (2 / 3 * Math.PI * 0.55)); obj.scale.set(r, r * 0.55, r); obj.castShadow = true; }
    else obj = findMesh(th.kind === 'item' ? { kind: 'mat', id: 'iron', n: Math.max(1, th.kg) } : th);
    const a = Math.random() * 6.28, x = player.pos.x + Math.sin(a) * 0.6, z = player.pos.z + Math.cos(a) * 0.6;
    const f = addFlying(obj, tmpV.set(player.pos.x, player.pos.y + 1.0, player.pos.z).clone(), new THREE.Vector3(x, drawnGround(x, z) + 0.01, z), null, 0);
    f.pile = true;
  }

  /* ───── the pits you left last time, if they have not slumped back ───── */
  function restore() {
    const R = DIGR(); if (!R) return;
    for (const q of R.pits(me)) { const p = pitFor(q.key, q.x, q.z); p.steps = q.d; shape(p, q.d * R.STEP, heapVolume(q.d)); }
  }
  restore();
  function foreign(key, x, z, depth) { const R = DIGR(); if (!R || pits.filter((q) => q.key).length > MAX_PITS - 6) return; const p = pitFor(key, x, z); p.steps = Math.max(1, Math.round(depth / R.STEP)); shape(p, p.steps * R.STEP, heapVolume(p.steps)); } // somebody else's

  function tick(dt) {
    // light for the pit walls follows the sky's own lights
    if (lights) {
      if (lights.sun) { sunDir.copy(lights.sun.position).sub(lights.sun.target.position).normalize(); }
      sharedLight.value.set(0.16 * (lights.hemi ? lights.hemi.intensity : 1.7) + 0.05, 0.13 * (lights.sun ? lights.sun.intensity : 3.4));
    }
    if (job) jobTick(dt);
    clodTick(dt); flyTick(dt); nearTick(dt);
    // a heavy pack: past the comfortable load, every step costs breath
    const f = DIGR() ? DIGR().speedFactor(me) : 1;
    if (f < 1 && player.st.speed > 0.6) player.stamina = Math.max(0, player.stamina - (1 - f) * 40 * dt);
  }

  return { foreign,
    play, tick, pile, restore,
    cancel() { if (job) finish(true); },
    get busy() { return !!job; },
    get progress() { if (!job) return null; const j = job.res; return { p: clamp(job.el / job.T, 0, 1), t: job.T, el: job.el, J: j.J.total, soil: j.soilName, tool: j.tool, kg: j.kg }; },
    nearHole(x, z, r) { let best = null, bd = r || 1.8; for (const p of pits) { if (!p.key || p.depth <= 0) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best ? { key: best.key, x: best.x, z: best.z, steps: best.steps, depth: best.depth } : null; },
    get pits() { return pits.filter((p) => p.key && p.depth > 0).map((p) => ({ key: p.key, x: p.x, z: p.z, steps: p.steps, depth: +p.depth.toFixed(2), heap: +p.heapV.toFixed(3) })); },
    drawnGround
  };
}
