// A Minibot-style robot, about 17 cm long. +x is forward, the origin is on the ground under the axle.
import { Kit, M, F, V, WIRES, rng, mix, box, cyl, turn, ring, ball, torus, wire, sheet, slab, rrect, poly, hole, slot, screw, nut } from './kit.js';
import { A } from './atlas.js';
export const R = { wheel: 3.25, track: 13.4, reach: 11.6, pitch: 1.75 };
const H = Math.PI / 2;

export function wheel(k, lod = 1, hub = F.yellow) { // axis along z, outer face at +z
  const n = lod ? 48 : 20, tyre = turn([[2.5, -1.3], [2.95, -1.3], [3.12, -1.12], [3.14, 1.12], [2.95, 1.3], [2.5, 1.3]], n);
  k.at([0, 0, 0], [H, 0, 0], () => {
    k.add(tyre, F.rubber);
    if (lod) for (let i = 0; i < 40; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / 40 * Math.PI * 2; k.add(box(.34, .92, .17, .04), F.rubber, [Math.cos(a) * 3.17, s * .56, Math.sin(a) * 3.17], [0, -a + H, 0]); }
    k.add(turn([[2.2, -1.2], [2.52, -1.2], [2.52, 1.24], [2.4, 1.28], [2.24, 1.2], [2.14, .5], [2.14, -1.2]], n), hub);
    k.add(ring(.75, .3, 1.7, 20), hub, [0, .1, 0]); k.add(cyl(.27, 1.5, 12), F.white, [0, .25, 0]); screw(k, [0, 1, 0], null, F.zinc, .8);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.at([0, .05, 0], [0, a, 0], () => { k.add(box(1.7, .3, .62, .1), hub, [1.42, .15, 0]); k.add(box(1.7, .75, .16, .06), hub, [1.42, -.1, 0]); }); }
  });
}

function gearmotor(k, s, lod) { // the yellow TT gear motor
  k.at([0, R.wheel, s * 3.85], null, () => {
    const p = rrect(3.9, 2.24, .5); hole(p, 1.3, .72, .14); hole(p, 1.3, -.72, .14);
    k.add(slab(p, 1.86, .1, 6), F.yellow, [-.7, 0, 0]); k.add(box(.05, 2.26, 1.9, .02), M('#c98f0c', .5), [-.4, 0, 0]);
    k.add(cyl(.42, .3, 18), F.yellow, [0, 0, s * 1.05], [H, 0, 0]); k.add(cyl(.27, 1.2, 14), F.white, [0, 0, s * 1.5], [H, 0, 0]);
    k.add(box(1.2, 2.0, 1.8, .3, 2), F.yellow, [-3, 0, 0]);
    k.add(box(2.1, 2.0, 1.52, .42, 2), F.brushed, [-4.4, 0, 0]); k.add(box(.5, 1.96, 1.5, .3, 2), F.white, [-5.5, 0, 0]); k.add(cyl(.3, .3, 14), F.brass, [-5.85, 0, 0], [0, 0, H]);
    k.add(box(3.6, .12, 1.0, .03), M('#dedcd2', .3), [-3.5, 1.04, 0]); // strap
    for (const y of [-.7, .7]) { k.add(box(.3, .06, .3, .02), F.copper, [-5.7, y, 0]); k.add(ball(.13, 8), F.solder, [-5.82, y, 0]); }
    k.add(cyl(.32, .14, 14), M('#c06a2c', .5), [-6.0, 0, 0], [0, 0, H]);
    screw(k, [-.0, .72, -s * 1.0], [-s * H, 0, 0], F.zinc, .8); screw(k, [0, -.72, -s * 1.0], [-s * H, 0, 0], F.zinc, .8);
  });
}

