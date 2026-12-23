// Trees are crowns of leaf sprays: a few hundred small cards hung on overlapping boughs, each card lit
// by the bough it belongs to and darkened by how deep in the crown it sits.
import * as THREE from 'three';
import { rng, CHUNKS, CHUNK } from './kit.js';
const { PI, sin, cos, min, max, sqrt, hypot, floor, acos, abs } = Math;

export function leafTexture() { // four sprays on one sheet. Red is tone, alpha is leaf
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(5); g.fillStyle = 'rgba(128,128,128,.004)'; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 4; k++) { const cx = (k % 2 + .5) * S / 2, cy = (floor(k / 2) + .5) * S / 2; g.save(); g.beginPath(); g.rect(cx - S / 4 + 3, cy - S / 4 + 3, S / 2 - 6, S / 2 - 6); g.clip();
    for (let i = 0; i < 330; i++) { const a = R() * 2 * PI, d = sqrt(R()) * S * .222 * (.72 + .28 * sin(a * 3 + k * 2) * sin(a * 5 + k)), l = 4.5 + R() * 6.5, t = floor(70 + 165 * (i / 330) * (.6 + .4 * R())); g.save(); g.translate(cx + cos(a) * d, cy + sin(a) * d); g.rotate(a + (R() - .5) * 2.2); g.fillStyle = `rgb(${t},${t},${t})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * .1, -l * .62, l, 0); g.quadraticCurveTo(-l * .1, l * .62, -l, 0); g.fill(); g.restore(); } g.restore(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; return t;
}
// Crown shapes in units of tree height: boughs as [x, y, z, radius], then how the cards hang
function species(kind, small, seed) {
  const R = rng(seed), blobs = [], ball = (y, ry, rx, n, r0, r1) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, v = 1 - 2 * t, a = i * 2.39996 + R() * .7, w = sqrt(1 - v * v); blobs.push([cos(a) * w * rx * (.72 + R() * .3), y + v * ry * .82, sin(a) * w * rx * (.72 + R() * .3), r0 + (r1 - r0) * R()]); } };
  let cards = 210, size = [.082, .066], trunk = [.26, .022], sq = .85, droop = 0;
  if (kind === 0) ball(.58, .37, .25, 13, .10, .155); if (kind === 2) { ball(.55, .30, .33, 16, .11, .17); blobs.push([0, .82, 0, .14]); trunk = [.3, .026]; cards = 250; } if (kind === 4) { ball(.52, .36, .32, 14, .12, .17); cards = 230; }
  if (kind === 1) { ball(.70, .20, .34, 14, .11, .16); droop = 1; size = [.05, .17]; cards = 250; trunk = [.42, .032]; } if (kind === 3) { for (let i = 0; i < 9; i++) blobs.push([(R() - .5) * .04, .14 + i * .092, (R() - .5) * .04, .075 * (1 - abs(i - 3) / 10)]); size = [.045, .075]; cards = 150; sq = 1.5; } if (kind === 5) { ball(.45, .32, .42, 7, .24, .34); cards = 46; size = [.27, .22]; trunk = [0, 0]; }
  if (small) { cards = floor(cards * .56); size = size.map(v => v * 1.3); }
  const p = [], n = [], c = [], l = [], ix = [], area = blobs.reduce((s, b) => s + b[3] ** 2, 0); let yTop = 0; for (const b of blobs) yTop = max(yTop, b[1] + b[3]);
  for (const [bx, by, bz, br] of blobs) for (let i = 0, m = Math.round(cards * br * br / area); i < m; i++) {
    const v = 1 - 1.75 * R() ** 1.15, a = R() * 2 * PI, w = sqrt(max(0, 1 - v * v)), d = br * (.68 + .36 * R()); let x = bx + cos(a) * w * d, y = by + v * d * sq, z = bz + sin(a) * w * d; if (droop) y -= R() * R() * .42 * min(1, hypot(x, z) / .3); y = max(y, .035);
    const rad = hypot(x, z), deep = min(1, (rad / .34) * .6 + max(0, y - .3) * .75 + .12), nx = cos(a) * w * .62 + x * 1.5, ny = v * .62 + (y - .5) * .9 + .15, nz = sin(a) * w * .62 + z * 1.5, L = hypot(nx, ny, nz), s = .75 + .5 * R(), k = p.length / 3, cell = floor(R() * 4), rot = droop ? (R() - .5) * .3 : R() * 6.283;
    for (const [u, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); n.push(nx / L, ny / L, nz / L); c.push(u, q, cell); l.push(size[0] * s, size[1] * s, rot, .20 + .80 * deep); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  if (trunk[0]) { const limb = (a, b, r0, r1) => { const k = p.length / 3, m = 5; for (let i = 0; i <= m; i++) { const t = i / m * 2 * PI; for (const [e, r] of [[a, r0], [b, r1]]) { p.push(e[0] + cos(t) * r, e[1], e[2] + sin(t) * r); n.push(cos(t), .1, sin(t)); c.push(0, 0, 0); l.push(0, 0, 0, -1); } } for (let i = 0; i < m; i++) { const q = k + i * 2; ix.push(q, q + 1, q + 3, q, q + 3, q + 2); } }; limb([0, 0, 0], [0, trunk[0], 0], trunk[1], trunk[1] * .72); for (let i = 0; i < 4; i++) { const b = blobs[floor(R() * blobs.length)]; limb([0, trunk[0] * .85, 0], [b[0] * .8, b[1], b[2] * .8], trunk[1] * .6, trunk[1] * .2); } }
  return { p, n, c, l, ix };
}
export function growTrees(list, small) { // -> one instanced geometry per stretch of river and kind
  const out = [], base = [0, 1, 2, 3, 4, 5].flatMap(k => [species(k, small, 31 + k * 7), species(k, small, 91 + k * 13)].map(s => ({ position: new THREE.Float32BufferAttribute(s.p, 3), normal: new THREE.Int8BufferAttribute(s.n.map(v => Math.round(v * 127)), 3, true), corner: new THREE.Int8BufferAttribute(s.c, 3), leaf: new THREE.Float32BufferAttribute(s.l, 4), ix: new THREE.Uint16BufferAttribute(s.ix, 1) })));
  const bins = new Map(); list.forEach((t, i) => { const c = min(CHUNKS - 1, floor(t[1] / CHUNK)), k = t[3] * 2 + i % 2, id = c * 100 + k; if (!bins.has(id)) bins.set(id, []); bins.get(id).push(t); });
  for (const [id, ts] of bins) { const b = base[id % 100], g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'corner', 'leaf']) g.setAttribute(k, b[k]); g.setIndex(b.ix); const a = new Float32Array(ts.length * 4), e = new Float32Array(ts.length * 2); ts.forEach((t, i) => { a.set([t[0], -t[1], t[2], t[4]], i * 4); e.set([t[3], (t[4] * 7.13) % 1], i * 2); }); g.setAttribute('inst', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('kind', new THREE.InstancedBufferAttribute(e, 2)); g.instanceCount = ts.length;
    const chunk = floor(id / 100), X = ts.map(t => t[0]), x0 = min(...X), x1 = max(...X); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 10, -(chunk + .5) * CHUNK), hypot((x1 - x0) / 2, CHUNK / 2) + 16); out.push({ g, chunk }); }
  return out;
}
