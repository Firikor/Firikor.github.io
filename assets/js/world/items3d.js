/* Forged arms in three dimensions: each weapon is built from its own recipe, to scale, in metres,
   from the same parts the rules weigh (elysium-items.js). Held in the right hand; swung by the body that holds it. */
import * as THREE from 'three';

const I = () => window.ELY_ITEMS;
const cache = new Map();
function matFor(id) {
  if (cache.has(id)) return cache.get(id);
  const m = I().MAT[id] || { col: '#888888', kind: 'metal' }, k = m.kind;
  const o = { color: new THREE.Color(m.col), flatShading: true, roughness: 0.75, metalness: 0.05 };
  if (k === 'metal') Object.assign(o, { metalness: 0.6, roughness: 0.32, emissive: new THREE.Color(m.col), emissiveIntensity: 0.08 });
  if (k === 'glass') Object.assign(o, { roughness: 0.08, metalness: 0.25 });
  if (id === 'stormglass') Object.assign(o, { emissive: new THREE.Color('#6a4bff'), emissiveIntensity: 0.9, transparent: true, opacity: 0.9 });
  if (id === 'wyvern scale') Object.assign(o, { metalness: 0.35, roughness: 0.4, emissive: new THREE.Color('#1f5a4c'), emissiveIntensity: 0.25 });
  if (id === 'heartwood') Object.assign(o, { emissive: new THREE.Color('#5a1a0a'), emissiveIntensity: 0.25 });
  const mat = new THREE.MeshStandardMaterial(o); cache.set(id, mat); return mat;
}
const along = (geo) => geo.rotateZ(-Math.PI / 2); // a cylinder's axis (y) laid along the weapon's axis (x)
function mesh(geo, m, x = 0, y = 0, z = 0) { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; return me; }
function extrude(pts, depth, bevel) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel ? bevel * 0.9 : 0, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2); return g;
}

