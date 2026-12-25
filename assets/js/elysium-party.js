/* Elysium parties (v6): up to four souls walking together, and support that counts. "The game should be enjoyed with a party which should have a healer as well as all types of people."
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
   takes a short batch of them, checked like a fight (spacing, mana, the technique known). */
(function (root) {
  'use strict';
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

  function kit(c) { return SYS().kit(c); }
  function isOwner(c) { return SYS().isOwner(c); }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { x = x == null ? '' : String(x); if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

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
    if (Array.isArray(a.ids)) ids = ids.concat(a.ids.slice(0, MAX));
    return uniq(ids).filter(function (id) { return id !== String(c.id); }).slice(0, 10);
  }

  /* ───── roles: what each member can do for the others ───── */
  function rolesOf(c) {
    var T = TECH(), r = [];
    if (T.LIST.some(function (t) { return t.ally && T.knows(c, t.id); })) r.push('healer');
    if (['block', 'brace', 'mana-shield'].some(function (id) { return T.knows(c, id); })) r.push('guard');
    if (T.LIST.some(function (t) { return (t.kind === 'strike' || t.kind === 'spell') && t.id !== 'punch' && T.knows(c, t.id); })) r.push('striker');
    if (!r.length) r.push('novice');
    return r;
  }
  function pub(M, L) { return { id: M.id, alias: M.alias, level: M.level, species: M.species, affinity: M.affinity, school2: M.school2 || null, lead: String(M.id) === String(L.id), roles: rolesOf(M), look: (M.kit || {}).look || null }; }

  /* ───── the position track ───── */
  function fix(c, x, z, now) {
    var k = kit(c); x = +x; z = +z;
    if (!isFinite(x) || !isFinite(z) || Math.abs(x) > 17000 || Math.abs(z) > 17000) return false;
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
    var h = recent(c, now, 45000); if (h && Math.hypot(h.x - e.x, h.z - e.z) < 140) { e.x = h.x; e.z = h.z; } // v32: where you fought it, not where it was born: they come a long way to meet you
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

  function yard(L) { var m = SYS().monster({ name: 'Straw', moves: [['Stand', 0]], school: 'Kinetic' }, clamp(L | 0, 1, 999), 'normal', 0); return m; } // nobody in particular: support is checked against it

  /* clean a client's log: only well-formed entries, in time order */
  function cleanLog(list, dur) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 1200).filter(function (x) { return x && typeof x === 'object' && +x.t >= 0 && +x.t <= dur + 1000 && (x.k != null || x.s != null || x.w != null); })
      .map(function (x) { var o = { t: Math.round(+x.t) }; if (x.k != null) o.k = String(x.k).slice(0, 40); if (x.s != null) o.s = String(x.s).slice(0, 40); if (x.w != null) o.w = String(x.w).slice(0, 40);
        if (x.ally != null) o.ally = String(x.ally).slice(0, 64); if (x.hold != null) o.hold = clamp(+x.hold || 0, 0, 120000); return o; })
      .sort(function (a, b) { return a.t - b.t; });
  }

  /* ───── actions ───── */
  function status(c, rows, now) {
    var ms = members(c, rows), k = kit(c);
    if (!ms) return { party: null, max: MAX, roles: rolesOf(c) };
    var L = ms[0], lp = kit(L).party;
    var o = { party: { id: lp.id, lead: L.id, members: ms.map(function (m) { return pub(m, L); }),
      inv: isLead(c) ? (lp.inv || []).filter(function (x) { return now - x.at < INV_MS && !ms.some(function (m) { return String(m.id) === String(x.id); }); }).map(function (x) { return { id: x.id, alias: x.alias, at: x.at }; }) : [] },
      max: MAX, now: now };
    var have = {}; ms.forEach(function (m) { rolesOf(m).forEach(function (r) { have[r] = 1; }); });
    o.missing = ['healer', 'guard', 'striker'].filter(function (r) { return !have[r]; });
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
  ['party', 'partyInvite', 'partyAccept', 'partyLeave', 'partyKick', 'support', 'resolve'].forEach(function (a) { ROWS[a] = rowsFor; });
  COOL.party = 1.5; COOL.partyInvite = 1.5; COOL.partyAccept = 1; COOL.partyKick = 1; COOL.support = 6;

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
    root.ELY_ACT.checkFight(c, { foe: yard(c.level), zone: 'city' }, casts, dur, false); // spacing, mana, the technique known (throws if not)
    k.suppAt = now;
    var here = recent(c, now, 60000);
    var sc = supportCredit(c, k, casts, ms, now, function (M) { var f = recent(M, now, 60000); return here && f && Math.hypot(f.x - here.x, f.z - here.z) <= NEAR; });
    return { support: sc.n, by: sc.by };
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
root.ELY_PARTY = { MAX: MAX, INV_MS: INV_MS, NEAR: NEAR, members: members, valid: valid, inParty: inParty, rowsFor: rowsFor, rolesOf: rolesOf, status: status, cleanLog: cleanLog, wasNear: wasNear, fix: fix };
})(typeof window !== 'undefined' ? window : globalThis);
