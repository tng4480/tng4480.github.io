// Every tree the lidar found, where it stands and as tall as it is. A crown is a pile of leaf cards in a fixed shuffled
// order; the farther off a tree is, the fewer of its cards are drawn and the larger each one gets, a little at a time,
// so nothing is ever swapped for something else in front of you.
import * as THREE from 'three';
import { species } from './foliage.js';
const { min, max, floor, ceil, sqrt } = Math, KINDS = [[0, 2], [1, 1], [2, 2], [3, 1], [4, 1], [5, 1]], LEVELS = [1, .5, .25, .125, .0625], CELL = 225;
/** ink: the same leaves, for drawing the plans with */
export async function createTrees(D, small, material, ink, pause) {
  let n = 0, X = new Float32Array(0), Z = X, Y = X, H = X, rnd = X, kind = new Uint8Array(0), line, far, whole; const cells = [], shapes = [];
  const shape = []; for (const [k, m] of KINDS) { shape[k] = [shapes.length, m]; for (let v = 0; v < m; v++) shapes.push(make(k, 31 + k * 7 + v * 60, small)); }
  /** t: { X, Z, Y, H, K }, metres and kinds */
  const add = async t => { const at = n, m = t.X.length, bins = new Map(); n += m; const grow = (a, b) => { const c = new (a.constructor)(n); c.set(a); if (b) c.set(b, at); return c; };
    const x = grow(X, t.X), z = grow(Z, t.Z), y = grow(Y, t.Y), h = grow(H, t.H), q = grow(rnd), k = grow(kind); for (let i = at; i < n; i++) { if (i % 20000 === 0) await pause(); const r = Math.sin(i * 12.9898) * 43758.5453; q[i] = r - floor(r); const [a, v] = shape[t.K[i - at]]; k[i] = a + i % v; const id = floor(x[i] / CELL) * 1000 + floor(z[i] / CELL); (bins.get(id) || bins.set(id, []).get(id)).push(i); }
    const more = []; for (const c of bins.values()) { const b = new THREE.Box3(), p = new THREE.Vector3(); for (const i of c) { b.expandByPoint(p.set(x[i] - 6, y[i], z[i] - 6)); b.expandByPoint(p.set(x[i] + 6, y[i] + h[i] + 1, z[i] + 6)); } more.push({ ids: Int32Array.from(c), box: b }); }
    await pause(); X = x; Z = z; Y = y; H = h; rnd = q; kind = k; cells.push(...more); line = new Uint16Array(cells.length); far = new Float32Array(cells.length); whole = new Uint8Array(cells.length); };
  await add({ X: Float32Array.from({ length: D.trK.length }, (_, i) => D.trX[i * 2] / D.head.XY), Z: Float32Array.from({ length: D.trK.length }, (_, i) => D.trX[i * 2 + 1] / D.head.XY), Y: Float32Array.from(D.trY, v => v / 32), H: Float32Array.from(D.trH, v => v / 8), K: D.trK });
  const mesh = (s, l, mat) => { const g = new THREE.InstancedBufferGeometry(); for (const a in s.attr) g.setAttribute(a, s.attr[a]); g.setIndex(s.index); g.setDrawRange(0, s.count(l)); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; return { g, m, cap: 0, n: 0, a: null, b: null }; };
  const group = new THREE.Group(), slots = shapes.map(s => LEVELS.map(l => { const q = mesh(s, l, material); group.add(q.m); return q; })), press = shapes.map(s => [mesh(s, LEVELS[small ? 3 : 2], ink)]);
  const room = (s, need) => { if (s.cap >= need) return; const cap = max(64, ceil(need * 1.5)), a = new Float32Array(cap * 4), b = new Float32Array(cap * 2); if (s.a) { a.set(s.a.array); b.set(s.b.array); s.g.dispose(); } s.a = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage); s.b = new THREE.InstancedBufferAttribute(b, 2).setUsage(THREE.DynamicDrawUsage); s.g.setAttribute('inst', s.a); s.g.setAttribute('kind', s.b); s.cap = cap; };
  const K = shapes.map(s => s.kind); let drawn = 0;
  const put = (i, q, to = slots) => { const s = to[kind[i]][q]; if (s.n === s.cap) room(s, s.n + 1); const a = s.a.array, b = s.b.array, o = s.n * 4, p = s.n * 2; a[o] = X[i]; a[o + 1] = Z[i]; a[o + 2] = H[i]; a[o + 3] = Y[i]; b[p] = K[kind[i]]; b[p + 1] = rnd[i]; s.n++; drawn++; };
  const flush = (to = slots) => { for (const l of to) for (const s of l) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) { s.a.clearUpdateRanges(); s.a.addUpdateRange(0, s.n * 4); s.a.needsUpdate = true; s.b.clearUpdateRanges(); s.b.addUpdateRange(0, s.n * 2); s.b.needsUpdate = true; } s.n = 0; } };
  return { group, add, get count() { return n; }, get drawn() { return drawn; },
    /** what stands in the cells that touch() says yes to, for the plans */
    pick(touch) { const d = drawn; for (const c of cells) if (touch(c.box)) for (const i of c.ids) put(i, 0, press); flush(press); drawn = d; return press.filter(l => l[0].m.visible).map(l => l[0].m); },
    /** near: metres within which a tree keeps every card. */
    cull(camera, frustum, near, reach) { drawn = 0; const sides = frustum.planes; const { x, y, z } = camera.position, r2 = reach * reach;
      let m = 0; for (let c = 0; c < cells.length; c++) { const box = cells[c].box, d = box.distanceToPoint(camera.position); if (d > reach || !frustum.intersectsBox(box)) continue; whole[c] = sides.every(s => inside(s, box)) ? 1 : 0; let j = m++; while (j > 0 && far[j - 1] > d) { far[j] = far[j - 1]; line[j] = line[j - 1]; j--; } far[j] = d; line[j] = c; } // nearest first, so what is behind is not shaded
      for (let j = 0; j < m; j++) { const c = line[j]; const all = whole[c]; for (const i of cells[c].ids) { const dx = X[i] - x, dz = Z[i] - z, dy = Y[i] - y, d2 = dx * dx + dz * dz + dy * dy; if (d2 > r2) continue; const h = H[i]; if (!all && !seen(sides, X[i], Y[i] + h * .5, Z[i], h * .5 + 3 + h * .5)) continue; const keep = near * (.45 + h * .045) / sqrt(d2 + 1); put(i, keep >= 1 ? 0 : keep >= .5 ? 1 : keep >= .25 ? 2 : keep >= .125 ? 3 : 4); } } flush(); } };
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
