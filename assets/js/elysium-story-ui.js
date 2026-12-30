/* The tutorial scenario (v22), told: windows from the Board, the people of Lastlight, and what is said when. Rules: elysium-story.js. Place: world/hamlet.js.
   All text here is meant to be edited. */
(function () {
  'use strict';
  var X = window.ELY_UI; if (!X || !X.world3d) return; var ST = window.ELY_STORY, h = X.h;
  var phone = matchMedia('(pointer: coarse)').matches || innerWidth < 760, K = function (a, b) { return phone ? b : a; }, me = function () { return X.me(); }, kit = function () { return (me() && me().kit) || {}; };
  var ui = function () { return X.world3d.ui; }, W = null, P = null, box = null, subs = null, t0 = 0, falls = 0, cur = null, seen = {}, busy = false, asked = {}, tm = null;
  var N = { wake: 1, arms: 2, road: 3, ent: 4, leaf: 4, storm: 5, wren: 6, road2: 7, king: 7 };
  /* the windows. par: seconds for an S */
  var WHY = 'Wren is seven, and she is dying: her soul leaks. One leaf from the old ent in the woods would fill it for good.', DO = function (b, t) { return (b ? '☑ ' : '☐ ') + t; };
  /* v32: at every moment one drawing and one thing to do. pic: [scene, panel] in elysium-pics.js */
  var PIC = window.ELY_PIC, FT = function () { return W && W.encounter; };
  var SC = {
    wake: { name: 'A Lamp Left On', learn: 'Find your feet', par: 60, why: 'You fell out of the sky by a small village at night. One house still has a light on.', task: function () { return near(P.maren, 6) ? 'Talk to Maren' + K(' (E)', '') : 'Go to the gold diamond: the house with a light on'; }, pic: function () { return near(P.maren, 6) ? ['meet', 1] : near(P.maren, 22) ? ['meet', 0] : ['follow', 0]; }, to: function () { return P.maren; }, label: 'The lit house' },
    arms: { name: 'Something to Hold', learn: 'Learn to use a weapon', par: 90, why: WHY, task: function () { return armed() ? 'Swing it once: ' + K('left click', 'tap the big button') : seen.dunstan ? 'Take a weapon ' + K('(Y)', '(Arms)') : 'Talk to Dunstan at the woodpile' + K(' (E)', '') + '. He has weapons'; }, pic: function () { return armed() ? ['arms', 1] : seen.dunstan ? ['arms', 0] : ['meet', 1]; }, to: function () { return armed() ? null : P.dunstan; }, label: 'Dunstan' },
    road: { name: 'It Has Been Following You', learn: 'Learn to win a real fight', par: 45, why: WHY, task: function () { return FT() ? 'Head down: it is about to jump. Dodge ' + K('(Q)', '(Roll)') + ', then hit it' : !seen.drilled ? DO(seen.dodged, 'Dodge once ' + K('(Q)', '(Roll)')) + '   ' + DO(seen.guarded, 'Guard once ' + K('(hold right click)', '(hold Guard)')) : 'Walk north to the gold diamond, along the lamps'; }, pic: function () { return FT() ? ['wolf', Math.floor(Date.now() / 2600) % 3] : !seen.drilled ? ['guard', seen.dodged ? 1 : 0] : ['follow', 1]; }, to: function () { return seen.drilled ? { x: -240, z: 40 } : null; }, label: 'The path north' },
    ent: { name: 'The One Leaf', learn: 'Your first boss', par: 150, why: WHY, task: function () { return FT() ? 'Amber turns to red: get off it. Hit him while his hands are stuck in the ground' : seen.entdown ? 'Pick up the leaf: walk to it' : near(P.SLEEP, 12) ? 'Wake the old ent' + K(' (E)', '') : 'Follow the lamps to the gold diamond. The old ent sleeps there'; }, pic: function () { return FT() ? ['ent', Math.floor(Date.now() / 2600) % 3] : seen.entdown ? ['follow', 0] : ['follow', 1]; }, to: function () { return P.leafAt || { x: P.SLEEP.x + 3, z: P.SLEEP.z + 5 }; }, label: function () { return seen.entdown ? 'The leaf' : 'The sleeping ent'; } },
    leaf: { of: 'The One Leaf', learn: 'Take it back', why: 'You have the leaf. Wren has until tonight.', task: 'Take the leaf back to Maren', pic: ['follow', 1], to: function () { return P.maren; }, label: 'Maren' },
    storm: { name: 'The Open Door', learn: 'Find Wren', par: 60, bad: 1, why: 'The leaf filled Wren’s soul to the brim. Then a mana storm came, and she has walked out into it.', task: 'Follow the red ribbons to Wren. The storm comes in waves: you cannot dodge it, so do not wait in it', pic: function () { return ['ribbon', Math.floor(Date.now() / 3000) % 2]; }, to: function () { return P.target(); }, label: 'Wren?', rows: [['Clear condition', 'Find Wren'], ['Time limit', '— — : — —'], ['Reward', '????']] },
    wren: { name: 'WREN', learn: 'Stand your ground', bad: 1, why: 'The storm fills whatever is whole. That is Wren, and there is too much of her.', task: function () { return seen.wrenOn ? 'Hit her until her bar is down to the white line. Then she will stop, and know you' : 'She does not know you'; }, pic: function () { return ['wren', seen.wrenOn ? 0 : 1]; }, to: function () { return P.FIELD; }, label: 'Wren' },
    road2: { name: 'The Road Up', learn: 'Go to the City', why: 'Wren is alive, changed, and gone east. If anyone knows how to bring a soul back, it is Azarius, the dragon in the City.', task: function () { return seen.pellroad ? 'Up the great stair, straight on through the City' : 'Find the cart on the road north and ask for a lift' + K(' (E)', ''); }, pic: function () { return ['stair', seen.pellroad ? 1 : 0]; }, to: function () { return seen.pellroad ? { x: -358, z: 0 } : { x: P.CART.x + 2.2, z: P.CART.z + 0.8 }; }, label: 'The cart' },
    king: { of: 'The Road Up', learn: 'Go to the City', why: 'Ask Azarius whether Wren can come back.', task: function () { return near({ x: -480, z: -83 }, 26) ? 'Talk to Azarius' + K(' (E)', '') : 'Climb the dragon’s stair, behind the well'; }, pic: function () { return ['dragon', near({ x: -480, z: -83 }, 26) ? 1 : 0]; }, to: function () { return null; }, label: 'Azarius' }
  };
  var moves = {};
  function near(q, r) { if (!q || !W) return false; var p = q.pos || q; return Math.hypot(p.x - W.player.pos.x, p.z - W.player.pos.z) < r; }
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
      box = h('section', { class: 'sysw' + (o.bad ? ' bad' : ''), role: 'dialog', 'aria-label': o.title }, o.tag ? h('small', null, o.tag) : null, h('h2', null, o.title), o.rows ? h('dl', null, o.rows.filter(function (r) { return r && r[1]; }).map(function (r) { return h('div', null, h('dt', null, r[0]), h('dd', null, r[1])); })) : null, o.pics ? PIC.scene(o.pics) : null, o.note ? h('p', null, o.note) : null, o.btn === false ? null : h('button', { class: 'btn', onclick: ok }, o.btn || 'Accept'), o.alt ? h('button', { class: 'linkish', onclick: function () { alt = 'alt'; ok(); } }, o.alt) : null);
      mine = box; mine.shut = function () { born = -1e9; ok(); }; document.body.append(box); void box.offsetWidth; box.classList.add('in'); if (o.btn === false) setTimeout(ok, o.ms || 3200); else { W && W.pause(true); addEventListener('keydown', key, true); }
    });
  }
  /* how a thing is done, in three drawings, before the first time it matters. Once for each person */
  function teach(pics, title) { var key = 'ely.shown.' + ((me() || {}).id || ''), L = []; try { L = JSON.parse(localStorage.getItem(key) || '[]'); if (L.indexOf(pics) >= 0) return Promise.resolve(); L.push(pics); localStorage.setItem(key, JSON.stringify(L)); } catch (e) {} return sys({ tag: 'How it works', title: title, pics: pics, btn: K('Got it (Enter)', 'Got it') }); }
  function scenario(id) { var s = SC[id]; if (!s.bad) { if (!phone) ui().banner(s.learn, s.name, ''); return Promise.resolve(); } return sys({ tag: 'Tutorial #', title: s.name, bad: s.bad, btn: false, ms: 4200, rows: s.rows || [], pics: id === 'storm' ? 'ribbon' : null }); }
  function rank(id) { var s = SC[id], t = (performance.now() - t0) / 1000, p = s.par || 60, k = t < p * (1 - 0) ? 3 : t < p * 2 ? 2 : t < p * 4 ? 1 : 0; k = Math.max(0, k - falls); return { r: 'CBAS'[k], t: t }; }
  var PAY = { S: '+50%', A: '+25%', B: '', C: '−25%' };
  /* what you would be paid if you finished now: the letter you are on, and how long it lasts */
  function stakes() { var s = SC[cur]; if (!s || !s.par) return null; var r = rank(cur), p = s.par, end = [0, p * 4, p * 2, p]['CBAS'.indexOf(r.r)] || 0, left = falls ? 0 : Math.max(0, end - r.t); return h('div', { class: 'stakes' }, PIC('rank', 16), 'SABC'.split('').map(function (c) { return h('i', { class: c === r.r ? 'on' : '' }, c); }), h('span', null, (PAY[r.r] ? 'pays ' + PAY[r.r] : 'the usual pay') + (left > 0 && r.r !== 'C' ? ' · ' + mmss(left) : ''))); }
  function mmss(t) { return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); }
  function got(g) { g = g || {}; return [g.tech && g.tech.length ? g.tech.join(', ') : null, g.item ? g.item : null, g.xp ? '+' + g.xp + ' xp' : null, g.coin ? '+' + g.coin + ' coins' : null, g.bread ? '+' + g.bread + ' bread' : null, g.title ? 'Title: ' + g.title : null].filter(Boolean).join(' · '); }

  /* ───── people talking ───── (v31) they say something, you answer, and what they say next is an answer to that.
     A beat is [who, what they say, your replies]. A reply is a line of yours, or [your line, what they answer to it]. You can also type whatever you like */
  var IDS = { Maren: 'maren', Dunstan: 'dunstan', Wren: 'wren', Pell: 'pell' };
  function convo(name, beats) {
    return new Promise(function (res) {
      var i = 0, back = null, mine = null, over = false; function end() { if (over) return; over = true; removeEventListener('keydown', key, true); ui().closeDialog(); res(); }
      function line(who, t) { return who === '' ? h('i', { class: 'd-act' }, t) : h('span', null, who !== name ? h('small', { class: 'd-who' }, who) : null, t); }
      function show(extra) {
        if (i >= beats.length) { if (!back) return end(); }
        var b = beats[i] || null, who = b ? b[0] : name, L = []; if (mine) L.push(h('span', { class: 'd-me' }, mine)); if (back) L.push(line(Array.isArray(back) ? back[0] : who || name, Array.isArray(back) ? back[1] : back)); if (b) L.push(line(b[0], b[1])); if (extra) L.push(extra);
        var R = (b && b[2]) || ['…']; ui().showDialog(name, L, R.map(function (r, n) { return [(n + 1) + '  ' + (Array.isArray(r) ? r[0] : r), function () { pick(r); }, n ? 'reply' : 'reply first']; }));
        if (window.ELY_VOICE) { if (back) window.ELY_VOICE.say(Array.isArray(back) ? back[0] : who || name, Array.isArray(back) ? back[1] : back); if (b) window.ELY_VOICE.say(b[0] || 'narrator', b[1], !!back); }
        var id = IDS[name], H = ui().H; if (id && H.dialog) { var inp = h('input', { maxlength: 200, placeholder: 'or say something of your own', 'aria-label': 'Say something of your own to ' + name }); H.dialog.append(h('form', { class: 'd-own', onsubmit: async function (e) { e.preventDefault(); var t = inp.value.trim(); if (!t) return; inp.disabled = true; var r = await ui().call('say', { who: id, text: t }, true); if (over) return; mine = t; back = (r && r.line) || 'Hm.'; show(); } }, inp)); }
      }
      function pick(r) { mine = Array.isArray(r) ? r[0] : r; back = Array.isArray(r) ? r[1] : null; i++; if (i >= beats.length && back) { var bk = back; back = null; ui().showDialog(name, [h('span', { class: 'd-me' }, mine), line(Array.isArray(bk) ? bk[0] : name, Array.isArray(bk) ? bk[1] : bk)], [[Array.isArray(r) && r[2] || 'All right.', end, 'reply first']]); if (window.ELY_VOICE) window.ELY_VOICE.say(Array.isArray(bk) ? bk[0] : name, Array.isArray(bk) ? bk[1] : bk); i = beats.length + 1; return; } show(); }
      var key = function (e) { var t = e.target; if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return end(); } if (t && t.tagName === 'INPUT') { e.stopPropagation(); return; } if (e.repeat) return; var B = document.querySelectorAll('.h-dialog .d-opts .btn'), n = /^(Digit|Numpad)[1-4]$/.test(e.code) ? +e.code.slice(-1) - 1 : /^(Enter|KeyE|Space)$/.test(e.code) ? 0 : -1; if (n < 0) return; e.preventDefault(); e.stopImmediatePropagation(); if (B[n]) B[n].click(); };
      addEventListener('keydown', key, true); show();
    });
  }
  async function say(who, text, ms) { if (!subs) { subs = h('div', { class: 'subs', 'aria-live': 'polite' }); document.body.append(subs); } subs.innerHTML = ''; subs.append(who ? h('small', null, who) : '', h('p', null, text)); subs.classList.add('on'); if (window.ELY_VOICE) window.ELY_VOICE.say(who || 'narrator', text); await wait(ms || 1500 + text.length * 48); for (var vi = 0; vi < 24 && window.ELY_VOICE && window.ELY_VOICE.busy; vi++) await wait(250); subs.classList.remove('on'); await wait(220); }
  async function says(L) { for (var i = 0; i < L.length; i++) await say(L[i][0], L[i][1], L[i][2]); }

  /* ───── the card that stays on screen ───── */
  function card() {
    var H = ui().H; if (!H.tut || !cur) return; var s = SC[cur], pc = val(s.pic), sig = 'story' + [cur, s.name || s.of, val(s.task), livesOf(), pc].join('|'), sk = H.tut.querySelector('.stakes'), nk = sk && stakes(); if (nk) sk.replaceWith(nk); H.tut.hidden = false; if (H.tut.dataset.sig === sig) { aim(s); return; } H.tut.dataset.sig = sig; H.tut.innerHTML = ''; H.tut.classList.toggle('bad', !!s.bad); H.tut.classList.add('sysc');
    var fig = pc && PIC.scene(pc[0]); if (fig) { var one = fig.children[pc[1]]; fig.innerHTML = ''; if (one) fig.append(one.firstChild); }
    H.tut.append(h('small', null, 'Tutorial · ' + N[cur] + ' of 7 · ' + (s.name || s.of) + livesOf()), fig || '', h('p', { class: 'todo', title: s.why || '' }, PIC('diamond', 20), h('span', null, val(s.task))), stakes() || '', h('div', { class: 'skips' }, h('button', { class: 'linkish', onclick: skipStep }, 'skip this step'), h('button', { class: 'linkish', onclick: skip }, 'skip the tutorial'))); aim(s);
  }
  function livesOf() { if (!ST.mortal(me())) return ''; var n = ST.lives(me()); return n === 1 ? ' · last life' : ' · ' + n + ' lives'; }
  /* past this one step, with nothing for it: you are put down where the next one starts */
  async function skipStep() {
    if (busy || !cur) return; if (W.encounter) return ui().toast('You are in a fight. Get well away from it first, then skip.'); busy = true; if (box && box.shut) box.shut(); ui().closeDialog(); var r = await ui().call('story', { go: 'next' }, true); busy = false; if (!r) return;
    if (r.done || !r.at) { end(); W.place(-392, 0, -Math.PI / 2); X.world3d.tutorial.show(); return; } var q = SP[r.at]; W.place(q[0], q[1], q[2]); if (r.at === 'storm' || r.at === 'wren') P.storm(1); else P.storm(0); if (r.at === 'wren') r.at = 'wren'; enter(r.at, true);
  }
  function aim(s) {
    var to = s.to(), o = to ? { x: to.pos ? to.pos.x : to.x, z: to.pos ? to.pos.z : to.z, label: val(s.label) } : cur === 'king' ? { place: 'pagoda', label: 'Azarius' } : null; W.setObjective(o);
  }
  async function skip() { if (!confirmSkip()) return; ui().closeDialog(); await ui().call('story', { go: 'skip' }, true); end(); W.place(-392, 0, -Math.PI / 2); X.world3d.tutorial.show(); }
  var armedSkip = 0; function confirmSkip() { if (Date.now() - armedSkip < 5000) return true; armedSkip = Date.now(); ui().toast('Press again to skip the whole tutorial and go to the City.'); return false; }
  function end() { cur = null; if (box && box.shut) box.shut(); clearInterval(tm); var H = ui().H; if (H.tut) { H.tut.classList.remove('sysc', 'bad'); H.tut.hidden = true; H.tut.dataset.sig = ''; } if (P) P.set(null); W.setObjective(null); }

  async function finish(id, note, quiet) { // the chapter is over: say so, and turn the page
    if (busy) return; busy = true; var r = rank(id), res = null, tk = SC[id].par ? r.r : null; for (var n = 0; n < 3 && !res; n++) { if (n) await wait(700 * n); res = await ui().call('story', { done: id, rank: SC[id].par ? r.r : undefined }, n < 2); if (!res && ST.at(kit()) !== id) break; } busy = false; if (!res) { seen.sync = 0; return false; }
    if (!quiet) { var g = got(res.got); ui().banner((tk ? tk + '  ' : '') + (SC[id].name || SC[id].of), (g || 'done') + (tk && PAY[tk] ? ' · rank ' + tk + ' ' + PAY[tk] : ''), 'win'); if (note) ui().toast(note); snd('chime'); }
    return res;
  }
  async function enter(id, resumed) {
    for (var w in W.player.wounds) W.player.wounds[w] = 0; W.player.hp = Math.max(W.player.hp, W.player.maxHp * 0.8);
    cur = id; t0 = performance.now(); falls = 0; if (id === 'road' && !resumed) { seen.drilled = seen.dodged = seen.guarded = 0; says([['Dunstan', 'Good arm. Now the part that keeps you breathing. ' + K('Q', 'Roll') + ' throws you aside. ' + K('Hold right click', 'Hold Guard') + ' and you block. Show me both.']]); } if (id !== 'ent') seen.entdown = 0; P.set(id); card();
    if (id === 'wake' && !resumed) { await teach('follow', 'Where to go'); t0 = performance.now(); }
    if (id === 'wake' || id === 'arms' || id === 'road' || id === 'ent' || id === 'storm') { await scenario(id); t0 = performance.now(); card(); }
    if (id === 'storm') says([['Maren', 'Wren? Wren! Her bed is empty. The door is open. The door is OPEN.'], ['Old Osk', 'Her ribbon. There, on that stick. She has gone out towards it.'], ['Maren', 'Please. You are faster than I am. PLEASE.']]);
    if (id === 'wren' && resumed) met();
    if (id === 'road2') { await scenario(id); card(); }
  }

  /* ───── who says what ───── */
  async function talk(who) { if (busy || seen.talk) return; seen.talk = 1; try { await talk0(who); } finally { seen.talk = 0; } } // one conversation at a time, and it finishes before it can start again
  async function talk0(who) {
    if (busy) return; var s = cur, nm = (me() || {}).alias || 'you';
    if (who === 'maren') {
      if (s === 'wake') { seen.met = 1; await convo('Maren', [
          ['Maren', 'You came down out of the sky and landed in my beans. Can you stand? Good. Keep your voice down. My daughter is asleep, nearly.', [['Where am I?', 'Lastlight. Eleven houses, and one lamp that I leave on for anybody who is lost. You look as if you qualify.'], ['What is wrong with your daughter?', 'You noticed. Most people look at the floor.']]],
          ['Maren', 'That is Wren, in the bed. She is seven. And she is dying.', [['Dying of what?', 'Her soul leaks. Yours fills up from the air and stays full. Hers runs out again, a little with every breath. When it is empty, she stops.'], ['I am so sorry.', 'I have had sorry. The whole village has given me sorry. Her soul leaks, and when it has all run out she stops, and sorry does not hold any of it in.']]],
          ['Wren', 'I am not dying, I am only tired. Did you really fall out of the sky? Dunstan said that people bounce.', [['I did not bounce. It hurt.', ['Wren', 'I KNEW it. Dunstan owes me a ribbon.']], ['I bounced twice.', ['Wren', 'Twice! I am going to tell Posy. She has never met anyone who bounced.']]]],
          ['Maren', 'There is an ent asleep in the woods north of here, so old that it has gone holy. One leaf off it, on her tongue, and her soul would hold for good. I would go tonight. But she wakes up, and if I am not here…', [['I will get you the leaf.', 'You do not even know us. …Thank you. ' + nm + ', is it? Thank you.'], ['What is the catch?', 'The ent is the catch. It is as big as this house, and it has never given one away. And something has been walking on that path at night.']]],
          ['Maren', 'You will not go out there with empty hands. Dunstan is by the woodpile. He hunted, before his leg. Let him find you something sharp, and let him show you how to stay alive with it.', [['The woodpile. Then the path north. I will be back before she wakes.', 'I will keep the lamp on.', 'Keep it on.'], ['Tell her that I went to look for a ribbon.', 'She will want to know what colour.', 'Red.']]]
        ]); if (await finish('wake')) enter('arms'); }
      else if (s === 'leaf') { await convo('Maren', [
          ['Maren', 'You are back. You are bleeding. Did you… is that it? Is that really it?', [['One leaf. He did not want to part with it.', 'No. No, I do not suppose he did.'], ['Quick. How does it work?', 'It goes on her tongue. That is all. All this way, and it only goes on her tongue.']]],
          ['Wren', 'It is shiny. Does it taste of tree?', [['Only one way to find out.', ['Wren', 'If it is horrible I am going to say so.'], 'Open wide.'], ['Probably. Be brave.', ['Wren', 'I am ALWAYS brave.'], 'I know you are.']]]
        ]); P.heal(); await says([['', 'The leaf goes out like a lamp. Wren takes a breath, and keeps it.', 3400], ['Wren', 'It is warm. It is warm all the way down.', 2600], ['Wren', 'Can I go outside? I am not tired. I am not even a little bit tired.', 3000]]);
        var r = await finish('leaf', 'Wren’s soul: full.'); if (r) { await convo('Maren', [
          ['Maren', 'She has not run anywhere since the spring. Look at her go.', [['She is fast.', 'She was always fast. She was two before I caught her.'], ['Will it last?', 'Dunstan’s mother saw it done once. She said that the child grew up, and got fat, and complained about everything. I would like that.']]],
          ['Wren', 'You can have my second best ribbon. Not this one, this one is my best one. It is red so that people can find me.', [['I will look after it.', ['Wren', 'You have to give it back when you are finished being brave.']], ['It suits you better.', ['Wren', 'I know.']]]],
          ['Old Osk', 'That is a funny colour for a sky.', [['Is that bad?', ['Old Osk', 'I had an aunt who could smell a mana storm coming. She said it smells like a coin. …Can you smell that?']], ['It is only the sunset.', ['Old Osk', 'I expect so. I expect so.']]]],
          ['Maren', 'Stay tonight. There is soup, and there is a bed, and I have not said thank you properly yet.', [['I would like that.', 'Good. Shut the door, will you? It sticks.', 'I have got it.'], ['Only until morning.', 'That is what everybody says about Lastlight.', 'Good night, Maren.']]]
        ]); await night(); } }
      else if (s === 'arms') await convo('Maren', [['Maren', 'She is still breathing. I count them. Dunstan is at the woodpile, just across there.', ['I am going now.', ['How long has she got?', 'I do not know. I have stopped being able to tell if it is slow or if I am holding my own breath.', 'Then I will hurry.']]]]);
      else if (s === 'road' || s === 'ent') await convo('Maren', [['Maren', 'We have lit the lamps on the path for you. North, out of the village. Right at the first fork, left at the next, and on until the lamps stop. You will hear him before you see him. He snores.', [['How is she?', 'She asked if you had found the ribbon yet.', 'Tell her nearly.'], ['North, right, left. I have it.', 'Go gently. She hears everything.', 'I will.']]]]);
      else if (s === 'storm' || s === 'wren') await convo('Maren', [['Maren', 'Her ribbons are out there, on the sticks, all the way across. I cannot run with this knee. You can. PLEASE.', ['I am going.', ['What is that wall of light?', 'That is the storm. It goes through houses. It goes through us. You cannot get out of its way, you can only get her out of it.', 'I will find her.']]]]);
      else if (s === 'road2' || s === 'king') await convo('Maren', [['Maren', 'Go. Please. Before I ask you to stay again.', ['I will find out how to bring her back.', 'Keep the lamp on.']]]);
      else await convo('Maren', (kit().story || {}).home ? [['Maren', 'She has eaten everything in the house. Twice.', [['And you?', 'I slept. I slept eleven hours. I thought that somebody had died.', 'Sleep twelve.'], ['Is the lamp still on?', 'For other people’s, now.', 'Good.']]]] : [['Maren', 'Every evening I put the lamp in the window. It costs nothing. Have you heard anything? Anything at all?', [['She is at the Heart, by the great tree. She is alive.', 'Alive. …You will tell me again tomorrow, will you? I like hearing it.', 'I will tell you every day.'], ['Not yet. I am getting stronger.', 'Then get stronger. But come and eat first. She would want to know that you ate.', 'I will.']]]]);
    } else if (who === 'dunstan') {
      if (s === 'arms' && !seen.dunstan) { seen.dunstan = 1; await convo('Dunstan', [
          ['Dunstan', 'So she has sent you for the leaf. I went for it myself, in the spring. This leg is what I brought back.', [['What happened?', 'He hit the ground. The ground hit me. You fell out of the sky and stood up again, so you may do better.'], ['Is there really no other way?', 'If there were, I would have two legs. That child has beaten me at every race since she could stand, and I want to lose another one.']]],
          ['Dunstan', 'Take what you like the weight of. If you do not know, take the spear, and the shield with it. A spear keeps a thing away from you while you think.', ['Show me what you have.', ['I have never held one.', 'Good. Then you have nothing to unlearn. Pick one up.', 'All right.']]]
        ]); card(); ui().openArms(); }
      else if (s === 'arms') { await convo('Dunstan', [['Dunstan', armed() ? 'Now swing it. Step in as you swing, then try it stepping back. You will feel the difference.' : 'Nothing in your hands yet. Have another look at the rack.', [armed() ? 'Like this?' : 'Let me look again.']]]); if (!armed()) ui().openArms(); }
      else if (s === 'road' && !seen.drilled) await convo('Dunstan', [['Dunstan', 'Throw yourself aside, once. ' + K('Q', 'Roll') + '. Then get your guard up and hold it. ' + K('Right click, or X', 'Guard') + '. Do both where I can see you, and I will let you go.', [['Why both?', 'You dodge what is bigger than you, and you block what is not.', 'And if I cannot tell?'], 'Watch me.']]]);
      else if (s === 'ent') await convo('Dunstan', [['Dunstan', 'He is slow, and he tells you. The ground goes amber while he is thinking, and red once he has decided. When it is red, be somewhere else.', [['And when do I hit him?', 'After a big one. He has to pull himself back out of the earth. That moment is yours.'], ['Does he hate us?', 'No. I do not think that he has noticed us. My mother always knelt at the shrine before she went past. I never asked her why.']]], ['Dunstan', seen.knelt || (kit().found || []).indexOf('shrine-edge') >= 0 ? 'You knelt at his shrine? Hm. He might remember that.' : 'The shrine is on your left as you go. It costs you a knee.', ['Thank you, Dunstan.']]]);
      else if (s === 'storm' || s === 'wren') await convo('Dunstan', [['Dunstan', 'Small tracks. Fast. She is not lost, she is PLAYING. That is worse. Go on across, I will keep Maren from following you.', ['Which way?', ['She can run now.', 'I know. I heard her laughing, out there. Go.', 'Going.']]]]);
      else await convo('Dunstan', [['Dunstan', s === 'leaf' ? 'You got it? You actually got it? Do not stand here showing it to me. GO.' : s === 'road2' || s === 'king' ? 'I went out calling her as well. I got as far as the leg would go. You go the rest.' : 'You are loud, for the woods. But you came back, so I will not go on about it.', [s === 'leaf' ? 'Going!' : 'I will.', ['How is the leg?', 'It says rain. It always says rain. It is right about a third of the time.', 'Look after it.']]]]);
    } else if (who === 'wren') { W = X.world3d.W; P = W.story; await convo('Wren', [[['Wren', 'I can run to the shrine and back before Maren finishes saying my name.', [['I do not believe you.', 'WATCH me. No, wait. Watch me in a minute. My shoe is undone.', 'I am watching.'], ['Go on, then.', 'You have to say ready steady.', 'Ready. Steady.']]], ['Wren', 'Did it hurt? When you were being heavy, next to me?', [['A bit. It was worth it.', 'I thought so. You had the face on.', 'What face?'], ['Not at all.', 'You are a bad liar. Dunstan is a good one, he can teach you.', 'I will ask him.']]], ['Wren', 'I gave the ribbon to the goat. He looked as if he needed one.', [['Did he like it?', 'He ate it. So, yes.', 'Good goat.'], ['Which goat?', 'THE goat.', 'Of course.']]]][Math.floor(Math.random() * 3)]]); }
    else if (who === 'osk' && (s === 'storm' || s === 'wren')) await convo('Old Osk', [['Old Osk', 'It smells like a coin. I told you that it would. It is a wave, not a rain. No use ducking. It goes through you, and it hurts, and the cleverer your soul is the more it hurts.', ['Thank you, Osk.']]]);
    else if (who === 'osk') await convo('Old Osk', !s || s === 'road2' || s === 'king' ? [['Old Osk', 'I have seen three storms. The first one had my brother in it.', [['What happened to him?', 'He got up, and he was bigger, and he did not know our mother. They do not die of it. People tell you that they do, because it is kinder.', 'Then she can come back.'], ['I am sorry.', 'He waved, once, from the tree line. I tell myself that it was a wave.', 'I think it was.']]]] : [['Old Osk', 'Sit, if you like. The fire does not mind. You are the one who is going for the leaf.', [['For Wren. Yes.', 'She brings me the straight sticks, and keeps the good bent ones. That is how I know that she likes me.', 'I will bring it back.'], ['Any advice?', 'Do not look back at the village. It makes your feet slow.', 'I will not look back.']]]]);
    else if (who === 'pell') { if (seen.pellroad) return convo('Pell', [['Pell', 'On you hop.', ['Thank you, Pell.']]]); await convo('Pell', [
        ['Pell', 'You are the one Maren is waving at. City? I am going to the City. It is market day somewhere.', [['Can you take me to the dragon?', 'I can take you to the bottom of his stairs. He does not come down for carts.'], ['How much?', 'For you? Nothing. Write it down, it will not happen again.']]],
        ['Pell', 'I heard about the little one. Half the road has heard. I have eleven at home, and one of them is nearly that age.', [['Then you know why I am going.', 'I do. And so does the goat, he has not complained once since breakfast.'], ['Do you think that she can be helped?', 'If anybody knows, it is Azarius. He kept a whole street of us under one wing, the night my Fen was born. He knows what a storm does to people. Ask him what undoes it.']]],
        ['Pell', 'Hop up. The goat does the work, and I do the talking. You do not have to say anything at all.', ['Thank you.', ['What are they called, your eleven?', 'Oh, now you have done it.', 'We have time.']]]
      ]); ride(); }
  }
  async function night() {
    busy = true; var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You sleep in a bed. Somebody has put a blanket on you.'; c.classList.remove('up'); await wait(3600); W.place(-210, 131, 0); P.set('storm'); P.storm(1); await wait(900); c.classList.add('up'); await wait(1300);
    await says([['', 'The window is the wrong colour.', 2400]]); busy = false; enter('storm');
  }
  async function ride() {
    seen.pellroad = 1; var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'Pell talks the whole way. By the foot of the stair you know the names of all eleven.'; c.classList.remove('up'); await wait(4200); W.place(-384, 1.5, -Math.PI / 2); P.set('king'); await wait(700); c.classList.add('up'); await arrive();
  }
  async function arrive() { if (cur !== 'road2') return; seen.pellroad = 1; ui().banner('The City of Monks', 'one straight avenue, and a dragon at the end of it', ''); var r = await finish('road2', null, true); if (r) enter('king'); }

  /* ───── the end of it ───── */
  async function heart() {
    if (busy || W.encounter) return; var need = ST.STAND, lv = (me() || {}).level || 1, own = window.ELY_SYS.isOwner(me()); busy = true;
    if (lv < need && !own) { await convo('Wren', [['', 'She is sitting with her back to the tree. She is much too big for her coat. She looks at the ribbon in your hand for a long time.', ['Wren? It is me.', 'I brought your ribbon.']], ['Wren', 'Heavy.', [['I can take some of it.', ['', 'The air around her weighs as much as a house. You get one step closer than you meant to, and your nose bleeds.']], ['I know. I know it is.', ['', 'She turns her head. The air leans on you, as heavy as a house, and your nose bleeds.']]]], ['', 'Not yet. Azarius was right: level ' + need + ', or you will only be one more thing that she has broken.', ['I am coming back for you.', 'I will leave it here, where you can see it.']]]); busy = false; return; }
    await convo('Wren', [['Wren', 'You came. You got big too.', [['I said that I would.', 'People say.'], ['Not as big as you.', 'That is not FUNNY. …It is a bit funny.']]], ['Wren', 'It is so much. I put it down, and it gets back up.', ['Give me some of it.', 'Then we will carry it together.']], ['', 'Somebody has to stand next to her and take some of it. Stay close. When it comes off her along the ground, do not be on the ground: jump.', ['Move over. I am sitting down.']]]);
    busy = false; var r = await ui().call('story', { go: 'stand' }); if (!r) return; W.player.hp = W.player.maxHp; var bar = h('div', { class: 'heartbar' }, h('small', null, 'Stay with her'), h('i', null, h('b'))); document.body.append(bar); heart.bar = bar; says([['Wren', 'Are you staying?', 2200]]);
    P.stand(async function (ok) {
      bar.remove(); heart.bar = null; if (!ok) { say('Wren', 'It is all right. You can go. Everybody goes.', 3600); return; }
      var g = await ui().call('story', { go: 'home' }); if (!g) return; busy = true; await says([['', 'It goes up through the tree, all of it, and out of the top. Every leaf turns over once.', 3800], ['Wren', 'Oh. Everything is so tall.', 2600], ['Wren', 'You were very heavy. I could feel you being heavy. So I knew which way was down.', 4200]]);
      var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You carry her most of the way. She talks for all of it.'; c.classList.remove('up'); await wait(4200); W.place(-214, 118, 0); P.homeNow(); await wait(900); c.classList.add('up'); await wait(900);
      await convo('Maren', [['', 'The lamp is in the window. It is the middle of the day.', ['Maren. Look who I found.']], ['Wren', 'I was at a tree.', [['Tell her about the tree.', ['Maren', 'Yes. Yes, you were. Come here. Come here. Come here.']]]], ['', 'Nobody says anything to you for quite a while. Then Old Osk moves up, to make room by the fire.', ['I will sit down, then.']]]); busy = false;
      if (window.ELY_SOUND) window.ELY_SOUND.play('system'); await sys({ tag: 'Tutorial scenario #', title: 'Cleared', rows: [['Wren', 'home'], ['Reward', '+' + (g.xp || 0) + ' xp'], ['Failure', 'withdrawn']], note: 'The God of Games: I have taken the bad mark off your record. I did not know that could be done either.', btn: 'Close' }); X.world3d.tutorial.show(); ui().call('titles', {}, true);
    });
  }
  function heartTime(o) { var b = heart.bar; if (!b) return; b.classList.toggle('far', !o.near); b.querySelector('b').style.width = Math.max(0, 100 - o.left / 48 * 100) + '%'; b.querySelector('small').textContent = o.near ? 'Stay with her' : 'Go back to her'; }

  /* ───── things that happen ───── */
  async function fight(who, before) { if (busy) return; busy = true; if (before) await before(); if (who === 'stray') await teach('wolf', 'It gives itself away'); if (who === 'ent') await teach('ent', 'Read the ground'); busy = false; falls = falls || 0; var ok = await P.fight(who, ST.foe(me(), kit(), who, function () {})); if (!ok) setTimeout(function () { if (cur && who === 'stray') seen.stray = 0; }, 1500); }
  async function event(o) { if (!W || !P) { W = X.world3d.W; P = W && W.story; if (!P) return; }
    if (o.k === 'heart') return heart(); if (o.k === 'heart-time') return heartTime(o); if (o.k === 'heart-down') return say('Wren', ['Do not go to sleep.', 'Please get up. Please.'][o.n - 1] || 'Up.', 2200);
    if (o.k === 'wake-ent') { if (W.encounter || busy) return; fight('ent', function () { var kn = (kit().found || []).indexOf('shrine-edge') >= 0; return convo('Old Hollowbark', [
        ['Old Hollowbark', kn ? '…You knelt. Nobody kneels. What is it that you want, small one who kneels?' : '…Small. Loud. Another one.', [['There is a girl dying. I need one leaf.', 'They are always dying, the small things. It is most of what they do. …A girl, though.'], ['Give me a leaf, and I will let you sleep.', 'Everybody goes away again. That is not much of an offer.']]],
        ['Old Hollowbark', 'Not tonight. Put your nose up. Can you not smell the sky? I will not put a full soul underneath that sky.', [['What do you mean?', 'A cup with a hole in it does not run over. Mend the cup, and then stand it out in the rain. Think.'], ['She does not have another night.', 'No. And after tonight she may have far too many.']]],
        ['Old Hollowbark', kn ? 'But you are not going to go home. I can see that. I will not give it. And I will not try very hard to stop you.' : 'You do not understand, and you will not leave. Very well. I have been wrong before. Come and take it.', ['I am sorry about this.', 'For Wren, then.']]]); }); }
    else if (o.k === 'leaf') { seen.entdown = 0; var r = await finish('ent', seen.knelt ? 'Hidden piece: you knelt first.' : null); if (r) { enter('leaf'); says([['Old Hollowbark', 'It will fill her. That is what it does. ...Hide her from the sky.', 4200]]); } }
    else if (o.k === 'trail') { card(); if (o.n === 4) say('Wren', 'Can you hear it? It knows my name.', 2600); if (o.n === 6) say('', 'She is singing.', 1800); }
    else if (o.k === 'found') { if (cur !== 'storm' || busy) return; var r2 = await finish('storm', null, true); if (r2) { cur = 'wren'; P.set('wren'); met(); } }
  }
  async function met() { var pl = W.player; if (pl && !pl.dead) { pl.hp = Math.max(pl.hp, pl.maxHp * 0.7); if (!window.ELY_PHYS.turned(me())) pl.mp = Math.max(pl.mp, pl.maxMp * 0.7); } /* nobody meets her with nothing left */
    cur = 'wren'; card(); W.setObjective(null); await says([['Wren', 'You came! Look. Look how much of it there is.', 2600], ['Wren', 'It says I have room now. It says I have so much room.', 2900]]);
    P.change(async function () { say('', 'The leaf made her whole. The storm fills whatever is whole.', 4200); await wait(500); await sys({ tag: 'Tutorial scenario #', title: 'WREN', bad: 1, pics: 'wren', btn: K('Stand your ground (Enter)', 'Stand your ground') }); seen.wrenOn = 1; seen.quiet = Date.now(); fight('wren'); });
  }
  async function fought(r) { // the realm has judged a fight of the story's
    var who = { road: 'stray', ent: 'ent', wren: 'wren' }[cur], win = r.result === 'win';
    if (who === 'wren') { if (!seen.wrenOn) return; seen.wrenOn = 0; P.storm(0); var p = seen.wpos || P.FIELD; P.flee(p); await says([['Wren', 'I... I had a ribbon.', 2600]]); await wait(900); await says([['', 'She runs east, toward the great tree, faster than anything that size should run.', 3600]]);
      busy = false; var res = await finish('wren', null, true); if (!res) return; await sys({ tag: 'Tutorial scenario #', title: 'Failed', bad: 1, rows: [['Wren', 'alive'], ['Reward', got(res.got) || null]], note: 'The tutorial cannot continue. You have been released.', btn: 'Close' });
      await says([['The God of Games', 'I did not write that.', 2200], ['The God of Games', 'I want you to know that. The leaf, yes. The ent, yes. Somebody else moved that piece.', 4200]]);
      busy = true; var c = document.getElementById('curtain'); c.querySelector('p').textContent = 'You are out until dawn, calling her name. So is everyone.'; c.classList.remove('up'); await wait(4000); W.place(-214, 120, Math.PI); P.set('road2'); await wait(900); c.classList.add('up'); await wait(900);
      await convo('Maren', [
        ['Maren', 'I gave it to her. I put it on her tongue with my own hand.', [['It was my leaf. I brought it.', 'No. Do not you dare. You did what I asked you to do.'], ['You could not have known.', 'The old one knew, did he not? In the wood. …You do not have to tell me.']]],
        ['Maren', 'She stopped, though. When you had her. Osk saw. She stopped, and she knew something. Things that are only monsters do not stop.', [['She remembered the ribbon.', 'Then she is still in there.'], ['She ran. East, to the great tree.', 'She always did run to a tree, when she was in trouble.']]],
        ['Maren', 'There is one who keeps souls safe through a storm. Azarius, the dragon, up in the City. Ask him if it goes the other way. Ask him if one can come back.', [['I will ask him.', 'Take her ribbon. The good one. So that she knows it is you.', 'I will give it back to her.'], ['And if it cannot be undone?', 'Then you will come here, and you will tell me so yourself. But take her ribbon. In case.', 'I will bring her home.']]]
      ]); busy = false; enter('road2'); return; }
    if (!win) return; if (who === 'stray') { await wait(900); if (await finish('road')) { say('', 'Level ' + me().level + '. Your body is a little stronger than it was a minute ago.', 2600); await lesson(); enter('ent'); } } else if (who === 'ent') { seen.entdown = 1; await says([['Old Hollowbark', 'Stubborn. Good. She will need stubborn.', 2800]]); P.dropLeaf(); W.setObjective(null); card(); }
  }
  /* what a level is for (v28): said once, at the moment you have your first one */
  async function lesson() {
    var SYS = window.ELY_SYS, m = me(), sp = SYS.sp(m).free; if (sp < 1) return; busy = true;
    var go = await sys({ tag: 'Tutorial · Learn to level up', title: 'You are level ' + m.level, pics: 'level', rows: [['To spend', (sp * 5 + SYS.pointsFree(m)) + ' points']], btn: 'Spend them now', alt: 'Later' });
    if (go !== 'alt') { X.world3d.openStatus('grow'); await new Promise(function (r) { var t = setInterval(function () { var p = document.getElementById('panel'); if (!p || p.hidden) { clearInterval(t); r(); } }, 300); }); }
    busy = false;
  }
  async function azarius() {
    var i = (kit().story || {}).rank || {}; await convo('Azarius', [
      ['Azarius', 'You smell of a storm. Sit. Not there. That is my tail.', [['There is a girl. In Lastlight.', 'Full to the brim, and the sky open above her. Yes. I felt that one go.'], ['Are you the dragon?', 'What gave it away? …You have come about the child in Lastlight. I felt that one go.']]],
      ['Azarius', 'A storm does not make anything. It takes the soul that it finds, and it turns it up, and up. What you fought is Wren. All of her. Too much of her.', [['Can it be undone?', 'I have never seen it. I have also never seen anybody stand in front of one of them and make it stop, and you did that on your first day.'], ['I gave her the leaf.', 'You gave a dying child her life. The storm did the rest. Learn to tell those two apart, or you will be no use to her.']]],
      ['Azarius', 'Somebody would have to stand beside her in a storm, and take the weight of it off her. You could not. Not now. You would go up like paper.', [['Then tell me how to be able to.', 'By getting strong. It is very dull, and it works.'], ['Where is she?', 'At the Heart, where the great tree is. They all go there. She will keep. They keep for a very long time.']]],
      ['Azarius', 'When you are level ' + ST.STAND + ', go to the tree. Until then, start with the monks. Ilo is by the arrival stone, pretending that he was not waiting for you.', [['I will come back for her.', 'I know. That is why I did not say no.', 'Thank you.'], ['And if I am too slow?', 'Then she will wait. She has a good memory, and you have her ribbon.', 'I will not be slow.']]]]);
    var r = await finish('king', 'New goal: be able to stand in a storm. Wren is waiting at the Heart.'); if (r) { end(); X.world3d.tutorial.show(); }
  }
  function tick() { // things that begin because of where you are
    if (!cur || !W || busy) return; var p = W.player.pos, L = W.GEO ? W.GEO.LASTLIGHT : window.ELY_GEO.LASTLIGHT; if (W.encounter && cur === 'wren') seen.wpos = { x: W.encounter.foe.pos.x, z: W.encounter.foe.pos.z };
    if (cur === 'arms' && armed() && seen.swings >= 1 && !box) { cur = 'arms'; finish('arms', K('Q throws you aside. X raises your guard: do it just before a blow lands and you turn it away.', 'Roll throws you aside. Guard: raise it just before a blow lands and you turn it away.')).then(function (r) { if (r) { seen.stray = 0; enter('road'); } }); return; }
    if (cur === 'road' && !seen.drilled) { if (W.state.guard) seen.guarded = 1; if (seen.dodged && seen.guarded || Math.hypot(p.x - L.x, p.z - L.z) > 30) { seen.drilled = 1; if (seen.dodged && seen.guarded) says([['Dunstan', 'That will do. Now go. North, along the lamps. And if something is behind you, turn round.']]); } card(); }
    // the realm keeps the real place in the story; if this page has fallen behind it, it catches up by itself
    var real = ST.at(kit()); if (real && real !== cur && !W.encounter && !busy && !seen.talk && !box && !document.querySelector('.h-dialog:not([hidden])')) { seen.off = seen.off || Date.now(); if (Date.now() - seen.off > 6000 && ST.IDX[real] > ST.IDX[cur]) { seen.off = 0; if (real === 'storm' || real === 'wren') P.storm(1); return enter(real, true); } } else seen.off = 0;
    if (W.encounter || busy || box || W.player.dead) seen.quiet = Date.now(); // a fight that slipped away begins again
    if (Date.now() - (seen.quiet || 0) > 4500) { var fz = (kit().story || {}).f || {}; if (cur === 'road' && seen.stray) seen.stray = 0; if (cur === 'wren' && seen.wrenOn) { seen.quiet = Date.now(); if (fz.wren) return fought({ result: 'win' }); return fight('wren'); } }
    if (cur === 'road' && !W.encounter && !seen.stray && Math.hypot(p.x - L.x, p.z - L.z) > 34 && !box && !W.player.dead) { seen.stray = 1; seen.drilled = 1; if ((kit().story.f || {}).stray) { fought({ result: 'win' }); return; } fight('stray'); say('', 'Something steps onto the path. It has been following you since the village.', 2800); }
    if (cur === 'ent' && !W.encounter && (kit().story.f || {}).ent && !P.leafAt && !box && !busy) { seen.entdown = 1; P.dropLeaf(); }
    if (cur === 'ent' && !W.encounter && !busy && !box && !seen.entdown && !(kit().story.f || {}).ent && Date.now() - (seen.quiet || 0) > 7000) P.wakeAgain(); // he got away, or you did: he is asleep again
    if (cur === 'ent' && !seen.knelt && (kit().found || []).indexOf('shrine-edge') >= 0 && !box && !W.encounter) { seen.knelt = 1; sys({ tag: 'Hidden piece', title: 'You knelt first', note: 'The one who sleeps beside the shrine has noticed.', btn: false, ms: 3400 }); }
    if (cur === 'road2' && p.x < -350) arrive();
    if (!box) card();
  }
  function start(world, id, resumed) { W = world; P = W.story; if (!P) return; seen = {}; moves = {}; seen.wakeT = Date.now(); clearInterval(tm); tm = setInterval(tick, 700); enter(id, resumed); }

  var SP = { wake: [-214, 100, 0], arms: [-206, 122, 0], road: [-213, 116, Math.PI], ent: [-236, -84, Math.PI], leaf: [-213, 116, 0], storm: [-210, 131, 0], wren: [-256, 200, 0], road2: [-214, 118, Math.PI], king: [-480, 6, Math.PI] };
  window.ELY_STORYUI = {
    arming: function () { return !!W && cur === 'arms' && !!seen.dunstan && !armed(); }, // a phone has a button for the rack only now
    get active() { return !!cur; }, get at() { return cur; },
    pending: function () { var k = kit(); return !!(k.story && !ST.done(k)); },
    begin: async function (world) { var r = await ui().call('story', { go: 'begin' }, true); start(world, (r && r.at) || 'wake'); this.soon = false; if (!r) end(); },
    resume: function (world) { var id = ST.at(kit()), q = SP[id]; world.place(q[0], q[1], q[2]); start(world, id, true); },
    again: async function (world) { if (cur || world.encounter) return; ui().closePanel(); var r = await ui().call('story', { go: 'begin' }); if (!r) return; var q = SP.wake; world.place(q[0], q[1], q[2]); start(world, 'wake'); },
    talk: talk, event: event, fought: fought, azarius: function () { if (cur !== 'king') return false; azarius(); return true; },
    art: function (a) { if (cur === 'arms' && armed()) { moves[a.on] = 1; seen.swings = (seen.swings || 0) + 1; card(); } },
    /* anything you do with your body: a shot counts as a strike, and what Dunstan asks to see is ticked off as you do it */
    did: function (x) { if (cur === 'arms' && armed() && /^(use:arms|shoot|throw|hit)/.test(x)) { seen.swings = (seen.swings || 0) + 1; } if (cur === 'road' && !seen.drilled) { if (x === 'roll') seen.dodged = 1; if (/^(use:(block|brace|guard|arms-?guard)|blocked)/.test(x)) seen.guarded = 1; card(); } },
    fell: function () { if (!cur) return null; falls++; if (cur === 'wren') return { x: P.FIELD.x + 10, z: P.FIELD.z - 14 }; if (cur === 'ent') { setTimeout(function () { P.wakeAgain(); }, 3600); return { x: -230, z: -80 }; } if (cur === 'road') setTimeout(function () { seen.stray = 0; }, 6000); return { x: -213, z: 114 }; },
    dragon: function (o) { var L = { come: ['Twenty levels stand between you and ' + (o.foe || 'them') + '. Not in my City. Leave it, or lie down in it.', 'The dragon is coming. Run for the great stair.'], once: ['I see you. Out there it is your own business. Do not bring it home.'], left: ['Good. Come back when you are calmer.'], down: ['Get up. Go and do something kind.'], warned: ['He has gone back to his mountain.'], yours: ['Stay behind me.'] }[o.k]; if (!L) return;
      if (o.k === 'warned') return; say('Azarius', L[0], 4800); if (o.k === 'come') { ui().banner('Azarius', 'get out of the City, or go down in it', 'lose'); } },
    say: say, sys: sys, _seen: function () { return seen; }
  };
})();
