/* The story (v13, v23): the God of Games calls souls to his board and gives them one scenario: survive. Then each takes a first step, and he lets go.
   Words only. The board is world/board.js; what comes after is the path in elysium-shell.js. All text here is meant to be edited. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return;
  var h = X.h, phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, me = function () { return X.me(); }, K = function (a, b) { return phone ? b : a; };
  var on = false, W = null, box, win = null, lineEl, goalEl, countEl, feedEl, hintEl, next = null, lastFail = 0, replay = false;

  var PATHS = {
    fist: { name: 'The Fist', short: 'your body first', text: 'The Fist. Your body is the one piece nobody can take from you. You will learn to strike, to not be there, and to put a blow exactly where it hurts.', gift: 'your aim starts at 3' },
    word: { name: 'The Word', short: 'magic first', text: 'The Word. You will read before you fight, and then you will say what the world should do. It will argue. You will get better at arguing.', gift: 'you begin having read a little of everything' },
    road: { name: 'The Road', short: 'the wild first', text: 'The Road. No city, no teacher, not yet. Bread, wood, a firesteel and the dark between the trees. Some things out there would rather be friends.', gift: 'bread, wood and a firesteel' },
    hand: { name: 'The Hand', short: 'others first', text: 'The Hand. You will learn how bodies come apart, so that you can hold them together. Everyone wants you in their party. Nobody thanks you. I will.', gift: 'you begin knowing something of anatomy and of life' }
  };
  var FAIL = { edge: ['That is the edge. The game is on the board.', 'Down is later. Patience.'] };
  /* how hard. He asks everybody. Almost nobody asks him anything back. */
  var DIFF = [
    { id: 'easy', name: 'Easy', text: 'You will be frightened. You will probably be fine.' },
    { id: 'normal', name: 'Normal', text: 'About half of you.' },
    { id: 'hell', name: 'Hell', text: 'He has only put this one in to see who presses it. Not recommended for your first playthrough.' }
  ];
  var PHASE = {
    floor: { goal: 'The floor is going. Get off the squares that glow', hint: ['W A S D to run · hold Shift to sprint · Space to jump · drag to look', 'left thumb to run · drag to look'], say: 'Begin.' },
    sky: { goal: 'My other pieces are coming down. Get out of the red', hint: ['Q throws you aside', 'Roll throws you aside'], say: 'Look up. No. Look down. The floor always tells you first.' },
    hounds: { goal: 'They are hungry, and it is you or them', hint: ['R to punch · step out of the red before the bite', 'Punch · step out of the red before the bite'], say: 'I have let something in.' },
    wall: { goal: 'Your fists will not move this. Your soul might', hint: ['Press F and say what you do to it. “I throw a 1 kg stone at 20 metres a second.” Or something of your own.', 'Tap Weave and say what you do to it. “I throw a 1 kg stone at 20 metres a second.”'], say: 'The clock has stopped. Take as long as you like. There is no list of spells. You say what happens, and the world works out the rest.' },
    all: { goal: 'Everything at once. Live', hint: ['', ''], say: 'And now all of it.' },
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
    box = h('div', { class: 'sg' }, h('div', { class: 'sg-goal' }, goalEl, countEl, hintEl = h('p', { class: 'sg-hint' })), h('div', { class: 'sg-say', onclick: function () { if (next) next(); } }, h('small', null, 'The God of Games'), lineEl, h('i', null, K('Enter or click', 'tap'))), feedEl = h('div', { class: 'sg-feed', 'aria-live': 'polite' }), h('button', { class: 'linkish sg-skip', onclick: skip }, 'I have played before'));
    document.body.append(box);
  }
  function talk(text, hold) { // one line, spoken letter by letter; it waits for you, or moves on by itself
    return new Promise(function (res) {
      var i = 0, full = false, tm, end, sayBox = lineEl.parentNode; sayBox.classList.add('on'); lineEl.textContent = '';
      function done() { clearInterval(tm); clearTimeout(end); next = null; if (!hold) sayBox.classList.remove('on'); res(); }
      function fill() { full = true; clearInterval(tm); lineEl.textContent = text; end = setTimeout(done, hold ? 200 : 1400 + text.length * 34); }
      next = function () { if (!full) fill(); else done(); };
      tm = setInterval(function () { i++; lineEl.textContent = text.slice(0, i); if (i % 4 === 0 && window.ELY_SOUND) window.ELY_SOUND.play('speak', { n: text.charCodeAt(i) || 1 }); if (i >= text.length) fill(); }, 26);
    });
  }
  async function say(lines) { for (var i = 0; i < lines.length; i++) { if (!on) return; W.board && W.board.gesture(); await talk(lines[i]); } }
  function goal(t) { goalEl.textContent = t || ''; countEl.textContent = ''; box.querySelector('.sg-goal').classList.toggle('on', !!t); }
  function feed(t, hot) { if (!feedEl) return; var p = h('p', hot ? { class: 'hot' } : null, t); feedEl.append(p); while (feedEl.children.length > 4) feedEl.firstChild.remove(); setTimeout(function () { p.classList.add('off'); setTimeout(function () { p.remove(); }, 700); }, hot ? 9000 : 6500); }
  function watch(k, n) { var L = WATCH[k]; if (L) L.slice(n || 0, k === 'boy2' ? 9 : (n || 0) + 1).forEach(function (t, i) { setTimeout(function () { feed(t, k === 'boy2' && !i); }, i * 1600); }); }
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
      await say(['Ah. There you are. That makes all of you. Do not look down.', 'I am the God of Games. You are pieces. We will find out which.']); if (!on) return;
      if (!replay) { await X.world3d.ui.askMove(); if (!on) return; }
      var d = await sys({ tag: 'The God of Games asks', title: 'How hard would you like it?', opts: DIFF }); if (!on) return;
      await sys({ tag: 'Tutorial scenario #0', title: 'Everybody On The Board', rows: [['Difficulty', { easy: 'Easy', normal: 'Normal', hell: 'Hell' }[d]], ['Clear condition', 'Survive'], ['Time limit', '2:55'], ['Reward', 'Your first step' + ' and ' + (d === 'hell' ? 'one of his own spells, yours to use from today' : d === 'normal' ? 'a spell about half as strong as the one he keeps for Hell' : 'a small spell')], ['Failure', window.ELY_STORY && window.ELY_STORY.mortal(me()) ? 'Death. Your character and account are erased. Falling off counts' : 'You go home and think it was a dream']], btn: 'Accept' }); if (!on) return;
      watch('start'); goal('Survive'); if (!replay) await X.world3d.ui.call('saga', { begin: d }, true); if (!on) return; await W.board.play('survive', d); if (!on) return; hintEl.textContent = ''; box.classList.remove('run'); goal('');
      var R = W.board.result || { diff: d }, S = rank(R); cleared = R; W.player.hp = W.player.maxHp;
      await sys({ tag: 'Tutorial scenario #0', title: 'Cleared', rows: [['Rank', S], ['Still standing', R.alive + ' of ' + R.of], ['Times you fell', String(R.downs)], ['Hidden piece', R.saved ? 'You went back for someone' : 'Not found'], ['Reward', 'Your first step']], btn: 'Go on' }); if (!on) return;
      if (R.taken) await say([R.taken === 1 ? 'You took one of my pieces off the board yourself. I did not say you could. I did not say you could not.' : 'You took ' + R.taken + ' of my pieces off the board yourself. I have been trying to teach people that for years. I am not sure how I feel about it.']); if (!on) return;
