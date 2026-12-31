/* What it looks like when a soul gathers a cast (v11): nothing painted on top of the world, the world itself answers.
   Stones leave the ground and turn round you, lines of force bend up from the soil into your hand, the air over your palm thickens until it bends the light. */
import * as THREE from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function createWeave({ scene, ground, HQ }) {
  const N = HQ ? 34 : 16, D = new THREE.Object3D();
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.075, 0), new THREE.MeshStandardMaterial({ color: '#7a7078', roughness: 1, flatShading: true }), N); rocks.frustumCulled = false; rocks.visible = false; rocks.castShadow = HQ; scene.add(rocks);
  const R = Array.from({ length: N }, (_, i) => ({ a: i * 2.4, r: 0.7 + (i % 7) * 0.2, h: 0.3 + ((i * 37) % 11) / 8, s: 0.45 + ((i * 53) % 10) / 9, y: 0, vy: 0, d: ((i * 29) % 10) / 14 }));
  const lens = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color('#d6dde8') } },
    vertexShader: 'varying vec3 vN, vV; varying vec3 vP; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uT, uK; uniform vec3 uC; varying vec3 vN, vV, vP; void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.2); float w = 0.5 + 0.5 * sin(vP.y * 26.0 + uT * 9.0 + sin(vP.x * 17.0 + uT * 5.0) * 2.0); vec3 c = mix(uC, vec3(1.0), f * 0.5); gl_FragColor = vec4(c, clamp(uK * (f * 0.85 + 0.16 * w * (1.0 - f)), 0.0, 0.9)); }' });
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), lens); orb.visible = false; scene.add(orb);
  const wave = new THREE.Mesh(orb.geometry, lens.clone()); wave.visible = false; scene.add(wave);
  const LN = 7, LP = 14, lineM = new THREE.LineBasicMaterial({ color: '#d6dde8', transparent: true, opacity: 0, depthWrite: false }), lines = Array.from({ length: LN }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LP * 3), 3)); const l = new THREE.Line(g, lineM); l.frustumCulled = false; l.visible = false; scene.add(l); return l; });
  let k = 0, mode = 0, waveT = -1, waveE = 1, size = 1, near = false;
  return {
    /* quiet: the soul is working somewhere else, so nothing here is lifted or bent (v41) */
    quiet: false,
    get k() { return k; },
    /* pos: feet; hand: the palm; f: 0..1 how far gathered; E: joules; col: the kind of energy; ready: the clean moment is now */
    update(dt, t, on, pos, hand, f, E, col, ready) {
      size = clamp(Math.cbrt(Math.max(1, E)) / 24, 0.4, 2.4);
      k += ((on ? f : 0) - k) * Math.min(1, dt * (on ? 10 : 7)); if (!on && k < 0.004) k = 0;
      if (on && !mode) R.forEach((r) => { r.y = 0; r.vy = 0; }); mode = on ? 1 : 0;
      let live = on || R.some((r) => r.y > 0.01); rocks.visible = live;
      if (live) {
        R.forEach((r, i) => {
          const up = on && !this.quiet && f > r.d; if (up) { r.y += (r.h * (0.4 + f) * size - r.y) * Math.min(1, dt * 3.2); r.vy = 0; r.a += dt * (0.7 + f * 3.4); } else { r.vy -= 9.81 * dt; r.y = Math.max(0, r.y + r.vy * dt); }
          const q = r.r * (1.25 - 0.45 * k) * (0.7 + size * 0.4), x = pos.x + Math.cos(r.a) * q, z = pos.z + Math.sin(r.a) * q;
          D.position.set(x, ground(x, z) + r.y, z); D.rotation.set(r.a * 2 + i, r.a * 1.3, i); D.scale.setScalar(r.y > 0.01 || up ? r.s * (0.7 + size * 0.5) : 0.0001); D.updateMatrix(); rocks.setMatrixAt(i, D.matrix);
        }); rocks.instanceMatrix.needsUpdate = true;
      }
      orb.visible = k > 0.02 && !this.quiet; if (orb.visible) { orb.position.copy(hand); const s = (0.06 + 0.17 * k * size) * (ready ? 1.25 + 0.12 * Math.sin(t * 40) : 1); orb.scale.setScalar(s); lens.uniforms.uT.value = t; lens.uniforms.uK.value = k * (ready ? 1 : 0.75); lens.uniforms.uC.value.set(ready ? '#fff6dc' : col); }
      lineM.opacity = 0.42 * k; lineM.color.set(ready ? '#fff6dc' : col);
      lines.forEach((l, i) => { l.visible = k > 0.03 && !this.quiet; if (!l.visible) return; const a = i / LN * 6.283 + t * 0.6, rr = (1.5 + (i % 3) * 0.35) * (0.7 + size * 0.4), gx = pos.x + Math.cos(a) * rr, gz = pos.z + Math.sin(a) * rr, gy = ground(gx, gz), A = l.geometry.attributes.position;
        for (let j = 0; j < LP; j++) { const u = j / (LP - 1) * Math.min(1, k * 1.15), b = u * u, tw = Math.sin(u * 5 + t * 6 + i) * 0.08 * (1 - u); A.setXYZ(j, gx + (hand.x - gx) * b + tw, gy + (hand.y - gy) * (1 - (1 - u) * (1 - u)), gz + (hand.z - gz) * b + tw); } A.needsUpdate = true; });
      if (waveT >= 0) { waveT += dt; const u = waveT / 0.45; if (u >= 1) { waveT = -1; wave.visible = false; } else { wave.visible = true; wave.scale.setScalar(0.3 + (1 - Math.pow(1 - u, 3)) * 3.2 * waveE); wave.material.uniforms.uT.value = t; wave.material.uniforms.uK.value = 0.55 * (1 - u) * (1 - u); } }
    },
    release(hand, E, col, q) { waveT = this.quiet ? -1 : 0; waveE = clamp(Math.cbrt(Math.max(1, E)) / 24, 0.4, 2.4) * (q > 1 ? 1.35 : 0.8); wave.position.copy(hand); wave.material.uniforms.uC.value.set(q > 1 ? '#fff6dc' : col); R.forEach((r) => { r.vy = q > 1 ? -4 : 0.6; }); }
  };
}
