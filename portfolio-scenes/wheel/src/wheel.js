// The wheel. Local frame in centimetres: x right, y up, z towards the driver, origin on the steering axis.
// The outline, openings and every control position are measured from photographs of the finished wheel, scaled to 30 cm across.
import * as THREE from '../../vendor/three.module.min.js';
import { M, material } from './materials.js';
import { V3, slab, outline, mirror, flip, circle, lathe, mesh, box, param, instanced } from './geometry.js';

const half = (pts) => { const m = mirror(pts); return m; };
const PLATE = half([[0, 5.67, .1], [3.6, 5.67, 2.6], [5.2, 6.15, 3], [6.7, 7.75, 1.7], [8.2, 8.35, 1.8], [10.9, 8.0, 2], [13.2, 6.9, 2.2], [14.5, 4.4, 4], [14.72, 0, 9], [14.1, -4.4, 4], [12.9, -6.8, 2.4], [10.9, -8.0, 1.6], [9.0, -7.3, .8], [7.75, -7.15, .9], [6.5, -7.94, .9], [0, -7.94, .1]]);
const UPPER = [[8.05, 4.55, .8], [8.75, 5.55, .9], [10.2, 5.95, .9], [11.0, 5.0, 1], [11.1, 3.7, 1], [10.6, 2.45, .5], [8.75, 2.45, .5], [8.05, 3.0, .6]];
const LOWER = [[7.95, -.35, .8], [8.9, .22, .5], [10.7, .22, .7], [11.25, -1.1, 1.2], [11.2, -3.2, 1.6], [10.5, -4.9, .9], [9.65, -5.3, .6], [9.0, -4.7, .8], [7.42, -2.75, .8], [7.42, -1.3, .8]];
const BODY = half([[0, 5.2, .1], [3.5, 5.2, 2.4], [5.0, 5.7, 2], [6.0, 6.6, .9], [7.35, 6.2, .8], [7.45, 4.4, .8], [7.4, 2.4, 1.5], [7.35, .4, 1.5], [6.98, -1.4, .9], [6.98, -2.9, .9], [7.6, -4.2, 1.2], [7.2, -6.7, .9], [6.2, -7.5, .8], [0, -7.5, .1]]);
const inset = (pts, d) => { const n = pts.length; return pts.map(([x, y, r], i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], t = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize(); return [x + t.y * -d, y + t.x * d * 1, Math.max(.2, r - d * .5)]; }).map(([x, y, r]) => [x, y, r]); };
const shrink = (pts, d) => { const a = inset(pts, d), b = inset(pts, -d), size = (p) => Math.max(...p.map(([x]) => x)); return size(a) < size(b) ? a : b; };

export const BUTTONS = [[-7.7, 6.2], [7.7, 6.2], [-6.65, 2.65], [6.65, 2.65], [-6.65, .02], [6.65, .02]];
export const KNOBS = [[-2.72, 3.43], [2.72, 3.43], [0, .15]];
export const BLACKS = [[-6.65, -4.55], [6.65, -4.55]];
const BOLTS = [[-6.35, 5.3], [6.35, 5.3], [-5.92, -6.74], [5.92, -6.74]];

