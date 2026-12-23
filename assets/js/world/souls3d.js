/* Souls (v24). A soul does not fit in three dimensions. What you can sense of one is its shadow: a solid of four to eight dimensions,
   turning in planes that are not here, projected down until it can be seen. Every soul has its own: the magic it leans to gives the family of
   solid, its level gives the number of dimensions, and who it is gives the way it turns. It frays when its body is hurt.
   Whenever a spell takes effect the soul that made it is there for a moment, unfolding a dimension at a time: a point, a line, a square, a cube, and on. */
import * as THREE from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (t) => { let a = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619); return a >>> 0; };
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const COL = { Thermal: ['#ff5a26', '#ffd27a'], Kinetic: ['#8fa6c8', '#ffffff'], Electromagnetic: ['#3f7bff', '#fff27a'], Chemistry: ['#2fbf5a', '#e6ff6a'], Antimatter: ['#6a2cff', '#ffd0ff'], Healing: ['#12c79a', '#d8fff0'], Manipulation: ['#c02cff', '#6affff'], Demon: ['#8a0018', '#ff5a3c'], Divine: ['#ffb52e', '#ffffff'] }, SCHOOLS = Object.keys(COL).slice(0, 8);

/* ───── the solids ───── points in n dimensions, and which are joined */
const d2 = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) * (a[i] - b[i]); return s; };
function joined(P, want) { const E = []; let m = Infinity; if (want == null) { for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) m = Math.min(m, d2(P[i], P[j])); } else m = want; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (Math.abs(d2(P[i], P[j]) - m) < 1e-6) E.push([i, j]); return E; }
const zero = (n) => new Array(n).fill(0);
const SOLID = {
  cube(n) { const P = []; for (let i = 0; i < 1 << n; i++) P.push(zero(n).map((_, k) => (i >> k & 1 ? 1 : -1))); return { P, E: joined(P, 4) }; },
  cross(n) { const P = []; for (let k = 0; k < n; k++) for (const s of [1, -1]) { const v = zero(n); v[k] = s; P.push(v); } return { P, E: joined(P, 2) }; },
  simplex(n) { const P = []; for (let i = 0; i <= n; i++) { const v = zero(n); for (let k = 0; k < n; k++) { if (k < i - 1) v[k] = 0; } P.push(v); } // built one corner at a time, all at the same distance
    for (let i = 1; i <= n; i++) { for (let k = 0; k < i - 1; k++) { let s = 0; for (let q = 0; q < k; q++) s += P[i][q] * P[k + 1][q]; P[i][k] = (0.5 - s) / P[k + 1][k]; } let r = 1; for (let k = 0; k < i - 1; k++) r -= P[i][k] * P[i][k]; P[i][i - 1] = Math.sqrt(Math.max(0, r)); }
    const c = zero(n); P.forEach((v) => v.forEach((x, k) => { c[k] += x / P.length; })); P.forEach((v) => v.forEach((x, k) => { v[k] -= c[k]; })); const E = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) E.push([i, j]); return { P, E }; },
  twins(n) { const a = SOLID.simplex(n), m = a.P.length; return { P: a.P.concat(a.P.map((v) => v.map((x) => -x))), E: a.E.concat(a.E.map(([i, j]) => [i + m, j + m])).concat(a.P.map((_, i) => [i, i + m])) }; }, // a solid and its opposite, held apart
  roots(n) { const P = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (const a of [1, -1]) for (const b of [1, -1]) { const v = zero(n); v[i] = a; v[j] = b; P.push(v); } return { P, E: joined(P, 2) }; }, // in four dimensions this is the 24-cell
  demi(n) { const c = SOLID.cube(n).P.filter((v) => v.filter((x) => x > 0).length % 2 === 0); return { P: c, E: joined(c, 8) }; },
  duo(n, r) { const p = 3 + Math.floor(r() * 5), q = 4 + Math.floor(r() * 5), P = [], E = []; for (let i = 0; i < p; i++) for (let j = 0; j < q; j++) { const v = zero(n), a = i / p * 6.2832, b = j / q * 6.2832; v[0] = Math.cos(a); v[1] = Math.sin(a); v[2] = Math.cos(b); v[3] = Math.sin(b); for (let k = 4; k < n; k++) v[k] = 0.7 * Math.cos(a * (k - 3) + b * (k - 2)); P.push(v); E.push([i * q + j, i * q + (j + 1) % q], [i * q + j, ((i + 1) % p) * q + j]); } return { P, E }; }, // two polygons multiplied
  hopf(n, r) { const P = [], E = [], F = 9 + Math.floor(r() * 5), S = 26, tw = 1 + Math.floor(r() * 3); for (let f = 0; f < F; f++) { const h = 0.35 + 0.85 * ((f % 3) / 2), ph = f / F * 6.2832; for (let s = 0; s < S; s++) { const a = s / S * 6.2832, v = zero(n); v[0] = Math.cos(h) * Math.cos(a); v[1] = Math.cos(h) * Math.sin(a); v[2] = Math.sin(h) * Math.cos(a + ph); v[3] = Math.sin(h) * Math.sin(a + ph); for (let k = 4; k < n; k++) v[k] = 0.5 * Math.sin(a * tw + ph * (k - 2)); E.push([P.length, f * S + (s + 1) % S]); P.push(v); } } return { P, E }; }, // circles that are all linked through each other
  e8() { const P = SOLID.roots(8).P; for (let i = 0; i < 256; i++) { const v = zero(8).map((_, k) => (i >> k & 1 ? 0.5 : -0.5)); if (v.filter((x) => x < 0).length % 2 === 0) P.push(v); } return { P, E: joined(P, 2) }; }
};
const FAMILY = { Kinetic: 'cube', Thermal: 'simplex', Electromagnetic: 'cross', Chemistry: 'duo', Antimatter: 'twins', Healing: 'roots', Manipulation: 'hopf', Demon: 'demi', Divine: 'e8' };
const dims = (L) => (L < 8 ? 4 : L < 20 ? 5 : L < 40 ? 6 : L < 80 ? 7 : 8);

