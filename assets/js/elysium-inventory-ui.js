/* Elysium's pack: what you carry and what it weighs, the stash at the Guild, digging and its tools.
   Loaded after elysium-shell.js; borrows its panel, banner and calls (ELY_UI.world3d.ui). The rules are elysium-dig.js's.
   I opens the pack; G digs where you stand; the HUD gets a Pack button, a load gauge and a bar while you dig. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return;
  var h = X.h, chip = X.chip, fmt = X.fmt;
  var DG = function () { return window.ELY_DIG; }, GEO = function () { return window.ELY_GEO; };
  var W3 = function () { return X.world3d; }, UI = function () { return X.world3d.ui || {}; };
  var me = function () { return X.me(); };
  var phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  var cur = 'pack';
  function toast(t, k) { X.toast(t, k); }
  function fmtJ(j) { return window.ELY_PHYS ? window.ELY_PHYS.fmtJ(j) : Math.round(j) + ' J'; }
  function kg(m) { return m < 1 ? Math.round(m * 1000) + ' g' : (Math.round(m * 10) / 10) + ' kg'; }
  function secs(s) { return s < 90 ? Math.round(s) + ' s' : Math.floor(s / 60) + ' min ' + Math.round(s % 60) + ' s'; }
  async function call(action, args, quiet) {
    var u = UI(); if (u.call) return u.call(action, args, quiet);
    try { var r = await X.realm().act(me(), action, args || {}); X.setMe(r.me); var W = W3().W; if (W) W.setMe(X.me()); return r.res || {}; }
    catch (e) { if (!quiet) toast(e.message, 'bad'); return null; }
  }
  function banner(t, s, c) { var u = UI(); if (u.banner) u.banner(t, s, c); else toast(t + (s ? ' · ' + s : '')); }
  function near(kind, r) { // is a place of that kind within r metres?
    var W = W3().W, G = GEO(); if (!W || !G) return false; var p = W.player.pos;
    return G.allPlaces().some(function (pl) { if (pl.kind !== kind) return false; var x = pl.door ? pl.door[0] : pl.x, z = pl.door ? pl.door[1] : pl.z; return Math.hypot(x - p.x, z - p.z) < r; });
  }
  var atGuild = function () { return near('guild', 16); }, atSmith = function () { return near('smithy', 18); };
  var soulOn = function () { return localStorage.getItem('ely.digsoul') === '1'; };

  /* ───────────── digging ───────────── */
  async function dig() {
    var W = W3().W, D = DG(); if (!W || !W.dig || !D) return;
    if (W.dig.busy) { toast('You are already digging. Walk away to stop.'); return; }
    var m = me(), k = m.kit || {}, pl = W.player, x = pl.pos.x + Math.sin(pl.yaw) * 0.65, z = pl.pos.z + Math.cos(pl.yaw) * 0.65;
    var nh = W.dig.nearHole(pl.pos.x, pl.pos.z, 2.2); if (nh) { x = nh.x; z = nh.z; }
    // the same ground is the same pit: a pit already open in this cell is where the spade goes
    var c0 = D.cellOf(x, z), live = D.pits(m).filter(function (q) { return q.key === c0.key; })[0], rec = live ? k.dig.cells[c0.key] : null;
    if (rec) { x = rec.x; z = rec.z; }
    if (rec && rec.left) { // something you could not carry is still lying there
      var tk = await call('take', { x: x, z: z }); if (tk) banner('Taken', tk.find.name + ' · ' + kg(tk.find.kg)); return;
    }
    var tool = D.bestTool(m, x, z, rec), pre = D.plan(m, x, z, tool, false, rec);
    if (!pre.ok) { toast(pre.why, 'bad'); return; }
    var soul = false;
    if (soulOn() && D.soulHelp(m)) { var ps = D.plan(m, x, z, tool, true, rec); if (ps.ok && pl.mp >= ps.mp) soul = true; else toast('Not enough mana to put your soul into it; digging by hand.'); }
    var r = await call('dig', { x: x, z: z, tool: tool, soul: soul });
    if (!r) return; if (X.world3d.did) X.world3d.did('dig');
    if (r.mp && W.player) W.player.mp = Math.max(0, W.player.mp - r.mp);
    W.dig.play(r, report); if (W.realm) W.realm.dug(x, z, 0.6);
  }
  function report(r) {
    var th = r.find, sub = kg(r.kg) + ' of ' + r.soilName.toLowerCase() + ' · ' + fmtJ(r.J.total) + (r.J.soul ? ' (' + fmtJ(r.J.soul) + ' from your soul)' : '') + ' · ' + secs(r.t);
    if (!th) return banner('Only earth', sub);
    if (r.left) return banner(th.name, 'too heavy to carry with what you have: it lies in the pit (G there to take it once you have room)', 'warn');
    if (th.kind === 'tool') { banner('An old bronze spade', 'green with age, but the blade is sound · you dig with it from now on', 'win'); return; }
    banner(th.kind === 'coin' ? th.name : th.name, (th.kg ? kg(th.kg) + ' · ' : '') + sub, th.relic || th.rare ? 'win' : '');
    if (r.lore && UI().showDialog) setTimeout(function () { UI().showDialog(th.name, r.lore, [['Keep it', UI().closeDialog]]); }, 900);
  }

  /* ───────────── the panel ───────────── */
  function open(tab) {
    var u = UI(); if (!u.openPanel || !DG()) return;
    cur = tab || cur;
    var tabs = [['pack', 'Carried'], ['stash', 'Stash', atGuild() ? '' : 'The stash is kept at the Adventurers’ Guild'], ['dig', 'Digging']]
      .map(function (t) { t[3] = function () { open(t[0]); }; return t; });
    var body = cur === 'stash' ? stashView() : cur === 'dig' ? digView() : packView();
    u.openPanel('inventory', 'Pack', tabs, cur, body);
  }
  function toggle() { var p = document.getElementById('panel'); if (p && !p.hidden && p.dataset.v === 'inventory') UI().closePanel(); else open('pack'); }
  function loadCard(e) {
    var pct = function (v) { return Math.min(100, v / e.max * 100) + '%'; };
    var state = e.beyond ? 'beyond' : e.over ? 'over' : '';
    return h('section', { class: 'card pk-load ' + state },
      h('div', { class: 'cardhead' }, h('h3', null, 'Load'), chip(kg(e.load) + ' of ' + kg(e.comfy))),
      h('div', { class: 'pk-gauge' }, h('i', { style: { width: pct(e.load) } }), h('b', { style: { left: pct(e.comfy) }, title: 'comfortable' }), h('span', null, 'comfortable ' + kg(e.comfy)), h('em', null, 'most ' + kg(e.max))),
      h('p', { class: 'note' }, e.beyond ? 'More than your body can bear: you barely move. Drop or stash something.'
        : e.over ? 'Past your comfortable load: you walk and run at ×' + e.f.toFixed(2) + ' and every step costs breath.'
          : 'A body carries about a quarter of its own mass (' + Math.round(e.body) + ' kg) without strain, more with Might; twice that at most.'));
  }
  function row(it, btns, extra) {
    var det = extra ? h('div', { class: 'pk-det', hidden: true }, extra) : null;
    return h('li', { class: it.on ? 'on' : '', style: { '--c': it.col || '#8a7a66' } },
      h('div', { class: 'pk-n' }, h('b', null, it.name), h('small', null,
        (it.n > 1 ? it.n + (it.unit === 'kg' ? ' kg' : ' × ' + kg(it.each)) + ' · ' : '') + kg(it.kg) + (it.value ? ' · ' + fmt(it.value * it.n) + ' coins' : '') + (it.on ? ' · in hand' : ''))),
      h('div', { class: 'pk-b' }, det ? h('button', { class: 'mini', onclick: function () { det.hidden = !det.hidden; } }, it.relic ? 'look' : 'about') : null, btns), det);
  }
  function confirmBtn(label, fn) {
    return h('button', { class: 'mini del', onclick: function (e) { var b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'sure?'; setTimeout(function () { delete b.dataset.armed; b.textContent = label; }, 2500); return; } fn(); } }, label);
  }
  async function drop(it, n) {
    var r = await call('drop', { kind: it.kind, id: it.id, n: n });
    if (r) { var W = W3().W; if (W && W.dig) W.dig.pile(r.dropped); toast('Put down: ' + r.dropped.name + ' (' + kg(r.dropped.kg) + ').'); open(cur); }
  }
  async function stash(it, n, back) {
    var r = await call(back ? 'unstash' : 'stash', { kind: it.kind, id: it.id, n: n });
    if (r) open(cur);
  }
  function packView() {
    var D = DG(), inv = D.inventory(me()), g = atGuild();
    var group = function (title, list, empty, btnsFor, extraFor) {
      var tot = list.reduce(function (a, x) { return a + x.kg; }, 0);
      return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, title), chip(kg(tot))),
        list.length ? h('ul', { class: 'pk-list' }, list.map(function (it) { return row(it, btnsFor(it), extraFor ? extraFor(it) : null); })) : h('p', { class: 'note' }, empty));
    };
    var stashB = function (it, n) { return g ? h('button', { class: 'mini', onclick: function () { stash(it, n); } }, 'stash') : null; };
    var arms = group('Arms & tools', inv.arms, 'Nothing in your hands or on your back. The Smith forges arms and sells spades and picks.', function (it) {
      var eqb = it.kind === 'item' ? (it.on ? h('button', { class: 'mini', onclick: async function () { var IT = window.ELY_ITEMS, x = IT && IT.item(me(), it.id); if (await call('unequip', { slot: x && IT.FORMS[x.form].off ? 'off' : 'main' })) open(cur); } }, 'put away')
        : h('button', { class: 'mini', onclick: async function () { if (await call('equip', { id: it.id })) open(cur); } }, 'take in hand')) : null;
      return [eqb, stashB(it), confirmBtn('drop', function () { drop(it); })];
    }, function (it) { return it.kind === 'tool' ? h('p', { class: 'note' }, (D.TOOLS[it.tool] || {}).note || 'Old, and still sound.') : null; });
    var finds = group('Finds', inv.finds, 'Nothing yet. Press G to dig where you stand: the forest’s ground has layers, and the deeper you go the stranger it gets.', function (it) {
      return [stashB(it, 1), confirmBtn(it.n > 1 ? 'drop 1' : 'drop', function () { drop(it, 1); })];
    }, function (it) { return h('div', null, (it.lore || [it.note]).map(function (l) { return h('p', { class: it.relic ? 'pk-lore' : 'note' }, l); })); });
    var mats = group('Materials', inv.mats, 'No materials. Beasts leave parts, caches hold stock, and the ground gives clay, flint and stone.', function (it) {
      var one = it.unit === 'kg' ? 'drop 1 kg' : 'drop 1';
      var CP = window.ELY_CAMP || {}, food = CP.FOOD && CP.FOOD[it.id], cp = me().kit && me().kit.camp;
      var eat = food ? h('button', { class: 'mini', onclick: async function () { var r = await call('eat', { id: it.id, n: 1 }); if (r) { toast('You eat ' + (food.kJ ? '(' + food.kJ + ' kJ)' : '')); open(cur); } } }, 'eat') : null;
      var feed = it.id === 'wood' && cp ? h('button', { class: 'mini', onclick: async function () { if (await call('camp', { op: 'feed', kg: Math.min(it.n, 3) })) open(cur); } }, 'feed your fire') : null;
      return [eat, feed, stashB(it), it.n > 1 ? confirmBtn(one, function () { drop(it, 1); }) : null, confirmBtn(it.n > 1 ? 'drop all' : 'drop', function () { drop(it); })];
    });
    return h('div', { class: 'stack pack' }, loadCard(inv.enc), arms, finds, mats,
      h('section', { class: 'card' }, h('div', { class: 'row pk-act' }, h('button', { class: 'btn', onclick: function () { UI().closePanel(); dig(); } }, 'Dig here (G)'),
        h('span', { class: 'note' }, g ? 'You are at the Guild: anything can go into your stash.' : 'Your stash is at the Adventurers’ Guild, in the City and at the outpost.'))));
  }
  function stashView() {
    var D = DG(), inv = D.inventory(me()), g = atGuild();
    var list = inv.stash;
    return h('div', { class: 'stack pack' }, loadCard(inv.enc),
      h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Stash'), chip(kg(inv.stashKg) + ' of ' + kg(inv.stashCap))),
        h('p', { class: 'note' }, g ? 'A locker at the Guild. Nothing here weighs on you, but it holds ' + inv.stashCap + ' kg and no more.' : 'You can see what is in it from anywhere; you can only reach it at the Adventurers’ Guild.'),
        list.length ? h('ul', { class: 'pk-list' }, list.map(function (it) {
          return row(it, g ? [h('button', { class: 'mini', onclick: function () { stash(it, it.kind === 'find' ? 1 : null, true); } }, it.kind === 'find' && it.n > 1 ? 'take 1' : 'take')] : null, it.lore ? h('div', null, it.lore.map(function (l) { return h('p', { class: 'pk-lore' }, l); })) : null);
        })) : h('p', { class: 'note' }, 'Empty.')));
  }
  function digView() {
    var D = DG(), m = me(), k = m.kit || {}, d = k.dig || {}, own = D.toolsOf(m), sm = atSmith(), sh = D.soulHelp(m);
    var W = W3().W, pl = W && W.player, here = null;
    if (pl) { var x = pl.pos.x + Math.sin(pl.yaw) * 0.65, z = pl.pos.z + Math.cos(pl.yaw) * 0.65, t = D.bestTool(m, x, z, null); here = D.plan(m, x, z, t, false, null); }
    var tools = h('section', { class: 'card' }, h('h3', null, 'Tools'),
      h('ul', { class: 'pk-list' }, ['spade', 'pick'].map(function (id) {
        var T = D.TOOLS[id], have = own[id];
        return h('li', { class: have ? 'on' : '', style: { '--c': '#9aa0aa' } }, h('div', { class: 'pk-n' }, h('b', null, have ? have.name : T.name), h('small', null, kg(have ? have.kg : T.kg) + ' · ' + T.note)),
          h('div', { class: 'pk-b' }, have ? chip('carried') : h('button', { class: 'mini', disabled: !sm, title: sm ? '' : 'The Smith sells them, at the smithy on the west side of the City', onclick: async function () { var r = await call('tool', { kind: id }); if (r) { banner('Bought: ' + r.tool.name, kg(r.tool.kg) + ' · ' + r.paid + ' coins'); open('dig'); } } }, 'buy · ' + T.price)));
      })), h('p', { class: 'note' }, sm ? 'The Smith hands it over the counter.' : 'Bought from the Smith, on the west side of the City. Bare hands work only in soft earth (loam, sand, peat), and slowly.'));
    var soils = Object.keys(D.SOILS).map(function (id) { var S = D.SOILS[id]; return [S.name, S.rho + ' kg/m³ · ' + S.cut + ' J/kg to cut · ' + { soft: 'hands, spade', firm: 'spade, pick', rock: 'pick only' }[S.cls]]; });
    var kv = function (rows) { return h('div', { class: 'kv' }, rows.map(function (r) { return [h('span', null, r[0]), h('b', null, r[1])]; })); };
    return h('div', { class: 'stack pack' },
      here ? h('section', { class: 'card' }, h('h3', null, 'Where you stand'), here.ok ? kv([['Ground', here.soilName + (here.path ? ' (a path)' : '')], ['One spit', here.side + ' × ' + here.side + ' × ' + D.STEP + ' m = ' + kg(here.kg)],
        ['Work', fmtJ(here.J.lift) + ' lifting it out + ' + fmtJ(here.J.cut) + ' cutting it loose'], ['With', D.TOOLS[here.tool].name.toLowerCase() + ' at ' + here.P + ' W'], ['Takes', secs(here.t)]]) : h('p', { class: 'note' }, here.why)) : null,
      tools,
      h('section', { class: 'card' }, h('h3', null, 'Your soul in the earth'), sh
        ? [h('p', { class: 'note' }, sh.name + ' (mastery ' + sh.lv + ') can put up to ' + fmtJ(sh.J) + ' of your soul’s energy into each spit, for mana. It never does all the work: the spade still has to move.'),
          h('div', { class: 'row' }, h('button', { class: 'btn' + (soulOn() ? '' : ' ghost'), onclick: function () { localStorage.setItem('ely.digsoul', soulOn() ? '0' : '1'); open('dig'); } }, soulOn() ? 'On' : 'Off'))]
        : h('p', { class: 'note' }, 'A Kinetic soul that knows Push off, Driven punch or Hurl can push its own energy into the ground and dig faster.')),
      h('section', { class: 'card' }, h('h3', null, 'Your digging'), kv([['Today', (d.n || 0) + ' of ' + D.DAY_CAP + ' digs'], ['In all', fmt(d.total || 0) + ' digs · ' + fmt(d.kg || 0) + ' kg moved · ' + fmtJ(d.J || 0)],
        ['Relics found', (d.relics || []).length + ' of ' + D.RELICS.length], ['Bare-handed digs', fmt(d.bare || 0)]])),
      h('section', { class: 'card' }, h('h3', null, 'The ground'), kv(soils),
        h('p', { class: 'note' }, 'Each dig takes one spit (' + D.STEP * 100 + ' cm) out of a pit about ' + Math.round(D.SIDE0 * 100) + ' cm across, widening as it goes, to ' + (D.MAX_STEPS * D.STEP) + ' m at most. ' +
          'Work = the earth’s mass × g × the height it is lifted, plus cutting it loose; time = work ÷ your body’s power (about 100 W at Might 13). The wait before the next dig is that time. ' +
          'Deeper spits hold rarer things. A pit slumps back and grows over in ' + Math.round(D.REFILL_MS / 3600e3) + ' hours.')));
  }

  /* ───────────── the HUD: a Pack button, the load you carry, the dig in progress ───────────── */
  var el = { btn: null, load: null, bar: null, tbtn: null }, lastKit = null, lastF = -1;
  function hudTick() {
    var hud = document.getElementById('hud'), W = W3().W, D = DG(); if (!hud || hud.hidden || !W || !D) return;
    var menu = hud.querySelector('.h-menu');
    if (menu && !menu.querySelector('.h-btn.pack')) {
      el.btn = h('button', { class: 'h-btn pack', title: 'Pack (I)', onclick: function () { open('pack'); } }, h('span', null, '⛁'), h('small', null, 'Pack'));
      var st = menu.children[1]; if (st && st.nextSibling) menu.insertBefore(el.btn, st.nextSibling); else menu.append(el.btn);
    }
    var tb = hud.querySelector('.t-btns'); if (tb && !tb.querySelector('.t-btn.dig')) tb.append(h('button', { class: 't-btn dig', onpointerdown: function (e) { e.preventDefault(); dig(); } }, 'Dig'));
    if (!el.load || !hud.contains(el.load)) { el.load = h('div', { class: 'h-load', onclick: function () { open('pack'); } }, h('i'), h('span')); hud.append(el.load); }
    if (!el.bar || !hud.contains(el.bar)) { el.bar = h('div', { class: 'h-digbar', hidden: true }, h('i'), h('span')); hud.append(el.bar); }
    var m = me(); if (!m) return;
    if (m.kit !== lastKit) { lastKit = m.kit; var e = D.encumbrance(m); lastF = e.f;
      el.load.className = 'h-load' + (e.beyond ? ' beyond' : e.over ? ' over' : '');
      el.load.firstChild.style.width = Math.min(100, e.load / e.max * 100) + '%';
      el.load.lastChild.textContent = 'pack ' + kg(e.load) + ' / ' + kg(e.comfy) + (e.over ? ' · ×' + e.f.toFixed(2) + ' pace' : '');
    }
    var pr = W.dig && W.dig.progress;
    if (pr) { el.bar.hidden = false; el.bar.firstChild.style.width = Math.round(pr.p * 100) + '%'; el.bar.lastChild.textContent = 'digging ' + pr.soil.toLowerCase() + ' · ' + fmtJ(pr.J * pr.p) + ' of ' + fmtJ(pr.J) + ' · ' + Math.max(0, Math.ceil(pr.t - pr.el)) + ' s'; }
    else if (!el.bar.hidden) el.bar.hidden = true;
  }
  setInterval(hudTick, 200);
  // I closes the pack (the world is paused while a panel is open, so it does not hear the key)
  addEventListener('keydown', function (e) {
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    var p = document.getElementById('panel'), openP = p && !p.hidden;
    if (e.code !== 'KeyI' || !openP) return;
    if (p.dataset.v === 'inventory') UI().closePanel(); else if (p.dataset.v === 'status') open('pack'); else return;
    e.preventDefault(); e.stopImmediatePropagation(); // the world wakes when the panel closes: it must not hear this I and open it again
  });

  /* is there any point in a Dig button here: ground that gives, and something better than fingers to open it with */
  function can() { var w = W3().W, D = DG(); if (!w || !w.dig || !D || w.dig.busy) return false; var p = w.player.pos; if (w.dig.nearHole(p.x, p.z, 2.2)) return true; var t = D.toolsOf(me()); return !!(t.spade || t.pick) && D.plan(me(), p.x, p.z, t.spade ? 'spade' : 'pick', false, null).ok; }
  window.ELY_INV = { can: can, open: open, toggle: toggle, dig: dig, report: report, hudTick: hudTick };
})();
