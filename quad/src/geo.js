// Small modelling kit. Everything is authored in millimetres and returned as plain non-indexed geometry.
import * as THREE from '../../vendor/three.module.min.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { PI, sin, cos, abs, sqrt, min, max, hypot, floor } = Math;

export class Mesh3 { // triangle soup that orients every face by the normal it was given
  constructor() { this.p = []; this.n = []; this.u = []; this.w = []; }
  tri(a, b, c, na, nb, nc, ua = [0, 0], ub = [0, 0], uc = [0, 0], wa = 0, wb = wa, wc = wa) {
    const x1 = b.x - a.x, y1 = b.y - a.y, z1 = b.z - a.z, x2 = c.x - a.x, y2 = c.y - a.y, z2 = c.z - a.z;
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    if (nx * nx + ny * ny + nz * nz < 1e-16) return;
    if (nx * (na.x + nb.x + nc.x) + ny * (na.y + nb.y + nc.y) + nz * (na.z + nb.z + nc.z) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; [ub, uc] = [uc, ub]; [wb, wc] = [wc, wb]; }
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); this.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    this.u.push(...ua, ...ub, ...uc); this.w.push(wa, wb, wc);
  }
  quad(a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud, wa = 0, wb = wa, wc = wa, wd = wa) { this.tri(a, b, c, na, nb, nc, ua, ub, uc, wa, wb, wc); this.tri(a, c, d, na, nc, nd, ua, uc, ud, wa, wc, wd); }
  geo() { return pack(this.p, this.n, this.u, this.w); }
}
const pack = (p, n, u, w) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('wear', new THREE.Float32BufferAttribute(w, 1)); return g; };
export function norm(g) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.wear) g.setAttribute('wear', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; }
export function merge(list) {
  list = list.flat(9).filter(Boolean).map(norm); const N = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['wear', 1]]) { const a = new Float32Array(N * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  return out;
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => norm(g.clone()).applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s)));

