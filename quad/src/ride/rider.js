// The cyclist. Trunk, head, hands and shoes are blended solids; arms and legs are cloth tubes drawn afresh each frame along solved joints,
// so hips, knees and ankles follow the pedals exactly. Bike space: metres, +x is forward, +z is the rider's right.
import * as THREE from '../../../vendor/three.module.min.js';
import { V, TAU, mix, ease, clamp, sweep, smoothPath, put, merge } from './geo.js';
import { material } from './shade.js';
const { hypot, sqrt, cos, sin, max, min, abs, PI } = Math;

// ---- blended solids: distance functions, meshed with surface nets
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = hypot(a, b, d), k1 = hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, a, b, ra, rb = ra) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(ra, rb, t); };
const sm = (k, ...d) => d.reduce((a, b) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; });
const cutBy = (a, b, k = .01) => { const h = max(k - abs(a + b), 0) / k; return max(a, -b) + h * h * k * .25; };
function generateSolid(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const id = new Int32Array(D.length).fill(-1), P = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const d = []; let s = 0; for (let c = 0; c < 8; c++) { d.push(D[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]); s += d[c] < 0; } if (!s || s === 8) continue; let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) if (d[a] < 0 !== d[b] < 0) { const t = d[a] / (d[a] - d[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); m++; } id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h); }
  const face = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = D[at(i, j, k)] < 0; if (o !== D[at(i + 1, j, k)] < 0) face(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o); if (o !== D[at(i, j + 1, k)] < 0) face(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o); if (o !== D[at(i, j, k + 1)] < 0) face(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o); }
  const N = [], e = h * .5; for (let i = 0; i < P.length; i += 3) { let [x, y, z] = [P[i], P[i + 1], P[i + 2]], gx, gy, gz; for (let q = 0; q < 2; q++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = clamp(f(x, y, z), -h, h); x -= gx * d; y -= gy * d; z -= gz * d; } P[i] = x; P[i + 1] = y; P[i + 2] = z; N.push(gx, gy, gz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(idx);
  { const a = P.slice(idx[0] * 3, idx[0] * 3 + 3), b = P.slice(idx[1] * 3, idx[1] * 3 + 3), c = P.slice(idx[2] * 3, idx[2] * 3 + 3), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), m = N.slice(idx[0] * 3, idx[0] * 3 + 3); if ((u[1] * w[2] - u[2] * w[1]) * m[0] + (u[2] * w[0] - u[0] * w[2]) * m[1] + (u[0] * w[1] - u[1] * w[0]) * m[2] < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); }
  return g;
}

// ---- a sleeve or trouser leg: rings along a bent line, re-laid every frame
class Limb {
  constructor(m, n = 44, k = 22) { this.n = n; this.k = k; const c = (n + 1) * (k + 1), g = this.g = new THREE.BufferGeometry(), idx = []; this.p = new Float32Array(c * 3); this.q = new Float32Array(c * 3); this.uv = new Float32Array(c * 2); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.q, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); const w = k + 1; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } g.setIndex(idx); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.C = Array.from({ length: n + 1 }, () => V(0, 0)); this.T = V(0, 0); this.A = V(0, 0); this.B = V(0, 0); }
  // joints a, b, c; round is how far from the joint the bend begins; front the direction the joint points; r(t, angle) the shape
  set(a, b, c, round, front, r, end = 1, dome = .1) {
    const { n, k, C, T, A, B, p, q } = this, l1 = a.distanceTo(b), l2 = b.distanceTo(c), L = (l1 + l2) * end, e0 = b.clone().lerp(a, round / l1), e1 = b.clone().lerp(c, round / l2); this.knee = l1 / (l1 + l2);
    for (let i = 0; i <= n; i++) { const s = i / n * L; if (s < l1 - round) C[i].lerpVectors(a, b, s / l1); else if (s > l1 + round) C[i].lerpVectors(b, c, (s - l1) / l2); else { const t = (s - l1 + round) / (2 * round), u = 1 - t; C[i].copy(e0).multiplyScalar(u * u).addScaledVector(b, 2 * u * t).addScaledVector(e1, t * t); } }
    for (let i = 0; i <= n; i++) { T.subVectors(C[min(n, i + 1)], C[max(0, i - 1)]).normalize(); A.copy(front).addScaledVector(T, -front.dot(T)).normalize(); B.crossVectors(T, A); for (let j = 0; j <= k; j++) { const th = j / k * TAU, R = r(i / n * end, th), cl = 1 - min(1, i / n / dome), D = sqrt(max(1e-4, 1 - cl * cl)), o = (i * (k + 1) + j) * 3, x = cos(th) * R[0] * D + R[2], y = sin(th) * R[1] * D; p[o] = C[i].x + A.x * x + B.x * y; p[o + 1] = C[i].y + A.y * x + B.y * y; p[o + 2] = C[i].z + A.z * x + B.z * y; this.uv[o / 3 * 2] = j / k * .42; this.uv[o / 3 * 2 + 1] = i / n * L; } }
    const w = k + 1; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const u = (max(0, i - 1) * w + j) * 3, v = (min(n, i + 1) * w + j) * 3, s = (i * w + (j ? j - 1 : k - 1)) * 3, t = (i * w + (j < k ? j + 1 : 1)) * 3, ax = p[v] - p[u], ay = p[v + 1] - p[u + 1], az = p[v + 2] - p[u + 2], bx = p[t] - p[s], by = p[t + 1] - p[s + 1], bz = p[t + 2] - p[s + 2]; let x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax; const l = hypot(x, y, z) || 1, o = (i * w + j) * 3; q[o] = x / l; q[o + 1] = y / l; q[o + 2] = z / l; }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = this.g.attributes.uv.needsUpdate = true;
  }
}
// middle joint of a two-bone chain that bends toward `to`
const joint = (a, c, l1, l2, to, out) => { const d = V(0, 0).subVectors(c, a), L = min(d.length(), l1 + l2 - .002); d.normalize(); const x = (L * L + l1 * l1 - l2 * l2) / (2 * L), y = sqrt(max(l1 * l1 - x * x, 0)), n = to.clone().addScaledVector(d, -to.dot(d)).normalize(); return out.copy(a).addScaledVector(d, x).addScaledVector(n, y); };

