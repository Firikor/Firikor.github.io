/* Elysium — a small web RPG. Online via Supabase when configured, otherwise an offline realm in this browser. */
(function () {
  'use strict';
  var CFG = window.ELY || {};
  var OWNER = 'i de bez';
  var isOwner = function (alias) { return String(alias || '').toLowerCase() === OWNER; };
  var ALIAS_RE = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$/;
  var MIN_BITS = 256; // ≥128-bit security even against Grover's search

  /* ───────────── game data (see elysium-data.js) ───────────── */
  var D = window.ELY_DATA, SCH = D.schools;
  var PLAYER_CAP = 998; // the peak of mortals; only the god goes beyond
  var GOD_LEVEL = 10000;
  var PRE = ['Echoing', 'Gilded', 'Hollow', 'Woven', 'Silent', 'Feral', 'Astral', 'Mirrored', 'Ashen', 'Gleaming', 'Wandering', 'Fractured'];
  var NOUN = ['Comet', 'Requiem', 'Lantern', 'Oath', 'Tempest', 'Sigil', 'Choir', 'Labyrinth', 'Ember', 'Mirror', 'Crown', 'Tide'];
  var OWNER_STATS = { hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999 };
  var OWNER_SKILLS = [
    { name: 'Manifest into Reality', power: 99999, cost: 0, kind: 'manifest', sovereign: true },
    { name: 'Black Hole Punch', power: 250000, cost: 0, kind: 'blackhole', sovereign: true },
    { name: 'Deletion Protocol', power: 999999999, cost: 0, kind: 'delete', sovereign: true },
    { name: 'Power Steal', power: 50000, cost: 0, kind: 'steal', sovereign: true }
  ];
  var schoolOf = function (c) { return SCH[c.affinity] || { c: '#c6a8ff', g: '✦', effect: 'none', skills: [] }; };

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function schoolSkills(school, unique, alias) {
    var sc = SCH[school]; if (!sc) return [];
    var out = sc.skills.map(function (k) { return { name: k[0], power: k[1], cost: k[2], kind: 'basic', school: school }; });
    if (unique) { var h = hash(alias.toLowerCase());
      out.push({ name: PRE[h % PRE.length] + ' ' + NOUN[(h >>> 8) % NOUN.length], power: 40 + (h >>> 16) % 20, cost: school === 'Demon' ? 0 : 12, kind: 'unique', school: school }); }
    return out;
  }
  function newCharacter(alias, pick) {
    var sp = D.species[pick.species] || D.species.Human, h = hash(alias.toLowerCase()), j = function (n, r) { return n + ((h >>> r) % 7) - 3; };
    return { alias: alias, affinity: pick.school, species: pick.species, origin: pick.origin, school2: null,
      xp: 0, gold: 20, manicules: 20, prana: 0, wins: 0, losses: 0, masteries: {},
      skills: schoolSkills(pick.school, true, alias),
      stats: { hp: j(sp.s.hp, 2), mp: j(sp.s.mp, 5), str: j(sp.s.str, 9), int: j(sp.s.int, 13), agi: j(sp.s.agi, 17) } };
  }
  function validPick(species, origin) { var o = D.origins[origin]; return !!(o && o.species.indexOf(species) >= 0); }
  function guard(c) { // mirrors the server trigger
    if (isOwner(c.alias)) { c.level = GOD_LEVEL; c.species = 'God'; c.affinity = 'Divine'; c.stats = Object.assign({}, OWNER_STATS); c.skills = OWNER_SKILLS.slice(); return c; }
    c.level = levelFor(c.xp);
    c.skills = (c.skills || []).filter(function (s) { return !s.sovereign && s.power <= 80; });
    var cap = { hp: 400, mp: 200, str: 60, int: 60, agi: 60 };
    for (var k in cap) c.stats[k] = Math.min(cap[k], c.stats[k] || 0);
    c.masteries = c.masteries || {}; for (var m in c.masteries) c.masteries[m] = Math.min(10000, c.masteries[m] | 0);
    c.prana = Math.min(999, c.prana | 0);
    return c;
  }
  function derived(c) {
    if (isOwner(c.alias)) return Object.assign({}, OWNER_STATS);
    var L = c.level - 1, s = c.stats || {};
    var d = { hp: s.hp + 14 * L, mp: s.mp + 5 * L, str: s.str + 2 * L, int: s.int + 2 * L, agi: s.agi + Math.floor(1.5 * L) };
    if (c.dm) for (var k in d) d[k] = Math.round(d[k] * (c.dm[k] || 1)); // monsters: multipliers on top of the level curve
    return d;
  }
  var mastMul = function (c, school) { if (c.dm) return Math.min(2.5, 1 + c.level * 6 / 400); return Math.min(2.5, 1 + ((c.masteries || {})[school] || 0) / 400); };
  /* XP: danger and reward double every 10 levels. needAt(L) = XP to go from L to L+1.
     A boss at or above your level is a whole level; a normal unit a tenth; a micro unit a ten-thousandth.
     Monsters below you: XP halves per level below, and is 0 at 10 or more below. */
  var R10 = Math.pow(2, 0.1) - 1;
  var needAt = function (L) { return 100 * Math.pow(2, (L - 1) / 10); };
  var xpFor = function (L) { return Math.ceil(100 * (Math.pow(2, (L - 1) / 10) - 1) / R10); }; // total XP to reach L
  function levelFor(xp) { return Math.max(1, Math.min(PLAYER_CAP, 1 + Math.floor(10 * Math.log2(1 + Math.max(0, xp) * R10 / 100) + 1e-9))); }
  function huntXp(c, M, type) {
    var L = c.level, d = L - M;
    if (type === 'boss' && d <= 0) return Math.max(Math.round(needAt(M)), xpFor(L + 1) - c.xp);
    if (d >= 10) return 0;
    var base = needAt(M) * (type === 'boss' ? 1 : type === 'micro' ? 1e-4 : 0.1);
    return Math.round(base * (d > 0 ? Math.pow(0.5, d) : 1));
  }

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
    this.setWorld = async function (v) { var q = await sb.from('world').upsert({ key: 'storms', value: v }); err(q.error); };
    this.create = async function (id, alias, pick) {
      var c = newCharacter(alias, pick); c.id = id;
      var q = await sb.from('characters').insert(c).select().single(); err(q.error); return q.data;
    };
    this.signIn = async function (alias, pw) {
      var r = await sb.auth.signInWithPassword({ email: emailFor(alias), password: pw });
      if (r.error) throw new Error('Alias or password not recognised.');
      return self.session();
    };
    this.signOut = async function () { await sb.auth.signOut(); };
    this.characters = async function () { var q = await sb.from('characters').select('*').order('level', { ascending: false }).limit(1000); err(q.error); return q.data; };
    this.save = async function (me, patch) {
      var q = await sb.from('characters').update(patch).eq('id', me.id).select().single(); err(q.error); return q.data;
    };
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
    this.room = function (me, cb) { // live presence + chat over Supabase Realtime; nothing is stored
      var ch = sb.channel('elysium-common-room', { config: { presence: { key: me.id }, broadcast: { self: true } } });
      var info = function (p) { return { id: me.id, alias: me.alias, affinity: me.affinity, level: me.level, x: p.x, y: p.y }; };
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
    this.signUp = async function (alias, pw, pick) {
      var cs = chars();
      if (cs.some(function (c) { return c.alias.toLowerCase() === alias.toLowerCase(); })) throw new Error('That alias is taken.');
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var creds = load('creds', {}); creds[alias.toLowerCase()] = { salt: Array.from(salt), hash: await kdf(pw, salt) }; store('creds', creds);
      var c = guard(Object.assign(newCharacter(alias, pick), { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), created_at: new Date().toISOString() }));
      cs.push(c); store('chars', cs); store('session', c.id); return c;
    };
    this.signIn = async function (alias, pw) {
      var cr = load('creds', {})[alias.toLowerCase()];
      if (!cr || (await kdf(pw, new Uint8Array(cr.salt))) !== cr.hash) throw new Error('Alias or password not recognised.');
      var c = chars().find(function (x) { return x.alias.toLowerCase() === alias.toLowerCase(); });
      store('session', c.id); return c;
    };
    this.signOut = async function () { store('session', null); };
    this.characters = async function () { return chars().slice().sort(function (a, b) { return b.level - a.level; }); };
    this.save = async function (me, patch) {
      var cs = chars(), i = cs.findIndex(function (c) { return c.id === me.id; });
      cs[i] = guard(Object.assign({}, cs[i], patch)); store('chars', cs); return cs[i];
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
    this.room = function (me, cb) { // offline: other tabs of this browser share the room
      var bc = 'BroadcastChannel' in window ? new BroadcastChannel('ely-room') : null, peers = {};
      var info = function (p) { return { id: me.id, alias: me.alias, affinity: me.affinity, level: me.level, x: p.x, y: p.y }; }, mine = info(cb.pos);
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

  var realm = (CFG.url && CFG.key && window.supabase) ? new OnlineRealm(window.supabase.createClient(CFG.url, CFG.key)) : new OfflineRealm();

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
  function sigil(c, size) {
    var a = c.glyph ? { c: c.col, g: c.glyph } : schoolOf(c), hh = hash(c.alias.toLowerCase()), owner = isOwner(c.alias);
    var pts = [], n = 5 + hh % 4;
    for (var i = 0; i < n * 2; i++) { var r = i % 2 ? 0.42 : 0.9, an = i / (n * 2) * Math.PI * 2 - Math.PI / 2; pts.push((50 + Math.cos(an) * r * 40).toFixed(1) + ',' + (50 + Math.sin(an) * r * 40).toFixed(1)); }
    var col = owner ? '#ffd76a' : a.c;
    var svg = '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<defs><radialGradient id="sg' + hh + '"><stop offset="0" stop-color="' + col + '" stop-opacity=".9"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient></defs>' +
      '<circle cx="50" cy="50" r="48" fill="url(#sg' + hh + ')" opacity=".35"/>' +
      '<circle cx="50" cy="50" r="44" fill="none" stroke="' + col + '" stroke-width="1.5" stroke-dasharray="' + (2 + hh % 5) + ' 3"/>' +
      '<polygon points="' + pts.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="2"/>' +
      (owner ? '<circle cx="50" cy="50" r="12" fill="#000" stroke="#ffd76a" stroke-width="2"/><circle cx="50" cy="50" r="30" fill="none" stroke="#ffd76a" stroke-width=".8"/>' :
        '<text x="50" y="58" text-anchor="middle" font-size="24" fill="' + col + '">' + a.g + '</text>') + '</svg>';
    var s = h('span', { class: 'sigil' + (owner ? ' sov' : '') }); s.innerHTML = svg; return s;
  }

  /* ───────────── state ───────────── */
  var me = null, tab = 'sheet', world = { count: 0 };
  function setWho() {
    who.innerHTML = '';
    if (me && !me.pending) who.append(sigil(me, 26), h('span', null, me.alias), h('button', { class: 'linkish', onclick: async function () { await realm.signOut(); me = null; tab = 'sheet'; render(); } }, 'leave'));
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
      var b = h('button', { type: 'button', class: 'aff' + (k === cur ? ' on' : '') + (info.sealed ? ' sealed' : ''), disabled: !!info.sealed,
        style: { '--c': info.c || '#ffd76a' }, onclick: function () { onpick(k); } },
        info.g ? h('span', { class: 'g' }, info.g) : null, k, info.note ? h('small', null, info.note) : null);
      return b;
    }));
    return [h('div', { class: 'lbl' }, label), row];
  }
  function pickers() {
    var st = { species: 'Human', origin: 'The Main Continent', school: 'Electromagnetic' };
    var box = h('div', { class: 'pickers' });
    function draw() {
      if (!validPick(st.species, st.origin)) st.origin = Object.keys(D.origins).filter(function (o) { return validPick(st.species, o); })[0];
      var tend = D.species[st.species].tend;
      box.innerHTML = '';
      box.append.apply(box, [].concat(
        choiceRow('Species', Object.keys(D.species), st.species, { info: function (k) { return { note: D.species[k].tend.length ? D.species[k].tend.join(' · ') : 'no lean' }; } }, function (k) { st.species = k; draw(); }),
        choiceRow('Starting location', Object.keys(D.origins).filter(function (o) { return validPick(st.species, o); }), st.origin, { wide: true }, function (k) { st.origin = k; draw(); }),
        choiceRow('Magic type', Object.keys(SCH).concat(D.sealed), st.school, { info: function (k) {
          if (D.sealed.indexOf(k) >= 0) return { sealed: true, g: '⌖', note: 'sealed' };
          return { c: SCH[k].c, g: SCH[k].g, note: tend.indexOf(k) >= 0 ? 'your soul leans here' : null };
        } }, function (k) { st.school = k; draw(); })));
    }
    draw();
    return { el: box, value: function () { return { species: st.species, origin: st.origin, school: st.school }; } };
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

  /* ───────────── sheet ───────────── */
  function gainMastery(c, school, n) {
    var m = Object.assign({}, c.masteries || {}), sp = D.species[c.species];
    if (sp && sp.tend.indexOf(school) >= 0) n = Math.ceil(n * 1.25);
    m[school] = (m[school] || 0) + n; return m;
  }
  function sheet() {
    var d = derived(me), owner = isOwner(me.alias), next = xpFor(me.level + 1), cur = xpFor(me.level);
    var pct = owner ? 100 : Math.min(100, (me.xp - cur) / Math.max(1, next - cur) * 100);
    var log = h('p', { class: 'vlog', role: 'status' });
    var vb = h('button', { class: 'gold', onclick: function () { show('map'); } }, 'Into the forest');
    async function learnSecond(k) {
      try { me = await realm.save(me, { school2: k, skills: me.skills.concat(schoolSkills(k, false, me.alias)) }); render(); } catch (x) { log.textContent = x.message; }
    }
    async function storm(e) {
      var next = { count: world.count + 1, at: new Date().toISOString() };
      try { await realm.setWorld(next); world = next; setRealm();
        if (window.FX) { FX.shake(40); FX.burst(innerWidth / 2, innerHeight / 2, { n: 500, power: 1600, hue: 45 }); }
        render(); } catch (x) { log.textContent = x.message; }
    }
    var schools = [me.affinity].concat(me.school2 ? [me.school2] : []);
    var masts = Object.keys(me.masteries || {}).sort(function (a, b) { return me.masteries[b] - me.masteries[a]; });
    var canSecond = !owner && !me.school2 && world.count >= 1 && me.level >= 5;
    return h('section', { class: 'panel sheet' + (owner ? ' sovereign' : '') },
      h('div', { class: 'sheet-top' }, sigil(me, 96),
        h('div', null, h('h2', null, me.alias),
          h('p', { class: 'sub' }, owner ? 'God · observing' : [me.species, me.origin].join(' · ')),
          h('div', { class: 'tags' }, schools.map(function (k) { var sc = SCH[k] || {}; return h('span', { class: 'tag', style: { '--c': sc.c || '#ffd76a' } }, (sc.g || '✦') + ' ' + k); })),
          h('div', { class: 'lvl' }, h('b', null, 'LV ' + fmt(me.level)), h('div', { class: 'xpbar' }, h('i', { style: { width: pct + '%' } })), h('span', null, owner ? '∞' : (me.level >= PLAYER_CAP ? 'peak of mortals' : fmt(me.xp - cur) + ' / ' + fmt(next - cur)))))),
      h('div', { class: 'stats' }, ['hp', 'mp', 'str', 'int', 'agi'].map(function (k) { return h('div', { class: 'stat' }, h('span', null, k.toUpperCase()), h('b', null, fmt(d[k]))); }),
        h('div', { class: 'stat' }, h('span', null, 'MANICULES'), h('b', null, owner ? '∞' : fmt(me.manicules || 0))),
        h('div', { class: 'stat' }, h('span', null, 'PRANA'), h('b', null, owner ? '∞' : fmt(me.prana || 0))),
        h('div', { class: 'stat' }, h('span', null, 'W / L'), h('b', null, me.wins + ' / ' + me.losses))),
      owner ? null : h('div', null, h('h3', null, 'Mastery'),
        h('ul', { class: 'masts' }, masts.length ? masts.map(function (k) {
          var v = me.masteries[k], sc = SCH[k] || {};
          return h('li', { style: { '--c': sc.c || '#ffd76a' } }, h('span', null, (sc.g || '◇') + ' ' + k), h('div', { class: 'mbar' }, h('i', { style: { width: Math.min(100, v / 10) + '%' } })), h('b', null, fmt(v)));
        }) : h('li', { class: 'empty' }, 'grows as you use your magic'))),
      h('h3', null, 'Skills'),
      h('ul', { class: 'skills' }, me.skills.map(function (s) {
        return h('li', { class: 'sk ' + s.kind }, h('b', null, s.name), h('span', null, 'power ' + fmt(s.power)), h('span', null, s.school === 'Demon' ? 'soul' : (s.cost ? s.cost + ' mp' : '—')));
      })),
      canSecond ? h('div', null, h('h3', null, 'Second magic type'), h('div', { class: 'affs' }, Object.keys(SCH).filter(function (k) { return k !== me.affinity; }).map(function (k) {
        return h('button', { type: 'button', class: 'aff', style: { '--c': SCH[k].c }, onclick: function () { learnSecond(k); } }, h('span', { class: 'g' }, SCH[k].g), k);
      }))) : null,
      owner ? h('div', { class: 'venture' }, h('button', { class: 'gold storm', onclick: storm }, '☀ Release a mana storm'), h('span', { class: 'vlog' }, 'storms so far: ' + world.count)) :
        h('div', { class: 'venture' }, vb, log));
  }

  /* ───────────── roster spreadsheet ───────────── */
  var sortKey = 'level', sortDir = -1;
  async function roster() {
    var box = h('section', { class: 'panel sheetgrid' }, h('p', { class: 'msg' }, 'loading…'));
    var list = await realm.characters();
    var cols = [['alias', 'Alias'], ['level', 'Level'], ['species', 'Species'], ['origin', 'Origin'], ['affinity', 'Magic'], ['xp', 'XP'], ['hp', 'HP'], ['mp', 'MP'], ['str', 'STR'], ['int', 'INT'], ['agi', 'AGI'], ['wins', 'Wins'], ['losses', 'Losses'], ['skills', 'Skills'], ['created_at', 'Joined']];
    var rows = list.map(function (c) {
      var d = derived(c);
      return { alias: c.alias, level: c.level, species: c.species || '', origin: c.origin || '', affinity: c.affinity + (c.school2 ? ' + ' + c.school2 : ''), xp: isOwner(c.alias) ? Infinity : c.xp, hp: d.hp, mp: d.mp, str: d.str, int: d.int, agi: d.agi, wins: c.wins, losses: c.losses,
        skills: (c.skills || []).map(function (s) { return s.name; }).join('; '), created_at: (c.created_at || '').slice(0, 10), _own: isOwner(c.alias), _me: me && c.id === me.id };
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

  /* ───────────── arena ───────────── */
  async function arena() {
    var list = (await realm.characters()).filter(function (c) { return c.id !== me.id; });
    return h('section', { class: 'panel arena' }, h('h2', null, 'Arena'),
      h('ul', { class: 'foes' }, list.length ? list.map(function (c) {
        return h('li', { class: isOwner(c.alias) ? 'sov' : '' }, sigil(c, 40), h('b', null, c.alias), h('span', null, 'LV ' + fmt(c.level) + ' · ' + (c.species || '') + ' · ' + c.affinity),
          h('button', { class: 'gold', onclick: function () { duel(c); } }, 'Duel'));
      }) : h('li', { class: 'empty' }, '—')));
  }
  function fighter(c) {
    var d = derived(c), bar = h('i'), mpb = h('i'), card = h('div', { class: 'fighter' + (isOwner(c.alias) ? ' sov' : '') + (c.monster ? ' mon ' + c.monster : '') }, sigil(c, 72), h('b', null, c.alias), h('span', null, 'LV ' + fmt(c.level) + (c.monster && c.monster !== 'normal' ? ' · ' + c.monster : '')),
      h('div', { class: 'hpbar' }, bar), h('div', { class: 'mpbar' }, mpb));
    return { c: c, d: d, hp: d.hp, mp: d.mp, card: card, bar: bar, mpb: mpb, burn: 0, corrode: 0, stunned: false, buff: 0, used: {} };
  }
  function duel(foe) {
    battle(foe, {
      step: 750,
      onEnd: async function (win, A, say, wrap) {
        var gain = win ? 30 + foe.level * 5 : 8;
        var m = Object.assign({}, me.masteries || {});
        Object.keys(A.used).forEach(function (k) { m = gainMastery({ masteries: m, species: me.species }, k, A.used[k]); });
        try { me = await realm.save(me, { xp: me.xp + (isOwner(me.alias) ? 0 : gain), wins: me.wins + (win ? 1 : 0), losses: me.losses + (win ? 0 : 1), masteries: isOwner(me.alias) ? me.masteries : m }); } catch (x) {}
        say(win ? 'Victory · +' + gain + ' xp' : 'Defeat · +' + gain + ' xp', win ? 'win' : 'lose');
        wrap.append(h('div', { class: 'after' }, h('button', { class: 'gold', onclick: function () { duel(foe); } }, 'Again'), h('button', { class: 'linkish', onclick: function () { show('arena'); } }, '← arena')));
      }
    });
  }
  function battle(foe, opt) {
    var A = fighter(me), B = fighter(foe), log = h('ol', { class: 'blog' });
    var stage = h('div', { class: 'duel' }, A.card, h('span', { class: 'vs' }, 'VS'), B.card);
    var wrap = h('section', { class: 'panel duelwrap' }, stage, log);
    mount(wrap);
    var turn = 0, over = false;
    function upd(f) { f.bar.style.width = Math.max(0, f.hp / f.d.hp * 100) + '%'; f.mpb.style.width = Math.max(0, f.mp / Math.max(1, f.d.mp) * 100) + '%'; }
    function say(t, cls) { log.prepend(h('li', { class: cls || '' }, t)); }
    function center(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
    function special(kind, atk, def) {
      var p = center(def.card);
      if (kind === 'blackhole') { var bh = h('span', { class: 'bh' }); def.card.appendChild(bh); def.card.classList.add('sucked'); if (window.FX) FX.shake(30); }
      else if (kind === 'delete') { def.card.classList.add('deleted'); def.card.appendChild(h('span', { class: 'stamp' }, 'DELETED')); }
      else if (kind === 'steal') { def.card.classList.add('drained'); atk.card.classList.add('charged'); }
      if (window.FX) FX.burst(p[0], p[1], { n: kind === 'manifest' ? 400 : 220, power: kind === 'manifest' ? 1300 : 800 });
    }
    function act(atk, def) {
      if (atk.burn > 0) { var bd = Math.round(atk.d.hp * 0.04); atk.hp -= bd; atk.burn--; say(atk.c.alias + ' burns · ' + fmt(bd)); }
      if (atk.stunned) { atk.stunned = false; say(atk.c.alias + '’s soul is locked · turn lost', 'dim'); upd(A); upd(B); return; }
      var usable = atk.c.skills.filter(function (s) { return s.cost <= atk.mp; });
      var s;
      s = usable.length ? usable[Math.floor(Math.random() * usable.length)] : { name: 'Strike', power: 8, cost: 0, kind: 'basic' };
      atk.mp -= s.cost;
      var eff = s.sovereign ? s.kind : ((SCH[s.school] || {}).effect || 'none');
      if (s.school) atk.used[s.school] = (atk.used[s.school] || 0) + 1;
      var stat = Math.max(atk.d.str * (atk.buff ? 1.5 : 1), atk.d.int);
      if (atk.buff) atk.buff--;
      var mul = s.school ? mastMul(atk.c, s.school) : 1;
      if (eff === 'heal') {
        var heal = Math.round(s.power * mul * (1 + atk.d.int / 50));
        atk.hp = Math.min(atk.d.hp, atk.hp + heal);
        say(atk.c.alias + ' · ' + s.name + ' · heals ' + fmt(heal)); upd(A); upd(B); return;
      }
      var defence = def.corrode > 0 ? 0 : def.d.agi / 4;
      var dmg = Math.round(s.power * mul * (1 + stat / 50) * (0.85 + Math.random() * 0.3) - defence);
      var critChance = atk.d.agi / 400 + (eff === 'crit' ? 0.15 : 0);
      var crit = Math.random() < critChance; if (crit) dmg = Math.round(dmg * 1.6);
      if (eff === 'swift') dmg = Math.round(dmg * 1.1);
      if (eff === 'annihilate') dmg = Math.round(dmg * 1.25);
      dmg = Math.max(1, dmg);
      var note = '';
      if (eff === 'burn') { def.burn = 2; note = ' · burning'; }
      if (eff === 'corrode') { def.corrode = 2; note = ' · corroded'; }
      if (eff === 'interrupt' && Math.random() < 0.35) { def.stunned = true; note = ' · soul locked'; }
      if (eff === 'soulcost') { var sc = Math.round(atk.d.hp * 0.08); atk.hp -= sc; note = ' · the demon feeds (' + fmt(sc) + ')'; }
      if (def.corrode > 0) def.corrode--;
      if (s.sovereign) { special(s.kind, atk, def); dmg = Math.max(dmg, def.hp); }
      else if (window.FX) { var p = center(def.card); FX.burst(p[0], p[1], { n: 50, power: 300, hue: 40 }); }
      def.hp -= dmg; atk.card.classList.add('hit'); setTimeout(function () { atk.card.classList.remove('hit'); }, 300);
      say(atk.c.alias + ' · ' + s.name + ' · ' + fmt(dmg) + (crit ? ' crit' : '') + note, s.sovereign ? 'sov' : '');
      upd(A); upd(B);
    }
    async function end(win) {
      over = true;
      await opt.onEnd(win, A, say, wrap);
      if (win && window.FX) FX.burst(innerWidth / 2, innerHeight / 3, { n: 300, power: 1000 });
    }
    upd(A); upd(B);
    (function step() {
      if (over) return;
      var first = A.d.agi >= B.d.agi ? [A, B] : [B, A];
      var atk = first[turn % 2], def = first[(turn + 1) % 2];
      act(atk, def); turn++;
      if (B.hp <= 0) return end(true);
      if (A.hp <= 0) return end(false);
      if (turn > 40) return end(A.hp / A.d.hp >= B.hp / B.d.hp);
      setTimeout(step, opt.step || 750);
    })();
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

  var here = 'city';
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function spawn(z) {
    var roll = Math.random(), type = roll < 0.06 ? 'micro' : roll < 0.06 + z.boss ? 'boss' : 'normal';
    var pool = z.monsters.filter(function (m) { return m.type === type; });
    if (!pool.length) { type = 'normal'; pool = z.monsters.filter(function (m) { return m.type === 'normal'; }); }
    var m = pool[(Math.random() * pool.length) | 0];
    var L = isOwner(me.alias) ? z.lv[1] : me.level, M = Math.max(z.lv[0], Math.min(z.lv[1], L + rnd(-2, 3)));
    // Tuned by simulation: at equal level a normal unit is won ~90% of the time, a boss ~50% early and ~15% by level 60.
    var dm = type === 'boss' ? { hp: 1.3, mp: 1, str: 1.04, int: 1.04, agi: 1.02 } : type === 'micro' ? { hp: .25, mp: .5, str: .4, int: .4, agi: 1.2 } : { hp: 1.05, mp: 1, str: .92, int: .92, agi: .95 };
    var storm = 1 + 0.1 * (world.count || 0); for (var k in dm) dm[k] *= storm;
    var pw = type === 'boss' ? [20, 32] : type === 'micro' ? [4, 4] : [15, 25];
    return { id: 'mon', alias: m.name, level: M, stats: { hp: 100, mp: 40, str: 13, int: 13, agi: 13 }, dm: dm, affinity: m.school, glyph: m.g, col: m.c, monster: type, masteries: {}, wins: 0, losses: 0,
      skills: m.moves.map(function (mv, i) { return { name: mv[0], power: pw[Math.min(i, 1)], cost: 0, kind: 'basic', school: m.school }; }) };
  }
  function hunt(z) {
    var foe = spawn(z);
    battle(foe, {
      step: 520,
      onEnd: async function (win, A, say, wrap) {
        var owner = isOwner(me.alias), patch = { last_venture: new Date(Date.now() + (win ? 0 : 30000)).toISOString() }, before = me.level;
        var m = Object.assign({}, me.masteries || {});
        Object.keys(A.used).forEach(function (k) { m = gainMastery({ masteries: m, species: me.species }, k, A.used[k]); });
        var gx = 0, gm = 0, gp = 0;
        if (win && !owner) {
          gx = huntXp(me, foe.level, foe.monster);
          gm = Math.round((4 + foe.level * 1.5) * (foe.monster === 'boss' ? 5 : foe.monster === 'micro' ? .2 : 1));
          gp = foe.monster === 'boss' && Math.random() < .25 ? 1 : 0;
          Object.assign(patch, { xp: me.xp + gx, manicules: (me.manicules || 0) + gm, prana: (me.prana || 0) + gp, masteries: m });
        } else if (!owner) patch.masteries = m;
        try { me = await realm.save(me, patch); } catch (x) { say(x.message, 'dim'); }
        if (win) say('Victory · +' + fmt(gx) + ' xp · +' + fmt(gm) + ' manicules' + (gp ? ' · +1 prana' : '') + (me.level > before ? ' · LEVEL ' + me.level : ''), 'win');
        else say('You fall back to the trail, wounded · rest 30s', 'lose');
        if (me.level > before && window.FX) FX.burst(innerWidth / 2, innerHeight / 3, { n: 420, power: 1200, hue: 50 });
        wrap.append(h('div', { class: 'after' }, h('button', { class: 'gold', onclick: function () { show('map', z.id); } }, '← map')));
      }
    });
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
        side.append(h('h2', null, z.name),
          h('div', { class: 'king' }, h('span', { class: 'kg' }, '🐉'), h('div', null, h('b', null, k.name), h('span', null, k.title))));
        return;
      }
      var left = me.last_venture ? new Date(me.last_venture) - Date.now() + 15000 : 0;
      var hb = h('button', { class: 'gold', onclick: function () { hunt(z); } }, 'Hunt');
      if (left > 0) { hb.disabled = true; setTimeout(function () { hb.disabled = false; }, left); }
      var dg = danger(z);
      side.append(h('h2', null, z.name), h('p', { class: 'zlv' }, 'lv ' + z.lv[0] + '–' + z.lv[1], dg ? h('span', { class: 'dg ' + dg.split(' ')[0] }, dg) : null),
        h('ul', { class: 'mons' }, z.monsters.map(function (m) {
          return h('li', { class: m.type }, h('span', { class: 'mg', style: { '--c': m.c } }, m.g), h('b', null, m.name), h('span', { class: 'mt' }, m.type));
        })), hb);
    }
    wrap.addEventListener('click', function (e) { var g = e.target.closest('.zone'); if (g) pick(g.dataset.z); });
    wrap.addEventListener('keydown', function (e) { var g = e.target.closest('.zone'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.z); } });
    var box = h('section', { class: 'panel mappanel' }, h('div', { class: 'maphead' }, h('h2', null, D.region.name), h('span', { class: 'mapsub' }, 'storms ' + (world.count || 0))), h('div', { class: 'maprow' }, wrap, side));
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
  function commonRoom() {
    var stage = h('div', { class: 'room-stage' }); stage.innerHTML = roomSvg();
    var layer = h('div', { class: 'room-layer' }); stage.appendChild(layer);
    var logEl = h('ol', { class: 'room-log' }), input = h('input', { maxlength: 200, placeholder: 'say something', 'aria-label': 'Message' });
    var count = h('span', { class: 'room-count' }), people = {}, last = 0;
    var pos = { x: 25 + Math.random() * 50, y: 66 + Math.random() * 24 };
    function avatar(p) {
      var a = people[p.id];
      if (!a) {
        var c = { alias: p.alias, affinity: p.affinity };
        a = people[p.id] = { el: h('div', { class: 'avatar' + (p.id === me.id ? ' me' : '') + (isOwner(p.alias) ? ' sov' : '') }, h('span', { class: 'bub' }), sigil(c, 46), h('b', null, p.alias), h('small', null, 'LV ' + fmt(p.level || 1))) };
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
      if (e.target.closest('.board')) return show('guild');
      if (e.target.closest('.avatar')) return;
      var r = stage.getBoundingClientRect();
      pos = { x: Math.max(4, Math.min(96, (e.clientX - r.left) / r.width * 100)), y: Math.max(60, Math.min(92, (e.clientY - r.top) / r.height * 100)) };
      conn.move(pos);
    });
    var form = h('form', { class: 'room-say', onsubmit: function (e) {
      e.preventDefault(); var t = input.value.trim(); if (!t || Date.now() - last < 1500) return;
      last = Date.now(); conn.say(t.slice(0, 200)); input.value = '';
    } }, input, h('button', { class: 'gold', type: 'submit' }, 'Say'));
    return h('section', { class: 'panel roompanel' }, h('div', { class: 'maphead' }, h('h2', null, 'Common room'), count), stage, form, logEl);
  }

  /* ───────────── codex ───────────── */
  function codex() {
    var god = isOwner(me.alias);
    return h('section', { class: 'panel codex' }, h('h2', null, 'Codex'),
      D.codex.map(function (e) {
        var open = god || me.level >= e.unlock;
        return h('article', { class: 'entry' }, h('h3', null, e.title),
          open ? h('div', { class: 'layer truth' }, h('p', null, e.text))
               : h('div', { class: 'layer sealed' }, h('span', { class: 'lay' }, 'sealed until LV ' + e.unlock)));
      }));
  }

  /* ───────────── shell ───────────── */
  async function show(t, arg) {
    if (roomOff) roomOff();
    tab = t;
    var nav = h('nav', { class: 'ely-tabs' }, [['sheet', 'Character'], ['map', 'Map'], ['room', 'Common room'], ['codex', 'Codex'], ['guild', 'Guild'], ['roster', 'Roster'], ['arena', 'Arena']].map(function (x) {
      return h('button', { class: tab === x[0] ? 'on' : '', onclick: function () { show(x[0]); } }, x[1]);
    }));
    var body = t === 'sheet' ? sheet() : t === 'map' ? mapView(arg) : t === 'room' ? commonRoom() : t === 'codex' ? codex() : t === 'guild' ? await guild(arg) : t === 'roster' ? await roster() : await arena();
    mount(h('div', null, nav, body));
  }
  var gateMap = null;
  function atGate(on) {
    if (on && !gateMap) { gateMap = h('div', { class: 'gate-map', 'aria-hidden': 'true' }); gateMap.innerHTML = mapSvg(); gateMap.firstChild.setAttribute('preserveAspectRatio', 'xMidYMid slice'); gateMap.inert = true; document.body.insertBefore(gateMap, document.querySelector('.ely')); }
    document.documentElement.classList.toggle('at-gate', !!on);
  }
  async function render() {
    setWho();
    if (roomOff) roomOff();
    atGate(!me);
    if (!me) return mount(gate('arrive'));
    if (me.pending) return mount(pendingCreate());
    show(tab);
  }

  /* landing after falling through the home page */
  try {
    if (sessionStorage.getItem('fell')) {
      sessionStorage.removeItem('fell');
      var L = document.getElementById('landing'); L.hidden = false;
      document.documentElement.classList.add('landed');
      setTimeout(function () { L.remove(); document.documentElement.classList.remove('landed'); }, 4200);
    }
  } catch (e) {}

  (async function () {
    try { world = await realm.world(); } catch (e) {}
    setRealm();
    try { me = await realm.session(); } catch (e) { me = null; }
    render();
  })();
})();
