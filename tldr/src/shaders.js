import { R, N0, NB, SUN, CAUSTIC } from './optics.js';
import { CUT } from './cut.js';
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(6)).join(','), PAPER = hex(CUT.paper), INK = hex(CUT.line);
const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };

export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

// Everything on screen is one ray-traced scene: a luminous page (z = 0) and a solid glass rod lying on it.
export const SCENE = (spp) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define SPP ${spp}
out vec4 outColor;
uniform sampler2D tPage, tWord, tCaustic, tOrder;
uniform vec4 uPage;            // left, top, width, height of the typeset area
uniform float uDensity;        // its texels per line
uniform vec2 uRes, uShift, uJit;
uniform vec3 uEye, uX, uY, uZ; // camera
uniform float uTan, uAperture, uFocus, uSeed, uRod, uHalf, uFade, uStill;
uniform vec4 uWord;            // amount, lens fit a, lens fit b, height
uniform float uWordX, uInk;
uniform float uPrint, uTitle, uTitleY;  // words written so far; whether the title is ours to draw yet
uniform vec4 uBar, uLast; uniform float uBarOn, uHold, uGrid; // the last highlight as it turns into a line: x0, x1, middle, half height; where it was
const float R = ${f(R)}, CH = .11, PI = 3.14159265;
const vec3 SUN = vec3(${SUN.map(f).join(',')});

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), u = fract(p); u = u*u*(3.-2.*u); return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }

// ---- the room ----
vec3 room(vec3 d){
  float up = clamp(d.z, 0., 1.);
  vec3 c = mix(vec3(.085,.10,.125), vec3(.30,.35,.42), smoothstep(-.1, .95, up));
  // a wide, soft window up the page and a dimmer opening behind the reader
  vec2 w = vec2(d.x / max(d.y, .02), d.z / max(d.y, .02));
  float win = step(.02, d.y) * smoothstep(2.2, 1.5, abs(w.x + .35)) * smoothstep(.40, .62, w.y) * smoothstep(2.7, 1.3, w.y);
  c += win * vec3(3.6, 3.75, 3.9);
  vec2 v = vec2(d.x / max(-d.y, .02), d.z / max(-d.y, .02));
  c += step(.02, -d.y) * smoothstep(2.6, 1.6, abs(v.x - .4)) * smoothstep(1.0, 2.2, v.y) * smoothstep(5.5, 2.6, v.y) * vec3(.75, .80, .88);
  float s = max(dot(d, -SUN), 0.);
  c += vec3(1., .95, .88) * (90. * smoothstep(.99965, .9999, s) + 1.6 * pow(s, 600.));
  return c;
}

