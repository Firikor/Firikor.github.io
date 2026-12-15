/* Elysium parties (v6): up to four souls walking together, support that counts, and the Rootwarden, a party boss at the foot
   of the great tree. "The game should be enjoyed with a party which should have a healer as well as all types of people."
   No DOM. Runs in the browser, in Node and in Deno (the server). ES5. Load after elysium-tech.js, before elysium-act.js.

   Where it is stored (all on the characters' own rows; the server only ever WRITES the caller's row):
     leader:  kit.party = { id, lead: ownId, at, members: [ids], inv: [{ id, at }] }
     member:  kit.party = { id, lead: leaderId, at, mates: [ids] }   (mates: a cache of who else is in, for loading their rows)
   A member belongs to a party only while BOTH rows agree: the member's row names the party, and the leader's row lists the
   member (or an invite to it that the member accepted in time). So leaving, kicking and disbanding each need one row only,
   and a half-done change can never leave someone in a party the other side does not know about. The `party` action
   tidies the caller's own row (stale party cleared, accepted invites moved to members).

   Rows of other characters an action needs are named by ELY_ACT_ROWS[action](me, args) → [ids]; the server (and the
   offline realm) loads them READ-ONLY into ctx.rows. Nothing here writes another character's row.

   Shared hunts (pull, not push): a party member who wins a hunt notes it on their own row (kit.pkills: where, when, how
   strong). Every member's client reports its position with the `party` action (kit.ppos: a short track of fixes). On that
   same action the server credits the caller with a share of each mate's recent kill IF the caller was in the party at the
   time AND their own reported track put them within 60 m of the kill within 30 s of it (two fixes in the minute before,
   no teleporting jumps). Half the XP that beast would give the caller, capped, once per kill.

   Support: an `ally` technique (mend-other) cast at a party member is logged { t, k, ally: id }. In a hunt's log the server
   credits extra mastery for each one whose ally is a current party member near you; outside a fight the `support` action
   takes a short batch of them, checked like a fight (spacing, mana, the technique known).

   The Rootwarden (party boss): see BOSS below and docs in docs/elysium-v6-party.md. Each member's own fight log is checked
   against their own row (bossLog); the win is decided by simulating the boss's deterministic, seeded attack schedule
   against ALL members' stored logs together (bossClaim): who dodged or jumped the slam, who braced the charge, who freed
   the grabbed, who was healed and who fell. Each member claims only their own reward. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA;
  var SYS = function () { return root.ELY_SYS; }, TECH = function () { return root.ELY_TECH; }, ITEMS = function () { return root.ELY_ITEMS; };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };

  var MAX = 4;                 // souls in a party
  var INV_MS = 10 * 60e3;      // an invitation stands this long
  var FIX_MS = 4000;           // one position fix kept per this many ms
  var FIXES = 30;              // ... and this many kept (two minutes at one every four seconds)
  var NEAR = 60;               // m: near enough to a fight to share it
  var FIX_WIN = 30000;         // ms: a fix this close in time to a kill counts
  var JUMP = 45;               // m/s: faster than this between fixes is not walking (a respawn, or a lie): the track restarts
  var KILL_KEEP = 15 * 60e3;   // kills kept on the hunter's row to be shared
  var SHARE = 0.5;             // of the XP that beast would give you
  var SHARE_CAP = 0.05;        // of your own level's XP, per kill
  var SUPPORT_MAX = 12;        // support entries credited per fight or batch

  /* ───── the Rootwarden: an ent grown around the roots of the great tree ───── */
  var LAIR = { x: 578, z: 52, r: 40, wake: 30, name: 'the Root Hollow' };
  var BOSS = {
    id: 'rootwarden', name: 'The Rootwarden', title: { id: 'rootbreaker', name: 'Rootbreaker', buff: { stat: 'vitality', v: 0.05 }, sp: 2 },
    mon: { name: 'The Rootwarden', type: 'boss', g: '🌳', c: '#8a7a52', school: 'Kinetic', moves: [['Root Slam', 40], ['Trample', 52]] },
    tMax: 240000,              // ms: then it tears the hollow apart (the party loses)
    grace: 120000,             // ms after tMax: logs are taken until then
    every: 10 * 60e3,          // a party may wake it once per this long
    rewardEvery: 30 * 60e3,    // and each soul is rewarded at most once per this long
    hpSecs: 110,               // its HP is this many seconds of the party's checked damage (at least three souls' worth)
    first: 6000,               // ms before its first great move
    gap: [7000, 10000],        // ms between great moves
    swipe: 2500,               // ms between its ordinary blows
    // what each move does, as a share of the victim's own health (so it is the same fight at every level)
    slam: { wind: 2200, dmg: 0.40, dodge: [-900, 250] },          // a ring through the ground: dodge or spring over it, or brace
    charge: { wind: 1800, dmg: 0.55, side: 0.15, stopBlock: 0.25, stopBrace: 0.10, stagger: 3000, bonus: 1.5 }, // a guard must stand in its way
    grab: { wind: 1500, hold: 5000, dps: 0.12, free: 0.06 },      // roots close on one soul: the others must cut them (6 % of its health) or stun it
    blow: { dmg: 0.07, dodge: [-600, 200] },                       // its ordinary blows go to whoever guards, else whoever hurts it most
    guard: { block: 0.5, brace: 0.25, 'mana-shield': 0.6 },        // what reaches you while holding each
    roles: { heal: 'mend-other', guard: ['block', 'brace'] }
  };

  function fail(msg) { var e = new Error(msg); e.game = true; throw e; }
  function kit(c) { return SYS().kit(c); }
  function isOwner(c) { return SYS().isOwner(c); }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { x = x == null ? '' : String(x); if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ───── who is in: both rows must agree ───── */
  function isLead(c) { var p = kit(c).party; return !!(p && String(p.lead) === String(c.id)); }
  function listed(L, id) { // does the leader's row hold this member (or an invitation the member took in time)?
    var p = kit(L).party; if (!p) return false; id = String(id);
    if ((p.members || []).indexOf(id) >= 0) return true;
    var inv = (p.inv || []).filter(function (x) { return String(x.id) === id; })[0];
    return inv ? { inv: inv } : false;
  }
  function valid(L, M) {
    if (!L || !M) return false;
    var lp = kit(L).party, mp = kit(M).party;
    if (!lp || String(lp.lead) !== String(L.id) || !mp || mp.id !== lp.id) return false;
    if (String(L.id) === String(M.id)) return true;
    var l = listed(L, M.id); if (!l) return false;
    if (l.inv) return mp.at >= l.inv.at && mp.at <= l.inv.at + INV_MS; // accepted while the invitation stood
    return true;
  }
  function leaderOf(c, rows) { var p = kit(c).party; if (!p) return null; return isLead(c) ? c : (rows || {})[p.lead] || null; }
  /* the party as the caller can see it: [rows], leader first; null if the caller is in none (or theirs is gone) */
  function members(c, rows) {
    var L = leaderOf(c, rows); if (!L || !valid(L, c)) return null;
    var lp = kit(L).party, ids = uniq([L.id].concat(lp.members || [], (lp.inv || []).map(function (x) { return x.id; })));
    var out = [];
    ids.forEach(function (id) { var M = String(id) === String(c.id) ? c : String(id) === String(L.id) ? L : (rows || {})[id]; if (M && valid(L, M) && out.length < MAX) out.push(M); });
    return out;
  }
  function inParty(c, rows, id) { var ms = members(c, rows); return !!(ms && ms.some(function (m) { return String(m.id) === String(id); })); }

  /* the other rows an action reads (loaded read-only by the server into ctx.rows) */
  function rowsFor(c, a) {
    var p = kit(c).party, ids = [];
    if (p) { ids.push(p.lead); ids = ids.concat(p.members || [], (p.inv || []).map(function (x) { return x.id; }), p.mates || []); }
    a = a || {}; ['to', 'from', 'lead'].forEach(function (k) { if (a[k] != null) ids.push(a[k]); });
    if (Array.isArray(a.ids)) ids = ids.concat(a.ids.slice(0, MAX)); // the souls of a boss fight, to replay it
    return uniq(ids).filter(function (id) { return id !== String(c.id); }).slice(0, 10);
  }

  /* ───── roles: what each member can do for the others ───── */
  function rolesOf(c) {
    var T = TECH(), r = [];
    if (T.LIST.some(function (t) { return t.ally && T.knows(c, t.id); })) r.push('healer');
    if (BOSS.roles.guard.some(function (id) { return T.knows(c, id); })) r.push('guard');
    if (T.LIST.some(function (t) { return (t.kind === 'strike' || t.kind === 'spell') && t.id !== 'punch' && T.knows(c, t.id); })) r.push('striker');
    if (!r.length) r.push('novice');
    return r;
  }
  function pub(M, L) { return { id: M.id, alias: M.alias, level: M.level, species: M.species, affinity: M.affinity, school2: M.school2 || null, lead: String(M.id) === String(L.id), roles: rolesOf(M), look: (M.kit || {}).look || null }; }

  /* ───── the position track ───── */
  function fix(c, x, z, now) {
    var k = kit(c); x = +x; z = +z;
    if (!isFinite(x) || !isFinite(z) || Math.abs(x) > 2000 || Math.abs(z) > 2000) return false;
    var tr = k.ppos = Array.isArray(k.ppos) ? k.ppos : [], last = tr[tr.length - 1];
    if (last && now - last.at < FIX_MS - 600) return false;
    if (last && Math.hypot(x - last.x, z - last.z) / Math.max(0.5, (now - last.at) / 1000) > JUMP) tr.length = 0; // not a walk: start again
    tr.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, at: now });
    while (tr.length > FIXES) tr.shift();
    return true;
  }
  /* was this soul's own track near (x, z) around time t, and had it been there a while (two fixes in the minute before)? */
  function wasNear(c, x, z, t) {
    var tr = (kit(c).ppos || []);
    var near = tr.some(function (f) { return Math.abs(f.at - t) <= FIX_WIN && Math.hypot(f.x - x, f.z - z) <= NEAR; });
    var before = tr.filter(function (f) { return f.at <= t + 2000 && f.at >= t - 60000; }).length;
    return near && before >= 2;
  }
  function recent(c, now, ms) { var tr = kit(c).ppos || [], f = tr[tr.length - 1]; return f && now - f.at <= (ms || FIX_WIN) ? f : null; }

  /* ───── shared hunts ───── */
  function noteKill(c, e, now) {
    var k = kit(c), p = k.party; if (!p || !e || e.kind !== 'hunt' || e.x == null) return null;
    var list = k.pkills = (k.pkills || []).filter(function (x) { return now - x.at < KILL_KEEP; });
    var rec = { id: String(e.id), at: now, x: Math.round(e.x), z: Math.round(e.z), L: e.foe.level | 0, ty: e.foe.monster || 'normal', pid: p.id };
    list.push(rec); while (list.length > 16) list.shift();
    return rec;
  }
  function claimShares(c, ms, now) {
    if (isOwner(c)) return [];
    var k = kit(c), p = k.party, got = k.pgot = k.pgot || [], out = [];
    ms.forEach(function (M) {
      if (String(M.id) === String(c.id)) return;
      ((M.kit || {}).pkills || []).forEach(function (r) {
        var key = M.id + ':' + r.id;
        if (got.indexOf(key) >= 0 || r.pid !== p.id || now - r.at > KILL_KEEP || r.at < p.at || r.at > now) return;
        if (!wasNear(c, r.x, r.z, r.at)) return;
        got.push(key); while (got.length > 80) got.shift();
        var xp = Math.min(SYS().huntXp(c, r.L, r.ty) * SHARE, SYS().needAt(c.level) * SHARE_CAP), g = SYS().addXp(c, xp);
        var man = Math.round((4 + r.L * 1.2) * SHARE); c.manicules = (c.manicules || 0) + man;
        out.push({ from: M.alias, L: r.L, xp: g.gained, manicules: man });
      });
    });
    return out;
  }

  /* ───── support ───── */
  function supportCredit(c, k, entries, ms, now, near) {
    var T = TECH(), n = 0, by = {};
    if (!ms) return { n: 0, by: by };
    entries.forEach(function (x) {
      if (!x || x.ally == null || n >= SUPPORT_MAX) return;
      var tid = String(x.k || ''), t = T.BY[tid]; if (!t || !t.ally || !T.knows(c, tid)) return;
      var M = ms.filter(function (m) { return String(m.id) === String(x.ally) && String(m.id) !== String(c.id); })[0]; if (!M) return;
      if (near && !near(M)) return;
      n++; by[tid] = (by[tid] || 0) + 1;
    });
    if (!isOwner(c)) Object.keys(by).forEach(function (tid) { T.gain(c, tid, T.worth(c, tid, 0.2 * by[tid])); });
    k.supp = (k.supp || 0) + n;
    return { n: n, by: by };
  }

  /* ───── the Rootwarden ───── */
  function bossSrc(L, hp) {
    var m = SYS().monster(BOSS.mon, clamp(L | 0, 1, 999), 'boss', 0);
    m.fam = 'ents'; m.boss = BOSS.id; if (hp) m.st.hp = Math.round(hp);
    return m;
  }
  // a skill descriptor for one log entry, from the caster's own row (the same reading checkFight uses)
  function descOf(c, x) {
    var T = TECH(), tid = x.k != null ? String(x.k) : typeof x.s === 'string' && /^t:/.test(x.s) ? x.s.slice(2) : null;
    if (tid != null) { if (!T.knows(c, tid)) return null; var sk = SYS().skills(c).filter(function (s) { return s.id === 't:' + tid; })[0]; return sk || T.skill(c, tid); }
    if (x.s != null) return SYS().skills(c).filter(function (s) { return s.id === String(x.s); })[0] || null;
    if (x.w != null) return ITEMS() ? ITEMS().strike(c, String(x.w)) : null;
    return null;
  }
  function hitOn(c, s, foe) { if (!s || s.self || s.heal || s.kind === 'sense' || s.kind === 'move' || s.kind === 'guard') return 0; return SYS().expectedHit(c, s, foe, { terrain: D.zoneTerrain.heart || 'forest' }); }
  function healOf(c, s) { if (!s || !s.heal) return 0; return SYS().expectedHit(c, Object.assign({}, s, { self: 1 }), c); }
  function dpsOf(c, foe) { // the best steady damage a soul can do to it: best hit over its cast and recovery time
    var st = SYS().stats(c), best = 0;
    SYS().skills(c).forEach(function (s) { if (s.hold || (s.soul && s.soul > 0.05)) return; var h = hitOn(c, s, foe); if (h > 0) best = Math.max(best, h / ((SYS().RT.gcdMs(st.agi) + SYS().RT.castMs(s)) / 1000)); });
    return best;
  }
  function bossHp(ms, L) {
    var foe = bossSrc(L), d = ms.map(function (m) { return dpsOf(m, foe); }), sum = d.reduce(function (a, b) { return a + b; }, 0), mean = sum / Math.max(1, d.length);
    return Math.round(BOSS.hpSecs * Math.max(sum, 3 * mean));
  }
  /* its great moves, in order: the same list on every client and on the server (seeded) */
  function schedule(inst) {
    var r = rng(inst.seed), out = [], t = BOSS.first, kinds = ['slam', 'charge', 'grab'], ids = inst.members.slice(), last = null;
    while (t < BOSS.tMax) {
      var kd = kinds[Math.floor(r() * 3)]; if (kd === last && r() < 0.6) kd = kinds[(kinds.indexOf(kd) + 1) % 3]; last = kd;
      var ev = { t: Math.round(t), type: kd, wind: BOSS[kd].wind, tgt: kd === 'slam' ? null : ids[Math.floor(r() * ids.length)] };
      out.push(ev);
      t += BOSS[kd].wind + (kd === 'grab' ? BOSS.grab.hold : 0) + BOSS.gap[0] + r() * (BOSS.gap[1] - BOSS.gap[0]);
    }
    return out;
  }
  // the moment it strikes (the telegraph runs from t − wind to t)
  function strikeAt(ev) { return ev.t; }

  /* clean a client's log: only well-formed entries, in time order */
  function cleanLog(list, dur) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 1200).filter(function (x) { return x && typeof x === 'object' && +x.t >= 0 && +x.t <= dur + 1000 && (x.k != null || x.s != null || x.w != null); })
      .map(function (x) { var o = { t: Math.round(+x.t) }; if (x.k != null) o.k = String(x.k).slice(0, 40); if (x.s != null) o.s = String(x.s).slice(0, 40); if (x.w != null) o.w = String(x.w).slice(0, 40);
        if (x.ally != null) o.ally = String(x.ally).slice(0, 64); if (x.hold != null) o.hold = clamp(+x.hold || 0, 0, 120000); return o; })
      .sort(function (a, b) { return a.t - b.t; });
  }

  /* the browser's side: drop what checkFight would refuse (too fast, no mana) so one stray roll cannot void a whole fight */
  function trimLog(c, list) {
    var st = SYS().stats(c), gcd = SYS().RT.gcdMs(st.agi), mp = st.mp, last = null, out = [], owner = isOwner(c);
    list.forEach(function (x) {
      var s = descOf(c, x); if (!s) return;
      var hold = s.hold ? (s.mps || 0) * clamp(+x.hold || 0, 0, 120000) / 1000 : 0, cost = s.soul ? 0 : (s.mp || 0) + hold, m2 = mp;
      if (last !== null) { if (x.t - last.t < (gcd + SYS().RT.castMs(last.s)) * 0.86 || x.t - last.t < (gcd + SYS().RT.castMs(s)) * 0.86) return; m2 = Math.min(st.mp, mp + (x.t - last.t) / 1000 * SYS().RT.mpRegen(st.mp)); }
      if (!owner && m2 + 0.5 < cost * 0.95) return;
      mp = m2 - cost; last = { t: x.t, s: s }; out.push(x);
    });
    return out;
  }

  /* the fight, replayed: every member's checked log against the boss's schedule. Deterministic. */
  function simulate(inst, logs) {
    var foe = bossSrc(inst.L, inst.hp), B = BOSS, evs = schedule(inst), P = {}, order = [];
    inst.members.forEach(function (id) {
      var L = logs[id], c = L && L.c, list = (L && L.list) || [];
      if (!c) { P[id] = { id: id, absent: true, hp: 0, max: 1, fell: 0, dealt: 0, healed: 0, taken: 0 }; return; }
      var max = SYS().stats(c).hp, holds = [], dodges = [], acts = [];
      list.forEach(function (x) {
        var s = descOf(c, x); if (!s) return;
        var tid = s.tech || x.k;
        if (x.hold != null && s.hold) { holds.push({ k: tid, from: x.t, to: x.t + x.hold }); return; }
        if (tid === 'dodge' || tid === 'spring') { dodges.push(x.t); return; }
        if (s.heal) { acts.push({ t: x.t, who: id, heal: healOf(c, s), to: x.ally != null ? String(x.ally) : id, tid: tid }); return; }
        var dmg = hitOn(c, s, foe), stun = (s.fx || []).some(function (f) { return f === 'stun' || f === 'freeze' || f === 'shock'; });
        if (dmg > 0 || stun) acts.push({ t: x.t, who: id, dmg: dmg, stun: stun });
      });
      P[id] = { id: id, c: c, max: max, hp: max, fell: null, holds: holds, dodges: dodges, dealt: 0, healed: 0, taken: 0, guarded: 0, freed: 0 };
      order.push(id); P[id].acts = acts;
    });
    var all = [];
    order.forEach(function (id) { P[id].acts.forEach(function (a) { all.push({ t: a.t, a: a }); }); });
    evs.forEach(function (e) { all.push({ t: e.t, ev: e, pri: 0 }); });
    for (var tb = 5000; tb < B.tMax; tb += B.swipe) all.push({ t: tb, blow: true });
    all.sort(function (a, b) { return a.t - b.t || (a.ev ? -1 : b.ev ? 1 : 0); });
    var hp = inst.hp, stagger = -1, grab = null, out = { win: false, t: null, log: [] };
    var alive = function (id, t) { var p = P[id]; return p && !p.absent && (p.fell == null || p.fell > t); };
    var holding = function (p, t, ks) { return p.holds.filter(function (h) { return h.from <= t && h.to >= t && ks.indexOf(h.k) >= 0; })[0]; };
    var dodged = function (p, t, w) { return p.dodges.some(function (d) { return d >= t + w[0] && d <= t + w[1]; }); };
    var hurt = function (p, t, share) { if (!alive(p.id, t) || share <= 0) return; var d = p.max * share; p.hp -= d; p.taken += d; if (p.hp <= 0) { p.fell = t; out.log.push({ t: t, fell: p.id }); } };
    var guardShare = function (p, t) { var g = holding(p, t, Object.keys(B.guard)); return g ? B.guard[g.k] : 1; };
    var endGrab = function (t, freed) { if (!grab) return; var p = P[grab.id]; hurt(p, t, B.grab.dps * Math.max(0, t - grab.t) / 1000); if (freed) { p.freed++; out.log.push({ t: t, freed: grab.id }); } grab = null; };
    for (var i = 0; i < all.length && hp > 0; i++) {
      var x = all[i], t = x.t;
      if (t > B.tMax) break;
      if (grab && t >= grab.until) endGrab(grab.until, false);
      if (x.a) {
        var a = x.a, p = P[a.who];
        if (!alive(a.who, t) || (grab && grab.id === a.who && t >= grab.t)) continue; // the held cannot act
        if (a.heal) { var q = P[a.to]; if (q && alive(a.to, t)) { var hv = Math.min(a.heal, q.max - q.hp); q.hp += hv; p.healed += hv; } continue; }
        var dm = a.dmg * (t <= stagger ? B.charge.bonus : 1); hp -= dm; p.dealt += dm;
        if (grab && a.who !== grab.id) { grab.cut += dm; if (grab.cut >= inst.hp * B.grab.free || a.stun) endGrab(t, true); }
        if (hp <= 0) { out.win = true; out.t = t; }
        continue;
      }
      var liv = order.filter(function (id) { return alive(id, t); }); if (!liv.length) break;
      if (x.blow) { // its ordinary blow: the guard takes it, else whoever has hurt it most
        if (grab) continue;
        var gd = liv.filter(function (id) { return holding(P[id], t, BOSS.roles.guard); })[0];
        var tg = gd || liv.slice().sort(function (u, v) { return P[v].dealt - P[u].dealt; })[0], pt = P[tg];
        if (!dodged(pt, t, B.blow.dodge)) hurt(pt, t, B.blow.dmg * guardShare(pt, t));
        continue;
      }
      var ev = x.ev;
      if (ev.type === 'slam') liv.forEach(function (id) { var p2 = P[id]; if (grab && grab.id === id) return; if (!dodged(p2, t, B.slam.dodge)) hurt(p2, t, B.slam.dmg * guardShare(p2, t)); });
      else if (ev.type === 'charge') {
        var guard = liv.filter(function (id) { return holding(P[id], t, BOSS.roles.guard); }).sort(function (u, v) { return (holding(P[v], t, ['brace']) ? 1 : 0) - (holding(P[u], t, ['brace']) ? 1 : 0); })[0];
        if (guard) { var gp = P[guard]; hurt(gp, t, holding(gp, t, ['brace']) ? B.charge.stopBrace : B.charge.stopBlock); gp.guarded++; stagger = t + B.charge.stagger; out.log.push({ t: t, stopped: guard }); }
        else liv.forEach(function (id) { var p3 = P[id]; if (!dodged(p3, t, B.slam.dodge)) hurt(p3, t, String(id) === String(ev.tgt) ? B.charge.dmg : B.charge.side); });
      } else if (ev.type === 'grab') {
        var tgt = alive(ev.tgt, t) ? ev.tgt : liv[0], pg = P[tgt];
        if (dodged(pg, t, B.slam.dodge)) out.log.push({ t: t, slipped: tgt });
        else grab = { id: tgt, t: t, until: t + B.grab.hold, cut: 0 };
      }
    }
    if (grab) endGrab(Math.min(grab.until, out.t || grab.until), false);
    if (out.win && !order.some(function (id) { return alive(id, out.t); })) out.win = false;
    out.hpLeft = Math.max(0, Math.round(hp)); out.hp = inst.hp;
    out.members = {};
    inst.members.forEach(function (id) { var p = P[id]; out.members[id] = { dealt: Math.round(p.dealt || 0), healed: Math.round(p.healed || 0), taken: Math.round(p.taken || 0), fell: p.fell, guarded: p.guarded || 0, freed: p.freed || 0, absent: !!p.absent }; });
    return out;
  }

  /* the live instance on the leader's row (or null) */
  function liveBoss(L, now) { var b = L && kit(L).boss; return b && now - b.at < BOSS.tMax + BOSS.grace ? b : null; }

  /* ───── actions ───── */
  function status(c, rows, now) {
    var ms = members(c, rows), k = kit(c);
    if (!ms) return { party: null, max: MAX, roles: rolesOf(c) };
    var L = ms[0], lp = kit(L).party, b = liveBoss(L, now);
    var o = { party: { id: lp.id, lead: L.id, members: ms.map(function (m) { return pub(m, L); }),
      inv: isLead(c) ? (lp.inv || []).filter(function (x) { return now - x.at < INV_MS && !ms.some(function (m) { return String(m.id) === String(x.id); }); }).map(function (x) { return { id: x.id, alias: x.alias, at: x.at }; }) : [] },
      max: MAX, now: now, lair: LAIR };
    var have = {}; ms.forEach(function (m) { rolesOf(m).forEach(function (r) { have[r] = 1; }); });
    o.missing = ['healer', 'guard', 'striker'].filter(function (r) { return !have[r]; });
    if (b) o.boss = { id: b.id, at: b.at, seed: b.seed, L: b.L, hp: b.hp, members: b.members, lead: L.id, logged: ms.filter(function (m) { var bl = kit(m).bossLog; return bl && bl.id === b.id; }).map(function (m) { return m.id; }) };
    return o;
  }
  function tidy(c, rows, now) { // the caller's own row agrees with the leader's again
    var k = kit(c), p = k.party; if (!p) return null;
    var ms = members(c, rows);
    if (!ms) { k.party = null; return 'gone'; }
    var ids = ms.map(function (m) { return String(m.id); });
    if (isLead(c)) {
      p.members = ids.filter(function (id) { return id !== String(c.id); });
      p.inv = (p.inv || []).filter(function (x) { return now - x.at < INV_MS && ids.indexOf(String(x.id)) < 0; });
    } else { // who to load next time: everyone the leader's row lists (they are checked one by one when loaded)
      var lp = kit(ms[0]).party;
      p.mates = uniq([ms[0].id].concat(lp.members || [], (lp.inv || []).map(function (x) { return x.id; }))).filter(function (id) { return id !== String(c.id); }).slice(0, 8);
    }
    return null;
  }

  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {}, ROWS = root.ELY_ACT_ROWS = root.ELY_ACT_ROWS || {};
  var HOOKS = root.ELY_ACT_HOOKS = root.ELY_ACT_HOOKS || [];
  ['party', 'partyInvite', 'partyAccept', 'partyLeave', 'partyKick', 'support', 'bossStart', 'bossLog', 'bossClaim', 'resolve'].forEach(function (a) { ROWS[a] = rowsFor; });
  COOL.party = 1.5; COOL.partyInvite = 1.5; COOL.partyAccept = 1; COOL.partyKick = 1; COOL.support = 6; COOL.bossStart = 4; COOL.bossLog = 1; COOL.bossClaim = 1;

  EXT.party = function (c, k, a, ctx, tl) { // status; with x, z: a position fix; and the shares of mates' kills you were there for
    var now = tl.now, rows = ctx.rows || {}, gone = tidy(c, rows, now), res = {};
    if (a.x != null && a.z != null) res.fixed = fix(c, a.x, a.z, now);
    var ms = members(c, rows);
    if (ms) { var sh = claimShares(c, ms, now); if (sh.length) res.shares = sh; }
    if (gone) res.gone = true;
    return Object.assign(res, status(c, rows, now));
  };
  EXT.partyInvite = function (c, k, a, ctx, tl) {
    var now = tl.now, rows = ctx.rows || {}, to = String(a.to || ''), T = rows[to];
    if (!T || to === String(c.id)) tl.fail('No one by that name to invite.');
    tidy(c, rows, now);
    if (k.party && !isLead(c)) tl.fail('Only the party’s leader invites.');
    var tp = kit(T).party; // their own row names a party that is not ours (and is more than an unanswered invitation of their own)
    if (tp && !(k.party && tp.id === k.party.id) && !(String(tp.lead) === String(T.id) && !(tp.members || []).length)) tl.fail(T.alias + ' is already in a party.');
    if (!k.party) k.party = { id: c.id + ':' + now.toString(36), lead: String(c.id), at: now, members: [], inv: [] };
    var p = k.party, ms = members(c, rows) || [c];
    if (ms.some(function (m) { return String(m.id) === to; })) tl.fail(T.alias + ' is already with you.');
    p.inv = (p.inv || []).filter(function (x) { return now - x.at < INV_MS && String(x.id) !== to; });
    if (ms.length + p.inv.length >= MAX) tl.fail('A party is ' + MAX + ' at most.');
    p.inv.push({ id: to, alias: T.alias, at: now });
    return { invited: { id: to, alias: T.alias }, party: status(c, rows, now).party };
  };
  EXT.partyAccept = function (c, k, a, ctx, tl) {
    var now = tl.now, rows = ctx.rows || {}, from = String(a.from || ''), L = rows[from];
    if (!L || !isLead(L)) tl.fail('That party is gone.');
    var inv = (kit(L).party.inv || []).filter(function (x) { return String(x.id) === String(c.id) && now - x.at < INV_MS; })[0];
    if (!inv) tl.fail('That invitation has lapsed.');
    var ms = members(L, rows) || [L];
    if (ms.filter(function (m) { return String(m.id) !== String(c.id); }).length >= MAX) tl.fail('That party is full.');
    if (k.party && isLead(c) && (members(c, rows) || []).length > 1) tl.fail('Leave your own party first.');
    var ml = kit(L).party;
    k.party = { id: ml.id, lead: String(L.id), at: now, mates: ms.map(function (m) { return String(m.id); }).filter(function (id) { return id !== String(c.id); }) };
    k.bossLog = null;
    var r2 = Object.assign({}, rows); r2[c.id] = c;
    return Object.assign({ joined: { lead: L.alias } }, status(c, r2, now));
  };
  EXT.partyLeave = function (c, k, a, ctx, tl) {
    if (!k.party) tl.fail('You are in no party.');
    var lead = isLead(c); k.party = null;
    return { left: true, disbanded: lead, party: null };
  };
  EXT.partyKick = function (c, k, a, ctx, tl) {
    if (!isLead(c)) tl.fail('Only the leader can ask someone to go.');
    var id = String(a.id || ''); if (id === String(c.id)) tl.fail('Leave instead.');
    var p = k.party, before = (p.members || []).length + (p.inv || []).length;
    p.members = (p.members || []).filter(function (x) { return String(x) !== id; }); p.inv = (p.inv || []).filter(function (x) { return String(x.id) !== id; });
    if ((p.members.length + p.inv.length) === before) tl.fail('They are not with you.');
    return Object.assign({ kicked: id }, status(c, ctx.rows || {}, tl.now));
  };
  /* support given outside a fight: a short batch of ally casts, checked like a fight's log */
  EXT.support = function (c, k, a, ctx, tl) {
    var now = tl.now, rows = ctx.rows || {}, ms = members(c, rows); if (!ms || ms.length < 2) tl.fail('Support is for your party.');
    var since = k.suppAt ? now - k.suppAt : 60000, dur = clamp(+a.dur || 0, 0, Math.min(60000, since));
    var casts = cleanLog(a.casts, dur).filter(function (x) { return x.ally != null; }).slice(0, 40);
    if (!casts.length) tl.fail('No support to tell of.');
    root.ELY_ACT.checkFight(c, { foe: bossSrc(c.level), zone: 'city' }, casts, dur, false); // spacing, mana, the technique known (throws if not)
    k.suppAt = now;
    var here = recent(c, now, 60000);
    var sc = supportCredit(c, k, casts, ms, now, function (M) { var f = recent(M, now, 60000); return here && f && Math.hypot(f.x - here.x, f.z - here.z) <= NEAR; });
    return { support: sc.n, by: sc.by };
  };
  EXT.bossStart = function (c, k, a, ctx, tl) {
    var now = tl.now, rows = ctx.rows || {}; tidy(c, rows, now);
    if (!isLead(c)) tl.fail(k.party ? 'Only the leader can wake it.' : 'The Rootwarden will not wake for one soul alone. Gather a party.');
    if (k.boss && now - k.boss.at < BOSS.every) tl.fail('It has only just settled. It wakes again in ' + Math.ceil((k.boss.at + BOSS.every - now) / 60000) + ' min.');
    if (a.x != null) fix(c, a.x, a.z, now);
    var ms = members(c, rows) || [c];
    var at = function (M) { var f = recent(M, now, 30000); return f && Math.hypot(f.x - LAIR.x, f.z - LAIR.z) <= LAIR.r + 20; };
    if (!at(c)) tl.fail('Stand in ' + LAIR.name + ', at the foot of the great tree, to wake it.');
    var here = ms.filter(at);
    if (here.length < 2) tl.fail('It will not wake for one soul alone: at least two of your party must stand in the hollow.');
    var L = Math.round(here.reduce(function (s, m) { return s + Math.min(m.level, 999); }, 0) / here.length) + 2;
    var b = k.boss = { id: BOSS.id + ':' + now.toString(36), at: now, seed: hash(c.id + ':' + now) ^ (tl.rnd() * 4294967296 >>> 0), L: L, members: here.map(function (m) { return String(m.id); }) };
    b.hp = bossHp(here, L);
    k.bossLog = null;
    return { boss: { id: b.id, at: b.at, seed: b.seed, L: b.L, hp: b.hp, members: b.members, lead: c.id }, now: now };
  };
  function bossFrom(c, rows, a, now, tl) {
    var lead = String(a.lead || (kit(c).party || {}).lead || ''), L = lead === String(c.id) ? c : rows[lead];
    var b = liveBoss(L, now); if (!b || (a.id && b.id !== a.id)) tl.fail('That fight is over.');
    if (b.members.indexOf(String(c.id)) < 0) tl.fail('You were not in the hollow when it woke.');
    return { L: L, b: b };
  }
  EXT.bossLog = function (c, k, a, ctx, tl) { // your own part of the fight: checked against your own row, kept on it
    var now = tl.now, rows = ctx.rows || {}, f = bossFrom(c, rows, a, now, tl), b = f.b;
    if ((k.bossLog || {}).id === b.id) tl.fail('Your part of that fight is already told.');
    if (now > b.at + BOSS.tMax + BOSS.grace) tl.fail('Too late to tell it.');
    var dur = clamp(+a.dur || 0, 0, Math.min(BOSS.tMax, now - b.at + 3000)), list = cleanLog(a.casts, dur);
    var chk = root.ELY_ACT.checkFight(c, { foe: bossSrc(b.L, b.hp), zone: 'heart' }, list, dur, false);
    k.bossLog = { id: b.id, at: now, dur: dur, list: list };
    if (!tl.owner) { Object.keys(chk.used).forEach(function (id) { SYS().skillXp(c, id, chk.used[id] * SYS().skNeed(SYS().skLv(c, id)) / 10); }); }
    var ms = members(c, rows) || [c];
    var sc = supportCredit(c, k, list, ms, now, function (M) { return b.members.indexOf(String(M.id)) >= 0; });
    return { logged: b.id, entries: list.length, dealt: Math.round(Math.min(chk.dmg, b.hp)), support: sc.n };
  };
  EXT.bossClaim = function (c, k, a, ctx, tl) { // the win is decided from everyone's logs together; you take only your own reward
    var now = tl.now, rows = ctx.rows || {}, f = bossFrom(c, rows, a, now, tl), b = f.b;
    var got = k.bossGot = k.bossGot || []; if (got.indexOf(b.id) >= 0) tl.fail('You have had your share of that fight.');
    var logs = {}, missing = [];
    b.members.forEach(function (id) { var M = String(id) === String(c.id) ? c : String(id) === String(f.L.id) ? f.L : rows[id], bl = M && kit(M).bossLog;
      if (bl && bl.id === b.id) logs[id] = { c: M, list: bl.list }; else missing.push(id); });
    if (missing.length && now < b.at + BOSS.tMax + BOSS.grace) return { waiting: missing, logged: Object.keys(logs) };
    if (!logs[c.id]) tl.fail('Tell your part of the fight first.');
    var sim = simulate(b, logs), me = sim.members[c.id];
    got.push(b.id); while (got.length > 20) got.shift();
    var out = { win: sim.win, t: sim.t, hpLeft: sim.hpLeft, hp: sim.hp, members: sim.members, you: me };
    if (!sim.win) return out;
    if (me.fell != null && me.dealt + me.healed === 0 && !me.guarded) return Object.assign(out, { note: 'You fell before you could help.' });
    if (tl.owner) return out;
    if (k.bossWon && now - k.bossWon < BOSS.rewardEvery) return Object.assign(out, { note: 'The hollow gives nothing more today: you were rewarded for it ' + Math.round((now - k.bossWon) / 60000) + ' min ago.' });
    k.bossWon = now; k.wardens = (k.wardens || 0) + 1;
    var xp = SYS().addXp(c, Math.max(SYS().huntXp(c, b.L, 'boss'), SYS().needAt(c.level) * 0.5) * (1 + SYS().titleBuff(c, 'allXp')));
    var man = Math.round(40 + b.L * 6); c.manicules = (c.manicules || 0) + man;
    var mat = D.materials.ents || 'heartwood'; k.mats[mat] = (k.mats[mat] || 0) + 6;
    k.g = k.g || {}; k.g.boss = (k.g.boss || 0) + 1; // counts toward the bottleneck like any boss at your level
    // the roles you played are mastery too
    var T = TECH();
    if (me.guarded) BOSS.roles.guard.forEach(function (id) { if (T.knows(c, id)) T.gain(c, id, T.worth(c, id, 0.5 * me.guarded)); });
    var title = !(k.titles || []).some(function (x) { return x.id === BOSS.title.id; });
    if (title) { k.titles = (k.titles || []).concat([BOSS.title]); if ((k.everTitles || []).indexOf(BOSS.title.id) < 0) (k.everTitles = k.everTitles || []).push(BOSS.title.id); }
    return Object.assign(out, { reward: { xp: xp.gained, capped: xp.capped, manicules: man, mat: mat, n: 6, title: title ? BOSS.title.name : null } });
  };

  /* hunts: where the beast stood (for sharing), and support entries in the log */
  HOOKS.push({
    before: function (c, k, action) { if (action === 'resolve' && k.enc) return JSON.parse(JSON.stringify({ id: k.enc.id, kind: k.enc.kind, x: k.enc.x, z: k.enc.z, foe: { level: k.enc.foe.level, monster: k.enc.foe.monster } })); return null; },
    after: function (c, k, action, a, ctx, res, pre, tl) {
      if (action === 'engage' && a.kind === 'hunt' && k.enc && k.enc.kind === 'hunt') { // the server's own spawn list says where it stood
        var sp = ((k.scout || {}).list || []).filter(function (x) { return x.id === a.spawn; })[0]; if (sp) { k.enc.x = sp.x; k.enc.z = sp.z; }
      }
      if (action !== 'resolve' || !pre || !k.party) return;
      var rows = ctx.rows || {}, ms = members(c, rows); if (!ms) return;
      if (res.result === 'win' && pre.kind === 'hunt') { var kr = noteKill(c, pre, tl.now); if (kr) res.shared = ms.length - 1; }
      var casts = Array.isArray(a.casts) ? a.casts : [];
      if (casts.some(function (x) { return x && x.ally != null; })) {
        var sc = supportCredit(c, k, casts, ms, tl.now, function (M) { var f = recent(M, tl.now, 60000), h = recent(c, tl.now, 60000); return !h || !f || Math.hypot(f.x - h.x, f.z - h.z) <= NEAR * 2; });
        if (sc.n) res.support = sc.n;
      }
    }
  });
  /* the Rootbreaker title survives the title refresh (titles are recomputed from the roster) */
  if (SYS() && !SYS().__partyTitles) {
    var orig = SYS().titles;
    SYS().titles = function (c, roster) { var t = orig(c, roster); if ((kit(c).wardens || 0) > 0 && !isOwner(c)) t.push(BOSS.title); return t; };
    SYS().__partyTitles = true;
  }

  root.ELY_PARTY = { MAX: MAX, LAIR: LAIR, BOSS: BOSS, INV_MS: INV_MS, NEAR: NEAR, members: members, valid: valid, inParty: inParty, rowsFor: rowsFor, rolesOf: rolesOf,
    status: status, schedule: schedule, simulate: simulate, bossSrc: bossSrc, bossHp: bossHp, descOf: descOf, hitOn: hitOn, healOf: healOf, cleanLog: cleanLog,
    wasNear: wasNear, fix: fix, trimLog: trimLog, strikeAt: strikeAt, rng: rng };
})(typeof window !== 'undefined' ? window : globalThis);
