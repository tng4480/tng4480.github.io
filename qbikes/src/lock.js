// The QBikes lock, modelled from the prototype: a tall printed box, a square-section metal loop standing out of its lid, a green button, a USB-C port.
// A loose braided cable goes through the back wheel and both its eyes sit around one leg of the loop. Unlocked, the loop rises, that leg clears the lid, and both eyes slip off.
// How the loop is held inside the box is not shown: the rise is our illustration of the release.
// Local axes, in metres: x across the lid, y along the loop, z up out of the lid.
import * as THREE from '../../vendor/three.module.min.js';
import { V, TAU, mix, ease, clamp, sweep, smoothPath, turn, cut, merge, put, poly, roundRect } from './geo.js';
import { material } from './shade.js';
import { R, AXLE, STAY } from './bike.js';

const W = .072, HT = .170, LIFT = .0175, mm = (x, y, z = 0) => V(x / 1000, y / 1000, z / 1000);
const LOOP = { x: -.010, y0: -.0248, y1: .0232, h: .036, s: .0100 }, LEG = V(LOOP.x, LOOP.y1 - LOOP.s / 2, 0);
export const BOX = V(.045, .536, -.107);
export function frame() { const yaw = .16, m = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)); return new THREE.Matrix4().makeTranslation(BOX.x, BOX.y, BOX.z).multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(m); }
export const hangPoint = () => V(LOOP.x, (LOOP.y0 + LOOP.y1) / 2 + .001, LOOP.h - LOOP.s).applyMatrix4(frame());