export function createSouls({ scene, player, me, HQ, isOwner }) {
  const MAXE = HQ ? 2200 : 700, MAXF = HQ ? 150 : 60, uT = { value: 0 }, uR = { value: new THREE.Vector2(1, 1) }, cache = new Map(), shown = new Map(), casts = [], size = new THREE.Vector2();
  /* who somebody is, as a solid */
  function solidOf(id, school, level, extra = 0) {
    const n = school === 'Divine' ? 8 : clamp(dims(level || 1) + extra, 4, 8), key = id + '|' + school + '|' + n; if (cache.has(key)) return cache.get(key); if (cache.size > 80) cache.clear();
    const r = rng(hash(key)), one = (fam, m) => { const s = SOLID[fam](m, r); let R = 0; s.P.forEach((v) => { let q = 0; v.forEach((x) => { q += x * x; }); R = Math.max(R, q); }); R = Math.sqrt(R); s.P = s.P.map((v) => { const o = zero(8); v.forEach((x, i) => { o[i] = x / R; }); return o; }); return s; };
    const a = one(FAMILY[school] || 'cube', n), b = school === 'Divine' ? null : one(['cross', 'simplex', 'cube', 'roots', 'twins'][Math.floor(r() * 5)], 4), P = a.P.slice(), E = a.E.slice(); // and something smaller inside it, turning the other way
    const inner = P.length; if (b) { b.P.forEach((v) => P.push(v.map((x) => x * 0.36))); b.E.forEach(([i, j]) => E.push([i + inner, j + inner])); }
    while (E.length > MAXE) E.splice(Math.floor(r() * E.length), 1);
    const adj = new Map(); E.forEach(([i, j]) => { (adj.get(i) || adj.set(i, new Set()).get(i)).add(j); (adj.get(j) || adj.set(j, new Set()).get(j)).add(i); }); const F = []; // a few of its faces, like panes of thin glass
    for (let t = 0; t < 4000 && F.length < MAXF && E.length; t++) { const [i, j] = E[Math.floor(r() * E.length)], A = [...adj.get(i)], k = A[Math.floor(r() * A.length)]; if (k === j) continue; if (adj.get(j).has(k)) F.push([i, j, k]); else if (FAMILY[school] === 'cube') { const l = [...adj.get(j)].find((x) => x !== i && adj.get(k).has(x)); if (l != null) F.push([i, j, l], [i, l, k]); } }
    const planes = (m) => { const L = []; for (let i = 3; i < m; i++) L.push([Math.floor(r() * 3), i, (0.18 + r() * 0.5) * (r() < 0.5 ? -1 : 1), r() * 6.28]); for (let i = 0; i < 2; i++) { const p = Math.floor(r() * m), q = (p + 1 + Math.floor(r() * (m - 1))) % m; L.push([p, q, (0.1 + r() * 0.35) * (r() < 0.5 ? -1 : 1), r() * 6.28]); } return L; };
    const c = COL[school] || COL.Kinetic, c1 = new THREE.Color(c[0]), c2 = new THREE.Color(c[1]); c1.offsetHSL((r() - 0.5) * 0.09, 0, 0); c2.offsetHSL((r() - 0.5) * 0.09, 0, 0);
    const o = { key, n, P, E, F, inner, outer: planes(n), core: planes(4), c1, c2, d: 1.75 + r() * 0.35 }; cache.set(key, o); return o;
  }
  const people = (e) => { const src = e === player ? me : e.src || {}, own = isOwner(e === player ? me : { alias: e.name }), name = e === player ? me.id || me.alias : e.id || e.name || 'nobody'; const school = own ? 'Divine' : e === player ? me.affinity : e.affinity || src.affinity || SCHOOLS[hash(e.name || name) % SCHOOLS.length]; return solidOf(e.kind === 'monster' ? (e.name || '') + name : name, COL[school] ? school : 'Kinetic', e === player ? me.level : e.level || src.level || 1, e.type === 'boss' || e.type === 'legendary' ? 1 : 0); };
  /* ───── drawing one ───── every edge is a ribbon that faces you; brighter and thicker the nearer it comes in the fourth direction */
  const VS = 'attribute vec3 aB; attribute vec4 aQ; uniform vec2 uR; uniform float uW, uMin; varying vec4 vQ; varying float vS; void main(){ vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.), b = projectionMatrix * modelViewMatrix * vec4(aB, 1.); vQ = aQ; vS = aQ.x; vec4 c = mix(a, b, aQ.y); vec2 A = a.xy / max(a.w, .01) * uR, B = b.xy / max(b.w, .01) * uR, D = B - A; float L = length(D); D = L > 1e-4 ? D / L : vec2(1., 0.); float w = max(uMin, uW * uR.y / max(c.w, .1)) * (.55 + .75 * (aQ.z * .5 + .5)); c.xy += vec2(-D.y, D.x) * aQ.x * w / uR * c.w; if (a.w < .05 || b.w < .05) c = vec4(2., 2., 2., 1.); gl_Position = c; }';
  const FS = 'uniform vec3 c1, c2; uniform float uA, uT, uX; varying vec4 vQ; varying float vS; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } void main(){ float k = h(vQ.w + 3.); if (k < uX && fract(uT * (1. + k * 3.) + k * 9.) < .75) discard; float z = vQ.z * .5 + .5; float g = exp(-vS * vS * 3.2); float run = pow(.5 + .5 * sin(vQ.y * 6.2832 - uT * 5. + k * 40.), 10.); vec3 c = mix(c1, c2, z * z + run * .5); gl_FragColor = vec4(c * (.7 + z * .9 + run * 1.3), uA * g * (.28 + .72 * z)); }';
  const FV = 'attribute float aZ; varying float vZ; varying vec3 vP; void main(){ vZ = aZ; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', FF = 'uniform vec3 c1, c2; uniform float uA, uT; varying float vZ; varying vec3 vP; void main(){ float z = vZ * .5 + .5; float w = .5 + .5 * sin(vP.x * 9. + vP.y * 11. - uT * 2. + z * 9.); gl_FragColor = vec4(mix(c1, c2, w), uA * (.03 + .08 * z)); }';
  function build(o, through) {
    const ne = o.E.length, g = new THREE.BufferGeometry(), A = new Float32Array(ne * 12), B = new Float32Array(ne * 12), Q = new Float32Array(ne * 16), I = new Uint32Array(ne * 6);
    for (let i = 0; i < ne; i++) { for (let v = 0; v < 4; v++) { const q = (i * 4 + v) * 4; Q[q] = v & 1 ? 1 : -1; Q[q + 1] = v >> 1; Q[q + 3] = i % 997; } I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(A, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aB', new THREE.BufferAttribute(B, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aQ', new THREE.BufferAttribute(Q, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const u = { uT, uR, uA: { value: 0 }, uX: { value: 0 }, uW: { value: 0.017 }, uMin: { value: 1.1 }, c1: { value: o.c1 }, c2: { value: o.c2 } }, com = { transparent: true, depthWrite: false, depthTest: !through, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: VS, fragmentShader: FS }, com))), fg = new THREE.BufferGeometry(), nf = o.F.length; fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nf * 9), 3).setUsage(THREE.DynamicDrawUsage)); fg.setAttribute('aZ', new THREE.BufferAttribute(new Float32Array(nf * 3), 1).setUsage(THREE.DynamicDrawUsage));
    const f = new THREE.Mesh(fg, new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: FV, fragmentShader: FF }, com))); m.frustumCulled = f.frustumCulled = false; m.renderOrder = f.renderOrder = through ? 30 : 6; const root = new THREE.Group(); root.add(f, m); scene.add(root);
    return { o, thin: clamp(Math.pow(190 / Math.max(1, ne), 0.55), 0.16, 1), root, m, f, u, X: new Float32Array(o.P.length * 4), a: Math.random() * 40, free() { scene.remove(root); g.dispose(); fg.dispose(); m.material.dispose(); f.material.dispose(); } };
  }
  const v = new Float64Array(8);
  /* open: 0 a point, 1 all of it. The dimensions open one after another */
  function turn(b, dt, open, spin) {
    const o = b.o, X = b.X, d = o.d; b.a += dt * spin; const ks = []; for (let k = 0; k < 8; k++) ks.push(k < o.n ? sst(k / (o.n + 1), (k + 2) / (o.n + 1), open) : 0);
    const cs = (L, dir) => L.map((p) => [p[0], p[1], Math.cos(p[3] + b.a * p[2] * dir), Math.sin(p[3] + b.a * p[2] * dir)]), R1 = cs(o.outer, 1), R2 = cs(o.core, -2.1);
    for (let i = 0; i < o.P.length; i++) { const p = o.P[i], R = i < o.inner ? R1 : R2; for (let k = 0; k < 8; k++) v[k] = p[k] * ks[k]; for (const q of R) { const x = v[q[0]], y = v[q[1]]; v[q[0]] = x * q[2] - y * q[3]; v[q[1]] = x * q[3] + y * q[2]; }
      let s = 1; for (let k = o.n - 1; k >= 3; k--) { const f = d / (d - v[k] * s); s *= f; } s = Math.min(s, 2.1); const j = i * 4; X[j] = v[0] * s * 0.72; X[j + 1] = v[1] * s * 0.72; X[j + 2] = v[2] * s * 0.72; X[j + 3] = clamp((s - 1) * 1.1, -1, 1); }
    const A = b.m.geometry.attributes, a = A.position.array, c = A.aB.array, q = A.aQ.array; for (let i = 0; i < o.E.length; i++) { const s = o.E[i][0] * 4, t = o.E[i][1] * 4; for (let w = 0; w < 4; w++) { const z = (i * 4 + w) * 3; a[z] = X[s]; a[z + 1] = X[s + 1]; a[z + 2] = X[s + 2]; c[z] = X[t]; c[z + 1] = X[t + 1]; c[z + 2] = X[t + 2]; q[(i * 4 + w) * 4 + 2] = w >> 1 ? X[t + 3] : X[s + 3]; } } A.position.needsUpdate = A.aB.needsUpdate = A.aQ.needsUpdate = true;
    const G = b.f.geometry.attributes, fp = G.position.array, fz = G.aZ.array; for (let i = 0; i < o.F.length; i++) for (let w = 0; w < 3; w++) { const s = o.F[i][w] * 4, z = i * 9 + w * 3; fp[z] = X[s]; fp[z + 1] = X[s + 1]; fp[z + 2] = X[s + 2]; fz[i * 3 + w] = X[s + 3]; } G.position.needsUpdate = G.aZ.needsUpdate = true;
  }
  /* a soul where its spell is doing something. at: a place, or a function that knows where; hold: seconds, or a function that says while it lasts */
  function manifest(e, at, E, o = {}) {
    const R = clamp(o.R || 0.7 + Math.cbrt(Math.max(1, E || 100)) / 26, 0.8, 9), key = o.key || null, old = key && casts.find((c) => c.key === key); if (old) { old.T = Math.max(old.T, old.t + 0.45); old.R = Math.max(old.R, R); if (typeof at !== 'function') old.at = at.clone(); return old; }
    if (casts.length >= (HQ ? 9 : 5)) { const i = casts.findIndex((c) => !c.live); if (i < 0) return null; casts[i].b.free(); casts.splice(i, 1); }
    const c = { key, e, b: build(people(e), false), at: typeof at === 'function' ? at : at.clone(), R, t: 0, T: o.T || 0.95, live: o.live || null, dim: o.dim || 1, grow: o.grow || null }; casts.push(c); return c;
  }
  /* while you feel for souls the world itself goes dim, and they do not */
  const dusk = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float uK; varying vec2 v; void main(){ gl_FragColor = vec4(.012, .008, .035, uK * (.62 + .22 * dot(v, v))); }', transparent: true, depthTest: false, depthWrite: false })); dusk.frustumCulled = false; dusk.renderOrder = 25; dusk.visible = false; scene.add(dusk);
  let sensing = null, K = 0;
  return { manifest, people, casts, shown, solidOf,
    sense(set) { sensing = set; }, // who you can feel just now, or nobody
    tick(dt, now, renderer) {
      uT.value = now; renderer.getDrawingBufferSize(size); uR.value.set(size.x / 2, size.y / 2); K += ((sensing ? 1 : 0) - K) * Math.min(1, dt * 5); dusk.visible = K > 0.01; dusk.material.uniforms.uK.value = K;
      if (sensing) for (const e of sensing) if (!shown.has(e) && shown.size < (HQ ? 16 : 8)) shown.set(e, { b: build(people(e), true), k: 0 });
      for (const [e, s] of shown) { const on = sensing && sensing.has(e) && !e.dead && !e.hidden, key = people(e).key; s.k = clamp(s.k + dt * (on ? 1.1 : -2.6), 0, 1); if (s.k <= 0 && !on) { s.b.free(); shown.delete(e); continue; } if (key !== s.b.o.key) { s.b.free(); s.b = build(people(e), true); }
        const H = e.H || 1.8, hp = clamp((e.hp == null ? 1 : e.hp / Math.max(1, e.maxHp || 1)), 0, 1), L = e === player ? me.level : e.level || 1, R = H * (0.62 + 0.13 * Math.log10(1 + Math.min(1e4, L))) * (e === player ? 0.8 : 1), calm = e.status && (e.status.stun > 0 || e.status.freeze > 0) ? 0.05 : e.engaged ? 2.1 : 1; turn(s.b, dt, s.k, calm);
        s.b.root.position.set(e.pos.x, e.pos.y + H * 0.58, e.pos.z); s.b.root.scale.setScalar(R * (1 + 0.05 * Math.sin(now * 1.7 + s.b.a))); s.b.u.uA.value = (e === player ? 0.3 : 0.95) * s.k * s.b.thin; s.b.u.uX.value = (1 - hp) * 0.6; }
      for (let i = casts.length - 1; i >= 0; i--) { const c = casts[i]; c.t += dt; if (c.live) { if (c.live()) c.T = c.t + 0.4; else c.live = null; } const g = c.grow ? c.grow() : 1, out = clamp((c.T - c.t) / 0.4, 0, 1), open = Math.min(clamp(c.t / 0.5, 0, 1), out) * g; if (c.t >= c.T) { c.b.free(); casts.splice(i, 1); continue; }
        turn(c.b, dt, open, 2.6 - 1.4 * clamp(c.t, 0, 1)); const p = typeof c.at === 'function' ? c.at() : c.at; if (p) c.b.root.position.copy(p); c.b.root.scale.setScalar(c.R * (0.5 + 0.5 * open)); c.b.u.uA.value = clamp(open * 1.6, 0, 1) * c.dim * (sensing ? 1 : 0.8) * c.b.thin; }
    } };
}
