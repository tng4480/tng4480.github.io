// Small modelling kit used only at build time. Everything returns an indexed BufferGeometry.
import * as T from '../../vendor/three.module.min.js';
export { T };
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), V(...s));
const make = (pos, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; };
// weld by position, then smooth normals (split over the crease angle)
export function finish(g, crease = 50) {
  const p = g.attributes.position, ix = g.index ? g.index.array : [...Array(p.count).keys()], key = new Map(), id = [], P = [];
  for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], k = a.map(v => Math.round(v * 2e5)).join(); if (!key.has(k)) { key.set(k, P.length); P.push(a); } id.push(key.get(k)); }
  const F = []; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [id[ix[i]], id[ix[i + 1]], id[ix[i + 2]]]; if (a === b || b === c || a === c) continue; const A = V(...P[a]), n = V(...P[b]).sub(A).cross(V(...P[c]).sub(A)), l = n.length(); if (l < 1e-14) continue; F.push([a, b, c, n, n.clone().divideScalar(l)]); }
  const at = P.map(() => []); F.forEach((f, i) => { for (let k = 0; k < 3; k++) at[f[k]].push(i); });
  const cos = Math.cos(crease * Math.PI / 180), pos = [], nor = [], idx = [], vk = new Map();
  for (const f of F) for (let k = 0; k < 3; k++) { const n = V(0, 0, 0); for (const j of at[f[k]]) if (F[j][4].dot(f[4]) > cos) n.add(F[j][3]); n.normalize(); const q = f[k] + ':' + [n.x, n.y, n.z].map(v => Math.round(v * 500)).join(); if (!vk.has(q)) { vk.set(q, pos.length / 3); pos.push(...P[f[k]]); nor.push(n.x, n.y, n.z); } idx.push(vk.get(q)); }
  const o = make(pos, idx); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return o;
}
export const deform = (g, fn) => { const p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } return g; };
// box with rounded edges; `div` adds interior divisions so it can be bent or padded
export function rbox(w, h, d, r = .004, seg = 3, div = [1, 1, 1]) {
  const H = [w / 2, h / 2, d / 2], pos = [], idx = [];
  const ticks = a => { const o = [], R = Math.min(r, H[a]); for (let i = 0; i <= seg; i++) o.push(-H[a] + R * (1 - Math.tan((1 - i / seg) * Math.PI / 4))); for (let i = 1; i < div[a]; i++) o.push(-H[a] + R + (2 * (H[a] - R)) * i / div[a]); for (let i = seg; i >= 0; i--) o.push(H[a] - R * (1 - Math.tan((1 - i / seg) * Math.PI / 4))); return o; };
  const tk = [ticks(0), ticks(1), ticks(2)];
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, b = pos.length / 3, nu = tk[u].length, nv = tk[v].length;
    for (const y of tk[v]) for (const x of tk[u]) { const p = [0, 0, 0]; p[a] = s * H[a]; p[u] = x; p[v] = y; const c = p.map((q, i) => Math.max(-H[i] + Math.min(r, H[i]), Math.min(H[i] - Math.min(r, H[i]), q))), e = p.map((q, i) => q - c[i]), l = Math.hypot(...e) || 1; pos.push(...c.map((q, i) => q + e[i] / l * Math.min(r, H[i]))); }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const q = b + j * nu + i; s > 0 ? idx.push(q, q + 1, q + nu + 1, q, q + nu + 1, q + nu) : idx.push(q, q + nu + 1, q + 1, q, q + nu, q + nu + 1); }
  }
  return make(pos, idx);
}
export const lathe = (pts, n = 32) => { const g = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return g; };
// tube along points; radius may be a function of t; flat ends
export function tube(pts, r, n = 10, steps = 24, closed = false, smooth = true) {
  const P = pts.map(p => p.isVector3 ? p : V(...p)), c = smooth ? new T.CatmullRomCurve3(P, closed, 'centripetal') : (() => { const k = new T.CurvePath(); for (let i = 1; i < P.length; i++) k.add(new T.LineCurve3(P[i - 1], P[i])); return k; })();
  const fr = c.computeFrenetFrames ? c.computeFrenetFrames(steps, closed) : null, pos = [], idx = [], R = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= steps; i++) { const t = i / steps, q = c.getPointAt(t); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, o = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); pos.push(q.x + o.x * R(t), q.y + o.y * R(t), q.z + o.z * R(t)); } }
  for (let i = 0; i < steps; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, b + n, a, b + n, a + n); }
  if (!closed) for (const [i, f] of [[0, 1], [steps, 0]]) { const q = c.getPointAt(i / steps), k = pos.length / 3; pos.push(q.x, q.y, q.z); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; f ? idx.push(k, b, a) : idx.push(k, a, b); } }
  return make(pos, idx);
}
export const bar = (a, b, r, n = 12) => tube([a, b], r, n, 1);
export const quad = (a, b, c, d, nu = 1, nv = 1) => { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; for (let k = 0; k < 3; k++) pos.push((a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } return make(pos, idx); };
export function sheet(fn, nu, nv) { const pos = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...fn(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); } return make(pos, idx); }
// rounded-rectangle loop, for piping
export const loop = (w, d, r, y, f = (x, z) => 0) => { const o = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const a = (a0 + i / 5) * Math.PI / 2, x = sx * (w / 2 - r) + Math.cos(a) * r, z = sz * (d / 2 - r) + Math.sin(a) * r; o.push(V(x, y + f(x, z), z)); } return o; };