// Walls that follow a rounded square, with uvs that run around it
function walls(rings, w = W, r = .0132) {
  const o = roundRect(w, w, r, 12), n = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= 12; i++) { const a = (q + i / 12) * Math.PI / 2; n.push([Math.cos(a), Math.sin(a)]); } o.push(o[0]); n.push(n[0]);
  const s = [0]; for (let i = 1; i < o.length; i++) s.push(s[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const p = [], N = [], uv = [], idx = [], K = o.length;
  for (let k = 0; k < rings.length - 1; k++) { const [i0, z0] = rings[k], [i1, z1] = rings[k + 1], l = Math.hypot(i1 - i0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (i1 - i0) / l, c = p.length / 3; for (const [i, z] of [[i0, z0], [i1, z1]]) for (let j = 0; j < K; j++) { p.push(o[j][0] - n[j][0] * i, o[j][1] - n[j][1] * i, z); N.push(n[j][0] * nr, n[j][1] * nr, nz); uv.push(s[j], z - i); } for (let j = 0; j < K - 1; j++) idx.push(c + j, c + j + 1, c + K + j, c + j + 1, c + K + j + 1, c + K + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export function buildLock(M) {
  const g = new THREE.Group(), add = (geo, m, p = g) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; p.add(o); return o; };
  const print = material('PAINT', { albedo: [.016, .0165, .0175], rough: .40, coat: .42, dew: 1, defines: { PRINT: 1 }, side: THREE.DoubleSide }), hollow = material('PHONE', { albedo: [.004, .004, .004], rough: .8, ao: .25, side: THREE.DoubleSide });
  const metal = material('BRUSH', { albedo: [.56, .60, .655], metal: 1, rough: .40, dew: 0, defines: { BAR: 1 } }), steel = material('BRUSH', { albedo: [.66, .65, .63], metal: 1, rough: .24, grain: .5 }), green = material('PHONE', { albedo: [.012, .27, .085], rough: .34, coat: .8 }), bezel = material('PHONE', { albedo: [.013, .013, .014], rough: .32, coat: .5 });
  // case: base, two printed halves, lid
  const e = .0007; add(walls([[.003, -HT], [e, -HT + .0008], [0, -HT + .002], [0, -HT + .010 - .0003], [.0005, -HT + .010], [0, -HT + .010 + .0003], [0, -.1035], [.0004, -.1030], [.0010, -.1026], [.0010, -.1020], [.0004, -.1016], [0, -.1011], [0, -.0092], [.0005, -.0087], [.0011, -.0084], [.0011, -.0078], [.0001, -.0073], [-.0002, -.0068], [-.0002, -.0011], [.0001, -.0004], [.0009, 0]]), print);
  const holes = [[-31, 26], [-10, 29.5], [8.6, 29.5], [30, 28], [-31, 6], [32, 7.6], [-30, -12], [32, -11], [-21.5, -8.6], [3.5, -8], [11, -30.8], [-6, -31]].map(([x, y]) => [x / 1000, y / 1000]), ring = (x, y, r, n = 24) => Array.from({ length: n }, (_, i) => [x + Math.cos(-i / n * TAU) * r, y + Math.sin(-i / n * TAU) * r]);
  const screws = [[-22, 17.5], [1.5, 18], [-25, -29], [30, -28]].map(([x, y]) => [x / 1000, y / 1000]), usb = [.0177, -.0240], slot = [[LOOP.x - .0056, LOOP.y0 - .0008], [LOOP.x - .0056, LOOP.y1 + .0008], [LOOP.x + .0085, LOOP.y1 + .0008], [LOOP.x + .0085, LOOP.y0 - .0008]];
  const shift = (pts, x, y) => pts.map(([a, b]) => [a + x, b + y]), lid = new THREE.ShapeGeometry(poly(roundRect(W - .0018, W - .0018, .0123, 14), [slot, ...holes.map(([x, y]) => ring(x, y, .0027)), ...screws.map(([x, y]) => ring(x, y, .0031)), shift(roundRect(.0098, .0040, .00198, 8), ...usb).reverse()])); add(lid, print);
  const pit = (pts, d, m = hollow) => { const p = [], n = [], uv = [], idx = [], K = pts.length; pts.forEach(([x, y]) => { for (const z of [0, -d]) { p.push(x, y, z); n.push(0, 0, 1); uv.push(0, 0); } }); for (let i = 0; i < K; i++) { const a = i * 2, b = (i + 1) % K * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); add(q, m); const c = new THREE.ShapeGeometry(poly(pts)); c.translate(0, 0, -d); add(c, m); };
  pit(slot, .012); holes.forEach(([x, y]) => pit(ring(x, y, .0027), .0065)); screws.forEach(([x, y]) => { pit(ring(x, y, .0031), .0022); add(put(turn([[.0001, -.0019], [.00125, -.0019], [.00130, -.0004], [.0014, -.0002], [.0024, -.0002], [.0027, -.0006], [.0027, -.0022]].reverse().map((q) => q), 6 * 6), x, y), steel); add(put(cut(poly(ring(0, 0, .00135, 6)), .0002, 0), x, y, -.0009), hollow); });
  pit(shift(roundRect(.0098, .0040, .00198, 8), ...usb), .004); add(put(cut(poly(roundRect(.0092, .0034, .0017, 8), [roundRect(.0083, .0025, .00124, 8).reverse()]), .0036, .0001), usb[0], usb[1], -.0040), steel); add(put(cut(poly(roundRect(.0066, .0008, .0002, 3)), .0030, .0001), usb[0], usb[1], -.0040), bezel);
  // button
  const B = [.0175, -.0085]; add(put(turn([[.0089, 0], [.0090, .0022], [.0088, .0046], [.0082, .0062], [.0074, .0071], [.0068, .0072], [.0066, .0068], [.0065, .0050]], 72), ...B), bezel); add(put(turn([[.0065, .0055], [.0064, .0078], [.0058, .0089], [.0044, .0096], [.0022, .0099], [.0001, .0100]], 72), ...B), green);
  // loop: bar stock, cut and faced. The far leg stays captive, the near one is short
  const loop = new THREE.Group(); g.add(loop); const { y0, y1, h, s } = LOOP, bar = cut(poly([[y0, -.040], [y0 + s, -.040], [y0 + s, h - s], [y1 - s, h - s], [y1 - s, -.0062], [y1, -.0062], [y1, h], [y0, h]].map(([a, b]) => [a, b])), s, .0005, { seg: 2 });
  bar.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0))); bar.translate(LOOP.x - s / 2, 0, 0); { const A = bar.attributes, p = A.position, n = A.normal; for (let i = 0; i < p.count; i++) { const nx = Math.abs(n.getX(i)); if (nx > .7) A.uv.setXY(i, p.getY(i), p.getZ(i)); else A.uv.setXY(i, p.getX(i), Math.abs(n.getZ(i)) > .7 ? p.getY(i) : p.getZ(i)); } } add(bar, metal, loop);
  const lock = { root: g, loop, set(u) { const t = clamp(u / .46), k = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * 5.2) : 1; loop.position.z = u <= 0 ? 0 : LIFT * k; } };

  // clamp to the left stay
  g.applyMatrix4(frame()); return lock;
}

