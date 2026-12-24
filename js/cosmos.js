/* =========================================================
   cosmos.js — living WebGL night sky (fixed background)
   Procedural rotating Milky Way, nebulas, twinkling stars.
   Falls back to a lightweight 2D star canvas if WebGL is absent.
   ========================================================= */
(function () {
  'use strict';
  var canvas = document.getElementById('cosmos');
  if (!canvas) return;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = { scroll: 0, px: 0, py: 0, tint: [0.9, 0.95, 1.1], tintTarget: [0.9, 0.95, 1.1] };
  window.Cosmos = {
    setScroll: function (v) { state.scroll = v; },
    setPointer: function (nx, ny) { state.px = nx; state.py = ny; },
    setMood: function (r, g, b) { state.tintTarget = [r, g, b]; }
  };
  if (reduced) return;

  var gl = null;
  try {
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' })
      || canvas.getContext('experimental-webgl', { antialias: false, alpha: false });
  } catch (e) { gl = null; }

  if (!gl) { fallback2D(); return; }

  var VERT = [
    'attribute vec2 a;',
    'void main(){ gl_Position = vec4(a, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res; uniform float u_t; uniform vec2 u_ptr; uniform float u_scroll; uniform vec3 u_tint;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
    'float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);',
    '  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ float v = 0.0; float a = 0.5; for(int i=0;i<5;i++){ v += a*noise(p); p = p*2.03 + vec2(17.3, 9.1); a *= 0.5; } return v; }',
    'float stars(vec2 uv, float scale, float thr, float t){',
    '  vec2 g = uv*scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;',
    '  float rnd = hash(id);',
    '  if (rnd < thr) return 0.0;',
    '  vec2 off = (vec2(hash(id+3.1), hash(id+7.7)) - 0.5) * 0.7;',
    '  float d = length(f - off);',
    '  float tw = 0.55 + 0.45*sin(t*(1.1 + rnd*2.6) + rnd*40.0);',
    '  return smoothstep(0.055, 0.0, d) * tw;',
    '}',
    'void main(){',
    '  vec2 uv = (gl_FragCoord.xy - 0.5*u_res) / u_res.y;',
    '  float t = u_t;',
    '  vec3 col = mix(vec3(0.006, 0.010, 0.030), vec3(0.012, 0.020, 0.052), smoothstep(-1.0, 1.0, uv.y));',
    '  float ang = -0.52;',
    '  vec2 p = vec2(uv.x*cos(ang) - uv.y*sin(ang), uv.x*sin(ang) + uv.y*cos(ang));',
    '  p += u_ptr * 0.02;',
    '  float warp = fbm(p*2.2 + vec2(t*0.012, t*0.008));',
    '  float band = exp(-pow((p.y + (warp-0.5)*0.45) * 3.2, 2.0));',
    '  float cloud = fbm(p*4.0 + vec2(-t*0.020, t*0.010) + warp*1.8);',
    '  vec3 neb = mix(vec3(0.04, 0.055, 0.16), vec3(0.14, 0.12, 0.24), cloud);',
    '  neb += vec3(0.20, 0.15, 0.10) * pow(cloud, 3.0) * 0.30;',
    '  neb *= smoothstep(0.30, 0.88, cloud) * 0.42;',
    '  col += neb * band * (0.35 + 0.35*cloud);',
    '  col += vec3(0.10, 0.05, 0.10) * band * pow(fbm(p*1.7 + vec2(t*0.006, 0.0)), 2.0) * 0.08;',
    '  float n2 = fbm(uv*1.6 + vec2(t*0.008, -t*0.005) + 13.0);',
    '  col += vec3(0.035, 0.045, 0.11) * smoothstep(0.50, 0.88, n2) * 0.10;',
    '  col += vec3(0.05, 0.025, 0.06) * smoothstep(0.58, 0.90, fbm(uv*2.1 + vec2(7.0) + vec2(-t*0.010, t*0.006))) * 0.06;',
    '  float s = stars(uv + u_ptr*0.006, 90.0, 0.905, t) * 0.75',
    '          + stars(uv + u_ptr*0.012, 150.0, 0.925, t*1.4) * 0.45',
    '          + stars(uv + u_ptr*0.020, 230.0, 0.950, t*0.8) * 0.28;',
    '  col += vec3(0.78, 0.84, 1.0) * s;',
    '  col += vec3(0.03, 0.04, 0.10) * smoothstep(0.2, -0.8, uv.y) * 0.25;',
    '  float v = 1.0 - 0.55*dot(uv*vec2(0.75, 0.9), uv*vec2(0.75, 0.9));',
    '  col *= clamp(v, 0.30, 1.0);',
    '  col *= 1.0 - u_scroll*0.18;',
    '  col *= mix(vec3(1.0), u_tint, 0.45);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      try { console.warn('cosmos shader:', gl.getShaderInfoLog(sh)); } catch (e) {}
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { fallback2D(); return; }

  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fallback2D(); return; }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  var aLoc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(aLoc);
  gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);

  var uRes = gl.getUniformLocation(prog, 'u_res');
  var uT = gl.getUniformLocation(prog, 'u_t');
  var uPtr = gl.getUniformLocation(prog, 'u_ptr');
  var uScroll = gl.getUniformLocation(prog, 'u_scroll');
  var uTint = gl.getUniformLocation(prog, 'u_tint');

  var w = 0, h = 0, running = true, lost = false;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var scale = 0.8; // render below native for a soft, painterly night sky
    w = Math.max(2, Math.floor(window.innerWidth * dpr * scale));
    h = Math.max(2, Math.floor(window.innerHeight * dpr * scale));
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
  }
  resize();
  window.addEventListener('resize', resize);

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; }, false);
  canvas.addEventListener('webglcontextrestored', function () { lost = false; }, false);

  var start = performance.now();
  var smx = 0, smy = 0;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (lost || document.hidden) return;
    smx += (state.px - smx) * 0.04;
    smy += (state.py - smy) * 0.04;
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uT, (now - start) / 1000);
    gl.uniform2f(uPtr, smx, smy);
    gl.uniform1f(uScroll, state.scroll);
    state.tint[0] += (state.tintTarget[0] - state.tint[0]) * 0.035;
    state.tint[1] += (state.tintTarget[1] - state.tint[1]) * 0.035;
    state.tint[2] += (state.tintTarget[2] - state.tint[2]) * 0.035;
    gl.uniform3f(uTint, state.tint[0], state.tint[1], state.tint[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
  void uT;

  /* ---------- 2D fallback ---------- */
  function fallback2D() {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0;';
    canvas.parentNode.insertBefore(c, canvas);
    canvas.style.display = 'none';
    var ctx = c.getContext('2d');
    var stars = [], W = 0, H = 0;
    function init() {
      W = c.width = window.innerWidth; H = c.height = window.innerHeight;
      stars = [];
      var n = Math.min(260, Math.floor(W * H / 5200));
      for (var i = 0; i < n; i++) {
        stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .3, p: Math.random() * 6.28, s: .5 + Math.random() * 1.6 });
      }
    }
    init();
    window.addEventListener('resize', init);
    function draw(now) {
      var t = now / 1000;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#04050f'); g.addColorStop(.55, '#070b20'); g.addColorStop(1, '#04050d');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var mg = ctx.createLinearGradient(0, 0, W, H * .7);
      mg.addColorStop(0, 'rgba(70,90,190,0)'); mg.addColorStop(.5, 'rgba(120,130,220,.05)'); mg.addColorStop(1, 'rgba(70,90,190,0)');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H);
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var a = .35 + .5 * (0.5 + 0.5 * Math.sin(t * st.s + st.p));
        ctx.globalAlpha = a;
        ctx.fillStyle = '#e8eeff';
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
})();
