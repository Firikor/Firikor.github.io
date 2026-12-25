/* Moves of your own design (v6) on a humanoid rig (models.js): put a pose of joint angles onto the puppet, and play a move.
   The joints and their meaning are elysium-moves.js's; this file only turns degrees into the rig's rotations. */
const D2R = Math.PI / 180;
const ENG = () => (typeof window !== 'undefined' ? window : globalThis).ELY_MOVES;

/* j: { sx, sy, rs, ra, re, ls, la, le, rh, rk, lh, lk } in degrees; hipY: the pelvis height that keeps the feet on the ground (metres) */
export function apply(u, j, hipY) {
  if (!u || !u.arms || !j) return;
  u.chest.rotation.set(j.sx * D2R, j.sy * D2R, 0);
  const A = [['r', -1], ['l', 1]];
  A.forEach(([s, side], i) => {
    const a = u.arms[i]; a.sh.rotation.set(-j[s + 's'] * D2R, 0, side * (0.12 + j[s + 'a'] * D2R)); a.el.rotation.set(-j[s + 'e'] * D2R, 0, 0);
    const l = u.legs[i]; l.thigh.rotation.set(-j[s + 'h'] * D2R, 0, 0); l.knee.rotation.set(j[s + 'k'] * D2R, 0, 0);
  });
  if (hipY != null) u.hips.position.y = hipY * (u.legL ? u.legL / (u.H * 0.47) : 1);
  u.hips.rotation.set(0, 0, 0);
  if (u.castLight) u.castLight.visible = false;
}
/* the pelvis height for a pose, from the engine's kinematics */
export function hipYOf(j, species) { const E = ENG(); return E ? E.fk(j, E.bodyOf({ species })).hipY : null; }

/* a player for one move descriptor (from ELY_MOVES.skill): returns st.pose for models.js animate, which calls it every frame
   after its own animation; it returns false once the move (and any stagger after it) is over */
export function driver(desc, clock, species) {
  const E = ENG(), t0 = clock(), B = E.bodyOf({ species }), cache = new Map();
  const total = desc.phases.reduce((a, p) => a + p.T, 0);
  return function (u) {
    const ms = clock() - t0;
    if (ms > total) return false;
    const P = E.poseAt(desc, ms), key = Math.round(ms / 8);
    let y = cache.get(key); if (y == null) { y = E.fk(P.j, B).hipY; cache.set(key, y); }
    apply(u, P.j, y);
    return true;
  };
}
