/* The dragon's stair (v32): from the well plaza up to Azarius. Four flights of cut stone with a carved way up the middle that only a dragon has ever used:
   his own likeness lies along it, tail at the plaza, head at the top looking down at whoever is coming. Three landings, a gate and two guardians on each. */
export function dragonStair({ THREE, scene, G, M, put, statics, addCollider, HQ }) {
  const R = G.CLIMB, run = (R.z0 - R.z1 - (R.flights - 1) * R.land) / R.flights, n = 34, tr = run / n, half = 1.35, cx = R.x;
  const stone = M.mat('#ffffff', { roughness: 0.92 }), pale = M.mat('#b9b0a6', { roughness: 0.85 }), dark = M.mat(M.COLOURS.BASALT2), jade = M.mat('#1d4a41', { roughness: 0.55 }), gold = M.mat('#d0a24a', { metalness: 0.65, roughness: 0.38 }), skin = M.mat('#2a7462', { roughness: 0.45 }), lamp = M.glow('#ffd09a', 1.6);
  const D = new THREE.Object3D(), C = new THREE.Color(), add = (g, m, x, y, z, o = {}) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); if (o.ry) q.rotation.y = o.ry; q.castShadow = !o.flat; q.receiveShadow = true; scene.add(q); statics.push(q); return q; };
  const starts = []; for (let f = 0; f < R.flights; f++) starts.push(R.z0 - f * (run + R.land));

  /* the steps, in two lanes, each with a worn pale edge */
  const N = n * R.flights * 2, W = R.w - half, st = new THREE.InstancedMesh(new THREE.BoxGeometry(W, 1.1, tr + 0.04), stone, N), ed = new THREE.InstancedMesh(new THREE.BoxGeometry(W, 0.055, 0.075), pale, N); st.receiveShadow = ed.receiveShadow = true; let k = 0;
  starts.forEach((z0, f) => { for (let i = 0; i < n; i++) { const z = z0 - (i + 0.5) * tr, y = G.climbY(z); for (const s of [-1, 1]) { D.position.set(cx + s * (half + W / 2), y - 0.55, z); D.updateMatrix(); st.setMatrixAt(k, D.matrix); st.setColorAt(k, C.set('#837b8c').offsetHSL(0, 0, (G.hash2(f * 40 + i, s + 3) - 0.5) * 0.08)); D.position.set(cx + s * (half + W / 2), y - 0.01, z + tr / 2 - 0.02); D.updateMatrix(); ed.setMatrixAt(k++, D.matrix); } } });
  for (const q of [st, ed]) { q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); scene.add(q); }

  /* one long shape following the stair, for the carved way and the walls */
  const line = [[R.z0 + 0.4, G.CITY.top]]; starts.forEach((z0, f) => { line.push([z0, G.climbY(z0)], [z0 - run, G.climbY(z0 - run)]); if (f < R.flights - 1) line.push([z0 - run - R.land, G.climbY(z0 - run)]); });
  const band = (up, dn, w, m, x) => { const s = new THREE.Shape(); line.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](-z, y + up)); line.slice().reverse().forEach(([z, y]) => s.lineTo(-z, y - dn)); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.rotateY(Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.x = x - w / 2; o.castShadow = o.receiveShadow = true; scene.add(o); statics.push(o); return o; };
  band(0.05, 1, half * 2 - 0.24, jade, cx); for (const s of [-1, 1]) band(0.1, 1, 0.14, gold, cx + s * (half - 0.06));

  /* the dragon in the stone: low relief, so that you can walk over it, though most people do not */
  const L = R.z0 - R.z1, pts = []; for (let i = 0; i <= 150; i++) { const t = i / 150, z = R.z0 - 0.6 - t * (L - 1.6); pts.push(new THREE.Vector3(cx + Math.sin(t * Math.PI * 13) * 0.66 * Math.min(1, t * 8, (1 - t) * 14), G.climbY(z) + 0.05, z)); }
  const curve = new THREE.CatmullRomCurve3(pts), seg = 420, tube = new THREE.TubeGeometry(curve, seg, 0.3, 8, false), P = tube.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const t = i / seg, r = Math.min(1, 0.12 + t * 3) * (t > 0.96 ? 0.85 : 1); for (let j = 0; j <= 8; j++) { const q = i * 9 + j; v.fromBufferAttribute(P, q).sub(c); P.setXYZ(q, c.x + v.x * r, c.y + v.y * r * 0.42, c.z + v.z * r); } } tube.computeVertexNormals();
  const body = new THREE.Mesh(tube, skin); body.receiveShadow = true; scene.add(body); statics.push(body);
  const fins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 0.24, 4), gold, 190), T = new THREE.Vector3(); for (let i = 0; i < 190; i++) { const t = 0.03 + i / 190 * 0.93; curve.getPointAt(t, c); curve.getTangentAt(t, T); D.position.set(c.x, c.y + 0.13, c.z); D.rotation.set(0, Math.atan2(T.x, T.z), 0); D.rotateX(-0.9); D.scale.setScalar(Math.min(1, 0.3 + t * 2)); D.updateMatrix(); fins.setMatrixAt(i, D.matrix); } D.scale.setScalar(1); D.rotation.set(0, 0, 0); fins.instanceMatrix.needsUpdate = true; fins.computeBoundingSphere(); scene.add(fins);
  // clouds of gold wire in the hollows of its back
  const curl = new THREE.TorusGeometry(0.26, 0.035, 5, 18, 4.6), cl = new THREE.InstancedMesh(curl, gold, 48); for (let i = 0; i < 48; i++) { const t = (Math.floor(i / 2) + 0.5) / 26, z = R.z0 - 0.6 - t * (L - 1.6), s = Math.sin(t * Math.PI * 13) > 0 ? -1 : 1, a = Math.atan2(G.climbY(z - 0.4) - G.climbY(z + 0.4), 0.8); D.position.set(cx + s * (i % 2 ? 0.95 : 0.62), G.climbY(z) + 0.07, z + (i % 2 ? 0.3 : -0.2)); D.rotation.set(-Math.PI / 2 + a, 0, i * 1.7); D.scale.setScalar(i % 2 ? 0.7 : 1); D.updateMatrix(); cl.setMatrixAt(i, D.matrix); } D.scale.setScalar(1); D.rotation.set(0, 0, 0); cl.instanceMatrix.needsUpdate = true; cl.computeBoundingSphere(); scene.add(cl);
  { const h = M.dragonHead(); h.scale.setScalar(0.36); put(h, cx, R.z1 + 0.9, 0); h.position.y = G.PEAK.top + 0.35; h.rotation.x = 0.35; addCollider({ x: cx, z: R.z1 + 1.4, r: 0.8, top: G.PEAK.top + 1.1 }); }

  /* walls, posts and a rail to hold */
  const posts = [], lamps = [];
  for (const s of [-1, 1]) {
    const x = cx + s * (R.w + 0.75); band(0.34, 7, 1.1, dark, x); band(0.44, -0.33, 1.26, pale, x);
    starts.forEach((z0) => { const a = z0, b = z0 - run, rail = new THREE.BoxGeometry(0.34, 0.2, Math.hypot(run, G.climbY(b) - G.climbY(a)) + 0.3), q = add(rail, pale, x, (G.climbY(a) + G.climbY(b)) / 2 + 1.22, (a + b) / 2); q.rotation.x = Math.atan2(G.climbY(b) - G.climbY(a), run);
      const m = 7; for (let i = 0; i <= m; i++) { const z = a - run * i / m; posts.push([x, G.climbY(z), z]); if (i % 3 === 1) lamps.push([x, G.climbY(z), z]); }
      for (let i = 0; i < 6; i++) { const z = a - run * (i + 0.5) / 6; addCollider({ x, z, w: 1.1, d: run / 6 + 0.1, rot: 0, top: G.climbY(z - run / 12) + 1.2 }); } });
  }
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 1.25, 0.42), dark, posts.length), pb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 9, 7), pale, posts.length); posts.forEach(([x, y, z], i) => { D.position.set(x, y + 0.72, z); D.updateMatrix(); pm.setMatrixAt(i, D.matrix); D.position.y = y + 1.52; D.updateMatrix(); pb.setMatrixAt(i, D.matrix); }); for (const q of [pm, pb]) { q.castShadow = q.receiveShadow = true; q.instanceMatrix.needsUpdate = true; q.computeBoundingSphere(); scene.add(q); }
  const lb = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.13, 0.36, 6), lamp, lamps.length); lamps.forEach(([x, y, z], i) => { D.position.set(x, y + 1.96, z); D.updateMatrix(); lb.setMatrixAt(i, D.matrix); }); lb.instanceMatrix.needsUpdate = true; lb.computeBoundingSphere(); scene.add(lb);

  /* a guardian: coiled on its block, head up, watching the way down */
  function guardian(sc) {
    const g = new THREE.Group(), m = (geo, mt, x, y, z) => { const q = new THREE.Mesh(geo, mt); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    m(new THREE.BoxGeometry(2.3, 1.1, 2.3), dark, 0, 0.55, 0); m(new THREE.BoxGeometry(2.55, 0.18, 2.55), pale, 0, 1.16, 0); m(new THREE.BoxGeometry(2.55, 0.16, 2.55), pale, 0, 0.08, 0);
    const co = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 4.6, r = 0.92 - t * 0.5; co.push(new THREE.Vector3(Math.cos(a) * r, 1.42 + t * 0.85, Math.sin(a) * r)); } co.push(new THREE.Vector3(0.05, 2.75, -0.15), new THREE.Vector3(0, 3.2, -0.05), new THREE.Vector3(0, 3.45, 0.3));
    m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(co), 90, 0.23, 8, false), skin, 0, 0, 0); const h = M.dragonHead(); h.scale.setScalar(0.3); h.position.set(0, 3.5, 0.35); h.rotation.x = 0.28; g.add(h);
    m(new THREE.SphereGeometry(0.2, 10, 8), M.glow('#ffd98a', 2.4), 0, 1.42, 0.98); g.scale.setScalar(sc); return g;
  }

  /* the landings: broad enough to stop on and look back from */
  for (let f = 0; f < R.flights - 1; f++) {
    const z1 = starts[f] - run, zm = z1 - R.land / 2, y = G.climbY(zm), wd = R.wide;
    add(new THREE.BoxGeometry(wd * 2, 1.6, R.land), M.mat('#837b8c', { roughness: 0.92 }), cx, y - 0.8, zm); add(new THREE.BoxGeometry(wd * 2 + 0.6, 9, R.land + 0.5), dark, cx, y - 6.1, zm); add(new THREE.BoxGeometry(wd * 2 + 0.9, 0.3, R.land + 0.8), pale, cx, y - 1.5, zm);
    for (const s of [-1, 1]) {
      const x0 = cx + s * R.wall, x1 = cx + s * wd, xm = (x0 + x1) / 2, len = wd - R.wall;
      for (const [x, z, w, d] of [[xm, z1 - 0.28, len, 0.45], [x1 - s * 0.24, zm, 0.45, R.land], [xm, z1 - R.land + 0.28, len, 0.45]]) { add(new THREE.BoxGeometry(w, 0.8, d), dark, x, y + 0.4, z); add(new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.16), pale, x, y + 0.86, z); addCollider({ x, z, w, d: d + 0.2, rot: 0, top: y + 0.95 }); }
      put(guardian(0.78 + f * 0.1), cx + s * (wd - 1.7), zm, s * -0.35); addCollider({ x: cx + s * (wd - 1.7), z: zm, r: 1.05 });
      const b = M.brazier(); b.scale.setScalar(0.8); put(b, cx + s * (R.wall + 0.7), z1 - 0.95);
    }
    put(M.torii(R.w * 2 + 1.6, 6.6 + f * 1.1), cx, z1 - R.land + 0.4, 0); for (const s of [-1, 1]) addCollider({ x: cx + s * (R.w + 0.8), z: z1 - R.land + 0.4, r: 0.6 });
    if (HQ !== false) for (const s of [-1, 1]) { const t = M.blossom(); t.scale.setScalar(0.62 + 0.1 * ((f + (s > 0 ? 1 : 0)) % 2)); put(t, cx + s * (wd + 3.6), zm - 1.5, f * 2 + s, -0.6); }
  }
  { const zt = (R.z1 + R.z2) / 2, dt = R.z1 - R.z2, y = G.PEAK.top, wd = R.wide; // the court before the door
    add(new THREE.BoxGeometry(wd * 2, 1.6, dt), M.mat('#837b8c', { roughness: 0.92 }), cx, y - 0.8, zt); add(new THREE.BoxGeometry(wd * 2 + 0.6, 7, dt + 0.4), dark, cx, y - 5.1, zt); for (const x of [-7.6, -3.8, 3.8, 7.6]) add(new THREE.BoxGeometry(0.12, 0.03, dt - 0.6), pale, cx + x, y + 0.01, zt, { flat: 1 });
    for (const s of [-1, 1]) for (const [x, z, w, d] of [[cx + s * (R.wall + wd) / 2, R.z1 - 0.28, wd - R.wall, 0.45], [cx + s * (wd - 0.24), zt, 0.45, dt]]) { add(new THREE.BoxGeometry(w, 0.8, d), dark, x, y + 0.4, z); add(new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.16), pale, x, y + 0.86, z); addCollider({ x, z, w, d: d + 0.2, rot: 0, top: y + 0.95 }); } }
  add(new THREE.BoxGeometry(R.wall * 2, 0.5, 2.2), M.mat('#837b8c', { roughness: 0.92 }), cx, G.CITY.top - 0.25, R.z0 + 1);
  /* the foot of it, and the door at the top */
  put(M.torii(R.w * 2 + 5.4, 11), cx, R.z0 + 1.6, 0); for (const s of [-1, 1]) { put(guardian(1.25), cx + s * (R.w + 4.4), R.z0 + 1.4, s * -0.3); addCollider({ x: cx + s * (R.w + 4.4), z: R.z0 + 1.4, r: 1.6 }); addCollider({ x: cx + s * (R.w + 2.7), z: R.z0 + 1.6, r: 0.7 }); const b = M.brazier(); put(b, cx + s * (R.w + 1.6), R.z0 + 3.4); addCollider({ x: cx + s * (R.w + 1.6), z: R.z0 + 3.4, r: 0.8 }); }
  for (const s of [-1, 1]) { const b = M.brazier(); put(b, cx + s * 8.8, R.z1 - 2.2); addCollider({ x: cx + s * 8.8, z: R.z1 - 2.2, r: 0.8 }); }
}
