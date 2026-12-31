/* How a body casts (v19). elysium-weave.js decides which movement belongs to a weave; this moves the puppet: it gathers, lets go, follows through, and
   the parts of one weave run into each other. Angles in degrees, on the same joints as elysium-moves.js:
     sx sy spine (forward, round) · rs ra re, ls la le shoulder (forward and up), out, elbow · rh rk, lh lk hip, knee · y a hop in metres · t the whole body turned
   g: gathering · r: letting go · f: after. live(time, how far gathered) keeps a gathering body from standing like a statue. */
const D = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), S = Math.sin, C = Math.cos;
const J = ['sx', 'sy', 'rs', 'ra', 're', 'ls', 'la', 'le', 'rh', 'rk', 'lh', 'lk', 'y', 't'], REST = { sx: 0, sy: 0, rs: 8, ra: 6, re: 14, ls: 8, la: 6, le: 14, rh: 0, rk: 4, lh: 0, lk: 4, y: 0, t: 0 };
const P = (o) => Object.assign({}, REST, o);
export const MOVES = {
  // v42: the soul does the work, so nothing is thrown. The body goes still, a hand goes to the head it comes out of, and the other shows where
  reach: { g: P({ sx: 4, sy: -14, rs: 84, ra: 6, re: 16, ls: 112, la: 26, le: 128, rh: -6, rk: 10, lh: 14, lk: 14 }), r: P({ sx: 10, sy: 12, rs: 90, ra: 0, re: 2, ls: 112, la: 26, le: 124, rh: -10, rk: 8, lh: 20, lk: 20 }), f: 2, live: (T, k) => ({ rs: S(T * 2.2) * 3, re: S(T * 3.1) * 4 * k }) },
  set: { g: P({ sx: 2, rs: 104, ra: 12, re: 26, ls: 104, la: 12, le: 26, rh: 4, rk: 10, lh: 8, lk: 12 }), r: P({ sx: 22, rs: 48, ra: 12, re: 6, ls: 48, la: 12, le: 6, rh: 18, rk: 36, lh: 22, lk: 38 }), f: 2, live: (T, k) => ({ rs: S(T * 2) * 4, ls: S(T * 2 + 0.6) * 4 }) },
  spread: { g: P({ sx: -6, rs: 26, ra: 22, re: 60, ls: 26, la: 22, le: 60, rh: 2, rk: 8, lh: 4, lk: 8 }), r: P({ sx: -14, rs: 40, ra: 84, re: 8, ls: 40, la: 84, le: 8, rh: -4, rk: 6, lh: 6, lk: 6, y: 0.04 }), f: 2.2, live: (T, k) => ({ ra: S(T * 1.8) * 7 * k, la: S(T * 1.8) * 7 * k, sx: S(T * 1.8) * 2 }) },
  draw: { g: P({ sx: 8, sy: -10, rs: 86, ra: 8, re: 10, ls: 20, la: 14, le: 96, rh: -8, rk: 14, lh: 18, lk: 18 }), r: P({ sx: -8, sy: 18, rs: 44, ra: 18, re: 124, ls: 24, la: 14, le: 104, rh: 2, rk: 22, lh: 14, lk: 8 }), f: 2.4, live: (T, k) => ({ re: S(T * 7) * 3 * k, rs: S(T * 2) * 3 }) },
  throw: { g: P({ sx: -12, sy: -38, rs: 165, ra: 40, re: 95, ls: 80, la: 5, le: 15, rh: -18, rk: 25, lh: 28, lk: 14 }), r: P({ sx: 28, sy: 34, rs: 62, ra: -8, re: 6, ls: -30, la: 18, le: 40, rh: -30, rk: 18, lh: 40, lk: 42 }), live: (T, k) => ({ sy: S(T * 5) * 3 }) },
  skim: { g: P({ sx: 16, sy: -62, rs: -35, ra: 45, re: 70, ls: 55, la: 20, le: 60, rh: 10, rk: 40, lh: 24, lk: 30 }), r: P({ sx: 10, sy: 48, rs: 78, ra: 42, re: 2, ls: -20, la: 40, le: 30, rh: -16, rk: 14, lh: 32, lk: 36 }), live: (T) => ({ rs: S(T * 7) * 6 }) },
  thrust: { g: P({ sx: 4, sy: -44, rs: 20, ra: 25, re: 120, ls: 88, la: -6, le: 4, rh: -10, rk: 38, lh: 34, lk: 34 }), r: P({ sx: 22, sy: 40, rs: 92, ra: -4, re: 0, ls: 0, la: 14, le: 70, rh: -34, rk: 8, lh: 52, lk: 58 }), live: (T) => ({ rs: S(T * 11) * 2 }) },
  push: { g: P({ sx: -10, rs: 42, ra: 14, re: 128, ls: 42, la: 14, le: 128, rh: -12, rk: 30, lh: 22, lk: 30 }), r: P({ sx: 26, rs: 90, ra: 6, re: 4, ls: 90, la: 6, le: 4, rh: -34, rk: 10, lh: 46, lk: 52 }), live: (T, k) => ({ rs: S(T * 4) * 5 * k, ls: S(T * 4) * 5 * k }) },
  pull: { g: P({ sx: 24, rs: 94, ra: 10, re: 4, ls: 94, la: 10, le: 4, rh: -20, rk: 12, lh: 40, lk: 38 }), r: P({ sx: -18, sy: 14, rs: 12, ra: 26, re: 118, ls: 12, la: 26, le: 118, rh: 6, rk: 52, lh: 30, lk: 6 }), live: (T, k) => ({ rs: S(T * 22) * 2 * k, ls: C(T * 22) * 2 * k }) },
  raise: { g: P({ sx: -16, rs: 172, ra: 24, re: 12, ls: 172, la: 24, le: 12, lh: 6, lk: 6 }), r: P({ sx: 34, rs: 38, ra: 18, re: 6, ls: 38, la: 18, le: 6, rh: 26, rk: 56, lh: 26, lk: 56 }), live: (T, k) => ({ ra: S(T * 3) * 8, la: S(T * 3 + 1) * 8 }) },
  point: { g: P({ sy: -20, rs: 168, ra: 6, re: 4, ls: 10, la: 20, le: 40, rh: -6, lh: 10, lk: 8 }), r: P({ sx: 12, sy: 24, rs: 88, ra: 0, re: 0, ls: -24, la: 26, le: 10, rh: -14, rk: 6, lh: 24, lk: 20 }), live: (T) => ({ rs: S(T * 2.4) * 3 }) },
  hammer: { g: P({ sx: -24, rs: 186, ra: -4, re: 52, ls: 186, la: -4, le: 52, rh: -14, rk: 16, lh: 16, lk: 10, y: 0.05 }), r: P({ sx: 52, rs: 48, ra: -6, re: 8, ls: 48, la: -6, le: 8, rh: 30, rk: 66, lh: 40, lk: 70 }), live: (T, k) => ({ sx: S(T * 3) * 3 }) },
  stamp: { g: P({ sx: 6, sy: -8, rs: 30, ra: 62, re: 70, ls: 30, la: 62, le: 70, rh: 92, rk: 104, lk: 16 }), r: P({ sx: 24, rs: 26, ra: 48, re: 12, ls: 26, la: 48, le: 12, rh: 44, rk: 62, lh: 20, lk: 58 }), live: (T) => ({ rh: S(T * 6) * 3 }) },
  kneel: { g: P({ sx: 10, rs: 140, ra: 18, re: 60, ls: 20, la: 20, le: 50, lh: 14, lk: 26 }), r: P({ sx: 48, sy: 18, rs: 44, ra: 6, re: 2, ls: 10, la: 34, le: 60, rh: 6, rk: 112, lh: 88, lk: 94 }), f: 1.7, live: (T, k) => ({ re: S(T * 5) * 8 }) },
  lift: { g: P({ sx: 44, rs: 26, ra: 16, re: 8, ls: 26, la: 16, le: 8, rh: 38, rk: 74, lh: 38, lk: 74 }), r: P({ sx: -18, rs: 156, ra: 22, re: 20, ls: 156, la: 22, le: 20, rh: -4, rk: 2, lh: 4, lk: 2, y: 0.1 }), live: (T, k) => ({ rs: S(T * 20) * 2 * k, ls: C(T * 20) * 2 * k }) },
  slash: { g: P({ sx: 4, sy: 58, rs: 78, ra: -48, re: 60, ls: 30, la: 24, le: 60, rh: 16, rk: 22, lh: 8, lk: 28 }), r: P({ sx: 16, sy: -56, rs: 72, ra: 76, re: 4, ls: -10, la: 30, le: 40, rh: 30, rk: 34, lh: -20, lk: 16 }), live: (T) => ({ sy: S(T * 4) * 4 }) },
  spin: { g: P({ sx: 12, sy: 40, rs: 50, ra: -30, re: 70, ls: 40, la: 40, le: 60, rh: 16, rk: 44, lh: 16, lk: 44 }), r: P({ sx: 6, rs: 80, ra: 82, re: 4, ls: 20, la: 78, le: 6, rh: -8, rk: 10, lh: 26, lk: 52, t: 360, y: 0.12 }), live: (T, k) => ({ sy: S(T * 3) * 8 }) },
  clap: { g: P({ sx: -14, rs: 82, ra: 84, re: 6, ls: 82, la: 84, le: 6, rh: -8, rk: 16, lh: 14, lk: 16 }), r: P({ sx: 20, rs: 88, ra: -24, re: 22, ls: 88, la: -24, le: 22, rh: 8, rk: 26, lh: 22, lk: 28 }), live: (T, k) => ({ ra: S(T * 9) * 3 * k, la: S(T * 9) * 3 * k }) },
  breathe: { g: P({ sx: -30, rs: -34, ra: 34, re: 40, ls: -34, la: 34, le: 40, rh: -6, rk: 10, lh: 10, lk: 14 }), r: P({ sx: 38, rs: 68, ra: 8, re: 96, ls: 68, la: 8, le: 96, rh: 6, rk: 34, lh: 38, lk: 44 }), f: 2.2, live: (T, k) => ({ sx: -6 * k }) },
  bow: { g: P({ sx: -4, sy: -66, rs: 86, ra: 34, re: 132, ls: 90, la: 58, le: 2, rh: -8, rk: 14, lh: 16, lk: 12 }), r: P({ sx: 0, sy: -58, rs: 70, ra: 96, re: 40, ls: 92, la: 54, le: 0, rh: -8, rk: 10, lh: 16, lk: 10 }), live: (T, k) => ({ re: S(T * 26) * 1.4 * k }) },
  circle: { g: P({ sx: 6, rs: 70, ra: 20, re: 50, ls: 70, la: 20, le: 50, rh: 14, rk: 40, lh: 14, lk: 40 }), r: P({ sx: 16, sy: 10, rs: 92, ra: 22, re: 10, ls: 78, la: 22, le: 10, rh: -14, rk: 24, lh: 34, lk: 44 }), live: (T, k) => ({ rs: S(T * 3.4) * 46, ra: C(T * 3.4) * 30, ls: -S(T * 3.4) * 46, la: -C(T * 3.4) * 30, sy: S(T * 3.4) * 14 }) },
  serpent: { g: P({ sx: 4, rs: 100, ra: 20, re: 30, ls: 60, la: 20, le: 40, rh: 12, rk: 36, lh: 18, lk: 40 }), r: P({ sx: 24, sy: 30, rs: 96, ra: 4, re: 6, ls: -16, la: 30, le: 30, rh: -22, rk: 14, lh: 44, lk: 50 }), live: (T) => ({ rs: S(T * 4.2) * 26, re: C(T * 4.2) * 26, ls: S(T * 4.2 + 1.6) * 26, le: C(T * 4.2 + 1.6) * 26, sy: S(T * 2.1) * 16, sx: C(T * 4.2) * 5 }) },
  wings: { g: P({ sx: 14, rs: 10, ra: 104, re: 20, ls: 10, la: 104, le: 20, rh: 8, rk: 34, lh: 8, lk: 34 }), r: P({ sx: 20, rs: 96, ra: 14, re: 4, ls: 96, la: 14, le: 4, rh: -26, rk: 40, lh: 14, lk: 8, y: 0.22 }), live: (T, k) => ({ ra: S(T * 5.5) * 22, la: S(T * 5.5) * 22, y: Math.max(0, S(T * 5.5)) * 0.03 }) },
  grip: { g: P({ sx: 6, sy: 16, rs: 84, ra: 10, re: 10, ls: 16, la: 14, le: 80, rh: -8, rk: 20, lh: 22, lk: 24 }), r: P({ sx: -6, sy: -22, rs: 66, ra: 16, re: 96, ls: 6, la: 24, le: 50, rh: 4, rk: 40, lh: 18, lk: 12 }), f: 2.4, live: (T, k) => ({ rs: S(T * 24) * 2.4 * k, re: C(T * 19) * 3 * k }) },
  cross: { g: P({ sx: 22, rs: 96, ra: -34, re: 92, ls: 96, la: -34, le: 92, rh: 18, rk: 46, lh: 18, lk: 46 }), r: P({ sx: -12, rs: 60, ra: 70, re: 30, ls: 60, la: 70, le: 30, rh: 0, rk: 10, lh: 8, lk: 10 }), live: (T) => ({ sx: S(T * 3) * 2 }) },
  mend: { g: P({ sx: 16, rs: 52, ra: -18, re: 112, ls: 52, la: -18, le: 112, rh: 8, rk: 22, lh: 8, lk: 22 }), r: P({ sx: -14, rs: 40, ra: 36, re: 24, ls: 40, la: 36, le: 24, y: 0.03 }), live: (T, k) => ({ sx: S(T * 2.4) * 4 }) },
  kick: { g: P({ sx: -8, sy: -30, rs: 60, ra: 20, re: 100, ls: 70, la: 10, le: 90, rh: -30, rk: 80, lk: 18 }), r: P({ sx: -26, sy: 26, rs: -20, ra: 40, re: 40, ls: 50, la: 40, le: 50, rh: 104, rk: 4, lh: -8, lk: 16 }), live: (T) => ({ rk: S(T * 6) * 5 }) }
};
const mirror = (q) => { const o = { sx: q.sx, sy: -q.sy, y: q.y, t: -q.t }; for (const k of ['s', 'a', 'e', 'h', 'k']) { o['r' + k] = q['l' + k]; o['l' + k] = q['r' + k]; } return o; };

