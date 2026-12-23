// Small modelling kit: everything on the bike is swept, turned or cut, with uvs in metres so surface detail is to scale.
import * as THREE from '../../../vendor/three.module.min.js';
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function make(p, n, uv, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); return g;
}
export function smoothPath(pts, n, closed = false, tension = .5) { return new THREE.CatmullRomCurve3(pts, closed, 'centripetal', tension).getSpacedPoints(n); }

// Sweep a section along points. r: number | (t, angle, arcLength) => radius. up fixes the seam.
export function sweep(pts, r, seg = 16, { closed = false, caps = true, up = null, section = null } = {}) {
  const N = pts.length, R = typeof r === 'function' ? r : () => r, T = [], p = [], n = [], uv = [], idx = [], S = [0];
  for (let i = 0; i < N; i++) { const a = pts[closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)]; T.push(b.clone().sub(a).normalize()); if (i) S.push(S[i - 1] + pts[i].distanceTo(pts[i - 1])); }
  let nn = (up || (Math.abs(T[0].y) < .9 ? V(0, 1, 0) : V(1, 0, 0))).clone(); const rows = closed ? N + 1 : N;
  const F = []; for (let i = 0; i < N; i++) { if (up) nn.copy(up); nn.addScaledVector(T[i], -nn.dot(T[i])).normalize(); F.push([nn.clone(), V(0, 0, 0).crossVectors(T[i], nn)]); }
  const L = S[N - 1] || 1, pos = (i, a) => { const k = i % N, s = i >= N ? L : S[k]; const [A, B] = F[k]; let x, y; if (section) [x, y] = section(a, s / L); else { const q = R(s / L, a, s); x = Math.cos(a) * q; y = Math.sin(a) * q; } return pts[k].clone().addScaledVector(A, x).addScaledVector(B, y); };
  const grid = []; for (let i = 0; i < rows; i++) for (let j = 0; j <= seg; j++) grid.push(pos(i, (j % seg) / seg * TAU));
  const W = seg + 1, a = V(0, 0), b = V(0, 0), e = V(0, 0); const cr = typeof r === 'number' ? r : R(.5, 0, L / 2);
  for (let i = 0; i < rows; i++) for (let j = 0; j <= seg; j++) {
    const q = grid[i * W + j]; p.push(q.x, q.y, q.z);
    const i0 = closed ? (i - 1 + N) % N : Math.max(0, i - 1), i1 = closed ? (i + 1) % N : Math.min(rows - 1, i + 1), j0 = (j - 1 + seg) % seg, j1 = (j + 1) % seg;
    a.subVectors(grid[i1 * W + j], grid[i0 * W + j]); b.subVectors(grid[i * W + j1], grid[i * W + j0]); e.crossVectors(b, a).normalize(); if (!isFinite(e.x) || e.lengthSq() < .5) e.copy(T[i % N]);
    n.push(e.x, e.y, e.z); uv.push(j / seg * TAU * (section ? .02 : cr), i >= N ? L : S[i]);
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) { const k = i * W + j; idx.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
  if (caps && !closed) for (const [i, s] of [[0, -1], [N - 1, 1]]) { const c = p.length / 3, t = T[i]; p.push(pts[i].x, pts[i].y, pts[i].z); n.push(t.x * s, t.y * s, t.z * s); uv.push(0, 0); for (let j = 0; j <= seg; j++) { const q = grid[i * W + j]; p.push(q.x, q.y, q.z); n.push(t.x * s, t.y * s, t.z * s); uv.push(0, 0); } for (let j = 0; j < seg; j++) s > 0 ? idx.push(c, c + 1 + j, c + 2 + j) : idx.push(c, c + 2 + j, c + 1 + j); }
  return make(p, n, uv, idx);
}
export const rod = (a, b, r, seg = 14, k = 1) => sweep(Array.from({ length: k + 1 }, (_, i) => a.clone().lerp(b, i / k)), r, seg);

// Turn a profile [[radius, z], ...] around z. Corners sharper than ~35 degrees stay crisp.
export function turn(prof, seg = 96, { closed = false, a0 = 0, a1 = TAU } = {}) {
  const p = [], n = [], uv = [], idx = [], M = prof.length, E = closed ? M : M - 1; let s = 0;
  const nor = (i) => { i = (i + M) % M; const [r0, z0] = prof[i], [r1, z1] = prof[(i + 1) % M], l = Math.hypot(r1 - r0, z1 - z0) || 1; return [(z1 - z0) / l, -(r1 - r0) / l, l]; };
  for (let i = 0; i < E; i++) {
    const me = nor(i), pr = closed || i > 0 ? nor(i - 1) : me, nx = closed || i < E - 1 ? nor(i + 1) : me, av = (q) => { if (q[0] * me[0] + q[1] * me[1] < .8) return me; const x = q[0] + me[0], y = q[1] + me[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    const c = p.length / 3, ends = [[prof[i], av(pr), s], [prof[(i + 1) % M], av(nx), s + me[2]]]; s += me[2];
    for (const [[r, z], [nr, nz], v] of ends) for (let j = 0; j <= seg; j++) { const a = mix(a0, a1, j / seg), C = Math.cos(a), Z = Math.sin(a); p.push(C * r, Z * r, z); n.push(C * nr, Z * nr, nz); uv.push(v, a * Math.max(r, .01)); }
    for (let j = 0; j < seg; j++) { const k = c + j, w = seg + 1; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  }
  return make(p, n, uv, idx);
}

// Extrude with a small bevel, then smooth across everything but real corners.
export function cut(shape, depth, bevel = .0005, { seg = 2, curve = 12, crease = 38 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-6, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }); g.translate(0, 0, bevel); return creased(g, crease);
}
export function creased(g0, deg = 38) {
  const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position.array, N = new Float32Array(P.length), c = Math.cos(deg * Math.PI / 180), map = new Map(), f = [], a = V(0, 0), b = V(0, 0), o = V(0, 0);
  for (let i = 0; i < P.length; i += 9) { o.fromArray(P, i); a.fromArray(P, i + 3).sub(o); b.fromArray(P, i + 6).sub(o); const n = a.clone().cross(b); f.push(n); for (let k = 0; k < 3; k++) { const h = [0, 1, 2].map((q) => Math.round(P[i + k * 3 + q] * 2e5)).join(); (map.get(h) || map.set(h, []).get(h)).push(f.length - 1); } }
  const u = f.map((n) => n.clone().normalize());
  for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const me = i / 9, h = [0, 1, 2].map((q) => Math.round(P[i + k * 3 + q] * 2e5)).join(), s = V(0, 0); for (const j of map.get(h)) if (u[j].dot(u[me]) > c) s.add(f[j]); s.normalize(); if (!s.lengthSq()) s.copy(u[me]); s.toArray(N, i + k * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
export function merge(list) {
  const p = [], n = [], uv = [], idx = []; for (const g of list) { const o = p.length / 3, c = g.attributes.position.count, A = g.attributes; for (let i = 0; i < c * 3; i++) { p.push(A.position.array[i]); n.push(A.normal.array[i]); } for (let i = 0; i < c * 2; i++) uv.push(A.uv.array[i]); if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.array[i] + o); else for (let i = 0; i < c; i++) idx.push(i + o); } return make(p, n, uv, idx);
}
export const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
export const poly = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
export function roundRect(w, h, r, k = 8) { const o = []; for (const [cx, cy, a] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]]) for (let i = 0; i <= k; i++) { const t = (a + i / k) * Math.PI / 2; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; }
