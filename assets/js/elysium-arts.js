/* Arts of the hand (v21). What you do with a weapon depends on how you are moving when you do it: one button, and the body supplies the rest.
     on: standing · fwd · back · side · run · air · roll (just after a dodge) · answer (just after a parry) · throw (held, then let go)
   Standing blows chain: one, two, three, each quicker off the last. Keep linking them and they flow; flow is lost when you are hit or stop.
   Every weapon has its own art, learnt by using it. A level opens the next movement; a skill point opens it sooner. Nothing needs one.
   The same numbers in the browser and on the server, which knows nothing of poses. Loaded after elysium-items.js. */
(function (root) {
  'use strict';
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var SYS = function () { return root.ELY_SYS; }, IT = function () { return root.ELY_ITEMS; };
  /* k: harm against a plain blow · c: its own time · g: the rest after it · go: metres the body travels · lv: when it opens */
  var ON = {
    n1: { k: 1, c: 1, g: 0.8, lv: 1, how: 'strike' }, n2: { k: 0.9, c: 0.8, g: 0.62, lv: 1, how: 'strike again' }, n3: { k: 1.4, c: 1.05, g: 1, lv: 2, how: 'and a third time', fx: 'stun', push: 1.8 },
    fwd: { k: 1.2, c: 1.1, g: 0.95, lv: 1, how: 'strike while moving at it', go: 3.2 }, back: { k: 0.85, c: 0.85, g: 0.75, lv: 1, how: 'strike while moving away', go: -2.8 }, side: { k: 1, c: 0.95, g: 0.8, lv: 3, how: 'strike while stepping sideways', go: 0, fx: 'slow' },
    run: { k: 1.4, c: 1.05, g: 1.1, lv: 2, how: 'strike at a run', go: 4.2, push: 2.4 }, air: { k: 1.55, c: 0.9, g: 1.1, lv: 3, how: 'strike in the air', fx: 'stun', push: 1.6 }, roll: { k: 1.4, c: 0.7, g: 0.8, lv: 1, how: 'strike as you come out of a dodge', go: 1.6 }, answer: { k: 1.9, c: 0.7, g: 0.9, lv: 3, how: 'strike just after you parry', fx: 'stun', push: 2 },
    throw: { k: 1, c: 1, g: 1, lv: 1, how: 'hold, then let go' }
  };
  var ORDER = ['n1', 'n2', 'n3', 'fwd', 'back', 'side', 'answer', 'run', 'air', 'roll', 'throw'];
  /* the arts: what each movement is called with that thing in your hands, and the shape the body makes (world/arts3d.js) */
  var STYLES = {
    fist: { name: 'The Open Hand', n1: ['Jab', 'jab'], n2: ['Cross', 'cross'], n3: ['Hook', 'hook'], fwd: ['Stepping elbow', 'elbow'], back: ['Teep', 'teep'], side: ['Low kick', 'lowkick'], run: ['Flying knee', 'knee'], air: ['Falling heel', 'axekick'], roll: ['Rising palm', 'rise0'], answer: ['Turned wrist', 'cross'] },
    sword: { name: 'The Long Edge', n1: ['Fall', 'over'], n2: ['Return', 'back'], n3: ['Full circle', 'spin'], fwd: ['Stop thrust', 'thrust'], back: ['Leaving cut', 'leave'], side: ['Low line', 'low'], run: ['Passing cut', 'side'], air: ['Split', 'slam'], roll: ['From the ground', 'rise'], answer: ['Riposte', 'turn'], throw: ['Cast blade', 'toss'] },
    spear: { name: 'The Long Point', n1: ['Thrust', 'thrust'], n2: ['Second point', 'lowthrust'], n3: ['High point', 'stab'], fwd: ['Lunge', 'drive'], back: ['Keep away', 'thrust'], side: ['Haft sweep', 'low'], run: ['Charge', 'couch'], air: ['Heron falls', 'plunge'], roll: ['Rising point', 'rise'], answer: ['Through the gap', 'turn'], throw: ['Cast', 'javelin'] },
    axe: { name: 'The Woodcutter', n1: ['Chop', 'over'], n2: ['Cross chop', 'back'], n3: ['Fell', 'slam'], fwd: ['Hook and drag', 'whirl'], back: ['Parting chop', 'leave'], side: ['At the knee', 'low'], run: ['Splitting run', 'slam'], air: ['Windfall', 'slam'], roll: ['Upward bite', 'rise'], answer: ['Under the guard', 'rise'], throw: ['Cast axe', 'toss'] },
    hammer: { name: 'The Anvil', n1: ['Knock', 'over'], n2: ['Backhand', 'back'], n3: ['Ring the bell', 'slam'], fwd: ['Battering step', 'thrust'], back: ['Swing clear', 'side'], side: ['Shin', 'low'], run: ['Ram', 'slam'], air: ['Meteor', 'slam'], roll: ['Up from the forge', 'rise'], answer: ['Struck iron', 'whirl'], throw: ['Cast hammer', 'toss'] },
    staff: { name: 'The Long Reed', n1: ['High end', 'over'], n2: ['Low end', 'low'], n3: ['Mill wheel', 'spin'], fwd: ['Pole thrust', 'thrust'], back: ['Fence', 'leave'], side: ['Sweep the feet', 'low'], run: ['Vaulting strike', 'slam'], air: ['Falling tree', 'slam'], roll: ['Rising reed', 'rise'], answer: ['Turn aside', 'whirl'], throw: ['Cast staff', 'javelin'] },
    dagger: { name: 'The Close Work', n1: ['Prick', 'jabk'], n2: ['Draw', 'back'], n3: ['Three quick', 'flurry'], fwd: ['Step inside', 'thrust'], back: ['Cut and gone', 'leave'], side: ['Behind the knee', 'low'], run: ['Running stitch', 'turn'], air: ['Hawk', 'plunge'], roll: ['Under the ribs', 'rise'], answer: ['Into the wrist', 'stab'], throw: ['Cast knife', 'toss'] },
    bow: { name: 'The Held Breath', n1: ['Loose', 'shoot'], n2: ['Quick second', 'shoot'], n3: ['Full draw', 'shoot'], fwd: ['Walking shot', 'shoot'], back: ['Parting shot', 'shoot'], side: ['Side shot', 'shoot'], run: ['Running shot', 'shoot'], air: ['Falling shot', 'shoot'], roll: ['Kneeling shot', 'shoot'], answer: ['Point blank', 'shoot'] }
  };
  var FLOW = 0.06, FLOW_MAX = 5, LINK_MS = 2600;
  /* ready-made: plain and honest, one of each, lent by the yard for nothing */
  var KIT = {
    spear: { form: 'spear', mat: 'iron', L: 1.8, w: 0.04, t: 0.008, name: 'Yard spear' }, shield: { form: 'shield', mat: 'oak', L: 0.34, w: 0, t: 0.014, name: 'Yard shield' }, sword: { form: 'sword', mat: 'iron', L: 0.72, w: 0.045, t: 0.007, name: 'Yard sword' }, axe: { form: 'axe', mat: 'iron', L: 0.6, w: 0.1, t: 0.016, name: 'Yard axe' },
    hammer: { form: 'hammer', mat: 'iron', L: 0.5, w: 0.045, t: 0.1, name: 'Yard hammer' }, staff: { form: 'staff', mat: 'oak', L: 1.7, w: 0, t: 0.017, name: 'Yard staff' }, dagger: { form: 'dagger', mat: 'iron', L: 0.24, w: 0.028, t: 0.005, name: 'Yard knife' }, bow: { form: 'bow', mat: 'oak', L: 1.4, w: 0, t: 0.013, name: 'Yard bow' }
  };
  function owner(c) { return SYS() && SYS().isOwner(c); }
  function styleOf(form) { return STYLES[form] ? form : 'fist'; }
  function level(c, st) { return owner(c) ? 99 : (((c.kit || {}).sk || {})['a:' + st] || { lv: 1 }).lv; }
  function bought(c, st, on) { return ((((c.kit || {}).arts) || {})[st] || []).indexOf(on) >= 0; }
  function knows(c, st, on) { var o = ON[on]; return !!o && !!STYLES[st][on] && (level(c, st) >= o.lv || bought(c, st, on)); }
  /* what the body asked for, or the nearest thing to it that you can do */
  function choose(c, st, want, link) { if (want && want !== 'n' && knows(c, st, want)) return want; var n = link >= 2 && knows(c, st, 'n3') ? 'n3' : link >= 1 ? (link >= 2 ? 'n1' : 'n2') : 'n1'; return n; }
  /* a blow, made into a movement: s is the plain strike (elysium-items.js strike, or the punch) */
  function apply(c, s, st, on, flow) {
    var o = ON[on] || ON.n1, f = clamp(flow | 0, 0, FLOW_MAX), lv = level(c, st), k = o.k * (1 + FLOW * f) * (1 + Math.min(0.3, (lv - 1) * 0.01)), fx = (s.fx || []).slice(); if (o.fx && fx.indexOf(o.fx) < 0) fx.push(o.fx);
    return Object.assign({}, s, { p: Math.max(1, Math.round(s.p * k * 10) / 10), castMs: Math.round(Math.max(170, (s.castMs || 300) * o.c * (1 - 0.03 * f))), gk: o.g * (1 - 0.04 * f), fx: fx, art: on, style: st, flow: f, go: o.go || 0, push: o.push || 1, label: (STYLES[st][on] || STYLES[st].n1)[0], shape: (STYLES[st][on] || STYLES[st].n1)[1], _n: null });
  }
  /* thrown: the whole body behind one arm, over about two metres (the same muscle law as a blow) */
  var FLY = { spear: 1, dagger: 1, axe: 0.95, hammer: 0.9, shield: 0.75, staff: 0.5, sword: 0.5 };
  function thrown(c, it, s) {
    var I = IT(), ph = I.physics(c, it, it.wear), B = I.body(c), m = ph.m, h = I.hill(m + 0.05 * B.M * 0.6, B.F * 1.5, 24 * (1 + B.agi / 300), 1.9), E = 0.5 * m * h.speed * h.speed, q = FLY[it.form] || 0.5, sh = I.sharpness(it.mat), k = it.form === 'spear' || it.form === 'dagger' ? 1.5 + sh : it.form === 'axe' ? 1.3 + sh : 1.5;
    return Object.assign({}, s || { id: 'arms', name: it.name, mp: 0, phys: 1, weapon: true, item: it.id, form: it.form, mat: it.mat, fx: [], lv: 1 }, { p: Math.min(70, Math.round((6 + 54 * Math.sqrt(E * k * q / 2000)) * 1.35)), joules: E, v: h.speed, mass: m, castMs: 260, gk: 1, art: 'throw', style: styleOf(it.form), throw: 1, reach: Math.round(h.speed * 1.35), label: (STYLES[styleOf(it.form)].throw || ['Cast', 'toss'])[0], shape: (STYLES[styleOf(it.form)].throw || ['Cast', 'toss'])[1], fx: it.form === 'hammer' || it.form === 'shield' ? ['stun'] : [], _n: null });
  }
  /* the server: one blow of a fight's record, made whole again. x: { v: on, f: flow, th }, seq: { n, at } carried from blow to blow */
  function judge(c, s, st, x, seq, t) {
    var on = String(x.v || 'n1'); if (x.th) { var it = IT().item(c, s.item); if (!it || !FLY[it.form]) return null; seq.out = seq.out || {}; seq.out[it.id] = t; return thrown(c, it, s); }
    if (seq.out && s.item && t - (seq.out[s.item] || -1e9) < 900) return null; // it has not come back to your hand yet
    if (!ON[on] || on === 'throw' || !knows(c, st, on)) on = 'n1'; if (t - (seq.at == null ? -1e9 : seq.at) > LINK_MS) seq.n = 0; var r = apply(c, s, st, on, Math.min(x.f | 0, seq.n || 0)); seq.n = Math.min(FLOW_MAX, (seq.n || 0) + 1); seq.at = t; return r;
  }
  var EXT = root.ELY_ACT_EXT = root.ELY_ACT_EXT || {}, COOL = root.ELY_ACT_COOL = root.ELY_ACT_COOL || {};
  COOL.lend = 0.4; COOL.art = 1; COOL.drill = 2;
  /* take one off the rack and into your hand */
  EXT.lend = function (c, k, a, x, tl) {
    var id = String(a.form || ''), r = KIT[id], I = IT(); if (id === 'none') { k.eq.main = null; if (a.both) k.eq.off = null; return { empty: 1 }; } if (!r) tl.fail('There is nothing like that on the rack.');
    var it = k.items.filter(function (q) { return q.lent && q.form === id; })[0]; if (!it) { if (k.items.length >= I.CAP + 8) tl.fail('You carry too much.'); k.itemN = (k.itemN || 0) + 1; it = Object.assign({ id: 'i' + k.itemN.toString(36), at: tl.now, wear: 0, lent: 1 }, r); k.items.push(it); }
    it.wear = 0; hold(c, k, it, tl); return { item: it, form: id };
  };
  function hold(c, k, it, tl) { var I = IT(), ph = I.physics(c, it); if (!ph.ok) tl.fail(ph.why[0]); if (I.FORMS[it.form].off) { var m = I.equipped(c, 'main'); if (m && I.two(m)) k.eq.main = null; k.eq.off = it.id; } else { k.eq.main = it.id; if (I.two(it)) k.eq.off = null; } }
  EXT.art = function (c, k, a, x, tl) { // a point opens a movement before its time
    var st = String(a.style || ''), on = String(a.on || ''); if (!STYLES[st] || !ON[on] || !STYLES[st][on]) tl.fail('There is no such movement.'); if (knows(c, st, on)) tl.fail('You already move like that.'); if (tl.owner) return {}; if (SYS().sp(c).free < 1) tl.fail('That takes a skill point. Or keep using it: it comes at level ' + ON[on].lv + '.');
    k.arts = k.arts || {}; (k.arts[st] = k.arts[st] || []).push(on); return { style: st, on: on, name: STYLES[st][on][0] };
  };
  EXT.drill = function (c, k, a, x, tl) { // blows at the posts and at straw
    if (tl.owner) return {}; var st = String(a.style || ''); if (!STYLES[st]) tl.fail('What art is that?'); var room = clamp((tl.now - (k.drillAt || tl.now - 6e4)) / 900, 0, 40), n = Math.min(Math.floor(+a.n || 0), Math.floor(room)); k.drillAt = tl.now; if (n < 1) return { n: 0 }; if (n >= 5) SYS().bountyTick(c, 'train'); return { n: n, ups: gain(c, st, n * 0.5), lv: level(c, st), style: st };
  };
  function gain(c, st, n) { return SYS().skillXp(c, 'a:' + st, n * SYS().skNeed(1) / 22); } // some twenty blows of real fighting to a level, at first
  function spent(k) { var n = 0, a = (k && k.arts) || {}; for (var s in a) n += a[s].length; return n; }
  root.ELY_ARTS = { ON: ON, ORDER: ORDER, STYLES: STYLES, KIT: KIT, FLOW_MAX: FLOW_MAX, LINK_MS: LINK_MS, FLY: FLY, styleOf: styleOf, level: level, knows: knows, choose: choose, apply: apply, thrown: thrown, judge: judge, gain: gain, spent: spent };
})(typeof window !== 'undefined' ? window : globalThis);
