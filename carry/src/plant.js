// The plant room the meter hangs in. Only drawn while leaving the chapter. Same units as the meter: 1 = 15 mm, so its pipes are 22 mm copper.
import * as THREE from '../../vendor/three.module.min.js';
import { material as surface } from './materials.js';
import { rounded, slab } from './meter.js';
import { buildChase, run, merge, cyl, CHASE as C, PIPES as P } from './chase.js';

// lit by the plant room's lamp alone, so none of it shows until that comes up
const material = (o) => surface({ ...o, defines: { ...o.defines, PLANT: 1 } });
export const UNIT = .015, SOFFIT = 73, FLOOR = -87;
const MX = (P.flow + P.back) / 2;
export const toUnits = (x, y, z) => [(x - MX) / UNIT, (y - C.bottom) / UNIT + SOFFIT, (z - C.zr) / UNIT - .4];

export async function buildPlant(breathe, wallMat) {
  const root = new THREE.Group(), parts = new Map(), put = (m, ...g) => { if (!parts.has(m)) parts.set(m, []); parts.get(m).push(...g); };
  const copper = material({ albedo: [.80, .37, .22], metal: 1, rough: .2, defines: { CAST: 1 }, grain: .5 }), brass = material({ albedo: [.66, .52, .30], metal: 1, rough: .26, defines: { CAST: 1 }, grain: .6 });
  const enamel = material({ albedo: [.30, .285, .255], rough: .42, coat: .8, coatRough: .09, defines: { CAST: 1 } }), dark = material({ albedo: [.012, .012, .013], rough: .45, coat: .6, coatRough: .12, defines: { CAST: 1 } });
  const red = material({ albedo: [.19, .008, .006], rough: .4, coat: 1, coatRough: .07, defines: { CAST: 1 } }), slabMat = material({ albedo: [.075, .071, .066], rough: .85, defines: { CAST: 1 }, grain: 3 }), white = material({ albedo: [.62, .59, .52], rough: .5 });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), at = (g, x, y, z) => g.translate(x, y, z);
  const pl = (w, h, x, y, z, rx) => new THREE.PlaneGeometry(w, h).rotateX(rx).translate(x, y, z);

  // the wall carries on past the piece the chapter already has; a concrete floor; a slab overhead with the riser cut through it
  put(wallMat, at(new THREE.PlaneGeometry(600, SOFFIT - 60), 0, (SOFFIT + 60) / 2, -3.1), at(new THREE.PlaneGeometry(600, 40), 0, -80, -3.1));
  put(slabMat, pl(600, 300, 0, FLOOR, 146.9, -Math.PI / 2));
  const [hx0, , hz0] = toUnits(C.x0, 0, C.zi), [hx1, , hz1] = toUnits(C.x1, 0, C.zo);
  put(slabMat, pl(300 + hx0, 300, (hx0 - 300) / 2, SOFFIT, 146.9, Math.PI / 2), pl(300 - hx1, 300, (hx1 + 300) / 2, SOFFIT, 146.9, Math.PI / 2), pl(hx1 - hx0, 300 - hz1, (hx0 + hx1) / 2, SOFFIT, (hz1 + 300) / 2, Math.PI / 2));
  await breathe();

  // risers: the meter's black tails, a brass union, then copper to the ceiling
  const pr = P.r / UNIT, Z = -.4, bend = 3;
  for (const x of [-3.6, 3.6]) {
    put(copper, cyl([x, 19.5, Z], [x, SOFFIT + 1, Z], pr));
    const hex = (y, h, r) => { const g = slab(new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3)))), 0, h, .09, 2).rotateX(-Math.PI / 2); return at(g, x, y, Z); };
    put(brass, hex(17.6, 1.5, 1.32), cyl([x, 19.1, Z], [x, 20.1, Z], 1.02), hex(20.1, 1.1, 1.2), hex(27.2, 1, 1.25), cyl([x, 28, Z], [x, 31, Z], 1.12), hex(30.8, 1, 1.25), cyl([x, 29.5, Z], [x, 29.5, Z + 2.2], .5));
    put(red, box(1, 5.4, .28, x, 31.6, Z + 2.2)); // lever valve, open
    for (const y of [36, 56, 68]) put(brass, cyl([x, y, Z], [x, y + .85, Z], 1.0), cyl([x, y + .42, Z], [x, y + .42, -3.1], .24, 12), cyl([x, y + .42, -2.9], [x, y + .42, -3.1], .8));
  }
  const tee = (x, y) => put(copper, cyl([x, y - 1.7, Z], [x, y + 1.7, Z], pr * 1.13), cyl([x, y, Z], [x + (x < 0 ? -1.8 : 1.8), y, Z], pr * 1.13));
  tee(-3.6, 47); tee(3.6, 41);

  // two wall-hung boilers, much too big for the building
  const bw = 46, bh = 64, bd = 22, by = -8;
  for (const s of [-1, 1]) {
    const x = s * 73, top = by + bh / 2, low = by - bh / 2;
    put(enamel, at(slab(rounded(bw, bh, 2.2), 0, bd, .8, 4), x, by, -3)); put(dark, at(slab(rounded(bw - 3, 9.5, .8), 0, .5, .2, 2), x, low + 7.5, bd - 3.1));
    put(brass, cyl([x - s * 15, low + 7.5, bd - 2.8], [x - s * 15, low + 7.5, bd - 1.9], 2.5, 40)); put(white, cyl([x - s * 15, low + 7.5, bd - 2], [x - s * 15, low + 7.5, bd - 1.85], 2.15, 40)); put(dark, box(.16, 1.9, .1, x - s * 15 + .3, low + 8.1, bd - 1.8));
    for (const k of [0, 1]) put(dark, cyl([x - s * (7.5 - k * 5), low + 7.5, bd - 2.8], [x - s * (7.5 - k * 5), low + 7.5, bd - 1.3], 1.15, 32));
    put(dark, cyl([x + s * 8, top - 1, 10], [x + s * 8, SOFFIT, 10], 4.2, 48), cyl([x + s * 8, top - .2, 10], [x + s * 8, top + 1.3, 10], 5.4, 48));
    const hy = s < 0 ? 47 : 41, px = x - s * 12, tail = s * 3.6; // the pipe that ties it to a riser
    put(copper, run([[tail, hy, Z], [px, hy, Z], [px, top - 1, Z]], pr, bend)); put(brass, cyl([px, top - .4, Z], [px, top + 1.2, Z], 1.3));
    for (const q of [.35, .75]) { const cx = tail + (px - tail) * q; put(brass, cyl([cx - .4, hy, Z], [cx + .4, hy, Z], 1.0), cyl([cx, hy, Z], [cx, hy, -3.1], .24, 12), cyl([cx, hy, -2.9], [cx, hy, -3.1], .8)); }
    for (const k of [0, 1]) { put(copper, run([[0, -52 - k * 6, Z], [x - s * (13 - k * 7), -52 - k * 6, Z], [x - s * (13 - k * 7), low + 1, Z]], pr, bend)); put(brass, cyl([x - s * (13 - k * 7), low + .2, Z], [x - s * (13 - k * 7), low - 1.6, Z], 1.3)); }
    await breathe();
  }
  // circulator on the lower run, and the expansion vessel standing under it
  const turned = new THREE.LatheGeometry([[0, 0], [2.6, 0], [2.9, .4], [2.9, 1.6], [2.4, 2.2], [2.4, 5.6], [2.1, 6.1], [0, 6.1]].map((q) => new THREE.Vector2(...q)), 40).rotateX(Math.PI / 2);
  put(red, at(turned, -8, -52, .3)); put(brass, cyl([-11.6, -52, Z], [-10.6, -52, Z], 1.7, 6), cyl([-5.4, -52, Z], [-4.4, -52, Z], 1.7, 6)); put(dark, cyl([-10.6, -52, Z], [-5.4, -52, Z], 1.5));
  const vessel = new THREE.LatheGeometry([[0, -11], [4, -10.6], [8, -8.8], [10, -5.5], [10.3, -.25], [10.6, -.25], [10.6, .25], [10.3, .25], [10, 5.5], [8, 8.8], [4, 10.6], [0, 11]].map((q) => new THREE.Vector2(...q)), 56); // on its feet
  put(red, at(vessel, 16, FLOOR + 14, 9)); put(brass, cyl([16, FLOOR + 24, 9], [16, FLOOR + 26, 9], 1.2)); put(copper, run([[16, FLOOR + 25, 9], [16, FLOOR + 28, 9], [16, FLOOR + 28, Z], [16, -58, Z]], .5, 1.6)); for (const a of [0, 2.1, 4.2]) put(dark, box(1, 4, 1, 16 + Math.cos(a) * 8, FLOOR + 2, 9 + Math.sin(a) * 8));
  // the camera's supply lead reaches a socket on the wall
  put(dark, run([[-3.4, -19.7, 9.88], [-3.7, -25, 9.6], [-6, -33, 5], [-13, -37, -.6], [-18, -34, -1.6]], .16, 6)); put(white, at(slab(rounded(8, 5.6, .5), 0, 1.7, .3, 3), -18, -33, -3.05)); put(dark, box(3.2, 2.6, 1.6, -18, -33.2, -.8));
  await breathe();
  for (const [m, g] of parts) root.add(new THREE.Mesh(merge(g), m));

  const chase = buildChase(8), k = 1 / UNIT; chase.root.scale.setScalar(k); chase.root.position.set(...toUnits(0, 0, 0)); root.add(chase.root);
  root.traverse((o) => { o.frustumCulled = false; }); root.updateMatrixWorld(true);
  return { root, look(p) { chase.eye.value.set(p.x * UNIT + MX, (p.y - SOFFIT) * UNIT + C.bottom, (p.z + .4) * UNIT + C.zr); } };
}
