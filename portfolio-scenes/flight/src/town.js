// The measured town. Outlines come from OpenStreetMap, heights, roofs, ground and trees from the Environment Agency's
// lidar, packed by tools/ into assets/town.dat. Here they become walls, roofs, parapets, stacks and dormers, in square
// blocks that can be skipped when out of sight. Each block has a plain layer and a fine one for close to.
import * as THREE from 'three';
import { C } from './kit.js';
const { min, max, abs, round, hypot, floor, ceil, sin, cos, PI } = Math;
export const HALF = 1800, BLOCK = 225, GRID = 16;
const TY = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array };
export async function loadTown(url) {
  let b = await (await fetch(url)).arrayBuffer(); const m = new Uint8Array(b, 0, 2);
  if (m[0] === 0x1f && m[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); // some servers have already unpacked it
  const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), D = { head };
  for (const [k, [t, at, len]] of Object.entries(head.s)) D[k] = new TY[t](b, 4 + n + at, len); return D;
}
export function terrain(D) { // metres above the river, on a square grid that is swapped for a wider one when the outskirts arrive
  const land = { h: Float32Array.from(D.ter, v => v / 100), N: 301, S: 12, X: -HALF, Z: -HALF,
    at(x, z) { const { h, N, S } = land, e = N - 1.001, u = min(e, max(0, (x - land.X) / S)), v = min(e, max(0, (z - land.Z) / S)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b; } };
  return land;
}
// materials, read by TOWN in shade.js
export const M = { stone: 0, brick: 1, tile: 2, slate: 3, plaster: 4, concrete: 5, metal: 6, lead: 9 };
// windows: 0 none, 1 sash, 2 pointed, 3 wide modern, 4 mullioned, 5 shopfront below and sash above, 6 curtain wall, 7 slot
const k = (c, f) => c.map(v => v * f), GAULT = [.50, .425, .295], STYLE = {
  gault: { m: M.brick, c: [GAULT, [.55, .47, .33], [.44, .37, .27]], w: 1, bay: 2.7, sh: 2.95, r: [[M.slate, C.slate, 3], [M.tile, k(C.tile, .9), 1]], s: 1 }, redbrick: { m: M.brick, c: [C.brick, C.brick2, [.36, .20, .15]], w: 1, bay: 3, sh: 2.8, r: [[M.tile, C.tile, 3], [M.slate, C.slate, 1]], s: 1 }, render: { m: M.plaster, c: [C.render, [.72, .69, .60], [.66, .56, .46], [.60, .63, .60]], w: 1, bay: 3.1, sh: 2.8, r: [[M.tile, C.tile, 2], [M.slate, C.slate, 1]], s: 1 },
  stone: { m: M.stone, c: [C.clunch, C.pale, C.kings], w: 4, bay: 3.2, sh: 3.5, r: [[M.slate, C.stoneSlate, 2], [M.slate, C.slate, 2]], p: 'battle', s: 1 }, ketton: { m: M.stone, c: [C.ketton, C.portland], w: 1, bay: 3.4, sh: 3.7, r: [[M.slate, C.slate, 1], [M.slate, C.stoneSlate, 1]], p: 'plain', s: 1 }, tudor: { m: M.brick, c: [C.brick, k(C.brick, 1.12), C.brick2], w: 4, bay: 3.1, sh: 3.2, r: [[M.tile, C.tile, 3], [M.slate, C.stoneSlate, 1]], p: 'battle', s: 1 }, queenanne: { m: M.brick, c: [[.45, .22, .14], C.brick], w: 1, bay: 2.8, sh: 3.3, r: [[M.tile, C.tile, 1]], s: 1, eave: 1 },
  redstone: { m: M.brick, c: [C.brick2, C.pale, [.46, .30, .21]], w: 4, bay: 3.3, sh: 3.7, r: [[M.slate, C.slate, 1], [M.tile, C.tile, 1]], p: 'plain', s: 1 }, brownmodern: { m: M.brick, c: [[.27, .185, .135], [.32, .22, .16], [.25, .17, .13]], w: 3, bay: 3.6, sh: 3, r: [[M.lead, C.lead, 1]], band: [.56, .54, .49] }, redmodern: { m: M.brick, c: [[.43, .22, .15], [.40, .24, .17]], w: 3, bay: 3.2, sh: 3, r: [[M.lead, C.lead, 1], [M.tile, C.tile, 1]], band: [.55, .42, .33] },
  white: { m: M.stone, c: [[.74, .73, .69], [.70, .69, .64]], w: 3, bay: 2.9, sh: 3.2, r: [[M.lead, [.44, .45, .45], 1]], band: [.70, .69, .65] }, concrete: { m: M.concrete, c: [[.56, .54, .49], [.50, .47, .42], [.47, .36, .27], [.60, .58, .54]], w: 3, bay: 3.4, sh: 3.7, r: [[M.lead, [.40, .40, .39], 2], [M.lead, [.48, .47, .44], 1]], band: [.62, .60, .55] }, glassy: { m: M.metal, c: [[.52, .54, .54], [.62, .62, .59], [.46, .33, .24]], w: 6, bay: 3.2, sh: 3.9, r: [[M.metal, [.52, .53, .53], 1], [M.lead, [.42, .43, .43], 1]] },
  ulbrick: { m: M.brick, c: [[.42, .27, .185]], w: 7, bay: 3.1, sh: 13, r: [[M.tile, C.tile, 1]], band: C.pale }, church: { m: M.stone, c: [C.pale, C.grey, C.clunch], w: 2, bay: 5, sh: 40, r: [[M.lead, C.lead, 1], [M.slate, C.slate, 1], [M.tile, C.tile, 1]], p: 'plain', s: 1 }, shop: { m: M.brick, c: [GAULT, C.brick2, C.render, C.brick, C.clunch], w: 5, bay: 3, sh: 3.4, r: [[M.slate, C.slate, 2], [M.tile, C.tile, 1], [M.lead, C.lead, 1]], s: 1 },
  flats: { m: M.brick, c: [[.52, .44, .32], [.45, .26, .18], [.36, .33, .30]], w: 3, bay: 3.1, sh: 2.95, r: [[M.lead, [.42, .42, .41], 1], [M.slate, C.slate, 1]], band: [.60, .58, .54] }, shed: { m: M.brick, c: [GAULT, k(C.oak, 1.3), [.42, .40, .36]], w: 0, bay: 3, sh: 3, r: [[M.lead, [.33, .33, .33], 2], [M.tile, C.tile, 1]] }, glasshouse: { m: M.metal, c: [[.72, .74, .72]], w: 6, bay: 1.6, sh: 1.6, r: [[M.metal, [.62, .66, .66], 1]] },
  works: { m: M.metal, c: [[.56, .58, .58], [.68, .68, .65], [.40, .44, .48], [.52, .50, .44]], w: 0, bay: 6, sh: 6, r: [[M.metal, [.50, .52, .53], 2], [M.metal, [.62, .62, .60], 1]] } };
export const NAMES = ['gault', 'redbrick', 'render', 'stone', 'tudor', 'queenanne', 'brownmodern', 'redmodern', 'white', 'concrete', 'glassy', 'ulbrick', 'church', 'shop', 'flats', 'shed', 'redstone', 'ketton', 'glasshouse', 'works'], STYLES = NAMES.map(n => STYLE[n]);

export class Bag { // grows as needed; 32 bytes a corner
  constructor(n = 1024) { this.n = 0; this.cap = n; this.f = new Float32Array(n * 5); this.b = new Uint8Array(n * 12); this.i = []; }
  v(x, y, z, u, w, nx, ny, nz, m, c, seed, win) { if (this.n === this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 5), b = new Uint8Array(this.cap * 12); f.set(this.f); b.set(this.b); this.f = f; this.b = b; } let o = this.n * 5; const f = this.f, b = this.b; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = u; f[o + 4] = w; o = this.n * 12; b[o] = nx * 127 + 128; b[o + 1] = ny * 127 + 128; b[o + 2] = nz * 127 + 128; b[o + 3] = m; b[o + 4] = min(255, c[0] * 255); b[o + 5] = min(255, c[1] * 255); b[o + 6] = min(255, c[2] * 255); b[o + 7] = seed; b[o + 8] = win[0]; b[o + 9] = win[1]; b[o + 10] = win[2]; b[o + 11] = win[3]; return this.n++; }
  quad(P, U, n, m, c, s, w) { const a = this.v(...P[0], ...U[0], ...n, m, c, s, w); for (let i = 1; i < 4; i++) this.v(...P[i], ...U[i], ...n, m, c, s, w); this.i.push(a, a + 1, a + 2, a, a + 2, a + 3); }
  geometry() { if (!this.n) return null; const g = new THREE.BufferGeometry(), f = new THREE.InterleavedBuffer(this.f.slice(0, this.n * 5), 5), b = new THREE.InterleavedBuffer(this.b.slice(0, this.n * 12), 12); g.setAttribute('position', new THREE.InterleavedBufferAttribute(f, 3, 0)); g.setAttribute('uv', new THREE.InterleavedBufferAttribute(f, 2, 3)); g.setAttribute('face', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('tint', new THREE.InterleavedBufferAttribute(b, 4, 4, true)); g.setAttribute('win', new THREE.InterleavedBufferAttribute(b, 4, 8)); g.setIndex(this.n < 65536 ? new THREE.Uint16BufferAttribute(this.i, 1) : new THREE.Uint32BufferAttribute(this.i, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); this.f = this.b = this.i = null; return g; }
}
export const PLAIN = [0, 20, 20, 0], hash = (a, b = 0) => { const s = sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - floor(s); };
const pick = (list, t) => { let s = 0; for (const r of list) s += r[2]; t *= s; for (const r of list) { t -= r[2]; if (t <= 0) return r; } return list[0]; };

/** One building: walls and roof into bag B, its trim into F. Without F it is the plainer sort that stands outside the centre.
 *  rings: outlines, first the outer one; V, faces: the roof, if it is pitched. -> how far the roof rises above the walls */
export function raise({ S, pitched, upper, base, y0, h, rings, V, faces }, B, F) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, area = 0; for (const [x, z] of rings[0]) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); } for (const p of rings) for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; area += (a[0] * c[1] - c[0] * a[1]) / 2; }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h0 = hash(cx, cz), seed = floor(h0 * 255), col0 = S.c[floor(hash(cz, cx) * S.c.length)], lum = .9 + .2 * hash(cx + 3, cz), low = S.w === 0 || h < 2.9, church = S === STYLE.church, houses = S === STYLE.gault || S === STYLE.redbrick || S === STYLE.render || S === STYLE.shop;
  const rim = pitched ? 0 : h > 3.4 && !low ? .55 : .12, yb = base + y0 - (y0 ? 0 : 1.2), storeys = church ? 1 : max(1, round((h - y0 - .3) / S.sh)), sh = (h - y0) / storeys;
  // walls
  for (const p of rings) for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], L = hypot(dx, dz); if (L < .05) continue; const nx = dz / L, nz = -dx / L, n = [nx, 0, nz], hv = houses ? hash(round(a[0]), round(a[1])) : 0, cc = k(houses && hv > .72 ? S.c[floor(hv * 97) % S.c.length] : col0, lum * (1 + (houses ? (hv - .5) * .22 : 0))), bays = max(1, round((L - .3) / S.bay)), bw = L / bays, on = !low && L > 1.9 && bw < 12.7, W = on ? [S.w, round(bw * 20), min(255, round(sh * 20)), storeys] : PLAIN, U = on ? bays : L, k0 = on ? 1 / sh : 1, y1 = base + h + rim;
    B.quad([[a[0], yb, a[1]], [c[0], yb, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]]], [[0, (yb - base - y0) * k0], [U, (yb - base - y0) * k0], [U, (h + rim - y0) * k0], [0, (h + rim - y0) * k0]], n, S.m, cc, seed, W);
    if (L < 1.2 || low || !F) continue; const strip = (y, t, o, m, col) => { const P = (q, e, y) => [q[0] + nx * e, y, q[1] + nz * e]; F.quad([P(a, o, y), P(c, o, y), P(c, o, y + t), P(a, o, y + t)], [[0, 0], [L, 0], [L, t], [0, t]], n, m, col, seed, PLAIN); F.quad([P(a, 0, y + t), P(a, o, y + t), P(c, o, y + t), P(c, 0, y + t)], [[0, 0], [0, o], [L, o], [L, 0]], [0, 1, 0], m, col, seed, PLAIN); };
    const pale = k(C.pale, .95 + .1 * h0);
    if (pitched) {
      if (S.p) { strip(base + h - .42, .34, .2, M.stone, pale); const ph = .62; F.quad([[a[0], base + h - .1, a[1]], [c[0], base + h - .1, c[1]], [c[0], base + h + ph, c[1]], [a[0], base + h + ph, a[1]]], [[0, 0], [L, 0], [L, ph], [0, ph]], n, S.m, cc, seed, PLAIN);
        if (S.p === 'battle' && h0 < .75) { const q = max(1, round(L / 1.9)), T = .34; for (let j = 0; j < q; j++) { const s = (j + .24) / q, e = (j + .76) / q, A = [a[0] + dx * s, a[1] + dz * s], E = [a[0] + dx * e, a[1] + dz * e], y = base + h + ph, l = L * (e - s); F.quad([[A[0], y, A[1]], [E[0], y, E[1]], [E[0], y + .66, E[1]], [A[0], y + .66, A[1]]], [[0, 0], [l, 0], [l, .66], [0, .66]], n, S.m, cc, seed, PLAIN); F.quad([[A[0], y + .66, A[1]], [E[0], y + .66, E[1]], [E[0] - nx * T, y + .66, E[1] - nz * T], [A[0] - nx * T, y + .66, A[1] - nz * T]], [[0, 0], [l, 0], [l, T], [0, T]], [0, 1, 0], M.stone, pale, seed, PLAIN); } }
        else strip(base + h + ph - .16, .18, .1, M.stone, pale);
      } else strip(base + h - .16, .16, .24, M.plaster, S.eave ? [.72, .70, .64] : [.42, .39, .34]); // gutter board
      if (S.w === 4 || S === STYLE.ketton) { strip(base + sh - .12, .2, .09, M.stone, pale); strip(base - .5, 1.05, .12, M.stone, pale); }
    } else { strip(base + h + rim - .2, .22, .08, M.stone, S.band || [.50, .49, .46]); if (S.band && !upper) for (let s = 1; s < storeys && s < 7; s++) strip(base + y0 + s * sh - .18, .34, .1, M.concrete, S.band); }
    if (church && L > 9) for (let j = 0; j <= bays; j++) { const t = min(.985, max(.015, j / bays)), X = a[0] + dx * t, Z = a[1] + dz * t, e = .95, w = .38, tx = dx / L * w, tz = dz / L * w, y1 = base + h * .8; F.quad([[X - tx + nx * e, yb, Z - tz + nz * e], [X + tx + nx * e, yb, Z + tz + nz * e], [X + tx + nx * e, y1, Z + tz + nz * e], [X - tx + nx * e, y1, Z - tz + nz * e]], [[0, 0], [.8, 0], [.8, 9], [0, 9]], n, M.stone, cc, seed, PLAIN); F.quad([[X - tx + nx * e, y1, Z - tz + nz * e], [X + tx + nx * e, y1, Z + tz + nz * e], [X + tx, y1 + 1.3, Z + tz], [X - tx, y1 + 1.3, Z - tz]], [[0, 0], [.8, 0], [.8, 1.6], [0, 1.6]], [nx * .7, .7, nz * .7], M.stone, pale, seed, PLAIN); for (const s of [-1, 1]) F.quad([[X + s * tx, yb, Z + s * tz], [X + s * tx + nx * e, yb, Z + s * tz + nz * e], [X + s * tx + nx * e, y1, Z + s * tz + nz * e], [X + s * tx, y1 + 1.3, Z + s * tz]], [[0, 0], [1, 0], [1, 9], [0, 10]], [s * dx / L, 0, s * dz / L], M.stone, cc, seed, PLAIN); }
  }
  // roof
  const R = pick(S.r, hash(cx * .7, cz * .9)), rc = k(R[1], .82 + .36 * hash(cz, cx + 9)); let peak = 0;
  if (pitched) {
    for (const v of V) peak = max(peak, v[1] - base - h);
    for (const f of faces) { const m = f.length, P = f.map(i => V[i]); if (m < 3) continue; let nx = 0, ny = 0, nz = 0; for (let i = 0; i < m; i++) { const a = P[i], c = P[(i + 1) % m]; nx += (a[1] - c[1]) * (a[2] + c[2]); ny += (a[2] - c[2]) * (a[0] + c[0]); nz += (a[0] - c[0]) * (a[1] + c[1]); } let l = hypot(nx, ny, nz); if (l < 1e-6) continue; if (ny < 0) l = -l; nx /= l; ny /= l; nz /= l;
      const a = P[0], c = P[1], L = hypot(c[0] - a[0], c[2] - a[2]) || 1, ux = (c[0] - a[0]) / L, uz = (c[2] - a[2]) / L, gable = abs(ny) < .12; if (gable) { const s = nx * uz - nz * ux < 0 ? -1 : 1; nx *= s; nz *= s; } const mt = gable ? S.m : R[0], col = gable ? k(col0, lum) : rc, at = B.n, sl = gable ? 1 : 1 / max(.2, hypot(nx, nz)); // eaves come first in every face, so u runs along them and v up the slope
      for (const p of P) B.v(p[0], p[1], p[2], (p[0] - a[0]) * ux + (p[2] - a[2]) * uz + seed, (p[1] - base - h) * sl + (gable ? h : 0), nx, ny, nz, mt, col, seed, PLAIN);
      if (m < 5) for (let i = 1; i < m - 1; i++) B.i.push(at, at + i, at + i + 1); else { const T = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2((p[0] - a[0]) * ux + (p[2] - a[2]) * uz, (p[1] - a[1]) * 1 + ((p[0] - a[0]) * -uz + (p[2] - a[2]) * ux) * .001)), []); for (const t of T) B.i.push(at + t[0], at + t[1], at + t[2]); } }
  } else { // flat, with a rim and whatever stands on it
    const y = base + h, at = B.n; for (const p of rings) for (const q of p) B.v(q[0], y, q[1], q[0], q[1], 0, 1, 0, R[0] === M.tile || R[0] === M.slate ? M.lead : R[0], R[0] === M.tile || R[0] === M.slate ? C.lead : rc, seed, PLAIN);
    const T = THREE.ShapeUtils.triangulateShape(rings[0].map(p => new THREE.Vector2(...p)), rings.slice(1).map(r => r.map(p => new THREE.Vector2(...p)))); for (const t of T) B.i.push(at + t[0], at + t[1], at + t[2]);
    if (area > 180 && h > 5 && S !== STYLE.glasshouse) for (let i = 0, n = min(F ? 9 : 4, floor(area / 160)); i < n; i++) { const x = x0 + (x1 - x0) * hash(cx + i, cz), z = z0 + (z1 - z0) * hash(cz + i, cx), w = .7 + 1.6 * hash(i, cx), d = .6 + 1.2 * hash(i, cz), t = .7 + 1.1 * hash(cx, i); if (![[-w, -d], [w, -d], [w, d], [-w, d]].every(([a, b]) => inside(rings, x + a * 1.4, z + b * 1.4))) continue; box(F || B, x, z, w, d, y, y + t, 0, M.metal, k([.55, .56, .55], .7 + .5 * hash(x)), seed); }
  }
  return { peak, x0, x1, z0, z1 };
}

