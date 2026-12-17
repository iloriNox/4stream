const TAU = Math.PI * 2;

const VERT = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform vec4 frame;
uniform float tall;
uniform vec4 wave[28];
uniform float phase[28];
uniform vec4 gust;
uniform float glow;
uniform int count;
uniform int taps;
out vec4 color;

vec4 tone(float r, vec4 a, vec4 b, vec4 c, float m) {
  return r < m ? mix(a, b, r / m) : mix(b, c, clamp((r - m) / (1.0 - m), 0.0, 1.0));
}

vec3 sky(vec2 m, vec2 size) {
  vec2 p = vec2(m.x / size.x * 1600.0, 146.0 + clamp(m.y / size.y, 0.0, 1.0) * 134.0);
  float v = (p.y - 146.0) / 134.0;
  vec3 c = v < 0.05 ? mix(vec3(14, 9, 32), vec3(26, 18, 54), v / 0.05)
    : v < 0.17 ? mix(vec3(26, 18, 54), vec3(58, 42, 104), (v - 0.05) / 0.12)
    : v < 0.42 ? mix(vec3(58, 42, 104), vec3(33, 23, 64), (v - 0.17) / 0.25)
    : v < 0.76 ? mix(vec3(33, 23, 64), vec3(17, 10, 36), (v - 0.42) / 0.34)
    : mix(vec3(17, 10, 36), vec3(7, 4, 15), (v - 0.76) / 0.24);
  c /= 255.0;
  vec4 g = tone(length(vec2((p.x - 800.0) / 520.0, (p.y - 150.0) / 130.0)),
    vec4(0.969, 0.847, 0.557, 0.5), vec4(0.847, 0.675, 0.361, 0.18), vec4(0.788, 0.604, 0.29, 0.0), 0.4);
  c = mix(c, g.rgb, g.a);
  c = mix(c, vec3(0.02, 0.012, 0.043), 0.62 * clamp(1.0 - (p.y - 146.0) / 9.0, 0.0, 1.0));
  vec4 a = vec4(1.0, 0.949, 0.776, 0.7);
  vec4 b = vec4(0.969, 0.831, 0.533, 0.24);
  vec4 e = vec4(0.953, 0.808, 0.486, 0.0);
  vec4 q = tone(min(length(vec2((p.x - 800.0) / 74.0, (p.y - 208.0) / 92.0)), 1.0), a, b, e, 0.5);
  c = mix(c, q.rgb, q.a * 0.3);
  q = tone(min(length(vec2((p.x - 800.0) / 96.0, (p.y - 151.0) / 30.0)), 1.0), a, b, e, 0.5);
  return mix(c, q.rgb, q.a);
}

