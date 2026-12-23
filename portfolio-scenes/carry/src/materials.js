import * as THREE from '../../vendor/three.module.min.js';
import * as S from './shaders.js';

const V3 = THREE.Vector3;
// Uniforms every surface shares: lights, shadows, focus.
export const shared = {
  lc: { value: Array.from({ length: S.NL }, () => new V3()) },
  lu: { value: Array.from({ length: S.NL }, () => new V3()) },
  lv: { value: Array.from({ length: S.NL }, () => new V3()) },
  lh: { value: Array.from({ length: S.NL }, () => new THREE.Vector2()) },
  lL: { value: Array.from({ length: S.NL }, () => new V3()) },
  sm: { value: [new THREE.Matrix4(), new THREE.Matrix4()] },
  s0: { value: null }, s1: { value: null }, sr: { value: [0.006, 0.004] },
  uFocus: { value: new V3() }, uFwd: { value: new V3() }, uGlassA: { value: .05 },
  uPlant: { value: 0 }, uNum: { value: 0 }, // only used while arriving and leaving: see join.js
};
export let taps = 14;
export const setTaps = (n) => { taps = n; };

export function material({ albedo = [0.5, 0.5, 0.5], metal = 0, rough = 0.4, coat = 0, coatRough = 0.03, grain = 1, opt = [0, 0, 0, 0], defines = {}, map, side } = {}) {
  const m = new THREE.ShaderMaterial({
    vertexShader: S.vertex,
    fragmentShader: S.common.replace('precision highp float;', `precision highp float;\n#define TAPS ${taps}\n`) + (map ? 'uniform sampler2D map;' : '') + S.surface + S.generic,
    defines: { ...defines, ...(map ? { MAPPED: 1 } : {}) },
    uniforms: { ...shared, albedo: { value: new V3(...albedo) }, metal: { value: metal }, rough: { value: rough }, coat: { value: coat }, coatRough: { value: coatRough }, grain: { value: grain }, opt: { value: new THREE.Vector4(...opt) }, ...(map ? { map: { value: map } } : {}) },
  });
  if (side) m.side = side;
  return m;
}

export function drumMaterial(o) {
  return new THREE.ShaderMaterial({
    vertexShader: S.vertex,
    fragmentShader: S.common.replace('precision highp float;', `precision highp float;\n#define TAPS ${taps}\n`) + S.surface + S.shadeDrum + S.drum,
    uniforms: { ...shared, albedo: { value: new V3(...o.albedo) }, metal: { value: 0 }, rough: { value: 0.35 }, coat: { value: 1 }, coatRough: { value: 0.03 }, grain: { value: 1 }, opt: { value: new THREE.Vector4() },
      sdf: { value: o.sdf }, uRot: { value: new THREE.Matrix3() }, uId: { value: o.id }, uR: { value: o.R }, uCell: { value: o.cell }, uTile: { value: o.tile }, uHalf: { value: o.half } },
  });
}