export const GRIP = V(.668, .979, .272); // middle of the leather grip
// Only constant geometry is baked. The limb meshes and joint solver remain live.
export async function loadSolids() {
  if (typeof DecompressionStream === 'undefined') return;
  try {
    const file = await fetch('assets/cyclist.bin');
    if (!file.ok) return;
    const raw = file.body.pipeThrough(new DecompressionStream('gzip'));
    return decodeSolids(await new Response(raw).arrayBuffer());
  } catch (e) {
    console.warn('Using procedural rider', e);
  }
}

export function decodeSolids(data) {
  const header = new DataView(data);
  let offset = 0;
  const count = () => { const v = header.getUint32(offset, true); offset += 4; return v; };
  const parts = count();
  if (parts !== 11) throw Error('Unexpected cyclist mesh count');
  const solids=[];
  for (let i=0;i<parts;i++) {
    const vertices=count(), indices=count();
    const g=new THREE.BufferGeometry();
    for (const name of ['position','normal']) {
      g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(data,offset,vertices*3),3));
      offset+=vertices*12;
    }
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(vertices*2),2));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data,offset,indices),1));
    offset+=indices*2;
    solids.push(g);
  }
  if (offset!==data.byteLength) throw Error('Malformed cyclist geometry');
  return solids;
}