// ---- signed distance outlines: how the carbon, castings and gaskets are drawn
export const sd = {
  circle: (x, z, cx, cz, r) => hypot(x - cx, z - cz) - r,
  box: (x, z, cx, cz, w, h, r = 0) => { const a = abs(x - cx) - w + r, b = abs(z - cz) - h + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; },
  bone: (x, z, ax, az, bx, bz, ra, rb) => { const dx = bx - ax, dz = bz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return hypot(x - ax - dx * t, z - az - dz * t) - (ra + (rb - ra) * t); },
  poly: (x, z, pts, r = 0) => { let d = 1e9, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, az] = pts[i], [bx, bz] = pts[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az, t = max(0, min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez))); d = min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2); const c1 = z >= az, c2 = z < bz, c3 = ex * wz > ez * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d) - r; },
  join: (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; },
  cut: (a, b, k = .01) => { const h = max(k - abs(a + b), 0) / k; return max(a, -b) + h * h * k * .25; },
};
// Meshing a large plate takes tens of milliseconds: the work is written in steps, so a page in motion can spread it out.
function* outline(f, [x0, z0, x1, z1], s) {
  const nx = Math.ceil((x1 - x0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1, v = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) v[j * nx + i] = f(x0 + i * s, z0 + j * s) || 1e-9; if (j % 16 === 15) yield; }
  const next = new Map(), pts = new Map(), edge = (i, j, h) => { const k = (j * nx + i) * 2 + h; if (!pts.has(k)) { const a = v[j * nx + i], b = h ? v[(j + 1) * nx + i] : v[j * nx + i + 1], t = a / (a - b); pts.set(k, [x0 + (i + (h ? 0 : t)) * s, z0 + (j + (h ? t : 0)) * s]); } return k; };
  const T = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 1], [2, 3]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = (v[j * nx + i] < 0) | (v[j * nx + i + 1] < 0) << 1 | (v[(j + 1) * nx + i + 1] < 0) << 2 | (v[(j + 1) * nx + i] < 0) << 3; for (const [a, b] of T[c]) { const e = k => k === 0 ? edge(i, j, 0) : k === 1 ? edge(i + 1, j, 1) : k === 2 ? edge(i, j + 1, 0) : edge(i, j, 1); next.set(e(a), e(b)); } }
  yield;
  const loops = []; while (next.size) { const start = next.keys().next().value, l = []; let k = start; do { l.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; } while (k !== start && k !== undefined && next.has(k)); if (l.length > 6) loops.push(l); }
  const h = s * .25, grad = (x, z) => { const a = f(x + h, z) - f(x - h, z), b = f(x, z + h) - f(x, z - h), l = hypot(a, b) || 1; return [a / l, b / l]; };
  return loops.map(l => { let q = l.map(([x, z]) => { for (let i = 0; i < 2; i++) { const g = grad(x, z), d = f(x, z); x -= g[0] * d; z -= g[1] * d; } return [x, z, ...grad(x, z)]; });
    q = q.filter((p, i) => { const o = q[(i + q.length - 1) % q.length]; return hypot(p[0] - o[0], p[1] - o[1]) > s * .22; }); const keep = []; // drop points on straights
    for (let i = 0; i < q.length; i++) { const o = keep[keep.length - 1], n = q[(i + 1) % q.length], p = q[i]; if (o && o[2] * n[2] + o[3] * n[3] > .9996 && hypot(p[0] - o[0], p[1] - o[1]) < 9 * s) continue; keep.push(p); } return keep.length > 3 ? keep : q; });
}
// A flat part cut from sheet: outline in x,z, thickness in y from y0 to y1, edges broken by radius b.
export const plate = (...a) => { const g = plateSteps(...a); let s; do s = g.next(); while (!s.done); return s.value; };
export function* plateSteps(f, bounds, res, y0, y1, b = .2, bs = 1) {
  const loops = yield* outline(f, bounds, res); yield; const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  const big = loops.reduce((a, l) => abs(area(l)) > abs(a) ? area(l) : a, 0), m = new Mesh3();
  const ring = []; for (let i = 0; i <= bs; i++) { const t = i / bs * PI / 2; ring.push([b * (1 - sin(t)), y0 + b * (1 - cos(t)) , sin(t), -cos(t)]); } const low = ring.slice(); // from bottom face outwards
  const prof = [...low.map(([o, y, a, c]) => [o, y, a, c]), ...low.slice().reverse().map(([o, y, a, c]) => [o, y1 - (y - y0), a, -c])];
  if (bs === 1) { prof.length = 0; const k = Math.SQRT1_2; prof.push([b, y0, k, -k], [0, y0 + b, k, -k], [0, y0 + b, 1, 0], [0, y1 - b, 1, 0], [0, y1 - b, k, k], [b, y1, k, k]); }
  for (const l of loops) { let len = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], d = hypot(q[0] - p[0], q[1] - p[1]);
    for (let j = 0; j < prof.length - 1; j++) { const [o1, h1, a1, c1] = prof[j], [o2, h2, a2, c2] = prof[j + 1]; if (abs(h1 - h2) + abs(o1 - o2) < 1e-6) continue; const P = (r, o, h) => V(r[0] - r[2] * o, h, r[1] - r[3] * o), N = (r, a, c) => V(r[2] * a, c, r[3] * a), w = abs(c1 + c2) > .05 ? 1 : .5;
      m.quad(P(p, o1, h1), P(q, o1, h1), P(q, o2, h2), P(p, o2, h2), N(p, a1, c1), N(q, a1, c1), N(q, a2, c2), N(p, a2, c2), [len, h1], [len + d, h1], [len + d, h2], [len, h2], w); } len += d; } }
  const inset = l => l.map(p => new THREE.Vector2(p[0] - p[2] * b, p[1] - p[3] * b)), outer = loops.filter(l => area(l) * big > 0), holes = loops.filter(l => area(l) * big < 0);
  for (const o of outer) { const c = inset(o), inside = p => { let k = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > p[1]) !== (o[j][1] > p[1]) && p[0] < (o[j][0] - o[i][0]) * (p[1] - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) k = !k; return k; };
    const hs = holes.filter(h => inside(h[0])).map(inset), all = [c, ...hs].flat(), U = V(0, 1, 0), D = V(0, -1, 0); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, hs)) for (const [y, n] of [[y1, U], [y0, D]]) { const P = [i, j, k].map(e => V(all[e].x, y, all[e].y)); m.tri(...P, n, n, n, ...P.map(e => [e.x, e.z])); } }
  return m.geo();
}
export function lathe(pts, seg = 48, sharp = .5) { // [r, y] profile, creases kept where it turns hard
  const m = new Mesh3(), n = pts.length, seg2 = i => { const [a, b] = [pts[i], pts[i + 1]], x = b[1] - a[1], y = -(b[0] - a[0]), l = hypot(x, y) || 1; return [x / l, y / l]; };
  const S = []; for (let i = 0; i < n - 1; i++) S.push(seg2(i)); const soft = (i, j) => { if (!S[i] || !S[j]) return S[i] || S[j]; const d = S[i][0] * S[j][0] + S[i][1] * S[j][1]; if (d < 1 - sharp) return S[i]; const a = S[i][0] + S[j][0], b = S[i][1] + S[j][1], l = hypot(a, b); return [a / l, b / l]; };
  for (let i = 0; i < n - 1; i++) { const A = soft(i, i - 1), B = soft(i, i + 1), [r1, y1] = pts[i], [r2, y2] = pts[i + 1]; for (let k = 0; k < seg; k++) { const a = k / seg * 2 * PI, b = (k + 1) / seg * 2 * PI, P = (r, y, t) => V(r * cos(t), y, r * sin(t)), N = (q, t) => V(q[0] * cos(t), q[1], q[0] * sin(t)); m.quad(P(r1, y1, a), P(r1, y1, b), P(r2, y2, b), P(r2, y2, a), N(A, a), N(A, b), N(B, b), N(B, a), [k / seg, i / n], [(k + 1) / seg, i / n], [(k + 1) / seg, (i + 1) / n], [k / seg, (i + 1) / n]); } }
  return m.geo();
}
export const rod = (r, h, c = .15, seg = 24) => lathe([[0, 0], [r - c, 0], [r, c], [r, h - c], [r - c, h], [0, h]], seg, .2);
export function tube(points, r, seg = 0, rs = 8, closed = false) { const c = new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : V(...p)), closed, 'centripetal'); return norm(new THREE.TubeGeometry(c, seg || points.length * 6, r, rs, closed)); }
export function rbox(w, h, d, r = 1, s = 2) { // rounded box about its centre
  const g = new THREE.BoxGeometry(w, h, d, s * 2 + 1, s * 2 + 1, s * 2 + 1), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], wear = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const f = [p.getX(i), p.getY(i), p.getZ(i)].map((v, k) => { const N = s * 2 + 1, u = Math.round((v / (2 * H[k]) + .5) * N); return u <= s ? -H[k] + r - r * Math.tan((1 - u / s) * PI / 4) : H[k] - r + r * Math.tan((u - s - 1) / s * PI / 4); });
    const c = f.map((v, k) => max(-H[k] + r, min(H[k] - r, v))), d = f.map((v, k) => v - c[k]), l = hypot(...d); if (l > 1e-6) { p.setXYZ(i, ...c.map((v, k) => v + d[k] / l * r)); n.setXYZ(i, ...d.map(v => v / l)); wear[i] = d.filter(v => abs(v) > 1e-6).length > 1 ? 1 : 0; } }
  g.setAttribute('wear', new THREE.BufferAttribute(wear, 1)); return norm(g);
}
export function screw(r = 1.9, h = 1.3) { // button head with a real hex socket
  const m = [], k = r * .52; m.push(lathe([[r, 0], [r, h * .2], [r * .93, h * .62], [r * .72, h * .93], [k * 1.04, h * .98]], 24, .6)); const s = new Mesh3(), U = V(0, 1, 0);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3, b = a + PI / 3, P = (q, t, y) => V(q * cos(t), y, q * sin(t)), n = V(-cos(a + PI / 6), 0, -sin(a + PI / 6)); s.quad(P(k, a, h * .98), P(k, b, h * .98), P(k, b, h * .2), P(k, a, h * .2), n, n, n, n, [0, 0], [0, 0], [0, 0], [0, 0]); s.tri(V(0, h * .2, 0), P(k, a, h * .2), P(k, b, h * .2), U, U, U); s.tri(P(k, a, h * .98), P(k, b, h * .98), P(k * 1.05, a + PI / 6, h * .98), U, U, U); }
  m.push(s.geo()); return merge(m);
}
export function loft(sections, closedEnds = true) { // rings of equal length, normals from neighbours
  const n = sections.length, k = sections[0].length, m = new Mesh3(), N = sections.map((s, i) => s.map((p, j) => { const a = s[(j + 1) % k].clone().sub(s[(j + k - 1) % k]), b = sections[min(n - 1, i + 1)][j].clone().sub(sections[max(0, i - 1)][j]); return a.cross(b).normalize(); }));
  const c = sections.map(s => s.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / k)); let sign = 0; const mid = n >> 1; for (let j = 0; j < k; j++) sign += N[mid][j].dot(sections[mid][j].clone().sub(c[mid])); if (sign < 0) N.flat().forEach(v => v.negate());
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const q = (j + 1) % k; m.quad(sections[i][j], sections[i][q], sections[i + 1][q], sections[i + 1][j], N[i][j], N[i][q], N[i + 1][q], N[i + 1][j], [j / k, i / n], [(j + 1) / k, i / n], [(j + 1) / k, (i + 1) / n], [j / k, (i + 1) / n]); }
  if (closedEnds) for (const e of [0, n - 1]) { const d = c[e].clone().sub(c[e ? n - 2 : 1]).normalize(); for (let j = 0; j < k; j++) m.tri(c[e], sections[e][j], sections[e][(j + 1) % k], d, d, d); }
  return m.geo();
}
export const spring = (r, h, turns, wr) => { const p = []; for (let i = 0; i <= turns * 14; i++) { const a = i / 14 * 2 * PI; p.push(V(r * cos(a), i / (turns * 14) * h, r * sin(a))); } return tube(p, wr, p.length * 1.2 | 0, 6); };
export function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
