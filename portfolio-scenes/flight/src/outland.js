// Everything round the detailed centre, out to 9.6 km across: the same survey and the same walls and roofs, but plainer,
// and only built within sight of the aircraft. It arrives after the flight has begun (assets/outer.dat, tools/outer.py).
import * as THREE from 'three';
import { C } from './kit.js';
import { Bag, raise, inside, box, STYLES, M } from './town.js';
const { min, max, abs, floor, round, hypot, ceil, cos, sin } = Math;

export function createOutland(D, pause) {
  const H = D.head, { X0, Z0, SIZE, BLOCK, NB, P } = H, CX = X0 + SIZE / 2, CZ = Z0 + SIZE / 2;
  // where each square's share of the streams begins
  const from = new Int32Array(NB * NB * 9), trees = new Int32Array(NB * NB + 1); { const c = [0, 0, 0, 0, 0, 0, 0, 0]; let [b, rl, rv, vn, vv, fn, ff, fi] = c, t = 0;
    for (let k = 0; k < NB * NB; k++) { from.set([b, rl, rv, vn, vv, fn, ff, fi], k * 9); trees[k] = t; t += D.nT[k]; for (let n = D.nB[k]; n > 0; n--, b++) { let c = 0; for (let r = D.bN[b]; r > 0; r--) c += D.rL[rl++]; rv += c - 1; if (D.bF[b] & 1) { vv += D.vN[vn++]; for (let f = D.fN[fn++]; f > 0; f--) fi += D.fL[ff++]; } } } trees[NB * NB] = t; }
  const N = ceil(BLOCK / 2), tall = new Map(), live = new Map(), key = (x, z) => { const i = floor((x - X0) / BLOCK), j = floor((z - Z0) / BLOCK); return i < 0 || j < 0 || i >= NB || j >= NB ? -1 : i + NB * j; };
  const boxOf = k => new THREE.Box3(new THREE.Vector3(X0 + k % NB * BLOCK - 40, -4, Z0 + floor(k / NB) * BLOCK - 40), new THREE.Vector3(X0 + (k % NB + 1) * BLOCK + 40, 110, Z0 + (floor(k / NB) + 1) * BLOCK + 40)), boxes = Array.from({ length: NB * NB }, (_, k) => boxOf(k));
  /** one square, a few buildings at a time: call next() until done */
  function* construct(k) {
    const ox = X0 + k % NB * BLOCK, oz = Z0 + floor(k / NB) * BLOCK, B = new Bag(4096), top = new Int16Array(N * N).fill(-9999); let [b, rl, rv, vn, vv, fn, ff, fi] = from.subarray(k * 9, k * 9 + 8), yTop = 0;
    for (let n = D.nB[k]; n > 0; n--, b++) {
      const pitched = D.bF[b] & 1, base = D.bB[b] / 16, y0 = D.bY[b] / 16, h = D.bH[b] / 16, S = STYLES[D.bS[b]], rings = [], V = [], faces = [], x0 = D.bP[b * 2], z0 = D.bP[b * 2 + 1]; let x = x0, z = z0, first = true;
      for (let r = D.bN[b]; r > 0; r--) { const p = []; for (let i = D.rL[rl++]; i > 0; i--) { if (!first) { x += D.rV[rv * 2]; z += D.rV[rv * 2 + 1]; rv++; } first = false; p.push([ox + x / P, oz + z / P]); } rings.push(p); }
      if (pitched) { x = x0; z = z0; for (const p of rings) for (const q of p) V.push([q[0], base + h, q[1]]); for (let i = D.vN[vn++]; i > 0; i--, vv++) { x += D.vX[vv * 2]; z += D.vX[vv * 2 + 1]; V.push([ox + x / P, base + h + D.vT[vv] / 16, oz + z / P]); } for (let f = D.fN[fn++]; f > 0; f--) { const p = []; for (let m = D.fL[ff++]; m > 0; m--) p.push(D.fI[fi++]); faces.push(p); } }
      const q = raise({ S, pitched, upper: D.bF[b] & 2, base, y0, h, rings, V, faces }, B, null), t = round((base + h + q.peak * .7) * 16); yTop = max(yTop, base + h + q.peak);
      if (pitched && S.s) stacks(B, S, V, faces, base + h, q.peak);
      for (let j = max(0, floor((q.z0 - .6 - oz) / 2)); j <= min(N - 1, floor((q.z1 + .6 - oz) / 2)); j++) for (let i = max(0, floor((q.x0 - .6 - ox) / 2)); i <= min(N - 1, floor((q.x1 + .6 - ox) / 2)); i++) if (t > top[j * N + i] && inside(rings, ox + i * 2 + 1, oz + j * 2 + 1)) top[j * N + i] = t;
      yield;
    }
    for (const [x, z, r, y] of tall.get(k) || []) for (let j = max(0, floor((z - r - oz) / 2)); j <= min(N - 1, floor((z + r - oz) / 2)); j++) for (let i = max(0, floor((x - r - ox) / 2)); i <= min(N - 1, floor((x + r - ox) / 2)); i++) top[j * N + i] = max(top[j * N + i], y * 16);
    return { g: B.geometry(), top };
  }
  const o = {
    head: H, live, boxes, count: NB * NB, tall(x, z, r, y) { for (const k of new Set([key(x - r, z - r), key(x + r, z - r), key(x - r, z + r), key(x + r, z + r)])) if (k >= 0) (tall.get(k) || tall.set(k, []).get(k)).push([x, z, r, y]); },
    bounds: { x0: X0, x1: X0 + SIZE, z0: Z0, z1: Z0 + SIZE },
    top(x, z) { const b = live.get(key(x, z)); if (!b?.top) return -999; const i = floor((x - X0) % BLOCK / 2), j = floor((z - Z0) % BLOCK / 2); return b.top[j * N + i] / 16; },
    ready(r) { for (let j = max(0, floor((r.z0 - 130 - Z0) / BLOCK)); j <= min(NB - 1, floor((r.z1 + 40 - Z0) / BLOCK)); j++) for (let i = max(0, floor((r.x0 - 40 - X0) / BLOCK)); i <= min(NB - 1, floor((r.x1 + 240 - X0) / BLOCK)); i++) if (!live.has(i + NB * j)) return false; return true; },
    trees() { const n = trees[NB * NB], X = new Float32Array(n), Z = new Float32Array(n), H = new Float32Array(n); let i = 0; for (let k = 0; k < NB * NB; k++) for (; i < trees[k + 1]; i++) { const r = sin(i * 78.233) * 43758.5453, q = sin(i * 39.425) * 24634.6345; X[i] = X0 + (k % NB + (D.tX[i] + r - floor(r)) / 256) * BLOCK; Z[i] = Z0 + (floor(k / NB) + (D.tZ[i] + q - floor(q)) / 256) * BLOCK; H[i] = D.tH[i] / 6; } return { X, Z, H, K: D.tK }; },
    land() { const n = 801, h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0, a = 0; i < n; i++) h[j * n + i] = (a += D.ter[j * n + i]) / 8; return { h, N: n, S: 12, X: X0, Z: Z0 }; },
    lines: [],
  };
  { let v = 0; for (let l = 0; l < D.lK.length; l++) { const p = []; let x = 0, z = 0; for (let i = D.lL[l]; i > 0; i--, v++) { x += D.lV[v * 2]; z += D.lV[v * 2 + 1]; p.push([CX + x / 4, CZ + z / 4]); } o.lines.push({ p, k: D.lK[l] & 3, one: !!(D.lK[l] & 4), park: !!(D.lK[l] & 8), open: !!(D.lK[l] & 16), w: D.lW[l] / 10 }); } }

  /** Builds what the aircraft is coming to and lets go of what it has left, a little in every frame. */
  let work = null, look = 0;
  o.stream = (p, reach, ms, made, gone) => {
    const until = performance.now() + ms; do {
      if (!work) { if (look-- > 0) return; let best = -1, bd = reach; for (let k = 0; k < NB * NB; k++) { const d = boxes[k].distanceToPoint(p), b = live.get(k); if (b) { if (d > reach + 500) { live.delete(k); gone(b); } } else if (d < bd) { bd = d; best = k; } } if (best < 0) { look = 20; return; } if (!D.nB[best] && !tall.has(best)) { live.set(best, {}); continue; } work = { k: best, it: construct(best) }; }
      const r = work.it.next(); if (r.done) { const b = r.value; live.set(work.k, b); if (b.g) made(b); work = null; }
    } while (performance.now() < until);
  };
  return o;
}
function stacks(B, S, V, faces, eave, peak) { // chimneys along the ridge
  if (peak < 1.4) return; for (const f of faces) for (let i = 0; i < f.length; i++) { const p = f[i], q = f[(i + 1) % f.length]; if (p >= q) continue; const a = V[p], c = V[q], l = hypot(c[0] - a[0], c[2] - a[2]); if (l < 2.2 || min(a[1], c[1]) - eave < peak * .5 || abs(a[1] - c[1]) > l * .2) continue;
    const n = max(1, round(l / 7)); for (let j = 0; j < n; j++) { const s = sin(a[0] * 12.9 + j * 7.7 + a[2] * 4.1) * 4375.5, r = s - floor(s); if (r < .3) continue; const t = n === 1 ? (r < .65 ? .1 : .9) : (j + .5) / n, x = a[0] + (c[0] - a[0]) * t, z = a[2] + (c[2] - a[2]) * t, y = a[1] + (c[1] - a[1]) * t; box(B, x, z, .34, .58, y - .7, y + 1.1 + r * .6, Math.atan2(c[2] - a[2], c[0] - a[0]), M.brick, S.m === M.brick ? S.c[0].map(v => v * (.8 + .3 * r)) : C.gault, floor(r * 255)); } }
}

