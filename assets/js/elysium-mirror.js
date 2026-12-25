/* Elysium: the mirror (v33). Your whole body and everything on it, with every choice drawn on you: you turn the figure round with a finger, and each picture is you with that one thing changed. */
(function () {
  'use strict';
  var D = window.ELY_DATA, LOOK = window.ELY_LOOK, mod = null;
  function h(tag, at) { var e = document.createElement(tag); for (var k in at || {}) { var v = at[k]; if (v == null || v === false) continue; if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'style') for (var s in v) e.style.setProperty(s, v[s]); else e.setAttribute(k, v === true ? '' : v); } for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c != null) e.append(c); }); return e; }
  function world() { return mod ? Promise.resolve(mod) : window.ELY_WORLD ? window.ELY_WORLD().then(function (m) { return (mod = m); }) : new Promise(function (r) { setTimeout(r, 80); }).then(world); }
  var WORD = { none: 'None', crop: 'Cropped', short: 'Short', fade: 'Flat top', slick: 'Swept back', curtain: 'Parted', curls: 'Curls', coils: 'Afro', locs: 'Locs', waves: 'Waves', long: 'Long', bob: 'Bob', braids: 'Braids', pony: 'Ponytail', bun: 'Bun', buns: 'Two buns', topknot: 'Topknot', mohawk: 'Mohawk', hood: 'Hood', stubble: 'Stubble', moustache: 'Moustache', goatee: 'Goatee', full: 'Full', braid: 'Braided',
    round: 'Round', almond: 'Almond', narrow: 'Narrow', sleepy: 'Sleepy', fierce: 'Fierce', glow: 'Glowing', soft: 'Resting', smile: 'Smile', grin: 'Grin', smirk: 'Smirk', frown: 'Frown', freckles: 'Freckles', scar: 'Scar', patches: 'Pale patches', lines: 'Cheek lines', dots: 'Brow dots', sigil: 'Sigil', paint: 'War paint', sleeves: 'Inked arms', trousers: 'Trousers', loose: 'Loose', tight: 'Fitted', shorts: 'Shorts', skirt: 'Skirt', boots: 'Boots', shoes: 'Shoes', sandals: 'Sandals', wraps: 'Wraps', bare: 'Bare', gloves: 'Gloves', half: 'Fingerless', bracers: 'Bracers', rings: 'Bangles', cape: 'Cape', scarf: 'Scarf', pack: 'Pack', circlet: 'Circlet', band: 'Headband', hoops: 'Hoops', glasses: 'Glasses', eyepatch: 'Eyepatch', mask: 'Mask', flower: 'Flower', straw: 'Straw hat', horns: 'Horns' };
  var SAY = { 'legs.long': 'Long skirt', 'back.short': 'Short cape', 'beard.none': 'Clean', 'hair.none': 'Bald', 'mark.none': 'Plain' };
  var DEF = { beard: 'none', mouth: 'soft', legs: 'trousers', feet: 'boots', hands: 'none', back: 'none', mark: 'none', acc: 'none', eyes: 'round', hair: 'none', outfit: 'monk' };
  var CLOTH = ['#1b1b2f', '#2a2f55', '#2f4bff', '#4fb3ff', '#1f3e4a', '#19b48a', '#3a4a30', '#b5e05a', '#ffc53d', '#ff8a3d', '#7a3b22', '#5e1d24', '#ff4b2b', '#8a2f4a', '#ff6bd6', '#7a5cff', '#2a2140', '#8a5a3a', '#4a3426', '#e9d3a8', '#c8c8d8', '#ffffff'];
  // [what it is called, kind, key, which side of you the pictures show]
  var TABS = { body: ['Body', 'body', [['Skin', 'col', 'skin'], ['', 'fig', 'body']]], face: ['Face', 'face', [['Eyes', 'pic', 'eyes', 'face'], ['Eye colour', 'col', 'eyeCol'], ['', 'fig', 'face'], ['Expression', 'pic', 'mouth', 'face'], ['Marks', 'pic', 'mark', 'face'], ['Mark colour', 'col', 'markCol']]],
    hair: ['Hair', 'hair', [['Hair', 'pic', 'hair', 'hair'], ['Hair colour', 'col', 'hairCol'], ['Beard', 'pic', 'beard', 'face']]],
    wear: ['Clothes', 'body', [['Outfit', 'pic', 'outfit', 'body'], ['Colour', 'col', 'outCol'], ['Trim', 'col', 'trim'], ['Legs', 'pic', 'legs', 'legs'], ['Leg colour', 'col', 'legCol'], ['Feet', 'pic', 'feet', 'feet'], ['Foot colour', 'col', 'footCol']]],
    more: ['Extras', 'body', [['Head', 'pic', 'acc', 'hair'], ['Head colour', 'col', 'accCol'], ['Hands', 'pic', 'hands', 'hands'], ['Hand colour', 'col', 'handCol'], ['Back', 'pic', 'back', 'back'], ['Back colour', 'col', 'backCol']]] };
  var ICON = { body: '<circle cx="12" cy="5" r="2.6"/><path d="M6.500 21l1.600-7L6 9.500h12L15.900 14l1.600 7M12 14.500V21M9 9.500v5h6v-5"/>', face: '<path d="M5.500 10c0-9 13-9 13 0 0 6-3 11-6.500 11S5.500 16 5.500 10Z"/><path d="M9 10.500h.01M15 10.500h.01M9.500 15.500c1.500 1.300 3.500 1.300 5 0"/>', hair: '<path d="M4.500 14C3 3 21 3 19.500 14M7 21c-2-3-2-6-1-9 5 0 8-1.500 9-4 .500 2 2 3.500 3 4 1 3 .800 6-1 9"/>', wear: '<path d="M8 3 3 7l2.500 4L7 10v11h10V10l1.500 1L21 7l-5-4c-1 3-7 3-8 0Z"/>', more: '<path d="M2 16h20M6 16c0-12 12-12 12 0M6 13h12"/>',
    back: '<path d="M12 4a2.600 2.600 0 1 0 .01 0M7 10h10l1.500 11h-13ZM12 10v11"/>', walk: '<circle cx="13" cy="4" r="2.200"/><path d="M12 8l-1 6 4 3 1 5M11 14l-3 7M12 8l4 3 3-1M12 8l-4 2-1 4"/>', dice: '<path d="M4 4h16v16H4ZM8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01"/>', undo: '<path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9"/>' };
  function icon(k) { var s = h('span', { class: 'mir-i', 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>'; return s; }
  function fig(L, key) { var n = key === 'body' ? 12 : 10, s = L[key]; return typeof s === 'string' && s.length === n ? s : '444444444444'.slice(0, n); }
  function put(L, key, i, v) { var s = fig(L, key); return s.slice(0, i) + v + s.slice(i + 1); }
  var SIDE = { legs: 'legs', feet: 'feet', hands: 'hands', back: 'back', acc: 'hair', hair: 'hair', beard: 'face', outfit: 'body', mouth: 'face', eyes: 'face', legCol: 'legs', footCol: 'feet', handCol: 'hands', backCol: 'back', accCol: 'hair', outCol: 'body', trim: 'body', hairCol: 'hair', eyeCol: 'face', skin: 'body' };

  /* state: { look, species }; opts: { owned, craft(o), onchange(look), main, off, god } */
  function editor(state, opts) {
    var tab = 'body', D3 = null, past = [], tm = 0, pics = [], canvas = h('canvas', { class: 'mir-c', 'aria-label': 'You. Drag to turn round.', role: 'img' }), stage = h('div', { class: 'mir-d' }, canvas), list = h('div', { class: 'mir-l' }), nav = h('div', { class: 'mir-t', role: 'tablist' }), dead = false;
    var L = function () { return state.look; };
    function keep() { past.push(JSON.stringify(state.look)); if (past.length > 60) past.shift(); undo.disabled = false; }
    function show(side) { if (D3) D3.look(side); }
    function wear() { if (D3) D3.set(state.look); if (opts.onchange) opts.onchange(state.look); }
    function set(key, v, side) { if (state.look[key] === v) return; keep(); state.look[key] = v; wear(); if (side) show(side); marks(); soon(key); }
    function marks() { pics.forEach(function (p) { p.on(); }); }
    function soon(skip) { clearTimeout(tm); tm = setTimeout(function () { snap(skip); }, 160); } // the other pictures catch up a moment later
    function snap(skip) { if (!mod) return; pics.forEach(function (p) { if (p.c && p.key !== skip) mod.thumb(Object.assign({}, L(), p.with()), state.species, p.side, p.c); }); }
    function cv(w, hh) { var c = h('canvas', { width: w * 2, height: hh * 2, 'aria-hidden': 'true' }); c.style.width = w + 'px'; c.style.height = hh + 'px'; return c; }
    function rowPic(name, key, side) {
      var opt = key === 'outfit' ? D.look.outfit : D.look[key === 'mark' ? 'marks' : key].map(function (x) { return { id: x, name: SAY[key + '.' + x] || WORD[x] || x }; });
      return h('div', { class: 'mir-r' }, h('b', null, name), h('div', { class: 'mir-p ' + side }, opt.map(function (o) {
        var mine = !o.cost || (opts.owned || []).indexOf(o.id) >= 0, c = side === 'body' || side === 'back' ? cv(58, 98) : side === 'legs' ? cv(62, 78) : cv(66, 66), s = key === 'mark' && o.id === 'sleeves' ? 'torso' : side;
        var b = h('button', { type: 'button', class: 'mir-b' + (mine ? '' : ' locked'), title: mine ? null : 'Made by the Tailor from ' + cost(o), onclick: function () { if (!mine) { if (opts.craft) opts.craft(o); else say('The Tailor in the City makes this one, from ' + cost(o) + '.'); return; } set(key, o.id, key === 'mark' && o.id === 'sleeves' ? 'torso' : SIDE[key]); } }, c, h('span', null, o.name), mine ? null : h('small', null, cost(o)));
        var w = {}; w[key] = o.id; if (key === 'mark' && o.id === 'sleeves') w.outfit = 'vest'; pics.push({ c: c, key: key, side: s, with: function () { return w; }, on: function () { var on = (L()[key] || DEF[key]) === o.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }); return b; })));
    }
    function cost(o) { return Object.keys(o.cost).map(function (m) { return o.cost[m] + ' ' + m; }).join(', '); }
    var note = h('p', { class: 'mir-n', role: 'status' }), nt = 0; function say(t) { note.textContent = t; clearTimeout(nt); nt = setTimeout(function () { note.textContent = ''; }, 4500); }
    function rowCol(name, key) {
      var base = key === 'skin' ? (D.look.skin[state.species] || []).concat(D.look.skin.common) : key === 'hairCol' ? LOOK.HAIRC : key === 'eyeCol' ? LOOK.EYEC.concat(['#ffffff', '#ff6bd6', '#4fd6c4']) : CLOTH, box = h('div', { class: 'mir-s' }), any = h('input', { type: 'color', 'aria-label': name + ': any colour', title: 'Any colour' }), held = false;
      base.forEach(function (c) { var b = h('button', { type: 'button', class: 'sw', style: { '--c': c }, 'aria-label': name + ' ' + c, onclick: function () { set(key, c, SIDE[key]); } }); box.append(b); pics.push({ key: key, on: function () { b.classList.toggle('on', String(L()[key] || '').toLowerCase() === c.toLowerCase()); } }); });
      any.addEventListener('input', function () { if (!held) { keep(); held = true; } state.look[key] = any.value; wear(); marks(); soon(); }); any.addEventListener('change', function () { held = false; }); box.append(h('label', { class: 'mir-any' }, any)); pics.push({ key: key, on: function () { if (/^#[0-9a-f]{6}$/i.test(L()[key] || '')) any.value = L()[key]; } });
      return h('div', { class: 'mir-r' }, h('b', null, name), box);
    }
    function rowFig(key) {
      var K = key === 'body' ? D.look.shape : D.look.features, small = { face: 'face', shoulder: 'torso', chest: 'torso', waist: 'torso', hip: 'torso', arm: 'torso', neck: 'torso', head: 'torso', thigh: 'legs' };
      return h('div', { class: 'mir-f' }, K.map(function (k, i) { var side = key === 'face' ? 'face' : small[k[0]] || 'body', tall = side === 'body', a = tall ? cv(34, 58) : cv(46, 46), z = tall ? cv(34, 58) : cv(46, 46), held = false, r = h('input', { type: 'range', min: 0, max: 8, step: 1, 'aria-label': k[1] });
        r.addEventListener('input', function () { if (!held) { keep(); held = true; show(key === 'face' ? 'face' : side === 'torso' || side === 'legs' ? side : 'body'); } state.look[key] = put(L(), key, i, r.value); wear(); }); r.addEventListener('change', function () { held = false; soon(); });
        var w = function (v) { return function () { var o = {}; o[key] = put(L(), key, i, v); return o; }; }; pics.push({ c: a, key: key + i, side: side, with: w(0), on: function () { r.value = fig(L(), key).charAt(i); } }, { c: z, key: key + i, side: side, with: w(8), on: function () {} });
        return h('div', { class: 'mir-g' }, h('b', null, k[1]), h('div', null, h('button', { type: 'button', tabindex: -1, 'aria-hidden': 'true', onclick: function () { step(-1); } }, a), r, h('button', { type: 'button', tabindex: -1, 'aria-hidden': 'true', onclick: function () { step(1); } }, z))); function step(d) { var v = Math.max(0, Math.min(8, +fig(L(), key).charAt(i) + d)); set(key, put(L(), key, i, v), side); } }));
    }
    function draw() { // one page of choices
      pics = []; list.innerHTML = ''; nav.innerHTML = ''; Object.keys(TABS).forEach(function (t) { nav.append(h('button', { type: 'button', role: 'tab', 'aria-selected': t === tab ? 'true' : 'false', class: t === tab ? 'on' : '', onclick: function () { tab = t; draw(); show(TABS[t][1]); list.scrollTop = 0; } }, icon(t), h('span', null, TABS[t][0]))); });
      TABS[tab][2].forEach(function (r) { list.append(r[1] === 'pic' ? rowPic(r[0], r[2], r[3]) : r[1] === 'col' ? rowCol(r[0], r[2]) : rowFig(r[2])); }); marks(); snap();
    }
    function all(look) { state.look = look; wear(); draw(); }
    var undo = h('button', { type: 'button', class: 'mir-v', title: 'Undo', 'aria-label': 'Undo', disabled: true, onclick: function () { var p = past.pop(); undo.disabled = !past.length; if (p) all(JSON.parse(p)); } }, icon('undo'));
    var walk = h('button', { type: 'button', class: 'mir-v', title: 'Walk', 'aria-label': 'Walk', 'aria-pressed': 'false', onclick: function () { if (!D3) return; var on = D3.walk(); walk.classList.toggle('on', on); walk.setAttribute('aria-pressed', on); } }, icon('walk'));
    function eye(side, ic, name) { return h('button', { type: 'button', class: 'mir-v', title: name, 'aria-label': name, onclick: function () { show(side); } }, icon(ic)); }
    stage.append(h('div', { class: 'mir-a' }, eye('front', 'body', 'All of you'), eye('face', 'face', 'Your face'), eye('back', 'back', 'Your back'), walk), h('div', { class: 'mir-a r' }, undo, h('button', { type: 'button', class: 'mir-v', title: 'Somebody else', 'aria-label': 'Random look', onclick: function () { keep(); var r = LOOK.any(state.species), o = L().outfit, had = D.look.outfit.filter(function (x) { return x.id === o; })[0]; r.hab = L().hab || r.hab; if (had && had.cost && Math.random() < 0.5) r.outfit = o; all(r); } }, icon('dice'))));
    var el = h('div', { class: 'mir' }, stage, h('div', { class: 'mir-w' }, nav, list, note)); draw();
    world().then(function (m) { if (dead) return; try { D3 = m.doll(canvas, state.look, state.species, { god: opts.god, main: opts.main, off: opts.off }); show(TABS[tab][1]); } catch (e) { var s = h('div', { class: 'mir-flat' }); s.innerHTML = LOOK.svg(state.look, state.species, { size: 220, alias: 'preview' }); canvas.replaceWith(s); } snap(); });
    return { el: el, redraw: draw, get doll() { return D3; }, close: function () { dead = true; if (D3) D3.dispose(); } };
  }
  /* a still picture of a whole person, for a page that only wants to show them */
  function still(look, species, w, hh, side) { var c = h('canvas', { width: w * 2, height: hh * 2, 'aria-hidden': 'true' }); c.style.width = w + 'px'; c.style.height = hh + 'px'; world().then(function (m) { m.thumb(look, species, side || 'body', c); }).catch(function () {}); return c; }
  /* one figure you can turn round, and nothing to choose */
  function figure(look, species, o) { var c = h('canvas', { class: 'mir-c', role: 'img', 'aria-label': 'You. Drag to turn round.' }); world().then(function (m) { m.doll(c, look, species, o || {}); }).catch(function () { c.remove(); }); return c; }
  window.ELY_MIRROR = { editor: editor, still: still, figure: figure };
})();
