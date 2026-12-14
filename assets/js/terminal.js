(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var E = window.ESSAYS || [];

  /* clock */
  var clock = document.getElementById('clock');
  function tick() { if (clock) clock.textContent = new Date().toTimeString().slice(0, 8); }
  tick(); setInterval(tick, 1000);

  /* glyph rain */
  var cv = document.getElementById('rain'), cx = cv && cv.getContext('2d');
  var cols = [], fs = 16, rainOn = !reduce, W, H;
  var glyphs = 'アカサタナハマヤラワ01ZEBEDI<>/{}[]=+*#$%ΣΔΨλ∞';
  function size() {
    if (!cv) return;
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    cols = Array.from({ length: Math.ceil(W / fs) }, function () { return Math.random() * -H / fs; });
  }
  function rain() {
    if (!cx) return;
    if (rainOn) {
      cx.fillStyle = 'rgba(5,8,6,0.12)'; cx.fillRect(0, 0, W, H);
      cx.font = fs + 'px "JetBrains Mono", monospace';
      for (var i = 0; i < cols.length; i++) {
        var ch = glyphs[Math.floor(Math.random() * glyphs.length)], y = cols[i] * fs;
        cx.fillStyle = Math.random() > .975 ? '#d8ffe9' : '#39ff88';
        cx.fillText(ch, i * fs, y);
        cols[i] = (y > H && Math.random() > .975) ? 0 : cols[i] + 1;
      }
    }
    setTimeout(function () { requestAnimationFrame(rain); }, 50);
  }
  size(); addEventListener('resize', size); rain();

  /* esc → back */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && location.pathname.replace(/\/$/, '') !== (window.AIROOT || '/ai/').replace(/\/$/, '')) {
      if (window.FX && FX.suck && !reduce) FX.suck(innerWidth / 2, innerHeight / 2, window.AIROOT);
      else location.href = window.AIROOT;
    }
  });

  /* terminal (index page only) */
  var out = document.getElementById('out'), form = document.getElementById('prompt'), input = document.getElementById('cmd');
  if (!out) return;
  var term = document.getElementById('term');
  term.addEventListener('click', function () { if (!getSelection().toString()) input.focus(); });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function print(html, cls) { var p = document.createElement('p'); if (cls) p.className = cls; p.innerHTML = html; out.appendChild(p); return p; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function typeLines(lines, done) {
    if (reduce) { lines.forEach(function (l) { print(l[0], l[1]); }); return done(); }
    var i = 0;
    (function next() {
      if (i >= lines.length) return done();
      var l = lines[i++], p = print('', l[1]), txt = l[0], j = 0, isHtml = /</.test(txt);
      if (isHtml || txt.length > 70) { p.innerHTML = txt; return setTimeout(next, 90); }
      (function ch() {
        p.textContent = txt.slice(0, ++j);
        if (j < txt.length) setTimeout(ch, 8 + Math.random() * 14); else setTimeout(next, 120 + Math.random() * 160);
      })();
    })();
  }

  function go(url) {
    if (window.FX && FX.suck && !reduce) {
      var r = input.getBoundingClientRect(); FX.suck(r.left + 40, r.top + r.height / 2, url);
    } else location.href = url;
  }

  function ls() {
    if (!E.length) return print('0 files', 'dim');
    E.forEach(function (e, i) {
      print('<span class="amb">[' + pad(i + 1) + ']</span> <span class="dim">' + esc(e.date) + '</span>  <a href="' + esc(e.url) + '">' + esc(e.slug) + '.md</a>' +
        (e.desc ? '\n     <span class="dim">' + esc(e.desc) + '</span>' : ''));
    });
    print('type <span class="amb">read 1</span> or click a file.', 'dim');
  }

  var history = [], hi = 0;
  var cmds = {
    help: function () {
      print([
        '<span class="amb">help</span>         this list',
        '<span class="amb">ls</span>           list transmissions',
        '<span class="amb">read</span> &lt;n&gt;     open transmission n',
        '<span class="amb">latest</span>       open the newest one',
        '<span class="amb">whoami</span>       who runs this terminal',
        '<span class="amb">msg</span>          send me a message',
        '<span class="amb">rain</span>         toggle the glyph rain',
        '<span class="amb">clear</span>        clear screen',
        '<span class="amb">exit</span>         back to zebedi.co.uk'
      ].join('\n'));
    },
    ls: ls, dir: ls,
    read: function (a) {
      var n = parseInt(a, 10), e = E[n - 1] || E.find(function (x) { return x.slug === a || x.slug + '.md' === a; });
      if (!e) return print('read: ' + esc(a || '') + ': no such transmission. try <span class="amb">ls</span>', 'err');
      print('opening ' + esc(e.slug) + '.md …', 'dim'); go(e.url);
    },
    cat: function (a) { cmds.read(a); }, open: function (a) { cmds.read(a); },
    latest: function () { E.length ? cmds.read('1') : print('0 files', 'dim'); },
    whoami: function () { print('guest'); },
    msg: function () { go(window.CONTACT); },
    contact: function () { cmds.msg(); },
    rain: function () { rainOn = !rainOn; if (!rainOn) cx.clearRect(0, 0, W, H); print('rain ' + (rainOn ? 'on' : 'off'), 'dim'); },
    clear: function () { out.innerHTML = ''; },
    date: function () { print(new Date().toString()); },
    sudo: function () { print('permission denied', 'err'); },
    exit: function () { go(window.HOME); }, home: function () { cmds.exit(); }, cd: function (a) { if (a === '..' || a === '~') cmds.exit(); else print('cd: ' + esc(a || '') + ': permission denied', 'err'); }
  };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var raw = input.value.trim(); input.value = '';
    print('<span class="ps">guest@zebedi:~/ai$</span> ' + esc(raw));
    if (!raw) return;
    history.push(raw); hi = history.length;
    var parts = raw.split(/\s+/), c = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
    if (cmds[c]) cmds[c](arg); else print(esc(c) + ': command not found. type <span class="amb">help</span>', 'err');
    term.scrollIntoView({ block: 'end' });
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp' && hi > 0) { input.value = history[--hi]; e.preventDefault(); }
    if (e.key === 'ArrowDown') { hi = Math.min(history.length, hi + 1); input.value = history[hi] || ''; }
    if (e.key === 'Tab') {
      e.preventDefault();
      var m = Object.keys(cmds).filter(function (k) { return k.indexOf(input.value) === 0; });
      if (m.length === 1) input.value = m[0] + ' ';
    }
  });

  form.classList.add('hidden');
  function boot() {
    typeLines([
      ['ZEBEDI-OS v2.6.12', 'dim'],
      ['mounting ~/ai ..................... ok', 'dim'],
      ['<span class="big">AI_FUTURE</span>', ''],
      [E.length + ' file' + (E.length === 1 ? '' : 's') + ' · <span class="amb">help</span>', '']
    ], function () { form.classList.remove('hidden'); if (matchMedia('(pointer:fine)').matches) input.focus({ preventScroll: true }); });
  }
  // wait until the entry void has finished
  (function wait() {
    if (document.documentElement.classList.contains('voiding')) return setTimeout(wait, 150);
    setTimeout(boot, document.documentElement.classList.contains('emerge') ? 700 : 0);
  })();
})();
