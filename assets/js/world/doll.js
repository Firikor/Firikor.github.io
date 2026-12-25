/* Elysium: seeing yourself (v33). doll(): one body on a small turning stage, drawn only while somebody is looking at it. thumb(): the same body as a small still picture, for every choice in the mirror. */
import * as THREE from 'three';
import * as M from './models.js';
import * as I3 from './items3d.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/* where to stand to see a part: [height, how much of the body fits, which side] */
export const VIEWS = { body: [0.52, 1.25, 0.42], face: [0.892, 0.205, 0.36], hair: [0.9, 0.25, 0.6], torso: [0.63, 0.5, 0.42], legs: [0.27, 0.62, 0.42], feet: [0.075, 0.24, 0.75], hands: [0.48, 0.34, 0.95], back: [0.56, 0.86, 2.75], front: [0.52, 1.25, 0.02] };
function stage(canvas, keep) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!keep }); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setClearColor(0x000000, 0);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 0.05, 60); sc.add(new THREE.HemisphereLight('#e4e2ff', '#4a3a34', 1.7)); const k = new THREE.DirectionalLight('#fff0dc', 2.7); k.position.set(2, 3, 4); sc.add(k); const rim = new THREE.DirectionalLight('#9fdcff', 1.5); rim.position.set(-2.5, 2, -3); sc.add(rim); return { r, sc, cam };
}
function aim(cam, x, z, H, v, yaw, pitch, zoom, aspect) { const span = v[1] * H * zoom, d = span / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, aspect * 1.75), y = v[0] * H; cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(x, y, z); }
const drop = (m) => m.traverse((q) => { if (q.isMesh && q.userData.body) q.geometry.dispose(); });

let T = null, queue = [], busy = false;
/* thumb(look, species, view, canvas): drawn when there is a moment, a few in each frame */
export function thumb(look, species, view, canvas) { queue = queue.filter((q) => q.canvas !== canvas && q.canvas.isConnected); queue.push({ look: Object.assign({}, look), species, view, canvas }); if (!busy) { busy = true; requestAnimationFrame(run); } }
function run() {
  const t0 = performance.now(); try { if (!T) T = stage(document.createElement('canvas'), true); } catch (e) { queue = []; busy = false; return; }
  while (queue.length && performance.now() - t0 < 9) { const q = queue.shift(); if (!q.canvas.isConnected) continue; const w = q.canvas.width, h = q.canvas.height, sp = q.species || 'Human', m = M.humanoid(q.look, sp), base = M.humanH(sp), v = VIEWS[q.view] || VIEWS.body; M.animate(m, 1 / 60, { speed: 0 }); T.sc.add(m); T.r.setSize(w, h, false); T.cam.aspect = w / h; T.cam.updateProjectionMatrix(); aim(T.cam, 0, 0, q.view === 'face' || q.view === 'hair' ? m.userData.H : base, v, v[2], 0.04, 1, w / h); T.r.render(T.sc, T.cam); T.sc.remove(m); drop(m); const c = q.canvas.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(T.r.domElement, 0, 0); }
  if (queue.length) requestAnimationFrame(run); else busy = false;
}

export function doll(canvas, look, species, o = {}) {
  const s = stage(canvas), sp = species || 'Human', H = M.humanH(sp), m = M.humanoid(look, sp, { god: o.god }), floor = new THREE.Group(); s.sc.add(m, floor);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.36, H * 0.39, 0.05, 40).translate(0, -0.026, 0), new THREE.MeshStandardMaterial({ color: '#3a3350', roughness: 0.9 })), ring = new THREE.Mesh(new THREE.TorusGeometry(H * 0.365, 0.008, 6, 60).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9b65c', roughness: 0.5 })); floor.add(disc, ring);
  const marks = new THREE.Group(); for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, H * 0.07), ring.material); b.position.set(0, 0.001, H * 0.31); const g = new THREE.Group(); g.rotation.y = i / 12 * Math.PI * 2; g.add(b); marks.add(g); } floor.add(marks);
  let v = VIEWS.body.slice(), want = VIEWS.body, yaw = 0.42, yawT = 0.42, pitch = 0.05, zoom = 1, walk = 0, last = 0, raf = 0, dead = false, spun = 0, W = 0, Hh = 0, seen = false; const pts = new Map(); let pinch = 0;
  if (o.main || o.off) I3.attach(m, o.main || null, o.off || null);
  const down = (e) => { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; spun = 1; }, up = (e) => { pts.delete(e.pointerId); pinch = 0; }, wheel = (e) => { e.preventDefault(); zoom = clamp(zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.35, 1.5); };
  const move = (e) => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom = clamp(zoom * pinch / d, 0.35, 1.5); pinch = d; return; } yaw -= dx * 0.011; yawT = yaw; pitch = clamp(pitch + dy * 0.006, -0.2, 1.1); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false }); canvas.style.touchAction = 'none';
  function frame(now) {
    if (dead) return; if (!canvas.isConnected) { if (seen) return dispose(); raf = requestAnimationFrame(frame); return; } seen = true; raf = requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; if (w !== W || h !== Hh) { W = w; Hh = h; s.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); s.r.setSize(w, h, false); s.cam.aspect = w / h; s.cam.updateProjectionMatrix(); }
    const near = want === VIEWS.face || want === VIEWS.hair, k = near ? m.userData.H / H : 1; for (let i = 0; i < 2; i++) v[i] += (want[i] * k * (i && near ? 1.5 : 1) - v[i]) * (1 - Math.exp(-7 * dt)); yaw += (yawT - yaw) * (1 - Math.exp(-6 * dt)); M.animate(m, dt, { speed: walk }); if (walk) { m.position.z += walk * dt; floor.position.z = m.position.z; marks.position.z = 0; marks.rotation.y = 0; }
    aim(s.cam, 0, m.position.z, H, v, yaw, pitch, zoom, w / h); s.r.render(s.sc, s.cam);
  }
  function dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); drop(m); s.r.dispose(); s.r.forceContextLoss && s.r.forceContextLoss(); }
  raf = requestAnimationFrame(frame);
  return { set(look2) { M.redress(m, look2, sp, { god: o.god }); if (o.main || o.off) I3.attach(m, o.main || null, o.off || null); }, look(k) { want = VIEWS[k] || VIEWS.body; yawT = want[2]; zoom = 1; pitch = 0.05; }, walk(on) { walk = on == null ? (walk ? 0 : 1.7) : on ? 1.7 : 0; return !!walk; }, hold(a, b) { o.main = a; o.off = b; I3.attach(m, a || null, b || null); }, dispose, model: m };
}
