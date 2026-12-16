(() => {
  const END = 9;
  const WORD = '4Stream';
  const root = document.getElementById('intro');
  if (!root) return;
  const canvas = root.querySelector('canvas');
  const forced = new URLSearchParams(location.search).has('intro');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  try {
    seen = sessionStorage.getItem('4s-intro') === 'seen';
  } catch {}
  const gl = calm || (seen && !forced) ? null
    : canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) {
    root.remove();
    return;
  }
  try {
    sessionStorage.setItem('4s-intro', 'seen');
  } catch {}
  const html = document.documentElement;
  html.classList.add('intro-on', 'intro-hold', 'intro-seen');
  root.style.opacity = '0.999';

  const NOISE = `float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p, int n) {
  float v = 0., a = .5;
  for (int i = 0; i < n; i++) { v += a * noise(p); p *= 2.03; a *= .5; }
  return v;
}`;

  const BAKE = `#version 300 es
precision highp float;
uniform vec2 res;
out vec4 color;
${NOISE}
float crest(float t) { float w = sin(t + .35 * sin(t)); return pow(max(0., 1.1 - sqrt(w * w + .015)) / 1.1, 1.6); }
float dune(float x, float base, float amp, float f, float s) {
  return base + amp * crest(x * f + s) + amp * .35 * crest(x * f * 2.7 + s * 1.9) + (noise(vec2(x * 3., s)) - .5) * amp * .45;
}
vec4 sand(float x, float y, vec4 d, vec3 dark, vec3 lite, float warm) {
  float h = dune(x, d.x, d.y, d.z, d.w);
  float slope = (dune(x + .004, d.x, d.y, d.z, d.w) - dune(x - .004, d.x, d.y, d.z, d.w)) / .008;
  float depth = clamp((h - y) / (d.y * 1.2 + .015), 0., 1.);
  float side = mix(clamp(.5 - slope * 1.2, 0., 1.), .35, smoothstep(0., .8, depth));
  vec3 c = mix(dark, lite, side * (1. - depth * .55));
  c += vec3(.09, .07, .09) * smoothstep(.006, 0., h - y) * .6;
  c += (noise(vec2(x * 300., y * 500.)) - .5) * .014;
  return vec4(c, warm * side * (1. - depth) * .55);
}
void main() {
  vec2 p = gl_FragCoord.xy / res;
  float x = (p.x - .5) * res.x / res.y;
  vec3 sky = mix(vec3(.075, .036, .115), vec3(.01, .007, .02), smoothstep(.2, .95, p.y));
  sky += vec3(.05, .018, .07) * fbm(vec2(x * 1.3, p.y * 2.2), 5) * smoothstep(.95, .3, p.y) * .7;
  vec4 o = vec4(sky, 0.);
  vec4 far = vec4(.226, .04, 2.1, 1.3), mid = vec4(.16, .058, 1.3, 4.1), near = vec4(.075, .08, .85, 7.7);
  if (p.y < dune(x, far.x, far.y, far.z, far.w)) {
    if (p.y < dune(x, near.x, near.y, near.z, near.w)) o = sand(x, p.y, near, vec3(.028, .017, .022), vec3(.1, .066, .07), 1.);
    else if (p.y < dune(x, mid.x, mid.y, mid.z, mid.w)) o = sand(x, p.y, mid, vec3(.045, .03, .045), vec3(.115, .08, .1), .7);
    else o = sand(x, p.y, far, vec3(.07, .05, .08), vec3(.13, .095, .13), .4);
  }
  o.rgb += (hash(gl_FragCoord.xy * .37) - .5) / 255.;
  color = o;
}`;

  const SKY = `#version 300 es
precision highp float;
uniform sampler2D base;
uniform vec2 res;
uniform float time, show, glow, lift;
uniform vec3 mark;
out vec4 color;
${NOISE}
void main() {
  vec2 p = gl_FragCoord.xy / res;
  float a = res.x / res.y;
  float x = (p.x - .5) * a;
  vec4 b = texelFetch(base, ivec2(gl_FragCoord.xy), 0);
  vec3 col = b.rgb + vec3(.24, .14, .04) * glow * exp(-x * x * 4.) * b.a;
  if (p.y > .3) {
    vec2 g = vec2(x, p.y) * 30.;
    vec2 id = floor(g);
    float h = hash(id);
    if (h > .9) {
      vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - .5;
      float d = length(fract(g) - .5 - o * .7) * res.y / 30.;
      float size = mix(.9, 2.1, pow(hash(id + 1.3), 3.));
      float tw = .6 + .4 * sin(time * (.8 + 2. * hash(id + 5.)) + h * 60.);
      float s = smoothstep(size, 0., d) * tw * mix(.45, 1.3, pow(hash(id + 9.), 2.));
      col += s * mix(vec3(.75, .8, 1.), vec3(1., .9, .75), hash(id + 2.)) * smoothstep(.3, .5, p.y);
    }
  }
  float band = exp(-abs(p.y - .24) * 16.);
  if (band > .01) col += vec3(.1, .06, .13) * band * (.6 + .44 * fbm(vec2(x * 1.8 - time * .04, p.y * 5.), 3)) * .4;
  col += vec3(.36, .22, .07) * glow * exp(-length(vec2(x, p.y - .5 - .085 * lift)) * 3.2) * .3;
  float my = abs(p.y - mark.x);
  col += vec3(.32, .19, .07) * mark.z * exp(-my * my * 90.) * exp(-x * x * 2.5) * .28;
  col *= 1. - .5 * pow(length((p - .5) * vec2(a * .55, 1.)), 2.2);
  col += vec3(1., .8, .5) * mark.y * exp(-my * res.y * .45) * exp(-abs(x) * 2.3) * .9;
  col += vec3(.55, .33, .12) * mark.y * exp(-my * 30.) * exp(-x * x * 3.) * .3;
  col += (hash(gl_FragCoord.xy + fract(time) * 100.) - .5) * .014;
  color = vec4(col * show, 1.);
}`;

  const FULL = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

  const SAND_V = `#version 300 es
in vec4 seed;
in vec3 goal;
uniform float time, aspect, dpr, show;
out vec4 tint;
vec2 bez(vec2 a, vec2 b, vec2 c, vec2 d, float t) {
  float s = 1. - t;
  return s * s * s * a + 3. * s * s * t * b + 3. * s * t * t * c + t * t * t * d;
}
void main() {
  float u = seed.x, v = seed.y, ph = seed.z, side = seed.w < .5 ? -1. : 1.;
  int role = int(goal.z + .5);
  vec3 gold = mix(vec3(.8, .52, .2), vec3(1., .85, .55), fract(ph * 7.31));
  if (role == 8) {
    float order = seed.w;
    float k = clamp((time - 5.2 - order * .6 - ph * .3) / 1., 0., 1.);
    float e = 1. - pow(1. - k, 3.);
    vec2 from = goal.xy + vec2(-.5 - u * .45, v * .1 + sin(u * 30.) * .05);
    vec2 pos = mix(from, goal.xy, e) + vec2(0., sin(from.x * 6. - time * 3.) * .05 * (1. - e));
    float rest = smoothstep(6.35 + order * .6, 6.65 + order * .6, time);
    float glint = pow(max(0., sin(time * 1.4 + ph * 160.)), 60.) * 1.5;
    float i = smoothstep(0., .12, k) * (mix(.4, .14, rest) + glint * rest) * show;
    gl_Position = vec4(pos.x / aspect, pos.y, 0., 1.);
    tint = vec4(gold, i);
    gl_PointSize = (.8 + .8 * fract(ph * 17.)) * dpr * 2.6;
    return;
  }
  float head = smoothstep(.25, 3.1, time);
  float t0 = 2.65 + ph * .25;
  float flow = fract(u + min(time, t0) * .07);
  float travel = .45 + (1. - flow) * 1.1;
  float kA = clamp((time - t0) / travel, 0., 1.);
  float kB = clamp((time - t0 - travel) / .95, 0., 1.);
  float s = mix(flow * head, 1., kA * kA);
  vec2 a = vec2(side * (aspect + .25), -side * 1.2);
  vec2 b = vec2(side * aspect * .3, -side * 1.25);
  vec2 c = vec2(side * .75 * min(1., aspect), side * .35);
  vec2 d = vec2(0.);
  vec2 at = bez(a, b, c, d, s);
  vec2 dir = normalize(bez(a, b, c, d, min(s + .01, 1.)) - bez(a, b, c, d, max(s - .01, 0.)) + 1e-5);
  vec2 n = vec2(-dir.y, dir.x);
  float tw = s * 9. - time * 1.5;
  float face = abs(cos(tw));
  float width = .12 * (.08 + .92 * face) * pow(sin(3.1416 * clamp(s, .02, .98)), .5);
  float wave = sin(s * 8. - time * 2. + side) * .05 * (1. - s * .7);
  vec2 ribbon = at + n * (v * width + wave);
  float glowRibbon = (.22 + .78 * pow(face, 4.)) * (.75 + .25 * v * v) * .48 + smoothstep(.985, 1., flow) * head * .25;

  vec2 tgt = goal.xy;
  float formed = smoothstep(4.8, 5.6, time);
  float lit = .4;
  float size = 1.;
  if (role == 0) { lit = .55; size = 1.1; }
  if (role == 1) { lit = .75; size = 1.35; }
  if (role == 6) { lit = .42; size = 1.; }
  if (role == 7) { lit = .2; size = 1.2; }
  if (role == 2) {
    lit = .4;
    if (ph < .22) {
      float k = fract(time * .2 + ph * 4.5) * formed;
      tgt = mix(tgt, vec2(0., .03), k * k);
    }
  }
  if (role == 3) {
    lit = .4;
    if (ph < .25) {
      float k = fract(time * .14 + ph * 4.) * formed;
      tgt += vec2(sign(tgt.x) * k * .035, -k * .035);
    }
  }
  if (role == 4) {
    float k = fract(time * 1.1 + ph * 7.);
    tgt = vec2(goal.x, mix(.02, -.27, k));
    lit = .42 * smoothstep(4.9, 5.5, time);
    size = .85;
  }
  if (role == 5) {
    tgt += vec2(sin(time * .3 + ph * 6.28) * .02, fract(time * .03 + ph) * .08 - .04);
    lit = .1 + pow(max(0., sin(time * 1.7 + ph * 90.)), 50.) * 1.8;
    size = 1.6;
  }

  float e = 1. - pow(1. - kB, 3.);
  float ang = (1. - e) * 2.4;
  vec2 bloom = mix(vec2(cos(ph * 40.), sin(ph * 40.)) * .015, tgt, e);
  vec2 pos = kB > 0. ? mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * bloom : ribbon;

  float lift = smoothstep(4.9, 6.3, time);
  pos = pos * (1. + .06 * smoothstep(3.5, 8., time)) * (1. - .22 * lift) + vec2(0., .17 * lift);
  gl_Position = vec4(pos.x / aspect, pos.y, 0., 1.);
  float shine = .8 + .2 * sin(time * 3. + ph * 50.);
  float flare = 1. + .2 * smoothstep(6.5, 6.9, time) * (1. - smoothstep(6.9, 7.8, time));
  float gleam = pow(max(0., sin(time * 1.3 + ph * 130.)), 80.) * 1.6;
  float i = (mix(glowRibbon, lit, e) * shine + gleam * step(.6, ph)) * flare * show;
  tint = vec4(gold, i);
  gl_PointSize = mix(1.2 + 1.1 * fract(ph * 13.), size * (.9 + .7 * fract(ph * 17.)), e) * dpr * 3.;
}`;

  const SAND_F = `#version 300 es
precision mediump float;
in vec4 tint;
out vec4 color;
void main() {
  vec2 d = gl_PointCoord - .5;
  float r = dot(d, d) * 4.;
  float f = exp(-r * 7.) + exp(-r * 1.8) * .16;
  color = vec4(tint.rgb * tint.a * f * .55, 1.);
}`;

  const WORD_V = `#version 300 es
uniform vec4 box;
out vec2 uv;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(c.x, 1. - c.y);
  gl_Position = vec4(mix(box.xy, box.zw, c), 0., 1.);
}`;

  const WORD_F = `#version 300 es
precision mediump float;
uniform sampler2D tex;
uniform vec2 span;
uniform vec3 fx;
in vec2 uv;
out vec4 color;
void main() {
  vec4 c = texture(tex, uv);
  float x = (uv.x - span.x) / (span.y - span.x);
  float shown = 1. - smoothstep(fx.x - .16, fx.x + .03, x);
  float band = exp(-pow((x - fx.y - (uv.y - .5) * .12) * 8., 2.));
  c.rgb += vec3(1., .97, .88) * band * c.a * .75;
  color = c * shown * fx.z;
}`;

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  }
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const progs = [program(FULL, BAKE), program(FULL, SKY), program(SAND_V, SAND_F), program(WORD_V, WORD_F)];
  const [flat, sky, sand, ink] = progs;

  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const H = 0.4;
  const W = 0.21;
  const NECK = 0.011;
  const half = (y) => {
    const s = Math.min(1, Math.abs(y) / H);
    return NECK + (W - NECK) * Math.sin((s * Math.PI) / 2) ** 0.7 * (1 - 0.35 * smooth(0.75, 1, s));
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function target(side) {
    const r = Math.random();
    if (r < 0.28) {
      const y = rnd(-H - 0.022, H + 0.022);
      return [side * half(y) + rnd(-0.003, 0.003), y, 0];
    }
    if (r < 0.33) {
      const x = rnd(-W - 0.07, W + 0.07);
      const thick = 0.011 * (1 - (Math.abs(x) / (W + 0.07)) ** 4);
      return [x, -side * (H + 0.026) + rnd(-thick, thick), 1];
    }
    if (r < 0.37) {
      const knob = Math.random() < 0.3;
      const y = knob ? H * (Math.floor(rnd(0, 3)) - 1) * 0.5 : rnd(-H - 0.02, H + 0.02);
      const ring = knob ? rnd(0, Math.PI * 2) : 0;
      return [side * (W + 0.05) + (knob ? Math.cos(ring) * 0.008 : rnd(-0.0025, 0.0025)),
        y + (knob ? Math.sin(ring) * 0.008 : 0), 6];
    }
    if (r < 0.385) {
      const y = rnd(-H * 0.85, H * 0.85);
      return [-0.72 * half(y), y, 7];
    }
    if (r < 0.8 && side < 0) {
      const top = 0.62 * H;
      let y = 0.025 + (top - 0.025) * Math.random() ** 0.55;
      const x = rnd(-1, 1) * half(y) * 0.9;
      const surface = top - 0.028 * (1 - Math.abs(x) / half(top)) ** 3;
      if (y > surface) y = surface - rnd(0, 0.01);
      return [x, y, 2];
    }
    if (r < 0.8) {
      const x = rnd(-1, 1) * W * 0.9;
      const peak = -H + 0.15 * (1 - (Math.abs(x) / (W * 0.95)) ** 1.3);
      const y = -H + 0.006 + (peak + H - 0.006) * Math.random() ** 0.8;
      return [Math.max(-half(y) * 0.92, Math.min(half(y) * 0.92, x)), y, 3];
    }
    if (r < 0.86) return [rnd(-0.0025, 0.0025), 0, 4];
    if (r < 0.93) return target(side);
    const t = rnd(0, Math.PI * 2);
    const k = rnd(0.28, 0.5);
    return [Math.cos(t) * k * 0.9, Math.sin(t) * k * 1.1, 5];
  }

  const count = innerWidth < 700 ? 14000 : 30000;
  const seeds = new Float32Array(count * 4);
  const goals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    seeds.set([Math.random(), (Math.random() + Math.random()) - 1, Math.random(), side > 0 ? 1 : 0], i * 4);
    goals.set(target(side), i * 3);
  }

  let vao = null;
  let u = null;
  let base = null;
  function setup() {
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const [name, data, size] of [['seed', seeds, 4], ['goal', goals, 3]]) {
      const loc = gl.getAttribLocation(sand, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    }
    const at = (p, name) => gl.getUniformLocation(p, name);
    u = {
      flat: at(flat, 'res'), res: at(sky, 'res'), skyTime: at(sky, 'time'), skyShow: at(sky, 'show'),
      glow: at(sky, 'glow'), lift: at(sky, 'lift'), mark: at(sky, 'mark'),
      box: at(ink, 'box'), span: at(ink, 'span'), fx: at(ink, 'fx'),
      time: at(sand, 'time'), aspect: at(sand, 'aspect'), dpr: at(sand, 'dpr'), show: at(sand, 'show'),
    };
    gl.useProgram(sky);
    gl.uniform1i(at(sky, 'base'), 1);
  }

  function bake() {
    if (base) gl.deleteTexture(base);
    gl.activeTexture(gl.TEXTURE1);
    base = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, base);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, canvas.width, canvas.height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, base, 0);
    gl.disable(gl.BLEND);
    gl.useProgram(flat);
    gl.uniform2f(u.flat, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
  }

  let family = 'Georgia, serif';
  let fontDone = false;
  (document.fonts ? document.fonts.load('600 48px Cinzel') : Promise.resolve([]))
    .then((list) => {
      if (list.length) family = 'Cinzel, Georgia, serif';
    })
    .catch(() => {})
    .finally(() => {
      fontDone = true;
    });

  let word = null;
  function setPen(ctx, size) {
    ctx.font = `600 ${size}px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = `${Math.round(size * 0.1)}px`;
  }

  function buildWord() {
    const cw = canvas.width;
    const ch = canvas.height;
    const size = Math.round(Math.max(40, Math.min(110, innerWidth * 0.085, innerHeight * 0.085)) * dpr);
    const gap = Math.round(size * 0.1);
    const off = document.createElement('canvas');
    let probe = off.getContext('2d', { willReadFrequently: true });
    setPen(probe, size);
    off.width = Math.ceil(probe.measureText(WORD).width + size);
    off.height = Math.ceil(size * 1.8);
    probe = off.getContext('2d', { willReadFrequently: true });
    setPen(probe, size);
    probe.fillStyle = '#fff';
    probe.fillText(WORD, off.width / 2 + gap / 2, off.height / 2);
    const cy = ch * 0.68;
    const left = cw / 2 - off.width / 2;
    const top = cy - off.height / 2;
    const data = probe.getImageData(0, 0, off.width, off.height).data;
    const pts = [];
    let lo = Infinity;
    let hi = -Infinity;
    for (let y = 0; y < off.height; y++) {
      for (let x = 0; x < off.width; x++) {
        if (data[(y * off.width + x) * 4 + 3] < 110) continue;
        pts.push(x, y);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
    if (word?.tex) gl.deleteTexture(word.tex);
    word = { n: 0, cy };
    if (!pts.length) return;
    const n = count < 20000 ? 5000 : 11000;
    const seed = new Float32Array(n * 4);
    const spot = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const j = Math.floor(Math.random() * (pts.length / 2)) * 2;
      const sx = left + pts[j] + Math.random() - 0.5;
      const sy = top + pts[j + 1] + Math.random() - 0.5;
      seed.set([Math.random(), Math.random() * 2 - 1, Math.random(), (pts[j] - lo) / Math.max(1, hi - lo)], i * 4);
      spot.set([(sx / cw * 2 - 1) * (cw / ch), 1 - (sy / ch) * 2, 8], i * 3);
    }
    word.vao = gl.createVertexArray();
    gl.bindVertexArray(word.vao);
    for (const [name, list, size2] of [['seed', seed, 4], ['goal', spot, 3]]) {
      const loc = gl.getAttribLocation(sand, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size2, gl.FLOAT, false, 0, 0);
    }
    const m = Math.round(size * 0.6);
    const art = document.createElement('canvas');
    art.width = off.width + m * 2;
    art.height = off.height + m * 2;
    const brush = art.getContext('2d');
    setPen(brush, size);
    const mid = m + off.height / 2;
    const metal = brush.createLinearGradient(0, mid - size * 0.42, 0, mid + size * 0.42);
    metal.addColorStop(0, '#fff1cc');
    metal.addColorStop(0.5, '#f0c56e');
    metal.addColorStop(1, '#9c6526');
    brush.shadowColor = 'rgba(255, 186, 84, 0.45)';
    brush.shadowBlur = size * 0.3;
    brush.fillStyle = metal;
    brush.fillText(WORD, m + off.width / 2 + gap / 2, mid);
    word.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, word.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    word.box = [(left - m) / cw * 2 - 1, 1 - (top + off.height + m) / ch * 2,
      (left + off.width + m) / cw * 2 - 1, 1 - (top - m) / ch * 2];
    word.span = [(m + lo) / art.width, (m + hi) / art.width];
    word.n = n;
  }

  function drawWord(t, alpha) {
    const edge = (t - 6.35) / 0.6;
    if (edge <= -0.2) return;
    const sweep = smooth(7.05, 7.9, t);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(ink);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, word.tex);
    gl.uniform4fv(u.box, word.box);
    gl.uniform2fv(u.span, word.span);
    gl.uniform3f(u.fx, edge, sweep > 0 && sweep < 1 ? -0.2 + 1.4 * sweep : -9, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  let dpr = 1;
  function fit() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (u) bake();
    if (word) buildWord();
  }
  fit();
  addEventListener('resize', fit);

  function draw(t, on = 1) {
    const show = smooth(0, 1.2, t) * on;
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.skyTime, t);
    gl.uniform1f(u.skyShow, show);
    gl.uniform1f(u.glow, smooth(4.2, 5.6, t));
    gl.uniform1f(u.lift, smooth(4.9, 6.3, t));
    const lit = word?.n ? 1 : 0;
    gl.uniform3f(u.mark, word ? 1 - word.cy / canvas.height : 0.32,
      lit * smooth(6.7, 7, t) * (1 - smooth(7.05, 7.8, t)), lit * smooth(6.4, 7.1, t));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    if (word?.n) drawWord(t, on);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(sand);
    gl.uniform1f(u.time, t);
    gl.uniform1f(u.aspect, canvas.width / canvas.height);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.show, smooth(0.2, 1, t) * on);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.POINTS, 0, count);
    if (word?.n) {
      gl.bindVertexArray(word.vao);
      gl.drawArrays(gl.POINTS, 0, word.n);
    }
  }

  const born = performance.now();
  let start = 0;
  let now = 0;
  let skipAt = 0;
  let calmFrames = 0;
  function finish() {
    removeEventListener('resize', fit);
    removeEventListener('keydown', skip);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    root.remove();
    html.classList.remove('intro-on', 'intro-hold');
  }
  function skip() {
    if (!start) return finish();
    if (!skipAt) skipAt = Math.max(now, 0.001);
  }
  function boot(ms) {
    const wait = (ms - born) / 1000;
    if (!u) {
      if (par && !progs.every((p) => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) return requestAnimationFrame(boot);
      if (!progs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) return finish();
      setup();
      bake();
    }
    if (!word) {
      if (!fontDone && wait < 1.2) return requestAnimationFrame(boot);
      buildWord();
      draw(7.4, 0);
    }
    if (document.readyState !== 'complete' && wait < 1.5) return requestAnimationFrame(boot);
    calmFrames += 1;
    requestAnimationFrame(calmFrames < 3 ? boot : frame);
  }
  function frame(ms) {
    if (!start) {
      start = ms;
      root.style.opacity = '1';
    }
    now = (ms - start) / 1000;
    draw(now);
    const out = skipAt ? Math.min(1, (now - skipAt) / 0.45) : smooth(8.05, END, now);
    root.style.opacity = String(1 - out);
    if (out >= 1) return finish();
    requestAnimationFrame(frame);
  }
  root.addEventListener('click', skip);
  addEventListener('keydown', skip);
  requestAnimationFrame(boot);
})();
