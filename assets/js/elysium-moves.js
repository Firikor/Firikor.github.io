/* Elysium moves (v6): a martial-arts move of your own design, posed on a puppet of your own body.
   A move is 2–4 keyframes of joint angles (spine, shoulders, elbows, hips, knees) with a time each, a striking part
   (fist, elbow, knee, foot, shoulder) and the keyframe at whose end it lands. Everything else is computed here from
   those angles and the character's body, the same way in the browser, in Node and on the server:
     - forward kinematics of the same rig the world draws (world/models.js humanoid: segment lengths from height),
     - joint speeds capped by anatomy (deg/s from Might, Reflex and the move's mastery): a phase too fast is stretched,
     - the striking part's speed at contact, the chain's effective mass (I/r² of what each joint swings, by its share),
       E = ½mv², reach, the centre of mass over the feet (an unbalanced move costs a recovering step, a stagger or a fall),
       and the breath it costs (the work of every segment, at 25 % muscle efficiency).
   Only the keyframes are stored (kit.moves); the server recomputes every number from them on every use.
   No DOM. ES5. Load after elysium-sys.js and elysium-tech.js, before elysium-act.js. Registers move-save and move-delete. */
(function (root) {
  'use strict';
  var TECH = function () { return root.ELY_TECH; }, SYS = function () { return root.ELY_SYS; };
  var G = 9.81, DEG = Math.PI / 180, E0 = 2000;

  /* ───── the joints: id, name, anatomical range (deg, + = flexion), top speed (deg/s) of an untrained body ─────
     sx lean (+ forward), sy twist (+ right shoulder forward); shoulders: flexion (+ forward/up), out (abduction, − across the body);
     elbows and knees bend (0 = straight); hips: flexion (+ thigh forward). R is the rig's arms[0]/legs[0] (x < 0), L the other. */
  var JOINTS = [
    { id: 'sx', name: 'Spine lean', min: -25, max: 45, w: 360 },
    { id: 'sy', name: 'Spine twist', min: -60, max: 60, w: 600 },
    { id: 'rs', name: 'Right shoulder', min: -50, max: 180, w: 960 },
    { id: 'ra', name: 'Right shoulder out', min: -30, max: 110, w: 720 },
    { id: 're', name: 'Right elbow', min: 0, max: 150, w: 1440 },
    { id: 'ls', name: 'Left shoulder', min: -50, max: 180, w: 960 },
    { id: 'la', name: 'Left shoulder out', min: -30, max: 110, w: 720 },
    { id: 'le', name: 'Left elbow', min: 0, max: 150, w: 1440 },
    { id: 'rh', name: 'Right hip', min: -30, max: 125, w: 720 },
    { id: 'rk', name: 'Right knee', min: 0, max: 150, w: 1080 },
    { id: 'lh', name: 'Left hip', min: -30, max: 125, w: 720 },
    { id: 'lk', name: 'Left knee', min: 0, max: 150, w: 1080 }
  ];
  var JBY = {}; JOINTS.forEach(function (j) { JBY[j.id] = j; });
  var PARTS = {
    fist: { name: 'Fist', chain: ['sx', 'sy', 's', 'a', 'e'] },
    elbow: { name: 'Elbow', chain: ['sx', 'sy', 's', 'a'] },
    shoulder: { name: 'Shoulder', chain: ['sx', 'sy'] },
    knee: { name: 'Knee', chain: ['h'] },
    foot: { name: 'Foot', chain: ['h', 'k'] }
  };
  var KEYNAMES = ['Wind-up', 'Strike', 'Follow-through', 'Recover'];
  /* segment masses as shares of the body (Winter's tables) */
  var MASS = { head: 0.081, chest: 0.3, pelvis: 0.197, ua: 0.028, fa: 0.016, hand: 0.006, th: 0.1, sh: 0.0465, ft: 0.0145 };
  var WIDE = { Giant: 1.3, 'Elf-kin': 0.9 };
  var BODY = { Human: { mass: 70, height: 1.76 }, Giant: { mass: 320, height: 2.9 }, 'Elf-kin': { mass: 62, height: 1.92 }, 'Mer-folk': { mass: 82, height: 1.82 }, God: { mass: 90, height: 2.2 } };

  /* ───── rules (docs/elysium-v6-moves.md) ───── */
  var UNLOCK = { punch: 3, guard: 1 };         // v22: Punch 3, and Block or Dodge at all
  function framesOf(c) { if (isOwner(c)) return 12; var S = SYS(), d = S ? S.stats(c).dex || 13 : 13; return clamp(4 + Math.floor((d - 13) / 4), 4, 12); } // dexterity: how many separate things you can tell your body to do in one movement
  var MAX_MOVES = 8, MIN_MS = 40, MAX_MS = 1500, RET_MIN = 120;
  var STAMINA_J = 83;                          // one point of breath ≈ 83 J of the body's fuel (a sprint burns 18 a second, ~1.5 kW)
  var EFF = 0.25;                              // muscle efficiency
  var PEAK_HIT = 2, PEAK = 1.5;                // peak / mean speed: the strike accelerates into contact (t²); other phases ease in and out
  var BAL = [[0, 'steady', 0, 0], [0.06, 'wobbles', 150, 0], [0.2, 'staggers', 500, 0.5], [Infinity, 'falls', 1500, 1.5]]; // excursion / height → name, extra ms, seconds stunned

  /* ───── stances: base poses the editor offers (and presets are built from) ───── */
  var GUARD = { sx: 5, sy: -10, rs: 60, ra: -15, re: 115, ls: 65, la: -15, le: 110, rh: -12, rk: 14, lh: 22, lk: 18 };
  function st(o) { var p = {}; for (var k in GUARD) p[k] = o[k] != null ? o[k] : GUARD[k]; return p; }
  var STANCES = {
    guard: { name: 'Guard', j: st({}) },
    chamber: { name: 'Fist chambered', j: st({ rs: 20, ra: 5, re: 140, sy: -30, sx: 0 }) },
    jab: { name: 'Arm driven out', j: st({ rs: 88, ra: -5, re: 5, sy: 35, sx: 12, lh: 28, lk: 22 }) },
    hookOut: { name: 'Hook through', j: st({ rs: 85, ra: 70, re: 95, sy: 40, sx: 10 }) },
    elbowBack: { name: 'Elbow cocked', j: st({ rs: 80, ra: 75, re: 150, sy: -35 }) },
    elbowOut: { name: 'Elbow through', j: st({ rs: 90, ra: 70, re: 150, sy: 45, sx: 10 }) },
    kneeUp: { name: 'Knee driven up', j: st({ rh: 110, rk: 130, sx: 12, lh: 5, lk: 8, rs: 90, re: 60, ls: 90, le: 60 }) },
    kickChamber: { name: 'Kick chambered', j: st({ rh: 95, rk: 125, sx: -5, lh: 5, lk: 12 }) },
    kickOut: { name: 'Leg kicked out', j: st({ rh: 95, rk: 5, sx: -15, lh: 5, lk: 10 }) },
    crouch: { name: 'Low crouch', j: st({ sx: 32, sy: -20, rh: 25, rk: 75, lh: 55, lk: 55 }) },
    drive: { name: 'Shoulder driven in', j: st({ sx: 28, sy: 35, rh: -20, rk: 12, lh: 45, lk: 40 }) },
    stand: { name: 'Standing', j: { sx: 0, sy: 0, rs: 0, ra: 0, re: 10, ls: 0, la: 0, le: 10, rh: 0, rk: 0, lh: 0, lk: 0 } }
  };
  function key(stance, ms, o) { var j = JSON.parse(JSON.stringify(STANCES[stance].j)); for (var k in (o || {})) j[k] = o[k]; return { ms: ms, j: j }; }
  var PRESETS = [
    { id: 'straight', name: 'Straight right', part: 'fist', hit: 1, keys: [key('chamber', 200), key('jab', 110), key('jab', 90, { sx: 18, sy: 45 }), key('guard', 220)] },
    { id: 'front-kick', name: 'Front kick', part: 'foot', hit: 1, keys: [key('kickChamber', 280), key('kickOut', 120), key('kickChamber', 160), key('guard', 260)] },
    { id: 'knee', name: 'Rising knee', part: 'knee', hit: 1, keys: [key('guard', 160, { rs: 95, re: 40, ls: 95, le: 40, sx: 10 }), key('kneeUp', 150), key('guard', 280)] },
    { id: 'elbow', name: 'Horizontal elbow', part: 'elbow', hit: 1, keys: [key('elbowBack', 200), key('elbowOut', 110), key('guard', 240)] },
    { id: 'shoulder', name: 'Shoulder barge', part: 'shoulder', hit: 1, keys: [key('crouch', 300), key('drive', 160), key('guard', 300)] }
  ];

  /* ───── small maths ───── */
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function mx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }
  function my(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }
  function mz(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }
  function mm(A, B) { var o = []; for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) o.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return o; }
  function mv(A, v) { return [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function sc(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function lerpP(a, b, t) { return add(a, sc(sub(b, a), t)); }
  function perp(p, o, ax) { var d = sub(p, o), k = dot(d, ax); return len(sub(d, sc(ax, k))); } // distance from an axis through o
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  /* ───── the body: the same proportions as world/models.js humanoid ───── */
  function bodyOf(c) {
    var sp = c && c.species, b = BODY[sp] || BODY.Human, H = b.height, wide = WIDE[sp] || 1;
    return { M: b.mass, H: H, wide: wide, legL: H * 0.47, torsoL: H * 0.3, headR: H * 0.068, ua: H * 0.17, fa: H * 0.16, shX: 0.17 * H * wide, hipX: 0.09 * H * wide, chestR: 0.13 * H * wide };
  }
  /* forward kinematics of one pose (degrees); returns the points, the segments' centres of mass, the joints' pivots and axes,
     all with the feet's lowest point on the ground (y = 0) and the pelvis above the origin */
  function fk(j, B) {
    var Rc = mm(mx(j.sx * DEG), my(j.sy * DEG)), P0 = [0, 0, 0], o = { joint: {}, seg: {} };
    var chestTop = mv(Rc, [0, B.torsoL, 0]);
    o.head = add(P0, mv(Rc, [0, B.torsoL + 0.05 * B.H + B.headR, 0]));
    var arms = [['r', -1], ['l', 1]], legs = [['r', -1], ['l', 1]];
    arms.forEach(function (a) {
      var s = a[0], side = a[1], fl = j[s + 's'] * DEG, ab = j[s + 'a'] * DEG, el = j[s + 'e'] * DEG;
      var sh = mv(Rc, [side * B.shX, 0.92 * B.torsoL, 0]);
      var Rpre = mm(Rc, mx(-fl)), Ra = mm(Rpre, mz(side * (0.12 + ab))), elb = add(sh, mv(Ra, [0, -B.ua, 0]));
      var Rf = mm(Ra, mx(-el)), fist = add(elb, mv(Rf, [0, -B.fa, 0]));
      o[s + 'Sh'] = sh; o[s + 'El'] = elb; o[s + 'Fist'] = fist;
      o.joint[s + 's'] = { p: sh, ax: mv(Rc, X) }; o.joint[s + 'a'] = { p: sh, ax: mv(Rpre, side < 0 ? sc(Z, -1) : Z) }; o.joint[s + 'e'] = { p: elb, ax: mv(Ra, X) };
      o.seg[s + 'ua'] = { m: MASS.ua, p: lerpP(sh, elb, 0.436), L: B.ua }; o.seg[s + 'fa'] = { m: MASS.fa, p: lerpP(elb, fist, 0.43 * 0.15 / 0.16), L: B.fa }; o.seg[s + 'hand'] = { m: MASS.hand, p: fist, L: 0.04 * B.H };
    });
    legs.forEach(function (a) {
      var s = a[0], side = a[1], Rt = mx(-j[s + 'h'] * DEG), Rk = mm(Rt, mx(j[s + 'k'] * DEG));
      var hp = [side * B.hipX, 0, 0], kn = add(hp, mv(Rt, [0, -B.legL / 2, 0])), an = add(kn, mv(Rk, [0, -B.legL / 2, 0]));
      o[s + 'Hip'] = hp; o[s + 'Knee'] = kn; o[s + 'Ankle'] = an;
      // the ankle keeps the sole flat (bearing weight, or kicking with the ball of the foot)
      o[s + 'Ball'] = add(an, [0, 0.02 * B.H, 0.08 * B.H]);
      o[s + 'Heel'] = add(an, [0, 0, -0.045 * B.H]); o[s + 'Toe'] = add(an, [0, 0, 0.105 * B.H]); // the sole is level with the ankle, as models.js draws it
      o.joint[s + 'h'] = { p: hp, ax: X }; o.joint[s + 'k'] = { p: kn, ax: mv(Rt, X) };
      o.seg[s + 'th'] = { m: MASS.th, p: lerpP(hp, kn, 0.433), L: B.legL / 2 }; o.seg[s + 'sh'] = { m: MASS.sh, p: lerpP(kn, an, 0.433), L: B.legL / 2 };
      o.seg[s + 'ft'] = { m: MASS.ft, p: add(an, [0, -0.01 * B.H, 0.03 * B.H]), L: 0.15 * B.H };
    });
    o.seg.chest = { m: MASS.chest, p: mv(Rc, [0, B.torsoL * 0.55, 0]), L: B.torsoL, R: B.chestR };
    o.seg.pelvis = { m: MASS.pelvis, p: [0, 0.02 * B.H, 0], L: 0.12 * B.H };
    o.seg.head = { m: MASS.head, p: o.head, L: 2 * B.headR };
    o.joint.sx = { p: P0, ax: X }; o.joint.sy = { p: P0, ax: mv(mx(j.sx * DEG), Y) };
    o.chestTop = chestTop;
    // the feet stand on the ground: lift everything so the lowest point of either foot is at y = 0
    var low = Math.min(o.rHeel[1], o.rToe[1], o.lHeel[1], o.lToe[1]), hipY = -low;
    var L = function (p) { return [p[0], p[1] + hipY, p[2]]; }; // new arrays: some points are shared by several records
    ['head', 'rSh', 'rEl', 'rFist', 'lSh', 'lEl', 'lFist', 'rHip', 'rKnee', 'rAnkle', 'rBall', 'rHeel', 'rToe', 'lHip', 'lKnee', 'lAnkle', 'lBall', 'lHeel', 'lToe', 'chestTop'].forEach(function (k) { o[k] = L(o[k]); });
    Object.keys(o.joint).forEach(function (k) { o.joint[k].p = L(o.joint[k].p); });
    Object.keys(o.seg).forEach(function (k) { o.seg[k].p = L(o.seg[k].p); });
    o.hipY = hipY; o.pelvis = [0, hipY, 0];
    // centre of mass
    var cm = [0, 0, 0]; Object.keys(o.seg).forEach(function (k) { cm = add(cm, sc(o.seg[k].p, o.seg[k].m)); }); o.com = cm;
    return o;
  }
  /* the striking point of a part */
  function pointOf(F, part, side) {
    var s = side === 'l' ? 'l' : 'r';
    return part === 'fist' ? F[s + 'Fist'] : part === 'elbow' ? F[s + 'El'] : part === 'shoulder' ? F[s + 'Sh'] : part === 'knee' ? F[s + 'Knee'] : F[s + 'Ball'];
  }
  /* what each joint swings (segments distal to it) */
  function distal(jid) {
    var s = jid.charAt(0), t = jid.charAt(1);
    if (jid === 'sx' || jid === 'sy') return ['chest', 'head', 'rua', 'rfa', 'rhand', 'lua', 'lfa', 'lhand'];
    if (t === 's' || t === 'a') return [s + 'ua', s + 'fa', s + 'hand'];
    if (t === 'e') return [s + 'fa', s + 'hand'];
    if (t === 'h') return [s + 'th', s + 'sh', s + 'ft'];
    if (t === 'k') return [s + 'sh', s + 'ft'];
    return [];
  }
  /* base of support: the feet on the ground, as a convex polygon in (x, z); signed distance of the centre of mass to it (+ inside) */
  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    if (pts.length < 3) return pts;
    var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [];
    pts.forEach(function (p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    for (var i = pts.length - 1; i >= 0; i--) { var p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function segDist(p, a, b) { var dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, t = L > 0 ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L, 0, 1) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); }
  function support(F, B) {
    var feet = [], tol = 0.03 * B.H, w = 0.035 * B.H, pts = [];
    ['r', 'l'].forEach(function (s) { if (Math.min(F[s + 'Heel'][1], F[s + 'Toe'][1]) <= tol) feet.push(s); });
    feet.forEach(function (s) { [F[s + 'Heel'], F[s + 'Toe']].forEach(function (p) { pts.push([p[0] - w, p[2]]); pts.push([p[0] + w, p[2]]); }); });
    // on one foot the hips' ab- and adductors (which the puppet does not show) carry the weight sideways over it:
    // what can still tip you is forward or back, so the centre of mass is judged over that foot's line
    var c = [feet.length === 1 ? F[feet[0] + 'Ankle'][0] : F.com[0], F.com[2]], poly = hull(pts), inside = poly.length >= 3, d = Infinity;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      d = Math.min(d, segDist(c, a, b));
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) inside = false;
    }
    return { feet: feet, poly: poly, margin: inside ? d : -d };
  }

  /* ───── a stored move: clean what came from the browser ───── */
  var NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 '’\-]{0,23}$/;
  function cleanMove(raw, fail, most) {
    fail = fail || function (m) { throw new Error(m); };
    if (!raw || typeof raw !== 'object') fail('Pose a move first.');
    var name = String(raw.name || '').trim().replace(/\s+/g, ' ');
    if (!NAME_RE.test(name)) fail('Name the move (letters and numbers, up to 24).');
    var part = String(raw.part || ''); if (!PARTS[part]) fail('Choose what strikes: fist, elbow, knee, foot or shoulder.');
    var side = raw.side === 'l' ? 'l' : 'r';
    if (!Array.isArray(raw.keys) || raw.keys.length < 2 || raw.keys.length > (most || 12)) fail('Your Dexterity gives you 2 to ' + (most || 12) + ' frames.');
    var clamped = [];
    var keys = raw.keys.map(function (k, i) {
      if (!k || typeof k !== 'object' || !k.j || typeof k.j !== 'object') fail('Keyframe ' + (i + 1) + ' has no pose.');
      var ms = Math.round(+k.ms); if (!isFinite(ms)) fail('Keyframe ' + (i + 1) + ' has no time.');
      var j = {};
      JOINTS.forEach(function (J) {
        var v = +k.j[J.id]; if (!isFinite(v)) fail('Keyframe ' + (i + 1) + ': ' + J.name.toLowerCase() + ' is missing.');
        var c = Math.round(clamp(v, J.min, J.max)); if (Math.abs(c - v) > 0.5) clamped.push(J.name + ' (key ' + (i + 1) + ')'); j[J.id] = c;
      });
      return { ms: clamp(ms, MIN_MS, MAX_MS), j: j };
    });
    var hit = raw.hit | 0; if (hit < 0 || hit >= keys.length) fail('Choose the keyframe the blow lands on.');
    return { name: name, part: part, side: side, hit: hit, keys: keys, clamped: clamped };
  }

  /* ───── the analysis: every number of a move, for this body at this mastery ───── */
  function limits(c, lv) {
    var S = SYS(), st = S ? S.stats(c) : { str: 13, agi: 13 };
    // Speed, and a little Might, turn the joints faster: that is how far a frame can be from the one before it; mastery up to 55 % (a novice's 1440°/s elbow becomes a master's 2230°/s);
    // bigger bodies turn their longer limbs more slowly (dynamic similarity: ω ∝ 1/√height)
    var B = bodyOf(c), f = clamp(Math.pow(Math.max(1, st.str) / 13, 0.1) * Math.pow(Math.max(1, st.agi) / 13, 0.4) * (1 + 0.55 * Math.min(1, (lv - 1) / 50)) * Math.sqrt(1.76 / B.H), 0.5, 3);
    var o = {}; JOINTS.forEach(function (J) { o[J.id] = J.w * f; }); o.f = f; return o;
  }
  /* how far each joint can be from the frame before it, in the time given: what speed is */
  function reach(c, mv, i, lv) { var W = limits(c, lv), from = i ? mv.keys[i - 1].j : STANCES.guard.j, pk = i === mv.hit ? PEAK_HIT : PEAK, o = {}; JOINTS.forEach(function (J) { var d = W[J.id] * mv.keys[i].ms / 1000 / pk; o[J.id] = [Math.max(J.min, Math.ceil(from[J.id] - d)), Math.min(J.max, Math.floor(from[J.id] + d))]; }); return o; }
  function fit(c, mv, from, lv) { for (var i = from || 0; i < mv.keys.length; i++) { var R = reach(c, mv, i, lv), j = mv.keys[i].j; for (var id in R) j[id] = clamp(j[id], R[id][0], R[id][1]); } return mv; }
  /* the least time a frame needs to be reached as it is */
  function ease(c, mv, lv) { var W = limits(c, lv); mv.keys.forEach(function (k, i) { var a = i ? mv.keys[i - 1].j : STANCES.guard.j, pk = i === mv.hit ? PEAK_HIT : PEAK, need = 0; JOINTS.forEach(function (J) { need = Math.max(need, pk * Math.abs(k.j[J.id] - a[J.id]) / W[J.id] * 1000); }); k.ms = clamp(Math.max(k.ms, Math.ceil(need / 10) * 10 + 10), MIN_MS, MAX_MS); }); return mv; }
  function interp(a, b, t) { var o = {}; for (var k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; }
  var N = 12;
  function analyse(c, raw, lvIn) {
    var mvd = raw.keys && raw.keys[0] && raw.keys[0].j && raw.part ? raw : null; if (!mvd) return null;
    var B = bodyOf(c), lv = Math.max(1, lvIn || 1), W = limits(c, lv), side = mvd.side === 'l' ? 'l' : 'r', part = mvd.part;
    var poses = [STANCES.guard.j].concat(mvd.keys.map(function (k) { return k.j; })).concat([STANCES.guard.j]); // guard → keys → guard
    var asked = mvd.keys.map(function (k) { return k.ms; }).concat([RET_MIN]);
    var phases = [], notes = [], t = 0, stam = 0, hitIdx = mvd.hit + 1; // phase i goes from poses[i] to poses[i + 1]; the blow lands at the end of phase hit
    for (var i = 0; i < poses.length - 1; i++) {
      var a = poses[i], b = poses[i + 1], pk = i === mvd.hit ? PEAK_HIT : PEAK, need = 0, by = null;
      JOINTS.forEach(function (J) { var d = Math.abs(b[J.id] - a[J.id]), tm = pk * d / W[J.id] * 1000; if (tm > need) { need = tm; by = J; } });
      var T = Math.max(asked[i], need, i === poses.length - 2 ? RET_MIN : MIN_MS);
      if (need > asked[i] + 0.5 && by) notes.push((i < mvd.keys.length ? KEYNAMES[Math.min(i, 3)] + ' (key ' + (i + 1) + ')' : 'The return to guard') + ': your ' + by.name.toLowerCase() + ' turns at most ' + Math.round(W[by.id]) + '°/s, so it takes ' + Math.round(T) + ' ms' + (i < mvd.keys.length ? ', not ' + asked[i] : ''));
      // sample the phase: the striking point's path, every segment's path (for the work), the centre of mass
      var prev = fk(a, B), path = 0, segPath = {}, F = prev, rise = 0;
      for (var n = 1; n <= N; n++) {
        F = fk(interp(a, b, n / N), B);
        path += len(sub(pointOf(F, part, side), pointOf(prev, part, side)));
        for (var sk in F.seg) segPath[sk] = (segPath[sk] || 0) + len(sub(F.seg[sk].p, prev.seg[sk].p));
        if (F.com[1] > prev.com[1]) rise += F.com[1] - prev.com[1];
        if (n === N - 1) var before = F;
        prev = F;
      }
      var work = 0; for (var sg in segPath) { var vs = pk * segPath[sg] / (T / 1000); work += 0.5 * F.seg[sg].m * B.M * vs * vs * 2; } // speed up, then stop
      work += B.M * G * rise;
      stam += work / EFF;
      phases.push({ T: Math.round(T), asked: asked[i], need: Math.round(need), path: path, F: F, before: before, a: a, b: b, peak: pk });
      t += T;
    }
    var hp = phases[mvd.hit], Fh = hp.F, pt = pointOf(Fh, part, side), dir = sub(pt, pointOf(hp.before, part, side)), dl = len(dir);
    var v = hp.path > 0 ? hp.peak * hp.path / (hp.T / 1000) : 0;
    dir = dl > 1e-6 ? sc(dir, 1 / dl) : Z;
    // the effective mass: each joint of the chain swings what lies beyond it (I = Σ m r⊥², with the limbs' own I = mL²/12),
    // seen at the striking point as I / r²; weighted by how much of the contact speed that joint gave
    var chain = PARTS[part].chain.map(function (x) { return x.length === 1 ? side + x : x; }), contrib = [], tot = 0;
    chain.forEach(function (jid) {
      var only = JSON.parse(JSON.stringify(hp.b)); only[jid] = hp.a[jid];
      var d = sub(pt, pointOf(fk(only, B), part, side)), cpos = Math.max(0, dot(d, dir));
      var J = Fh.joint[jid], ax = J.ax, r = perp(pt, J.p, ax), I = 0, msum = 0;
      distal(jid).forEach(function (sk) { var s = Fh.seg[sk], m = s.m * B.M, rr = perp(s.p, J.p, ax); I += m * rr * rr + (sk === 'chest' && jid === 'sy' ? 0.5 * m * s.R * s.R : m * s.L * s.L / 12); msum += m; });
      var me = r > 0.02 ? Math.min(msum, I / (r * r)) : msum;
      contrib.push({ id: jid, c: cpos, m: me }); tot += cpos;
    });
    var stiff = 0.35 + 0.35 * Math.min(1, (lv - 1) / 40); // a novice's joints give at impact; a master's lock
    var mChain = tot > 0 ? contrib.reduce(function (s, x) { return s + x.c / tot * x.m; }, 0) : 0;
    var m = clamp(mChain * stiff, 0, 0.3 * B.M), E = 0.5 * m * v * v;
    var reach = Math.hypot(pt[0], pt[2]), front = pt[2];
    // balance: the centre of mass over the feet at every keyframe; outside, it keeps falling (an inverted pendulum, a = g·d/h)
    var worst = 0, bal = [];
    mvd.keys.forEach(function (k, i) {
      var F = phases[i].F, s = support(F, B), Tn = phases[i + 1] ? phases[i + 1].T / 1000 : 0.2, d = Math.max(0, -s.margin), h = Math.max(0.3, F.com[1]);
      var ex = d > 0 ? d + 0.5 * G * (d / h) * Tn * Tn : 0;
      bal.push({ margin: r2(s.margin), feet: s.feet.length, ex: r2(ex) }); worst = Math.max(worst, ex / B.H);
    });
    var bl = BAL[0]; for (var q = 0; q < BAL.length; q++) if (worst <= BAL[q][0]) { bl = BAL[q]; break; }
    var hitMs = phases.slice(0, mvd.hit + 1).reduce(function (s, p) { return s + p.T; }, 0);
    var total = Math.round(t + bl[2]);
    var stamina = Math.max(1, Math.round(stam / STAMINA_J));
    var p = Math.min(60, Math.round(6 + 54 * Math.sqrt(E / E0)));
    var problems = [];
    if (hp.path < 0.08) problems.push('The ' + PARTS[part].name.toLowerCase() + ' hardly moves in the strike (' + Math.round(hp.path * 100) + ' cm): there is no blow.');
    if (front < 0.15) problems.push('At contact the ' + PARTS[part].name.toLowerCase() + ' is not in front of you.');
    var facts = [
      PARTS[part].name + ' at ' + r1(v) + ' m/s at contact (' + Math.round(hp.path * 100) + ' cm in ' + hp.T + ' ms, accelerating)',
      'Effective mass ' + r2(m) + ' kg: ' + contrib.filter(function (x) { return x.c > 0; }).map(function (x) { return JBY[x.id].name.toLowerCase() + ' ' + Math.round(x.c / tot * 100) + '%'; }).join(', '),
      'E = ½mv² = ' + fmtJ(E) + ' · reach ' + r2(reach) + ' m',
      'Balance: ' + bl[1] + (worst > 0 ? ' (the centre of mass leaves the feet by up to ' + Math.round(worst * B.H * 100) + ' cm; +' + bl[2] + ' ms to recover)' : ''),
      'Breath ' + stamina + ' (' + fmtJ(stam) + ' of work at ' + Math.round(EFF * 100) + '%) · ' + total + ' ms in all'
    ];
    return { v: r1(v), m: r2(m), E: r2(E), reach: r2(reach), front: r2(front), p: p, hitMs: Math.round(hitMs), castMs: total, stamina: stamina, work: Math.round(stam),
      balance: bl[1], stagger: bl[3], worst: r2(worst * B.H), bal: bal, notes: notes, problems: problems, facts: facts, limitF: r2(W.f),
      phases: phases.map(function (ph) { return { T: ph.T, asked: ph.asked, need: ph.need, path: r2(ph.path), peak: ph.peak }; }), contrib: contrib.map(function (x) { return { id: x.id, share: tot > 0 ? r2(x.c / tot) : 0, m: r2(x.m) }; }) };
  }
  function fmtJ(E) { var P = root.ELY_PHYS; return P ? P.fmtJ(E) : Math.round(E) + ' J'; }

  /* where every joint is at t ms into a move (for the world and the editor), with its resolved timings.
     The strike phase accelerates (t²); the others ease in and out. Returns { j, hipY? } — hipY is the editor's/world's to compute. */
  function poseAt(desc, ms) {
    var keys = desc.keys, ph = desc.phases, poses = [STANCES.guard.j].concat(keys.map(function (k) { return k.j; })).concat([STANCES.guard.j]), t = 0;
    for (var i = 0; i < ph.length; i++) {
      var T = ph[i].T;
      if (ms <= t + T || i === ph.length - 1) {
        var u = clamp((ms - t) / Math.max(1, T), 0, 1), e = i === desc.hit ? u * u : u * u * (3 - 2 * u);
        return { j: interp(poses[i], poses[i + 1], e), phase: i, u: u };
      }
      t += T;
    }
    return { j: STANCES.guard.j, phase: ph.length, u: 1 };
  }

  /* ───── the moves a character has ───── */
  function isOwner(c) { var S = SYS(); return S ? S.isOwner(c) : false; }
  function kitOf(c) { var S = SYS(), k = S ? S.kit(c) : (c.kit = c.kit || {}); k.moves = k.moves || []; return k; }
  function techLv(c, id) { var T = TECH(); return T ? T.lvOf(c, id) : 0; }
  function unlocked(c) {
    if (isOwner(c)) return { ok: true, why: '' };
    var p = techLv(c, 'punch'), b = techLv(c, 'block'), d = techLv(c, 'dodge');
    if (p >= UNLOCK.punch && Math.max(b, d) >= UNLOCK.guard) return { ok: true, why: '' };
    return { ok: false, why: 'Designing your own moves needs Punch ' + UNLOCK.punch + ' (yours is ' + p + ') and Block or Dodge ' + UNLOCK.guard + ' (yours: ' + Math.max(b, d) + ').',
      need: { punch: [UNLOCK.punch, p], guard: [UNLOCK.guard, Math.max(b, d)] } };
  }
  function cap(c) { if (isOwner(c)) return 12; return clamp(2 + Math.floor((techLv(c, 'punch') - UNLOCK.punch) / 5), 0, MAX_MOVES); } // two to begin with, another every 5 levels of Punch
  function list(c) { return (c && c.kit && c.kit.moves) || []; }
  function find(c, id) { var n = +String(id).replace(/^m:/, ''); return list(c).filter(function (x) { return x.n === n; })[0] || null; }
  function lvOf(c, id) { var x = find(c, id); return x ? x.lv || 1 : 1; }
  function xpNeed(lv) { return Math.round(12 * Math.pow(2, (lv - 1) / 10)); }
  function gain(c, id, amount) {
    var x = find(c, id); if (!x || !(amount > 0) || isOwner(c)) return 0;
    var S = SYS(), tb = S ? S.titleBuff(c, 'skillXp') : 0, ups = 0;
    x.lv = x.lv || 1; x.xp = (x.xp || 0) + amount * (1 + tb);
    while (x.xp >= xpNeed(x.lv)) { x.xp -= xpNeed(x.lv); x.lv++; ups++; }
    x.xp = Math.round(x.xp * 1000) / 1000;
    return ups;
  }
  function worth(c, id, share) { var x = find(c, id); return x ? xpNeed(Math.min(x.lv || 1, Math.max(1, c.level || 1))) * share : 0; }
  /* the hotbar descriptor of one stored move */
  function skill(c, x) {
    if (!x) return null;
    var lv = isOwner(c) ? 100 : x.lv || 1, a = analyse(c, x, lv); if (!a) return null;
    var B = bodyOf(c), touch = 1.5 * B.H / 1.76;
    return { id: 'm:' + x.n, tech: 'm:' + x.n, move: x.n, name: x.name, lv: lv, kind: 'strike', mech: null, tier: 'touch', school: null,
      E: a.E, p: a.p, mp: 0, castMs: a.castMs, hitMs: a.hitMs, range: r2(clamp(a.reach + 0.15, 0.4, touch * 1.4)), fx: a.balance === 'falls' ? [] : [],
      self: 0, hold: 0, mps: 0, heal: 0, phys: 1, charge: 0, mul: 1, soul: 0, crit: 0, m: a.m, v: a.v,
      part: x.part, side: x.side, hit: x.hit, keys: x.keys, phases: a.phases, stamina: a.stamina, balance: a.balance, stagger: a.stagger,
      law: 'your own move: ' + PARTS[x.part].name.toLowerCase() + ' at ' + a.v + ' m/s with ' + a.m + ' kg behind it', facts: a.facts };
  }
  function skills(c) { if (!unlocked(c).ok) return []; return list(c).map(function (x) { return skill(c, x); }).filter(Boolean); }
  /* SYS.skills hook: your moves follow the last strike among your techniques */
  function withMoves(c, out) {
    var mvs = skills(c); if (!mvs.length) return out;
    var at = 0; out.forEach(function (s, i) { if (s.tech && !s.forged && s.kind === 'strike') at = i + 1; });
    if (!at) at = Math.min(1, out.length);
    return out.slice(0, at).concat(mvs, out.slice(at));
  }

  /* ───── the actions (server-authoritative: everything is recomputed from the stored keyframes) ───── */
  function saveAct(c, k, a, ctx, tl) {
    var u = unlocked(c); if (!u.ok) tl.fail(u.why);
    var mv0 = cleanMove(a.move, tl.fail, framesOf(c));
    k.moves = k.moves || [];
    var n = a.n != null ? a.n | 0 : null, old = n != null ? k.moves.filter(function (x) { return x.n === n; })[0] : null;
    if (n != null && !old) tl.fail('No such move to change.');
    if (!old && k.moves.length >= cap(c)) tl.fail('You can keep ' + cap(c) + ' move' + (cap(c) === 1 ? '' : 's') + ' at Punch ' + techLv(c, 'punch') + ' (one more every 5 levels of Punch). Forget one first.');
    if (k.moves.some(function (x) { return x !== old && x.name.toLowerCase() === mv0.name.toLowerCase(); })) tl.fail('You already have a move called ' + mv0.name + '.');
    var an = analyse(c, mv0, old ? old.lv || 1 : 1);
    if (an.problems.length) tl.fail(an.problems.join(' '));
    var same = old && JSON.stringify(old.keys) === JSON.stringify(mv0.keys) && old.part === mv0.part && old.side === mv0.side && old.hit === mv0.hit;
    var rec = { n: old ? old.n : (k.moveN = (k.moveN || 0) + 1), name: mv0.name, part: mv0.part, side: mv0.side, hit: mv0.hit, keys: mv0.keys, lv: same ? old.lv : 1, xp: same ? old.xp : 0 };
    if (old) k.moves[k.moves.indexOf(old)] = rec; else k.moves.push(rec);
    return { move: skill(c, rec), clamped: mv0.clamped, notes: an.notes, kept: !!same };
  }
  function deleteAct(c, k, a, ctx, tl) {
    var n = +String(a.n != null ? a.n : a.id).replace(/^m:/, ''), x = (k.moves || []).filter(function (m) { return m.n === n; })[0];
    if (!x) tl.fail('No such move.');
    k.moves.splice(k.moves.indexOf(x), 1);
    return { deleted: x.name };
  }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {};
  EXT['move-save'] = saveAct; COOL['move-save'] = 2;
  EXT['move-delete'] = deleteAct; COOL['move-delete'] = 1;

  root.ELY_MOVES = { framesOf: framesOf, reach: reach, fit: fit, ease: ease, JOINTS: JOINTS, JBY: JBY, PARTS: PARTS, KEYNAMES: KEYNAMES, STANCES: STANCES, PRESETS: PRESETS, GUARD: GUARD, UNLOCK: UNLOCK, MAX_MOVES: MAX_MOVES, MIN_MS: MIN_MS, MAX_MS: MAX_MS,
    STAMINA_J: STAMINA_J, BAL: BAL, bodyOf: bodyOf, fk: fk, pointOf: pointOf, support: support, cleanMove: cleanMove, analyse: analyse, limits: limits, poseAt: poseAt,
    unlocked: unlocked, cap: cap, list: list, find: find, lvOf: lvOf, gain: gain, worth: worth, xpNeed: xpNeed, skill: skill, skills: skills, withMoves: withMoves };
})(typeof window !== 'undefined' ? window : globalThis);
