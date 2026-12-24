/* Elysium — a small web RPG. Online via Supabase when configured, otherwise an offline realm in this browser. */
(function () {
  'use strict';
  var CFG = window.ELY || {};
  var OWNER = 'i de bez';
  var isOwner = function (alias) { return String(alias || '').toLowerCase() === OWNER; };
  var ALIAS_RE = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$/;
  var MIN_BITS = 256; // ≥128-bit security even against Grover's search

  /* ───────────── game rules live in elysium-sys.js; this file is the interface ───────────── */
  var D = window.ELY_DATA, SCH = D.schools, SYS = window.ELY_SYS, LOOK = window.ELY_LOOK;
  var PLAYER_CAP = SYS.PLAYER_CAP, GOD_LEVEL = SYS.GOD_LEVEL;
  var PRE = ['Echoing', 'Gilded', 'Hollow', 'Woven', 'Silent', 'Feral', 'Astral', 'Mirrored', 'Ashen', 'Gleaming', 'Wandering', 'Fractured'];
  var NOUN = ['Comet', 'Requiem', 'Lantern', 'Oath', 'Tempest', 'Sigil', 'Choir', 'Labyrinth', 'Ember', 'Mirror', 'Crown', 'Tide'];
  var ACT = window.ELY_ACT, PHYS = window.ELY_PHYS;
  var OWNER_STATS = ACT.OWNER_STATS, OWNER_SKILLS = ACT.OWNER_SKILLS;
  var GOD_LOOK = { skin: '#fff6d6', hair: 'none', hairCol: '#ffc53d', eyes: 'glow', eyeCol: '#ffc53d', outfit: 'monk', outCol: '#fffaf0', trim: '#ffc53d', mark: 'sigil', acc: 'circlet', hab: 'grove' };
  var schoolOf = function (c) { return SCH[c.affinity] || { c: '#ffc53d', g: '✦', effect: 'none', skills: [] }; };

  var hash = ACT.hash, schoolSkills = ACT.schoolSkills, validPick = ACT.validPick;
  function newCharacter(alias, pick) { var c = ACT.newCharacter(alias, pick); if (!c.kit.look) c.kit.look = LOOK.auto(alias, pick.species); return c; }
  function guard(c) { return ACT.guard(c); }
  function lookOf(c) { if (isOwner(c.alias) && !(c.kit && c.kit.look)) return GOD_LOOK; return (c.kit && c.kit.look) || LOOK.auto(c.alias, c.species); }

  /* ───────────── password entropy ───────────── */
  function bits(pw) {
    if (!pw) return 0;
    var pool = 0;
    if (/[a-z]/.test(pw)) pool += 26; if (/[A-Z]/.test(pw)) pool += 26; if (/[0-9]/.test(pw)) pool += 10;
    if (/[^A-Za-z0-9]/.test(pw)) pool += 33;
    var uniq = new Set(pw).size, eff = Math.min(pw.length, uniq * 2);
    return Math.round(eff * Math.log2(Math.max(pool, 2)));
  }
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
      if (!(await self.aliasFree(alias))) throw new Error('That alias is taken.');
      var r = await sb.auth.signUp({ email: emailFor(alias), password: pw }); err(r.error);
      if (!r.data.session) throw new Error('Realm setup: turn off "Confirm email" in Supabase Auth settings.');
      return self.create(r.data.user.id, alias, pick);
    };
    this.world = async function () { var q = await sb.from('world').select('value').eq('key', 'storms').maybeSingle(); return (q.data && q.data.value) || { count: 0 }; };
    this.book = async function () { var q = await sb.from('world').select('value').like('key', 'skill:%').limit(500); return q.error ? [] : q.data.map(function (x) { return x.value; }); };
    this.land = async function (rev) { if (rev != null) { var p = await sb.from('world').select('value->rev').eq('key', 'realm').maybeSingle(); if (!p.error && p.data && p.data.rev === rev) return null; } var q = await sb.from('world').select('value').eq('key', 'realm').maybeSingle(); return (q.data && q.data.value) || { rev: 0 }; };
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
      if (r.error) throw new Error('Alias or password not recognised.');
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
    this.worldRoom = function (me, cb) { // everyone walking the world: who is here (presence), where they are and what they say (broadcast)
      var ch = sb.channel('elysium-world', { config: { presence: { key: me.id }, broadcast: { self: false } } });
      var ident = { id: me.id, alias: me.alias, species: me.species, level: me.level, look: lookOf(me), affinity: me.affinity };
      ch.on('presence', { event: 'sync' }, function () { var st = ch.presenceState(), list = []; for (var k in st) if (st[k].length) list.push(st[k][st[k].length - 1]); cb.onSync(list); });
      ch.on('broadcast', { event: 'pos' }, function (m) { cb.onPos(m.payload); });
      ch.on('broadcast', { event: 'say' }, function (m) { cb.onSay(m.payload); });
      ch.on('broadcast', { event: 'pvp' }, function (m) { if (cb.onPvp) cb.onPvp(m.payload); }); // people fighting people (v22)
      ch.on('broadcast', { event: 'party' }, function (m) { if (cb.onParty) cb.onParty(m.payload); }); // parties (elysium-party-ui.js): display only
      ch.subscribe(function (status) { if (status === 'SUBSCRIBED') ch.track(ident); });
      return { pvp: function (m) { ch.send({ type: 'broadcast', event: 'pvp', payload: Object.assign({}, m, { id: me.id }) }); }, pos: function (p) { ch.send({ type: 'broadcast', event: 'pos', payload: Object.assign({ id: me.id, alias: me.alias, species: me.species, level: me.level, look: ident.look }, p) }); },
        party: function (m) { ch.send({ type: 'broadcast', event: 'party', payload: Object.assign({ id: me.id, alias: me.alias }, m) }); },
        say: function (t) { var m = { id: me.id, alias: me.alias, text: t }; ch.send({ type: 'broadcast', event: 'say', payload: m }); cb.onSay(m); }, leave: function () { sb.removeChannel(ch); } };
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
    this.land = async function (rev) { var v = load('realm', { rev: 0 }); return rev != null && v.rev === rev ? null : v; };
    this.book = async function () { return load('book', []); };
    this.signUp = async function (alias, pw, pick) {
      var cs = chars();
      if (cs.some(function (c) { return c.alias.toLowerCase() === alias.toLowerCase(); })) throw new Error('That alias is taken.');
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var creds = load('creds', {}); creds[alias.toLowerCase()] = { salt: Array.from(salt), hash: await kdf(pw, salt) }; store('creds', creds);
      if (!pick.look) pick = Object.assign({}, pick, { look: LOOK.auto(alias, pick.species) });
      var c = Object.assign(ACT.create(crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), alias, pick), { created_at: new Date().toISOString() });
      cs.push(c); store('chars', cs); store('session', c.id); return c;
    };
    this.signIn = async function (alias, pw) {
      var cr = load('creds', {})[alias.toLowerCase()];
      if (!cr || (await kdf(pw, new Uint8Array(cr.salt))) !== cr.hash) throw new Error('Alias or password not recognised.');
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
      var uses = window.ELY_REALM && window.ELY_REALM.USES[action], realm0 = uses ? load('realm', { rev: 0 }) : null, was = uses ? JSON.stringify(realm0) : '';
      var r = ACT.run(c, action, args, { now: Date.now(), world: load('world', { count: 0 }), roster: ACT.ACTIONS_WITH_ROSTER[action] ? cs : null, foe: foe, rows: rows, realm: uses ? realm0 : undefined });
      if (uses) { var now2 = r.realm || realm0; if (JSON.stringify(now2) !== was) { now2.rev = (now2.rev || 0) + 1; store('realm', now2); r.res.land = now2; } }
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
    this.worldRoom = function (me, cb) { // offline: other tabs of this browser walk the same world
      var bc = 'BroadcastChannel' in window ? new BroadcastChannel('ely-world') : null, ident = { id: me.id, alias: me.alias, species: me.species, level: me.level, look: lookOf(me) };
      if (bc) bc.onmessage = function (e) { var d = e.data || {}; if (d.t === 'pos') cb.onPos(d.p); else if (d.t === 'say') cb.onSay(d.m); else if (d.t === 'party' && cb.onParty) cb.onParty(d.m); else if (d.t === 'pvp' && cb.onPvp) cb.onPvp(d.m); };
      cb.onSync([ident]);
      return { pvp: function (m) { if (bc) bc.postMessage({ t: 'pvp', m: Object.assign({}, m, { id: me.id }) }); }, pos: function (p) { if (bc) bc.postMessage({ t: 'pos', p: Object.assign({}, ident, p) }); },
        party: function (m) { if (bc) bc.postMessage({ t: 'party', m: Object.assign({ id: me.id, alias: me.alias }, m) }); },
        say: function (t) { var m = { id: me.id, alias: me.alias, text: t }; cb.onSay(m); if (bc) bc.postMessage({ t: 'say', m: m }); }, leave: function () { if (bc) bc.close(); } };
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
  function sigil(c, size) { return portrait(c, size, { round: true }); }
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
  var me = null, tab = 'sheet', sub = {}, world = { count: 0 };
  function setWho() {
    who.innerHTML = '';
    var snd = h('button', { class: 'mini snd', title: 'sound', 'aria-label': 'Toggle sound', onclick: function () { snd.textContent = SFX.toggle() ? '♪' : '×'; } }, SFX.on ? '♪' : '×');
    if (me && !me.pending) who.append(snd, portrait(me, 30, { round: true, frame: false }), h('span', null, me.alias), h('button', { class: 'linkish', onclick: async function () { await realm.signOut(); me = null; tab = 'sheet'; render(); } }, 'leave'));
    else who.append(snd);
  }
  function setRealm() {
    realmEl.textContent = (realm.mode === 'online' ? 'realm · online' : 'realm · offline (this browser only)') + ' · mana storms ' + world.count;
  }
  setRealm();
  realmEl.className = 'realm ' + realm.mode;

  /* ───────────── look editor: presets, lore colours, an all-colours pool ───────────── */
  function swatches(list, cur, onpick) {
    return h('div', { class: 'swatches' }, list.map(function (c) { return h('button', { type: 'button', class: 'sw' + (c === cur ? ' on' : ''), style: { '--c': c }, 'aria-label': c, onclick: function () { onpick(c); } }); }));
  }
  function chips(list, cur, onpick, label) {
    return h('div', { class: 'chips' }, list.map(function (x) { var v = typeof x === 'object' ? x.id : x, t = typeof x === 'object' ? x.name : x;
      return h('button', { type: 'button', class: 'ch' + (v === cur ? ' on' : '') + (x.locked ? ' locked' : ''), disabled: !!x.locked, title: x.why || null, onclick: function () { onpick(v); } }, label ? label(x) : t); }));
  }
  function lookEditor(state, opts) {
    // state: { look, species }, opts: { owned: [outfit ids], mats: {}, onchange, craft }
    var box = h('div', { class: 'looked' }), prev = h('div', { class: 'look-prev' });
    var allCol = false;
    function set(k, v) { state.look[k] = v; draw(); if (opts.onchange) opts.onchange(state.look); }
    function draw() {
      var L = state.look, sp = state.species, skinList = (D.look.skin[sp] || []).concat(D.look.skin.common);
      prev.innerHTML = LOOK.svg(L, sp, { size: 170, alias: 'preview' });
      var outfits = D.look.outfit.map(function (o) {
        var owned = !o.cost || (opts.owned || []).indexOf(o.id) >= 0;
        return { id: o.id, name: o.name + (o.cost && !owned ? ' · ' + Object.keys(o.cost).map(function (m) { return o.cost[m] + ' ' + m; }).join(', ') : ''), locked: !owned && !opts.craft, why: owned ? null : 'craft it in the wardrobe' };
      });
      var rows = h('div', { class: 'look-rows' },
        h('div', { class: 'lr' }, h('b', null, 'Skin'), swatches(allCol ? D.look.allColours.concat(skinList) : skinList, L.skin, function (c) { set('skin', c); }),
          h('button', { type: 'button', class: 'mini', onclick: function () { allCol = !allCol; draw(); } }, allCol ? 'lore colours' : 'all colours')),
        h('div', { class: 'lr' }, h('b', null, 'Hair'), chips(D.look.hair, L.hair, function (v) { set('hair', v); })),
        h('div', { class: 'lr' }, h('b', null, 'Hair colour'), swatches(LOOK.HAIRC.concat(D.look.allColours.slice(0, 12)), L.hairCol, function (c) { set('hairCol', c); })),
        h('div', { class: 'lr' }, h('b', null, 'Eyes'), chips(D.look.eyes, L.eyes, function (v) { set('eyes', v); })),
        h('div', { class: 'lr' }, h('b', null, 'Eye colour'), swatches(LOOK.EYEC.concat(['#ffffff', '#ff6bd6', '#4fd6c4']), L.eyeCol, function (c) { set('eyeCol', c); })),
        h('div', { class: 'lr' }, h('b', null, 'Outfit'), chips(outfits, L.outfit, function (v) {
          var o = D.look.outfit.filter(function (x) { return x.id === v; })[0];
          if (o.cost && (opts.owned || []).indexOf(v) < 0) { if (opts.craft && opts.craft(o)) set('outfit', v); return; }
          set('outfit', v); })),
        h('div', { class: 'lr' }, h('b', null, 'Outfit colour'), swatches(D.look.allColours, L.outCol, function (c) { set('outCol', c); })),
        h('div', { class: 'lr' }, h('b', null, 'Trim'), swatches(D.look.allColours, L.trim, function (c) { set('trim', c); })),
        h('div', { class: 'lr' }, h('b', null, 'Marks'), chips(D.look.marks, L.mark, function (v) { set('mark', v); })),
        h('div', { class: 'lr' }, h('b', null, 'Accessory'), chips(D.look.acc, L.acc, function (v) { set('acc', v); })),
        h('div', { class: 'lr' }, h('b', null, 'Habitat'), chips(LOOK.HAB, L.hab || 'meadow', function (v) { set('hab', v); })));
      box.innerHTML = '';
      box.append(h('div', { class: 'look-side' }, prev, h('button', { type: 'button', class: 'btn ghost', onclick: function () {
        var r = LOOK.auto(Math.random().toString(36), state.species); r.outfit = state.look.outfit; state.look = r; draw(); if (opts.onchange) opts.onchange(r); } }, 'Randomise')), rows);
    }
    draw();
    return { el: box, redraw: draw };
  }

  /* ───────────── origin pickers (species → starting location → magic type → first tree) ───────────── */
  function choiceRow(label, keys, cur, opts, onpick) {
    var row = h('div', { class: 'affs' + (opts.wide ? ' wide' : '') }, keys.map(function (k) {
      var info = opts.info ? opts.info(k) : {};
      return h('button', { type: 'button', class: 'aff' + (k === cur ? ' on' : '') + (info.sealed ? ' sealed' : ''), disabled: !!info.sealed,
        style: { '--c': info.c || '#ffc53d' }, onclick: function () { onpick(k); } },
        info.g ? h('span', { class: 'g' }, info.g) : null, info.t || k, info.note ? h('small', null, info.note) : null);
    }));
    return [h('div', { class: 'lbl' }, label), row];
  }
  function pickers() {
    var st = { species: 'Human', origin: 'The Main Continent', school: 'Electromagnetic', tree: null, look: LOOK.auto(String(Math.random()), 'Human') };
    var box = h('div', { class: 'pickers' }), lookBox = h('div');
    var le = null;
    function draw() {
      if (!validPick(st.species, st.origin)) st.origin = Object.keys(D.origins).filter(function (o) { return validPick(st.species, o); })[0];
      var trees = D.treesBySchool[st.school] || []; if (trees.indexOf(st.tree) < 0) st.tree = trees[0];
      var lean = D.species[st.species].lean || {};
      var top = function (k) { var l = D.species[k].lean || {}; if (D.species[k].innate) return 'almost always ' + D.species[k].innate; return Object.keys(l).sort(function (a, b) { return l[b] - l[a]; }).slice(0, 2).map(function (x) { return x + ' ' + l[x] + '%'; }).join(' · '); };
      var share = function (k) { var v = lean[k]; if (v == null) return null; return v === 0 ? 'unheard of in ' + st.species : v < 2 ? 'rare: under 1 in 50 ' + st.species : v + '% of ' + st.species; };
      box.innerHTML = '';
      box.append.apply(box, [].concat(
        choiceRow('Species', Object.keys(D.species), st.species, { info: function (k) { return { note: top(k) }; } }, function (k) {
          st.species = k; if (D.species[k].innate) st.school = D.species[k].innate; var sk = (D.look.skin[k] || []).concat(D.look.skin.common); if (sk.indexOf(st.look.skin) < 0) st.look.skin = sk[0]; draw(); }),
        choiceRow('Starting location', Object.keys(D.origins).filter(function (o) { return validPick(st.species, o); }), st.origin, { wide: true }, function (k) { st.origin = k; draw(); }),
        choiceRow('Magic type', Object.keys(SCH).concat(D.sealed), st.school, { info: function (k) {
          if (D.sealed.indexOf(k) >= 0) return { sealed: true, g: '⌖', note: 'sealed' };
          return { c: SCH[k].c, g: SCH[k].g, note: share(k) };
        } }, function (k) { st.school = k; draw(); }),
        st.species === 'Giant' ? h('p', { class: 'note' }, st.school === 'Kinetic' ? 'A giant’s soul never stops holding its body up. Kinetic giants are born with Bear the Weight and Mountain Stride, and enhance their own bodies at half the mana.' : 'A giant whose soul is not kinetic is almost unheard of. It can be done; their bodies will not thank them.') : null,
        choiceRow('First magic tree', trees, st.tree, { wide: true, info: function (k) { var t = D.trees[k]; return { c: t.c, t: t.name, note: t.nodes.filter(function (n) { return n[1] && n[1].p != null; }).map(function (n) { return n[0]; }).slice(0, 2).join(' · ') + ' …' }; } }, function (k) { st.tree = k; draw(); }),
        h('div', { class: 'lbl' }, 'Your face'), lookBox));
      if (!le) { le = lookEditor({ look: st.look, species: st.species }, { onchange: function (l) { st.look = l; } }); lookBox.append(le.el); }
      else { le.el.remove(); le = lookEditor({ look: st.look, species: st.species }, { onchange: function (l) { st.look = l; } }); lookBox.append(le.el); }
    }
    draw();
    return { el: box, value: function () { return { species: st.species, origin: st.origin, school: st.school, tree: st.tree, look: st.look }; } };
  }

  /* ───────────── gate ───────────── */
  function gate(mode) {
    mode = mode || 'arrive';
    var msg = h('p', { class: 'msg', role: 'status' });
    var tabs = h('div', { class: 'gate-tabs' },
      h('button', { class: mode === 'arrive' ? 'on' : '', onclick: function () { mount(gate('arrive')); } }, 'Arrive'),
      h('button', { class: mode === 'return' ? 'on' : '', onclick: function () { mount(gate('return')); } }, 'Return'));
    var alias = h('input', { name: 'alias', required: true, maxlength: 24, autocomplete: 'username', spellcheck: 'false' });
    var pw = h('input', { name: 'password', type: 'password', required: true, maxlength: 72, autocomplete: mode === 'arrive' ? 'new-password' : 'current-password', spellcheck: 'false' });
    if (mode === 'return') {
      return h('section', { class: 'panel gate' }, tabs,
        h('form', { onsubmit: async function (e) {
          e.preventDefault(); msg.textContent = 'opening the gate…';
          try { me = await realm.signIn(alias.value.trim(), pw.value); render(); } catch (x) { msg.textContent = x.message; }
        } },
          h('label', null, 'Alias', alias), h('label', null, 'Password', pw),
          h('button', { class: 'gold', type: 'submit' }, 'Return'), msg));
    }
    var pk = pickers();
    var meter = h('div', { class: 'meter' }, h('i')), mlabel = h('span', { class: 'mlabel' });
    function upd() {
      var b = bits(pw.value), ok = b >= MIN_BITS;
      meter.firstChild.style.width = Math.min(100, b / MIN_BITS * 100) + '%';
      meter.classList.toggle('ok', ok);
      mlabel.textContent = b + ' bits · ' + Math.floor(b / 2) + '-bit vs quantum search' + (ok ? ' · post-quantum ✓' : ' · need ' + MIN_BITS);
    }
    pw.addEventListener('input', upd); upd();
    var show = h('button', { type: 'button', class: 'mini', onclick: function () { pw.type = pw.type === 'password' ? 'text' : 'password'; show.textContent = pw.type === 'password' ? 'show' : 'hide'; } }, 'show');
    var gen = h('button', { type: 'button', class: 'mini', onclick: function () { pw.value = genPassword(44); pw.type = 'text'; show.textContent = 'hide'; upd(); } }, 'generate');
    var copy = h('button', { type: 'button', class: 'mini', onclick: function () { navigator.clipboard && navigator.clipboard.writeText(pw.value); copy.textContent = 'copied'; setTimeout(function () { copy.textContent = 'copy'; }, 1200); } }, 'copy');
    return h('section', { class: 'panel gate' }, tabs,
      h('form', { onsubmit: async function (e) {
        e.preventDefault();
        var a = alias.value.trim();
        if (!ALIAS_RE.test(a)) { msg.textContent = 'Alias: 2–24 letters, numbers, spaces, . _ -'; return; }
        if (bits(pw.value) < MIN_BITS) { msg.textContent = 'Password needs ≥ ' + MIN_BITS + ' bits. Try generate.'; return; }
        msg.textContent = 'binding your soul…';
        try { me = await realm.signUp(a, pw.value, pk.value()); if (window.FX) FX.burst(innerWidth / 2, innerHeight / 2, { n: 260, power: 900 }); render(); } catch (x) { msg.textContent = x.message; }
      } },
        h('label', null, 'Alias', alias),
        pk.el,
        h('label', null, h('span', null, 'Password ', h('span', { class: 'pw-tools' }, gen, show, copy)), pw),
        meter, mlabel,
        h('button', { class: 'gold', type: 'submit' }, 'Arrive'), msg));
  }

  function pendingCreate() { // online: signed in but character row missing
    var msg = h('p', { class: 'msg' }), pk = pickers();
    return h('section', { class: 'panel gate' }, h('h2', null, me.alias), pk.el,
      h('button', { class: 'gold', onclick: async function () { try { me = await realm.create(me.id, me.alias, pk.value()); render(); } catch (x) { msg.textContent = x.message; } } }, 'Arrive'), msg);
  }
  /* ───────────── character hub ───────────── */
  var STAT_INFO = { might: ['Might', 'physical power', 'str'], reflex: ['Speed', 'pace, quicker blows, how far you move between frames', 'agi'], dexterity: ['Dexterity', 'frames in your own moves', 'dex'], endurance: ['Endurance', 'stamina (+4 each)', 'sta'], vitality: ['Vitality', 'health (+8 each)', 'hp'], capacity: ['Capacity', 'mana (+4 each)', 'mp'], control: ['Control', 'spell power', 'int'] };
  function subnav(key, items) {
    var cur = sub[key] || items[0][0];
    return h('nav', { class: 'subnav' }, items.map(function (x) { return h('button', { class: cur === x[0] ? 'on' : '', onclick: function () { sub[key] = x[0]; show(tab); } }, x[1]); }));
  }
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
      portrait(me, 150),
      h('div', { class: 'hero-txt' },
        h('h2', null, me.alias),
        h('p', { class: 'sub' }, owner ? 'God · observing' : [me.species, me.origin].join(' · ')),
        h('div', { class: 'tags' }, schools.map(function (s) { return chip((SCH[s].g || '') + ' ' + s, 'school', SCH[s].c); }),
          (k.titles || []).map(function (t) { return chip(t.name, 'title'); })),
        h('div', { class: 'lvl' + (gt ? ' sealed' : '') }, h('b', null, 'LV ' + fmt(me.level)), h('div', { class: 'xpbar' }, h('i', { style: { width: pct + '%' } })),
          h('span', null, owner ? '∞' : gt ? 'sealed at ' + gt.level : fmt(me.xp - cur) + ' / ' + fmt(next - cur) + ' xp'))));
    if (owner) {
      return h('div', { class: 'stack' }, head, h('section', { class: 'card' }, h('h3', null, 'Sovereign'),
        h('ul', { class: 'skills' }, me.skills.map(function (s) { return h('li', { class: 'sk sov' }, h('b', null, s.name), h('span', null, 'power ' + fmt(s.power))); })),
        h('div', { class: 'row' }, h('button', { class: 'btn storm', onclick: storm }, '☀ Release a mana storm'), h('span', { class: 'note' }, 'storms so far: ' + world.count))));
    }
    var statRows = SYS.STATS.map(function (x) {
      var inf = STAT_INFO[x], v = k.alloc[x] || 0;
      return h('div', { class: 'srow' }, h('div', null, h('b', null, inf[0]), h('small', null, window.ELY_BODY ? window.ELY_BODY.explain(me)[x] : inf[1])), h('span', { class: 'sval' }, fmt(st[inf[2]])), v ? h('div', { class: 'flesh', title: 'What your body has reached, of what your soul can sustain' }, h('i', { style: { width: Math.min(100, SYS.flesh(me, x) / v * 100) + '%' } }), h('small', null, SYS.flesh(me, x) >= v ? 'body at your soul’s limit' : 'body ' + SYS.flesh(me, x).toFixed(1) + ' of ' + v)) : null,
        h('div', { class: 'pm' }, h('button', { class: 'mini', disabled: v <= 0, onclick: async function () { if (await act('alloc', { stat: x, d: -1 })) show('sheet'); } }, '−'),
          h('span', null, '+' + v), h('button', { class: 'mini', disabled: SYS.pointsFree(me) <= 0 || v >= SYS.statCeiling(me), onclick: async function () { if (await act('alloc', { stat: x, d: 1 })) show('sheet'); } }, '+')));
    });
    var mats = Object.keys(k.mats).filter(function (m) { return k.mats[m] > 0; });
    return h('div', { class: 'stack' }, head, stormCard(), gatePanel(), firstSteps(), bountyCard(),
      h('div', { class: 'cols' },
        h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Body'), chip(sp.free + ' SP free', sp.free > 0 ? 'ok' : '')),
          h('p', { class: 'note' }, 'One SP becomes 5 points. A point raises what your soul can sustain; your body feels a little of it at once and has to be trained to the rest by using it: sprint and roll for Speed, strike for Might, cast for Capacity and Control, take and block blows for Vitality, vary your movements for Dexterity, run long for Endurance. It comes quickly at first and slowly near the limit. At your level a stat can hold ' + SYS.statCeiling(me) + '.'),
          h('div', { class: 'row' }, h('button', { class: 'btn', disabled: sp.free < 1, onclick: async function () { if (await act('body')) show('sheet'); } }, 'Put 1 SP into body'),
            chip(SYS.pointsFree(me) + ' points to place', SYS.pointsFree(me) > 0 ? 'ok' : '')),
          h('div', { class: 'srows' }, statRows)),
        h('section', { class: 'card' }, h('h3', null, 'Soul'),
          h('div', { class: 'kv' }, h('span', null, 'Health'), h('b', null, fmt(st.hp)), h('span', null, 'Mana'), h('b', null, fmt(st.mp)),
            h('span', null, 'Manicules'), h('b', null, fmt(me.manicules || 0)), h('span', null, 'Prana'), h('b', null, fmt(me.prana || 0)),
            h('span', null, 'Duels'), h('b', null, me.wins + ' won · ' + me.losses + ' lost'), h('span', null, 'Tamed'), h('b', null, k.tamed.length ? k.tamed.join(', ') : '—'),
            h('span', null, 'Spirit'), h('b', null, k.spirit ? k.spirit.name : '—'), k.deviant ? h('span', null, 'Soul') : null, k.deviant ? h('b', null, 'deviant: spells that hit you feed your mana') : null),
          companion(),
          h('h3', null, 'Mastery'),
          h('ul', { class: 'masts' }, schools.map(function (s) { var v = (me.masteries || {})[s] || 0; return h('li', { style: { '--c': SCH[s].c } }, h('span', null, SCH[s].g + ' ' + s), bar(v, 1000), h('b', null, fmt(v))); })),
          soulControl(),
          h('h3', null, 'Materials'),
          h('div', { class: 'tags' }, mats.length ? mats.map(function (m) { return chip(k.mats[m] + ' ' + m, 'mat'); }) : h('span', { class: 'note' }, 'monsters drop them'))),
        canSecond() ? h('section', { class: 'card' }, h('h3', null, 'Second magic type'), h('p', { class: 'note' }, 'A storm has passed. Your soul can take a second type, but no more.'),
          h('div', { class: 'affs' }, Object.keys(SCH).filter(function (k2) { return k2 !== me.affinity; }).map(function (k2) {
            return h('button', { type: 'button', class: 'aff', style: { '--c': SCH[k2].c }, onclick: function () { learnSecond(k2); } }, h('span', { class: 'g' }, SCH[k2].g), k2); }))) : null));
  }
  function firstSteps() {
    if (isOwner(me.alias)) return null;
    var k = SYS.kit(me), killed = Object.keys(k.kills).length > 0, styled = JSON.stringify(k.habits) !== JSON.stringify(D.defaultStyle);
    var steps = [
      ['Put an SP into your body and place the points', k.bodySP > 0, function () { sub.sheet = 'overview'; show('sheet'); }],
      ['Learn a second node in a magic tree', Object.keys(k.nodes).some(function (t) { return k.nodes[t] >= 2; }), function () { sub.magic = 'trees'; show('magic'); }],
      ['Change your fighting style, then test it in the lab', styled, function () { show('style'); }],
      ['Hunt in the Forest Edge', killed, function () { show('map', 'edge'); }],
      ['Drill a skill at the training ground', k.trained > 0, function () { show('map', 'city'); }],
      ['Forge a spell of your own', k.forged.length > 0, function () { sub.magic = 'forge'; show('magic'); }]
    ];
    if (steps.every(function (x) { return x[1]; }) || k.hideSteps) return null;
    return h('section', { class: 'card steps' }, h('div', { class: 'cardhead' }, h('h3', null, 'First steps'), h('button', { class: 'linkish', onclick: async function () { await act('prefs', { hideSteps: true }); show('sheet'); } }, 'hide')),
      h('ol', { class: 'blist' }, steps.map(function (x) { return h('li', { class: x[1] ? 'claimed' : '' }, h('span', { class: 'tick' }, x[1] ? '✓' : ''), h('span', null, x[0]), h('span'), x[1] ? null : h('button', { class: 'mini', onclick: x[2] }, 'go')); })));
  }
  function bountyCard() {
    if (isOwner(me.alias)) return null;
    var list = SYS.bounties(me);
    return h('section', { class: 'card bounties' }, h('div', { class: 'cardhead' }, h('h3', null, 'Today’s bounties'), chip('notice board')),
      h('ul', { class: 'blist' }, list.map(function (b) {
        return h('li', { class: b.claimed ? 'claimed' : b.done ? 'done' : '' }, h('span', { class: 'tick' }, b.claimed ? '✓' : ''), h('span', null, b.label), h('b', null, b.have + ' / ' + b.need),
          b.done && !b.claimed ? h('button', { class: 'mini', onclick: async function () { var r = await act('claim', { id: b.id }); if (r) { SFX.win(); toast('+' + fmt(r.xp) + ' xp · +' + r.n + ' ' + r.mat); show(tab, tab === 'city' ? 'board' : undefined); } } }, 'claim') : null);
      })));
  }
  function stormCard() {
    var k = SYS.kit(me);
    if (k.stormSeen == null) { if (!isOwner(me.alias)) act('storm', { stand: false }); return null; }
    if (world.count <= k.stormSeen) return null;
    return h('section', { class: 'card stormcard' }, h('h3', null, 'A mana storm'),
      h('p', null, 'Mugi’s pulse has broken over Elysium. Stand in it and your soul is reinforced, if it survives what the storm has twisted. Or shelter under Azarius.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn big', onclick: async function () {
          var before = JSON.parse(JSON.stringify(me)), r = await act('storm', { stand: true }); if (!r || !r.out) return;
          var out = r.out, beast = r.foe, k = SYS.kit(me);
          playback(before, beast, out, { terrain: 'city', onEnd: async function (wrap) {
            var won = out.result === 'win';
            titlesAt = 0;
            wrap.append(h('div', { class: 'after ' + (won ? 'won' : 'lost') }, h('b', null, won ? 'You stood through it' : 'The storm threw you down'),
              h('span', null, won ? 'Your soul is reinforced. Storms survived: ' + k.storms : 'You wake in the City, shaken but whole.'),
              h('button', { class: 'btn', onclick: function () { show('sheet'); } }, '← back')));
          } });
        } }, 'Stand in the storm'),
        h('button', { class: 'btn ghost', onclick: async function () { if (await act('storm', { stand: false })) show('sheet'); } }, 'Shelter with Azarius')));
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
  function skillsView() {
    var list = SYS.skills(me);
    return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Skills'), h('button', { class: 'btn ghost', onclick: function () { show('map', 'city'); } }, 'Train at the City →')),
      h('p', { class: 'note' }, 'Every skill levels on its own: use it in fights or drill it at the training ground. Skills at or above your level open bottlenecks.'),
      h('ul', { class: 'skl' }, list.map(function (s) {
        var r = me.kit.sk[s.id] || { lv: 1, xp: 0 }, need = SYS.skNeed(r.lv);
        return h('li', { class: (s.lv >= me.level ? 'atlv ' : '') + (s.forged ? 'forged ' : '') + (s.unique ? 'unique' : ''), style: { '--c': (SCH[s.school] || {}).c || '#ffc53d' } },
          h('div', { class: 'skn' }, h('b', null, s.name), h('small', null, [s.school, s.self ? 'self' : null, s.charge ? 'charged' : null].filter(Boolean).join(' · '))),
          h('div', { class: 'skl-lv' }, h('span', null, 'LV ' + r.lv), bar(r.xp, need)),
          h('div', { class: 'skx' }, s.p ? chip('power ' + Math.round(s.p)) : null, chip(s.soul ? 'soul ' + Math.round(s.soul * 100) + '%' : (s.mp || 0) + ' mp'), (s.fx || []).map(function (f) { return chip(f, 'fx'); })));
      })));
  }
  function wardrobe(atTailor) {
    var k = SYS.kit(me), state = { look: JSON.parse(JSON.stringify(lookOf(me))), species: me.species }, dirty = false;
    var savebtn = h('button', { class: 'btn big', onclick: async function () { if (await act('prefs', { look: state.look })) { toast('Saved. Your body will show it next time you wake at a well.'); setWho(); } } }, 'Save look');
    var le = lookEditor(state, { owned: k.wardrobe, mats: k.mats, onchange: function () { dirty = true; }, craft: atTailor === false ? null : function (o) {
      var have = Object.keys(o.cost).every(function (m) { return (k.mats[m] || 0) >= o.cost[m]; });
      if (!have) { toast('Needs ' + Object.keys(o.cost).map(function (m) { return o.cost[m] + ' ' + m; }).join(', ') + '.', 'bad'); return false; }
      act('craft', { id: o.id }).then(function (r) { if (r) { toast('Crafted: ' + o.name); if (window.ELY_UI.world3d) window.ELY_UI.world3d.openStatus('look', true); else show('sheet'); } });
      return false; } });
    return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Look'), savebtn), atTailor === false ? h('p', { class: 'note' }, 'New outfits are crafted at the Tailor in the City.') : null, le.el);
  }
  function sheet() {
    if (isOwner(me.alias)) return overview();
    var v = sub.sheet || 'overview';
    return h('div', null, subnav('sheet', [['overview', 'Overview'], ['skills', 'Skills'], ['wardrobe', 'Wardrobe']]),
      v === 'skills' ? skillsView() : v === 'wardrobe' ? wardrobe() : overview());
  }

  /* ───────────── magic: trees and the spell forge ───────────── */
  function treesView() {
    var sp = SYS.sp(me), schools = SYS.schoolsOf(me);
    return h('div', { class: 'stack' }, h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Magic trees'), chip(sp.free + ' SP free', sp.free > 0 ? 'ok' : '')),
      h('p', { class: 'note' }, 'Each node costs SP and needs mastery in its magic type. Mastery grows every time you cast.')),
      schools.map(function (s) {
        return h('div', { class: 'stack' }, (D.treesBySchool[s] || []).map(function (tid) {
          var t = D.trees[tid], have = (me.kit.nodes[tid] || 0);
          return h('section', { class: 'card tree', style: { '--c': t.c } }, h('div', { class: 'cardhead' }, h('h3', null, t.name), chip(s + ' · mastery ' + fmt((me.masteries || {})[s] || 0))),
            h('ol', { class: 'nodes' }, t.nodes.map(function (n, i) {
              var stt = SYS.nodeState(me, tid, i), d = n[1] || {}, kind = i === 3 ? 'slot' : i === 4 ? 'cap' : d.p != null ? 'spell' : 'passive';
              var desc = kind === 'slot' ? 'one more forged spell' : d.p != null ? [d.p ? 'power ' + d.p : null, d.mp ? d.mp + ' mp' : null, d.soul ? 'soul ' + Math.round(d.soul * 100) + '%' : null, d.charge ? 'charged' : null, d.self ? 'self' : null].concat(d.fx || []).filter(Boolean).join(' · ')
                : Object.keys(d).map(function (x) { return '+' + Math.round(d[x] * 100) + '% ' + x; }).join(' · ');
              return h('li', { class: 'node ' + kind + (i < have ? ' owned' : stt.ok ? ' open' : ' locked') },
                h('b', null, n[0]), h('small', null, desc),
                i < have ? chip('learned', 'ok') : h('button', { class: 'mini', disabled: !stt.ok, title: stt.why || '', onclick: async function () { if (await act('node', { tree: tid, i: i })) show('magic'); } }, stt.ok ? 'learn · ' + stt.cost + ' SP' : stt.why));
            })));
        }));
      }));
  }
  /* ───────────── spell forge: describe it, then the physics decides ───────────── */
  var forgeDraft = null, PROOFS = {};
  fetch((CFG.home || '/') + 'assets/data/proofs.json?t=' + Math.floor(Date.now() / 600000)).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { PROOFS = j || {}; }).catch(function () {});
  function fnum(x) { if (x == null || !isFinite(x)) return ''; var a = Math.abs(x); return a !== 0 && (a < 1e-3 || a >= 1e7) ? x.toExponential(3).replace(/\.?0+e/, 'e') : String(+x.toPrecision(4)); }
  function forgeView() {
    var k = SYS.kit(me), slots = SYS.slots(me), mine = SYS.schoolsOf(me), owner = isOwner(me.alias);
    var mechs = Object.keys(PHYS.MECH).filter(function (id) { return owner || PHYS.MECH[id].schools.some(function (s) { return mine.indexOf(s) >= 0; }); });
    var d = forgeDraft = forgeDraft || { name: '', text: '', recipe: null };
    if (window.ELY_UI.forgeSeed) { d.text = window.ELY_UI.forgeSeed.text; d.recipe = window.ELY_UI.forgeSeed.recipe; window.ELY_UI.forgeSeed = null; }
    var name = h('input', { maxlength: 40, placeholder: 'name your spell', value: d.name, oninput: function () { d.name = name.value; } });
    var text = h('textarea', { rows: 3, maxlength: 600, placeholder: 'describe what your soul does, with numbers if you like: "hurl a 50 g stone at 300 m/s"', oninput: function () { d.text = text.value; } });
    text.value = d.text;
    var recBox = h('div', { class: 'recipe' }), verdict = h('div', { class: 'verdict' });
    function field(key, val, onv) {
      var f = PHYS.FIELDS[key], inp = h('input', { inputmode: 'decimal', value: fnum(val), 'aria-label': f.label });
      inp.addEventListener('input', function () { var v = parseFloat(inp.value); if (isFinite(v)) { onv(v); recheck(); } });
      return h('label', { class: 'rf' }, h('span', null, f.label), h('span', { class: 'ri' }, inp, h('small', null, f.unit)));
    }
    function drawRecipe() {
      recBox.innerHTML = ''; var r = d.recipe; if (!r) return;
      var m = PHYS.MECH[r.mech];
      recBox.append.apply(recBox, [
        h('label', { class: 'rf wide' }, h('span', null, 'what your soul does'), sel(mechs.map(function (id) { return { v: id, t: PHYS.MECH[id].name + ' · ' + PHYS.MECH[id].schools.filter(function (s) { return owner || mine.indexOf(s) >= 0; }).join('/') }; }), r.mech, function (v) { d.recipe = PHYS.defaults(me, v); drawRecipe(); recheck(); })),
        m.fields.map(function (key) { return field(key, r[key], function (v) { r[key] = v; }); }),
        m.self ? null : [field('distance', r.distance, function (v) { r.distance = v; }),
          h('label', { class: 'rf' }, h('span', null, 'shape'), sel(PHYS.SHAPES, r.shape, function (v) { r.shape = v; if (v === 'touch') r.distance = Math.min(r.distance, 1); drawRecipe(); recheck(); }))],
        h('p', { class: 'note law' }, m.law)].flat(Infinity).filter(Boolean));
    }
    function recheck() {
      verdict.innerHTML = ''; if (!d.recipe) return;
      var res = PHYS.check(me, d.recipe, d.text);
      verdict.append(h('ul', { class: 'facts' }, res.facts.map(function (f) { return h('li', null, f); })));
      if (!res.ok) { verdict.append(h('div', { class: 'refuse' }, res.why.map(function (w) { return h('p', null, w); }))); return; }
      var sp = res.spell;
      verdict.append(h('div', { class: 'formcard', style: { '--c': (SCH[res.school] || {}).c } },
        h('div', { class: 'kv' }, h('span', null, 'Magic type'), h('b', null, res.school), h('span', null, 'Power'), h('b', null, sp.p || (sp.self ? 'self' : '—')),
          h('span', null, 'Cost'), h('b', null, sp.soul ? Math.round(sp.soul * 100) + '% of your life' : sp.mp + ' mana'), h('span', null, 'Effects'), h('b', null, sp.fx.join(', ') || 'none'),
          h('span', null, 'Charged'), h('b', null, sp.charge ? 'yes, can be interrupted' : 'no')),
        h('button', { class: 'btn big', disabled: k.forged.length >= slots, onclick: async function () {
          var r = await act('bind', { name: d.name, text: d.text, recipe: d.recipe });
          if (r) { toast('Bound to your soul: ' + r.spell.name); forgeDraft = null; show('magic'); } } }, k.forged.length >= slots ? 'No free slot' : 'Bind to soul')));
    }
    async function read() {
      if (!d.text.trim()) return toast('Describe the spell first.');
      var r = null;
      if (realm.call && CFG.ai) { try { r = (await realm.call('judge', { text: d.text })).res; } catch (x) { r = null; } }
      if (!r) r = { recipe: PHYS.parse(me, d.text) };
      d.recipe = r.recipe; drawRecipe(); recheck();
    }
    if (!d.recipe && mechs.length) d.recipe = PHYS.defaults(me, mechs[0]);
    drawRecipe(); recheck();
    return h('div', { class: 'stack' },
      h('section', { class: 'card forge' }, h('div', { class: 'cardhead' }, h('h3', null, 'Spell forge'), chip(k.forged.length + ' / ' + slots + ' slots')),
        h('p', { class: 'note' }, 'A spell is what your soul does to matter, and how much. Real formulas turn it into joules; your soul converts ' + (owner ? 'anything' : PHYS.fmtJ(PHYS.budget(me, mine[0])) + ' of ' + mine[0]) + ' per cast, reaches ' + (owner ? 'everywhere' : Math.round(PHYS.reach(me)) + ' m') + ', and nothing breaks the laws: no light speed, nothing below absolute zero, no energy from nothing, no teleporting.'),
        h('label', null, 'Name', name), h('label', null, 'The spell', text),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: read }, 'Read my description'), h('span', { class: 'note' }, CFG.ai ? 'read by a model, checked by physics' : 'read by the rules, checked by physics')),
        recBox, verdict),
      k.forged.length ? h('section', { class: 'card' }, h('h3', null, 'Bound spells'), h('p', { class: 'note' }, 'Each bound spell is also proved lawful in Lean, a proof checker, within a couple of hours: energy within your soul’s cast, slower than light, above absolute zero, within reach.'), h('ul', { class: 'skl' }, k.forged.map(function (f, i) {
        var mm = f.recipe && PHYS.MECH[f.recipe.mech], lf = PHYS.leanForm(f), pr = lf && PROOFS[lf.key];
        return h('li', { style: { '--c': (SCH[f.school] || {}).c } }, h('div', { class: 'skn' }, h('b', null, f.name), h('small', null, f.text)),
          h('div', { class: 'skx' }, lf ? h('span', { class: 'chip ' + (pr ? (pr.ok ? 'ok' : 'st warn') : ''), title: lf.statement }, pr ? (pr.ok ? '✓ proved in Lean' : '✗ Lean refused') : 'awaiting proof') : null, chip(mm ? mm.name : (f.form || {}).effect || 'spell'), f.joules != null ? chip(PHYS.fmtJ(f.joules)) : null, f.p ? chip('power ' + f.p) : null, chip(f.soul ? Math.round(f.soul * 100) + '% life' : f.mp + ' mp')),
          h('button', { class: 'mini del', onclick: async function (e) { if (!confirmStep(e.currentTarget)) return; if (await act('unbind', { i: i })) show('magic'); } }, 'unbind'));
      }))) : null);
  }
  function magic() { var v = sub.magic || 'trees'; return h('div', null, subnav('magic', [['trees', 'Trees'], ['forge', 'Spell forge']]), v === 'forge' ? forgeView() : treesView()); }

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
    var lab = h('div', { class: 'lab-out' });
    function draw() {
      box.innerHTML = '';
      box.append(h('section', { class: 'card style' }, h('div', { class: 'cardhead' }, h('h3', null, 'Fighting style'), chip(hs.length + ' / ' + habitSlots() + ' habits')),
        h('p', { class: 'note' }, 'Every turn the first habit that matches fires. Order is everything: one style can crush another, so write habits that adapt mid-fight.'),
        h('ol', { class: 'habits' }, hs.map(row)),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', disabled: hs.length >= habitSlots(), onclick: function () { hs.push({ on: true, c: 'always', a: 'strongest' }); draw(); } }, '+ habit'),
          h('button', { class: 'btn ghost', onclick: function () { k.habits = hs = JSON.parse(JSON.stringify(D.defaultStyle)); draw(); } }, 'reset'),
          h('button', { class: 'btn', onclick: async function () { if (await act('prefs', { habits: hs })) { toast('Style saved.'); hs = SYS.kit(me).habits; } } }, 'Save style'))),
        h('section', { class: 'card' }, h('h3', null, 'Test lab'), h('p', { class: 'note' }, 'Run 40 practice fights with this style. Nothing is saved or earned.'),
          h('div', { class: 'row' }, labPick, h('button', { class: 'btn', onclick: runLab }, 'Run 40 fights')), lab));
    }
    var zones = D.region.zones.filter(function (z) { return !z.safe; }), opts = [];
    zones.forEach(function (z) { z.monsters.forEach(function (m, i) { if (m.type !== 'micro') opts.push({ v: z.id + ':' + i, t: m.name + ' (' + m.type + ') · ' + z.name }); }); });
    var labSel = opts[0].v, labPick = sel(opts, labSel, function (v) { labSel = v; });
    function runLab() {
      var p = labSel.split(':'), z = zones.filter(function (x) { return x.id === p[0]; })[0], m = z.monsters[+p[1]], terrain = D.zoneTerrain[z.id];
      var L = isOwner(me.alias) ? z.lv[1] : me.level, wins = 0, turns = 0, fired = {};
      for (var i = 0; i < 40; i++) {
        var mon = SYS.monster(m, L, m.type, world.count), out = SYS.fight(JSON.parse(JSON.stringify(me)), mon, { terrain: terrain });
        if (out.result === 'win' || out.result === 'tamed') wins++;
        out.events.forEach(function (e) { if (e.who === 'A' && e.habit != null) fired[e.habit] = (fired[e.habit] || 0) + 1; if (e.who === 'A' && e.kind !== 'tick') turns++; });
      }
      lab.innerHTML = '';
      lab.append(h('div', { class: 'labres' }, h('b', { class: 'big' }, Math.round(wins / 40 * 100) + '%'), h('span', null, 'won against a level ' + L + ' ' + m.name + ' on ' + D.terrain[terrain].name + ' · about ' + Math.round(turns / 40) + ' of your turns a fight')),
        h('ol', { class: 'firing' }, hs.map(function (hb, i) { return h('li', null, h('span', null, '#' + (i + 1)), bar(fired[i] || 0, Math.max.apply(null, Object.keys(fired).map(function (x) { return fired[x]; }).concat([1]))), h('b', null, (fired[i] || 0) + ' times')); })));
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
  /* ───────────── battle playback: the engine fights instantly, the screen replays it ───────────── */
  var FX_COL = { burn: '#ff5a2b', poison: '#b46bff', shock: '#4fb3ff', corrode: '#7ee05a', blind: '#c8c8d8', stun: '#ffe14d', freeze: '#7fe3ff', slow: '#8aa0ff', weaken: '#ff9ec4', shield: '#ffffff', haste: '#ffc53d', regen: '#5cffb0', drain: '#a98bff' };
  function playback(Asrc, Bsrc, out, opt) {
    var cards = {}, log = h('ol', { class: 'blog' });
    function card(src, side) {
      var max = side === 'A' ? out.A.max : out.B.max;
      var hp = bar(max.hp, max.hp, 'hp'), mp = bar(max.mp, max.mp, 'mp'), sts = h('div', { class: 'sts' }), hpn = h('span', { class: 'hpn' }, fmt(max.hp));
      var el = h('div', { class: 'fighter side' + side + (src.monster ? ' mon ' + src.monster : '') + (isOwner(src.alias) ? ' sov' : '') },
        portrait(src, 96), h('b', null, src.alias), h('span', { class: 'flv' }, 'LV ' + fmt(src.level) + (src.monster && src.monster !== 'normal' ? ' · ' + src.monster : '')), hp, hpn, mp, sts);
      cards[side] = { el: el, hp: hp.firstChild, mp: mp.firstChild, sts: sts, max: max, hpn: hpn };
      return el;
    }
    var terr = D.terrain[opt.terrain] || { name: '' };
    var stage = h('div', { class: 'duel' }, card(Asrc, 'A'), h('div', { class: 'vs' }, h('span', null, 'VS'), terr.name ? h('small', null, terr.name) : null), card(Bsrc, 'B'));
    var wrap = h('section', { class: 'card duelwrap' }, stage, log);
    mount(h('div', null, wrap));
    function name(side) { return side === 'A' ? Asrc.alias : Bsrc.alias; }
    function upd(e) {
      ['A', 'B'].forEach(function (s) { var c = cards[s], hpv = e['hp' + s], mpv = e['mp' + s];
        if (hpv == null) return;
        c.hp.style.width = Math.max(0, hpv / c.max.hp * 100) + '%'; c.mp.style.width = Math.max(0, mpv / Math.max(1, c.max.mp) * 100) + '%'; c.hpn.textContent = fmt(hpv);
        c.sts.innerHTML = ''; (e['s' + s] || []).forEach(function (x) { if (x !== 'charging') c.sts.append(chip(x, 'st', FX_COL[x])); else c.sts.append(chip('gathering', 'st warn')); }); });
    }
    function line(e) {
      var who = name(e.who), hb = e.habit != null && e.who === 'A' ? h('span', { class: 'hb' }, '#' + (e.habit + 1)) : null, t;
      switch (e.kind) {
        case 'start': return null;
        case 'tick': t = who + ' takes ' + fmt(e.dmg) + ' from ' + e.fx; break;
        case 'lost': t = who + ' loses the turn · ' + e.why; break;
        case 'broken': t = who + '’s spell is broken'; break;
        case 'guard': t = who + ' guards · +' + e.mp + ' mana'; break;
        case 'focus': t = who + ' focuses'; break;
        case 'charge': t = who + ' gathers ' + e.name + '…'; break;
        case 'tamed': t = who + ' tames ' + name(e.who === 'A' ? 'B' : 'A') + '!'; break;
        case 'tameFail': t = who + ' tries to tame · it resists'; break;
        case 'pet': t = who + '’s ' + e.name + ' ' + (e.pet || '') + ' · ' + (e.miss ? 'misses' : fmt(e.dmg)); break;
        case 'self': t = who + ' · ' + e.name + (e.heal ? ' · heals ' + fmt(e.heal) : '') + (e.fx && e.fx.length ? ' · ' + e.fx.join(', ') : ''); break;
        default:
          t = who + ' · ' + e.name + (e.release ? ' (released)' : '') + (e.terrain ? ' (terrain)' : '') + ' · ' + (e.miss ? (e.dodged ? 'dodged' : 'misses') : fmt(e.dmg) + (e.crit ? ' crit' : '') + (e.hits ? ' ×' + e.hits : '')) +
            (e.boosted ? ' · terrain' : '') + (e.absorbed ? ' · ' + e.absorbed + ' shielded' : '') + (e.fx && e.fx.length ? ' · ' + e.fx.join(', ') : '') + (e.leech ? ' · drinks ' + e.leech : '') + (e.fed ? ' · ' + name(e.who === 'A' ? 'B' : 'A') + ' feeds on it (+' + e.fed + ' mana)' : '');
      }
      return h('li', { class: 'ev ' + e.kind + ' w' + e.who + (e.crit ? ' crit' : '') + (e.sovereign ? ' sov' : '') }, hb, t);
    }
    function fx(e) {
      if (e.kind === 'self' && e.heal) SFX.heal();
      if ((e.kind === 'hit' || e.kind === 'pet') && !e.miss) { if (e.crit) SFX.crit(); else SFX.hit(); }
      if (!window.FX || e.kind !== 'hit' || e.miss) return;
      var tgt = cards[e.who === 'A' ? 'B' : 'A'].el, r = tgt.getBoundingClientRect();
      var hue = { Thermal: 15, Electromagnetic: 50, Kinetic: 30, Chemistry: 100, Antimatter: 290, Healing: 150, Manipulation: 265, Demon: 350 }[e.school];
      FX.burst(r.left + r.width / 2, r.top + r.height / 3, { n: e.crit ? 90 : 40, power: e.crit ? 520 : 300, hue: hue });
      tgt.classList.remove('hit'); void tgt.offsetWidth; tgt.classList.add('hit');
      if (e.sovereign === 'blackhole') { tgt.appendChild(h('span', { class: 'bh' })); tgt.classList.add('sucked'); FX.shake(30); }
      if (e.sovereign === 'delete') { tgt.classList.add('deleted'); tgt.appendChild(h('span', { class: 'stamp' }, 'DELETED')); }
      if (e.sovereign === 'steal') { tgt.classList.add('drained'); cards[e.who].el.classList.add('charged'); }
    }
    var i = 0, ev = out.events, skip = false;
    var skipBtn = h('button', { class: 'linkish skip', onclick: function () { skip = true; } }, 'skip ›');
    wrap.insertBefore(skipBtn, log);
    (function step() {
      if (i >= ev.length) { skipBtn.remove(); if (out.result === 'lose') SFX.lose(); else SFX.win(); return opt.onEnd(wrap); }
      var e = ev[i++]; upd(e); var l = line(e); if (l) log.prepend(l); if (!skip) fx(e);
      setTimeout(step, skip ? 0 : e.kind === 'start' ? 300 : e.kind === 'tick' ? 260 : 520);
    })();
  }

  /* ───────────── arena: duels between players' styles ───────────── */
  async function arena() {
    var list = (await realm.characters()).filter(function (c) { return c.id !== me.id; }), owner = isOwner(me.alias);
    var monks = isOwner(me.alias) ? [] : D.monks.map(monkAt);
    return h('div', { class: 'stack' }, monks.length ? h('section', { class: 'card' }, h('h3', null, 'Sparring monks'), h('p', { class: 'note' }, 'Practice partners at your level. Each fights with a style worth learning to counter.'),
      h('ul', { class: 'foes' }, monks.map(function (m) { var tr = D.trees[m.kit.nodes ? Object.keys(m.kit.nodes)[0] : ''];
        return h('li', null, portrait(m, 48, { round: true, frame: false }), h('div', null, h('b', null, m.alias), h('small', null, 'LV ' + m.level + ' · ' + m.affinity + (tr ? ' · ' + tr.name : ''))), h('span'),
          h('button', { class: 'btn', onclick: function () { sparIdx(monks.indexOf(m)); } }, 'Spar')); }))) : null,
      h('section', { class: 'card arena' }, h('h3', null, 'Arena'), h('p', { class: 'note' }, 'Duels pit your fighting style against theirs. Nothing is lost but pride.'),
      h('ul', { class: 'foes' }, list.length ? list.map(function (c) {
        guard(c);
        return h('li', { class: isOwner(c.alias) ? 'sov' : '' }, portrait(c, 48, { round: true, frame: false }), h('div', null, h('b', null, c.alias), h('small', null, 'LV ' + fmt(c.level) + ' · ' + (c.species || '') + ' · ' + c.affinity)),
          owner ? sel([{ v: '', t: 'gift…' }, { v: 'godly', t: 'a godly gift' }, { v: 'eden', t: 'Blessing of Eden' }], '', async function (v) {
            if (!v) return; try { await realm.gift(c.id, v); toast('Gift given to ' + c.alias + '.'); } catch (x) { toast(x.message, 'bad'); } }) : null,
          h('button', { class: 'btn', onclick: function () { duel(c); } }, 'Duel'));
      }) : h('li', { class: 'empty' }, 'No one else has arrived yet.'))));
  }
  function monkAt(m) { return ACT.monkAt(m, me); }
  function spar(m) { sparIdx(D.monks.indexOf(m.__src || m)); }
  async function sparIdx(i) {
    var before = JSON.parse(JSON.stringify(me)), r = await act('spar', { monk: i }); if (!r || !r.out) return;
    var out = r.out, foe = r.foe;
    playback(before, foe, out, { terrain: 'city', onEnd: async function (wrap) {
      var win = out.result === 'win';
      wrap.append(h('div', { class: 'after ' + (win ? 'won' : 'lost') }, h('b', null, win ? 'You win the bout' : 'The monk bows'), h('span', null, win ? '+' + fmt(r.r.gained || 0) + ' xp' : 'Study their style, then adjust yours.'),
        h('button', { class: 'btn', onclick: function () { sparIdx(i); } }, 'Again'), h('button', { class: 'linkish', onclick: function () { show('arena'); } }, '← arena')));
    } });
  }
  async function duel(foe) {
    var before = JSON.parse(JSON.stringify(me)), r = await act('duel', { foe: foe.id }); if (!r || !r.out) return;
    var out = r.out;
    playback(before, r.foe || foe, out, { terrain: 'city', onEnd: async function (wrap) {
      var win = out.result === 'win';
      wrap.append(h('div', { class: 'after ' + (win ? 'won' : 'lost') }, h('b', null, win ? 'Victory' : 'Defeat'), h('span', null, '+' + r.gain + ' xp'),
        h('button', { class: 'btn', onclick: function () { duel(foe); } }, 'Again'), h('button', { class: 'linkish', onclick: function () { show('arena'); } }, '← arena')));
    } });
  }

  /* ───────────── hunting on the map ───────────── */
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function spawn(z) {
    var roll = Math.random(), type = roll < 0.06 ? 'micro' : roll < 0.06 + z.boss ? 'boss' : 'normal';
    var pool = z.monsters.filter(function (m) { return m.type === type; });
    if (!pool.length) { type = 'normal'; pool = z.monsters.filter(function (m) { return m.type === 'normal'; }); }
    var m = pool[(Math.random() * pool.length) | 0];
    var L = isOwner(me.alias) ? z.lv[1] : me.level, M = Math.max(z.lv[0], Math.min(z.lv[1], L + rnd(-2, 3)));
    return SYS.monster(m, M, type, world.count);
  }
  var HUNT_COOL = 12000;
  async function hunt(z) {
    var before = JSON.parse(JSON.stringify(me)), res = await act('hunt', { zone: z.id }); if (!res || !res.out) return;
    showHunt(z, before, res);
  }
  function showHunt(z, before, res) {
    var mon = res.mon, out = res.out, r = res.r || {};
    playback(before, mon, out, { terrain: res.terrain, onEnd: async function (wrap) {
      var lost = out.result === 'lose', lines = [];
      if (out.result === 'tamed') lines.push('Tamed the ' + mon.alias + '. It follows you now.');
      if (!lost) { lines.push('+' + fmt(r.xp || 0) + ' xp'); if (r.mats) lines.push('+' + r.mats + ' ' + r.mat); if (r.ups && r.ups.length) lines.push(r.ups.length + ' skill level' + (r.ups.length > 1 ? 's' : '') + ' up'); if (r.capped) lines.push('XP sealed at the bottleneck'); }
      else lines.push('You fall back to the trail, wounded. Rest 30 seconds.');
      if (me.level > res.before) { lines.push('LEVEL ' + me.level); SFX.level(); if (window.FX) FX.burst(innerWidth / 2, innerHeight / 3, { n: 420, power: 1200, hue: 50 }); }
      wrap.append(h('div', { class: 'after ' + (lost ? 'lost' : 'won') }, h('b', null, lost ? 'Defeat' : out.result === 'tamed' ? 'Tamed' : 'Victory'), h('span', null, lines.join(' · ')),
        h('button', { class: 'btn', onclick: function () { show('map', z.id); } }, '← map')));
    } });
  }

  /* ───────────── training ground: a timing drill ───────────── */
  var TRAIN_COOL = 8000, lastTrain = 0;
  function drill(skillId) {
    var lifting = skillId === 'lift';
    var s = lifting ? { name: 'the lifting stone', school: 'Kinetic', lv: Math.min(60, Math.round(me.level / 2)) } : SYS.skills(me).filter(function (x) { return x.id === skillId; })[0]; if (!s) return;
    var reps = lifting ? 3 : 5, done = 0, scores = [], ring = h('div', { class: 'ring' }), target = h('div', { class: 'target' }), info = h('p', { class: 'note' }, 'Tap, click or press space when the ring meets the circle.'), res = h('div', { class: 'drill-res' });
    var arena = h('div', { class: 'drill', style: { '--c': (SCH[s.school] || {}).c || '#ffc53d' } }, target, ring);
    var box = h('section', { class: 'card drillcard' }, h('div', { class: 'cardhead' }, h('h3', null, lifting ? 'The lifting stone' : 'Training · ' + s.name), lifting ? chip('best ' + fmt(me.kit.lift || 0) + ' kg') : chip('LV ' + s.lv)), info, arena, res);
    mount(h('div', null, box));
    var t0 = performance.now(), period = Math.max(700, 1300 - s.lv * 6), raf, live = true;
    function scale(now) { var p = ((now - t0) % period) / period; return 2.6 - 2.4 * p; }
    function frame(now) { if (!live) return; ring.style.transform = 'translate(-50%,-50%) scale(' + scale(now) + ')'; raf = requestAnimationFrame(frame); }
    raf = requestAnimationFrame(frame);
    function hit() {
      if (!live) return;
      var sc = scale(performance.now()), acc = Math.max(0, 1 - Math.abs(sc - 1) / .6);
      scores.push(acc); done++;
      arena.classList.remove('good', 'meh', 'miss'); void arena.offsetWidth; arena.classList.add(acc > .8 ? 'good' : acc > .4 ? 'meh' : 'miss');
      res.textContent = scores.map(function (x) { return x > .8 ? '◆' : x > .4 ? '◇' : '·'; }).join(' ');
      if (done >= reps) finish();
    }
    function key(e) { if (e.code === 'Space') { e.preventDefault(); hit(); } }
    arena.addEventListener('pointerdown', hit); addEventListener('keydown', key);
    async function finish() {
      live = false; cancelAnimationFrame(raf); removeEventListener('keydown', key);
      var acc = scores.reduce(function (a, b) { return a + b; }, 0) / scores.length;
      lastTrain = Date.now();
      if (lifting) {
        var L = await act('lift', { acc: acc }); if (!L) return;
        box.append(h('div', { class: 'after won' }, h('b', null, fmt(L.kg) + ' kg'),
          h('span', null, 'body ' + fmt(L.body) + ' kg' + (L.magic ? ' · Kinetic ' + fmt(L.magic) + ' kg' : '') + (L.record ? ' · a new best' : ' · best ' + fmt(L.best) + ' kg') + ' · +' + fmt(L.xp) + ' xp'),
          h('button', { class: 'btn', onclick: function () { show('city', lifting ? 'stone' : 'training'); } }, '← City')));
        return;
      }
      var r = await act('train', { skill: skillId, acc: acc }); if (!r) return;
      box.append(h('div', { class: 'after won' }, h('b', null, Math.round(acc * 100) + '% clean'),
        h('span', null, s.name + ' LV ' + r.lv + (r.skillUps ? ' (+' + r.skillUps + ')' : '') + ' · +' + fmt(r.xp) + ' xp' + (r.capped ? ' · sealed at the bottleneck' : '') + (me.kit.trained === D.studentAt ? ' · the monks take notice' : '')),
        h('button', { class: 'btn', onclick: function () { show('city', lifting ? 'stone' : 'training'); } }, '← City')));
    }
  }

  /* ───────────── the City of Monks: a place to walk around ───────────── */
  var CITY = [
    { id: 'pagoda', name: 'Azarius’s Pagoda', x: 50, y: 27, stand: [50, 45] },
    { id: 'library', name: 'The Library', x: 19, y: 39, stand: [20, 56] },
    { id: 'dojo', name: 'Sparring Hall', x: 79, y: 41, stand: [79, 72] },
    { id: 'teahouse', name: 'Teahouse', x: 12, y: 62, stand: [16, 74] },
    { id: 'tailor', name: 'Tailor', x: 34, y: 60, stand: [35, 73] },
    { id: 'board', name: 'Notice board', x: 53, y: 58, stand: [52, 70] },
    { id: 'training', name: 'Training ground', x: 69, y: 79, stand: [64, 86] },
    { id: 'stone', name: 'Lifting stone', x: 89, y: 61, stand: [87, 84] },
    { id: 'gate', name: 'Gate to the forest', x: 8, y: 86, stand: [12, 90] }
  ];
  var cityPos = null, CITY_SVG = null;
  function citySvg() {
    if (CITY_SVG) return CITY_SVG;
    var INK = '#1b1b2f', o = [];
    o.push('<svg class="citysvg" viewBox="0 0 1000 620" aria-hidden="true"><defs>' +
      '<linearGradient id="ct-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc6ff"/><stop offset=".55" stop-color="#dcefff"/><stop offset="1" stop-color="#fff3df"/></linearGradient>' +
      '<linearGradient id="ct-mt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc29a"/><stop offset="1" stop-color="#7fae86"/></linearGradient>' +
      '<pattern id="ct-tile" width="40" height="22" patternUnits="userSpaceOnUse"><rect width="40" height="22" fill="#efe5cf"/><path d="M0 21.5H40M20 0V11M0 11H40M0 0V11" stroke="#d9cbaa" stroke-width="1.5" fill="none"/></pattern>' +
      '<pattern id="ct-sand" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#f1d9a6"/><circle cx="3" cy="4" r="1" fill="#dcbf86"/><circle cx="9" cy="9" r="1" fill="#dcbf86"/></pattern></defs>');
    o.push('<rect width="1000" height="620" fill="url(#ct-sky)"/>');
    for (var i = -4; i < 14; i++) o.push('<path d="M' + (i * 90) + ' 0l90 0l-160 330l-90 0z" fill="#fff" opacity=".16"/>');
    o.push('<g fill="none" stroke="#ffc53d" stroke-width="3" opacity=".9"><circle cx="840" cy="78" r="34" fill="#ffe7a0"/><circle cx="840" cy="78" r="48"/><circle cx="840" cy="78" r="60" opacity=".5"/></g>');
    // clouds
    [[150, 70, 1], [360, 40, .8], [660, 95, .9]].forEach(function (c) {
      o.push('<g transform="translate(' + c[0] + ' ' + c[1] + ') scale(' + c[2] + ')" class="ct-cloud"><path d="M0 20q0-18 22-18q8-14 28-10q16-8 30 6q22 0 22 22z" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/></g>');
    });
    // far mountains
    o.push('<path d="M0 260L90 170L160 220L250 130L340 210L420 160L520 230L620 150L720 220L820 140L920 210L1000 170V330H0Z" fill="#c3c9ec" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>');
    o.push('<path d="M232 148L250 130L268 150L256 146L248 154Z M603 168L620 150L638 170L626 166L616 174Z M803 158L820 140L838 160L826 156L816 164Z" fill="#fff"/>');
    // the mountain the pagoda stands on, with terraces and stairs
    o.push('<path d="M280 380Q360 250 430 220Q470 120 500 110Q530 120 570 220Q640 250 720 380Z" fill="url(#ct-mt)" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>');
    [[350, 330, 650], [400, 280, 600], [440, 240, 560]].forEach(function (t) { o.push('<path d="M' + t[0] + ' ' + t[1] + 'Q500 ' + (t[1] - 16) + ' ' + t[2] + ' ' + t[1] + '" fill="none" stroke="#5f8f6c" stroke-width="3"/>'); });
    o.push('<path d="M486 380L492 200H508L514 380Z" fill="#e8dcc2" stroke="' + INK + '" stroke-width="2.5"/>');
    for (var st = 210; st < 380; st += 12) o.push('<path d="M' + (493 - (st - 200) * .11) + ' ' + st + 'H' + (507 + (st - 200) * .11) + '" stroke="#bfae8a" stroke-width="2"/>');
    // pines on the mountain
    [[380, 330], [420, 300], [610, 300], [650, 330], [455, 262], [548, 262]].forEach(function (p, n) { o.push(pine(p[0], p[1], 16 + (n % 3) * 4)); });
    // the pagoda
    o.push(pagoda(500, 205));
    // Azarius, coiled about the spire
    o.push('<path class="ct-dragon" d="M452 96q20-34 48-20q30 14 52-6q14-12 26 4q-14-4-22 8q-26 26-58 10q-22-10-38 10z" fill="#19b48a" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/><circle cx="571" cy="73" r="2.6" fill="' + INK + '"/><path d="M575 66l10-8M570 64l4-12" stroke="#ffc53d" stroke-width="3" stroke-linecap="round"/>');
    // the ground: grass, then the stone plaza
    o.push('<path d="M0 360Q250 330 500 352T1000 350V620H0Z" fill="#bfe0a8" stroke="' + INK + '" stroke-width="3"/>');
    o.push('<path d="M40 420Q500 360 960 420L1000 620H0Z" fill="url(#ct-tile)" stroke="' + INK + '" stroke-width="3"/>');
    o.push('<path d="M0 560Q60 540 120 552L160 620H0Z" fill="#bfe0a8" stroke="' + INK + '" stroke-width="2.5"/>');
    // buildings
    o.push(house(190, 300, 150, 92, '#7a5cff', '#fffaf0', 'library'));
    o.push(house(790, 315, 180, 104, '#ff4b2b', '#fffaf0', 'dojo'));
    o.push(house(120, 432, 130, 78, '#19b48a', '#fff3df', 'teahouse'));
    o.push(house(340, 420, 112, 70, '#4fb3ff', '#fffaf0', 'tailor'));
    // notice board
    o.push('<g><rect x="505" y="345" width="10" height="70" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2.5"/><rect x="555" y="345" width="10" height="70" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<rect x="492" y="330" width="86" height="58" rx="3" fill="#c89a62" stroke="' + INK + '" stroke-width="3"/><rect x="502" y="338" width="26" height="30" fill="#fff" transform="rotate(-5 515 353)"/><rect x="536" y="340" width="32" height="22" fill="#fffaf0" transform="rotate(4 552 351)"/><rect x="530" y="366" width="36" height="16" fill="#ffe7a0"/>' +
      '<circle cx="514" cy="340" r="3" fill="#ff4b2b"/><circle cx="552" cy="342" r="3" fill="#2f4bff"/></g>');
    // training ground: sand, posts and target rings
    o.push('<ellipse cx="690" cy="470" rx="110" ry="40" fill="url(#ct-sand)" stroke="' + INK + '" stroke-width="3"/>');
    [[640, 452], [690, 446], [740, 452]].forEach(function (t) {
      o.push('<rect x="' + (t[0] - 4) + '" y="' + (t[1] - 40) + '" width="8" height="44" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2"/><circle cx="' + t[0] + '" cy="' + (t[1] - 46) + '" r="16" fill="#fff" stroke="' + INK + '" stroke-width="2.5"/><circle cx="' + t[0] + '" cy="' + (t[1] - 46) + '" r="10" fill="#ff4b2b"/><circle cx="' + t[0] + '" cy="' + (t[1] - 46) + '" r="4" fill="#fff"/>');
    });
    // the lifting stone
    o.push('<rect x="840" y="446" width="90" height="22" rx="4" fill="#d9cbaa" stroke="' + INK + '" stroke-width="3"/><path d="M852 448q-6-44 30-50q40-6 40 30q0 18-6 20z" fill="#9aa0a8" stroke="' + INK + '" stroke-width="3"/><path d="M866 420q10-10 26-8" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>');
    // the gate (to the forest)
    o.push('<g><rect x="50" y="470" width="14" height="100" fill="#ff4b2b" stroke="' + INK + '" stroke-width="3"/><rect x="128" y="470" width="14" height="100" fill="#ff4b2b" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M30 462Q96 448 162 462L166 474Q96 462 26 474Z" fill="' + INK + '"/><rect x="42" y="486" width="108" height="10" fill="#ff4b2b" stroke="' + INK + '" stroke-width="2.5"/></g>');
    // trees and blossoms around the plaza
    [[40, 380, 1], [290, 392, 0], [460, 395, 1], [630, 380, 0], [965, 390, 1], [250, 560, 0], [990, 560, 1]].forEach(function (t) { o.push(t[2] ? blossom(t[0], t[1]) : pine(t[0], t[1], 22)); });
    // lanterns on poles
    [[300, 470], [600, 452], [820, 520], [180, 540]].forEach(function (l) {
      o.push('<path d="M' + l[0] + ' ' + l[1] + 'V' + (l[1] + 70) + '" stroke="' + INK + '" stroke-width="3"/><rect x="' + (l[0] - 9) + '" y="' + (l[1] - 4) + '" width="18" height="24" rx="7" fill="#ffd98a" stroke="' + INK + '" stroke-width="2.5" class="ct-lamp"/>');
    });
    o.push('</svg>');
    function pine(x, y, r) { return '<path d="M' + x + ' ' + (y - r * 2.4) + 'L' + (x + r) + ' ' + y + 'H' + (x - r) + 'Z" fill="#4f9a6a" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/><rect x="' + (x - 3) + '" y="' + y + '" width="6" height="' + (r * .6) + '" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2"/>'; }
    function blossom(x, y) { return '<rect x="' + (x - 4) + '" y="' + (y - 10) + '" width="8" height="34" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2"/><path d="M' + (x - 34) + ' ' + (y - 8) + 'q-6-30 22-34q8-20 30-10q28-4 26 24q14 20-12 26q-30 12-66-6z" fill="#ffc2dc" stroke="' + INK + '" stroke-width="2.5"/><circle cx="' + (x - 10) + '" cy="' + (y - 30) + '" r="3" fill="#ff6bd6"/><circle cx="' + (x + 12) + '" cy="' + (y - 20) + '" r="3" fill="#ff6bd6"/>'; }
    function roof(cx, y, w, col) { return '<path d="M' + (cx - w / 2 - 18) + ' ' + y + 'Q' + (cx - w / 2) + ' ' + (y - 4) + ' ' + (cx - w / 2 + 12) + ' ' + (y - 22) + 'H' + (cx + w / 2 - 12) + 'Q' + (cx + w / 2) + ' ' + (y - 4) + ' ' + (cx + w / 2 + 18) + ' ' + y + 'Z" fill="' + col + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>'; }
    function house(cx, by, w, hgt, rc, wc, id) {
      var x = cx - w / 2, top = by - hgt;
      var g = '<g class="ct-b ct-' + id + '"><rect x="' + x + '" y="' + (top + 18) + '" width="' + w + '" height="' + (hgt - 18) + '" fill="' + wc + '" stroke="' + INK + '" stroke-width="3"/>';
      for (var c = x + 16; c < x + w - 10; c += 28) g += '<rect x="' + c + '" y="' + (top + 34) + '" width="16" height="18" fill="#cfe8ff" stroke="' + INK + '" stroke-width="2"/>';
      g += '<rect x="' + (cx - 14) + '" y="' + (by - 34) + '" width="28" height="34" fill="#8a5a3a" stroke="' + INK + '" stroke-width="2.5"/>' + roof(cx, top + 20, w, rc) + '</g>';
      return g;
    }
    function pagoda(cx, by) {
      var g = '<g class="ct-b ct-pagoda">', tiers = [[90, 34], [70, 30], [50, 26]], y = by;
      tiers.forEach(function (t) { g += '<rect x="' + (cx - t[0] / 2) + '" y="' + (y - t[1]) + '" width="' + t[0] + '" height="' + t[1] + '" fill="#fffaf0" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<rect x="' + (cx - 8) + '" y="' + (y - t[1] + 8) + '" width="16" height="' + (t[1] - 8) + '" fill="#ffc53d" stroke="' + INK + '" stroke-width="2"/>' + roof(cx, y - t[1] + 2, t[0] + 10, '#2f6f6a'); y -= t[1] + 18; });
      g += '<path d="M' + cx + ' ' + (y - 6) + 'V' + (y + 18) + '" stroke="' + INK + '" stroke-width="3"/><circle cx="' + cx + '" cy="' + (y - 8) + '" r="6" fill="#ffc53d" stroke="' + INK + '" stroke-width="2.5"/></g>';
      return g;
    }
    CITY_SVG = o.join('');
    return CITY_SVG;
  }
  function cityView(place) {
    var owner = isOwner(me.alias), k = SYS.kit(me);
    var stage = h('div', { class: 'city-stage' }); stage.innerHTML = citySvg();
    var layer = h('div', { class: 'city-layer' }), panel = h('section', { class: 'card city-panel' });
    stage.appendChild(layer);
    var pos = cityPos || { x: 14, y: 90 };
    var meEl = h('div', { class: 'avatar me' }, portrait(me, 50, { round: true }), h('b', null, me.alias));
    layer.appendChild(meEl);
    function place_(p) { meEl.style.left = p.x + '%'; meEl.style.top = p.y + '%'; meEl.style.zIndex = Math.round(p.y); }
    place_(pos);
    // the three sparring monks stand outside their hall; Azarius waits on the stairs
    D.monks.forEach(function (m, i) {
      var el = h('div', { class: 'avatar npc' }, portrait({ alias: m.alias, species: 'Human', kit: { look: m.look } }, 40, { round: true }), h('b', null, m.alias.replace('Monk of the ', '')));
      el.style.left = (72 + i * 6) + '%'; el.style.top = (60 + (i % 2) * 3) + '%'; el.style.zIndex = 60;
      el.addEventListener('click', function (e) { e.stopPropagation(); go('dojo'); });
      layer.appendChild(el);
    });
    CITY.forEach(function (c) {
      var b = h('button', { class: 'spot' + (c.id === place ? ' on' : ''), style: { left: c.x + '%', top: c.y + '%' }, onclick: function (e) { e.stopPropagation(); go(c.id); } }, c.name);
      layer.appendChild(b);
    });
    function walk(to, then) {
      var d = Math.hypot(to.x - pos.x, to.y - pos.y), ms = Math.min(1400, 300 + d * 22);
      meEl.style.transitionDuration = ms + 'ms'; pos = cityPos = to; place_(to);
      meEl.classList.add('walking'); clearTimeout(meEl._t);
      meEl._t = setTimeout(function () { meEl.classList.remove('walking'); if (then) then(); }, ms);
    }
    function go(id) {
      var c = CITY.filter(function (x) { return x.id === id; })[0]; if (!c) return;
      layer.querySelectorAll('.spot').forEach(function (b) { b.classList.toggle('on', b.textContent === c.name); });
      walk({ x: c.stand[0], y: c.stand[1] }, function () { open(id); });
    }
    stage.addEventListener('click', function (e) {
      var r = stage.getBoundingClientRect();
      walk({ x: Math.max(4, Math.min(96, (e.clientX - r.left) / r.width * 100)), y: Math.max(62, Math.min(94, (e.clientY - r.top) / r.height * 100)) });
    });
    function head(title, sub) { return h('div', { class: 'cardhead' }, h('h3', null, title), sub ? chip(sub) : null); }
    function open(id) {
      panel.innerHTML = ''; panel.className = 'card city-panel at-' + id;
      var body = [];
      if (id === 'pagoda') {
        var kg = D.region.king;
        body = [head(kg.name, kg.title), h('div', { class: 'king' }, h('span', { class: 'kg' }, '🐉'), h('div', null, h('b', null, kg.name), h('span', null, kg.title))),
          CFG.ai ? talk() : h('p', { class: 'note' }, 'Azarius is in meditation.')];
      } else if (id === 'training') {
        var sks = SYS.skills(me).filter(function (s) { return !s.sovereign; }), pickS = sks[0] && sks[0].id;
        var wait = Math.max(0, TRAIN_COOL - (Date.now() - lastTrain));
        var tb = h('button', { class: 'btn', disabled: owner || !sks.length || wait > 0, onclick: function () { drill(pickS); } }, 'Train');
        if (wait > 0) setTimeout(function () { tb.disabled = false; }, wait);
        body = [head('Training ground', owner ? null : k.trained + ' sessions'),
          owner ? h('p', { class: 'note' }, 'Gods do not drill.') : h('p', { class: 'note' }, 'Drill a skill to raise its level.'),
          owner ? null : h('div', { class: 'row' }, sks.length ? sel(sks.map(function (s) { return { v: s.id, t: s.name + ' · LV ' + s.lv }; }), pickS, function (v) { pickS = v; }) : null, tb)];
      } else if (id === 'stone') {
        var w2 = Math.max(0, TRAIN_COOL - (Date.now() - lastTrain));
        body = [head('The lifting stone', owner ? null : 'best ' + fmt(k.lift || 0) + ' kg'),
          h('p', { class: 'note' }, owner ? 'The stone would not survive you.' : 'Your body lifts what your might allows; a Kinetic soul adds what it can convert. The heaviest lift in the realm holds a title.'),
          owner ? null : h('button', { class: 'btn', disabled: w2 > 0, onclick: function () { drill('lift'); } }, 'Lift')];
      } else if (id === 'dojo') {
        var monks = owner ? [] : D.monks.map(monkAt);
        body = [head('Sparring Hall', owner ? null : 'at your level'),
          owner ? h('p', { class: 'note' }, 'No monk will spar with a god.') :
          h('ul', { class: 'foes' }, monks.map(function (m, i) { var tr = D.trees[Object.keys(m.kit.nodes || {})[0] || ''];
            return h('li', null, portrait(m, 48, { round: true, frame: false }), h('div', null, h('b', null, m.alias), h('small', null, 'LV ' + m.level + ' · ' + m.affinity + (tr ? ' · ' + tr.name : ''))), h('span'),
              h('button', { class: 'btn', onclick: function () { sparIdx(i); } }, 'Spar')); }))];
      } else if (id === 'tailor') {
        body = owner ? [head('Tailor'), h('p', { class: 'note' }, 'Nothing here fits a god.')] : [wardrobe()];
      } else if (id === 'board') {
        body = owner ? [head('Notice board'), h('p', { class: 'note' }, 'Bounties are for mortals.')] : [bountyCard()];
      } else if (id === 'teahouse') {
        body = [head('Teahouse'), h('p', { class: 'note' }, 'The common room: whoever is in Elysium right now.'), h('button', { class: 'btn', onclick: function () { show('room'); } }, 'Go in')];
      } else if (id === 'library') {
        body = [head('The Library'), h('p', { class: 'note' }, 'The Codex: what is known of Elysium, opening as you rise.'), h('button', { class: 'btn', onclick: function () { show('codex'); } }, 'Read')];
      } else if (id === 'gate') {
        body = [head('Gate to the forest'), h('p', { class: 'note' }, 'The Forest Edge lies beyond.'), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { show('map', 'edge'); } }, 'To the forest'), h('button', { class: 'btn ghost', onclick: function () { show('map', 'city'); } }, 'Map'))];
      }
      body.flat(Infinity).forEach(function (x) { if (x) panel.appendChild(x); });
      if (window.innerWidth < 760) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (place) setTimeout(function () { go(place); }, 50);
    else panel.append(head('The City of Monks', 'safe'), h('p', { class: 'note' }, 'Walk anywhere on the stone. Click a place to go there.'));
    return h('div', { class: 'stack' }, h('div', { class: 'row city-top' }, h('button', { class: 'linkish', onclick: function () { show('map', 'city'); } }, '← map'), h('h2', null, 'The City of Monks')), h('div', { class: 'city-scroll' }, stage), panel);
  }

  /* ───────────── map: the City of Monks and its forest ───────────── */
  var MAPW = 1000, MAPH = 620;
  var ZPOS = { city: [190, 330, 95, 120], edge: [395, 330, 125, 205], hollows: [570, 165, 135, 110], jungle: [565, 490, 145, 112], grove: [765, 330, 120, 150], heart: [915, 330, 95, 250] };
  var ZPAL = {
    edge: { g: '#cfe6b8', t: ['#9fd08a', '#b5dc9a', '#8cc27c'], sz: [7, 11] },
    hollows: { g: '#c6d6be', t: ['#7fa88a', '#8fb592', '#6f9a7f'], sz: [8, 12], rocks: 1 },
    jungle: { g: '#a9d3a2', t: ['#4fa36a', '#5fb47a', '#3f9160'], sz: [9, 14], water: 1 },
    grove: { g: '#9fc39c', t: ['#5d8f68', '#6aa274', '#4d7d5a'], sz: [13, 20] },
    heart: { g: '#8db497', t: ['#3f6f5a', '#4b7f66', '#33604c'], sz: [16, 26] }
  };
  function rng(seed) { var x = seed >>> 0 || 1; return function () { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
  function blob(cx, cy, rx, ry, seed) {
    var r = rng(seed), pts = [], n = 22;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, k = 0.86 + r() * 0.24; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    var mid = function (p, q) { return ((p[0] + q[0]) / 2).toFixed(1) + ' ' + ((p[1] + q[1]) / 2).toFixed(1); };
    var d = 'M' + mid(pts[n - 1], pts[0]);
    for (i = 0; i < n; i++) d += 'Q' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1) + ' ' + mid(pts[i], pts[(i + 1) % n]);
    return d + 'Z';
  }
  var MAP_SVG = null;
  function mapSvg() {
    if (MAP_SVG) return MAP_SVG;
    var o = [];
    o.push('<svg class="worldmap" viewBox="0 0 ' + MAPW + ' ' + MAPH + '" role="img" aria-label="Map of the City of Monks and its forest">');
    o.push('<defs><radialGradient id="mp-land" cx=".35" cy=".5" r=".8"><stop offset="0" stop-color="#eef3df"/><stop offset=".6" stop-color="#d7e6c6"/><stop offset="1" stop-color="#b9d0b0"/></radialGradient>' +
      '<radialGradient id="mp-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d6" stop-opacity=".9"/><stop offset="1" stop-color="#fff6d6" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="mp-heart" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d8ffe8" stop-opacity=".85"/><stop offset="1" stop-color="#8fffc0" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="mp-mtn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c7c9e6"/><stop offset="1" stop-color="#9ea6cf"/></linearGradient>' +
      '<filter id="mp-soft"><feGaussianBlur stdDeviation="14"/></filter></defs>');
    o.push('<rect width="' + MAPW + '" height="' + MAPH + '" fill="url(#mp-land)"/>');
    // mountains behind the city
    var m = rng(7);
    for (var i = 0; i < 7; i++) { var mx = 20 + i * 52 + m() * 20, mh = 90 + m() * 80, mw = 70 + m() * 40;
      o.push('<path d="M' + (mx - mw) + ' 230L' + mx + ' ' + (230 - mh) + 'L' + (mx + mw) + ' 230Z" fill="url(#mp-mtn)" opacity=".85"/>' +
        '<path d="M' + (mx - mw * .28) + ' ' + (230 - mh * .72) + 'L' + mx + ' ' + (230 - mh) + 'L' + (mx + mw * .28) + ' ' + (230 - mh * .72) + 'q-' + (mw * .14) + ' 8-' + (mw * .28) + ' 0z" fill="#fbfbff"/>'); }
    // zone grounds
    D.region.zones.forEach(function (z, k) {
      if (z.safe) return; var p = ZPOS[z.id];
      o.push('<path d="' + blob(p[0], p[1], p[2], p[3], 31 + k * 97) + '" fill="' + ZPAL[z.id].g + '" opacity=".9"/>');
    });
    // river
    o.push('<path class="river" d="M300 0C330 90 250 150 285 230S345 360 290 430S240 560 268 620" fill="none" stroke="#bfe3f2" stroke-width="12" stroke-linecap="round"/>' +
      '<path class="river-glint" d="M300 0C330 90 250 150 285 230S345 360 290 430S240 560 268 620" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 26" opacity=".8"/>');
    // water + rocks
    var w = rng(11);
    for (i = 0; i < 9; i++) o.push('<ellipse cx="' + (470 + w() * 200) + '" cy="' + (440 + w() * 120) + '" rx="' + (10 + w() * 18) + '" ry="' + (4 + w() * 6) + '" fill="#b8dfe0" opacity=".85"/>');
    for (i = 0; i < 12; i++) o.push('<ellipse cx="' + (470 + w() * 200) + '" cy="' + (90 + w() * 150) + '" rx="' + (5 + w() * 9) + '" ry="' + (4 + w() * 5) + '" fill="#d9dbe4" stroke="#aab0c2" stroke-width="1"/>');
    // trees, back to front
    var trees = [];
    D.region.zones.forEach(function (z, k) {
      if (z.safe) return; var p = ZPOS[z.id], pal = ZPAL[z.id], r = rng(1000 + k * 31), n = Math.round(p[2] * p[3] / (pal.sz[1] * pal.sz[1]) * 1.1);
      for (var j = 0; j < n; j++) {
        var a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.88, x = p[0] + Math.cos(a) * p[2] * d, y = p[1] + Math.sin(a) * p[3] * d;
        if (Math.abs(x - 290 - Math.sin(y / 90) * 25) < 22) continue;
        trees.push({ x: x, y: y, s: pal.sz[0] + r() * (pal.sz[1] - pal.sz[0]), c: pal.t[(r() * 3) | 0], big: z.id === 'grove' || z.id === 'heart' });
      }
    });
    trees.sort(function (a, b) { return a.y - b.y; }).forEach(function (t) {
      var s = t.s;
      o.push('<g class="tree">' + (t.big ? '<rect x="' + (t.x - s * .12).toFixed(1) + '" y="' + (t.y - s * .2).toFixed(1) + '" width="' + (s * .24).toFixed(1) + '" height="' + (s * .7).toFixed(1) + '" fill="#6b5a44"/>' : '') +
        '<ellipse cx="' + t.x.toFixed(1) + '" cy="' + (t.y + s * .45).toFixed(1) + '" rx="' + (s * .8).toFixed(1) + '" ry="' + (s * .25).toFixed(1) + '" fill="#2d4a3a" opacity=".18"/>' +
        '<circle cx="' + (t.x - s * .35).toFixed(1) + '" cy="' + (t.y - s * .2).toFixed(1) + '" r="' + (s * .6).toFixed(1) + '" fill="' + t.c + '"/>' +
        '<circle cx="' + (t.x + s * .35).toFixed(1) + '" cy="' + (t.y - s * .15).toFixed(1) + '" r="' + (s * .55).toFixed(1) + '" fill="' + t.c + '"/>' +
        '<circle cx="' + t.x.toFixed(1) + '" cy="' + (t.y - s * .6).toFixed(1) + '" r="' + (s * .62).toFixed(1) + '" fill="' + t.c + '"/>' +
        '<circle cx="' + (t.x - s * .15).toFixed(1) + '" cy="' + (t.y - s * .78).toFixed(1) + '" r="' + (s * .25).toFixed(1) + '" fill="#fff" opacity=".22"/></g>');
    });
    // the heart: an ancient glowing tree
    o.push('<circle cx="930" cy="320" r="120" fill="url(#mp-heart)" class="pulse"/>' +
      '<path d="M922 380q-4-40 2-70q-20-10-40-30q22 8 40 16q-6-30-30-50q30 14 40 44q6-36 26-56q-10 30-14 60q18-16 42-20q-24 14-36 34q2 34-2 72z" fill="#5b4a38"/>' +
      '<circle cx="930" cy="255" r="58" fill="#4f8a6a"/><circle cx="895" cy="275" r="38" fill="#5a9a76"/><circle cx="968" cy="272" r="40" fill="#468061"/><circle cx="925" cy="232" r="22" fill="#e6ffe8" opacity=".25"/>');
    // trails
    o.push('<g class="trails" fill="none" stroke="#fffaf0" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity=".9">' +
      '<path d="M262 330C300 320 340 340 395 330"/><path d="M395 330C450 300 500 220 570 170"/><path d="M395 330C450 370 500 450 565 490"/>' +
      '<path d="M570 170C650 190 700 260 765 330"/><path d="M565 490C650 470 700 400 765 330"/><path d="M765 330C820 330 860 330 905 330"/></g>');
    // the City of Monks
    o.push('<g class="city">' +
      '<ellipse cx="190" cy="360" rx="112" ry="46" fill="#e9dfc6"/><ellipse cx="190" cy="352" rx="104" ry="40" fill="#f6efdc"/>' +
      '<ellipse cx="190" cy="350" rx="96" ry="34" fill="none" stroke="#cbbd99" stroke-width="5"/>');
    var b = rng(5);
    for (i = 0; i < 14; i++) { var bx = 110 + b() * 160, by = 335 + b() * 30, bw = 10 + b() * 8;
      if (Math.abs(bx - 190) < 26) continue;
      o.push('<rect x="' + bx.toFixed(1) + '" y="' + (by - 10).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="12" fill="#fbf7ec" stroke="#d6c9a8" stroke-width=".8"/>' +
        '<path d="M' + (bx - 4).toFixed(1) + ' ' + (by - 10).toFixed(1) + 'L' + (bx + bw / 2).toFixed(1) + ' ' + (by - 18).toFixed(1) + 'L' + (bx + bw + 4).toFixed(1) + ' ' + (by - 10).toFixed(1) + 'Z" fill="#5fa99c"/>'); }
    // central pagoda
    for (i = 0; i < 6; i++) { var yy = 340 - i * 22, ww = 46 - i * 6;
      o.push('<rect x="' + (190 - ww / 2 + 6) + '" y="' + (yy - 14) + '" width="' + (ww - 12) + '" height="16" fill="#fffaf0" stroke="#d8caa6" stroke-width=".8"/>' +
        '<path d="M' + (190 - ww / 2 - 6) + ' ' + (yy - 14) + 'Q190 ' + (yy - 26) + ' ' + (190 + ww / 2 + 6) + ' ' + (yy - 14) + 'Z" fill="#4f9d90"/>'); }
    o.push('<path d="M190 196v-20" stroke="#e9c46a" stroke-width="3"/><circle cx="190" cy="172" r="5" fill="#ffe6a0"/>');
    // Azarius: the dragon monk coiled around the tower
    o.push('<g class="azarius"><path d="M140 336C120 300 250 300 236 270S130 250 150 222S236 204 222 180S170 160 178 150" fill="none" stroke="#7a5a1c" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M140 336C120 300 250 300 236 270S130 250 150 222S236 204 222 180S170 160 178 150" fill="none" stroke="#f2cf6e" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M140 336C120 300 250 300 236 270S130 250 150 222S236 204 222 180S170 160 178 150" fill="none" stroke="#fff3c4" stroke-width="1.5" stroke-dasharray="3 5"/>' +
      '<path d="M178 150l-12-10l16 2l-4-10l10 12z" fill="#f2cf6e" stroke="#7a5a1c" stroke-width="1.2"/><path d="M168 142q-14-4-22 6M170 146q-12 4-18 14" stroke="#fff3c4" stroke-width="1" fill="none"/></g>');
    o.push('<circle cx="190" cy="260" r="110" fill="url(#mp-glow)" class="pulse" opacity=".55"/></g>');
    // mist
    o.push('<g class="mist" filter="url(#mp-soft)" fill="#fff"><ellipse cx="300" cy="120" rx="160" ry="34" opacity=".5"/><ellipse cx="700" cy="560" rx="200" ry="40" opacity=".45"/><ellipse cx="860" cy="120" rx="150" ry="30" opacity=".5"/></g>');
    // hit areas + labels
    D.region.zones.forEach(function (z, k) {
      var p = ZPOS[z.id];
      o.push('<g class="zone" data-z="' + z.id + '" tabindex="0" role="button" aria-label="' + z.name + '">' +
        '<path class="hit" d="' + blob(p[0], p[1], p[2], p[3], 31 + k * 97) + '"/>' +
        '<text class="zl" x="' + p[0] + '" y="' + (z.id === 'city' ? 410 : p[1] + (z.id === 'heart' ? 150 : 6)) + '" text-anchor="middle">' + z.name + '</text>' +
        (z.lv ? '<text class="zv" x="' + p[0] + '" y="' + ((z.id === 'heart' ? 150 : 6) + p[1] + 18) + '" text-anchor="middle">lv ' + z.lv[0] + '–' + z.lv[1] + '</text>' : '') + '</g>');
    });
    o.push('<g class="you" id="you"><circle r="14" fill="#fff" opacity=".35"/><circle r="6" fill="#fff" stroke="#2b3a66" stroke-width="2"/></g>');
    o.push('</svg>');
    return (MAP_SVG = o.join(''));
  }

  var here = 'city', lastTalk = 0;
  function talk() { // Azarius speaks through the same grounded function; he cannot grant anything
    var inp = h('input', { maxlength: 300, placeholder: 'speak to Azarius' }), out = h('p', { class: 'azline' });
    return h('form', { class: 'talk', onsubmit: async function (e) {
      e.preventDefault(); if (!inp.value.trim() || Date.now() - lastTalk < 5000) return; lastTalk = Date.now();
      out.textContent = '…';
      try {
        if (!realm.call) throw new Error('offline');
        var j = await realm.call('speak', { text: inp.value.trim() }); out.textContent = (j.res && j.res.line) || 'Azarius is silent.'; inp.value = '';
      } catch (x) { out.textContent = 'Azarius is in meditation.'; }
    } }, inp, h('button', { class: 'btn ghost', type: 'submit' }, 'Speak'), out);
  }
  async function exploreZone(z, btn) {
    if (isOwner(me.alias)) return toast('A god sees everything already.');
    btn.disabled = true;
    var before = JSON.parse(JSON.stringify(me)), r = await act('explore', { zone: z.id }), found = document.querySelector('.zone-card .found'), msg;
    if (!r) { btn.disabled = false; return; }
    if (r.kind === 'ambush' && r.hunt) { toast('Something was waiting on the path.'); return showHunt(z, before, r.hunt); }
    msg = r.kind === 'cache' ? 'You find ' + r.n + ' ' + r.mat + '.' : r.kind === 'spirit' ? 'You meet ' + r.spirit.name + '. It binds to you for almost nothing.' :
      r.kind === 'deviant' ? 'The ground hums wrongly. Your soul turns backwards: you are a deviant now.' : 'A quiet path. You learn the land a little.';
    if (found) found.textContent = msg + (r.xp ? ' +' + fmt(r.xp) + ' xp' : '');
    if ((r.kind === 'spirit' || r.kind === 'deviant') && window.FX) FX.burst(innerWidth / 2, innerHeight / 2, { n: 260, power: 900, hue: r.kind === 'deviant' ? 280 : 150 });
    setTimeout(function () { btn.disabled = false; }, HUNT_COOL);
  }
  function mapView(zid) {
    if (zid) here = zid;
    var Z = {}; D.region.zones.forEach(function (z) { Z[z.id] = z; });
    var wrap = h('div', { class: 'mapwrap' }); wrap.innerHTML = mapSvg();
    var side = h('aside', { class: 'zone-card' });
    var owner = isOwner(me.alias);
    function danger(z) {
      if (owner || !z.lv) return '';
      if (me.level < z.lv[0] - 10) return 'deadly';
      if (me.level < z.lv[0]) return 'dangerous';
      if (me.level >= z.lv[1] + 10) return 'no xp';
      return 'your level';
    }
    function pick(id) {
      here = id; var z = Z[id], p = ZPOS[id];
      wrap.querySelectorAll('.zone').forEach(function (g) { g.classList.toggle('on', g.dataset.z === id); });
      var you = wrap.querySelector('#you'); you.setAttribute('transform', 'translate(' + p[0] + ' ' + (id === 'city' ? 300 : p[1] - 26) + ')');
      side.innerHTML = '';
      if (z.safe) {
        var k = D.region.king;
        side.append(h('h2', null, z.name), chip(D.terrain.city.name, 'terr'),
          h('div', { class: 'king' }, h('span', { class: 'kg' }, '🐉'), h('div', null, h('b', null, k.name), h('span', null, k.title))),
          h('button', { class: 'btn big', onclick: function () { show('city'); } }, 'Enter the City'));
        return;
      }
      var left = me.last_venture ? new Date(me.last_venture) - Date.now() + HUNT_COOL : 0;
      var hb = h('button', { class: 'btn big', onclick: function () { hunt(z); } }, 'Hunt');
      var xb = h('button', { class: 'btn ghost', onclick: function () { exploreZone(z, xb); } }, 'Explore');
      if (left > 0) { hb.disabled = xb.disabled = true; setTimeout(function () { hb.disabled = xb.disabled = false; }, left); }
      var dg = danger(z), terr = D.terrain[D.zoneTerrain[z.id]];
      side.append(h('h2', null, z.name), h('div', { class: 'zlv' }, chip('lv ' + z.lv[0] + '–' + z.lv[1]), chip(terr.name, 'terr'), dg ? chip(dg, 'dg ' + dg.split(' ')[0]) : null),
        terr.boost ? h('p', { class: 'note' }, 'Here ' + Object.keys(terr.boost).map(function (s) { return s + ' +' + Math.round(terr.boost[s] * 100) + '%'; }).join(', ') + (terr.spread ? '; ' + terr.spread + ' spreads' : '') + '.') : null,
        h('ul', { class: 'mons' }, z.monsters.map(function (m) {
          var kills = (me.kit.kills || {})[m.name] || 0;
          return h('li', { class: m.type }, h('span', { class: 'mg' }, m.g), h('b', null, m.name), h('span', { class: 'mt' }, m.type + (kills ? ' · ' + kills + ' slain' : '')));
        })), h('div', { class: 'row' }, hb, xb), h('p', { class: 'found' }));
    }
    wrap.addEventListener('click', function (e) { var g = e.target.closest('.zone'); if (g) pick(g.dataset.z); });
    wrap.addEventListener('keydown', function (e) { var g = e.target.closest('.zone'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.z); } });
    var box = h('section', { class: 'card mappanel' }, h('div', { class: 'cardhead' }, h('h3', null, D.region.name), chip('storms ' + (world.count || 0))), h('div', { class: 'maprow' }, wrap, side));
    setTimeout(function () { pick(here); }, 0);
    return box;
  }


  /* ───────────── common room: players meet, walk and talk (nothing is stored) ───────────── */
  var roomOff = null;
  function roomSvg() {
    var o = ['<svg class="roomsvg" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
      '<linearGradient id="rm-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ecdc"/><stop offset="1" stop-color="#e2d5bb"/></linearGradient>' +
      '<linearGradient id="rm-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fa6e6"/><stop offset=".6" stop-color="#d9e3ff"/><stop offset="1" stop-color="#ffe9d2"/></linearGradient>' +
      '<linearGradient id="rm-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a77a"/><stop offset="1" stop-color="#a9845a"/></linearGradient>' +
      '<radialGradient id="rm-lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".85"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="rm-fire" cx=".5" cy=".8" r=".7"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="rm-win"><circle cx="500" cy="150" r="104"/></clipPath></defs>'];
    o.push('<rect width="1000" height="300" fill="url(#rm-wall)"/>');
    for (var i = 0; i < 9; i++) o.push('<rect x="' + (i * 125 - 10) + '" y="0" width="22" height="300" fill="#d6c6a4" opacity=".5"/>');
    // round window onto the sky
    o.push('<g clip-path="url(#rm-win)"><rect x="390" y="40" width="220" height="220" fill="url(#rm-sky)"/>' +
      '<path d="M390 230L440 170L470 200L520 140L570 205L610 180V260H390Z" fill="#a9b4dc"/><path d="M506 156L520 140L534 158Z" fill="#fff"/>' +
      '<g class="rm-cloud" fill="#fff" opacity=".85"><ellipse cx="440" cy="110" rx="34" ry="9"/><ellipse cx="560" cy="90" rx="26" ry="7"/></g>' +
      '<path d="M500 46V254M396 150H604" stroke="#7a5f3a" stroke-width="4"/><circle cx="500" cy="150" r="52" fill="none" stroke="#7a5f3a" stroke-width="3"/></g>' +
      '<circle cx="500" cy="150" r="104" fill="none" stroke="#7a5f3a" stroke-width="10"/><circle cx="500" cy="150" r="112" fill="none" stroke="#bfa57a" stroke-width="4"/>');
    // hearth
    o.push('<path d="M70 300V150Q70 110 150 110T230 150V300Z" fill="#cfc3ad" stroke="#a8977a" stroke-width="3"/><path d="M100 300V180Q150 140 200 180V300Z" fill="#3a2d24"/>' +
      '<ellipse cx="150" cy="268" rx="80" ry="60" fill="url(#rm-fire)" class="rm-glow"/>' +
      '<g class="rm-fire"><path d="M130 296q-8-30 10-46q-2 18 10 24q0-24 16-36q-4 26 8 38q6 10-4 20z" fill="#ffb347"/><path d="M142 296q-4-18 8-28q0 12 8 16q2-12 8-18q0 18-2 30z" fill="#fff0b0"/></g>');
    // notice board (links to the guild)
    o.push('<g class="board" role="link"><rect x="770" y="120" width="150" height="110" rx="6" fill="#9a774c" stroke="#6e5232" stroke-width="4"/>' +
      '<rect x="785" y="134" width="44" height="52" fill="#fbf6e6" transform="rotate(-4 807 160)"/><rect x="842" y="138" width="60" height="40" fill="#fff" transform="rotate(3 872 158)"/><rect x="800" y="190" width="70" height="30" fill="#f3e9cf"/>' +
      '<circle cx="807" cy="138" r="3" fill="#c0392b"/><circle cx="872" cy="141" r="3" fill="#2e86c1"/><circle cx="835" cy="192" r="3" fill="#27ae60"/></g>');
    // lanterns
    [[300, 70], [700, 70], [500, 300]].slice(0, 2).forEach(function (l) {
      o.push('<path d="M' + l[0] + ' 0V' + (l[1] - 20) + '" stroke="#6e5232" stroke-width="2"/><circle cx="' + l[0] + '" cy="' + l[1] + '" r="70" fill="url(#rm-lamp)" class="rm-glow"/>' +
        '<rect x="' + (l[0] - 14) + '" y="' + (l[1] - 20) + '" width="28" height="40" rx="10" fill="#ffd98a" stroke="#c0392b" stroke-width="3"/>');
    });
    // floor
    o.push('<path d="M0 300H1000V560H0Z" fill="url(#rm-floor)"/>');
    for (i = 0; i < 7; i++) o.push('<path d="M0 ' + (300 + i * i * 6 + i * 10) + 'H1000" stroke="#8f6b45" stroke-width="1" opacity=".5"/>');
    for (i = -6; i <= 6; i++) o.push('<path d="M' + (500 + i * 40) + ' 300L' + (500 + i * 150) + ' 560" stroke="#8f6b45" stroke-width="1" opacity=".35"/>');
    o.push('<ellipse cx="500" cy="430" rx="300" ry="70" fill="#7fae9a" opacity=".35"/><ellipse cx="500" cy="430" rx="270" ry="58" fill="none" stroke="#e9dcb8" stroke-width="3" opacity=".6"/>');
    // low tables + cushions + tea
    [[250, 390], [750, 390], [500, 500]].forEach(function (t) {
      o.push('<ellipse cx="' + t[0] + '" cy="' + (t[1] + 18) + '" rx="74" ry="14" fill="#5c4127" opacity=".25"/><rect x="' + (t[0] - 70) + '" y="' + (t[1] - 6) + '" width="140" height="16" rx="6" fill="#7a5532"/><rect x="' + (t[0] - 70) + '" y="' + (t[1] - 10) + '" width="140" height="8" rx="4" fill="#9a6e42"/>' +
        '<ellipse cx="' + (t[0] - 90) + '" cy="' + (t[1] + 6) + '" rx="18" ry="8" fill="#5fa99c"/><ellipse cx="' + (t[0] + 90) + '" cy="' + (t[1] + 6) + '" rx="18" ry="8" fill="#c97a5a"/>' +
        '<path d="M' + (t[0] - 8) + ' ' + (t[1] - 10) + 'q-2-12 8-14q10 2 8 14z" fill="#e9f0ee"/><circle cx="' + (t[0] + 22) + '" cy="' + (t[1] - 13) + '" r="4" fill="#fff"/>');
    });
    // plants
    o.push('<path d="M40 430h40l-6 40h-28z" fill="#b5603a"/><path d="M60 430c-6-30-26-40-36-40c12 10 22 24 26 40zM60 430c2-34 14-50 30-54c-8 16-14 32-20 54z" fill="#5c8f3e"/>' +
      '<path d="M920 430h40l-6 40h-28z" fill="#b5603a"/><path d="M940 430c-6-30-26-40-36-40c12 10 22 24 26 40zM940 430c2-34 14-50 30-54c-8 16-14 32-20 54z" fill="#5c8f3e"/>');
    o.push('</svg>');
    return o.join('');
  }
  function petGlyph(name) { var g = '✦'; D.region.zones.forEach(function (z) { (z.monsters || []).forEach(function (m) { if (m.name === name) g = m.g; }); }); return g; }
  function commonRoom() {
    var stage = h('div', { class: 'room-stage' }); stage.innerHTML = roomSvg();
    var layer = h('div', { class: 'room-layer' }); stage.appendChild(layer);
    var logEl = h('ol', { class: 'room-log' }), input = h('input', { maxlength: 200, placeholder: 'say something', 'aria-label': 'Message' });
    var count = h('span', { class: 'room-count' }), people = {}, last = 0;
    var pos = { x: 25 + Math.random() * 50, y: 66 + Math.random() * 24 };
    function avatar(p) {
      var a = people[p.id];
      if (!a) {
        var c = { alias: p.alias, affinity: p.affinity, species: p.species, kit: { look: p.look && typeof p.look === 'object' ? p.look : null } };
        a = people[p.id] = { el: h('div', { class: 'avatar' + (p.id === me.id ? ' me' : '') + (isOwner(p.alias) ? ' sov' : '') }, h('span', { class: 'bub' }), portrait(c, 50, { round: true }), p.pet ? h('span', { class: 'pet', title: p.pet }, petGlyph(p.pet)) : null, h('b', null, p.alias), h('small', null, 'LV ' + fmt(p.level || 1))) };
        layer.appendChild(a.el);
      }
      a.el.style.left = p.x + '%'; a.el.style.top = p.y + '%'; a.el.style.zIndex = Math.round(p.y);
      return a;
    }
    function onSync(list) {
      var seen = {};
      list.forEach(function (p) { if (p && p.id) { seen[p.id] = 1; avatar(p); } });
      Object.keys(people).forEach(function (id) { if (!seen[id]) { people[id].el.remove(); delete people[id]; } });
      count.textContent = list.length + ' here';
    }
    function onSay(m) {
      if (!m || !m.text) return;
      var a = people[m.id];
      if (a) { var b = a.el.querySelector('.bub'); b.textContent = m.text; a.el.classList.add('talk'); clearTimeout(a.t); a.t = setTimeout(function () { a.el.classList.remove('talk'); }, 6000); }
      logEl.prepend(h('li', null, h('b', { class: isOwner(m.alias) ? 'sov' : '' }, m.alias), ' ', String(m.text).slice(0, 200)));
      while (logEl.children.length > 40) logEl.lastChild.remove();
    }
    var conn = realm.room(me, { pos: pos, onSync: onSync, onSay: onSay });
    roomOff = function () { conn.leave(); roomOff = null; };
    addEventListener('pagehide', function () { if (roomOff) roomOff(); }, { once: true });
    stage.addEventListener('click', function (e) {
      if (e.target.closest('.board')) { var bc = document.querySelector('.bounties'); if (bc) { bc.scrollIntoView({ behavior: 'smooth' }); bc.classList.remove('pulse'); void bc.offsetWidth; bc.classList.add('pulse'); } return; }
      if (e.target.closest('.avatar')) return;
      var r = stage.getBoundingClientRect();
      pos = { x: Math.max(4, Math.min(96, (e.clientX - r.left) / r.width * 100)), y: Math.max(60, Math.min(92, (e.clientY - r.top) / r.height * 100)) };
      conn.move(pos);
    });
    var form = h('form', { class: 'room-say', onsubmit: function (e) {
      e.preventDefault(); var t = input.value.trim(); if (!t || Date.now() - last < 1500) return;
      last = Date.now(); conn.say(t.slice(0, 200)); input.value = '';
    } }, input, h('button', { class: 'gold', type: 'submit' }, 'Say'));
    return h('div', { class: 'stack' }, h('section', { class: 'card roompanel' }, h('div', { class: 'cardhead' }, h('h3', null, 'Common room'), count), stage, form, logEl), bountyCard());
  }

  /* ───────────── codex ───────────── */
  function codex() {
    var god = isOwner(me.alias);
    return h('section', { class: 'panel codex' }, h('h2', null, 'Codex'),
      D.codex.slice().sort(function (a, b) { return a.unlock - b.unlock; }).map(function (e) {
        var open = god || me.level >= e.unlock;
        return h('article', { class: 'entry' }, h('h3', null, e.title),
          open ? h('div', { class: 'layer truth' }, h('p', null, e.text))
               : h('div', { class: 'layer sealed' }, h('span', { class: 'lay' }, 'sealed until LV ' + e.unlock)));
      }));
  }

  /* ───────────── shell ───────────── */
  async function show(t, arg) {
    if (window.ELY_UI.show && me && !me.pending) return window.ELY_UI.show(t, arg);
    if (roomOff) roomOff();
    tab = t;
    var nav = h('nav', { class: 'ely-tabs' }, [['sheet', 'Character'], ['magic', 'Magic'], ['style', 'Style'], ['map', 'Map'], ['room', 'Common room'], ['arena', 'Arena'], ['guild', 'Guild'], ['roster', 'Roster'], ['codex', 'Codex']].filter(function (x) { return !isOwner(me.alias) || (x[0] !== 'magic' && x[0] !== 'style'); }).map(function (x) {
      return h('button', { class: tab === x[0] || (x[0] === 'map' && tab === 'city') ? 'on' : '', onclick: function () { show(x[0]); } }, x[1]);
    }));
    if (t === 'sheet') await refreshTitles();
    var body = t === 'sheet' ? sheet() : t === 'magic' ? magic() : t === 'style' ? styleView() : t === 'map' ? mapView(arg) : t === 'city' ? cityView(arg) : t === 'room' ? commonRoom() : t === 'codex' ? codex() : t === 'guild' ? await guild(arg) : t === 'roster' ? await roster() : await arena();
    mount(h('div', null, nav, body));
  }
  var titlesAt = 0;
  async function refreshTitles() { // titles are measured against everyone, so refresh now and then
    if (!me || isOwner(me.alias) || Date.now() - titlesAt < 60000) return;
    titlesAt = Date.now();
    try { await realm.act(me, 'titles', {}).then(function (r) { me = guard(r.me); }); } catch (e) {}
  }
  var gateMap = null;
  function atGate(on) {
    if (on && !gateMap) { gateMap = h('div', { class: 'gate-map', 'aria-hidden': 'true' }); gateMap.innerHTML = mapSvg(); gateMap.firstChild.setAttribute('preserveAspectRatio', 'xMidYMid slice'); gateMap.inert = true; document.body.insertBefore(gateMap, document.querySelector('.ely')); }
    document.documentElement.classList.toggle('at-gate', !!on);
  }
  function londonHour() { try { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' }).format(new Date()); } catch (e) { return new Date().getHours(); } }
  function setNight() { var hr = londonHour(); document.documentElement.classList.toggle('night', hr >= 20 || hr < 6); document.documentElement.classList.toggle('dusk', hr >= 17 && hr < 20); }
  setNight(); setInterval(setNight, 600000);
  async function render() {
    setWho();
    if (roomOff) roomOff();
    var W3 = window.ELY_UI.world3d;
    document.documentElement.classList.toggle('at-gate', !me || !!me.pending);
    if (!me) { mount(gate('arrive')); if (W3) W3.flyover().catch(noWorld); return; }
    if (me.pending) { mount(pendingCreate()); if (W3) W3.flyover().catch(noWorld); return; }
    if (!W3) { noWorld({ message: 'the 3D files did not load' }); return show(tab); }
    app.innerHTML = '';
    try { await W3.start(); } catch (e) { console.error(e); noWorld(e); document.documentElement.classList.remove('in-world'); show(tab); }
  }
  function noWorld(e) { var cu = document.getElementById('curtain'); if (cu) cu.classList.add('up'); document.documentElement.classList.remove('entering'); toast('Your device could not open the world (' + (e && e.message || 'no WebGL') + ').', 'bad'); }

  /* what the 3D shell (elysium-shell.js) borrows from here */
  window.ELY_UI = { h: h, chip: chip, bar: bar, fmt: fmt, toast: toast, portrait: portrait, guard: guard, SFX: SFX,
    me: function () { return me; }, setMe: function (m) { me = guard(m); }, realm: function () { return realm; }, world: function () { return world; }, sub: function () { return sub; },
    signOut: async function () { await realm.signOut(); me = null; tab = 'sheet'; render(); },
    giftSelect: function (c) { return sel([{ v: '', t: 'gift…' }, { v: 'godly', t: 'a godly gift' }, { v: 'eden', t: 'Blessing of Eden' }], '', async function (v) { if (!v) return; try { await realm.gift(c.id, v); toast('Gift given to ' + c.alias + '.'); } catch (x) { toast(x.message, 'bad'); } }); },
    views: { overview: function () { return overview(); }, skillsView: function () { return skillsView(); }, treesView: function () { return treesView(); }, forgeView: function () { return forgeView(); },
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
