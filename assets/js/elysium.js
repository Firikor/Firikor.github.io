/* Elysium — a small web RPG. Online via Supabase when configured, otherwise an offline realm in this browser. */
(function () {
  'use strict';
  var CFG = window.ELY || {};
  var OWNER = 'i de bez';
  var isOwner = function (alias) { return String(alias || '').toLowerCase() === OWNER; };
  var ALIAS_RE = /^[A-Za-z0-9][A-Za-z0-9 _.\-]{1,23}$/;
  var MIN_BITS = 256; // ≥128-bit security even against Grover's search

  /* ───────────── game data ───────────── */
  var AFF = {
    Ember:  { c: '#ff6a3d', g: '✹', s: { hp: 96, mp: 40, str: 18, int: 12, agi: 12 }, k: [['Cinder Lash', 18, 4], ['Pyre Bloom', 32, 9]] },
    Tide:   { c: '#3da5ff', g: '≋', s: { hp: 112, mp: 44, str: 12, int: 15, agi: 11 }, k: [['Riptide', 16, 3], ['Undertow Veil', 30, 8]] },
    Gale:   { c: '#9be7ff', g: '≈', s: { hp: 90, mp: 42, str: 12, int: 13, agi: 20 }, k: [['Razor Wind', 17, 3], ['Skybreak', 31, 9]] },
    Stone:  { c: '#c2a46b', g: '◆', s: { hp: 130, mp: 32, str: 17, int: 9, agi: 8 }, k: [['Shardfall', 20, 5], ['Bastion Slam', 34, 10]] },
    Bloom:  { c: '#6ee07a', g: '❀', s: { hp: 108, mp: 48, str: 11, int: 16, agi: 12 }, k: [['Thornwhip', 15, 3], ['Verdant Surge', 29, 8]] },
    Volt:   { c: '#ffe14d', g: 'ϟ', s: { hp: 94, mp: 40, str: 14, int: 15, agi: 16 }, k: [['Arc Spark', 19, 4], ['Thunderclap', 35, 11]] },
    Aether: { c: '#c6a8ff', g: '✦', s: { hp: 98, mp: 54, str: 10, int: 19, agi: 13 }, k: [['Starmote', 16, 3], ['Prism Lance', 33, 10]] },
    Umbra:  { c: '#8a5cff', g: '☾', s: { hp: 100, mp: 44, str: 15, int: 16, agi: 14 }, k: [['Shade Bite', 18, 4], ['Eclipse Rend', 36, 11]] }
  };
  var PRE = ['Echoing', 'Gilded', 'Hollow', 'Woven', 'Silent', 'Feral', 'Astral', 'Mirrored', 'Ashen', 'Gleaming', 'Wandering', 'Fractured'];
  var NOUN = ['Comet', 'Requiem', 'Lantern', 'Oath', 'Tempest', 'Sigil', 'Choir', 'Labyrinth', 'Ember', 'Mirror', 'Crown', 'Tide'];
  var PLACES = ['Whispering Wood', 'Glass Dunes', 'Sunken Archive', 'Ember Steppe', 'Moonwell', 'Clockwork Ruins', 'Cloud Sea', 'Hollow Spire'];
  var OWNER_STATS = { hp: 99999, mp: 99999, str: 9999, int: 9999, agi: 9999 };
  var OWNER_SKILLS = [
    { name: 'Manifest into Reality', power: 99999, cost: 0, kind: 'manifest', sovereign: true },
    { name: 'Black Hole Punch', power: 250000, cost: 0, kind: 'blackhole', sovereign: true },
    { name: 'Deletion Protocol', power: 999999999, cost: 0, kind: 'delete', sovereign: true },
    { name: 'Power Steal', power: 50000, cost: 0, kind: 'steal', sovereign: true }
  ];

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function newCharacter(alias, affinity) {
    var a = AFF[affinity] || AFF.Aether, h = hash(alias.toLowerCase()), j = function (n, r) { return n + ((h >>> r) % 7) - 3; };
    var skills = a.k.map(function (k) { return { name: k[0], power: k[1], cost: k[2], kind: 'basic' }; });
    skills.push({ name: PRE[h % PRE.length] + ' ' + NOUN[(h >>> 8) % NOUN.length], power: 40 + (h >>> 16) % 20, cost: 12, kind: 'unique' });
    return { alias: alias, affinity: affinity, xp: 0, gold: 20, wins: 0, losses: 0, skills: skills,
      stats: { hp: j(a.s.hp, 2), mp: j(a.s.mp, 5), str: j(a.s.str, 9), int: j(a.s.int, 13), agi: j(a.s.agi, 17) } };
  }
  function guard(c) { // mirrors the server trigger
    if (isOwner(c.alias)) { c.level = 999; c.stats = Object.assign({}, OWNER_STATS); c.skills = OWNER_SKILLS.slice(); return c; }
    c.level = Math.max(1, Math.min(998, Math.floor(Math.sqrt(Math.max(0, c.xp) / 40)) + 1));
    c.skills = (c.skills || []).filter(function (s) { return !s.sovereign && s.power <= 80; });
    var cap = { hp: 400, mp: 200, str: 60, int: 60, agi: 60 };
    for (var k in cap) c.stats[k] = Math.min(cap[k], c.stats[k] || 0);
    return c;
  }
  function derived(c) {
    if (isOwner(c.alias)) return Object.assign({}, OWNER_STATS);
    var L = c.level - 1, s = c.stats || {};
    return { hp: s.hp + 14 * L, mp: s.mp + 5 * L, str: s.str + 2 * L, int: s.int + 2 * L, agi: s.agi + Math.floor(1.5 * L) };
  }
  var xpFor = function (L) { return 40 * (L - 1) * (L - 1); };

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
    this.signUp = async function (alias, pw, affinity) {
      if (!(await self.aliasFree(alias))) throw new Error('That alias is taken.');
      var r = await sb.auth.signUp({ email: emailFor(alias), password: pw }); err(r.error);
      if (!r.data.session) throw new Error('Realm setup: turn off "Confirm email" in Supabase Auth settings.');
      return self.create(r.data.user.id, alias, affinity);
    };
    this.create = async function (id, alias, affinity) {
      var c = newCharacter(alias, affinity); c.id = id;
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
  }

  function OfflineRealm() {
    this.mode = 'offline';
    var K = 'ely.v1.';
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
    this.signUp = async function (alias, pw, affinity) {
      var cs = chars();
      if (cs.some(function (c) { return c.alias.toLowerCase() === alias.toLowerCase(); })) throw new Error('That alias is taken.');
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var creds = load('creds', {}); creds[alias.toLowerCase()] = { salt: Array.from(salt), hash: await kdf(pw, salt) }; store('creds', creds);
      var c = guard(Object.assign(newCharacter(alias, affinity), { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), created_at: new Date().toISOString() }));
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
  function fmt(n) { return n >= 1e6 ? '∞' : n.toLocaleString('en-GB'); }
  function sigil(c, size) {
    var a = AFF[c.affinity] || AFF.Aether, hh = hash(c.alias.toLowerCase()), owner = isOwner(c.alias);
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
  var me = null, tab = 'sheet';
  function setWho() {
    who.innerHTML = '';
    if (me && !me.pending) who.append(sigil(me, 26), h('span', null, me.alias), h('button', { class: 'linkish', onclick: async function () { await realm.signOut(); me = null; render(); } }, 'leave'));
  }
  realmEl.textContent = realm.mode === 'online' ? 'realm · online' : 'realm · offline (this browser only)';
  realmEl.className = 'realm ' + realm.mode;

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
    var chosen = 'Aether';
    var picks = h('div', { class: 'affs' }, Object.keys(AFF).map(function (k) {
      var b = h('button', { type: 'button', class: 'aff' + (k === chosen ? ' on' : ''), style: { '--c': AFF[k].c }, onclick: function () {
        chosen = k; picks.querySelectorAll('.aff').forEach(function (x) { x.classList.toggle('on', x === b); });
      } }, h('span', { class: 'g' }, AFF[k].g), k);
      return b;
    }));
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
        try { me = await realm.signUp(a, pw.value, chosen); if (window.FX) FX.burst(innerWidth / 2, innerHeight / 2, { n: 260, power: 900 }); render(); } catch (x) { msg.textContent = x.message; }
      } },
        h('label', null, 'Alias', alias),
        h('div', { class: 'lbl' }, 'Affinity'), picks,
        h('label', null, h('span', null, 'Password ', h('span', { class: 'pw-tools' }, gen, show, copy)), pw),
        meter, mlabel,
        h('button', { class: 'gold', type: 'submit' }, 'Arrive'), msg));
  }

  function pendingCreate() { // online: signed in but character row missing
    var chosen = 'Aether', msg = h('p', { class: 'msg' });
    var picks = h('div', { class: 'affs' }, Object.keys(AFF).map(function (k) {
      var b = h('button', { type: 'button', class: 'aff' + (k === chosen ? ' on' : ''), style: { '--c': AFF[k].c }, onclick: function () { chosen = k; picks.querySelectorAll('.aff').forEach(function (x) { x.classList.toggle('on', x === b); }); } }, h('span', { class: 'g' }, AFF[k].g), k);
      return b;
    }));
    return h('section', { class: 'panel gate' }, h('h2', null, me.alias), picks,
      h('button', { class: 'gold', onclick: async function () { try { me = await realm.create(me.id, me.alias, chosen); render(); } catch (x) { msg.textContent = x.message; } } }, 'Arrive'), msg);
  }

  /* ───────────── sheet ───────────── */
  function sheet() {
    var d = derived(me), owner = isOwner(me.alias), next = xpFor(me.level + 1), cur = xpFor(me.level);
    var pct = owner ? 100 : Math.min(100, (me.xp - cur) / Math.max(1, next - cur) * 100);
    var log = h('p', { class: 'vlog', role: 'status' });
    var cool = 20000, left = me.last_venture ? cool - (Date.now() - new Date(me.last_venture)) : 0;
    var vb = h('button', { class: 'gold', onclick: venture }, 'Venture');
    if (left > 0) { vb.disabled = true; setTimeout(function () { vb.disabled = false; }, left); }
    async function venture(e) {
      vb.disabled = true;
      var place = PLACES[Math.floor(Math.random() * PLACES.length)];
      var gx = Math.round((20 + Math.random() * 40) * (1 + me.level * 0.08)), gg = Math.round(5 + Math.random() * 20);
      var before = me.level;
      try {
        me = await realm.save(me, { xp: me.xp + gx, gold: me.gold + gg, last_venture: new Date().toISOString() });
        if (window.FX) FX.burst(e.clientX, e.clientY, { n: 120, power: 520 });
        render();
        var l2 = app.querySelector('.vlog'); if (l2) l2.textContent = place + ' · +' + gx + ' xp · +' + gg + ' gold' + (me.level > before ? ' · LEVEL ' + me.level + '!' : '');
        if (me.level > before && window.FX) FX.burst(innerWidth / 2, innerHeight / 3, { n: 360, power: 1100 });
      } catch (x) { log.textContent = x.message; vb.disabled = false; }
    }
    return h('section', { class: 'panel sheet' + (owner ? ' sovereign' : '') },
      h('div', { class: 'sheet-top' }, sigil(me, 96),
        h('div', null, h('h2', null, me.alias), h('p', { class: 'sub' }, owner ? 'Sovereign · ' + me.affinity : me.affinity),
          h('div', { class: 'lvl' }, h('b', null, 'LV ' + me.level), h('div', { class: 'xpbar' }, h('i', { style: { width: pct + '%' } })), h('span', null, owner ? '∞' : fmt(me.xp) + ' / ' + fmt(next) + ' xp')))),
      h('div', { class: 'stats' }, ['hp', 'mp', 'str', 'int', 'agi'].map(function (k) { return h('div', { class: 'stat' }, h('span', null, k.toUpperCase()), h('b', null, fmt(d[k]))); }),
        h('div', { class: 'stat' }, h('span', null, 'GOLD'), h('b', null, fmt(me.gold))),
        h('div', { class: 'stat' }, h('span', null, 'W / L'), h('b', null, me.wins + ' / ' + me.losses))),
      h('h3', null, 'Skills'),
      h('ul', { class: 'skills' }, me.skills.map(function (s) {
        return h('li', { class: 'sk ' + s.kind }, h('b', null, s.name), h('span', null, 'power ' + fmt(s.power)), h('span', null, s.cost ? s.cost + ' mp' : '—'));
      })),
      owner ? null : h('div', { class: 'venture' }, vb, log));
  }

  /* ───────────── roster spreadsheet ───────────── */
  var sortKey = 'level', sortDir = -1;
  async function roster() {
    var box = h('section', { class: 'panel sheetgrid' }, h('p', { class: 'msg' }, 'loading…'));
    var list = await realm.characters();
    var cols = [['alias', 'Alias'], ['level', 'Level'], ['affinity', 'Affinity'], ['xp', 'XP'], ['hp', 'HP'], ['mp', 'MP'], ['str', 'STR'], ['int', 'INT'], ['agi', 'AGI'], ['wins', 'Wins'], ['losses', 'Losses'], ['skills', 'Skills'], ['created_at', 'Joined']];
    var rows = list.map(function (c) {
      var d = derived(c);
      return { alias: c.alias, level: c.level, affinity: c.affinity, xp: isOwner(c.alias) ? Infinity : c.xp, hp: d.hp, mp: d.mp, str: d.str, int: d.int, agi: d.agi, wins: c.wins, losses: c.losses,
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
        return h('li', { class: isOwner(c.alias) ? 'sov' : '' }, sigil(c, 40), h('b', null, c.alias), h('span', null, 'LV ' + c.level + ' · ' + c.affinity),
          h('button', { class: 'gold', onclick: function () { duel(c); } }, 'Duel'));
      }) : h('li', { class: 'empty' }, '—')));
  }
  function fighter(c) {
    var d = derived(c), bar = h('i'), mpb = h('i'), card = h('div', { class: 'fighter' + (isOwner(c.alias) ? ' sov' : '') }, sigil(c, 72), h('b', null, c.alias), h('span', null, 'LV ' + c.level),
      h('div', { class: 'hpbar' }, bar), h('div', { class: 'mpbar' }, mpb));
    return { c: c, d: d, hp: d.hp, mp: d.mp, card: card, bar: bar, mpb: mpb };
  }
  function duel(foe) {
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
      var usable = atk.c.skills.filter(function (s) { return s.cost <= atk.mp; });
      var s = usable.length ? usable[Math.floor(Math.random() * usable.length)] : { name: 'Strike', power: 8, cost: 0, kind: 'basic' };
      atk.mp -= s.cost;
      var stat = Math.max(atk.d.str, atk.d.int);
      var dmg = Math.round(s.power * (1 + stat / 50) * (0.85 + Math.random() * 0.3) - def.d.agi / 4);
      var crit = Math.random() < atk.d.agi / 400; if (crit) dmg = Math.round(dmg * 1.6);
      dmg = Math.max(1, dmg);
      if (s.sovereign) { special(s.kind, atk, def); dmg = Math.max(dmg, def.hp); }
      else if (window.FX) { var p = center(def.card); FX.burst(p[0], p[1], { n: 50, power: 300, hue: 40 }); }
      def.hp -= dmg; atk.card.classList.add('hit'); setTimeout(function () { atk.card.classList.remove('hit'); }, 300);
      say(atk.c.alias + ' · ' + s.name + ' · ' + fmt(dmg) + (crit ? ' crit' : ''), s.sovereign ? 'sov' : '');
      upd(A); upd(B);
    }
    async function end(win) {
      over = true;
      var gain = win ? 30 + foe.level * 5 : 8;
      try { me = await realm.save(me, { xp: me.xp + (isOwner(me.alias) ? 0 : gain), wins: me.wins + (win ? 1 : 0), losses: me.losses + (win ? 0 : 1) }); } catch (x) {}
      say(win ? 'Victory · +' + gain + ' xp' : 'Defeat · +' + gain + ' xp', win ? 'win' : 'lose');
      wrap.append(h('div', { class: 'after' }, h('button', { class: 'gold', onclick: function () { duel(foe); } }, 'Again'), h('button', { class: 'linkish', onclick: function () { show('arena'); } }, '← arena')));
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
      setTimeout(step, 750);
    })();
  }

  /* ───────────── shell ───────────── */
  async function show(t, arg) {
    tab = t;
    var nav = h('nav', { class: 'ely-tabs' }, [['sheet', 'Character'], ['guild', 'Guild'], ['roster', 'Roster'], ['arena', 'Arena']].map(function (x) {
      return h('button', { class: tab === x[0] ? 'on' : '', onclick: function () { show(x[0]); } }, x[1]);
    }));
    var body = t === 'sheet' ? sheet() : t === 'guild' ? await guild(arg) : t === 'roster' ? await roster() : await arena();
    mount(h('div', null, nav, body));
  }
  async function render() {
    setWho();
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
    try { me = await realm.session(); } catch (e) { me = null; }
    render();
  })();
})();
