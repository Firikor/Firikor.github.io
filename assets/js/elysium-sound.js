/* Elysium's sound (v12): everything is made on the spot, nothing is downloaded. Every sound comes from somewhere: it is louder near, and to one side.
   Hearing is something you can lose: then the world goes dull and far away and a thin tone rings in its place. No DOM needed beyond WebAudio. */
(function () {
  'use strict';
  var ac = null, out, muff, ring, ringG, wind, windG, deaf = 0, ear = { x: 0, z: 0, yaw: 0 }, buf = null, next = { step: 0, bird: 4, cricket: 1, heart: 0, call: 6 };
  function on() { return window.ELY_UI && window.ELY_UI.SFX ? window.ELY_UI.SFX.on : true; }
  function start() {
    if (ac || !(window.AudioContext || window.webkitAudioContext)) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    muff = ac.createBiquadFilter(); muff.type = 'lowpass'; muff.frequency.value = 18000; out = ac.createGain(); out.gain.value = 0.9; out.connect(muff); muff.connect(ac.destination);
    ring = ac.createOscillator(); ring.frequency.value = 6200; ringG = ac.createGain(); ringG.gain.value = 0; ring.connect(ringG); ringG.connect(ac.destination); ring.start();
    var n = ac.sampleRate * 2, b = buf = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    wind = ac.createBufferSource(); wind.buffer = b; wind.loop = true; var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 0.6; windG = ac.createGain(); windG.gain.value = 0; wind.connect(f); f.connect(windG); windG.connect(out); wind.start(); wind._f = f;
  }
  function place(pos, reach) { // a gain and a side for a point in the world
    var g = ac.createGain(), v = 1; if (pos) { var dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz); v = Math.max(0, 1 - d / (reach || 45)); v *= v; if (ac.createStereoPanner && d > 0.8) { var p = ac.createStereoPanner(), a = Math.atan2(dx, dz) - ear.yaw; p.pan.value = Math.max(-0.85, Math.min(0.85, -Math.sin(a))); g.connect(p); p.connect(out); } else g.connect(out); } else g.connect(out);
    g.gain.value = v; return v > 0.004 ? g : null;
  }
  function tone(o) { if (!ac) return; var t = ac.currentTime + (o.at || 0), g0 = place(o.pos, o.reach); if (!g0) return; var s = ac.createOscillator(), g = ac.createGain(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + o.d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v, t + (o.up || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d); if (o.vib) { var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + o.d); } s.connect(g); g.connect(g0); s.start(t); s.stop(t + o.d + 0.05); }
  function noise(o) { if (!ac) return; var t = ac.currentTime + (o.at || 0), g0 = place(o.pos, o.reach); if (!g0) return; var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = o.t || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d); f.Q.value = o.q || 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v, t + (o.up || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d); s.connect(f); f.connect(g); g.connect(g0); s.start(t, Math.random()); s.stop(t + o.d + 0.05); }
  var VOICE = { // [throat pitch, end pitch, roughness Hz, roughness depth, breath]
    wolves: [92, 62, 27, 16, 420], raptors: [410, 760, 34, 120, 1900], ents: [44, 31, 7, 7, 170], vines: [130, 210, 15, 40, 2600], serpents: [70, 60, 40, 10, 4800], wyverns: [120, 58, 22, 30, 700], swarms: [310, 350, 90, 60, 3200], malformed: [66, 48, 18, 26, 360], mimics: [180, 96, 44, 60, 1400], gleaners: [520, 390, 60, 90, 2600], toads: [58, 34, 12, 14, 240], rollers: [50, 38, 5, 5, 900], stags: [880, 1320, 6, 30, 5200], humanoid: [150, 105, 9, 5, 900] };
  function voice(fam, pos, v, d) { var a = VOICE[fam] || VOICE.wolves; tone({ f: a[0], to: a[1], d: d, v: v, w: 'sawtooth', up: d * 0.35, vib: [a[2], a[3]], pos: pos, reach: 60 }); noise({ f: a[4], d: d, v: v * 0.8, up: d * 0.4, pos: pos, reach: 50, q: 1.6 }); }
  var S = {
    growl: function (o) { voice(o.fam, o.pos, 0.09, 0.9); },
    windup: function (o) { voice(o.fam, o.pos, o.heavy ? 0.17 : 0.07, o.heavy ? 1.1 : 0.4); }, // what you hear before a blow
    hurt: function (o) { voice(o.fam, o.pos, 0.1, 0.28); },
    hit: function (o) { var k = Math.min(1, o.k || 0.4); noise({ f: 260, to: 90, d: 0.12 + k * 0.1, v: 0.18 + 0.25 * k, t: 'lowpass', pos: o.pos }); tone({ f: 120, to: 42, d: 0.16, v: 0.2 + 0.2 * k, pos: o.pos }); },
    vital: function (o) { noise({ f: 1900, to: 300, d: 0.1, v: 0.22, pos: o.pos, q: 2 }); noise({ f: 700, to: 120, d: 0.24, v: 0.24, pos: o.pos, at: 0.03 }); tone({ f: 66, to: 34, d: 0.4, v: 0.3, pos: o.pos }); },
    whoosh: function (o) { noise({ f: 500, to: 1500, d: 0.24, v: 0.07, up: 0.09, pos: o.pos }); },
    land: function (o) { noise({ f: 180, d: 0.16, v: 0.2, t: 'lowpass', pos: o.pos }); },
    step: function (o) { var c = o.zone === 'city' || o.zone === 'hollows'; noise({ f: c ? 1100 : 520, to: c ? 500 : 240, d: c ? 0.05 : 0.09, v: (o.v || 1) * (c ? 0.035 : 0.05), pos: o.pos, reach: 25 }); if (c) tone({ f: 170, to: 90, d: 0.05, v: 0.03 * (o.v || 1), pos: o.pos, reach: 25 }); },
    fall: function (o) { voice(o.fam, o.pos, 0.12, 1.2); noise({ f: 120, d: 0.5, v: 0.26, t: 'lowpass', pos: o.pos, at: 0.35 }); },
    thunder: function (o) { noise({ f: 2600, to: 200, d: 0.35, v: 0.4, pos: o.pos, reach: 120 }); noise({ f: 90, d: 1.9, v: 0.5, t: 'lowpass', up: 0.03, pos: o.pos, reach: 160 }); tone({ f: 58, to: 27, d: 1.2, v: 0.35, pos: o.pos, reach: 140 }); },
    levelup: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone({ f: f, d: 0.5 - i * 0.05, v: 0.055, w: 'triangle', at: i * 0.09 }); tone({ f: f / 2, d: 0.6, v: 0.03, w: 'sine', at: i * 0.09 }); }); },
    system: function () { tone({ f: 880, d: 0.1, v: 0.05, w: 'square' }); tone({ f: 1320, d: 0.22, v: 0.04, w: 'triangle', at: 0.07 }); },
    chime: function (o) { var f = [392, 440, 523, 587, 659, 784, 880, 1046][(o.n || 0) % 8]; tone({ f: f, d: 0.9, v: 0.09, w: 'triangle', pos: o.pos, reach: 70 }); tone({ f: f * 2.01, d: 0.6, v: 0.03, pos: o.pos, reach: 70 }); },
    speak: function (o) { tone({ f: 62 + (o.n % 5) * 7, to: 50, d: 0.16, v: 0.11, w: 'triangle', up: 0.03 }); tone({ f: 124 + (o.n % 7) * 9, d: 0.1, v: 0.03, w: 'sine', up: 0.03 }); },
    /* each kind of energy has its own voice: gathering (form), leaving (go), arriving (hit), breaking (boom) */
    hiss: function (o) { noise({ f: 5200, to: 2600, d: 0.5 + 0.5 * (o.v || 0.4), v: 0.05 + 0.09 * (o.v || 0.4), up: 0.02, pos: o.pos }); noise({ f: 900, to: 500, d: 0.3, v: 0.05 * (o.v || 0.4), pos: o.pos }); }, // water leaving skin
    weave: function (o) { var m = o.fam, z = o.zone, b = o.k ? 1.6 : 1, p = o.pos;
      if (z === 'form') { if (m === 'heat') noise({ f: 300, to: 900, d: 0.3, v: 0.07, up: 0.2, pos: p }); else if (m === 'launch') noise({ f: 240, to: 420, d: 0.26, v: 0.1, up: 0.12, t: 'lowpass', pos: p }); else if (m === 'cool') tone({ f: 1400, to: 2300, d: 0.3, v: 0.025, w: 'triangle', up: 0.12, pos: p }); else if (m === 'current') noise({ f: 3200, d: 0.16, v: 0.05, q: 6, pos: p }); else tone({ f: 220, to: 440, d: 0.3, v: 0.05, w: 'sine', up: 0.2, pos: p }); return; }
      if (z === 'go') { if (m === 'current') { noise({ f: 2600, to: 700, d: 0.22, v: 0.26, pos: p }); tone({ f: 90, to: 55, d: 0.25, v: 0.12, w: 'sawtooth', pos: p }); } else if (m === 'light') tone({ f: 1250, to: 520, d: 0.35, v: 0.07, w: 'sine', pos: p }); else if (m === 'press' || m === 'haste') { tone({ f: 88, to: 40, d: 0.32, v: 0.3 * b * 0.7, pos: p }); noise({ f: 340, to: 120, d: 0.28, v: 0.14, t: 'lowpass', pos: p }); } else noise({ f: m === 'heat' ? 420 : 700, to: m === 'heat' ? 1300 : 1900, d: 0.32, v: 0.12, up: 0.07, pos: p }); return; }
      if (m === 'heat') { noise({ f: 700, to: 150, d: 0.45 * b, v: 0.24, t: 'lowpass', pos: p }); tone({ f: 85, to: 40, d: 0.3 * b, v: 0.2, pos: p }); } else if (m === 'cool') { [2100, 2750, 3300].forEach(function (f, i) { tone({ f: f, to: f * 0.8, d: 0.22, v: 0.035, w: 'triangle', at: i * 0.03, pos: p }); }); noise({ f: 4200, d: 0.12, v: 0.09, pos: p }); } else if (m === 'launch') { noise({ f: 420, to: 90, d: 0.22 * b, v: 0.3, t: 'lowpass', pos: p }); tone({ f: 105, to: 38, d: 0.25 * b, v: 0.28, pos: p }); } else if (m === 'current') { noise({ f: 3000, to: 900, d: 0.18, v: 0.26, pos: p }); noise({ f: 1500, d: 0.1, v: 0.14, at: 0.08, pos: p }); } else if (m === 'light') tone({ f: 1700, to: 850, d: 0.4, v: 0.06, w: 'triangle', pos: p }); else { tone({ f: 130, to: 48, d: 0.35, v: 0.2, pos: p }); noise({ f: 600, to: 200, d: 0.2, v: 0.12, pos: p }); }
      if (z === 'boom') { noise({ f: 170, d: 0.7, v: 0.34, t: 'lowpass', pos: p, reach: 90 }); tone({ f: 62, to: 26, d: 0.6, v: 0.3, pos: p, reach: 90 }); } },
    /* v34: loose matter. Earth is dull, gravel rattles, sand hisses, water slaps, ice and glass ring */
    take: function (o) { var m = o.fam, wet = m === 'water' || m === 'mud'; noise({ f: m === 'air' ? 700 : wet ? 420 : 300, to: m === 'air' ? 1900 : wet ? 900 : 620, d: 0.24, v: 0.08 + 0.14 * (o.v || 0.3), up: 0.12, t: m === 'air' ? undefined : 'lowpass', pos: o.pos }); },
    patter: function (o) { var m = o.fam, d = +o.zone || 0.006, v = 0.03 + 0.12 * (o.v || 0.2), n = d < 0.001 ? 1 : 3; if (m === 'water') { noise({ f: 900, to: 320, d: 0.11, v: v, pos: o.pos }); return; } if (m === 'ice' || m === 'glass') { tone({ f: 2400 + 900 * Math.random(), to: 1700, d: 0.09, v: v * 0.5, w: 'triangle', pos: o.pos }); } for (var i = 0; i < n; i++) noise({ f: d < 0.001 ? 3200 : d > 0.012 ? 1500 - 500 * Math.random() : 620 + 300 * Math.random(), to: d < 0.001 ? 2000 : 260, d: d < 0.001 ? 0.16 : 0.045, v: v * (0.5 + 0.5 * Math.random()), at: i * 0.028 * (1 + Math.random()), pos: o.pos, reach: 40 }); },
    boom: function (o) { S.burst(o); },
    glint: function (o) { tone({ f: 2350, to: 1750, d: 0.13, v: 0.06, w: 'triangle', pos: o.pos }); }, // it has committed
    burst: function (o) { noise({ f: 160, d: 0.7, v: 0.4, t: 'lowpass', pos: o.pos, reach: 120 }); tone({ f: 70, to: 26, d: 0.7, v: 0.35, pos: o.pos, reach: 120 }); }
  };
  window.ELY_SOUND = {
    start: start, get deaf() { return deaf; },
    play: function (k, o) { if (!ac || !on() || !S[k]) return; try { S[k](o || {}); } catch (e) {} },
    /* called about ten times a second: { x, z, yaw, zone, day, deaf 0..1, hp 0..1, speed, near: [entities] } */
    tick: function (dt, o) {
      if (!ac) return; if (ac.state === 'suspended') ac.resume(); ear = o; deaf += (o.deaf - deaf) * Math.min(1, dt * 5); var t = ac.currentTime, live = on() && !o.quiet;
      out.gain.setTargetAtTime(live ? 0.9 * (1 - 0.82 * deaf) : 0, t, 0.08); muff.frequency.setTargetAtTime(18000 * Math.pow(0.012, deaf), t, 0.08); ringG.gain.setTargetAtTime(live ? 0.028 * deaf : 0, t, 0.2);
      windG.gain.setTargetAtTime(o.zone === 'city' ? 0.012 : 0.03 + 0.012 * Math.sin(t * 0.3), t, 0.6); wind._f.frequency.setTargetAtTime(280 + 120 * Math.sin(t * 0.17), t, 0.6); if (!live) return;
      var far = function (r) { var a = Math.random() * 6.283; return { x: o.x + Math.cos(a) * r, z: o.z + Math.sin(a) * r }; };
      if (o.zone !== 'city') {
        if ((next.bird -= dt) <= 0) { next.bird = 3 + Math.random() * 8; if (o.day > 0.2) { var p = far(12 + Math.random() * 16), f = 2100 + Math.random() * 1500; for (var i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) tone({ f: f * (1 + 0.12 * (i % 2)), to: f * 1.25, d: 0.11, v: 0.035, at: i * 0.15, pos: p }); } }
        if ((next.cricket -= dt) <= 0) { next.cricket = 0.7 + Math.random() * 0.9; if (o.day < 0.12) { var q = far(9 + Math.random() * 10); for (var j = 0; j < 3; j++) tone({ f: 4300, d: 0.045, v: 0.012, at: j * 0.06, pos: q }); } }
      }
      if ((next.call -= dt) <= 0) { next.call = 5 + Math.random() * 7; var m = o.near && o.near[Math.floor(Math.random() * o.near.length)]; if (m) voice(m.fam, m.pos, 0.05, 0.8); } // you can hear what is out there
      if (o.hp < 0.3 && (next.heart -= dt) <= 0) { next.heart = 0.55 + o.hp; tone({ f: 58, to: 38, d: 0.14, v: 0.3 }); tone({ f: 50, to: 34, d: 0.16, v: 0.22, at: 0.17 }); }
    }
  };
  ['pointerdown', 'keydown'].forEach(function (e) { document.addEventListener(e, start, { once: true }); });
})();