bool rim = false; // set while tracing near the rod's edge, where a real rod shows a second, upside-down image
// ---- the page ----
vec3 page(vec2 p, vec2 gx, vec2 gy){
  float dy = p.y - uRod;
  vec3 ca = textureLod(tCaustic, vec2((dy / R - ${f(CAUSTIC.a)}) / ${f(CAUSTIC.b - CAUSTIC.a)}, .5), max(0., log2(length(gy) / R * ${f(CAUSTIC.n / (CAUSTIC.b - CAUSTIC.a))}))).rgb;
  // follow the light back up to the rod to see whether it met glass here or passed an end
  float at = p.x - SUN.x / SUN.z * R * .9, spread = .08 + .10 * abs(dy), ends = smoothstep(uHalf + spread, uHalf - spread - .04, abs(at));
  float lip = smoothstep(.16, .0, abs(abs(at) - uHalf + .06)) * step(dy, .4 * R) * step(-3.2 * R, dy);
  vec3 lit = mix(vec3(1.), ca, ends) * (1. - .35 * lip);
  float fall = .62 + .55 * smoothstep(-30., 16., p.y * .8 - p.x * .55);
  float near = abs(p.x) < uHalf ? exp(-dy * dy / (R * R * .20)) : 0.;
  vec3 light = vec3(.555,.576,.598) * (1. - .06 * near + .30 * uWord.x * near) + vec3(.262,.246,.218) * fall * lit;

  vec2 uv = vec2(p.x - uPage.x, uPage.y - p.y) / uPage.zw;
  vec3 t = vec3(0.);
  vec2 sc = 1. / uPage.zw;
  if (uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) t = textureGrad(tPage, uv, gx * sc, gy * sc).rgb * uInk;
  if (uPrint < 256. && t.r + t.g + t.b > 0.) { float n = texelFetch(tOrder, ivec2(uv * vec2(textureSize(tOrder, 0))), 0).r * 255.; t *= n < .5 ? 1. : smoothstep(n, n + 2.5, uPrint); if (p.y > uTitleY) t *= uTitle; }
  if (uBarOn > 0. && all(greaterThan(p, uLast.xz - .06)) && all(lessThan(p, uLast.yw + .06))) t *= uHold;
  float tpp = max(length(gx), length(gy)) * uDensity, k = clamp(1.1 / tpp, 1., 5.);
  t.rg = clamp((t.rg - .5) * k + .5 + .06 * (k - 1.) / 4., 0., 1.);
  float done = smoothstep(-.05, .05, dy), fresh = done * exp(-max(dy, 0.) * .55);
  float key = t.b * done;
  float ink = mix(t.r, max(t.r, t.g), done) * mix(1., mix(uFade, 1., t.b), done);
  // the phrases tldr keeps are laid down as light: the page there gives off yellow
  vec3 mark = mix(vec3(1.), vec3(1.20, 1.0, .035), key * .96) * (1. + .10 * key * fresh);
  vec3 c = light * mark;
  if (uWord.x > 0. && abs(dy) < R && !rim) {
    float q = uWord.y * dy + uWord.z * dy * dy * dy, h = uWord.w;     // squeezed on the page so the rod restores it
    vec2 s = vec2((p.x - uWordX) / (4. * h) + .36, .5 - q / h);
    float dq = uWord.y + 3. * uWord.z * dy * dy;
    if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1.) {
      vec2 g = textureGrad(tWord, s, vec2(gx.x / (4. * h), 0.), vec2(0., gy.y * dq / h)).rg * uWord.x;
      c = mix(c, vec3(.80, .20, .015) * .9, g.g); ink = max(ink, g.r);
    }
  }
  if (uBarOn > 0.) { // black ink over the yellow, with the same soft corners
    vec2 b = vec2(uBar.y - uBar.x, 2. * uBar.w) * .5, e = abs(p - vec2(uBar.x + b.x, uBar.z)) - b + .07; float s = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .07, a = max(length(gy), .002);
    c = mix(mix(c, vec3(.010,.014,.026) + light * .012, ink), vec3(.0033,.0033,.004), smoothstep(a, -a, s)); ink = 0.;
  }
  // screen structure, only once the camera is close enough to resolve it
  float pit = 64.; vec2 cell = p * pit; float ax = 1. - smoothstep(.12, .30, length(gx) * pit), ay = 1. - smoothstep(.10, .24, length(gy) * pit);
  vec2 q = abs(fract(cell) - .5); vec3 sub = smoothstep(.36, .12, abs(fract(cell.x + vec3(.3333, 0., -.3333)) - .5));
  c *= mix(vec3(1.), .62 + .76 * sub, .34 * ax * uGrid) * (1. - .22 * ay * uGrid * smoothstep(.36, .5, q.y));
  return mix(c, vec3(.010,.014,.026) + light * .012, ink);
}