vec2 aim(vec3 view, float e, float z) {
  vec3 n = normalize(vec3(sin(z) * cos(e), sin(e), cos(z) * cos(e)) - view);
  return vec2(n.x, n.z) / n.y;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  float w = frame.x;
  float h = frame.y;
  float x = gl_FragCoord.x / frame.w + frame.z;
  float y = (tall - gl_FragCoord.y) / frame.w;
  float gap = 0.18 * h;
  float f = min(6.0 * h, 0.45 * w);
  float d = y + gap;
  float dx = x - 0.5 * w;
  vec2 at = vec2(dx / d, f / d);
  vec2 ax = vec2(1.0 / d, -dx / (d * d));
  vec2 az = vec2(0.0, -f / (d * d));
  float u = x / w;
  float lead = gust.x - u;
  float g = gust.y * (lead > 0.0 ? exp(-lead * lead / 0.006) : exp(lead / 0.3));
  g *= 0.7 + 0.3 * sin(u * 23.0 + y / h * 5.0 + gust.z * 1.7) * sin(u * 9.0 - y / h * 4.0 - gust.z);
  vec2 s = vec2(0.0);
  vec2 rough = vec2(0.0);
  for (int i = 0; i < count; i++) {
    vec4 k = wave[i];
    float a = k.z * (k.w > 0.5 ? g : gust.w);
    if (a < 0.0001) continue;
    float rate = length(k.x * ax + k.y * az) / frame.w;
    float keep = 1.0 - smoothstep(0.45, 1.3, rate);
    vec2 n = normalize(k.xy);
    s += keep * a * cos(dot(k.xy, at) + phase[i]) * n;
    rough += a * a * (0.5 * (1.0 - keep) + 0.1 * keep * rate * rate) * n * n;
  }
  vec2 spread = rough + 0.00006;
  vec3 view = normalize(vec3(at.x, -1.0, at.y));
  vec3 normal = normalize(vec3(-s.x, 1.0, -s.y));
  vec3 r = reflect(view, normal);
  float rz = max(r.z, 0.001);
  vec2 m = vec2(0.5 * w + f * r.x / rz, f * r.y / rz - gap);
  vec2 size = vec2(w, h);
  vec2 foot = vec2(length(vec2(dFdx(m.x), dFdy(m.x))), length(vec2(dFdx(m.y), dFdy(m.y))));
  vec2 blur = max(min(2.0 * sqrt(rough) * vec2(d, f), vec2(0.1 * w, 0.25 * h)) * smoothstep(0.0, 0.3 * h, y), 0.6 * foot);
  vec3 c = 2.0 * sky(m, size);
  for (int i = 0; i < taps; i++) {
    vec2 o = i < 2 ? vec2(blur.x, 0.0) : vec2(0.0, blur.y);
    c += sky(m + (i % 2 == 0 ? o : -o), size);
  }
  c /= 6.0;
  float e = atan(0.8 * gap / f);
  vec2 c0 = aim(view, e, 0.0);
  vec2 c1 = aim(view, e, 0.022) - c0;
  vec2 c2 = aim(view, e + 0.02, 0.0) - c0;
  vec2 src = c1 * c1 + c2 * c2 + 0.000001;
  vec2 all = spread + src;
  vec2 off = s + c0;
  vec2 fall = sqrt(src / all) * exp(-0.5 * off * off / all);
  float lit = fall.x * fall.y;
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(-view, normal), 0.0), 5.0);
  float k = 1.0 - exp(-lit * fres * glow);
  c += mix(vec3(0.91, 0.75, 0.39), vec3(1.0, 0.97, 0.86), k * k) * k;
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  float alpha = smoothstep(0.0, 1.5, y);
  color = vec4(c * alpha, alpha);
}`;

const waves = [];

for (let i = 0; i < 18; i++) {
  const p = i / 17;
  wave(2.8 * Math.pow(0.02, p), Math.sin(i * 2.4) * (15 + 30 * p), 0.012 + 0.01 * p, 0, i);
}
for (let i = 0; i < 10; i++) {
  const p = i / 9;
  wave(0.16 * Math.pow(0.2, p), -90 + Math.sin(i * 2.4 + 1) * 60, 0.042 - 0.012 * p, 1, i + 18);
}
const phases = new Float32Array(waves.length);
const drift = [0];

function wave(length, deg, slope, kind, i) {
  const k = TAU / length;
  const a = deg * Math.PI / 180;
  waves.push({ x: k * Math.sin(a), z: -k * Math.cos(a), slope: slope, kind: kind, start: (i * 1.618 % 1) * TAU,
    speed: kind ? k * 0.35 : 0.55 * Math.sqrt(k) });
}

function ramp(t, a, b) {
  const k = Math.min(Math.max((t - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
}

function stir(t) {
  return ramp(t, 3.2, 4.4) * Math.pow(1 - ramp(t, 4.5, 8), 1.6);
}

for (let i = 1; i <= 500; i++) drift.push(drift[i - 1] + stir((i - 0.5) / 50) / 50);

function push(t) {
  const loop = Math.floor(t / 10);
  const c = (t - loop * 10) * 50;
  const i = Math.min(Math.floor(c), 499);
  return 0.2 * (loop * drift[500] + drift[i] + (drift[i + 1] - drift[i]) * (c - i));
}

let gl = null;
let canvas = null;
let prog = null;
let fast = null;
let spot = null;
let size = null;
let run = false;
let pending = false;
let told = false;
let base = 0;
let mark = 0;

function setup() {
  fast = gl.getExtension('KHR_parallel_shader_compile');
  prog = gl.createProgram();
  [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (v) {
    const shader = gl.createShader(v[0]);
    gl.shaderSource(shader, v[1]);
    gl.compileShader(shader);
    gl.attachShader(prog, shader);
  });
  gl.linkProgram(prog);
  check();
}

function check() {
  if (fast && !gl.getProgramParameter(prog, fast.COMPLETION_STATUS_KHR)) {
    setTimeout(check, 40);
    return;
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  spot = {};
  ['frame', 'tall', 'wave', 'phase', 'gust', 'glow', 'count', 'taps'].forEach(function (k) {
    spot[k] = gl.getUniformLocation(prog, k);
  });
  gl.uniform4fv(spot.wave, new Float32Array(waves.flatMap(function (v) {
    return [v.x, v.z, v.slope, v.kind];
  })));
  gl.uniform1f(spot.glow, 5);
  gl.uniform1i(spot.count, waves.length);
  gl.uniform1i(spot.taps, 4);
  go();
}

function fit() {
  const w = Math.max(1, Math.round(size.w * size.dpr));
  const h = Math.max(1, Math.round(size.h * size.dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, w, h);
  gl.uniform4f(spot.frame, size.full, size.h, size.x, h / size.h);
  gl.uniform1f(spot.tall, h);
}

function paint(t) {
  const c = t - Math.floor(t / 10) * 10;
  const shift = push(t);
  waves.forEach(function (v, i) {
    phases[i] = (v.start + (v.kind ? 0 : v.x * shift) - v.speed * t) % TAU;
  });
  gl.uniform1fv(spot.phase, phases);
  gl.uniform4f(spot.gust, 0.5 - 0.24 * (c - 4.4), ramp(c, 3, 3.7) * (1 - ramp(c, 5.6, 8.4)), c, 1 + 0.3 * stir(c));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (!told) {
    told = true;
    postMessage('ready');
  }
}

function loop(stamp) {
  pending = false;
  if (!run) return;
  paint(base + (performance.timeOrigin + stamp - mark) / 1000);
  pending = true;
  requestAnimationFrame(loop);
}

onmessage = function (e) {
  const m = e.data;
  if (m.canvas) {
    canvas = m.canvas;
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (gl) setup();
  }
  if (m.w) size = m;
  if ('run' in m) {
    base = m.t;
    mark = m.at;
    run = m.run;
  }
  go();
};

function go() {
  if (!spot || !size) return;
  fit();
  if (run && !pending) {
    pending = true;
    requestAnimationFrame(loop);
  }
  if (!run) paint(base);
}