/* the weapon, its axis along +x from the hand (x = 0). Its edge, point or face leads along −y. */
export function weaponModel(rec) {
  const g = new THREE.Group(), P = I().parts(rec), M = matFor(rec.mat), W = rec.w, T = rec.t;
  g.userData.rec = rec;
  if (rec.form === 'shield') {
    const R = rec.L, board = mesh(new THREE.CylinderGeometry(R, R, T, 28), M); g.add(board);
    g.add(mesh(new THREE.TorusGeometry(R, Math.max(0.006, T * 0.4), 5, 28).rotateX(Math.PI / 2), matFor('iron')));
    g.add(mesh(new THREE.SphereGeometry(R * 0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), matFor('iron'), 0, T / 2, 0));
    return g;
  }
  for (const p of P) {
    const len = p.x1 - p.x0, cx = (p.x0 + p.x1) / 2, pm = matFor(p.mat);
    switch (p.name) {
      case 'grip': case 'haft': case 'staff': {
        const r = Math.sqrt(p.area(0.5) / Math.PI);
        g.add(mesh(along(new THREE.CylinderGeometry(r, r * 1.04, len, 8)), p.name === 'grip' ? matFor('oak') : pm, cx));
        if (p.name === 'grip') for (let i = 0; i < 5; i++) g.add(mesh(along(new THREE.TorusGeometry(r * 1.05, r * 0.18, 4, 10).rotateX(Math.PI / 2)), matFor('bone'), p.x0 + (i + 0.5) * len / 5)); // the wrap
        break;
      }
      case 'pommel': { const r = Math.sqrt(p.area(0.5) / Math.PI); g.add(mesh(new THREE.SphereGeometry(r * 1.1, 10, 8), pm, cx)); break; }
      case 'guard': { const span = rec.form === 'dagger' ? 0.08 : 0.16; g.add(mesh(new THREE.BoxGeometry(len, span, rec.form === 'dagger' ? 0.012 : 0.02), pm, cx)); break; }
      case 'blade': {
        const bv = Math.min(T * 0.45, W * 0.12), hw = (u) => Math.max(0.001, W / 2 * (1 - 0.65 * u) - bv);
        const pts = [[0, -hw(0)], [len * 0.88, -hw(0.88)], [len - bv, 0], [len * 0.88, hw(0.88)], [0, hw(0)]];
        g.add(mesh(extrude(pts, Math.max(0.0008, T * 0.15), bv).translate(p.x0, 0, 0), pm));
        g.add(mesh(new THREE.BoxGeometry(len * 0.8, W * 0.08, T * 1.02), matFor(rec.mat), p.x0 + len * 0.4)); // the fuller's ridge
        break;
      }
      case 'stave': { // two limbs that bend back from the hand; the string runs from tip to tip (attach() keeps it moving)
        const n = 12; let pv = null; for (let i = 0; i <= n; i++) { const u2 = i / n * 2 - 1, q = new THREE.Vector3(u2 * rec.L / 2 * 0.97, 0.17 * rec.L * u2 * u2 * 0.8, 0); if (pv) { const d = q.clone().sub(pv), r = T * (1 - 0.5 * Math.abs(u2)), s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length() * 1.05, 6), pm); s.position.copy(pv).add(q).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); s.castShadow = true; g.add(s); } pv = q; }
        g.add(mesh(along(new THREE.CylinderGeometry(T * 1.25, T * 1.25, 0.12, 8)), matFor('bone')));
        const tip = rec.L / 2 * 0.97, by = 0.136 * rec.L, sg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-tip, by, 0), new THREE.Vector3(0, by, 0), new THREE.Vector3(tip, by, 0)]), line = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: '#e8e2d0' })); line.frustumCulled = false; g.add(line);
        const ar = mesh(along(new THREE.CylinderGeometry(0.006, 0.006, 0.74, 5)).rotateZ(-Math.PI / 2), matFor('oak')); ar.visible = false; g.add(ar);
        g.userData.string = (k, on) => { const y = by + 0.5 * k; sg.attributes.position.setY(1, y); sg.attributes.position.needsUpdate = true; ar.visible = !!on; ar.position.set(0, y - 0.37, 0); }; break;
      }
      case 'socket': g.add(mesh(along(new THREE.CylinderGeometry(0.019, 0.019, len, 8)), pm, cx)); break;
      case 'head': {
        if (rec.form === 'spear') {
          const bv = Math.min(T * 0.4, W * 0.1), pts = [[0, -0.016], [len * 0.35, -(W / 2 - bv)], [len - bv, 0], [len * 0.35, W / 2 - bv], [0, 0.016]];
          g.add(mesh(extrude(pts, Math.max(0.0008, T * 0.2), bv).translate(p.x0, 0, 0), pm));
        } else if (rec.form === 'axe') {
          const hh = len, pts = [[0, 0.03], [hh, 0.03], [hh + hh * 0.35, -W], [-hh * 0.25, -W], [0, -0.02]];
          g.add(mesh(extrude(pts, T * 0.7, T * 0.15).translate(p.x0, 0, 0), pm));
        } else if (rec.form === 'hammer') {
          g.add(mesh(new THREE.BoxGeometry(W, T, W), pm, cx));
          g.add(mesh(new THREE.BoxGeometry(W * 1.08, W * 0.12, W * 1.08), matFor('iron'), cx, -T / 2)); // the striking face
        }
        break;
      }
    }
  }
  return g;
}