export function glassMaterial(scuff, dirt) {
  return new THREE.ShaderMaterial({
    vertexShader: S.vertex, fragmentShader: S.common.replace('precision highp float;', 'precision highp float;\n#define TAPS 1\n') + S.glass,
    uniforms: { ...shared, scuff: { value: scuff }, dirt: { value: dirt }, uHalfG: { value: new THREE.Vector2(3.8, 2.4) }, uGlare: { value: 2.4 }, uGlassA: shared.uGlassA },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}

export const nickel = (id, opt = {}) => material({ albedo: [0.70, 0.655, 0.585], metal: 1, rough: 0.2, defines: { TURNED: 1 }, opt: [id, 0, 0, 0], ...opt });

// ---- textures made at load ------------------------------------------------------------------

// Signed distance to each numeral's outline, in world units, so the paint edge stays sharp at any distance.
export async function numerals(cell, tile, height, breathe) {
  await document.fonts.load('500 200px "Barlow Condensed"', '0123456789');
  const W = 192, H = Math.round(W * cell / tile), up = 3, w = W * up, h = H * up, out = new Float32Array(W * 10 * H), spread = 0.12;
  const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true });
  const pxPerUnit = w / tile;
  g.font = '500 1000px "Barlow Condensed"';
  const cap = g.measureText('0').actualBoundingBoxAscent; const size = 1000 * height * pxPerUnit / cap;
  for (let d = 0; d < 10; d++) {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `500 ${size}px "Barlow Condensed"`;
    const m = g.measureText(String(d));
    const x = w / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, y = h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    g.fillText(String(d), x, y);
    const px = g.getImageData(0, 0, w, h).data, a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) { const c = px[i * 4] / 255; a[i] = c <= 0 ? 1e9 : c >= 1 ? 0 : Math.max(0, 0.5 - c) ** 2; b[i] = c >= 1 ? 1e9 : c <= 0 ? 0 : Math.max(0, c - 0.5) ** 2; }
    edt(a, w, h); await breathe(); edt(b, w, h);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      let s = 0; for (let j = 0; j < up; j++) for (let i = 0; i < up; i++) { const k = (yy * up + j) * w + xx * up + i; s += Math.sqrt(b[k]) - Math.sqrt(a[k]); }
      out[(H - 1 - yy) * W * 10 + d * W + xx] = Math.max(-spread, Math.min(spread, s / (up * up) / pxPerUnit));
    }
    await breathe();
  }
  const half = new Uint16Array(out.length); for (let i = 0; i < out.length; i++) half[i] = THREE.DataUtils.toHalfFloat(out[i]);
  const t = new THREE.DataTexture(half, W * 10, H, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function edt(g, w, h) { // Felzenszwalb & Huttenlocher
  const n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const run = (off, st, len) => {
    for (let i = 0; i < len; i++) f[i] = g[off + i * st];
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[off + q * st] = f[r] + (q - r) ** 2; }
  };
  for (let x = 0; x < w; x++) run(x, w, h);
  for (let y = 0; y < h; y++) run(y * w, 1, w);
}

export function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tex = (cv, aniso = 8) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; return t; };
export { tex as canvasTexture };

export function scuffs() {
  const N = 2048, r = rng(11), a = new OffscreenCanvas(N, N), g = a.getContext('2d');
  g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, 0, N, N);
  const stroke = (x, y, th, len, bend, wd, s) => { // colour encodes direction, blue is depth
    g.strokeStyle = `rgb(${128 + 127 * Math.cos(th)},${128 - 127 * Math.sin(th)},${255 * s})`; g.lineWidth = wd; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(th) * len / 2 + bend, y + Math.sin(th) * len / 2 - bend, x + Math.cos(th) * len, y + Math.sin(th) * len); g.stroke(); };
  for (let i = 0; i < 2600; i++) stroke(r() * N, r() * N, r() * 6.283, 20 + r() ** 3 * 420, (r() - 0.5) * 30, 0.6 + r() * 0.5, 0.12 + 0.4 * r() ** 3);
  for (let i = 0; i < 15; i++) stroke(r() * N, r() * N, -0.5 + r() * 0.9, 120 + r() * 700, (r() - 0.5) * 60, 0.9 + r() * 0.9, 0.7 + 0.3 * r());
  for (let c = 0; c < 9; c++) { const x = r() * N, y = r() * N, th = r() * 3; for (let i = 0; i < 16; i++) stroke(x + (r() - 0.5) * 90, y + (r() - 0.5) * 90, th + (r() - 0.5) * 0.25, 30 + r() * 110, 0, 0.8, 0.35 + 0.4 * r()); }
  const b = new OffscreenCanvas(N, N), d = b.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, N, N); d.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1500; i++) { const s = 0.7 + r() ** 6 * 3.2; d.fillStyle = `rgba(255,0,0,${0.25 + r() * 0.75})`; d.beginPath(); d.arc(r() * N, r() * N, s, 0, 7); d.fill(); }
  for (let i = 0; i < 26; i++) { d.strokeStyle = 'rgba(255,0,0,.55)'; d.lineWidth = 1.1; const x = r() * N, y = r() * N; d.beginPath(); d.moveTo(x, y); d.bezierCurveTo(x + (r() - .5) * 60, y + (r() - .5) * 60, x + (r() - .5) * 60, y + (r() - .5) * 60, x + (r() - .5) * 70, y + (r() - .5) * 70); d.stroke(); }
  for (let i = 0; i < 60; i++) { const x = r() * N, y = r() * N, s = 60 + r() * 330, q = d.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, `rgba(0,${70 + r() * 90},${60 + r() * 90},.5)`); q.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = q; d.fillRect(x - s, y - s, s * 2, s * 2); }
  return [tex(a), tex(b)];
}