/* People speak aloud (v28), with the voices your own device already has: nothing is downloaded and nothing you hear is sent anywhere by the game. Everybody keeps their own voice: it is picked from their name. */
(function () {
  'use strict';
  var T = window.speechSynthesis, busy = 0, until = 0, FIX = { 'The God of Games': [0.55, 0.92, 'm'], Wren: [1.7, 1.05, 'f'], Maren: [1.05, 0.95, 'f'], Dunstan: [0.75, 0.95, 'm'], 'Old Osk': [0.6, 0.85, 'm'], Osk: [0.6, 0.85, 'm'], Pell: [0.95, 1.12, 'm'], 'Old Hollowbark': [0.3, 0.7, 'm'], Azarius: [0.5, 0.85, 'm'], 'Brother Ilo': [0.9, 1, 'm'], Tallow: [0.8, 0.8, 'm'], 'Mother Quill': [0.85, 1.05, 'f'], 'The Under-Choir': [0.4, 0.8, 'm'] };
  var FEM = /female|zira|susan|hazel|samantha|karen|moira|tessa|fiona|victoria|serena|libby|sonia|aria|jenny|kate|martha|stephanie/i, MAL = /\bmale|david|mark|george|daniel|alex|fred|oliver|ryan|guy|james|arthur|thomas/i;
  function hash(t) { var n = 7; for (var i = 0; i < t.length; i++) n = (n * 31 + t.charCodeAt(i)) >>> 0; return n; }
  function on() { try { return !!T && localStorage.getItem('ely.voice') !== '0' && !(window.ELY_UI && window.ELY_UI.SFX && window.ELY_UI.SFX.on === false); } catch (e) { return !!T; } }
  function pick(who, sex) { var L = T.getVoices().filter(function (v) { return /^en/i.test(v.lang); }), G = L.filter(function (v) { return /GB/i.test(v.lang); }); if (G.length > 1) L = G; var M = L.filter(function (v) { return sex === 'f' ? FEM.test(v.name) : sex === 'm' ? MAL.test(v.name) && !FEM.test(v.name) : true; }); if (M.length) L = M; return L[hash(who) % (L.length || 1)] || null; }
  function clean(t) { return String(t || '').replace(/https?:\/\/\S+/g, 'a link').replace(/[“”"*_`<>~|]/g, '').replace(/—+/g, ', ').slice(0, 400).trim(); }
  if (T && T.getVoices) T.getVoices(); // the first call is what makes some browsers go and fetch the list
  window.ELY_VOICE = {
    get on() { return on(); }, get busy() { return busy > 0 && performance.now() < until && !!T && (T.speaking || T.pending); } /* some browsers lose their voice half way and never say so */, get able() { return !!T; },
    set: function (v) { try { localStorage.setItem('ely.voice', v ? '1' : '0'); } catch (e) {} if (!v) this.stop(); },
    stop: function () { busy = 0; until = 0; if (T) T.cancel(); },
    /* say it now, instead of whatever was being said; or after it (queue) */
    say: function (who, text, queue) { text = clean(text); if (!on() || !/[a-z0-9]/i.test(text)) return; who = who || 'narrator'; try { if (!queue) this.stop(); var u = new SpeechSynthesisUtterance(text), h = hash(who), f = FIX[who] || [0.75 + (h % 60) / 100, 0.92 + (h % 17) / 100, null], v = pick(who, f[2]); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB'; u.pitch = f[0]; u.rate = f[1]; u.volume = 0.95; busy++; until = Math.max(until, performance.now()) + 1800 + text.length * 95 / f[1]; u.onend = u.onerror = function () { busy = Math.max(0, busy - 1); }; T.speak(u); } catch (e) {} }
  };
})();
