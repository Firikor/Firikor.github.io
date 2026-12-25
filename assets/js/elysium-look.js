/* Elysium portraits: flat colour, ink outlines, a green natural habitat behind. Returns SVG strings. */
(function (root) {
  'use strict';
  var D = root.ELY_DATA, INK = '#1b1b2f';
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pick(a, n) { return a[n % a.length]; }
  function shade(hex, k) { // k<1 darker, >1 lighter
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    var f = function (x) { return Math.max(0, Math.min(255, Math.round(k < 1 ? x * k : x + (255 - x) * (k - 1)))); };
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  var HAIRC = ['#1b1b2f', '#3d2a1e', '#6b4226', '#a0522d', '#d9a441', '#f3e3b3', '#c8c8d8', '#ffffff', '#ff6b3d', '#7a5cff', '#19b48a', '#ff6bd6'];
  var EYEC = ['#3d2a1e', '#4fb3ff', '#19b48a', '#8a5a3a', '#7a5cff', '#ffc53d', '#ff4b2b', '#1b1b2f'];
  /* v33: anybody at all: every slider, every piece of clothing that costs nothing */
  function any(species) {
    var r = function (a) { return a[Math.floor(Math.random() * a.length)]; }, some = function (a, k) { return Math.random() < k ? r(a.slice(1)) : a[0]; }, L = D.look, fig = function (n, s) { for (var o = '', i = 0; i < n; i++) o += Math.max(0, Math.min(8, Math.round(4 + (Math.random() + Math.random() + Math.random() - 1.5) * s))); return o; }, sk = (L.skin[species] || []).concat(species === 'Human' || !L.skin[species] || Math.random() < .5 ? L.skin.common : []), cloth = ['#2f3b52', '#5e1d24', '#3a4a30', '#6a4a2e', '#2a2140', '#8a5a2a', '#1f3e4a', '#7a3b22', '#4a4a55', '#c9b48c', '#1b1b2f', '#8a2f4a', '#3f6b5a', '#d8d0c0'];
    return { body: fig(12, 4), face: fig(10, 4.5), skin: r(sk), hair: r(L.hair), hairCol: r(HAIRC.slice(0, Math.random() < .85 ? 7 : 12)), beard: some(L.beard, .3), eyes: r(L.eyes.slice(0, 5)), eyeCol: r(EYEC), mouth: r(L.mouth), outfit: r(L.outfit.filter(function (x) { return !x.cost; })).id, outCol: r(cloth), trim: r(['#e9b65c', '#e9e4dc', '#1b1b2f', '#c0392b', '#c9d9d0', '#b0763a']),
      legs: some(L.legs, .6), legCol: r(cloth), feet: some(L.feet, .55), footCol: r(['#1a1620', '#4a3426', '#6b4a2e', '#2f2a38', '#8a7a68']), hands: some(L.hands, .4), handCol: r(['#4a3426', '#1a1620', '#8a7a68', '#c9b48c']), back: some(L.back, .45), backCol: r(cloth), mark: some(L.marks, .4), markCol: r(['#2f4bff', '#c0392b', '#1b1b2f', '#19b48a', '#ffffff']), acc: some(L.acc, .4), hab: r(HAB) };
  }
  var FIRST = ['none', 'crop', 'curls', 'coils', 'long', 'braids', 'topknot', 'mohawk', 'bob', 'hood']; // (the ten that a name has always chosen from, so that nobody's hair changes by itself)
  function auto(alias, species) {
    var h = hash(String(alias).toLowerCase()), sk = (D.look.skin[species] || []).concat(D.look.skin.common);
    return { skin: pick(sk, h), hair: pick(FIRST, h >>> 4), hairCol: pick(HAIRC, h >>> 8), eyes: pick(D.look.eyes.slice(0, 5), h >>> 12), eyeCol: pick(EYEC, h >>> 15),
      outfit: pick(['monk', 'coat', 'scholar', 'leather'], h >>> 18), outCol: pick(D.look.allColours, h >>> 20), trim: pick(['#ffc53d', '#ffffff', '#1b1b2f', '#ff4b2b'], h >>> 23),
      mark: 'none', acc: 'none', hab: pick(HAB, h >>> 25) };
  }
  // Natural habitats behind the portrait: flat greens with ink lines, like the rest of the game.
  var HAB = ['meadow', 'forest', 'hills', 'riverbank', 'grove'];
  function tree(x, y, r, c) { // a round flat tree with a trunk
    return '<rect x="' + (x - r * .12) + '" y="' + (y) + '" width="' + (r * .24) + '" height="' + (r * .9) + '" fill="#6b4f36" stroke="' + INK + '" stroke-width="1.2"/>' +
      '<circle cx="' + x + '" cy="' + (y - r * .2) + '" r="' + r + '" fill="' + c + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<circle cx="' + (x - r * .35) + '" cy="' + (y - r * .55) + '" r="' + (r * .32) + '" fill="#ffffff" opacity=".18"/>';
  }
  function pine(x, y, h, c) {
    return '<rect x="' + (x - 1.2) + '" y="' + y + '" width="2.4" height="' + (h * .22) + '" fill="#6b4f36"/>' +
      '<path d="M' + x + ' ' + (y - h) + 'L' + (x + h * .32) + ' ' + y + 'H' + (x - h * .32) + 'z" fill="' + c + '" stroke="' + INK + '" stroke-width="1.3" stroke-linejoin="round"/>';
  }
  function habitat(L, seed) {
    var hb = HAB.indexOf(L.hab) >= 0 ? L.hab : 'meadow', r = seed, rnd = function () { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    var sky = '<rect width="100" height="120" fill="#d8f0ff"/><rect y="0" width="100" height="18" fill="#c4e6ff"/><rect y="18" width="100" height="14" fill="#cdeaff"/>';
    var cloud = function (x, y, w) { return '<path d="M' + x + ' ' + y + 'q' + (w * .15) + ' -' + (w * .35) + ' ' + (w * .4) + ' -' + (w * .15) + 'q' + (w * .2) + ' -' + (w * .3) + ' ' + (w * .42) + ' 0q' + (w * .2) + ' 0 ' + (w * .18) + ' ' + (w * .15) + 'z" fill="#ffffff" stroke="' + INK + '" stroke-width="1.1"/>'; };
    var s = sky + cloud(6 + rnd() * 20, 20 + rnd() * 6, 22) + cloud(58 + rnd() * 20, 14 + rnd() * 8, 18);
    var tuft = function (x, y) { return '<path d="M' + x + ' ' + y + 'l-1.5 -5M' + x + ' ' + y + 'l0 -6M' + x + ' ' + y + 'l1.8 -5" stroke="#2f6b2a" stroke-width="1.1" stroke-linecap="round"/>'; };
    var flower = function (x, y, c) { return '<circle cx="' + x + '" cy="' + y + '" r="1.6" fill="' + c + '" stroke="' + INK + '" stroke-width=".6"/>'; };
    var i;
    if (hb === 'meadow') {
      s += '<circle cx="82" cy="16" r="7" fill="#ffd85a" stroke="' + INK + '" stroke-width="1.3"/>';
      s += '<path d="M0 64Q30 52 60 60T100 56V120H0z" fill="#b5e08a" stroke="' + INK + '" stroke-width="1.4"/>';
      s += tree(12, 58, 6, '#7cc45a') + tree(90, 56, 5, '#6db54f');
      s += '<path d="M0 78Q40 70 100 76V120H0z" fill="#7fcf5a" stroke="' + INK + '" stroke-width="1.4"/>';
      for (i = 0; i < 9; i++) s += tuft(4 + rnd() * 92, 84 + rnd() * 30);
      for (i = 0; i < 10; i++) s += flower(3 + rnd() * 94, 82 + rnd() * 34, ['#ffffff', '#ffd85a', '#ff9ec4', '#c9a6ff'][i % 4]);
    } else if (hb === 'forest') {
      s += '<rect y="34" width="100" height="86" fill="#cfe9c8"/>';
      for (i = 0; i < 7; i++) s += pine(6 + i * 15 + rnd() * 4, 64, 26 + rnd() * 10, '#7fb48a');
      for (i = 0; i < 6; i++) s += pine(-2 + i * 19 + rnd() * 6, 80, 34 + rnd() * 12, '#3f8f5a');
      s += '<path d="M0 84Q50 78 100 84V120H0z" fill="#4f9a4a" stroke="' + INK + '" stroke-width="1.4"/>';
      for (i = 0; i < 6; i++) s += '<path d="M' + (5 + rnd() * 90) + ' ' + (96 + rnd() * 20) + 'q3 -6 6 0" fill="#2f6b2a"/>';
      s += '<g opacity=".35" fill="#ffffe0">' + '<path d="M20 0L34 0L52 120H40z"/><path d="M62 0L70 0L84 120H76z"/></g>';
    } else if (hb === 'hills') {
      s += '<path d="M0 52Q20 40 40 50T80 44T100 48V120H0z" fill="#cfe6b0" stroke="' + INK + '" stroke-width="1.2"/>';
      s += '<path d="M0 66Q25 54 55 64T100 60V120H0z" fill="#9fd27a" stroke="' + INK + '" stroke-width="1.3"/>';
      s += tree(72, 56, 4.5, '#5aa84a');
      s += '<path d="M0 82Q35 70 70 80T100 78V120H0z" fill="#6fbf4f" stroke="' + INK + '" stroke-width="1.4"/>';
      for (i = 0; i < 4; i++) s += '<path d="M' + (8 + i * 26) + ' ' + (92 + (i % 2) * 8) + 'q6 -3 12 0" fill="none" stroke="#3f7f35" stroke-width="1.2"/>';
      for (i = 0; i < 7; i++) s += tuft(4 + rnd() * 92, 92 + rnd() * 24);
    } else if (hb === 'riverbank') {
      s += '<path d="M0 58Q50 50 100 58V120H0z" fill="#a8da86" stroke="' + INK + '" stroke-width="1.3"/>';
      s += tree(14, 54, 7, '#5fb05a') + tree(84, 52, 6, '#4f9a4a');
      s += '<path d="M40 62Q60 76 44 92T62 120H96Q78 104 88 88T64 62z" fill="#8fd3ef" stroke="' + INK + '" stroke-width="1.4"/>';
      s += '<path d="M58 76q6 2 10 0M52 96q8 2 14 0M70 108q6 2 12 0" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round"/>';
      for (i = 0; i < 6; i++) { var rx = 30 + rnd() * 10; s += '<path d="M' + rx + ' ' + (100 + rnd() * 14) + 'v-14" stroke="#3f7f35" stroke-width="1.4"/><ellipse cx="' + rx + '" cy="' + (88 + rnd() * 12) + '" rx="1.2" ry="3" fill="#8a5a3a"/>'; }
      for (i = 0; i < 5; i++) s += flower(4 + rnd() * 26, 80 + rnd() * 36, ['#ffffff', '#ffd85a'][i % 2]);
    } else { // grove: under a canopy, dappled light
      s = '<rect width="100" height="120" fill="#bfe3b0"/>';
      s += '<path d="M0 92Q50 84 100 92V120H0z" fill="#5aa84a" stroke="' + INK + '" stroke-width="1.4"/>';
      s += '<rect x="4" y="20" width="9" height="78" fill="#7a5a3e" stroke="' + INK + '" stroke-width="1.3"/><rect x="86" y="14" width="10" height="84" fill="#6b4f36" stroke="' + INK + '" stroke-width="1.3"/>';
      for (i = 0; i < 9; i++) s += '<circle cx="' + (i * 13 - 2 + rnd() * 6) + '" cy="' + (6 + rnd() * 14) + '" r="' + (12 + rnd() * 6) + '" fill="' + ['#3f8f5a', '#4f9a4a', '#5fb05a'][i % 3] + '" stroke="' + INK + '" stroke-width="1.3"/>';
      for (i = 0; i < 8; i++) s += '<circle cx="' + (rnd() * 100) + '" cy="' + (40 + rnd() * 60) + '" r="' + (2 + rnd() * 3) + '" fill="#fffbd0" opacity=".55"/>';
      for (i = 0; i < 4; i++) { var fx = 6 + i * 26 + rnd() * 6; s += '<path d="M' + fx + ' 112q-6 -10 -10 -12M' + fx + ' 112q0 -12 2 -16M' + fx + ' 112q6 -9 11 -10" stroke="#2f6b2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>'; }
    }
    return s;
  }
  function svg(look, species, o) {
    o = o || {};
    var L = look || auto(o.alias || 'x', species); { var hm = { short: 'crop', fade: 'crop', slick: 'crop', curtain: 'bob', locs: 'braids', waves: 'long', pony: 'long', bun: 'topknot', buns: 'topknot' }[L.hair]; if (hm) L = Object.assign({}, L, { hair: hm }); } var sp = species || 'Human', st = 'stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"';
    var wide = sp === 'Giant' ? 1.15 : sp === 'Elf-kin' ? .92 : 1, hx = 18 * wide, skin = L.skin, skinD = shade(skin, .82), hc = L.hairCol, out = L.outCol, trim = L.trim;
    var id = 'p' + hash(JSON.stringify(L) + sp + (o.alias || '')) % 1e8;
    var s = ['<svg viewBox="0 0 100 120" ' + (o.size ? 'width="' + o.size + '" height="' + Math.round(o.size * 1.2) + '" ' : '') + 'class="portrait" aria-hidden="true"><defs><clipPath id="' + id + '"><rect width="100" height="120" rx="' + (o.round ? 50 : 6) + '"/></clipPath></defs><g clip-path="url(#' + id + ')">'];
    s.push(o.nobanner ? '' : habitat(L, hash(String(o.alias || '') + (L.hab || ''))));
    // hair behind
    if (L.hair === 'long') s.push('<path d="M' + (50 - hx - 4) + ' 46Q50 10 ' + (50 + hx + 4) + ' 46V96H' + (50 - hx - 4) + 'z" fill="' + hc + '" ' + st + '/>');
    if (L.hair === 'braids') s.push('<path d="M' + (50 - hx - 2) + ' 50v40l-5 8l5 6l5-6l-5-8M' + (50 + hx + 2) + ' 50v40l-5 8l5 6l5-6l-5-8" fill="' + hc + '" ' + st + '/>');
    if (L.hair === 'hood') s.push('<path d="M' + (50 - hx - 10) + ' 100Q' + (50 - hx - 14) + ' 22 50 18T' + (50 + hx + 10) + ' 100z" fill="' + shade(out, .85) + '" ' + st + '/>');
    if (L.hair === 'coils') s.push('<circle cx="50" cy="40" r="' + (hx + 12) + '" fill="' + hc + '" ' + st + '/>');
    // body + outfit
    var bw = 38 * wide;
    s.push('<path d="M' + (50 - bw) + ' 124Q' + (50 - bw) + ' 86 50 82T' + (50 + bw) + ' 124z" fill="' + out + '" ' + st + '/>');
    var o2 = L.outfit;
    if (o2 === 'monk') s.push('<path d="M38 84L50 106L62 84" fill="none" ' + st + '/><path d="M' + (50 - bw + 4) + ' 112H' + (50 + bw - 4) + '" stroke="' + trim + '" stroke-width="5"/>');
    if (o2 === 'coat') s.push('<path d="M40 84L50 96L60 84L64 92L50 108L36 92z" fill="' + trim + '" ' + st + '/><circle cx="50" cy="112" r="2" fill="' + INK + '"/><circle cx="50" cy="119" r="2" fill="' + INK + '"/>');
    if (o2 === 'scholar') s.push('<path d="M36 86Q50 96 64 86L62 80Q50 88 38 80z" fill="' + trim + '" ' + st + '/><path d="M50 96V124" ' + st + '/>');
    if (o2 === 'leather') s.push('<path d="M' + (50 - bw + 6) + ' 96L' + (50 + bw - 10) + ' 124M' + (50 + bw - 6) + ' 96L' + (50 - bw + 10) + ' 124" stroke="' + shade(out, .6) + '" stroke-width="5"/><circle cx="50" cy="110" r="3" fill="' + trim + '" ' + st + '/>');
    if (o2 === 'pelt') s.push('<path d="M' + (50 - bw - 2) + ' 100l6-10l4 8l5-12l5 10l5-11l5 10l5-11l5 10l5-12l4 8l6-10l4 12" fill="#8a7a6a" ' + st + '/>');
    if (o2 === 'bark') s.push('<path d="M' + (50 - bw + 4) + ' 98h' + (bw * 2 - 8) + 'M' + (50 - bw + 2) + ' 110h' + (bw * 2 - 4) + 'M44 86v38M56 86v38" stroke="' + shade(out, .55) + '" stroke-width="2.5"/>');
    if (o2 === 'scale' || o2 === 'wyvern') for (var r = 0; r < 3; r++) for (var c = -3; c <= 3; c++) s.push('<path d="M' + (50 + c * 10 - 5 + (r % 2) * 5) + ' ' + (96 + r * 9) + 'q5 7 10 0" fill="none" stroke="' + shade(out, .6) + '" stroke-width="1.6"/>');
    if (o2 === 'wyvern') s.push('<path d="M' + (50 - bw) + ' 96l-6-14l12 8l-2-16l10 14M' + (50 + bw) + ' 96l6-14l-12 8l2-16l-10 14" fill="' + trim + '" ' + st + '/>');
    // neck
    s.push('<path d="M43 70V86Q50 90 57 86V70z" fill="' + skinD + '" ' + st + '/>');
    // ears / fins
    if (sp === 'Elf-kin') s.push('<path d="M' + (50 - hx + 2) + ' 52L' + (50 - hx - 14) + ' 36L' + (50 - hx + 1) + ' 60zM' + (50 + hx - 2) + ' 52L' + (50 + hx + 14) + ' 36L' + (50 + hx - 1) + ' 60z" fill="' + skin + '" ' + st + '/>');
    else if (sp === 'Mer-folk') s.push('<path d="M' + (50 - hx + 2) + ' 46l-14-6l4 8l-6 2l6 4l-5 5l15-3zM' + (50 + hx - 2) + ' 46l14-6l-4 8l6 2l-6 4l5 5l-15-3z" fill="' + shade(skin, .75) + '" ' + st + '/>');
    else s.push('<ellipse cx="' + (50 - hx) + '" cy="55" rx="' + (sp === 'Giant' ? 6 : 4.5) + '" ry="6.5" fill="' + skin + '" ' + st + '/><ellipse cx="' + (50 + hx) + '" cy="55" rx="' + (sp === 'Giant' ? 6 : 4.5) + '" ry="6.5" fill="' + skin + '" ' + st + '/>');
    // head + flat shadow band (Sable-like)
    var jaw = sp === 'Giant' ? 'M' + (50 - hx) + ' 44Q' + (50 - hx) + ' 76 50 76T' + (50 + hx) + ' 44Q' + (50 + hx) + ' 28 50 28T' + (50 - hx) + ' 44z' : null;
    s.push(jaw ? '<path d="' + jaw + '" fill="' + skin + '" ' + st + '/>' : '<ellipse cx="50" cy="52" rx="' + hx + '" ry="' + (sp === 'Elf-kin' ? 23 : 21) + '" fill="' + skin + '" ' + st + '/>');
    s.push('<path d="M' + (50 + hx * .35) + ' 33Q' + (50 + hx + 1) + ' 46 ' + (50 + hx * .55) + ' 68Q' + (50 + hx * .9) + ' 50 ' + (50 + hx * .35) + ' 33z" fill="' + skinD + '" opacity=".75"/>');
    if (sp === 'Mer-folk') s.push('<path d="M' + (50 - hx + 4) + ' 62l4-2m-4 6l4-2M' + (50 + hx - 4) + ' 62l-4-2m4 6l-4-2" stroke="' + INK + '" stroke-width="1.2"/>');
    // eyes
    var ey = 52, ec = L.eyeCol, E = L.eyes;
    [-1, 1].forEach(function (d) {
      var x = 50 + d * 7.5;
      if (E === 'round') s.push('<circle cx="' + x + '" cy="' + ey + '" r="3.6" fill="#fff" ' + st + '/><circle cx="' + x + '" cy="' + (ey + .4) + '" r="2" fill="' + ec + '"/>');
      else if (E === 'almond') s.push('<path d="M' + (x - 4.5) + ' ' + ey + 'Q' + x + ' ' + (ey - 4.5) + ' ' + (x + 4.5) + ' ' + ey + 'Q' + x + ' ' + (ey + 3.5) + ' ' + (x - 4.5) + ' ' + ey + 'z" fill="#fff" ' + st + '/><circle cx="' + x + '" cy="' + ey + '" r="1.9" fill="' + ec + '"/>');
      else if (E === 'narrow') s.push('<path d="M' + (x - 4.5) + ' ' + ey + 'h9" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="' + (x + d) + '" cy="' + ey + '" r="1.2" fill="' + ec + '"/>');
      else if (E === 'sleepy') s.push('<path d="M' + (x - 4) + ' ' + (ey + 1) + 'Q' + x + ' ' + (ey + 4) + ' ' + (x + 4) + ' ' + (ey + 1) + '" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>');
      else if (E === 'fierce') s.push('<path d="M' + (x - 4.5) + ' ' + (ey - d * 0 - 1) + 'L' + (x + 4.5) + ' ' + (ey + 1) + 'Q' + x + ' ' + (ey + 4) + ' ' + (x - 4.5) + ' ' + (ey - 1) + 'z" fill="#fff" ' + st + '/><circle cx="' + x + '" cy="' + (ey + 1) + '" r="1.7" fill="' + ec + '"/><path d="M' + (x - 5 * d) + ' ' + (ey - 6) + 'L' + (x + 4 * d) + ' ' + (ey - 3.5) + '" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>');
      else if (E === 'glow') s.push('<circle cx="' + x + '" cy="' + ey + '" r="5" fill="' + ec + '" opacity=".35"/><circle cx="' + x + '" cy="' + ey + '" r="3" fill="' + shade(ec, 1.6) + '" ' + st + '/>');
      if (E !== 'fierce') s.push('<path d="M' + (x - 4) + ' ' + (ey - 6.5) + 'Q' + x + ' ' + (ey - 8) + ' ' + (x + 4) + ' ' + (ey - 6.5) + '" fill="none" stroke="' + (L.hair === 'none' ? INK : shade(hc, .7)) + '" stroke-width="1.8" stroke-linecap="round"/>');
    });
    s.push('<path d="M50 56v5l-2 1" fill="none" stroke="' + shade(skin, .6) + '" stroke-width="1.4" stroke-linecap="round"/><path d="M45 67Q50 70 55 67" fill="none" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>');
    // marks
    var M = L.mark;
    if (M === 'freckles') [[40, 60], [43, 62], [57, 62], [60, 60], [41, 63], [59, 63]].forEach(function (p) { s.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r=".9" fill="' + shade(skin, .55) + '"/>'); });
    if (M === 'scar') s.push('<path d="M59 44l6 14" stroke="' + shade(skin, .5) + '" stroke-width="1.6"/><path d="M60 48l3-1m-1 4l3-1" stroke="' + shade(skin, .5) + '" stroke-width="1"/>');
    if (M === 'lines') s.push('<path d="M37 58l5 1m-5 3l5 1M63 58l-5 1m5 3l-5 1" stroke="' + trim + '" stroke-width="1.8" stroke-linecap="round"/>');
    if (M === 'dots') s.push('<circle cx="50" cy="38" r="1.6" fill="' + trim + '"/><circle cx="46" cy="40" r="1.2" fill="' + trim + '"/><circle cx="54" cy="40" r="1.2" fill="' + trim + '"/>');
    if (M === 'sigil') s.push('<path d="M50 34l3 5l-3 5l-3-5z" fill="' + shade(L.eyeCol, 1.5) + '" ' + st + ' stroke-width="1"/><circle cx="50" cy="39" r="7" fill="' + L.eyeCol + '" opacity=".18"/>');
    // hair front
    var H = L.hair, top = 'M' + (50 - hx - 1) + ' 48';
    if (H === 'crop') s.push('<path d="' + top + 'Q' + (50 - hx - 2) + ' 26 50 26T' + (50 + hx + 1) + ' 48Q' + (50 + hx - 4) + ' 36 50 36T' + (50 - hx - 1) + ' 48z" fill="' + hc + '" ' + st + '/>');
    if (H === 'long' || H === 'braids' || H === 'bob') s.push('<path d="' + top + 'Q' + (50 - hx - 3) + ' 24 50 24T' + (50 + hx + 1) + ' 48Q' + (50 + hx - 2) + ' 34 54 34Q46 40 ' + (50 - hx + 4) + ' 40z" fill="' + hc + '" ' + st + '/>');
    if (H === 'bob') s.push('<path d="M' + (50 - hx - 2) + ' 44V66H' + (50 - hx + 5) + 'V44zM' + (50 + hx + 2) + ' 44V66H' + (50 + hx - 5) + 'V44z" fill="' + hc + '" ' + st + '/>');
    if (H === 'curls') { for (var k = 0; k < 7; k++) { var a = Math.PI * (1.05 + k * .15); s.push('<circle cx="' + (50 + Math.cos(a) * (hx + 1)).toFixed(1) + '" cy="' + (46 + Math.sin(a) * 20).toFixed(1) + '" r="7" fill="' + hc + '" ' + st + '/>'); } }
    if (H === 'coils') s.push('<path d="M' + (50 - hx) + ' 44Q50 30 ' + (50 + hx) + ' 44" fill="none" stroke="' + shade(hc, 1.3) + '" stroke-width="1.2" stroke-dasharray="2 3"/>');
    if (H === 'topknot') s.push('<path d="' + top + 'Q' + (50 - hx) + ' 28 50 28T' + (50 + hx + 1) + ' 48Q' + (50 + hx - 3) + ' 37 50 37T' + (50 - hx - 1) + ' 48z" fill="' + hc + '" ' + st + '/><circle cx="50" cy="22" r="7" fill="' + hc + '" ' + st + '/><path d="M44 27h12" stroke="' + trim + '" stroke-width="3"/>');
    if (H === 'mohawk') s.push('<path d="M45 46L44 26L48 18L52 18L56 26L55 46z" fill="' + hc + '" ' + st + '/>');
    if (H === 'hood') s.push('<path d="M' + (50 - hx - 6) + ' 54Q' + (50 - hx - 6) + ' 24 50 22T' + (50 + hx + 6) + ' 54Q' + (50 + hx) + ' 34 50 33T' + (50 - hx - 6) + ' 54z" fill="' + shade(out, .85) + '" ' + st + '/>');
    // accessories
    var A = L.acc;
    if (A === 'circlet') s.push('<path d="M' + (50 - hx + 1) + ' 40Q50 34 ' + (50 + hx - 1) + ' 40" fill="none" stroke="#ffc53d" stroke-width="2.6"/><circle cx="50" cy="36.5" r="2.4" fill="' + L.eyeCol + '" ' + st + ' stroke-width="1"/>');
    if (A === 'hoops') s.push('<circle cx="' + (50 - hx) + '" cy="64" r="3" fill="none" stroke="#ffc53d" stroke-width="1.8"/><circle cx="' + (50 + hx) + '" cy="64" r="3" fill="none" stroke="#ffc53d" stroke-width="1.8"/>');
    if (A === 'eyepatch') s.push('<path d="M' + (50 - hx) + ' 44L' + (50 + hx) + ' 50" stroke="' + INK + '" stroke-width="1.5"/><ellipse cx="57.5" cy="52" rx="5.5" ry="5" fill="' + INK + '"/>');
    if (A === 'flower') s.push('<g transform="translate(' + (50 + hx - 4) + ' 34)"><circle r="3.2" cx="0" cy="-3" fill="#ff9ec4" ' + st + ' stroke-width="1"/><circle r="3.2" cx="3" cy="0" fill="#ff9ec4" ' + st + ' stroke-width="1"/><circle r="3.2" cx="0" cy="3" fill="#ff9ec4" ' + st + ' stroke-width="1"/><circle r="3.2" cx="-3" cy="0" fill="#ff9ec4" ' + st + ' stroke-width="1"/><circle r="1.8" fill="#ffc53d"/></g>');
    if (A === 'mask') s.push('<path d="M' + (50 - hx + 1) + ' 48Q50 44 ' + (50 + hx - 1) + ' 48L' + (50 + hx - 3) + ' 57Q50 54 ' + (50 - hx + 3) + ' 57z" fill="' + trim + '" ' + st + '/><ellipse cx="42.5" cy="52" rx="2.6" ry="2" fill="' + INK + '"/><ellipse cx="57.5" cy="52" rx="2.6" ry="2" fill="' + INK + '"/>');
    s.push('</g>' + (o.frame === false ? '' : '<rect x="1" y="1" width="98" height="118" rx="' + (o.round ? 49 : 6) + '" fill="none" stroke="' + INK + '" stroke-width="2.5"/>') + '</svg>');
    return s.join('');
  }
  root.ELY_LOOK = { svg: svg, auto: auto, any: any, HAIRC: HAIRC, EYEC: EYEC, hash: hash, HAB: HAB };
})(window);
