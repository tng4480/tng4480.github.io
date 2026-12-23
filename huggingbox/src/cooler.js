// A single-tower cooler: five U-shaped heat pipes, 41 black fins, a satin aluminium cap.
import { THREE, V3, mat, many, mesh, slab, block, lathe, rounded, creased } from './kit.js';

const PIPES = [[-1.36, 5.0, -1.55], [-.68, 3.35, 1.45], [0, 4.55, 0], [.68, 3.35, -1.45], [1.36, 5.0, 1.55]]; // [z in the base, x of the legs, z of the legs]
export const FIN0 = 5.35, PITCH = .24, FINS = 40, TOP = FIN0 + PITCH * FINS;

function finShape() { // serrated leading edge, scooped flanks
  const pts = [], X = 6, Z = 2.6;
  for (let i = 0; i <= 12; i++) { const x = -X + .55 + (2 * X - 1.1) * i / 12, z = Z - (i % 2 ? .34 : 0) - .38 * Math.exp(-((x / 2.1) ** 2)); pts.push([x, z]); }
  const right = [[X - .12, Z - .7], [X, Z - .95], [X - .32, .75], [X - .32, -.75], [X, -Z + .95], [X - .12, -Z + .7]];
  const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach((p) => s.lineTo(...p)); right.forEach((p) => s.lineTo(...p));
  [...pts].reverse().forEach(([x, z]) => s.lineTo(x, -z)); [...right].reverse().forEach(([x, z]) => s.lineTo(-x, z)); s.closePath(); return s;
}
class U extends THREE.Curve {
  constructor([zb, xl, zl]) { super();
    const y0 = 1.42, side = (k) => new THREE.CubicBezierCurve3(new V3(k * 1.9, y0, zb), new V3(k * (xl + .15), y0 - .02, zb), new V3(k * xl, y0 + .75, zl), new V3(k * xl, 4.7, zl));
    const pts = [new V3(xl, TOP + .2, zl)]; for (let y = TOP - 1; y > 5; y -= 1.4) pts.push(new V3(xl, y, zl));
    pts.push(...side(1).getPoints(40).reverse(), ...[1.2, .4, -.4, -1.2].map((x) => new V3(x, y0, zb)), ...side(-1).getPoints(40)); for (let y = 5.6; y < TOP; y += 1.4) pts.push(new V3(-xl, y, zl)); pts.push(new V3(-xl, TOP + .2, zl));
    this.p = pts; const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + pts[i].distanceTo(pts[i - 1])); this.d = d; }
  at(l) { const { d, p } = this; let i = 0; while (i < d.length - 2 && l > d[i + 1]) i++; return new V3().lerpVectors(p[i], p[i + 1], Math.min(1, Math.max(0, (l - d[i]) / (d[i + 1] - d[i])))); }
  getPoint(t) { const L = this.d.at(-1), l = t * L, o = new V3(); let w = 0; for (let k = -3; k <= 3; k++) { const g = Math.exp(-k * k / 5); o.addScaledVector(this.at(Math.min(L, Math.max(0, l + k * .09))), g); w += g; } return o.multiplyScalar(1 / w); }
  getPointAt(t) { return this.getPoint(t); }
  getTangentAt(t) { return this.getPoint(Math.min(1, t + .001)).sub(this.getPoint(Math.max(0, t - .001))).normalize(); }
}