// ---- the rod: a cylinder along x with a small polished bevel before each ground end ----
// Interval of the ray inside the solid; the normal at the far or near side.
bool solid(vec3 o, vec3 d, out float t0, out float t1, out vec3 n0, out vec3 n1, out int k0, out int k1){
  t0 = -1e9; t1 = 1e9; k0 = k1 = 0; n0 = n1 = vec3(0);
  float a = dot(d.yz, d.yz), b = dot(o.yz, d.yz), c = dot(o.yz, o.yz) - R * R, D = b * b - a * c;
  if (D < 0.) return false;
  D = sqrt(D); t0 = (-b - D) / a; t1 = (-b + D) / a;
  float ix = 1. / (abs(d.x) < 1e-6 ? 1e-6 : d.x), s = sign(ix), ta = (-s * uHalf - o.x) * ix, tb = (s * uHalf - o.x) * ix;
  if (ta > t0) { t0 = ta; k0 = 1; } if (tb < t1) { t1 = tb; k1 = 1; }
  float A = uHalf + R - CH;
  for (int i = 0; i < 2; i++) {
    float e = i == 0 ? 1. : -1., ox = A - e * o.x, dx = -e * d.x;
    float qa = a - dx * dx, qb = b - ox * dx, qc = dot(o.yz, o.yz) - ox * ox, q = qb * qb - qa * qc;
    if (abs(qa) < 1e-5) continue;
    if (q < 0.) { if (qa > 0.) return false; continue; }
    q = sqrt(q); float r0 = (-qb - q) / qa, r1 = (-qb + q) / qa;
    if (qa > 0.) { if (r0 > t0) { t0 = r0; k0 = 2 + i; } if (r1 < t1) { t1 = r1; k1 = 2 + i; } }
    else { float lo = min(r0, r1), hi = max(r0, r1); if (dx < 0.) { if (lo < t1) { t1 = lo; k1 = 2 + i; } } else if (hi > t0) { t0 = hi; k0 = 2 + i; } }
  }
  if (t1 <= t0) return false;
  vec3 p = o + d * t0; n0 = k0 == 0 ? vec3(0, p.yz / R) : k0 == 1 ? vec3(-s, 0, 0) : normalize(vec3(k0 == 2 ? 1. : -1., normalize(p.yz)));
  p = o + d * t1; n1 = k1 == 0 ? vec3(0, p.yz / R) : k1 == 1 ? vec3(s, 0, 0) : normalize(vec3(k1 == 2 ? 1. : -1., normalize(p.yz)));
  return true;
}
// Enamel-filled graduations round each end. They turn with the rod.
float etched(vec3 p, float px){
  float x = uHalf - abs(p.x); if (x > 1. || x < .2) return 0.;
  float th = (atan(p.z, p.y) - uRod / R) / (2. * PI) * 60., i = floor(th + .5), m = mod(i, 5.);
  float len = m < .5 ? .44 : .24, y = abs(th - i) * 2. * PI * R / 60.;
  float w = .017, aa = max(px, .004);
  float l = smoothstep(w + aa, w - aa * .5, y) * smoothstep(-aa, aa, x - .30) * smoothstep(aa, -aa, x - .30 - len) ;
  float ring = smoothstep(w + aa, w - aa * .5, abs(x - .30));
  return max(l, ring) * clamp(w * 2.4 / aa, 0., 1.);
}
float speck(vec3 p, float px){ // a little dust and a few hairline scratches
  vec2 q = vec2(p.x * 2.6, (atan(p.z, p.y) - uRod / R) * R * 2.6), i = floor(q); float h = hash(i + 7.);
  if (h < .90) return 0.; vec2 c = vec2(hash(i + 3.), hash(i + 11.)) * .7 + .15; float r = .010 + .022 * hash(i + 5.);
  vec2 e = fract(q) - c; if (h > .985) { float a = hash(i + 19.) * 6.28; e = mat2(cos(a), sin(a), -sin(a), cos(a)) * e; e.x *= .05; r *= .35; }
  return .42 * smoothstep(r + px * 2.6, r * .4, length(e)) * clamp(r / px, 0., 1.);
}
vec3 ground(vec3 p, vec3 n){ // a fine-ground face: scattered light, brightest where the page feeds it
  float r = length(p.yz), a = atan(p.z, p.y);
  float g = noise(p.yz * 46.) * .5 + noise(p.yz * 120.) * .5, sw = noise(vec2(r * 60., a * 3. + r * 4.));
  float h = clamp((p.z + R) / (2. * R), 0., 1.);
  vec3 c = mix(vec3(.60,.625,.64), vec3(.34,.375,.41), pow(h, .7)) + .16 * smoothstep(.55, 1., r / R);
  c += .26 * max(dot(n, -SUN), 0.) * vec3(1.,.96,.9);
  return c * (.86 + .20 * g + .10 * sw);
}
float fres(float c, float n){ float s2 = (1. - c * c) / (n * n), t = sqrt(max(0., 1. - s2)), a = (c - n * t) / (c + n * t), b = (t - n * c) / (t + n * c); return .5 * (a * a + b * b); }