/* put arms into a humanoid's hands; rebuilt only when what is held changes */
const REST = [-Math.PI / 6, -Math.PI / 2, 0];
export function attach(model, main, off, o = {}) {
  const u = model.userData; if (!u || u.kind !== 'humanoid') return;
  const key = JSON.stringify([main && [main.form, main.mat, main.L, main.w, main.t], off && [off.form, off.mat, off.L, off.t]]);
  if (u.held && u.held.key === key) return;
  if (u.held) { u.held.hand && u.held.hand.removeFromParent(); u.held.shield && u.held.shield.removeFromParent(); }
  u.held = null;
  if (!main && !off) return;
  const H = u.H, held = { key, work: !!o.work };
  if (main) {
    const hand = new THREE.Group(); hand.position.set(0, -H * 0.16, 0); hand.rotation.set(REST[0], REST[1], REST[2]);
    hand.add(weaponModel(main)); u.arms[0].el.add(hand);
    held.model = hand.children[0]; held.rec = main; held.tip = main.form === 'spear' || main.form === 'staff' ? main.L * 0.62 : main.L + 0.08; held.string = held.model.userData.string; held.hand = hand; held.thrust = I().FORMS[main.form].mode === 'thrust'; held.two = I().two(main) || (main.form === 'spear' && !off);
  }
  if (off && off.form === 'shield') {
    const sh = weaponModel(off); sh.rotation.z = -Math.PI / 2; sh.position.set(0.05 * H, -H * 0.09, 0.02); u.arms[1].el.add(sh); held.shield = sh;
  }
  u.held = held;
}
/* set the weapon in the hand by where it should point in front of the body, whatever the arm is doing: height, round, and the edge's roll, in degrees */
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _e = new THREE.Euler(), RAD = Math.PI / 180;
export function point(u, held, we, wy, wr, w = 1) {
  const A = u.arms[0]; _qa.setFromEuler(A.sh.rotation).multiply(_qb.setFromEuler(A.el.rotation)).invert();
  _qc.setFromEuler(_e.set(0, wy * RAD, 0)).multiply(_qb.setFromEuler(_e.set(-we * RAD, 0, 0))).multiply(_qb.setFromEuler(_e.set(0, -Math.PI / 2, 0))).multiply(_qb.setFromEuler(_e.set((wr || 0) * RAD, 0, 0))); _qa.multiply(_qc);
  if (w >= 1) held.hand.quaternion.copy(_qa); else held.hand.quaternion.slerp(_qa, w);
}
/* a shield faces what it is meant to stop: k 0 hangs at your side, 1 is between you and them */
const _dir = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function faceShield(u, held, k) {
  const A = u.arms[1], H = u.H, s = held.shield; if (!s) return; k = Math.max(0, Math.min(1, k)); _qa.setFromEuler(A.sh.rotation).multiply(_qb.setFromEuler(A.el.rotation)).invert(); // ground the board in the body, not in the arm
  _dir.set(1 - k, 0.06 * k, 0.25 + 0.9 * k).normalize(); s.quaternion.copy(_qa).multiply(_qc.setFromUnitVectors(UP, _dir)); _v.copy(_dir).multiplyScalar(0.085 * H).add(_w.set(-0.05 * H * k, 0, 0)).applyQuaternion(_qa); s.position.set(0, -H * 0.1, 0).add(_v);
}
/* put the hand of an arm at a point given in the chest's own space: how far the elbow bends follows from the distance, and the elbow goes where you ask */
const _t = new THREE.Vector3(), _h = new THREE.Vector3(), _el = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _best = new THREE.Quaternion();
export function reach(A, target, a, b, want, w = 1) {
  _t.copy(target).sub(A.sh.position); const d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.005, _t.length())); _t.normalize(); const e = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  _h.set(0, -a - b * Math.cos(e), b * Math.sin(e)).normalize(); _q1.setFromUnitVectors(_h, _t); let bd = -9; for (let i = 0; i < 24; i++) { _q2.setFromAxisAngle(_t, i / 24 * Math.PI * 2).multiply(_q1); const s = _el.set(0, -1, 0).applyQuaternion(_q2).dot(want); if (s > bd) { bd = s; _best.copy(_q2); } }
  A.sh.quaternion.slerp(_best, w); A.el.rotation.x += (-e - A.el.rotation.x) * w;
}
/* the second hand on a long weapon: it takes hold of the shaft wherever it can comfortably get to, and slides */
const _p = new THREE.Vector3(), _want = new THREE.Vector3(0.5, -0.6, -0.4).normalize();
export function bothHands(u, held, w, dt = 1 / 60) {
  if (!held.two || held.shield || !held.hand || held.rec.form === 'bow' || w <= 0) return; const A = u.arms[0], B = u.arms[1], a = B.el.position.length(), b = u.H * 0.16, at = (g) => _p.set(g, 0, 0).applyQuaternion(held.hand.quaternion).add(held.hand.position).applyQuaternion(A.el.quaternion).add(A.el.position).applyQuaternion(A.sh.quaternion).add(A.sh.position);
  let g = -0.3, bd = 9; for (const x of [0.5, 0.38, 0.26, 0.16, -0.2, -0.32, -0.45]) { const d = at(x).distanceTo(B.sh.position), c = Math.max(0, d - (a + b) * 0.97) * 10 + Math.abs(x - 0.4) * 0.3; if (c < bd) { bd = c; g = x; } }
  held.g2 = held.g2 == null ? g : held.g2 + (g - held.g2) * Math.min(1, dt * 14); reach(B, at(held.g2), a, b, _want, w);
}
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/* after the body's own animation: the arm that holds the weapon. st.swing runs 0 → 1 over the wind-up and the blow; st.follow counts down after it lands. */
export function pose(model, st) {
  const u = model.userData, held = u && u.held; if (!held || st.dead || st.roll > 0 || st.art) return; const g = st.guard || 0;
  if (held.shield) { const A = u.arms[1], k = g > 0.02 ? g : 0; A.sh.rotation.x = lerp(A.sh.rotation.x * 0.4 - 0.3, -0.95, k); A.sh.rotation.z = lerp(0.14, -0.3, k); A.el.rotation.x = lerp(-0.8, -1.25, k); faceShield(u, held, Math.max(0.12, k)); }
  if (!held.hand) return; if (held.string) held.string(0, false);
  if (g > 0.02 && !held.work) { const A = u.arms[0], s = held.shield; A.sh.rotation.x = lerp(A.sh.rotation.x, s ? -0.45 : -1.25, g); A.sh.rotation.z = -0.1; A.el.rotation.x = lerp(A.el.rotation.x, s ? -1.5 : -0.9, g); point(u, held, s ? 12 : 52, s ? 8 : 62, 0, 1); if (held.two && !s) bothHands(u, held, g); return; } // the weapon across the body, or level beside the shield
  const R = u.arms[0], L = u.arms[1], hand = held.hand;
  let p = st.swing;
  if (held.work) { const c = (u.t % 2.4) / 1.2; p = c < 1 ? c : null; }
  let sh, hx, el = -0.35;
  if (p != null) {
    if (held.thrust) { el = -0.05; sh = p < 0.45 ? lerp(-0.2, 0.55, ease(p / 0.45)) : lerp(0.55, -1.45, ease((p - 0.45) / 0.55)); hx = lerp(REST[0], -(sh + el) + 0.05, ease(p / 0.25)); } // the point stays level as the arm drives it
    else if (p < 0.62) { sh = lerp(-0.3, -3.0, ease(p / 0.62)); hx = lerp(REST[0], -0.1, p / 0.62); }
    else { sh = lerp(-3.0, -0.55, ease((p - 0.62) / 0.38)); hx = lerp(-0.1, 1.05, (p - 0.62) / 0.38); el = -0.1; }
  } else if (st.follow > 0) { const f = st.follow / 0.35; sh = held.thrust ? -1.45 * f - 0.2 * (1 - f) : -0.55 * f - 0.3 * (1 - f); hx = held.thrust ? lerp(REST[0], -(sh - 0.05) + 0.05, f) : lerp(REST[0], 1.05, f); el = held.thrust ? -0.05 : -0.1; }
  else { sh = R.sh.rotation.x * 0.35 - 0.25; hx = REST[0]; el = -0.55; }
  R.sh.rotation.x = sh; R.el.rotation.x = el; hand.rotation.set(hx, REST[1], REST[2]); if (held.rec.form === 'bow') point(u, held, 78, 10, 0, 1);
  const casting = p == null && !(st.follow > 0) && (st.cast > 0 || st.charge);
  if (held.shield) R.sh.rotation.z = -0.12;
  else if (held.two && !casting && held.rec.form !== 'bow') { L.sh.rotation.x = sh; L.el.rotation.x = el; L.sh.rotation.z = 0.45; R.sh.rotation.z = -0.3; }
  else { L.sh.rotation.z = 0.12; R.sh.rotation.z = -0.12; }
}

/* the smithy's yard: an anvil and a forge that glows */
export function anvil() {
  const g = new THREE.Group(), iron = matFor('iron'), dark = new THREE.MeshStandardMaterial({ color: '#2a2026', flatShading: true, roughness: 0.9 });
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.55, 8), dark, 0, 0.275, 0));
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.16, 0.24), iron, 0, 0.68, 0));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.14, 0.18), iron, 0, 0.56, 0));
  const horn = mesh(new THREE.ConeGeometry(0.08, 0.3, 8).rotateZ(Math.PI / 2), iron, 0.46, 0.7, 0); g.add(horn);
  return g;
}
export function forge() {
  const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: '#3d3a44', flatShading: true, roughness: 0.95 });
  g.add(mesh(new THREE.BoxGeometry(1.6, 0.9, 1.2), stone, 0, 0.45, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.3, 2.6, 6), stone, 0, 2.2, -0.35));
  const coals = mesh(new THREE.BoxGeometry(1.1, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: '#ff7a2b', emissive: new THREE.Color('#ff5a1a'), emissiveIntensity: 2.4 }), 0, 0.93, 0.05);
  g.add(coals); g.userData.coals = coals;
  return g;
}
