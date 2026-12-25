/* Elysium: people (v33). A body is a few smooth columns, each one a list of rings, so it can be tall or short, thin or heavy, strong or soft; clothes are the same columns a little further out.
   Everything on one joint is one mesh with its colours in the corners, so a whole person in all their clothes costs about a dozen draw calls. The joints are the same as before: whatever moves a body still moves this one. */
import * as THREE from 'three';
import G from './geo.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);
const col = (h) => new THREE.Color(h), shade = (h, k) => { const c = col(h); if (k <= 1) c.multiplyScalar(k); else c.lerp(col('#ffffff'), (k - 1) * 0.5); return '#' + c.getHexString(); }, mix = (a, b, t) => '#' + col(a).lerp(col(b), t).getHexString();
const BODYM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.04, flatShading: true, side: THREE.DoubleSide }); BODYM.userData.shared = true;
const glows = new Map(); const glowM = (c, k) => { const key = c + k; if (!glows.has(key)) glows.set(key, new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: k, roughness: 0.4, flatShading: true })); return glows.get(key); };

/* one joint's worth of shapes, gathered and then made into one mesh */
const spare = [];
function pile() {
  const own = spare.pop() || { P: new Float32Array(18000), K: new Float32Array(18000) }; let P = own.P, K = own.K, n = 0;
  const room = (k) => { if (n + k <= P.length) return; const p = new Float32Array((P.length + k) * 2), c = new Float32Array(p.length); p.set(P); c.set(K); P = own.P = p; K = own.K = c; };
  const at = (R, i) => { P[n] = R[i]; P[n + 1] = R[i + 1]; P[n + 2] = R[i + 2]; n += 3; }, paint = (from, c) => { for (let i = from; i < n; i += 3) { K[i] = c.r; K[i + 1] = c.g; K[i + 2] = c.b; } };
  const o = {
    /* rings: [y, rx, rz, z offset] from one end to the other; from..to is the part of the way round that is there (0 at the front) */
    tube(rings, seg, c, a0 = 0, a1 = PI * 2, caps = true) {
      const from = n, N = rings.length, full = a1 - a0 > 6.28, R = new Float32Array(N * (seg + 1) * 3); room(N * seg * 18 + seg * 18);
      for (let i = 0; i <= seg; i++) { const q = a0 + (a1 - a0) * i / seg, s = S(q), d = C(q); for (let j = 0; j < N; j++) { const r = rings[j], k = (j * (seg + 1) + i) * 3; R[k] = s * r[1]; R[k + 1] = r[0]; R[k + 2] = d * r[2] + (r[3] || 0); } }
      for (let j = 0; j + 1 < N; j++) for (let i = 0; i < seg; i++) { const a = (j * (seg + 1) + i) * 3, d = a + (seg + 1) * 3; if (rings[j + 1][0] >= rings[j][0]) { at(R, a); at(R, a + 3); at(R, d + 3); at(R, a); at(R, d + 3); at(R, d); } else { at(R, a); at(R, d + 3); at(R, a + 3); at(R, a); at(R, d); at(R, d + 3); } }
      if (caps && full) for (const j of [0, N - 1]) { const r = rings[j], top = (j ? rings[0][0] <= r[0] : r[0] > rings[N - 1][0]), m = [0, r[0], r[3] || 0]; if (r[1] > 1e-4) for (let i = 0; i < seg; i++) { const a = (j * (seg + 1) + i) * 3; at(R, top ? a : a + 3); at(R, top ? a + 3 : a); at(m, 0); } }
      paint(from, col(c)); return o;
    },
    geo(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      const from = n, A = g.attributes.position.array, I = g.index && g.index.array, N = I ? I.length : A.length / 3, e = _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)).elements; room(N * 3);
      for (let i = 0; i < N; i++) { const k = (I ? I[i] : i) * 3, X = A[k], Y = A[k + 1], Z = A[k + 2]; P[n] = e[0] * X + e[4] * Y + e[8] * Z + e[12]; P[n + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; P[n + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14]; n += 3; } paint(from, col(c)); return o;
    },
    ball(r, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0, w = 8, h = 6) { return o.geo(BALL[w + '_' + h] || (BALL[w + '_' + h] = new THREE.SphereGeometry(1, w, h)), c, x, y, z, rx, 0, rz, r * sx, r * sy, r * sz); },
    box(w, h, d, c, x, y, z, rx = 0, ry = 0, rz = 0) { return o.geo(BOX, c, x, y, z, rx, ry, rz, w, h, d); },
    cone(r, h, c, x, y, z, rx = 0, ry = 0, rz = 0, k = 6) { return o.geo(CONE[k] || (CONE[k] = new THREE.ConeGeometry(1, 1, k)), c, x, y, z, rx, ry, rz, r, h, r); },
    solid() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n), 3)); spare.push(own); return g; },
    mesh(m = BODYM) { if (!n) { spare.push(own); return null; } const k = new THREE.BufferAttribute(K.slice(0, n), 3), g = o.solid(); g.setAttribute('color', k); g.computeVertexNormals(); g.computeBoundingSphere(); const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; me.userData.body = 1; return me; }
  };
  return o;
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const solid = (p) => p.solid();
const BALL = {}, CONE = {}, BOX = new THREE.BoxGeometry(1, 1, 1);
/* a column between two heights of itself, k further out than it is */
const cut = (f, a, b, n, out = 0, flare = 0) => { const L = []; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, r = f(t), x = out + flare * Math.pow(i / n, 2); L.push([r[0], r[1] + x, r[2] + x, r[3] || 0]); } return L; };
const curve = (K) => { const n = K.length, M = K.map((k, i) => { const a = K[Math.max(0, i - 1)], b = K[Math.min(n - 1, i + 1)], d = b[0] - a[0]; return [2, 3, 4].map((j) => { const l = i ? ((k[j] || 0) - (K[i - 1][j] || 0)) : 0, r = i < n - 1 ? ((K[i + 1][j] || 0) - (k[j] || 0)) : 0; return i && i < n - 1 && l * r <= 0 ? 0 : ((b[j] || 0) - (a[j] || 0)) / d; }); });
  return (t) => { let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], w = b[0] - a[0], q = clamp((t - a[0]) / w, 0, 1), q2 = q * q, q3 = q2 * q, h0 = 2 * q3 - 3 * q2 + 1, h1 = q3 - 2 * q2 + q, h2 = 3 * q2 - 2 * q3, h3 = q3 - q2, f = (j) => h0 * (a[j] || 0) + h1 * w * M[i][j - 2] + h2 * (b[j] || 0) + h3 * w * M[i + 1][j - 2]; return [lerp(a[1], b[1], q), f(2), f(3), f(4)]; }; };

/* the sliders: a figure each, 0 to 8, and 4 is the middle */
const BODY_K = ['tall', 'heft', 'brawn', 'shoulder', 'chest', 'waist', 'hip', 'arm', 'thigh', 'leg', 'neck', 'head'], FACE_K = ['eye', 'gap', 'brow', 'nose', 'noseW', 'mouthW', 'lip', 'jaw', 'cheek', 'ear'];
export function shapeOf(look) { const o = {}; [[BODY_K, look.body], [FACE_K, look.face]].forEach(([K, s]) => K.forEach((k, i) => { const d = s && s.charCodeAt(i) - 48; o[k] = d >= 0 && d <= 8 ? (d - 4) / 4 : 0; })); return o; }

const WEAR = { // how each outfit is cut: out from the body, sleeve lengths (upper arm, forearm), how wide the sleeves end, the skirt's length and flare
  monk: { o: 0.01, up: 0.85, fw: 0.02, sk: 0.94, fl: 0.075 }, coat: { o: 0.014, up: 1, lo: 0.92, sk: 0.62, fl: 0.055, open: 1 }, scholar: { o: 0.012, up: 1, lo: 0.86, fw: 0.045, sk: 0.95, fl: 0.07 }, robe: { o: 0.012, up: 1, lo: 0.86, fw: 0.03, sk: 0.95, fl: 0.07 },
  leather: { o: 0.009, up: 0.55, sk: 0.2, fl: 0.02 }, tunic: { o: 0.01, up: 0.6, fw: 0.008, sk: 0.34, fl: 0.03 }, vest: { o: 0.01, up: 0, sk: 0.08, fl: 0.01 }, jacket: { o: 0.017, up: 1, lo: 0.95, from: 0.12 }, wrap: { o: 0.011, up: 1, lo: 0.4, fw: 0.04, sk: 0.5, fl: 0.04 },
  pelt: { o: 0.012, up: 0.6, sk: 0.4, fl: 0.035 }, bark: { o: 0.012, up: 0.5, sk: 0.34, fl: 0.04 }, scale: { o: 0.011, up: 0.7, sk: 0.55, fl: 0.045 }, wyvern: { o: 0.011, up: 1, lo: 0.9, sk: 0.6, fl: 0.05 }
};

