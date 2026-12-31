/* Elysium's shell around the 3D world: the HUD, the status sheet, the guild, the map, conversations,
   the lifting stones, practice, touch controls and the novice's path. Loaded after elysium.js, which hands it its helpers. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X) return;
  var h = X.h, chip = X.chip, bar = X.bar, fmt = X.fmt, toast = X.toast, portrait = X.portrait;
  var D = window.ELY_DATA, SYS = window.ELY_SYS, PHYS = window.ELY_PHYS, CFG = window.ELY || {};
  var W = null, GEO = null, mod = null, hud = null, panel = null, room = null, worldEl = document.getElementById('world');
  var phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  var me = function () { return X.me(); };
  var isOwner = function () { return SYS.isOwner(me()); };

  async function load() {
    if (mod) return mod;
    mod = await import((CFG.home || '/') + 'assets/js/world.min.js?v=' + (CFG.v || 1)); // built from world/*.js by tools/build.sh
    GEO = window.ELY_GEO;
    window.ELY_PORTRAIT3D = function (c, size) {
      var god = SYS.isOwner(c), look = (c.kit && c.kit.look) || (god ? { skin: '#fff6d6', hair: 'none', outfit: 'monk', outCol: '#2a2140', trim: '#ffd98a', eyes: 'glow', eyeCol: '#ffd98a', acc: 'circlet' } : window.ELY_LOOK.auto(c.alias || '?', c.species));
      var url = mod.portrait(look, c.species || 'Human', god); if (!url) return null;
      var im = new Image(); im.alt = ''; im.src = url; im.width = size; return im;
    };
    return mod;
  }
  window.ELY_WORLD = load; // the mirror draws you with the same bodies
  function fmtJ(j) { return PHYS ? PHYS.fmtJ(j) : Math.round(j) + ' J'; }

  /* ───────────── calls to the realm, from inside the world ───────────── */
  /* a title you did not have a moment ago: said once, one at a time, when nothing else is speaking */
  var told = {}, cards = [], carding = false;
  function earned(had) { (SYS.kit(me()).titles || []).forEach(function (t) { if (had.indexOf(t.id) < 0 && !told[t.id]) { told[t.id] = 1; cards.push(t); } }); if (cards.length && !carding) { carding = true; nextCard(); } }
  /* a kind of magic that was closed a moment ago */
  var wasOpen = null; setInterval(function () { if (W && !W.encounter && me() && !document.querySelector('.sysw, .sg, .fk')) opens(); }, 3000); function opens() { if (!D.later || isOwner()) return; var m = me(), now = Object.keys(D.later).reduce(function (L, s) { var o = PHYS.opened(m, s); return o.ok ? L.concat([s]) : o.training ? L.concat([s + '*']) : L; }, []), was = wasOpen && wasOpen.id === m.id ? wasOpen.L : null; wasOpen = { id: m.id, L: now }; if (was) now.forEach(function (s) { if (was.indexOf(s) < 0) { if (window.ELY_SOUND) window.ELY_SOUND.play('system'); if (/\*$/.test(s)) return banner('You can feel where it ends', 'You may begin to practise Manipulation, on yourself: press F, “I turn the mana round in my body”.', 'win'); banner(s + ' is open to you', window.ELY_FIELD.plain(me(), s).charAt(0).toUpperCase() + window.ELY_FIELD.plain(me(), s).slice(1) + '. Ask your soul for it in your own words.', 'win'); } }); }
  /* v31: one soul in a hundred runs backwards. Said once, plainly, because everything about casting is different for them */
  setInterval(function () { var m = me(), d = m && PHYS.turned(m); if (!d || !W || W.encounter || document.querySelector('.sysw, .sg, .fk, .subs.on, #curtain:not(.up)') || H.dialog && !H.dialog.hidden) return; var key = 'ely.turned.' + m.id; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (x) { return; }
    if (window.ELY_SOUND) window.ELY_SOUND.play('system'); W.pause(true); var T = PHYS.TAKEN[d], win = h('section', { class: 'sysw', role: 'dialog', 'aria-label': 'Deviant' }, h('small', null, 'Your soul · one in a hundred'), h('h2', null, 'Deviant'), h('dl', null, [['Everyone else', 'turns mana into ' + T[0]], ['You', 'take ' + T[0] + ' out of things, and it becomes mana'], ['Never', 'the other way round. You cannot add heat or make light'], ['Force', 'has no other way round. You push, throw and leap like everyone else'], ['The blue bar', 'starts empty. Taking fills it, and it slowly leaks away. A full soul cannot take any more'], ['Say', '“' + T[1] + '”']].map(function (r) { return h('div', null, h('dt', null, r[0]), h('dd', null, r[1])); })), h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { win.remove(); W.pause(false); } }, 'I see'))); document.body.append(win); setTimeout(function () { win.classList.add('in'); }, 30); }, 2500);
  /* v31: meditation. You sit, with the sense of mana held open, and the hours are counted */
  var sitting = null;
  async function sit() {
    if (sitting) return rise(); if (!W || W.encounter) return toast('Not while something is trying to kill you.'); closePanel(); var r = await call('meditate', { op: 'sit' }); if (!r) return; W.sit(true); var p = W.player.pos, need = D.later.Manipulation.train;
    sitting = { x: p.x, z: p.z, t0: Date.now(), m: r.m, s: r.sense, el: h('div', { class: 'h-sit' }) }; hud.append(sitting.el); if (window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 2 }); var beat = Date.now(), my = sitting;
    my.tm = setInterval(async function () {
      if (sitting !== my) return; var q = W.player.pos; if (Math.hypot(q.x - my.x, q.z - my.z) > 0.7 || W.encounter || W.player.dead) return rise(); var run = (Date.now() - beat) / 60e3;
      my.el.innerHTML = '<b>Meditating</b> ' + PHYS.hm(my.m + run) + ' of ' + PHYS.hm(need.sit) + ' · Sense mana ' + my.s + ' of ' + need.sense + '<small>' + (phone ? 'Move to get up' : 'Walk to get up. You can leave the game open and do something else') + '</small>';
      if (Date.now() - beat > 60e3) { beat = Date.now(); var b = await call('meditate', { op: 'sit' }, true); if (b) { my.m = b.m; my.s = b.sense; } }
    }, 1000);
  }
  async function rise() { var s = sitting; if (!s) return; sitting = null; clearInterval(s.tm); s.el.remove(); W.sit(false); var r = await call('meditate', { op: 'rise' }, true); if (r) toast('You get up. ' + PHYS.hm(r.m) + ' in all.'); }
  function nextCard() { if (!cards.length) { carding = false; return; } if (document.querySelector('.sysw, .sg, .fk, .subs.on, .heartbar, #curtain:not(.up)') || (H.dialog && !H.dialog.hidden) || (panel && !panel.hidden) || (W && W.encounter)) return setTimeout(nextCard, 900); titleCard(cards.shift()); setTimeout(nextCard, 5600); }
  async function call(action, args, quiet) {
    try { var r = await X.realm().act(me(), action, args || {}), had = (SYS.kit(me()).titles || []).map(function (t) { return t.id; }); X.setMe(r.me); earned(had); if (r.res && r.res.woke && action !== 'saga') wokeUp(r.res.woke); if (W) W.setMe(X.me()); if (r.res && r.res.page) addPage(r.res.page); if (r.res && r.res.land) { if (W && W.realm) { W.realm.apply(r.res.land); W.landChanged(); } delete r.res.land; } if (r.res && r.res.sheet) { if (W && W.realm) { W.realm.applySheet(r.res.sheet.key.slice(6), r.res.sheet.value); W.landChanged(); } delete r.res.sheet; } return r.res || {}; }
    catch (e) { if (!quiet) toast(e.message, 'bad'); return null; }
  }

  /* ───────────── starting the world ───────────── */
  /* the curtain: night, and a slow light. It is there from the first moment of the page and only ever fades, so nothing appears or vanishes at once. */
  var curtain = document.getElementById('curtain'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function curtainDown(line) { if (!curtain) return; curtain.querySelector('p').textContent = line || ''; curtain.classList.remove('up'); await wait(calm ? 200 : 750); }
  async function curtainUp() { if (!curtain) return; for (var i = 0; i < 4; i++) await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 0); }); }); await wait(120); curtain.classList.add('up'); }
  async function flyover() {
    await load();
    if (W) return;
    worldEl.hidden = false;
    var guest = window.ELY_ACT.create('guest', 'Guest', { species: 'Human', origin: 'The Main Continent', school: 'Kinetic' });
    W = mod.createWorld({ container: worldEl, me: guest, mode: 'flyover', quality: phone ? 'low' : 'high', hooks: {} });
    W.player.model.visible = false;
    document.documentElement.classList.add('in-world', 'flying'); curtainUp();
  }
  /* v32: servers. The same valley, walked by different people. You go to the last one you were on, or to the first with room; a word of your own opens a private one */
  var SERVERS = [['lantern', 'Lantern'], ['heron', 'Heron'], ['cinder', 'Cinder'], ['moth', 'Moth'], ['tide', 'Tide'], ['anvil', 'Anvil']], ROOM = 150, lobby = null, lobbyL = [], srv = null;
  function srvName(id) { var q = SERVERS.filter(function (x) { return x[0] === id; })[0]; return q ? q[1] : /^p-/.test(id || '') ? '“' + id.slice(2).replace(/-/g, ' ') + '”' : 'Lantern'; }
  function headcount(id) { return lobbyL.filter(function (p) { return p.s === id && p.id !== me().id; }).length; }
  function roomCb() { return { onSync: function (l) { present = l; if (W && W.present) W.present(l.map(function (p) { return p.id; })); if (panel && panel.dataset.v === 'guild') guildHub(panel.dataset.t || 'room'); }, onPos: function (p) { if (W) W.setRemote(p); }, onPvp: function (m) { if (W) W.pvp(m); }, onSay: onSay }; }
  /* what has to reach people wherever they are: parties, and speaking to everyone */
  function heardAll(ev, m) { if (ev === 'party') { if (window.ELY_PARTYUI) window.ELY_PARTYUI.heard(m); } else if (ev === 'say' && m && m.text && (!m.s || m.s === srv)) onSay(Object.assign({ far: 1 }, m)); }
  function shoutAll(t) { t = String(t).slice(0, 200); if (lobby && lobby.send) lobby.send('say', { text: t, s: srv }); onSay({ id: me().id, alias: me().alias, text: t }); }
  var whereAt = null; function whereabouts() { if (!lobby || !srv || !W) return; var l = landHere(), n = l ? l.name : 'the valley'; if (n === whereAt) return; whereAt = n; lobby.at(srv, n); }
  setInterval(whereabouts, 9000);
  function join(id) { if (room) room.leave(); if (W && W.present) { (present || []).forEach(function (p) { if (p.id !== me().id) W.dropRemote(p.id); }); } present = []; srv = id; try { localStorage.setItem('ely.server', id); } catch (e) {} room = X.realm().worldRoom(me(), roomCb(), id); whereAt = null; if (lobby) lobby.at(id, (whereAt = (landHere() || { name: 'the valley' }).name)); if (panel && panel.dataset.v === 'servers' && !panel.hidden) openServers(); }
  function enterServer() {
    var last = null, asked = (location.search.match(/[?&]server=([a-z0-9-]{1,30})/i) || [])[1]; try { last = localStorage.getItem('ely.server'); } catch (e) {} if (asked) last = SERVERS.some(function (x) { return x[0] === asked; }) ? asked : 'p-' + asked.toLowerCase().replace(/^p-/, '');
    var settled = false, settle = function () { if (settled) return; settled = true; var want = last || 'lantern'; if (!/^p-/.test(want) && headcount(want) >= ROOM) want = (SERVERS.filter(function (x) { return headcount(x[0]) < ROOM; })[0] || SERVERS[0])[0]; if (want !== srv) join(want); };
    if (X.realm().lobby) lobby = X.realm().lobby(me(), function (L) { lobbyL = L; if (!settled) setTimeout(settle, 250); else if (panel && panel.dataset.v === 'servers' && !panel.hidden && !panel.contains(document.activeElement)) openServers(); }, heardAll); setTimeout(settle, lobby ? 2500 : 0);
  }
  function openServers() {
    var word = h('input', { maxlength: 24, placeholder: 'a word you have agreed on', 'aria-label': 'The word for a private server', onkeydown: function (e) { e.stopPropagation(); } }), slug = function (t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
    var row = function (id, name) { var n = headcount(id), on = srv === id, dots = h('span', { class: 'srv-dots', 'aria-hidden': 'true' }); for (var i = 0; i < 10; i++) dots.append(h('i', { class: i < Math.ceil(n / ROOM * 10) || i === 0 && on ? 'on' : '' })); return h('li', { class: on ? 'on' : '' }, PIC('lamp', 26), h('b', null, name), dots, h('small', null, n + (on ? 1 : 0) ? (n + (on ? 1 : 0)) + (n + (on ? 1 : 0) === 1 ? ' person' : ' people') + (on ? ', with you' : '') : 'nobody yet'), on ? h('span', { class: 'chip ok' }, 'you are here') : h('button', { class: 'btn', disabled: n >= ROOM, onclick: function () { if (W && W.encounter && W.encounter.foe.kind === 'remote') return toast('Not in the middle of a fight with somebody.', 'bad'); join(id); toast('You are on ' + srvName(id) + '.'); } }, n >= ROOM ? 'full' : 'Join')); };
    openPanel('servers', 'Servers', null, null, h('div', { class: 'stack' }, h('section', { class: 'card' }, h('p', { class: 'note' }, 'The same island, with different people on it. Your character, and what everybody has built or broken, are the same on all of them.'), h('ul', { class: 'srv' }, SERVERS.map(function (x) { return row(x[0], x[1]); }).concat(/^p-/.test(srv || '') ? [row(srv, srvName(srv))] : []))),
      h('section', { class: 'card' }, h('h3', null, 'A place of your own'), h('p', { class: 'note' }, 'Agree on a word with your friends. Whoever types the same one ends up in the same place, and nobody else can see it.'), h('form', { class: 'row', onsubmit: function (e) { e.preventDefault(); var t = slug(word.value); if (t.length < 3) return toast('Three letters at least.', 'bad'); join('p-' + t); toast('You are on ' + srvName(srv) + '.'); } }, word, h('button', { class: 'btn' }, 'Go there')))));
  }
  /* v33: far from home, you wake where you lay down. In the valley you still wake at the well */
  function atKey() { return 'ely.at.' + (me() ? me().id : ''); }
  function backWhere() { try { var a = JSON.parse(localStorage.getItem(atKey()) || 'null'); if (a && isFinite(a.x) && isFinite(a.z) && !GEO.isHome(a.x, a.z) && Math.max(Math.abs(a.x), Math.abs(a.z)) < GEO.LIMIT && GEO.height(a.x, a.z) > -0.5) W.place(a.x, a.z, a.yaw || 0); } catch (e) { /* the well, then */ } }
  setInterval(function () { if (!W || !me() || !W.state || W.player.dead || !document.documentElement.classList.contains('in-world')) return; var s = W.state; if (!isFinite(s.x)) return; try { localStorage.setItem(atKey(), JSON.stringify({ x: Math.round(s.x), z: Math.round(s.z), yaw: +(W.player.yaw || 0).toFixed(2) })); } catch (e) { /* full */ } }, 6000);
  async function start() {
    var first = window.ELY_SAGA && window.ELY_SAGA.should(), again = !!W; document.documentElement.classList.add('entering'); await Promise.all([load(), curtainDown(first ? 'Something has called your name.' : (SYS.kit(me()).tut >= 1 ? 'The world has kept your place, ' : 'Come in, ') + me().alias + '.')]);
    if (W) { W.dispose(); W = null; }
    worldEl.hidden = false;
    document.documentElement.classList.add('in-world'); document.documentElement.classList.remove('flying');
    var k = SYS.kit(me());
    W = mod.createWorld({ container: worldEl, me: me(), mode: 'play', quality: localStorage.getItem('ely.q') || (phone ? 'low' : 'high'), spawnAt: k.tut >= 1 ? 'well' : 'arrival', hooks: hooks });
    buildHud(); backWhere();
    if (X.realm().worldRoom) enterServer();
    if (window.ELY_SAGA && window.ELY_SAGA.should()) window.ELY_SAGA.begin(W); else if (window.ELY_STORYUI && window.ELY_STORYUI.pending()) window.ELY_STORYUI.resume(W); else tutorial.show();
    if (!first && W.arrive && !calm) W.arrive(3600);
    await curtainUp(); if (!first && window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 1 });
    setTimeout(function () { document.documentElement.classList.remove('entering'); }, first || calm ? 900 : 2700); // the numbers come last
    if (isOwner()) toast('The world kneels. C opens your sheet.'); else if (SYS.kit(me()).stormSeen == null) call('storm', {}, true); // storms before your time are not yours to stand in
  }
  var present = [];

  /* ───────────── HUD ───────────── */
  var H = {};
  function buildHud() {
    hud = document.getElementById('hud'); hud.innerHTML = ''; hud.hidden = false;
    var m = me(), owner = isOwner();
    H.hp = h('i'); H.mp = h('i'); H.sta = h('i'); H.hpn = h('span'); H.mpn = h('span'); H.air = h('u', { class: 'air a2' }, h('i'), h('i'), h('i'));
    H.lv = h('b', null, 'LV ' + fmt(m.level));
    var who = h('div', { class: 'h-who' }, portrait(m, 54, { round: true, frame: false }),
      h('div', { class: 'h-bars' }, h('div', { class: 'h-name' }, h('span', null, m.alias), H.pow = h('button', { class: 'h-pow', type: 'button', title: 'Your strength, and how to get stronger', onclick: function () { openStatus('grow'); } }), H.lv),
        h('div', { class: 'h-bar hp' }, H.hp, H.hpn), h('div', { class: 'h-bar mp' }, H.mp, H.mpn, H.air), h('div', { class: 'h-bar sta' }, H.sta), H.mine = h('div', { class: 'h-mine' })));
    H.compass = h('div', { class: 'h-compass' }); H.zone = h('div', { class: 'h-zone' });
    H.up = h('button', { class: 'h-up', type: 'button', hidden: true, title: 'See your stats and raise them (C)', onclick: function () { openStatus('grow'); } }); who.addEventListener('click', function (e) { if (!e.target.closest('button')) openStatus('grow'); }); who.querySelector('.h-bars').append(H.up);
    H.foc = h('button', { class: 'h-foc', type: 'button', hidden: true, onpointerdown: function (e) { e.preventDefault(); e.stopPropagation(); if (W) W.focus(); } }); H.thr = h('div', { class: 'h-thr', 'aria-hidden': 'true' });
    H.target = h('div', { class: 'h-target', hidden: true, onclick: function () { if (W) W.cycleAim(); } });
    H.prompt = h('div', { class: 'h-prompt', hidden: true });
    H.set = h('div', { class: 'h-set', hidden: true }); H.cast = h('div', { class: 'h-cast', hidden: true }, h('i'), h('span'));
    H.bar = h('div', { class: 'h-hotbar' });
    H.phys = h('div', { class: 'h-phys' });
    H.chat = h('ol', { class: 'h-chat' });
    H.say = h('form', { class: 'h-say', onsubmit: function (e) { e.preventDefault(); var t = H.sayIn.value.trim(); if (t && room) room.say(t.slice(0, 200)); H.sayIn.value = ''; H.sayIn.blur(); W && W.pause(false); } },
      H.sayIn = h('input', { maxlength: 200, placeholder: phone ? 'say something' : 'Enter to speak', 'aria-label': 'Say something', onfocus: function () { W && W.pause(true); }, onblur: function () { W && W.pause(false); } }));
    H.tut = h('div', { class: 'h-tut', hidden: true });
    /* on a phone the card says its piece, then folds to one line; tap it to open or fold it */
    var fold = 0, folds = function (ms) { clearTimeout(fold); H.tut.classList.remove('min'); fold = setTimeout(function () { H.tut.classList.add('min'); }, ms); };
    new MutationObserver(function () { if (H.tut.dataset.sig) folds(6000); }).observe(H.tut, { attributes: true, attributeFilter: ['data-sig'] });
    H.tut.addEventListener('click', function (e) { if (e.target.closest('button')) return; if (H.tut.classList.contains('min')) folds(9000); else { clearTimeout(fold); H.tut.classList.add('min'); } });
    H.floats = h('div', { class: 'h-floats' });
    H.banner = h('div', { class: 'h-banner', hidden: true });
    H.dialog = h('div', { class: 'h-dialog', hidden: true });
    H.spell = h('div', { class: 'h-spellbar', hidden: true });
    H.ctl = h('div', { class: 'h-ctl', hidden: true });
    H.hint = h('div', { class: 'h-hint' }, phone ? 'Drag anywhere to look around' : 'Click, and the mouse is your eyes · W A S D to walk');
    if (!hud._soft) { hud._soft = 1; hud.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b && !b.closest('.h-dialog, .h-spellbar, .h-ctl')) b.blur(); }); } // a button you clicked must not take the next press of Space
    var menu = h('div', { class: 'h-menu' },
      h('button', { class: 'h-btn spell', title: 'Cast a spell (F)', onclick: function () { spellBar(); } }, h('span', null, '✧'), h('small', null, 'Spell')),
      H.more = h('button', { class: 'h-btn more', type: 'button', 'aria-expanded': 'false', title: 'Everything else', onclick: function (e) { var on = menu.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(on)); } }, h('span', null, '⋯'), h('small', null, 'More')),
      H.stat = h('button', { class: 'h-btn stat', title: 'Status (C)', onclick: function () { openStatus('grow'); } }, h('span', null, '✦'), h('small', null, 'Status')),
      window.ELY_REALMUI ? h('button', { class: 'h-btn', title: 'The realm (J)', onclick: function () { window.ELY_REALMUI.panel(); } }, h('span', null, '⚑'), h('small', null, 'Realm')) : null,
      h('button', { class: 'h-btn map', title: 'Map (M)', onclick: function () { openMap(); } }, h('span', null, '◈'), h('small', null, 'Map')),
      phone ? h('button', { class: 'h-btn', title: 'See from behind yourself, or out of your own eyes', onclick: function () { W && W.swapView(); } }, h('span', null, ''), h('small', null, 'View')) : null,
      phone ? h('button', { class: 'h-btn', title: 'Put away what you hold, or take it up again', onclick: hands }, h('span', null, ''), h('small', null, 'Hands')) : null,
      h('button', { class: 'h-btn', title: 'Servers', onclick: openServers }, h('span', null, ''), h('small', null, 'Server')),
      h('button', { class: 'h-btn', title: 'Settings', onclick: function () { openStatus('settings'); } }, h('span', null, '⚙'), h('small', null, 'Settings')),
      h('button', { class: 'h-btn', title: 'Help', onclick: function () { openHelp(); } }, h('span', null, '?'), h('small', null, 'Help')));
    hud.append(who, h('div', { class: 'h-top' }, H.compass, H.zone, H.target, H.foc), H.thr, menu, H.tut, H.prompt, H.set, H.cast, H.bar, H.phys, h('div', { class: 'h-talk' }, H.chat, H.say), H.floats, H.banner, H.dialog, H.spell, H.ctl, H.hint);
    setTimeout(function () { if (H.hint) H.hint.classList.add('gone'); }, 9000);
    if (phone) buildTouch();
    drawHotbar(W && W.hotbar ? W.hotbar : SYS.skills(m).slice(0, 6));
  }
  /* v32: a picture for everything that has one */
  var MECHPIC = { volt: 'current', ray: 'light', push: 'push', soul: 'soul', mend: 'life', brew: 'chem', work: 'rock', fire: 'heat', heat: 'heat', cool: 'cold', launch: 'rock', press: 'push', haste: 'jump', current: 'current', light: 'light', react: 'chem', toxin: 'chem', annihilate: 'matter', heal: 'life', regen: 'life', disrupt: 'soul', drain: 'soul', ward: 'guard', mana: 'soul', purge: 'chem', still: 'hands', quiet: 'light', pact: 'skull', l_force: 'push', l_warm: 'heat', l_chill: 'cold', l_volt: 'current', l_glow: 'light', l_dark: 'light', l_sour: 'chem', l_venom: 'chem', l_mana: 'soul', l_draw: 'sense', l_void: 'matter' };
  function picOf(s) { if (!s) return 'spell'; if (s.recipe) return s.recipe.made === 'ice' ? 'cold' : MECHPIC[s.recipe.mech] || 'spell'; var n = ((s.form || '') + ' ' + (s.tech || '') + ' ' + (s.id || '') + ' ' + (s.name || '')).toLowerCase(); return /spear|lance/.test(n) ? 'spear' : /\bbow\b/.test(n) ? 'bow' : /axe/.test(n) ? 'axe' : /shield/.test(n) ? 'shield' : /sword|dagger|hammer|staff|blade/.test(n) || s.weapon ? 'sword' : /punch|fist|strike/.test(n) ? 'fist' : /dodge|roll/.test(n) ? 'dodge' : /block|guard|brace|ward/.test(n) ? 'guard' : /sense/.test(n) ? 'sense' : /leap|dash|jump|step/.test(n) ? 'jump' : /heal|mend/.test(n) ? 'life' : /push|force|press/.test(n) ? 'push' : 'spell'; }
  var BTNPIC = { spell: 'spell', status: 'status', pack: 'pack', map: 'map', more: 'more', realm: 'rank', settings: 'all', view: 'cam', help: 'talk', hands: 'hands', camp: 'camp', party: 'party', server: 'server' };
  function dress() { if (!hud) return; hud.querySelectorAll('.h-btn:not([data-pic])').forEach(function (b) { var t = b.querySelector('small'), p = t && BTNPIC[t.textContent.trim().toLowerCase()], s = b.querySelector('span:not(.pip)'); b.dataset.pic = p || ''; if (p && s) { s.textContent = ''; s.append(PIC(p, 24)); } }); }
  function promptPic(t) { return /^(talk|speak|ask|say)/i.test(t) ? 'talk' : /read|book|tablet|study|codex/i.test(t) ? 'book' : /purse|pocket|rob/i.test(t) ? 'coin' : /wake|kneel|touch|soul|shrine/i.test(t) ? 'soul' : /leaf|pick|gather|fruit|root|forage/i.test(t) ? 'leaf' : /wood/i.test(t) ? 'wood' : /fire|cook|camp|rest|sleep|sit/i.test(t) ? 'fire' : /cart|lift|climb|ride/i.test(t) ? 'walk' : /door|enter|gate/i.test(t) ? 'house' : 'hands'; }
  var REACH = { tree: ['axe', 'Cut it down'], log: ['wood', 'Chop it up'], rock: ['pick', 'Break it'], fern: ['leaf', 'Pick it'], cap: ['leaf', 'Pick it'] }, prompted = null, reached = null;
  function reachTick() { // what a blow would break, when nothing else is offered
    if (!W || !H.prompt || prompted) return; var r = W.inReach && !W.player.dead ? W.inReach() : null, k = r ? r.k : null; if (k === reached) return; reached = k; H.prompt.hidden = !k; if (k) { H.prompt.innerHTML = phone ? '' : '<kbd>Click</kbd> '; H.prompt.append(PIC(REACH[k][0], 26), ' ' + REACH[k][1]); } if (window.ELY_EASE) window.ELY_EASE.reach(k ? REACH[k] : null);
  }
  setInterval(function () { dress(); reachTick(); }, 260);
  /* v44: what your feet may do while you cast it */
  var FEET = [['stand', 'Stand still while you cast it', ''], ['walk', 'You can walk while you cast it', 'walk'], ['run', 'You can run while you cast it', 'run'], ['dodge', 'You can run and roll while you cast it', 'roll']];
  function drawHotbar(sk) {
    if (!H.bar) return;
    H.bar.innerHTML = ''; var hand = sk.findIndex(function (s) { return s.weapon; }); if (hand < 0) hand = sk.findIndex(function (s) { return s.tech === 'punch' || s.id === 't:punch'; }); // on a phone the big button is this one
    H.slots = sk.map(function (s, i) {
      var col = (D.schools[s.school] || {}).c || '#ffd98a';
      var el = h('button', { class: 'h-slot', style: { '--c': col }, title: s.name, onclick: function () { if (!(s.weapon && s.ranged)) W && W.cast(i); } },
        h('span', { class: 'h-key' }, String(i + 1)), PIC(picOf(s), 26), h('b', null, s.name), h('small', null, s.weapon ? (s.worn ? 'blunted' : s.ranged ? 'hold to aim' : 'hits for ' + Math.round(s.p || 0)) : s.soul ? Math.round(s.soul * 100) + '% life' : s.mp ? [PIC('wet', 13), String(s.mp)] : ''), h('i', { class: 'h-cd' }));
      if (s.recipe && !isOwner() && window.ELY_WEAVE.steady) { var sd = window.ELY_WEAVE.steady(me(), s.recipe); el.append(h('i', { class: 'h-feet f' + sd.step, title: FEET[sd.step][1] + (sd.left ? '. ' + sd.left + ' more and you can ' + FEET[sd.step + 1][2] : '') }, PIC(FEET[sd.step][0], 17))); } if (s.mp && !s.soul) { el._mp = s.mp; el.append(h('i', { class: 'h-pips' })); } el._placed = !!(s.recipe && PHYS.placed(s.recipe) && !s.self);
      if (s.weapon && s.ranged) { var px = 0, py = 0, dn = false; el.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); dn = true; px = e.clientX; py = e.clientY; try { el.setPointerCapture(e.pointerId); } catch (x) {} W && W.bow(true); }); el.addEventListener('pointermove', function (e) { if (!dn) return; W && W.lookBy(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; }); ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { if (dn) { dn = false; W && W.bow(false); } }); }); } // hold it, slide to aim, let go
      if (i === hand || /^(punch|dodge|block)$/.test(s.tech || String(s.id).replace(/^t:/, ''))) el.classList.add('hand1'); if (s.weapon) el.classList.add('arms'); el._lane = SYS.RT.lane(s);
      var hb = habitOf(s.id); if (hb) el.append(h('em', { class: 'h-habit', title: 'Habit: used by itself when ' + habitLabel(hb) }, '⟳ ' + habitLabel(hb, true)));
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); habitMenu(s, el); });
      var lp = 0; if (!(s.weapon && s.ranged)) el.addEventListener('touchstart', function () { lp = setTimeout(function () { habitMenu(s, el); }, 550); }, { passive: true }); el.addEventListener('touchend', function () { clearTimeout(lp); });
      H.bar.append(el); return el;
    });
    if (!isOwner()) H.bar.append(h('button', { class: 'h-slot forge', title: 'Cast a spell (F)', onclick: function () { spellBar(); } }, h('span', { class: 'h-key' }, 'F'), PIC('spell', 26), h('b', null, 'Spell')));
    var hq = ((me().kit || {}).eq) || {}; if (!phone && !isOwner() && (hq.main || hq.off || lastHeld().length)) H.bar.prepend(h('button', { class: 'h-slot hands', title: hq.main || hq.off ? 'Put away what you hold (0)' : 'Take it up again (0)', onclick: hands }, h('span', { class: 'h-key' }, '0'), PIC('hands', 26), h('b', null, hq.main || hq.off ? 'Put away' : 'Take up'), h('small', null, hq.main || hq.off ? 'free hands' : 'your weapon')));
  }
  var last = {};
  /* what is on you now, and for how long: drawn, with seconds */
  var ONYOU = { fire: ['fire', 'On fire: get into water'], burn: ['heat', 'Burning'], poison: ['chem', 'Poisoned'], corrode: ['chem', 'Acid: wash it off'], bleed: ['wet', 'Bleeding'], slow: ['walk', 'Slowed'], shock: ['current', 'Shocked'], freeze: ['cold', 'Frozen'], stun: ['status', 'Stunned'], blind: ['eye', 'Blinded'], weaken: ['hands', 'Weakened'], haste: ['run', 'Quickened'] }, mineWas = '';
  function mineShow(L) { if (!H.mine) return; L = (L || []).filter(function (q) { return ONYOU[q[0]]; }).slice(0, 5); var sig = L.map(function (q) { return q[0] + Math.ceil(q[1]); }).join(); if (sig === mineWas) return; mineWas = sig; H.mine.innerHTML = ''; L.forEach(function (q) { H.mine.append(h('span', { class: q[0] === 'haste' ? 'good' : '', title: ONYOU[q[0]][1], 'aria-label': ONYOU[q[0]][1] }, PIC(ONYOU[q[0]][0], 18), q[1] > 0.05 ? String(Math.ceil(q[1])) : '')); }); }
  function updateHud(s) {
    if (!hud || hud.hidden) return;
    H.hp.style.width = Math.max(0, s.hp / s.maxHp * 100) + '%'; H.hpn.textContent = Math.max(0, Math.round(s.hp)) + ' / ' + Math.round(s.maxHp);
    H.mp.style.width = Math.max(0, s.mp / s.maxMp * 100) + '%'; { var ak = s.air == null ? 1 : s.air, an = ak < 0.45 ? 0 : ak < 0.8 ? 1 : ak < 1.25 ? 2 : 3; if (H.airN !== an) { H.airN = an; H.air.className = 'air a' + an; H.air.title = ['The air here is drawn dry. Walk on a few steps', 'The air here is thin', 'Mana seeps back out of the air', 'The air is thick here: your mana fills fast'][an]; } } H.mpn.textContent = Math.round(s.mp) + ' / ' + Math.round(s.maxMp); mineShow(s.mine);
    H.sta.style.width = Math.min(100, s.stamina / (s.maxSta || 100) * 100) + '%'; H.sta.parentNode.style.width = Math.min(140, 100 * Math.sqrt((s.maxSta || 100) / 100)) + '%';
    // one arrow: which way to walk now to get where you are going (along the path, not through the hill), and how far it is
    if (H.up) { var pn = isOwner() ? 0 : statPts(), hide = isOwner() || !!W.encounter || !!document.querySelector('.sg'); if (H.up.hidden !== hide) H.up.hidden = hide; if (H.up._n !== pn) { H.up._n = pn; H.up.classList.toggle('some', pn > 0); H.up.innerHTML = '<i>+</i>Stats' + (pn ? ' · ' + pn + (pn === 1 ? ' point' : ' points') : ''); } } var hd = s.heading; var fr = isOwner() ? 0 : statPts(); if (H.stat && H.stat._n !== fr) { H.stat._n = fr; var pip = H.stat.querySelector('.pip'); if (pip) pip.remove(); if (fr > 0) H.stat.append(h('i', { class: 'pip', title: fr + ' points to spend' }, String(fr))); }
    var bear = function (x, z) { return ((Math.atan2(x - s.x, -(z - s.z)) * 180 / Math.PI) + 360) % 360; };
    if (!H.arrow) { H.compass.innerHTML = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-16 12 13 0 6-12 13Z"/></svg><b></b><small></small>'; H.arrow = H.compass.querySelector('svg'); H.arrowT = H.compass.querySelector('b'); H.arrowD = H.compass.querySelector('small'); H.arrowA = 0; }
    var ob = s.objective, here = ob && ob.d < 7; H.compass.classList.toggle('none', !ob); H.compass.classList.toggle('here', !!here);
    if (ob) { var to = ob.d < 16 || !ob.next ? [ob.x, ob.z] : ob.next, od = ((bear(to[0], to[1]) - hd + 540) % 360) - 180, prev = H.arrowA; H.arrowA = prev + ((((od - prev) % 360) + 540) % 360 - 180); H.arrow.style.transform = 'rotate(' + H.arrowA.toFixed(1) + 'deg)';
      var ad = Math.abs(od), t1 = String(ob.label || 'This way'), t2 = here ? 'here' : Math.round(ob.d < 16 ? ob.d : ob.len || ob.d) + ' m · ' + (ad < 28 ? 'straight on' : ad > 140 ? 'behind you' : od < 0 ? 'to your left' : 'to your right'); if (H.arrowT.textContent !== t1) H.arrowT.textContent = t1; if (H.arrowD.textContent !== t2) H.arrowD.textContent = t2; }
    if (window.ELY_SOUND) window.ELY_SOUND.tick(0.1, { x: s.x, z: s.z, yaw: s.yaw, zone: s.zone, day: s.day, deaf: s.senses.deaf, hp: s.hp / s.maxHp, near: s.near });
    last.deaf = s.senses.deaf > 0.5;
    if (!H.dark) { H.dark = h('div', { class: 'h-dark' }); hud.parentNode.insertBefore(H.dark, hud); } H.dark.style.setProperty('--b', s.senses.blind.toFixed(2)); H.dark.hidden = !(s.senses.blind > 0.01); hud.classList.toggle('blind', s.senses.blind > 0.5); hud.classList.toggle('deaf', s.senses.deaf > 0.5);
    miniMap(s);
    { var alone = !(present && present.length > 1) && !(H.chat && H.chat.childElementCount); if (last.alone !== alone) { last.alone = alone; H.say.classList.toggle('alone', alone); } }
    var zn = s.zone && placeName(s.zone);
    if (zn !== last.zone) { H.zone.textContent = zn || ''; last.zone = zn; }
    // the body, in numbers
    var gz = function (cls, w, txt) { return '<span class="g ' + cls + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, w)) * 100) + '%"></i><em>' + txt + '</em></span>'; };
    var nums = showNums(); last.clock = s.clock; H.phys.innerHTML = (s.clock && (nums || s.clock.light <= 0.3) ? '<span class="clk">' + (s.clock.light > 0.3 ? '☀' : '☾') + ' ' + String(s.clock.h).padStart(2, '0') + ':' + String(s.clock.m).padStart(2, '0') + ' · day ' + s.clock.day + '</span>' : '') + (!nums ? '' : ''
      + gz('v', s.v / 12, s.v.toFixed(1) + ' m/s') + gz('ke', Math.log10(1 + (s.ke || 0)) / 4, 'moving ' + fmtJ(s.ke < 0.01 ? 0 : s.ke)) + gz('mana', Math.log10(1 + (s.manaJ || 0)) / 6, 'soul ' + fmtJ(s.manaJ))
      + '<small>' + s.y.toFixed(0) + ' m up · ' + fmtJ(s.pe) + ' stored in height</small>');
    if (!H.cross) { H.cross = h('div', { class: 'h-cross', hidden: true, 'aria-hidden': 'true' }, h('i')); hud.append(H.cross); } H.cross.hidden = !!s.dead; hud.classList.toggle('aiming', s.draw != null); H.cross.classList.toggle('drawn', s.draw != null); if (s.draw != null) { H.cross.style.setProperty('--k', s.draw.toFixed(2)); H.cross.classList.toggle('on', s.draw >= 1); }
    if (!phone && W) { var pick = document.querySelector('.sysw, .sg-opts, .fk, .h-dialog:not([hidden]), .h-spellbar:not([hidden]), .h-ctl:not([hidden]), .h-habitmenu, #panel:not([hidden]), .subs .opt'); W.cursor(!!pick); if (!H.lock) { H.lock = h('div', { class: 'h-lock', hidden: true }, h('b', null, 'Click to look around'), h('span', null, 'Esc gives you the mouse back')); hud.append(H.lock); } H.lock.hidden = !(s.loose && !pick); }
    // target
    if (s.target) {
      H.target.hidden = false; var t = s.target;
      H.target.innerHTML = '<div class="t-name">' + esc(t.name) + ' <small>' + (t.level == null ? '' : 'LV ' + t.level) + (t.type && t.type !== 'normal' && t.type !== 'player' && t.type !== 'post' ? ' · ' + t.type : '') + ' · ' + (t.reach ? '<span class="t-rg' + (t.dist > t.reach ? ' out' : t.dist > t.reach * 0.6 ? ' far' : '') + '">' + t.dist + ' m' + (t.dist > t.reach ? ', your range is ' : ' of ') + t.reach + '</span>' + (t.grow != null ? '<i class="t-gr"><i style="width:' + Math.round(t.grow * 100) + '%"></i></i>' : '') : t.dist + ' m') + '</small></div><div class="t-bar"><i style="width:' + Math.max(0, t.hp / t.maxHp * 100) + '%"></i>' + (t.mark ? '<u style="left:' + t.mark * 100 + '%"></u>' : '') + '</div>' +
        '<div class="t-st">' + (t.charging ? '<b class="warn">charging — interrupt or dodge</b>' : '') + t.status.map(function (x) { return '<span>' + x + '</span>'; }).join('') + (s.aim && s.aim.ch ? '<span class="aim">' + (phone ? 'tap' : 'V') + ' · aim: ' + esc(s.aim.name) + (s.aim.ch ? ' ' + s.aim.ch + '% ×' + s.aim.mult : '') + '</span>' : '') + '</div>';
    } else H.target.hidden = true;
    var fo = !!(s.target && s.target.type !== 'post' && s.target.maxHp && !s.dead && (s.combat || s.focus === 2)) ? 1 + s.focus : 0; if (fo !== last.fo) { if (fo && !last.fo) { try { last.eyes = +(localStorage.getItem('ely.eyes') || 0) + 1; localStorage.setItem('ely.eyes', last.eyes); } catch (x) {} } last.fo = fo; H.foc.hidden = !fo || fo === 1 && last.eyes > 5; H.foc.classList.toggle('on', fo > 1); H.foc.textContent = fo > 1 ? (phone ? 'Eyes on it · tap to look freely' : 'Eyes on it · L to look freely') : (phone ? 'Keep my eyes on it' : 'L · keep my eyes on it'); }
    var wa = !isOwner() && (me().kit || {}).wanted || 0, wt = window.ELY_FOLK ? window.ELY_FOLK.rank(wa) : ''; if (wt !== last.wt) { last.wt = wt; if (!H.want) { H.want = h('button', { class: 'h-want', type: 'button', title: 'What the City wants from you', onclick: function () { window.ELY_REALMUI && window.ELY_REALMUI.panel('law'); } }); H.lv.parentNode.parentNode.append(H.want); } H.want.hidden = !wt; H.want.textContent = wt ? 'You are ' + wt : ''; }
    var tn = s.threats || []; while (H.thr.children.length < tn.length) H.thr.append(h('i')); Array.prototype.forEach.call(H.thr.children, function (x, i) { var t = tn[i]; x.hidden = !t || t.a == null || Math.abs(t.a) < 0.6; if (t && t.a != null) { x.style.transform = 'rotate(' + (-t.a * 180 / Math.PI).toFixed(1) + 'deg)'; x.style.opacity = (0.35 + 0.65 * t.k).toFixed(2); } }); hud.classList.toggle('fight', !!s.combat); hud.classList.toggle('under', tn.some(function (t) { return t.on; }));
    if (s.casting) { H.cast.hidden = false; H.cast.firstChild.style.width = Math.min(100, Math.pow(s.casting.p, 2.2) * 100) + '%'; H.cast.lastChild.textContent = s.casting.win && s.casting.p > 1 - s.casting.win ? 'NOW' : s.casting.win > 0 ? 'mana into ' + stuffOf(s.casting) : s.casting.name; H.cast.classList.toggle('weave', s.casting.win > 0); H.cast.classList.toggle('now', s.casting.win > 0 && s.casting.p > 1 - s.casting.win); H.cast.style.setProperty('--win', Math.min(60, (s.casting.win || 0) * 100) + '%'); if (s.casting.win > 0 && !last.hum && X.SFX && X.SFX.gather) X.SFX.gather(1.6); last.hum = s.casting.win > 0; } else { H.cast.hidden = true; last.hum = false; }
    var lk = (s.laid || []).map(function (q) { return q.name + q.at; }).join(); if (lk !== last.lk) { last.lk = lk; if (!H.laid) { H.laid = h('div', { class: 'h-laid' }); hud.append(H.laid); } H.laid.innerHTML = ''; (s.laid || []).forEach(function (q) { H.laid.append(h('span', { style: '--c:' + q.col }, h('i'), q.name === 'manicules' ? 'manicules coming in' : q.name + ({ me: ' in your body', blade: ' in your weapon' }[q.at] || ''))); }); } if (lk) (s.laid || []).forEach(function (q, i) { var n = H.laid.children[i]; if (n) n.firstChild.style.width = Math.max(0, q.left * 100) + '%'; });
    var wk = (s.wounds || []).join(); if (wk !== last.wk) { last.wk = wk; if (!H.wounds) { H.wounds = h('div', { class: 'h-wounds' }); hud.append(H.wounds); } H.wounds.innerHTML = (s.wounds || []).map(function (w) { return '<span>' + { legs: 'leg hurt: limping', arms: 'arm hurt: slow blows', ribs: 'ribs hurt: short of breath', head: 'head hurt: focus swims', eyes: 'eyes hurt: nearly blind', ears: 'ears ringing: deaf' }[w] + '</span>'; }).join(''); }
    if (H.slots) H.slots.forEach(function (el) { var w = (s.lanes || {})[el._lane] || 0; el.style.setProperty('--cd', w > 0 ? Math.min(1, w / 900) : 0); if (el._mp && !isOwner()) { var nc = Math.min(5, Math.floor(s.mp / el._mp)), pp = el.querySelector('.h-pips'); if (el._nc !== nc && pp) { el._nc = nc; pp.innerHTML = '<u></u>'.repeat(nc); el.classList.toggle('poor', nc < 1); } } var ot = !!(el._placed && s.target && s.target.reach && s.target.dist > s.target.reach); if (el._ot !== ot) { el._ot = ot; el.classList.toggle('toofar', ot); } });
    hud.classList.toggle('combat', !!s.combat); hud.classList.toggle('dead', !!s.dead);
    if (s.hp / s.maxHp < 0.3) hud.classList.add('low'); else hud.classList.remove('low');
    if (GEO.isHome(s.x, s.z)) fog.reveal(s.x, s.z); else ATLAS.reveal(me().id, s.x, s.z);
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* v33: what you have set, and what each is waiting for */
  function setChips() { if (!H.set || !W || !W.forms) return; var L = W.forms.waiting; H.set.hidden = !L.length; H.set.innerHTML = ''; L.forEach(function (q) { H.set.append(h('button', { class: 'set-' + q.when, title: 'It goes when ' + window.ELY_WEAVE.WHEN[q.when], onclick: function () { if (q.when === 'call') W.release(); } }, PIC({ struck: 'shield', near: 'trap', swing: 'eye', falling: 'fall', low: 'heart', call: 'hands' }[q.when], 24), h('i', { style: { width: Math.round(q.left / q.life * 100) + '%' } }), q.when === 'call' && !phone ? h('kbd', null, '9') : null)); }); }
  setInterval(function () { if (W && H.set && !H.set.hidden) setChips(); }, 1000);
  var ATLAS = window.ELY_ATLAS; function landHere() { var s = W && W.state; return s && GEO && !GEO.isHome(s.x, s.z) ? GEO.landAt(s.x, s.z) : null; }
  function placeName(z) { var l = landHere(); return l ? l.name : zoneName(z); }
  function zoneName(z) { var o = D.region.zones.filter(function (x) { return x.id === z; })[0]; return o ? o.name : ''; }
  /* what you picked up, as a picture and a number */
  var MATPIC = { xp: 'xp', oak: 'wood', wood: 'wood', basalt: 'rock', flint: 'rock', fibre: 'leaf', dust: 'spell', coin: 'coin' };
  function gained(L) { if (!H.gain) { H.gain = h('div', { class: 'h-gain', 'aria-live': 'polite' }); hud.append(H.gain); } L.forEach(function (g, i) { setTimeout(function () { var e = h('span', null, PIC(MATPIC[g[0]] || 'pack', 26), '+' + g[1] + ' ' + g[2]); H.gain.prepend(e); setTimeout(function () { e.remove(); }, 2800); }, i * 160); }); if (window.ELY_SOUND) window.ELY_SOUND.play('coin', {}); }
  function floatAt(o) {
    if (!W || !H.floats) return;
    var v = o.pos.clone().project(W.camera); if (v.z > 1) return; if (W.encounter && v.y > 0.62) v.y = 0.62; if (phone) v.x = Math.max(-0.5, Math.min(0.5, v.x)); // never over the bar at the top
    var el = h('span', { class: 'fl', style: { left: ((v.x + 1) / 2 * 100) + '%', top: ((1 - v.y) / 2 * 100) + '%', color: o.col || '#fff' } }, o.text);
    if (o.say) { el.className = 'fl say'; el.style.animationDuration = (o.life || 1300) + 'ms'; }
    var stack = !o.say;
    H.floats.append(el); setTimeout(function () { el.remove(); }, o.life || 1300);
    if (stack) { // the newest goes underneath: whatever it would run into is pushed up a line, and whatever that would run into, too
      var hh = el.offsetHeight + 5, ww = el.offsetWidth, X0 = (v.x + 1) / 2 * innerWidth, Y0 = (1 - v.y) / 2 * innerHeight, L = [].filter.call(H.floats.querySelectorAll('.fl:not(.say)'), function (q) { return q !== el && q._x != null; }).sort(function (a, b) { return b._y - a._y; }), under = [{ x: X0, y: Y0, w: ww }]; el._x = X0; el._y = Y0; el._w = ww;
      L.forEach(function (q) { var y = q._y; under.forEach(function (u) { if (Math.abs(q._x - u.x) < (q._w + u.w) / 2 + 8 && y > u.y - hh && y < u.y + hh * 1.5) y = u.y - hh; }); if (y !== q._y) { q._up = (q._up || 0) + q._y - y; q._y = y; q.style.marginTop = -q._up + 'px'; } under.push({ x: q._x, y: q._y, w: q._w }); });
    }
  }
  function banner(title, sub, cls) {
    H.banner.hidden = false; H.banner.className = 'h-banner ' + (cls || '');
    H.banner.innerHTML = '<b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '');
    clearTimeout(H.banner._t); H.banner._t = setTimeout(function () { H.banner.hidden = true; }, 3800);
  }
  function onSay(m) {
    if (!H.chat) return;
    H.chat.append(h('li', null, h('b', { class: SYS.isOwner(m) ? 'sov' : '' }, m.alias), ' ', String(m.text).slice(0, 200)));
    while (H.chat.children.length > 8) H.chat.firstChild.remove();
    if (window.ELY_VOICE && me() && m.alias !== me().alias) window.ELY_VOICE.say(m.alias, m.text, true); // what other people type, you hear
    if (panel && panel.dataset.v === 'guild' && panel.dataset.t === 'room') guildHub('room');
    roomLog.push(m); if (roomLog.length > 60) roomLog.shift();
  }
  var roomLog = [];

  /* ───────────── what the world tells us ───────────── */
  var scouted = {}, combatOn = false, scoutAt = null;
  async function scout(z) {
    if (!W) return; var s = W.state; scoutAt = { x: s.x, z: s.z, zone: z, t: Date.now() };
    var r = await call('scout', { zone: z, x: Math.round(s.x), z: Math.round(s.z) }, true); if (r && r.list && W) W.setSpawns(r.list);
  }
  setInterval(function () { // as you travel, the forest fills in around you
    if (!W || !scoutAt || combatOn) return; var s = W.state; if (!s.zone || s.zone === 'city' || s.zone !== scoutAt.zone) return;
    if (Math.hypot(s.x - scoutAt.x, s.z - scoutAt.z) > (W.ride && W.ride.on ? 420 : 200) || Date.now() - scoutAt.t > 5 * 60e3) scout(s.zone);
  }, 4000);
  function titleCard(t) { // a title earned: a slow moment and a card in gold
    var BS = window.ELY_BEASTS, worth = BS ? BS.worth(t) : '', why = BS && BS.WHY[t.id];
    var el = h('div', { class: 'h-titlecard' }, h('small', null, 'A title is yours'), h('b', null, t.name || 'Untitled'), why ? h('span', { class: 'why' }, why) : null, worth ? h('span', null, worth) : null);
    document.body.append(el); setTimeout(function () { el.classList.add('out'); }, 4200); setTimeout(function () { el.remove(); }, 5200);
  }
  /* dying in the tutorial (v26) is dying: the server erases the character and the login, and the name is free again */
  var perishing = false;
  function perish() {
    var m = me(); if (!window.ELY_STORY || !window.ELY_STORY.mortal(m)) return false; if (perishing) return true;
    var L = window.ELY_STORY.lives(m); if (L > 1) { var kt = SYS.kit(m); kt.tl = kt.tl || { d: 'normal', n: 0 }; kt.tl.n = (kt.tl.n || 0) + 1; call('saga', { died: 1 }, true); banner(L - 1 === 1 ? 'One life left' : (L - 1) + ' lives left', L - 1 === 1 ? 'the next death erases this character' : 'get back up', 'lose'); return false; }
    perishing = true; document.documentElement.classList.add('perished');
    if (window.ELY_SOUND) window.ELY_SOUND.play('system'); var tries = 0, win;
    function show(ok) {
      if (win) win.remove(); W && W.pause(true); var go = async function (e) { e.currentTarget.disabled = true; if (ok) location.reload(); else ask(); };
      win = h('section', { class: 'sysw bad in perish', role: 'alertdialog', 'aria-label': 'You died' }, h('small', null, 'Tutorial failed'), h('h2', null, 'You died'), h('dl', null, [['Name', m.alias], ['Level', String(m.level)], ['Lost', 'Everything']].map(function (r) { return h('div', null, h('dt', null, r[0]), h('dd', null, r[1])); })),
        h('p', null, ok ? 'That was your last life in the tutorial, so this character is erased and its name is free again. On Easy you cannot lose.' : 'The realm did not answer.'), h('button', { class: 'btn', onclick: go }, ok ? 'Begin again' : 'Try again')); document.body.append(win); win.querySelector('button').focus({ preventScroll: true });
    }
    function ask() { X.realm().perish(m).then(function () { ['saw', 'path'].forEach(function (q) { try { localStorage.removeItem('ely.' + q + '.' + m.id); } catch (e) {} }); show(true); }, function () { if (++tries < 3) setTimeout(ask, 1200); else show(false); }); }
    setTimeout(function () { ask(); }, 50); return true;
  }
  var hooks = {
    sound: function (o) { if (window.ELY_SOUND) window.ELY_SOUND.play(o.k, { pos: o.pos, fam: o.fam, heavy: o.heavy, zone: o.zone, v: o.v, k: o.kk }); },
    saga: function (o) { if (window.ELY_SAGA) window.ELY_SAGA.event(o); },
    yield: function (o) { toast(o && o.kind === 'law' ? 'You go down, and they have a rope for that.' : 'You yield. The bout is over.'); },
    released: function (q) { if (X.SFX && X.SFX.release) X.SFX.release(q); },
    'study-body': async function (o) { var story = window.ELY_BEASTS && window.ELY_BEASTS.STORY[o.name]; if (story) setTimeout(function () { showDialog(o.name, [story], [['Leave it', closeDialog]]); }, 1900); var r = await call('study', { what: 'corpse', id: o.fam }); if (r) tutorial.did('corpse'); if (r) banner('Anatomy, ' + window.ELY_BODY.FAMS[o.fam].toLowerCase() + ' ' + Math.floor(r.now), r.known.length ? 'now you know where to find the ' + r.known.join(' and the ') : 'you open it with care, and look', r.known.length ? 'win' : ''); },
    'camp-wake': async function () { var r = await call('campRest', { op: 'wake' }, true); if (r && W) { W.player.hp = Math.min(W.player.maxHp, W.player.hp + W.player.maxHp * (r.heal || 0)); for (var w in W.player.wounds) W.player.wounds[w] = Math.max(0, W.player.wounds[w] - r.warm * 2); toast('You rested ' + r.slept + ' s by the fire: ' + Math.round((r.heal || 0) * 100) + '% of your health came back.'); } },
    habit: function (x) { var el = H.slots && H.slots[x.i]; if (el) { el.classList.remove('fired'); void el.offsetWidth; el.classList.add('fired'); } },
    hud: function (s) { updateHud(s); doingTick(s); tutorial.tick(s); },
    float: floatAt,
    toast: function (t) { toast(t); },
    prompt: function (p) { prompted = p; reached = null; H.prompt.hidden = !p; if (p) { H.prompt.innerHTML = phone ? '' : '<kbd>E</kbd> '; H.prompt.append(PIC(promptPic(p), 26), ' ' + p); } if (window.ELY_EASE) window.ELY_EASE.prompt(p, p && promptPic(p)); },
    coach: function (o) { if (window.ELY_EASE) window.ELY_EASE.coach(o); },
    skills: drawHotbar,
    slot: function (i) { if (H.slots) H.slots.forEach(function (el, j) { el.classList.toggle('on', i === j); }); },
    target: function () {},
    telegraph: function (t) { if (t.heavy && !(last.deaf)) { // deaf, you get no warning: watch the ground
 banner(t.name, 'it is gathering power: interrupt it or roll away', 'warn'); X.SFX && X.SFX.storm && 0; } },
    zone: async function (z) {
      if (!z || z === 'city') { if (W) W.setSpawns([]); return; }
      await scout(z);
      var hl = landHere(); if (hl) { tutorial.did('out'); if (!scouted[hl.id]) { scouted[hl.id] = 1; banner(hl.name, hl.sea ? 'nothing out here is your friend' : GEO.BIOMES[hl.biome].name + ' · levels ' + hl.lv.join('–') + (hl.lv[0] > me().level + 12 ? ' · far beyond you' : ''), hl.lv[0] > me().level + 12 ? 'warn' : ''); } return; }
      if (!scouted[z]) { scouted[z] = 1; banner(zoneName(z), 'levels ' + (D.region.zones.filter(function (x) { return x.id === z; })[0].lv || []).join('–')); }
    },
    engage: async function (args) { var r = await call('engage', args); if (r && r.foe) { combatOn = true; } return r; },
    resolve: async function (log) {
      combatOn = false;
      var st = window.ELY_STORYUI && window.ELY_STORYUI.active, r = await call('resolve', log, st); if (!r && st) { await new Promise(function (q) { setTimeout(q, 900); }); r = await call('resolve', log); } // a story fight that was lost on the way is sent again
      if (!r) return null;
      if (r.kind === 'law' && window.ELY_REALMUI) { window.ELY_REALMUI.lawDone(r); if (H.lv) H.lv.textContent = 'LV ' + fmt(me().level); return { me: me() }; }
      if (r.kind === 'story' && window.ELY_STORYUI) { window.ELY_STORYUI.fought(r); return { me: me() }; }
      var rr = r.r || {}, lines = [];
      if (r.result === 'win' || r.result === 'tamed') {
        if (r.result === 'tamed') lines.push('It follows you now.');
        if (r.tameFailed) lines.push('It would not be tamed.');
        if (rr.xp) lines.push('+' + fmt(rr.xp) + ' xp'); if (rr.mats) lines.push('+' + rr.mats + ' ' + rr.mat); if (rr.drop) lines.push('+' + rr.drop.n + ' kg ' + rr.drop.mat); if (rr.ups && rr.ups.length) lines.push(rr.ups.length + ' skill level' + (rr.ups.length > 1 ? 's' : '') + ' up'); if (rr.capped) lines.push('sealed at the bottleneck');
        if (rr.coin) lines.splice(1, 0, '+' + rr.coin + ' coins'); if (r.grade && r.grade !== 'B' && r.kind === 'hunt') lines.push(r.grade === 'S' ? 'half as much again' : r.grade === 'A' ? 'a quarter more' : 'a quarter less coin');
        banner((r.grade ? r.grade + '  ' : '') + (r.result === 'tamed' ? 'Tamed' : r.kind === 'spar' ? 'You win the bout' : 'Victory'), lines.join(' · '), 'win');
        if (r.kind === 'spar') tutorial.did('spar');
        if (r.kind === 'hunt') tutorial.did('hunt'); if (r.king) setTimeout(function () { var K = window.ELY_LANDS.king(r.king.land); banner(K.name + ' is dead', r.king.first ? 'nobody will believe it until they have seen it · kings: ' + r.king.n : 'again', 'win'); }, 2600);
      } else if (r.result === 'flee') banner('It lost you', 'the fight is over');
      if (H.lv) H.lv.textContent = 'LV ' + fmt(me().level);
      return { me: me(), tameFailed: r.tameFailed };
    },
    perish: perish,
    died: function () {
      if (perish()) return;
      var back = window.ELY_STORYUI && window.ELY_STORYUI.fell(); banner('You fell', back ? 'get up; it is not finished' : 'the well will wake you', 'lose');
      setTimeout(function () { if (W) W.respawn(back || undefined); }, 3500);
    },
    gather: async function (o) { var r = await call('gather', o); if (r) gained(r.got); },
    admire: function (on) { if (hud) hud.classList.toggle('looking', on); },
    view: function (o) { if (H.viewB) H.viewB.classList.toggle('on', o.eyes); },
    impact: function (o) { if (o.dmg > 0) toast('Impact at ' + o.v.toFixed(1) + ' m/s: ' + fmtJ(o.J) + ' of kinetic energy, ' + o.dmg + ' of it in your bones.'); },
    met: async function (id) { var k = SYS.kit(me()); if (k.met && k.met[id]) return; var r = await call('met', { id: id }, true); if (r && r.first) { var M = window.ELY_MEET.BY[id]; setTimeout(function () { banner(M.name, M.what + (r.xp ? '  +' + fmt(r.xp) + ' xp' : ''), 'win'); }, 700); } },
    wove: function (o) { wove(o); }, set: function (o) { setChips(); if (!o.on && o.how === 'old') toast('What you were holding has faded.'); if (o.on && !SYS.kit(me()).learntSet) { SYS.kit(me()).learntSet = 1; toast(o.when === 'call' ? 'It is waiting. Press ' + (phone ? 'its picture' : '9') + ' and it goes.' : 'It is waiting.'); } },
    did: function (what) { if (what === 'thin-air') { try { if (localStorage.getItem('ely.air')) return; localStorage.setItem('ely.air', '1'); } catch (x) {} toast('You have drawn the mana out of the air here. A few steps away there is more.'); return; } worldDid(what); if (window.ELY_STORYUI && window.ELY_STORYUI.active) window.ELY_STORYUI.did(what); },
    discover: async function (p) {
      var ws = W && W.state, r = await call('discover', p.land && ws ? { id: p.id, x: Math.round(ws.x), z: Math.round(ws.z) } : { id: p.id }, p.kind === 'well' && !p.manual);
      if (!r) return;
      if (W) W.markKnown(p.id);
      var bits = [];
      if (r.first) bits.push('discovered');
      if (r.xp) bits.push('+' + fmt(r.xp) + ' xp');
      if (r.codex) bits.push('Codex: ' + r.codex);
      if (r.spirit) bits.push(r.spirit.name + ' binds to you');
      if (r.mat) bits.push('+' + r.n + ' ' + r.mat);
      if (r.forge) bits.push('+' + r.forge.n + ' kg ' + r.forge.mat);
      if (r.deviant) bits.push('your soul turns backwards: deviant');
      if (bits.length) banner(p.name, bits.join(' · '), r.deviant ? 'warn' : '');
      if (p.kind === 'tablet') { var e = D.codex.filter(function (x) { return x.title === p.codex; })[0]; if (e) showDialog(p.name, [e.text], [['Close', closeDialog]]); }
    },
    horse: async function (o) { var r = await call('horse', o, true); if (r && r.horse) banner('A horse', phone ? 'Horse calls it from now on, anywhere outside' : 'press T and it comes, anywhere outside the City', 'win'); }, ride: function (o) { if (H.horse) H.horse.textContent = o.on ? 'Down' : 'Horse'; },
    arrive: function (p) { banner(p.name, 'in ' + GEO.landById(p.land).name); }, king: function (K) { banner(K.name, 'level ' + K.L + (K.L > me().level + 12 ? ' · far beyond you' : ''), 'warn'); },
    well: function (p) { openMap({ from: p }); }, reached: function (m) { toast(m.label + '. You are here.'); },
    enter: function (p) { if (p.kind === 'guild') { tutorial.did('guild'); openGuild('room'); } else if (p.kind === 'library') talkPlain('library'); else if (p.kind === 'tailor') openStatus('look', true); else if (p.kind === 'dojo') talk('dojo'); else if (p.kind === 'smithy') talk('smith'); },
    talk: function (who) { talk(who); },
    rob: function (o) { if (window.ELY_REALMUI) window.ELY_REALMUI.rob(o); },
    lift: function (s) { liftGame(s); },
    story: function (o) { if (window.ELY_STORYUI) window.ELY_STORYUI.event(o); },
    worked: function (m) { if (room && room.pvp && W && !(W.studio && W.studio.on)) room.pvp(Object.assign({ k: 'work' }, m)); }, // the others see it fly
    pvp: function (m) { if (room && room.pvp) room.pvp(m); }, attacked: function () { closeDialog(); if (panel && !panel.hidden) closePanel(); },
    dragon: function (o) { dragonAt = Date.now(); if (window.ELY_STORYUI) window.ELY_STORYUI.dragon(o); },
    art: function (a) { artShown(a); if (window.ELY_STORYUI) window.ELY_STORYUI.art(a); },
    steady: function (o) { var n = Date.now(); if (n - (last.steadyAt || 0) < 25000) return; last.steadyAt = n; toast(o.step ? 'You can walk while you cast this. Running comes with practice.' : 'This one is new to you: stand still for it. A few more casts and you can walk.'); },
    exert: async function (e) { var f = SYS.kit(me()), need = SYS.STATS.some(function (s) { return e[s] > 0 && ((f.alloc[s] || 0) > SYS.felt(me(), s) || SYS.usedBy(me(), s, 0) < SYS.usedCap(me(), s)); }); if (!need || isOwner()) return; var r = await call('exert', { e: e }, true); if (r && r.up) Object.keys(r.up).forEach(function (s) { toast(SYS.STAT_NAME[s] + ': your body reaches ' + r.up[s][0] + ' of ' + r.up[s][1]); }); if (r && r.won) grew(r.won); },
    drill: async function (d) { var r = await call('drill', d, true); if (r && r.ups) toast(window.ELY_ARTS.STYLES[d.style].name + ' · level ' + r.lv); },
    combat: function (o) { combatOn = o.on; },
    inspect: function (e) { if (e.kind === 'remote') toast(e.name + ' · LV ' + (e.level || '?') + ' · ' + (e.species || '')); },
    menu: function (m) { if (m === 'stronger') openStatus('grow'); else if (m === 'realm') window.ELY_REALMUI && window.ELY_REALMUI.panel(); else if (m === 'arms') openArms(); else if (m === 'hands') hands(); else if (m === 'studio') openStudio(); else if (m === 'spell' && W && W.studio && W.studio.on) { var tx = H.spell.querySelector('.s-text'); if (tx && !H.spell.hidden) tx.focus(); else spellBar(); } else if (m === 'look') lookClose(); else if (m === 'study') openStatus('study'); else if (m === 'controls') controlsCard(); else if (m === 'spell') spellBar(); else if (m === 'status') openStatus('grow'); else if (m === 'map') openMap(); else if (m === 'chat') { H.sayIn && H.sayIn.focus(); } else if (m === 'escape') { if (panel && !panel.hidden) closePanel(); else if (!H.dialog.hidden) closeDialog(); } },
    presence: function (p) { if (room) room.pos(p); },
    storm: function (o) { if (o.k === 'coming' && o.first) banner('A mana storm', 'It goes through everything. Hold Guard: your soul spreads over whoever is near you', 'warn'); },
    hurt: function () { hud.classList.remove('hit'); void hud.offsetWidth; hud.classList.add('hit'); }
  };

  /* ───────────── conversations ───────────── */
  var talkingTo = null, TOLD = /^(You|Something|A letter|Notice)\b/, BYE = { 'Smith Ogan': 'I will let you get back to the fire.', 'Azarius': 'Thank you. I will not keep you awake.', 'Brother Ilo': 'I will practise.', 'Strategist Veyl': 'Another day, then.', 'Spellwright Oru': 'I need to think about it first.', 'Guild clerk': 'Nothing today.', 'The Archivist': 'I will come back when I am quieter.', 'The Tailor': 'These will do for now.', 'Pell': 'Not today, Pell.' },
    SAID = { 'Talk': 'Can we talk for a moment?', 'The board': 'Show me the board.', 'Study a subject': 'I want to study something.', 'Change my clothes': 'I need something else to wear.', 'Trade': 'Show me what you have.', 'Forge': 'I want you to make something.', 'Make a spell': 'I have a spell in mind.', 'Read the Codex': 'May I read the Codex?', 'Learn': 'Teach me.', 'Open Style': 'Let me look at my habits.', 'Something else': 'I wanted something else.', 'Spades and picks': 'Do you sell anything to dig with?', 'Your arms': 'What do you think of my weapon?', 'Your spells': 'What do you think of my spells?', 'Spar': 'Fight me.', 'Speak': 'I want to ask you something.', 'Skip the novice’s path': 'I know all of this already.', 'Shelter under his wing': 'May I shelter under your wing?', 'Stand in the storm': 'I am going out to stand in it.', 'Ask about the vow': 'Tell me about the vow.', 'I will': 'I will.', 'Not yet': 'Not yet.', 'Not now': 'Not now.', 'Thank you': 'Thank you.', 'Show me the way': 'Show me the way.', 'Close': 'I see.' };
  function showDialog(name, lines, opts) {
    if (talkingTo && window.ELY_REALMUI) { var tw = talkingTo; talkingTo = null; opts = (opts || [['Leave', closeDialog]]).slice(); opts.splice(Math.max(0, opts.length - 1), 0, ['Talk', function () { window.ELY_REALMUI.talk(tw); }]); }
    if (!/ stone$|^The (Pagoda|sun)$/.test(name) && !TOLD.test(name)) opts = (opts || [['Leave', closeDialog]]).map(function (o) { var l = o[0] === 'Leave' ? (BYE[name] || 'I should be going.') : SAID[o[0]]; return l ? [l].concat(o.slice(1)) : o; }); // to a person, you answer: you do not press "Leave"
    W && W.pause(true);
    H.dialog.hidden = false; H.dialog.innerHTML = '';
    if (window.ELY_VOICE) lines.forEach(function (l, i) { if (typeof l === 'string') window.ELY_VOICE.say(name, l, i > 0); });
    H.dialog.append.apply(H.dialog, [h('div', { class: 'd-name' }, name)].concat(lines.map(function (l) { return h('p', null, l); }), [
      h('div', { class: 'd-opts' }, (opts || [['Leave', closeDialog]]).map(function (o) { return h('button', { class: 'btn' + (o[2] ? ' ' + o[2] : ''), onclick: o[1] }, o[0]); }))]));
  }
  function closeDialog() { H.dialog.hidden = true; if (window.ELY_VOICE) window.ELY_VOICE.stop(); if (!panel || panel.hidden) W && W.pause(false); }
  /* ───────────── techniques: learnt one at a time, by doing, from a teacher, or by discovering them ───────────── */
  var DOING = { 'block-hit': 'block blows', 'block-punch': 'punch straight out of a block', 'dodge-hit': 'dodge out of blows', 'fire-touch': 'hold your hand to fire', 'gap-jump': 'leap a gap at a run',
    'high-jump': 'jump as high as you can', 'light-stand': 'stand still in strong light', 'rest-hurt': 'rest while you are hurt', 'sprint-punch': 'punch at a full sprint', 'stone-throw': 'throw stones',
    'touch-matter': 'touch many different materials', 'well-stand': 'stand still at a well' };
  function teacherOf(who) { return /^monk:/.test(who) ? 'dojo' : who; }
  function teachable(who) {
    var T = window.ELY_TECH; if (!T || isOwner()) return [];
    var tid = teacherOf(who), mine = SYS.schoolsOf(me());
    return T.tree(me()).filter(function (t) { return t.teacher === tid && t.state !== 'known' && (!t.school || mine.indexOf(t.school) >= 0); });
  }
  function teachOpts(who) {
    return teachable(who).filter(function (t) { return t.state === 'reach'; }).map(function (t) {
      if (t.state === 'reach') return ['Learn ' + t.name, async function () { var r = await call('learn', { id: t.id, npc: teacherOf(who) }); closeDialog(); if (r) { banner('Learnt: ' + t.name, t.what || '', 'win'); tutorial.did('learn:' + t.id); refreshBar(); } }];
      return ['Learn ' + t.name + ' (needs ' + t.needs.filter(function (n) { return n.have < n.lv; }).map(function (n) { return n.name + ' ' + n.lv; }).join(', ') + ')', function () { toast('Not yet: ' + t.needs.filter(function (n) { return n.have < n.lv; }).map(function (n) { return n.name + ' ' + n.lv + ' (yours ' + n.have + ')'; }).join(', ') + '.'); }, 'ghost'];
    });
  }
  /* habits on the hotbar: right-click (or hold) a slot to have it used by itself in a fight when something is true */
  function habitOf(id) { return (((me() || {}).kit || {}).habits || []).filter(function (x) { return x.a === 'skill' && x.s === id && x.on !== false; })[0] || null; }
  function habitLabel(hb, short) {
    var c = D.conditions.filter(function (x) { return x.id === hb.c; })[0] || { label: hb.c };
    var v = hb.v == null ? '' : typeof hb.v === 'number' ? ' ' + hb.v + '%' : ' ' + hb.v;
    if (short) return ({ always: 'always', first: 'opener', 'selfHp<': 'hp<' + hb.v, 'selfHp>': 'hp>' + hb.v, 'foeHp<': 'foe<' + hb.v, 'selfMp<': 'mp<' + hb.v, foeCharging: 'interrupt', foeBoss: 'boss', foeFaster: 'faster foe' })[hb.c] || (c.label + v);
    return c.label + v;
  }
  function habitMenu(s, el) {
    var old = document.querySelector('.h-habitmenu'); if (old) old.remove();
    var opts = [{ c: null, t: 'Only when I press it' }];
    D.conditions.forEach(function (c) { if (c.id === 'terrain' || c.id === 'foeHas' || c.id === 'foeLacks' || c.id === 'selfHas' || c.id === 'selfLacks') return; (c.v || [null]).forEach(function (v) { opts.push({ c: c.id, v: v, t: c.label + (v == null ? '' : ' ' + v + '%') }); }); });
    var cur = habitOf(s.id), r = el.getBoundingClientRect();
    var m = h('div', { class: 'h-habitmenu', style: { left: Math.max(8, r.left) + 'px', bottom: (innerHeight - r.top + 8) + 'px' } }, s.weapon || s.id === 't:punch' ? null : h('button', { class: 'mini h-off', onclick: async function () { m.remove(); if (await setOff([s.id], false)) toast(s.name + ' is off the bar. Put it back in Status, under ' + (isOwner() ? 'Body.' : 'Skills.')); } }, 'Take it off the bar'), h('b', null, s.name + ': use it by itself when…'),
      h('div', null, opts.map(function (o) { return h('button', { class: (cur ? cur.c === o.c && cur.v === o.v : !o.c) ? 'on' : '', onclick: function () { setHabit(s, o); m.remove(); } }, o.t); })),
      h('small', null, 'Habits act when you have not pressed anything for 2.5 s in a fight. Slots further left win ties. ', h('button', { class: 'linkish', onclick: function () { var on = localStorage.getItem('ely.habits') === '0'; localStorage.setItem('ely.habits', on ? '1' : '0'); toast(on ? 'Habits on' : 'Habits off: only what you press'); m.remove(); } }, localStorage.getItem('ely.habits') === '0' ? 'turn all habits on' : 'turn all habits off')));
    document.body.append(m);
    setTimeout(function () { document.addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', off); } }); }, 0);
  }
  async function setHabit(s, o) {
    var k = me().kit || {}, hs = (k.habits || []).filter(function (x) { return !(x.a === 'skill' && x.s === s.id); });
    if (!k.style) hs = hs.filter(function (x) { return x.a === 'skill'; });
    if (o.c) { var x = { on: true, c: o.c, a: 'skill', s: s.id }; if (o.v != null) x.v = o.v; var first = hs.findIndex(function (y) { return y.a !== 'skill'; }); hs.splice(first < 0 ? hs.length : first, 0, x); }
    var r = await call('prefs', { habits: hs }); if (r) { refreshBar(); toast(o.c ? s.name + ': used by itself when ' + o.t : s.name + ': only when you press it'); }
  }
  /* on the bar, or put away: you still know it */
  async function setOff(ids, on) { var off = ((me().kit || {}).off || []).filter(function (x) { return ids.indexOf(x) < 0; }).concat(on ? [] : ids), r = await call('prefs', { off: off }); if (r) refreshBar(); return r; }
  function barCard() {
    var off = (me().kit || {}).off || [], L = SYS.skills(me());
    return h('section', { class: 'card' }, h('h3', null, 'On your bar'), h('p', { class: 'note' }, 'Tap one to take it off, or put it back. You do not forget it. The bar holds eight.'),
      h('div', { class: 'barpick' }, L.map(function (s) { var on = off.indexOf(s.id) < 0, fix = s.id === 't:punch'; return h('button', { type: 'button', class: on ? 'on' : '', disabled: fix, title: fix ? 'Your fists are always with you' : on ? 'Take it off the bar' : 'Put it back', 'aria-pressed': String(on), style: { '--c': (D.schools[s.school] || {}).c || '#ffd98a' }, onclick: async function () { if (await setOff([s.id], !on)) openStatus(isOwner() ? 'self' : 'tech'); } }, PIC(picOf(s), 22), h('span', null, s.name)); })));
  }
  function refreshBar() { if (W && W.setMe) W.setMe(me()); }
  function techView() {
    var T = window.ELY_TECH, c = me(), mine = SYS.schoolsOf(c), list = T.tree(c);
    var groups = [['The body', function (t) { return !t.school && t.kind !== 'sense' && t.id !== 'mana-shield'; }], ['Mana', function (t) { return !t.school && (t.kind === 'sense' || t.id === 'mana-shield'); }]]
      .concat(mine.map(function (sc) { return [sc, function (t) { return t.school === sc; }]; }));
    function row(t) {
      var miss = t.needs.filter(function (n) { return n.have < n.lv; });
      var how = t.state === 'known' ? null : [t.teacherName ? 'from ' + t.teacherName : null, t.doing ? 'by doing: ' + (DOING[t.doing.what] || t.doing.what.replace(/-/g, ' ')) : null, 'or by making a spell that does it'].filter(Boolean).join(' · ');
      return h('li', { class: 'tq ' + t.state },
        h('div', { class: 'tq-h' }, h('b', null, t.name), h('span', { class: 'chip' + (t.state === 'known' ? ' ok' : t.state === 'reach' ? ' reach' : '') }, t.state === 'known' ? 'mastery ' + t.lv : t.state === 'reach' ? 'within reach' : 'locked')),
        t.what ? h('p', { class: 'note' }, t.what) : null,
        t.state === 'known' ? h('div', { class: 'tq-bar' }, h('i', { style: { width: Math.min(100, 100 * (1 - t.need / Math.max(1, t.need + t.xp))) + '%' } }), h('small', null, t.need + ' to mastery ' + (t.lv + 1))) : null,
        t.state !== 'known' && t.needs.length ? h('p', { class: 'tq-needs' }, 'needs ', t.needs.map(function (n) { return h('span', { class: n.have >= n.lv ? 'met' : 'unmet' }, n.name + ' ' + n.lv + (n.have >= n.lv ? '' : ' (yours ' + n.have + ')')); })) : null,
        how ? h('p', { class: 'tq-how' }, how) : null);
    }
    return h('div', { class: 'stack' }, barCard(), spellsCard(),
      h('section', { class: 'card' }, h('h3', null, 'Skills'), h('p', { class: 'note' }, 'Use a skill and it gets stronger. You learn new ones from a teacher, by doing, or by making a spell that does the same thing.')),
      groups.map(function (g) { var items = list.filter(g[1]); if (!items.length) return null; items.sort(function (x, y) { var o = { known: 0, reach: 1, locked: 2 }; return o[x.state] - o[y.state]; });
        return h('section', { class: 'card' }, h('h3', null, g[0]), h('ul', { class: 'tq-list' }, items.map(row))); }),
      movesCard(),
      SYS.kit(me()).style ? X.views.styleView() : h('section', { class: 'card' }, h('h3', null, 'Habits'), h('p', { class: 'note' }, 'Things you do by yourself in a fight when your hands are busy. Strategist Veyl, outside the Adventurers’ Guild, teaches them once you have won a bout, or lost three.')));
  }
  function movesCard() { // your own moves, posed by hand
    var MV = window.ELY_MOVES, U = window.ELY_MOVES_UI; if (!MV || !U) return null; var un = MV.unlocked(me());
    return h('section', { class: 'card' }, h('h3', null, 'Moves of your own'), h('p', { class: 'note' }, un.ok ? 'Pose a figure, and your body learns the movement.' : 'Pose a figure and your body learns the movement. ' + un.why), h('button', { class: 'btn' + (un.ok ? '' : ' ghost'), disabled: !un.ok, onclick: function () { closePanel(); U.open(); } }, 'Design a move'));
  }
  /* what you made yourself: change it, or let it go */
  function editSpell(i) { var f = SYS.kit(me()).forged[i]; closePanel(); weaveEdit = i; weaveText = f.text || ''; weaveR = JSON.parse(JSON.stringify(f.recipe)); weaveMeta = { recipe: weaveR, cannot: [], idle: [], none: false }; spellBar(); }
  function spellsCard() {
    var k = SYS.kit(me()), L = k.forged || [], WV = window.ELY_WEAVE, PR = X.proofs ? X.proofs() : {};
    return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Your spells'), chip(L.length + ' of ' + SYS.slots(me()))),
      L.length ? h('ul', { class: 'skl' }, L.map(function (f, i) { var lf = PHYS.leanForm(f), pr = lf && PR[lf.key], lv = ((k.sk || {})['f:' + i] || {}).lv || 1;
        return h('li', { style: { '--c': (D.schools[f.school] || {}).c } }, h('div', { class: 'skn' }, h('b', null, f.name), h('small', null, f.recipe ? WV.parts(f.recipe).map(function (p) { return WV.tell(p, me()); }).join(' ') : f.text)),
          h('div', { class: 'skx' }, chip('level ' + lv), chip(f.soul ? Math.round(f.soul * 100) + '% life' : f.mp + ' mana'), pr ? h('span', { class: 'chip ' + (pr.ok ? 'ok' : 'st warn'), title: 'Checked against the laws of physics in Lean, a proof checker' }, pr.ok ? '✓ proved' : '✗ not proved') : null),
          f.recipe ? h('button', { class: 'mini', onclick: function () { editSpell(i); } }, 'change') : null,
          h('button', { class: 'mini del', onclick: async function (e) { var b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'sure?'; setTimeout(function () { delete b.dataset.armed; b.textContent = 'forget'; }, 2500); return; } if (await call('unbind', { i: i })) { refreshBar(); openStatus('tech'); } } }, 'forget')); }))
        : h('p', { class: 'note' }, 'None yet. Say what should happen, in your own words, and it does.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { closePanel(); weaveText = ''; weaveR = weaveMeta = null; weaveEdit = -1; spellBar(); } }, 'Make a spell')));
  }
  // what the world reports, turned into the "by doing" events the server checks
  var doingCount = {}, wellT = 0, lightT = 0;
  function reportDoing(ev) {
    var T = window.ELY_TECH; if (!T || isOwner()) return;
    var info = T.events()[ev]; if (!info) return;
    var c = me(), lists = T.doingFor(c, ev).filter(function (t) { return T.stateOf ? T.stateOf(c, t.id) === 'reach' : true; });
    if (!lists.length) return;
    doingCount[ev] = (doingCount[ev] || 0) + 1;
    if (doingCount[ev] >= (info.count || 1)) { doingCount[ev] = 0; call('did', { event: ev, n: info.count || 1 }, true).then(function (r) { if (r && r.learnt) { banner('Learnt by doing: ' + (T.BY[r.learnt] || {}).name, (T.BY[r.learnt] || {}).what || '', 'win'); tutorial.did('learn:' + r.learnt); refreshBar(); } }); }
  }
  function ctlGain(r) { return r.ctl ? ' · density +' + r.ctl.den + ' · precision +' + r.ctl.pre : ''; }
  // practice on the posts in the training yard: every few strikes there, the drill is sent and the technique grows
  var drill = {}, drillAt = 0;
  function nearPosts(far) { return lastHud && GEO.DUMMIES.some(function (d) { return Math.hypot(d.x - lastHud.x, d.z - lastHud.z) < (far ? 22 : 6); }); }
  function drillDid(what) {
    var m = /^(use|hit):(.+)$/.exec(what); if (!m || isOwner() || !nearPosts(/^f:/.test(m[2])) || combatOn) return;
    var d = drill[m[2]] = drill[m[2]] || { shots: 0, hits: 0 }; if (m[1] === 'use') d.shots++; else d.hits++;
    if (d.shots >= 3 && Date.now() - drillAt > 5200) {
      drillAt = Date.now(); var sent = { tech: m[2], shots: d.shots, hits: Math.min(d.hits, d.shots) }; drill[m[2]] = { shots: 0, hits: 0 };
      call('train', sent, true).then(function (r) { if (!r) return; var t = window.ELY_TECH && window.ELY_TECH.BY[sent.tech]; toast((t ? t.name : r.skill || 'Drill') + ' · mastery ' + (r.lv || '') + (r.skillUps ? ' (+' + r.skillUps + ')' : '') + ctlGain(r)); refreshBar(); tutorial.did('drill'); });
    }
  }
  function worldDid(what) {
    if (window.ELY_EASE) window.ELY_EASE.did(what);
    if (window.ELY_SAGA) window.ELY_SAGA.did(what);
    tutorial.did(what); drillDid(what);
    var m = { dodged: 'dodge-hit', blocked: 'block-hit' }[what]; if (m) reportDoing(m);
    if (what === 'hit:punch' && lastHud && lastHud.v > 6) reportDoing('sprint-punch');
    if (DOING[what]) reportDoing(what);
  }
  var lastHud = null;
  // the body's account with the server: food burnt and warmth, once a minute; and whose camps stand in the forest
  setInterval(function () { if (!W || !me() || isOwner() || document.hidden || !W.camp || W.encounter) return; call('bodySync', { burn: W.camp.takeBurn(), T: W.camp.body.T }, true); }, 60000);
  setInterval(function () { if (!W || !me() || document.hidden || !lastHud || lastHud.zone === 'city') return; X.realm().characters().then(function (rows) { if (W && W.camp) W.camp.setCamps(rows.filter(function (r) { return r.id !== me().id; })); }).catch(function () {}); }, 90000);
  function doingTick(s) {
    lastHud = s;
    var still = s.v < 0.3, nearWell = GEO.allPlaces().some(function (p) { return p.kind === 'well' && Math.hypot(p.x - s.x, p.z - s.z) < 5; });
    wellT = still && nearWell ? wellT + 0.1 : 0; if (wellT > 20) { wellT = 0; reportDoing('well-stand'); }
    if (still && s.hp < s.maxHp * 0.6) { lightT += 0.1; if (lightT > 10) { lightT = 0; reportDoing('rest-hurt'); } } else lightT = 0;
  }
  function talk(who) {
    var tq = teachable(who).filter(function (t) { return t.state === 'reach'; });
    if (tq.length && who !== 'guide' && !/^monk:/.test(who)) {
      var nm = { librarian: 'Archivist', spellwright: 'Spellwright Oru', smith: 'Smith Ogan' }[who] || 'Teacher';
      return showDialog(nm, ['You are ready for this. I will show you once; after that it is yours to hone.'], teachOpts(who).concat([['Something else', function () { closeDialog(); talkPlain(who); }, 'ghost'], ['Leave', closeDialog, 'ghost']]));
    }
    talkPlain(who);
  }
  function talkPlain(who) {
    if (/^demon:/.test(who)) return window.ELY_REALMUI && window.ELY_REALMUI.demon(who.slice(6));
    if (/^say:/.test(who)) return window.ELY_REALMUI && window.ELY_REALMUI.talk(who.slice(4)); talkingTo = window.ELY_REALM && window.ELY_REALM.personOf(who) && !(/^st:/.test(who) && window.ELY_STORYUI && window.ELY_STORYUI.active) ? who : null; setTimeout(function () { talkingTo = null; }, 400);
    if (/^st:/.test(who)) return window.ELY_STORYUI && window.ELY_STORYUI.talk(who.slice(3)); if (who === 'azarius' && window.ELY_STORYUI && window.ELY_STORYUI.azarius()) return;
    var k = SYS.kit(me()), owner = isOwner();
    var wn = k.wanted || 0; if (wn >= 3.5 && !owner && /^(smith|tailor|guild|library|spellwright)$/.test(who) && window.ELY_REALMUI) { talkingTo = null; return window.ELY_REALMUI.refused({ smith: 'Smith Ogan', tailor: 'The Tailor', guild: 'Guild clerk', library: 'The Archivist', spellwright: 'Spellwright Oru' }[who]); }
    if (who === 'guide') {
      tutorial.did('guide');
      var step = tutorial.step();
      showDialog('Brother Ilo', [tutorial.line(step)], teachOpts('guide').concat([['Thank you', closeDialog], !tutorial.done() ? ['Skip the novice’s path', function () { tutorial.skip(); closeDialog(); }, 'ghost'] : null]).filter(Boolean));
    } else if (who === 'strategist') {
      if (k.style || owner) showDialog('Strategist Veyl', ['Your habits are yours now. Right-click (or hold) any slot on your hotbar to say when it should be used by itself. Under Style you can also set the general ones: heal when hurt, guard when drained, strike your hardest.'], [['Open Style', function () { closeDialog(); openStatus('style'); }], ['Leave', closeDialog, 'ghost']]);
      else if (window.ELY_ACT.veylReady(me())) showDialog('Strategist Veyl', [((k.sparWins || 0) > 0 || (me().wins || 0) > 0 ? 'You won a bout.' : 'Three bouts, and you got up from every one. That will do.') + ' Then you are ready to fight with intent, even when your hands are busy.'], [['Learn', async function () { var r = await call('learnStyle'); closeDialog(); if (r) { banner('Style learned', 'your habits now act when you do not'); openStatus('style'); } }], ['Not yet', closeDialog, 'ghost']]);
      else showDialog('Strategist Veyl', ['Habits win fights you are too slow to win yourself. But I teach no one who has not stood in front of someone better. Win one bout in the Sparring Hall, or lose three and come back.', 'Bouts so far: ' + (k.sparBouts || 0) + ' of 3, none won.'], [['Show me the way', function () { closeDialog(); W.setObjective({ place: 'dojo', label: 'The Sparring Hall' }); }], ['I will', closeDialog, 'ghost']]);
    } else if (who === 'spellwright') {
      showDialog('Spellwright Oru', ['There are no spell lists here. Say what your soul does to matter, and how much: “hurl a 50 g stone at 300 m/s”, “heat their blood by 60 degrees”, “a ward that soaks up 5 kJ”.', 'The world prices it in joules against what your soul converts in one cast. Lawful, it is yours: cast it once, or bind it to your hand.'],
        [['Make a spell', function () { closeDialog(); spellBar(); }], ['Your spells', function () { closeDialog(); openStatus('tech'); }, 'ghost'], ['Leave', closeDialog, 'ghost']]);
    } else if (who === 'guild') showDialog('Guild clerk', ['Name, level, next of kin. …I am joking about the first two.'], [['The board', function () { closeDialog(); openGuild('board'); }], ['Leave', closeDialog, 'ghost']]);
    else if (who === 'library') showDialog('The Archivist', ['Everything here was learnt by someone the hard way. Read, and you begin where they stopped.'], [['Study a subject', function () { closeDialog(); openStatus('study'); }], ['Read the Codex', function () { closeDialog(); openStatus('codex'); }, 'ghost'], ['Leave', closeDialog, 'ghost']]);
    else if (who === 'smith') {
      if (!window.ELY_ITEMS) return showDialog('Smith Ogan', ['The forge is cold today.']);
      showDialog('Smith Ogan', ['Tell me the form, the metal and the measure. The rest is arithmetic: what it weighs, how fast your arm can move it, what it lands.', 'I sell oak, bronze, iron and steel. Bone, obsidian, heartwood and stranger things you bring me yourself.'],
        [['Forge', function () { closeDialog(); openSmith('forge'); }], ['Your arms', function () { closeDialog(); openSmith('gear'); }, 'ghost'], window.ELY_INV ? ['Spades and picks', function () { closeDialog(); window.ELY_INV.open('dig'); }, 'ghost'] : null, ['Leave', closeDialog, 'ghost']].filter(Boolean));
    }
    else if (who === 'tailor') showDialog('The Tailor', ['Arms out. Let me see what we are apologising for.'], [['Change my clothes', function () { closeDialog(); openStatus('look', true); }], ['Leave', closeDialog, 'ghost']]);
    else if (who === 'trader') { // Pell the Haggler's stall (elysium-trader-ui.js; the rules are elysium-trade.js)
      if (!window.ELY_TRADER || !window.ELY_TRADE) return showDialog('Pell', ['The stall is shut. Back soon.']);
      showDialog('Pell', ['Friend! You look like somebody who has more than they need.'], [['Trade', function () { closeDialog(); window.ELY_TRADER.open({ h: h, call: call, me: me, toast: toast, banner: banner, openPanel: openPanel, closePanel: closePanel, phone: phone }); }], ['Leave', closeDialog, 'ghost']]);
    }
    else if (who === 'azarius') {
      var opts = [];
      if (CFG.ai) opts.push(['Speak', function () { closeDialog(); openAzarius(); }]);
      if (k.stormSeen != null && X.world().count > k.stormSeen && !owner) { opts.push(['Stand in the storm', function () { closeDialog(); stormFight(); }, 'warn']); opts.push(['Shelter under his wing', async function () { closeDialog(); await call('storm', { stand: false }); }]); }
      opts.push(['Leave', closeDialog, 'ghost']);
      if (!owner && window.ELY_REALMUI) opts.splice(Math.max(0, opts.length - 1), 0, ['Ask about the vow', function () { window.ELY_REALMUI.vow('monks'); }]); showDialog('Azarius', [CFG.ai ? 'The dragon’s eyes open. He is listening.' : 'The dragon monk is in meditation. His breathing moves the clouds.'], opts);
    } else if (who === 'dojo' || /^monk:/.test(who)) {
      var i = /^monk:/.test(who) ? +who.split(':')[1] : 0, m = D.monks[i];
      if (owner) return showDialog(m.alias, ['No monk will spar with a god.']);
      showDialog(m.alias, ['A bout, then. I fight at your level. Dodge when I gather myself; break my focus if you can.'], [['Spar', function () { closeDialog(); sparMonk(i); }]].concat(teachOpts('monk:' + i), [['Not now', closeDialog, 'ghost']]));
    }
  }
  function openAzarius() {
    var inp = h('input', { maxlength: 300, placeholder: 'speak to Azarius' }), out = h('p', { class: 'azline' });
    showDialog('Azarius', [], [['Leave', closeDialog, 'ghost']]);
    H.dialog.insertBefore(h('form', { class: 'talk', onsubmit: async function (e) { e.preventDefault(); out.textContent = '…'; try { var j = await X.realm().call('speak', { text: inp.value.trim() }); out.textContent = (j.res && j.res.line) || '…'; inp.value = ''; } catch (x) { out.textContent = x.message; } } }, inp, h('button', { class: 'btn', type: 'submit' }, 'Speak'), out), H.dialog.lastChild);
    inp.focus();
  }
  async function sparMonk(i) {
    if (W.encounter) return toast('You are already in a fight.');
    var ok = await W.startBout(i, window.ELY_ACT.monkAt(D.monks[i], me()));
    if (ok) { tutorial.did('spar'); banner(D.monks[i].alias, 'a bout to the yield', ''); } else toast('The monk is not ready. Try again in a moment.');
  }
  /* somebody let one out: it goes through everybody who is out there, wherever they are standing */
  var stormN = null; setInterval(async function () { if (!W || document.hidden || !X.freshWorld) return; var n = await X.freshWorld(); if (n == null) return; if (stormN != null && n > stormN && W.storm) W.storm.wave({}); stormN = n; }, 45000);
  async function stormFight() {
    W.stormLevel(1); W.storm.on(2, { every: 14, first: 2, floor: 0.05 }); var ok = await W.engageFoe(W.spawnFoe(SYS.stormBeast(me(), X.world().count), 'storm', { kind: 'storm' }));
    if (!ok) { W.stormLevel(0); W.storm.on(0); return; }
    var t = setInterval(function () { if (!W.encounter) { clearInterval(t); W.stormLevel(0); W.storm.on(0); } }, 500);
  }
  var dragonAt = 0;
  async function duel(foe) { closePanel(); if (!await W.engageFoe(W.spawnFoe(foe, 'duel', { kind: 'duel', foe: foe.id })) && Date.now() - dragonAt > 4000) toast('They do not answer.'); }

  /* ───────────── field notes: what you understand of bodies and of energy (elysium-body.js) ───────────── */
  var reading = 0;
  function atLibrary() { var p = GEO.place('library'), s = W && W.state; return !!s && Math.hypot(p.x - s.x, p.z - s.z) < 28; }
  async function readBook(id) {
    if (reading) return; reading = 1; var bar = document.querySelector('.st-read[data-b="' + id + '"]'); if (bar) bar.classList.add('on');
    setTimeout(async function () { reading = 0; var r = await call('study', { what: 'book', id: id }); if (r) { tutorial.did('read'); toast('You read for a while: ' + noteName(id) + ' +' + r.gain); if (!panel.hidden && panel.dataset.v === 'status') openStatus('study'); } else if (bar) bar.classList.remove('on'); }, 4000);
  }
  function noteName(id) { var B = window.ELY_BODY; if (window.ELY_MATTER && window.ELY_MATTER.MAT[id]) return window.ELY_MATTER.MAT[id].name; return B.FIELDS[id] ? B.FIELDS[id].name : 'anatomy, ' + (B.FAMS[id] || id).toLowerCase(); }
  /* look closely (U): what is within arm's reach, what you can already see in it, and what you learn by looking */
  var lookI = 0, lookT = 0, lookAt = null, lookBusy = false;
  async function lookClose() {
    if (!W || !W.matter || !window.ELY_MATTER || (window.ELY_SAGA && window.ELY_SAGA.on) || (panel && !panel.hidden)) return;
    var s = W.state, L = W.matter.look(), same = lookAt && Math.hypot(lookAt.x - s.x, lookAt.z - s.z) < 1.5 && H.look; lookI = same ? (lookI + 1) % L.length : 0; lookAt = { x: s.x, z: s.z }; var o = L[lookI];
    drawLook(o, L.length, null); tutorial.did('matter'); if (isOwner() || lookBusy || W.encounter) return; lookBusy = true;
    var k = SYS.kit(me()), last = (((k.study || {}).mAt) || {})[o.id], done = last && Math.hypot(last[0] - o.x, last[1] - o.z) < 5, r = done || o.know >= 40 ? null : await call('study', { what: 'matter', id: o.id, x: o.x, z: o.z }, true); lookBusy = false;
    if (H.look && lookAt) { var o2 = W.matter.look().filter(function (q) { return q.id === o.id; })[0]; if (o2) drawLook(o2, L.length, r ? '+' + r.gain + ' ' + noteName(o.id).toLowerCase() : o.know >= 40 ? 'Looking has no more to teach you. Use it.' : done ? 'You have looked at this one. Find some more a few steps away.' : null); }
  }
  function drawLook(o, n, note) {
    if (H.look) H.look.remove(); clearTimeout(lookT); var hid = o.facts.filter(function (f) { return o.know < f[0]; });
    H.look = h('div', { class: 'h-look' }, h('small', null, window.ELY_MATTER.MAT[o.id].name + ' ' + Math.floor(o.know)), h('b', null, o.name), h('ul', null, o.facts.filter(function (f) { return o.know >= f[0]; }).map(function (f) { return h('li', null, f[1]); })),
      hid.length ? h('p', null, hid.length + ' more to see; the next at ' + hid[0][0]) : null, note ? h('em', null, note) : null, n > 1 ? h('button', { class: 'linkish', onclick: lookClose }, phone ? 'look at something else' : 'U: something else here') : null);
    document.getElementById('hud').append(H.look); lookT = setTimeout(function () { if (H.look) { H.look.remove(); H.look = null; } }, 14000);
  }
  setInterval(function () { if (!H.look || !W || !lookAt) return; var s = W.state; if (Math.hypot(lookAt.x - s.x, lookAt.z - s.z) > 4) { H.look.remove(); H.look = null; } }, 400);
  setInterval(function () { var hud = document.getElementById('hud'); if (!phone || !hud || hud.hidden || !W || !W.matter) return; var menu = hud.querySelector('.h-menu'); if (menu && !menu.querySelector('.h-btn.look')) menu.append(h('button', { class: 'h-btn look', title: 'Look closely (U)', onclick: lookClose }, h('span', null, '◉'), h('small', null, 'Look'))); }, 1500);
  function wokeUp(name) { (function ask() { if (document.querySelector('.sysw, .sg, .fk') || !H.dialog.hidden || (W && W.encounter)) return setTimeout(ask, 900); if (window.ELY_SOUND) window.ELY_SOUND.play('system'); banner(name, 'The God of Games has left it in your soul. It is with your other skills.', 'win'); })(); }
  function studyView() {
    tutorial.did('notes');
    var B = window.ELY_BODY, m = me(), lib = atLibrary(), row = function (id, name, v, what, extra, book) {
      return h('li', { class: 'st-row' }, h('div', null, h('b', null, name), h('small', null, what)), h('div', { class: 'st-bar' }, h('i', { style: { width: v + '%' } }), h('span', null, Math.floor(v))), extra,
        book && !isOwner() ? h('button', { class: 'mini st-read', 'data-b': id, disabled: !lib || v >= B.BOOK_CAP, title: !lib ? 'The books are in the Library' : v >= B.BOOK_CAP ? 'Read. The rest is practice.' : '', onclick: function () { readBook(id); } }, v >= B.BOOK_CAP ? 'read' : 'read on it') : null); };
    var SC = SYS.schoolsOf(m), mag = isOwner() ? null : h('section', { class: 'card' }, h('h3', null, 'Your magic'), h('p', { class: 'note' }, 'You were born with one kind. Casting makes it stronger.'),
      h('ul', { class: 'masts' }, SC.map(function (s) { var v = (m.masteries || {})[s] || 0; return h('li', { style: { '--c': D.schools[s].c } }, h('span', null, D.schools[s].g + ' ' + s), X.bar(v, 1000), h('b', null, fmt(v))); })), h('p', { class: 'note' }, SC.map(function (s) { return s + ' is ' + window.ELY_FIELD.plain(me(), s) + '.'; }).join(' ') + ' Force, heat and light answer every soul. The ones that are not yours cost four times the mana and land half as hard.', PHYS.turned(m) ? h('b', null, ' You are a deviant: you take ' + PHYS.TAKEN[PHYS.turned(m)][0] + ' in, and can never give it out.') : null), X.soulControl());
    var later = isOwner() ? null : h('section', { class: 'card' }, h('h3', null, 'Magic that has to be learnt'), h('p', { class: 'note' }, 'Force, heat and light come to a soul by themselves, and to the mer-folk, charge. These do not: one you work out by sitting still, one grows out of it, and the others somebody has to teach you.'), h('ul', { class: 'st-list' }, Object.keys(D.later).map(function (s) { var op = PHYS.opened(m, s), L = D.later[s]; return h('li', { class: 'st-row later' + (op.ok ? ' on' : '') }, h('div', null, h('b', { style: { color: D.schools[s].c } }, D.schools[s].g + ' ' + s), h('small', null, L.why)), h('div', { class: 'st-need' }, op.ok ? h('span', { class: 'ok' }, 'open') : op.need.map(function (n) { return h('span', null, n.name + ' ', h('b', null, n.who || n.have + ' / ' + n.lv)); }), op.training ? h('span', { class: 'ok' }, 'you may practise it, on yourself') : null, s === 'Manipulation' && !op.ok && !op.training ? h('button', { class: 'mini', onclick: sit, disabled: !window.ELY_TECH.knows(m, 'sense-mana'), title: window.ELY_TECH.knows(m, 'sense-mana') ? '' : 'You need Sense mana first. The Archivist teaches it, in the Library' }, 'Sit and meditate') : null)); }).concat([h('li', { class: 'st-row later' }, h('div', null, h('b', { style: { color: 'var(--mute)' } }, 'Spatial'), h('small', null, 'Closed to everyone. Nobody has learnt it and come back.')), h('div', { class: 'st-need' }, h('span', null, 'sealed')))])));
    return h('div', { class: 'stack' }, isOwner() ? null : h('section', { class: 'card' }, h('h3', null, 'Why it works'), PIC.scene('understand'), h('div', { class: 'why-list' }, Object.keys(B.FIELDS).filter(function (f) { return B.FIELDS[f].mechs.some(function (q) { return PHYS.MECH[q] && PHYS.MECH[q].schools.some(function (s) { return PHYS.opened(m, s).ok; }); }); }).map(function (f) { return whyBox(f); }))), mag, later,
      h('section', { class: 'card' }, h('h3', null, 'What you understand'), h('p', { class: 'note' }, 'The higher the number, the more of your mana ends up in the spell instead of being wasted. Books take you to ' + B.BOOK_CAP + ', and casting past that, as far as you know why it works.' + (lib ? '' : ' The books are in the Library, in the City.')),
        h('ul', { class: 'st-list' }, Object.keys(B.FIELDS).map(function (f) { return row(f, B.FIELDS[f].name, B.field(m, f), B.FIELDS[f].what, null, true); }))),
      window.ELY_MATTER ? h('section', { class: 'card' }, h('h3', null, 'What the world is made of'), h('p', { class: 'note' }, 'Everything out there is matter with its own numbers, and it does what matter does whether you understand it or not. Understanding shows you those numbers, lets a spell ask something of it, and decides how much of the cast goes where you meant. Look closely (U) at different pieces of it, read, and use it.'),
        h('ul', { class: 'st-list' }, window.ELY_MATTER.IDS.map(function (id) { var x = window.ELY_MATTER.MAT[id], v = window.ELY_MATTER.know(m, id); return row(id, x.name, v, x.what + (v < x.need ? ' · a spell can use it from ' + x.need : ''), null, true); }))) : null,
      h('section', { class: 'card' }, h('h3', null, 'Aim'), h('p', { class: 'note' }, 'Placing a blow is a skill of its own. Every blow you throw trains it, at foes or at the posts in the yard; aimed ones train it more. At first you can only swing at the body.'),
        h('ul', { class: 'st-list' }, [row('aim', 'Aim', B.aimSkill(m), 'knees at 3, the head at ' + B.aimNeed({ size: 0.42 }) + ', a heart at ' + B.aimNeed({ size: 0.3 }) + ', eyes at ' + B.aimNeed({ size: 0.2 }) + ', a brain at ' + B.aimNeed({ size: 0.17 }))])),
      h('section', { class: 'card' }, h('h3', null, 'Anatomy'), h('p', { class: 'note' }, 'Aim with V once a foe is your target. You can only aim at what you know is there. Study the fallen (E beside a body), and strike where you mean to. A spell can name an organ: it needs this knowledge, and a grip fine enough to hold it.'),
        h('ul', { class: 'st-list' }, Object.keys(B.FAMS).map(function (f) { var A = B.anatomy(m, f);
          return row(f, B.FAMS[f], A, '', h('div', { class: 'st-parts' }, B.PARTS[f].map(function (p) { return A >= p.need ? h('span', { class: 'chip ok', title: '×' + p.mult + ' harm' }, p.name + ' ×' + p.mult) : h('span', { class: 'chip' }, '? at ' + p.need); })), f === 'humanoid'); }))),
      h('section', { class: 'card' }, h('h3', null, 'The Codex'), h('p', { class: 'note' }, 'What is known about this world. Entries open as you rise, or where their words are carved.'), h('button', { class: 'btn ghost', onclick: function () { openStatus('codex'); } }, 'Read the Codex')));
  }

  /* ───────────── speak a spell: any spell, in your own words, priced by physics ───────────── */
  /* ───────────── how you move: chosen in a few taps, kept on this device ───────────── */
  function titlesCard() { var L = SYS.kit(me()).titles || [], BS = window.ELY_BEASTS; if (!L.length || !BS) return null; return h('section', { class: 'card' }, h('h3', null, 'Titles'), h('ul', { class: 'rl-news' }, L.map(function (t) { return h('li', null, h('b', null, t.name), h('small', null, (BS.worth(t) ? ' ' + BS.worth(t) : '')), BS.WHY[t.id] ? h('div', { class: 'note' }, BS.WHY[t.id]) : null); }))); }
  var moved = null;
  function askMove() { if (localStorage.getItem('ely.ctl') || isOwner()) return Promise.resolve(); return new Promise(function (res) { moved = res; controlsCard(true); }); } // asked before the first step, not after it
  function closeCtl() { H.ctl.hidden = true; if (moved) { var f = moved; moved = null; if (!localStorage.getItem('ely.ctl')) W.setControls({}); f(); } if ((!panel || panel.hidden) && H.dialog.hidden && H.spell.hidden) W && W.pause(false); }
  function controlsCard(first) {
    if (!W) return; W.pause(true); H.ctl.hidden = false; if (H.hint) H.hint.classList.add('gone');
    var c = W.controls;
    function row(label, key, opts, note) {
      return h('div', { class: 'c-row' }, h('span', { class: 'c-l' }, label), h('div', { class: 'c-seg' }, opts.map(function (o) {
        return h('button', { type: 'button', class: c[key] === o[0] ? 'on' : '', title: o[2] || '', onclick: function () { var x = {}; x[key] = o[0]; W.setControls(x); c = W.controls; draw(); } }, o[1]);
      })), note ? h('small', { class: 'c-n' }, note) : null);
    }
    function draw() {
      H.ctl.innerHTML = '';
      H.ctl.append(h('div', { class: 's-head' }, h('b', null, 'How you move'), h('button', { class: 'linkish', onclick: closeCtl }, 'close')),
        row('Running', 'run', phone ? [['hold', 'Push the stick far'], ['always', 'Always run']] : [['hold', 'Hold Shift'], ['toggle', 'Shift switches'], ['always', 'Always (Shift walks)']]),
        row('In a fight', 'focus', [[false, 'Look freely'], [true, 'Eyes stay on the foe']], phone ? '' : 'L, or the mouse wheel button, switches at any time'),
        row('When you swing at nothing', 'face', [[true, 'Turn me to the foe beside me'], [false, 'Swing where I look']]),
        row('Looking up', 'invertY', [[false, 'Normal'], [true, 'Inverted']]),
        h('div', { class: 'c-row' }, h('span', { class: 'c-l' }, 'You see from'), h('div', { class: 'c-seg' }, [[false, 'Over your shoulder'], [true, 'Your own eyes']].map(function (o) { return h('button', { type: 'button', class: W.eyes === o[0] ? 'on' : '', onclick: function () { if (W.eyes !== o[0]) W.swapView(); draw(); } }, o[1]); })), phone ? null : h('small', { class: 'c-n' }, 'The mouse wheel moves the camera in and out. ` switches at any time')),
        h('div', { class: 's-btns' }, h('button', { class: 'btn big', onclick: function () { W.setControls({}); closeCtl(); } }, 'Done')));
    }
    draw();
  }
  /* the practice space: a glade shut off from the world, where every change you make to a weave is shown to you at once */
  var studioBusy = false;
  async function openStudio() {
    if (!W || !W.studio || studioBusy) return; if (W.studio.on) return leaveStudio(); if (W.encounter) return toast('Not in a fight.'); if (window.ELY_SAGA && window.ELY_SAGA.on) return; if (W.player.dead) return;
    studioBusy = true; closeSpell(); closePanel(); await curtainDown('Somewhere quiet, where nothing stays broken.'); try { W.studio.enter(); document.documentElement.classList.add('in-studio'); spellBar(); } catch (e) { console.error(e); } await curtainUp(); studioBusy = false;
  }
  async function leaveStudio() { if (!W || !W.studio.on || studioBusy) return; studioBusy = true; await curtainDown('Back.'); W.studio.leave(); document.documentElement.classList.remove('in-studio'); H.spell.classList.remove('dock'); closeSpell(); await curtainUp(); studioBusy = false; }
  function closeSpell() { if (W && W.studio && W.studio.on) { if (H.spell.contains(document.activeElement)) document.activeElement.blur(); return; } if (H.spell.contains(document.activeElement)) document.activeElement.blur(); H.spell.hidden = true; if ((!panel || panel.hidden) && H.dialog.hidden) W && W.pause(false); }
  /* v8: weave. You describe what your soul physically does; the description becomes the spell. No list, no presets:
     PHYS.parse reads the mechanism and the numbers, every number stays editable, and PHYS.check prices it in joules
     (from your soul's store), the time it takes to gather (your conversion rate) and how far you can steer it (control). */
  var LAY = window.ELY_LAY;
  var weaveText = '', weaveR = null, weaveMeta = null, weaveEdit = -1, weaveOpen = false;
  var FIELD_UNIT = { mass: 'kg', dT: 'K', speed: 'm/s', force: 'N', travel: 'm', power: 'W', duration: 's', share: '%', soul: '%', absorb: 'J', distance: 'm' };
  /* the book of skills: what anyone has made, so that no one has to work the same thing out twice */
  var book = [], bookAt = 0;
  async function openBook() { if (Date.now() - bookAt < 60000 || !X.realm().book) return; bookAt = Date.now(); try { book = await X.realm().book(); } catch (e) {} }
  function addPage(p) { if (p && p.kind) book = book.filter(function (e) { return e.kind !== p.kind; }).concat([p]); }
  /* practice: what you weave by hand is counted, and what you have done often enough is yours */
  var wovenAt = {}, wovenOut = {}, keeping = false;
  function wove(o) { var WV = window.ELY_WEAVE; if (!WV || isOwner() || !o.recipe) return; var id = WV.kind(o.recipe); wovenAt[id] = o; if (o.fight) return; var q = wovenOut[id] = wovenOut[id] || { recipe: o.recipe, n: 0 }; q.n++; var nd = WV.need(o.recipe), dn = Math.floor(WV.done(me(), o.recipe)) + q.n; if (dn < nd && !(SYS.kit(me()).forged || []).some(function (x) { return x.recipe && WV.kind(x.recipe) === id; })) toast((o.name || 'That') + ': ' + dn + ' of ' + nd + '. At ' + nd + ' it goes on your bar.'); }
  function evolveNews() { var WV = window.ELY_WEAVE, k = SYS.kit(me()); (k.forged || []).forEach(function (f, i) { if (!f.recipe) return; var lv = (k.sk['f:' + i] || {}).lv || 1, e = WV.evolve(f, lv), key = 'ely.evo.' + me().id + '.' + f.name + '.' + e.tier; if (!e.can || e.full) return; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch (x) {} toast('“' + f.name + '” is ready to become ' + e.next + '. Press F and pick it.'); }); }
  setInterval(async function () {
    var WV = window.ELY_WEAVE; if (!W || !me() || isOwner() || !WV || keeping || W.encounter) return; keeping = true;
    try {
      var L = Object.keys(wovenOut).map(function (x) { return wovenOut[x]; }); if (L.length) { wovenOut = {}; await call('wove', { list: L.slice(0, 6) }, true); }
      for (var id in wovenAt) { var o = wovenAt[id], f = SYS.kit(me()).forged || []; if (f.some(function (x) { return x.recipe && WV.kind(x.recipe) === id; })) { delete wovenAt[id]; continue; } if (WV.done(me(), o.recipe) < WV.need(o.recipe)) continue; delete wovenAt[id]; if (f.length >= SYS.slots(me())) { toast('“' + o.name + '” is yours, but you hold ' + f.length + ' skills already. Forget one under Status, Skills, then cast it again.', 'bad'); continue; } var r = await call('bind', { name: o.name, text: o.text, recipe: o.recipe }, true); if (r && r.spell) { refreshBar(); banner('It is yours', o.name + ' is on your bar', 'win'); } }
      evolveNews();
    } finally { keeping = false; }
  }, 2600);
  /* v32: why it works. One question at a time about a kind of magic; a true answer in your own words is yours for good, and raises how far practice can take you */
  function whyBox(f, open) {
    var I = window.ELY_INSIGHT, B = window.ELY_BODY; if (!I || !f || isOwner() || !I.IDEAS[f]) return null; var n = I.next(me(), f), have = I.has(me(), f), box = h('div', { class: 'why-box' });
    box.append(h('div', { class: 'why-head' }, PIC('brain', 24), h('b', null, B.FIELDS[f].name), h('span', { class: 'why-dots', title: have.length + ' of ' + I.IDEAS[f].length + ' ideas understood' }, I.IDEAS[f].map(function (x) { return h('i', { class: have.indexOf(x[0]) >= 0 ? 'on' : '', title: have.indexOf(x[0]) >= 0 ? x[2] : '' }); })), h('small', null, 'practice can take you to ' + I.cap(me(), f) + ' (now ' + Math.floor(B.field(me(), f)) + ')')));
    if (!n) { box.append(h('p', { class: 'why-q' }, 'You understand this as well as anybody does.')); return box; }
    var out = h('p', { class: 'why-out', 'aria-live': 'polite' }), inp = h('input', { maxlength: 300, placeholder: 'Say why, in your own words', 'aria-label': n[1] }), busyW = false, form = h('form', { class: 'why-form', onsubmit: async function (e) {
      e.preventDefault(); if (busyW || inp.value.trim().length < 6) return; busyW = true; inp.disabled = true; out.textContent = '…'; var r = await call('why', { f: f, text: inp.value.trim() }); busyW = false; inp.disabled = false; if (!r) { out.textContent = ''; return; }
      if (!r.got.length) { out.textContent = 'Not quite. ' + r.nudge; inp.focus(); inp.select(); return; } if (window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 3 }); if (W) refreshBar();
      var nb = whyBox(f, true); nb.prepend(h('p', { class: 'why-got' }, PIC('rank', 20), h('span', null, r.truths.join(' ')))); box.replaceWith(nb);
    } }, inp, h('button', { class: 'btn' }, 'Say it'));
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') inp.blur(); }); box.append(h('p', { class: 'why-q' }, n[1]), form, out); return box;
  }
  /* a model that reads what you wrote, when the realm has one. Until it answers, and whenever it cannot, the plain reader stands */
  var MIND = { off: 0, miss: 0 };
  function spellBar() {
    if (!W) return; var WV = window.ELY_WEAVE;
    var ST = W.studio && W.studio.on ? W.studio : null; H.spell.classList.toggle('dock', !!ST); W.pause(!ST); H.spell.hidden = false; H.spell.innerHTML = ''; openBook().then(function () { if (!H.spell.hidden && !weaveText.trim() && !weaveR) draw(); });
    var ta = h('textarea', { class: 's-text', rows: 2, placeholder: 'Say what happens, in your own words. “Three spears of fire from the sky.”' });
    ta.value = weaveText;
    var read = h('div', { class: 'w-read' }), res = h('div', { class: 'w-res' }), btns = h('div', { class: 's-btns' }), ck = null, tm = 0;
    function reread() { weaveText = ta.value; weaveMeta = weaveText.trim() ? WV.read(me(), weaveText) : null; var hit = weaveMeta && WV.find(book, weaveText); if (hit && weaveMeta.none) take(hit); else if (hit && WV.kind(weaveMeta.recipe) !== hit.kind) weaveMeta.other = hit; weaveR = weaveMeta && weaveMeta.recipe; draw(); }
    var mt = 0, asked = '', reading = null, think = h('p', { class: 'w-think', hidden: true }, PIC('brain', 18), h('span', null, 'working out what you mean…'));
    function consider(now) { // ask it, once you have stopped typing
      clearTimeout(mt); var t = ta.value.trim(); if (MIND.off || t.split(/\s+/).length < 3 || t === asked) return reading; if (!now) { mt = setTimeout(function () { consider(true); }, 1300); return null; }
      asked = t; think.hidden = false; return (reading = (async function () { var r = await call('read', { text: t }, true); if (r && r.off || !r && ++MIND.miss > 1) MIND.off = 1; if (asked === t) { think.hidden = true; reading = null; }
        if (ta.value.trim() !== t || !r || !r.recipe && !r.note) return; if (r.recipe || !weaveR) { weaveMeta = { recipe: r.recipe || null, cannot: [], idle: [], none: !r.recipe, means: r.means, note: r.note }; weaveR = weaveMeta.recipe; } else weaveMeta.note = r.note; draw(); })());
    }
    ta.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(function () { reread(); consider(); }, 250); });
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); clearTimeout(tm); if (weaveText !== ta.value) reread(); var go = function () { if (ck && ck.ok && !blocked()) castIt(); }, w = consider(true); if (w) Promise.race([w, wait(7000)]).then(go); else go(); } if (e.key === 'Escape') closeSpell(); });
    function take(e) { weaveMeta = { recipe: WV.fit(me(), e), cannot: [], idle: [], none: false }; weaveR = weaveMeta.recipe; }
    function blocked() { return !!(weaveMeta && (weaveMeta.cannot.length || weaveMeta.none)); }
    function parts() { return WV.parts(weaveR); }
    function setParts(L) { if (!L.length) { weaveR = null; } else { L = L.map(function (p) { p = Object.assign({}, p); delete p.then; return p; }); weaveR = L[0]; if (L.length > 1) weaveR.then = L.slice(1); } if (weaveMeta) { weaveMeta.recipe = weaveR; weaveMeta.none = !weaveR; } draw(); }
    function choose(label, p, key, opts, dflt) { return h('label', null, h('span', null, label), h('select', { onchange: function (e) { var v = e.target.value; if (v === '' || v === dflt) delete p[key]; else p[key] = /^-?[\d.]+$/.test(v) ? +v : v; result(); redraw(); } }, opts.map(function (o) { return h('option', { value: o[0], selected: String(p[key] == null ? dflt : p[key]) === String(o[0]) }, o[1]); }))); }
    function kinds(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); }
    var tells = [], benches = [], lateT = 0; function later() { clearTimeout(lateT); lateT = setTimeout(function () { result(); redraw(); }, 140); }
    var isWork = function (p) { return window.ELY_WORK.is(p); };
    function bench(p, i, all) { // v34: matter and fire are shaped with your hands
      var T = W.target, big = T && T.fam && T.fam !== 'humanoid', b = h('b', null, WV.tell(p, me())), d = T ? Math.hypot(T.pos.x - W.player.pos.x, T.pos.z - W.player.pos.z) : 7, B = window.ELY_BENCH.make(p, { me: me, dist: d, foe: T ? { H: T.H || 1.7, mass: T.mass || 70, beast: big && T.fam !== 'ents' } : ST ? { H: 1.8, mass: 70 } : null, changed: later, redo: function () { draw(); } }); tells.push({ p: p, b: b, c: null }); benches.push(B);
      return h('div', { class: 'w-part w-bench' }, h('div', { class: 'w-tell' }, b), all.length > 1 ? h('button', { class: 'linkish', onclick: function () { var L = parts().slice(); L.splice(i, 1); setParts(L); } }, 'remove') : null, B.el);
    }
    function redraw() { tells.forEach(function (t) { t.b.textContent = WV.tell(t.p, me()); if (t.c) t.c.textContent = LAY.costs(me(), t.p); }); }
    function card(p, i, all) {
      var lay = LAY && LAY.el(p), m = PHYS.MECH[p.mech] || {}, b = h('b', null, WV.tell(p, me())), price = lay ? h('small', { class: 'w-price' }, LAY.costs(me(), p)) : null, flying = !p.on && !m.self && !/^(disrupt|drain|pact|purge)$/.test(p.mech); tells.push({ p: p, b: b, c: price });
      var more = h('div', { class: 'w-fields', hidden: !weaveOpen },
        h('label', null, h('span', null, 'what'), h('select', { onchange: function (e) { var L = parts().slice(), q = PHYS.parse(me(), WV.STUFF[e.target.value] || e.target.value), n = Object.assign({}, WV.shape(p)); ['dir', 'leap'].forEach(function (x) { delete n[x]; }); q = Object.assign({}, WV.parts(q)[0], n); if (q.mech !== e.target.value) q = Object.assign(MK(e.target.value), n); L[i] = q; setParts(L); } }, Object.keys(PHYS.MECH).filter(function (k) { return p.mech === k || PHYS.MECH[k].schools.some(function (s) { return PHYS.opened(me(), s).ok; }); }).map(function (k) { return h('option', { value: k, selected: p.mech === k }, PHYS.MECH[k].name); }))),
        lay ? choose('where', p, 'at', kinds(LAY.AT), 'me') : null, lay && lay.id === 'force' ? choose('it', p, 'way', [['', 'carries your movements']].concat(kinds(LAY.WAY)), '') : null, lay && lay.id === 'dark' ? choose('until', p, 'full', [[0, 'the time is up'], [1, 'my mana is full']], 0) : null,
        flying && !(p.mech === 'press' && !p.form) ? choose('shape', p, 'form', [['', 'plain']].concat(kinds(WV.FORMS)), '') : null, flying && p.mech === 'press' ? choose('pushes', p, 'dir', kinds(WV.DIR), 'away') : null,
        flying ? choose('how many', p, 'n', [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].concat(p.n && [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].indexOf(p.n) < 0 ? [p.n] : []).map(function (x) { return [x, String(x)]; }), 1) : null, flying ? choose('from', p, 'from', kinds(WV.FROM), 'hand') : null, flying ? choose('travels', p, 'path', kinds(WV.PATH), 'straight') : null,
        flying ? choose('size', p, 'size', [[0.5, 'tiny'], [0.7, 'small'], [1, 'as it is'], [1.6, 'big'], [2.4, 'huge']], 1) : null, flying ? choose('pace', p, 'pace', [[0.5, 'slow'], [1, 'as it is'], [1.7, 'fast']], 1) : null, flying ? choose('on landing', p, 'boom', [[0, 'nothing more'], [1, 'it bursts']], 0) : null, p.mech === 'haste' ? choose('leap', p, 'leap', [['', 'no, run faster']].concat(kinds(WV.LEAP)), '') : null,
        i ? choose('starts', p, 'wait', [[0, 'with the last'], [0.45, 'just after'], [1, '1 s later'], [2, '2 s later'], [3, '3 s later']].concat(p.wait && [0.45, 1, 2, 3].indexOf(p.wait) < 0 ? [[p.wait, p.wait + ' s later']] : []), 0) : null, flying ? h('label', null, h('span', null, 'colour'), h('input', { type: 'color', value: p.col || '#ffffff', oninput: function (e) { p.col = e.target.value; } })) : null,
        /^(heat|cool|current|light|press|launch)$/.test(p.mech) ? choose('acts on', p, 'on', [['', 'them'], ['ground', 'the ground'], ['stone', 'a loose rock'], ['water', 'water'], ['wood', 'fallen wood'], ['tree', 'a standing tree'], ['grass', 'dry growth']], '') : null,
        (m.fields || []).concat(m.self ? [] : ['distance']).map(function (k) { var inp = h('input', { type: 'number', step: 'any', value: p[k] != null ? p[k] : '', onchange: function () { p[k] = +inp.value; result(); redraw(); }, onkeydown: function (e) { e.stopPropagation(); } }); return h('label', null, h('span', null, (PHYS.FIELDS[k] || {}).label || k), inp, h('em', null, FIELD_UNIT[k] || '')); }));
      return h('div', { class: 'w-part' }, PIC(p.made === 'ice' ? 'cold' : MECHPIC[p.mech] || 'spell', 28), h('div', { class: 'w-tell' }, b, price), all.length > 1 || weaveOpen ? h('button', { class: 'linkish', title: 'Take this part out', onclick: function () { var L = parts().slice(); L.splice(i, 1); setParts(L); } }, 'remove') : null, more);
    }
    function MK(mech) { var r = PHYS.defaults(me(), mech); return r; }
    function draw() {
      benches.forEach(function (b) { b.stop(); }); benches = []; H.spell.classList.remove('bench'); read.innerHTML = ''; tells = []; res.innerHTML = ''; btns.innerHTML = ''; ck = null; if (!weaveMeta && !weaveR) { shelf(); return; }
      if (weaveMeta) weaveMeta.cannot.forEach(function (x) { read.append(h('p', { class: 's-why' }, h('b', null, '“' + x.w + '” '), x.why)); });
      if (weaveMeta && weaveMeta.means) read.append(h('p', { class: 'w-means' }, PIC('brain', 20), h('span', null, weaveMeta.means))); if (weaveMeta && weaveMeta.note) read.append(h('p', { class: 'w-note' }, weaveMeta.note));
      if (!weaveR) { if (weaveMeta && weaveMeta.note) return void read.append(ideas()); read.append(h('p', { class: 's-why' }, weaveMeta && weaveMeta.cannot.length ? 'There is nothing else in it to cast.' : 'I do not know what this should do. Say what it is (fire, ice, stone, lightning, light, force, mana) and where it goes: at them, into their soul, all round you, in your weapon, in your body.')); if (weaveMeta && weaveMeta.idle.length) idle(); if (weaveMeta && !weaveMeta.cannot.length) read.append(ideas()); return; }
      var L = parts(); if (L[0].then !== undefined) L = [L[0]].concat(L[0].then); L.forEach(function (p, i) { read.append(isWork(p) && window.ELY_BENCH ? bench(p, i, L) : card(p, i, L)); }); H.spell.classList.toggle('bench', benches.length > 0);
      read.append(h('div', { class: 'w-more' }, L.every(isWork) ? null : h('button', { class: 'linkish', onclick: function () { weaveOpen = !weaveOpen; draw(); } }, weaveOpen ? 'hide the details' : 'shape it by hand'), L.length < WV.MAXP ? h('button', { class: 'linkish', onclick: function () { setParts(parts().concat([Object.assign(MK(L.every(isWork) ? 'work' : 'heat'), { wait: 0.45 })])); } }, 'and then something else') : null));
      body(); if (weaveMeta && weaveMeta.guess) read.append(h('p', { class: 'w-idle' }, weaveMeta.guess)); if (weaveMeta && weaveMeta.idle.length) idle(); var pg = WV.inBook(book, weaveR), ot = weaveMeta && weaveMeta.other;
      if (pg) read.append(h('p', { class: 'w-idle' }, 'In the book as “' + pg.name + '”, first made by ' + pg.by + (pg.n > 1 ? ', and by ' + (pg.n - 1) + ' since' : '') + '.'));
      if (ot) read.append(h('p', { class: 'w-idle' }, 'In the book, “' + ot.name + '” by ' + ot.by + ' was made with these words, and does something else. ', h('button', { class: 'linkish', onclick: function () { take(ot); draw(); } }, 'use theirs')));
      result();
    }
    function body() { // how you move with it: read from the words, or chosen
      var L = WV.gestures({ recipe: weaveR, text: weaveText }), told = (weaveText.match(/\(moving: (\w+)\)/) || [])[1] || '', say = L.map(function (g) { return WV.gesture[g.id]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', then ');
      read.append(h('div', { class: 'w-body' }, h('span', null, 'You move with it: ', h('em', null, say)), h('select', { 'aria-label': 'How you move', onchange: function (e) { weaveText = ta.value = WV.moving(ta.value, e.target.value); draw(); } }, [['', 'as it suits']].concat(Object.keys(WV.gesture).map(function (k) { return [k, WV.gesture[k]]; })).map(function (o) { return h('option', { value: o[0], selected: told === o[0] }, o[1]); }))));
    }
    function idle() { read.append(h('p', { class: 'w-idle' }, 'Ignored: ', weaveMeta.idle.slice(0, 8).map(function (w) { return h('s', null, w); }))); }
    function result() {
      res.innerHTML = ''; btns.innerHTML = ''; var x = PHYS.check(me(), weaveR, weaveText); ck = x; var f = x.use != null ? x.use : x.budget && isFinite(x.budget) ? x.E / x.budget : 0;
      var sl = h('input', { type: 'range', min: 2, max: 100, value: Math.round(Math.min(1, f) * 100), 'aria-label': 'How hard', oninput: function () { var k = +sl.value / 100 / Math.max(1e-6, f); parts().forEach(function (p) { if (p.mech !== 'pact') PHYS.scale(p, p.mech, k); for (var q in p) if (typeof p[q] === 'number' && PHYS.FIELDS[q]) p[q] = Number(p[q].toPrecision(3)); }); f = f * k; info(); redraw(); benches.forEach(function (b) { b.show(); b.again(); }); } });
      var box = h('div'), acts = h('div', { class: 's-btns' }); res.append(h('label', { class: 'w-hard' }, h('span', null, 'how much power'), sl), box); btns.append(acts);
      /* v44: what you need to know before you press it, in one line of drawings */
      function now(x) {
        var old = btns.querySelector('.w-now'); if (old) old.remove(); if (!x.ok || !x.spell) return; var sp = x.spell, st = SYS.stats(me()), P0 = parts()[0] || {}, T = W && W.target, dist = T && !T.dead ? Math.hypot(T.pos.x - W.player.pos.x, T.pos.z - W.player.pos.z) : 0, rg = PHYS.placed(P0) && !sp.self ? PHYS.reach(me(), sp.school) : 0, sd = WV.steady ? WV.steady(me(), weaveR) : null, L = [];
        var it = function (pic, t, title, bad) { L.push(h('span', { class: bad ? 'bad' : '', title: title }, PIC(pic, 20), t)); };
        var WK = window.ELY_WORK; if (WK && WK.is(P0) && WK.trial) try { var zt = WK.words(WK.trial(me(), P0, { dist: dist || 7, h: T && T.H || 1.75, mass: T && T.mass || 70 })).map(function (w) { return w[1]; }).join(' '), hu = (zt.match(/Hurts them for about (\d+)/) || [])[1], he = (zt.match(/Heals \w+ for about (\d+)/) || [])[1]; if (hu) it('hit', '~' + hu, 'About what it does to somebody your size and level'); if (he) it('life', '+' + he, 'About what it heals'); } catch (e) {}
        if (sp.gain) it('soul', '+' + sp.gain, 'Mana it gives you'); else if (sp.soul) it('heart', '−' + Math.round(sp.soul * 100) + '%', 'It costs some of your own life'); else it('wet', sp.mp + (isOwner() ? '' : ' of ' + Math.round(W && W.player ? W.player.mp : st.mp)), 'Mana it costs, of what you have now', !isOwner() && W && W.player && W.player.mp < sp.mp);
        it('clock', sp.castMs <= 150 ? 'at once' : (sp.castMs / 1000).toFixed(1) + ' s', 'How long it takes. Practice makes it quicker'); if (rg && isFinite(rg)) it('range', dist ? Math.round(dist) + ' of ' + Math.round(rg) + ' m' : Math.round(rg) + ' m', 'How far off they are, and how far your soul reaches', dist > rg);
        if (sd && !isOwner()) it(FEET[sd.step][0], ['stand still', 'walk', 'run', 'run, roll'][sd.step], FEET[sd.step][1] + (sd.left ? '. ' + sd.left + ' more casts and you can ' + FEET[sd.step + 1][2] : ''));
        var row = h('div', { class: 'w-now' }, L); if (sd && sd.left && !isOwner()) row.append(h('small', null, h('i', { class: 'w-st' }, h('i', { style: { width: Math.round(sd.k * 100) + '%' } })), sd.left + ' more: ' + FEET[sd.step + 1][2])); btns.prepend(row);
      }
      function info() {
        ck = x = PHYS.check(me(), weaveR, weaveText); box.innerHTML = ''; if (ST) preview(); acts.innerHTML = ''; var n = WV.sp(weaveR, me()), free = isOwner() ? Infinity : SYS.sp(me()).free, forged = SYS.kit(me()).forged || [], old = weaveEdit >= 0 && forged[weaveEdit], back = old ? +old.sp || 0 : 0, dn = WV.done(me(), weaveR), nd = WV.need(weaveR); if (old && WV.kind(old.recipe) === WV.kind(weaveR)) n = 0; if (isOwner()) n = 0;
        if (x.closed) { sl.disabled = true; box.append(h('p', { class: 's-why' }, x.why.join(' ')), h('button', { class: 'linkish', onclick: function () { closeSpell(); openStatus('study'); } }, 'what it asks for')); return; }
        box.append(h('div', { class: 'w-meter' + (f > 1.0001 ? ' over' : '') }, h('i', { style: 'width:' + Math.min(100, f * 100) + '%' }), h('span', null, Math.round(f * 100) + '% of your strongest cast')));
        var wasted = x.facts.filter(function (q) { return /holds the power at/.test(q); })[0]; if (x.ok && wasted) box.append(h('p', { class: 'note' }, wasted.replace(/^Part \d+ · /, ''))); if (!x.ok) box.append(h('p', { class: 's-why' }, x.why.join(' ')));
        box.append(h('details', { class: 'w-det' }, h('summary', null, 'the physics'), h('ul', { class: 'w-facts' }, x.facts.map(function (q) { return h('li', null, q); }))));
        now(x);
        if (x.ok && !blocked()) { acts.append(h('button', { class: 'btn big', onclick: castIt }, ST ? 'Show me' : 'Cast it'), h('button', { class: 'btn', disabled: n > 0 && n > free + back, title: 'A skill sits on your hotbar, grows with use and evolves', onclick: keepIt }, old ? 'Reshape “' + old.name + '”' + (n ? ' · ' + n + ' SP' : '') : n ? 'Have it as a skill now · ' + n + ' SP' : 'Keep it as a skill'));
          if (!old && !isOwner() && n) acts.append(h('div', { class: 'w-prac' }, h('div', { class: 'st-bar' }, h('i', { style: { width: dn / nd * 100 + '%' } }), h('span', null, Math.floor(dn) + ' of ' + nd)), h('small', { class: 'note' }, Math.ceil(nd - dn) + ' more and it goes on your bar'))); }
        else if (x.ok) acts.append(h('button', { class: 'btn big', onclick: function () { weaveMeta.cannot = []; draw(); } }, 'Leave that out')); else if (f > 1.0001) acts.append(h('button', { class: 'btn big', onclick: function () { sl.value = 90; sl.dispatchEvent(new Event('input')); } }, 'Make it small enough'));
      }
      info(); var wf = window.ELY_BODY.FIELD_OF[(parts()[0] || {}).mech], wb = !ST && whyBox(wf); if (wb) res.append(wb);
    }
    /* v34: begin with your hands instead of with words */
    function takeHold() {
      var K = window.ELY_WORK, tn = PHYS.turned(me()); if (!K) return null; var go = function (t, r) { return function () { weaveText = ta.value = t; weaveMeta = { recipe: null, cannot: [], idle: [], none: false }; weaveR = r(); weaveMeta.recipe = weaveR; draw(); }; };
      return h('div', { class: 'w-take' }, h('small', null, 'Or take hold of something, and shape it'), h('div', null, [['ground', 'the ground', 'dirt at them'], ['stone', 'stone', 'throw a stone'], ['water', 'water', 'throw water at them'], ['sand', 'sand', 'throw sand at them'], ['ice', 'ice', 'a ball of ice'], ['air', 'air', 'a gust of wind']].map(function (q) { var i = h('i', { style: { background: K.M[q[0]].col } }); return h('button', { type: 'button', onclick: go('', function () { return K.from(me(), q[2], {}); }) }, i, q[1]); }), tn ? null : h('button', { type: 'button', onclick: go('', function () { return WV.read(me(), 'I put my heat into their chest').recipe; }) }, h('i', { style: { background: K.M.flame.col } }), 'heat'), [['volt', 'lightning', '#bcd2ff', 'current', 'Electromagnetic'], ['ray', 'light', '#fff3cf', 'light', 'Electromagnetic'], ['push', 'force itself', '#e8eefb', 'press', 'Kinetic'], ['soul', 'their soul', '#9fdcff', 'mana', 'Manipulation'], ['mend', 'your own soul, to heal', '#7affc7', 'heal', 'Healing'], ['brew', 'acid or poison', K.M.acid.col, null, 'Chemistry']].filter(function (q) { return PHYS.opened(me(), q[4]).ok && (!tn || q[3] && PHYS.may(me(), q[3])) && (q[0] !== 'volt' || window.ELY_FIELD.charged(me())); }).map(function (q) { return h('button', { type: 'button', onclick: go('', function () { return q[3] ? window.ELY_FIELD.from(me(), '', { distance: 6 }, q[3]) : K.from(me(), 'I throw acid at them', { brew: 'acid' }); }) }, h('i', { style: { background: q[2] } }), q[1]); })));
    }
    function ideas() { // only what this soul can do now
      var ok = function (t) { if (/lightning/i.test(t) && !window.ELY_FIELD.charged(me())) return false; var r = WV.read(me(), t); return r.recipe && !r.cannot.length && PHYS.check(me(), r.recipe, t).ok; }, got = moveSpell(), G = PHYS.turned(me()) ? [['hit', 'Take', PHYS.examples(me()).slice(0, 4)], ['push', 'Push', ['I shove them away from me', 'I throw a stone at them', 'I kick dirt up into their eyes', 'I hold them in place']], ['move', got ? 'Move' : 'Move: make one of these first', ['I leap high into the air', 'I dash forward', 'I glide down slowly']], ['keep', 'Protect', ['A shield closes round me']]] : [['move', got ? 'Move' : 'Move: make one of these first', ['I leap high into the air', 'I dash forward', 'For 5 seconds I run faster', 'I leap backwards', 'I glide down slowly']], ['hit', 'Attack', ['I put my heat into their chest', 'Lightning jumps from my hand', 'A fence of lightning between us', 'A thin beam of blue light', 'I kick dirt up into their eyes', 'Three stones fly at them', 'A wave of cold rolls out of me', 'I push them away hard', 'Three spears of ice', 'I drive a chunk of mana into their soul', 'A spray of acid']], ['mana', 'Mana', ['I draw the manicules in the air into my soul', 'I drain their mana', 'I shake their soul', 'I pull their soul away from their body', 'I hold their soul still']], ['keep', 'Protect', ['A shield closes round me', 'A wall of stone rises in front of me', 'I draw my soul down into my body and hold it still', 'A flash of light blinds them', 'A picture of me stands to my left', 'I knock aside whatever comes at me']]];
      if (!PHYS.turned(me())) G.push(['bridge', 'Build', ['A bridge of stone', 'Stairs of force', 'Raise me up on a block of stone', 'A dome of ice around me']], ['trap', 'Wait for it', ['When something comes near, dust bursts up in its face', 'When something hits me, a ring of stone runs out from me', 'When I fall, I leap up', 'Hold a spear of ice until I call it']]);
      return h('div', { class: 'w-ideas' }, PIC.scene('reach'), takeHold(), h('p', { class: 'w-how' }, isOwner() ? null : h('span', { class: 'w-kind' }, ' Your kind of magic is ', h('b', null, SYS.schoolsOf(me()).map(function (s) { return s + ': ' + window.ELY_FIELD.plain(me(), s); }).join('; and ')), PHYS.turned(me()) ? '. But yours runs backwards: it takes that out of things, and makes mana of it. You can never do the opposite.' : '. Force, heat and light answer every soul; the ones that are not yours cost four times the mana and land half as hard. Raw mana, healing, chemistry and antimatter have to be learnt: C, Knowledge, says how.')), G.map(function (g) { var mine = SYS.schoolsOf(me()), own = function (t) { var m = PHYS.MECH[(WV.read(me(), t).recipe || {}).mech]; return m && m.schools.some(function (s) { return mine.indexOf(s) >= 0; }) ? 0 : 1; }, L = g[2].filter(ok).sort(function (a, b) { return g[0] === 'move' ? 0 : own(a) - own(b); }).slice(0, 4); return L.length ? h('div', { class: 'w-shelf ' + g[0] + (g[0] === 'move' && !got ? ' first' : '') }, h('small', null, g[1]), L.map(function (t) { return h('button', { class: 'chip', type: 'button', onclick: function () { ta.value = t; reread(); } }, PIC(MECHPIC[(WV.read(me(), t).recipe || {}).mech] || 'spell', 18), ' ' + t); })) : null; }));
    }
    function shelf() { // what you have made, to look at again or change
      var f = SYS.kit(me()).forged || [], mine = f.filter(function (s) { return s.recipe; }).map(function (s) { return WV.kind(s.recipe); }), L = book.filter(function (e) { return e && e.recipe && mine.indexOf(e.kind) < 0; }).sort(function (a, b) { return (b.n || 0) - (a.n || 0) || (b.at || 0) - (a.at || 0); }).slice(0, 14);
      read.append(ideas()); if (L.length) read.append(h('div', { class: 'w-shelf' }, h('small', null, 'made by others'), L.map(function (e) { return h('button', { class: 'chip', title: WV.parts(e.recipe).map(WV.tell).join(' '), onclick: function () { weaveEdit = -1; weaveText = e.name; ta.value = e.name; take(e); draw(); } }, e.name, h('small', null, ' ' + e.by)); }))); if (!f.length) return; read.prepend(h('div', { class: 'w-shelf' }, h('small', null, 'your skills'), f.map(function (s, i) { return h('button', { class: 'chip', onclick: function () { weaveEdit = i; weaveText = s.text || ''; ta.value = weaveText; weaveR = JSON.parse(JSON.stringify(s.recipe)); weaveMeta = { recipe: weaveR, cannot: [], idle: [], none: false }; draw(); grow(i); } }, s.name, h('small', null, ' ' + WV.TIERS[(s.evo || []).length] + ' ' + ((SYS.kit(me()).sk['f:' + i] || {}).lv || 1))); }))); }
    function grow(i) { // how a skill of yours may evolve
      var f = (SYS.kit(me()).forged || [])[i]; if (!f) return; var lv = (SYS.kit(me()).sk['f:' + i] || {}).lv || 1, e = WV.evolve(f, lv), free = isOwner() ? Infinity : SYS.sp(me()).free, box = h('div', { class: 'w-grow' }, h('b', null, f.name), h('small', null, ' ' + WV.TIERS[e.tier] + ' · level ' + lv + ((f.evo || []).length ? ' · ' + f.evo.map(function (x) { return WV.EVOS[x].name.toLowerCase(); }).join(', ') : ''))); read.prepend(box); if (e.full) { box.append(h('p', { class: 'note' }, 'It is as far as it goes.')); return; }
      if (!e.can) { box.append(h('p', { class: 'note' }, 'It can become ' + e.next + ' at level ' + e.at + ' with ' + e.sp + ' SP, or at level ' + e.self + ' by itself. Use it.')); return; }
      box.append(h('p', { class: 'note' }, 'Ready to become ' + e.next + '. ' + (e.sp ? 'Now, for ' + e.sp + ' SP (you have ' + free + '), or for nothing at level ' + e.self + '.' : 'You have used it enough: it costs nothing.')), h('div', { class: 's-btns' }, Object.keys(WV.EVOS).map(function (k) { return h('button', { class: 'btn', disabled: e.sp > 0 && e.sp > free, onclick: async function () { var r = await call('evolve', { i: i, to: k }); if (r) { refreshBar(); banner(r.tier, r.name + ' · ' + WV.EVOS[k].what, 'win'); closeSpell(); } } }, WV.EVOS[k].name, h('small', null, ' ' + WV.EVOS[k].what)); }))); }
    function nameOf() { var t = WV.moving(weaveText).trim().replace(/\s+/g, ' ').replace(/^i (will |would )?/i, ''); t = t.charAt(0).toUpperCase() + t.slice(1); return (t.length > 26 ? t.slice(0, 25) + '…' : t) || 'Spell'; }
    function keepIt() {
      var old = weaveEdit >= 0 && (SYS.kit(me()).forged || [])[weaveEdit], inp = h('input', { class: 's-name', maxlength: 40, value: old ? old.name : nameOf(), onkeydown: function (e) { e.stopPropagation(); if (e.key === 'Enter') go(); else if (e.key === 'Escape') result(); } });
      async function go() { var r = await call('bind', { name: inp.value.trim() || nameOf(), text: weaveText, recipe: ck.recipe, replace: old ? weaveEdit : undefined }); if (r && r.spell) { weaveEdit = -1; refreshBar(); banner(old ? 'Reshaped' : 'A skill of your own', r.spell.name, 'win'); if (moveSpell()) tutorial.did('move'); if (window.ELY_SAGA) window.ELY_SAGA.did('attempt'); tutorial.did('attempt'); if (ST) { weaveText = ''; weaveR = weaveMeta = null; ta.value = ''; draw(); } closeSpell(); } else if (r && r.why) toast(r.why, 'bad'); }
      btns.innerHTML = ''; btns.append(h('span', null, 'Call it '), inp, h('button', { class: 'btn big', onclick: go }, old ? 'Reshape it' : 'Make it'), h('button', { class: 'btn ghost', onclick: result }, 'back')); inp.focus(); inp.select();
    }
    /* in the space: shown again whenever it changes */
    var pv = 0; function preview(now, keep) { clearTimeout(pv); pv = setTimeout(function () { if (!ST || !ST.on || !ck || !ck.ok || blocked()) return; ST.show(PHYS.toSpell(nameOf(), weaveText, ck), keep); }, now ? 0 : 650); }
    function stage() {
      if (!ST) return null; var is = ST.is, tally = h('span', { class: 'w-tally' }), pick = function (label, key, opts) { return h('label', null, h('span', null, label), h('select', { onchange: function (e) { var o = {}; o[key] = key === 'rate' ? +e.target.value : e.target.value; ST.set(o); preview(true); } }, opts.map(function (o) { return h('option', { value: o[0], selected: String(is[key]) === String(o[0]) }, o[1]); }))); };
      var tk = setInterval(function () { if (!ST.on || !tally.isConnected && tally.dataset.was) return clearInterval(tk); if (tally.isConnected) tally.dataset.was = 1; var q = ST.is; tally.textContent = q.hits ? q.sum + ' harm in ' + q.hits + (q.hits === 1 ? ' hit' : ' hits') : 'nothing has landed yet'; }, 200);
      return h('div', { class: 'w-stage' }, h('div', { class: 'w-fields' }, pick('against', 'who', [['man', 'a man, 70 kg'], ['wolf', 'a wolf, 240 kg'], ['bird', 'a wyvern, 900 kg'], ['ent', 'an ent, 2.5 t']]), pick('it', 'does', [['stand', 'stands'], ['walk', 'walks about'], ['come', 'comes at you']]), pick('time', 'rate', [[1, 'as it is'], [0.4, 'slow'], [0.15, 'very slow']])), h('div', { class: 's-btns' }, h('button', { class: 'btn', onclick: function () { preview(true); } }, 'Show me again'), h('button', { class: 'btn ghost', title: 'Cast again without putting the glade back', onclick: function () { preview(true, true); } }, 'and again on top'), tally));
    }
    function castIt() {
      if (ST) return preview(true); if (!ck || !ck.ok || blocked()) return; if (window.ELY_SAGA) window.ELY_SAGA.did('attempt'); tutorial.did('attempt'); tutorial.did('improv'); if (parts().some(function (p) { return p.mech === 'haste'; })) tutorial.did('move');
      var sp = PHYS.toSpell(nameOf(), weaveText, ck); closeSpell(); W.castSpell(JSON.parse(JSON.stringify(sp)));
    }
    H.spell.append(h('div', { class: 's-head' }, h('b', null, 'Spell'), h('small', { class: 'note' }, ST ? ' nothing here costs or counts' : ''), h('button', { class: 'linkish', onclick: function () { weaveText = ''; weaveR = weaveMeta = null; weaveEdit = -1; ta.value = ''; draw(); ta.focus(); } }, 'clear'), ST ? h('button', { class: 'linkish', onclick: leaveStudio }, 'leave') : h('button', { class: 'linkish w-space', title: 'Try it where nothing counts (O)', onclick: openStudio }, 'practice space'), ST ? null : h('button', { class: 'linkish', onclick: closeSpell }, 'close')), ta, think, stage() || '', read, res, btns);
    draw(); setTimeout(function () { ta.focus(); }, 30);
  }

  /* ───────────── the lifting stones: physics you can feel ───────────── */
  function liftGame(s) {
    var idx = GEO.STONES.indexOf(GEO.STONES.filter(function (x) { return x.kg === s.kg; })[0]);
    var ring = h('div', { class: 'ring' }), target = h('div', { class: 'target' }), info = h('p', null, 'Press E, Space or tap when the ring meets the circle.');
    var g = GEO.g, work = s.kg * g * 0.9;
    showDialog('The ' + (s.kg >= 1000 ? s.kg / 1000 + ' t' : s.kg + ' kg') + ' stone', ['Raising it 0.9 m takes W = m·g·h = ' + fmtJ(work) + '. Your body gives what your might allows; a Kinetic soul can add what it converts.'], [['Leave', function () { done = true; closeDialog(); }, 'ghost']]);
    var arena = h('div', { class: 'drill small' }, target, ring); H.dialog.insertBefore(h('div', null, arena, info), H.dialog.lastChild);
    var t0 = performance.now(), period = 1100, done = false;
    function sc(now) { return 2.6 - 2.4 * (((now - t0) % period) / period); }
    (function fr(now) { if (done) return; ring.style.transform = 'translate(-50%,-50%) scale(' + sc(now) + ')'; requestAnimationFrame(fr); })(t0);
    async function hit() {
      if (done) return; done = true; removeEventListener('keydown', key);
      var acc = Math.max(0, 1 - Math.abs(sc(performance.now()) - 1) / 0.6);
      var r = await call('lift', { stone: idx, acc: acc });
      closeDialog(); if (!r) return;
      W.liftStone(s, r.ok); tutorial.did('lift');
      banner(r.ok ? 'Lifted' : 'It will not move', 'you can lift ' + fmt(r.kg) + ' kg (body ' + fmt(r.body) + (r.magic ? ', Kinetic ' + fmt(r.magic) : '') + ')' + (r.ok ? ' · ' + fmtJ(r.work) + ' of work' : '') + (r.record ? ' · a new best' : ''), r.ok ? 'win' : '');
    }
    function key(e) { if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); hit(); } }
    arena.addEventListener('pointerdown', hit); setTimeout(function () { addEventListener('keydown', key); }, 150);
  }
  /* ───────────── panels: the status sheet, the guild, the map ───────────── */
  function openPanel(v, title, tabs, cur, body) {
    panel = document.getElementById('panel'); var oldB = panel.querySelector('.p-body'), keepAt = !panel.hidden && oldB && panel.dataset.v === v && panel.dataset.t === (cur || '') ? oldB.scrollTop : 0; panel.hidden = false; panel.dataset.v = v; panel.dataset.t = cur || '';
    if (!H.ctl.hidden) closeCtl(); if (!H.spell.hidden) closeSpell(); W && W.pause(true);
    panel.innerHTML = '';
    var head = h('header', { class: 'p-head' }, h('h2', null, title),
      tabs ? h('nav', { class: 'p-tabs' }, tabs.map(function (t) { return h('button', { class: (t[0] === cur ? 'on' : '') + (t[2] ? ' locked' : ''), title: t[2] || '', onclick: function () { t[3] ? t[3]() : null; } }, t[1]); })) : null,
      h('button', { class: 'p-close', 'aria-label': 'Close', onclick: closePanel }, '×'));
    var wrap = h('div', { class: 'p-body' }); panel.append(head, wrap);
    Promise.resolve(body).then(function (b) { if (b) wrap.append(b); if (keepAt) wrap.scrollTop = keepAt; });
    return wrap;
  }
  function showNums() { return localStorage.getItem('ely.nums') === '1' || isOwner(); }
  function stuffOf(c) { return c.made || { volt: 'the work of pulling charge apart', ray: 'light', push: 'force', soul: 'a hold on a soul', mend: 'the tie between soul and body', brew: 'acid or poison', heat: 'heat', launch: 'stone', press: 'force', current: 'lightning', light: 'light', react: 'acid', toxin: 'poison', mana: 'nothing: it stays mana', haste: 'movement', ward: 'a shield', heal: 'healing', regen: 'healing', annihilate: 'antimatter', disrupt: 'a cut in their magic', drain: 'hunger', cool: 'cold' }[c.mech] || 'something real'; }
  /* ───────────── v29: how strong you are, in one number, what it is made of, and the best thing to do about it now ───────────── */
  function moveSpell() { var WV = window.ELY_WEAVE; return (SYS.kit(me()).forged || []).some(function (f) { return f.recipe && WV.parts(f.recipe).some(function (p) { return p.mech === 'haste'; }); }); }
  function strength() {
    var m = me(), k = SYS.kit(m), B = window.ELY_BODY, IT = window.ELY_ITEMS, r = { body: 0, skills: 0, magic: 0, gear: 0 };
    r.body = 10 + Math.round(SYS.STATS.reduce(function (n, s) { return n + SYS.flesh(m, s); }, 0));
    r.skills = ['sk', 'tech'].reduce(function (n, q) { return Object.keys(k[q] || {}).reduce(function (x, id) { return x + (k[q][id].lv || 1); }, n); }, 0);
    if (B) r.magic = Math.round(Object.keys(B.FIELDS).reduce(function (n, f) { return n + B.field(m, f); }, 0) / 5);
    if (IT) { var w = IT.equipped(m, 'main'), ph = w && IT.physics(m, w, w.wear); r.gear = Math.round((ph && ph.p ? ph.p / 3 : 0) + IT.guardOf(m) * 10); }
    r.all = r.body + r.skills + r.magic + r.gear; return r;
  }
  function growNow() { // the one thing most worth doing next
    var m = me(), IT = window.ELY_ITEMS, B = window.ELY_BODY, gt = SYS.gate(m), low = B && Object.keys(B.FIELDS).sort(function (a, b) { return B.field(m, a) - B.field(m, b); })[0];
    if (gt) return ['Break through level ' + gt.level, 'You are held at this level until you pass a trial.', 'See the trial', function () { openStatus('self'); }];
    if (IT && !IT.equipped(m, 'main')) return ['Pick up a weapon', 'A weapon hits much harder than a fist, and the yard lends them for nothing.', 'Choose one', openArms];
    if (!moveSpell()) return ['Make a movement spell', 'A leap or a dash gets you out of trouble, up onto things and across gaps. It is the most useful first spell there is.', 'Make one', function () { closePanel(); weaveText = 'I leap high into the air'; weaveR = null; weaveMeta = window.ELY_WEAVE.read(me(), weaveText); weaveR = weaveMeta.recipe; spellBar(); }];
    if (low && B.field(m, low) < Math.min(10, B.BOOK_CAP)) return ['Read about ' + B.FIELDS[low].name.toLowerCase(), 'Your weakest subject. Reading is free, in the Library with the blue banners, and makes every spell that uses it stronger.', 'What I know', function () { openStatus('study'); }];
    return ['Win a fight near your level', 'Fights give XP, and enough XP is a level: 10 more points. Your skills grow while you fight.', 'Show me the map', function () { closePanel(); openMap(); }];
  }
  function growView() {
    var m = me(), r = strength(), top = Math.max(10, r.body, r.skills, r.magic, r.gear), n = growNow(), nx = SYS.xpFor(m.level + 1), c0 = SYS.xpFor(m.level), pc = Math.max(0, Math.min(1, (m.xp - c0) / Math.max(1, nx - c0)));
    var row = function (id, name, how, btn, fn) { return h('li', { class: 'gr-' + id }, h('div', { class: 'gr-h' }, h('b', null, PIC({ body: 'status', skills: 'fist', magic: 'brain', gear: 'sword' }[id], 24), ' ' + name), h('span', null, String(r[id]))), h('div', { class: 'gr-bar' }, h('i', { style: { width: Math.max(1, r[id] / top * 100) + '%' } })), h('p', null, how), h('button', { class: 'mini', type: 'button', onclick: fn }, btn)); };
    return h('div', { class: 'stack grow' },
      statSheet(),
      h('section', { class: 'card gr-now' }, h('small', null, 'Best thing to do now'), h('h3', null, n[0]), h('p', null, n[1]), h('button', { class: 'btn big', type: 'button', onclick: n[3] }, n[2])),
      h('section', { class: 'card' }, h('h3', null, 'What else makes you stronger'), h('ul', { class: 'gr-list' },
        row('skills', 'Skills', 'Use a skill and it levels up. Learn more from teachers, or invent your own spells.', 'Your skills', function () { openStatus('tech'); }),
        row('magic', 'Knowledge', 'Understand heat, light, force and the rest, and less mana is wasted when you cast. Read in the Library, then cast.', 'What you know', function () { openStatus('study'); }),
        row('gear', 'Gear', 'A better weapon hits harder and a shield stops more. The Smith makes them from what you find.', 'Your gear', function () { openStatus('gear'); })))); }
  /* v39: ONE place to see what you are and to be more of it. Opened by one press (the Stats button, your name and bars, the Status button, C or +).
     Every + keeps itself: there is nothing to save and nothing to confirm, because every point can be taken back with −. The button says what the next press gives. */
  function statPts() { return SYS.pointsFree(me()) + Math.max(0, SYS.sp(me()).free) * 5; }
  var ST7 = [['vitality', 'heart', 'Health', 'hp', 74, 62], ['might', 'fist', 'Harder blows', 'str', 21, 108], ['reflex', 'jump', 'Speed', 'agi', 60, 158], ['endurance', 'walk', 'Breath', 'sta', 48, 62], ['capacity', 'soul', 'Mana', 'mp', 60, 88], ['control', 'spell', 'Stronger spells', 'int', 60, 20], ['range', 'range', 'Range', 'far', 21, 62, ' m'], ['dexterity', 'hands', 'Longer moves', 'dex', 99, 108]];
  function statSheet() {
    var pend = {}, fly = null, tm = 0, rows = [], NS = 'http://www.w3.org/2000/svg', spots = {}, need = function (o) { return o && SYS.STATS.some(function (x) { return o[x]; }); };
    function copy() { return JSON.parse(JSON.stringify(me())); }
    function put(c, o) { var L = SYS.STATS.filter(function (x) { return o && o[x]; }).sort(function (a, b) { return o[a] - o[b]; }), want = L.reduce(function (n, x) { return n + o[x]; }, 0) - SYS.pointsFree(c); while (want > 0 && SYS.spendBody(c)) want -= 5; L.forEach(function (x) { SYS.alloc(c, x, o[x]); }); return c; } // the same sum the server does
    function now() { return put(put(copy(), fly), pend); }
    function full(c) { var q = JSON.parse(JSON.stringify(c)), k = SYS.kit(q); k.flesh = Object.assign({}, k.alloc); return q; }
    function left(c) { return SYS.pointsFree(c) + Math.max(0, SYS.sp(c).free) * 5; }
    async function send() { clearTimeout(tm); tm = 0; if (fly || !need(pend)) return; fly = pend; pend = {}; var r = await call('distribute', { add: fly }); fly = null; if (!r) pend = {}; draw(); if (need(pend)) send(); }
    function press(x, d) { var c = now(), v = SYS.kit(c).alloc[x] || 0; if (d > 0 ? left(c) < 1 || v >= SYS.statCeiling(c) : v < 1) return false; pend[x] = (pend[x] || 0) + d; if (window.ELY_SOUND) window.ELY_SOUND.play('coin', {}); draw(); var s = spots[x], b = rows[x].num; [s, b].forEach(function (e) { e.classList.remove('pop'); void e.getBoundingClientRect(); e.classList.add('pop'); }); clearTimeout(tm); tm = setTimeout(send, 600); return true; }
    function held(btn, x, d) { // one press is one point; keep holding and they keep coming
      var a = 0, stop = function () { clearTimeout(a); a = 0; }, on = false; btn.addEventListener('pointerdown', function (e) { if (e.button) return; on = true; press(x, d); var n = 0, go = function () { if (!btn.isConnected || !press(x, d)) return stop(); a = setTimeout(go, Math.max(45, 130 - 8 * n++)); }; a = setTimeout(go, 420); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (k) { btn.addEventListener(k, stop); });
      btn.addEventListener('click', function () { if (on) { on = false; return; } press(x, d); }); btn.addEventListener('contextmenu', function (e) { e.preventDefault(); }); return btn; }
    var pts = h('div', { class: 'st-pts' }), lv = h('b'), xp = h('i'), xpn = h('small'), str = h('b'), fig = document.createElementNS(NS, 'svg'); fig.setAttribute('viewBox', '0 0 120 200'); fig.setAttribute('class', 'st-fig'); fig.setAttribute('aria-hidden', 'true');
    fig.innerHTML = '<g fill="none" stroke="#bfe3ee" stroke-opacity=".5" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><circle cx="60" cy="20" r="14"/><path d="M52 36h16l16 8 9 30 8 28M68 36M52 36l-16 8-9 30-8 28M84 46l-5 34 4 26M36 46l5 34-4 26M37 106h46l-2 42-5 42M37 106l2 42 5 42M60 112l-5 36-2 42M60 112l5 36 2 42"/></g>';
    ST7.forEach(function (q) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', q[4]); c.setAttribute('cy', q[5]); c.setAttribute('class', 'spot'); fig.append(c); spots[q[0]] = c; });
    var list = h('div', { class: 'st-rows' }, ST7.map(function (q) {
      var x = q[0], num = h('b'), to = h('em'), body = h('i'), soul = h('u'), use = h('s'), plus = held(h('button', { class: 'st-plus', type: 'button' }), x, 1), less = held(h('button', { class: 'st-less', type: 'button', 'aria-label': 'Take a point back from ' + q[2] }, '−'), x, -1), row = h('div', { class: 'st-row' }, PIC(q[1], 30), h('div', { class: 'st-mid' }, h('span', null, q[2]), h('span', { class: 'st-n' }, num, to), h('div', { class: 'st-bar' }, soul, body, use)), less, plus);
      row.addEventListener('pointerenter', function () { spots[x].classList.add('on'); }); row.addEventListener('pointerleave', function () { spots[x].classList.remove('on'); }); rows[x] = { use: use, num: num, to: to, body: body, soul: soul, plus: plus, less: less }; return row; }));
    function draw() {
      var c = now(), f = full(c), a = SYS.stats(c), b = SYS.stats(f), n = left(c), cap = SYS.statCeiling(c), al = SYS.kit(c).alloc, nx = SYS.xpFor(c.level + 1), c0 = SYS.xpFor(c.level), togo = Math.max(0, nx - c.xp);
      lv.textContent = 'Level ' + fmt(c.level); xp.style.width = clampN((c.xp - c0) / Math.max(1, nx - c0) * 100, 0, 100) + '%'; xpn.textContent = fmt(togo) + ' XP to level ' + fmt(c.level + 1); str.textContent = 'Strength ' + strength().all;
      pts.className = 'st-pts' + (n > 0 ? ' some' : ''); pts.innerHTML = n > 0 ? '<b>' + n + '</b><span>' + (n === 1 ? 'point' : 'points') + ' to spend</span>' : '<b>0</b><span>points. The next level gives 10</span>'; even.disabled = n < 1;
      ST7.forEach(function (q) { var x = q[0], r = rows[x], v = al[x] || 0, was = SYS.stats(f)[q[3]], g = 0; if (v < cap) { var t = JSON.parse(JSON.stringify(f)), k = SYS.kit(t); k.alloc[x] = v + 1; k.flesh[x] = v + 1; g = SYS.stats(t)[q[3]] - was; }
        r.num.textContent = fmt(a[q[3]]) + (q[6] || ''); r.to.textContent = b[q[3]] > a[q[3]] ? ' ▸ ' + fmt(b[q[3]]) + (q[6] || '') : ''; r.soul.style.width = Math.min(100, v / cap * 100) + '%'; { var bw = Math.min(100, SYS.felt(c, x) / cap * 100), uw = SYS.usedBy(c, x, 0) / cap * 100; r.body.style.width = bw + '%'; r.use.style.left = Math.max(bw, Math.min(100, v / cap * 100)) + '%'; r.use.style.width = uw + '%'; } r.plus.textContent = v >= cap ? 'full' : '+' + fmt(g || 1); r.plus.disabled = n < 1 || v >= cap; r.plus.setAttribute('aria-label', v >= cap ? q[2] + ' is as high as your level allows' : 'Add a point: ' + q[2] + ' +' + (g || 1)); r.plus.title = v >= cap ? 'As much as level ' + c.level + ' can hold' : ''; r.less.disabled = v < 1; spots[x].setAttribute('r', (3.5 + 8 * v / cap).toFixed(1)); });
    }
    var even = h('button', { class: 'linkish', type: 'button', onclick: function () { var go = true; while (go) { go = false; ST7.forEach(function (q) { var c = now(); if (left(c) > 0 && (SYS.kit(c).alloc[q[0]] || 0) < SYS.statCeiling(c)) { pend[q[0]] = (pend[q[0]] || 0) + 1; go = true; } }); } draw(); send(); } }, 'share them out for me');
    draw(); return h('section', { class: 'card st-card' }, h('div', { class: 'st-top' }, h('div', { class: 'st-lv' }, h('div', null, lv, str), h('div', { class: 'gr-bar xp' }, xp), xpn), pts), h('div', { class: 'st-main' }, fig, list), h('p', { class: 'st-key' }, h('i', { class: 'k1' }), 'yours now', h('i', { class: 'k2' }), 'still growing in', h('i', { class: 'k3' }), 'free, from using it', even));
  }
  function clampN(x, a, b) { return Math.max(a, Math.min(b, x)); }
  /* a stat that grew because you used it: its picture, and what it is now */
  function grew(won) { var L = SYS.STATS.filter(function (s) { return won[s]; }); L.sort(function (a) { return a === 'range' ? -1 : 0; }); L.slice(0, 2).forEach(function (s, i) { var q = ST7.filter(function (x) { return x[0] === s; })[0]; if (!q) return; setTimeout(function () { var t = h('div', { class: 'grew' }, PIC(q[1], 30), h('b', null, q[2] + ' ' + fmt(SYS.stats(me())[q[3]]) + (q[6] || '')), h('small', null, 'grew by using it')); hud.append(t); if (window.ELY_SOUND) window.ELY_SOUND.play('chime'); setTimeout(function () { t.classList.add('off'); }, 2600); setTimeout(function () { t.remove(); }, 3100); }, i * 3200); }); }
  /* practised enough to move with: said once, when it happens */
  var stWas = null; setInterval(function () {
    var m = me(), WV = window.ELY_WEAVE; if (!W || !m || isOwner() || !WV || !WV.steady) return; var w = (m.kit || {}).wove || {}, cur = {}, up = null; Object.keys(w).forEach(function (id) { var n = w[id].n || 0; cur[id] = n >= 25 ? 3 : n >= 12 ? 2 : n >= 4 ? 1 : 0; if (stWas && stWas.id === m.id && cur[id] > (stWas.s[id] || 0)) up = [id, cur[id]]; });
    if (up && !document.querySelector('.grew')) { var f = ((m.kit || {}).forged || []).filter(function (s) { return s.recipe && WV.kind(s.recipe) === up[0]; })[0], t = h('div', { class: 'grew' }, PIC(FEET[up[1]][0], 32), h('b', null, f ? f.name : 'That spell'), h('small', null, 'you can ' + FEET[up[1]][2] + ' while you cast it now')); hud.append(t); if (window.ELY_SOUND) window.ELY_SOUND.play('chime'); setTimeout(function () { t.classList.add('off'); }, 3000); setTimeout(function () { t.remove(); }, 3500); refreshBar(); } else if (up) return;
    stWas = { id: m.id, s: cur };
  }, 1200);
  var lvWas = null; // whatever gave you the XP (a fight, a chapter, a job), the number on the screen is the number you are, and a new one is said out loud
  setInterval(function () {
    var m = me(); if (!W || !m || !H.lv) return; var L = m.level, t = 'LV ' + fmt(L); if (H.lv.textContent !== t) H.lv.textContent = t;
    if (lvWas && lvWas.id === m.id && L > lvWas.L) { H.lv.classList.remove('up'); void H.lv.offsetWidth; H.lv.classList.add('up'); if (window.ELY_SOUND) window.ELY_SOUND.play('levelup'); if (!document.querySelector('.sysw')) banner('Level ' + fmt(L), '+' + (L - lvWas.L) * 2 * 5 + ' points: ' + (phone ? 'tap' : 'press C or click') + ' “Stats”', 'win'); }
    lvWas = { id: m.id, L: L };
  }, 400);
  var powWas = null; // and say so whenever it goes up
  setInterval(function () {
    if (!W || !H.pow || isOwner()) return; var r = strength(), id = me().id, NM = { body: 'your body', skills: 'a skill', magic: 'your knowledge', gear: 'better gear' }; if (H.pow.dataset.n !== String(r.all)) { H.pow.dataset.n = r.all; H.pow.textContent = 'Strength ' + r.all; }
    if (powWas && powWas.id === id && r.all > powWas.all) { var why = Object.keys(NM).filter(function (k) { return r[k] > powWas[k]; }).map(function (k) { return NM[k]; }); if (!document.querySelector('.st-card')) toast('Stronger: ' + powWas.all + ' → ' + r.all + (why.length ? ' (' + why.join(', ') + ')' : '')); H.pow.classList.remove('up'); void H.pow.offsetWidth; H.pow.classList.add('up'); }
    r.id = id; powWas = r;
  }, 1500);
  function closePanel() { if (!panel) return; panel.hidden = true; panel.innerHTML = ''; if (H.dialog && H.dialog.hidden) W && W.pause(false); X.leaveRoom && X.leaveRoom(); }
  var statusCur = 'grow', craftOk = false;
  function openStatus(t, atTailor) {
    statusCur = t || statusCur; craftOk = !!atTailor;
    tutorial.did('status');
    var owner = isOwner(), v = { forge: 'tech', style: 'tech', skills: 'tech', magic: 'tech', sheet: 'self' }[statusCur] || statusCur; if (owner && (v === 'grow' || v === 'tech')) v = 'self'; statusCur = v;
    var tabs = [['grow', 'Stats'], ['self', 'About you'], ['tech', 'Skills'], ['study', 'Knowledge'], ['gear', 'Gear'], ['look', 'Look'], ['settings', 'Settings']]
      .filter(function (t) { return !owner || (t[0] !== 'grow' && t[0] !== 'tech'); }).map(function (t) { t[3] = function () { openStatus(t[0], craftOk); }; return t; });
    var body = v === 'grow' ? growView() : v === 'tech' ? techView() : v === 'study' ? studyView() : v === 'gear' ? gearView(false) : v === 'look' ? X.views.wardrobe(craftOk) : v === 'codex' ? codexView() : v === 'settings' ? settingsView()
      : h('div', { class: 'stack' }, X.views.overview(), isOwner() ? barCard() : null, titlesCard(), showNums() ? bodyCard() : null);
    openPanel('status', me().alias, tabs, v === 'codex' ? 'study' : v, body);
  }
  X.show = function (t, arg) { // elysium.js asks for a view by name
    if (t === 'guild') return openGuild('forum', arg); if (t === 'board') return openGuild('board'); if (t === 'roster') return openGuild('ledger'); openStatus(t);
  };
  function bodyCard() {
    var s = W ? W.state : null, m = me(), st = SYS.stats(m), school = SYS.schoolsOf(m)[0], body = GEO.bodyOf(m.species);
    if (!s) return null;
    var rows = [['Mass', body.mass + ' kg'], ['Height', body.height + ' m'], ['Position', s.x.toFixed(1) + ', ' + s.y.toFixed(1) + ', ' + s.z.toFixed(1) + ' m'], ['Speed', s.v.toFixed(2) + ' m/s'],
      ['Kinetic energy', fmtJ(s.ke) + '  (½mv²)'], ['Potential energy', fmtJ(s.pe) + '  (mgh above the sea)'], ['Mana reserve', Math.round(s.mp) + ' of ' + Math.round(s.maxMp) + ' ≈ ' + fmtJ(s.manaJ)],
      ['One cast at most', isFinite(s.budget) ? fmtJ(s.budget) + ' of ' + school : 'anything'], ['Reach', isFinite(s.reach) ? Math.round(s.reach) + ' m' : 'everywhere'], ['Highest jump', s.jump.toFixed(2) + ' m (v₀ = ' + Math.sqrt(2 * GEO.g * s.jump).toFixed(2) + ' m/s)'],
      ['Safe landing', 'up to ' + GEO.SAFE_IMPACT + ' m/s (a ' + (GEO.SAFE_IMPACT * GEO.SAFE_IMPACT / (2 * GEO.g)).toFixed(1) + ' m fall)'], ['Heaviest stone lifted', SYS.kit(m).lift ? fmt(SYS.kit(m).lift) + ' kg' : '—']];
    return h('section', { class: 'card bodycard' }, h('h3', null, 'Your body, measured'), h('div', { class: 'kv' }, rows.map(function (r) { return [h('span', null, r[0]), h('b', null, r[1])]; })),
      h('p', { class: 'note' }, 'Every spell is checked against these numbers: what it needs, against what your soul converts in one cast and how far it reaches.'));
  }
  function codexView() {
    var m = me(), god = isOwner(), lore = SYS.kit(m).lore || [];
    return h('section', { class: 'card codex' }, h('button', { class: 'linkish', onclick: function () { openStatus('study'); } }, '← Knowledge'), h('p', { class: 'note' }, 'Some entries open as you rise; some only where their words are carved.'),
      D.codex.slice().sort(function (a, b) { return a.unlock - b.unlock; }).map(function (e) {
        var open = god || m.level >= e.unlock || lore.indexOf(e.title) >= 0;
        return h('article', { class: 'entry' + (open ? '' : ' sealed') }, h('h3', null, e.title), open ? h('p', null, e.text) : h('p', { class: 'note' }, 'sealed until LV ' + e.unlock + ', or until you find where it is written'));
      }));
  }
  function settingsView() {
    var q = localStorage.getItem('ely.q') || (phone ? 'low' : 'high');
    var V = window.ELY_VOICE;
    return h('section', { class: 'card' }, h('h3', null, 'Settings'),
      V && V.able ? h('div', { class: 'row' }, h('span', null, 'People speak aloud'), h('button', { class: 'btn ghost', onclick: function (e) { var v = !V.on; V.set(v); e.target.textContent = V.on ? 'on' : 'off'; if (V.on) V.say('Maren', 'You can hear me, then.'); else if (v) toast('Turn Sound on first.'); } }, V.on ? 'on' : 'off')) : null,
      h('div', { class: 'row' }, h('span', null, 'Quality'), ['high', 'low'].map(function (x) { return h('button', { class: 'btn' + (x === q ? '' : ' ghost'), onclick: function () { localStorage.setItem('ely.q', x); closePanel(); start(); } }, x); })),
      h('div', { class: 'row' }, h('span', null, 'How you move'), h('button', { class: 'btn ghost', onclick: function () { closePanel(); controlsCard(); } }, 'Running and looking')),
      h('div', { class: 'row' }, h('span', null, 'Look speed'), [0.6, 1, 1.5, 2.2].map(function (v) { var cur = +(localStorage.getItem('ely.sens') || 1); return h('button', { class: 'btn' + (v === cur ? '' : ' ghost'), onclick: function () { W && W.setSensitivity(v); openStatus('settings'); } }, v === 1 ? 'normal' : v < 1 ? 'slow' : v < 2 ? 'fast' : 'faster'); })),
      h('div', { class: 'row' }, h('span', null, 'The opening'), h('button', { class: 'btn ghost', onclick: function () { if (W.encounter || !window.ELY_SAGA) return; closePanel(); window.ELY_SAGA.begin(W, true); } }, 'go back to the board')),
      h('div', { class: 'row' }, h('span', null, 'Show the physics (speed, joules)'), h('button', { class: 'btn ghost', onclick: function (e) { var v = !showNums(); localStorage.setItem('ely.nums', v ? '1' : ''); e.target.textContent = v ? 'on' : 'off'; } }, showNums() ? 'on' : 'off')),
      h('div', { class: 'row' }, h('span', null, 'Sound'), h('button', { class: 'btn ghost', onclick: function (e) { e.target.textContent = X.SFX.toggle() ? 'on' : 'off'; } }, X.SFX.on ? 'on' : 'off')),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: function () { openHelp(); } }, 'Controls'), tutorial.done() ? h('button', { class: 'btn ghost', onclick: function () { tutorial.restart(); closePanel(); } }, 'Walk the novice’s path again') : null),
      h('div', { class: 'row' }, h('button', { class: 'btn warn', onclick: async function () { if (room) room.leave(); room = null; if (lobby) lobby.leave(); lobby = null; srv = null; if (W) { W.dispose(); W = null; } hud.hidden = true; closePanel(); await X.signOut(); } }, 'Leave Elysium')));
  }
  function openHelp() {
    var G = phone ? [['Get about', [['Left thumb', 'walk; push far to run'], ['Drag anywhere', 'look around'], ['Jump · Roll', 'over it, or out of the way'], ['The big button', 'whatever it says: talk, read, gather, enter, or hit']]],
        ['Fight', [['Tap a foe', 'choose it; tap it in reach to strike. Next foe turns you to another'], ['Keep my eyes on it', 'under the foe’s name: the view follows it by itself'], ['The big button', 'hit. With a bow: hold, slide to aim, let go'], ['The bar', 'your spells. The little figure is what your feet may do while you cast one: stand, walk, run, roll. Casting it is what moves it on'], ['Guard', 'hold it: it keeps out blows, and another’s soul. Raised just as either lands, it turns it'], ['Throw', 'hold, let go: what you hold flies. Walk to it to take it back'], ['The foe’s name', 'tap to aim at a part of it']]],
        ['Everything else', [['✧', 'make a spell, in your own words'], ['✦', 'your strength, and how to get more'], ['⛁', 'what you carry; digging'], ['◈', 'the map'], ['⋯', 'camp, party, the realm, settings']]]]
      : [['Get about', [['W A S D', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['Mouse', 'look around. Click once to begin; Esc gives the mouse back'], ['E', 'talk, read, gather, enter'], ['Mouse wheel, or `', 'see from behind yourself, or out of your own eyes'], ['Z', 'go quietly. Behind somebody, E is then a hand in their pocket, and that has consequences']]],
        ['Fight', [['Left click, or R', 'strike what you look at. How you are moving decides the movement'], ['Hold it', 'with a bow: draw and aim; let go to shoot'], ['Q', 'dodge'], ['Right click, or X', 'hold to guard, against blows and against another’s soul. Raised just as either lands, it turns it'], ['Hold H', 'throw what you hold; walk to it to take it back'], ['L, or press the wheel', 'keep your eyes on your foe, or look freely again'], ['Tab', 'the next foe'], ['V', 'aim at a part of it'], ['1 to 8', 'your blows and spells. The little figure is what your feet may do while you cast one: stand, walk, run, roll. Casting it is what moves it on'], ['T', 'tame a weakened beast. Out of a fight: whistle for your horse, or get down'], ['9', 'let go a spell you are holding']]],
        ['Everything else', [['F', 'make a spell, in your own words'], ['O', 'try spells where nothing counts'], ['C', 'your strength, and how to get more'], ['Y', 'weapons'], ['0', 'put away what you hold, or take it up again'], ['I', 'what you carry'], ['G', 'dig'], ['M', 'map'], ['U', 'your body, hair and clothes'], ['=', 'walk round yourself and look'], ['B', 'camp'], ['P', 'party'], ['J', 'the realm'], ['Enter', 'talk to everyone'], ['Esc', 'close anything']]]];
    var show = [['Where to go', 'follow'], ['Fighting', 'wolf'], ['Staying alive', 'guard'], ['Getting away', 'range'], ['Break and gather', 'gather'], ['Magic', 'reach'], ['Mana', 'mana'], ['Understanding', 'understand'], ['Getting stronger', 'level']];
    openPanel('help', 'Help', null, null, h('div', { class: 'stack' }, h('section', { class: 'card helps' }, show.map(function (s) { return h('div', null, h('h3', null, s[0]), PIC.scene(s[1])); })), G.map(function (g) { return h('section', { class: 'card' }, h('h3', null, g[0]), h('div', { class: 'kv keys' }, g[1].map(function (k) { return [h('span', null, k[0]), h('b', null, k[1])]; }))); }),
      window.ELY_STORYUI && !window.ELY_STORYUI.active ? h('section', { class: 'card' }, h('h3', null, 'The story so far'), h('button', { class: 'btn ghost', onclick: function () { window.ELY_STORYUI.again(W); } }, 'Walk the story of Lastlight again')) : null));
  }
  /* ───────────── arms (v21): take one off the rack, and what your body can do with it ───────────── */
  var artT = 0;
  function artShown(a) { if (!H.art) { H.art = h('div', { class: 'h-art', 'aria-hidden': 'true' }); hud.append(H.art); } H.art.innerHTML = ''; H.art.append(h('b', null, a.name)); var p = h('span'); for (var i = 0; i < 5; i++) p.append(h('i', { class: i < a.flow ? 'on' : '' })); H.art.append(p); H.art.classList.add('show'); clearTimeout(artT); artT = setTimeout(function () { H.art.classList.remove('show'); }, 1600); }
  var RACK = { spear: 'Longest reach. Leaves a hand for the shield. Flies best.', shield: (phone ? 'Hold Guard. ' : 'Hold X. ') + 'Raise it at the last moment and the blow is turned.', sword: 'Even in everything.', axe: 'Slow, and bites deep.', hammer: 'Slowest. Breaks what stands in front of it.', staff: 'Two hands, wide and quick to turn.', dagger: 'Quickest. You must be close.', bow: 'Two hands. Strikes from far away.' };
  function openArms() { openStatus('gear'); }
  /* v32: one key (0) empties your hands, and the same key fills them again with what was in them */
  var handsBusy = false; function lastHeld() { try { return JSON.parse(localStorage.getItem('ely.held.' + me().id) || '[]').filter(function (id) { return id && ((me().kit || {}).items || []).some(function (i) { return i.id === id; }); }); } catch (e) { return []; } }
  async function hands() {
    var eq = ((me().kit || {}).eq) || {}, held = [eq.main, eq.off].filter(Boolean); if (handsBusy) return; handsBusy = true;
    try {
      if (held.length) { try { localStorage.setItem('ely.held.' + me().id, JSON.stringify(held)); } catch (e) {} if (await call('unequip', { slot: 'both' })) { W && W.setMe && W.setMe(me()); X.SFX && 0; toast('Put away. Your hands are free. ' + (phone ? 'More, then Hands,' : 'Press 0') + ' to take it up again.'); } }
      else { var L = lastHeld(); if (!L.length) { openArms(); return; } for (var i = 0; i < L.length; i++) await call('equip', { id: L[i] }, i > 0); W && W.setMe && W.setMe(me()); }
    } finally { handsBusy = false; }
  }
  function armsCards() {
    var A = window.ELY_ARTS, IT = window.ELY_ITEMS;
    var m = me(), k = SYS.kit(m), main = IT.equipped(m, 'main'), off = IT.equipped(m, 'off'), st = main ? A.styleOf(main.form) : 'fist', S = A.STYLES[st], lv = A.level(m, st), sp = SYS.sp(m).free, sk = (k.sk || {})['a:' + st] || { lv: 1, xp: 0 };
    async function take(f) { var o = A.KIT[f], own = k.items.filter(function (i) { return i.form === f && !i.lent; }).sort(function (a, b) { return IT.physics(m, b, b.wear).p - IT.physics(m, a, a.wear).p; })[0], r = own ? await call('equip', { id: own.id }) : await call('lend', { form: f }); if (r) openArms(); }
    var rack = h('div', { class: 'rack' }, Object.keys(A.KIT).map(function (f) { var on = (main && main.form === f) || (off && off.form === f), own = k.items.some(function (i) { return i.form === f && !i.lent; });
      return h('button', { class: on ? 'on' : '', 'aria-pressed': on ? 'true' : 'false', onclick: function () { if (on) call('unequip', { slot: f === 'shield' ? 'off' : 'main' }).then(function (r) { if (r) openArms(); }); else take(f); } }, h('b', null, IT.FORMS[f].name), h('small', null, RACK[f]), on ? h('em', null, 'in hand') : own ? h('em', null, 'your own') : null); }));
    var list = h('ul', { class: 'arts' }, A.ORDER.filter(function (o) { return S[o]; }).map(function (o) { var has = A.knows(m, st, o) , d = A.ON[o];
      return h('li', { class: has ? 'on' : '' }, h('b', null, S[o][0]), h('span', null, o === 'throw' ? 'hold H, then let go' : d.how), has ? null : h('button', { class: 'mini', disabled: sp < 1, title: sp < 1 ? 'No free skill points' : '', onclick: async function () { var r = await call('art', { style: st, on: o }); if (r) { toast(S[o][0] + ' is yours.'); openArms(); } } }, 'level ' + d.lv + ', or 1 point')); }));
    return [h('section', { class: 'card' }, h('h3', null, 'The rack'), rack, h('p', { class: 'note' }, 'Lent for nothing. ' + (phone ? '' : 'R strikes, X guards, H throws. ') + 'The smithy makes better ones, and if you own one it is taken first.')),
      h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, S.name), chip(isOwner() ? 'mastered' : 'level ' + lv)), isOwner() ? null : h('div', { class: 'artxp' }, h('i', { style: { width: Math.min(100, sk.xp / SYS.skNeed(sk.lv) * 100) + '%' } })), h('p', { class: 'note' }, 'One button. How you are moving when you press it decides the movement. Keep linking them and each lands harder than the last, until you are hit.'), list)];
  }
  X.arms = openArms;
  /* ───────────── the smithy: forge arms from real materials; every number from the recipe ───────────── */
  function openSmith(t) {
    var tabs = [['forge', 'Forge'], ['gear', 'Your arms']].map(function (x) { x[3] = function () { openSmith(x[0]); }; return x; });
    openPanel('smith', 'The Smithy', tabs, t, t === 'gear' ? gearView(true) : forgeArms());
  }
  var armsDraft = null;
  function len(m) { return m < 0.1 ? (Math.round(m * 10000) / 10) + ' mm' : m < 1 ? (Math.round(m * 1000) / 10) + ' cm' : (Math.round(m * 100) / 100) + ' m'; }
  function n3(x) { return x >= 100 ? String(Math.round(x)) : x >= 10 ? x.toFixed(1) : x.toFixed(2); }
  /* the numbers of one weapon in your hands, laid out like the spell forge lays out joules */
  function armSheet(ph) {
    var IT = window.ELY_ITEMS, rows = [], by = Object.keys(ph.by).map(function (m) { return IT.kg(ph.by[m]) + ' ' + IT.MAT[m].name.toLowerCase(); }).join(' + ');
    rows.push(['Mass', IT.kg(ph.m) + (Object.keys(ph.by).length > 1 ? '  (' + by + ')' : '')]);
    if (ph.mode === 'none') {
      rows.push(['Areal density', n3(ph.areal) + ' kg/m²  (ρ · thickness)'], ['Takes from a blow', Math.round(ph.guard * 100) + '% of it, from the front']);
      return rows;
    }
    rows.push(['Length', len(ph.length) + (ph.two ? ' · two hands' : ' · one hand')], ['Balance', len(ph.xc) + ' from the hand'], ['Moment of inertia', n3(ph.Ig) + ' kg·m² about the hand']);
    if (ph.mode === 'swing') rows.push(['The swing', 'I = ' + n3(ph.Is) + ' kg·m² about your shoulder · ω = ' + n3(ph.omega) + ' rad/s · ' + Math.round(ph.tSwing * 1000) + ' ms'], ['Tip speed', n3(ph.vTip) + ' m/s']);
    else rows.push(['The thrust', n3(ph.mMove) + ' kg moved ' + len(ph.stroke) + ' in ' + Math.round(ph.tSwing * 1000) + ' ms'], ['Point speed', n3(ph.vTip) + ' m/s']);
    rows.push(['Energy', fmtJ(ph.KE) + (ph.mode === 'swing' ? '  (½Iω²)' : '  (½mv²)') + ' · lands ' + fmtJ(ph.E)],
      [ph.hit === 'blunt' ? 'Pressure on the face' : ph.hit === 'point' ? 'Pressure at the point' : 'Pressure at the edge', window.ELY_ITEMS.mpa(ph.P) + (ph.Pcapped ? '  (the ' + ph.hit + ' itself yields here)' : '')],
      ['Reach', n3(ph.reach) + ' m'], ['Stress in a blow', window.ELY_ITEMS.mpa(ph.stress) + ' · ' + (ph.SF >= 1 ? n3(ph.SF) + '× under yield' : 'over yield')],
      ['Lasts', ph.blows >= 9999 ? 'beyond counting' : ph.blows + ' blows' + (ph.wear ? ' · ' + ph.wear + ' struck' : '')],
      ['In a fight', 'power ' + ph.p + ' · ' + (Math.round(ph.ms / 10) / 100) + ' s a blow' + (ph.fx.length ? ' · ' + ph.fx.join(', ') : '')]);
    return rows;
  }
  function kvRows(rows) { return h('div', { class: 'kv' }, rows.map(function (r) { return [h('span', null, r[0]), h('b', null, r[1])]; })); }
  /* a side view drawn to scale from the same parts the rules weigh */
  function armPicture(rec, ph) {
    var IT = window.ELY_ITEMS, NS = 'http://www.w3.org/2000/svg', P = IT.parts(rec), W = 620, Hh = 120;
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.setAttribute('class', 'armsvg');
    var el = function (tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); svg.appendChild(e); return e; };
    if (rec.form === 'shield') {
      var sc0 = (Hh - 20) / (2 * rec.L); el('circle', { cx: W / 2, cy: Hh / 2, r: rec.L * sc0, fill: IT.MAT[rec.mat].col, stroke: '#e9b65c', 'stroke-width': 1.5 });
      el('circle', { cx: W / 2, cy: Hh / 2, r: rec.L * sc0 * 0.2, fill: '#6d6c74' });
      return svg;
    }
    var x0 = Math.min.apply(null, P.map(function (p) { return p.x0; })), x1 = Math.max.apply(null, P.map(function (p) { return p.x1; }));
    var sc = Math.min((W - 40) / (x1 - x0), 420), ox = 20 - x0 * sc, cy = Hh / 2;
    P.forEach(function (p) {
      var up = [], dn = [], n = 24;
      for (var i = 0; i <= n; i++) {
        var u = i / n, x = p.x0 + u * (p.x1 - p.x0), a = 0, b = 0, r0;
        if (p.name === 'blade') { r0 = rec.w / 2 * (1 - 0.65 * u) * (u > 0.9 ? (1 - u) / 0.1 : 1); a = r0; b = -r0; }
        else if (p.name === 'head' && rec.form === 'spear') { r0 = rec.w / 2 * (u < 0.35 ? 0.35 + 0.65 * u / 0.35 : (1 - u) / 0.65); a = r0; b = -r0; }
        else if (p.name === 'head' && rec.form === 'axe') { a = 0.03; b = -rec.w; }
        else if (p.name === 'head' && rec.form === 'hammer') { a = rec.t / 2; b = -rec.t / 2; }
        else if (p.name === 'guard') { a = rec.form === 'dagger' ? 0.04 : 0.08; b = -a; }
        else { r0 = Math.sqrt(p.area(u) / Math.PI); a = r0; b = -r0; }
        up.push((ox + x * sc).toFixed(1) + ',' + (cy - a * sc).toFixed(1)); dn.unshift((ox + x * sc).toFixed(1) + ',' + (cy - b * sc).toFixed(1));
      }
      el('polygon', { points: up.concat(dn).join(' '), fill: IT.MAT[p.mat].col, stroke: 'rgba(255,217,138,.55)', 'stroke-width': 0.8 });
    });
    el('line', { x1: ox, y1: 8, x2: ox, y2: Hh - 8, stroke: '#ffd98a', 'stroke-dasharray': '3 3' });
    var t = el('text', { x: ox + 4, y: Hh - 6, fill: '#ffd98a', 'font-size': 11 }); t.textContent = 'hand';
    el('path', { d: 'M' + (ox + ph.xc * sc - 5) + ',' + (Hh - 4) + ' l5,-9 l5,9 z', fill: '#5effc8' });
    var t2 = el('text', { x: ox + ph.xc * sc + 8, y: Hh - 4, fill: '#5effc8', 'font-size': 11 }); t2.textContent = 'balance';
    el('line', { x1: W - 20 - 0.1 * sc, y1: 10, x2: W - 20, y2: 10, stroke: '#a196b3', 'stroke-width': 2 });
    var t3 = el('text', { x: W - 20 - 0.1 * sc, y: 24, fill: '#a196b3', 'font-size': 11 }); t3.textContent = '10 cm';
    return svg;
  }
  function forgeArms() {
    var IT = window.ELY_ITEMS, m = me(), k = SYS.kit(m), owner = isOwner();
    var d = armsDraft = armsDraft || { form: 'sword', mat: 'iron', name: '' };
    function fit() { var p = IT.FORMS[d.form].p; ['L', 'w', 't'].forEach(function (x) { if (!p[x]) { d[x] = 0; return; } if (!(d[x] >= p[x][0] && d[x] <= p[x][1])) d[x] = p[x][2]; }); }
    fit();
    var forms = h('div', { class: 'chips' }), mats = h('div', { class: 'chips' }), dims = h('div', { class: 'dims' }), pic = h('div', { class: 'armpic' }), sheet = h('div', { class: 'armsheet' }), foot = h('div', { class: 'armcost' });
    var name = h('input', { maxlength: 32, placeholder: 'name it (or leave it to the smith)', value: d.name, oninput: function () { d.name = name.value; } });
    name.addEventListener('keydown', function (e) { e.stopPropagation(); });
    function drawForms() { forms.innerHTML = ''; IT.FORM_IDS.forEach(function (f) { forms.append(h('button', { type: 'button', class: 'ch' + (f === d.form ? ' on' : ''), title: IT.FORMS[f].note, onclick: function () { d.form = f; fit(); drawForms(); drawDims(); recalc(); } }, IT.FORMS[f].name)); }); }
    function drawMats() {
      mats.innerHTML = '';
      IT.MAT_IDS.forEach(function (id) { var mt = IT.MAT[id], have = k.mats[id] || 0;
        mats.append(h('button', { type: 'button', class: 'ch mat' + (id === d.mat ? ' on' : '') + (!have && !mt.price && !owner ? ' locked' : ''), title: mt.note + ' ' + mt.rho + ' kg/m³ · yields at ' + mt.yield + ' MPa · Mohs ' + mt.hard + ' · K_IC ' + mt.tough + ' MPa·√m',
          onclick: function () { d.mat = id; drawMats(); recalc(); } }, h('i', { style: { background: mt.col } }), mt.name, h('small', null, have ? have + ' kg' : mt.price ? mt.price + '/kg' : 'find it'))); });
    }
    function drawDims() {
      dims.innerHTML = ''; var p = IT.FORMS[d.form].p;
      ['L', 'w', 't'].forEach(function (x) {
        if (!p[x]) return; var lim = p[x], val = h('b', null, len(d[x]));
        var r = h('input', { type: 'range', min: lim[0], max: lim[1], step: (lim[1] - lim[0]) / 100, value: d[x], 'aria-label': lim[3] });
        r.addEventListener('input', function () { d[x] = +r.value; val.textContent = len(d[x]); recalc(); });
        r.addEventListener('keydown', function (e) { e.stopPropagation(); });
        dims.append(h('label', { class: 'dim' }, h('span', null, lim[3]), r, val));
      });
    }
    function recalc() {
      sheet.innerHTML = ''; foot.innerHTML = ''; pic.innerHTML = '';
      var cr = IT.clean({ form: d.form, mat: d.mat, L: d.L, w: d.w, t: d.t, name: d.name });
      if (!cr.ok) { sheet.append(h('p', { class: 'refuse' }, cr.why)); return; }
      var ph = IT.physics(m, cr.recipe);
      pic.append(armPicture(cr.recipe, ph));
      sheet.append(kvRows(armSheet(ph)));
      if (!ph.ok) { sheet.append(h('div', { class: 'refuse' }, ph.why.map(function (w) { return h('p', null, w); }))); return; }
      var cs = IT.cost(cr.recipe), buy = 0, missing = [], lines = Object.keys(cs.mats).map(function (id) {
        var need = cs.mats[id], have = k.mats[id] || 0, short = Math.max(0, need - have), mt = IT.MAT[id];
        if (short && mt.price) buy += short * mt.price; if (short && !mt.price) missing.push(mt.name.toLowerCase());
        return h('li', null, need + ' kg ' + mt.name.toLowerCase(), h('small', null, short ? (mt.price ? ' · you have ' + have + ', buy ' + short + ' for ' + short * mt.price : ' · you have ' + have + ': find more') : ' · from your stock'));
      });
      var total = owner ? 0 : cs.fee + buy, can = owner || (!missing.length && (m.manicules || 0) >= total && k.items.length < IT.CAP);
      foot.append(h('ul', { class: 'costs' }, lines, h('li', null, 'the smith’s fee', h('small', null, ' · ' + cs.fee + ' coins'))),
        h('div', { class: 'row' }, h('b', { class: 'total' }, owner ? 'free for a god' : total + ' coins'), h('small', { class: 'note' }, 'you have ' + fmt(m.manicules || 0)),
          h('button', { class: 'btn big', disabled: !can, onclick: async function () {
            var r = await call('forge', { recipe: cr.recipe, buy: true });
            if (r && r.item) { banner('Forged', r.item.name + ' · ' + IT.kg(ph.m) + ' · power ' + ph.p, 'win'); armsDraft.name = ''; openSmith('gear'); }
          } }, k.items.length >= IT.CAP ? 'Your pack is full' : missing.length ? 'Needs ' + missing.join(', ') : 'Forge')));
    }
    drawForms(); drawMats(); drawDims(); recalc();
    return h('div', { class: 'stack smith' },
      h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Forge'), chip(k.items.length + ' / ' + IT.CAP + ' carried')),
        h('p', { class: 'note' }, 'Choose a form, a material and its measures. Its mass comes from the volume and the density; how fast you swing it, from your strength against its weight; what it lands, from ½Iω². Heavier is slower and hits harder, until it is more than you can hold.'),
        h('div', { class: 'fl-row' }, h('span', null, 'Form'), forms), h('div', { class: 'fl-row' }, h('span', null, 'Material'), mats), dims, h('label', { class: 'fl-row' }, h('span', null, 'Name'), name)),
      h('section', { class: 'card' }, pic, sheet, foot));
  }
  /* what you carry, what you hold, and the numbers of each */
  function gearView(atSmith) {
    var IT = window.ELY_ITEMS, m = me(), k = SYS.kit(m);
    if (!IT) return h('section', { class: 'card' }, h('p', { class: 'note' }, 'No arms in this world yet.'));
    var main = IT.equipped(m, 'main'), off = IT.equipped(m, 'off'), st = IT.strike(m);
    var refresh = function () { if (atSmith) openSmith('gear'); else openStatus('gear'); };
    var stock = IT.MAT_IDS.filter(function (id) { return k.mats[id]; });
    return h('div', { class: 'stack smith' }, atSmith ? null : armsCards(),
      !atSmith ? null : h('section', { class: 'card' }, h('h3', null, 'In hand'),
        kvRows([['Main hand', main ? main.name : 'empty'], ['Other hand', off ? off.name + ' · takes ' + Math.round(IT.guardOf(m) * 100) + '% of a blow from the front' : main && IT.two(main) ? 'on the ' + main.name : 'empty']]),
        st ? h('p', { class: 'note' }, 'Strike with R or the first hotbar slot: power ' + st.p + ', reaches ' + st.reach.toFixed(2) + ' m, lands ' + fmtJ(st.joules) + '. Skill of arms LV ' + st.lv + '.') : h('p', { class: 'note' }, atSmith ? 'Forge something, then take it in hand.' : 'The smithy is on the west side of the City.')),
      h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Carried'), chip(k.items.length + ' / ' + IT.CAP)),
        k.items.length ? h('ul', { class: 'gear' }, k.items.map(function (it) {
          var ph = IT.physics(m, it, it.wear), on = k.eq.main === it.id || k.eq.off === it.id, det = h('div', { class: 'gdet', hidden: true }, armPicture(it, ph), kvRows(armSheet(ph)), ph.ok ? null : h('div', { class: 'refuse' }, ph.why.map(function (w) { return h('p', null, w); })));
          var slot = IT.FORMS[it.form].off ? 'off' : 'main';
          return h('li', { class: on ? 'on' : '', style: { '--c': IT.MAT[it.mat].col } },
            h('div', { class: 'skn' }, h('b', null, it.name), h('small', null, IT.MAT[it.mat].name + ' ' + IT.FORMS[it.form].name.toLowerCase() + ' · ' + IT.kg(ph.m) + (ph.mode === 'none' ? '' : ' · ' + n3(ph.reach) + ' m reach'))),
            h('div', { class: 'skx' }, ph.mode === 'none' ? chip(Math.round(ph.guard * 100) + '% guard') : [chip('power ' + ph.p), chip(fmtJ(ph.E)), chip((Math.round(ph.ms / 10) / 100) + ' s')], ph.worn ? chip('blunted', 'st warn') : ph.blows < 9999 && it.wear ? chip(it.wear + ' / ' + ph.blows) : null),
            h('div', { class: 'gbtn' },
              h('button', { class: 'mini', onclick: function () { det.hidden = !det.hidden; } }, 'numbers'),
              on ? h('button', { class: 'mini', onclick: async function () { if (await call('unequip', { slot: slot })) refresh(); } }, 'put away')
                : h('button', { class: 'mini', disabled: !ph.ok, title: ph.ok ? '' : ph.why[0], onclick: async function () { if (await call('equip', { id: it.id })) { refresh(); tutorialArms(); } } }, 'take in hand'),
              atSmith && it.wear ? h('button', { class: 'mini', onclick: async function () { var r = await call('repair', { id: it.id }); if (r) { toast('Reground for ' + r.paid + ' coins.'); refresh(); } } }, 'regrind · ' + IT.repairCost(it)) : null,
              h('button', { class: 'mini del', onclick: async function (e) { var b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'sure?'; setTimeout(function () { delete b.dataset.armed; b.textContent = 'scrap'; }, 2500); return; } var r = await call('scrap', { id: it.id }); if (r) { toast('Scrapped. Back: ' + (Object.keys(r.back).map(function (x) { return r.back[x] + ' kg ' + x; }).join(', ') || 'nothing')); refresh(); } } }, 'scrap')),
            det);
        })) : h('p', { class: 'note' }, 'Nothing yet.')),
      h('section', { class: 'card' }, h('h3', null, 'Stock'), stock.length ? kvRows(stock.map(function (id) { return [IT.MAT[id].name, k.mats[id] + ' kg']; })) : h('p', { class: 'note' }, 'No stock. Beasts leave bone; caches hold wood, stone and stranger things; the smith sells oak, bronze, iron and steel.'),
        h('p', { class: 'note' }, IT.MAT_IDS.map(function (id) { var mt = IT.MAT[id]; return mt.name + ': ' + mt.rho + ' kg/m³, ' + mt.yield + ' MPa'; }).join(' · '))));
  }
  function tutorialArms() { if (W) { var st = window.ELY_ITEMS.strike(me()); if (st) banner('In hand', st.name + ' · R to strike · reaches ' + st.reach.toFixed(1) + ' m'); } }
  X.smith = openSmith; X.picOf = picOf; X.closePanel = closePanel;

  /* the Adventurers' Guild: every hall is the same hub */
  function openGuild(t, arg) {
    var tabs = [['room', 'People'], ['board', 'Today’s tasks'], ['forum', 'Letters'], ['ledger', 'Ledger']].map(function (x) { x[3] = function () { openGuild(x[0]); }; return x; });
    var body = t === 'room' ? guildRoom() : t === 'board' ? h('div', { class: 'stack' }, window.ELY_SAGA && window.ELY_SAGA.card ? window.ELY_SAGA.card() : null, X.views.bountyCard() || h('p', { class: 'note' }, 'Tasks are for mortals.')) : t === 'ledger' ? X.views.roster() : X.views.guild(arg);
    openPanel('guild', 'Adventurers’ Guild', tabs, t, body);
  }
  X.guildHub = openGuild;
  function guildHub(t) { if (panel && !panel.hidden && panel.dataset.v === 'guild' && t === 'room' && !(document.activeElement && panel.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && draft)) openGuild('room'); } // never pull the box out from under your fingers
  var folk = { at: 0, list: [] }, draft = '';
  async function guildRoom() { // who there is, who is here now, a word with them, or a bout
    var input = h('input', { maxlength: 200, value: draft, placeholder: 'say something to everyone in Elysium', oninput: function () { draft = input.value; } }), here = {}; present.forEach(function (p) { here[p.id] = 1; });
    if (Date.now() - folk.at > 30000) folk = { at: Date.now(), list: await X.realm().characters() };
    var list = folk.list.filter(function (c) { return c.id !== me().id && c.alias; }).sort(function (a, b) { return (here[b.id] || 0) - (here[a.id] || 0) || b.level - a.level; }), god = isOwner();
    return h('div', { class: 'stack' }, h('section', { class: 'card room' }, h('div', { class: 'cardhead' }, h('h3', null, 'What people are saying'), chip((lobbyL.filter(function (p) { return p.s === srv; }).length || 1) + ' here now')),
      roomLog.length ? h('ol', { class: 'room-log' }, roomLog.slice(-30).map(function (m) { return h('li', null, h('b', null, m.alias), ' ', m.text); })) : h('p', { class: 'note' }, 'Nobody has spoken since you arrived.'),
      room ? h('form', { class: 'row', onsubmit: function (e) { e.preventDefault(); var t = input.value.trim(); if (t && room) shoutAll(t); input.value = draft = ''; } }, input, h('button', { class: 'btn', type: 'submit' }, 'Say')) : null),
      h('section', { class: 'card' }, h('h3', null, 'Everyone'), h('p', { class: 'note' }, 'Duel anyone, here or not: their own habits fight for them, at their full strength. Nothing is lost but pride.'),
        h('ul', { class: 'foes' }, list.length ? list.map(function (c) { X.guard(c); return h('li', null, portrait(c, 44, { round: true, frame: false }), h('div', null, h('b', null, c.alias), h('small', null, (here[c.id] ? 'here now · ' : '') + 'level ' + fmt(c.level) + ' · ' + (c.species || '') + ' · ' + c.affinity)), h('span'),
          god ? X.giftSelect(c) : null, h('button', { class: 'btn', onclick: function () { duel(c); } }, 'Duel')); }) : h('li', { class: 'empty' }, 'No one else has arrived yet.'))));
  }
  /* the map: only what you have seen, and pins you place yourself */
  var fog = (function () {
    var N = 64, key = function () { return 'ely.fog.' + (me() ? me().id : ''); }, grid = null, dirty = 0;
    function load() { try { grid = new Uint8Array(JSON.parse(localStorage.getItem(key()) || '[]')); } catch (e) { grid = new Uint8Array(0); } if (grid.length !== N * N) grid = new Uint8Array(N * N); }
    return {
      N: N,
      reveal: function (x, z) {
        if (!grid) load(); var cs = GEO.SIZE / N, ci = Math.floor((x + GEO.SIZE / 2) / cs), cj = Math.floor((z + GEO.SIZE / 2) / cs), r = 3;
        for (var i = ci - r; i <= ci + r; i++) for (var j = cj - r; j <= cj + r; j++) { if (i < 0 || j < 0 || i >= N || j >= N || (i - ci) * (i - ci) + (j - cj) * (j - cj) > r * r) continue; if (!grid[j * N + i]) { grid[j * N + i] = 1; dirty++; } }
        if (dirty > 6) { dirty = 0; try { localStorage.setItem(key(), JSON.stringify(Array.from(grid))); } catch (e) {} }
      },
      seen: function (i, j) { if (!grid) load(); return !!grid[j * N + i]; }
    };
  })();
  /* the drawn map (v32): an old atlas page. Relief lit from the north-west in inks on parchment, water with a hard shore, the real trees stamped where they really stand,
     and a small coloured drawing for every place. Painted a few rows at a time so nothing stalls */
  var MAPIMG = null, MAPN = 860, mapRow = 0, mapPrev = null, mapDone = [], PIC = window.ELY_PIC;
  function mapImage() { if (!MAPIMG) { MAPIMG = document.createElement('canvas'); MAPIMG.width = MAPIMG.height = MAPN; paintMap(); } return MAPIMG; }
  function paintMap() {
    var R = MAPN, x = MAPIMG.getContext('2d'), ZC = ATLAS.INK, t0 = performance.now(), px = GEO.SIZE / R;
    while (mapRow < R && performance.now() - t0 < 9) {
      var img = x.createImageData(R, 1), row = new Float32Array(R), wz = -GEO.SIZE / 2 + (mapRow + 0.5) * px;
      for (var i = 0; i < R; i++) {
        var wx = -GEO.SIZE / 2 + (i + 0.5) * px, y = row[i] = GEO.height(wx, wz), o = i * 4, up = mapPrev ? mapPrev[i] : y, lf = i ? row[i - 1] : y, c, sh, sl = Math.abs(y - up) + Math.abs(y - lf);
        if (y < 0) { var dp = Math.min(1, -y / 5); c = [112 - 44 * dp, 158 - 52 * dp, 170 - 42 * dp]; sh = up >= 0 || lf >= 0 ? 0.55 : 1; if (((mapRow + Math.round(Math.sin(i / 7) * 2)) % 9) === 0 && dp > 0.3) sh *= 1.08; }
        else { var zj = Math.hypot(wx - GEO.CITY.x, wz) < 175 ? 0 : (GEO.fbm(wx * 0.012 + 7, wz * 0.012, 3) - 0.5) * 110 + (GEO.hash2(i, mapRow) - 0.5) * 16; var zn = GEO.zoneAt(wx + zj, wz + zj * 0.6); c = ZC[zn === 'city' && Math.hypot(wx - GEO.CITY.x, wz) > 128 ? 'edge' : zn]; sh = Math.max(0.5, Math.min(1.28, 0.95 + ((y - up) + (y - lf)) * 0.085 + Math.min(0.1, y / 900))); if (Math.floor(y / 16) !== Math.floor(up / 16) || Math.floor(y / 16) !== Math.floor(lf / 16)) sh *= 0.88; if (sl > 3.2 && (i * 2 + mapRow) % 5 < 2) sh *= 0.72; sh *= 0.97 + 0.06 * GEO.hash2(i, mapRow); if (up < 0 || lf < 0) sh *= 0.5; }
        img.data[o] = c[0] * sh; img.data[o + 1] = c[1] * sh; img.data[o + 2] = c[2] * sh; img.data[o + 3] = 255;
      }
      x.putImageData(img, 0, mapRow); mapPrev = row; mapRow++;
    }
    if (mapRow < R) return void setTimeout(paintMap, 12);
    mapDone.forEach(function (f) { f(); }); mapDone = [];
  }
  var veil = null, veilAt = 0;
  function veilImage() { // where you have not been the page is bare, soft at its edge
    var N = fog.N; if (veil && Date.now() - veilAt < 1500) return veil; veil = veil || document.createElement('canvas'); veil.width = veil.height = N; veilAt = Date.now();
    var x = veil.getContext('2d'), img = x.createImageData(N, N); for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var o = (j * N + i) * 4; img.data[o] = 176; img.data[o + 1] = 156; img.data[o + 2] = 118; img.data[o + 3] = fog.seen(i, j) ? 0 : 255; } x.putImageData(img, 0, 0); return veil;
  }
  function seenPlaces() {
    var known = (W ? W.known() : []).concat(SYS.kit(me()).found || []), cs = GEO.SIZE / fog.N;
    return GEO.allPlaces().filter(function (p) { return p.kind !== 'cache' && p.kind && (p.zone ? known.indexOf(p.id) >= 0 : fog.seen(Math.floor((p.x + GEO.SIZE / 2) / cs), Math.floor((p.z + GEO.SIZE / 2) / cs))); });
  }
  var woods = null; function woodsOf() { if (woods || !W || !W.trees || !W.trees.length) return woods || []; woods = W.trees.map(function (t, i) { return [t.x, t.z, GEO.zoneAt(t.x, t.z), GEO.hash2(i, 3), t]; }).sort(function (a, b) { return a[1] - b[1]; }); return woods; }
  function landOf(p) { return p.id === 'tree' ? 'tree' : ({ hamlet: 1, glade: 1, site: 1 })[p.kind] ? p.kind : p.kind; }
  /* draw the world round (cx, cz) at k pixels a metre; used by the big map and the small one */
  function drawMap(ctx, w, hh, cx, cz, k, o) {
    var X = function (x) { return w / 2 + (x - cx) * k; }, Y = function (z) { return hh / 2 + (z - cz) * k; }, S = GEO.SIZE * k, ox = X(-GEO.SIZE / 2), oy = Y(-GEO.SIZE / 2), again = o.again, s = o.s || (W ? W.state : null), way = s && s.objective && s.objective.way;
    var V = { x0: cx - w / 2 / k * (o.turn != null ? 1.5 : 1), x1: cx + w / 2 / k * (o.turn != null ? 1.5 : 1), z0: cz - hh / 2 / k * (o.turn != null ? 1.5 : 1), z1: cz + hh / 2 / k * (o.turn != null ? 1.5 : 1) }, homeIn = V.x0 < 850 && V.x1 > -850 && V.z0 < 850 && V.z1 > -850; o.hits = [];
    ctx.fillStyle = o.big ? '#919280' : '#8f7d5c'; ctx.fillRect(0, 0, w, hh); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = o.big ? 'high' : 'medium'; ATLAS.under(ctx, X, Y, k, V, again, !o.big); if (homeIn) ctx.drawImage(mapImage(), ox, oy, S, S);
    var up = function (x, y, f) { if (!o.turn) return f(x, y); ctx.save(); ctx.translate(x, y); ctx.rotate(-o.turn); f(0, 0); ctx.restore(); }, off = function (x, y, m) { return x < -m || y < -m || x > w + m || y > hh + m; };
    ctx.lineJoin = ctx.lineCap = 'round';
    var line = function (pl) { ctx.beginPath(); pl.forEach(function (p, i) { if (i) ctx.lineTo(X(p[0]), Y(p[1])); else ctx.moveTo(X(p[0]), Y(p[1])); }); ctx.stroke(); };
    [['rgba(70,46,28,.55)', Math.max(2.4, k * 3.4)], ['#e2cda0', Math.max(1.3, k * 2.4)]].forEach(function (st) { ctx.strokeStyle = st[0]; ctx.lineWidth = st[1]; GEO.PATHS.forEach(line); if (k > 0.7) GEO.EDGES.forEach(function (e) { line([GEO.NODES[e[0]], GEO.NODES[e[1]]]); }); });
    var steps = function (x0, z0, x1, z1, wd, along) { var n = Math.round((along ? Math.abs(x1 - x0) : Math.abs(z1 - z0)) * k / 3.2), xa = X(x0), xb = X(x1), ya = Y(z0), yb = Y(z1), hw = wd * k; if (off((xa + xb) / 2, (ya + yb) / 2, 400) || n < 4) return; ctx.fillStyle = '#d8ccb4'; ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 1.1; if (along) { ctx.fillRect(xa, ya - hw, xb - xa, hw * 2); ctx.strokeRect(xa, ya - hw, xb - xa, hw * 2); } else { ctx.fillRect(xa - hw, yb, hw * 2, ya - yb); ctx.strokeRect(xa - hw, yb, hw * 2, ya - yb); } ctx.lineWidth = 0.7; ctx.beginPath(); for (var i = 1; i < n; i++) { var t = i / n; if (along) { ctx.moveTo(xa + (xb - xa) * t, ya - hw); ctx.lineTo(xa + (xb - xa) * t, ya + hw); } else { ctx.moveTo(xa - hw, ya + (yb - ya) * t); ctx.lineTo(xa + hw, ya + (yb - ya) * t); } } ctx.stroke(); };
    steps(GEO.RAMP.x0, GEO.RAMP.z, GEO.RAMP.x1, GEO.RAMP.z, GEO.RAMP.w, true); steps(GEO.CLIMB.x, GEO.CLIMB.z0, GEO.CLIMB.x, GEO.CLIMB.z1, GEO.CLIMB.w, false);
    if (PIC && homeIn && k > 0.25) { var ts = Math.max(6, Math.min(24, k * 9)), part = Math.min(1, Math.max(0.1, k * k * 0.9)); woodsOf().forEach(function (t) { if (t[3] > part || t[4].down) return; var x = X(t[0]), y = Y(t[1]); if (off(x, y, 20)) return; var im = PIC.flora(t[2], again); if (im) up(x, y, function (x, y) { ctx.drawImage(im, x - ts / 2, y - ts * 0.86, ts, ts); }); }); }
    if (homeIn) { ctx.globalAlpha = 0.66; ctx.drawImage(veilImage(), ox, oy, S, S); ctx.globalAlpha = 1; } ATLAS.veil(ctx, X, Y, k, me().id);
    if (way && way.length) [['rgba(58,30,12,.8)', o.big ? 7 : 5.5, []], ['#ffb93f', o.big ? 4 : 3, []], ['#fff3cf', 1.4, [2, 9]]].forEach(function (st) { ctx.strokeStyle = st[0]; ctx.lineWidth = st[1]; ctx.setLineDash(st[2]); ctx.beginPath(); ctx.moveTo(X(s.x), Y(s.z)); way.forEach(function (q) { ctx.lineTo(X(q[0]), Y(q[1])); }); ctx.stroke(); ctx.setLineDash([]); });
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var text = function (t, x, y, font, col, halo) { ctx.font = font; ctx.lineWidth = 4; ctx.strokeStyle = halo || 'rgba(238,224,190,.86)'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
    var lb = []; if (o.big) ATLAS.lands(SYS.kit(me()), k, me().id).forEach(function (l) { var x = X(l[1]), y = Y(l[2]), hw = l[0].length * (k < 0.05 ? 3.9 : k < 0.1 ? 6.6 : 9); if (off(x, y, 120) || lb.some(function (q) { return Math.abs(q[0] - x) < q[2] + hw && Math.abs(q[1] - y) < 15; })) return; lb.push([x, y, hw]); ctx.save(); try { ctx.letterSpacing = k < 0.05 ? '1px' : '4px'; } catch (e) {} text(l[0].toUpperCase(), x, y, '600 ' + (k < 0.05 ? 9.5 : k < 0.1 ? 13 : 19) + 'px "Cormorant Garamond", serif', 'rgba(74,46,30,.8)', 'rgba(238,224,190,.5)'); ctx.restore(); });
    if (o.big && homeIn && k > 0.3 && k < 1.4) [['edge', -330, -230], ['hollows', 0, -460], ['jungle', 0, 420], ['grove', 270, -240], ['heart', 600, -400]].forEach(function (z) { ctx.save(); try { ctx.letterSpacing = '4px'; } catch (e) {} text(zoneName(z[0]).toUpperCase(), X(z[1]), Y(z[2]), '600 ' + (k < 0.6 ? 12 : 20) + 'px "Cormorant Garamond", serif', 'rgba(74,46,30,.72)', 'rgba(238,224,190,.4)'); ctx.restore(); });
    /* places: the drawing first, then its name wherever there is room for it. What there is no room for is named when you come closer */
    var box = [], hit = function (b) { return box.some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; }); }, sz = o.big ? k < 0.05 ? 17 : k < 0.12 ? 23 : Math.max(27, Math.min(46, 24 + k * 9)) : 25, names = [], gx = null, gy = null;
    if (W && s.objective && o.big) { gx = X(s.objective.x); gy = Y(s.objective.z); ctx.font = '700 16px "Cormorant Garamond", serif'; var gw = ctx.measureText(s.objective.label || '').width / 2 + 9; box.push([gx - gw, gy - 40, gx + gw, gy + 6]); }
    seenPlaces().concat([{ id: 'tree', kind: 'tree', name: 'The great tree', x: GEO.TREE.x, z: GEO.TREE.z, zone: 'heart' }]).forEach(function (p) {
      var x = X(p.x), y = Y(p.z), far = !p.zone && o.big && k < 1.1; if (off(x, y, 24) || far && p.kind !== 'well' || k < 0.25 && !far) return; if (o.big) o.hits.push([x, y, p, far && k < 0.25 ? 'City of Monks' : p.name]); // the City's houses appear as you look closer
      var kind = far ? 'city' : landOf(p), q = far ? sz * 1.35 : p.kind === 'pagoda' || p.kind === 'tree' ? sz * 1.3 : sz, im = PIC && PIC.land(kind, again); if (im) up(x, y, function (x, y) { ctx.drawImage(im, x - q / 2, y - q * 0.72, q, q); });
      if (o.big) names.push([far ? 'City of Monks' : p.name, x, y, q, far || p.kind === 'pagoda' || p.kind === 'tree' ? 0 : p.zone ? 1 : 2]); if (o.big) box.push([x - q * 0.36, y - q * 0.6, x + q * 0.36, y + q * 0.2]);
    });
    ATLAS.places(SYS.kit(me()), k, V).forEach(function (q) { var p = q[0], x = X(p.x), y = Y(p.z), im = PIC && PIC.land(q[1], again), z = q[3] ? sz * 0.92 : sz * 1.1; ctx.globalAlpha = q[4] ? 0.6 : 1; if (im) up(x, y, function (x, y) { ctx.drawImage(im, x - z / 2, y - z * 0.72, z, z); }); ctx.globalAlpha = 1; if (!o.big) return; o.hits.push([x, y, p, q[2]]); box.push([x - z * 0.36, y - z * 0.6, x + z * 0.36, y + z * 0.2]); if (q[3] < 2 || k > 0.16) names.push([q[2], x, y, z, k < 0.05 ? q[3] + 2 : q[3]]); if (o.wells && !q[4] && (p.kind === 'well' || p.kind === 'town' && (SYS.kit(me()).wells || []).indexOf('w:' + p.land) >= 0)) { ctx.strokeStyle = '#1d8f7c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - z * 0.2, z * 0.62, 0, 7); ctx.stroke(); } });
    if (o.wells) o.hits.forEach(function (q) { if (q[2].kind !== 'well' || q[2].land || q[2].id !== 'well' && (SYS.kit(me()).wells || []).indexOf(q[2].id) < 0) return; ctx.strokeStyle = '#1d8f7c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q[0], q[1] - sz * 0.2, sz * 0.62, 0, 7); ctx.stroke(); });
    names.sort(function (a, b) { return a[4] - b[4]; }).forEach(function (n) { var font = (k < 0.05 ? '600 11px' : n[4] ? '600 14px' : '700 17px') + ' "Cormorant Garamond", serif'; ctx.font = font; var hw = ctx.measureText(n[0]).width / 2 + 3, spots = [[0, n[3] * 0.28 + 9], [0, -n[3] * 0.72 - 8], [hw + n[3] * 0.44, -3], [-hw - n[3] * 0.44, -3]]; for (var i = 0; i < 4; i++) { var tx = n[1] + spots[i][0], ty = n[2] + spots[i][1], b = [tx - hw, ty - 7, tx + hw, ty + 7]; if (hit(b)) continue; box.push(b); text(n[0], tx, ty, font, '#2c1a12'); return; } });
    (o.pins || []).forEach(function (p) { var x = X(p[0]), y = Y(p[1]); ctx.fillStyle = '#c8372f'; ctx.strokeStyle = '#2a0a0a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 11); ctx.arc(x, y - 13, 5.4, 2.7, 6.72); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    if (W) {
      W.radar(o.big ? 60 : 75).forEach(function (m) { ctx.fillStyle = m[2] === 'remote' ? '#2f7fd8' : m[2] === 'pet' ? '#3fa04a' : '#d8301f'; ctx.strokeStyle = '#1c1010'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(X(m[0]), Y(m[1]), m[3] === 'boss' ? 5 : 3.2, 0, 7); ctx.fill(); ctx.stroke(); });
      if (s.objective) { gx = X(s.objective.x); gy = Y(s.objective.z); var dx = gx - w / 2, dy = gy - hh / 2, L = Math.hypot(dx, dy), lim = o.big ? 1e9 : w / 2 - 11; if (L > lim) { gx = w / 2 + dx / L * lim; gy = hh / 2 + dy / L * lim; } up(gx, gy, function (x, y) { ctx.fillStyle = '#ffc64f'; ctx.strokeStyle = '#3a2008'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 10); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke(); if (o.big) { var t = s.objective.label || ''; ctx.font = '700 16px "Cormorant Garamond", serif'; var hw = ctx.measureText(t).width / 2 + 9; ctx.fillStyle = '#2a1712'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - hw, y - 36, hw * 2, 21, 10) : ctx.rect(x - hw, y - 36, hw * 2, 21); ctx.fill(); ctx.fillStyle = '#ffd98a'; ctx.fillText(t, x, y - 25); } }); }
      ctx.save(); ctx.translate(X(s.x), Y(s.z)); ctx.rotate(s.heading * Math.PI / 180);
      var g = ctx.createRadialGradient(0, 0, 2, 0, 0, 40); g.addColorStop(0, 'rgba(255,250,225,.75)'); g.addColorStop(1, 'rgba(255,250,225,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 40, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6dc'; ctx.strokeStyle = '#7a1e18'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-7.5, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (!o.big) return; // the edge of the page: a double rule, a compass, a scale
    ctx.strokeStyle = '#2c1a12'; ctx.lineWidth = 5; ctx.strokeRect(2.5, 2.5, w - 5, hh - 5); ctx.lineWidth = 1; ctx.strokeRect(9.5, 9.5, w - 19, hh - 19);
    ctx.save(); ctx.translate(w - 50, 54); ctx.fillStyle = 'rgba(238,224,190,.85)'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); ctx.stroke(); for (var i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); var l = i % 2 ? 15 : 25; ctx.beginPath(); ctx.moveTo(0, -l); ctx.lineTo(4, -5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = i ? '#2c1a12' : '#a8261c'; ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -l); ctx.lineTo(-4, -5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fillStyle = i ? '#f2e6c6' : '#e2604c'; ctx.fill(); ctx.stroke(); ctx.restore(); } ctx.restore(); text('N', w - 50, 17, '700 15px "Cormorant Garamond", serif', '#a8261c');
    var m = [10, 25, 50, 100, 200, 500, 1000, 2000, 5000].filter(function (v) { return v * k < 150; }).pop() || 10; ctx.fillStyle = 'rgba(238,224,190,.85)'; ctx.fillRect(18, hh - 38, m * k + 16, 23); for (i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f2e6c6' : '#2c1a12'; ctx.fillRect(26 + m * k / 4 * i, hh - 21, m * k / 4, 4); } ctx.strokeRect(26, hh - 21, m * k, 4); text(m >= 1000 ? m / 1000 + ' km' : m + ' m', 26 + m * k / 2, hh - 30, '700 12px "Cormorant Garamond", serif', '#2c1a12');
  }
  function openMap(opt) {
    var from = opt && opt.from, OPT = { big: true, wells: !!from }; tutorial.did('map');
    var SW = Math.round(Math.min(innerWidth * 0.92, 1180)), SH = Math.round(Math.max(260, innerHeight - (phone ? 210 : 190))), dpr = Math.min(2, devicePixelRatio || 1), cv = h('canvas', { class: 'map-cv', width: SW * dpr, height: SH * dpr, style: { width: SW + 'px', height: SH + 'px' } }), ctx = cv.getContext('2d'), key = 'ely.pins.' + me().id, pins = JSON.parse(localStorage.getItem(key) || '[]');
    var REACH = GEO.LIMIT || GEO.SIZE / 2, min = Math.min(SW, SH) / (REACH * 2), k = 1.4, s = W ? W.state : { x: GEO.CITY.x, z: GEO.CITY.z, heading: 0 }, cx = s.x, cz = s.z, ptr = {}, moved = 0, pinch = 0, live = 0;
    function fit() { var hx = SW / 2 / k, hz = SH / 2 / k, m = REACH; cx = hx >= m ? 0 : Math.max(-m + hx, Math.min(m - hx, cx)); cz = hz >= m ? 0 : Math.max(-m + hz, Math.min(m - hz, cz)); }
    function frame() { /* you, the way, and where it goes, all in view */ var n = W ? W.state : s, L = [[n.x, n.z]].concat(n.objective && n.objective.way || []), a = L.map(function (q) { return q[0]; }), b = L.map(function (q) { return q[1]; }), x0 = Math.min.apply(0, a), x1 = Math.max.apply(0, a), z0 = Math.min.apply(0, b), z1 = Math.max.apply(0, b); cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; k = Math.max(min, Math.min(2.4, (SW - 160) / Math.max(1, x1 - x0), (SH - 130) / Math.max(1, z1 - z0))); }
    frame(); if (from) { cx = from.x; cz = from.z; k = 0.13; }
    function draw() { fit(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); OPT.pins = pins; OPT.again = later; drawMap(ctx, SW, SH, cx, cz, k, OPT); } var due = 0; function later() { if (!due) due = setTimeout(function () { due = 0; draw(); }, 60); }
    function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * SW, (e.clientY - r.top) / r.height * SH]; }
    function zoom(f, q) { var x = cx + (q[0] - SW / 2) / k, z = cz + (q[1] - SH / 2) / k; k = Math.max(min, Math.min(8, k * f)); cx = x - (q[0] - SW / 2) / k; cz = z - (q[1] - SH / 2) / k; draw(); }
    cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0014), at(e)); }, { passive: false });
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); ptr[e.pointerId] = at(e); if (Object.keys(ptr).length === 1) moved = 0; pinch = 0; });
    cv.addEventListener('pointermove', function (e) {
      var o = ptr[e.pointerId]; if (!o) return; var q = at(e), ids = Object.keys(ptr); ptr[e.pointerId] = q; moved += Math.abs(q[0] - o[0]) + Math.abs(q[1] - o[1]);
      if (ids.length > 1) { var a = ptr[ids[0]], b = ptr[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); pinch = d; return; }
      cx -= (q[0] - o[0]) / k; cz -= (q[1] - o[1]) / k; draw();
    });
    cv.addEventListener('pointercancel', function (e) { delete ptr[e.pointerId]; });
    cv.addEventListener('pointerup', function (e) {
      var was = Object.keys(ptr).length; delete ptr[e.pointerId]; if (moved > 9 || was > 1) return;
      var q = at(e), hitP = (OPT.hits || []).map(function (t) { return [Math.hypot(t[0] - q[0], t[1] - 8 - q[1]), t]; }).filter(function (t) { return t[0] < (phone ? 26 : 19); }).sort(function (a, b) { return a[0] - b[0]; })[0]; if (hitP) return pick(hitP[1][2], hitP[1][3]); card.hidden = true;
      var x = cx + (q[0] - SW / 2) / k, z = cz + (q[1] - SH / 2) / k, i = pins.findIndex(function (p) { return Math.hypot(p[0] - x, p[1] - z) < 16 / k; });
      if (i >= 0) pins.splice(i, 1); else pins.push([Math.round(x), Math.round(z)]); localStorage.setItem(key, JSON.stringify(pins)); draw();
    });
    var card = h('div', { class: 'map-card', hidden: true });
    function dive(a) { var st = W.state; return call('well', Object.assign({ from: from.id, x: Math.round(st.x), z: Math.round(st.z) }, a)).then(async function (r) { if (!r || !r.to) return; closePanel(); if (window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 2 }); await curtainDown('Down, and along, and up.'); W.place(r.to.x + 3.4, r.to.z + 1.2, -1.9); W.setSpawns([]); ATLAS.reveal(me().id, r.to.x, r.to.z); await wait(300); await curtainUp(); banner(r.to.name, GEO.isHome(r.to.x, r.to.z) ? 'the same water' : 'in ' + GEO.landAt(r.to.x, r.to.z).name); }); }
    function pick(p, name) { // what is this, and how do I get there
      var kt = SYS.kit(me()), l = p.land && GEO.landById(p.land), got = !p.land || (kt.found || []).concat(kt.wells || []).indexOf(p.id) >= 0, K = p.sight === 'lair' ? window.ELY_LANDS.king(p.land) : null, dead = K && (kt.kings || {})[p.land], s = W ? W.state : null, mk = W && W.marker, on = mk && mk.id === p.id, wid = p.kind === 'town' ? 'w:' + p.land : p.id, can = from && (p.kind === 'well' || p.kind === 'town') && wid !== from.id && (wid === 'well' || (kt.wells || []).indexOf(wid) >= 0);
      card.innerHTML = ''; card.hidden = false; var im = PIC && PIC.land(K ? (dead ? 'fallen' : 'king') : p.kind === 'town' ? 'town-' + p.zone : p.kind === 'well' ? 'well' : p.sight || p.kind, function () { pick(p, name); }); if (im) { var c2 = im.cloneNode(); c2.alt = ''; card.append(c2); }
      card.append(h('div', null, h('b', null, name), h('small', null, [l ? l.name : null, K ? (dead ? 'you killed it' : 'level ' + K.L) : l && p.kind === 'town' ? 'levels ' + l.lv.join('–') : null, s ? (function (d) { return d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'; })(Math.hypot(p.x - s.x, p.z - s.z)) : null, got ? null : 'somebody told you about it'].filter(Boolean).join(' · '))),
        can ? h('button', { class: 'btn gold', onclick: function () { dive({ to: wid }); } }, 'Come up here') : !from && W ? h('button', { class: 'btn', onclick: function () { W.setMarker(on ? null : { id: p.id, x: p.x, z: p.z, clear: p.clear, label: name }); if (on) { card.hidden = true; draw(); } else { frame(); draw(); pick(p, name); } } }, on ? 'Never mind' : 'Show me the way') : null);
    }
    draw(); if (mapRow < MAPN) mapDone.push(draw);
    live = setInterval(function () { if (!document.body.contains(cv)) return clearInterval(live); if (!Object.keys(ptr).length) draw(); }, 700);
    var b = function (pic, t, f) { return h('button', { class: 'map-b', title: t, 'aria-label': t, onclick: f }, PIC(pic, 24)); }, key1 = function (pic, t) { return h('span', null, PIC(pic, 18), t); };
    openPanel('map', 'Map' + (last.clock ? ' · ' + String(last.clock.h).padStart(2, '0') + ':' + String(last.clock.m).padStart(2, '0') + ', day ' + last.clock.day : ''), null, null, h('div', { class: 'mapbox' }, h('div', { class: 'map-wrap' }, cv, h('div', { class: 'map-tools' }, b('plus', 'Closer', function () { zoom(1.5, [SW / 2, SH / 2]); }), b('minus', 'Further out', function () { zoom(1 / 1.5, [SW / 2, SH / 2]); }), b('diamond', 'Me, and where I am going', function () { frame(); draw(); }), b('all', 'Everything', function () { k = min; cx = cz = 0; draw(); })), card),
      from ? h('div', { class: 'map-dive' }, h('b', null, 'The water under every well is the same water.'), ' Choose one you have drunk from.', (window.ELY_PARTYUI && window.ELY_PARTYUI.data.party ? window.ELY_PARTYUI.data.party.members : []).filter(function (m) { return String(m.id) !== String(me().id); }).map(function (m) { return h('button', { class: 'btn', onclick: function () { dive({ mate: m.id }); } }, 'Go to ' + m.alias); })) : null,
      h('p', { class: 'map-key' }, key1('arrow', 'you'), key1('diamond', 'go here next'), key1('lamp', 'the lit way'), key1('dot', 'danger'), h('span', { class: 'dim' }, phone ? 'drag, pinch · tap a place, or the ground to pin it' : 'drag, scroll · click a place, or the ground to pin it'))));
  }
  var miniAt = 0;
  function miniMap(s) { // the ground near you, in the corner; click it for the whole map
    if (phone || !W) return; if (!H.mini) { H.mini = h('canvas', { class: 'h-mini', width: 340, height: 340, title: 'Open the map (M)', onclick: openMap }); hud.append(H.mini); }
    if (Date.now() - miniAt < 180) return; miniAt = Date.now(); var pins = []; try { pins = JSON.parse(localStorage.getItem('ely.pins.' + me().id) || '[]'); } catch (e) {}
    var c = H.mini.getContext('2d'); var a = s.heading * Math.PI / 180; c.setTransform(2, 0, 0, 2, 0, 0); c.translate(85, 85); c.rotate(-a); c.translate(-85, -85); drawMap(c, 170, 170, s.x, s.z, 1.05, { s: s, pins: pins, turn: -a }); /* ahead of you is up */ c.setTransform(2, 0, 0, 2, 170 - 2 * Math.sin(a) * 74, 170 - 2 * Math.cos(a) * 74); c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3; c.strokeStyle = '#090812'; c.strokeText('N', 0, 0); c.fillStyle = '#fff'; c.fillText('N', 0, 0);
  }

  /* ───────────── touch controls ───────────── */
  function buildTouch() {
    var stick = h('div', { class: 't-stick' }, h('i')), knob = stick.firstChild, id = null, cx = 0, cy = 0;
    stick.addEventListener('pointerdown', function (e) { id = e.pointerId; var r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(id); move(e); });
    stick.addEventListener('pointermove', function (e) { if (e.pointerId === id) move(e); });
    stick.addEventListener('pointerup', function () { id = null; knob.style.transform = ''; W && W.setJoystick(0, 0, false); });
    function move(e) { var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy), m = 46, k = Math.min(1, d / m); dx = dx / (d || 1) * Math.min(d, m); dy = dy / (d || 1) * Math.min(d, m); knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; W && W.setJoystick(dx / m, -dy / m, k > 0.95); }
    hud.append(stick); if (window.ELY_EASE) window.ELY_EASE.touch(hud); // the right thumb: elysium-ease.js
    hud.append(H.horse = h('button', { class: 't-btn horse', onpointerdown: function (e) { e.preventDefault(); if (W && W.ride) W.ride.whistle(); } }, 'Horse')); H.horse.hidden = true;
    setInterval(function () { if (!H.horse || !W || !W.state) return; var kt = SYS.kit(me()); H.horse.hidden = !kt.horse || W.state.zone === 'city' && GEO.isHome(W.state.x, W.state.z); }, 1500);
    hud.classList.add('touch');
  }

  /* ───────────── the novice's path ─────────────
     One thing at a time, learnt by doing, with Brother Ilo walking you to each place. The step you are on is lit:
     the lanterns on the way ahead burn, and the compass points at it. */
  var tutorial = (function () {
    var seen = {}, stepAt = -1, led = -1;
    function T() { return window.ELY_TECH; }
    function k() { return SYS.kit(me()); }
    function know(id) { var t = T(); return !!(t && t.known(me()).some(function (x) { return x.id === id; })); }
    function lv(id) { var t = T(), r = t && t.known(me()).find(function (x) { return x.id === id; }); return r ? r.lv : 0; }
    function schoolFirst() { // the easiest technique of your own soul that a teacher in the City shows
      var t = T(); if (!t) return null; var mine = SYS.schoolsOf(me());
      var l = t.tree(me()).filter(function (x) { return x.school && mine.indexOf(x.school) >= 0 && x.teacher; });
      l.sort(function (a, b) { var s = function (x) { return x.needs.reduce(function (n, q) { return n + q.lv; }, 0); }; return s(a) - s(b); });
      return l[0] || null;
    }
    var TEACH_PLACE = { guide: null, librarian: 'library', spellwright: 'library', smith: 'smithy', dojo: 'dojo' };
    var TEACH_NPC = { guide: 'guide', librarian: 'librarian', spellwright: 'spellwright', smith: 'smith', dojo: 'monk0' };
    var key = function (a, b) { return phone ? b : a; };
    var ALL = [
      { id: 'ilo', title: 'Brother Ilo', text: function () { return key('Walk to the monk in red (W A S D) and press E.', 'Walk to the monk in red with your left thumb, then tap Talk.'); },
        to: { npc: 'guide', label: 'Brother Ilo' }, done: function () { return seen['talk:guide']; },
        line: 'You fell a long way. Most do not wake. You have nothing yet but your body. Come: first, your fists.' },
      { id: 'punch', title: 'Your fists', lead: 'training', text: function () { return 'Follow Ilo to the training yard. Face a post and punch it ' + key('(1, or click it)', '(the first slot)') + ' until your Punch reaches mastery 2.'; },
        to: { place: 'training', label: 'Training yard' }, progress: function () { return 'Punch mastery ' + lv('punch') + ' of 2'; }, done: function () { return lv('punch') >= 2; },
        line: 'Every soul starts here: a fist, and the energy behind it. Strike the post. Then again. A body learns by doing.' },
      { id: 'dodge', title: 'Get out of the way', text: function () { return 'Talk to Ilo: he will show you how to dodge. Then dodge ' + key('(Q)', '(Roll)') + ' twice.'; },
        to: { npc: 'guide', label: 'Brother Ilo' }, progress: function () { return know('dodge') ? 'Dodges ' + Math.min(2, seen['use:dodge'] || 0) + ' of 2' : 'Talk to Ilo'; }, done: function () { return know('dodge') && (seen['use:dodge'] || 0) >= 2; },
        line: 'Whatever you can take, you can also not be there for. Watch me, then do it.' },
      { id: 'block', title: 'Take a blow well', text: function () { return 'Learn Block from Ilo, then hold ' + key('X', 'the Block slot') + ' to raise your guard.'; },
        to: { npc: 'guide', label: 'Brother Ilo' }, progress: function () { return know('block') ? 'Block ' + Math.min(1, seen['use:block'] || 0) + ' of 1' : 'Talk to Ilo'; }, done: function () { return know('block') && (seen['use:block'] || 0) >= 1; },
        line: 'Now the other way: let the arms take it, over a longer distance. The same energy, spread out, does less harm.' },
      { id: 'soul', title: function () { var f = schoolFirst(); return f ? f.name : 'Your soul'; },
        text: function () { var f = schoolFirst(); if (!f) return 'Open Skills ' + key('(C)', '(✦ Status)') + ' and see what you can learn first.'; if (f.state === 'known') return 'Use ' + f.name + ' three times.';
          var miss = f.needs.filter(function (n) { return n.have < n.lv; }); if (miss.length) return 'Your soul is nearly ready for ' + f.name + '. First: ' + miss.map(function (n) { return n.name + ' ' + n.lv + ' (yours ' + n.have + ')'; }).join(', ') + '. Keep practising at the posts.';
          var tn = String(f.teacherName || 'A teacher'); return tn.charAt(0).toUpperCase() + tn.slice(1) + ' teaches ' + f.name + '. Go and learn it, then use it three times.'; },
        to: function () { var f = schoolFirst(); if (!f || f.state === 'known' || f.needs.some(function (n) { return n.have < n.lv; })) return { place: 'training', label: 'Training yard' }; var pl = TEACH_PLACE[f.teacher]; return f.teacher === 'guide' ? { npc: 'guide', label: 'Brother Ilo' } : { npc: TEACH_NPC[f.teacher], label: f.teacherName, place: pl }; },
        progress: function () { var f = schoolFirst(); return f && f.state === 'known' ? f.name + ' ' + Math.min(3, seen['use:' + f.id] || 0) + ' of 3' : ''; },
        done: function () { var f = schoolFirst(); return !f || (f.state === 'known' && (seen['use:' + f.id] || 0) >= 3); },
        line: 'Your soul converts one kind of energy. The easiest thing it can do is change your own body, then what you touch. Start there.' },
      { id: 'attempt', title: 'Your own spell', text: function () { return 'Press ' + key('F', '✧ Spell') + ' and write what should happen, like “' + (PHYS.turned(me()) ? PHYS.TAKEN[PHYS.turned(me())][1] : 'I put my heat into their chest') + '”. It costs mana (the blue bar), which refills by itself. More mana, bigger effect.'; },
        done: function () { return seen['attempt']; },
        line: 'Say it plainly. If a thing can happen, it happens. If it cannot, the world tells you why, and you say something better.' },
      { id: 'move', title: 'Move like nobody else', text: function () { return 'Make a movement spell: press ' + key('F', '✧ Spell') + ' and pick “I leap high into the air” or “I dash forward”. Keep it as a skill and it sits on your bar. Most fights are won by not being where the blow lands.'; },
        done: function () { return seen['move'] || moveSpell(); },
        line: 'You have legs, and you have a soul. Use the one to throw the other.' },
      { id: 'spar', title: 'The Sparring Hall', lead: 'dojo', text: function () { return 'Follow Ilo to the Sparring Hall (red banners). Talk to a monk and spar.'; },
        to: { place: 'dojo', label: 'Sparring Hall' }, done: function () { return seen['spar']; },
        line: 'A post does not hit back. The monks do, at your level. Dodge when they gather themselves.' },
      { id: 'guild', title: 'The Adventurers’ Guild', lead: 'guild', text: function () { return 'Follow Ilo to the Guild (gold banners) and ' + key('press E', 'tap the big button') + ' at its door.'; },
        to: { place: 'guild', label: 'Adventurers’ Guild' }, done: function () { return seen['guild']; },
        line: 'Every adventurer’s hearth: who is here, what is wanted, who will duel.' },
      { id: 'forest', title: 'Into the forest', lead: 'gate', text: function () { return 'Go down the great stair and follow the worn path. Defeat one beast.'; },
        to: { place: 'gate', label: 'The great stair' }, done: function () { return seen['hunt']; },
        line: 'East, down the great stair. The paths are worn by those who went before you. The beasts are real. So is the fall.' },
      /* v13: the rest of the world, one thing at a time */
      { id: 'aim', title: 'Put it where it hurts', text: function () { return 'Every blow trains your aim. Strike the posts until it reaches 3, then ' + key('press V', 'tap the name of a foe') + ' in a fight to choose where to hit.'; },
        to: { place: 'training', label: 'Training yard' }, progress: function () { return 'Aim ' + Math.min(3, window.ELY_BODY.aimSkill(me())).toFixed(1) + ' of 3'; }, done: function () { return window.ELY_BODY.aimSkill(me()) >= 3; },
        line: 'Strength is wasted on a shoulder. Learn where things are soft.' },
      { id: 'study', title: 'Know what you are doing', text: 'Go to the Library (blue banners) and read on one subject. A cast is only as good as your understanding of it.', to: { place: 'library', label: 'The Library' }, done: function () { return seen['read']; },
        line: 'The Archivist lets you read for nothing. It is the best bargain in the City.' },
      { id: 'map', title: 'Know where you are', text: function () { return 'Open the map ' + key('(M)', '(◈ Map)') + '. The gold line is the way to your next step. Click to leave yourself a pin.'; }, done: function () { return seen['map']; }, line: 'The map draws itself as you walk. So walk.' },
      { id: 'stroke', title: 'Make a friend', text: function () { return 'Not everything here wants to eat you. In the forest or among the City’s cats, find a gentle creature. Walk slowly, then stand still. When it comes, ' + key('press E', 'tap the big button') + '.'; }, done: function () { return seen['stroke']; }, line: 'Stand still. It is harder than fighting, for most.' },
      { id: 'wood', title: 'Something to burn', text: function () { return 'Nights in the forest are cold. Find deadwood under the trees and gather it ' + key('(E)', '(the big button)') + '.'; }, to: { place: 'well-edge', label: 'The forest' }, done: function () { return seen['wood']; }, line: 'Three kilograms makes a fire. Twelve makes a roof.' },
      { id: 'camp', title: 'Your own fire', text: function () { return 'Open Camp ' + key('(B)', '(⌂)') + ' in the forest and light a fire with 3 kg of wood. Rest by it, and it is where you wake if you fall. Beasts keep away from the light.'; }, to: { place: 'well-edge', label: 'The forest' }, done: function () { return !!k().camp; }, line: 'A fire is a small city. Anyone may sit at it.' },
      { id: 'corpse', title: 'What the dead can teach', text: function () { return 'Defeat a beast, then study its body ' + key('(E)', '(the big button)') + '. You can only aim at what you know is there.'; }, to: { place: 'gate', label: 'The great stair' }, done: function () { return seen['corpse']; }, line: 'It is not cruelty to look. It is cruelty to waste it.' },
      { id: 'dig', title: 'Under your feet', text: function () { return 'Dig where you stand ' + key('(G)', '(open your Pack, then Dig)') + '. The ground has layers, and people have been losing things in it for a long time.'; }, to: { place: 'well-edge', label: 'The forest' }, done: function () { return seen['dig']; }, line: 'Dig. You would not believe what I have buried in this yard.' },
      { id: 'notes', title: 'Your field notes', text: function () { return 'Open your field notes ' + key('(N)', '(✦ Status, then Knowledge)') + ' and see what you understand, and what you do not yet.'; }, done: function () { return seen['notes']; }, line: 'Write down what you do not know. That is the useful half.' },
      { id: 'matter', title: 'What it is made of', text: function () { return 'Look closely ' + key('(U)', '(◉ Look)') + ' at a rock, dry grass, water, or the ground itself. What you understand, your spells can use: “I set the grass under it alight.”'; }, to: { place: 'well-edge', label: 'The forest' }, done: function () { return seen['matter']; }, line: 'You carry twenty kilojoules. The hillside carries more. Ask it.' },
      { id: 'pass', title: 'Through the mountains', text: function () { return 'This valley is the middle of an island. There are four ways out through the mountains, a horse at the mouth of each, and a country behind every one. Follow a road; ask people what is near; open the map ' + key('(M)', '(Map)') + '.'; }, to: function () { var s = W && W.state, L = GEO.PASSES.slice().sort(function (a, b) { return s ? Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z) : 0; }), p = L[0]; return { x: p.x - p.dx * 146, z: p.z - p.dz * 146, label: p.name }; }, done: function () { return seen['out']; }, line: 'You are still in here? I built all of that, you know. Well. I left it out in the rain.' }
    ];
    var BY = {}; ALL.forEach(function (s) { BY[s.id] = s; });
    /* the order of things depends on the first step you took on the board. Souls from before the board keep the old path. */
    var OLD = ['ilo', 'punch', 'dodge', 'block', 'soul', 'attempt', 'spar', 'guild', 'forest'];
    var ORDER = {
      fist: ['ilo', 'punch', 'dodge', 'block', 'aim', 'spar', 'forest', 'corpse', 'soul', 'attempt', 'move', 'study', 'map', 'guild', 'stroke', 'wood', 'camp', 'dig', 'notes', 'matter', 'pass'],
      word: ['ilo', 'study', 'notes', 'attempt', 'move', 'punch', 'soul', 'dodge', 'spar', 'map', 'forest', 'corpse', 'block', 'aim', 'guild', 'stroke', 'wood', 'camp', 'dig', 'matter', 'pass'],
      road: ['map', 'stroke', 'wood', 'camp', 'dig', 'forest', 'corpse', 'ilo', 'punch', 'dodge', 'block', 'aim', 'soul', 'attempt', 'move', 'study', 'notes', 'spar', 'guild', 'matter', 'pass'],
      hand: ['ilo', 'study', 'notes', 'guild', 'punch', 'soul', 'attempt', 'move', 'stroke', 'forest', 'corpse', 'wood', 'camp', 'dodge', 'block', 'aim', 'spar', 'map', 'dig', 'matter', 'pass']
    };
    var GOD = { spar: ['You let a monk hit you, on purpose, to learn something. I picked well.'], forest: ['That one was mine, you know. I carved it. No, no, well played.'], camp: ['Look at that. A light, down in the dark, that was not there before. That is the whole game, really.'], corpse: ['Now you know what is inside. Try not to think about what is inside you.'] };
    function path() { return window.ELY_SAGA ? window.ELY_SAGA.path() : null; }
    /* whoever came by way of Lastlight has already fought, dodged and walked the forest: the City does not teach it again */
    var memo = {}, KNOWN = { punch: 1, dodge: 1, block: 1, forest: 1, aim: 1, corpse: 1, stroke: 1, wood: 1, camp: 1, dig: 1, notes: 1, matter: 1 }; /* v28: six lessons and you are free. The rest are in Help, and the world teaches them anyway */
    function steps() { var p = ORDER[path()] ? path() : 'old', f = !!(k().story && (k().story.fresh || k().story.skipped)); if (f) p = p === 'road' ? 'fist' : p; var key2 = p + f; return memo[key2] || (memo[key2] = (ORDER[p] || OLD).filter(function (id) { return !(f && KNOWN[id]); }).map(function (id) { return BY[id]; })); }
    var val = function (x) { return typeof x === 'function' ? x() : x; };
    function cur() { return Math.min(steps().length, k().tut || 0); }
    function active() { return W && !(window.ELY_STORYUI && (window.ELY_STORYUI.active || window.ELY_STORYUI.soon || window.ELY_STORYUI.pending())) && !isOwner() && !(window.ELY_SAGA && window.ELY_SAGA.on && window.ELY_SAGA.should()) && !k().tutSkip && cur() < steps().length; }
    function show() {
      if (!H.tut) return;
      if (!active()) { if (!thread()) { H.tut.hidden = true; H.tut.dataset.sig = ''; W && W.setObjective(null); } return; }
      var i = cur(), s = steps()[i];
      if (stepAt !== i) { stepAt = i; enter(i); }
      var pr = s.progress ? s.progress() : '';
      var sig = i + '|' + steps().length + '|' + val(s.title) + '|' + val(s.text) + '|' + pr; H.tut.hidden = false; if (H.tut.dataset.sig === sig) { W.setObjective(val(s.to) || null); return; } /* the card is only redrawn when it changes: a button that is rebuilt under your finger never feels the press */ H.tut.dataset.sig = sig; H.tut.innerHTML = '';
      H.tut.append(h('small', null, (path() && window.ELY_SAGA.PATHS[path()] ? window.ELY_SAGA.PATHS[path()].name : 'The novice’s path') + ' · ' + (i + 1) + ' of ' + steps().length), h('b', null, val(s.title)), h('p', null, val(s.text)), pr ? h('p', { class: 'tq-prog' }, pr) : '',
        h('button', { class: 'linkish', onclick: function () { advance(true); } }, 'skip this one'), ' · ', h('button', { class: 'linkish', onclick: function () { skip(); } }, 'skip the path'));
      var to = val(s.to); W.setObjective(to || null);
    }
    /* when nobody is teaching you anything any more, there is still the thing you said you would do */
    var hush = false;
    function thread() {
      var s = k().story, UI = window.ELY_STORYUI; if (!W || !s || s.home || hush || !((s.paid || {}).king || s.skipped) || (UI && (UI.active || UI.soon || UI.pending())) || W.story && W.story.standing) return false; var need = window.ELY_STORY.STAND, lv = me().level || 1, own = isOwner(), ok = lv >= need || own, sig = 'thread' + ok + lv; H.tut.hidden = false; W.setObjective(ok ? { x: W.story.HEART.x, z: W.story.HEART.z, label: 'Wren' } : null); if (H.tut.dataset.sig === sig) return true; H.tut.dataset.sig = sig; H.tut.innerHTML = '';
      H.tut.append(h('small', null, 'What you said you would do'), h('b', null, ok ? 'She is waiting at the Heart' : 'Get strong enough'), h('p', null, ok ? 'Under the great tree. Somebody has to stand next to her and take the weight of it.' : 'Wren is at the Heart, under the great tree. At level ' + need + ' you could stand in a storm beside her. Hunt, spar, take work, or mend something in Underfold ' + key('(J)', '(⚑)') + '.'), ok ? '' : h('p', { class: 'tq-prog' }, 'Level ' + lv + ' of ' + need), h('button', { class: 'linkish', onclick: function () { hush = true; show(); } }, 'not now')); return true;
    }
    function enter(i) { var s = steps()[i]; if (s.lead && led !== i) { led = i; W.npcGoTo('guide', s.lead); } }
    var busy = false;
    async function advance(skipped) { if (busy) return; busy = true; var i = cur(), was = steps()[i]; await call('prefs', { tut: i + 1 }, true); busy = false; show(); if (cur() >= steps().length) { banner(path() ? window.ELY_SAGA.PATHS[path()].name : 'The novice’s path', 'You are on your own now. Elysium is yours to walk.', 'win'); W.setObjective(null); if (path()) window.ELY_SAGA.whisper(['That is everything I know how to teach. You will find the rest without me; that is rather the point.', 'There is a man in the sun, and a tree at the edge of the world, and nobody has finished this game yet. Your move.']); } else if (!skipped && path() && was && GOD[was.id] && !W.encounter) window.ELY_SAGA.whisper(GOD[was.id]); }
    function did(id) { seen[id] = (seen[id] || 0) + 1; if (id === 'guide') seen['talk:guide'] = 1; check(); }
    var lastShow = 0;
    function check() { if (!active()) return; var s = steps()[cur()]; if (s.done()) advance(); else if (Date.now() - lastShow > 700) { lastShow = Date.now(); show(); } }
    async function skip() { await call('prefs', { tut: 99 }, true); show(); }
    return { show: show, did: did, skip: skip, step: cur, tick: function () { if (Date.now() - lastShow > 1000) { if (active()) check(); else { lastShow = Date.now(); if (W && !(window.ELY_STORYUI && window.ELY_STORYUI.active)) show(); } } },
      line: function (i) { var s = steps()[Math.min(i, steps().length - 1)]; if (s && s.id === 'ilo' && k().story && k().story.fresh) return 'Azarius told me. You want to stand in a storm. Good. You are nowhere near it, and that is a fine place to start.'; return (s && s.line) || 'Walk well.'; }, done: function () { return cur() >= steps().length; },
      restart: async function () { toast('The path is walked once. Its lessons stay in Help.'); } };
  })();

  // keys that work even while a panel or conversation holds the world still
  addEventListener('keydown', function (e) {
    if (!W || !hud || hud.hidden) return;
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    var open = panel && !panel.hidden;
    if (e.code === 'Escape') { if (open) { closePanel(); e.preventDefault(); } else if (!H.spell.hidden) closeSpell(); else if (!H.ctl.hidden) closeCtl(); else if (!H.dialog.hidden) closeDialog(); return; }
    if (typing || e.repeat) return;
    var shut = function () { e.stopImmediatePropagation(); e.preventDefault(); }; // the same key closes what it opened, and the world does not open it again
    if (!H.ctl.hidden && e.code === 'KeyK') { closeCtl(); return shut(); }
    if (open && ({ status: 'KeyC KeyY KeyN', map: 'KeyM', realm: 'KeyJ' }[panel.dataset.v] || '').indexOf(e.code) >= 0) { closePanel(); shut(); }
  });
  X.world3d = { flyover: flyover, start: start, openStatus: openStatus, openSmith: openSmith, openMap: openMap, openGuild: openGuild, get room() { return room; }, get W() { return W; }, tutorial: tutorial, did: function (x) { tutorial.did(x); }, stop: function () { if (room) room.leave(); room = null; if (lobby) lobby.leave(); lobby = null; srv = null; if (W) { W.dispose(); W = null; } if (hud) hud.hidden = true; document.documentElement.classList.remove('in-world', 'flying'); } };
  X.world3d.present = function () { return present || []; }; X.world3d.hooks = hooks;
  X.world3d.reface = function () { var w = hud && hud.querySelector('.h-who'), o = w && w.querySelector('.pt'); if (o) o.replaceWith(portrait(me(), 54, { round: true, frame: false })); }; // your picture, after a change of clothes
  X.world3d.ui = { askMove: askMove, openPanel: openPanel, closePanel: closePanel, banner: banner, call: call, showDialog: showDialog, closeDialog: closeDialog, toast: toast, openArms: openArms, get H() { return H; }, party: function (m) { if (lobby && lobby.send) lobby.send('party', m); }, get where() { return lobbyL; }, get server() { return srv; }, serverName: srvName, joinServer: join, pic: PIC, gained: gained }; // for elysium-inventory-ui.js (the pack)
})();
