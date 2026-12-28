/* A mana storm (v36). Something in the sun throws itself at the walls, and what gets out is a wave: mana so dense, and so far from settled, that it goes through ground, walls and people alike. It comes along the land, not down on it.
   There is nothing to dodge. It goes through every soul in its way, and the finer and larger a soul is, the worse it is for it (SYS.delicate). Where it cannot hold together it turns into ordinary heat and pressure, and bursts. */
import * as THREE from 'three';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), S = Math.sin, C = Math.cos;
export const DEEP = 26, FAST = 30, DOSE = 0.17; // metres from its front to its back; metres a second; the share of a body's health a plain soul loses to it
export function createStorm({ scene, HQ, ground, player, MF, sound, emit, sky, shakeIt, knock, bodies, harm }) {
  const N = HQ ? 7 : 3, W = 340, H = 62, root = new THREE.Group(); root.visible = false; scene.add(root);
  const sheets = Array.from({ length: N }, (_, i) => {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uF: { value: i === 0 ? 1 : 0 }, uS: { value: i * 7.3 } },
      vertexShader: 'varying vec2 vP; varying float vD; uniform float uT, uS; void main(){ vP = position.xy; vec3 p = position; p.z += sin(p.x * .06 + uT * 1.7 + uS) * 2.6 + sin(p.y * .16 - uT * 2.3 + uS) * 1.5; vec4 w = modelViewMatrix * vec4(p, 1.); vD = -w.z; gl_Position = projectionMatrix * w; }',
      fragmentShader: `varying vec2 vP; varying float vD; uniform float uT, uK, uF, uS;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        float fb(vec2 p){ return ${HQ ? 'n(p) * .55 + n(p * 2.1 + 3.) * .3 + n(p * 4.3 + 9.) * .15' : 'n(p) * .62 + n(p * 2.4 + 3.) * .38'}; }
        void main(){ vec2 q = vec2(vP.x * .075, vP.y * .05) + uS; float w = fb(q + vec2(uT * .5, -uT * .9)), a = fb(q * 1.6 + w * 2.6 + vec2(-uT * 1.1, uT * .4)); float vein = pow(1. - abs(a * 2. - 1.), 9.); float up = clamp(vP.y / 62., 0., 1.), top = 1. - smoothstep(.35 + w * .5, .62 + w * .42, up), side = 1. - smoothstep(110., 168., abs(vP.x));
          float foot = exp(-up * 9.) * (.5 + .5 * w); vec3 c = mix(vec3(.13, .04, .40), vec3(.50, .26, .92), a * a * 1.5) + vec3(.55, .48, .62) * vein + vec3(.22, .14, .34) * foot; float k = (.30 + .55 * a * a + vein * .55 + foot * .4) * (${HQ ? '.62' : '.86'} + uF * .5);
          gl_FragColor = vec4(c, clamp(k * top * side * uK * smoothstep(.4, 5., vD), 0., .93)); }` });
    const g = new THREE.PlaneGeometry(W, H, 46, 14); g.translate(0, H / 2 - 3, 0); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 6 - i * 0.1; root.add(q); return q; });
  const lamp = new THREE.PointLight('#b58cff', 0, 60, 1.2); scene.add(lamp);
  let w = null, want = 0, wait = 0, T = 0, opt = {}, bursts = 0; const D = new THREE.Vector3(), P = new THREE.Vector3();
  /* some of it goes off: what was mana is heat and pressure, there and then */
  function burst(x, y, z, E = 9000, R = 2.4) {
    P.set(x, y, z); const flat = y - ground(x, z) < 1.4; if (flat) MF.quake(x, z, E, R); MF.dust(x, y, z, HQ ? 22 : 10, R * 0.6, 4.5, new THREE.Color('#b99aff'), null, 0.7); sound({ k: 'thunder', pos: P.clone() }); lamp.position.copy(P); lamp.intensity = 90;
    bodies().forEach((e) => { const d = Math.hypot(e.pos.x - x, (e.pos.y + 0.9) - y, e.pos.z - z); if (d > R + 0.5 || e.dead) return; const k = 1 - d / (R + 0.5); harm(e, 0.05 * k, 'it bursts', opt.floor); knock(e, D.set(e.pos.x - x, 0, e.pos.z - z).normalize().clone(), 3 + 5 * k, 1.5 * k); });
  }
  /* one wave, from where it is seen to where it is gone. It is as wide as the land, so it is always coming at you */
  function wave(o = {}) {
    const a = o.dir != null ? o.dir : Math.atan2(-0.62, 0.76); // away from the sun
    w = { dx: S(a), dz: C(a), a, s: -(o.from || 150), x: player.pos.x, z: player.pos.z, met: new Set(), done: 0 }; root.visible = true; if (o.floor != null) opt.floor = o.floor; root.rotation.y = a; emit('storm', { k: 'coming', first: !wave.n }); wave.n = 1; sound({ k: 'thunder', pos: new THREE.Vector3(w.x + w.dx * -60, player.pos.y + 10, w.z + w.dz * -60) });
  }
  function tick(dt) {
    if (want === 2 && !w && !player.dead && (wait -= dt) <= 0) { wave(opt); wait = opt.every || 9; } lamp.intensity *= Math.exp(-dt * 7); if (!w) return; T += dt; w.s += FAST * dt; const L = (e) => (e.pos.x - w.x) * w.dx + (e.pos.z - w.z) * w.dz, me = w.s - L(player); // how far its front is past you
    const px = player.pos.x - w.x, pz = player.pos.z - w.z, off = px * C(w.a) - pz * S(w.a), fade = clamp((w.s + 150) / 40, 0, 1) * clamp((190 - w.s) / 50, 0, 1); root.position.set(w.x + w.dx * w.s + C(w.a) * off, 0, w.z + w.dz * w.s - S(w.a) * off); root.position.y = Math.min(ground(root.position.x, root.position.z), player.pos.y) - 2;
    sheets.forEach((q, i) => { q.position.z = -i * DEEP / (N - 1); const u = q.material.uniforms; u.uT.value = T; u.uK.value = fade * (i === 0 ? 0.95 : 0.6 - 0.25 * i / N); });
    const near = clamp(1 - Math.abs(me - DEEP / 2) / 60, 0, 1), inside = me > 0 && me < DEEP; sky.storm = Math.max(sky.storm || 0, 0.25 + 0.75 * near); if (near > 0.35) shakeIt(inside ? 0.22 : 0.08 * near);
    bodies().forEach((e) => { if (e.dead) return; const d = w.s - L(e); if (d < 0 || d > DEEP + FAST * dt * 1.5) return; if (!w.met.has(e)) { w.met.add(e); if (e === player) { MF.screenFlash(0.12); emit('storm', { k: 'through' }); } MF.stagger(e, 0.6); } e.stormT = (e.stormT || 0) + dt; if (e.stormT >= 0.2 || d > DEEP) { harm(e, DOSE * e.stormT * FAST / DEEP, 'it goes through you', opt.floor); e.stormT = 0; } });
    if (me > -45 && me < DEEP + 20 && (bursts -= dt) <= 0) { bursts = 0.16 + Math.random() * 0.3; const r = 5 + Math.random() * 22, b = (Math.random() - 0.5) * 2 * r, q = w.s - Math.random() * DEEP, x = w.x + w.dx * q + C(w.a) * (off + b), z = w.z + w.dz * q - S(w.a) * (off + b); burst(x, ground(x, z) + (Math.random() < 0.6 ? 0.3 : 2 + Math.random() * 7), z); }
    if (w.s > 190) { w = null; root.visible = false; if (want !== 2) sky.storm = want ? 1 : 0; emit('storm', { k: 'gone' }); }
  }
  return { warm(on) { root.visible = on || !!w; }, wave, burst, tick, on(v, o) { want = v; opt = Object.assign({}, o || {}); wait = opt.first != null ? opt.first : 1; }, get active() { return !!w; }, get at() { return w && w.s; } };
}
