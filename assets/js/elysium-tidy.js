/* No two pieces of text ever share a place (v38). Everything that can be on the screen at once is listed here, most important first.
   Several times a second each is put down in that order: if its place is taken it slides up or down to the nearest free one, and if there is none it waits, unseen, until there is.
   While a big window is open, whoever is speaking gets a strip of their own along the top and the window makes room under it. */
(function () {
  'use strict';
  // [what, how far it may slide (0: it does not move, it waits; -1: it is a control or a bar, and gives way to nothing but a window)]
  var L = [['.sysw', 0], ['.panel-root', 0], ['.fk', 0], ['.h-habitmenu', 0], ['.mirror', 0], ['.h-ctl', 0], ['.h-spellbar', 0], ['.h-dialog', 0], ['.t-stick', -1], ['.t-btn', -1], ['.h-menu', -1], ['.h-who', -1], ['.h-hotbar', -1], ['.subs.on p, .subs.on small', 900, '.subs'], ['.sg-say.on', 900], ['.h-lock', 400], ['.sg-goal', 260], ['.sg-skips', 260], ['.heartbar', 260], ['.toast.on', 900], ['.h-titlecard', 500], ['.h-banner', 500], ['.h-target', 200], ['.h-compass', 200], ['.h-foc', 200], ['.h-load', 200], ['.h-tut', 400], ['.h-cast', 260], ['.h-digbar', 260], ['.h-set', 260], ['.h-prompt', 400], ['.h-look', 300], ['.h-zone', 160], ['.h-gain', 260], ['.sg-feed', 260], ['.h-sit', 260], ['.h-mini', 0], ['.h-wounds', 200], ['.h-laid', 200], ['.h-phys', 0], ['.h-say', 0], ['.h-chat', 200], ['.h-hint', 300], ['.h-want', 200], ['.h-thr', 0], ['.h-floats .fl', 120]];
  var WINDOWS = 8, GAP = 4, moved = new Map(), body = document.body, root = document.documentElement;
  function seen(e) { if (e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return false; var s = getComputedStyle(e); return s.display !== 'none' && +s.opacity > 0.04 && (s.visibility !== 'hidden' || !!e.closest('.t-wait')); }
  function box(e) { // what is really written there, not the empty frame round it
    var b = e.getBoundingClientRect(); if (/^fl\b(?! say)/.test(e.className)) return { left: b.left, right: b.right, top: b.top - b.height * 1.1, bottom: b.bottom, width: b.width, height: b.height * 2.1 }; /* it rises: the way up has to be clear too */ if (/h-(lock|up|target|tut|dialog|spellbar|ctl|look|foc)|sysw|panel|fk|mirror|toast|t-|sg-say|habit/.test(e.className) || !e.children.length || [].some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.data.trim(); })) return b; var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (var i = 0; i < e.children.length; i++) { var c = e.children[i]; if (c.hidden) continue; var q = c.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue; x0 = Math.min(x0, q.left); y0 = Math.min(y0, q.top); x1 = Math.max(x1, q.right); y1 = Math.max(y1, q.bottom); } return x1 < x0 ? b : { left: x0, top: y0, right: x1, bottom: y1, width: x1 - x0, height: y1 - y0 };
  }
  function speech() { // one strip for whoever is talking, one space for the window under it
    var s = document.querySelector('.subs.on, .sg-say.on'), big = [].some.call(document.querySelectorAll('.h-spellbar, .panel-root, .h-ctl, .mirror'), seen), m = document.querySelector('.toast.on'), on = !!((s || m) && big); body.classList.toggle('talk-top', on); body.classList.toggle('win-open', big); var h = on && s ? Math.ceil(s.offsetHeight) : 0; if (tidy.m !== h) { tidy.m = h; root.style.setProperty('--talk0', h + 'px'); } h = on ? h + (m ? Math.ceil(m.offsetHeight) : 0) + 12 : 0; if (tidy.h !== h) { tidy.h = h; root.style.setProperty('--talk', h + 'px'); }
  }
  function clash(a, P) { for (var i = 0; i < P.length; i++) { var b = P[i]; if (a.left < b.right + GAP && a.right > b.left - GAP && a.top < b.bottom + GAP && a.bottom > b.top - GAP) return b; } return null; }
  function at(b, d) { return { left: b.left, right: b.right, top: b.top + d, bottom: b.bottom + d }; }
  function tidy() {
    if (document.hidden || !document.querySelector('.hud, .sg')) return; speech(); var put = [], strip = [], wins = 0, H = innerHeight, now = new Set();
    if (body.classList.contains('talk-top')) [].forEach.call(document.querySelectorAll('.subs.on, .sg-say.on, .toast.on'), function (e) { if (e.style.translate) { e.style.translate = ''; moved.delete(e); } e.classList.remove('t-wait'); var b = e.getBoundingClientRect(); now.add(e); strip.push(at(b, 0)); }); // the strip along the top belongs to them
    L.forEach(function (l, li) { if (li === WINDOWS) { wins = put.length + strip.length; put = strip.concat(put); }
      var els = [].slice.call(document.querySelectorAll(l[0])).filter(seen); if (!els.length) return;
      if (l[2]) { var o = document.querySelector(l[2]); if (now.has(o)) return; var r = els.map(function (e) { return e.getBoundingClientRect(); }).filter(function (q) { return q.width > 1; }); if (!r.length) return; place(o, { left: Math.min.apply(0, r.map(function (q) { return q.left; })), right: Math.max.apply(0, r.map(function (q) { return q.right; })), top: Math.min.apply(0, r.map(function (q) { return q.top; })), bottom: Math.max.apply(0, r.map(function (q) { return q.bottom; })) }, l[1]); return; }
      els.forEach(function (e) { if (now.has(e)) return; var b = box(e); if (b.width < 2 || b.height < 2) return; place(e, b, l[1]); });
    });
    // and anything nobody thought to list
    [].forEach.call(document.querySelectorAll('.hud > *, .sg > *, .h-top > *'), function (e) { if (now.has(e) || /h-(top|talk|floats|cross|dark)|t-btns|h-spellbar|h-dialog/.test(e.className) || !e.textContent.trim() || !seen(e)) return; for (var x of now) if (x.contains(e) || e.contains(x)) return; var b = box(e); if (b.width > 1 && b.height > 1 && b.width * b.height < innerWidth * H * 0.6) place(e, b, 260); });
    function place(e, b, far) {
      var was = moved.get(e) || 0, base = at(b, -was), d = 0, ok = !clash(base, far < 0 ? put.slice(0, wins) : put); now.add(e);
      if (!ok && far > 0) { var h = base.bottom - base.top, best = null, try1 = function (y) { var k = y - base.top; if (y < 4 || y + h > H - 4 || Math.abs(k) > far || best != null && Math.abs(k) >= Math.abs(best)) return; if (!clash(at(base, k), put)) best = k; }; if (was && !clash(at(base, was), put) && base.top + was >= 4 && base.bottom + was <= H - 4) best = was; else put.forEach(function (p) { try1(p.bottom + GAP + 1); try1(p.top - GAP - 1 - h); }); if (best != null) { ok = true; d = best; } }
      if (d !== was) { e.style.translate = d ? '0 ' + Math.round(d) + 'px' : ''; if (d) moved.set(e, Math.round(d)); else moved.delete(e); } if (e.classList.contains('t-wait') === ok) e.classList.toggle('t-wait', !ok); if (ok) put.push(at(base, d));
    }
    moved.forEach(function (v, e) { if (!now.has(e)) { e.style.translate = ''; moved.delete(e); } }); [].forEach.call(document.querySelectorAll('.t-wait'), function (e) { if (!now.has(e)) e.classList.remove('t-wait'); });
  }
  var q = 0; function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; tidy(); }); }
  setInterval(tidy, 140); new MutationObserver(function (m) { for (var i = 0; i < m.length; i++) if (m[i].type === 'childList' ? m[i].target === body || /h-(floats|prompt)\b/.test(m[i].target.className) : /\b(subs|sg-say|h-banner|h-spellbar|h-dialog|toast|h-tut|h-prompt|h-target|h-titlecard|h-zone|h-cast|h-gain|h-look|h-foc|h-lock)\b/.test(m[i].target.className || '')) { soon(); return; } }).observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  window.ELY_TIDY = { tidy: tidy };
})();