var GF = !replay && !R.downs && window.ELY_BEASTS && window.ELY_BEASTS.GIFTS[R.diff];
      if (GF) { await say(R.diff === 'hell' ? ['You pressed the third one, and you are standing there. Nobody is ever standing there.', 'Hold still. This one is mine. You will not understand it for a long time. Use it anyway.'] : R.diff === 'normal' ? ['About half of you, I said. You are the right half.', 'Here. It is not my best one. You know what to do about that.'] : ['Everybody gets something. It is only polite.']); if (!on) return; await sys({ tag: R.diff === 'hell' ? 'Attached to your soul' : 'A blessing', title: GF.name, rows: [['What it does', GF.what]], note: 'It is with your skills now, and it grows as you do.', btn: 'I can feel it' }); if (!on) return; }
      await say([R.saved ? 'I had one rule in there and you spent your time on somebody else. I am going to enjoy you.' : R.downs ? 'You fell ' + (R.downs === 1 ? 'once' : R.downs + ' times') + ' and you are still here. That is most of it, really.' : 'Not a scratch worth mentioning. Hm.', 'The others are not dead. They will wake up at home and tell somebody about it at breakfast.', 'Now, why you are here. I built this world as a game. Someone older than me did not like how it was going, and locked one of the pieces in the sun.', 'When he throws himself at the walls in there, the whole world gets a mana storm. Get strong enough to stand in one. Then we will see about the sun.', 'Choose where to put your foot first. You will learn the rest anyway.']);
      await choose();
    } catch (e) { if (e) console.error(e); }
  }
  async function choose() {
    goal('Take your first step'); await W.board.play('choose'); goal('');
  }
  async function picked(id) {
    var P = PATHS[id]; setTimeout(async function () {
      goal(''); if (!replay) { try { localStorage.setItem('ely.path.' + me().id, id); } catch (e) {} await X.world3d.ui.call('saga', { path: id, clear: cleared ? { d: cleared.diff, saved: cleared.saved ? 1 : 0, downs: cleared.downs } : undefined }, true); }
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
  function skip() { // straight to the choice; asked twice, straight to the ground
    if (!on) return; if (next) { next(); if (next) next(); }
    if (win) { var w = win; win = null; w.remove(); W.pause(false); } hintEl.textContent = ''; feedEl.textContent = ''; box.classList.remove('run');
    var was = box.dataset.skip; box.dataset.skip = '1'; if (was) { on = false; W.board.drop({ x: -214, z: 98 }).then(function () { land('fist'); }); return; }
    box.querySelector('.sg-skip').textContent = 'just let me fall'; lineEl.parentNode.classList.remove('on'); on = false; setTimeout(function () { on = true; choose(); }, 60);
  }
  addEventListener('keydown', function (e) { if (!on || !next || win || e.repeat || e.code !== 'Enter') return; e.preventDefault(); e.stopImmediatePropagation(); next(); }, true);

  window.ELY_SAGA = {
    PATHS: PATHS, get on() { return on || !!(W && W.board && W.board.falling); },
    path: function () { var k = (me() || {}).kit || {}; if (k.path) return k.path; try { return localStorage.getItem('ely.path.' + me().id); } catch (e) { return null; } },
    should: function () { var m = me(), k = (m || {}).kit || {}; try { if (m && localStorage.getItem('ely.saw.' + m.id)) return false; } catch (e) {} return !!m && !window.ELY_SYS.isOwner(m) && !this.path() && !(k.tut > 0) && m.level === 1 && !(k.kills && Object.keys(k.kills).length); },
    begin: function (world, again) { W = world; replay = !!again; on = true; lastFail = 0; ui(); document.documentElement.classList.add('on-board'); W.makeBoard().begin(); setTimeout(run, 1500); },
    event: function (o) { if (!box) return; if (o.k === 'count') countEl.textContent = o.v; else if (o.k === 'look') { goalEl.textContent = o.v ? PATHS[o.v].name + ': ' + PATHS[o.v].short : 'Take your first step'; countEl.textContent = o.v ? K('E to choose', 'Use to choose') : ''; }
      else if (o.k === 'picked') picked(o.v); else if (o.k === 'time') { box.classList.add('run'); countEl.textContent = (o.v.held ? 'clock stopped' : mmss(o.v.left)) + ' · ' + o.v.alive + ' still standing'; box.classList.toggle('late', !o.v.held && o.v.left < 11); }
      else if (o.k === 'phase') { var P = PHASE[o.v]; goalEl.textContent = P.goal; box.querySelector('.sg-goal').classList.toggle('on', !!P.goal); hintEl.textContent = K(P.hint[0], P.hint[1]); if (P.say) talk(P.say); if (o.v !== 'floor') watch(o.v); if (window.ELY_SOUND) window.ELY_SOUND.play('chime', { n: 2 }); }
      else if (o.k === 'msg') feed(o.v); else if (o.k === 'down') watch('down', Math.min(2, o.v - 1)); else if (o.k === 'boy') watch('boy' + o.v); else if (o.k === 'fail' && Date.now() - lastFail > 2500 && !next) { lastFail = Date.now(); var L = FAIL[o.v]; talk(L[Math.floor(Math.random() * L.length)]); } },
    did: function (w) { if (on && W && W.board) W.board.did(w); },
    /* a word from above, later on: does not stop the game */
    whisper: async function (lines) { if (on) return; ui(); box.classList.add('far'); on = true; for (var i = 0; i < lines.length; i++) await talk(lines[i]); on = false; if (box) { box.remove(); box = null; } }
  };
})();
