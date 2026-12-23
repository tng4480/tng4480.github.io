// The riverside: QBikes' limestone arcade carried on up and along, a stone bank, the river, punts, trees and a bridge.
// The arcade is fixed to the paving. Everything that does not repeat with it is placed by how far has been ridden (odo).
import * as THREE from '../../../vendor/three.module.min.js';
import { V, TAU, mix, ease, clamp, turn, cut, merge, put, poly, sweep, smoothPath, rng } from './geo.js';
import { material, BAY, ARC, PH } from './shade.js';
export const EDGE = 1.95, WATER = -.46, FARBANK = 19;

const opening = (g, y0 = -.05) => { const w = ARC.w + g, r = w + ARC.c, o = [[w, y0]], ap = Math.acos(ARC.c / r); for (let i = 0; i <= 26; i++) { const a = ap * i / 26; o.push([-ARC.c + Math.cos(a) * r, ARC.spring + Math.sin(a) * r]); } for (let i = 26; i >= 0; i--) { const a = ap * i / 26; o.push([ARC.c - Math.cos(a) * r, ARC.spring + Math.sin(a) * r]); } o.push([-w, y0]); return o; };

export function* townSteps(touch) { // yields between parts
  const root = new THREE.Group(), zf = ARC.z, rand = rng(12);
  const stone = material('STONE', { albedo: [.54, .455, .335], rough: .8 }), trim = material('STONE', { albedo: [.58, .49, .365], rough: .75, on: 0 }), edge = material('STONE', { albedo: [.40, .35, .27], rough: .8, on: 1 });
  // ---- the arcade, as QBikes builds it
  const slab = (g, z0, z1) => { const o = opening(g), H = 5.6, s = poly([[-BAY / 2, -.05], [-ARC.w - g, -.05], ...o.slice().reverse().slice(1, -1), [ARC.w + g, -.05], [BAY / 2, -.05], [BAY / 2, H], [-BAY / 2, H]]); return put(cut(s, z1 - z0, .012, { seg: 2, crease: 30 }), 0, 0, z0); };
  const roll = (g, z, r) => sweep(opening(g).map(([x, y]) => V(x, y, z)), r, 12, { up: V(0, 0, 1) });
  const shaft = put(turn([[.0001, -1.72], [.120, -1.72], [.120, -1.62], [.098, -1.58], [.104, -1.55], [.088, -1.52], [.070, -1.50], [.070, -.09], [.082, -.07], [.074, -.05], [.090, .02], [.118, .07], [.118, .11], [.0001, .11]], 40), BAY / 2, 1.72, zf + .03, -Math.PI / 2);
  const N = 34, FIRST = -22, inst = (g, m, order = 1) => { const o = new THREE.InstancedMesh(g, m, N), q = new THREE.Matrix4(); for (let i = 0; i < N; i++) o.setMatrixAt(i, q.makeTranslation(PH + BAY / 2 + (i + FIRST) * BAY, 0, 0)); o.frustumCulled = false; o.renderOrder = order; root.add(o); return o; };
  inst(merge([slab(.19, zf - .13, zf), slab(.095, zf - .27, zf - .12), slab(0, zf - ARC.thick, zf - .26)]), stone);
  inst(merge([roll(.150, zf - .115, .036), roll(.055, zf - .255, .036), roll(.255, zf + .012, .034)]), trim); inst(shaft, trim);
  yield;
  // ---- the library above it: string course, tall round-headed windows between pilasters, cornice, balustrade
  { const w = .46, y0 = 4.75, y1 = 7.05, top = 9.35, B = BAY / 2, arc = (g) => { const o = [[-w - g, y0 - g * .4], [w + g, y0 - g * .4]]; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; o.push([Math.cos(a) * (w + g), y1 + Math.sin(a) * (w + g)]); } return o; };
    // the arcade's own wall stops at 5.6: the storey stands just proud of it and starts lower, so the joint is hidden by the string course
    const wall = put(cut(poly([[-B, 3.62], [B, 3.62], [B, top], [-B, top]], [arc(0).reverse()]), .16, .004, { crease: 30 }), 0, 0, zf + .0), front = [];
    const bar = (h, d, y, k = .004) => put(cut(poly([[0, 0], [d * .55, 0], [d, h * .45], [d, h * .8], [d * .8, h], [0, h]]), BAY, k), -B, y, zf + .15, 0, Math.PI / 2, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(0));
    const course = (h, d, y) => { const g = new THREE.BoxGeometry(BAY, h, d); return put(g, 0, y + h / 2, zf + .15 + d / 2); };
    front.push(course(.10, .10, 3.56), course(.07, .16, 3.66), course(.12, .05, 4.50), course(.16, .12, 8.72), course(.09, .22, 8.88), course(.07, .30, 8.97), course(.10, .16, 9.92));
    for (const s of [-1]) { front.push(put(new THREE.BoxGeometry(.30, 4.1, .10), s * B, 6.65, zf + .19), put(new THREE.BoxGeometry(.38, .20, .15), s * B, 8.62, zf + .21), put(new THREE.BoxGeometry(.38, .22, .15), s * B, 4.72, zf + .21), put(new THREE.BoxGeometry(.34, .95, .26), s * B, 9.5, zf + .16)); }
    front.push(put(cut(poly(arc(.13), [arc(0).reverse()]), .05, .008), 0, 0, zf + .15));
    for (let i = 0; i < 6; i++) front.push(put(turn([[.035, 0], [.05, .02], [.03, .08], [.062, .26], [.03, .48], [.05, .56], [.05, .60]], 10), -B + .36 + i * .37, 9.18, zf + .16, -Math.PI / 2));
    yield; inst(wall, stone); inst(merge(front), trim);
    const glass = material('PHONE', { albedo: [.012, .014, .016], rough: .2, coat: 1 }), g = new THREE.ShapeGeometry(poly(arc(-.005))); inst(put(g, 0, 0, zf + .035), glass);
    const lead = []; for (let y = y0 + .3; y < y1 + .3; y += .38) lead.push(put(new THREE.BoxGeometry(w * 2, .022, .02), 0, y, zf + .05)); for (const x of [-.23, 0, .23]) lead.push(put(new THREE.BoxGeometry(.022, y1 - y0 + .4, .02), x, (y0 + y1) / 2 + .15, zf + .05)); inst(merge(lead), trim); }
  yield;
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), material('LAWN')); lawn.rotation.x = -Math.PI / 2; lawn.position.set(4, -.02, -9.6); root.add(lawn);
  const fg = new THREE.PlaneGeometry(130, EDGE + 2.6); fg.rotateX(-Math.PI / 2); const floor = new THREE.Mesh(fg, material('FLOOR')); floor.position.set(-12, 0, (EDGE - 2.6) / 2); floor.userData.floor = true; floor.renderOrder = 2; root.add(floor);
  // ---- bank: rounded coping stones over a battered wall, stained at the waterline
  { const cop = [], W = BAY / 3; for (let i = 0; i < 3; i++) { const g = cut(poly([[0, -.13], [.44, -.13], [.44, .012], [.40, .045], [.03, .045], [0, .03]]), W - .008, .006, { crease: 30 }); cop.push(put(g, -BAY / 2 + i * W, 0, EDGE, 0, -Math.PI / 2, 0).translate(W, 0, 0)); } for (const g of cop) { g.computeBoundingBox(); const b = g.boundingBox; g.translate(0, 0, EDGE - .02 - b.min.z); }
    inst(merge(cop), edge); const wall = new THREE.BoxGeometry(BAY, 1.0, .3); inst(put(wall, 0, -.62, EDGE + .20), edge); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, FARBANK - EDGE + 2).rotateX(-Math.PI / 2), material('WATER')); water.position.set(-30, WATER, (FARBANK + EDGE) / 2); water.userData.floor = true; water.renderOrder = 3; root.add(water);
  { const g = new THREE.PlaneGeometry(260, 60, 60, 12); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + 30; p.setY(i, -.75 + 1.15 * ease(0, 2.2, z + .8 * Math.sin(p.getX(i) * .37)) + .5 * ease(8, 40, z)); } g.translate(0, 0, 30); g.computeVertexNormals(); const m = new THREE.Mesh(g, material('GRASS')); m.position.set(-30, 0, FARBANK - .6); root.add(m); }
  // a bed of rushes and low growth softens the far waterline
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 24), material('SKY', { side: THREE.BackSide })); sky.renderOrder = 5; sky.frustumCulled = false; root.add(sky);

  yield;
  // ---- trees: real leaves, each a folded sliver, darker toward the middle of the crown
  const leafGeo = () => ({ p: [], n: [], uv: [] }), q = V(0, 0), d = V(0, 0), side = V(0, 0), nn = V(0, 0);
  const leaf = (L, at, dir, len, w, ao, sway) => { side.set(rand() - .5, rand() - .5, rand() - .5).cross(dir).normalize().multiplyScalar(w / 2); nn.copy(side).cross(dir).normalize(); const a = at, b = q.copy(at).addScaledVector(dir, len), m = d.copy(at).addScaledVector(dir, len * .45); const A = [a.x, a.y, a.z], B = [b.x, b.y, b.z], C = [m.x + side.x, m.y + side.y, m.z + side.z], D = [m.x - side.x, m.y - side.y, m.z - side.z]; L.p.push(...A, ...C, ...B, ...A, ...B, ...D); for (let i = 0; i < 6; i++) { L.n.push(nn.x + (i < 3 ? .3 : -.3) * side.x / w * 2, nn.y, nn.z); L.uv.push(sway, ao); } };
  const done = (L) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(L.uv, 2)); return g; };
  const K = touch ? .5 : 1, big = touch ? 1.35 : 1;
  const willow = () => { const L = leafGeo(), wood = [], H = 7.4; wood.push(sweep(smoothPath([V(0, -.3), V(.12, 1.2, .1), V(-.1, 2.7, .05), V(.2, 4.2, -.1)], 20), (t) => mix(.42, .22, t), 14)); const n = Math.round(230 * K);
    for (let b = 0; b < 9; b++) { const a = b / 9 * TAU + rand() * .5, r = 1.6 + rand() * 1.9, h = H - rand() * 1.6; wood.push(sweep(smoothPath([V(.1, 2.6 + rand() * 1.4), V(Math.cos(a) * r * .4, h - 1.0, Math.sin(a) * r * .4), V(Math.cos(a) * r, h, Math.sin(a) * r)], 14), (t) => mix(.13, .03, t), 7)); }
    for (let i = 0; i < n; i++) { const a = rand() * TAU, k = Math.sqrt(rand()), r = k * 4.3, y0 = H + .5 - k * k * 2.3 - rand() * 1.3, y1 = .1 + rand() * rand() * 3.4, len = y0 - y1, lean = .10 + rand() * .22, step = .085 / K * 1.15; const P = V(Math.cos(a) * r, y0, Math.sin(a) * r), c = Math.cos(a), s = Math.sin(a); for (let y = 0; y < len; y += step * (.7 + .6 * rand())) { const t = y / len, o = lean * Math.sin(t * 1.9) * 1.6, at = V(P.x + c * o + (rand() - .5) * .10, y0 - y, P.z + s * o + (rand() - .5) * .10), dir = V(c * .45 + (rand() - .5) * 1.0, -1.15, s * .45 + (rand() - .5) * 1.0).normalize(); leaf(L, at, dir, (.13 + rand() * .07) * big, .024 * big, clamp(.25 + .75 * k * (.6 + .4 * rand())), .004 + .055 * t * t); } }
    return { leaves: done(L), wood: merge(wood) }; };
  const lime = () => { const L = leafGeo(), wood = [], blobs = []; wood.push(sweep(smoothPath([V(0, -.3), V(.05, 1.5), V(-.05, 3.4, .05), V(0, 6)], 16), (t) => mix(.30, .10, t), 12)); for (let i = 0; i < 26; i++) { const a = i * 2.4, h = i / 25, r = 2.5 * Math.sin(Math.PI * (h * .86 + .12)) * (.55 + .4 * rand()); blobs.push([V(Math.cos(a) * r, 2.7 + h * 6.4, Math.sin(a) * r), .75 + rand() * .65]); if (i % 2) wood.push(sweep(smoothPath([V(0, 2.0 + h * 3.6), V(Math.cos(a) * r * .5, 2.4 + h * 5, Math.sin(a) * r * .5), blobs.at(-1)[0]], 8), (t) => mix(.07, .02, t), 6)); }
    for (const [c, r] of blobs) for (let i = 0; i < 1150 * K; i++) { const u = V(rand() - .5, rand() - .5, rand() - .5).normalize(), k = .55 + .5 * Math.pow(rand(), .5), at = c.clone().addScaledVector(u, r * k), dir = V(u.x + rand() - .5, u.y * .3 - .5, u.z + rand() - .5).normalize(), rr = Math.hypot(at.x, at.z) / 3.1; leaf(L, at, dir, (.095 + .05 * rand()) * big, .068 * big, clamp(.15 + .6 * rr * k + .35 * u.y), .012); }
    return { leaves: done(L), wood: merge(wood) }; };
  const bark = material('STONE', { albedo: [.10, .085, .065], rough: .9, on: 0 }), W = willow(); yield; const T = lime(); yield; const gw = material('LEAF', { albedo: [.120, .150, .042], side: THREE.DoubleSide, defines: { LEAF: 1 } }), gl = material('LEAF', { albedo: [.085, .115, .030], side: THREE.DoubleSide, defines: { LEAF: 1 } });
  const groves = [], M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S3 = V(1, 1, 1), P3 = V(0, 0), UP = V(0, 1, 0), hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const grove = (g, m, n, gap, x0, spot) => { const a = [new THREE.InstancedMesh(g.leaves, m, n), new THREE.InstancedMesh(g.wood, bark, n)]; for (const o of a) { o.frustumCulled = false; root.add(o); } groves.push({ a, n, gap, x0, spot }); return a; };
  grove(W, gw, 5, 17, -58, (i) => [hash(i, 1) * 6, -.1, FARBANK + 1.6 + hash(i, 2) * 2.5, 1.05 + hash(i, 3) * .4]);
  grove(T, gl, touch ? 5 : 8, 10.5, -62, (i) => [hash(i, 4) * 5, .2, FARBANK + 7 + hash(i, 5) * 8, 1.15 + hash(i, 6) * .5]);
  const court = grove(T, gl, 5, 12.5, -36, (i) => [hash(i, 7) * 5, 0, -11.5 - hash(i, 8) * 5, .8 + hash(i, 9) * .3]);
  // a willow bough reaching over the river: leaves pass close to the lens
  const bough = (() => { const L = leafGeo(), wood = []; for (let b = 0; b < 3; b++) { const z = b * .55; wood.push(sweep(smoothPath([V(-1.7, 3.0 + b * .1, z + .3), V(0, 2.7, z), V(1.6, 2.25, z - .2)], 14), (t) => mix(.022, .006, t), 6)); } for (let i = 0; i < 34; i++) { const x = -1.6 + 3.2 * rand(), z = rand() * 1.5, y0 = 2.85 - x * .2, len = .35 + rand() * .95; for (let y = 0; y < len; y += .034) leaf(L, V(x + .06 * Math.sin(y * 3 + i) + (rand() - .5) * .02, y0 - y, z + (rand() - .5) * .02), V((rand() - .5) * 1.3, -1, (rand() - .5) * 1.3).normalize(), .075 + rand() * .035, .0115, .55 + .45 * rand(), .01 + .05 * y); } return { leaves: done(L), wood: merge(wood) }; })();
  const fore = grove(bough, gw, 3, 11.5, -14, (i) => [hash(i, 11) * 5, -.62 + hash(i, 12) * .22, 5.6 + hash(i, 13) * .7, .9]);

  yield;
  // ---- punts, moored nose to tail with a gap for the next one
  const hull = (() => { const n = 26, pts = [], idx = [], p = [], uv = []; for (let i = 0; i <= n; i++) { const t = i / n, x = (t - .5) * 6.6, e = Math.abs(t - .5) * 2, w = mix(.46, .40, ease(.6, 1, e)), y = .34 * ease(.72, 1, e) + .02; pts.push([x, y, w]); } const quadp = (a, b, c, dd) => { const k = p.length / 3; for (const v of [a, b, c, dd]) { p.push(...v); uv.push(v[0], v[2]); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i < n; i++) { const [x0, a0, w0] = pts[i], [x1, a1, w1] = pts[i + 1], H = .46, f = .045; for (const s of [1, -1]) { quadp([x0, a0, s * w0], [x1, a1, s * w1], [x1, H, s * (w1 + .03)], [x0, H, s * (w0 + .03)]); quadp([x0, H, s * (w0 + .03)], [x1, H, s * (w1 + .03)], [x1, H, s * (w1 - f)], [x0, H, s * (w0 - f)]); quadp([x0, H, s * (w0 - f)], [x1, H, s * (w1 - f)], [x1, a1 + .03, s * (w1 - f)], [x0, a0 + .03, s * (w0 - f)]); } quadp([x0, a0 + .03, w0 - f], [x1, a1 + .03, w1 - f], [x1, a1 + .03, -w1 + f], [x0, a0 + .03, -w0 + f]); quadp([x0, a0, w0], [x1, a1, w1], [x1, a1, -w1], [x0, a0, -w0]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); const box = (w, h, dd, x, y, z, rz = 0) => put(new THREE.BoxGeometry(w, h, dd), x, y, z, 0, 0, rz).toNonIndexed(); return merge([flat, box(1.05, .045, .88, 2.62, .47, 0), box(.34, .04, .84, -2.9, .45, 0), box(.05, .42, .80, .95, .38, 0, .22), box(.05, .42, .80, -1.35, .38, 0, -.22), box(.05, .30, .82, 2.05, .3, 0)]); })();
  const seat = (() => { const c = []; for (const [x, r] of [[.78, .22], [-1.18, -.22]]) c.push(put(cut(poly([[-.055, -.17], [.055, -.17], [.055, .17], [-.055, .17]]), .72, .035, { seg: 4 }), x, .40, -.36, 0, 0, r), put(cut(poly([[-.26, -.05], [.26, -.05], [.26, .05], [-.26, .05]]), .72, .035, { seg: 4 }), x - Math.sign(r) * .34, .20, -.36)); return merge(c); })();
  const wood = material('WOOD', { albedo: [.135, .058, .024], rough: .42, coat: .8, side: THREE.DoubleSide }), cush = material('CLOTH', { albedo: [.085, .12, .085], rough: .9, lines: [3000, 4, .5, 0] });
  { const a = [new THREE.InstancedMesh(hull, wood, 6), new THREE.InstancedMesh(seat, cush, 6)]; for (const o of a) { o.frustumCulled = false; root.add(o); } groves.push({ a, n: 6, gap: 8.6, x0: -34, bob: 1, spot: (i) => hash(i, 21) < .5 ? null : [hash(i, 22) * 1.3, WATER - .10, EDGE + 1.05 + hash(i, 23) * .12, 1] }); }

  yield;
  // ---- the bridge: far enough away to keep its place in the haze as the ride goes on
  const bridge = (() => { const o = [], w = 9.6, deck = (x) => 1.55 * (1 - (x / w) ** 2), holes = [-6, 0, 6].map((c, k) => { const r = k === 1 ? 2.35 : 2.05, y = k === 1 ? -.1 : -.45, h = []; h.push([c + r, -1.5]); for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI; h.push([c + Math.cos(a) * r, y + Math.sin(a) * r * .92]); } h.push([c - r, -1.5]); return h.reverse(); }); o.push([-w, -1.6], [w, -1.6]); for (let i = 0; i <= 30; i++) { const x = w - i / 30 * 2 * w; o.push([x, 1.75 + deck(x)]); }
    const g = [put(cut(poly(o, holes), 4.4, .03, { crease: 30 }), 0, 0, -2.2)]; const rail = Array.from({ length: 31 }, (_, i) => { const x = -w + i / 30 * 2 * w; return V(x, 2.62 + deck(x), 2.1); }); for (const z of [0, -4.2]) { g.push(sweep(rail.map((v) => v.clone().add(V(0, 0, z))), .10, 6)); for (let i = 0; i <= 44; i++) { const x = -w + .1 + i / 44 * (2 * w - .2); g.push(put(i % 11 ? new THREE.CylinderGeometry(.055, .075, .9, 6) : new THREE.BoxGeometry(.34, 1.1, .34), x, 2.15 + deck(x), 2.1 + z)); if (i % 11 === 0) g.push(put(new THREE.SphereGeometry(.24, 14, 10), x, 2.95 + deck(x), 2.1 + z)); } } const m = new THREE.Mesh(merge(g), edge); m.rotation.y = Math.PI / 2; m.position.set(-46, .2, EDGE + 8.6); m.frustumCulled = false; root.add(m); return m; })();
  root.traverse((o) => { if (o.isMesh && !o.userData.floor) o.layers.enable(2); });

  // x: where the bike is on the paving. odo: how far it has come. Keeps passing things in step with both.
  function place(x, odo, time, cut = 1) {
    const shift = x - odo; for (const g of groves) { const k0 = Math.ceil((odo + g.x0) / g.gap); for (let i = 0; i < g.n; i++) { const id = k0 + i, s = g.spot(id); if (!s) M4.makeScale(0, 0, 0); else { P3.set(id * g.gap + s[0] + shift, s[1] + (g.bob ? .012 * Math.sin(time * .9 + id) : 0), s[2]); Q4.setFromAxisAngle(UP, g.bob ? (hash(id, 31) - .5) * .05 : hash(id, 31) * (g.gap > 11 && g.gap < 12 ? .4 : 6.28)); S3.setScalar(s[3]); M4.compose(P3, Q4, S3); } for (const o of g.a) o.setMatrixAt(i, M4); } for (const o of g.a) o.instanceMatrix.needsUpdate = true; }
    bridge.position.x = x - 46; sky.position.x = x; water.position.x = x - 30; for (const o of court) o.visible = cut > .001; for (const o of fore) o.visible = cut > .4; }
  return { root, floor, water, place };
}
