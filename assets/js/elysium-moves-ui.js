/* Elysium's move maker (v6): pose a puppet of your own body at 2–4 keyframes, time them, choose what strikes, and see what the
   move would do: the speed of the striking part, the mass behind it, ½mv², reach, balance and breath. The numbers are
   elysium-moves.js's (the server computes the same from the saved keyframes). Loaded after elysium-shell.js; borrows its panel
   and calls (ELY_UI.world3d.ui). J opens it; the HUD gets a Moves button once Punch 10 and Block or Dodge 5 are reached. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return;
  var h = X.h, chip = X.chip, CFG = window.ELY || {};
  var MV = function () { return window.ELY_MOVES; }, SYS = window.ELY_SYS;
  var UI = function () { return X.world3d.ui || {}; }, me = function () { return X.me(); };
  function toast(t, k) { X.toast(t, k); }
  function fmtJ(j) { return window.ELY_PHYS ? window.ELY_PHYS.fmtJ(j) : Math.round(j) + ' J'; }
  async function call(action, args, quiet) {
    var u = UI(); if (u.call) return u.call(action, args, quiet);
    try { var r = await X.realm().act(me(), action, args || {}); X.setMe(r.me); var W = X.world3d.W; if (W) W.setMe(X.me()); return r.res || {}; }
    catch (e) { if (!quiet) toast(e.message, 'bad'); return null; }
  }
  function banner(t, s, c) { var u = UI(); if (u.banner) u.banner(t, s, c); else toast(t + (s ? ' · ' + s : '')); }
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ───── styles (this file's own) ───── */
  var css = document.createElement('style');
  css.textContent = [
    '.mm-grid{display:grid;grid-template-columns:minmax(280px,1.05fr) minmax(280px,1fr);gap:14px;align-items:start}',
    '@media (max-width:820px){.mm-grid{grid-template-columns:1fr}}',
    '.mm-stage{position:relative;border:1px solid rgba(233,182,92,.25);background:radial-gradient(ellipse at 50% 30%,#2a2440,#0c0a14);border-radius:6px;overflow:hidden}',
    '.mm-stage canvas{display:block;width:100%;height:400px;touch-action:none;cursor:grab}',
    '.mm-stage .mm-hint{position:absolute;left:8px;bottom:6px;font-size:11px;color:var(--mute,#9a93ad);pointer-events:none}',
    '.mm-stage .mm-time{position:absolute;right:8px;top:6px;font:600 12px ui-monospace,Menlo,monospace;color:var(--gold2,#ffd98a)}',
    '.mm-keys{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}',
    '.mm-keys button{flex:1 1 90px;min-width:84px;text-align:left;padding:6px 8px;border:1px solid rgba(233,182,92,.25);background:rgba(10,8,20,.6);color:inherit;border-radius:4px;cursor:pointer}',
    '.mm-keys button.on{border-color:var(--gold2,#ffd98a);background:rgba(233,182,92,.14)}',
    '.mm-keys button b{display:block;font-size:12px}.mm-keys button small{font-size:11px;color:var(--mute,#9a93ad)}',
    '.mm-keys button.hit b::after{content:" ✕";color:#ff9a7a}',
    '.mm-j{display:grid;grid-template-columns:118px 1fr 44px;gap:4px 8px;align-items:center;font-size:12px}',
    '.mm-j input[type=range]{width:100%;accent-color:#e9b65c}.mm-j output{font-variant-numeric:tabular-nums;text-align:right}',
    '.mm-j h4{grid-column:1/-1;margin:8px 0 0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--mute,#9a93ad)}',
    '.mm-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}',
    '.mm-row label{font-size:12px;color:var(--mute,#9a93ad)}',
    '.mm-row select,.mm-row input[type=text],.mm-row input[type=number]{background:rgba(10,8,20,.7);color:inherit;border:1px solid rgba(233,182,92,.3);padding:4px 6px;border-radius:4px}',
    '.mm-num .kv b{font-variant-numeric:tabular-nums}',
    '.mm-num .bad{color:#ff9a7a}.mm-num .ok{color:#7dffb0}',
    '.mm-list{list-style:none;padding:0;margin:0;display:grid;gap:6px}',
    '.mm-list li{display:flex;justify-content:space-between;gap:8px;align-items:center;border:1px solid rgba(233,182,92,.18);padding:6px 8px;border-radius:4px}',
    '.mm-list li small{color:var(--mute,#9a93ad)}'
  ].join('\n');
  document.head.appendChild(css);

  /* ───── the draft ───── */
  var draft = null, curKey = 1, stage = null, lastA = null;
  function fromPreset(p, side) {
    var d = { n: null, name: p.name, part: p.part, side: 'r', hit: p.hit, keys: clone(p.keys) };
    if (side === 'l') mirror(d);
    return MV().ease(me(), d, lvOfDraft(d));
  }
  function mirror(d) {
    d.side = d.side === 'l' ? 'r' : 'l';
    d.keys.forEach(function (k) { var j = k.j, o = {}; o.sx = j.sx; o.sy = -j.sy; ['s', 'a', 'e', 'h', 'k'].forEach(function (x) { o['r' + x] = j['l' + x]; o['l' + x] = j['r' + x]; }); k.j = o; });
  }
  function lvOfDraft(d) { d = d || draft; var m = me(); if (SYS.isOwner(m)) return 100; if (d.n == null) return 1; var x = MV().find(m, d.n); return x ? x.lv || 1 : 1; }
  function analyse() { try { lastA = MV().analyse(me(), draft, lvOfDraft()); } catch (e) { lastA = null; } return lastA; }

  /* ───── the panel ───── */
  function open(fresh) {
    var u = UI(), E = MV(); if (!u.openPanel || !E) return;
    var m = me(), un = E.unlocked(m);
    if (!un.ok) { u.openPanel('moves', 'Move maker', null, null, lockedView(un)); return; }
    if (!draft || fresh) { draft = fromPreset(E.PRESETS[0]); curKey = draft.hit; }
    var body = h('div', { class: 'stack mm' });
    u.openPanel('moves', 'Move maker', null, null, body);
    render(body);
  }
  function lockedView(un) {
    var n = un.need || {};
    return h('section', { class: 'card' }, h('h3', null, 'Not yet'),
      h('p', { class: 'note' }, 'To design a move of your own, your body must know its basics. ' + un.why),
      h('div', { class: 'kv' }, h('span', null, 'Punch'), h('b', null, (n.punch ? n.punch[1] : 0) + ' of ' + MV().UNLOCK.punch), h('span', null, 'Block or Dodge'), h('b', null, (n.guard ? n.guard[1] : 0) + ' of ' + MV().UNLOCK.guard)),
      h('p', { class: 'note' }, 'Mastery rises with use: on the training posts, in fights and in the Sparring Hall.'));
  }
  function toggle() { var p = document.getElementById('panel'); if (p && !p.hidden && p.dataset.v === 'moves') UI().closePanel(); else open(); }

  function render(body) {
    var E = MV(), m = me();
    body.innerHTML = '';
    if (stage) stage.stop();
    var a = analyse();
    // the stage
    var canvas = h('canvas', { width: 640, height: 400 }), time = h('div', { class: 'mm-time' }, '');
    var stageEl = h('div', { class: 'mm-stage' }, canvas, time, h('div', { class: 'mm-hint' }, 'drag a hand or a foot to place it, or a joint (gold) to bend it · drag elsewhere to turn the view'));
    var keysEl = h('div', { class: 'mm-keys' });
    var left = h('div', null, stageEl, keysEl,
      h('div', { class: 'mm-row' },
        h('button', { class: 'btn', onclick: function () { if (stage) stage.play(); } }, '▶ Play'),
        h('button', { class: 'btn ghost', disabled: draft.keys.length >= E.framesOf(m), onclick: function () { var k = clone(draft.keys[curKey]); draft.keys.splice(curKey + 1, 0, k); if (draft.hit > curKey) draft.hit++; curKey++; render(body); } }, '+ keyframe'),
        h('button', { class: 'btn ghost', disabled: draft.keys.length <= 2, onclick: function () { draft.keys.splice(curKey, 1); if (draft.hit >= draft.keys.length || draft.hit > curKey) draft.hit = Math.max(0, draft.hit - 1); curKey = Math.min(curKey, draft.keys.length - 1); render(body); } }, '− keyframe'),
        h('button', { class: 'btn ghost', onclick: function () { mirror(draft); render(body); } }, 'Mirror')));
    draft.keys.forEach(function (k, i) {
      var ph = a && a.phases[i];
      keysEl.append(h('button', { class: (i === curKey ? 'on' : '') + (i === draft.hit ? ' hit' : ''), onclick: function () { curKey = i; render(body); } },
        h('b', null, (i + 1) + (i === draft.hit ? ' Strike' : '')),
        h('small', null, k.ms + ' ms' + (ph && ph.T > k.ms ? ' → ' + ph.T : ''))));
    });
    // the controls
    var K = draft.keys[curKey], R = E.reach(m, draft, curKey, lvOfDraft());
    function band(id) { var J = E.JBY[id], w = J.max - J.min, a0 = (R[id][0] - J.min) / w * 100, b0 = (R[id][1] - J.min) / w * 100; return 'linear-gradient(90deg, rgba(255,255,255,.07) ' + a0 + '%, rgba(233,182,92,.55) ' + a0 + '%, rgba(233,182,92,.55) ' + b0 + '%, rgba(255,255,255,.07) ' + b0 + '%) center/100% 5px no-repeat'; }
    function put(id, v) { K.j[id] = Math.max(R[id][0], Math.min(R[id][1], Math.round(v))); if (sliders[id]) { sliders[id].value = K.j[id]; outs[id].textContent = K.j[id] + '°'; } }
    var nameIn = h('input', { type: 'text', value: draft.name, maxlength: 24, oninput: function (e) { draft.name = e.target.value; } });
    var partSel = h('select', { onchange: function (e) { draft.part = e.target.value; render(body); } }, Object.keys(E.PARTS).map(function (p) { return h('option', { value: p, selected: p === draft.part }, E.PARTS[p].name); }));
    var presetSel = h('select', { onchange: function (e) { var p = E.PRESETS.filter(function (x) { return x.id === e.target.value; })[0]; if (p) { var n = draft.n; draft = fromPreset(p); draft.n = n; curKey = draft.hit; render(body); } } },
      [h('option', { value: '' }, 'Start from…')].concat(E.PRESETS.map(function (p) { return h('option', { value: p.id }, p.name); })));
    var stanceSel = h('select', { onchange: function (e) { var s = E.STANCES[e.target.value]; if (s) { K.j = clone(s.j); if (draft.side === 'l') { var t = { keys: [K], side: 'r' }; mirror(t); } E.fit(m, draft, curKey, lvOfDraft()); render(body); } } },
      [h('option', { value: '' }, 'Set this keyframe to…')].concat(Object.keys(E.STANCES).map(function (id) { return h('option', { value: id }, E.STANCES[id].name); })));
    var msIn = h('input', { type: 'number', min: E.MIN_MS, max: E.MAX_MS, step: 10, value: K.ms, style: { width: '76px' }, onchange: function (e) { K.ms = Math.max(E.MIN_MS, Math.min(E.MAX_MS, Math.round(+e.target.value || 0))); E.fit(m, draft, curKey, lvOfDraft()); render(body); } });
    var groups = [['Spine', ['sx', 'sy']], ['Right arm', ['rs', 'ra', 're']], ['Left arm', ['ls', 'la', 'le']], ['Right leg', ['rh', 'rk']], ['Left leg', ['lh', 'lk']]];
    var outs = {}, sliders = {};
    var joints = h('div', { class: 'mm-j' }, groups.map(function (g) {
      return [h('h4', null, g[0])].concat(g[1].map(function (id) {
        var J = E.JBY[id]; outs[id] = h('output', null, K.j[id] + '°');
        sliders[id] = h('input', { type: 'range', min: J.min, max: J.max, step: 1, value: K.j[id], 'aria-label': J.name, style: { background: band(id) }, oninput: function (e) { put(id, +e.target.value); changed(); } });
        return [h('span', null, J.name.replace(/^(Right|Left) /, '')), sliders[id], outs[id]];
      }));
    }));
    var numsEl = h('section', { class: 'card mm-num' });
    var right = h('div', null,
      h('section', { class: 'card' },
        h('div', { class: 'mm-row' }, h('label', null, 'Name'), nameIn, presetSel),
        h('div', { class: 'mm-row' }, h('label', null, 'Strikes with the'), h('select', { onchange: function (e) { if (e.target.value !== draft.side) { mirror(draft); render(body); } } }, h('option', { value: 'r', selected: draft.side === 'r' }, 'right'), h('option', { value: 'l', selected: draft.side === 'l' }, 'left')), partSel),
        h('div', { class: 'mm-row' }, h('label', null, 'Keyframe ' + (curKey + 1)), stanceSel, h('label', null, 'reached in'), msIn, h('label', null, 'ms')),
        h('div', { class: 'mm-row' }, h('label', null, h('input', { type: 'checkbox', checked: draft.hit === curKey, onchange: function () { draft.hit = curKey; render(body); } }), ' the blow lands at the end of this keyframe')),
        joints),
      numsEl);
    body.append(h('section', { class: 'card' }, h('h3', null, 'Design a move'),
      h('p', { class: 'note' }, 'Your Dexterity gives you ' + E.framesOf(m) + ' frames. Pull the hands, feet and joints to where you want them in each one, and say how long you have to get there. Your Speed is how far you can move between one frame and the next: the gold part of each slider is what you can reach. Give a frame more time and you reach further, but the move is slower. If your weight leaves your feet you will stagger or fall.')),
      h('div', { class: 'mm-grid' }, left, right), savedCard(body));
    numbers(numsEl, a, body);
    function changed() { E.fit(m, draft, curKey + 1, lvOfDraft()); analyse(); numbers(numsEl, lastA, body); if (stage) stage.pose(); }
    // the puppet
    makeStage(canvas, time, function () { return draft.keys[curKey]; }, function (id, d) {
      if (id === 'all') { for (var q in d) put(q, d[q]); } else put(id, K.j[id] + d); changed();
    }, function () { return curKey ? draft.keys[curKey - 1].j : E.GUARD; });
  }
  function numbers(el, a, body) {
    el.innerHTML = '';
    if (!a) { el.append(h('p', { class: 'note bad' }, 'That pose cannot be read.')); return; }
    var E = MV(), part = E.PARTS[draft.part].name;
    var rows = [['Contact speed', a.v + ' m/s (' + part.toLowerCase() + ')'], ['Mass behind it', a.m + ' kg (effective)'], ['Energy', fmtJ(a.E) + '  (½mv²)'], ['Power', a.p + ' of 60'],
      ['Reach', a.reach + ' m'], ['Balance', a.balance + (a.worst > 0 ? ' · ' + Math.round(a.worst * 100) + ' cm off your feet' : '')], ['Breath', a.stamina + ' of 100'], ['Lands after', a.hitMs + ' ms'], ['Whole move', a.castMs + ' ms']];
    el.append(h('div', { class: 'cardhead' }, h('h3', null, 'What it does'), chip(fmtJ(a.E))),
      h('div', { class: 'kv' }, rows.map(function (r) { return [h('span', null, r[0]), h('b', { class: r[0] === 'Balance' ? (a.balance === 'steady' ? 'ok' : 'bad') : '' }, r[1])]; })),
      h('ul', { class: 'note' }, a.facts.map(function (f) { return h('li', null, f); })),
      a.notes.length ? h('div', null, h('p', { class: 'note' }, 'Clamped by your body (Speed, Might and this move’s mastery: ×' + a.limitF + '):'), h('ul', { class: 'note' }, a.notes.map(function (n) { return h('li', null, n); }))) : null,
      a.problems.length ? h('p', { class: 'note bad' }, a.problems.join(' ')) : null,
      h('div', { class: 'mm-row' },
        h('button', { class: 'btn', disabled: !!a.problems.length, onclick: function () { save(body); } }, draft.n != null ? 'Save changes' : 'Save move'),
        draft.n != null ? h('button', { class: 'btn ghost', onclick: function () { draft.n = null; draft.name = draft.name + ' II'; render(body); } }, 'Save as new') : null));
  }
  function savedCard(body) {
    var E = MV(), m = me(), list = E.list(m), cap = E.cap(m);
    return h('section', { class: 'card' }, h('div', { class: 'cardhead' }, h('h3', null, 'Your moves'), chip(list.length + ' of ' + cap)),
      list.length ? h('ul', { class: 'mm-list' }, list.map(function (x) {
        var s = E.skill(m, x);
        return h('li', null, h('div', null, h('b', null, x.name), ' ', h('small', null, E.PARTS[x.part].name.toLowerCase() + ' · mastery ' + (x.lv || 1) + ' · ' + (s ? fmtJ(s.E) + ' · ' + s.castMs + ' ms · ' + s.balance : ''))),
          h('div', null, h('button', { class: 'mini', onclick: function () { draft = { n: x.n, name: x.name, part: x.part, side: x.side, hit: x.hit, keys: clone(x.keys) }; curKey = x.hit; render(body); } }, 'edit'), ' ',
            h('button', { class: 'mini del', onclick: function (e) { var b = e.currentTarget; if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'sure?'; return; } forget(x, body); } }, 'forget')));
      })) : h('p', { class: 'note' }, 'None yet. Saved moves go on your hotbar after your strikes, and grow stronger with use.'),
      h('p', { class: 'note' }, 'You can keep two moves at Punch ' + E.UNLOCK.punch + ', and one more for every 5 levels of Punch after that (at most ' + E.MAX_MOVES + '). Changing a move’s pose starts its mastery again; renaming keeps it.'));
  }
  async function save(body) {
    var r = await call('move-save', { n: draft.n, move: { name: draft.name, part: draft.part, side: draft.side, hit: draft.hit, keys: draft.keys } });
    if (!r) return;
    draft.n = r.move.move;
    banner('Move saved: ' + r.move.name, fmtJ(r.move.E) + ' · on your hotbar' + (r.kept ? ' · mastery kept' : ''), 'win');
    if (r.clamped && r.clamped.length) toast('Held to what a body can do: ' + r.clamped.slice(0, 3).join(', '));
    render(body);
  }
  async function forget(x, body) {
    var r = await call('move-delete', { n: x.n }); if (!r) return;
    toast('Forgotten: ' + r.deleted); if (draft.n === x.n) draft.n = null; render(body);
  }

  /* ───── the puppet: your own body in its own little world ───── */
  var libs = null;
  async function loadLibs() {
    if (libs) return libs;
    var base = (CFG.home || '/') + 'assets/js/world/';
    var r = await Promise.all([import('three'), import(base + 'models.js'), import(base + 'moves3d.js')]);
    libs = { THREE: r[0], M: r[1], P: r[2] }; return libs;
  }
  async function makeStage(canvas, timeEl, keyNow, onDrag, before) {
    var L = await loadLibs(), THREE = L.THREE, E = MV(), m = me();
    if (!canvas.isConnected) return;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); } catch (e) { canvas.replaceWith(h('p', { class: 'note' }, 'This browser cannot draw the puppet; the sliders still work.')); return; }
    var w = canvas.clientWidth || 600, hh = canvas.clientHeight || 400;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, hh, false);
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, w / hh, 0.05, 50);
    scene.add(new THREE.HemisphereLight('#d8d0ff', '#2a2030', 1.1)); var sun = new THREE.DirectionalLight('#fff2dc', 1.6); sun.position.set(2, 4, 3); scene.add(sun);
    var B = E.bodyOf(m), H = B.H;
    var floor = new THREE.Mesh(new THREE.CircleGeometry(H * 0.8, 40), new THREE.MeshStandardMaterial({ color: '#2a2534', roughness: 1 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
    var grid = new THREE.PolarGridHelper(H * 0.8, 8, 4, 40, '#4a4258', '#3a3448'); grid.position.y = 0.002; scene.add(grid);
    var god = SYS.isOwner(m), look = (m.kit && m.kit.look) || (window.ELY_LOOK ? window.ELY_LOOK.auto(m.alias || '?', m.species) : {});
    var puppet = L.M.humanoid(look, god ? 'God' : (m.species || 'Human'), { god: god }); scene.add(puppet);
    var u = puppet.userData, ghost = L.M.humanoid(look, god ? 'God' : (m.species || 'Human'), {}), gm = new THREE.MeshBasicMaterial({ color: '#8fb8ff', transparent: true, opacity: 0.13, depthWrite: false }); ghost.traverse(function (q) { if (q.isMesh) { q.material = gm; q.castShadow = false; } }); scene.add(ghost); // where the frame before left you
    // handles on the joints: gold beads drawn over the body
    var hm = new THREE.MeshBasicMaterial({ color: '#ffd98a', depthTest: false, transparent: true, opacity: 0.9 }), hot = new THREE.MeshBasicMaterial({ color: '#ff8a6a', depthTest: false, transparent: true, opacity: 0.95 });
    var bead = new THREE.SphereGeometry(0.026 * H, 10, 8), handles = [];
    function handle(parent, y, ids, label) { var b = new THREE.Mesh(bead, hm); b.position.y = y; b.renderOrder = 10; b.userData.ids = ids; b.userData.label = label; parent.add(b); handles.push(b); return b; }
    handle(u.chest, B.torsoL * 0.98, ['sx', 'sy'], 'spine');
    ['r', 'l'].forEach(function (s, i) {
      handle(u.arms[i].sh, -0.05 * H, [s + 's', s + 'a'], 'shoulder'); handle(u.arms[i].el, 0, [s + 'e', null], 'elbow');
      handle(u.legs[i].thigh, -0.08 * H, [s + 'h', null], 'hip'); handle(u.legs[i].knee, 0, [s + 'k', null], 'knee');
      var hb = handle(u.arms[i].el, -B.fa, [null, null], 'hand'), fb = handle(u.legs[i].knee, -B.legL / 2, [null, null], 'foot'); hb.scale.setScalar(1.5); fb.scale.setScalar(1.5); hb.userData.ik = { pt: s + 'Fist', js: [s + 's', s + 'a', s + 'e', 'sy', 'sx'] }; fb.userData.ik = { pt: s + 'Ball', js: [s + 'h', s + 'k', 'sx'] };
    });
    // the strike's path, the centre of mass over the ground, the feet's base of support
    var pathLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#ff9a7a' })); scene.add(pathLine);
    var comDot = new THREE.Mesh(new THREE.CircleGeometry(0.03 * H, 16), new THREE.MeshBasicMaterial({ color: '#7dffb0' })); comDot.rotation.x = -Math.PI / 2; comDot.position.y = 0.004; scene.add(comDot);
    var baseLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7dffb0' })); baseLine.position.y = 0.003; scene.add(baseLine);
    // the view: orbit around the body
    var yaw = 0.65, pitch = 0.18, dist = H * 1.9;
    function place() { var ty = H * 0.55; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, ty, 0); }
    place();
    function strikeOf(F) { return E.pointOf(F, draft.part, draft.side); }
    function drawPath() {
      var a = lastA; if (!a) return;
      var desc = { keys: draft.keys, phases: a.phases, hit: draft.hit }, pts = [], tot = a.phases.reduce(function (s, p) { return s + p.T; }, 0);
      for (var i = 0; i <= 60; i++) { var F = E.fk(E.poseAt(desc, tot * i / 60).j, B), p = strikeOf(F); pts.push(new THREE.Vector3(p[0], p[1], p[2])); }
      pathLine.geometry.dispose(); pathLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    }
    function showPose(j) {
      var F = E.fk(j, B); L.P.apply(u, j, F.hipY); ghost.visible = !play; if (!play) { var gj = before(); L.P.apply(ghost.userData, gj, E.fk(gj, B).hipY); }
      comDot.position.x = F.com[0]; comDot.position.z = F.com[2];
      var sp = E.support(F, B), ok = sp.margin >= 0;
      comDot.material.color.set(ok ? '#7dffb0' : '#ff8a6a'); baseLine.material.color.set(ok ? '#7dffb0' : '#ff8a6a');
      baseLine.geometry.dispose(); baseLine.geometry = new THREE.BufferGeometry().setFromPoints(sp.poly.map(function (p) { return new THREE.Vector3(p[0], 0, p[1]); }));
      handles.forEach(function (b) { var id = b.userData.ids[0], strike = (draft.part === 'fist' && id === draft.side + 'e') || (draft.part === 'elbow' && id === draft.side + 'e') || (draft.part === 'knee' && id === draft.side + 'k') || (draft.part === 'foot' && id === draft.side + 'k') || (draft.part === 'shoulder' && id === draft.side + 's'); b.material = strike ? hot : hm; });
    }
    var play = null, alive = true;
    var api = {
      pose: function () { drawPath(); if (!play) showPose(keyNow().j); },
      play: function () { if (!lastA) return; play = { t0: performance.now(), desc: { keys: draft.keys, phases: lastA.phases, hit: draft.hit }, tot: lastA.phases.reduce(function (s, p) { return s + p.T; }, 0) }; },
      stop: function () { alive = false; try { renderer.dispose(); } catch (e) { /* gone */ } }
    };
    stage = api; api.pose();
    // dragging: a bead bends its joint (up/down: the first; left/right: the second); elsewhere turns the view
    var ray = new THREE.Raycaster(), drag = null;
    function pick(e) { var r = canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(v, cam); var hit = ray.intersectObjects(handles, false)[0]; return hit ? hit.object : null; }
    canvas.addEventListener('pointerdown', function (e) { canvas.setPointerCapture(e.pointerId); var b = pick(e); drag = { x: e.clientX, y: e.clientY, b: b }; canvas.style.cursor = b ? 'grabbing' : 'move'; play = null; e.preventDefault(); });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) { var b = pick(e); canvas.style.cursor = b ? 'pointer' : 'grab'; return; }
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.b && drag.b.userData.ik) return pull(drag.b.userData.ik, dx, dy);
      if (drag.b) { var ids = drag.b.userData.ids, side = ids[0].charAt(0) === 'l' ? 1 : -1;
        if (ids[0]) onDrag(ids[0], -dy * 0.6);
        if (ids[1]) onDrag(ids[1], ids[1] === 'sy' ? dx * 0.4 : dx * 0.6 * side * (Math.cos(yaw) >= 0 ? 1 : -1));
      } else { yaw -= dx * 0.01; pitch = Math.max(-0.3, Math.min(1.2, pitch + dy * 0.006)); place(); }
    });
    /* pull a hand or a foot: the joints behind it find their own way, a little at a time */
    function pull(ik, dx, dy) {
      var j = clone(keyNow().j), k = 2 * dist * Math.tan(cam.fov * Math.PI / 360) / (canvas.clientHeight || 400), rt = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), upv = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), leg = ik.pt.slice(1) === 'Ball', at = function (q) { var F = E.fk(q, B), p = F[ik.pt]; return leg ? [p[0], p[1] - F.hipY, p[2]] : p; }, p0 = at(j), T = [p0[0] + rt.x * dx * k - upv.x * dy * k, p0[1] + rt.y * dx * k - upv.y * dy * k, p0[2] + rt.z * dx * k - upv.z * dy * k];
      for (var n = 0; n < 7; n++) ik.js.forEach(function (id, i) { var J = E.JBY[id], p = at(j), v = j[id]; j[id] = v + 2; var q = at(j), g = [(q[0] - p[0]) / 2, (q[1] - p[1]) / 2, (q[2] - p[2]) / 2], gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; j[id] = v; if (gg < 1e-9) return; var st = ((T[0] - p[0]) * g[0] + (T[1] - p[1]) * g[1] + (T[2] - p[2]) * g[2]) / gg * (i > 2 ? 0.12 : 0.6); j[id] = Math.max(J.min, Math.min(J.max, v + Math.max(-14, Math.min(14, st)))); });
      var out = {}; ik.js.forEach(function (id) { out[id] = j[id]; }); onDrag('all', out);
    }
    var up = function () { drag = null; canvas.style.cursor = 'grab'; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) { dist = Math.max(H * 0.9, Math.min(H * 4, dist * (e.deltaY > 0 ? 1.08 : 0.93))); place(); e.preventDefault(); }, { passive: false });
    (function frame() {
      if (!alive || !canvas.isConnected) { api.stop(); return; }
      if (play) {
        var t = performance.now() - play.t0;
        if (t > play.tot + 400) { play = null; timeEl.textContent = ''; showPose(keyNow().j); }
        else { var P = E.poseAt(play.desc, Math.min(t, play.tot)); showPose(P.j); timeEl.textContent = Math.round(Math.min(t, play.tot)) + ' ms' + (P.phase === draft.hit && P.u > 0.97 ? ' · contact' : ''); }
      }
      renderer.render(scene, cam);
      requestAnimationFrame(frame);
    })();
  }

  /* ───── the HUD button and the J key ───── */
  function hudTick() {
    var hud = document.getElementById('hud'); if (!hud || hud.hidden || !MV()) return;
    var menu = hud.querySelector('.h-menu'), m = me(); if (!menu || !m) return;
    var on = MV().unlocked(m).ok, b = menu.querySelector('.h-btn.moves');
    if (!b) { b = h('button', { class: 'h-btn moves', title: 'Move maker (J)', onclick: function () { open(); } }, h('span', null, '⚔'), h('small', null, 'Moves')); var st = menu.children[1]; if (st && st.nextSibling) menu.insertBefore(b, st.nextSibling); else menu.append(b); }
    b.style.opacity = on ? '' : '0.45'; b.title = on ? 'Move maker (J)' : 'Move maker: needs Punch ' + MV().UNLOCK.punch + ' and Block or Dodge ' + MV().UNLOCK.guard;
  }
  setInterval(hudTick, 500);
  addEventListener('keydown', function (e) {
    var t = e.target; if (e.code !== 'KeyJ' || e.repeat || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'))) return;
    var hud = document.getElementById('hud'); if (!hud || hud.hidden) return;
    var p = document.getElementById('panel'), openP = p && !p.hidden;
    if (openP && p.dataset.v !== 'moves') return;
    toggle(); e.preventDefault();
  });

  window.ELY_MOVES_UI = { open: open, toggle: toggle, get draft() { return draft; }, set draft(d) { draft = d; }, get analysis() { return lastA; } };
})();
