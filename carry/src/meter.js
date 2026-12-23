import * as THREE from '../../vendor/three.module.min.js';
import { drumMaterial, material, nickel, glassMaterial, numerals, scuffs } from './materials.js';
import { DRUMS, STEP, positions } from './register.js';

export const R = 1.7, HALF = 0.385, CELL = R * STEP, GLASS_Z = 2.15;
const M = 0.15;                              // gear module: 20-tooth rings, 8-tooth pinions
const PSI = -58 * Math.PI / 180;             // where the pinion shaft sits, measured down from the front
const C = 14 * M;                            // shaft to axle
export const PINION = [C * Math.sin(PSI), C * Math.cos(PSI)];
const deg = Math.PI / 180;
export const drumX = (i) => i - (DRUMS - 1) / 2;

// Shapes are drawn with angle measured from the viewer (z) upwards (y), then extruded along the axle.
const toAxle = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
function extrude(shape, x0, x1, bevel = 0.009, seg = 2) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 40 });
  g.translate(0, 0, -(x1 - bevel)); g.applyMatrix4(toAxle); return creased(g);
}
function creased(g, a = 0.55) { // smooth along curves, crisp at machined edges
  const p = g.attributes.position, n = p.count, fn = [], key = new Map(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e = new THREE.Vector3();
  const id = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < n; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, i + k)); const f = new THREE.Vector3().subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])); const u = f.clone().normalize(); for (let k = 0; k < 3; k++) { fn[i + k] = [f, u]; const s = id(i + k); (key.get(s) || key.set(s, []).get(s)).push(i + k); } }
  const out = new Float32Array(n * 3), c = Math.cos(a), s = new THREE.Vector3();
  for (const list of key.values()) for (const i of list) { s.set(0, 0, 0); for (const j of list) if (fn[i][1].dot(fn[j][1]) > c) s.add(fn[j][0]); s.normalize(); s.toArray(out, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
export { creased };
const polar = (pts) => new THREE.Shape(pts.map(([a, r]) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))));

function tooth(a, N, k = 1) { // one tooth, angle ascending
  const p = Math.PI / N, rp = N * M / 2, slim = N < 12;
  const f = slim ? [[-1.28, .56], [-.7, .60], [0, .455], [.5, .33], [.86, .17], [.97, .07]] : [[-1.2, .72], [-.5, .57], [0, .455], [.5, .335], [.9, .20], [1, .12]];
  const side = f.map(([h, w]) => [w * p * k, rp + h * M * (h > 0 ? .97 : 1)]);
  return [...side.map(([w, r]) => [a - w, r]), ...side.reverse().map(([w, r]) => [a + w, r])];
}
const gear = (N, a0) => polar(Array.from({ length: N }, (_, i) => tooth(a0 + i * 2 * Math.PI / N, N)).flat());
function driver() { // a smooth locking rim with a notch and two teeth: it moves the pinion only from 9 to 0
  const rim = 10.3 * M, root = 8.8 * M, t1 = PSI - 9 * deg - 9 * STEP, t2 = t1 - 18 * deg, pts = [];
  const from = t1 + 15 * deg, to = t2 - 15 * deg + 2 * Math.PI;
  for (let i = 0; i <= 160; i++) pts.push([from + (to - from) * i / 160, rim]);
  pts.push([to + 1.5 * deg, root], ...tooth(t2 + 2 * Math.PI, 20, .9), ...tooth(t1 + 2 * Math.PI, 20, .9), [from - 1.5 * deg + 2 * Math.PI, root]);
  return polar(pts);
}
function lathe(pts, seg = 256) { return new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2); }
function drumBody() {
  const b = 0.034, p = [[-HALF, 0.3], [-HALF, R - b - 0.02], [-HALF, R - b - 0.001]];
  for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI / 2; p.push([-HALF + b - b * Math.cos(t), R - b + b * Math.sin(t)]); }
  p.push([-HALF + b + .002, R]);
  const q = p.map(([x, r]) => [-x, r]).reverse(); return lathe([...p, ...q]);
}
export function rounded(w, h, r, x = 0, y = 0) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(x - a + r, y - b); s.lineTo(x + a - r, y - b); s.absarc(x + a - r, y - b + r, r, -Math.PI / 2, 0); s.lineTo(x + a, y + b - r); s.absarc(x + a - r, y + b - r, r, 0, Math.PI / 2); s.lineTo(x - a + r, y + b); s.absarc(x - a + r, y + b - r, r, Math.PI / 2, Math.PI); s.lineTo(x - a, y - b + r); s.absarc(x - a + r, y - b + r, r, Math.PI, Math.PI * 1.5); return s; }
export function slab(shape, z0, z1, bevel = 0.05, seg = 4) { const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 28 }); g.translate(0, 0, z0 + bevel); return creased(g, .5); }

