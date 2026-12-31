/* Elysium — a small web RPG. Online via Supabase when configured, otherwise an offline realm in this browser. */
(function () {
  'use strict';
  var CFG = window.ELY || {};
  var OWNER = 'i de bez';
  var isOwner = function (alias) { return String(alias || '').toLowerCase() === OWNER; };
  var ALIAS_RE = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$/;
  var MIN_PW = 8;

  /* ───────────── game rules live in elysium-sys.js; this file is the interface ───────────── */
  var D = window.ELY_DATA, SCH = D.schools, SYS = window.ELY_SYS, LOOK = window.ELY_LOOK;
  var ACT = window.ELY_ACT, PHYS = window.ELY_PHYS;
  var GOD_LOOK = { skin: '#fff6d6', hair: 'none', hairCol: '#ffc53d', eyes: 'glow', eyeCol: '#ffc53d', outfit: 'monk', outCol: '#fffaf0', trim: '#ffc53d', mark: 'sigil', acc: 'circlet', hab: 'grove' };

  var hash = ACT.hash, schoolSkills = ACT.schoolSkills, validPick = ACT.validPick;
  function guard(c) { return ACT.guard(c); }
  function lookOf(c) { if (isOwner(c.alias) && !(c.kit && c.kit.look)) return GOD_LOOK; return (c.kit && c.kit.look) || LOOK.auto(c.alias, c.species); }

  function genPassword(n) {
    var set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#$%&*+-=?@^_~:;.,()[]{}<>';
    var out = '', buf = new Uint32Array(n);
    crypto.getRandomValues(buf);
    for (var i = 0; i < n; i++) out += set[buf[i] % set.length];
    return out;
  }

  /* ───────────── realms (backends) ───────────── */
  function hex(s) { return Array.from(new TextEncoder().encode(s)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function unhex(h) { var a = []; for (var i = 0; i < h.length; i += 2) a.push(parseInt(h.substr(i, 2), 16)); return new TextDecoder().decode(new Uint8Array(a)); }
  var emailFor = function (alias) { return 'e' + hex(alias.toLowerCase()) + '@elysium.zebedi.co.uk'; };

  function OnlineRealm(sb) {
    this.mode = 'online';
    var self = this;
    function err(e) { if (e) throw new Error(e.message || String(e)); }
    this.session = async function () {
      var r = await sb.auth.getSession(); var u = r.data.session && r.data.session.user;
      if (!u) return null;
      var q = await sb.from('characters').select('*').eq('id', u.id).maybeSingle(); err(q.error);
      return q.data || { id: u.id, pending: true, alias: unhex((u.email || '').slice(1).split('@')[0]) };
    };
    this.aliasFree = async function (alias) {
      var q = await sb.from('characters').select('id').ilike('alias', alias.replace(/[%_\\]/g, '\\$&')).limit(1); err(q.error);
      return !q.data.length;
    };
    this.signUp = async function (alias, pw, pick) {
      if (!(await self.aliasFree(alias))) throw new Error('That name is taken.');
      var r = await sb.auth.signUp({ email: emailFor(alias), password: pw }); err(r.error);
      if (!r.data.session) throw new Error('Realm setup: turn off "Confirm email" in Supabase Auth settings.');
      return self.create(r.data.user.id, alias, pick);
    };
    this.world = async function () { var q = await sb.from('world').select('value').eq('key', 'storms').maybeSingle(); return (q.data && q.data.value) || { count: 0 }; };
    this.book = async function () { var q = await sb.from('world').select('value').like('key', 'skill:%').limit(500); return q.error ? [] : q.data.map(function (x) { return x.value; }); };
    this.land = async function (rev, id) { var page = id ? 'realm:' + id : 'realm'; if (rev != null) { var p = await sb.from('world').select('value->rev').eq('key', page).maybeSingle(); if (!p.error && p.data && p.data.rev === rev) return null; } var q = await sb.from('world').select('value').eq('key', page).maybeSingle(); return (q.data && q.data.value) || { rev: 0 }; };
    this.setWorld = async function (v) { var q = await sb.from('world').upsert({ key: 'storms', value: v }); err(q.error); };
    this.create = async function (id, alias, pick) {
      if (!pick.look) pick = Object.assign({}, pick, { look: LOOK.auto(alias, pick.species) });
      return (await self.call('create', { pick: pick })).me;
    };
    // every change to a character is made by the server (Edge Function elysium-act), never by this page
    this.call = async function (action, args) {
      var r = await sb.auth.getSession(), tok = r.data.session && r.data.session.access_token;
      if (!tok) throw new Error('Your session ended. Return again.');
      var res = await fetch(CFG.url + '/functions/v1/elysium-act', { method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok, apikey: CFG.key },
        body: JSON.stringify({ action: action, args: args || {} }) });
      var j = null; try { j = await res.json(); } catch (e) {}
      if (!res.ok || !j || j.error) throw new Error((j && j.error) || 'The realm did not answer. Try again in a moment.');
      return j;
    };
    // one at a time: the world now asks for things by itself (marks, repairs), and two at once would refuse each other
    var turn = Promise.resolve(); this.act = function (me, action, args) { var p = turn.then(function () { return self.call(action, args); }); turn = p.catch(function () {}); return p; };
    this.perish = async function (me) { await self.act(me, 'perish'); await sb.auth.signOut({ scope: 'local' }); };
    this.signIn = async function (alias, pw) {
      var r = await sb.auth.signInWithPassword({ email: emailFor(alias), password: pw });
      if (r.error) throw new Error('That name and password do not match.');
      return self.session();
    };
    this.signOut = async function () { await sb.auth.signOut(); };
    this.characters = async function () { var q = await sb.from('characters').select('*').order('level', { ascending: false }).limit(1000); err(q.error); return q.data; };

    this.threads = async function () {
      var t = await sb.from('posts').select('*').is('thread_id', null).order('created_at', { ascending: false }).limit(200); err(t.error);
      var r = await sb.from('posts').select('thread_id').not('thread_id', 'is', null).limit(5000); err(r.error);
      var n = {}; r.data.forEach(function (x) { n[x.thread_id] = (n[x.thread_id] || 0) + 1; });
      return t.data.map(function (x) { x.replies = n[x.id] || 0; return x; });
    };
    this.thread = async function (id) {
      var t = await sb.from('posts').select('*').eq('id', id).single(); err(t.error);
      var r = await sb.from('posts').select('*').eq('thread_id', id).order('created_at').limit(1000); err(r.error);
      return { thread: t.data, replies: r.data };
    };
    this.post = async function (me, p) { var q = await sb.from('posts').insert({ thread_id: p.thread_id || null, title: p.title || null, body: p.body, author: me.id }); err(q.error); };
    this.remove = async function (id) { var q = await sb.from('posts').delete().eq('id', id); err(q.error); };
    this.gift = async function (target, gift) { var q = await sb.rpc('elysium_gift', { target: target, gift: gift }); err(q.error); };
    this.token = async function () { var r = await sb.auth.getSession(); return r.data.session && r.data.session.access_token; };
    /* v32: many servers. Each is a channel of its own; the lobby is one more, that only knows who is on which. The first keeps the old name */
    this.lobby = function (me, cb, hear) {
      var ch = sb.channel('elysium-lobby', { config: { presence: { key: me.id }, broadcast: { self: false } } }), at = null, up = false; ['say', 'party'].forEach(function (ev) { ch.on('broadcast', { event: ev }, function (m) { if (hear) hear(ev, m.payload); }); });
      ch.on('presence', { event: 'sync' }, function () { var st = ch.presenceState(), L = []; for (var k in st) if (st[k].length) { var p = st[k][st[k].length - 1]; L.push({ id: p.id, alias: p.alias, level: p.level, s: p.s, l: p.l }); } cb(L); });
      ch.subscribe(function (status) { if (status === 'SUBSCRIBED') { up = true; if (at) ch.track(at); else cb([]); } });
      return { at: function (s, l) { at = { id: me.id, alias: me.alias, level: me.level, s: s, l: l }; if (up) ch.track(at); }, send: function (ev, m) { if (up) ch.send({ type: 'broadcast', event: ev, payload: Object.assign({ id: me.id, alias: me.alias }, m) }); }, leave: function () { sb.removeChannel(ch); } };
    };
    this.worldRoom = function (me, cb, srv) { // v33: areaRoom, over Supabase Realtime: one small channel for each square of land
      return areaRoom(me, cb, function (key, ident, on) {
        var ch = sb.channel('ely:' + (srv || 'lantern') + ':' + key, { config: { presence: { key: me.id }, broadcast: { self: false } } }), up = false;
        ch.on('presence', { event: 'sync' }, function () { var st = ch.presenceState(), list = []; for (var k in st) if (st[k].length) list.push(st[k][st[k].length - 1]); on.list(list); });
        ['pos', 'say', 'pvp'].forEach(function (ev) { ch.on('broadcast', { event: ev }, function (m) { on.got(ev, m.payload); }); });
        ch.subscribe(function (status) { up = status === 'SUBSCRIBED'; if (up) ch.track(ident); });
        return { again: function () { if (up) ch.track(ident); }, send: function (ev, m) { if (up) ch.send({ type: 'broadcast', event: ev, payload: m }); }, close: function () { sb.removeChannel(ch); } };
      });
    };
    this.room = function (me, cb) { // live presence + chat over Supabase Realtime; nothing is stored
      var ch = sb.channel('elysium-common-room', { config: { presence: { key: me.id }, broadcast: { self: true } } });
      var info = function (p) { return { id: me.id, alias: me.alias, affinity: me.affinity, species: me.species, level: me.level, look: lookOf(me), pet: (me.kit && me.kit.tamed || [])[0] || null, x: p.x, y: p.y }; };
      ch.on('presence', { event: 'sync' }, function () { var st = ch.presenceState(), list = []; for (var k in st) if (st[k].length) list.push(st[k][st[k].length - 1]); cb.onSync(list); });
      ch.on('broadcast', { event: 'say' }, function (m) { cb.onSay(m.payload); });
      ch.subscribe(function (status) { if (status === 'SUBSCRIBED') ch.track(info(cb.pos)); });
      cb.onSync([info(cb.pos)]);
      return { move: function (p) { ch.track(info(p)); }, say: function (t) { ch.send({ type: 'broadcast', event: 'say', payload: { id: me.id, alias: me.alias, text: t } }); }, leave: function () { sb.removeChannel(ch); } };
    };
  }

  /* v33: the land is far too big for everybody to hear everybody. It is cut into squares 600 m across. You speak into the one you stand in, and listen to that and to any other within 170 m of you.
     So what a person costs depends on who is near them, not on how many are playing; and with nobody near, nothing is sent at all. The more people close by, the less often each of them says where they are.
     open(key, ident, on) joins one square: { send(event, message), close() }; it calls on.list(people) and on.got(event, message) */
  var AREA = 600, EDGE = 170;
  function areaRoom(me, cb, open) {
    var subs = {}, here = null, last = 0, sig = '', ident = { id: me.id, alias: me.alias, species: me.species, level: me.level, look: lookOf(me), affinity: me.affinity }, gone = false;
    function key(x, z) { return Math.floor(x / AREA) + '_' + Math.floor(z / AREA); }
    function reach(x, z, m) { var o = {}; [-m, 0, m].forEach(function (a) { [-m, 0, m].forEach(function (b) { o[key(x + a, z + b)] = 1; }); }); return o; }
    function people() { var o = {}; o[me.id] = ident; Object.keys(subs).forEach(function (k) { subs[k].list.forEach(function (p) { if (p && p.id && p.id !== me.id) o[p.id] = p; }); }); return o; }
    function sync() { if (gone) return; var o = people(); cb.onSync(Object.keys(o).map(function (k) { return o[k]; })); }
    function got(ev, m) { if (gone || !m || m.id === me.id) return; if (ev === 'pos') { var p = people()[m.id]; if (p) cb.onPos(Object.assign({}, p, m)); } else if (ev === 'say') cb.onSay(m); else if (ev === 'pvp' && cb.onPvp) cb.onPvp(m); }
    function join(k) { var q = subs[k] = { list: [], ch: null }; q.ch = open(k, ident, { list: function (L) { if (subs[k] !== q) return; var n = q.list.length; q.list = L; if (L.length > n) sig = ''; sync(); }, got: got }); }
    function walk(x, z) { var k; if (!isFinite(x) || !isFinite(z)) return; here = key(x, z); var want = reach(x, z, EDGE), keep = reach(x, z, EDGE + 90); for (k in want) if (!subs[k]) join(k); for (k in subs) if (!keep[k]) { subs[k].ch.close(); delete subs[k]; sync(); } }
    function near() { return here && subs[here] ? subs[here].list.filter(function (p) { return p.id !== me.id; }).length : 0; }
    function send(ev, m) { if (here && subs[here] && near()) subs[here].ch.send(ev, m); }
    sync();
    return {
      pos: function (p) { walk(p.x, p.z); var n = near(); if (!n) return; var now = Date.now(), s2 = [p.x, p.y, p.z, p.yaw, p.anim, p.hp, p.g].join(), wait = p.fight ? 130 : n < 4 ? 230 : n < 9 ? 480 : n < 21 ? 950 : 1900; if (now - last < (s2 === sig ? 4000 : wait)) return; last = now; sig = s2; subs[here].ch.send('pos', Object.assign({ id: me.id }, p)); },
      pvp: function (m) { send('pvp', Object.assign({}, m, { id: me.id })); }, say: function (t) { var m = { id: me.id, alias: me.alias, text: t }; send('say', m); cb.onSay(m); },
      refit: function (L) { if (!L || JSON.stringify(L) === JSON.stringify(ident.look)) return; ident.look = L; Object.keys(subs).forEach(function (k) { if (subs[k].ch.again) subs[k].ch.again(); }); }, // new clothes: said once to each square
      leave: function () { gone = true; Object.keys(subs).forEach(function (k) { subs[k].ch.close(); }); subs = {}; }, get squares() { return Object.keys(subs); }, get near() { return near(); }
    };
  }

  function OfflineRealm() {
    this.mode = 'offline';
    var K = 'ely.v2.';
    function load(k, d) { try { return JSON.parse(localStorage.getItem(K + k)) || d; } catch (e) { return d; } }
    function store(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) {} }
    async function kdf(pw, salt) {
      var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
      var b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: 600000 }, key, 256);
      return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    }
    var chars = function () { return load('chars', []); };
    var self = this;
    this.session = async function () { var id = load('session', null); return chars().find(function (c) { return c.id === id; }) || null; };
    this.world = async function () { return load('world', { count: 0 }); };
    this.setWorld = async function (v) { store('world', v); };
    this.land = async function (rev, id) { var v = load(id ? 'realm:' + id : 'realm', { rev: 0 }); return rev != null && v.rev === rev ? null : v; };
    this.book = async function () { return load('book', []); };
    this.signUp = async function (alias, pw, pick) {
      var cs = chars();
      if (cs.some(function (c) { return c.alias.toLowerCase() === alias.toLowerCase(); })) throw new Error('That name is taken.');
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var creds = load('creds', {}); creds[alias.toLowerCase()] = { salt: Array.from(salt), hash: await kdf(pw, salt) }; store('creds', creds);
      if (!pick.look) pick = Object.assign({}, pick, { look: LOOK.auto(alias, pick.species) });
      var c = Object.assign(ACT.create(crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), alias, pick), { created_at: new Date().toISOString() });
      cs.push(c); store('chars', cs); store('session', c.id); return c;
    };
    this.signIn = async function (alias, pw) {
      var cr = load('creds', {})[alias.toLowerCase()];
      if (!cr || (await kdf(pw, new Uint8Array(cr.salt))) !== cr.hash) throw new Error('That name and password do not match.');
      var c = chars().find(function (x) { return x.alias.toLowerCase() === alias.toLowerCase(); });
      store('session', c.id); return c;
    };
    this.signOut = async function () { store('session', null); };
    this.perish = async function (me) { store('chars', chars().filter(function (c) { return c.id !== me.id; })); var cr = load('creds', {}); delete cr[me.alias.toLowerCase()]; store('creds', cr); store('session', null); };
    this.characters = async function () { return chars().slice().sort(function (a, b) { return b.level - a.level; }); };
    this.act = async function (me, action, args) {
      var cs = chars(), i = cs.findIndex(function (c) { return c.id === me.id; }); if (i < 0) throw new Error('No such soul.');
      var c = JSON.parse(JSON.stringify(cs[i])), foe = args && args.foe != null ? cs.filter(function (x) { return x.id === args.foe; })[0] : null;
      var rowsFn = window.ELY_ACT_ROWS && window.ELY_ACT_ROWS[action], rows = null; // other souls an action reads (elysium-party.js), read-only
      if (rowsFn) { rows = {}; rowsFn(c, args || {}).forEach(function (id) { var o = cs.filter(function (x) { return String(x.id) === String(id); })[0]; if (o) rows[o.id] = ACT.guard(JSON.parse(JSON.stringify(o))); }); }
      var uses = window.ELY_REALM && window.ELY_REALM.USES[action], page = uses ? window.ELY_REALM.sheet(action, args) : 'realm', realm0 = uses ? load(page, { rev: 0 }) : null, was = uses ? JSON.stringify(realm0) : '';
      var r = ACT.run(c, action, args, { now: Date.now(), world: load('world', { count: 0 }), roster: ACT.ACTIONS_WITH_ROSTER[action] ? cs : null, foe: foe, rows: rows, realm: uses ? realm0 : undefined });
      if (uses) { var now2 = r.realm || realm0; if (JSON.stringify(now2) !== was) { now2.rev = (now2.rev || 0) + 1; store(page, now2); if (page === 'realm') r.res.land = now2; else r.res.sheet = { key: page, value: now2 }; } }
      if (!r.nosave) { cs[i] = r.me; store('chars', cs); }
      if ((action === 'bind' || action === 'attempt') && r.res && r.res.spell && r.res.spell.recipe && window.ELY_WEAVE) { var bk = load('book', []), old = window.ELY_WEAVE.inBook(bk, r.res.spell.recipe), pg = window.ELY_WEAVE.entry(old, r.me, r.res.spell); store('book', bk.filter(function (e) { return e.kind !== pg.kind; }).concat([pg])); r.res.page = pg; }
      return { me: r.me, res: r.res };
    };
    var posts = function () { return load('posts', []); };
    this.threads = async function () {
      var ps = posts();
      return ps.filter(function (p) { return !p.thread_id; }).map(function (t) {
        t.replies = ps.filter(function (p) { return p.thread_id === t.id; }).length; return t;
      }).reverse();
    };
    this.thread = async function (id) {
      var ps = posts();
      return { thread: ps.find(function (p) { return p.id === id; }), replies: ps.filter(function (p) { return p.thread_id === id; }) };
    };
    this.post = async function (me, p) {
      var ps = posts();
      ps.push({ id: (ps.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1), thread_id: p.thread_id || null, title: p.thread_id ? null : p.title, body: p.body, author: me.id, alias: me.alias, created_at: new Date().toISOString() });
      store('posts', ps);
    };
    this.remove = async function (id) { store('posts', posts().filter(function (p) { return p.id !== id && p.thread_id !== id; })); };
    this.gift = async function (target, gift) {
      var cs = chars(), i = cs.findIndex(function (c) { return c.id === target; }); if (i < 0) throw new Error('No such soul.');
      var k = SYS.kit(cs[i]); if (gift === 'eden') k.gifts.eden = true; else k.gifts.godly = (k.gifts.godly || 0) + 1; store('chars', cs);
    };
    this.lobby = function (me, cb, hear) {
      var bc = 'BroadcastChannel' in window ? new BroadcastChannel('ely-lobby') : null, all = {}, at = null, tell = function () { if (bc && at) bc.postMessage(at); }, show = function () { var now = Date.now(); cb(Object.keys(all).filter(function (k) { return now - all[k].t < 7000; }).map(function (k) { return all[k]; })); };
      if (bc) bc.onmessage = function (e) { var d = e.data || {}; if (d.ask) return tell(); if (d.ev) { if (hear) hear(d.ev, d.m); return; } if (d.id) { all[d.id] = Object.assign({ t: Date.now() }, d); show(); } }; if (bc) bc.postMessage({ ask: 1 }); var tm = setInterval(function () { if (at) all[me.id] = Object.assign({ t: Date.now() }, at); tell(); show(); }, 2500);
      return { send: function (ev, m) { if (bc) bc.postMessage({ ev: ev, m: Object.assign({ id: me.id, alias: me.alias }, m) }); }, at: function (s, l) { at = { id: me.id, alias: me.alias, level: me.level, s: s, l: l }; all[me.id] = Object.assign({ t: Date.now() }, at); tell(); show(); }, leave: function () { clearInterval(tm); if (bc) bc.close(); } };
    };
    this.worldRoom = function (me, cb, srv) { // offline: other tabs of this browser walk the same world
      return areaRoom(me, cb, function (key, ident, on) {
        var bc = 'BroadcastChannel' in window ? new BroadcastChannel('ely:' + (srv || 'lantern') + ':' + key) : null, all = {}; if (!bc) { on.list([ident]); return { send: function () {}, close: function () {} }; }
        var hi = function (ack) { bc.postMessage({ t: 'hi', p: ident, ack: ack }); }, show = function () { var now = Date.now(); on.list(Object.keys(all).filter(function (k) { return now - all[k].at < 12000; }).map(function (k) { return all[k].p; }).concat([ident])); };
        bc.onmessage = function (e) { var d = e.data || {}; if (d.t === 'hi') { var fresh = !all[d.p.id]; all[d.p.id] = { p: d.p, at: Date.now(), lk: fresh ? null : all[d.p.id].lk }; if (!d.ack) hi(1); if (fresh || JSON.stringify(d.p.look) !== all[d.p.id].lk) { all[d.p.id].lk = JSON.stringify(d.p.look); show(); } } else if (d.t === 'bye') { delete all[d.id]; show(); } else { if (all[(d.m || {}).id]) all[d.m.id].at = Date.now(); on.got(d.t, d.m); } };
        hi(0); show(); var tm = setInterval(function () { hi(1); show(); }, 4000);
        return { again: function () { hi(1); }, send: function (ev, m) { bc.postMessage({ t: ev, m: m }); }, close: function () { clearInterval(tm); bc.postMessage({ t: 'bye', id: me.id }); bc.close(); } };
      });
    };
    this.room = function (me, cb) { // offline: other tabs of this browser share the room
      var bc = 'BroadcastChannel' in window ? new BroadcastChannel('ely-room') : null, peers = {};
      var info = function (p) { return { id: me.id, alias: me.alias, affinity: me.affinity, species: me.species, level: me.level, look: lookOf(me), pet: (me.kit && me.kit.tamed || [])[0] || null, x: p.x, y: p.y }; }, mine = info(cb.pos);
      function sync() { cb.onSync(Object.keys(peers).map(function (k) { return peers[k]; }).concat([mine])); }
      if (bc) bc.onmessage = function (e) { var d = e.data || {};
        if (d.t === 'hi') { peers[d.p.id] = d.p; sync(); if (!d.ack) bc.postMessage({ t: 'hi', p: mine, ack: 1 }); }
        else if (d.t === 'bye') { delete peers[d.id]; sync(); } else if (d.t === 'say') cb.onSay(d.m); };
      if (bc) bc.postMessage({ t: 'hi', p: mine }); sync();
      return { move: function (p) { mine = info(p); if (bc) bc.postMessage({ t: 'hi', p: mine, ack: 1 }); sync(); },
        say: function (t) { var m = { id: me.id, alias: me.alias, text: t }; cb.onSay(m); if (bc) bc.postMessage({ t: 'say', m: m }); },
        leave: function () { if (bc) { bc.postMessage({ t: 'bye', id: me.id }); bc.close(); } } };
    };
  }

  var realm = (CFG.url && CFG.key && window.supabase) ? new OnlineRealm(window.supabase.createClient(CFG.url, CFG.key, { realtime: { params: { eventsPerSecond: 40 } } })) : new OfflineRealm();

  /* ───────────── tiny DOM helper ───────────── */
  function h(tag, attrs) {
    var el = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    for (var k in (attrs || {})) {
      var v = attrs[k]; if (v == null || v === false) continue;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') { for (var sk in v) { if (sk.slice(0, 2) === '--') el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach(function (c) { if (c == null || c === false) return; el.appendChild(c.nodeType ? c : document.createTextNode(String(c))); });
    return el;
  }
  var app = document.getElementById('app'), who = document.getElementById('who'), realmEl = document.getElementById('realm');
  function mount(node) { app.innerHTML = ''; app.appendChild(node); }
  function ago(t) { var s = (Date.now() - new Date(t)) / 1000; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; return Math.floor(s / 86400) + 'd'; }
  function fmt(n) { return n === Infinity || n >= 999999999 ? '∞' : Math.round(n).toLocaleString('en-GB'); }
  /* ───────────── portraits ───────────── */
  function monsterSvg(m, size) {
    var col = m.col || '#8bd48a', id = 'ms' + hash(m.alias + m.monster);
    var s = '<svg viewBox="0 0 100 120" width="' + size + '" height="' + Math.round(size * 1.2) + '" class="portrait" aria-hidden="true"><defs><clipPath id="' + id + '"><rect width="100" height="120" rx="6"/></clipPath></defs><g clip-path="url(#' + id + ')">' +
      '<rect width="100" height="120" fill="' + (m.monster === 'boss' ? '#1b1b2f' : '#fffaf0') + '"/>';
    for (var i = -4; i < 8; i++) s += '<path d="M' + (i * 26) + ' 120L' + (i * 26 + 60) + ' 0h13L' + (i * 26 + 13) + ' 120z" fill="' + col + '" opacity="' + (m.monster === 'boss' ? .55 : .7) + '"/>';
    s += '<circle cx="50" cy="60" r="34" fill="#fffaf0" stroke="#1b1b2f" stroke-width="2.5"/><text x="50" y="75" text-anchor="middle" font-size="' + (m.monster === 'micro' ? 20 : 40) + '">' + (m.glyph || '✦') + '</text></g>' +
      '<rect x="1" y="1" width="98" height="118" rx="6" fill="none" stroke="#1b1b2f" stroke-width="2.5"/></svg>';
    return s;
  }
  function portrait(c, size, o) {
    if (window.ELY_PORTRAIT3D && !c.monster) { var im = window.ELY_PORTRAIT3D(c, size); if (im) { var w = h('span', { class: 'pt p3d' + (isOwner(c.alias) ? ' sov' : '') + (o && o.round ? ' round' : ''), style: { width: size + 'px', height: (o && o.round ? size : Math.round(size * 1.2)) + 'px' } }); w.append(im); return w; } }
    var s = h('span', { class: 'pt' + (isOwner(c.alias) ? ' sov' : '') + (c.monster ? ' mon ' + c.monster : '') + (o && o.round ? ' round' : '') });
    s.innerHTML = c.monster ? monsterSvg(c, size) : LOOK.svg(lookOf(c), c.species, Object.assign({ size: size, alias: c.alias }, o || {}));
    return s;
  }
  function chip(text, cls, col) { return h('span', { class: 'chip ' + (cls || ''), style: col ? { '--c': col } : null }, text); }
  function bar(v, max, cls) { return h('div', { class: 'bar ' + (cls || '') }, h('i', { style: { width: Math.max(0, Math.min(100, v / Math.max(1, max) * 100)) + '%' } })); }
  function sel(opts, cur, onch, cls) {
    var s = h('select', { class: cls || '', onchange: function () { onch(s.value); } }, opts.map(function (o) { var v = typeof o === 'object' ? o.v : o, t = typeof o === 'object' ? o.t : o; return h('option', { value: v, selected: String(v) === String(cur) }, t); }));
    return s;
  }
  var busy = false;
  async function act(action, args) {
    if (busy) return null; busy = true;
    try { var r = await realm.act(me, action, args || {}); me = guard(r.me); var W3 = window.ELY_UI && window.ELY_UI.world3d; if (W3 && W3.W) W3.W.setMe(me); return r.res || {}; }
    catch (x) { toast(x.message, 'bad'); return null; }
    finally { busy = false; }
  }
  function show(t, arg) { if (window.ELY_UI.show) return window.ELY_UI.show(t, arg); }
  var toastEl = null;
  function toast(t, cls) {
    if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.appendChild(toastEl); }
    toastEl.textContent = t; toastEl.className = 'toast on ' + (cls || ''); clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.className = 'toast'; }, 3200);
  }

  /* ───────────── sound: tiny synthesised effects, mutable ───────────── */
  var SFX = (function () {
    var ac = null, on = true;
    try { on = localStorage.getItem('ely.sfx') !== 'off'; } catch (e) {}
    function ctx() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } } return ac; }
    function tone(f, d, type, v, to) { if (!on) return; var a = ctx(); if (!a) return; var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(v || .04, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .02); }
    function noise(d, v, f) { if (!on) return; var a = ctx(); if (!a) return; var n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0);
      for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); src.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f || 900; g.gain.value = v || .08;
      src.connect(bp); bp.connect(g); g.connect(a.destination); src.start(); }
    return {
      click: function () { tone(720, .04, 'square', .025); },
      hit: function () { noise(.1, .09, 700); tone(180, .1, 'sawtooth', .03, 70); },
      crit: function () { noise(.18, .14, 1400); tone(980, .14, 'square', .035, 260); },
      heal: function () { tone(520, .16, 'sine', .05, 880); },
      level: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, .2, 'triangle', .06); }, i * 90); }); },
      win: function () { [392, 523, 659].forEach(function (f, i) { setTimeout(function () { tone(f, .16, 'triangle', .05); }, i * 80); }); },
      lose: function () { tone(330, .45, 'sawtooth', .04, 90); },
      gather: function (d) { tone(58, d, 'sine', .07, 150); tone(87, d, 'triangle', .02, 226); noise(d * .8, .02, 240); },
      release: function (q) { noise(.22, q > 1 ? .13 : .06, q > 1 ? 480 : 260); tone(q > 1 ? 190 : 120, .3, 'sine', .08, 42); if (q > 1) tone(1180, .5, 'sine', .018, 590); },
      storm: function () { noise(1.4, .12, 220); tone(70, 1.4, 'sawtooth', .05, 35); },
      toggle: function () { on = !on; try { localStorage.setItem('ely.sfx', on ? 'on' : 'off'); } catch (e) {} if (on) this.click(); return on; },
      get on() { return on; }
    };
  })();
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.btn, .gold, .ely-tabs button, .subnav button, .mini, .ch, .aff')) SFX.click(); });

  /* ───────────── state ───────────── */
  var me = null, world = { count: 0 };
  function setWho() {
    who.innerHTML = '';
    var snd = h('button', { class: 'mini snd', title: 'sound', 'aria-label': 'Toggle sound', onclick: function () { snd.textContent = SFX.toggle() ? '♪' : '×'; } }, SFX.on ? '♪' : '×');
    if (me && !me.pending) who.append(snd, portrait(me, 30, { round: true, frame: false }), h('span', null, me.alias), h('button', { class: 'linkish', onclick: async function () { await realm.signOut(); me = null; render(); } }, 'leave'));
    else who.append(snd);
  }
  function setRealm() {
    realmEl.textContent = (realm.mode === 'online' ? 'realm · online' : 'realm · offline (this browser only)') + ' · mana storms ' + world.count;
  }
  setRealm();
  realmEl.className = 'realm ' + realm.mode;

  /* ───────────── origin pickers (species → starting location → magic type) ───────────── */
  function choiceRow(label, keys, cur, opts, onpick) {
    var row = h('div', { class: 'affs' + (opts.wide ? ' wide' : '') }, keys.map(function (k) {
      var info = opts.info ? opts.info(k) : {};
      return h('button', { type: 'button', class: 'aff' + (k === cur ? ' on' : '') + (info.sealed ? ' sealed' : ''), disabled: !!info.sealed,
        style: { '--c': info.c || '#ffc53d' }, onclick: function () { onpick(k); } },
        info.g ? h('span', { class: 'g' }, info.g) : null, info.t || k, info.note ? h('small', null, info.note) : null);
    }));
    return [h('div', { class: 'lbl' }, label), row];
  }
  var KIND = { 'Human': 'Good at everything', 'Giant': 'Huge and tough, but slow', 'Elf-kin': 'Fast, strong spells, easily hurt', 'Mer-folk': 'Tough, and mostly born to lightning. Nobody else is' };
  /* the big mirror: everything about how you look, on its own page (elysium-mirror.js) */
  function mirror(st, done) {
    var le = window.ELY_MIRROR.editor(st, { onchange: function (l) { st.look = l; } });
    function shut() { removeEventListener('keydown', key, true); le.close(); w.remove(); done(); } function key(e) { if (e.key === 'Escape') { e.preventDefault(); shut(); } }
    var w = h('div', { class: 'mirror', role: 'dialog', 'aria-label': 'How you look' }, h('header', null, h('h2', null, 'How you look'), h('button', { type: 'button', class: 'btn', onclick: shut }, 'Done')), le.el); document.body.append(w); addEventListener('keydown', key, true); w.querySelector('header .btn').focus();
  }
  function pickers() {
    var st = { species: 'Human', look: LOOK.any('Human') }, box = h('div', { class: 'pickers' });
    function draw() {
      box.innerHTML = ''; var face = h('button', { type: 'button', class: 'face-prev', 'aria-label': 'Change how I look', onclick: function () { mirror(st, draw); } }, window.ELY_MIRROR.still(st.look, st.species, 104, 176), window.ELY_MIRROR.still(st.look, st.species, 92, 92, 'face'));
      box.append.apply(box, [].concat(
        choiceRow('What are you?', Object.keys(D.species).filter(function (k) { return KIND[k]; }), st.species, { info: function (k) { return { note: KIND[k] }; } }, function (k) { st.species = k; var sk = (D.look.skin[k] || []).concat(D.look.skin.common); if (sk.indexOf(st.look.skin) < 0) st.look.skin = sk[0]; draw(); }),
        h('div', { class: 'face-row' }, face, h('div', null, h('p', { class: 'note' }, 'All of you can be changed: face, body, hair and clothes, now or later.'),
          h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn ghost', onclick: function () { st.look = LOOK.any(st.species); draw(); } }, 'Random look'), h('button', { type: 'button', class: 'btn ghost', onclick: function () { mirror(st, draw); } }, 'Change how I look'))))));
    }
    draw();
    return { el: box, value: function () { return { species: st.species, look: st.look }; } };
  }

  /* ───────────── gate ───────────── */
  /* play first, name yourself later: a soul made for you. Its name and password stay in this browser, so that it can always be found again */
  var FIRST = 'Ash Bram Cass Dell Edda Fenn Greta Hale Ivo Jory Kit Linn Maro Nell Orrin Pia Quill Rook Sorrel Tam Una Vale Wick Yarrow'.split(' '), LAST = 'Alder Barrow Crane Dusk Ember Fallow Gale Hollow Inkwell Jackdaw Kettle Lantern Marrow Nettle Oakes Pepper Quarry Reed Sparrow Thistle Umber Vetch Wren Yew'.split(' ');
  var pickOne = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  function kept() { try { var v = JSON.parse(localStorage.getItem('ely.mine')); return v && v.n && v.p ? v : null; } catch (e) { return null; } }
  function keep(v) { try { if (v) localStorage.setItem('ely.mine', JSON.stringify(v)); else localStorage.removeItem('ely.mine'); } catch (e) {} }
  async function quickStart() {
    for (var i = 0; ; i++) {
      var name = pickOne(FIRST) + ' ' + pickOne(LAST) + (i > 2 ? ' ' + (10 + Math.floor(Math.random() * 990)) : ''), pw = genPassword(16);
      try { var c = await realm.signUp(name, pw, { species: 'Human', look: LOOK.any('Human') }); keep({ n: name, p: pw }); return c; }
      catch (x) { if (i > 6 || !/taken|already/i.test(x.message)) throw x; }
    }
  }
  function gate(mode) {
    mode = mode || 'quick';
    var msg = h('p', { class: 'msg', role: 'status' }), mine = kept();
    if (mode === 'quick') {
      var busyNow = false, go = function (fn, word) { return async function () { if (busyNow) return; busyNow = true; msg.textContent = word; try { var c = await fn(); if (c) { me = c; render(); } } catch (x) { busyNow = false; msg.textContent = x.message; } }; };
      return h('section', { class: 'panel gate quick' },
        mine ? h('button', { class: 'gold big', type: 'button', onclick: go(function () { return realm.signIn(mine.n, mine.p).catch(function (x) { if (!/do not match/.test(x.message)) throw x; keep(null); mount(gate('quick')); toast(mine.n + ' is gone. Start again as someone new.'); return null; }); }, 'opening the gate…') }, 'Carry on as ' + mine.n) : null,
        h('button', { class: mine ? 'btn ghost' : 'gold big', type: 'button', onclick: go(quickStart, 'binding your soul…') }, mine ? 'Start again as someone new' : 'Play now'),
        h('p', { class: 'note' }, mine ? 'This browser remembers you.' : 'Free, in this page, nothing to fill in.'), msg,
        h('div', { class: 'row quick-more' }, h('button', { type: 'button', class: 'linkish', onclick: function () { mount(gate('arrive')); } }, 'Make my own character'), h('button', { type: 'button', class: 'linkish', onclick: function () { mount(gate('return')); } }, 'I have played before')));
    }
    var tabs = h('div', { class: 'gate-tabs' },
      h('button', { onclick: function () { mount(gate('quick')); } }, 'Just play'),
      h('button', { class: mode === 'arrive' ? 'on' : '', onclick: function () { mount(gate('arrive')); } }, 'New here'),
      h('button', { class: mode === 'return' ? 'on' : '', onclick: function () { mount(gate('return')); } }, 'I have played before'));
    var alias = h('input', { name: 'alias', required: true, maxlength: 24, autocomplete: 'username', spellcheck: 'false' });
    var pw = h('input', { name: 'password', type: 'password', required: true, maxlength: 72, autocomplete: mode === 'arrive' ? 'new-password' : 'current-password', spellcheck: 'false' });
    if (mode === 'return') {
      var shown = mine ? h('p', { class: 'note' }, 'Made in this browser: ', h('b', null, mine.n), ' ', h('button', { type: 'button', class: 'linkish', onclick: function (e) { e.currentTarget.replaceWith(h('code', null, mine.p)); } }, 'show its password')) : null; // to play it somewhere else
      return h('section', { class: 'panel gate' }, tabs, shown,
        h('form', { onsubmit: async function (e) {
          e.preventDefault(); msg.textContent = 'opening the gate…';
          try { me = await realm.signIn(alias.value.trim(), pw.value); render(); } catch (x) { msg.textContent = x.message; }
        } },
          h('label', null, 'Your name in the game', alias), h('label', null, 'Password', pw),
          h('button', { class: 'gold', type: 'submit' }, 'Return'), msg));
    }
    var pk = pickers();
    var copied = h('p', { class: 'note pw-note' }, 'At least ' + MIN_PW + ' characters. Nobody can recover it for you, so keep it somewhere.');
    var show = h('button', { type: 'button', class: 'btn ghost', onclick: function () { pw.type = pw.type === 'password' ? 'text' : 'password'; show.textContent = pw.type === 'password' ? 'Show' : 'Hide'; } }, 'Show');
    var gen = h('button', { type: 'button', class: 'btn ghost gen', onclick: async function () { pw.value = genPassword(16); pw.type = 'text'; show.textContent = 'Hide'; var ok = false; try { await navigator.clipboard.writeText(pw.value); ok = true; } catch (e) {} msg.textContent = ''; copied.textContent = 'This is your password' + (ok ? ', and it has been copied' : '') + '. Save it somewhere before you go in.'; } }, 'Make a password for me');
    return h('section', { class: 'panel gate' }, tabs,
      h('form', { onsubmit: async function (e) {
        e.preventDefault();
        var a = alias.value.trim();
        if (!ALIAS_RE.test(a)) { msg.textContent = 'Your name can be 2 to 24 letters, numbers, spaces, or . _ -'; alias.focus(); return; }
        if (pw.value.length < MIN_PW) { msg.textContent = 'Your password needs at least ' + MIN_PW + ' characters.'; pw.focus(); return; }
        msg.textContent = 'binding your soul…';
        try { me = await realm.signUp(a, pw.value, pk.value()); if (window.FX) FX.burst(innerWidth / 2, innerHeight / 2, { n: 260, power: 900 }); render(); } catch (x) { msg.textContent = x.message; }
      } },
        h('label', null, 'Your name in the game', alias),
        pk.el,
        h('label', null, 'Password', pw), h('div', { class: 'row pw-row' }, gen, show), copied,
        h('button', { class: 'gold', type: 'submit' }, 'Arrive'), msg));
  }

  function pendingCreate() { // online: signed in but character row missing
    var msg = h('p', { class: 'msg' }), pk = pickers();
    return h('section', { class: 'panel gate' }, h('h2', null, me.alias), pk.el,
      h('button', { class: 'gold', onclick: async function () { try { me = await realm.create(me.id, me.alias, pk.value()); render(); } catch (x) { msg.textContent = x.message; } } }, 'Arrive'), msg);
  }
  /* ───────────── character hub ───────────── */
  var STAT_INFO = { might: ['Might', 'physical power', 'str'], reflex: ['Speed', 'pace, quicker blows, how far you move between frames', 'agi'], dexterity: ['Dexterity', 'frames in your own moves', 'dex'], endurance: ['Endurance', 'stamina (+4 each)', 'sta'], vitality: ['Vitality', 'health (+8 each)', 'hp'], capacity: ['Capacity', 'mana (+4 each)', 'mp'], range: ['Range', 'how far your soul reaches (+1 m each)', 'far'], control: ['Control', 'spell power', 'int'] };
  function gatePanel() {
    var g = SYS.gate(me); if (!g) return null;
    return h('section', { class: 'card gatecard' },
      h('div', { class: 'gatehead' }, h('h3', null, 'Bottleneck · level ' + g.level), chip(g.done + ' of 3', g.passable ? 'ok' : '')),
      h('p', { class: 'note' }, 'Your XP has stopped. Meet three of these, or hold a godly gift, to break through.'),
      h('ul', { class: 'reqs' }, g.reqs.map(function (r) { return h('li', { class: r.done ? 'done' : '' }, h('span', { class: 'tick' }, r.done ? '✓' : ''), r.label); }),
        h('li', { class: 'complete' + (g.godly ? ' done' : '') }, h('span', { class: 'tick' }, g.godly ? '✓' : ''), 'a godly gift (complete on its own)')),
      h('p', { class: 'note' }, 'Boss count so far: ' + (Math.floor(g.bossEq * 100) / 100) + ' (100 normal units or 10,000 micro units count as one boss)'),
      h('button', { class: 'btn big', disabled: !g.passable, onclick: async function (e) {
        if (await act('gate')) { if (window.FX) { FX.shake(24); FX.burst(e.clientX, e.clientY, { n: 420, power: 1300, hue: 45 }); } toast('You broke through. The way to level ' + (g.level + 10) + ' is open.'); show('sheet'); }
      } }, 'Break through'));
  }
  function overview() {
    var owner = isOwner(me.alias), st = SYS.stats(me), k = SYS.kit(me), sp = SYS.sp(me);
    var next = SYS.xpFor(me.level + 1), cur = SYS.xpFor(me.level), gt = SYS.gate(me);
    var pct = owner ? 100 : Math.min(100, (me.xp - cur) / Math.max(1, next - cur) * 100);
    var schools = SYS.schoolsOf(me);
    var head = h('section', { class: 'card hero' + (owner ? ' sovereign' : '') },
      window.ELY_MIRROR ? h('div', { class: 'hero-fig' }, window.ELY_MIRROR.figure(lookOf(me), me.species, { god: owner, main: window.ELY_ITEMS && window.ELY_ITEMS.equipped(me, 'main'), off: window.ELY_ITEMS && window.ELY_ITEMS.equipped(me, 'off') }), h('button', { class: 'mini', onclick: function () { show('look'); } }, 'Change how I look')) : portrait(me, 150),
      h('div', { class: 'hero-txt' },
        h('h2', null, me.alias),
        h('p', { class: 'sub' }, owner ? 'God · observing' : [me.species, me.origin].join(' · ')),
        h('div', { class: 'tags' }, schools.map(function (s) { return chip((SCH[s].g || '') + ' ' + s + (SCH[s].plain ? ': ' + (window.ELY_FIELD ? window.ELY_FIELD.plain(me, s) : SCH[s].plain) : ''), 'school', SCH[s].c); }),
          (k.titles || []).map(function (t) { return chip(t.name, 'title'); })),
        h('div', { class: 'lvl' + (gt ? ' sealed' : '') }, h('b', null, 'LV ' + fmt(me.level)), h('div', { class: 'xpbar' }, h('i', { style: { width: pct + '%' } })),
          h('span', null, owner ? '∞' : gt ? 'sealed at ' + gt.level : fmt(me.xp - cur) + ' / ' + fmt(next - cur) + ' xp'))));
    if (owner) {
      return h('div', { class: 'stack' }, head, h('section', { class: 'card' }, h('h3', null, 'Sovereign'),
        h('ul', { class: 'skills' }, me.skills.map(function (s) { return h('li', { class: 'sk sov' }, h('b', null, s.name), h('span', null, (function (i) { var w = SYS.skills(me).filter(function (x) { return x.id === 'god' + i; })[0]; return w && w.text || ''; })(me.skills.indexOf(s)))); })),
        h('div', { class: 'row' }, h('button', { class: 'btn storm', onclick: storm }, '☀ Release a mana storm'), h('span', { class: 'note' }, 'storms so far: ' + world.count))));
    }
    var bodyBox = h('div', { class: 'planner' }), plan = {};
    function planned() { return SYS.STATS.reduce(function (n, x) { return n + (plan[x] || 0); }, 0); }
    function room(x) { return SYS.statCeiling(me) - (k.alloc[x] || 0) - (plan[x] || 0); }
    function drawBody() { // nothing is sent until you save, so nothing jumps
      var all = SYS.pointsFree(me) + Math.max(0, sp.free) * 5, left = all - planned(), dirty = SYS.STATS.some(function (x) { return plan[x]; }), cost = Math.max(0, Math.ceil((planned() - SYS.pointsFree(me)) / 5)), was = bodyBox.contains(document.activeElement) && document.activeElement.dataset.k;
      function step(x, d) { return function () { plan[x] = (plan[x] || 0) + (d > 0 ? Math.min(d, left, room(x)) : Math.max(d, -(k.alloc[x] || 0) - (plan[x] || 0))); drawBody(); }; }
      function b(x, d, t, off) { return h('button', { class: 'mini', type: 'button', disabled: off, 'data-k': x + d, 'aria-label': (d > 0 ? 'Add ' : 'Take ') + Math.abs(d) + ' ' + STAT_INFO[x][0], onclick: step(x, d) }, t); }
      bodyBox.innerHTML = '';
      bodyBox.append(h('p', { class: 'pts' + (left ? ' some' : '') }, h('b', null, String(left)), left === 1 ? ' point to place' : ' points to place', dirty && cost ? h('small', null, 'this uses ' + cost + ' of your ' + sp.free + ' SP') : sp.free ? h('small', null, 'from ' + sp.free + ' SP, 5 points each') : null),
        h('div', { class: 'srows' }, SYS.STATS.map(function (x) {
          var inf = STAT_INFO[x], v = k.alloc[x] || 0, p = plan[x] || 0;
          return h('div', { class: 'srow' }, h('div', null, h('b', null, inf[0]), h('small', null, window.ELY_BODY ? window.ELY_BODY.explain(me)[x] : inf[1])), h('span', { class: 'sval' }, fmt(st[inf[2]])), v ? h('div', { class: 'flesh', title: 'What your body has reached, of what your soul can sustain' }, h('i', { style: { width: Math.min(100, SYS.flesh(me, x) / v * 100) + '%' } }), h('small', null, SYS.flesh(me, x) >= v ? 'body at your soul’s limit' : 'body ' + SYS.flesh(me, x).toFixed(1) + ' of ' + v)) : null,
            h('div', { class: 'pm' }, b(x, -1, '−', v + p <= 0), h('span', { class: p ? 'plan' : '' }, String(v + p)), b(x, 1, '+', left < 1 || room(x) < 1), b(x, 5, '+5', left < 1 || room(x) < 1)));
        })),
        h('div', { class: 'row save' }, h('button', { class: 'btn ghost', type: 'button', disabled: left < 1, onclick: function () { var go = true, n = left; while (n > 0 && go) { go = false; SYS.STATS.forEach(function (x) { if (n > 0 && room(x) > 0) { plan[x] = (plan[x] || 0) + 1; n--; go = true; } }); } drawBody(); } }, 'Share them out evenly'),
          h('button', { class: 'btn', type: 'button', disabled: !dirty, onclick: async function (e) { e.currentTarget.disabled = true; var add = plan; if (await act('distribute', { add: add })) { plan = {}; toast('Saved.'); show('sheet'); } else drawBody(); } }, 'Save'), dirty ? h('button', { class: 'linkish', type: 'button', onclick: function () { plan = {}; drawBody(); } }, 'undo') : null));
      if (was) { var f = bodyBox.querySelector('[data-k="' + was + '"]'); if (f && !f.disabled) f.focus({ preventScroll: true }); }
    }
    drawBody();
    var facts = [['Health', fmt(st.hp)], ['Mana', fmt(st.mp)], ['Coins', fmt(me.manicules || 0)]];
    if (me.wins || me.losses) facts.push(['Duels', me.wins + ' won · ' + me.losses + ' lost']);
    if (k.spirit) facts.push(['Spirit', k.spirit.name]); if (k.deviant) facts.push(['Soul', typeof k.deviant === 'string' && window.ELY_PHYS.TAKEN[k.deviant] ? 'deviant: takes ' + window.ELY_PHYS.TAKEN[k.deviant][0] + ' in and makes mana of it' : 'deviant: spells that hit you feed your mana']);
    return h('div', { class: 'stack' }, head, gatePanel(),
      h('div', { class: 'cols' },
        window.ELY_UI && window.ELY_UI.world3d && window.ELY_UI.world3d.W ? null : h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Body')),
          h('p', { class: 'note' }, 'Every level gives you 2 soul points (SP), and 1 SP is 5 points here. Your body starts with a little of each point and grows into the rest by use: run and dodge for Speed, hit for Might, cast far off for Range, cast for Capacity and Control, take blows for Vitality. The most one can hold at your level is ' + SYS.statCeiling(me) + '.'),
          bodyBox),
        h('section', { class: 'card' }, h('h3', null, 'Now'),
          h('div', { class: 'kv' }, facts.map(function (f) { return [h('span', null, f[0]), h('b', null, f[1])]; })), companion()),
        canSecond() ? h('section', { class: 'card' }, h('h3', null, 'Second magic type'), h('p', { class: 'note' }, 'A storm has passed. Your soul can take a second type, but no more. The harder ones have to be open to you first (Status, Knowledge).'),
          h('div', { class: 'affs' }, Object.keys(SCH).filter(function (k2) { return k2 !== me.affinity && k2 !== 'Demon'; }).map(function (k2) {
            var op = window.ELY_PHYS.opened(me, k2); return h('button', { type: 'button', class: 'aff', disabled: !op.ok, title: op.ok ? '' : op.say, style: { '--c': SCH[k2].c }, onclick: function () { learnSecond(k2); } }, h('span', { class: 'g' }, SCH[k2].g), k2 + (op.ok ? '' : ' · closed')); }))) : null));
  }
  function bountyCard() {
    if (isOwner(me.alias)) return null;
    var list = SYS.bounties(me);
    return h('section', { class: 'card bounties' }, h('div', { class: 'cardhead' }, h('h3', null, 'Today’s tasks'), chip('new ones every day')),
      h('ul', { class: 'blist' }, list.map(function (b) {
        return h('li', { class: b.claimed ? 'claimed' : b.done ? 'done' : '' }, h('span', { class: 'tick' }, b.claimed ? '✓' : ''), h('span', null, b.label), h('b', null, b.have + ' / ' + b.need),
          b.done && !b.claimed ? h('button', { class: 'mini', onclick: async function () { var r = await act('claim', { id: b.id }); if (r) { SFX.win(); toast('+' + fmt(r.xp) + ' xp · +' + r.n + ' ' + r.mat); show('board'); } } }, 'claim') : null);
      })));
  }
  function soulControl() { // v9: density and precision, the two trained skills of the soul
    if (!PHYS || !PHYS.ctl) return null;
    var x = PHYS.ctl(me), D = PHYS.density(me), g = PHYS.grip(me);
    return h('div', null, h('h3', null, 'Soul control'),
      h('ul', { class: 'masts' }, h('li', { style: { '--c': '#ffb070' } }, h('span', null, 'Density'), bar(x.den, 1000), h('b', null, fmt(Math.floor(x.den)))), h('li', { style: { '--c': '#9fe6ff' } }, h('span', null, 'Precision'), bar(x.pre, 1000), h('b', null, fmt(Math.floor(x.pre))))),
      h('p', { class: 'note' }, isFinite(D) ? 'You can hold ' + PHYS.fmtJ(D) + ' in a kilogram, grip as little as ' + PHYS.fmtKg(g) + ', and land within ' + PHYS.scatter(me, 10).toFixed(2) + ' m at 10 m. Casting energy packed tight trains density; casting far or fine trains precision.' : 'Nothing limits you.'));
  }
  function companion() {
    var k = SYS.kit(me); if (!k.tamed.length) return null;
    return h('div', { class: 'row' }, h('b', null, 'Companion'), sel(k.tamed.map(function (t, i) { return { v: i, t: t }; }), k.pet, function (v) { act('prefs', { pet: +v }); }),
      h('label', { class: 'tog' }, h('input', { type: 'checkbox', checked: k.petOn, onchange: function (e) { act('prefs', { petOn: e.target.checked }); } }), h('i')), h('span', { class: 'note' }, 'fights beside you'));
  }
  function canSecond() { return !isOwner(me.alias) && !me.school2 && world.count >= 1 && me.level >= 5; }
  async function learnSecond(k2) { if (await act('second', { school: k2 })) show('sheet'); }
  async function storm(e) {
    var next = { count: world.count + 1, at: new Date().toISOString() };
    try { await realm.setWorld(next); world = next; setRealm();
      SFX.storm(); if (window.FX) { FX.shake(40); FX.burst(innerWidth / 2, innerHeight / 2, { n: 500, power: 1600, hue: 45 }); }
      show('sheet'); } catch (x) { toast(x.message, 'bad'); }
  }
  function wardrobe(atTailor) {
    var k = SYS.kit(me), IT = window.ELY_ITEMS, state = { look: JSON.parse(JSON.stringify(lookOf(me))), species: me.species }, W3 = window.ELY_UI.world3d;
    var savebtn = h('button', { class: 'btn big', disabled: true, onclick: async function () { savebtn.disabled = true; if (await act('prefs', { look: state.look })) { if (W3 && W3.room && W3.room.refit) W3.room.refit(lookOf(me)); if (W3 && W3.reface) W3.reface(); toast('Saved. This is how everyone sees you now.'); setWho(); } else savebtn.disabled = false; } }, 'Save look');
    var see = W3 && W3.W ? h('button', { class: 'btn ghost', onclick: function () { W3.ui.closePanel(); W3.W.admire(true); } }, 'See it in the world') : null;
    var le = window.ELY_MIRROR.editor(state, { owned: k.wardrobe, god: isOwner(me.alias), main: IT && IT.equipped(me, 'main'), off: IT && IT.equipped(me, 'off'), onchange: function () { savebtn.disabled = false; }, craft: atTailor === false ? null : function (o) {
      if (!Object.keys(o.cost).every(function (m) { return (k.mats[m] || 0) >= o.cost[m]; })) return toast('Needs ' + Object.keys(o.cost).map(function (m) { return o.cost[m] + ' ' + m; }).join(', ') + '.', 'bad');
      act('craft', { id: o.id }).then(function (r) { if (r) { toast('Made for you: ' + o.name); if (W3) W3.openStatus('look', true); else show('sheet'); } }); } });
    return h('section', { class: 'card wardrobe' }, h('div', { class: 'cardhead' }, h('h3', null, 'Look'), h('div', { class: 'row' }, see, savebtn)), le.el);
  }

  var PROOFS = {}; // spells proved lawful in Lean, by the hourly job
  fetch((CFG.home || '/') + 'assets/data/proofs.json?t=' + Math.floor(Date.now() / 600000)).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { PROOFS = j || {}; }).catch(function () {});

  /* ───────────── fighting style: ordered habits (gambits) + a test lab ───────────── */
  function habitSlots() { return isOwner(me.alias) ? 12 : Math.min(12, 4 + Math.floor(me.level / 10)); }
  function styleView() {
    var k = SYS.kit(me), hs = k.habits, sks = SYS.skills(me), box = h('div', { class: 'stack' });
    function row(hb, i) {
      var cd = D.conditions.filter(function (c) { return c.id === hb.c; })[0] || D.conditions[0];
      var cv = cd.v ? sel(cd.v.map(function (x) { return { v: x, t: typeof x === 'number' ? x + '%' : x }; }), hb.v, function (v) { hb.v = isNaN(+v) ? v : +v; }) : null;
      var asel = sel(D.actions.map(function (a) { return { v: a.id, t: a.label }; }), hb.a, function (v) { hb.a = v; if (v === 'skill' && !hb.s) hb.s = sks[0] && sks[0].id; draw(); });
      var ssel = hb.a === 'skill' ? sel(sks.map(function (s) { return { v: s.id, t: s.name }; }), hb.s, function (v) { hb.s = v; }) : null;
      return h('li', { class: 'habit' + (hb.on === false ? ' off' : '') },
        h('span', { class: 'hn' }, String(i + 1)),
        h('label', { class: 'tog' }, h('input', { type: 'checkbox', checked: hb.on !== false, onchange: function (e) { hb.on = e.target.checked; draw(); } }), h('i')),
        h('span', { class: 'kw' }, 'if'), sel(D.conditions.map(function (c) { return { v: c.id, t: c.label }; }), hb.c, function (v) { hb.c = v; var nd = D.conditions.filter(function (c) { return c.id === v; })[0]; hb.v = nd.v ? nd.v[0] : undefined; draw(); }), cv,
        h('span', { class: 'kw' }, 'then'), asel, ssel,
        h('span', { class: 'hmove' }, h('button', { class: 'mini', disabled: i === 0, onclick: function () { hs.splice(i - 1, 0, hs.splice(i, 1)[0]); draw(); } }, '↑'),
          h('button', { class: 'mini', disabled: i === hs.length - 1, onclick: function () { hs.splice(i + 1, 0, hs.splice(i, 1)[0]); draw(); } }, '↓'),
          h('button', { class: 'mini del', onclick: function () { hs.splice(i, 1); draw(); } }, '×')));
    }
    function draw() {
      box.innerHTML = '';
      box.append(h('section', { class: 'card style' }, h('div', { class: 'cardhead' }, h('h3', null, 'Habits'), chip(hs.length + ' / ' + habitSlots() + ' habits')),
        h('p', { class: 'note' }, 'Things you do by yourself in a fight when you are not pressing anything. The first one that fits is used.'),
        h('ol', { class: 'habits' }, hs.map(row)),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', disabled: hs.length >= habitSlots(), onclick: function () { hs.push({ on: true, c: 'always', a: 'strongest' }); draw(); } }, '+ habit'),
          h('button', { class: 'btn ghost', onclick: function () { k.habits = hs = JSON.parse(JSON.stringify(D.defaultStyle)); draw(); } }, 'reset'),
          h('button', { class: 'btn', onclick: async function () { if (await act('prefs', { habits: hs })) { toast('Habits saved.'); hs = SYS.kit(me).habits; } } }, 'Save'))));
    }
    draw();
    return box;
  }

  /* ───────────── roster spreadsheet ───────────── */
  var sortKey = 'level', sortDir = -1;
  async function roster() {
    var box = h('section', { class: 'panel sheetgrid' }, h('p', { class: 'msg' }, 'loading…'));
    var list = await realm.characters();
    var cols = [['alias', 'Alias'], ['level', 'Level'], ['species', 'Species'], ['origin', 'Origin'], ['affinity', 'Magic'], ['xp', 'XP'], ['hp', 'HP'], ['mp', 'MP'], ['str', 'STR'], ['int', 'INT'], ['agi', 'AGI'], ['wins', 'Wins'], ['losses', 'Losses'], ['titles', 'Titles'], ['skills', 'Skills'], ['created_at', 'Joined']];
    var rows = list.map(function (c) {
      guard(c); var d = SYS.stats(c);
      return { alias: c.alias, level: c.level, species: c.species || '', origin: c.origin || '', affinity: c.affinity + (c.school2 ? ' + ' + c.school2 : ''), xp: isOwner(c.alias) ? Infinity : c.xp, hp: d.hp, mp: d.mp, str: d.str, int: d.int, agi: d.agi, wins: c.wins, losses: c.losses,
        titles: ((c.kit || {}).titles || []).map(function (t) { return t.name; }).join('; '), skills: (c.skills || []).map(function (s) { return s.name; }).join('; '), created_at: (c.created_at || '').slice(0, 10), _own: isOwner(c.alias), _me: me && c.id === me.id };
    });
    function show(v) { return v === Infinity ? '∞' : typeof v === 'number' ? fmt(v) : v; }
    var ref = h('span', { class: 'ref' }, 'A1'), val = h('span', { class: 'fx-val' }, '');
    var table = h('table', { class: 'grid' });
    function draw() {
      rows.sort(function (a, b) { var x = a[sortKey], y = b[sortKey]; return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
      table.innerHTML = '';
      table.append(h('thead', null,
        h('tr', { class: 'letters' }, h('th', null, ''), cols.map(function (c, i) { return h('th', null, String.fromCharCode(65 + i)); })),
        h('tr', null, h('th', { class: 'rn' }, '1'), cols.map(function (c) {
          return h('th', { class: 'hd' + (sortKey === c[0] ? ' sorted' : ''), tabindex: 0, onclick: function () { sortDir = sortKey === c[0] ? -sortDir : -1; sortKey = c[0]; draw(); } }, c[1] + (sortKey === c[0] ? (sortDir < 0 ? ' ▾' : ' ▴') : ''));
        }))));
      table.append(h('tbody', null, rows.map(function (r, ri) {
        return h('tr', { class: (r._own ? 'own' : '') + (r._me ? ' me' : '') }, h('th', { class: 'rn' }, String(ri + 2)), cols.map(function (c, ci) {
          var td = h('td', { tabindex: -1, 'data-r': ri, 'data-c': ci }, show(r[c[0]]));
          td.addEventListener('click', function () { pick(td); });
          return td;
        }));
      })));
    }
    function pick(td) {
      table.querySelectorAll('td.sel').forEach(function (x) { x.classList.remove('sel'); });
      td.classList.add('sel'); td.focus();
      ref.textContent = String.fromCharCode(65 + +td.dataset.c) + (+td.dataset.r + 2); val.textContent = td.textContent;
    }
    table.addEventListener('keydown', function (e) {
      var td = document.activeElement; if (!td || td.tagName !== 'TD') return;
      var r = +td.dataset.r, c = +td.dataset.c;
      if (e.key === 'ArrowDown') r++; else if (e.key === 'ArrowUp') r--; else if (e.key === 'ArrowRight') c++; else if (e.key === 'ArrowLeft') c--; else return;
      e.preventDefault(); var n = table.querySelector('td[data-r="' + r + '"][data-c="' + c + '"]'); if (n) pick(n);
    });
    function csv() {
      var esc = function (v) { v = String(show(v)); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var text = [cols.map(function (c) { return c[1]; }).join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return esc(r[c[0]]); }).join(','); })).join('\n');
      var a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: 'elysium-roster.csv' }); a.click();
    }
    draw();
    box.innerHTML = '';
    box.append(h('div', { class: 'fbar' }, ref, h('span', { class: 'fx-ico' }, 'ƒx'), val, h('button', { class: 'mini', onclick: csv }, 'csv ↓')), h('div', { class: 'gridwrap' }, table));
    return box;
  }

  /* ───────────── guild forum ───────────── */
  async function guild(threadId) {
    var box = h('section', { class: 'panel guild' }, h('p', { class: 'msg' }, 'loading…'));
    var amOwner = me && isOwner(me.alias);
    function del(p, after) {
      if (!me || !(p.author === me.id || amOwner)) return null;
      return h('button', { class: 'mini del', onclick: async function (e) {
        if (!confirmStep(e.currentTarget)) return;
        await realm.remove(p.id); if (window.FX) FX.burst(e.clientX, e.clientY, { n: 90, power: 420 }); after();
      } }, amOwner && p.author !== me.id ? 'deletion protocol' : 'delete');
    }
    function by(p) { return h('span', { class: 'by' + (isOwner(p.alias) ? ' sov' : '') }, p.alias, ' · ', ago(p.created_at)); }
    if (threadId) {
      var d = await realm.thread(threadId);
      if (!d.thread) return guild();
      var body = h('textarea', { rows: 4, maxlength: 4000, required: true }), msg = h('p', { class: 'msg' });
      box.innerHTML = '';
      box.append(
        h('button', { class: 'linkish', onclick: function () { show('guild'); } }, '← guild hall'),
        h('article', { class: 'post first' }, h('h2', null, d.thread.title), by(d.thread), h('p', { class: 'pbody' }, d.thread.body), del(d.thread, function () { show('guild'); })),
        d.replies.map(function (r) { return h('article', { class: 'post' }, by(r), h('p', { class: 'pbody' }, r.body), del(r, function () { openThread(threadId); })); }),
        h('form', { class: 'reply', onsubmit: async function (e) {
          e.preventDefault(); if (!body.value.trim()) return;
          try { await realm.post(me, { thread_id: threadId, body: body.value.trim() }); openThread(threadId); } catch (x) { msg.textContent = x.message; }
        } }, h('label', null, 'Reply', body), h('button', { class: 'gold', type: 'submit' }, 'Post'), msg));
      return box;
    }
    var ts = await realm.threads();
    var title = h('input', { maxlength: 120, required: true }), text = h('textarea', { rows: 4, maxlength: 4000, required: true }), m2 = h('p', { class: 'msg' });
    box.innerHTML = '';
    box.append(h('h2', { class: 'hall' }, 'Adventurers’ Guild'),
      h('ul', { class: 'threads' }, ts.length ? ts.map(function (t) {
        return h('li', null, h('button', { class: 'thread', onclick: function () { openThread(t.id); } }, h('b', null, t.title), h('span', { class: 'meta' }, by(t), ' · ', t.replies + ' replies')));
      }) : h('li', { class: 'empty' }, '—')),
      h('form', { class: 'newthread', onsubmit: async function (e) {
        e.preventDefault();
        try { await realm.post(me, { title: title.value.trim(), body: text.value.trim() }); show('guild'); } catch (x) { m2.textContent = x.message; }
      } }, h('label', null, 'Title', title), h('label', null, 'Message', text), h('button', { class: 'gold', type: 'submit' }, 'New thread'), m2));
    return box;
  }
  function confirmStep(btn) { if (btn.dataset.armed) return true; btn.dataset.armed = '1'; var t = btn.textContent; btn.textContent = 'sure?'; setTimeout(function () { delete btn.dataset.armed; btn.textContent = t; }, 2500); return false; }
  function openThread(id) { return show('guild', id); }

  var here = 'city', lastTalk = 0;

  function londonHour() { try { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(new Date()); } catch (e) { return new Date().getHours(); } }
  function setNight() { var hr = londonHour(); document.documentElement.classList.toggle('night', hr >= 20 || hr < 6); document.documentElement.classList.toggle('dusk', hr >= 17 && hr < 20); }
  setNight(); setInterval(setNight, 600000);
  async function render() {
    setWho();
    var W3 = window.ELY_UI.world3d;
    document.documentElement.classList.toggle('at-gate', !me || !!me.pending);
    if (!me) { mount(gate('quick')); if (W3) W3.flyover().catch(noWorld); return; }
    if (me.pending) { mount(pendingCreate()); if (W3) W3.flyover().catch(noWorld); return; }
    if (!W3) return noWorld({ message: 'the 3D files did not load' });
    app.innerHTML = '';
    try { await W3.start(); } catch (e) { console.error(e); noWorld(e); }
  }
  function noWorld(e) { // say what is wrong and what helps, instead of half a game
    var cu = document.getElementById('curtain'); if (cu) cu.classList.add('up'); document.documentElement.classList.remove('entering', 'in-world');
    if (!me) return toast('Your device could not draw the world behind this page (' + (e && e.message || 'no WebGL') + ').', 'bad');
    mount(h('div', { class: 'stack' }, h('section', { class: 'card' }, h('h3', null, 'The world would not open'), h('p', null, 'Elysium is drawn in 3D, and this browser could not start it: ' + (e && e.message || 'WebGL is off') + '.'),
      h('p', { class: 'note' }, 'Your character is safe. Try reloading, turning on hardware acceleration in the browser’s settings, or another browser.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { location.reload(); } }, 'Reload'), h('button', { class: 'btn ghost', onclick: async function () { await realm.signOut(); me = null; render(); } }, 'Leave')))));
  }

  /* what the 3D shell (elysium-shell.js) borrows from here */
  window.ELY_UI = { h: h, chip: chip, bar: bar, fmt: fmt, toast: toast, portrait: portrait, guard: guard, SFX: SFX,
    me: function () { return me; }, setMe: function (m) { me = guard(m); }, realm: function () { return realm; }, world: function () { return world; }, freshWorld: async function () { try { var w = await realm.world(); if (w && w.count >= world.count) world = w; return world.count; } catch (e) { return null; } },  proofs: function () { return PROOFS; }, soulControl: function () { return soulControl(); },
    signOut: async function () { await realm.signOut(); me = null; render(); },
    giftSelect: function (c) { return sel([{ v: '', t: 'gift…' }, { v: 'godly', t: 'a godly gift' }, { v: 'eden', t: 'Blessing of Eden' }], '', async function (v) { if (!v) return; try { await realm.gift(c.id, v); toast('Gift given to ' + c.alias + '.'); } catch (x) { toast(x.message, 'bad'); } }); },
    views: { overview: function () { return overview(); }, 
      styleView: function () { return styleView(); }, wardrobe: function (t) { return wardrobe(t); }, bountyCard: function () { return bountyCard(); }, roster: function () { return roster(); }, guild: function (id) { return guild(id); } } };

  /* landing after falling through the home page */
  try {
    if (sessionStorage.getItem('fell')) {
      sessionStorage.removeItem('fell');
      // the verse that greets anyone who falls through the cracks
      var VERSE = ['Now, why did you go and do that?', 'Now you\u2019ve fallen through the cracks.', 'Curiosity killed the cat\u2026', 'but your curiosity has left you trapped.'];
      var L = document.getElementById('landing'); L.hidden = false; L.className = 'landing godly'; L.innerHTML = '';
      var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      var stage = h('div', { class: 'verse' });
      L.append(h('div', { class: 'glow' }), stage, h('small', { class: 'skiphint' }, 'tap to continue'));
      // spoken one line at a time: words arrive at talking pace, the line lingers, then breathes out before the next
      var t = 1.2, outAt;
      VERSE.forEach(function (txt, i) {
        var words = txt.split(' '), gap = reduce ? 0 : 0.26, speak = words.length * gap, hold = 1.7 + (i === VERSE.length - 1 ? 0.6 : 0);
        var line = h('p', { class: 'vl' + (i === VERSE.length - 1 ? ' last' : ''), style: { '--life': (speak + hold + 0.9) + 's', '--at': t + 's' } });
        words.forEach(function (w, j) { line.append(h('span', { style: { '--w': (t + j * gap) + 's' } }, w), ' '); });
        stage.append(line);
        t += speak + hold + 0.9 + 0.35;
      });
      outAt = t;
      L.append(h('span', { class: 'ttl', style: { '--in': outAt + 's' } }, 'Elysium'));
      var done = false;
      var finish = function () {
        if (done) return; done = true;
        L.classList.add('out'); document.documentElement.classList.add('landed');
        setTimeout(function () { L.remove(); }, 1300);
        setTimeout(function () { document.documentElement.classList.remove('landed'); }, 3200);
      };
      setTimeout(finish, (outAt + 2.8) * 1000);
      L.addEventListener('pointerdown', finish);
      addEventListener('keydown', function k() { removeEventListener('keydown', k); finish(); });
    }
  } catch (e) {}

  async function boot() {
    try { world = await realm.world(); } catch (e) {}
    setRealm();
    try { me = await realm.session(); } catch (e) { me = null; }
    render();
  }
  setTimeout(function () { var cu = document.getElementById('curtain'); if (cu && !document.documentElement.classList.contains('entering')) cu.classList.add('up'); }, 9000); // whatever happens, it lifts
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
})();
