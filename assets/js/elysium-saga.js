/* The story (v13): the God of Games calls souls to his board, teaches them by playing, lets each take a first step, and lets go.
   Words only. The board is world/board.js; what comes after is the path in elysium-shell.js. All text here is meant to be edited. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return;
  var h = X.h, phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, me = function () { return X.me(); }, K = function (a, b) { return phone ? b : a; };
  var on = false, W = null, box, lineEl, goalEl, countEl, next = null, lastFail = 0, replay = false;

  var PATHS = {
    fist: { name: 'The Fist', short: 'your body first', text: 'The Fist. Your body is the one piece nobody can take from you. You will learn to strike, to not be there, and to put a blow exactly where it hurts.', gift: 'your aim starts at 3' },
    word: { name: 'The Word', short: 'magic first', text: 'The Word. You will read before you fight, and then you will say what the world should do. It will argue. You will get better at arguing.', gift: 'you begin having read a little of everything' },
    road: { name: 'The Road', short: 'the wild first', text: 'The Road. No city, no teacher, not yet. Bread, wood, a firesteel and the dark between the trees. Some things out there would rather be friends.', gift: 'bread, wood and a firesteel' },
    hand: { name: 'The Hand', short: 'others first', text: 'The Hand. You will learn how bodies come apart, so that you can hold them together. Everyone wants you in their party. Nobody thanks you. I will.', gift: 'you begin knowing something of anatomy and of life' }
  };
  var FAIL = {
    edge: ['That is the edge. The game is on the board.', 'Down is later. Patience.', 'You will get your turn to fall, I promise.'],
    race: ['Too slow. Again. I have all of time; you have seventeen seconds.', 'So close. Set them up again.'],
    statues: ['It saw you. Back you go.', 'I saw that. So did the bishop.', 'Nobody walks loudly up to a bishop.'],
    dodge: ['That one had your name on it.', 'Out of the circle. OUT of the circle.', 'She weighs more than she looks.']
  };

  function ui() {
    if (box) return; lineEl = h('p', { class: 'sg-line' }); goalEl = h('b', null, ''); countEl = h('span', null, '');
    box = h('div', { class: 'sg' }, h('div', { class: 'sg-goal' }, goalEl, countEl), h('div', { class: 'sg-say', onclick: function () { if (next) next(); } }, h('small', null, 'The God of Games'), lineEl, h('i', null, K('Enter or click', 'tap'))), h('button', { class: 'linkish sg-skip', onclick: skip }, 'I have played before'));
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
  async function play(id, text) { if (!on) throw 0; goal(text); await W.board.play(id); if (!on) throw 0; goal(''); }

  async function run() {
    try {
      await say(['Ah. There you are. That makes one more.', 'Do not look down. Well. You can look down. It is lovely.', 'I am the God of Games, and you have all been summoned. You, and them, and whoever comes after.']);
      await say(['First, do your legs still work?']);
      await play('walk', K('Walk to the light: W A S D. Drag the mouse to look around.', 'Walk to the light with your left thumb. Drag to look around.'));
      await say(['They do. Then let us see them hurry.']);
      await play('race', K('Hold Shift and run through every light before the time is out', 'Push the stick all the way and run through every light in time'));
      await say(['Good. Now the opposite. The best game ever made has no pieces at all: you creep, it turns, you freeze.', K('Press Z to go quietly. It cannot see behind it, but it can hear.', 'Push the stick only a little, to go quietly. It cannot see behind it, but it can hear.')]);
      await play('statues', K('Creep up and touch the bishop. Z to sneak. When its eye is on you, do not move.', 'Creep up and touch the bishop. When its eye is on you, do not move.'));
      await say(['Everything alive down there works that way. Eyes, ears, some of them a nose. Remember it when you are the one being hunted.', 'Which brings me to being hit. The ground will always tell you first.']);
      await play('dodge', K('Get out of the red circle before it fills. Run, or Q to throw yourself aside.', 'Get out of the red circle before it fills. Run, or tap Roll.'));
      await say(['And now, finally, you may hit something.']);
      await play('strike', K('Knock over the pawn: walk up to it and press 1, three times', 'Knock over the pawn: walk up to it and tap Punch, three times'));
      await say(['Now the part I am proudest of. There are no spells down there. No list, no book of them. You say what your soul does to the world, and the world works out the rest.', 'Try: “I throw a 1 kg stone at 20 metres a second.” Or do not. Say something of your own.']);
      await play('weave', K('Press F, describe what your soul does, and cast it at the pawn', 'Tap Weave, describe what your soul does, and cast it at the pawn'));
      await say(['See? You asked, and it happened. When a cast is nearly full, press again: let it go at the right moment and it lands far harder.', 'So. Why are you here.', 'I built this world as a game. Someone older than me did not like how it was going, and locked one of the pieces in the sun.', 'He is still in there. When he throws himself at the walls, the whole world gets a mana storm. You will know it when you see it.', 'I cannot touch the board. Those are the rules, and I wrote them, which is very annoying. But I can invite players.', 'Get strong enough to stand in a storm. Then we will see about the sun.', 'You cannot do it all at once. Nobody can. Choose where to put your foot first. You will learn the rest anyway.']);
      await choose();
    } catch (e) { if (e) console.error(e); }
  }
  async function choose() {
    goal('Take your first step'); await W.board.play('choose'); goal('');
  }
  async function picked(id) {
    var P = PATHS[id]; setTimeout(async function () {
      goal(''); if (!replay) { try { localStorage.setItem('ely.path.' + me().id, id); } catch (e) {} await X.world3d.ui.call('saga', { path: id }, true); }
      await say([P.text]); if (!replay) X.world3d.ui.banner(P.name, P.gift, 'win');
      await say(['One last lesson, and it is the most important rule of any game.', 'You have to start.']);
      box.classList.add('fall'); W.board.gesture(); await W.board.drop({ x: -214, z: 98 }); land(id);
    }, 300);
  }
  function land(id) {
    if (!replay) try { localStorage.setItem('ely.saw.' + me().id, '1'); } catch (e) {}
    on = false; document.documentElement.classList.remove('on-board'); box.remove(); box = null; W.player.wounds.legs = 0; W.setView(W.player.yaw + Math.PI, 0.3);
    if (window.ELY_STORYUI && !replay) { X.world3d.ui.banner('Lastlight', 'someone has left a lamp on', ''); W.setView(Math.PI, 0.25); W.player.yaw = 0; setTimeout(function () { window.ELY_STORYUI.begin(W); }, 2600); } else { X.world3d.ui.banner('Your move', '', ''); X.world3d.tutorial.show(); }
  }
  function skip() { // straight to the choice; asked twice, straight to the ground
    if (!on) return; if (next) { next(); if (next) next(); }
    var was = box.dataset.skip; box.dataset.skip = '1'; if (was) { on = false; W.board.drop({ x: -214, z: 98 }).then(function () { land('fist'); }); return; }
    box.querySelector('.sg-skip').textContent = 'just let me fall'; lineEl.parentNode.classList.remove('on'); on = false; setTimeout(function () { on = true; choose(); }, 60);
  }
  addEventListener('keydown', function (e) { if (!on || !next || e.code !== 'Enter') return; e.preventDefault(); e.stopImmediatePropagation(); next(); }, true);

  window.ELY_SAGA = {
    PATHS: PATHS, get on() { return on || !!(W && W.board && W.board.falling); },
    path: function () { var k = (me() || {}).kit || {}; if (k.path) return k.path; try { return localStorage.getItem('ely.path.' + me().id); } catch (e) { return null; } },
    should: function () { var m = me(), k = (m || {}).kit || {}; try { if (m && localStorage.getItem('ely.saw.' + m.id)) return false; } catch (e) {} return !!m && !window.ELY_SYS.isOwner(m) && !this.path() && !(k.tut > 0) && m.level === 1 && !(k.kills && Object.keys(k.kills).length); },
    begin: function (world, again) { W = world; replay = !!again; on = true; lastFail = 0; ui(); document.documentElement.classList.add('on-board'); W.makeBoard().begin(); setTimeout(run, 1500); },
    event: function (o) { if (!box) return; if (o.k === 'count') countEl.textContent = o.v; else if (o.k === 'look') { goalEl.textContent = o.v ? PATHS[o.v].name + ': ' + PATHS[o.v].short : 'Take your first step'; countEl.textContent = o.v ? K('E to choose', 'Use to choose') : ''; }
      else if (o.k === 'picked') picked(o.v); else if (o.k === 'fail' && Date.now() - lastFail > 2500 && !next) { lastFail = Date.now(); var L = FAIL[o.v]; talk(L[Math.floor(Math.random() * L.length)]); } },
    did: function (w) { if (on && W && W.board) W.board.did(w); },
    /* a word from above, later on: does not stop the game */
    whisper: async function (lines) { if (on) return; ui(); box.classList.add('far'); on = true; for (var i = 0; i < lines.length; i++) await talk(lines[i]); on = false; if (box) { box.remove(); box = null; } }
  };
})();
