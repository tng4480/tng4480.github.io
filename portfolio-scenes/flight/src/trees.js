// Every tree the lidar found, where it stands and as tall as it is. A crown is a pile of leaf cards in a fixed shuffled
// order; the farther off a tree is, the fewer of its cards are drawn and the larger each one gets, a little at a time,
// so nothing is ever swapped for something else in front of you.
import * as THREE from 'three';
import { species } from './foliage.js';
import { BLOCK, GRID, HALF } from './town.js';
const { min, max, floor, ceil, sqrt } = Math, KINDS = [[0, 2], [1, 1], [2, 2], [3, 1], [4, 1], [5, 1]], LEVELS = [1, .5, .25, .125, .0625];
export function createTrees(D, small, material) {
  const XY = D.head.XY, n = D.trK.length, X = new Float32Array(n), Z = new Float32Array(n), Y = new Float32Array(n), H = new Float32Array(n), kind = new Uint8Array(n), rnd = new Float32Array(n), cells = Array.from({ length: GRID * GRID }, () => []), shapes = [];
  const shape = []; for (const [k, m] of KINDS) { shape[k] = [shapes.length, m]; for (let v = 0; v < m; v++) shapes.push(make(k, 31 + k * 7 + v * 60, small)); }
  for (let i = 0; i < n; i++) { X[i] = D.trX[i * 2] / XY; Z[i] = D.trX[i * 2 + 1] / XY; Y[i] = D.trY[i] / 32; H[i] = D.trH[i] / 8; const r = Math.sin(i * 12.9898) * 43758.5453; rnd[i] = r - floor(r); const [a, m] = shape[D.trK[i]]; kind[i] = a + i % m; cells[min(GRID - 1, max(0, floor((X[i] + HALF) / BLOCK))) + GRID * min(GRID - 1, max(0, floor((Z[i] + HALF) / BLOCK)))].push(i); }
  const boxes = cells.map((c, j) => { const b = new THREE.Box3(); for (const i of c) { b.expandByPoint(new THREE.Vector3(X[i] - 6, Y[i], Z[i] - 6)); b.expandByPoint(new THREE.Vector3(X[i] + 6, Y[i] + H[i] + 1, Z[i] + 6)); } return b; });
  const group = new THREE.Group(), slots = shapes.map(s => LEVELS.map((l, q) => { const g = new THREE.InstancedBufferGeometry(); for (const a in s.attr) g.setAttribute(a, s.attr[a]); g.setIndex(s.index); g.setDrawRange(0, s.count(l)); g.instanceCount = 0; const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = 2; group.add(m); return { g, m, cap: 0, n: 0, a: null, b: null }; }));
  const room = (s, need) => { if (s.cap >= need) return; const cap = max(64, ceil(need * 1.5)), a = new Float32Array(cap * 4), b = new Float32Array(cap * 2); if (s.a) { a.set(s.a.array); b.set(s.b.array); s.g.dispose(); } s.a = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); s.b = new THREE.InstancedBufferAttribute(b, 2).setUsage(THREE.DynamicDrawUsage); s.g.setAttribute('inst', s.a); s.g.setAttribute('kind', s.b); s.cap = cap; };
  const K = shapes.map(s => s.kind); let drawn = 0; const line = new Uint16Array(cells.length), far = new Float32Array(cells.length), whole = new Uint8Array(cells.length);
  const put = (i, q) => { const s = slots[kind[i]][q]; if (s.n === s.cap) room(s, s.n + 1); const a = s.a.array, b = s.b.array, o = s.n * 4, p = s.n * 2; a[o] = X[i]; a[o + 1] = Z[i]; a[o + 2] = H[i]; a[o + 3] = Y[i]; b[p] = K[kind[i]]; b[p + 1] = rnd[i]; s.n++; drawn++; };
  const flush = () => { for (const l of slots) for (const s of l) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) { s.a.clearUpdateRanges(); s.a.addUpdateRange(0, s.n * 4); s.a.needsUpdate = true; s.b.clearUpdateRanges(); s.b.addUpdateRange(0, s.n * 2); s.b.needsUpdate = true; } s.n = 0; } };
  return { group, count: n, get drawn() { return drawn; },
    all(level) { drawn = 0; for (let i = 0; i < n; i++) put(i, level); flush(); },
    /** near: metres within which a tree keeps every card. */
    cull(camera, frustum, near, reach) { drawn = 0; const sides = frustum.planes; const { x, y, z } = camera.position, r2 = reach * reach;
      let m = 0; for (let c = 0; c < cells.length; c++) { if (!cells[c].length) continue; const d = boxes[c].distanceToPoint(camera.position); if (d > reach || !frustum.intersectsBox(boxes[c])) continue; whole[c] = sides.every(s => inside(s, boxes[c])) ? 1 : 0; let j = m++; while (j > 0 && far[j - 1] > d) { far[j] = far[j - 1]; line[j] = line[j - 1]; j--; } far[j] = d; line[j] = c; } // nearest first, so what is behind is not shaded
      for (let j = 0; j < m; j++) { const c = line[j]; const all = whole[c]; for (const i of cells[c]) { const dx = X[i] - x, dz = Z[i] - z, dy = Y[i] - y, d2 = dx * dx + dz * dz + dy * dy; if (d2 > r2) continue; const h = H[i]; if (!all && !seen(sides, X[i], Y[i] + h * .5, Z[i], h * .5 + 3 + h * .5)) continue; const keep = near * (.45 + h * .045) / sqrt(d2 + 1); put(i, keep >= 1 ? 0 : keep >= .5 ? 1 : keep >= .25 ? 2 : keep >= .125 ? 3 : 4); } } flush(); } };
}
/** Is all of the box on the near side of the plane? */
const inside = ({ normal: n, constant }, { min: a, max: b }) => n.x * (n.x > 0 ? a.x : b.x) + n.y * (n.y > 0 ? a.y : b.y) + n.z * (n.z > 0 ? a.z : b.z) + constant >= 0;
const seen = (sides, x, y, z, r) => { for (let i = 0; i < 6; i++) { const { normal: n, constant } = sides[i]; if (n.x * x + n.y * y + n.z * z + constant < -r) return false; } return true; };
function make(kind, seed, small) {
  const s = species(kind, small, seed), cards = s.sprays, order = Array.from({ length: cards }, (_, i) => i); let r = seed; for (let i = cards - 1; i > 0; i--) { r = (r * 16807) % 2147483647; const j = r % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const rank = new Float32Array(s.p.length / 3), ix = [], trunk = s.trunk, bough = s.boughs, at = floor(cards * .5); ix.push(...trunk); order.forEach((c, i) => { if (i === at) ix.push(...bough); for (let j = 0; j < 4; j++) rank[c * 4 + j] = (i + .5) / cards; ix.push(...s.ix.slice(c * 6, c * 6 + 6)); });
  for (const i of trunk) rank[i] = 0; for (const i of bough) rank[i] = .5; const B = THREE.BufferAttribute;
  return { kind, attr: { position: new B(new Float32Array(s.p), 3), normal: new B(new Int8Array(s.n.map(v => Math.round(v * 127))), 3, true), corner: new B(new Int8Array(s.c), 3), leaf: new B(new Float32Array(s.l), 4), rank: new B(rank, 1) }, index: new B(new Uint16Array(ix), 1), count: l => { const m = ceil(cards * l); return trunk.length + m * 6 + (m > at ? bough.length : 0); } };
}
