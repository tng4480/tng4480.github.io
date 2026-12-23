// The quad, in millimetres, nose towards -z. Its belly plate rests on y = 0.
// Proportions, fastenings and wiring follow photographs of the real build; the camera and battery positions are inferred.
import * as THREE from 'three';
import { V, Mesh3, merge, at, sd, plate, plateSteps, lathe, rod, tube, rbox, screw, loft } from './geo.js';
const { PI, sin, cos, abs, min, max, hypot } = Math, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const MX = 78, DECK = 19.4, TOP = DECK + 4; // motor offset, underside and top of the carbon X
export const MOTORS = [[-MX, -MX, 1], [MX, -MX, -1], [MX, MX, 1], [-MX, MX, -1]], PROP_R = 63.5;
export const EYE = V(0, 9.4, -50), EYE_TILT = -.35;

// One slim X, straight arms of constant width, scalloped between the bolts to keep only what carries load.
const arms = (x, z, r0, r1) => sd.bone(abs(x), abs(z), 8, 8, MX, MX, r0, r1);
function base(x, z) {
  const X = abs(x), Z = abs(z); let d = sd.join(sd.box(x, z, 0, 0, 17, 21, 5), arms(x, z, 6.5, 5.2), 9); d = sd.join(d, sd.circle(X, Z, MX, MX, 9.4), 6);
  d = sd.cut(d, sd.circle(X, Z, 27, 0, 11.5), 3); d = sd.cut(d, sd.circle(X, Z, MX, MX, 3.2)); for (let i = 0; i < 4; i++) { const a = i * PI / 2; d = sd.cut(d, sd.circle(X, Z, MX + 8 * cos(a) * .78, MX + 8 * sin(a) * .78, 1.2)); }
  d = sd.cut(d, sd.box(X, z, 0, 0, 7.5, 6.5, 2.5), .8); return sd.cut(d, sd.circle(X, Z, 21.4, 21.4, 1.5));
}
function clamp_(x, z) { // upper plate: a chevron at each end, tied across the waist
  const X = abs(x), Z = abs(z); let d = sd.join(sd.box(x, z, 0, 0, 13.5, 19, 4), sd.bone(X, Z, 10, 13, 22.4, 22.4, 7.4, 6.4), 7); d = sd.join(d, sd.circle(X, Z, 0, 24, 4.2), 6);
  d = sd.cut(d, sd.circle(X, Z, 25, 0, 12.5), 3); d = sd.cut(d, sd.poly(X, Z, [[0, 13.2], [6, 13.2], [10.5, 17.6], [0, 17.6]], .9), .5); d = sd.cut(d, sd.box(X, z, 0, 0, 6, 5.2, 2), .8); return d;
}