vec3 outside(vec3 p, vec3 d, float px, float soft){
  if (d.z < -1e-3) { float t = -p.z / d.z; vec2 h = p.xy + d.xy * t; float g = px * soft * (1. + .25 * t);
    vec3 c = page(h, vec2(g, 0), vec2(0, g * .45)); return mix(c, room(vec3(d.xy, .06)), smoothstep(20., 70., t)); }
  return room(d);
}
vec3 rod(vec3 o, vec3 d, vec3 un, float px){ // o is relative to the rod's axis; un picks the wavelength inside each band
  float t0, t1; vec3 n0, n1; int k0, k1; solid(o, d, t0, t1, n0, n1, k0, k1);
  vec3 C = vec3(0, uRod, R), p = o + d * t0;
  if (k0 == 1) return ground(p, n0) + .03 * room(reflect(d, n0));
  float cv = max(-dot(n0, d), .001), gz = 1. / max(cv, .16), F = fres(cv, ${f(N0 + .025)});
  vec3 rr = reflect(d, n0), sum = F * outside(p + C, rr, px, 3. * gz);
  float e0 = k0 == 0 ? etched(p, px * gz) : 0., du = k0 == 0 ? speck(p, px * gz) : 0.;
  rim = abs(p.y) > .77 * R;
  vec3 etch = vec3(.030,.036,.050) + .05 * max(n0.z, 0.);
  vec3 lam = mix(vec3(.585,.505,.420), vec3(.670,.585,.500), un), col = vec3(0);
  for (int k = 0; k < 3; k++) {
    float n = ${f(N0)} + ${f(NB)} / (lam[k] * lam[k]), T = 1.; vec3 q = p, v = refract(d, n0, 1. / n); float acc = 0.;
    for (int b = 0; b < 5; b++) {
      float a0, a1; vec3 m0, m1; int j0, j1; if (!solid(q, v, a0, a1, m0, m1, j0, j1)) break;
      q += v * a1; T *= exp(-a1 * (k == 0 ? .014 : k == 1 ? .005 : .006));
      if (j1 == 1) { acc += T * (ground(q, m1)[k] * 1.12); T = 0.; break; }
      if (j1 == 0) { float e = etched(q, px * 1.5); acc += T * e * .03; T *= 1. - e; }
      float cs = dot(v, m1), s2 = n * n * (1. - cs * cs);
      if (s2 < 1.) {
        vec3 w = refract(v, -m1, n); float Fi = fres(cs > 0. ? sqrt(1. - s2) : 0., n);
        acc += T * (1. - Fi) * outside(q + C, w, px, b == 0 ? .8 * gz : 4. * gz)[k]; T *= Fi;
      }
      if (T < .02) break; v = reflect(v, m1);
    }
    col[k] = acc + T * .30;
  }
  rim = false;
  return sum + (1. - F) * mix(mix(col, vec3(.86,.89,.92), du), etch, e0);
}

