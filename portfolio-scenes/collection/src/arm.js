import * as THREE from '../../vendor/three.module.min.js';
import { M } from './materials.js';
import { cyl, lathe, rbox, at, Kit } from './geometry.js';
import { fk } from './kinematics.js';
const Q = Math.PI / 2;
export async function loadShells(url) {
  const b = await (await fetch(url)).arrayBuffer(), l = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), o = 4 + l;
  return head.map((h) => { const g = new THREE.BufferGeometry(), p = new Float32Array(h.nv * 3), q = new Int16Array(b, o + h.p, h.nv * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] / 32767 * .4;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o + h.n, h.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(h.nv * 2), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o + h.i, h.ni), 1)); return g; });
}
// Everything below is modelled in the joint frames (z along the axis). Lathe and cylinder geometry has y as its axis: z = turn by +90 about x.
const Z = (g, z = 0, x = 0, y = 0) => at(g, x, y, z, Q);
function cap(k, r, small) { // recessed cover on the outside of a drum, facing +y of the lathe
  const ring = lathe([[r, -.004], [r, .0006], [r - .0012, .0012], [r - .0042, .0012], [r - .0046, -.0022], [r - .0058, -.0022]], small ? 24 : 72), dish = lathe([[r - .0058, -.0022], [r - .0062, .0014], [r - .0075, .0024], [r * .55, .0034], [r * .50, .0026], [r * .46, .0026], [r * .43, .0036], [.0001, .0040]], small ? 24 : 72);
  const bolts = small ? [] : Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2 + .3, b = r * .74; return at(lathe([[.0034, .0], [.0034, .0040], [.0028, .0046], [.0018, .0046], [.0016, .0024], [.0001, .0024]], 14), Math.cos(a) * b, .0002, Math.sin(a) * b); });
  return { ring, dish, bolts };
}
export function buildArm(shells, small = false) {
  const root = new THREE.Group(), links = [], N = small ? 28 : 72; root.rotation.x = -Q; // the arm's z is the room's up
  const kits = Array.from({ length: 8 }, () => new Kit());
  const cover = (i, r, place) => { const c = cap(kits[i], r, small); for (const g of [c.ring]) kits[i].add(M.graphite, place(g)); kits[i].add(M.shell, place(c.dish)); c.bolts.forEach((g) => kits[i].add(M.steel, place(g))); };
  const seam = (i, r, z0, z1, x = 0, y = 0, axis = 'z') => { const h = z1 - z0, g = [at(cyl(r - .0032, h, N)), at(cyl(r - .0012, h * .34, N))], m = [M.rubber, M.shellMetal]; g.forEach((q, a) => kits[i].add(m[a], axis === 'z' ? Z(q, (z0 + z1) / 2, x, y) : at(q, x, (z0 + z1) / 2, y))); };
  // base: bolted foot, connector plate, joint seams
  kits[0].add(M.graphite, at(rbox(.246, .184, .008, .0035), -.042, 0, .0035));
  if (!small) for (const [x, y] of [[-.132, .068], [-.132, -.068], [.048, .068], [.048, -.068]]) kits[0].add(M.graphite, Z(lathe([[.013, .0], [.013, .004], [.0115, .005], [.0001, .005]], 28), .034, x, y).translate(0, 0, .013)).add(M.steel, Z(lathe([[.0082, 0], [.0082, .007], [.0074, .008], [.0044, .008], [.004, .004], [.0001, .004]], 20), .051, x, y));
  if (!small) { kits[0].add(M.graphite, at(rbox(.006, .070, .046, .002), -.1405, 0, .048)); for (const y of [-.018, .014]) kits[0].add(M.steel, at(cyl(.0095, .016, 24), -.149, y, .05, 0, 0, Q)).add(M.rubber, at(cyl(.0065, .040, 20), -.166, y, .05, 0, 0, Q)); }
  seam(1, .0635, -.196, -.186); seam(3, .0615, -.127, -.115); seam(5, .0575, -.265, -.255);
  seam(1, .0675, -.005, .005, 0, 0, 'y'); seam(3, .060, -.005, .005, .0825, 0, 'y'); seam(5, .0445, -.005, .005, 0, 0, 'y');
  cover(1, .0535, (g) => at(g, 0, -.0830, 0, 2 * Q)); cover(2, .0535, (g) => at(g, 0, 0, .0830, Q));
  cover(3, .0470, (g) => at(g, .0825, .0780, 0)); cover(4, .0470, (g) => at(g, 0, 0, .0780, Q));
  cover(5, .0340, (g) => at(g, 0, .0640, 0)); cover(6, .0340, (g) => at(g, 0, 0, .0640, Q));
  cover(6, .0350, (g) => at(g, .088, .0580, 0));
  // wrist and tool flange
  kits[7].add(M.rubber, Z(cyl(.0415, .012, N), .049)).add(M.shellMetal, Z(lathe([[.0001, .052], [.0440, .052], [.0452, .0532], [.0452, .0640], [.0440, .0652], [.0390, .0652], [.0390, .0668], [.0440, .0668], [.0452, .068], [.0452, .0790], [.0400, .0900], [.0400, .0960], [.0001, .0960]], N)))
    .add(M.graphite, Z(lathe([[.0001, .096], [.0385, .096], [.0385, .1075], [.0001, .1075]], N)));
  // gripper: a rail along the underside and two machined jaws with rubber pads
  const hand = new THREE.Group(), hk = new Kit(); hand.position.z = .107;
  hk.add(M.graphite, at(rbox(.030, .186, .006, .002), 0, 0, .0660)).add(M.steel, at(cyl(.0028, .184, 14), -.0085, 0, .0705), at(cyl(.0028, .184, 14), .0085, 0, .0705));
  if (!small) for (const x of [-.0312, .0312]) hk.add(M.graphite, at(rbox(.0016, .058, .016, .0007), x, 0, .040)); hk.into(hand);
  const jaws = [1, -1].map((s) => { const j = new THREE.Group(), k = new Kit();
    k.add(M.shellMetal, at(rbox(.026, .024, .012, .002), 0, s * .0135, .0735)).add(M.graphite, at(rbox(.019, .0085, .030, .002), 0, s * .0082, .0930), at(rbox(.019, .013, .014, .002), 0, s * .0105, .0835)).add(M.rubber, at(rbox(.0165, .0035, .020, .001), 0, s * .0021, .1000));
    if (!small) k.add(M.steel, at(cyl(.0022, .0262, 12), -.007, s * .017, .0735, 0, 0, Q), at(cyl(.0022, .0262, 12), .007, s * .017, .0735, 0, 0, Q)); k.into(j); hand.add(j); return j; });
  for (let i = 0; i < 8; i++) { const g = kits[i].into(new THREE.Group()); g.matrixAutoUpdate = false; if (i < 7) { const m = new THREE.Mesh(shells[i], M.shell); m.castShadow = m.receiveShadow = true; g.add(m); } else g.add(hand); links.push(g); root.add(g); }
  const h = new THREE.Mesh(shells[7], M.shell); h.castShadow = h.receiveShadow = true; hand.add(h);
  const F = fk([0, 0, 0, 0, 0, 0, 0]);
  return { root, links, pose(q, open) { fk(q, F); F.forEach((f, i) => { links[i + 1].matrix.set(f[0], f[3], f[6], f[9], f[1], f[4], f[7], f[10], f[2], f[5], f[8], f[11], 0, 0, 0, 1); links[i + 1].matrixWorldNeedsUpdate = true; }); jaws[0].position.y = open / 2; jaws[1].position.y = -open / 2; } };
}