export function blade(hand) { // one of two blades: broad, thin, blunt at the tip, pitch falling outwards
  const rows = 44, m = 9, rings = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows, r = lerp(4.8, PROP_R, t), x = (r - 7) / 56.5; let c = lerp(8, 15.4, ss(0, .34, x)) * (1 - .34 * ss(.45, 1, x)); c *= Math.sqrt(max(.0008, 1 - max(0, (x - .945) / .0562) ** 2.6)); if (x < .1) c = lerp(7.4, c, ss(-.03, .1, x));
    const pitch = Math.atan(98 / (2 * PI * max(r, 13))), th = lerp(2.3, .62, ss(-.05, .5, x)), sweep = 1.8 * sin(x * 2.6) - 1.5 * x, rake = 1.1 * ss(.5, 1.05, x), ring = [];
    const pt = (q, side) => { const u = (q - .42) * c - sweep, camber = .06 * c * 4 * q * (1 - q), tk = th * (1.9 * Math.sqrt(q) * (1 - q) + .08) * .62 * Math.sqrt(min(1, c / 7)), v = camber + side * tk; return V(r, v * cos(pitch) - u * sin(pitch) + rake, hand * (u * cos(pitch) + v * sin(pitch))); };
    for (let k = 0; k <= m; k++) ring.push(pt((1 - cos(k / m * PI)) / 2, 1)); for (let k = m - 1; k > 0; k--) ring.push(pt((1 - cos(k / m * PI)) / 2, -1)); rings.push(ring); }
  const g = loft(rings), w = g.attributes.wear, u = g.attributes.uv; for (let i = 0; i < w.count; i++) { const k = u.getX(i) * 2 * m, e = min(k, abs(k - m), abs(2 * m - k)); w.setX(i, max(max(0, 1 - e / 1.4) * .8, ss(.94, 1, u.getY(i)))); } return g;
}
function motor() { // 22 mm stator, twelve teeth, open bell on a red base
  const still = {}, turn = {}, T = 12, P = 14, rr = (x, z) => hypot(x, z), sector = (x, z, n, o = 0) => { const k = 2 * PI / n; return ((Math.atan2(z, x) + o + 40 * k + k / 2) % k) - k / 2; };
  still.red = [plate((x, z) => { let d = rr(x, z) - 13.9; const a = sector(x, z, 4, .4); d = sd.cut(d, max(abs(rr(x, z) - 9.6) - 1.7, abs(a) * rr(x, z) - 4.4), .8); return sd.cut(d, rr(x, z) - 2.4); }, [-15, -15, 15, 15], .4, 0, 3.6, .5, 3)];
  still.steel = [lathe([[2.4, 2.6], [4.4, 2.6], [4.4, 5], [2.4, 5]], 28)];
  still.lamination = [plate((x, z) => { const r = rr(x, z), a = sector(x, z, T), px = r * cos(a), pz = r * sin(a); let d = sd.join(r - 5.2, sd.box(px, pz, 7.5, 0, 3.2, .85), .8); d = min(d, max(abs(r - 10.9) - .5, abs(a) * r - 2.35)); return max(d, 3 - r); }, [-11.6, -11.6, 11.6, 11.6], .22, 6.2, 11.2, .1)];
  const loop = []; for (let i = 0; i < 20; i++) { const t = i / 20 * 2 * PI, q = v => Math.sign(v) * abs(v) ** .42; loop.push(V(0, q(sin(t)) * 3.15, q(cos(t)) * 1.42)); } const turnG = tube(loop, .25, 20, 5, true), wind = [];
  for (let i = 0; i < T; i++) for (let k = 0; k < 9; k++) wind.push([i / T * 2 * PI, 5.9 + k * .52, 1 + .11 * k + (k % 2) * .05]);
  const ring = lathe([[12.5, 4.3], [13.5, 4.3], [13.95, 4.7], [13.95, 6.2], [13.7, 6.4], [13.7, 6.8], [13.95, 7], [13.95, 11.4], [13.5, 12.4], [12.5, 12.4], [12.5, 4.3]], 80, .4);
  const crown = plate((x, z) => { const r = rr(x, z), a = sector(x, z, 6, .5 * (r / 13)); let d = sd.join(r - 6.0, abs(a) * r - 1.5, 3); d = sd.join(d, 11.9 - r, 2.6); return max(d, r - 13.9 + .55 * (1 - cos(sector(x, z, 6, .5) * 6)) * .5); }, [-14.4, -14.4, 14.4, 14.4], .32, 15.4, 17.6, .5, 2);
  { const p = crown.attributes.position, n = crown.attributes.normal; for (let i = 0; i < p.count; i++) { const r = rr(p.getX(i), p.getZ(i)), k = max(0, r - 5.5) / 8.4; p.setY(i, p.getY(i) - 4.6 * k * k); const sl = 2 * 4.6 * k / 8.4, nx = n.getX(i) + sl * n.getY(i) * p.getX(i) / (r || 1), nz = n.getZ(i) + sl * n.getY(i) * p.getZ(i) / (r || 1), l = hypot(nx, n.getY(i), nz) || 1; n.setXYZ(i, nx / l, n.getY(i) / l, nz / l); } }
  turn.bell = [ring, crown, lathe([[6, 17], [6, 18.4], [5.6, 18.8], [2.4, 18.8]], 40, .4)]; turn.magnet = Array.from({ length: P }, (_, i) => at(rbox(1.0, 5.6, 5, .15, 1), 12.0 * cos(i / P * 2 * PI), 8.2, -12.0 * sin(i / P * 2 * PI), 0, i / P * 2 * PI, 0));
  const thread = []; for (let i = 0; i <= 14; i++) thread.push([i % 2 ? 2.45 : 2.1, 25 + i * .62]); turn.steel = [lathe([[2.4, 18], [2.4, 25], ...thread, [1.9, 34.2], [1.2, 34.2], [1.1, 31], [0, 31]], 28, .3)];
  const nut = merge([lathe([[2.4, 26], [6.6, 26], [6.7, 26.5], [6.4, 27.1], [5.2, 28]], 48, .3), plate((x, z) => { let d = -1e9; for (let i = 0; i < 3; i++) d = max(d, abs(x * cos(i * PI / 3) + z * sin(i * PI / 3)) - 4.5); return max(d, rr(x, z) - 5.05); }, [-6, -6, 6, 6], .2, 27, 31.4, .35, 2), lathe([[4.3, 31], [4.3, 32.2], [3.8, 32.8], [2.5, 32.8]], 36, .4)]);
  return { still, turn, wind, turnG, nut };
}