void main(){
  vec2 ndc = (gl_FragCoord.xy + uJit) / uRes * 2. - 1.; ndc.x *= uRes.x / uRes.y; ndc += uShift;
  float pxAng = 2. * uTan / uRes.y;
  vec3 d0 = normalize(uX * ndc.x * uTan + uY * ndc.y * uTan - uZ);
  vec2 h0 = uEye.xy - d0.xy / min(d0.z, -.02) * uEye.z, gx = dFdx(h0), gy = dFdy(h0);
  vec3 col = vec3(0);
  float r0 = hash(gl_FragCoord.xy + .5), r1 = hash(gl_FragCoord.yx + 91.7);
  for (int i = 0; i < SPP; i++) {
    vec2 off = SPP == 1 ? vec2(0) : (vec2(float(i & 1), float(i >> 1)) - .5) * .5 + (float(i & 1) == float(i >> 1) ? .125 : -.125) * vec2(1, -1);
    float u = SPP == 1 ? fract(r0 + uSeed * .61803399) : (float(i) + .5) / float(SPP);
    vec2 lens = vec2(0);
    if (SPP == 1) { float a = 6.2831853 * fract(r1 + uSeed * .75487767), r = sqrt(fract(r0 * 7.13 + uSeed * .56984029)); lens = r * vec2(cos(a), sin(a)) * uAperture; }
    vec3 d = uX * (ndc.x + off.x * 2. / uRes.y) * uTan + uY * (ndc.y + off.y * 2. / uRes.y) * uTan - uZ, e = uEye;
    e += uX * lens.x + uY * lens.y; d = normalize(d * uFocus - uX * lens.x - uY * lens.y);
    vec3 o = e - vec3(0, uRod, R); float t0, t1; vec3 n0, n1; int k0, k1;
    if (solid(o, d, t0, t1, n0, n1, k0, k1) && t0 > 0.) col += rod(o, d, vec3(u, fract(u + .33), fract(u + .67)), t0 * pxAng);
    else {
      float t = -e.z / min(d.z, -.02); vec2 h = e.xy + d.xy * t; float z = dot(e + d * t - uEye, -uZ);
      float coc = SPP == 1 ? 0. : 1.5 * uAperture * abs(z - uFocus) / uFocus, g = SPP == 1 ? .62 : .42;
      vec2 a = gx * g, b = gy * g; float la = max(length(a), 1e-6), lb = max(length(b), 1e-6); a *= max(1., coc / la); b *= max(1., coc / lb);
      col += page(h, a, b);
    }
  }
  outColor = vec4(min(col / float(SPP), vec3(24.)), 1.);
}`;

export const ACC = `#version 300 es
precision highp float; uniform sampler2D a, b; uniform float k; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = mix(texelFetch(a, p, 0), texelFetch(b, p, 0), k); }`;

// Tone, a trace of halation round the brightest light, and dither so the falloff never bands.
export const PRINT = `#version 300 es
precision highp float; uniform sampler2D live, still; uniform vec2 uRes; uniform float w, uFlat, uBand; out vec4 o;
vec3 tone(vec3 x){ return mix(x, 1. - .24 * exp(-(x - .76) / .42), step(.76, x)); }
float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = texture(live, uv).rgb; if (w > 0.) c = mix(c, texelFetch(still, ivec2(gl_FragCoord.xy), 0).rgb, w);
  vec3 b = vec3(0); for (int i = 3; i < 7; i++) b += max(textureLod(live, uv, float(i)).rgb - .92, 0.) * .25;
  c += b * .22;
  c = tone(c); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  o = vec4(c + (h(gl_FragCoord.xy) - .5) / 255., 1.);
  if (uFlat > 0.) o.rgb = mix(o.rgb, mix(vec3(${PAPER}), vec3(${INK}), clamp(uBand * uRes.y - abs(gl_FragCoord.y - .5 * uRes.y) + .5, 0., 1.) * step(1e-4, uBand)), uFlat); // the shared frame at a cut: no light, no grain
}`;
