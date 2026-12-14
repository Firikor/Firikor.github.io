/* Falling through the void. VOID.play({dur, onDone}) is reusable; the entry plays once per session. */
(function () {
  var root = document.documentElement;

  function finish() {
    try { sessionStorage.setItem('voided', '1'); } catch (e) {}
    root.classList.remove('voiding');
    root.classList.add('emerge');
    setTimeout(function () { root.classList.remove('emerge'); }, 1600);
  }

  function play(opts) {
  opts = opts || {};
  var cv = document.createElement('canvas');
  cv.id = 'void-cv';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false }) ||
           cv.getContext('experimental-webgl');
  if (!gl) { cv.remove(); return opts.onDone && opts.onDone(null, null); }

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 R;uniform float D;uniform float P;uniform float T;uniform vec2 M;',
    'vec3 pal(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'vec3 scene(vec2 uv){',
    '  float r=length(uv);float a=atan(uv.y,uv.x);',
    '  float z=0.5/(r+0.015)+D;',
    '  float tw=a+0.6*sin(z*0.15+T*0.3)+z*0.12;',
    '  float k=6.28318/7.0;',
    '  float fa=abs(mod(tw,k)-0.5*k)/k;',
    '  float rings=0.5+0.5*sin(z*2.2);',
    '  float petals=0.5+0.5*sin(fa*25.0-z*1.3);',
    '  float lace=0.5+0.5*sin((fa*12.0+z*0.7)*3.0);',
    '  float v=pow(clamp(rings*0.45+petals*0.4+lace*0.25,0.0,1.5),2.2+2.5*P);',
    '  vec3 c=pal(z*0.045+fa*0.8+T*0.05)*v*1.6;',
    '  c+=pal(z*0.02+0.5)*pow(petals*rings,6.0)*1.6;',
    '  float hole=0.08+0.14*P;',
    '  c*=smoothstep(hole*0.6,hole*2.4,r);',
    '  c+=vec3(1.0,0.82,1.0)*exp(-pow((r-hole)*38.0,2.0))*(0.5+1.5*P);',
    '  float ac=(a/6.28318+0.5)*90.0;',
    '  vec2 id=vec2(floor(ac),floor(z*0.8));',
    '  float s=step(0.93,h21(id));',
    '  float w=1.0-abs(fract(ac)-0.5)*2.0;',
    '  c+=vec3(1.0)*s*pow(w,6.0)*pow(fract(z*0.8),3.0)*smoothstep(hole,hole*3.0,r)*(1.0+3.0*P);',
    '  return c;',
    '}',
    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-0.5*R)/min(R.x,R.y);',
    '  uv+=(M-0.5)*vec2(-0.25,0.25)*(1.0-P);',
    '  float rot=T*0.15+P*P*3.0;',
    '  uv=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*uv;',
    '  float ab=0.006+0.04*P*P;',
    '  vec3 col;',
    '  col.r=scene(uv*(1.0-ab)).r;',
    '  col.g=scene(uv).g;',
    '  col.b=scene(uv*(1.0+ab)).b;',
    '  float lum=dot(col,vec3(0.299,0.587,0.114));',
    '  col=max(mix(vec3(lum),col,1.4+1.6*P),0.0);',
    '  col*=1.0-0.15*P;',
    '  col*=1.0-0.45*smoothstep(0.4,1.1,length(uv));',
    '  col=col/(1.0+col*0.35);',
    '  col=pow(col,vec3(0.85));',
    '  col+=(h21(gl_FragCoord.xy+fract(T)*100.0)-0.5)*0.07;',
    '  col=mix(col,vec3(1.0),smoothstep(0.86,0.97,P));',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var pr;
  try {
    pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
  } catch (e) { cv.remove(); return opts.onDone && opts.onDone(null, null); }
  gl.useProgram(pr);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {};
  ['R', 'D', 'P', 'T', 'M'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });

  function size() {
    var s = Math.min(window.devicePixelRatio || 1, 1.5) * (innerWidth * innerHeight > 1.6e6 ? 0.7 : 1);
    cv.width = Math.round(innerWidth * s); cv.height = Math.round(innerHeight * s);
    gl.viewport(0, 0, cv.width, cv.height);
  }
  size(); addEventListener('resize', size);
  if (opts.z) cv.style.zIndex = opts.z;

  var mx = 0.5, my = 0.5, tmx = 0.5, tmy = 0.5;
  addEventListener('pointermove', function (e) { tmx = e.clientX / innerWidth; tmy = e.clientY / innerHeight; });

  var DUR = opts.dur || 4.6, el = 0, D = 0, last = performance.now(), t0 = last, bonus = 0, done = false;
  function skip() { if (el < DUR * 0.86) bonus += DUR * 0.86 - el; }
  if (opts.skippable !== false) {
    cv.addEventListener('pointerdown', skip);
    addEventListener('keydown', skip, { once: true });
  }

  (function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    el = (now - t0) / 1000 + bonus;
    var P = Math.min(1, el / DUR);
    D += (0.8 + 17 * P * P * P) * dt;
    mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
    gl.uniform2f(U.R, cv.width, cv.height);
    gl.uniform1f(U.D, D); gl.uniform1f(U.P, P); gl.uniform1f(U.T, el);
    gl.uniform2f(U.M, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (P >= 1 && !done) {
      done = true;
      removeEventListener('resize', size);
      if (opts.onDone) opts.onDone(cv, gl);
      return;
    }
    requestAnimationFrame(frame);
  })(last);
  }

  window.VOID = { play: play };
  if (!root.classList.contains('voiding')) return;
  play({ dur: 4.6, onDone: function (cv, gl) {
    finish();
    if (!cv) return;
    cv.classList.add('gone');
    if (window.FX) setTimeout(function () { FX.burst(innerWidth / 2, innerHeight / 2, { n: 320, power: 1100 }); }, 120);
    setTimeout(function () { cv.remove(); var ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }, 800);
  } });
})();
