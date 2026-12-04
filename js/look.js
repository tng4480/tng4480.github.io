// The site's look, "coloured sweeps": a bright product studio where each project stands on a bold, saturated seamless
// backdrop that turns as you scroll, under a hard white key with real shadows, with near-black type on the colour.
// This file holds the light and studio settings, the palette, and the backdrop over the scroll. Materials are set in
// the model files; style.css holds the type colours.
import * as THREE from 'three';

// ------------------------------------------------------------------ colour helpers (OKLCH)
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
function hexToOklch(hex) {
  const n = parseInt(hex.slice(1), 16), r = toLin((n >> 16 & 255) / 255), g = toLin((n >> 8 & 255) / 255), b = toLin((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
const inGamut = (L, C, h) => oklchLin(L, C, h).every((x) => x >= -1e-4 && x <= 1.0001);
function oklchLin(L, C, h) {
  const A = C * Math.cos(h), B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
// to sRGB 0..1; out-of-gamut colours lose chroma (keeping hue and lightness) instead of being clipped per channel
function oklchToSrgb([L, C, h]) {
  if (!inGamut(L, C, h)) { let lo = 0, hi = C; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (inGamut(L, m, h)) lo = m; else hi = m; } C = lo; }
  return oklchLin(L, C, h).map((x) => Math.min(1, Math.max(0, toSrgb(Math.max(0, x)))));
}
function mixOklch(a, b, t) {   // the shorter way round the hue circle
  let dh = b[2] - a[2]; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + dh * t];
}
const sm = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------ the palette: six colours, one turn of the hue circle
// Hardware sits on the warm half (coral → marigold → lime), Software on the cool half (teal → sky → violet), and the
// page ends back on coral. Neighbours are 40–60° apart in hue, so a fade between them only passes through hues that
// lie between two family members. The one big jump (lime → teal) is a cut, hidden in the feed's glitch where the
// Hardware | Software switch flips.
export const PAL = {
  coral: '#ff8a5c',      // hello, More soon
  marigold: '#ffc53d',   // sim wheel, QBikes, fixed wing
  lime: '#c4e85a',       // quad
  teal: '#3fd3c2',       // Melete
  sky: '#5cc8ff',        // Anima, Ergoflow
  violet: '#b8a0ff',     // tldr, huggingbox
  // the seventh: violet → coral was the one gap of over 100° in hue (twice the others), so the fade back to hello's
  // coral passed through an unnamed pink anyway. Pink sits exactly halfway (h ≈ 349°, 54° from each), so naming it
  // closes the circle in even steps; it holds the showcase of small projects, between Software and roles and wins
  pink: '#ff8fc8',       // the showcase of small projects
};

// ------------------------------------------------------------------ studio and light
export const LK = {
  tone: THREE.CustomToneMapping, exposure: 1.0,   // Khronos PBR Neutral, below: keeps the colours as authored
  sweep: PAL.coral, cycRough: 0.92, cycEnv: 0.25, cycGain: 0.8, roadGain: 0.72, shadowSpan: 1.6,
  lines: '#ffffff',
  hemi: ['#ffffff', 0.55],                   // its ground colour follows the sweep (the floor's colour bounces up)
  key: ['#ffffff', 2.55], shadowRadius: 2.2, shadowSamples: 12,
  rim: ['#ffffff', 1.15], rimOff: [220, 140, -220],
  pool: ['#ffffff', 1.05, 0.42, 1], poolOff: [-60, 330, 70],
  env: { bg: [0.42, 0.42, 0.42], floor: [0.7, 0.7, 0.7], soft: [9, 5, 2, 3, 1.6], tint: [1, 1, 1] },
  envScale: 1.15, fog: [1300, 3600],
  ink: '#0c0c0e', signal: '#f2361b', panel: '#ffffff', onInk: '#ffffff', frame: '#ffffff', axis: 'rgba(12,12,14,.22)',
};

// Khronos PBR Neutral tone mapping: base colours stay as authored, only highlights are compressed
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  const float StartCompression = 0.8 - 0.04; const float Desaturation = 0.15;
  color *= toneMappingExposure;
  float x = min( color.r, min( color.g, color.b ) );
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max( color.r, max( color.g, color.b ) );
  if ( peak < StartCompression ) return color;
  float d = 1. - StartCompression;
  float newPeak = 1. - d * d / ( peak + d - StartCompression );
  color *= newPeak / peak;
  float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
  return mix( color, vec3( newPeak ), g );
}`);

// the environment's strength on reflective materials, once per built set
const seen = new WeakSet();
export function restyle(root) {
  root.traverse((ob) => {
    const ms = Array.isArray(ob.material) ? ob.material : ob.material ? [ob.material] : [];
    for (const m of ms) { if (seen.has(m)) continue; seen.add(m); if ('envMapIntensity' in m) m.envMapIntensity *= LK.envScale; }
  });
}

// ------------------------------------------------------------------ the backdrop over the scroll
// stops: [[u, hex], ...] in page order. Between two stops the colour turns (smoothstep, in OKLCH); two stops at the
// same u make a cut.
let STOPS = [[0, hexToOklch(LK.sweep)]];
export function setSweep(stops) { STOPS = stops.map(([u, c]) => [u, hexToOklch(c)]); }
function sweepOk(u) {
  let i = 0; while (i < STOPS.length - 1 && u > STOPS[i + 1][0]) i++;
  const [u0, c0] = STOPS[i], [u1, c1] = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const t = u1 > u0 ? sm(Math.min(1, Math.max(0, (u - u0) / (u1 - u0)))) : 0;
  return mixOklch(c0, c1, t);
}
const toHex = (ok) => { const [r, g, b] = oklchToSrgb(ok); return '#' + tmp.setRGB(r, g, b, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace); };
const tmp = new THREE.Color();
export const sweepAt = (u) => toHex(sweepOk(u));
// the desk's lacquered top: a paler, quieter shade of the backdrop, so it belongs to the set and the objects stay crisp on it
export const DESK_SHADE = { dL: 0.08, cK: 0.42 };
let lastHex = '';
// applies the backdrop colour for page position u; returns true when it changed. dim (0..1) turns the studio lights
// down at the very end: lightness falls, and some of the chroma with it, so the colour reads as the same sweep in the dark
export function applySweep(u, { scene, cycM, roadM, hemi, deskM }, dim = 0) {
  const ok0 = sweepOk(u), ok = dim > 0 ? [ok0[0] * (1 - 0.8 * dim), ok0[1] * (1 - 0.45 * dim), ok0[2]] : ok0, hex = toHex(ok);
  if (hex === lastHex) return false;
  lastHex = hex;
  scene.background.set(hex); scene.fog.color.set(hex);
  cycM.color.set(hex).multiplyScalar(LK.cycGain);
  roadM.color.set(hex).multiplyScalar(LK.roadGain);
  hemi.groundColor.set(hex);
  if (deskM) deskM.color.set(toHex([Math.min(0.97, ok[0] + DESK_SHADE.dL), ok[1] * DESK_SHADE.cK, ok[2]]));
  document.documentElement.style.setProperty('--sweep', hex);
  return true;
}
// lets a set built later (the desk) pick up the current colour on the next frame
export function invalidateSweep() { lastHex = ''; }