export const LINE_X = R.reach;
export function lineSensor(k, z, f = F.pcb) { // a single on/off reflective sensor, looking straight down
  k.at([LINE_X, 1.32, z], null, () => {
    k.add(box(3.2, .16, 1.42, .03), f, [-.9, 0, 0]); k.face(A.sense, 1.4, 3.18, [-.9, .083, 0], [0, H, 0], M('#fff', .32));
    k.add(box(.6, .66, 1.04, .05), F.black, [0, -.41, 0]); k.add(box(.68, .16, 1.08, .03), F.black, [0, -.16, 0]); k.add(box(.64, .1, .07, .01), F.blackM, [0, -.7, 0]); for (const q of [-1, 1]) { k.add(box(.2, .5, .09, .02), F.black, [0, -.36, q * .55]); k.add(ring(.3, .24, .14, 20), F.black, [0, -.72, q * .26]); } // reflective sensor housing
    k.add(turn([[0, 0], [.12, -.02], [.2, -.1], [.23, -.24], [.23, -.3]].reverse(), 14), M('#7f95bd', .08), [0, -.76, -.26], [Math.PI, 0, 0], {}); k.add(ball(.2, 12), M('#8ba6d6', .06), [0, -.78, -.26]); k.add(ball(.2, 12), M('#0c0c10', .08), [0, -.78, .26]);
    for (const dz of [-.26, .26]) for (const dx of [-.12, .12]) k.add(cyl(.045, .3, 6), F.tin, [dx, .14, dz]);
    k.add(box(.72, .42, .66, .04), M('#2b63c4', .35), [-1.15, .28, -.28]); k.add(cyl(.2, .1, 12), F.brass, [-1.15, .5, -.28]); // sensitivity trimmer
    k.add(box(.24, .16, .16, .03), F.white, [-.55, .13, .48]);
    for (let i = 0; i < 3; i++) { k.add(box(.27, .22, .25, .02), F.black, [-2.2, .18, (i - 1) * .3]); k.add(box(.9, .06, .06, .01), F.brass, [-2.45, .28, (i - 1) * .3]); k.add(box(1.1, .25, .26, .04), F.blackM, [-3.0, .3, (i - 1) * .3]); }
    k.add(cyl(.17, 1.05, 12), F.brass, [-.1 - 1.5, .6, .0]); screw(k, [-1.6, 1.42, 0], null, F.dark, .7);
  });
}
function tof(k, p, yaw) { k.at(p, [0, yaw, 0], () => { k.at([0, 0, 0], [0, 0, -H], () => { k.add(box(1.5, .14, 2, .04), F.pcbBlack); k.face(A.tof, 2, 1.5, [0, .075, 0], [0, H, 0], M('#fff', .32)); }); k.add(box(.22, .26, .5, .03), M('#101114', .12), [.16, .14, 0]); k.add(cyl(.06, .03, 10), M('#40202a', .05), [.28, .14, -.12], [0, 0, H]); k.add(cyl(.085, .03, 10), M('#1a1015', .05), [.28, .14, .12], [0, 0, H]); for (let i = 0; i < 4; i++) k.add(box(.7, .22, .24, .03), F.blackM, [-.42, -.56, -.45 + i * .3]); }); }
let LOD = 1;
function breadboard(k, w = 8.2, d = 5.4) { k.add(box(w, .85, d, .09), F.white, [0, .42, 0]); k.face(A.bread, w - .06, d - .06, [0, .853, 0]); }
function nano(k, y = 0) {
  k.at([0, y, 0], null, () => {
    k.add(box(4.5, .16, 1.78, .03), F.pcb); k.face(A.nano, 4.5, 1.78, [0, .083, 0], null, M('#fff', .3));
    k.add(box(.72, .12, .72, .02), F.black, [.25, .14, 0], [0, .785, 0]); if (LOD) for (let i = 0; i < 4; i++) k.at([.25, .1, 0], [0, .785 + i * H, 0], () => { for (let j = 0; j < 7; j++) k.add(box(.12, .03, .045, .008), F.tin, [.41, 0, (j - 3) * .09]); });
    k.add(box(.82, .3, .78, .06), F.steel, [-2.08, .22, 0]); k.add(box(.05, .18, .56, .02), F.black, [-2.49, .22, 0]); k.add(box(.3, .16, .3, .03), F.zinc, [1.05, .16, 0]); k.add(cyl(.09, .08, 10), F.white, [1.05, .26, 0]);
    for (const s of [-1, 1]) { k.add(box(3.9, .24, .24, .02), F.black, [0, -.2, s * .76]); if (LOD) for (let i = 0; i < 15; i++) { k.add(box(.06, .3, .06, .01), F.brass, [-1.96 + i * .28, .12, s * .76]); k.add(turn([[.12, 0], [.05, .12]], 8), F.solder, [-1.96 + i * .28, .08, s * .76]); } }
    k.add(box(.12, .08, .08, .02), M('#59e07c', .2, 0, 0, 3), [1.6, .13, .1]);
  });
}
function driver(k) { // L298N motor driver
  k.add(box(4.3, .16, 4.3, .03), F.pcbRed); k.face(A.motor, 4.3, 4.3, [0, .083, 0], null, M('#fff', .32));
  k.at([0, .1, -1.45], null, () => { k.add(box(2.3, .3, 1.5, .03), F.blackM, [0, .15, 0]); for (let i = 0; i < 8; i++) k.add(box(.12, 2.2, 1.5, .03), F.blackM, [-1.09 + i * .312, 1.2, 0]); k.add(box(1.9, 1.5, .4, .04), F.black, [0, 1.0, .96]); if (LOD) for (let i = 0; i < 8; i++) k.add(box(.08, .5, .06, .01), F.tin, [-.8 + i * .23, .3, 1.2]); });
  const term = (p, r, n) => k.at(p, [0, r, 0], () => { k.add(box(n * .5, .95, .75, .04), M('#2f6fc6', .4), [0, .55, 0]); for (let i = 0; i < n; i++) { k.add(cyl(.17, .08, 12), F.zinc, [(i - (n - 1) / 2) * .5, 1.04, 0]); k.add(box(.26, .03, .05, .005), F.dark, [(i - (n - 1) / 2) * .5, 1.09, 0], [0, i * 1.3 + .4, 0]); k.add(box(.3, .3, .06, .01), F.black, [(i - (n - 1) / 2) * .5, .35, .36]); } });
  term([-1.75, 0, .1], -H, 2); term([1.75, 0, .1], H, 2); term([-1.1, 0, 1.75], 0, 3);
  for (const [x, z] of [[-.75, .55], [.95, .5]]) { k.add(cyl(.4, 1.1, 20), M('#23252b', .35), [x, .65, z]); k.add(cyl(.36, .04, 20), F.steel, [x, 1.21, z]); }
  for (let i = 0; i < 6; i++) k.add(box(.06, .7, .06, .01), F.brass, [.35 + i * .27, .45, 1.8]);
}
function battery(k, wrap = true) { // four AA cells in a black holder
  k.add(box(6.2, .3, 6.3, .1), F.blackM, [0, .15, 0]); for (const x of [-3.02, 3.02]) k.add(box(.16, 1.35, 6.3, .05), F.blackM, [x, .67, 0]); for (const z of [-3.1, 3.1]) k.add(box(6.2, .95, .14, .05), F.blackM, [0, .5, z]);
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; k.at([0, .98, -2.28 + i * 1.52], [H, 0, s * H], () => { k.add(turn([[0, -2.5], [.68, -2.5], [.72, -2.45], [.72, 2.32], [.6, 2.42], [.28, 2.42], [.27, 2.56], [0, 2.56]], 24), { ...M('#1b1c1f', .28, .3) }); k.add(turn([[.724, 1], [.724, 2.3]], 24), F.copper); k.add(turn([[0, -2.53], [.6, -2.53], [.68, -2.48]], 20), F.tin); }); }
  if (wrap) k.add(box(1.6, .1, 6.7, .05), M('#26282d', .95, 0, 8), [.3, 1.76, 0]);
}
const dupont = (k, a, b, f, hump = 2, r = .075) => { const m = [mix(a[0], b[0], .5), Math.max(a[1], b[1]) + hump, mix(a[2], b[2], .5)]; k.add(wire([a, [mix(a[0], m[0], .22), mix(a[1], m[1], .75), mix(a[2], m[2], .15)], m, [mix(b[0], m[0], .22), mix(b[1], m[1], .75), mix(b[2], m[2], .15)], b], r, LOD ? 20 : 8, LOD ? 6 : 4), f); k.add(box(.2, .8, .2, .03), F.blackM, a); k.add(box(.2, .8, .2, .03), F.blackM, b); };