export function createGesture({ player, me }) {
  const WV = window.ELY_WEAVE; let cur = null;
  /* one weave's movements, part by part */
  function begin(s, gatherMs) { if (!WV || !WV.gesture || (player.st.pose && !player.st.pose._g)) return; const L = WV.gestures(s); if (!L.length) return; cur = { L, i: 0, phase: 'g', T: 0, dur: Math.max(0.15, gatherMs / 1000), w: cur ? cur.w : 0, j: cur ? cur.j : null, tier: (s.evo || []).length }; player.st.pose = pose; }
  function go(i, fast) { if (!cur) return; const n = Math.min(i, cur.L.length - 1); cur.i = n; cur.T = 0; cur.phase = fast ? 'q' : 'r'; } // q: a quick gathering for a later part, then letting go
  function pose(u, model, dt) {
    const c = cur; if (!c || !u.arms) return false; c.T += dt; const a = c.L[c.i], M = MOVES[a.id] || MOVES.push; let q, rate = 14, out = 0;
    if (c.phase === 'g') { const k = clamp(c.T / c.dur, 0, 1), l = M.live ? M.live(c.T * a.tempo, k) : {}; q = Object.assign({}, M.g); for (const x in l) q[x] += l[x] * a.amp; const w = 0.35 + 0.65 * k; for (const x of J) q[x] = REST[x] + (q[x] - REST[x]) * w; q.sx += a.dip * k; rate = 9; if (c.T > c.dur + 1.2) { c.phase = 'f'; c.T = 0; } }
    else if (c.phase === 'q') { q = Object.assign({}, M.g); rate = 20; if (c.T > 0.16) { c.phase = 'r'; c.T = 0; } }
    if (c.phase === 'r') { q = Object.assign({}, M.r); for (const x of J) if (x !== 't') q[x] = REST[x] + (q[x] - REST[x]) * a.amp; rate = 24; const turn = M.r.t || (a.turn ? 360 : 0), k = clamp(c.T / 0.42, 0, 1); q.t = turn * (1 - (1 - k) * (1 - k)); if (turn) c.spun = true; q.y = ((M.r.y || 0) + a.hop) * S(clamp(c.T / 0.38, 0, 1) * Math.PI); if (c.T > 0.24 * (M.f || 1) + 0.14 + (turn ? 0.12 : 0)) { c.phase = 'f'; c.T = 0; } }
    if (c.phase === 'f') { q = Object.assign({}, REST); rate = 7; out = 1; }
    u.castArm = a.left ? 0 : 1; // the magic leaves from the hand that throws it
    if (!a.left) { const t = q.t, y = q.y; q = mirror(q); q.t = -t; q.y = y; }
    c.w = clamp(c.w + (out ? -dt / 0.34 : dt / 0.13), 0, 1); if (out && c.w <= 0) { cur = null; u.castArm = 1; return false; }
    // the joints follow like limbs, not like switches: each pose is approached, never jumped to
    const j = c.j || (c.j = { sx: u.chest.rotation.x / D, sy: u.chest.rotation.y / D, rs: -u.arms[0].sh.rotation.x / D, ls: -u.arms[1].sh.rotation.x / D, re: -u.arms[0].el.rotation.x / D, le: -u.arms[1].el.rotation.x / D, ra: 6, la: 6, rh: 0, rk: 4, lh: 0, lk: 4, y: 0, t: 0 }), e = 1 - Math.exp(-rate * dt); for (const x of J) j[x] = x === 't' ? q.t : j[x] + (q[x] - j[x]) * e;
    const w = c.w * c.w * (3 - 2 * c.w), mix = (o, k, v) => { o[k] += (v - o[k]) * w; }; mix(u.chest.rotation, 'x', j.sx * D); mix(u.chest.rotation, 'y', j.sy * D);
    [['r', -1], ['l', 1]].forEach(([s, side], i) => { const A = u.arms[i]; mix(A.sh.rotation, 'x', -j[s + 's'] * D); mix(A.sh.rotation, 'z', side * (0.12 + j[s + 'a'] * D)); mix(A.el.rotation, 'x', -j[s + 'e'] * D); });
    // the legs take part when they are not busy carrying you somewhere
    const still = clamp(1 - (player.st.speed || 0) / 1.6, 0, 1) * (player.st.air ? 0 : 1) * w; if (still > 0.02) { const L2 = u.legL / 2, h = []; [['r', 0], ['l', 1]].forEach(([s, i]) => { const l = u.legs[i]; l.thigh.rotation.x += (-j[s + 'h'] * D - l.thigh.rotation.x) * still; l.knee.rotation.x += (j[s + 'k'] * D - l.knee.rotation.x) * still; h.push(C(l.thigh.rotation.x) + C(l.thigh.rotation.x + l.knee.rotation.x)); }); u.hips.position.y += (L2 * Math.max(h[0], h[1]) + j.y * u.H / 1.76 - u.hips.position.y) * still; } else u.hips.position.y += j.y * w * 0.5;
    if (c.phase === 'r' && j.t) u.hips.rotation.y += j.t * D; if (u.castLight) u.castLight.visible = false; return true;
  }
  pose._g = true;
  return { begin, go, stop() { if (cur && cur.phase !== 'r') { cur.phase = 'f'; cur.T = 0; } }, get now() { return cur && cur.L[cur.i] ? { id: cur.L[cur.i].id, phase: cur.phase } : null; } };
}
