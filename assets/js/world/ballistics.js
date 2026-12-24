/* v31: how things fall and fly. One place for it, so a body, an arrow and a thrown rock all obey the same two forces:
     gravity     a = g = 9.81 m/s², down, on everything alike
     the air     a = ½ ρ Cd A v² / m, straight against the way it moves (k = ½ ρ Cd A / m, per metre)
   Positions advance by the mean of the old and new velocity, so a throw without air lands where the textbook says, at any frame rate. */
export const g = 9.81, RHO = 1.2;
/* a body: Cd·A is a quarter of the box it fills. A 70 kg human tops out near 55 m/s, a wolf's bulk near 66 */
export function bodyK(e) { return 0.5 * RHO * 0.25 * (e.H || 1.7) * 2 * (e.r || 0.42) / Math.max(1, e.mass || 70); }
/* a lump of m kilograms of something that weighs rho kg/m³, near enough a ball */
export function lumpK(m, rho = 2600) { m = Math.max(1e-6, m); const r = Math.cbrt(3 * m / (4 * Math.PI * rho)); return 0.5 * RHO * 0.47 * Math.PI * r * r / m; }
/* an arrow is all point and fletching; a thrown spear flies point first; the rest tumble, and the air has more to hold */
export function armK(form, m, L) { return 0.5 * RHO * (form === 'arrow' ? 7.7e-5 : form === 'spear' ? 1.2e-3 : 0.75 * 0.06 * Math.max(0.2, L || 0.8)) / Math.max(0.02, m); }
/* the air's part of a step, solved exactly for v' = -k v² along the motion: never overshoots, however fast */
export function air(v, k, dt) { const s = Math.hypot(v.x, v.y, v.z); if (s > 1e-4) { const f = 1 / (1 + k * s * dt); v.x *= f; v.y *= f; v.z *= f; } return s; }
export function step(p, v, k, dt) { const x = v.x, y = v.y, z = v.z; v.y -= g * dt; air(v, k, dt); p.x += (x + v.x) / 2 * dt; p.y += (y + v.y) / 2 * dt; p.z += (z + v.z) / 2 * dt; }
/* which way to send it at v m/s so it comes down on the mark: the textbook angle first, then corrected by flying it. Returns the velocity and the time it takes */
export function solve(from, to, speed, k) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1e-3, h = to.y - from.y, yaw = Math.atan2(dx, dz); let aimY = h, th = 0, T = d / speed;
  for (let i = 0; i < 5; i++) {
    const v2 = speed * speed, q = v2 * v2 - g * (g * d * d + 2 * aimY * v2); th = q < 0 ? Math.PI / 4 : Math.atan2(v2 - Math.sqrt(q), g * d);
    let x = 0, y = 0, vx = Math.cos(th) * speed, vy = Math.sin(th) * speed, t = 0; const dt = Math.min(0.02, d / speed / 40 + 1e-4);
    while (x < d && t < 8) { const s = Math.hypot(vx, vy), f = 1 / (1 + k * s * dt), nx = vx * f, ny = (vy - g * dt) * f; x += (vx + nx) / 2 * dt; y += (vy + ny) / 2 * dt; vx = nx; vy = ny; t += dt; if (vx < 0.3) break; }
    T = t; const err = h - y; if (Math.abs(err) < 0.01 || q < 0) break; aimY += err;
  }
  return { x: Math.sin(yaw) * Math.cos(th) * speed, y: Math.sin(th) * speed, z: Math.cos(yaw) * Math.cos(th) * speed, T };
}
