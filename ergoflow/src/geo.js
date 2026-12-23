// Everything on the desk is skinned from rounded-rectangle rings, lathed, or swept. Units are centimetres.
import * as T from '../../vendor/three.module.min.js';
const ARC = 7, SIDE = 8;
// one ring, counter-clockwise from above. rb and rf are the back and front corner radii.
function ring({ hw, hd, r = .1, rb = r, rf = r, cx = 0, cz = 0 }) {
  const out = [], lim = Math.min(hw, hd) - 1e-4, c = [[1, 1, rf, 0], [-1, 1, rf, 1], [-1, -1, rb, 2], [1, -1, rb, 3]].map(([sx, sz, q, k]) => { q = Math.max(.002, Math.min(q, lim)); return { x: cx + sx * (hw - q), z: cz + sz * (hd - q), q, a: k * Math.PI / 2 }; });
  c.forEach((k, i) => { let p; for (let j = 0; j <= ARC; j++) { const a = k.a + j / ARC * Math.PI / 2; out.push(p = [k.x + Math.cos(a) * k.q, k.z + Math.sin(a) * k.q]); } const n = c[(i + 1) % 4], q = [n.x + Math.cos(n.a) * n.q, n.z + Math.sin(n.a) * n.q]; for (let j = 1; j < SIDE; j++) { const t = j / SIDE; out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
// rings: [{hw,hd,r,y}], from the outside bottom, over the edge, inwards. cap closes the last ring. lift(x,z,y) shapes the surface.
export function skin(rings, { cap = true, lift = null, inner = 8 } = {}) {
  const pos = [], idx = [], rows = rings.map(ring), N = rows[0].length, L = rings.at(-1);
  const all = rows.map((pts, i) => pts.map(([x, z]) => [x, rings[i].y, z, rings[i].k ?? 0]));
  if (cap) for (let j = 1; j <= inner; j++) { const s = 1 - j / inner; all.push(rows.at(-1).map(([x, z]) => [(L.cx || 0) + (x - (L.cx || 0)) * s, L.y, (L.cz || 0) + (z - (L.cz || 0)) * s, 1])); }
  for (const row of all) for (const [x, y, z, k] of row) pos.push(x, lift && k ? y + k * lift(x, z) : y, z);
  for (let i = 0; i < all.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N, c = a + N, d = b + N; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a softly rounded slab standing on y=0
export function slab(w, h, d, r, f = .08) {
  const R = [{ hw: w / 2 - f, hd: d / 2 - f, r: r - f, y: 0 }]; const n = 5;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2, s = f * (1 - Math.sin(a)); R.push({ hw: w / 2 - s, hd: d / 2 - s, r: r - s, y: f * (1 - Math.cos(a)) }); }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2, s = f * (1 - Math.cos(a)); R.push({ hw: w / 2 - s, hd: d / 2 - s, r: r - s, y: h - f + f * Math.sin(a) }); }
  R.push({ hw: w / 2 - f - .01, hd: d / 2 - f - .01, r: r - f, y: h }); return skin(R, { inner: 2 });
}
// a sculpted keycap, w by d. Fingers sit in a scoop that runs front to back; the space bar is domed instead.
export function keycap(w, d, { dome = false } = {}) {
  const H = .43, hw = w / 2, hd = d / 2, top = .15, f = .07, R = [], reach = .8;
  for (const [t, y] of [[0, 0], [.25, .06], [.55, .15], [.8, .25], [1, H - f]]) R.push({ hw: hw - top * t, hd: hd - top * t, rb: .2, rf: .36, y, k: y > .3 ? 1 : 0 });
  for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2, s = top + f * (1 - Math.cos(a)); R.push({ hw: hw - s, hd: hd - s, rb: .19 - f * (1 - Math.cos(a)), rf: .35 - f * (1 - Math.cos(a)), y: H - f + f * Math.sin(a), k: 1 }); }
  const a = hw - top, b = hd - top;
  return skin(R, { inner: 9, lift: (x, z) => { const u = Math.max(0, Math.abs(x) - (a - reach)) / reach, v = z / b; return dome ? .05 * (1 - v * v) - .04 : -.085 * (1 - u * u) - .035 * (1 - u * u) * (1 - v * v) + .03 * v * v * (v < 0 ? 1 : .2); } });
}
export const lathe = (pts, n = 72) => { const g = new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(Math.max(x, 1e-4), y)), n); return g; };
export const tube = (pts, r, n = 90, m = 12) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, m);
// joins geometries, keeping only what the shaders need
export function join(list, extra = []) {
  const names = ['position', 'normal', ...extra], out = {}; let n = 0, at = 0; const idx = [];
  for (const g of list) n += g.attributes.position.count;
  for (const k of names) out[k] = new Float32Array(n * (list[0].attributes[k].itemSize));
  for (const g of list) { for (const k of names) out[k].set(g.attributes[k].array, at * g.attributes[k].itemSize); const c = g.attributes.position.count; if (g.index) for (const i of g.index.array) idx.push(i + at); else for (let i = 0; i < c; i++) idx.push(i + at); at += c; }
  const g = new T.BufferGeometry(); for (const k of names) g.setAttribute(k, new T.BufferAttribute(out[k], list[0].attributes[k].itemSize)); g.setIndex(idx); return g;
}
export function noiseTexture(S = 512) { // r: cloud, g: fine grain, b: scratches, a: dust
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, d = new Uint8Array(S * S * 4), f = new Float32Array(S * S), fine = new Float32Array(S * S);
  let amp = 1, sum = 0; for (let c = 8; c <= 256; c *= 2) { const g = Float32Array.from({ length: c * c }, rnd), k = c / S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = x * k, Y = y * k, i = X | 0, j = Y | 0; let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (i + 1) % c, j1 = (j + 1) % c, v = (g[j * c + i] * (1 - a) + g[j * c + i1] * a) * (1 - b) + (g[j1 * c + i] * (1 - a) + g[j1 * c + i1] * a) * b; f[y * S + x] += v * amp; if (c > 64) fine[y * S + x] += v * .5; } sum += amp; amp *= .55; }
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.lineCap = 'round';
  const wrap = fn => { for (const i of [-S, 0, S]) for (const j of [-S, 0, S]) { x.save(); x.translate(i, j); fn(); x.restore(); } };
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.3, l = 12 + rnd() ** 3 * 190, px = rnd() * S, py = rnd() * S, b = rnd() * .3, o = .12 + rnd() * .5; wrap(() => { x.strokeStyle = `rgba(255,0,0,${o})`; x.lineWidth = .6 + rnd() * .3; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + b) * l / 2, py + Math.sin(a + b) * l / 2, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }); }
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const px = rnd() * S, py = rnd() * S, r = .5 + rnd() ** 4 * 1.7, o = .3 + rnd() * .7; wrap(() => { x.fillStyle = `rgba(0,255,0,${o})`; x.beginPath(); x.ellipse(px, py, r, r * (.5 + rnd() * .1), px, 0, 7); x.fill(); }); }
  const m = x.getImageData(0, 0, S, S).data; for (let i = 0; i < S * S; i++) { d[i * 4] = Math.min(255, Math.max(0, (f[i] / sum - .5) * 1.7 + .5) * 255); d[i * 4 + 1] = Math.min(255, fine[i] * 255); d[i * 4 + 2] = m[i * 4]; d[i * 4 + 3] = m[i * 4 + 1]; }
  const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