export function humanoid(look, species, o = {}) {
  look = look || {}; const root = new THREE.Group(), J = build(root, look, species, o);
  root.userData = Object.assign({ kind: 'humanoid', phase: Math.random() * 6 }, J);
  root.traverse((m) => { if (m.isMesh) m.userData.owner = root; });
  return root;
}
/* change what somebody looks like while they stand there: the joints stay, and all that hangs from them; only the flesh and the cloth are swapped */
export function redress(root, look, species, o = {}) {
  const u = root.userData, n = build(new THREE.Group(), look || {}, species, o), pairs = [[u.hips, n.hips], [u.chest, n.chest], [u.neck, n.neck], [u.head, n.head]]; [0, 1].forEach((i) => pairs.push([u.legs[i].thigh, n.legs[i].thigh], [u.legs[i].knee, n.legs[i].knee], [u.arms[i].sh, n.arms[i].sh], [u.arms[i].el, n.arms[i].el]));
  for (const [a, b] of pairs) { a.children.filter((c) => c.userData.body && c !== u.castLight).forEach((c) => { a.remove(c); c.traverse((q) => { if (q.isMesh) q.geometry.dispose(); }); }); a.position.copy(b.position); b.children.filter((c) => c.userData.body && c !== n.castLight).forEach((c) => a.add(c)); }
  u.castLight.position.copy(n.castLight.position); u.arms.forEach((a) => { a.y0 = null; }); u.H = n.H; u.legL = n.legL; if (u.held) u.held.key = null;
  const ent = u.ent; root.traverse((m) => { if (m.isMesh) { m.userData.owner = root; if (ent) m.userData.ent = ent; } }); return root;
}

