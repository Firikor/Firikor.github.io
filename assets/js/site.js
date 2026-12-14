(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* theme toggle */
  var root = document.documentElement, btn = document.getElementById('theme');
  if (btn) btn.addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  /* home: letters lean toward the cursor and get heavier */
  var name = document.getElementById('name');
  if (name && !reduce) {
    var text = name.textContent; name.textContent = '';
    var chars = text.split('').map(function (c) {
      var s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.setAttribute('aria-hidden', 'true');
      name.appendChild(s); return s;
    });
    var raf = null, px = -9999, py = -9999;
    function frame() {
      raf = null;
      chars.forEach(function (s) {
        var r = s.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var dx = px - cx, dy = py - cy, d = Math.sqrt(dx * dx + dy * dy);
        var k = Math.max(0, 1 - d / 420);
        s.style.fontWeight = Math.round(500 + 300 * k);
        s.style.transform = 'translate(' + (dx * k * 0.06).toFixed(1) + 'px,' + (dy * k * 0.1 - k * 14).toFixed(1) + 'px) rotate(' + (dx * k * 0.02).toFixed(2) + 'deg)';
      });
    }
    window.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(frame); });
    document.addEventListener('pointerleave', function () { px = py = -9999; if (!raf) raf = requestAnimationFrame(frame); });
    frame();
  }

  /* feedback widget */
  var open = document.getElementById('fb-open'), fb = document.getElementById('fb'), x = document.getElementById('fb-x');
  function toggle(show) {
    fb.hidden = !show; open.setAttribute('aria-expanded', String(show));
    if (show) fb.querySelector('textarea').focus();
  }
  if (open && fb) {
    open.addEventListener('click', function () { toggle(fb.hidden); });
    x.addEventListener('click', function () { toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !fb.hidden) toggle(false); });
  }

  /* contact: prefill from ?re=Post title */
  var re = new URLSearchParams(location.search).get('re');
  var sub = document.getElementById('subject');
  if (re && sub) sub.value = 'Re: ' + re;

  /* all forms → Web3Forms (or email fallback) */
  var S = window.SITE || {};
  if (new URLSearchParams(location.search).get('sent')) {
    var st0 = document.querySelector('[data-form] .form-status');
    if (st0) { st0.className = 'form-status ok'; st0.textContent = 'sent ✦'; }
  }
  document.querySelectorAll('[data-form]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      if (data.get('botcheck')) return;
      var submit = form.querySelector('[type=submit]');

      if (!S.key) {
        if (S.email) {
          var body = (data.get('message') || '') + '\n\n— ' + (data.get('name') || '') + ' ' + (data.get('email') || '');
          location.href = 'mailto:' + S.email + '?subject=' + encodeURIComponent(data.get('subject') || 'Hello') + '&body=' + encodeURIComponent(body);
        } else {
          status.className = 'form-status err';
          status.textContent = 'form not set up yet';
        }
        return;
      }

      if (!data.get('access_key')) data.set('access_key', S.key);
      if (!data.get('from_name')) data.set('from_name', 'zebedi.co.uk');
      data.delete('botcheck'); data.delete('redirect');
      submit.disabled = true;
      status.className = 'form-status'; status.textContent = 'sending…';
      fetch('https://api.web3forms.com/submit', { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j.success) throw new Error(j.message || 'failed');
          form.reset();
          status.className = 'form-status ok'; status.textContent = 'sent ✦';
          if (window.FX) { var r = submit.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2); }
        })
        .catch(function () {
          status.className = 'form-status err'; status.textContent = 'failed, try again';
        })
        .finally(function () { submit.disabled = false; });
    });
  });
})();