export function buildRider(baked, capture) {
  let part=0;
  function solid(...args) {
    const mesh=baked?.[part++] ?? generateSolid(...args);
    capture?.push(mesh);
    return mesh;
  }
  const root = new THREE.Group(), id = 1, twill = (albedo, seed, o = {}) => material('CLOTH', { albedo, rough: .92, lines: [2600, seed, 1, 0], id, ...o });
  const COAT = [.044, .074, .104], NAVY = [.030, .031, .036], coat = twill(COAT, 1), coatL = twill(COAT, 2, { defines: { LIMB: 1 }, side: THREE.DoubleSide }), trous = twill(NAVY, 3), trousL = twill(NAVY, 5, { lines: [2600, 5, .55, 0], defines: { LIMB: 1 }, side: THREE.DoubleSide }), knit = twill([.40, .235, .070], 7, { lines: [900, 7, 1.3, 0] });
  const skin = material('SKIN', { albedo: [.36, .195, .115], rough: .52, coat: .18, id }), hair = material('CLOTH', { albedo: [.028, .017, .011], rough: .55, lines: [5200, 2, .5, 0], id }), shell = material('PHONE', { albedo: [.62, .58, .49], rough: .38, coat: .5, id }), shoe = material('LEATHER', { albedo: [.20, .085, .032], rough: .55, coat: .5, id }), sole = material('PHONE', { albedo: [.50, .44, .34], rough: .8, id }), dark = material('PHONE', { albedo: [.012, .010, .009], rough: .7, id }), sock = twill([.40, .37, .31], 4);
  const add = (g, m, p = root) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; p.add(o); return o; };

  // ---- trunk: y runs up the spine from the hips
  const trunk = new THREE.Group(); root.add(trunk);
  const jacket = (x, y, z) => { const bend = -.030 * sin(clamp(y / .5) * PI), X = x - bend, a = abs(z); let d = sm(.09, ell(X, y, z, [-.012, .02, 0], [.128, .12, .172]), ell(X, y, z, [.004, .17, 0], [.112, .19, .150]), ell(X, y, z, [.006, .335, 0], [.122, .175, .172]), cap(X, y, a, [-.004, .452, 0], [.002, .432, .150], .070, .064), cap(X, y, z, [-.012, .47, 0], [.012, .53, 0], .072, .058));
    d += .0035 * sin(y * 46 + 3 * sin(z * 17) + x * 12) * ease(.34, .08, y) + .0025 * sin((y * .8 + a * .9 + x * .5) * 70) * ease(.24, .40, y); d = sm(.05, d, cap(x, y, z, [-.022, -.05, -.07], [-.022, -.05, .07], .088)); return max(d, -(y + .118 + .16 * x)); };
  add(solid(jacket, [-.18, -.17, -.25], [.18, .60, .25], .0095), coat, trunk);
  add(solid((x, y, z) => (() => { const w = (cx, cy, R, rr, tilt) => hypot(hypot(x - cx, z) - R, (y - cy + tilt * (x - cx)) * .8) - rr; return sm(.012, w(.018, .508, .058, .036, .28), w(.030, .556, .054, .030, .12), cap(x, y, z, [.085, .50, .010], [.100, .43, .022], .030, .022)) + .0011 * sin(Math.atan2(z, x - .02) * 9 + y * 95) + .0006 * sin(Math.atan2(z, x - .02) * 23 - y * 60); })(), [-.13, .37, -.13], [.17, .64, .13], .0050), knit, trunk);
  const hips = add(solid((x, y, z) => { const a = abs(z); return sm(.06, ell(x, y, z, [-.012, .0, 0], [.108, .105, .155]), ell(x, y, a, [-.030, -.040, .072], [.080, .066, .074]), cap(x, y, a, [.005, -.01, .084], [.07, -.03, .088], .084, .082)); }, [-.18, -.15, -.2], [.18, .14, .2], .010), trous, trunk);
  // buttons and a collar line give the coat a front
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.0065, 10, 8), sole, trunk).position.set(.128 - .012 * abs(i - 2.6), .05 + i * .085, .004);

  // ---- head: x is the way the face looks, origin between the ears
  const head = new THREE.Group(); trunk.add(head);
  const face = (x, y, z) => { const a = abs(z); let d = sm(.035, ell(x, y, z, [-.012, .036, 0], [.096, .084, .075]), ell(x, y, z, [.034, -.028, 0], [.054, .084, .057]), cap(x, y, a, [-.008, -.052, .047], [.060, -.090, .010], .021, .018), ell(x, y, a, [.050, -.026, .036], [.030, .026, .024]));
    d = sm(.018, d, cap(x, y, a, [.081, .022, .010], [.062, .020, .046], .011, .009), cap(x, y, z, [.084, .010, 0], [.107, -.024, 0], .0075, .0105)); d = sm(.008, d, ell(x, y, a, [.098, -.028, .010], [.009, .007, .008]));
    d = cutBy(d, hypot(x - .096, y - .004, a - .031) - .0165, .014); d = sm(.004, d, hypot(x - .0715, y - .003, a - .030) - .0135); d = sm(.008, d, cap(x, y, a, [.0885, -.0535, 0], [.079, -.0555, .019], .0058, .003), cap(x, y, a, [.0855, -.0635, 0], [.077, -.0600, .017], .0068, .003), ell(x, y, z, [.071, -.092, 0], [.017, .015, .018]));
    d = sm(.008, d, cutBy(ell(x, y, a, [-.012, -.002, .078], [.019, .031, .009]), ell(x, y, a, [-.008, .0, .088], [.010, .018, .009]), .004)); return sm(.03, d, cap(x, y, z, [-.030, -.055, 0], [-.052, -.17, 0], .050, .054)); };
  add(solid(face, [-.125, -.20, -.1], [.13, .135, .1], .0046), skin, head);
  add(solid((x, y, z) => { const a = abs(z); let d = sm(.03, ell(x, y, z, [-.022, .034, 0], [.098, .094, .084]), ell(x, y, z, [-.052, -.03, 0], [.056, .074, .068])) + .0016 * sin(z * 260 + y * 60) ; d = cutBy(d, ell(x, y, z, [.088, -.03, 0], [.082, .098, .12]), .012); return sm(.02, d, ell(x, y, z, [-.122, -.052, 0], [.034, .036, .036]) + .002 * sin(y * 300 + z * 160)); }, [-.17, -.13, -.1], [.09, .14, .1], .0058), hair, head);
  const lid = (x, y, z) => { const rim = y - .036 - .10 * x - .03 * ease(.02, .12, -x) * -1; let d = ell(x, y, z, [-.016, .038, 0], [.121, .112, .097]); d = max(d, -(rim)); const v = abs(z) - .024; const groove = max(abs(v) - .0055, -(x + .085)); return cutBy(d, max(max(groove, x - .055), -(d + .009)), .004); };
  add(solid(lid, [-.15, -.02, -.12], [.13, .16, .12], .0050), shell, head); add(solid((x, y, z) => max(ell(x, y, z, [-.016, .036, 0], [.118, .10, .094]), abs(y - .036 - .10 * x) - .006), [-.15, -.01, -.11], [.12, .07, .11], .005), dark, head);
  for (const s of [1, -1]) { const p = [[.0835, .0065, .021], [.0862, .0075, .030], [.0790, .0055, .040]].map(([x, y, z]) => V(x, y - .003, s * z)); add(sweep(smoothPath(p, 12), .0017, 6), dark, head); add(new THREE.SphereGeometry(.0052, 12, 10), dark, head).position.set(.0815, .0020, s * .0300); add(sweep(smoothPath([V(.0945, .0245, s * .014), V(.0900, .0290, s * .030), V(.074, .0260, s * .047)], 12), (t) => mix(.0030, .0014, t), 6), hair, head); add(sweep(smoothPath([V(.012, .046, s * .088), V(.012, -.03, s * .072), V(.022, -.098, s * .030), V(.026, -.104, 0)], 20), .0026, 6), dark, head); }

  // ---- hands closed round grips that run fore and aft; fingers come over the outside and under
  const fist = (s) => (x, y, z0) => { const z = z0 * s; let d = sm(.022, ell(x, y, z, [-.006, .021, .004], [.044, .0135, .027]), cap(x, y, z, [-.040, .024, .002], [-.078, .042, 0], .021, .024)); for (let i = 0; i < 4; i++) { const X = .030 - i * .0195, r = .0092 - (i === 3) * .0012, R = .0225, P = (t) => [X - .002 * i, sin(t) * R, cos(t) * R]; d = sm(.005, d, cap(x, y, z, P(1.25), P(.35), r), cap(x, y, z, P(.35), P(-.65), r), cap(x, y, z, P(-.65), P(-1.6), r * .95, r * .85)); } return sm(.012, d, cap(x, y, z, [-.026, .014, -.022], [.006, -.002, -.026], .0115, .010), cap(x, y, z, [.006, -.002, -.026], [.030, -.010, -.018], .010, .0085)); };
  const hands = [1, -1].map((s) => { const g = new THREE.Group(); g.position.copy(GRIP); g.position.z *= s; g.rotation.set(0, s * .20, .10); add(solid(fist(s), [-.115, -.05, -.05], [.06, .075, .05], .0042), skin, g); root.add(g); return g; });

  // ---- shoes: origin at the ankle, x toward the toe
  const last = (x, y, z) => sm(.03, ell(x, y, z, [.015, -.042, 0], [.052, .044, .034]), ell(x, y, z, [.090, -.060, .002], [.088, .030, .041]), cap(x, y, z, [-.008, -.03, 0], [-.012, .02, 0], .036, .040));
  const shoeG = solid((x, y, z) => max(last(x, y, z), -(y + .076)), [-.07, -.09, -.06], [.20, .05, .06], .0055), soleG = solid((x, y, z) => max(last(x, -.066, z) - .003, abs(y + .080) - .0085), [-.07, -.10, -.06], [.20, -.06, .06], .0055), sockG = sweep([V(-.012, .09), V(-.013, .02), V(-.01, -.01)], .034, 16);
  const laces = merge([0, 1, 2, 3].map((i) => sweep(smoothPath([V(.034 + i * .018, -.012 - i * .0095, -.020), V(.040 + i * .018, -.006 - i * .0095, 0), V(.034 + i * .018, -.012 - i * .0095, .020)], 8), .0020, 6)));
  const feet = [1, -1].map(() => { const g = new THREE.Group(); add(shoeG, shoe, g); add(soleG, sole, g); add(sockG, sock, g); add(laces, sole, g); root.add(g); return g; });
  const arms = [new Limb(coatL, 40, 20), new Limb(coatL, 40, 20)], legs = [new Limb(trousL, 52, 24), new Limb(trousL, 52, 24)]; for (const l of [...arms, ...legs]) root.add(l.mesh);
  root.traverse((o) => { if (o.isMesh) { o.layers.enable(2); o.layers.enable(3); } });

  const H = V(0, 0), K = V(0, 0), A = V(0, 0), S = V(0, 0), E = V(0, 0), W = V(0, 0), FWD = V(0, 0), J = V(0, 0), THIGH = .447, SHIN = .432, UP = .318, FORE = .262, m = new THREE.Matrix4();
  // crank: pedal angle. off: 0 in the saddle, 1 standing over the frame. t: time, for breath. look: head turn
  function pose({ crank, off = 0, t = 0, look = 0, lean = 0, effort = 1, BB }) {
    const up = ease(.35, .95, off), rock = sin(crank) * .010 * effort * (1 - up), dip = cos(crank * 2) * .0022 * effort * (1 - up);
    trunk.position.set(mix(.166, .515, up) , mix(1.032, .938, up) + dip + .035 * sin(up * PI), rock * .5 + .02 * up); trunk.rotation.set(rock * .9 - lean * .55, sin(crank) * .018 * effort * (1 - up), -mix(.415, .13, up) - .004 * sin(t * 1.5), 'ZYX'); trunk.updateMatrix(); hips.scale.set(mix(1, .80, up), 1, 1);
    head.position.set(.055, .640, 0); head.rotation.set(-rock * .7 + lean * .4, look, mix(.335, .10, up) + .012 * sin(t * .7), 'YZX');
    for (const [i, s] of [1, -1].entries()) {
      // foot: ball over the pedal axle, heel rising as it comes up and over; then down to the ground, left first
      const c = crank + (s > 0 ? 0 : PI), px = BB.x + cos(c) * .17, py = BB.y + sin(c) * .17, pitch = -.17 - .13 * cos(c + .6) * effort, d = ease(s > 0 ? .50 : .30, s > 0 ? .92 : .72, off), g = d;
      A.set(px - .098 * cos(pitch) - .100 * sin(pitch), py + .100 * cos(pitch) - .098 * sin(pitch) + .012, s * .143); const lift = .05 * sin(g * PI); A.lerp(J.set(.50 + s * .045, .0885, s * .185), g); A.y += lift; const ph = mix(pitch, 0, g);
      feet[i].position.copy(A); feet[i].rotation.set(0, -s * mix(.05, .16, g), ph, 'YZX');
      H.set(-.004, -.004, s * .088).applyMatrix4(trunk.matrix); FWD.set(1, .35, s * mix(.10, .22, up)); joint(H, A, THIGH, SHIN, FWD, K); const flex = 1 - clamp((H.distanceTo(A) - .5) / .38);
      legs[i].set(H, K, A, .075, FWD, (u, th) => { const k = u - legs[i].knee, f = cos(th), kn = Math.exp(-(k * k) / .0035), calf = Math.exp(-((u - .68) ** 2) / .010), hang = ease(.02, .3, u) * ease(.62, .35, u); const r = mix(mix(.092, .073, ease(0, .42, u)), .056, ease(.42, .95, u)) - .003 * kn, fold = .0032 * sin(u * 92 + 2.2 * sin(th + i)) * Math.exp(-(k * k) / .02) * (.35 + flex) + .0022 * sin(u * 61 + th * 2) * ease(.72, .98, u); return [r + fold + .010 * kn * max(f, 0) + .004 * calf, (r + fold) * .94, -.010 * calf - .006 * hang + .004 * kn]; }, .945, .07);
      S.set(-.002, .462, s * .146).applyMatrix4(trunk.matrix); m.copy(hands[i].matrix); hands[i].updateMatrix(); W.set(-.082, .044, 0).applyMatrix4(hands[i].matrix); FWD.set(mix(-.35, -.08, up), -.75, s * mix(.55, 1.15, up)); joint(S, W, UP, FORE, FWD, E);
      arms[i].set(S, E, W, .055, FWD, (u, th) => { const k = u - arms[i].knee, el = Math.exp(-(k * k) / .006), r = mix(mix(.066, .052, ease(0, .4, u)), .038, ease(.4, 1, u)), fold = .0030 * sin(u * 78 + 2 * sin(th)) * Math.exp(-(k * k) / .03) + .0018 * sin(u * 120 + th) * ease(.7, 1, u); return [r + fold + .004 * el, r + fold, 0]; }, .965, .11); }
  }
  return { root, pose, trunk, head };
}
