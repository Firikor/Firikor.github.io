/* Live WebGL backgrounds. <canvas class="bg-gl" data-bg="nebula|tunnel"> */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HEAD = [
    'precision highp float;',
    'uniform vec2 R;uniform float T;uniform vec2 M;',
    'vec3 pal(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}',
    'float stars(vec2 uv,float s){vec2 g=floor(uv*s),f=fract(uv*s)-0.5;float h=h21(g);',
    ' float d=length(f-vec2(h-0.5,fract(h*13.0)-0.5)*0.7);',
    ' return step(0.9,h)*smoothstep(0.06,0.0,d)*(0.6+0.4*sin(T*2.0+h*40.0));}'
  ].join('\n');

  var SHADERS = {
    nebula: HEAD + [
      'void main(){',
      '  vec2 uv=(gl_FragCoord.xy-0.5*R)/min(R.x,R.y);',
      '  vec2 m=(M-0.5)*0.25;',
      '  vec2 p=uv*1.6+m;',
      '  float t=T*0.035;',
      '  vec2 q=vec2(fbm(p+t),fbm(p+vec2(5.2,1.3)-t));',
      '  vec2 r=vec2(fbm(p+3.5*q+vec2(1.7,9.2)+t*1.4),fbm(p+3.5*q+vec2(8.3,2.8)-t));',
      '  float f=fbm(p+3.5*r);',
      '  vec3 vio=vec3(0.42,0.16,0.95),mag=vec3(1.0,0.2,0.62),cya=vec3(0.1,0.8,1.0),amb=vec3(1.0,0.55,0.2);',
      '  float s1=smoothstep(0.25,0.75,f+0.15*sin(T*0.05));float s2=smoothstep(0.55,0.95,length(q));',
      '  vec3 hue=mix(mix(vio,mag,s1),cya,s2*0.8);',
      '  hue=mix(hue,amb,smoothstep(0.7,0.95,r.y)*0.6);',
      '  vec3 c=hue*pow(f,2.0)*1.7;',
      '  c+=mix(mag,cya,r.x)*pow(max(r.y-0.4,0.0),2.0)*1.4;',
      '  c*=0.75;',
      '  float v=length(uv);',
      '  c+=vec3(0.5,0.25,0.9)*0.25*exp(-v*v*3.0);',
      '  c*=1.0-0.55*smoothstep(0.3,1.3,v);',
      '  c+=vec3(1.0)*stars(uv+m*0.3,60.0)+vec3(0.8,0.9,1.0)*stars(uv+m*0.6+3.1,32.0)*0.8;',
      '  c+=(h21(gl_FragCoord.xy+fract(T))-0.5)*0.03;',
      '  gl_FragColor=vec4(c,1.0);',
      '}'
    ].join('\n'),
    elysium: HEAD + [
      'void main(){',
      '  vec2 uv=(gl_FragCoord.xy-0.5*R)/min(R.x,R.y);',
      '  vec2 m=(M-0.5)*0.12;',
      '  vec2 p=uv+m;',
      '  float y=p.y;',
      '  vec3 top=vec3(0.07,0.04,0.2),mid=vec3(0.42,0.22,0.62),hor=vec3(1.0,0.72,0.45);',
      '  vec3 c=mix(hor,mid,smoothstep(-0.18,0.12,y));',
      '  c=mix(c,top,smoothstep(0.1,0.6,y));',
      '  c+=vec3(1.0,0.8,0.5)*0.55*exp(-pow(length((p-vec2(0.0,-0.16))*vec2(0.6,2.2)),2.0)*3.0);',
      '  for(int k=0;k<3;k++){float fk=float(k);',
      '    float y0=0.28+0.09*fk+0.06*sin(p.x*2.2+T*0.25+fk*2.0)+0.12*(fbm(vec2(p.x*1.4+T*0.04,fk*3.0))-0.5);',
      '    float band=exp(-pow((y-y0)*14.0,2.0));',
      '    float rays=0.55+0.45*fbm(vec2(p.x*9.0+fk,T*0.25));',
      '    vec3 ac=mix(vec3(0.2,1.0,0.75),vec3(0.75,0.45,1.0),fk*0.5+0.25*sin(T*0.1+p.x));',
      '    c+=ac*band*rays*0.5;}',
      '  c+=vec3(1.0)*stars(p*vec2(1.0,1.0),70.0)*smoothstep(0.05,0.5,y);',
      '  float cl=fbm(vec2(p.x*2.2+T*0.015,p.y*7.0)+vec2(0.0,T*0.01));',
      '  float sea=smoothstep(-0.12,-0.3,y);',
      '  vec3 cloudCol=mix(vec3(1.0,0.82,0.62),vec3(0.62,0.48,0.85),smoothstep(-0.2,-0.6,y));',
      '  c=mix(c,cloudCol*(0.75+0.5*cl),sea*smoothstep(0.35,0.7,cl+0.2));',
      '  vec2 mg=vec2(p.x*16.0,p.y*16.0-T*0.6);vec2 mi=floor(mg);float mh=h21(mi);',
      '  float md=length(fract(mg)-0.5-vec2(sin(T+mh*20.0)*0.2,0.0));',
      '  c+=vec3(1.0,0.9,0.6)*step(0.92,mh)*smoothstep(0.08,0.0,md)*0.9;',
      '  c*=1.0-0.35*smoothstep(0.6,1.3,length(uv));',
      '  gl_FragColor=vec4(c,1.0);',
      '}'
    ].join('\n'),
    tunnel: HEAD + [
      'void main(){',
      '  vec2 uv=(gl_FragCoord.xy-0.5*R)/min(R.x,R.y);',
      '  uv+=(M-0.5)*vec2(-0.2,0.2);',
      '  float r=length(uv);float a=atan(uv.y,uv.x);',
      '  float z=0.35/(r+0.02)+T*0.9;',
      '  float seg=6.0;float aa=a/6.28318*seg*4.0;',
      '  float gx=abs(fract(aa)-0.5);float gz=abs(fract(z*1.2)-0.5);',
      '  float grid=smoothstep(0.47,0.5,max(gx,gz));',
      '  vec2 cell=vec2(floor(aa),floor(z*1.2));',
      '  float h=h21(cell);',
      '  float pkt=step(0.88,h)*(0.5+0.5*sin(T*6.0+h*50.0));',
      '  float fog=smoothstep(0.02,0.5,r);',
      '  vec3 base=mix(vec3(0.0,1.0,0.65),vec3(0.0,0.75,1.0),0.5+0.5*sin(z*0.3+a));',
      '  vec3 c=base*(grid*0.9+pkt*0.6)*fog;',
      '  c+=vec3(0.6,1.0,0.9)*exp(-r*r*120.0)*0.9;',
      '  c+=base*0.06*fog;',
      '  c*=1.0-0.4*smoothstep(0.5,1.2,r);',
      '  c+=(h21(gl_FragCoord.xy+fract(T))-0.5)*0.04;',
      '  gl_FragColor=vec4(c,1.0);',
      '}'
    ].join('\n')
  };

  document.querySelectorAll('canvas.bg-gl').forEach(function (cv) {
    var kind = cv.getAttribute('data-bg') || 'nebula';
    var gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: kind === 'nebula' }) || cv.getContext('experimental-webgl');
    if (!gl) { cv.classList.add('nogl'); return; }
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr = gl.createProgram();
    try {
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, SHADERS[kind]));
      gl.linkProgram(pr);
    } catch (e) { cv.classList.add('nogl'); console.warn(e); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uM = gl.getUniformLocation(pr, 'M');
    var scale = kind === 'nebula' ? 0.5 : 0.75;
    function size() {
      var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2) * scale;
      cv.width = Math.max(1, Math.round(w * d)); cv.height = Math.max(1, Math.round(h * d));
      gl.viewport(0, 0, cv.width, cv.height);
    }
    size(); addEventListener('resize', size);
    var mx = .5, my = .5, tx = .5, ty = .5;
    addEventListener('pointermove', function (e) { tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; });
    var t0 = performance.now(), visible = true;
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(cv);
    function frame(now) {
      if (visible && !document.hidden) {
        mx += (tx - mx) * .04; my += (ty - my) * .04;
        gl.uniform2f(uR, cv.width, cv.height);
        gl.uniform1f(uT, reduce ? 20 : (now - t0) / 1000 + 20);
        gl.uniform2f(uM, mx, my);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!reduce) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})();
