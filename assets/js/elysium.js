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
  var OWNER_STATS = { hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999 };
  var OWNER_SKILLS = [
    { name: 'Manifest into Reality', power: 99999, cost: 0, kind: 'manifest', sovereign: true },
    { name: 'Black Hole Punch', power: 250000, cost: 0, kind: 'blackhole', sovereign: true },
    { name: 'Deletion Protocol', power: 999999999, cost: 0, kind: 'delete', sovereign: true },
    { name: 'Power Steal', power: 50000, cost: 0, kind: 'steal', sovereign: true }
  ];
  var GOD_LOOK = { skin: '#fff6d6', hair: 'none', hairCol: '#ffc53d', eyes: 'glow', eyeCol: '#ffc53d', outfit: 'monk', outCol: '#fffaf0', trim: '#ffc53d', mark: 'sigil', acc: 'circlet', hab: 'grove' };
  var schoolOf = function (c) { return SCH[c.affinity] || { c: '#ffc53d', g: '✦', effect: 'none', skills: [] }; };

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
    var c = { alias: alias, affinity: pick.school, species: pick.species, origin: pick.origin, school2: null,
      xp: 0, gold: 20, manicules: 20, prana: 0, wins: 0, losses: 0, masteries: {},
      skills: schoolSkills(pick.school, true, alias),
      stats: { hp: j(sp.s.hp, 2), mp: j(sp.s.mp, 5), str: j(sp.s.str, 9), int: j(sp.s.int, 13), agi: j(sp.s.agi, 17) }, level: 1 };
    var k = SYS.kit(c); k.look = pick.look || LOOK.auto(alias, pick.species);
    if (pick.tree && D.trees[pick.tree] && D.trees[pick.tree].school === pick.school) SYS.buyNode(c, pick.tree, 0);
    return c;
  }
  function validPick(species, origin) { var o = D.origins[origin]; return !!(o && o.species.indexOf(species) >= 0); }
  function guard(c) { // mirrors the server trigger
    if (isOwner(c.alias)) { c.level = GOD_LEVEL; c.species = 'God'; c.affinity = 'Divine'; c.stats = Object.assign({}, OWNER_STATS); c.skills = OWNER_SKILLS.slice(); SYS.kit(c); return c; }
    c.level = SYS.levelFor(c.xp);
    c.skills = (c.skills || []).filter(function (s) { return !s.sovereign && s.power <= 80; });
    var cap = { hp: 400, mp: 200, str: 60, int: 60, agi: 60 };
    for (var k in cap) c.stats[k] = Math.min(cap[k], c.stats[k] || 0);
    c.masteries = c.masteries || {}; for (var m in c.masteries) c.masteries[m] = Math.min(10000, c.masteries[m] | 0);
    c.prana = Math.min(999, c.prana | 0);
    SYS.kit(c);
    return c;
  }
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
    this.gift = async function (target, gift) { var q = await sb.rpc('elysium_gift', { target: target, gift: gift }); err(q.error); };
    this.token = async function () { var r = await sb.auth.getSession(); return r.data.session && r.data.session.access_token; };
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
    this.gift = async function (target, gift) {
      var cs = chars(), i = cs.findIndex(function (c) { return c.id === target; }); if (i < 0) throw new Error('No such soul.');
      var k = SYS.kit(cs[i]); if (gift === 'eden') k.gifts.eden = true; else k.gifts.godly = (k.gifts.godly || 0) + 1; store('chars', cs);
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
  async function save(patch) {
    try { me = await realm.save(me, patch); return true; } catch (x) { toast(x.message, 'bad'); return false; }
  }
  function saveKit(extra) { return save(Object.assign({ kit: me.kit, xp: me.xp, masteries: me.masteries }, extra || {})); }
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
      var tend = D.species[st.species].tend;
      box.innerHTML = '';
      box.append.apply(box, [].concat(
        choiceRow('Species', Object.keys(D.species), st.species, { info: function (k) { return { note: D.species[k].tend.length ? D.species[k].tend.join(' · ') : 'no lean' }; } }, function (k) {
          st.species = k; var sk = (D.look.skin[k] || []).concat(D.look.skin.common); if (sk.indexOf(st.look.skin) < 0) st.look.skin = sk[0]; draw(); }),
        choiceRow('Starting location', Object.keys(D.origins).filter(function (o) { return validPick(st.species, o); }), st.origin, { wide: true }, function (k) { st.origin = k; draw(); }),
        choiceRow('Magic type', Object.keys(SCH).concat(D.sealed), st.school, { info: function (k) {
          if (D.sealed.indexOf(k) >= 0) return { sealed: true, g: '⌖', note: 'sealed' };
          return { c: SCH[k].c, g: SCH[k].g, note: tend.indexOf(k) >= 0 ? 'your soul leans here' : null };
        } }, function (k) { st.school = k; draw(); }),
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
  var STAT_INFO = { might: ['Might', 'physical power', 'str'], reflex: ['Reflex', 'speed, crits, dodging', 'agi'], vitality: ['Vitality', 'health (+8 each)', 'hp'], capacity: ['Capacity', 'mana (+4 each)', 'mp'], control: ['Control', 'spell power', 'int'] };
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
        if (!SYS.passGate(me)) return;
        if (await saveKit()) { if (window.FX) { FX.shake(24); FX.burst(e.clientX, e.clientY, { n: 420, power: 1300, hue: 45 }); } toast('You broke through. The way to level ' + (g.level + 10) + ' is open.'); show('sheet'); }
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
      return h('div', { class: 'srow' }, h('div', null, h('b', null, inf[0]), h('small', null, inf[1])), h('span', { class: 'sval' }, fmt(st[inf[2]])),
        h('div', { class: 'pm' }, h('button', { class: 'mini', disabled: v <= 0, onclick: function () { if (SYS.alloc(me, x, -1)) saveKit().then(function () { show('sheet'); }); } }, '−'),
          h('span', null, '+' + v), h('button', { class: 'mini', disabled: SYS.pointsFree(me) <= 0 || v >= SYS.statCeiling(me), onclick: function () { if (SYS.alloc(me, x, 1)) saveKit().then(function () { show('sheet'); }); } }, '+')));
    });
    var mats = Object.keys(k.mats).filter(function (m) { return k.mats[m] > 0; });
    return h('div', { class: 'stack' }, head, stormCard(), gatePanel(), firstSteps(), bountyCard(),
      h('div', { class: 'cols' },
        h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Body'), chip(sp.free + ' SP free', sp.free > 0 ? 'ok' : '')),
          h('p', { class: 'note' }, 'One SP into your body becomes 5 points to spread. Ceiling per stat at your level: ' + SYS.statCeiling(me) + '.'),
          h('div', { class: 'row' }, h('button', { class: 'btn', disabled: sp.free < 1, onclick: function () { if (SYS.spendBody(me)) saveKit().then(function () { show('sheet'); }); } }, 'Put 1 SP into body'),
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
    return h('section', { class: 'card steps' }, h('div', { class: 'cardhead' }, h('h3', null, 'First steps'), h('button', { class: 'linkish', onclick: async function () { k.hideSteps = true; await saveKit(); show('sheet'); } }, 'hide')),
      h('ol', { class: 'blist' }, steps.map(function (x) { return h('li', { class: x[1] ? 'claimed' : '' }, h('span', { class: 'tick' }, x[1] ? '✓' : ''), h('span', null, x[0]), h('span'), x[1] ? null : h('button', { class: 'mini', onclick: x[2] }, 'go')); })));
  }
  function bountyCard() {
    if (isOwner(me.alias)) return null;
    var list = SYS.bounties(me);
    return h('section', { class: 'card bounties' }, h('div', { class: 'cardhead' }, h('h3', null, 'Today’s bounties'), chip('notice board')),
      h('ul', { class: 'blist' }, list.map(function (b) {
        return h('li', { class: b.claimed ? 'claimed' : b.done ? 'done' : '' }, h('span', { class: 'tick' }, b.claimed ? '✓' : ''), h('span', null, b.label), h('b', null, b.have + ' / ' + b.need),
          b.done && !b.claimed ? h('button', { class: 'mini', onclick: async function () { var r = SYS.claimBounty(me, b.id); if (r && await saveKit()) { SFX.win(); toast('+' + fmt(r.xp) + ' xp · +' + r.n + ' ' + r.mat); show(tab); } } }, 'claim') : null);
      })));
  }
  function stormCard() {
    var k = SYS.kit(me);
    if (k.stormSeen == null) { k.stormSeen = world.count; saveKit(); return null; }
    if (world.count <= k.stormSeen) return null;
    return h('section', { class: 'card stormcard' }, h('h3', null, 'A mana storm'),
      h('p', null, 'Mugi’s pulse has broken over Elysium. Stand in it and your soul is reinforced, if it survives what the storm has twisted. Or shelter under Azarius.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn big', onclick: function () {
          var beast = SYS.stormBeast(me, world.count), out = SYS.fight(JSON.parse(JSON.stringify(me)), beast, { terrain: 'city' });
          playback(me, beast, out, { terrain: 'city', onEnd: async function (wrap) {
            var won = out.result === 'win'; k.stormSeen = world.count; if (won) SYS.stormSurvived(me);
            titlesAt = 0; await saveKit();
            wrap.append(h('div', { class: 'after ' + (won ? 'won' : 'lost') }, h('b', null, won ? 'You stood through it' : 'The storm threw you down'),
              h('span', null, won ? 'Your soul is reinforced. Storms survived: ' + k.storms : 'You wake in the City, shaken but whole.'),
              h('button', { class: 'btn', onclick: function () { show('sheet'); } }, '← back')));
          } });
        } }, 'Stand in the storm'),
        h('button', { class: 'btn ghost', onclick: async function () { k.stormSeen = world.count; if (await saveKit()) show('sheet'); } }, 'Shelter with Azarius')));
  }
  function companion() {
    var k = SYS.kit(me); if (!k.tamed.length) return null;
    return h('div', { class: 'row' }, h('b', null, 'Companion'), sel(k.tamed.map(function (t, i) { return { v: i, t: t }; }), k.pet, function (v) { k.pet = +v; saveKit(); }),
      h('label', { class: 'tog' }, h('input', { type: 'checkbox', checked: k.petOn, onchange: function (e) { k.petOn = e.target.checked; saveKit(); } }), h('i')), h('span', { class: 'note' }, 'fights beside you'));
  }
  function canSecond() { return !isOwner(me.alias) && !me.school2 && world.count >= 1 && me.level >= 5; }
  async function learnSecond(k2) { if (await save({ school2: k2, skills: me.skills.concat(schoolSkills(k2, false, me.alias)), kit: me.kit })) show('sheet'); }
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
  function wardrobe() {
    var k = SYS.kit(me), state = { look: JSON.parse(JSON.stringify(lookOf(me))), species: me.species }, dirty = false;
    var savebtn = h('button', { class: 'btn big', onclick: async function () { k.look = state.look; if (await saveKit()) { toast('Saved.'); setWho(); } } }, 'Save look');
    var le = lookEditor(state, { owned: k.wardrobe, mats: k.mats, onchange: function () { dirty = true; }, craft: function (o) {
      var have = Object.keys(o.cost).every(function (m) { return (k.mats[m] || 0) >= o.cost[m]; });
      if (!have) { toast('Needs ' + Object.keys(o.cost).map(function (m) { return o.cost[m] + ' ' + m; }).join(', ') + '.', 'bad'); return false; }
      Object.keys(o.cost).forEach(function (m) { k.mats[m] -= o.cost[m]; }); k.wardrobe.push(o.id); toast('Crafted: ' + o.name); return true; } });
    return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Wardrobe'), savebtn), le.el);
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
                i < have ? chip('learned', 'ok') : h('button', { class: 'mini', disabled: !stt.ok, title: stt.why || '', onclick: async function () { if (SYS.buyNode(me, tid, i) && await saveKit()) show('magic'); } }, stt.ok ? 'learn · ' + stt.cost + ' SP' : stt.why));
            })));
        }));
      }));
  }
  var lastJudge = 0;
  async function judgeRemote(text) {
    if (!CFG.judge) return null;
    var tok = realm.token ? await realm.token() : null;
    var r = await fetch(CFG.judge, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, tok ? { authorization: 'Bearer ' + tok } : {}),
      body: JSON.stringify({ text: text, schools: SYS.schoolsOf(me), mastery: me.masteries || {} }) });
    if (!r.ok) throw new Error('The judge is resting. Try again soon.');
    var j = await r.json();
    if (j.refused) return { ok: false, why: String(j.refused).slice(0, 200) };
    return SYS.validate(me, j.form);
  }
  function forgeView() {
    var k = SYS.kit(me), slots = SYS.slots(me);
    var name = h('input', { maxlength: 40, placeholder: 'name your spell' }), text = h('textarea', { rows: 4, maxlength: 600, placeholder: 'describe what your soul does, in your own words' });
    var out = h('div', { class: 'forge-out' }), pending = null;
    async function judge() {
      if (Date.now() - lastJudge < 4000) return toast('The judge is still thinking about the last one.');
      lastJudge = Date.now(); out.innerHTML = ''; out.append(h('p', { class: 'note' }, 'judging…'));
      var res;
      try { res = (await judgeRemote(text.value)) || SYS.judge(me, text.value); } catch (x) { res = SYS.judge(me, text.value); }
      out.innerHTML = '';
      if (!res.ok) { out.append(h('p', { class: 'refuse' }, res.why)); pending = null; return; }
      pending = SYS.spellFrom(name.value.trim() || 'Unnamed', text.value, res.form);
      var f = res.form;
      out.append(h('div', { class: 'formcard', style: { '--c': SCH[f.school].c } },
        h('div', { class: 'kv' }, h('span', null, 'Magic type'), h('b', null, f.school), h('span', null, 'Effect'), h('b', null, f.effect), h('span', null, 'Target'), h('b', null, f.target),
          h('span', null, 'Shape'), h('b', null, f.shape), h('span', null, 'Complexity'), h('b', null, f.complexity + ' / 5' + (f.capped ? ' (capped by mastery)' : '')),
          h('span', null, 'Power'), h('b', null, pending.p || (pending.heal ? '—' : 'buff')), h('span', null, 'Mana'), h('b', null, pending.mp), h('span', null, 'Charged'), h('b', null, pending.charge ? 'yes, can be interrupted' : 'no')),
        h('button', { class: 'btn big', disabled: k.forged.length >= slots, onclick: async function () {
          k.forged.push(pending); if (await saveKit()) { toast('Bound to your soul: ' + pending.name); show('magic'); } } }, k.forged.length >= slots ? 'No free slot' : 'Bind to soul')));
    }
    return h('div', { class: 'stack' },
      h('section', { class: 'card forge' }, h('div', { class: 'cardhead' }, h('h3', null, 'Spell forge'), chip(k.forged.length + ' / ' + slots + ' slots')),
        h('p', { class: 'note' }, 'Write any spell. The judge only sorts it into a fixed form; the game sets every number from your mastery. Your soul can only convert ' + SYS.schoolsOf(me).join(' and ') + '.'),
        h('label', null, 'Name', name), h('label', null, 'The spell', text),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: judge }, 'Judge it'), h('span', { class: 'note' }, CFG.judge ? 'judged by a grounded model' : 'judged by the rules judge (offline)')), out),
      k.forged.length ? h('section', { class: 'card' }, h('h3', null, 'Bound spells'), h('ul', { class: 'skl' }, k.forged.map(function (f, i) {
        return h('li', { style: { '--c': SCH[f.school].c } }, h('div', { class: 'skn' }, h('b', null, f.name), h('small', null, f.text)),
          h('div', { class: 'skx' }, chip(f.form.effect), chip('cx ' + f.form.complexity), chip(f.mp + ' mp')),
          h('button', { class: 'mini del', onclick: async function (e) { if (!confirmStep(e.currentTarget)) return; k.forged.splice(i, 1); delete k.sk['f:' + i]; if (await saveKit()) show('magic'); } }, 'unbind'));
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
          h('button', { class: 'btn', onclick: async function () { if (await saveKit()) toast('Style saved.'); } }, 'Save style'))),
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
          h('button', { class: 'btn', onclick: function () { spar(m); } }, 'Spar')); }))) : null,
      h('section', { class: 'card arena' }, h('h3', null, 'Arena'), h('p', { class: 'note' }, 'Duels pit your fighting style against theirs. Nothing is lost but pride.'),
      h('ul', { class: 'foes' }, list.length ? list.map(function (c) {
        guard(c);
        return h('li', { class: isOwner(c.alias) ? 'sov' : '' }, portrait(c, 48, { round: true, frame: false }), h('div', null, h('b', null, c.alias), h('small', null, 'LV ' + fmt(c.level) + ' · ' + (c.species || '') + ' · ' + c.affinity)),
          owner ? sel([{ v: '', t: 'gift…' }, { v: 'godly', t: 'a godly gift' }, { v: 'eden', t: 'Blessing of Eden' }], '', async function (v) {
            if (!v) return; try { await realm.gift(c.id, v); toast('Gift given to ' + c.alias + '.'); } catch (x) { toast(x.message, 'bad'); } }) : null,
          h('button', { class: 'btn', onclick: function () { duel(c); } }, 'Duel'));
      }) : h('li', { class: 'empty' }, 'No one else has arrived yet.'))));
  }
  function monkAt(m) {
    var c = newCharacter(m.alias, { species: 'Human', origin: 'The Main Continent', school: m.school, tree: m.tree, look: m.look });
    c.id = 'monk:' + m.alias; c.level = me.level; c.xp = SYS.xpFor(me.level); c.masteries = {}; c.masteries[m.school] = Math.min(10000, me.level * 12);
    var k = SYS.kit(c); k.habits = m.style.map(function (x) { return Object.assign({ on: true }, x); });
    for (var i = 1; i < 5; i++) SYS.buyNode(c, m.tree, i);
    while (SYS.sp(c).free > 0) SYS.spendBody(c);
    var st = 0, guardN = 0; while (SYS.pointsFree(c) > 0 && guardN++ < 5000) { SYS.alloc(c, SYS.STATS[st % 5], 1); st++; }
    SYS.skills(c).forEach(function (s) { k.sk[s.id] = { lv: Math.max(1, Math.round(me.level * .8)), xp: 0 }; });
    return c;
  }
  function spar(m) {
    var out = SYS.fight(JSON.parse(JSON.stringify(me)), JSON.parse(JSON.stringify(m)), { terrain: 'city' });
    playback(me, m, out, { terrain: 'city', onEnd: async function (wrap) {
      var win = out.result === 'win', r = { xp: 0 };
      var mm = Object.assign({}, me.masteries || {}); Object.keys(out.A.schoolUse).forEach(function (s) { mm[s] = Math.min(10000, (mm[s] || 0) + out.A.schoolUse[s]); }); me.masteries = mm;
      Object.keys(out.A.used).forEach(function (id) { SYS.skillXp(me, id, out.A.used[id] * SYS.skNeed((me.kit.sk[id] || { lv: 1 }).lv) / 14); });
      if (win) r = SYS.addXp(me, SYS.needAt(me.level) * .04);
      await saveKit();
      wrap.append(h('div', { class: 'after ' + (win ? 'won' : 'lost') }, h('b', null, win ? 'You win the bout' : 'The monk bows'), h('span', null, win ? '+' + fmt(r.gained) + ' xp' : 'Study their style, then adjust yours.'),
        h('button', { class: 'btn', onclick: function () { spar(m); } }, 'Again'), h('button', { class: 'linkish', onclick: function () { show('arena'); } }, '← arena')));
    } });
  }
  function duel(foe) {
    var out = SYS.fight(JSON.parse(JSON.stringify(me)), JSON.parse(JSON.stringify(foe)), { terrain: 'city' });
    playback(me, foe, out, { terrain: 'city', onEnd: async function (wrap) {
      var win = out.result === 'win', gain = win ? 30 + foe.level * 5 : 8;
      if (!isOwner(me.alias)) SYS.addXp(me, gain);
      var m = Object.assign({}, me.masteries || {}); Object.keys(out.A.schoolUse).forEach(function (s) { m[s] = Math.min(10000, (m[s] || 0) + out.A.schoolUse[s]); }); me.masteries = m;
      await save({ xp: me.xp, kit: me.kit, masteries: me.masteries, wins: me.wins + (win ? 1 : 0), losses: me.losses + (win ? 0 : 1) });
      wrap.append(h('div', { class: 'after ' + (win ? 'won' : 'lost') }, h('b', null, win ? 'Victory' : 'Defeat'), h('span', null, '+' + gain + ' xp'),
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
  function hunt(z) {
    var mon = spawn(z), terrain = D.zoneTerrain[z.id];
    var out = SYS.fight(JSON.parse(JSON.stringify(me)), mon, { terrain: terrain });
    playback(me, mon, out, { terrain: terrain, onEnd: async function (wrap) {
      var owner = isOwner(me.alias), before = me.level, r = owner ? { xp: 0 } : SYS.afterHunt(me, out, mon);
      me.kit.prof = Object.assign(me.kit.prof || {}, out.A.prof);
      var lost = out.result === 'lose';
      await save({ xp: me.xp, kit: me.kit, masteries: me.masteries, manicules: (me.manicules || 0) + (lost ? 0 : Math.round(4 + mon.level * 1.2)), last_venture: new Date(Date.now() + (lost ? 30000 : 0)).toISOString() });
      var lines = [];
      if (out.result === 'tamed') lines.push('Tamed the ' + mon.alias + '. It follows you now.');
      if (!lost) { lines.push('+' + fmt(r.xp) + ' xp'); if (r.mats) lines.push('+' + r.mats + ' ' + r.mat); if (r.ups && r.ups.length) lines.push(r.ups.length + ' skill level' + (r.ups.length > 1 ? 's' : '') + ' up'); if (r.capped) lines.push('XP sealed at the bottleneck'); }
      else lines.push('You fall back to the trail, wounded. Rest 30 seconds.');
      if (me.level > before) { lines.push('LEVEL ' + me.level); SFX.level(); if (window.FX) FX.burst(innerWidth / 2, innerHeight / 3, { n: 420, power: 1200, hue: 50 }); }
      wrap.append(h('div', { class: 'after ' + (lost ? 'lost' : 'won') }, h('b', null, lost ? 'Defeat' : out.result === 'tamed' ? 'Tamed' : 'Victory'), h('span', null, lines.join(' · ')),
        h('button', { class: 'btn', onclick: function () { show('map', z.id); } }, '← map')));
    } });
  }

  /* ───────────── training ground: a timing drill ───────────── */
  var TRAIN_COOL = 8000, lastTrain = 0;
  function drill(skillId) {
    var s = SYS.skills(me).filter(function (x) { return x.id === skillId; })[0]; if (!s) return;
    var reps = 5, done = 0, scores = [], ring = h('div', { class: 'ring' }), target = h('div', { class: 'target' }), info = h('p', { class: 'note' }, 'Tap, click or press space when the ring meets the circle.'), res = h('div', { class: 'drill-res' });
    var arena = h('div', { class: 'drill', style: { '--c': (SCH[s.school] || {}).c || '#ffc53d' } }, target, ring);
    var box = h('section', { class: 'card drillcard' }, h('div', { class: 'cardhead' }, h('h3', null, 'Training · ' + s.name), chip('LV ' + s.lv)), info, arena, res);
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
      var r = SYS.train(me, skillId, acc); lastTrain = Date.now();
      await saveKit();
      box.append(h('div', { class: 'after won' }, h('b', null, Math.round(acc * 100) + '% clean'),
        h('span', null, s.name + ' LV ' + r.lv + (r.skillUps ? ' (+' + r.skillUps + ')' : '') + ' · +' + fmt(r.xp) + ' xp' + (r.capped ? ' · sealed at the bottleneck' : '') + (me.kit.trained === D.studentAt ? ' · the monks take notice' : '')),
        h('button', { class: 'btn', onclick: function () { show('map', 'city'); } }, '← City')));
    }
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
        var tok = realm.token ? await realm.token() : null;
        var r = await fetch(CFG.judge, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, tok ? { authorization: 'Bearer ' + tok } : {}), body: JSON.stringify({ mode: 'npc', npc: 'azarius', text: inp.value.trim() }) });
        var j = await r.json(); out.textContent = j.line || 'Azarius is silent.'; inp.value = '';
      } catch (x) { out.textContent = 'Azarius is in meditation.'; }
    } }, inp, h('button', { class: 'btn ghost', type: 'submit' }, 'Speak'), out);
  }
  async function exploreZone(z, btn) {
    if (isOwner(me.alias)) return toast('A god sees everything already.');
    btn.disabled = true;
    var r = SYS.explore(me, z), found = document.querySelector('.zone-card .found'), msg;
    if (r.kind === 'ambush') { toast('Something was waiting on the path.'); return hunt(z); }
    msg = r.kind === 'cache' ? 'You find ' + r.n + ' ' + r.mat + '.' : r.kind === 'spirit' ? 'You meet ' + r.spirit.name + '. It binds to you for almost nothing.' :
      r.kind === 'deviant' ? 'The ground hums wrongly. Your soul turns backwards: you are a deviant now.' : 'A quiet path. You learn the land a little.';
    await save({ xp: me.xp, kit: me.kit, last_venture: new Date().toISOString() });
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
        var k = D.region.king, sks = SYS.skills(me).filter(function (s) { return !s.sovereign; }), pickS = sks[0] && sks[0].id;
        var wait = Math.max(0, TRAIN_COOL - (Date.now() - lastTrain));
        var tb = h('button', { class: 'btn', disabled: !sks.length || wait > 0, onclick: function () { drill(pickS); } }, 'Train');
        if (wait > 0) setTimeout(function () { tb.disabled = false; }, wait);
        side.append(h('h2', null, z.name), chip(D.terrain.city.name, 'terr'),
          h('div', { class: 'king' }, h('span', { class: 'kg' }, '🐉'), h('div', null, h('b', null, k.name), h('span', null, k.title))),
          CFG.judge ? talk() : null,
          owner ? null : h('div', { class: 'train' }, h('h3', null, 'Training ground'), h('p', { class: 'note' }, 'Drill a skill to raise its level. ' + me.kit.trained + ' sessions so far.'),
            sks.length ? sel(sks.map(function (s) { return { v: s.id, t: s.name + ' · LV ' + s.lv }; }), pickS, function (v) { pickS = v; }) : null, tb),
          owner ? null : h('button', { class: 'btn ghost', onclick: function () { sub.sheet = 'wardrobe'; show('sheet'); } }, 'Wardrobe'));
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
    if (roomOff) roomOff();
    tab = t;
    var nav = h('nav', { class: 'ely-tabs' }, [['sheet', 'Character'], ['magic', 'Magic'], ['style', 'Style'], ['map', 'Map'], ['room', 'Common room'], ['arena', 'Arena'], ['guild', 'Guild'], ['roster', 'Roster'], ['codex', 'Codex']].filter(function (x) { return !isOwner(me.alias) || (x[0] !== 'magic' && x[0] !== 'style'); }).map(function (x) {
      return h('button', { class: tab === x[0] ? 'on' : '', onclick: function () { show(x[0]); } }, x[1]);
    }));
    if (t === 'sheet') await refreshTitles();
    var body = t === 'sheet' ? sheet() : t === 'magic' ? magic() : t === 'style' ? styleView() : t === 'map' ? mapView(arg) : t === 'room' ? commonRoom() : t === 'codex' ? codex() : t === 'guild' ? await guild(arg) : t === 'roster' ? await roster() : await arena();
    mount(h('div', null, nav, body));
  }
  var titlesAt = 0;
  async function refreshTitles() { // titles are measured against everyone, so refresh now and then
    if (!me || isOwner(me.alias) || Date.now() - titlesAt < 60000) return;
    titlesAt = Date.now();
    try {
      var roster = (await realm.characters()).map(function (c) { return guard(c); });
      var k = SYS.kit(me), t = SYS.titles(me, roster), ids = function (a) { return a.map(function (x) { return x.id; }).sort().join('|'); };
      if (ids(t) !== ids(k.titles)) { t.forEach(function (x) { if (k.everTitles.indexOf(x.id) < 0) k.everTitles.push(x.id); }); k.titles = t; await saveKit(); }
    } catch (e) {}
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
    atGate(!me);
    if (!me) return mount(gate('arrive'));
    if (me.pending) return mount(pendingCreate());
    show(tab);
  }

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

  (async function () {
    try { world = await realm.world(); } catch (e) {}
    setRealm();
    try { me = await realm.session(); } catch (e) { me = null; }
    render();
  })();
})();