// ---- grips: printed cores, wrapped by hand in textured tape ----
const path = new THREE.CatmullRomCurve3([[9.75, 7.35], [10.9, 7.0], [12.25, 6.05], [12.85, 4.4], [13.02, 2.2], [13.02, -.9], [12.65, -3.6], [11.95, -5.6], [10.7, -6.75], [9.3, -7.15]].map(([x, y]) => new V3(x, y, 0)), false, 'centripetal');
const LEN = path.getLength(), bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), fr = (x) => x - Math.floor(x), PITCH = 2.05;
const wrapAt = (d, v) => d / PITCH + v + .16 * Math.sin(d * 1.9) + .07 * Math.sin(v * 6.2832 + d * 1.1) + .05 * Math.sin(v * 12.566 + d * .7);
let midS = .3; { let best = 9; for (let i = 0; i <= 400; i++) { const p = path.getPointAt(i / 400), e = Math.abs(p.y - 1.36); if (e < best && p.x > 12) { best = e; midS = i / 400; } } }
export function gripAt(u, v) {
  const s = Math.min(.9999, Math.max(.0001, u)), p = path.getPointAt(s), t = path.getTangentAt(s), th = v * Math.PI * 2, n = new V3(-t.y, t.x, 0), c = Math.cos(th), sn = Math.sin(th), d = s * LEN, end = Math.min(s, 1 - s) * LEN;
  const cap = end < .55 ? Math.sqrt(Math.max(0, 1 - (1 - end / .55) ** 2)) : 1, narrow = .80 + .20 * Math.min(1, end / 2.6);
  const a = (1.68 + .08 * bell(s, .42, .12)) * narrow, b = (1.58 + .16 * bell(s, .62, .14)) * narrow, e = 2.25, r = (Math.abs(c) ** e + Math.abs(sn) ** e) ** (-1 / e); let x = c * r * a, z = sn * r * b;
  const inner = Math.max(0, -c), q = (s - midS) * LEN / 1.18, lobe = Math.exp(-(q ** 4)), out = lobe * inner ** .8; x -= out * 2.05; z *= 1 - .42 * lobe * Math.min(1, inner * 1.2);      // the thumb lobe, screwed to the spoke
  const back = Math.max(0, -sn); z += back * .10 * Math.cos((s - .55) * LEN / 2.2 * 6.2832) * bell(s, .62, .2);
  const bare = Math.max(Math.min(1, Math.max(0, (out - .50) * 6)), Math.min(1, Math.max(0, (.95 - end) * 5)));             // where the print shows past the tape
  const f = fr(wrapAt(d, v)), step = (1 - bare) * (.028 + .038 * f), L = Math.hypot(x, z) || 1; x = (x + x / L * step) * cap; z = (z + z / L * step) * cap;
  return [new V3(p.x + n.x * x, p.y + n.y * x, z - .12), [d, v, bare, lobe]];
}
function grip(side, wrap) { const root = new THREE.Group(); root.add(new THREE.Mesh(wrap, M.tape)); // both sides share one wrap
  const s = bolt(.30, .10, M.steel); s.position.set(10.78, 1.36, .80); const seat = mesh(lathe([[.46, .80], [.46, .84], [.40, .86], [.33, .80]], 32), M.print, 10.78, 1.36); root.add(s, seat); if (side < 0) root.scale.x = -1; return root; }

// ---- small parts ----
const hex = (r, C = THREE.Path) => { const s = new C(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; i ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r * Math.cos(a), r * Math.sin(a)); } s.closePath(); return s; };
export function bolt(r = .42, h = .16, m = M.blackTurned) { const g = new THREE.Group(), s = circle(r); s.holes.push(hex(r * .50)); g.add(mesh(slab(s, 0, h, r * .14, 3, 24), m)); g.add(mesh(new THREE.CircleGeometry(r * .6, 24), M.plastic, 0, 0, h * .25)); return g; }
function buttonHead() { // M6 button-head, domed, with its socket
  const g = new THREE.Group(); g.add(mesh(lathe([[.62, 0], [.62, .05], [.58, .07], [.50, .07]], 40), M.blackTurned), mesh(lathe([[.50, .06], [.50, .10], [.46, .20], [.38, .29], [.30, .335], [.27, .34], [.245, .30], [.245, .10]], 56, .8), M.black)); const hole = new THREE.Shape(); hole.absarc(0, 0, .26, 0, 6.2832); hole.holes.push(hex(.20)); g.add(mesh(new THREE.ShapeGeometry(hole, 24), M.black, 0, 0, .325), mesh(new THREE.CircleGeometry(.24, 24), M.plastic, 0, 0, .12)); return g;
}
function button() { // a panel push-button: plated bush, hex nut, tall red cap
  const g = new THREE.Group(), nut = hex(.66, THREE.Shape); g.add(mesh(slab(nut, .02, .20, .03, 2, 2), M.nickel)); const th = [[.50, .20]]; for (let i = 0; i < 6; i++) th.push([.50, .21 + i * .055], [.46, .2375 + i * .055]); th.push([.50, .55], [.46, .58], [.40, .58]); g.add(mesh(lathe(th, 48, .4), M.nickel), mesh(lathe([[.36, .5], [.36, .82]], 32), M.nickel));
  g.add(mesh(lathe([[.50, .66], [.585, .67], [.60, .70], [.60, 1.66], [.585, 1.73], [.53, 1.785], [.46, 1.79], [.36, 1.765], [.18, 1.745], [0, 1.74]], 64, .75), M.red)); return g;
}
function flutes(r, deep, n, wide) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = Math.PI / n; for (let k = 0; k < 5; k++) { const q = -1 + wide + (2 - 2 * wide) * k / 4; p.push([a + w * q, r]); } p.push([a + w * (1 - wide * .55), r - deep], [a + w * (1 + wide * .55), r - deep]); } return new THREE.Shape(p.map(([a, q]) => new THREE.Vector2(q * Math.cos(a), q * Math.sin(a)))); }
function knob() { // turned aluminium, fluted, on a black nut
  const g = new THREE.Group(), r = .74; g.add(mesh(slab(hex(.60, THREE.Shape), .02, .24, .03, 2, 2), M.blackTurned), mesh(lathe([[.34, .2], [.34, .6]], 32), M.nickel));
  g.add(mesh(lathe([[.40, .46], [r - .03, .46], [r, .49], [r, .66], [r - .02, .68]], 72, .4), M.knob), mesh(slab(flutes(r, .055, 14, .16), .67, 2.12, .012, 1, 2), M.knob), mesh(lathe([[r - .02, 2.11], [r, 2.13], [r, 2.30], [r - .06, 2.37], [r - .10, 2.38], [0, 2.38]], 96, .35), M.knob));
  g.add(box(.045, .30, .012, M.plastic, 0, .52, 2.382, .004)); return g;
}
function blackKnob() { // soft black, deep flutes, sitting on a taped collar
  const g = new THREE.Group(), m = material({ albedo: [.013, .013, .014], rough: .40, coat: .45, coatRough: .20 }); g.add(mesh(lathe([[.74, .02], [.76, .06], [.76, .70], [.72, .74], [.4, .74]], 48), material({ albedo: [.20, .125, .125], rough: .85 })));
  g.add(mesh(slab(flutes(.80, .13, 12, .34), .74, 2.30, .07, 3, 2), m), mesh(lathe([[.62, 2.28], [.60, 2.34], [.50, 2.37], [0, 2.375]], 48, .8), m)); return g;
}