function build(root, look, species, o) {
  const b = G.bodyOf(species), Z = shapeOf(look), H = (o.height || b.height) * (1 + 0.09 * Z.tall), W = species === 'Giant' ? 1.25 : species === 'Elf-kin' ? 0.92 : 1;
  const legL = H * (0.47 + 0.022 * Z.leg), T = H * 0.77 - legL, hr = H * 0.068 * (1 + 0.12 * Z.head), w = H * W, fat = Math.max(0, Z.heft), slim = Math.max(0, -Z.heft), str = Z.brawn;
  const skin = look.skin || '#d9a77a', out = look.outCol || '#3b3550', trim = look.trim || '#e9b65c', hairC = look.hairCol || '#1b1b2f', deep = shade(out, 0.62), dark = '#1a1620', fit = look.outfit && WEAR[look.outfit] ? look.outfit : 'jacket', F = WEAR[fit];
  const legC = look.legCol || shade(out, 0.8), footC = look.footCol || dark, handC = look.handCol || '#4a3426', backC = look.backCol || deep, accC = look.accCol || trim, mkC = look.markCol || '#2f4bff', leg = look.legs || 'trousers', foot = look.feet || 'boots', hand = look.hands || 'none', mark = look.mark;
  const hips = new THREE.Group(); hips.position.y = legL; root.add(hips); const add = (g, p, m) => { const q = p.mesh ? p.mesh(m) : p; if (q) { q.userData.body = 1; g.add(q); } return q; };

  /* the columns */
  const torso = curve([ // 0 is the hip joint, 1 the shoulders
    [-0.16, -0.16 * T, 0.07 * w * (1 + 0.1 * Z.hip), 0.058 * w * (1 + 0.15 * fat)], [0, 0, 0.108 * w * (1 + 0.17 * Z.hip + 0.16 * fat - 0.1 * slim), 0.074 * w * (1 + 0.1 * Z.hip + 0.32 * fat - 0.12 * slim), -0.002 * H],
    [0.33, 0.33 * T, 0.082 * w * (1 + 0.2 * Z.waist + 0.36 * fat - 0.12 * slim), 0.06 * w * (1 + 0.18 * Z.waist + 0.85 * fat - 0.14 * slim), 0.02 * H * fat], [0.62, 0.62 * T, 0.104 * w * (1 + 0.08 * Z.chest + 0.2 * fat - 0.09 * slim + 0.08 * str), 0.07 * w * (1 + 0.16 * Z.chest + 0.4 * fat - 0.1 * slim), 0.004 * H + 0.01 * H * fat],
    [0.8, 0.8 * T, 0.122 * w * (1 + 0.13 * Z.shoulder + 0.12 * str + 0.1 * fat - 0.06 * slim), 0.074 * w * (1 + 0.3 * Z.chest + 0.18 * str + 0.16 * fat - 0.1 * slim), 0.008 * H * (1 + Z.chest)], [0.93, 0.93 * T, 0.112 * w * (1 + 0.2 * Z.shoulder + 0.1 * str), 0.058 * w * (1 + 0.14 * str)], [0.985, 0.995 * T, 0.076 * w * (1 + 0.16 * Z.shoulder + 0.1 * str), 0.05 * w * (1 + 0.14 * str)], [1.04, 1.045 * T, 0.05 * w * (1 + 0.2 * Z.neck + 0.2 * str), 0.044 * w * (1 + 0.15 * str)]]);
  const aw = w * (1 + 0.2 * Z.arm), upper = curve([[0, 0.021 * H, 0.012 * aw, 0.014 * aw], [0.05, 0.014 * H, 0.027 * aw * (1 + 0.2 * str), 0.03 * aw * (1 + 0.2 * str)], [0.18, -0.024 * H, 0.0385 * aw * (1 + 0.28 * str + 0.16 * fat - 0.1 * slim), 0.042 * aw * (1 + 0.28 * str + 0.16 * fat - 0.1 * slim)], [0.5, -0.085 * H, 0.036 * aw * (1 + 0.42 * str + 0.3 * fat - 0.14 * slim), 0.037 * aw * (1 + 0.5 * str + 0.3 * fat - 0.14 * slim)], [1, -0.17 * H, 0.028 * aw * (1 + 0.12 * str + 0.16 * fat), 0.028 * aw * (1 + 0.12 * str + 0.16 * fat)]]);
  const fore = curve([[0, 0.008 * H, 0.028 * aw * (1 + 0.12 * str + 0.16 * fat), 0.028 * aw * (1 + 0.12 * str + 0.16 * fat)], [0.28, -0.045 * H, 0.032 * aw * (1 + 0.32 * str + 0.2 * fat - 0.1 * slim), 0.033 * aw * (1 + 0.32 * str + 0.2 * fat - 0.1 * slim)], [1, -0.143 * H, 0.02 * aw * (1 + 0.1 * str + 0.1 * fat), 0.018 * aw * (1 + 0.1 * str + 0.1 * fat)]]);
  const tw = w * (1 + 0.2 * Z.thigh), thighF = curve([[0, 0.034 * H, 0.022 * tw * (1 + 0.2 * fat), 0.03 * tw * (1 + 0.2 * fat)], [0.09, 0, 0.05 * tw * (1 + 0.2 * fat), 0.056 * tw * (1 + 0.2 * fat)], [0.22, -0.08 * legL, 0.06 * tw * (1 + 0.24 * str + 0.3 * fat - 0.14 * slim), 0.064 * tw * (1 + 0.26 * str + 0.3 * fat - 0.14 * slim)], [1, -0.5 * legL, 0.038 * tw * (1 + 0.12 * str + 0.18 * fat), 0.041 * tw * (1 + 0.12 * str + 0.18 * fat)]]);
  const shin = curve([[0, 0.012 * H, 0.038 * tw * (1 + 0.1 * str + 0.16 * fat), 0.041 * tw * (1 + 0.1 * str + 0.16 * fat)], [0.3, -0.14 * legL, 0.04 * tw * (1 + 0.24 * str + 0.18 * fat - 0.1 * slim), 0.046 * tw * (1 + 0.3 * str + 0.18 * fat - 0.1 * slim), -0.006 * H], [1, -0.475 * legL, 0.022 * tw * (1 + 0.1 * fat), 0.025 * tw * (1 + 0.1 * fat), -0.002 * H]]);

  /* legs */
  const legs = [], hipX = 0.078 * w * (1 + 0.14 * Z.hip + 0.1 * fat + 0.06 * Z.thigh);
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * hipX, 0, 0); hips.add(thigh); const knee = new THREE.Group(); knee.position.y = -legL * 0.5; thigh.add(knee); const a = pile(), k = pile(), h = 0.004 * H;
    const cloth = { trousers: [1, 0.95, 0.007, 0.006], loose: [1, 0.86, 0.02, 0.026], tight: [1, 0.97, 0.002, 0.002], shorts: [0.72, 0, 0.014, 0] }[leg];
    if (cloth) { a.tube(cut(thighF, (F.sk || 0) > 0.15 ? 0.1 : 0, cloth[0], 4, cloth[2] * H, leg === 'loose' ? 0.008 * H : 0), 8, legC); if (cloth[0] < 1) a.tube(cut(thighF, cloth[0] - 0.06, 1, 2), 8, skin, 0, PI * 2, false).ball(0.034 * tw, skin, 0, -0.5 * legL, 0); if (cloth[1]) k.tube(cut(shin, 0, cloth[1], 4, cloth[3] * H, leg === 'loose' ? -0.012 * H : 0), 8, legC); } else a.tube(cut(thighF, 0, 1, 4), 8, skin).ball(0.034 * tw, skin, 0, -0.5 * legL, 0);
    if (!cloth || !cloth[1]) k.tube(cut(shin, 0, 1, 5), 8, skin);
    const boot = foot === 'boots' ? 0.36 : foot === 'wraps' ? 0.3 : 0; if (boot) { k.tube(cut(shin, boot, 1, 3, (leg === 'loose' ? 0.009 : 0.011) * H), 8, footC); if (foot === 'boots') k.tube(cut(shin, boot - 0.03, boot + 0.07, 1, 0.016 * H), 8, shade(footC, 1.12)); else for (let i = 0; i < 4; i++) k.tube(cut(shin, boot + i * 0.17, boot + i * 0.17 + 0.05, 1, 0.014 * H), 8, shade(footC, 0.8)); }
    // the foot: a heel, a ball and a toe
    const fc = foot === 'bare' || foot === 'sandals' || foot === 'wraps' ? skin : footC, fw = 0.03 * w, y0 = -0.5 * legL, thick = foot === 'boots' ? 1.12 : foot === 'shoes' ? 1.05 : 0.94;
    k.geo(solid(pile().tube([[-0.036 * H, fw * 0.62, 0.016 * H, -0.02 * H], [-0.02 * H, fw * 0.86, 0.025 * H, -0.025 * H], [0.012 * H, fw * 0.86, 0.027 * H, -0.027 * H], [0.056 * H, fw * 1.06, 0.018 * H, -0.018 * H], [0.088 * H, fw * 0.92, 0.012 * H, -0.012 * H], [0.104 * H, fw * 0.5, 0.008 * H, -0.009 * H]].map((r) => [r[0] * thick, r[1] * thick, r[2] * thick, r[3] * thick]), 8, fc)), fc, 0, y0, 0, PI / 2);
    if (foot !== 'bare') k.box(fw * 2 * thick, 0.01 * H, 0.15 * H, foot === 'wraps' ? shade(footC, 0.7) : shade(footC, 0.6), 0, y0 + 0.005 * H, 0.03 * H); if (foot === 'sandals') { k.box(fw * 2.05, 0.008 * H, 0.018 * H, footC, 0, y0 + 0.036 * H, 0.062 * H, 0.35); k.tube(cut(shin, 0.86, 0.94, 1, 0.005 * H), 8, footC); }
    if (mark === 'sleeves' && (!cloth || !cloth[1]) && !boot) for (const t of [0.35, 0.5]) k.tube(cut(shin, t, t + 0.05, 1, 0.0015 * H), 8, mkC);
    add(thigh, a); add(knee, k); legs.push({ thigh, knee });
  }

  /* the trunk and what covers it */
  const chest = new THREE.Group(); hips.add(chest); const c = pile(), q = F.o * H, belly = pile();
  belly.tube(cut(torso, -0.16, 0.06, 2, 0.006 * H), 10, leg === 'none' ? out : legC); add(hips, belly);
  if (fit === 'jacket') c.tube(cut(torso, 0, 0.5, 3, 0.004 * H), 10, deep);
  c.tube(cut(torso, F.from || 0, 0.985, 7, q), 12, out).tube(cut(torso, 0.975, 1.04, 2, -0.002 * H), 10, skin); const front = (t, x) => { const r = torso(t); return (r[2] + q) * Math.sqrt(Math.max(0.05, 1 - (x / (r[1] + q)) ** 2)) + r[3]; }, strip = (pts, wd, cl, up = 0.0065) => { for (let i = 0; i + 1 < pts.length; i++) { const [xa, ta] = pts[i], [xb, tb] = pts[i + 1], ya = torso(ta)[0], yb = torso(tb)[0], za = front(ta, xa) + up * H, zb = front(tb, xb) + up * H, L = Math.hypot(xb - xa, yb - ya, zb - za); c.box(wd * H, L * 1.04, 0.006 * H, cl, (xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2, Math.atan2(zb - za, yb - ya), 0, -Math.atan2(xb - xa, Math.hypot(yb - ya, zb - za))); } };
  const belt = (t, wd, cl) => c.tube(cut(torso, t, t + wd, 1, q + 0.005 * H), 12, cl), x = (k) => k * w, vee = (depth) => { const L = [], at = (t, s) => { const X = s * 0.042 * w * (t - depth) / (1 - depth); return [X, torso(t)[0], front(t, X) + (0.0065 + 0.007 * Math.max(0, str, Z.chest)) * H]; }, n = 6; for (let i = 0; i < n; i++) { const t0 = lerp(depth, 0.985, i / n), t1 = lerp(depth, 0.985, (i + 1) / n); for (const [a, b] of [[-1, 0], [0, 1]]) L.push(...at(t0, a), ...at(t0, b), ...at(t1, b), ...at(t0, a), ...at(t1, b), ...at(t1, a)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); c.geo(g, skin); };
  const collar = (h, k, cl) => c.tube([[torso(0.97)[0], 0.062 * w, 0.056 * w], [torso(0.97)[0] + h * H, 0.05 * w * k, 0.048 * w * k]], 10, cl, 0.5, PI * 2 - 0.5);
  if (fit === 'monk') { strip([[x(-0.1), 0.94], [x(-0.02), 0.62], [x(0.07), 0.3]], 0.045, trim); belt(0.2, 0.17, shade(trim, 0.85)); vee(0.72); for (let i = 0; i < 11; i++) { const a = -1.5 + i * 0.3; c.ball(0.011 * H, '#5a3a22', S(a) * 0.075 * w, torso(0.98)[0] - C(a) * 0.075 * H, front(0.86, 0) * C(a * 0.6) + 0.004 * H); } }
  else if (fit === 'coat') { vee(0.6); for (const s of [-1, 1]) strip([[x(0.045 * s), 1], [x(0.052 * s), 0.84], [x(0.012 * s), 0.52]], 0.034, trim); belt(0.2, 0.09, deep); c.box(0.026 * H, 0.03 * H, 0.008 * H, trim, 0, torso(0.245)[0], front(0.24, 0) + 0.008 * H); for (const t of [0.44, 0.34, 0.08]) c.ball(0.007 * H, trim, x(0.014), torso(t)[0], front(t, x(0.014)) + 0.003 * H); collar(0.04, 1.25, out); }
  else if (fit === 'scholar') { for (const s of [-1, 1]) strip([[x(0.036 * s), 1], [x(0.045 * s), 0.7], [x(0.045 * s), 0.35], [x(0.045 * s), 0.02]], 0.032, trim); collar(0.045, 1, trim); belt(0.24, 0.07, deep); }
  else if (fit === 'robe') { vee(0.8); belt(0.22, 0.08, trim); }
  else if (fit === 'leather') { vee(0.74); strip([[x(-0.09), 0.9], [x(0), 0.6], [x(0.08), 0.26]], 0.024, deep); strip([[x(0.09), 0.9], [x(0), 0.6], [x(-0.08), 0.26]], 0.024, deep, 0.011); belt(0.14, 0.1, deep); c.box(0.03 * H, 0.03 * H, 0.008 * H, trim, 0, torso(0.6)[0], front(0.6, 0) + 0.012 * H); c.box(0.05 * H, 0.05 * H, 0.03 * H, deep, x(0.09), torso(0.08)[0], front(0.08, x(0.09)) - 0.01 * H, 0, 0.8); }
  else if (fit === 'tunic') { vee(0.66); for (const s of [-1, 1]) strip([[x(0.036 * s), 1], [x(0.004 * s), 0.66]], 0.014, trim); belt(0.2, 0.09, trim); }
  else if (fit === 'vest') { vee(0.42); for (const s of [-1, 1]) strip([[x(0.05 * s), 0.99], [x(0.03 * s), 0.7], [x(0.012 * s), 0.42], [x(0.012 * s), 0.04]], 0.02, trim); }
  else if (fit === 'jacket') { strip([[0, 0.94], [0, 0.6], [0, 0.16]], 0.012, trim); collar(0.05, 1.05, out); c.tube(cut(torso, 0.12, 0.19, 1, q + 0.003 * H), 12, trim); for (const s of [-1, 1]) strip([[x(0.06 * s), 0.42], [x(0.085 * s), 0.3]], 0.008, trim); }
  else if (fit === 'wrap') { vee(0.62); strip([[x(0.045), 1], [x(0.02), 0.7], [x(-0.075), 0.34]], 0.03, trim); strip([[x(-0.045), 1], [x(-0.01), 0.72], [x(0.06), 0.36]], 0.03, trim, 0.011); belt(0.16, 0.2, deep); belt(0.235, 0.05, trim); }
  else if (fit === 'pelt') { belt(0.2, 0.09, '#4a3426'); for (let r = 0; r < 2; r++) for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2 + r * 0.2, R = torso(0.95 - r * 0.1); c.cone(0.03 * H, 0.085 * H, r ? '#6f6258' : '#94857a', S(a) * (R[1] + 0.012 * H), R[0] - 0.012 * H, C(a) * (R[2] + 0.016 * H), PI + 0.5 * C(a), 0, 0.5 * -S(a), 5); } }
  else if (fit === 'bark') { for (const [t, wd] of [[0.84, 0.19], [0.62, 0.17], [0.42, 0.15]]) c.tube(cut(torso, t - 0.09, t + 0.09, 1, q + 0.012 * H, -0.006 * H), 7, t > 0.7 ? '#7a5334' : t > 0.5 ? '#6a4529' : '#5c3b22'); belt(0.18, 0.08, trim); c.ball(0.02 * H, '#7dffb0', 0, torso(0.8)[0], front(0.8, 0) + 0.016 * H); }
  else if (fit === 'scale' || fit === 'wyvern') { for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) { const a = (i + (r % 2) * 0.5) / 14 * PI * 2, t = 0.92 - r * 0.13, R = torso(t); c.cone(0.027 * H, 0.055 * H, r % 2 ? shade(out, 0.8) : shade(out, 1.14), S(a) * (R[1] + q), R[0] - 0.01 * H, C(a) * (R[2] + q) + R[3], PI + 0.22 * C(a), 0, 0.22 * -S(a), 4); } belt(0.2, 0.09, trim); if (fit === 'wyvern') collar(0.06, 1.3, trim); }
  if (mark === 'sleeves' && fit === 'vest') c.ball(0.012 * H, mkC, 0, torso(0.8)[0], front(0.8, 0) - 0.004 * H, 1.6, 1.6, 0.5);

  /* the skirts of a robe or coat: a front and a back, each pushed by whichever leg is on that side */
  const skirts = []; let sk = F.sk || 0, sf = F.fl || 0, sc = out, hem = trim, openF = F.open;
  const drape = (len, flare, cl, hm, open, inn) => { const L = legL * len, r = torso(0.04), p = new THREE.Group(); p.userData.body = 1; p.position.y = 0.015 * H; hips.add(p); const e = q + 0.004 * H - inn;
    for (const back of [0, 1]) { const m = pile(), g = open ? 0.16 : 0, a0 = back ? PI / 2 - 0.12 : -PI / 2 - 0.12, seg = 9, ring = (t) => { const d = L * t, th = thighF(Math.min(1, d / (legL * 0.5))).map((q, i) => (i ? q + (cl === legC && (leg === 'skirt' || leg === 'long') ? 0 : leg === 'loose' ? 0.017 : leg === 'shorts' ? 0.011 : 0.003) * H : q)), full = Math.min(1, d / (0.09 * H)); return [-d, Math.max(r[1], lerp(hipX + 0.044 * tw * (1 + 0.2 * fat), hipX + th[1], full)) + e + flare * H * t + 0.004 * H * back, Math.max(r[2], lerp(r[2], th[2], full)) + e + flare * H * t * 1.1 + 0.012 * H * t, 0]; }, rs = [ring(0), ring(Math.min(0.3, 0.09 * H / L)), ring(0.6), ring(0.95)], hs = [ring(0.95), ring(1)];
      if (!back && open) { m.tube(rs, 4, cl, a0, -g, false).tube(rs, 4, cl, g, -a0, false).tube(hs, 4, hm, a0, -g, false).tube(hs, 4, hm, g, -a0, false); } else m.tube(rs, seg, cl, a0, a0 + PI + 0.24, false).tube(hs, seg, hm, a0, a0 + PI + 0.24, false);
      if (!back && fit === 'scholar' && cl === out) for (const s of [-1, 1]) m.tube(rs.map((v) => [v[0], v[1] + 0.003 * H, v[2] + 0.003 * H, 0]), 1, trim, s * 0.42 - 0.14, s * 0.42 + 0.14, false);
      const me = m.mesh(); me.userData.back = back; p.add(me); skirts.push(me); }
  };
  if (leg === 'skirt') drape(0.52, 0.06, legC, shade(legC, 0.75), 0, 0.004 * H); if (leg === 'long') drape(0.95, 0.065, legC, shade(legC, 0.75), 0, 0.004 * H); if (sk) drape(sk, sf, sc, fit === 'leather' || fit === 'vest' ? deep : hem, openF, 0);
  if (skirts.length) for (const m of skirts) m.onBeforeRender = () => { const a = legs[0].thigh.rotation.x, d = legs[1].thigh.rotation.x, w0 = m.userData.back ? Math.max(a, d, 0) * 0.8 : Math.min(a, d, 0) * 0.86, now = performance.now(), dt = Math.min(0.1, (now - (m.userData.at || now)) / 1000); m.userData.at = now; m.rotation.x += (clamp(w0, -1.5, 1.2) - m.rotation.x) * (1 - Math.exp(-(Math.abs(w0) > Math.abs(m.rotation.x) ? 26 : 9) * dt)); };

  /* neck and head */
  const neck = new THREE.Group(); neck.position.y = T; chest.add(neck); const nk = pile(); nk.tube([[-0.012 * H, 0.042 * w * (1 + 0.16 * Z.neck + 0.2 * str), 0.04 * w], [0.03 * H, 0.029 * H * (1 + 0.24 * Z.neck + 0.2 * str + 0.1 * fat), 0.03 * H * (1 + 0.2 * str)], [0.062 * H, 0.029 * H * (1 + 0.2 * Z.neck + 0.12 * str), 0.03 * H]], 9, skin); add(neck, nk);
  const head = new THREE.Group(); head.position.y = 0.05 * H + hr; neck.add(head); const f = pile(), R = hr, hc = hairC, jw = Z.jaw, ck = Z.cheek + fat * 0.5;
  const skull = curve([[0, -1.1 * R, 0.24 * R * (1 + 0.5 * jw), 0.3 * R, 0.3 * R], [0.12, -0.92 * R, 0.5 * R * (1 + 0.34 * jw), 0.62 * R, 0.14 * R], [0.34, -0.45 * R, 0.8 * R * (1 + 0.13 * jw + 0.1 * ck), 0.9 * R, 0.03 * R], [0.56, 0.05 * R, 0.93 * R * (1 + 0.07 * ck), 0.99 * R], [0.76, 0.5 * R, 0.9 * R, 0.96 * R, -0.03 * R], [0.92, 0.88 * R, 0.6 * R, 0.66 * R, -0.05 * R], [1, 1.04 * R, 0.16 * R, 0.18 * R, -0.05 * R]]);
  f.tube(cut(skull, 0, 1, 12), 14, skin); const face = (x, y) => { let t = 0.5; for (let i = 0; i < 9; i++) t += (y - skull(t)[0]) / (2.14 * R); const r = skull(clamp(t, 0, 1)); return r[3] + r[2] * Math.sqrt(Math.max(0.03, 1 - (x / r[1]) ** 2)); };
  const ey = 0.1 * R, ex = 0.37 * R * (1 + 0.16 * Z.gap), es = 0.17 * R * (1 + 0.32 * Z.eye), E = look.eyes || 'round', iris = look.eyeCol || '#3d2a1e', gl = E === 'glow' || o.god, browC = look.hair === 'none' && !look.beard ? shade(skin, 0.42) : shade(hc, 0.8), lid = shade(skin, 0.72), g2 = pile();
  for (const s of [-1, 1]) {
    const X = s * ex, z = face(X, ey) - 0.02 * R, sy = { almond: 0.74, narrow: 0.46, sleepy: 0.8, fierce: 0.7 }[E] || 1, sx = E === 'almond' || E === 'narrow' || E === 'fierce' ? 1.3 : 1.08, yaw = s * 0.36;
    if (look.acc === 'eyepatch' && s > 0) f.geo(new THREE.CylinderGeometry(1, 1, 1, 10), '#17131c', X, ey, z + 0.06 * R, PI / 2, 0, 0, es * 1.75, 0.07 * R, es * 1.6);
    else if (gl) g2.ball(es, o.god ? '#ffd98a' : iris, X, ey, z, 1.15, 0.95, 0.5);
    else { f.geo(BALL.e || (BALL.e = new THREE.SphereGeometry(1, 10, 7)), '#f6f1e8', X, ey, z, 0, yaw, E === 'fierce' ? s * 0.22 : E === 'almond' ? s * 0.12 : 0, es * sx, es * sy, es * 0.42); f.ball(es * 0.62, iris, X - s * 0.01 * R, ey, z + es * 0.24, 0.9, Math.min(1, sy * 1.25), 0.42); f.ball(es * 0.32, '#0e0b12', X - s * 0.01 * R, ey, z + es * 0.44, 0.9, Math.min(1, sy * 1.6), 0.4);
      f.box(es * 2.3 * sx * 0.98, es * (E === 'sleepy' ? 0.85 : 0.26), es * 0.5, E === 'sleepy' ? lid : shade(skin, 0.45), X, ey + es * sy * (E === 'sleepy' ? 0.62 : 0.94), z + es * 0.2, 0.12, yaw, E === 'fierce' ? s * 0.3 : E === 'almond' ? s * 0.1 : 0); }
    const by = ey + es * (E === 'fierce' ? 1.75 : 2.05) + 0.02 * R; f.box(es * 2.5, 0.075 * R, 0.09 * R, browC, X, by, face(X, by) + 0.01 * R, 0, yaw, -s * 0.34 * Z.brow + (E === 'fierce' ? s * 0.32 : -s * 0.08));
    // ears
    const el = 1 + 0.4 * Z.ear, Y = 0.02 * R; if (species === 'Elf-kin') f.cone(0.15 * R, 0.95 * R * el, skin, s * (0.98 + 0.28 * el) * R, 0.24 * R, -0.08 * R, 0.1, 0, -s * 1.12, 5); else if (species === 'Mer-folk') { const fc = mix(skin, '#4fd6c4', 0.45); f.cone(0.34 * R, 0.8 * R * el, fc, s * 1.16 * R, 0.14 * R, -0.16 * R, 0, 0, -s * 1.3, 3).cone(0.2 * R, 0.5 * R * el, fc, s * 1.06 * R, -0.2 * R, -0.12 * R, 0, 0, -s * 1.8, 3); } else f.ball(0.2 * R * el, shade(skin, 0.93), s * 0.93 * R, Y, -0.02 * R, 0.42, 1, 0.66);
    if (look.acc === 'hoops') f.geo(new THREE.TorusGeometry(0.13 * R, 0.028 * R, 5, 12), accC, s * 0.98 * R, -0.3 * R, 0, 0, PI / 2);
  }
  if (gl) add(head, g2, glowM(o.god ? '#ffd98a' : iris, 2.6));
  { // the nose, and the mouth under it
    const nl = 0.36 * R * (1 + 0.36 * Z.nose), nw = 0.115 * R * (1 + 0.42 * Z.noseW), ny = -0.05 * R - nl * 0.42, nz = face(0, ny); f.geo(CONE[4] || (CONE[4] = new THREE.ConeGeometry(1, 1, 4)), shade(skin, 0.95), 0, ny + nl * 0.24, nz + 0.035 * R, -0.2, PI / 4, 0, nw * 1.25, nl, 0.17 * R * (1 + 0.2 * Z.nose)); f.ball(nw * 0.95, shade(skin, 0.93), 0, ny - nl * 0.2, nz + 0.06 * R, 1.15, 0.72, 0.9);
    const mw = 0.27 * R * (1 + 0.34 * Z.mouthW), my = -0.55 * R, lh = 0.062 * R * (1 + 0.6 * Z.lip), lc = mix(shade(skin, 0.74), '#b0413e', 0.36), M = look.mouth || 'soft', up = { smile: 0.13, grin: 0.12, frown: -0.1, smirk: 0.05 }[M] || 0.012, n = 6, line = (q) => my + (q * q * up + (M === 'smirk' ? q * 0.055 : 0)) * R;
    const lip = (top, bot, cl, out) => { const L = [], at = (q, e) => { const X = q * mw, y = line(q) + e; return [X, y, face(X, y) + out * R * (1 - 0.6 * q * q)]; }; for (let i = 0; i < n; i++) { const a = -1 + 2 * i / n, b = -1 + 2 * (i + 1) / n, A = [at(a, top(a)), at(b, top(b)), at(b, (top(b) + bot(b)) / 2), at(a, (top(a) + bot(a)) / 2), at(b, bot(b)), at(a, bot(a))]; A[2][2] += 0.03 * R; A[3][2] += 0.03 * R; for (const k of [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]) L.push(...A[k]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); f.geo(g, cl); };
    const th = (q) => lh * Math.sqrt(Math.max(0, 1 - q * q)), gap = M === 'grin' ? (q) => 0.1 * R * (1 - q * q) : () => 0; lip((q) => th(q) * (1 - 0.18 * Math.max(0, 1 - Math.abs(q) * 4)), () => 0, lc, 0.012); if (M === 'grin') lip(() => 0, (q) => -gap(q), '#f6f1e8', 0.002); lip((q) => -gap(q), (q) => -gap(q) - th(q) * 1.15, shade(lc, 1.12), 0.014); f.box(mw * 0.5, 0.02 * R, 0.03 * R, shade(skin, 0.8), 0, my - lh * 1.15 - (M === 'grin' ? 0.1 * R : 0) - 0.05 * R, face(0, my - 0.2 * R) - 0.004 * R);
  }
  /* what grows on the chin */
  const bd = look.beard; if (bd && bd !== 'none') { const wrapJ = (t0, t1, k, cl, a = 1.75, fl = 0) => f.tube(cut(skull, t0, t1, 4, k * R, fl * R), 12, cl, -a, a, false);
    if (bd === 'stubble') wrapJ(0.04, 0.34, 0.012, mix(skin, hc, 0.42)); if (bd === 'moustache' || bd === 'full' || bd === 'long' || bd === 'braid' || bd === 'goatee' || bd === 'short') for (const s of [-1, 1]) f.box(0.3 * R, 0.1 * R, 0.12 * R, hc, s * 0.14 * R, -0.44 * R, face(0.14 * R, -0.44 * R) + 0.02 * R, 0, s * 0.35, -s * (bd === 'moustache' ? 0.42 : 0.3));
    if (bd === 'short' || bd === 'full' || bd === 'long' || bd === 'braid') { wrapJ(0.36, 0.12, bd === 'short' ? 0.05 : 0.1, hc); f.tube([[-0.86 * R, 0.62 * R, 0.6 * R, 0.24 * R], [-1.2 * R, 0.44 * R * (bd === 'short' ? 0.8 : 1), 0.4 * R, 0.4 * R], [(bd === 'short' ? -1.24 : bd === 'full' ? -1.55 : -1.95) * R, 0.1 * R, 0.12 * R, 0.42 * R]], 9, hc); }
    if (bd === 'goatee') f.cone(0.22 * R, 0.6 * R, hc, 0, -1.12 * R, 0.62 * R, PI, 0, 0, 7); if (bd === 'braid') { for (let i = 0; i < 3; i++) f.ball(0.14 * R, hc, 0, (-1.95 - i * 0.24) * R, 0.42 * R, 1, 0.95, 1); f.ball(0.1 * R, trim, 0, -2.62 * R, 0.42 * R); } }
  /* hair */
  const hr1 = look.hair || 'none', atY = (y) => { let t = 0.5; for (let i = 0; i < 9; i++) t += (y - skull(clamp(t, 0, 1))[0]) / (2.14 * R); return skull(clamp(t, 0, 1)); }, cap = (k = 1.1, line = 0.36, back = -0.55, cl = hc) => { // k how thick, line how far down the forehead, back how far down behind
    const L = [], n = 18, m = 7, th = (k - 1) * 0.9 * R, topY = 1.03 * R + th, V = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, z = C(a), low = lerp(line + 0.09, back, smooth(clamp((0.5 - z) / 1.0, 0, 1))) * R, col1 = []; for (let j = 0; j <= m; j++) { const q = j / m, y = lerp(low, topY, Math.pow(q, 0.85)), r = atY(Math.min(y, 1.0 * R)), h = th * Math.min(1, 0.45 + q * 2), e = j === m ? 0 : y > 0.9 * R ? Math.sqrt(Math.max(0, 1 - ((y - 0.9 * R) / (topY - 0.9 * R)) ** 2)) : 1; const rr = y > 0.9 * R ? atY(0.9 * R) : r; col1.push([S(a) * (rr[1] + h) * e, y, z * (rr[2] + h) * e + rr[3]]); } V.push(col1); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) L.push(...V[i][j], ...V[i + 1][j], ...V[i + 1][j + 1], ...V[i][j], ...V[i + 1][j + 1], ...V[i][j + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); f.geo(g, cl); };
  const lock = (X, y, z, r, L, n, bend = 0, cl = hc) => { const rs = []; for (let i = 0; i <= n; i++) { const t = i / n; rs.push([y - L * t, r * (1 - 0.55 * t * t), r * (1 - 0.55 * t * t), z + bend * t * t]); } f.geo(solid(pile().tube(rs, 6, cl)), cl, X, 0, 0); };
  const fringe = (n, y, r, L, wd = 1) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.5 * wd, X = S(a) * 0.9 * R; f.cone(r * R, L * R, hc, X, y * R, C(a) * 0.98 * R, PI - 0.25, 0, S(a) * 0.35, 5); } };
  switch (hr1) {
    case 'crop': cap(1.115, 0.6, -0.34); break;
    case 'short': cap(1.1, 0.5, -0.4); fringe(6, 0.62, 0.22, 0.42); f.ball(0.5 * R, hc, 0.1 * R, 0.92 * R, 0.25 * R, 1.3, 0.55, 1); break;
    case 'slick': cap(1.09, 0.6, -0.72); break;
    case 'curtain': cap(1.11, 0.62, -0.62); for (const s of [-1, 1]) { f.ball(0.34 * R, hc, s * 0.5 * R, 0.72 * R, 0.68 * R, 1.35, 0.8, 0.6, 0, -s * 0.6); lock(s * 0.86 * R, 0.5 * R, 0.42 * R, 0.17 * R, 0.95 * R, 3, -0.05 * R); } break;
    case 'curls': cap(1.09, 0.5, -0.35); for (let r = 0; r < 3; r++) for (let i = 0; i < [6, 10, 11][r]; i++) { const n = [6, 10, 11][r], a = i / n * PI * 2 + r * 0.4, el = [1.15, 0.68, 0.18][r]; if (r === 2 && C(a) > 0.35) continue; f.ball(0.3 * R, hc, S(a) * C(el) * 1.0 * R, S(el) * 1.02 * R + 0.02 * R, C(a) * C(el) * 1.0 * R - 0.05 * R, 1, 1, 1, 0, 0, 6, 5); } break;
    case 'coils': f.ball(1.42 * R, hc, 0, 0.42 * R, -0.28 * R, 1.02, 0.94, 0.92, 0, 0, 12, 9); cap(1.12, 0.48, -0.3); break;
    case 'long': cap(1.12, 0.52, -0.6); f.tube([[0.35 * R, 0.98 * R, 0.6 * R, -0.42 * R], [-0.6 * R, 1.02 * R, 0.42 * R, -0.62 * R], [-1.9 * R, 0.95 * R, 0.3 * R, -0.86 * R], [-2.9 * R, 0.55 * R, 0.16 * R, -0.92 * R]], 9, hc); for (const s of [-1, 1]) lock(s * 0.92 * R, 0.4 * R, 0.26 * R, 0.2 * R, 1.9 * R, 4, -0.1 * R); fringe(5, 0.66, 0.2, 0.34); break;
    case 'waves': cap(1.14, 0.55, -0.6); for (let i = 0; i < 9; i++) { const a = PI * 0.4 + i / 8 * PI * 1.2, rs = []; for (let j = 0; j <= 7; j++) { const t = j / 7, r = (0.3 - 0.18 * t * t) * R; rs.push([(0.5 - 2.3 * t) * R, r, r, C(a) * (0.86 + 0.1 * t) * R - 0.1 * R + 0.1 * R * S(j * 1.5 + i)]); } f.geo(solid(pile().tube(rs, 5, hc)), hc, S(a) * 0.9 * R, 0, 0); } break;
    case 'braids': cap(1.09, 0.55, -0.55); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) f.ball((0.2 - i * 0.012) * R, hc, s * (0.92 + 0.03 * i) * R, (-0.35 - i * 0.36) * R, (-0.05 + 0.05 * i) * R, 1, 1.15, 0.9, 0, 0, 6, 5); f.ball(0.12 * R, trim, s * 1.08 * R, -2.42 * R, 0.22 * R); } break;
    case 'locs': cap(1.08, 0.55, -0.4); for (let i = 0; i < 15; i++) { const a = PI * 0.3 + i / 14 * PI * 1.4, L = (1.5 + 0.35 * S(i * 2.3)) * R; lock(S(a) * 0.98 * R, 0.35 * R, C(a) * 0.92 * R - 0.1 * R, 0.12 * R, L, 3, C(a) * 0.12 * R); } break;
    case 'topknot': cap(1.08, 0.55, -0.5); f.ball(0.36 * R, hc, 0, 1.3 * R, -0.22 * R).tube([[1.0 * R, 0.22 * R, 0.22 * R, -0.2 * R], [1.12 * R, 0.22 * R, 0.22 * R, -0.2 * R]], 8, trim); break;
    case 'bun': cap(1.09, 0.56, -0.5); f.ball(0.42 * R, hc, 0, 0.36 * R, -1.2 * R); break;
    case 'buns': cap(1.09, 0.56, -0.5); for (const s of [-1, 1]) f.ball(0.38 * R, hc, s * 0.72 * R, 0.98 * R, -0.18 * R); break;
    case 'pony': cap(1.09, 0.56, -0.5); f.ball(0.2 * R, trim, 0, 0.55 * R, -1.12 * R); f.tube([[0.72 * R, 0.16 * R, 0.16 * R, -1.18 * R], [0.35 * R, 0.32 * R, 0.24 * R, -1.42 * R], [-0.7 * R, 0.3 * R, 0.22 * R, -1.45 * R], [-1.9 * R, 0.08 * R, 0.08 * R, -1.25 * R]], 7, hc); break;
    case 'mohawk': for (let i = 0; i < 8; i++) { const a = -0.62 + i * 0.33; f.cone(0.19 * R, (0.78 - Math.abs(i - 3) * 0.06) * R, hc, 0, C(a) * 1.24 * R, -S(a) * 1.16 * R, -a, 0, 0, 4); } break;
    case 'fade': f.tube(cut(skull, 0.46, 0.8, 4, 0.02 * R), 14, mix(skin, hc, 0.55), 0.95, PI * 2 - 0.95, false); f.tube([[0.56 * R, 0.93 * R, 0.99 * R, -0.03 * R], [0.95 * R, 0.86 * R, 0.92 * R, -0.03 * R], [1.2 * R, 0.62 * R, 0.68 * R, -0.03 * R]], 13, hc); break;
    case 'bob': cap(1.13, 0.5, -0.5); f.tube([[0.45 * R, 1.04 * R, 1.02 * R, -0.1 * R], [-0.55 * R, 1.13 * R, 1.04 * R, -0.12 * R], [-0.74 * R, 1.02 * R, 0.94 * R, -0.12 * R]], 12, hc, 0.95, PI * 2 - 0.95, false); fringe(7, 0.56, 0.2, 0.42); break;
    case 'hood': { const hC = shade(out, 0.78); f.tube([[-1.15 * R, 1.25 * R, 1.1 * R, -0.12 * R], [-0.5 * R, 1.2 * R, 1.16 * R, -0.12 * R], [0.3 * R, 1.2 * R, 1.2 * R, -0.14 * R], [0.95 * R, 0.92 * R, 1.0 * R, -0.22 * R], [1.35 * R, 0.4 * R, 0.5 * R, -0.42 * R], [1.5 * R, 0.05 * R, 0.08 * R, -0.62 * R]], 14, hC, 0.62, PI * 2 - 0.62, false); f.tube([[0.86 * R, 0.98 * R, 1.06 * R, -0.18 * R], [1.35 * R, 0.42 * R, 0.52 * R, -0.4 * R]], 14, hC); cap(1.03, 0.6, -0.4, hc); break; }
  }
  /* marks on the skin of the face */
  const dab = (X, y, r, cl, sy = 1) => f.ball(r * R, cl, X * R, y * R, face(X * R, y * R) - 0.004 * R, 1, sy, 0.3, 0, 0, 6, 4), bar1 = (X, y, wd, ht, cl, rz = 0) => f.box(wd * R, ht * R, 0.05 * R, cl, X * R, y * R, face(X * R, y * R), 0, Math.asin(clamp(X, -0.9, 0.9)) * 0.8, rz);
  if (mark === 'freckles') [[-0.5, -0.16], [-0.36, -0.24], [-0.44, -0.3], [-0.6, -0.26], [0.5, -0.16], [0.36, -0.24], [0.44, -0.3], [0.6, -0.26], [-0.12, -0.14], [0.12, -0.14]].forEach((p) => dab(p[0], p[1], 0.034, shade(skin, 0.62)));
  if (mark === 'scar') { bar1(0.44, 0.16, 0.05, 0.85, mix(skin, '#8a3030', 0.4), 0.2); for (const y of [0.42, -0.12]) bar1(0.44, y, 0.16, 0.035, mix(skin, '#8a3030', 0.4), 0.2); }
  if (mark === 'lines') for (const s of [-1, 1]) for (const y of [-0.22, -0.36]) bar1(s * 0.56, y, 0.3, 0.055, mkC, s * 0.15);
  if (mark === 'dots') [[0, 0.52, 0.07], [-0.2, 0.47, 0.05], [0.2, 0.47, 0.05], [-0.38, 0.38, 0.04], [0.38, 0.38, 0.04]].forEach((p) => dab(p[0], p[1], p[2], mkC));
  if (mark === 'sigil') f.geo(new THREE.OctahedronGeometry(1), mkC, 0, 0.5 * R, face(0, 0.5 * R), 0, 0, 0, 0.09 * R, 0.17 * R, 0.05 * R);
  if (mark === 'paint') f.tube(cut(skull, 0.5, 0.67, 2, 0.008 * R), 12, mkC, -1.25, 1.25, false);
  if (mark === 'patches') { dab(-0.45, 0.35, 0.3, mix(skin, '#fff0e4', 0.62), 0.8); dab(0.3, -0.62, 0.26, mix(skin, '#fff0e4', 0.62)); dab(0.66, 0.1, 0.2, mix(skin, '#fff0e4', 0.62), 1.4); }
  /* what is worn on the head */
  const acc = look.acc; if (acc === 'circlet' || o.god) { const g = new THREE.TorusGeometry(1.06 * R, 0.055 * R, 5, 22); if (o.god) add(head, new THREE.Mesh(g.rotateX(PI / 2).translate(0, 0.5 * R, -0.03 * R), glowM('#ffd98a', 2.2))); else f.geo(g, accC, 0, 0.5 * R, -0.03 * R, PI / 2); f.geo(new THREE.OctahedronGeometry(1), o.god ? '#ffd98a' : accC, 0, 0.52 * R, 1.06 * R, 0, 0, 0, 0.1 * R, 0.14 * R, 0.07 * R); }
  if (acc === 'mask') f.tube(cut(skull, 0.05, 0.42, 5, 0.05 * R), 12, accC, -1.7, 1.7, false); if (acc === 'eyepatch') f.geo(new THREE.TorusGeometry(1.03 * R, 0.03 * R, 4, 22), '#17131c', 0, 0.2 * R, -0.02 * R, PI / 2, 0.16);
  if (acc === 'flower') { const X = 0.86 * R, y = 0.62 * R, z = 0.5 * R; for (let i = 0; i < 5; i++) f.ball(0.15 * R, accC === trim && !look.accCol ? '#ff9ec4' : accC, X + 0.03 * R, y + S(i * 1.257) * 0.17 * R, z + C(i * 1.257) * 0.17 * R, 0.5, 1, 1); f.ball(0.11 * R, '#ffc53d', X + 0.09 * R, y, z, 0.6, 1, 1); }
  if (acc === 'glasses') { for (const s of [-1, 1]) { f.geo(new THREE.TorusGeometry(0.25 * R, 0.03 * R, 5, 14), accC, s * ex, ey, face(ex, ey) + 0.13 * R, 0, s * 0.2); f.box(0.03 * R, 0.03 * R, 0.95 * R, accC, s * 0.86 * R, ey + 0.05 * R, 0.5 * R, 0, -s * 0.18); } f.box(0.2 * R, 0.03 * R, 0.03 * R, accC, 0, ey, face(0, ey) + 0.12 * R); }
  if (acc === 'band') { f.tube([[0.4 * R, 1.13 * R, 1.13 * R, -0.04 * R], [0.62 * R, 1.09 * R, 1.09 * R, -0.05 * R]], 14, accC, 0, PI * 2, false); for (const s of [-1, 1]) f.box(0.14 * R, 0.8 * R, 0.03 * R, accC, s * 0.14 * R, 0.12 * R, -1.2 * R, 0.25, 0, s * 0.25); }
  if (acc === 'straw') f.tube([[0.52 * R, 2.1 * R, 2.1 * R, -0.05 * R], [0.62 * R, 1.6 * R, 1.6 * R, -0.05 * R], [1.35 * R, 0.55 * R, 0.55 * R, -0.05 * R], [1.6 * R, 0.05 * R, 0.05 * R, -0.05 * R]], 16, look.accCol || '#d8b878').tube([[0.72 * R, 1.42 * R, 1.42 * R, -0.05 * R], [0.88 * R, 1.24 * R, 1.24 * R, -0.05 * R]], 16, trim, 0, PI * 2, false);
  if (acc === 'horns') for (const s of [-1, 1]) { f.cone(0.17 * R, 0.62 * R, look.accCol || '#4a3a34', s * 0.62 * R, 1.08 * R, 0.25 * R, -0.35, 0, -s * 0.55, 7).cone(0.105 * R, 0.55 * R, look.accCol || '#4a3a34', s * 0.88 * R, 1.46 * R, 0.02 * R, -0.75, 0, -s * 0.2, 7); }
  add(head, f);

  /* arms */
  const arms = [], shX = 0.139 * w * (1 + 0.16 * Z.shoulder + 0.1 * str + 0.05 * fat);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * shX, T * 0.92, 0); chest.add(sh); const el = new THREE.Group(); el.position.y = -H * 0.17; sh.add(el); const a = pile(), e = pile(), up = F.up || 0, lo = F.lo || 0;
    if (up < 1) a.tube(cut(upper, 0, 1, 7), 8, skin).ball(0.0265 * aw, skin, 0, -0.17 * H, 0); if (up) a.tube(cut(upper, 0, up, 6, 0.009 * H, up < 1 ? (F.fw || 0.004) * H : lo < 0.5 ? 0.006 * H : 0), 8, out, 0, PI * 2, up === 1); if (up === 1) a.ball(0.034 * aw, out, 0, -0.17 * H, 0);
    if (up && up < 1) { const r = upper(up); a.tube([[r[0] + 0.014 * H, r[1] + (0.0102 + (F.fw || 0.004) * 0.75) * H, r[2] + (0.0102 + (F.fw || 0.004) * 0.75) * H], [r[0], r[1] + (0.011 + (F.fw || 0.004)) * H, r[2] + (0.011 + (F.fw || 0.004)) * H]], 8, trim, 0, PI * 2, false); }
    e.tube(cut(fore, 0, 1, 5), 8, skin); if (lo) { e.tube(cut(fore, 0, lo, 4, 0.009 * H, (F.fw || 0) * H), 8, out, 0, PI * 2, false); const r = fore(lo), x1 = (0.0105 + (F.fw || 0)) * H; e.tube([[r[0] + 0.016 * H, r[1] + x1 * 0.93, r[2] + x1 * 0.93], [r[0], r[1] + x1, r[2] + x1]], 8, trim, 0, PI * 2, false); }
    if (fit === 'leather') a.ball(0.056 * aw * (1 + 0.16 * str), deep, 0, 0.004 * H, 0, 1.05, 0.72, 1.05).ball(0.012 * H, trim, s * 0.05 * w, 0.026 * H, 0); if (fit === 'bark') { a.ball(0.07 * aw * (1 + 0.2 * str), '#7a5334', s * 0.006 * H, 0.006 * H, 0, 1.1, 0.8, 1.1, 0, 0, 6, 4); for (let i = 0; i < 3; i++) a.cone(0.012 * H, 0.05 * H, '#8fc46a', s * 0.03 * H, 0.05 * H, (i - 1) * 0.026 * H, 0.4 * (i - 1), 0, -s * 0.5, 4); }
    if (fit === 'scale' || fit === 'wyvern') for (let i = 0; i < 9; i++) { const q1 = i / 9 * PI * 2; a.cone(0.024 * H, 0.05 * H, i % 2 ? shade(out, 0.8) : shade(out, 1.14), S(q1) * 0.05 * aw, -0.006 * H, C(q1) * 0.05 * aw, PI + 0.35 * C(q1), 0, -0.35 * S(q1), 4); } if (fit === 'wyvern') for (let i = 0; i < 3; i++) a.cone(0.016 * H, (0.1 - i * 0.016) * H, trim, s * (0.03 + i * 0.012) * H, (0.05 - i * 0.022) * H, -0.01 * H, -0.4, 0, -s * (0.6 + i * 0.35), 5);
    // the hand: a palm, folded fingers, a thumb
    const gl2 = hand === 'gloves', pc = gl2 ? handC : skin, fc = hand === 'gloves' ? handC : skin, hs = 1 + 0.16 * str + 0.1 * Z.arm; e.box(0.017 * w * hs, 0.036 * H, 0.032 * w * hs, hand === 'half' ? handC : pc, 0, -0.158 * H, 0.002 * H).box(0.016 * w * hs, 0.026 * H, 0.03 * w * hs, fc, -s * 0.004 * H, -0.186 * H, 0.003 * H, 0, 0, -s * 0.28).box(0.011 * w * hs, 0.028 * H, 0.011 * w * hs, fc, -s * 0.004 * H, -0.158 * H, 0.022 * w * hs, -0.5);
    if (gl2) e.tube(cut(fore, 0.62, 1, 2, 0.007 * H, -0.002 * H), 8, handC); if (hand === 'half') e.tube(cut(fore, 0.8, 1, 1, 0.005 * H), 8, handC); if (hand === 'wraps') { for (let i = 0; i < 5; i++) e.tube(cut(fore, 0.42 + i * 0.12, 0.5 + i * 0.12, 1, 0.004 * H), 8, i % 2 ? shade(handC, 0.85) : handC); e.box(0.0195 * w * hs, 0.02 * H, 0.035 * w * hs, handC, 0, -0.156 * H, 0.002 * H); }
    if (hand === 'bracers') { e.tube(cut(fore, 0.22, 0.92, 3, 0.01 * H), 8, handC); for (const t of [0.24, 0.84]) e.tube(cut(fore, t, t + 0.07, 1, 0.0135 * H), 8, trim); } if (hand === 'rings') for (const y of [-0.172, -0.13]) e.tube([[y * H, 0.021 * w, 0.021 * w], [(y - 0.008) * H, 0.021 * w, 0.021 * w]], 8, trim, 0, PI * 2, false);
    if (mark === 'sleeves') { if (up < 1) for (const t of [0.5, 0.68, 0.84]) if (t > up) a.tube(cut(upper, t, t + 0.06, 1, 0.0015 * H), 8, mkC); if (lo < 0.5) for (const t of [0.12, 0.3, 0.48, 0.66, 0.84]) if (t > lo) e.tube(cut(fore, t, t + (t > 0.4 ? 0.05 : 0.09), 1, 0.0015 * H), 8, mkC); }
    if (mark === 'patches') { e.ball(0.026 * aw, mix(skin, '#fff0e4', 0.62), s * 0.012 * H, -0.05 * H, 0.01 * H, 0.9, 1.7, 0.9); }
    sh.rotation.z = s * 0.12; add(sh, a); add(el, e); arms.push({ sh, el });
  }

  /* what hangs from the shoulders: three lengths of cloth, one below the other, that lag behind wherever you go */
  const back = look.back || (fit === 'pelt' ? 'cape' : fit === 'wyvern' ? 'wing' : 'none');
  if (back === 'cape' || back === 'short' || back === 'wing') {
    const L = (back === 'short' ? 0.3 : 0.58) * H, cl = look.backCol || (fit === 'pelt' ? '#6f6258' : backC), top = torso(0.97), joints = []; let par = chest, y = top[0] + 0.004 * H, z = -Math.max(top[2] + 0.012 * H, torso(0.8)[2] - torso(0.8)[3] * 0.5) - q - 0.006 * H; const wd = (t) => top[1] * (1.02 + 0.34 * t) + 0.012 * H;
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(0, i ? -L / 3 : y, i ? 0 : z); if (!i) g.userData.body = 1; par.add(g); const m = pile(), t0 = i / 3, t1 = (i + 1) / 3, n = 6, arc = (t, k) => { const a = (k / n - 0.5) * 2, xx = a * wd(t); return [xx, 0.05 * H * (1 - t) * a * a + (back === 'wing' ? 0 : 0.012 * H * C(k * PI))]; }, pos = [], tri = (...p) => p.forEach((v) => pos.push(...v));
      for (let k = 0; k < n; k++) { const p0 = arc(t0, k), p1 = arc(t0, k + 1), p2 = arc(t1, k), p3 = arc(t1, k + 1), low = (kk) => -L / 3 - (i === 2 && back === 'wing' ? (kk % 2 ? -0.07 : 0.03) * H : 0); tri([p0[0], 0, p0[1]], [p2[0], low(k), p2[1]], [p3[0], low(k + 1), p3[1]]); tri([p0[0], 0, p0[1]], [p3[0], low(k + 1), p3[1]], [p1[0], 0, p1[1]]); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.geo(bg, i % 2 && back === 'wing' ? shade(cl, 0.85) : cl); if (!i) m.tube([[-0.004 * H, wd(0) * 0.99, 0.03 * H, 0.012 * H], [0.022 * H, wd(0) * 0.86, 0.024 * H, 0.014 * H]], 10, trim); const me = m.mesh(); g.add(me); joints.push(g); par = g; }
    for (const s of [-1, 1]) c.ball(0.016 * H, trim, s * 0.062 * w, torso(0.97)[0] + 0.002 * H, front(0.95, x(0.062)) - 0.004 * H, 1, 1, 0.6);
    const m0 = joints[0].children[0], P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q = new THREE.Quaternion(), D = { v: new THREE.Vector3(), a: [0, 0, 0], z: 0, at: 0 };
    m0.onBeforeRender = () => { const now = performance.now(), dt = (now - D.at) / 1000; if (dt < 0.004) return; root.getWorldPosition(P1); if (D.at && dt < 0.3) { P0.subVectors(P1, P0).divideScalar(dt); if (P0.lengthSq() < 2500) D.v.lerp(P0, 1 - Math.exp(-9 * dt)); } D.at = now; P0.copy(P1); const d2 = Math.min(0.05, dt); chest.getWorldQuaternion(Q).invert(); const v = P1.copy(D.v).applyQuaternion(Q), spd = Math.hypot(v.x, v.z); P1.copy(P0);
      const want = clamp(v.z * 0.13 - Math.min(0, v.y) * 0.09, -0.02, 1.25) + (sk > 0.3 ? 0.1 : 0.05), legsB = Math.max(0, legs[0].thigh.rotation.x, legs[1].thigh.rotation.x) * (sk > 0.3 ? 0.85 : 0.35), w1 = S(now / 420) * 0.02 + S(now / 95) * 0.05 * Math.min(1, spd / 6); D.z += (clamp(-v.x * 0.06, -0.4, 0.4) - D.z) * (1 - Math.exp(-5 * d2));
      const lean = chest.rotation.x; [want * 0.62 + w1 + Math.max(0, lean) * 0.4, want * 0.3 + legsB * 0.8 + (sk > 0.3 ? 0.05 : 0) + S(now / 380 + 1) * 0.025 + w1, want * 0.18 - Math.max(0, lean) * 0.2 + S(now / 350 + 2) * 0.04 + w1 * 1.6].forEach((t, i) => { D.a[i] += (t - D.a[i]) * (1 - Math.exp(-(9 - i * 2.4) * d2)); joints[i].rotation.x = D.a[i]; }); joints[0].rotation.z = D.z; };
    m0.frustumCulled = false;
  } else if (back === 'scarf') { const cl = look.backCol || trim; c.tube([[torso(1)[0] - 0.012 * H, 0.07 * w, 0.066 * w, 0.004 * H], [torso(1)[0] + 0.012 * H, 0.078 * w, 0.074 * w, 0.004 * H], [torso(1)[0] + 0.034 * H, 0.056 * w, 0.054 * w]], 10, cl).box(0.036 * H, 0.17 * H, 0.012 * H, cl, 0.03 * w, torso(0.68)[0], front(0.7, 0.03 * w) + 0.012 * H, -0.06, 0, 0.08).box(0.036 * H, 0.012 * H, 0.013 * H, shade(cl, 0.7), 0.036 * w, torso(0.42)[0], front(0.45, 0.03 * w) + 0.014 * H, 0, 0, 0.08); }
  else if (back === 'pack') { const cl = look.backCol || '#6b4a2e', z = -torso(0.6)[2] - q; c.box(0.17 * w, 0.17 * H, 0.075 * H, cl, 0, torso(0.6)[0], z - 0.036 * H).box(0.176 * w, 0.06 * H, 0.084 * H, shade(cl, 0.8), 0, torso(0.82)[0], z - 0.037 * H).tube([[0, 0.028 * H, 0.028 * H], [0.001, 0.028 * H, 0.028 * H]], 8, cl); c.geo(new THREE.CylinderGeometry(1, 1, 1, 9), mix(cl, '#c8c0a8', 0.6), 0, torso(0.98)[0], z - 0.036 * H, 0, 0, PI / 2, 0.03 * H, 0.21 * w, 0.03 * H); for (const s of [-1, 1]) strip([[x(0.066 * s), 0.97], [x(0.076 * s), 0.7], [x(0.09 * s), 0.46]], 0.018, shade(cl, 0.7), 0.01); }
  add(chest, c);
  const castLight = new THREE.Mesh(new THREE.SphereGeometry(0.028 * H, 8, 6), glowM('#ffd98a', 1.5)); castLight.visible = false; castLight.position.y = -H * 0.2; arms[1].el.add(castLight);
  return { H, legL, legs, arms, hips, chest, neck, head, castLight };
}