export function* quadParts(M) { // yields between parts so a page in motion can spread the work out
  const root = new THREE.Group(), S = {}, add = (k, ...g) => (S[k] ||= []).push(...g.flat());
  const mesh = (g, k, parent = root, cast = true) => { const o = new THREE.Mesh(g, M[k] || k); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  add('carbon', yield* plateSteps(base, [-92, -92, 92, 92], .8, DECK, TOP, .3)); yield; add('carbon', plate(clamp_, [-32, -32, 32, 32], .5, TOP, TOP + 2, .25), plate((x, z) => { const X = abs(x), Z = abs(z); let d = sd.box(x, z, 0, 0, 17.5, 21, 5); d = sd.cut(d, sd.circle(X, Z, 23, 0, 11), 3); d = sd.cut(d, sd.poly(X, Z, [[0, 9], [7, 9], [10, 15], [0, 15]], 1), .5); return d; }, [-20, -24, 20, 24], .5, 0, 1.5, .2));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    add('steel', at(lathe([[2, 0], [4.7, 0], [4.7, .7], [2, .7]], 32, .3), x * 21.4, TOP + 2, z * 21.4), at(lathe([[2.8, 0], [2.8, 2.7], [2.5, 3], [1.6, 3], [1.6, 1.2], [0, 1.2]], 28, .4), x * 21.4, TOP + 2.7, z * 21.4)); // cap bolts on washers
    add('dark', at(screw(2.2, 1.5), x * 12.2, TOP + 2, z * 14.6, 0, x + z), at(screw(1.9, 1.1), x * 13.6, 0, z * 17.2, PI)); add('black', at(lathe([[1.4, 0], [2.6, 0], [2.6, 17.9], [1.4, 17.9]], 6, .1), x * 13.6, 1.5, z * 17.2)); }
  for (const z of [-1, 1]) add('dark', at(screw(2.2, 1.5), 0, TOP + 2, z * 24.2, 0, .3));
  yield;
  // stack slung under the X: speed controllers, flight controller, then everything soldered to it
  for (const [y, w] of [[5.4, 15.5], [12.2, 14.2]]) { add('pcb', at(plate((x, z) => sd.cut(sd.box(x, z, 0, 0, w, w, 2.4), sd.circle(abs(x), abs(z), w - 2.8, w - 2.8, 1.2)), [-17, -17, 17, 17], .5, 0, 1.2, .06), 0, y, 0)); for (const x of [-1, 1]) for (const z of [-1, 1]) { add('black', at(rbox(4.2, 1.1, 4.4, .12, 1), x * (w - 5), y + 1.7, z * 4.6), at(rbox(4.2, 1.1, 4.4, .12, 1), x * 4.6, y + 1.7, z * (w - 5))); add('solder', at(lathe([[1.1, 0], [.95, .5], [.5, .85], [0, .95]], 12, 1), x * (w - 1.5), y + 1.2, z * 7.6), at(lathe([[1.1, 0], [.95, .5], [.5, .85], [0, .95]], 12, 1), x * (w - 1.5), y + 1.2, z * 2)); add('rubber', at(lathe([[1.2, 0], [2.3, 0], [1.7, 1.5], [2.3, 3], [1.2, 3]], 16), x * (w - 2.8), y - 3.2, z * (w - 2.8))); } }
  add('black', at(rbox(7, 1.1, 7, .15, 1), 0, 14, 0)); add('steel', at(rbox(5.2, 2.6, 7.4, .5, 1), -12.4, 14.6, 1)); for (const x of [-1, 1]) add('white', at(rbox(3.4, 3.2, 7, .3, 1), x * 12.4, 7.9, -9));
  add('can', at(rod(4.1, 15, .7, 32), 9, 10, 20, PI / 2 - .12, .22)); add('capRed', at(lathe([[4.16, 0], [4.2, .1], [4.2, 9.4], [4.16, 9.5]], 32), 9, 10, 20, PI / 2 - .12, .22));
  yield;
  // camera under the nose, tipped down to see the ground ahead
  const cam = [[], [], [], []]; cam[0].push(rbox(14.2, 14.2, 9, 1.3, 2)); cam[1].push(at(lathe([[0, 0], [5.6, 0], [5.6, 2.2], [4.9, 2.6], [4.9, 6.2], [5.7, 6.6], [6.1, 7.2], [6.1, 10.2], [5.7, 10.7], [4.7, 10.8], [4.0, 9.7]], 40, .4), 0, 0, -4.5, -PI / 2)); cam[2].push(at(lathe(Array.from({ length: 9 }, (_, i) => [4.1 * sin(i / 8 * 1.1) / sin(1.1), 9.3 + (cos(i / 8 * 1.1) - cos(1.1)) * 1.9]).reverse(), 32, 1), 0, 0, -4.5, -PI / 2)); for (const x of [-1, 1]) cam[3].push(at(screw(1.7, 1.1), x * 8.7, 0, 0, 0, 0, -x * PI / 2));
  ['black', 'dark', 'lens', 'steel'].forEach((k, i) => add(k, at(merge(cam[i]), 0, 9.6, -32, EYE_TILT)));
  for (const x of [-1, 1]) add('carbon', plate((a, b) => { let d = sd.join(sd.box(a, b, -7, 0, 6.5, 8.6, 1.5), sd.circle(a, b, 7, 0, 5.4), 7); d = sd.cut(d, sd.circle(a, b, 7, 0, 1.3)); return sd.cut(d, sd.poly(a, b, [[-10, -4], [-10, 4], [-3.5, 0]], 1), .4); }, [-15, -11, 14, 11], .4, -.6, .6, .14).applyMatrix4(new THREE.Matrix4().set(0, 1, 0, x * 8, 0, 0, -1, 10.4, -1, 0, 0, -25, 0, 0, 0, 1)));
  yield;
  // battery on top, pale sleeve with dark ends, held by a woven strap round the waist
  const by = TOP + 11.6, hw = 14.6, hh = 7.9, sec = (w, h, z) => { const p = []; for (let i = 0; i < 56; i++) { const a = (i + .5) / 56 * 2 * PI, q = v => Math.sign(v) * abs(v) ** .27; p.push(V(q(cos(a)) * w, by + q(sin(a)) * h, z)); } return p; };
  add('sleeve', loft([sec(hw, hh, -24), sec(hw + .22, hh + .22, -23.8), sec(hw + .24, hh + .24, 0), sec(hw + .22, hh + .22, 25.8), sec(hw, hh, 26)], false)); add('wrap', loft([sec(4, 2.4, -31.4), sec(11, 5.4, -31), sec(13.6, 7.1, -29.6), sec(hw, hh, -27), sec(hw, hh, 28), sec(13.6, 7.1, 31), sec(11, 5.4, 32.2), sec(4, 2.4, 32.6)]));
  add('rubber', at(rbox(22, 1.4, 50, .4, 1), 0, TOP + 2.6, 0));
  const ring = (g, z) => { const p = []; for (let i = 0; i < 64; i++) { const a = (i + .5) / 64 * 2 * PI, q = v => Math.sign(v) * abs(v) ** .25; p.push(V(q(cos(a)) * (15.0 + g), by - 2.0 + q(sin(a)) * (10.4 + g), z)); } return p; };
  add('strap', loft([ring(0, -7.6), ring(.8, -7.6), ring(1.0, -7.1), ring(1.0, 7.1), ring(.8, 7.6), ring(0, 7.6)], false), at(rbox(20, 1.0, 14.6, .45, 1), 3.4, by + 9.2, 0, 0, 0, -.03));
  // power: battery and speed controllers meet at the yellow connector beside the waist
  const conn = (z, f) => { add('yellow', at(rbox(8.2, 15.8, 8.6, 1.1, 2), -27.5, TOP + 5, z, 0, 0, .12)); add('boot', at(rbox(7.4, 14.6, 10, 1.6, 2), -27.5, TOP + 5, z + f * 8.6, 0, 0, .12)); }; conn(-5.2, -1); conn(4.2, 1); for (const s of [-1, 1]) add('yellow', at(rbox(8.7, 2.2, 7, .3, 1), -27.5, TOP + 5 + s * 5, -.5, 0, 0, .12));
  add('siliRed', tube([[-27.8, TOP + 8.6, 16], [-28, TOP + 10, 25], [-24, TOP + 13.5, 37], [-14, TOP + 14, 42], [-6, TOP + 12.5, 38], [-4.5, TOP + 12, 31]], 1.65, 60, 10), tube([[-27.8, TOP + 8.6, -18], [-29, TOP + 8, -27], [-27, 13, -34], [-20, 8, -28], [-15, 8.2, -15], [-13.5, 8, -7.6]], 1.65, 60, 10));
  add('siliBlack', tube([[-27.2, TOP + 1.6, 16], [-28, TOP + 3, 27], [-24, TOP + 8, 40], [-12, TOP + 10, 45.5], [-1, TOP + 10, 40], [1, TOP + 10, 31]], 1.65, 60, 10), tube([[-27.2, TOP + 1.6, -18], [-30, TOP, -28], [-26, 8, -37], [-17, 5, -28], [-14.5, 7.6, -12], [-13.8, 7, -2]], 1.65, 60, 10));
  add('white', at(rbox(13, 6, 3.6, .4, 1), 15, by - 1, 38, .5, -.5)); for (let i = 0; i < 4; i++) add(['siliRed', 'sigWhite', 'sigGreen', 'siliBlack'][i], tube([[5 + i * 1.3, by + 2, 31.5], [7 + i * 1.5, by + 4, 37], [10 + i * 2, by + 3, 41], [11.5 + i * 2.2, by, 40.5 - i * 1.1]], .55, 26, 6));
  yield;
  // signal wires: they arc out over the arm and come back, as they do on the bench
  ['sigWhite', 'siliRed', 'sigGreen', 'sigYellow'].forEach((k, i) => { const o = i * 1.25; add(k, tube([[-11, 14.6, 3 + o], [-20, 15 - i * .3, 9 + o], [-33 - o, 17 + i * .5, 19 + o * .5], [-39 - o * .8, 25 + o * .5, 30], [-33 - o * .3, 28 + o * .3, 42 + o], [-19, 23, 45 + o], [-8, 15, 34 + o], [-3 + o, 13.8, 11]], .55, 90, 6)); add(k, tube([[11, 14.6, -3 - o], [19, 14, -8 - o], [27 + o, 12 + i * .4, -15], [25 + o, 9, -26 - o * .5], [14, 9 + i * .5, -31 - o * .3], [6.5, 8.5 + i * .8, -28]], .55, 60, 6)); });
  for (const [mx, mz] of MOTORS) { // three phase wires bow beside each arm, then lie along it under heat-shrink
    const sx = Math.sign(mx), sz = Math.sign(mz), o = sx * sz > 0 ? 1 : -1, P = (t, side, y) => { const q = lerp(8, MX, t); return V(sx * (q + side * o * .707), y, sz * (q - side * o * .707)); };
    for (let k = 0; k < 3; k++) add('siliBlack', tube([V(sx * 14, 7.2 + k * .4, sz * (3 + k * 3)), P(.20, 8 + k, 8 + k), P(.36, 12 + k * 1.6, 13 + k), P(.52, 10.5 + k * 1.2, 20 + k * .6), P(.66, 3.4 - (1 - k) * 2.4, TOP + 1.2), P(.76, (k - 1) * 2.1, TOP + 1.05), P(.86, (k - 1) * 2.1, TOP + 1.2), P(.905, (k - 1) * 2, TOP + 3.4)], 1.0, 70, 8));
    const c = P(.765, 0, TOP - .7); add('shrink', at(rbox(17, 6.6, 12.8, 1.8, 2), c.x, c.y, c.z, 0, -Math.atan2(sz, sx), 0)); }
  yield;
  // receiver aerials: two black tees
  for (const [x, z, r] of [[29, 25, -.62], [-29, 29, .7]]) { const c = V(x, TOP + 4.4, z); add('black', at(rbox(9, 4.4, 5, 1.2, 2), x, c.y - 1.2, z, 0, r)); const g = merge([at(rod(.75, 48, .2, 12), -24, 0, 0, 0, 0, -PI / 2), at(lathe([[0, 0], [1.3, .5], [1.75, 2], [1.75, 6.5], [1.2, 8], [0, 8.4]], 16, 1), 20, 0, 0, 0, 0, -PI / 2), at(lathe([[0, 0], [1.3, .5], [1.75, 2], [1.75, 6.5], [1.2, 8], [0, 8.4]], 16, 1), -20, 0, 0, 0, 0, PI / 2)]); add('black', at(g, x, c.y + .6, z, 0, r + PI / 2, .06)); }
  yield; for (const k in S) { mesh(merge(S[k]), k); }
  yield;

  // ---- four motors and propellers
  const Mo = motor(); yield; const merged = {}, rotors = [], n = Mo.wind.length, wind = new THREE.InstancedMesh(Mo.turnG, M.copper, n * 4), mm = new THREE.Matrix4(), qq = new THREE.Quaternion(); let wi = 0;
  for (const part of ['still', 'turn']) for (const k in Mo[part]) merged[part + k] = [merge(Mo[part][k]), k, part];
  const hub = lathe([[2.5, 0], [6.1, 0], [6.6, .5], [6.6, 6.4], [6, 7], [2.5, 7]], 40, .4), bl = [1, -1].map(h => merge([0, 1].map(i => at(blade(h), 0, 3.6, 0, 0, i * PI)))), plane = new THREE.RingGeometry(6, 64, 72, 1).rotateX(-PI / 2); plane.setAttribute('wear', new THREE.BufferAttribute(new Float32Array(plane.attributes.position.count), 1));
  const geos = bl;
  MOTORS.forEach(([x, z, h], i) => { const g = new THREE.Group(), r = new THREE.Group(); g.position.set(x, TOP, z); root.add(g); g.add(r); for (const k in merged) { const [geo, mat, part] = merged[k]; mesh(geo, mat, part === 'turn' ? r : g, k === 'turnbell'); }
    const b = h > 0 ? 0 : 1, t = new THREE.Mesh(geos[b], M.bladeTint), a = mesh(geos[b], 'blade', r); a.position.y = t.position.y = 19; mesh(hub, 'hub', r).position.y = 19; mesh(Mo.nut, h > 0 ? 'nickel' : 'dark', r); r.add(t); t.renderOrder = 4; a.renderOrder = 5; a.castShadow = true;
    const d = new THREE.Mesh(plane, M.disc[b]); d.position.y = 22.8; d.renderOrder = 6; r.add(d); r.rotation.y = [.5, 2.5, 1.0, .1][i]; rotors.push({ r, h, a, t, d, th: r.rotation.y });
    for (const [th, rr, s] of Mo.wind) { mm.compose(V(x + rr * cos(th), TOP + 8.7, z - rr * sin(th)), qq.setFromAxisAngle(V(0, 1, 0), th), V(1, 1, s * lerp(.78, 1, (rr - 5.9) / 4.2))); wind.setMatrixAt(wi++, mm); } });
  wind.receiveShadow = true; wind.frustumCulled = false; root.add(wind); root.scale.setScalar(.001);
  return { root, rotors, spin(ang, w, still = 0) { const vis = max(still, 1 - ss(.16, .5, w)); M.fade.value = vis; M.bladeTint.uniforms.fade.value = vis; M.discW.value = w; for (const o of rotors) { o.r.rotation.y = o.th + ang * o.h; o.a.visible = o.t.visible = vis > .01; o.d.visible = w > .1; o.a.castShadow = vis > .5; } } };
}