export function screw(r = 0.26, turn = 0.4) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); const w = r * .13; // a slotted head, cut as two half discs over a base
  for (const k of [0, 1]) { const h = new THREE.Shape(); const a0 = Math.asin(w / r); h.absarc(0, 0, r, a0, Math.PI - a0); const m = new THREE.Mesh(slab(h, 0.02, 0.15, 0.022, 3), screw.top); m.rotation.z = k * Math.PI; g.add(m); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * .99, r * 1.02, .05, 48).rotateX(Math.PI / 2), screw.dark); base.position.z = .03; g.add(base);
  g.rotation.z = turn; return g;
}

export async function buildMeter(breathe) {
  const root = new THREE.Group(), drums = [], pinions = [];
  const tile = 0.76, sdf = await numerals(CELL, tile, 0.80, breathe);
  const body = drumBody(), ring = extrude(gear(20, PSI + 9 * deg), HALF - .002, HALF + .100), drive = extrude(driver(), -HALF - .100, -HALF + .002);
  await breathe();
  for (let i = 0; i < DRUMS; i++) {
    const g = new THREE.Group(), red = i === DRUMS - 1;
    const mat = drumMaterial({ albedo: red ? [0.125, 0.0024, 0.0020] : [0.0026, 0.0024, 0.0023], sdf, id: i, R, cell: CELL, tile, half: HALF });
    g.add(new THREE.Mesh(body, mat));
    if (!red) g.add(new THREE.Mesh(ring, nickel(i)));
    if (i > 0) g.add(new THREE.Mesh(drive, nickel(i + 10)));
    g.position.x = drumX(i); g.userData.mat = mat; root.add(g); drums.push(g);
  }
  const long = new THREE.Shape(polar(Array.from({ length: 4 }, (_, i) => { const a = i * 90 * deg; const r = 2.95 * M; return [...tooth(a, 8), [a + 35 * deg, r], [a + 45 * deg, r], [a + 55 * deg, r]]; }).flat()).getPoints());
  const p1 = extrude(gear(8, 0), -.106, -.004, .008), p2 = extrude(long, -.004, .106, .008);
  for (let i = 0; i < DRUMS - 1; i++) {
    const g = new THREE.Group(), n = nickel(i + 20, { opt: [i + 20, PINION[0], PINION[1], 0], albedo: [.72, .64, .52] });
    g.add(new THREE.Mesh(p1, n), new THREE.Mesh(p2, n));
    g.position.set(drumX(i) + .5, PINION[0], PINION[1]); root.add(g); pinions.push(g);
  }
  const steel = nickel(40, { grain: .6 }), shaft = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 7, 48).rotateZ(Math.PI / 2), nickel(41, { opt: [41, PINION[0], PINION[1], 0], grain: .22 }));
  shaft.position.set(0, ...PINION); root.add(shaft);
  root.add(new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 7.2, 64).rotateZ(Math.PI / 2), steel));

  await breathe();

  // side plates carrying both shafts
  const plate = material({ albedo: [.52, .485, .43], metal: 1, rough: .3, defines: { BRUSHED: 1 } });
  screw.top = nickel(50, { grain: .5, rough: .22 }); screw.dark = material({ albedo: [.01, .01, .01], rough: .6 });
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(-1.6, 1.4); sh.lineTo(1.2, 1.4); sh.quadraticCurveTo(1.92, 1.3, 1.92, .6); sh.lineTo(1.92, -2.1); sh.quadraticCurveTo(1.92, -2.25, 1.75, -2.25); sh.lineTo(-1.6, -2.25);
    const m = new THREE.Mesh(extrude(sh, s * 3.27 - .08, s * 3.27 + .08, .02, 3), plate); root.add(m);
  }

  await breathe();

  // case
  const enamel = material({ albedo: [.0040, .0038, .0037], rough: .4, coat: 1, coatRough: .035, defines: { CAST: 1 } });
  const outer = rounded(11.6, 8.0, 1.15, 0, -.55), hole = rounded(7.62, 4.72, .42); outer.holes.push(new THREE.Path(hole.getPoints(20)));
  root.add(new THREE.Mesh(slab(outer, 1.96, 2.42, .11, 7), enamel));
  const wall = rounded(11.2, 7.6, 1.0, 0, -.55); wall.holes.push(new THREE.Path(rounded(10.4, 6.8, .7, 0, -.55).getPoints(16)));
  root.add(new THREE.Mesh(slab(wall, -2.7, 1.99, .02), enamel));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 7.2), material({ albedo: [.012, .012, .012], rough: .7 })); back.position.set(0, -.55, -2.5); root.add(back);
  const bz = rounded(8.02, 5.12, .60); bz.holes.push(new THREE.Path(rounded(7.50, 4.60, .36).getPoints(20)));
  const bezel = new THREE.Mesh(slab(bz, 2.36, 2.56, .055, 5), material({ albedo: [.70, .655, .585], metal: 1, rough: .16, defines: { CAST: 1 }, grain: .15 })); root.add(bezel);
  [[-5.05, 2.7, .5], [5.05, 2.7, 1.9], [-5.05, -3.8, 2.6], [5.05, -3.8, .15]].forEach(([x, y, t]) => { const s = screw(.27, t); s.position.set(x, y, 2.41); root.add(s); });
  await breathe();
  // pipework
  const pipe = material({ albedo: [.016, .016, .016], rough: .42, coat: .7, coatRough: .12, defines: { CAST: 1 } }), brass = material({ albedo: [.66, .61, .54], metal: 1, rough: .26, defines: { CAST: 1 }, grain: .5 });
  for (const x of [-3.6, 3.6]) {
    const hex = new THREE.Shape(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(1.18 * Math.cos(i * Math.PI / 3), 1.18 * Math.sin(i * Math.PI / 3))));
    const nut = new THREE.Mesh(slab(hex, 0, .95, .09, 4).rotateX(-Math.PI / 2), brass); nut.position.set(x, 3.55, -.4); root.add(nut);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(.98, 1.04, .3, 64), brass); collar.position.set(x, 3.4, -.4); root.add(collar);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, 16, 64), pipe); p.position.set(x, 12.4, -.4); p.userData.noCast = true; root.add(p);
  }

  await breathe();
  const [sc, di] = scuffs();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(7.7, 4.8), glassMaterial(sc, di)); glass.position.z = GLASS_Z; glass.renderOrder = 10; glass.userData.noShadow = true; root.add(glass);
  root.updateMatrixWorld(true);

  const m4 = new THREE.Matrix4();
  function set(tenths) {
    positions(tenths).forEach((p, i) => {
      const a = -(p % 10) * STEP; drums[i].rotation.x = a; drums[i].userData.mat.uniforms.uRot.value.setFromMatrix4(m4.makeRotationX(a));
      if (i < DRUMS - 1) pinions[i].rotation.x = (p % 4) * Math.PI / 2 - PSI - Math.PI + Math.PI / 4;
    });
  }
  return { root, set, glass, drums, pinions };
}