export function buildCooler() {
  const root = new THREE.Group();
  const fin = mat({ albedo: [.040, .041, .045], metal: .0, rough: .36, coat: .9, coatRough: .13, is: 'FIN', opt: [6, 2.6, 0, 0] });
  const alu = mat({ albedo: [.66, .665, .67], metal: 1, rough: .34, is: 'BRUSHED', opt: [1, 0, 0, 2], grain: .8 });
  const satin = mat({ albedo: [.60, .605, .61], metal: 1, rough: .46, is: 'SATIN' });
  const nickel = (i) => mat({ albedo: [.80, .765, .71], metal: 1, rough: .21, is: 'PIPE', opt: [i, 0, 0, 0] });
  const steel = mat({ albedo: [.62, .60, .57], metal: 1, rough: .26 }), dark = mat({ albedo: [.03, .03, .032], rough: .42, coat: .6, coatRough: .12, is: 'SATIN', grain: .4 });

  const sheet = slab(finShape(), 0, .05, .008, 1, 1).rotateX(-Math.PI / 2);
  root.add(many(sheet, fin, Array.from({ length: FINS }, (_, i) => [0, FIN0 + i * PITCH, 0, 0])));
  // interlocking tabs that hold the sheets apart, folded from each edge
  const tab = new THREE.BoxGeometry(.22, PITCH - .05, .035), tabs = [];
  for (let i = 0; i < FINS - 1; i++) for (const x of [-4.55, 4.55]) for (const z of [-2.36, 2.36]) tabs.push([x, FIN0 + i * PITCH + .145, z, 0]);
  root.add(many(tab, fin, tabs));
  // cap
  const cap = finShape(); root.add(mesh(slab(cap, 0, .36, .05, 3, 4).rotateX(-Math.PI / 2), alu, 0, TOP - .03, 0));
  const ring = lathe([[.31, 0], [.43, 0], [.45, .03], [.45, .10], [.42, .13], [.33, .13], [.31, .10]], 40), end = lathe([[.0, .52], [.10, .51], [.20, .44], [.275, .28], [.30, .1], [.30, -.5]].reverse(), 40);
  const collar = lathe([[.30, -.30], [.335, -.30], [.345, -.27], [.345, 0], [.42, .03]], 36);
  PIPES.forEach((p, i) => {
    const c = new U(p); root.add(mesh(new THREE.TubeGeometry(c, 420, .3, 28), nickel(i)));
    for (const s of [-1, 1]) root.add(mesh(ring, steel, s * p[1], TOP + .32, p[2]), mesh(end, nickel(i + 5), s * p[1], TOP + .22, p[2]), mesh(collar, steel, s * p[1], FIN0, p[2]));
  });
  // base: plate the pipes are soldered into, a milled block above, the bar and its sprung screws
  root.add(mesh(block(4.1, .56, 4.1, { r: .18, bevel: .035 }), nickelPlate(), 0, .86, 0));
  root.add(mesh(block(3.9, .95, 3.9, { r: .22, bevel: .07, seg: 4 }), satin, 0, 1.44, 0));
  const slots = []; for (let i = -4; i <= 4; i++) slots.push([i * .36, 2.38, 0, 0]); root.add(many(block(.19, .34, 3.5, { r: .05, bevel: .03 }), satin, slots));
  const bar = new THREE.Shape(); const B = [[-.42, 0], [-.42, 4.2], [-.62, 4.6], [-.62, 5.1], [.62, 5.1], [.62, 4.6], [.42, 4.2], [.42, 0]]; B.forEach((q, i) => (i ? bar.lineTo(...q) : bar.moveTo(...q))); [...B].reverse().forEach(([x, y]) => bar.lineTo(x, -y)); bar.closePath();
  root.add(mesh(slab(bar, 0, .22, .03, 2, 2).rotateX(-Math.PI / 2), dark, 0, 2.62, 0));
  const spring = []; class H extends THREE.Curve { getPoint(t) { const a = t * 6.283 * 6; return new V3(Math.cos(a) * .27, t * 1.25, Math.sin(a) * .27); } }
  const coil = new THREE.TubeGeometry(new H(), 220, .035, 8);
  const head = lathe([[0, .20], [.10, .20], [.12, .28], [.33, .28], [.37, .24], [.37, .04], [.34, 0], [.12, 0], [.12, -2.4]].reverse(), 40);
  for (const z of [-4.75, 4.75]) root.add(mesh(coil, steel, 0, 1.36, z), mesh(head, steel, 0, 2.84, z), mesh(lathe([[.30, 0], [.30, .9], [.26, .96], [0, .96]], 6), steel, 0, .1, z));
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return root;
}
const nickelPlate = () => mat({ albedo: [.78, .74, .68], metal: 1, rough: .24, is: 'BRUSHED', opt: [1, 0, 0, 5], grain: .35 });
