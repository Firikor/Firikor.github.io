/* Easier to play (v40).
   1. A control is on the screen once you have been shown what it does, and not before.
   2. On a phone one big button does the obvious thing: talk, pick up, or hit. The others are there only while they are of use.
   3. On a computer the one key you need now is named above the bar, and nothing else.
   4. In your first fights the world slows as a blow comes down (world/main.js, coach) and the way out is lit here.
   Words and buttons only: nothing in here decides a fight. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.h) return;
  var h = X.h, phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, SYS = window.ELY_SYS, PIC = window.ELY_PIC;
  var me = function () { return X.me(); }, W = function () { return X.world3d && X.world3d.W; }, pic = function (n, s) { return PIC ? PIC(n, s) : h('i'); };
  var prompted = null, promptPic = 'hands', reach = null, danger = null, chip = null, hud = null, B = {}, fresh = {}, struck = 0, told = null;

  /* ───── what you have been shown ───── */
  function first() { var S = window.ELY_SAGA; return !!S && (S.first || !S.on && S.should()); }
  function mem() { try { return JSON.parse(localStorage.getItem('ely.know.' + me().id) || '[]'); } catch (e) { return []; } }
  function knows(k) {
    var m = me(); if (!m) return false; if (SYS.isOwner(m) || mem().indexOf(k) >= 0) return true; if (first()) return false;
    return k !== 'guard' || !!((m.kit || {}).tech || {}).block || (m.level || 1) > 2; // the guard is taught in Lastlight, once there is something in your hand
  }
  function teach(k) { if (!me() || SYS.isOwner(me())) return; var L = mem(); if (L.indexOf(k) >= 0) return; L.push(k); try { localStorage.setItem('ely.know.' + me().id, JSON.stringify(L)); } catch (e) {} fresh = {}; fresh[k] = Date.now() + 9000; tick(); }
  function isNew(k) { return fresh[k] > Date.now(); }

  /* ───── the big button ───── */
  var VERB = /^(talk|speak|read|gather|sleep|enter|kneel|lift|take|pull|turn|study|wake|pick|open|knock|sit|drink|ask|stroke|light|climb|get|look|ride|cut|chop|break|give|help|step|put|cook|rest|eat|buy|cross|dive|search|break)\b/i;
  function verb(t) { var m = VERB.exec(t || ''); return m ? m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase() : 'Use'; }
  function main() {
    var w = W(), arm = w && w.armed, fight = w && w.encounter; if (prompted && !fight) return { k: 'use', t: verb(prompted), p: promptPic };
    if (reach && !fight) return { k: 'hit', t: verb(reach[1]), p: reach[0] };
    return arm ? { k: 'hit', t: arm.ranged ? 'Shoot' : 'Strike', p: X.picOf ? X.picOf(arm) : 'sword', bow: arm.ranged } : { k: 'hit', t: 'Punch', p: 'fist' };
  }
  function face(b, t, p) { var s = t + '|' + p; if (b._s === s) return; b._s = s; b.innerHTML = ''; b.append(pic(p, b === B.main ? 34 : 22), h('b', null, t)); }

  /* ───── on a phone: a thumb on the left, and an arc of buttons on the right ───── */
  function touch(H) {
    hud = H; var press = function (fn) { return { onpointerdown: function (e) { e.preventDefault(); if (W()) fn(W()); } }; },
      held = function (fn) { return { onpointerdown: function (e) { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} if (W()) fn(W(), true); }, onpointerup: function () { if (W()) fn(W(), false); }, onpointercancel: function () { if (W()) fn(W(), false); } }; };
    var mk = function (k, t, p, o) { var b = h('button', Object.assign({ class: 't-btn ' + k + ' off', type: 'button', 'aria-label': t }, o)); face(b, t, p); B[k] = b; return b; }, aim = null;
    B.main = h('button', { class: 't-btn main', type: 'button', onpointerdown: function (e) { e.preventDefault(); var w = W(), m = main(); if (!w) return; if (m.k === 'use') return w.interact(); struck = Date.now(); if (!m.bow) return w.punch(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} aim = [e.clientX, e.clientY]; w.bow(true); },
      onpointermove: function (e) { if (!aim || !W()) return; W().lookBy(e.clientX - aim[0], e.clientY - aim[1]); aim = [e.clientX, e.clientY]; }, onpointerup: function () { if (aim) { aim = null; W() && W().bow(false); } }, onpointercancel: function () { if (aim) { aim = null; W() && W().bow(false); } } });
    hud.append(h('div', { class: 't-btns' }, B.main,
      mk('roll', 'Roll', 'dodge', press(function (w) { w.roll(); })), mk('guard', 'Guard', 'guard', held(function (w, d) { w.guard(d); })), mk('jump', 'Jump', 'jump', held(function (w, d) { if (d) w.jump(); w.hop(d); })),
      h('div', { class: 't-now' }, mk('use', 'Use', 'hands', press(function (w) { w.interact(); })), mk('arms', 'Arms', 'sword', press(function () { X.world3d.ui.menu('arms'); })), mk('throw', 'Throw', 'spear', held(function (w, d) { w.throwArm(d); })), mk('tg', 'Next foe', 'eye', press(function (w) { w.cycleTarget(); })), mk('dig', 'Dig', 'pick', press(function () { window.ELY_INV && window.ELY_INV.dig(); })))));
    tick();
  }
  function on(k, v) { var b = B[k]; if (b && b.classList.contains('off') === !!v) b.classList.toggle('off', !v); }
  function lit(k, v) { var b = B[k]; if (b && b.classList.contains('lit') !== !!v) b.classList.toggle('lit', !!v); }

  /* ───── on a computer: the one key ───── */
  function sayKey(o) {
    if (!hud || phone) return; var s = o ? o[0] + '|' + o[1] : ''; if (told === s) return; told = s; if (!chip || !chip.isConnected) { chip = h('div', { class: 'h-now', hidden: true }); hud.append(chip); }
    chip.hidden = !o; if (o) { chip.innerHTML = ''; chip.classList.toggle('hot', !!o[2]); chip.append(h('kbd', null, o[0]), h('span', null, o[1])); }
  }
  var KEYS = { jump: ['Space', 'jump'], roll: ['Q', 'roll out of the way'], spell: ['F', 'say what happens'], guard: ['Hold right click', 'guard'] };
  function need(w) {
    if (danger) return danger.low ? ['Space', 'jump', 1] : ['Q', 'roll', 1]; if (prompted) return null; // the thing you can press E for already says so
    for (var k in KEYS) if (isNew(k)) return KEYS[k];
    var d = w.closest; if (d == null || SYS.isOwner(me()) || (me().level || 1) > 3) return null; if (d > 3.2) return ['W', 'get closer']; return Date.now() - struck > 2600 ? ['Left click', 'hit it'] : null;
  }

  function tick() {
    var w = W(), m = me(); hud = document.getElementById('hud'); if (!hud || hud.hidden || !w || !m) return;
    hud.classList.toggle('no-spell', !knows('spell')); var fg = hud.querySelector('.h-slot.forge'); if (fg) fg.classList.toggle('lit', isNew('spell'));
    if (!phone) return sayKey(w.player && w.player.dead ? null : need(w)); if (!B.main || !B.main.isConnected) return;
    var q = main(), fight = w.encounter, S = window.ELY_SAGA, board = S && S.on, st = w.state || {}, own = SYS.isOwner(m), k = m.kit || {}, SU = window.ELY_STORYUI;
    face(B.main, q.t, q.p); B.main.classList.toggle('do', q.k === 'use');
    on('jump', knows('jump')); on('roll', knows('roll')); on('guard', knows('guard'));
    on('use', fight && prompted); on('arms', !fight && !board && SU && SU.arming && SU.arming());
    on('throw', knows('guard') && w.flies && (fight || st.target)); on('tg', !board && w.rivals > 1); on('dig', !fight && !board && !prompted && window.ELY_INV && window.ELY_INV.can && window.ELY_INV.can());
    lit('roll', danger && !danger.low || isNew('roll')); lit('jump', danger && danger.low || isNew('jump')); lit('guard', isNew('guard')); var d = w.closest; lit('main', !danger && !own && (m.level || 1) < 4 && d != null && d < 2 && Date.now() - struck > 2600);
    if (B.hands) { var eq = k.eq || {}; B.hands.hidden = !(eq.main || eq.off); }
  }
  setInterval(tick, 160);

  window.ELY_EASE = {
    touch: touch, teach: teach, knows: knows, tick: tick, get B() { return B; },
    prompt: function (p, pc) { prompted = p; promptPic = pc || 'hands'; if (p) reach = null; tick(); }, reach: function (r) { reach = r; tick(); },
    coach: function (o) { danger = o; var e = document.getElementById('hud'); if (e) e.classList.toggle('coached', !!o); if (o && window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 1 }); tick(); },
    did: function (w) { if (/^(hit|use):/.test(w)) struck = Date.now(); }
  };
})();
