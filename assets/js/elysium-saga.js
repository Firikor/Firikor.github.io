/* The story (v13, v23): the God of Games calls souls to his board and gives them one scenario: survive. Then each takes a first step, and he lets go.
   Words only. The board is world/board.js; what comes after is the path in elysium-shell.js. All text here is meant to be edited. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return;
  var h = X.h, phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, me = function () { return X.me(); }, K = function (a, b) { return phone ? b : a; };
  var on = false, W = null, box, win = null, lineEl, lessonEl, skipping = false, partSkipped = false, goalEl, countEl, feedEl, hintEl, next = null, lastFail = 0, replay = false;

  var PATHS = {
    fist: { name: 'The Fist', short: 'your body first', text: 'The Fist. Your body is the one piece nobody can take from you. You will learn to strike, to not be there, and to put a blow exactly where it hurts.', gift: 'your aim starts at 3' },
    word: { name: 'The Word', short: 'magic first', text: 'The Word. You will read before you fight, and then you will say what the world should do. It will argue. You will get better at arguing.', gift: 'you begin having read a little of everything' },
    road: { name: 'The Road', short: 'the wild first', text: 'The Road. No city, no teacher, not yet. Bread, wood, a firesteel and the dark between the trees. Some things out there would rather be friends.', gift: 'bread, wood and a firesteel' },
    hand: { name: 'The Hand', short: 'others first', text: 'The Hand. You will learn how bodies come apart, so that you can hold them together. Everyone wants you in their party. Nobody thanks you. I will.', gift: 'you begin knowing something of anatomy and of life' }
  };
  var FAIL = { edge: ['That is the edge. The game is on the board.', 'Down is later. Patience.'] };
  /* how hard. He asks everybody. Almost nobody asks him anything back. */
  var DIFF = [
    { id: 'easy', name: 'Easy', text: 'Best for your first time. You cannot lose: fall as often as you like and get back up. You keep a small spell.' },
    { id: 'normal', name: 'Normal', text: 'Three lives. Lose all three and this character is erased. You keep a good spell.' },
    { id: 'hell', name: 'Hell', text: 'One life, and it is meant to kill you. Then this character is erased. You keep one of his own spells. Do not start here.' }
  ];
  /* every part of the board teaches one thing, and says which */
  var LESSON = { warm: 'Learn to attack', floor: 'Learn to move', sky: 'Learn to dodge', hounds: 'Learn to fight', wall: 'Learn to cast a spell', all: 'All of it together' }, ORDER = ['warm', 'floor', 'sky', 'hounds', 'wall', 'all'];
  var PHASE = {
    warm: { goal: 'Punch the stone pawn three times', hint: ['Click once, then the mouse is your eyes · left click to punch · W A S D to walk', 'Tap Punch · left thumb to walk · drag to look'], say: 'Nothing here will hurt you yet. Hit that.' },
    floor: { goal: 'Get off the squares that glow, before they fall', hint: ['W A S D or arrows to run · hold Shift to sprint · Space to jump', 'left thumb to run · drag to look'], say: 'Your goal is to still be here in three minutes. The floor is going. Begin.' },
    sky: { goal: 'Get out of the red circles', hint: ['Q throws you aside', 'Roll throws you aside'], say: 'Look up. No. Look down. The floor always tells you first.' },
    hounds: { goal: 'Punch the hounds, and step back when the ground turns red', hint: ['Left click to punch · Q to throw yourself aside', 'Punch · Roll to throw yourself aside'], say: 'I have let something in.' },
    wall: { goal: 'Knock the rook over with a spell', hint: ['Press F, say what you do to it, and cast it. Try: “I throw a 1 kg stone at 20 metres a second.”', 'Tap Spell, say what you do to it, and cast it. Try: “I throw a 1 kg stone at 20 metres a second.”'], say: 'The clock has stopped. Your fists will not move this. There is no list of spells. You say what happens, and the world works out the rest.' },
    all: { goal: 'Stay alive until the clock runs out', hint: ['', ''], say: 'And now all of it.' },
    dawn: { goal: '', hint: ['', ''], say: '' }
  };
  /* the ones who watch. They have paid for their seats and they talk through the whole thing. */
  var WATCH = {
    start: ['The Long Audience has sat down.'], sky: ['A Very Old Goose is not impressed by falling furniture.'], hounds: ['The Long Audience leans forward.'], wall: ['Someone In The Sun is listening.'], all: ['A Very Old Goose has bet a feather on you.'],
    down: ['The Keeper Of Second Chances looks away, and you are standing again.', 'The Keeper Of Second Chances sighs.', 'The Keeper Of Second Chances is running out of patience, not chances.'],
    boy1: ['Somebody is lying in the blue light. Nobody has said anything about him.'], boy2: ['HIDDEN PIECE. You were told to survive. You were not told to do that.', 'Someone In The Sun remembers your face.'], boy0: ['The blue light has gone out.']
  };

  function ui() {
    if (box) return; lineEl = h('p', { class: 'sg-line' }); goalEl = h('b', null, ''); countEl = h('span', null, '');
    box = h('div', { class: 'sg' }, h('div', { class: 'sg-goal' }, lessonEl = h('small', { class: 'sg-lesson' }), goalEl, countEl, hintEl = h('p', { class: 'sg-hint' })), h('div', { class: 'sg-say', onclick: function () { if (next) next(); } }, h('small', null, 'The God of Games'), lineEl, h('i', null, K('Enter or click', 'tap'))), feedEl = h('div', { class: 'sg-feed', 'aria-live': 'polite' }), h('div', { class: 'sg-skips' }, h('button', { class: 'linkish sg-step', onclick: skipStep }, 'Skip this step'), h('button', { class: 'linkish sg-skip', onclick: skip }, 'Skip the tutorial')));
    document.body.append(box);
  }
  function talk(text, hold) { // one line, spoken letter by letter; it waits for you, or moves on by itself
    return new Promise(function (res) {
      if (window.ELY_VOICE) window.ELY_VOICE.say('The God of Games', text); var i = 0, full = false, tm, end, sayBox = lineEl.parentNode; sayBox.classList.add('on'); lineEl.textContent = '';
      function done() { clearInterval(tm); clearTimeout(end); if (window.ELY_VOICE) window.ELY_VOICE.stop(); next = null; if (!hold) sayBox.classList.remove('on'); res(); }
      function fill() { full = true; clearInterval(tm); lineEl.textContent = text; end = setTimeout(function wait() { if (!hold && window.ELY_VOICE && window.ELY_VOICE.busy) end = setTimeout(wait, 250); else done(); }, hold ? 200 : 1400 + text.length * 34); }
      next = function () { if (!full) fill(); else done(); };
      var t0 = performance.now(); tm = setInterval(function () { i = Math.max(i + 1, Math.floor((performance.now() - t0) / 26)); /* a slow machine does not talk slowly */ lineEl.textContent = text.slice(0, i); if (i % 4 === 0 && window.ELY_SOUND && !(window.ELY_VOICE && window.ELY_VOICE.on)) window.ELY_SOUND.play('speak', { n: text.charCodeAt(i) || 1 }); if (i >= text.length) fill(); }, 26);
    });
  }
  async function say(lines) { skipping = false; for (var i = 0; i < lines.length; i++) { if (!on || skipping) return; W.board && W.board.gesture(); await talk(lines[i]); } }
  function goal(t, lesson) { lessonEl.textContent = lesson || ''; goalEl.textContent = t || ''; countEl.textContent = ''; box.querySelector('.sg-goal').classList.toggle('on', !!t); }
  function feed(t, hot) { if (!feedEl) return; var p = h('p', hot ? { class: 'hot' } : null, t); feedEl.append(p); while (feedEl.children.length > 4) feedEl.firstChild.remove(); setTimeout(function () { p.classList.add('off'); setTimeout(function () { p.remove(); }, 700); }, hot ? 9000 : 6500); }
  function watch(k, n) { var L = WATCH[k]; if (L) L.slice(n || 0, k === 'boy2' ? 9 : (n || 0) + 1).forEach(function (t, i) { setTimeout(function () { feed(t, k === 'boy2' && !i); }, i * 1600); }); }
  function livesLeft() { var c = me(), n = window.ELY_STORY.lives(c); return n === Infinity ? '' : n === 1 ? 'last life · ' : n + ' lives · '; }
  function mmss(t) { t = Math.ceil(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  /* a window from the system: it waits for you. opts: [{ id, name, text }] or one button */
  function sys(o) {
    return new Promise(function (res) {
      if (window.ELY_SOUND) window.ELY_SOUND.play('system'); W.pause(true);
      var mine = null, born = performance.now(), pick = function (v) { if (!win || performance.now() - born < (o.opts ? 700 : 350)) return; /* the press that ended the last line must not answer this one */ removeEventListener('keydown', key, true); var w = win; win = null; w.classList.remove('in'); setTimeout(function () { w.remove(); }, 260); W && W.pause(false); res(v); };
      var key = function (e) { if (win !== mine) return removeEventListener('keydown', key, true); /* skipped: it must not go on eating your keys */ if (e.repeat) return; var n = o.opts ? +((/^(?:Digit|Numpad)([1-9])$/.exec(e.code) || [])[1] || 0) : 0; if (n && o.opts[n - 1]) pick(o.opts[n - 1].id); else if (!o.opts && /^(Enter|KeyE|Space)$/.test(e.code)) pick(true); else if (o.opts && /^(Enter|Space)$/.test(e.code) && !(document.activeElement && document.activeElement.classList.contains('sg-opt'))) { /* nothing chosen yet */ } else return; e.preventDefault(); e.stopImmediatePropagation(); };
      win = h('section', { class: 'sysw sg-win', role: 'dialog', 'aria-label': o.title }, h('small', null, o.tag), h('h2', null, o.title), o.rows ? h('dl', null, o.rows.filter(function (r) { return r && r[1]; }).map(function (r) { return h('div', null, h('dt', null, r[0]), h('dd', null, r[1])); })) : null, o.note ? h('p', null, o.note) : null,
        o.opts ? h('div', { class: 'sg-opts' }, o.opts.map(function (q) { return h('button', { class: 'sg-opt ' + q.id, onclick: function () { pick(q.id); } }, h('b', null, q.name), h('span', null, q.text)); })) : h('button', { class: 'btn', onclick: function () { pick(true); } }, o.btn || 'Accept'));
      mine = win; document.body.append(win); void win.offsetWidth; win.classList.add('in'); addEventListener('keydown', key, true); var b = o.opts ? win : win.querySelector('button'); if (o.opts) win.tabIndex = -1; if (b) b.focus({ preventScroll: true }); /* nobody chooses Normal by accident */
    });
  }
  function rank(r) { var n = (r.diff === 'hell' ? 2 : r.diff === 'normal' ? 1 : 0) + (r.saved ? 1 : 0) + (r.downs ? 0 : 2) + (r.struck < 3 ? 1 : 0) - Math.max(0, r.downs - 2); return ['D', 'C', 'B', 'A', 'A', 'S', 'S'][Math.max(0, Math.min(6, n))]; }
  var cleared = null;

  async function run() {
    try {
      var sch = (me() || {}).affinity; await say(['Ah. There you are. That makes all of you.', 'I am the God of Games, and this is the tutorial. You are pieces. We will find out which.'].concat(sch && !replay ? ['You came in with ' + sch + ' magic in you: ' + ((window.ELY_DATA.schools[sch] || {}).plain || sch) + '. Nobody chooses that. What you do with it is up to you.'] : [])); if (!on) return;
      var d = await sys({ tag: 'Tutorial', title: 'How hard would you like it?', opts: DIFF, note: 'Your goal: stay alive on the board for three minutes. Falling off counts as a death.' }); if (!on) return;
      partSkipped = false; watch('start'); if (!replay) await X.world3d.ui.call('saga', { begin: d }, true); if (!on) return; await W.board.play('survive', d, { warm: true }); if (!on) return; hintEl.textContent = ''; box.classList.remove('run'); goal('');
      var R = W.board.result || { diff: d }; cleared = R; W.player.hp = W.player.maxHp; var GF = !replay && !R.skipped && !(d === 'hell' && R.downs) && window.ELY_BEASTS && window.ELY_BEASTS.GIFTS[R.diff];
      if (GF && d === 'hell') { await say(['You pressed the third one, and you are standing there. Nobody is ever standing there. Hold still. This one is mine.']); if (!on) return; }
      await sys({ tag: 'Tutorial', title: R.skipped ? 'Skipped' : 'You did it', rows: [R.skipped ? null : ['Rank', rank(R)], ['Still standing', R.alive + ' of ' + R.of], R.downs ? ['Times you fell', String(R.downs)] : null, R.saved ? ['Hidden piece', 'You went back for someone'] : null, GF ? ['Your new spell', GF.name] : null, GF ? ['What it does', GF.what] : null], note: GF ? 'It is with your skills now, at the bottom of the screen. It grows as you do.' : R.skipped ? 'You passed over part of it, so there is no spell. Everything else is still yours.' : '', btn: 'Step out' }); if (!on) return;
      await say([R.taken ? 'You took ' + (R.taken === 1 ? 'one of my pieces' : R.taken + ' of my pieces') + ' off the board yourself. I did not say you could. I did not say you could not.' : R.saved ? 'I had one rule in there and you spent your time on somebody else. I am going to enjoy you.' : R.downs ? 'You fell ' + (R.downs === 1 ? 'once' : R.downs + ' times') + ' and you are still here. That is most of it, really.' : 'Not a scratch worth mentioning. Hm.', 'Why you are here: I built this world as a game, and somebody locked one of the pieces in the sun. When he throws himself at the walls, the whole world gets a mana storm. Get strong enough to stand in one.', 'Choose where to put your foot first. You will learn the rest anyway.']);
      if (!on) return;
      await choose();
    } catch (e) { if (e) console.error(e); }
  }
  async function choose() {
    goal('Take your first step'); await W.board.play('choose'); goal('');
  }
  async function picked(id) {
    var P = PATHS[id]; if (!replay && window.ELY_STORYUI) window.ELY_STORYUI.soon = true; setTimeout(async function () {
      goal(''); if (!replay) { try { localStorage.setItem('ely.path.' + me().id, id); } catch (e) {} await X.world3d.ui.call('saga', { path: id, clear: cleared && !cleared.skipped ? { d: cleared.diff, saved: cleared.saved ? 1 : 0, downs: cleared.downs } : undefined }, true); }
      await say([P.text]); if (!replay) X.world3d.ui.banner(P.name, P.gift, 'win');
      await say(['Off you go, then.']);
      box.classList.add('fall'); W.board.gesture(); await W.board.drop({ x: -214, z: 98 }); land(id);
    }, 300);
  }
  function land(id) {
    if (!replay) try { localStorage.setItem('ely.saw.' + me().id, '1'); } catch (e) {}
    on = false; document.documentElement.classList.remove('on-board'); box.remove(); box = null; W.player.wounds.legs = 0; W.setView(W.player.yaw + Math.PI, 0.3);
    if (window.ELY_STORYUI && !replay) { X.world3d.ui.banner('Lastlight', 'someone has left a lamp on', ''); W.setView(Math.PI, 0.25); W.player.yaw = 0; window.ELY_STORYUI.soon = true; X.world3d.tutorial.show(); setTimeout(function () { window.ELY_STORYUI.begin(W); }, 2600); } else { X.world3d.ui.banner('Your move', '', ''); X.world3d.tutorial.show(); }
  }
  /* past whatever is happening now: what is being said, or the part of the board you are in */
  function skipStep() { if (!on || win) return; if (W.board._t.game) { if (next) { next(); if (next) next(); } W.board.skip(); return; } skipping = true; if (next) { next(); if (next) next(); } }
  var asked = 0; function skip() { // the whole tutorial, here and in Lastlight; asked twice
    var b = box.querySelector('.sg-skip'); if (Date.now() - asked > 5000) { asked = Date.now(); b.textContent = 'Press again to skip it all'; setTimeout(function () { if (b) b.textContent = 'Skip the tutorial'; }, 5000); return; }
    if (!on) return; on = false; if (next) { next(); if (next) next(); } if (win) { var w = win; win = null; w.remove(); W.pause(false); } hintEl.textContent = ''; feedEl.textContent = ''; box.classList.remove('run'); goal(''); box.classList.add('fall');
    (async function () { if (!replay) { try { localStorage.setItem('ely.path.' + me().id, 'fist'); localStorage.setItem('ely.saw.' + me().id, '1'); } catch (e) {} await X.world3d.ui.call('saga', { skip: 1 }, true); }
      await W.board.drop(replay ? { x: -214, z: 98 } : { x: -392, z: 0 }); document.documentElement.classList.remove('on-board'); if (box) box.remove(); box = null; W.player.wounds.legs = 0; W.player.hp = W.player.maxHp; W.setView(W.player.yaw + Math.PI, 0.3); X.world3d.ui.banner('The City of Monks', replay ? '' : 'you know how to dodge (' + K('Q', 'Roll') + ') and block (' + K('X', 'Guard') + ')', ''); X.world3d.tutorial.show(); })();
  }
  addEventListener('keydown', function (e) { if (!on || !next || win || e.repeat || e.code !== 'Enter') return; e.preventDefault(); e.stopImmediatePropagation(); next(); }, true);

  window.ELY_SAGA = {
    PATHS: PATHS, get on() { return on || !!(W && W.board && W.board.falling); },
    path: function () { var k = (me() || {}).kit || {}; if (k.path) return k.path; try { return localStorage.getItem('ely.path.' + me().id); } catch (e) { return null; } },
    should: function () { var m = me(), k = (m || {}).kit || {}; try { if (m && localStorage.getItem('ely.saw.' + m.id)) return false; } catch (e) {} return !!m && !window.ELY_SYS.isOwner(m) && !this.path() && !(k.tut > 0) && m.level === 1 && !(k.kills && Object.keys(k.kills).length); },
    begin: function (world, again) { W = world; replay = !!again; on = true; lastFail = 0; ui(); document.documentElement.classList.add('on-board'); W.makeBoard().begin(); setTimeout(run, 1500); },
    event: function (o) { if (!box) return; if (o.k === 'count') countEl.textContent = o.v; else if (o.k === 'look') { goalEl.textContent = o.v ? PATHS[o.v].name + ': ' + PATHS[o.v].short : 'Take your first step'; countEl.textContent = o.v ? K('E to choose', 'Use to choose') : ''; }
      else if (o.k === 'picked') picked(o.v); else if (o.k === 'time') { box.classList.add('run'); countEl.textContent = o.v.held ? '' : mmss(o.v.left) + ' · ' + (replay ? '' : livesLeft()) + o.v.alive + K(' still standing', ' left'); box.classList.toggle('late', !o.v.held && o.v.left < 11); }
      else if (o.k === 'hits') goalEl.textContent = o.v < 3 ? 'Punch the stone pawn: ' + o.v + ' of 3' : 'That is how it is done';
      else if (o.k === 'phase') { var P = PHASE[o.v]; goal(P.goal, LESSON[o.v] ? 'Tutorial · ' + (ORDER.indexOf(o.v) + 1) + ' of ' + ORDER.length + ' · ' + LESSON[o.v] : ''); hintEl.textContent = K(P.hint[0], P.hint[1]); var tn = window.ELY_PHYS.turned(window.ELY_UI && window.ELY_UI.me ? window.ELY_UI.me() : null); if (tn && o.v === 'wall') hintEl.textContent = K('Press F', 'Tap Spell') + ', and take something out of it. Try: “' + window.ELY_PHYS.TAKEN[tn][1] + '”.'; if (P.say) talk(P.say); if (o.v !== 'floor') watch(o.v); if (window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 2 }); }
      else if (o.k === 'msg') feed(o.v); else if (o.k === 'down') watch('down', Math.min(2, o.v - 1)); else if (o.k === 'boy') watch('boy' + o.v); else if (o.k === 'fail' && Date.now() - lastFail > 2500 && !next) { lastFail = Date.now(); var L = FAIL[o.v]; talk(L[Math.floor(Math.random() * L.length)]); } },
    did: function (w) { if (on && W && W.board) W.board.did(w); },
    /* a word from above, later on: does not stop the game */
    whisper: async function (lines) { if (on) return; ui(); box.classList.add('far'); on = true; for (var i = 0; i < lines.length; i++) await talk(lines[i]); on = false; if (box) { box.remove(); box = null; } }
  };
})();