// o: stage 0..2 (how finished it is), deck and base finishes, hub colour, seed, lod, front: 'tof' | 'sonar' | 'none'
export function buildRobot(o = {}) {
  const { stage = 2, base = F.ply, deck = 'ply', hub = F.yellow, seed = 1, lod = 1, front = 'tof', wheels = false, bracket = M('#2a62ac', .5, 0, 2), tape = null } = o, k = new Kit(), rnd = rng(seed); LOD = lod;
  // lower plate: tapered nose, slots, cut from 3 mm sheet
  const s = poly([[-7.6, -5.2], [-4.4, -5.2], [-4.2, -5.0], [4.6, -5.0], [6.4, -4.5], [9.3, -3.2], [9.6, -2.8], [9.6, 2.8], [9.3, 3.2], [6.4, 4.5], [4.6, 5.0], [-4.2, 5.0], [-4.4, 5.2], [-7.6, 5.2], [-7.9, 4.9], [-7.9, -4.9]]);
  for (const y of [-2.2, 2.2]) { slot(s, 3.6, y, 3.2, .4); slot(s, -5.4, y, 2.6, .4); } slot(s, .2, 0, 1.4, 3.2, .3); for (const x of [6.6, 8.5]) for (const y of [-2.3, 0, 2.3]) hole(s, x, y, .17); const Y0 = 4.42;
  k.add(sheet(s, .3, .015, lod ? 10 : 4), base, [0, Y0, 0]);
  gearmotor(k, 1, lod); gearmotor(k, -1, lod);
  for (const z of [-2.6, 2.6]) k.add(box(3.2, 2.5, .28, .03), base, [-.7, 3.3, z]);
  // ball caster behind the sensors
  k.add(turn([[0, 0], [1.05, 0], [1.15, -.3], [1.15, -1.5], [.98, -1.8], [.85, -1.8]].reverse(), 24), F.black, [6.6, 2.65, 0]); k.add(ball(.92, 22), F.steel, [6.6, .92, 0]); k.add(box(1.3, .2, 4.3, .08), F.black, [6.6, 2.7, 0]);
  for (const z of [-1.8, 1.8]) { k.add(cyl(.24, 1.6, 6), F.brass, [6.6, 3.6, z]); screw(k, [6.6, Y0 + .3, z]); }
  // sensor bar: a printed bracket reaching forward and down
  if (stage > 0) {
    const br = rrect(1.7, 5.3, .5); for (let i = -1; i <= 1; i++) hole(br, .1, i * R.pitch + .85 * (i < 0 ? 1 : i > 0 ? -1 : 9), .22); k.add(sheet(rrect(1.7, 5.3, .5), .32, .05), bracket, [10.1, 2.9, 0]); k.add(box(2.6, .3, 2.6, .1), bracket, [8.3, 4.24, 0]); for (const z of [-.8, .8]) screw(k, [8.0, 4.06, z], [Math.PI, 0, 0], F.zinc, .8); for (const z of [-1, 1]) k.at([9.8, 3.55, z * .98], null, () => k.add(slab(poly([[-1.6, .78], [-.1, .78], [.7, -.4], [-.4, -.4]]), .26, .04), bracket));
    for (let i = -1; i <= 1; i++) { lineSensor(k, i * R.pitch); k.add(cyl(.22, .5, 14), bracket, [10.1, 2.7, i * R.pitch]); }
  }
  if (stage > 1 || (stage > 0 && rnd() > .4)) k.at([-1.4, Y0 + .3, 0], null, () => battery(k, stage > 1));
  // standoffs and top deck
  const Y1 = 7.9, posts = [[-7, -4.3], [-7, 4.3], [4.6, -4.2], [4.6, 4.2]];
  if (stage > 0) for (const [x, z] of posts) { k.add(cyl(.29, 3.2, 6, .03), F.brass, [x, Y0 + 1.9, z]); screw(k, [x, stage > 1 ? Y1 + .3 : Y0 + 3.48, z], null, F.dark); k.add(turn([[0, 0], [.28, 0], [.28, -.16], [0, -.2]].reverse(), 12), F.dark, [x, Y0, z]); }
  if (stage > 1) {
    const t = poly([[-7.4, -4.9], [4.3, -4.9], [5.6, -3.7], [5.6, 3.7], [4.3, 4.9], [-7.4, 4.9], [-7.8, 4.5], [-7.8, -4.5]]); slot(t, 4.75, 0, .5, 4.6); slot(t, -1.9, 0, .7, 3, .3);
    deck === 'ply' ? k.add(sheet(t, .3, .015, lod ? 10 : 4), base, [0, Y1, 0]) : k.add(sheet(t, .3, .02, 6), deck, [0, Y1, 0], null, { clear: true });
    k.at([1.2, Y1 + .3, 0], [0, H, 0], () => { breadboard(k, 8.2, 5.4); k.at([-.2, 0, .3], null, () => nano(k, 1.3)); });
    k.at([-5.2, Y1 + .75, .1], [0, -H, 0], () => { driver(k); for (const x of [-1.8, 1.8]) for (const z of [-1.8, 1.8]) { k.add(cyl(.2, .5, 8), F.white, [x, -.3, z]); screw(k, [x, .08, z], null, F.zinc, .6); } });
    // power switch, tape label
    k.add(box(1.3, .7, .8, .08), F.black, [-6.9, Y0 + .7, -4.3]); k.add(box(.6, .26, .45, .06), F.red, [-6.9, Y0 + 1.15, -4.3], [0, 0, .18]);
    if (tape) k.at([-1.6, Y1 - 1.15, 4.0], [H, 0, 0], () => k.face(A[tape], 4.4, 1.05, [0, .56, 0], null, M('#fff', .8)));
    const bb = Y1 + 1.35, out = Y1 + 1.7;
    // sensor leads: up through the slot to the breadboard, three per sensor
    for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) { const z = i * R.pitch + (j - 1) * .3, c = WIRES[[2, 1, 0][j]], z2 = i * 1.5 + (j - 1) * .5, e = [3.2 + (j % 2) * .3, bb + .3, z2]; k.add(wire([[LINE_X - 3.5, 1.62, z], [LINE_X - 4.4, 1.75, z * .95], [LINE_X - 4.5 + rnd() * .3, 3.2, z * .7 + rnd() * .3], [6.15 + rnd() * .5, 5.6, z * .34 + rnd() * .35], [6.3 + rnd() * .9, 8.2 + rnd() * .8, z * .5 + (rnd() - .5) * .9], [5.0 + rnd() * .8, out + .3 + rnd() * 2.1, z2 + (rnd() - .5) * 1.1], e], .075, LOD ? 30 : 10, LOD ? 7 : 4), c); k.add(box(.2, .75, .2, .03), F.blackM, e); }
    // logic jumpers and motor leads
    for (let i = 0; i < 6; i++) dupont(k, [-3.0, Y1 + 1.35, -1.75 + i * .27], [-.5 + (i % 3) * .3, bb + .3, -2.2 + i * .35], WIRES[[3, 4, 6, 7, 5, 2][i]], .7 + rnd() * 1.5);
    dupont(k, [.2, bb + .3, 3.3], [3.6, bb + .3, 3.5], WIRES[0], .5); dupont(k, [.6, bb + .3, -3.6], [2.6, bb + .3, -3.3], WIRES[1], .5);
    for (const sd of [-1, 1]) for (let j = 0; j < 2; j++) k.add(wire([[-5.8, 3.25 + (j ? .7 : -.7), sd * 3.85], [-7.4, 3.6 + j * .5, sd * (4.1 + j * .3)], [-8.6 - j * .2, 6, sd * (4.6 + j * .15)], [-8.1, 9, sd * (4.1 + j * .2)], [-6.6 + j * .2, 9.6, sd * (3.2 - j * .1)], [-5.4 + j * .5, Y1 + 1.15, sd * 2.4]], .085, LOD ? 24 : 10, LOD ? 6 : 4), WIRES[j ? 0 : 1]);
    for (let j = 0; j < 2; j++) k.add(wire([[-4.2, Y0 + 1.1, -3.1 + j * .3], [-6.2, Y0 + 1.7, -3.2 + j * .2], [-8.5, 7.4, -1.4 + j * .3], [-8.2, 9.3, -.9 + j * .4], [-7.4, Y1 + 1.1, -.9 + j * .5]], .09, 24), WIRES[j ? 0 : 1]);
    k.add(torus(.3, .05, 14, 6), F.white, [6.15, 6.9, 0], [0, 0, 0], { s: [1.5, 1.2, 3.6] }); // cable tie round the loom
    if (front === 'tof') { k.add(box(.3, 1.1, 8.2, .05), base, [5.75, Y1 + .4, 0]); tof(k, [6.05, Y1 + .55, 3.2], -.42); tof(k, [6.05, Y1 + .55, -3.2], .42);
      for (const sd of [-1, 1]) for (let j = 0; j < 4; j++) k.add(wire([[5.4, Y1 + .1, sd * 3.2 - .45 + j * .3], [4.9, Y1 + .9 + j * .15, sd * 3.1 - .2 + j * .15], [4.3, Y1 + 2 + rnd() * .5, sd * (2.9 + rnd() * .4)], [3.4, bb + .4, sd * (2.4 + j * .25)]], .06, 16), WIRES[[0, 1, 4, 3][j]]); }
    if (front === 'sonar') k.at([6.0, Y1 + 1.3, 0], null, () => { k.add(box(.16, 2, 4.5, .04), F.pcb); for (const z of [-1.3, 1.3]) { k.at([.65, 0, z], [0, 0, -H], () => { k.add(turn([[0, .4], [.62, .4], [.62, .6], [.8, .6], [.8, -.6]].reverse(), 24), F.steel); k.add(cyl(.6, .06, 20), F.dark, [0, .42, 0]); }); } });
    // receiver and aerial
    k.at([-2.2, Y1 + .55, -4.0], null, () => { k.add(box(1.8, .4, 1.1, .1), M('#24262a', .5)); k.add(wire([[-.8, .1, 0], [-2.4, 1.2, -.3], [-3.2, 4.4, -.7], [-3.1, 7.2, -1]], .06, 20), F.black); k.add(cyl(.12, 1.8, 8), M('#e4e2da', .5), [-3.1, 7.6, -1.02], [.1, 0, 0]); });
  } else if (stage === 1) for (let i = 0; i < 6; i++) k.add(wire([[-5, 5 + i * .1, -2 + i * .8], [-7 - rnd() * 3, 6 + rnd() * 3, -3 + i * 1.1], [-9 - rnd() * 3, 3, -5 + i * 2], [-10 - rnd() * 4, .2, -6 + i * 2.4]], .08, 20), WIRES[i]);
  if (wheels) for (const sd of [-1, 1]) if (!(stage === 0 && rnd() > .6)) k.at([0, R.wheel, sd * R.track / 2], [0, sd < 0 ? Math.PI : 0, 0], () => wheel(k, lod, hub));
  return k;
}
