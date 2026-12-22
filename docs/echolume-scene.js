/* Echolume's first screen, drawn from the app's own scenes.
   The scenes below are built from echolume/Renderer/Shaders.metal (Wireframe
   Burst, Ridgeline and Spectrum Ring close to the letter, moved to the right
   and a little brighter; Tunnel simplified) and the palettes from
   ThemeLibrary.swift. The spectrum is not faked: a short loop is synthesised in
   the browser, analysed frame by frame, and the picture follows that analysis
   whether the sound is on or off. Sound starts only on a click.

   It draws on the marketing kit's stage (dist/kit/stage.js): between
   ij-stage-start and ij-stage-stop only, so it stops out of view, in a hidden
   tab, on the stop button and under "reduce motion". Audio stops with it. */
(function () {
  const stage = document.querySelector('.ij-stage');
  if (!stage) return;
  const canvas = stage.querySelector('canvas.ij-stage__live');
  if (!canvas) return;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return; // no WebGL2: the kit leaves the still, with no button for motion that never comes

  const THEMES = {
    Techno: [[0, 1, 1], [1, 0, .5], [.5, 0, 1], [1, 1, 1]],
    Sunset: [[1, .85, .4], [1, .5, .15], [.95, .35, .5], [.85, .2, .15]],
    Acid: [[.8, 1, 0], [.5, 1, .1], [.9, 1, .6], [.05, .08, 0]],
    Nebula: [[.85, .25, .95], [.5, .2, .85], [.25, .8, .95], [.12, .08, .3]],
    Neon: [[0, 1, .5], [0, .8, 1], [.5, 1, .8], [.2, .2, .3]]
  };
  const SCENES = ['Wireframe Burst', 'Ridgeline', 'Spectrum Ring', 'Tunnel'];
  const SET = [[0, 'Techno'], [1, 'Sunset'], [2, 'Neon'], [3, 'Nebula'], [0, 'Acid']];

  const VS = `#version 300 es
  in vec2 a; out vec2 uv; void main(){ uv = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o;
  uniform float T, low, mid, high, level, impulse, beat, cx, zoom; uniform vec2 R; uniform int scene;
  uniform vec3 P0,P1,P2,P3; uniform float sp[64]; uniform sampler2D hist, prev; uniform float trail;
  float hash1(float x){ return fract(sin(x*12.9898+7.)*43758.5453); }
  vec2 centred(){ vec2 p = uv - vec2(cx,.5); p.x *= R.x/R.y; return p/zoom; }
  float spec(float f){ float b=f*63.; int i=int(b); int j=min(i+1,63); return clamp(mix(sp[i],sp[j],fract(b)),0.,1.); }

  vec3 ring(){
    vec2 p=centred(); float rot=T*.05; p=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*p;
    float r=length(p), a=atan(p.y,p.x), a01=(a+3.14159265)/6.2831853, folded=1.-abs(2.*a01-1.);
    float amp=spec(folded), r0=.16+.02*low, outer=r0+.26*amp;
    float body=smoothstep(0.,.008,r-r0)*smoothstep(0.,.008,outer-r);
    float base=smoothstep(.012,0.,abs(r-r0)), tip=smoothstep(.02,0.,abs(r-outer))*(.4+.6*amp);
    float bars=.6+.4*smoothstep(.5,.2,abs(fract(folded*64.)-.5));
    float k=(body*.7*bars+base*.8+tip)*(.5+.5*amp);
    vec3 c=mix(mix(P0,P1,amp),P2,folded*.5);
    return c*k + P0*smoothstep(r0,0.,r)*(.15+.5*level);
  }

  vec3 ridge(){
    vec3 halo=vec3(0.);
    for(int r=0;r<48;r++){
      float d=float(r)/47., by=mix(.14,.78,pow(d,.92)), xs=mix(1.,.76,d), x=(uv.x-.5)/xs+.5;
      if(x<=0.||x>=1.) continue;
      float amp=clamp(texture(hist,vec2((x*63.+.5)/64.,(float(r)+.5)/48.)).r,0.,1.);
      float e=smoothstep(0.,.16,x)*smoothstep(1.,.84,x);
      float h=(.015+amp*.22)*e*(1.+.3*beat*(1.-d)); float dy=uv.y-by-h, th=mix(.0040,.0016,d);
      float line=exp(-(dy*dy)/(th*th)); vec3 c=mix(mix(P1,P0,amp),P2,d*.55); float br=mix(1.,.30,d)*(.45+.55*amp);
      if(dy<th) return c*.02*(1.-d)+c*br*line+halo;
      halo+=c*br*line*.35;
    }
    return halo + P3*.04*smoothstep(1.,.5,uv.y) + P0*.05*level*smoothstep(.95,.78,uv.y);
  }

  vec3 rotYX(vec3 v,float a,float b){ vec3 r=vec3(cos(a)*v.x+sin(a)*v.z,v.y,-sin(a)*v.x+cos(a)*v.z); return vec3(r.x,cos(b)*r.y-sin(b)*r.z,sin(b)*r.y+cos(b)*r.z); }
  float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,c=b-a; return length(q-c*clamp(dot(q,c)/max(1e-6,dot(c,c)),0.,1.)); }
  const int E[60]=int[60](0,1,0,5,0,7,0,10,0,11,1,5,1,7,1,8,1,9,2,3,2,4,2,6,2,10,2,11,3,4,3,6,3,8,3,9,4,5,4,9,4,11,5,9,5,11,6,7,6,8,6,10,7,8,7,10,8,9,10,11);
  vec3 burst(){
    const float F=1.6180339887;
    vec3 V[12]=vec3[12](vec3(-1,F,0),vec3(1,F,0),vec3(-1,-F,0),vec3(1,-F,0),vec3(0,-1,F),vec3(0,1,F),vec3(0,-1,-F),vec3(0,1,-F),vec3(F,0,-1),vec3(F,0,1),vec3(-F,0,-1),vec3(-F,0,1));
    vec2 p=centred(); float sc=.34*(1.+.10*low+.04*beat), a1=T*.35, a2=T*.21; vec2 s[12]; float z[12]; vec2 g[12];
    for(int i=0;i<12;i++){ vec3 n=normalize(V[i]); vec3 w=rotYX(n*(1.+impulse*(.35+.65*hash1(float(i)*7.31))*1.1),a1,a2)*sc; z[i]=w.z+3.2; s[i]=w.xy*1.9/z[i]*1.55;
      vec3 q=rotYX(n,-a1*.6,a2*.8)*sc*1.55; g[i]=q.xy*1.9/(q.z+3.2)*1.55; }
    vec3 col=vec3(0.);
    for(int i=0;i<30;i++){ int a=E[2*i],b=E[2*i+1]; float zm=.5*(z[a]+z[b]), th=clamp(.006*1.9/zm,.0015,.006)*.9, d=seg(p,s[a],s[b]);
      float line=exp(-(d*d)/(th*th)), amp=clamp(sp[(i*2)%64],0.,1.); vec3 c=mix(mix(P1,P0,amp),P2,impulse*.5);
      col+=c*line*clamp(1.6-zm*.35,.25,1.)*(.55+.9*amp+.6*impulse);
      float d2=seg(p,g[a],g[b]); col+=P2*exp(-(d2*d2)/4e-6)*.22; }
    if(impulse>.02){ float tr=.35+1.5*(1.-impulse), pr=.004+.004*impulse, pw=pow(impulse,1.5);
      for(int k=0;k<24;k++){ float h1=hash1(float(k)*13.7),h2=hash1(float(k)*29.3+5.),th=h1*6.2831853,zz=h2*2.-1.,rr=sqrt(max(0.,1.-zz*zz));
        vec3 w=rotYX(vec3(rr*cos(th),rr*sin(th),zz)*tr,a1,a2)*sc; vec2 q=w.xy*1.9/(w.z+3.2)*1.55; float pd=length(p-q); col+=mix(P0,P3,h2)*exp(-(pd*pd)/(pr*pr))*pw; } }
    return col + P0*exp(-dot(p,p)/(.02+.01*level))*(.06+.18*level);
  }

  vec3 tunnel(){
    vec2 c=centred(); float d=length(c)+1e-4,a=atan(c.y,c.x),dp=.25/d,sk=4.+floor(high*8.);
    float rings=.5+.5*sin(dp*10.-T*3.2), spoke=.5+.5*sin(a*sk+T*.5), glow=1.-smoothstep(0.,.6,d), pt=rings*(.6+.4*spoke);
    vec3 m=mix(P1*.12,P0,pt*pt*(.35+.65*level)); m=mix(m,P2,glow*.35); return m*(.25+.75*smoothstep(0.,.5,d))*(.5+.6*level)+P2*impulse*.12*glow;
  }

  void main(){
    vec3 c = scene==0?burst():scene==1?ridge():scene==2?ring():tunnel(); c*=(1.+.08*beat)*(scene==1?1.8:1.15);
    vec2 e=(uv-vec2(cx,.5))*.997+vec2(cx,.5); vec3 pr=texture(prev,e).rgb*trail; o=vec4(max(clamp(c,0.,1.),pr),1.);
  }`;
  const FP = `#version 300 es
  precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D tex; void main(){ o=vec4(texture(tex,uv).rgb,1.); }`;

  const mk = (vs, fs) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error('shader', gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); return p; };
  const main = mk(VS, FS), show = mk(VS, FP), U = {};
  for (const n of ['T', 'low', 'mid', 'high', 'level', 'impulse', 'beat', 'cx', 'zoom', 'R', 'scene', 'P0', 'P1', 'P2', 'P3', 'sp', 'hist', 'prev', 'trail']) U[n] = gl.getUniformLocation(main, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const hist = tex(gl.LINEAR), hd = new Uint8Array(64 * 48); let ping = [], W = 0, H = 0;
  function size() {
    const s = Math.min(1, 1500 / canvas.clientWidth), w = Math.max(2, Math.round(canvas.clientWidth * s)), h = Math.max(2, Math.round(canvas.clientHeight * s)); if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h;
    ping = [0, 1].map(() => { const t = tex(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; });
  }

  /* the loop: 4 bars at 124 BPM, synthesised, then analysed at 60 frames a second into 64 log bands */
  const BPM = 124, BEAT = 60 / BPM, LEN = BEAT * 16, SR = 44100; let buf = null, frames = null, ctx = null, src = null, t0 = 0, started = performance.now();
  async function compose() {
    const o = new OfflineAudioContext(1, Math.ceil(LEN * SR), SR), out = o.createDynamicsCompressor(); out.connect(o.destination);
    const nb = o.createBuffer(1, SR, SR), nd = nb.getChannelData(0); let sd = 7; for (let i = 0; i < SR; i++) { sd = (sd * 16807) % 2147483647; nd[i] = sd / 1073741823.5 - 1; }
    const env = (g, t, a, d) => { g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); };
    const kick = t => { const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(44, t + .12); env(g, t, 1, .34); s.connect(g).connect(out); s.start(t); s.stop(t + .36); };
    const noise = (t, f, a, d, q) => { const s = o.createBufferSource(), b = o.createBiquadFilter(), g = o.createGain(); s.buffer = nb; b.type = q ? 'bandpass' : 'highpass'; b.frequency.value = f; if (q) b.Q.value = q; env(g, t, a, d); s.connect(b).connect(g).connect(out); s.start(t, (t * 3) % .5, d + .02); };
    const synth = (t, f, a, d, cut, type) => { const s = o.createOscillator(), b = o.createBiquadFilter(), g = o.createGain(); s.type = type || 'sawtooth'; s.frequency.value = f; b.type = 'lowpass'; b.Q.value = 6; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(cut * .25, t + d); env(g, t, a, d); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + d + .02); };
    const bass = [55, 55, 65.4, 55, 49, 49, 65.4, 73.4];
    for (let b = 0; b < 16; b++) { const t = b * BEAT; kick(t); noise(t + BEAT / 2, 8000, .34, .09); noise(t + BEAT / 4, 9500, .12, .04); noise(t + BEAT * .75, 9500, .14, .04); if (b % 2) noise(t, 1700, .5, .16, 1.2); synth(t + BEAT / 2, bass[b >> 1], .42, .22, 700); synth(t + BEAT * .75, bass[b >> 1], .3, .16, 900); if (b % 4 === 1 || b % 8 === 6) [220, 261.6, 329.6, 392].forEach(f => synth(t + BEAT / 4, f * (b > 7 ? .891 : 1), .13, .5, 3600)); }
    buf = await o.startRendering();
    const x = buf.getChannelData(0), N = 2048, n = Math.floor(LEN * 60), re = new Float32Array(N), im = new Float32Array(N); frames = new Float32Array(n * 64);
    for (let k = 0; k < n; k++) {
      const st = Math.floor(k / 60 * SR); for (let i = 0; i < N; i++) { re[i] = (x[(st + i) % x.length] || 0) * (.5 - .5 * Math.cos(6.28318 * i / N)); im[i] = 0; }
      for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
      for (let l = 2; l <= N; l <<= 1) { const a = -6.2831853 / l, cr = Math.cos(a), ci = Math.sin(a); for (let i = 0; i < N; i += l) { let wr = 1, wi = 0; for (let j = 0; j < l / 2; j++) { const u = i + j, v = u + l / 2, vr = re[v] * wr - im[v] * wi, vi = re[v] * wi + im[v] * wr; re[v] = re[u] - vr; im[v] = im[u] - vi; re[u] += vr; im[u] += vi; const t = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = t; } } }
      for (let b = 0; b < 64; b++) { const f0 = 35 * Math.pow(380, b / 64), f1 = 35 * Math.pow(380, (b + 1) / 64), i0 = Math.max(1, Math.floor(f0 * N / SR)), i1 = Math.max(i0 + 1, Math.ceil(f1 * N / SR)); let m = 0; for (let i = i0; i < i1; i++) m = Math.max(m, Math.hypot(re[i], im[i])); const db = 20 * Math.log10(m / N * 4 + 1e-6) + b * .22; const v = Math.min(1, Math.max(0, (db + 50) / 48)); frames[k * 64 + b] = v * v; }
    }
  }
  compose();

  const spv = new Float32Array(64); let impulse = 0, prevLow = 0, histT = 0, last = 0, slot = 0, manual = false, cur = 0, Tacc = 0;
  let scene = 0, pal = THEMES.Techno.map(c => c.slice()), want = THEMES.Techno;
  const now = () => ctx && src ? (ctx.currentTime - t0) : (performance.now() - started) / 1000;
  function pick(s, th) { scene = s; want = THEMES[th]; document.querySelectorAll('[data-echo-scene]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.echoScene === s))); const n = document.getElementById('echo-name'); if (n) n.textContent = SCENES[s] + ', ' + th; }
  function frame(ms) {
    size(); const t = Math.max(0, now()), dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; Tacc += dt;
    if (frames) { const n = frames.length / 64, k = Math.floor((t % LEN) * 60) % n; for (let b = 0; b < 64; b++) { const v = frames[k * 64 + b]; spv[b] += (v - spv[b]) * (v > spv[b] ? .6 : .16); } }
    const av = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += spv[i]; return s / (b - a); }, low = av(0, 14), mid = av(14, 40), high = av(40, 64), level = Math.min(1, (low * 1.2 + mid + high) / 2.2);
    if (low - prevLow > .035 && impulse < .35) impulse = Math.floor(t / BEAT) % 4 === 0 ? .85 : .42; prevLow = low; impulse *= Math.exp(-dt * 3.4);
    if (!manual) { const s = Math.floor(t / LEN) % SET.length; if (s !== slot) { slot = s; pick(...SET[s]); } }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) pal[i][j] += (want[i][j] - pal[i][j]) * .06;
    histT += dt; if (histT > 1 / 24) { histT = 0; hd.copyWithin(64, 0, 64 * 47); for (let b = 0; b < 64; b++) hd[b] = Math.min(255, spv[b] * 235); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, hist); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 64, 48, 0, gl.RED, gl.UNSIGNED_BYTE, hd);
    const a = ping[cur], b = ping[1 - cur], narrow = canvas.clientWidth < 820; gl.useProgram(main); gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.t);
    gl.uniform1i(U.prev, 0); gl.uniform1i(U.hist, 1); gl.uniform1i(U.scene, scene); gl.uniform2f(U.R, W, H); gl.uniform1f(U.T, Tacc); gl.uniform1f(U.cx, narrow ? .5 : .69); gl.uniform1f(U.zoom, narrow ? .62 : 1.12); gl.uniform1f(U.trail, scene === 0 ? .86 : scene === 2 ? .8 : .3);
    gl.uniform1f(U.low, low); gl.uniform1f(U.mid, mid); gl.uniform1f(U.high, high); gl.uniform1f(U.level, level); gl.uniform1f(U.impulse, impulse); gl.uniform1f(U.beat, Math.exp(-(t / BEAT % 1) * 6)); gl.uniform1fv(U.sp, spv); for (let i = 0; i < 4; i++) gl.uniform3fv(U['P' + i], pal[i]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(show); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.drawArrays(gl.TRIANGLES, 0, 3); cur = 1 - cur;
    const st = canvas.parentElement.style, c3 = c => c.map(v => Math.round(v * 255)).join(' '); st.setProperty('--lvl', (.42 + .4 * level + .3 * impulse).toFixed(3)); st.setProperty('--g0', c3(pal[0])); st.setProperty('--g1', c3(pal[1]));
  }

  // Scene buttons choose a scene and pin it (the auto cycle stops once you pick).
  document.querySelectorAll('[data-echo-scene]').forEach(b => b.addEventListener('click', () => { manual = true; const s = +b.dataset.echoScene; pick(s, { 0: 'Techno', 1: 'Sunset', 2: 'Neon', 3: 'Nebula' }[s]); if (!raf) frame(performance.now()); }));

  // "Play the loop": sound only. The picture follows the loop either way, and
  // sound starts only on this click.
  const play = document.getElementById('echo-play');
  function stopAudio() { if (src) { try { src.stop(); } catch (e) {} src = null; } if (ctx) { ctx.close(); ctx = null; } started = performance.now(); if (play) { play.setAttribute('aria-pressed', 'false'); const s = play.querySelector('span'); if (s) s.textContent = 'Play the loop'; } }
  if (play) play.addEventListener('click', () => {
    if (src) { stopAudio(); return; }
    if (!buf) return; ctx = new AudioContext(); const g = ctx.createGain(); g.gain.value = .55; src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = LEN; src.connect(g).connect(ctx.destination); t0 = ctx.currentTime; src.start();
    play.setAttribute('aria-pressed', 'true'); const s = play.querySelector('span'); if (s) s.textContent = 'Stop the loop';
  });

  // Drawing runs on the kit stage's signals only: out of view, a hidden tab,
  // the stop button and "reduce motion" all pause it, and audio stops with it.
  let raf = 0;
  const buttons = stage.querySelector('.ij-buttons');
  function loop(ms) { frame(ms); raf = requestAnimationFrame(loop); }
  stage.addEventListener('ij-stage-start', () => { if (buttons) buttons.hidden = false; last = performance.now(); raf = requestAnimationFrame(loop); });
  stage.addEventListener('ij-stage-stop', () => { cancelAnimationFrame(raf); raf = 0; stopAudio(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; delete canvas.dataset.ready; });
  canvas.dataset.ready = '';
})();