export async function buildWheel(breathe) {
  const root = new THREE.Group(), front = new THREE.Group(), rear = new THREE.Group(); root.add(rear, front); const shade = { value: 1 };

  // --- front: carbon plate, controls, grips. This is what lifts away.
  const plate = outline(PLATE); for (const h of [UPPER, flip(UPPER), LOWER, flip(LOWER)]) plate.holes.push(outline(h, THREE.Path));
  const wrap = await param(gripAt, 300, 96, breathe); front.add(mesh(slab(plate, -.32, 0, .035, 3, 14), M.carbon({ opt: [0, 0, 0, 1] })), grip(1, wrap), grip(-1, wrap)); await breathe();
  const put = async (list, make, turn = 0) => { const made = []; for (const [i, [x, y]] of list.entries()) { const o = make(); o.position.set(x, y, 0); o.rotation.z = turn * (i * 2.1 + .5); front.add(o); made.push(o); await breathe(); } return made; };
  await put(BUTTONS, button, .5); await put(BLACKS, blackKnob, 1); await put(BOLTS, buttonHead, 1); const knobs = await put(KNOBS, knob, 0); knobs[0].rotation.z = -.55; knobs[1].rotation.z = -1.0; knobs[2].rotation.z = 1.2;
  // undersides of the controls, seen once the plate is off
  for (const [x, y] of [...KNOBS, ...BLACKS]) front.add(box(1.2, 1.2, .65, M.plastic, x, y, -.66, .05));
  for (const [x, y] of BUTTONS) front.add(mesh(lathe([[0, -1.25], [.42, -1.25], [.45, -1.2], [.45, -.32]], 32), M.plastic, x, y), box(.08, .3, .3, M.gold, x - .15, y, -1.36, .01), box(.08, .3, .3, M.gold, x + .15, y, -1.36, .01));
  front.add(box(9.4, 1.4, .16, material({ albedo: [.012, .012, .014], rough: .4, coat: .6, coatRough: .12 }), 0, -2.4, -.60)); for (const s of [-1, 1]) front.add(box(1.9, .55, .5, material({ albedo: [.5, .48, .43], rough: .5 }), 3.2 * s, -2.4, -.94));

  await breathe();

  // --- rear: printed housing, hub, paddles
  const wall = outline(BODY); wall.holes.push(outline(shrink(BODY, .26), THREE.Path));
  rear.add(mesh(slab(wall, -4.1, -.36, .05, 2, 12), M.print), mesh(slab(outline(shrink(BODY, .05)), -4.35, -3.9, .10, 3, 12), M.print));
  for (const [x, y] of BOLTS) { const s = circle(.52); s.holes.push(circle(.21, 0, 0, THREE.Path)); rear.add(mesh(slab(s, -4.0, -.42, .03, 1, 24), M.print, x, y), mesh(lathe([[.36, -.52], [.36, -.40], [.21, -.40], [.21, -.9]], 28), M.gold, x, y)); }
  await breathe(); rear.add(mesh(slab(circle(4.0), -5.3, -4.35, .10, 3, 48), M.blackTurned), mesh(lathe([[2.5, -8.0], [2.62, -7.9], [2.62, -5.8], [3.0, -5.3]], 96), M.steel), mesh(lathe([[3.35, -7.7], [3.45, -7.6], [3.45, -6.3], [3.35, -6.2], [2.6, -6.2]], 96), M.blackTurned));
  const lever = mesh(slab(hex(.66, THREE.Shape), 0, 7.0, .10, 3, 2), M.black, 0, -3.4, -6.6); lever.rotation.x = Math.PI / 2 - .06; rear.add(lever); await breathe();     // the quick-release lever, hanging below
  const paddles = [paddle(-1, shade)]; await breathe(); paddles.push(paddle(1, shade)); paddles.forEach((p) => rear.add(p.root)); return { root, front, rear, paddles, shade };
}