/** The ground from the map's own outlines, as flat colours that GROUND in shade.js reads: grass, path, meadow, road, field, paving, rail, garden */
export async function createPainter(D, lines, U, pause) {
  const CLASS = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 0, 255], [0, 255, 255], [255, 255, 255], [0, 0, 0]], TILE = 900, cap = { n: 0, p: new Float32Array(1 << 17), c: new Uint8Array(1 << 18) }, tiles = new Map(), { X0, Z0, SIZE } = D.head, CX = X0 + SIZE / 2, CZ = Z0 + SIZE / 2;
  const v = (x, z, c) => { if (cap.n * 2 >= cap.p.length) { const p = new Float32Array(cap.p.length * 2), q = new Uint8Array(cap.c.length * 2); p.set(cap.p); q.set(cap.c); cap.p = p; cap.c = q; } cap.p[cap.n * 2] = x; cap.p[cap.n * 2 + 1] = z; const o = cap.n * 4, k = CLASS[c]; cap.c[o] = k[0]; cap.c[o + 1] = k[1]; cap.c[o + 2] = k[2]; cap.c[o + 3] = 255; return cap.n++; };
  const tri = (a, b, c) => { const p = cap.p, x0 = min(p[a * 2], p[b * 2], p[c * 2]), x1 = max(p[a * 2], p[b * 2], p[c * 2]), z0 = min(p[a * 2 + 1], p[b * 2 + 1], p[c * 2 + 1]), z1 = max(p[a * 2 + 1], p[b * 2 + 1], p[c * 2 + 1]); for (let j = floor(z0 / TILE); j <= floor(z1 / TILE); j++) for (let i = floor(x0 / TILE); i <= floor(x1 / TILE); i++) { const k = i + ',' + j; (tiles.get(k) || tiles.set(k, []).get(k)).push(a, b, c); } };
  { let l = 0, i = 0; for (let a = 0; a < D.aC.length; a++) { const rings = [], all = []; for (let r = D.aN[a]; r > 0; r--) { const p = []; let x = 0, z = 0; for (let n = D.aL[l++]; n > 0; n--, i++) { x += D.aV[i * 2]; z += D.aV[i * 2 + 1]; const q = new THREE.Vector2(CX + x / 4, CZ + z / 4); p.push(q); all.push(q); } rings.push(p); } const at = cap.n; for (const q of all) v(q.x, q.y, D.aC[a]); for (const [x, y, z] of THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1))) tri(at + x, at + y, at + z); if (a % 60 === 0) await pause(); } }
  const stroke = (p, w, c) => { const r = w / 2; for (let i = 0; i < p.length - 1; i++) { const [x0, z0] = p[i], [x1, z1] = p[i + 1], l = hypot(x1 - x0, z1 - z0); if (l < .01) continue; const nx = -(z1 - z0) / l * r, nz = (x1 - x0) / l * r, a = v(x0 + nx, z0 + nz, c), b = v(x0 - nx, z0 - nz, c), d = v(x1 + nx, z1 + nz, c), e = v(x1 - nx, z1 - nz, c); tri(a, b, d); tri(d, b, e); }
    if (w > 3.5) for (const [x, z] of p) { const at = v(x, z, c); for (let k = 0; k < 8; k++) v(x + cos(k * .7854) * r, z + sin(k * .7854) * r, c); for (let k = 0; k < 8; k++) tri(at, at + 1 + k, at + 1 + (k + 1) % 8); } };
  let n = 0; for (const [want, extra, c] of [[2, 3.6, 5], [0, 0, 1], [1, 0, 3], [2, 0, 3], [3, 0, 6]]) for (const l of lines) if (l.k === want && !(extra && l.open)) { // no pavement beside a trunk road
      stroke(l.p, l.w + extra, c); if (++n % 200 === 0) await pause(); }
  const pos = new THREE.BufferAttribute(cap.p.slice(0, cap.n * 2), 2), col = new THREE.BufferAttribute(cap.c.slice(0, cap.n * 4), 4, true), mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uWin: U.uWin }, vertexShader: 'attribute vec4 tone; uniform vec3 uWin; varying vec3 vC; void main(){ vC=tone.rgb; gl_Position=vec4((position.xy-uWin.xy)*uWin.z,0.,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' });
  const sheets = new Map(); for (const [k, ix] of tiles) { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('tone', col); g.setIndex(new THREE.Uint32BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; sheets.set(k, [m]); }
  return r => sheets.get(floor((r.x0 + 1) / TILE) + ',' + floor((r.z0 + 1) / TILE)) || [];
}
