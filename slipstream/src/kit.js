// Mason's kit. Everything on the ground is laid out in plan: x metres west, q metres south
// (the way we fly), y up. Faces are collected into a few long strips so the town is a handful of draws.
import * as THREE from 'three';
import { TOWN } from './river.js';
export const CHUNKS = 10, CHUNK = TOWN / CHUNKS;
// what a face is made of; the numbers are read by the shader in world.js
export const ID = { stone: 0, brick: 1, tile: 2, slate: 3, gothic: 4, sash: 5, dark: 6, wood: 7, street: 8, lead: 9 };
export const C = {
  kings: [.70, .60, .44], portland: [.76, .72, .62], ketton: [.71, .58, .42], clunch: [.66, .57, .43], pale: [.74, .67, .55], grey: [.52, .49, .43],
  brick: [.40, .205, .135], brick2: [.47, .30, .19], gault: [.60, .52, .37], tile: [.33, .165, .105], slate: [.205, .215, .235], stoneSlate: [.215, .185, .15], lead: [.36, .37, .38], render: [.70, .65, .55], dark: [.02, .022, .025], oak: [.24, .155, .09],
};
const { cos, sin, min, max, PI, hypot, floor, round, abs } = Math;
export const rng = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class Kit {
  constructor() { this.bins = Array.from({ length: CHUNKS }, () => ({ p: [], n: [], c: [], u: [], i: [] })); this.f = [0, 0, 1, 0]; this.solid = []; }
  // lay out what follows about (x, q), turned by a
  place(x, q, a, fn) { const old = this.f; const [ox, oq, c, s] = old, C = cos(a), S = sin(a); this.f = [ox + x * c - q * s, oq + x * s + q * c, c * C - s * S, s * C + c * S]; fn(); this.f = old; }
  at(x, y, q) { const [ox, oq, c, s] = this.f; return [ox + x * c - q * s, y, -(oq + x * s + q * c)]; }
  face(pts, out, id, col, uv) { // convex, fanned; `out` says which side is outdoors
    const P = pts.map(p => this.at(...p)), [ox, , c, s] = this.f, o = [out[0] * c - out[2] * s, out[1], -(out[0] * s + out[2] * c)];
    let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = hypot(nx, ny, nz); if (l < 1e-7) return; const g = nx * o[0] + ny * o[1] + nz * o[2] < 0 ? -1 : 1; nx *= g / l; ny *= g / l; nz *= g / l;
    let q = 0; for (const p of P) q -= p[2] / P.length; const B = this.bins[((floor(q / CHUNK) % CHUNKS) + CHUNKS) % CHUNKS], k = B.p.length / 3, wrap = q < 0 ? -TOWN : q >= TOWN ? TOWN : 0;
    P.forEach((p, i) => { B.p.push(p[0], p[1], p[2] + wrap); B.n.push(nx, ny, nz); B.c.push(col[0], col[1], col[2]); B.u.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, id); });
    for (let i = 1; i < P.length - 1; i++) g > 0 ? B.i.push(k, k + i, k + i + 1) : B.i.push(k, k + i + 1, k + i);
  }
  // upright rectangle over the plan line (x0,q0)-(x1,q1)
  wall(x0, q0, x1, q1, y0, y1, out, id, col, uv) { const L = hypot(x1 - x0, q1 - q0), u = (x0 + q0) % 97; this.face([[x0, y0, q0], [x1, y0, q1], [x1, y1, q1], [x0, y1, q0]], [out[0], 0, out[1]], id, col, uv || [[u, y0], [u + L, y0], [u + L, y1], [u, y1]]); }
  box(x0, x1, q0, q1, y0, y1, id, col, top = id, tcol = col) {
    this.wall(x0, q0, x1, q0, y0, y1, [0, -1], id, col); this.wall(x0, q1, x1, q1, y0, y1, [0, 1], id, col); this.wall(x0, q0, x0, q1, y0, y1, [-1, 0], id, col); this.wall(x1, q0, x1, q1, y0, y1, [1, 0], id, col);
    if (top !== null) this.face([[x0, y1, q0], [x1, y1, q0], [x1, y1, q1], [x0, y1, q1]], [0, 1, 0], top, tcol, [[x0, q0], [x1, q0], [x1, q1], [x0, q1]]);
  }
  footprint(x0, x1, q0, q1, pad = 0) { const c = [[x0, q0], [x1, q0], [x1, q1], [x0, q1]].map(([a, b]) => { const p = this.at(a, 0, b); return [p[0], -p[2]]; }), X = c.map(v => v[0]), Q = c.map(v => v[1]); this.solid.push([min(...X) - pad, max(...X) + pad, min(...Q) - pad, max(...Q) + pad]); }
  // n openings along a wall; each has a dressed surround standing just proud of it
  windows(x0, q0, x1, q1, out, n, y0, y1, w, id, p = [2, 3], { trim = C.pale, m0 = 0, sill = .14, off = .09 } = {}) {
    const L = hypot(x1 - x0, q1 - q0), dx = (x1 - x0) / L, dq = (q1 - q0) / L, a = (y1 - y0) / w, W = L - 2 * m0; for (let i = 0; i < n; i++) { const m = m0 + W * (i + .5) / n;
      const r = (g, y0, y1, o, id, col, uv) => { const a = m - g, b = m + g, ox = out[0] * o, oq = out[1] * o; this.face([[x0 + dx * a + ox, y0, q0 + dq * a + oq], [x0 + dx * b + ox, y0, q0 + dq * b + oq], [x0 + dx * b + ox, y1, q0 + dq * b + oq], [x0 + dx * a + ox, y1, q0 + dq * a + oq]], [out[0], 0, out[1]], id, col, uv); };
      if (trim) r(w / 2 + sill, y0 - sill, y1 + sill, off * .55, ID.stone, trim, [[0, 0], [w, 0], [w, 1], [0, 1]]);
      r(w / 2, y0, y1, off, id, [p[0] / 16, p[1] / 32, a / 8], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  }
  frustum(x, q, r0, r1, y0, y1, n, id, col, turn = .5, cap = true) { const V = (r, y, i) => { const a = (i + turn) / n * 2 * PI; return [x + r * cos(a), y, q + r * sin(a)]; };
    for (let i = 0; i < n; i++) { const a = (i + .5 + turn) / n * 2 * PI, w = 2 * r0 * sin(PI / n), v = 2 * r1 * sin(PI / n); this.face(r1 > .001 ? [V(r0, y0, i), V(r0, y0, i + 1), V(r1, y1, i + 1), V(r1, y1, i)] : [V(r0, y0, i), V(r0, y0, i + 1), [x, y1, q]], [cos(a), .01, sin(a)], id, col, [[i * w, y0], [i * w + w, y0], [i * w + w / 2 + v / 2, y1], [i * w + w / 2 - v / 2, y1]]); }
    if (cap && r1 > .05) this.face(Array.from({ length: n }, (_, i) => V(r1, y1, i)), [0, 1, 0], id, col); }
  lathe(x, q, prof, n, id, col) { for (let i = 0; i < prof.length - 1; i++) this.frustum(x, q, prof[i][0], prof[i + 1][0], prof[i][1], prof[i + 1][1], n, id, col, .5, i === prof.length - 2); }
  pinnacle(x, q, y, h, w, col, n = 4) { // shaft, gablets, crocketed spirelet, finial
    this.frustum(x, q, w * .7, w * .7, y, y + h * .34, n, ID.stone, col); this.frustum(x, q, w * .92, w * .8, y + h * .33, y + h * .39, n, ID.stone, col);
    this.frustum(x, q, w * .62, w * .07, y + h * .39, y + h * .94, n, ID.stone, col); for (const k of [.52, .64, .76]) this.frustum(x, q, w * .62 * (1.06 - k) * 1.75, w * .62 * (1 - k) * 1.2, y + h * k, y + h * (k + .025), n, ID.stone, col, .5, false);
    this.frustum(x, q, w * .2, w * .02, y + h * .93, y + h, 4, ID.stone, col); }
  crenels(x0, q0, x1, q1, y, h, col, id = ID.stone, pitch = 1.7, t = .35) { const L = hypot(x1 - x0, q1 - q0), n = max(1, round(L / pitch)), dx = (x1 - x0) / L, dq = (q1 - q0) / L; for (let i = 0; i < n; i++) { const a = L * (i + .22) / n, b = L * (i + .78) / n; this.box(min(x0 + dx * a, x0 + dx * b) - abs(dq) * t / 2, max(x0 + dx * a, x0 + dx * b) + abs(dq) * t / 2, min(q0 + dq * a, q0 + dq * b) - abs(dx) * t / 2, max(q0 + dq * a, q0 + dq * b) + abs(dx) * t / 2, y, y + h, id, col); } }
  balustrade(x0, x1, q0, q1, y, col, h = 1.1) { const t = .3; for (const [a, b, c, d] of [[x0, x1, q0, q0 + t], [x0, x1, q1 - t, q1], [x0, x0 + t, q0, q1], [x1 - t, x1, q0, q1]]) { this.box(a, b, c, d, y, y + .22, ID.stone, col); this.box(a, b, c, d, y + h - .2, y + h, ID.stone, col); const L = max(b - a, d - c), n = round(L / 1.1); for (let i = 0; i <= n; i++) { const m = i / n, big = i % 5 === 0 ? .26 : .11, X = b - a > d - c ? a + (b - a) * m : (a + b) / 2, Q = b - a > d - c ? (c + d) / 2 : c + (d - c) * m; this.box(X - big, X + big, Q - min(big, .15), Q + min(big, .15), y + .2, y + h - .1, ID.stone, col, null); } } }
  roof(x0, x1, q0, q1, y, rise, id, col, { hip = 0, eave = .35, gable = ID.stone, gcol = C.pale } = {}) { // ridge runs along the longer side
    const long = x1 - x0 >= q1 - q0, T = (a, b, y) => long ? [a, y, b] : [b, y, a], a0 = long ? x0 : q0, a1 = long ? x1 : q1, b0 = (long ? q0 : x0) - eave, b1 = (long ? q1 : x1) + eave, m = (b0 + b1) / 2, r0 = a0 + hip, r1 = a1 - hip, sl = hypot(rise, m - b0), O = (a, b, y) => long ? [a, y, b] : [b, y, a];
    this.face([T(a0, b0, y), T(a1, b0, y), T(r1, m, y + rise), T(r0, m, y + rise)], O(0, -1, 1), id, col, [[a0, 0], [a1, 0], [r1, sl], [r0, sl]]); this.face([T(a0, b1, y), T(a1, b1, y), T(r1, m, y + rise), T(r0, m, y + rise)], O(0, 1, 1), id, col, [[a0, 0], [a1, 0], [r1, sl], [r0, sl]]);
    for (const [a, r, s] of [[a0, r0, -1], [a1, r1, 1]]) this.face([T(a, b0, y), T(a, b1, y), T(r, m, y + rise)], O(s, 0, hip ? .5 : 0), hip ? id : gable, hip ? col : gcol, [[b0, 0], [b1, 0], [m, hip ? hypot(hip, rise) : rise]]); }
  chimney(x, q, y, h, col, id = ID.brick, w = .7, l = 1.5) { this.box(x - w / 2, x + w / 2, q - l / 2, q + l / 2, y, y + h, id, col); this.box(x - w / 2 - .1, x + w / 2 + .1, q - l / 2 - .1, q + l / 2 + .1, y + h - .35, y + h - .15, id, col); for (const o of [-.3, .3]) this.frustum(x, q + o * l, .15, .12, y + h, y + h + .55, 6, ID.brick, C.brick2); }
  // One range of a college: walls, rows of windows, string courses, parapet, roof, dormers, stacks
  range(x0, x1, q0, q1, h, o = {}) {
    const { id = ID.stone, col = C.clunch, win = ID.sash, storeys = 3, bay = 3.3, ww = 1.15, roof = ID.slate, rcol = C.slate, rise = 4, parapet = 'plain', dormers = 0, stacks = 1, trim = C.pale, pane = [3, 4], ends = true, hip = 0 } = o, long = x1 - x0 >= q1 - q0;
    this.footprint(x0, x1, q0, q1, 1.5); this.box(x0, x1, q0, q1, 0, h, id, col, roof, rcol);
    const sides = [[x0, q0, x1, q0, 0, -1], [x0, q1, x1, q1, 0, 1], [x0, q0, x0, q1, -1, 0], [x1, q0, x1, q1, 1, 0]], sh = (h - .9) / storeys;
    for (const [a, b, c, d, nx, nq] of sides) { const L = hypot(c - a, d - b), side = (nx === 0) === long; if (!side && !ends) continue; const n = max(1, round((L - 1) / bay)); for (let s = 0; s < storeys; s++) { const y = .9 + s * sh, t = min(sh * .62, s === storeys - 1 && storeys > 2 ? sh * .52 : sh * .62); this.windows(a, b, c, d, [nx, nq], n, y + sh * .12, y + sh * .12 + t, ww, win, pane, { trim, m0: .5 }); } }
    const lip = (y, e, t) => this.box(x0 - e, x1 + e, q0 - e, q1 + e, y, y + t, ID.stone, trim); lip(0, .15, .7); lip(.9 + sh - .25, .10, .2); lip(h - .3, .22, .35);
    if (parapet === 'battle') { this.box(x0, x1, q0, q0 + .35, h, h + .7, id, trim); this.box(x0, x1, q1 - .35, q1, h, h + .7, id, trim); this.box(x0, x0 + .35, q0, q1, h, h + .7, id, trim); this.box(x1 - .35, x1, q0, q1, h, h + .7, id, trim); this.crenels(x0, q0 + .17, x1, q0 + .17, h + .7, .7, trim); this.crenels(x0, q1 - .17, x1, q1 - .17, h + .7, .7, trim); this.crenels(x0 + .17, q0, x0 + .17, q1, h + .7, .7, trim); this.crenels(x1 - .17, q0, x1 - .17, q1, h + .7, .7, trim); }
    if (parapet === 'baluster') this.balustrade(x0 - .1, x1 + .1, q0 - .1, q1 + .1, h, trim);
    const e = parapet === 'none' ? .4 : -.9; this.roof(x0 + (hip ? -e : .5), x1 - (hip ? -e : .5), q0 + (hip ? 0 : -0), q1, h + .05, rise, roof, rcol, { eave: e, gable: id, gcol: col, hip: hip ? min(hip, (long ? x1 - x0 : q1 - q0) * .45) : 0 });
    const L = long ? x1 - x0 : q1 - q0, D = long ? q1 - q0 : x1 - x0, mid = long ? (q0 + q1) / 2 : (x0 + x1) / 2; for (let i = 0; i < dormers; i++) for (const s of [-1, 1]) { const a = (long ? x0 : q0) + 2.2 + (L - 4.4) * (i + .5) / dormers, b = mid + s * D * .30, y = h + rise * .22, w = .75, f = b + s * .9; const X = long ? [a - w, a + w] : [min(b, f), max(b, f)], Q = long ? [min(b, f), max(b, f)] : [a - w, a + w]; this.box(X[0], X[1], Q[0], Q[1], y - .6, y + 1.35, ID.lead, C.lead); long ? this.windows(X[0], f, X[1], f, [0, s], 1, y + .1, y + 1.2, 1.0, ID.sash, [2, 2], { trim: C.portland, sill: .1 }) : this.windows(f, Q[0], f, Q[1], [s, 0], 1, y + .1, y + 1.2, 1.0, ID.sash, [2, 2], { trim: C.portland, sill: .1 }); }
    const n = round(stacks * L / 13); for (let i = 0; i < n; i++) { const a = (long ? x0 : q0) + L * (i + .5) / n, b = mid + (i % 2 ? .9 : -.9); this.chimney(long ? a : b, long ? b : a, h + rise * .6, rise * .4 + 1.9, id === ID.brick ? col : C.gault); }
  }
  court(x0, x1, q0, q1, d, h, o = {}) { const { skip = '' } = o; if (!skip.includes('N')) this.range(x0, x1, q0, q0 + d, h, o); if (!skip.includes('S')) this.range(x0, x1, q1 - d, q1, h, o); if (!skip.includes('E')) this.range(x0, x0 + d, q0 + d, q1 - d, h, { ...o, ends: false }); if (!skip.includes('W')) this.range(x1 - d, x1, q0 + d, q1 - d, h, { ...o, ends: false }); }
  beam(a, b, t, id, col, w = t) { // squared timber from a to b, [x, y, q]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...d), e = d.map(v => v / L), flat = hypot(e[0], e[2]), s = flat > .02 ? [-e[2] / flat, 0, e[0] / flat] : [0, 0, 1], u = [e[1] * s[2] - e[2] * s[1], e[2] * s[0] - e[0] * s[2], e[0] * s[1] - e[1] * s[0]], P = (p, i, j) => p.map((v, k) => v + s[k] * i * w / 2 + u[k] * j * t / 2);
    for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const o = [0, 1, 2].map(m => s[m] * (i + k) + u[m] * (j + l)); this.face([P(a, i, j), P(a, k, l), P(b, k, l), P(b, i, j)], o, id, col, [[0, 0], [t, 0], [t, L], [0, L]]); }
    for (const [p, g] of [[a, -1], [b, 1]]) this.face([P(p, -1, -1), P(p, 1, -1), P(p, 1, 1), P(p, -1, 1)], e.map(v => v * g), id, col); }
  geometries() { return this.bins.map(b => this.geometry(b)); }
  geometry(b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Int8BufferAttribute(b.n.map(v => round(v * 127)), 3, true)); g.setAttribute('tint', new THREE.Uint8BufferAttribute(b.c.map(v => round(min(1, v) * 255)), 3, true)); g.setAttribute('uvm', new THREE.Float32BufferAttribute(b.u, 3)); g.setIndex(b.i); g.computeBoundingSphere(); return g; }
}
