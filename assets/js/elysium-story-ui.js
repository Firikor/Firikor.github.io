/* The tutorial scenario (v22), told: windows from the Board, the people of Lastlight, and what is said when. Rules: elysium-story.js. Place: world/hamlet.js.
   All text here is meant to be edited. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return; var ST = window.ELY_STORY, h = X.h;
  var phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, K = function (a, b) { return phone ? b : a; }, me = function () { return X.me(); }, kit = function () { return (me() && me().kit) || {}; };
  var ui = function () { return X.world3d.ui; }, W = null, P = null, box = null, subs = null, t0 = 0, falls = 0, cur = null, seen = {}, busy = false, asked = {}, tm = null;
  var N = { wake: 1, arms: 2, road: 3, ent: 4, leaf: 4, storm: 5, wren: 6, road2: 7, king: 7 };
  /* the windows. par: seconds for an S */
  var SC = {
    wake: { name: 'A Lamp Left On', learn: 'Find your feet', diff: 'F', clear: 'Find out who left the light on', time: 'None', reward: 'A place to sit', fail: 'None', par: 60, task: 'Walk to the lit house and speak to the woman there', to: function () { return P.maren; }, label: 'The lit house' },
    arms: { name: 'Something to Hold', learn: 'Learn to use a weapon', diff: 'F', clear: 'Take a weapon and strike with it', time: 'None', reward: 'Dodge · Block', fail: 'None', par: 90, task: function () { return armed() ? 'Strike with it ' + K('(R)', '(the first slot)') + '. It moves differently when you step forward or back' : seen.dunstan ? 'Take a weapon ' + K('(Y)', '(Arms)') : 'Speak to Dunstan at the woodpile'; }, to: function () { return armed() ? null : P.dunstan; }, label: 'Dunstan' },
    road: { name: 'It Has Been Following You', learn: 'Learn to win a real fight', diff: 'E', clear: 'Defeat the Raptorling', time: 'None', reward: '8 coins', fail: 'Death', par: 45, task: function () { return 'Follow the lamps north. When the ground turns red, do not be there. ' + K('Q dodges, X guards.', 'Roll dodges, Guard blocks.'); }, to: function () { return { x: -240, z: 40 }; }, label: 'The path' },
    ent: { name: 'The One Leaf', learn: 'Your first boss', diff: 'D', clear: 'Take a leaf from Old Hollowbark', time: 'Before sunset', reward: 'Sacred leaf', fail: 'The child dies', par: 150, task: function () { return seen.entdown ? 'Pick up the leaf' : 'Follow the lamps: north on the path, right at the first fork, left at the next. The old ent is asleep in the glade at the end. Wake him ' + K('(E)', '(Use)'); }, to: function () { return P.leafAt || { x: P.SLEEP.x + 3, z: P.SLEEP.z + 5 }; }, label: 'The sleeping ent' },
    leaf: { of: 'The One Leaf', learn: 'Take it back', task: 'Take the leaf back to Maren', to: function () { return P.maren; }, label: 'Maren' },
    storm: { name: '????', learn: 'Find Wren', diff: '??', clear: 'Find Wren', time: '— — : — —', reward: '????', fail: '????', par: 60, bad: 1, task: 'Follow the red ribbon. Keep moving: where the ground lights up, the sky comes down.', to: function () { return P.target(); }, label: 'Wren?' },
    wren: { name: 'WREN', learn: 'Stand your ground', diff: '—', clear: '', time: '', reward: '', fail: '', bad: 1, task: 'She does not know you', to: function () { return P.FIELD; }, label: 'Wren' },
    road2: { name: 'The Road Up', learn: 'Go to the City', diff: 'F', clear: 'Reach the City of Monks', time: 'None', reward: 'An audience', fail: 'None', task: function () { return seen.pellroad ? 'Up the great stair, straight on through the City' : 'There is a cart on the road north. It is going your way.'; }, to: function () { return seen.pellroad ? { x: -358, z: 0 } : { x: P.CART.x + 2.2, z: P.CART.z + 0.8 }; }, label: 'The cart' },
    king: { of: 'The Road Up', learn: 'Go to the City', task: 'Climb the stair behind the well plaza and speak to Azarius', to: function () { return null; }, label: 'Azarius' }
  };
  var moves = {};
  function armed() { return !!window.ELY_ITEMS.equipped(me(), 'main'); }
  function val(x) { return typeof x === 'function' ? x() : x; }
  function snd(k) { if (window.ELY_SOUND) window.ELY_SOUND.play(k, {}); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ───── a window from the Board ───── */
  function sys(o) { // {tag, title, rows, note, btn, bad}
    return new Promise(function (res) {
      if (box) { if (box.shut) box.shut(); else box.remove(); } var done = false, mine, alt; snd('system');
      var born = performance.now(), ok = function () { if (done || o.btn !== false && performance.now() - born < 350) return; done = true; removeEventListener('keydown', key, true); mine.classList.remove('in'); setTimeout(function () { mine.remove(); }, 260); if (box === mine) box = null; if (o.btn !== false) W && W.pause(false); res(alt); }; /* each window closes itself and no other */
      var key = function (e) { if (!e.repeat && (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space')) { e.preventDefault(); e.stopImmediatePropagation(); ok(); } };
      box = h('section', { class: 'sysw' + (o.bad ? ' bad' : ''), role: 'dialog', 'aria-label': o.title }, o.tag ? h('small', null, o.tag) : null, h('h2', null, o.title), o.rows ? h('dl', null, o.rows.filter(function (r) { return r && r[1]; }).map(function (r) { return h('div', null, h('dt', null, r[0]), h('dd', null, r[1])); })) : null, o.note ? h('p', null, o.note) : null, o.btn === false ? null : h('button', { class: 'btn', onclick: ok }, o.btn || 'Accept'), o.alt ? h('button', { class: 'linkish', onclick: function () { alt = 'alt'; ok(); } }, o.alt) : null);
      mine = box; mine.shut = function () { born = -1e9; ok(); }; document.body.append(box); void box.offsetWidth; box.classList.add('in'); if (o.btn === false) setTimeout(ok, o.ms || 3200); else { W && W.pause(true); addEventListener('keydown', key, true); }
    });
  }
  function scenario(id) { var s = SC[id]; if (!s.bad) { ui().banner(s.learn, s.name, ''); return Promise.resolve(); } return sys({ tag: 'Tutorial #', title: s.name, bad: s.bad, btn: false, ms: 3200, rows: [['Difficulty', s.diff], ['Clear condition', s.clear], ['Time limit', s.time], ['Reward', s.reward], ['Failure', s.fail === 'Death' && window.ELY_STORY.mortal(me()) ? 'Death. Your character and account are erased' : s.fail]] }); }
  function rank(id) { var s = SC[id], t = (performance.now() - t0) / 1000, p = s.par || 60, k = t < p * (1 - 0) ? 3 : t < p * 2 ? 2 : t < p * 4 ? 1 : 0; k = Math.max(0, k - falls); return { r: 'CBAS'[k], t: t }; }
  function mmss(t) { return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); }
  function got(g) { g = g || {}; return [g.tech && g.tech.length ? g.tech.join(', ') : null, g.item ? g.item : null, g.xp ? '+' + g.xp + ' xp' : null, g.coin ? '+' + g.coin + ' coins' : null, g.bread ? '+' + g.bread + ' bread' : null, g.title ? 'Title: ' + g.title : null].filter(Boolean).join(' · '); }

  /* ───── people talking: one line at a time, the world waits ───── */
  function convo(name, lines, last) {
    return new Promise(function (res) { var i = 0; function next() { if (i >= lines.length || i < 0) { removeEventListener('keydown', key, true); ui().closeDialog(); return res(); } var l = lines[i++], who = name; if (Array.isArray(l)) { who = l[0]; l = l[1]; } ui().showDialog(who, [l], [[i >= lines.length ? last || 'Go on' : 'Go on', next]]); }
      var key = function (e) { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); i = -1; return next(); } /* leave: you have heard enough, and the story goes on */ if ((e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); next(); } }; addEventListener('keydown', key, true); next(); });
  }
  async function say(who, text, ms) { if (!subs) { subs = h('div', { class: 'subs', 'aria-live': 'polite' }); document.body.append(subs); } subs.innerHTML = ''; subs.append(who ? h('small', null, who) : '', h('p', null, text)); subs.classList.add('on'); if (window.ELY_VOICE) window.ELY_VOICE.say(who || 'narrator', text); await wait(ms || 1500 + text.length * 48); for (var vi = 0; vi < 24 && window.ELY_VOICE && window.ELY_VOICE.busy; vi++) await wait(250); subs.classList.remove('on'); await wait(220); }
  async function says(L) { for (var i = 0; i < L.length; i++) await say(L[i][0], L[i][1], L[i][2]); }

  /* ───── the card that stays on screen ───── */
  function card() {
    var H = ui().H; if (!H.tut || !cur) return; var s = SC[cur], sig = 'story' + [cur, s.name || s.of, val(s.task), livesOf()].join('|'); H.tut.hidden = false; if (H.tut.dataset.sig === sig) { aim(s); return; } H.tut.dataset.sig = sig; H.tut.innerHTML = ''; H.tut.classList.toggle('bad', !!s.bad); H.tut.classList.add('sysc');
    H.tut.append(h('small', null, 'Tutorial · ' + N[cur] + ' of 7 · ' + (s.learn || s.name || s.of) + livesOf()), h('b', null, s.name || s.of), h('p', null, val(s.task)), h('button', { class: 'linkish', onclick: skipStep }, 'skip this step'), ' · ', h('button', { class: 'linkish', onclick: skip }, 'skip the tutorial')); aim(s);
  }
  function livesOf() { if (!ST.mortal(me())) return ''; var n = ST.lives(me()); return n === 1 ? ' · last life' : ' · ' + n + ' lives'; }
  /* past this one step, with nothing for it: you are put down where the next one starts */
  async function skipStep() {
    if (busy || !cur) return; if (W.encounter) return ui().toast('You are in a fight. Get well away from it first, then skip.'); busy = true; if (box && box.shut) box.shut(); ui().closeDialog(); var r = await ui().call('story', { go: 'next' }, true); busy = false; if (!r) return;
    if (r.done || !r.at) { end(); W.place(-392, 0, -Math.PI / 2); X.world3d.tutorial.show(); return; } var q = SP[r.at]; W.place(q[0], q[1], q[2]); if (r.at === 'storm' || r.at === 'wren') P.storm(1); else P.storm(0); if (r.at === 'wren') r.at = 'wren'; enter(r.at, true);
  }
  function aim(s) {
    var to = s.to(), o = to ? { x: to.pos ? to.pos.x : to.x, z: to.pos ? to.pos.z : to.z, label: s.label } : cur === 'king' ? { place: 'pagoda', label: 'Azarius' } : null; W.setObjective(o);
  }
  async function skip() { if (!confirmSkip()) return; ui().closeDialog(); await ui().call('story', { go: 'skip' }, true); end(); W.place(-392, 0, -Math.PI / 2); X.world3d.tutorial.show(); }
  var armedSkip = 0; function confirmSkip() { if (Date.now() - armedSkip < 5000) return true; armedSkip = Date.now(); ui().toast('Press again to skip the whole tutorial and go to the City.'); return false; }
  function end() { cur = null; if (box && box.shut) box.shut(); clearInterval(tm); var H = ui().H; if (H.tut) { H.tut.classList.remove('sysc', 'bad'); H.tut.hidden = true; H.tut.dataset.sig = ''; } if (P) P.set(null); W.setObjective(null); }

  async function finish(id, note, quiet) { // the chapter is over: say so, and turn the page
    if (busy) return; busy = true; var r = rank(id), res = await ui().call('story', { done: id, rank: SC[id].par ? r.r : undefined }); busy = false; if (!res) return false;
    if (!quiet) { var g = got(res.got); ui().toast((SC[id].name || SC[id].of) + ': done' + (g ? '. ' + g : '') + (note ? '. ' + note : '')); snd('chime'); }
    return res;
  }
  async function enter(id, resumed) {
    for (var w in W.player.wounds) W.player.wounds[w] = 0; W.player.hp = Math.max(W.player.hp, W.player.maxHp * 0.8);
    cur = id; t0 = performance.now(); falls = 0; if (id !== 'ent') seen.entdown = 0; P.set(id); card();
    if (id === 'wake' || id === 'arms' || id === 'road' || id === 'ent' || id === 'storm') { await scenario(id); t0 = performance.now(); card(); }
    if (id === 'storm') says([['Maren', 'Wren? Wren! The door is open. The door is OPEN.'], ['Osk', 'Her ribbon. There, on the stick. She has gone toward it.']]);
    if (id === 'wren' && resumed) met();
    if (id === 'road2') { await scenario(id); card(); }
  }

  /* ───── who says what ───── */
  var LAST = { maren: ['Go gently. She hears everything.'], dunstan: ['Mind your feet. Trees do.'], osk: ['Sit, if you like. The fire does not mind.'] };
  async function talk(who) {
    if (busy) return; var s = cur;
    if (who === 'maren') {
      if (s === 'wake') { await convo('Maren', ['You came out of the sky. No, sit. I saw it. That is Wren. She is seven, and her soul is running out of her, a little with every breath.', ['Wren', 'Did you fall? Did it hurt? Dunstan said people bounce.'], ['Maren', 'There is an ent past the shrine, so old it has gone holy. One leaf off it would fill her up again. I cannot leave her.'], 'Speak to Dunstan first, by the woodpile. He will show you how to use a weapon. Do not go out there with your hands empty.'], 'I will go'); if (await finish('wake')) enter('arms'); }
      else if (s === 'leaf') { await convo('Maren', ['You have it. You... give it here. Quick. Quick.', 'It goes on the tongue. That is all. It just goes on the tongue.'], 'Watch'); P.heal(); await says([['', 'The leaf goes out like a lamp. Wren takes a breath, and keeps it.', 3400], ['Wren', 'It is warm. It is warm all the way down.', 2600], ['Wren', 'Can I go outside? I am not tired. I am not even a little bit tired.', 3000]]);
        var r = await finish('leaf', 'Wren’s soul: full.'); if (r) { await convo('Maren', ['She has not run anywhere since the spring. Look at her go.', ['Wren', 'You can have my second best ribbon. Not this one. This one is my best one.'], ['Osk', 'That sky is a funny colour.'], ['Maren', 'It is only the sunset. Eat something. Stay tonight. Please, stay.']], 'Stay the night'); await night(); } }
      else if (s === 'arms' || s === 'road' || s === 'ent') await convo('Maren', [s === 'ent' ? 'We have lit the lamps on the path for you. North, then right at the fork, and on until they stop. You will hear it before you see it. It snores.' : LAST.maren[0]], 'Go');
      else if (s === 'road2' || s === 'king') await convo('Maren', ['Go. Please. Before I ask you to stay again.']); else await convo('Maren', (kit().story || {}).home ? ['She has eaten everything in the house. Twice.', 'I still put the lamp in the window. For other people’s, now.'] : ['Every evening I put the lamp in the window. It costs nothing.', 'If you hear anything. Anything at all.'], 'I will tell you');
    } else if (who === 'dunstan') {
      if (s === 'arms' && !seen.dunstan) { seen.dunstan = 1; await convo('Dunstan', ['Maren sent you. Right. Take what you like the weight of. If you do not know, take the spear and the shield.', 'Then hit something with it. Step in as you swing, or step back. You will feel the difference.'], 'Show me'); card(); ui().openArms(); }
      else if (s === 'ent') await convo('Dunstan', ['It is slow, and it tells you. The ground goes amber while it is thinking and red once it has decided. When it is red, be somewhere else.', 'After a big one it needs a moment to pull itself out of the earth. That is your moment.', seen.kneel || (kit().found || []).indexOf('shrine-edge') >= 0 ? 'You knelt at its shrine? Hm. It might remember that.' : 'My mother always knelt at the shrine before she went past it. I never asked why.'], 'Right');
      else await convo('Dunstan', LAST.dunstan);
    } else if (who === 'wren') { W = X.world3d.W; P = W.story; await convo('Wren', [['I can run to the shrine and back before Maren finishes saying my name.', 'Did it hurt? When you were heavy?', 'I gave the ribbon to the goat. He looked like he needed one.'][Math.floor(Math.random() * 3)]], 'Go on, then'); }
    else if (who === 'osk') await convo('Old Osk', s === 'road2' || s === 'king' ? ['I have seen three storms. The first one had my brother in it.', 'They do not die of it. People tell you they do, because it is kinder.'] : ['I had an aunt who could smell a mana storm coming. She said it smells like a coin.', 'Can you smell that?'], 'Leave him');
    else if (who === 'pell') { if (seen.pellroad) return convo('Pell', ['On you hop.']); await convo('Pell', ['You are the one Maren is waving at. City? I am going to the City. It is market day somewhere.', 'I heard. Half the road has heard. I have a girl nearly that age.', 'If anyone knows, it is the dragon. He kept a whole street of us under one wing the night my Fen was born. He knows what a storm does to people. Ask him what undoes it.', 'Hop up. The goat does the work, I do the talking. You do not have to say anything at all.'], 'Climb up'); ride(); }
  }
  async function night() {
    var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You sleep in a bed. Somebody has put a blanket on you.'; c.classList.remove('up'); await wait(3600); W.place(-210, 131, 0); P.set('storm'); P.storm(1); await wait(900); c.classList.add('up'); await wait(1300);
    await says([['', 'The window is the wrong colour.', 2400]]); enter('storm');
  }
  async function ride() {
    seen.pellroad = 1; var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'Pell talks the whole way. By the foot of the stair you know the names of all eleven.'; c.classList.remove('up'); await wait(4200); W.place(-384, 1.5, -Math.PI / 2); P.set('king'); await wait(700); c.classList.add('up'); await arrive();
  }
  async function arrive() { if (cur !== 'road2') return; seen.pellroad = 1; ui().banner('The City of Monks', 'one straight avenue, and a dragon at the end of it', ''); var r = await finish('road2', null, true); if (r) enter('king'); }

  /* ───── the end of it ───── */
  async function heart() {
    if (busy || W.encounter) return; var need = ST.STAND, lv = (me() || {}).level || 1, own = window.ELY_SYS.isOwner(me()); busy = true;
    if (lv < need && !own) { await convo('Wren', [['', 'She is sitting with her back to the tree. She is much too big for her coat.'], ['', 'She looks at the ribbon in your hand for a long time. The air around her weighs as much as a house. You get one step closer than you meant to, and your nose bleeds.'], ['Wren', 'Heavy.'], ['', 'Not yet. Azarius was right: level ' + need + ', or you will only be one more thing she has broken.']], 'Leave the ribbon where she can see it'); busy = false; return; }
    await convo('Wren', [['', 'She does not get up. She has worn a place in the roots.'], ['Wren', 'You came. You got big too.'], ['Wren', 'It is so much. I put it down and it gets back up.'], ['', 'Somebody has to stand next to her and take some of it. Stay close. When it comes off her along the ground, do not be on the ground.']], 'Sit down next to her');
    busy = false; var r = await ui().call('story', { go: 'stand' }); if (!r) return; W.player.hp = W.player.maxHp; var bar = h('div', { class: 'heartbar' }, h('small', null, 'Stay with her'), h('i', null, h('b'))); document.body.append(bar); heart.bar = bar; says([['Wren', 'Are you staying?', 2200]]);
    P.stand(async function (ok) {
      bar.remove(); heart.bar = null; if (!ok) { say('Wren', 'It is all right. You can go. Everybody goes.', 3600); return; }
      var g = await ui().call('story', { go: 'home' }); if (!g) return; busy = true; await says([['', 'It goes up through the tree, all of it, and out of the top. Every leaf turns over once.', 3800], ['Wren', 'Oh. Everything is so tall.', 2600], ['Wren', 'You were very heavy. I could feel you being heavy. So I knew which way was down.', 4200]]);
      var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You carry her most of the way. She talks for all of it.'; c.classList.remove('up'); await wait(4200); W.place(-214, 118, 0); P.homeNow(); await wait(900); c.classList.add('up'); await wait(900);
      await convo('Maren', [['', 'The lamp is in the window. It is the middle of the day.'], 'I...', ['Wren', 'I was at a tree.'], 'Yes. Yes, you were. Come here. Come here. Come here.', ['', 'Nobody says anything to you for quite a while. Then Old Osk moves up, to make room by the fire.']], 'Sit down'); busy = false;
      if (window.ELY_SOUND) window.ELY_SOUND.play('system'); await sys({ tag: 'Tutorial scenario #', title: 'Cleared', rows: [['Wren', 'home'], ['Reward', '+' + (g.xp || 0) + ' xp'], ['Failure', 'withdrawn']], note: 'The God of Games: I have taken the bad mark off your record. I did not know that could be done either.', btn: 'Close' }); X.world3d.tutorial.show(); ui().call('titles', {}, true);
    });
  }
  function heartTime(o) { var b = heart.bar; if (!b) return; b.classList.toggle('far', !o.near); b.querySelector('b').style.width = Math.max(0, 100 - o.left / 48 * 100) + '%'; b.querySelector('small').textContent = o.near ? 'Stay with her' : 'Go back to her'; }

  /* ───── things that happen ───── */
  async function fight(who, before) { if (busy) return; busy = true; if (before) await before(); busy = false; falls = falls || 0; var ok = await P.fight(who, ST.foe(me(), kit(), who, function () {})); if (!ok) setTimeout(function () { if (cur && who === 'stray') seen.stray = 0; }, 1500); }
  async function event(o) { if (!W || !P) { W = X.world3d.W; P = W && W.story; if (!P) return; }
    if (o.k === 'heart') return heart(); if (o.k === 'heart-time') return heartTime(o); if (o.k === 'heart-down') return say('Wren', ['Do not go to sleep.', 'Please get up. Please.'][o.n - 1] || 'Up.', 2200);
    if (o.k === 'wake-ent') { if (W.encounter || busy) return; fight('ent', function () { return convo('Old Hollowbark', (kit().found || []).indexOf('shrine-edge') >= 0 ? ['...You knelt. Nobody kneels.', 'I know what you came for. I will not give it. Not tonight, not with the sky like this. But I will not try very hard to stop you.'] : ['...Small. Loud. Another one.', 'You want a leaf. They always want a leaf. Not tonight. Put your nose up, little thing. Can you not smell the sky?', 'No. You cannot. Then come and take it.'], 'Raise your weapon'); }); }
    else if (o.k === 'leaf') { seen.entdown = 0; var r = await finish('ent', seen.knelt ? 'Hidden piece: you knelt first.' : null); if (r) { enter('leaf'); says([['Old Hollowbark', 'It will fill her. That is what it does. ...Hide her from the sky.', 4200]]); } }
    else if (o.k === 'trail') { card(); if (o.n === 2) say('Wren', 'Can you hear it? It knows my name.', 2600); if (o.n === 4) say('', 'She is singing.', 1800); }
    else if (o.k === 'found') { if (cur !== 'storm' || busy) return; var r2 = await finish('storm', null, true); if (r2) { cur = 'wren'; P.set('wren'); met(); } }
  }
  async function met() {
    cur = 'wren'; card(); W.setObjective(null); await says([['Wren', 'You came! Look. Look how much of it there is.', 2600], ['Wren', 'It says I have room now. It says I have so much room.', 2900]]);
    P.change(async function () { say('', 'The leaf made her whole. The storm fills whatever is whole.', 4200); await wait(500); sys({ tag: 'Tutorial scenario #', title: 'WREN', bad: 1, rows: [['Clear condition', '— —'], ['Reward', '— —'], ['Failure', 'already']], btn: false, ms: 3400 }); seen.wrenOn = 1; seen.quiet = Date.now(); fight('wren'); });
  }
  async function fought(r) { // the realm has judged a fight of the story's
    var who = { road: 'stray', ent: 'ent', wren: 'wren' }[cur], win = r.result === 'win';
    if (who === 'wren') { seen.wrenOn = 0; P.storm(0); var p = seen.wpos || P.FIELD; P.flee(p); await says([['Wren', 'I... I had a ribbon.', 2600]]); await wait(900); await says([['', 'She runs east, toward the great tree, faster than anything that size should run.', 3600]]);
      busy = false; var res = await finish('wren', null, true); if (!res) return; await sys({ tag: 'Tutorial scenario #', title: 'Failed', bad: 1, rows: [['Wren', 'alive'], ['Reward', got(res.got) || null]], note: 'The tutorial cannot continue. You have been released.', btn: 'Close' });
      await says([['The God of Games', 'I did not write that.', 2200], ['The God of Games', 'I want you to know that. The leaf, yes. The ent, yes. Somebody else moved that piece.', 4200]]);
      var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You are out until dawn, calling her name. So is everyone.'; c.classList.remove('up'); await wait(4000); W.place(-214, 120, Math.PI); P.set('road2'); await wait(900); c.classList.add('up'); await wait(900);
      await convo('Maren', ['I gave it to her. I put it on her tongue.', 'No. Do not. You did what I asked you to do.', 'She stopped, though. Did she not? When you had her. She stopped and she knew something. Things that are only monsters do not stop.', 'There is one person who keeps souls through a storm. Azarius, up in the City. Ask him if it goes the other way. Ask him if one can come back.', 'Take this. So she knows it is you.'], 'Take the ribbon'); enter('road2'); return; }
    if (!win) return; if (who === 'stray') { await wait(900); if (await finish('road')) { await lesson(); enter('ent'); } } else if (who === 'ent') { seen.entdown = 1; await says([['Old Hollowbark', 'Stubborn. Good. She will need stubborn.', 2800]]); P.dropLeaf(); W.setObjective(null); card(); }
  }
  /* what a level is for (v28): said once, at the moment you have your first one */
  async function lesson() {
    var SYS = window.ELY_SYS, m = me(), sp = SYS.sp(m).free; if (sp < 1) return; busy = true;
    var go = await sys({ tag: 'Tutorial · Learn to level up', title: 'You are level ' + m.level, rows: [['Winning', 'Fights give you XP. Enough XP is a level'], ['Soul points', 'Every level gives you 2 soul points (SP). You have ' + sp], ['What they do', '1 SP is 5 points for your body: more health, more speed, harder blows, stronger spells'], ['Other ways', 'Using a skill levels it up. Reading makes magic stronger. Better gear hits harder. It is all in Status, under Get stronger']], btn: 'Spend them now', alt: 'Later' });
    if (go !== 'alt') { X.world3d.openStatus('self'); await new Promise(function (r) { var t = setInterval(function () { var p = document.getElementById('panel'); if (!p || p.hidden) { clearInterval(t); r(); } }, 300); }); }
    busy = false;
  }
  async function azarius() {
    var i = (kit().story || {}).rank || {}; await convo('Azarius', ['You smell of a storm. Sit. Not there. That is my tail.', 'Lastlight. A girl, full to the brim, and the sky open above her. Yes. I felt that one go.', 'A storm does not make anything. It takes the soul it finds and it turns it up, and up. What you fought is Wren. All of her. Too much of her.', 'Can it be undone? I have never seen it. I have also never seen anyone stand in front of one of them and make it stop, and you did that on your first day.', 'Somebody would have to stand in a storm next to her and take the weight of it. You could not. Not now. You would go up like paper.', 'She has gone to the Heart, where the great tree is. They all do. She will keep. They keep for a very long time.', 'So. Get strong enough. Start with the monks: Ilo is by the arrival stone, pretending he was not waiting for you.'], 'I will');
    var r = await finish('king', 'New goal: be able to stand in a storm. Wren is waiting at the Heart.'); if (r) { end(); X.world3d.tutorial.show(); }
  }
  function tick() { // things that begin because of where you are
    if (!cur || !W || busy) return; var p = W.player.pos, L = W.GEO ? W.GEO.LASTLIGHT : window.ELY_GEO.LASTLIGHT; if (W.encounter && cur === 'wren') seen.wpos = { x: W.encounter.foe.pos.x, z: W.encounter.foe.pos.z };
    if (cur === 'arms' && armed() && seen.swings >= 1 && !box) { cur = 'arms'; finish('arms', K('Q throws you aside. X raises your guard: do it just before a blow lands and you turn it away.', 'Roll throws you aside. Guard: raise it just before a blow lands and you turn it away.')).then(function (r) { if (r) { seen.stray = 0; enter('road'); } }); return; }
    if (W.encounter || busy || box || W.player.dead) seen.quiet = Date.now(); // a fight that slipped away begins again
    if (Date.now() - (seen.quiet || 0) > 4500) { var fz = (kit().story || {}).f || {}; if (cur === 'road' && seen.stray) seen.stray = 0; if (cur === 'wren' && seen.wrenOn) { seen.quiet = Date.now(); if (fz.wren) return fought({ result: 'win' }); return fight('wren'); } }
    if (cur === 'road' && !W.encounter && !seen.stray && Math.hypot(p.x - L.x, p.z - L.z) > 34 && !box && !W.player.dead) { seen.stray = 1; if ((kit().story.f || {}).stray) { fought({ result: 'win' }); return; } fight('stray'); say('', 'Something steps onto the path. It has been there a while.', 2600); }
    if (cur === 'ent' && !W.encounter && (kit().story.f || {}).ent && !seen.entdown && !box) { seen.entdown = 1; P.dropLeaf(); }
    if (cur === 'ent' && !seen.knelt && (kit().found || []).indexOf('shrine-edge') >= 0 && !box && !W.encounter) { seen.knelt = 1; sys({ tag: 'Hidden piece', title: 'You knelt first', note: 'The one who sleeps beside the shrine has noticed.', btn: false, ms: 3400 }); }
    if (cur === 'road2' && p.x < -350) arrive();
    if (!box) card();
  }
  function start(world, id, resumed) { W = world; P = W.story; if (!P) return; seen = {}; moves = {}; clearInterval(tm); tm = setInterval(tick, 700); enter(id, resumed); }

  var SP = { wake: [-214, 100, 0], arms: [-206, 122, 0], road: [-213, 116, Math.PI], ent: [-236, -84, Math.PI], leaf: [-213, 116, 0], storm: [-210, 131, 0], wren: [-256, 200, 0], road2: [-214, 118, Math.PI], king: [-480, 6, Math.PI] };
  window.ELY_STORYUI = {
    get active() { return !!cur; }, get at() { return cur; },
    pending: function () { var k = kit(); return !!(k.story && !ST.done(k)); },
    begin: async function (world) { var r = await ui().call('story', { go: 'begin' }, true); start(world, (r && r.at) || 'wake'); this.soon = false; if (!r) end(); },
    resume: function (world) { var id = ST.at(kit()), q = SP[id]; world.place(q[0], q[1], q[2]); start(world, id, true); },
    again: async function (world) { if (cur || world.encounter) return; ui().closePanel(); var r = await ui().call('story', { go: 'begin' }); if (!r) return; var q = SP.wake; world.place(q[0], q[1], q[2]); start(world, 'wake'); },
    talk: talk, event: event, fought: fought, azarius: function () { if (cur !== 'king') return false; azarius(); return true; },
    art: function (a) { if (cur === 'arms' && armed()) { moves[a.on] = 1; seen.swings = (seen.swings || 0) + 1; card(); } },
    fell: function () { if (!cur) return null; falls++; if (cur === 'wren') return { x: P.FIELD.x + 10, z: P.FIELD.z - 14 }; if (cur === 'ent') { setTimeout(function () { P.wakeAgain(); }, 3600); return { x: -230, z: -80 }; } if (cur === 'road') setTimeout(function () { seen.stray = 0; }, 6000); return { x: -213, z: 114 }; },
    dragon: function (o) { var L = { come: ['Twenty levels stand between you and ' + (o.foe || 'them') + '. Not in my City. Leave it, or lie down in it.', 'The dragon is coming. Run for the great stair.'], once: ['I see you. Out there it is your own business. Do not bring it home.'], left: ['Good. Come back when you are calmer.'], down: ['Get up. Go and do something kind.'], warned: ['He has gone back to his mountain.'], yours: ['Stay behind me.'] }[o.k]; if (!L) return;
      if (o.k === 'warned') return; say('Azarius', L[0], 4800); if (o.k === 'come') { ui().banner('Azarius', 'get out of the City, or go down in it', 'lose'); } },
    say: say, sys: sys, _seen: function () { return seen; }
  };
})();