/** -> blocks of { base, fine } geometry, and a coarse map of how high everything is, for not flying into it */
export async function buildTown(D, pause) {
  const { XY, H } = D.head, near = Array.from({ length: GRID * GRID }, () => new Bag(4096)), fine = Array.from({ length: GRID * GRID }, () => new Bag(2048)), G = 1800, top = new Int16Array(G * G).fill(-9999), block = (x, z) => min(GRID - 1, max(0, floor((x + HALF) / BLOCK))) + GRID * min(GRID - 1, max(0, floor((z + HALF) / BLOCK)));
  let rl = 0, rv = 0, vn = 0, vv = 0, fn = 0, ff = 0, fi = 0;
  for (let b = 0; b < D.bS.length; b++) {
    if (b % 300 === 0) await pause();
    const S = STYLES[D.bS[b]], pitched = D.bF[b] & 1, upper = D.bF[b] & 2, base = D.bB[b] / 32, y0 = D.bY[b] / 32, h = D.bH[b] / 32, rings = [], V = [], faces = [];
    for (let r = 0; r < D.bN[b]; r++) { const p = []; for (let i = 0; i < D.rL[rl]; i++, rv += 2) p.push([D.rV[rv] / XY, D.rV[rv + 1] / XY]); rl++; rings.push(p); }
    if (pitched) { for (let n = D.vN[vn++]; n > 0; n--, vv++) V.push([D.vX[vv * 2] / XY, base + h + D.vT[vv] / H, D.vX[vv * 2 + 1] / XY]); for (let f = D.fN[fn++]; f > 0; f--) { const p = []; for (let m = D.fL[ff++]; m > 0; m--) p.push(D.fI[fi++]); faces.push(p); } }
    let mx = 1e9, Mx = -1e9, mz = 1e9, Mz = -1e9; for (const [x, z] of rings[0]) { mx = min(mx, x); Mx = max(Mx, x); mz = min(mz, z); Mz = max(Mz, z); } const id = block((mx + Mx) / 2, (mz + Mz) / 2), { peak, x0, x1, z0, z1 } = raise({ S, pitched, upper, base, y0, h, rings, V, faces }, near[id], fine[id]);
    // how high: two-metre squares
    { const t = round((base + h + peak * .7) * 16), pad = .6; for (let j = max(0, floor((z0 - pad + HALF) / 2)); j <= min(G - 1, floor((z1 + pad + HALF) / 2)); j++) for (let i = max(0, floor((x0 - pad + HALF) / 2)); i <= min(G - 1, floor((x1 + pad + HALF) / 2)); i++) if (t > top[j * G + i] && inside(rings, i * 2 + 1 - HALF, j * 2 + 1 - HALF)) top[j * G + i] = t; }
  }
  await pause();
  for (let i = 0; i < D.ch.length; i += 5) { const x = D.ch[i] / XY, z = D.ch[i + 1] / XY, y = D.ch[i + 2] / 32, a = D.ch[i + 3] / 1000, S = STYLES[D.ch[i + 4]], F = fine[block(x, z)], old = !!S.p, h = (old ? 1.9 : 1.15) + .7 * hash(x, z), c = k(S.m === M.brick ? S.c[0] : C.gault, .85 + .25 * hash(z, x)), s = floor(hash(x) * 255), l = old ? 1 : .62, w = .36; // stacks and pots
    box(F, x, z, w, l, y - .7, y + h, a, M.brick, c, s); box(F, x, z, w + .09, l + .09, y + h - .34, y + h - .12, a, M.brick, k(c, 1.1), s); for (const o of old ? [-.62, 0, .62] : [-.28, .28]) box(F, x - sin(a) * o, z + cos(a) * o, .13, .13, y + h, y + h + .5, a, M.brick, [.46, .27, .18], s, false); }
  await pause();
  for (let i = 0; i < D.dm.length; i += 5) { const x = D.dm[i] / XY, z = D.dm[i + 1] / XY, y = D.dm[i + 2] / 32, a = D.dm[i + 3] / 1000, sl = D.dm[i + 4] / 100, F = fine[block(x, z)], cx = cos(a), cz = sin(a), w = .68, t = 1.45, d = min(3, t / max(.4, sl)), L = (u, v, yy) => [x + cx * u - cz * v, y + yy, z + cz * u + cx * v], s = 40, lead = C.lead; // (cx, cz) points up the slope
    F.quad([L(0, w, -.1), L(0, -w, -.1), L(0, -w, t), L(0, w, t)], [[0, 0], [1, 0], [1, 1], [0, 1]], [-cx, 0, -cz], M.plaster, [.70, .67, .60], s, [1, 27, 31, 1]); F.quad([L(-.12, w + .1, t), L(-.12, -w - .1, t), L(d, -w - .1, t + .12), L(d, w + .1, t + .12)], [[0, 0], [1.4, 0], [1.4, d], [0, d]], [0, 1, 0], M.lead, lead, s, PLAIN); for (const e of [-1, 1]) F.quad([L(0, e * w, -.1), L(0, e * w, t), L(d, e * w, t), L(d, e * w, t)], [[0, 0], [0, 1], [1, 1], [1, 1]], [-cz * e, 0, cx * e], M.lead, lead, s, PLAIN); }
  await pause(); const blocks = []; for (let i = 0; i < near.length; i++) { const g = near[i].geometry(), f = fine[i].geometry(); if (g) blocks.push({ g, f }); if (i % 24 === 0) await pause(); }
  return { blocks, top: { G, h: top, raise(x0, x1, z0, z1, y) { for (let j = max(0, floor((z0 + HALF) / 2)); j <= min(G - 1, floor((z1 + HALF) / 2)); j++) for (let i = max(0, floor((x0 + HALF) / 2)); i <= min(G - 1, floor((x1 + HALF) / 2)); i++) top[j * G + i] = max(top[j * G + i], y * 16); }, at(x, z) { const i = floor((x + HALF) / 2), j = floor((z + HALF) / 2); return i < 0 || j < 0 || i >= G || j >= G ? -999 : top[j * G + i] / 16; } } };
}
export function inside(rings, x, z) { let c = false; for (const p of rings) for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
export function box(F, x, z, w, l, y0, y1, a, m, c, s, lid = true) { const X = cos(a), Z = sin(a), P = (u, v, y) => [x + X * u - Z * v, y, z + Z * u + X * v]; for (const [u0, v0, u1, v1, n] of [[-w, -l, w, -l, [Z, 0, -X]], [w, -l, w, l, [X, 0, Z]], [w, l, -w, l, [-Z, 0, X]], [-w, l, -w, -l, [-X, 0, -Z]]]) { const L = hypot(u1 - u0, v1 - v0); F.quad([P(u0, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v0, y1)], [[0, 0], [L, 0], [L, y1 - y0], [0, y1 - y0]], n, m, c, s, PLAIN); } if (lid) F.quad([P(-w, -l, y1), P(w, -l, y1), P(w, l, y1), P(-w, l, y1)], [[0, 0], [w, 0], [w, l], [0, l]], [0, 1, 0], m, c, s, PLAIN); }
