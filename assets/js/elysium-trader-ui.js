/* Pell's stall: the haggling panel. Opened by elysium-shell.js when you talk to the trader (talk('trader')),
   which hands it the shell's helpers. Every price comes from the realm (elysium-trade.js, on the server when online);
   this page only shows them, and lends Pell a voice: the server's model line when there is one, else, now and then,
   a keyless model asked from the browser, else his scripted lines, which always come first. */
(function () {
  'use strict';
  var TR = function () { return window.ELY_TRADE; };
  var S = null, root = null, st = { item: null, qty: 1, side: 'buy', res: null, line: '', voice: 'scripted', turn: 0 };
  var VOICE_URL = 'https://text.pollinations.ai/openai', VOICE_GAP = 45e3, VOICE_MS = 6000, lastVoice = 0;
  var voiceOn = function () { try { return localStorage.getItem('ely.pellVoice') !== 'off'; } catch (e) { return true; } };
  var MOOD_WORD = { calm: 'calm', pleased: 'pleased', wary: 'wary', stubborn: 'stubborn', sweating: 'sweating', sad: 'sad', desperate: 'desperate', weeping: 'weeping', deal: 'pleased' };
  var LADDER = ['calm', 'wary', 'stubborn', 'sweating', 'sad', 'desperate', 'weeping'];

  function me() { return S.me(); }
  function kit() { return (me() && me().kit) || {}; }
  function h() { return S.h.apply(null, arguments); }
  function n(x) { return x == null ? '—' : String(x); }

  /* ───── his face: one small drawing per mood ───── */
  function face(mood) {
    var m = mood || 'calm', mouth = {
      calm: 'M15 29 Q24 35 33 29', pleased: 'M14 27 Q24 39 34 27', deal: 'M14 27 Q24 39 34 27', wary: 'M16 31 L32 30', stubborn: 'M16 32 Q24 29 32 32',
      sweating: 'M16 32 Q20 29 24 32 Q28 35 32 31', sad: 'M16 33 Q24 29 32 33', desperate: 'M15 34 Q19 29 24 32 Q29 29 33 34', weeping: 'M15 34 Q24 26 33 34', tired: 'M18 31 Q24 32 30 31' }[m] || 'M16 31 L32 30';
    var eyes = m === 'tired' ? '<path d="M14 20 h7 M27 20 h7" stroke="#2a1c14" stroke-width="2"/>' : '<circle cx="17.5" cy="20" r="2.2" fill="#2a1c14"/><circle cx="30.5" cy="20" r="2.2" fill="#2a1c14"/>';
    var brows = m === 'weeping' || m === 'sweating' || m === 'sad' || m === 'desperate' ? '<path d="M13 16 L21 13 M35 16 L27 13" stroke="#2a1c14" stroke-width="2"/>' : m === 'stubborn' ? '<path d="M13 15 h8 M27 15 h8" stroke="#2a1c14" stroke-width="2"/>' : '';
    var extra = m === 'sweating' ? '<path class="drop" d="M38 9 q3 5 0 7 q-3 -2 0 -7z" fill="#8fd3ff"/><path class="drop d2" d="M9 12 q2.4 4 0 5.6 q-2.4 -1.6 0 -5.6z" fill="#8fd3ff"/>' :
      m === 'sad' ? '<path class="tear" d="M16 23 q-0.5 4 0 6" stroke="#8fd3ff" stroke-width="2" fill="none"/>' :
      m === 'weeping' || m === 'desperate' ? '<path class="tear" d="M16 23 q-1 8 0 14" stroke="#8fd3ff" stroke-width="2.4" fill="none"/><path class="tear t2" d="M32 23 q1 8 0 14" stroke="#8fd3ff" stroke-width="2.4" fill="none"/>' :
      '';
    return '<svg viewBox="0 0 48 48" class="tr-face m-' + m + '" aria-hidden="true"><circle cx="24" cy="25" r="18" fill="#e0a878" stroke="#6b3a1e" stroke-width="1.5"/>' +
      '<path d="M7 19 Q10 4 24 5 Q38 4 41 19 Q36 11 24 11 Q12 11 7 19z" fill="#6b3a1e"/>' + brows + eyes +
      '<path d="' + mouth + '" stroke="#5a2418" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="27" r="1" fill="#b06b4a"/><circle cx="36" cy="27" r="1" fill="#b06b4a"/>' + extra + '</svg>';
  }

  /* ───── his voice ───── */
  function say(line, voice) {
    st.line = line; st.voice = voice || 'scripted';
    var b = root && root.querySelector('.tr-line'); if (!b) return;
    b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    paint(b.querySelector('q'), line);
    var t = root.querySelector('.tr-voice'); if (t) t.textContent = st.voice === 'scripted' ? 'scripted' : 'voiced by ' + st.voice;
  }
  function paint(q, line) {
    var esc = String(line).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    q.innerHTML = esc.replace(/\*([^*]{1,80})\*/g, '<i>$1</i>'); // *sobs* is something he does
    q.classList.toggle('act', /^\*[^*]+\*\s*(\(\d+s\))?$/.test(line)); // a line that is all action is not in quotes
  }
  function voice(talk, turn) { // the browser asks a keyless model, at most once every 45 s; his scripted line is already showing
    var T = TR(); if (!talk || !voiceOn() || !T || !window.fetch || Date.now() - lastVoice < VOICE_GAP) return;
    lastVoice = Date.now();
    var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, VOICE_MS);
    fetch(VOICE_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ model: 'openai-fast', messages: T.prompt(talk), max_tokens: 120 }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var line = j && j.choices && j.choices[0] && j.choices[0].message && T.cleanLine(j.choices[0].message.content, talk);
        if (line && turn === st.turn && root && root.isConnected) say(line, 'a model');
      })
      .catch(function () { /* no network, rate-limited or slow: the scripted line stands */ })
      .then(function () { clearTimeout(timer); });
  }
  function heard(res) { // a response from the realm: show his line now, perhaps a better one in a moment
    st.res = res; st.turn++;
    if (res.h) { st.item = res.h.item; st.qty = res.h.qty; st.side = res.h.side; }
    draw();
    if (res.line) say(res.line, 'the realm');
    else { say(res.say || '…', 'scripted'); voice(res.talk, st.turn); }
  }

  /* ───── the realm ───── */
  async function act(action, args) {
    var r = await S.call(action, args || {}); if (!r) { draw(); return null; }
    heard(r);
    if (r.event === 'deal' || r.event === 'buy' || r.event === 'sell') {
      S.banner(r.event === 'sell' || (r.event === 'deal' && r.gave) ? 'Sold' : 'Bought', (r.talk && r.talk.lot || '') + ' for ' + r.price + ' manicules', 'win');
    }
    return r;
  }
  function lotNow() { var T = TR(), c = me(); if (!st.item) return null; return { item: st.item, qty: st.qty, side: st.side, list: T.listPrice(c, st.item, st.qty, st.side), name: T.nameOf(c, st.item), lot: T.lotName(c, st.item, st.qty), unit: T.unitOf(st.item) }; }
  function live() { var hg = kit().haggle; return hg && st.item && hg.item === st.item && hg.qty === st.qty && hg.side === st.side ? hg : null; }
  function choose(item, side, qty) {
    st.item = item; st.side = side; st.qty = qty;
    var hg = live();
    if (hg) heard({ event: 'back', mood: hg.mood, h: TR().view(me(), hg), say: TR().say({ event: 'back', side: side, lot: TR().lotName(me(), item, qty), item: TR().nameOf(me(), item), ask: hg.ask, seed: hg.at + 'b' }) });
    else act('haggle', { item: item, qty: qty, side: side });
  }

  /* ───── the panel ───── */
  function row(x, side) {
    var on = st.item === x.id && st.side === side;
    return h('button', { type: 'button', class: 'tr-row' + (on ? ' on' : ''), title: x.note || '', onclick: function () { choose(x.id, side, side === 'buy' ? (x.unit === 'pc' ? 1 : Math.min(10, x.max)) : Math.min(x.have, 10)); } },
      h('span', { class: 'tr-nm' }, x.name, x.equipped ? h('small', null, ' · in hand') : null, side === 'sell' && !x.item ? h('small', null, ' · ' + x.have + (x.unit === 'kg' ? ' kg' : '')) : null),
      h('span', { class: 'tr-pr' }, n(x.each), h('small', null, x.unit === 'kg' ? ' /kg' : x.unit === 'pc' ? ' each' : ' each')));
  }
  function draw() {
    if (!root) return;
    var T = TR(), c = me(), k = kit(), res = st.res || {}, lot = lotNow(), hg = live(), now = Date.now();
    var mood = res.mood || (hg && hg.mood) || 'calm';
    var ask = hg ? hg.ask : lot ? lot.list : null, rounds = hg ? hg.rounds : 0;
    root.innerHTML = '';
    // Pell, his face, his line
    var por = window.ELY_PORTRAIT3D ? window.ELY_PORTRAIT3D({ alias: 'Pell', species: 'Human', kit: { look: T.TRADER.look } }, 96) : null;
    var ladder = h('div', { class: 'tr-ladder', title: 'how close he is to weeping' }, LADDER.map(function (m) { return h('span', { class: m === mood || (m === 'calm' && (mood === 'pleased' || mood === 'deal')) ? 'on m-' + m : 'm-' + m }, m); }));
    var head = h('div', { class: 'tr-who' }, por ? h('div', { class: 'tr-por' }, por) : null,
      h('div', { class: 'tr-id' }, h('b', null, T.TRADER.name), h('small', null, T.TRADER.title + ' · stall on the well plaza'),
        h('div', { class: 'tr-mood' }, faceBox(mood), h('em', { class: 'm-' + mood }, MOOD_WORD[mood] || mood), rounds ? h('small', null, ' · round ' + rounds) : null), ladder));
    var bubble = h('div', { class: 'tr-line in' + (mood === 'weeping' || mood === 'desperate' ? ' wet' : mood === 'sad' ? ' sad' : '') }, (function () { var q = h('q'); paint(q, st.line || '…'); return q; })(), h('small', { class: 'tr-voice' }, st.voice === 'scripted' ? 'scripted' : 'voiced by ' + st.voice));
    // the desk
    var desk;
    if (!lot) desk = h('p', { class: 'note' }, 'Choose something from his wares or your goods to start haggling.');
    else {
      var qty = h('input', { type: 'number', min: 1, max: st.side === 'sell' ? sellMax(lot.item) : lot.unit === 'pc' ? 5 : T.MAX_QTY, value: st.qty, class: 'tr-qty', 'aria-label': 'Quantity',
        onchange: function () { var v = Math.max(1, Math.min(+qty.max, Math.floor(+qty.value) || 1)); if (v !== st.qty) { st.qty = v; st.res = null; draw(); } } });
      var offer = h('input', { type: 'number', min: 0, class: 'tr-offer', placeholder: String(ask != null ? Math.max(0, Math.round(ask * (st.side === 'buy' ? 0.8 : 1.25))) : ''), 'aria-label': 'Your offer, in manicules' });
      var words = h('input', { maxlength: 160, class: 'tr-say', placeholder: 'what you say (optional): be kind, he has eleven children' });
      [qty, offer, words].forEach(function (el) { el.addEventListener('keydown', function (e) { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter' && el !== qty) { e.preventDefault(); doOffer(); } }); });
      var busy = false;
      async function doOffer() { if (busy) return; var o = offer.value === '' ? null : Math.floor(+offer.value); if (o == null || !(o >= 0)) { offer.focus(); return; } busy = true; await act('haggle', { item: lot.item, qty: st.qty, side: st.side, offer: o, text: words.value.trim() }); busy = false; }
      var lotLine = h('p', { class: 'tr-lot' }, st.side === 'buy' ? 'You buy ' : 'You sell ', h('b', null, lot.lot), st.side === 'buy' ? '' : ' to him');
      var priceBox = h('div', { class: 'tr-price' }, h('small', null, st.side === 'buy' ? 'his price' : 'he pays'), h('b', null, n(ask)), h('small', null, 'manicules' + (hg ? '' : ' (list)')));
      desk = h('div', { class: 'tr-desk' }, lotLine,
        h('div', { class: 'tr-nums' }, priceBox,
          h('label', null, h('small', null, lot.unit === 'kg' ? 'kilograms' : 'how many'), qty),
          h('label', null, h('small', null, 'your offer (total)'), offer)),
        words,
        h('div', { class: 'tr-btns' },
          h('button', { type: 'button', class: 'btn', onclick: doOffer }, 'Offer'),
          h('button', { type: 'button', class: 'btn big', disabled: !hg || (st.side === 'buy' && (c.manicules || 0) < ask), title: hg ? '' : 'Haggle first, or pay his list price', onclick: function () { act('deal'); } }, 'Deal' + (hg ? ' at ' + ask : '')),
          h('button', { type: 'button', class: 'btn ghost', disabled: lot.list == null || lot.list == null || (st.side === 'buy' && (c.manicules || 0) < lot.list), onclick: function () { act(st.side, { item: lot.item, qty: st.qty }); } }, (st.side === 'buy' ? 'Pay list ' : 'Take list ') + n(lot.list)),
          h('button', { type: 'button', class: 'btn ghost', onclick: function () { act('walkAway').then(function () { st.item = null; draw(); }); } }, 'Walk away')),
        h('p', { class: 'note' }, st.side === 'buy' ? 'Offer a total for the lot and keep at it: he comes down every round, all the way to nothing if you are patient. Below what it cost him he comes down slowly, and his family suffers loudly. Kind or pitiful words soften him; rudeness costs.' : 'Ask a total for the lot and keep at it: he goes up every round, up to what it is worth. Past what he can sell it on for, he comes up slowly and weeps. Kind words soften him; rudeness costs.'));
    }
    var hist = (k.trade && k.trade.hist) || [];
    var histLine = h('p', { class: 'tr-hist' }, hist.length ? ['Last deals: '].concat(hist.slice(0, 3).map(function (x, i) { return (i ? ' · ' : '') + (x.side === 'buy' ? 'bought ' : 'sold ') + T.lotName(c, x.item, x.qty).replace(/^the item:\S+$/, x.name) + ' for ' + x.price; })).join('') : 'No deals yet. He remembers every one.');
    var pell = h('section', { class: 'card tr-pell' }, head, bubble, desk, histLine,
      h('p', { class: 'tr-foot' }, h('span', null, 'Purse: ', h('b', null, String(c.manicules || 0)), ' manicules'),
        h('button', { type: 'button', class: 'linkish', title: 'When on, Pell sometimes speaks through a free language model (text.pollinations.ai); his prices never change.', onclick: function () { try { localStorage.setItem('ely.pellVoice', voiceOn() ? 'off' : 'on'); } catch (e) {} draw(); } }, voiceOn() ? 'model voice: on' : 'model voice: off')));
    var wares = h('section', { class: 'card tr-list' }, h('h3', null, 'His wares'), T.stock(c).map(function (x) { return row(x, 'buy'); }));
    var mine = T.sellables(c);
    var goods = h('section', { class: 'card tr-list' }, h('h3', null, 'Your goods'), mine.length ? mine.map(function (x) { return row(x, 'sell'); }) : h('p', { class: 'note' }, 'Nothing he would buy. Bring him materials, finds or forged pieces.'));
    root.append(pell, h('div', { class: 'tr-lists' }, wares, goods));
  }
  function faceBox(m) { var el = h('span', { class: 'tr-facebox' }); el.innerHTML = face(m); return el; }
  function sellMax(id) { var k = kit(); return /^item:/.test(id) ? 1 : Math.min(TR().MAX_QTY, (k.mats || {})[id] | 0); }

  function css() {
    if (document.getElementById('ely-trade-css')) return;
    var s = document.createElement('style'); s.id = 'ely-trade-css';
    s.textContent = [
      '.tr{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px;align-items:start}',
      '.tr-who{display:flex;gap:14px;align-items:center}.tr-por img{display:block;width:96px;height:auto;border:1px solid var(--hair);background:rgba(0,0,0,.25)}',
      '.tr-id b{display:block;font-family:var(--disp);font-size:24px;color:var(--gold2);letter-spacing:.04em}.tr-id>small{color:var(--mute);font-size:13px}',
      '.tr-mood{display:flex;align-items:center;gap:8px;margin-top:6px}.tr-mood em{font-family:var(--disp);font-size:17px;font-style:italic;color:var(--bone)}.tr-mood>small{color:var(--mute)}',
      '.tr-facebox svg{width:44px;height:44px;display:block}.tr-face .tear{stroke-dasharray:4 3;animation:trtear .7s linear infinite}.tr-face .t2{animation-delay:.35s}.tr-face .drop{animation:trdrop 1.4s ease-in infinite}.tr-face .d2{animation-delay:.6s}',
      '@keyframes trtear{to{stroke-dashoffset:-14}}@keyframes trdrop{0%{transform:translateY(0);opacity:1}100%{transform:translateY(10px);opacity:0}}',
      '.tr-mood em.m-weeping,.tr-mood em.m-desperate,.tr-mood em.m-sad{color:#8fd3ff}.tr-mood em.m-sweating{color:#ffc26b}.tr-mood em.m-pleased,.tr-mood em.m-deal{color:var(--jade)}',
      '.tr-id{min-width:0}.tr-ladder{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}.tr-ladder span{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;padding:1px 6px;border:1px solid var(--hair);color:var(--mute);opacity:.6}.tr-ladder span.on{opacity:1;color:#1a1208;background:var(--gold2);border-color:var(--gold2)}.tr-ladder span.on.m-weeping,.tr-ladder span.on.m-desperate,.tr-ladder span.on.m-sad{background:#8fd3ff;border-color:#8fd3ff}.tr-ladder span.on.m-sweating{background:#ffc26b}',
      '.tr-line{position:relative;margin:14px 0 12px;padding:12px 16px 10px;background:rgba(233,182,92,.06);border:1px solid rgba(233,182,92,.35);border-radius:2px}',
      '.tr-line:before{content:"";position:absolute;left:34px;top:-7px;width:12px;height:12px;background:#1d1729;border-left:1px solid rgba(233,182,92,.35);border-top:1px solid rgba(233,182,92,.35);transform:rotate(45deg)}',
      '.tr-line q{display:block;font-family:var(--disp);font-size:20px;line-height:1.35;color:#efe3ca;quotes:"\\201C" "\\201D"}.tr-line.in q{animation:trin .35s ease-out}',
      '.tr-line q i{color:#bfe6ff;font-style:italic}.tr-line q.act{quotes:none;font-style:italic;color:var(--mute)}.tr-line q.act i{color:var(--mute)}',
      '.tr-line.sad{border-color:rgba(143,211,255,.3)}.tr-line.wet{border-color:rgba(143,211,255,.45);background:rgba(143,211,255,.05)}',
      '@keyframes trin{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
      '.tr-voice{display:block;text-align:right;color:var(--mute);font-size:11px;letter-spacing:.14em;text-transform:uppercase;margin-top:4px}',
      '.tr-lot{margin:4px 0 8px;color:var(--mute)}.tr-lot b{color:var(--bone);font-weight:500}',
      '.tr-nums{display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap;margin-bottom:8px}.tr-nums label{display:flex;flex-direction:column;gap:3px}.tr-nums small,.tr-price small{color:var(--mute);font-size:12px;letter-spacing:.1em;text-transform:uppercase}',
      '.tr-price{display:flex;flex-direction:column;min-width:110px}.tr-price b{font-family:var(--disp);font-size:38px;line-height:1;color:var(--gold2)}',
      '.tr-nums input{width:110px;font-size:18px}.tr-say{width:100%;margin:2px 0 10px}',
      '.tr-btns{display:flex;gap:8px;flex-wrap:wrap}.tr-btns .btn{padding:8px 14px;font-size:14px}',
      '.tr-hist{color:var(--mute);font-size:13.5px;margin:12px 0 4px;font-style:italic}',
      '.tr-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0 0;font-size:14px;color:var(--mute)}.tr-foot b{color:var(--gold2)}',
      '.tr-lists{display:grid;gap:14px}.tr-list h3{margin-top:0}',
      '.tr-row{display:flex;width:100%;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 10px;margin:0 0 4px;background:transparent;border:1px solid transparent;color:var(--bone);text-align:left;font:inherit;cursor:pointer}',
      '.tr-row:hover{border-color:var(--hair);background:rgba(233,182,92,.05)}.tr-row.on{border-color:var(--gold2);background:rgba(233,182,92,.1)}',
      '.tr-nm{font-family:var(--disp);font-size:18px}.tr-nm small,.tr-pr small{color:var(--mute);font-size:12.5px}.tr-pr{color:var(--gold2);white-space:nowrap}',
      '@media (max-width:760px){.tr{grid-template-columns:1fr}.tr>*{min-width:0}.tr-ladder span{font-size:9.5px;padding:1px 4px;letter-spacing:.06em}.tr-say{font-size:15px}.tr-por img{width:72px}.tr-line q{font-size:18px}.tr-price b{font-size:30px}.tr-nums input{width:90px}.tr-btns .btn{flex:1 1 40%}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  window.ELY_TRADER = {
    open: function (shell) {
      S = shell; css();
      var T = TR(); if (!T) return S.toast('The stall is shuttered today.');
      root = h('div', { class: 'tr' });
      S.openPanel('trade', 'Pell’s stall', null, null, root);
      var k = kit(), hg = k.haggle, now = Date.now();
      st.res = null; st.turn++;
      if (hg && T.value(/^item:/.test(hg.item) ? 'item' : 'mat', /^item:/.test(hg.item) ? hg.item.slice(5) : hg.item, me()) != null) {
        st.item = hg.item; st.qty = hg.qty; st.side = hg.side; draw();
        say(T.say({ event: 'back', side: hg.side, lot: T.lotName(me(), hg.item, hg.qty), item: T.nameOf(me(), hg.item), ask: hg.ask, seed: hg.at + 'b' }));
      } else {
        st.item = null; draw();
        say(T.say({ event: 'greet', seed: String(Math.floor(now / 60000)) }));
      }
    },
    _state: st
  };
})();