const HX = -5.6, HZ = -5.15, SHIFT = [[-5.7, .45, .3], [-7.4, -.35, 1], [-9.8, -.55, 1.2], [-11.2, .5, 1.2], [-11.4, 2.7, 1.4], [-10.3, 4.2, 1.2], [-8.4, 4.3, 1], [-7.0, 3.1, .9], [-5.7, 2.75, .3]], SECOND = [[-5.7, -4.6, .3], [-7.4, -5.9, .9], [-10.1, -6.2, 1.1], [-11.2, -5.0, 1.1], [-11.1, -3.0, 1.1], [-10.2, -2.15, .9], [-7.6, -2.15, .8], [-5.7, -2.7, .3]];
export const SWITCH = new V3(-8.55, 1.55, -3.80);
function paddle(side, shade) { // built for the left; mirrored for the right. Upper blade shifts, lower blade is a second lever
  const root = new THREE.Group(), g = new THREE.Group(), arm = new THREE.Group(); root.add(g); const cf = M.carbon({ opt: [side + 1, 0, 0, 1], uniforms: { uShade: shade } });
  const lever = (pts, y, a) => { a.position.set(HX, 0, HZ); g.add(a); const s = outline(pts.map(([x, q, r]) => [x - HX, q, r]).reverse()); a.add(mesh(slab(s, -.13, .13, .05, 3, 12), cf), box(1.3, 1.7, .24, M.brushed, -.62, y, .24, .05), mesh(new THREE.CylinderGeometry(.36, .36, 1.9, 28), M.alu, 0, y, 0)); for (const q of [-.5, .5]) { const b = bolt(.22, .11, M.steel); b.position.set(-.75, y + q, .36); a.add(b); } };
  lever(SHIFT, 1.55, arm); const low = new THREE.Group(); lever(SECOND, -3.65, low);
  for (const y of [1.55, -3.65]) { g.add(box(1.3, 3.0, .9, M.black, HX + .95, y, HZ, .10)); for (const q of [-1.25, 1.25]) g.add(box(1.3, .5, .9, M.black, HX + .15, y + q, HZ, .08));
    g.add(box(3.0, .8, .28, M.alu, HX - .75, y, HZ - .66, .06), mesh(lathe([[.38, HZ - .52], [.38, HZ - .33], [.34, HZ - .305], [0, HZ - .305]], 36), M.nickel, HX - 1.7, y)); }
  arm.add(mesh(lathe([[0, -.29], [.34, -.29], [.38, -.26], [.38, -.13]], 36), M.nickel, -1.7, 1.55, 0)); // magnets hold it back; pulling breaks them apart
  const sw = new THREE.Group(); sw.position.copy(SWITCH); g.add(sw); sw.add(box(.95, 1.9, .90, material({ albedo: [.018, .018, .020], rough: .4, coat: .3, coatRough: .2 }), 0, 0, 0, .05)); for (const y of [-.55, .55]) { const b = bolt(.17, .08, M.steel); b.position.set(0, y, .45); sw.add(b); }
  const plunger = box(.26, .42, .66, M.red, 0, 0, -.66, .06); sw.add(plunger); g.add(box(1.3, 2.4, .30, M.print, SWITCH.x + .55, SWITCH.y, SWITCH.z + .60, .06), box(.5, .7, .6, M.rubber, -7.42, SWITCH.y - 1.4, -1.5, .12));
  if (side > 0) root.scale.x = -1;
  return { root, set(k) { arm.rotation.y = k * .095; plunger.position.z = -.66 + Math.max(0, k * .095 * 2.95 - .17); } };
}