// One loose braided cable with an eye at each end. Neither end belongs to the bike: both eyes sit on the same leg of the loop, one on the other.
// Between them the cable goes out through the wheel, round the right seat stay, and back through the wheel.
// u opens it: the lower eye slides off, the upper one drops and follows. w draws the whole cable back along its own path and away.
export function buildCable() {
  const root = new THREE.Group(), wire = material('BRAID', { albedo: [.62, .60, .57], metal: 1, rough: .27, coat: .9, defines: { BRUSHLESS: 1 } }), sleeve = material('BRUSH', { albedo: [.70, .69, .67], metal: 1, rough: .24, grain: .6 }), CR = .0033, TAIL = .0425;
  const eyeGeo = () => { const P = [], n = 40; P.push(V(.0295, .0019), V(.0235, .0030)); for (let i = 0; i <= n; i++) { const a = mix(.62, TAU - .62, i / n); P.push(V(Math.cos(a) * .0128, Math.sin(a) * .0118)); } P.push(V(.0235, -.0030), V(.0295, -.0019)); return P; };
  const eye = () => { const g = new THREE.Group(), m = (geo, mt) => { const o = new THREE.Mesh(geo, mt); o.frustumCulled = false; g.add(o); return o; }; m(sweep(smoothPath(eyeGeo(), 120), CR, 16, { up: V(0, 0, 1) }), wire); m(sweep([.0245, .0250, .0262, .0320, .0330, .0360, .0366, .0425, .0438, .0443].map((x) => V(x, 0)), (t, a, s) => { const i = s; const r = i < .0006 ? .0046 : i < .0085 && i > .0070 ? .0052 : i < .0120 && i > .0085 ? .0052 : i > .0190 ? .0046 : .0058; return r * mix(1, .80, Math.abs(Math.cos(a)) ** 2); }, 28, { up: V(0, 0, 1) }), sleeve); root.add(g); return g; };
  const eyes = [eye(), eye()], body = new THREE.Mesh(new THREE.BufferGeometry(), wire); body.frustumCulled = false; root.add(body);
  const turnTo = (e, n) => { e = e.clone().normalize(); n = n.clone().addScaledVector(e, -n.dot(e)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, V(0, 0, 0).crossVectors(n, e), n)); };
  const leg = LEG.clone().applyMatrix4(frame()), at = (x, y, z) => leg.clone().add(V(x, y, z)), pose = (c, e, n) => ({ c, q: turnTo(e, n) });
  // Each eye in turn: around the leg, clear of it on the lid. The upper eye drops to the lid before it can go.
  const A = [pose(at(-.0005, .0044, .0030), V(-.10, -.10, 1), V(.03, 1, .10)), pose(at(-.0190, .0070, .0200), V(.12, -.14, 1), V(-.10, 1, .10))];
  const eb = V(.62, -.13, .78), B = [pose(at(.0010, .0117, .0025), eb, V(0, -1, 0)), pose(at(.0010, .0052, .0025), eb, V(0, -1, 0)), pose(at(.0170, .0075, .0290), V(.70, -.30, .72), V(0, -1, 0))];
  // Out through one gap, round the stay, back through another
  const S = STAY, P = V(S.y, -S.x), hug = AXLE.clone().addScaledVector(S, .160), IN = V(.036, .512, 0), OUT = V(.116, .466, 0);
  const ROUTE = [IN.clone().add(V(-.004, .004, -.016)), IN.clone().add(V(.006, -.002, .018)), hug.clone().addScaledVector(P, -.0225).setZ(.048), hug.clone().addScaledVector(P, -.0150).setZ(.0665), hug.clone().addScaledVector(P, .0010).setZ(.0725), hug.clone().addScaledVector(P, .0170).setZ(.0655), hug.clone().addScaledVector(P, .0235).setZ(.047), OUT.clone().add(V(.004, -.003, .018)), OUT.clone().add(V(-.004, .003, -.016))];
  const tailOf = (c, q, d) => { d.set(1, 0, 0).applyQuaternion(q); return c.clone().addScaledVector(d, TAIL); }, da = V(0, 0), db = V(0, 0);
  const strand = (a, qa, b, qb, n) => { const ta = tailOf(a, qa, da), tb = tailOf(b, qb, db), c = new THREE.CatmullRomCurve3([ta, ta.clone().addScaledVector(da, .010), ...ROUTE.map((v) => v.clone()), tb.clone().addScaledVector(db, .010), tb], false, 'centripetal'); c.arcLengthDivisions = 600; const p = c.getSpacedPoints(n);
    for (let j = 0; j < 5; j++) for (let i = 3; i < n - 2; i++) { const m = p[i], l = p[i - 1], r = p[i + 1]; m.x += (l.x + r.x - 2 * m.x) * .5; m.y += (l.y + r.y - 2 * m.y) * .5; m.z += (l.z + r.z - 2 * m.z) * .5; } return p; };
  // The path the freed cable is drawn along: itself, then up between the lock and the wheel, past the top of the frame
  const N = 110, a1 = A[1], b1 = B[2], rest = strand(a1.c, a1.q, b1.c, b1.q, N), rise = new THREE.CatmullRomCurve3([b1.c.clone(), b1.c.clone().addScaledVector(db, -.006), V(.030, .575, -.071), V(.020, .640, -.070), V(-.02, .80, -.085), V(-.09, 1.02, -.12), V(-.17, 1.28, -.16)], false, 'centripetal').getSpacedPoints(120), path = [a1.c.clone(), ...rest, ...rise], sAt = [0];
  for (let i = 1; i < path.length; i++) sAt.push(sAt[i - 1] + path[i].distanceTo(path[i - 1]));
  const LEN = sAt[N + 2], RUN = sAt.at(-1) - LEN, on = (s, o = V(0, 0)) => { let a = 0, b = path.length - 1; while (b - a > 1) { const m = a + b >> 1; sAt[m] > s ? b = m : a = m; } return o.lerpVectors(path[a], path[b], clamp((s - sAt[a]) / (sAt[b] - sAt[a]))); };
  const near = (v) => { let k = 0, m = 9; path.forEach((q, i) => { const d = q.distanceTo(v); if (d < m) { m = d; k = i; } }); return sAt[k]; };
  // An eye goes through the spokes edge on and lies flat against the stay
  const UPA = V(0, 0, 1).applyQuaternion(a1.q), LIE = [[0, UPA], [near(ROUTE[0]) - .03, UPA], [near(ROUTE[0]), P.clone().negate()], [near(ROUTE[2]), P.clone().negate()], [near(ROUTE[4]), V(0, 0, 1)], [near(ROUTE[6]), P], [near(ROUTE[8]), P], [LEN - .02, V(0, -1, 0)], [LEN + .010, V(0, -1, 0)], [LEN + .06, V(0, 0, -1)], [99, V(0, 0, -1)]];
  const lie = (s) => { let i = 0; while (i < LIE.length - 2 && s > LIE[i + 1][0]) i++; const [a, n] = LIE[i], [b, m] = LIE[i + 1]; return n.clone().lerp(m, ease(a, b, s)); };
  const ride = (o, s, back) => { o.position.copy(on(s)); o.quaternion.copy(turnTo(on(s + (back ? -TAIL : TAIL)).sub(o.position), lie(s))); };
  const go = (o, a, b, t) => { o.position.lerpVectors(a.c, b.c, t); o.quaternion.slerpQuaternions(a.q, b.q, t); };
  for (const l of [A, B]) for (let i = 1; i < l.length; i++) if (l[i].q.dot(l[i - 1].q) < 0) l[i].q.set(-l[i].q.x, -l[i].q.y, -l[i].q.z, -l[i].q.w);
  let last = ''; const [ea, eb_] = eyes;
  return { root, eyes, path, LEN, crossing: rest.filter((v) => Math.abs(v.z) < .026).map((v) => v.clone().sub(V(0, R))), set(u, w) {
    root.visible = w < 1; const key = `${u}|${w}`; if (key === last || w >= 1) return; last = key; let c;
    if (w <= 0) { go(ea, A[0], A[1], ease(.42, .70, u)); if (u < .80) go(eb_, B[0], B[1], ease(.62, .78, u)); else go(eb_, B[1], B[2], ease(.80, 1, u)); c = strand(ea.position, ea.quaternion, eb_.position, eb_.quaternion, N); }
    else { const d = w * RUN; ride(ea, d, false); ride(eb_, LEN + d, true); c = Array.from({ length: N + 1 }, (_, i) => on(d + mix(TAIL, LEN - TAIL, i / N))); }
    const s = sweep(c, CR, 16), G = body.geometry.attributes; if (!G.position) body.geometry = s; else for (const n of ['position', 'normal', 'uv']) { G[n].array.set(s.attributes[n].array); G[n].needsUpdate = true; } } };
}
export function clampGeo() { return merge([put(cut(poly(roundRect(.046, .070, .006)), .005, .0008), .050, .440, -.0705), put(cut(poly(roundRect(.022, .020, .004)), .022, .0015), .040, .420, -.0675), put(cut(poly(roundRect(.022, .020, .004)), .022, .0015), .0665, .466, -.0675)]); }
