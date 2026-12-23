// A long workshop with tall windows: three benches, a whiteboard with a loop of black strip on it, and what people have left out.
import { THREE, Kit, M, F, V, rng, box, cyl, turn, quad, sheet, slab, poly, rrect, slot, wire, screw, WIRES, ball, ring } from './kit.js';
import { A, atlas, boardMap } from './atlas.js';
import { finish, U } from './material.js';
import { buildRobot, wheel, R, LINE_X } from './robot.js';
import * as P from './props.js';
import { buildArm } from './arm.js';
import { N, WIDTH, base, normal } from './drive.js';
const H = Math.PI / 2, DESK = -1.9, FLOOR = -92;
export const STONE = [-152.5, -402, -142, 42], ARM = [-276, -62], RAMP = [-65.6, -80, .26]; // bench x and z; where the arm stands; a strip of ply off the edge of the board
export const SUN = V(-.44, .60, -.67).normalize(), WALL = -182, BOARD = [134, 94];

export async function buildWorld(renderer, small, breathe, joined = false) {
  const an = Math.min(8, renderer.capabilities.getMaxAnisotropy()), map = atlas(an); await breathe();
  const solid = finish(new THREE.MeshStandardMaterial({ vertexColors: true, map })), clear = finish(new THREE.MeshStandardMaterial({ vertexColors: true, map, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'clear'), two = finish(new THREE.MeshStandardMaterial({ vertexColors: true, map, side: THREE.DoubleSide }));
  const scene = new THREE.Scene(), noMirror = [], put = (k, parent = scene, o = {}) => { const g = new THREE.Group(); for (const kind of ['solid', 'clear']) if (k.b[kind].length) { const m = new THREE.Mesh(o.geo?.[kind] || k.mesh(kind), kind === 'clear' ? clear : o.mat || (o.two ? two : solid)); m.castShadow = kind === 'solid' && o.cast !== false; m.receiveShadow = true; if (kind === 'clear') m.renderOrder = 2; g.add(m); } parent.add(g); return g; };

  // ---- the hero robot ----
  const bot = put(buildRobot({ stage: 2, tape: 'tapeA', seed: 5 })), wk = new Kit(); wheel(wk, 1); const wg = { solid: wk.mesh('solid') }, wheels = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(0, R.wheel, s * R.track / 2); const spin = new THREE.Group(); g.add(spin); if (s < 0) g.rotation.y = Math.PI; put(wk, spin, { geo: wg }); bot.add(g); return spin; });
  const leds = [-1, 0, 1].map((k) => { const m = new THREE.Mesh(box(.34, .2, .24, .07), new THREE.MeshStandardMaterial({ color: '#2a0b08', emissive: '#ff1204', emissiveIntensity: 0, roughness: .25 })), b = new THREE.Mesh(box(.26, .17, .17, .05), m.material); m.position.set(LINE_X + .56, 1.47, k * R.pitch + .02); b.position.set(LINE_X - .55, 1.49, k * R.pitch - .45); bot.add(m, b); return m.material; });
  const pads = new Kit(); for (const k of [-1, 0, 1]) pads.add(box(.3, .1, .3, .02), F.pcb, [LINE_X + .56, 1.36, k * R.pitch]); put(pads, bot);

  await breathe();
  // ---- the line: a strip of black rubber lying on the board ----
  const prof = [[-WIDTH / 2, 0], [-WIDTH / 2, .09], [-WIDTH / 2 + .05, .13], [WIDTH / 2 - .05, .13], [WIDTH / 2, .09], [WIDTH / 2, 0]], lg = new THREE.BufferGeometry(), np = prof.length, lp = new Float32Array((N + 1) * np * 3), ln = new Float32Array((N + 1) * np * 3), I = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j; I.push(a, a + 1, a + np, a + 1, a + np + 1, a + np); }
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('normal', new THREE.BufferAttribute(ln, 3)); lg.setIndex(I); const nv = (N + 1) * np, col = new Float32Array(nv * 3), aS = new Float32Array(nv * 4), uv = new Float32Array(nv * 2); const ink = new THREE.Color('#060607'); for (let i = 0; i < nv; i++) { ink.toArray(col, i * 3); aS.set([.82, 0, 9, 0], i * 4); uv.set([.004, .996], i * 2); }
  lg.setAttribute('color', new THREE.BufferAttribute(col, 3)); lg.setAttribute('aS', new THREE.BufferAttribute(aS, 4)); lg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const line = new THREE.Mesh(lg, two); line.receiveShadow = line.castShadow = true; line.frustumCulled = false; scene.add(line);
  function setLine(field) { const q = (i, k) => base[i * 2 + k] + normal[i * 2 + k] * field[i];
    for (let i = 0; i <= N; i++) { const c = i % N, a = (c + 1) % N, b = (c - 1 + N) % N; let tx = q(a, 0) - q(b, 0), tz = q(a, 1) - q(b, 1); const l = Math.hypot(tx, tz); tx /= l; tz /= l; const x = q(c, 0), z = q(c, 1); for (let j = 0; j < np; j++) { const o = (i * np + j) * 3; lp[o] = x - tz * prof[j][0]; lp[o + 1] = prof[j][1]; lp[o + 2] = z + tx * prof[j][0]; const e = j < 2 ? -.9 : j > 3 ? .9 : 0; ln[o] = -tz * e; ln[o + 1] = 1 - Math.abs(e) * .75; ln[o + 2] = tx * e; } }
    lg.attributes.position.needsUpdate = lg.attributes.normal.needsUpdate = true; }

  await breathe();
  // ---- the board ----
  const bk = new Kit(); bk.add(new THREE.PlaneGeometry(BOARD[0] - 2, BOARD[1] - 2).rotateX(-H), M('#ffffff', .3), [0, 0, 0], null, { tex: [0, 0, 1, 1] }); const board = new THREE.Mesh(bk.mesh('solid'), finish(new THREE.MeshStandardMaterial({ vertexColors: true, map: boardMap(an) }), 'board')); board.receiveShadow = true; scene.add(board); noMirror.push(board);
  const fr = new Kit(), al = M('#a6a9ad', .36, 1, 3), [BW, BD] = BOARD; for (const s of [-1, 1]) { fr.add(box(BW, 1.9, 2.2, .3, 2), al, [0, -.75, s * (BD / 2 - .4)]); fr.add(box(2.2, 1.9, BD, .3, 2), al, [s * (BW / 2 - .4), -.75, 0]); for (const t of [-1, 1]) { fr.add(box(4.2, 2.1, 4.2, .7, 2), M('#3a3d42', .5), [s * (BW / 2 - 1.2), -.75, t * (BD / 2 - 1.2)]); } } put(fr);

  await breathe();
  // ---- benches ----
  const bench = (x0, x1, z, d) => { const k = new Kit(), w = x1 - x0; k.add(box(w, 4.2, d, .5, 2), M('#b98a55', .5, 0, 6), [(x0 + x1) / 2, DESK - 2.1, z]); const m = put(k); noMirror.push(m); const l = new Kit(), st = M('#6d7f86', .5); for (let x = x0 + 14; x <= x1 - 10; x += (w - 28) / Math.max(1, Math.round(w / 190))) for (const s of [-1, 1]) { l.add(box(6, 86, 6, .4), st, [x, DESK - 4.2 - 43, z + s * (d / 2 - 9)]); l.add(box(5, 5, d - 18, .4), st, [x, DESK - 9, z]); } l.add(box(w - 24, 6, 3, .3), st, [(x0 + x1) / 2, DESK - 8, z + d / 2 - 9]); l.add(box(w - 24, 6, 3, .3), st, [(x0 + x1) / 2, DESK - 8, z - d / 2 + 9]); l.add(box(w - 24, 2.4, d - 26, .3), M('#b98d5c', .6, 0, 6), [(x0 + x1) / 2, FLOOR + 24, z]); const g = put(l); noMirror.push(g); };
  bench(-150, 560, -6, 128); bench(-60, 560, 186, 116);

  await breathe();
  // past the end of the bench, by the window: the stone bench and the white arm of the next chapter
  { const [x0, x1, z0, z1] = joined ? [-152.5,-402,-173,480] : STONE, w = x0 - x1, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, k = new Kit(), g = M('#24262a', .5); k.add(box(w, 7, d, .6, 2), M('#262825', .4, 0, 10), [x, DESK - 3.5, z]); noMirror.push(put(k, scene, { mat: finish(new THREE.MeshStandardMaterial({ vertexColors: true, map }), 'stone') }));
    const l = new Kit(); for (const s of [-1, 1]) { for (const t of [-1, 1]) l.add(box(7, 84, 7, .4), g, [x + s * (w / 2 - 12), DESK - 49, z + t * (d / 2 - 12)]); l.add(box(7, 6, d - 24, .4), g, [x + s * (w / 2 - 12), DESK - 10, z]); l.add(box(w - 24, 6, 7, .4), g, [x, DESK - 10, z + s * (d / 2 - 12)]); } if (!joined) l.add(box(1, 444, 330, .1), M('#5f6060', .94, 0, 5), [-415.6, 130, -17]); noMirror.push(put(l));
    const r = new Kit(), [a, b, h] = RAMP, L = Math.hypot(a - b, h - DESK); r.add(box(L, .3, 24, .06), F.ply, [(a + b) / 2, (h + DESK) / 2 - .13, -11], [0, 0, Math.atan2(h - DESK, a - b)]); noMirror.push(put(r)); }
  if (!joined) { await breathe(); const ak = new Kit(); ak.at([ARM[0], DESK, ARM[1]], [0, 28 * Math.PI / 180, 0], () => buildArm(ak)); put(ak); }

  await breathe();
  // things on the hero bench, close to the board
  const near = new Kit(), on = (x, z, yaw, fn, s) => near.at([x, DESK, z], [0, yaw, 0], fn, s);
  on(-56, -55.5, .25, () => P.mug(near)); on(-92, -46, .35, () => P.ironStation(near)); on(-80, 34, -.5, () => P.multimeter(near)); on(-88, 8, .3, () => P.notes(near)); on(-28, -57, 0, () => P.solderReel(near)); on(5, -57.5, .5, () => P.driverTool(near, F.red)); on(30, -56, -.35, () => P.driverTool(near, F.blue, 7)); on(-6, 55, .12, () => P.calipers(near)); on(27, 55, 0, () => P.tapeRoll(near)); on(-40, 55, .3, () => P.driverTool(near, F.yellow, 8)); on(52, 54, 0, () => P.scatter(near, 3, 30, 26, 9)); on(-105, -14, 0, () => P.scatter(near, 9, 30, 22, 26)); on(-112, 38, .4, () => P.cableHeap(near, 4, M('#d7d3c6', .5), 8));
  on(88, -44, -.12, () => P.scope(near)); on(-122, -40, 0, () => P.drawers(near, 5, 7)); on(108, -20, -.35, () => P.laptop(near)); on(92, 38, .5, () => { near.face(A.mat, 45, 31, [0, .16, 0], null, M('#fff', .7)); near.add(box(45, .3, 31, .1), M('#28594d', .7), [0, .0, 0]); }); on(52, -58, .1, () => P.mug(near, M('#27507e', .25))); on(-128, 14, -.4, () => P.mug(near, M('#a8412f', .28))); on(122, 40, 1.0, () => P.tapeRoll(near, M('#2b2c2f', .5), 5.5)); on(-60, -57, 0, () => {}); on(158, -52, .2, () => P.lamp(near, M('#c9432e', .32), 2.9));
  P.scatter; put(near);
  const bits = new Kit(); for (const [x, z, s] of [[-57, -22, 2], [54, 30, 5], [-55, 38, 6]]) bits.at([x, .01, z], null, () => P.scatter(bits, s, 7, 9, 12)); bits.at([49, .01, 14], [0, .9, 0], () => P.driverTool(bits, F.yellow, 6)); bits.at([10, .01, -38], [0, .15, 0], () => { bits.add(cyl(.85, 12, 22), F.white, [0, .85, 0], [0, 0, H]); bits.add(cyl(.88, 4, 22), M('#22262b', .35), [5.6, .85, 0], [0, 0, H]); }); put(bits);

  await breathe();
  // the rest of the society's builds, further along and across the aisle
  const far = new Kit(), t = (x, z, yaw, fn, y = DESK, s = 1) => far.at([x, y, z], [0, yaw, 0], fn, s);
  t(158, 24, .35, () => P.quadcopter(far)); t(212, 26, -.8, () => P.combatBot(far)); t(196, -36, -.4, () => P.printedArm(far)); t(258, 34, .2, () => P.openCrate(far, 3)); t(240, -44, 0, () => P.spool(far, M('#d8dad6', .4), .9)); t(241, -44, .4, () => P.spool(far, M('#c23a2c', .4), .6), DESK + 6.5); t(330, -40, 0, () => P.drawers(far, 6, 7)); t(300, 28, .4, () => P.laptop(far)); t(246, 36, 0, () => P.scatter(far, 12, 40, 34, 24)); t(392, 20, -.3, () => P.scope(far)); t(420, -30, .3, () => P.openCrate(far, 8)); t(362, 34, .9, () => P.ironStation(far)); t(470, 10, .2, () => P.laptop(far)); t(148, -50, 0, () => P.mug(far, M('#d8b23e', .3)));
  t(18, 172, -.3, () => P.laptop(far)); t(-24, 158, .5, () => P.openCrate(far, 14, M('#6d8f7c', .5))); t(-46, 186, .3, () => P.mug(far, M('#3b6f62', .3))); t(172, 200, .1, () => P.multimeter(far)); t(262, 166, -.4, () => P.laptop(far)); t(62, 206, 0, () => P.offcut(far, F.ply)); t(156, 150, -1.25, () => P.drawers(far, 4, 4)); t(330, 170, 1.2, () => P.scope(far)); t(400, 190, .3, () => P.openCrate(far, 23)); t(226, 216, .2, () => P.notes(far)); t(96, 146, .4, () => P.spool(far, M('#2f6fb5', .4), .75)); t(60, 146, 0, () => P.solderReel(far)); t(4, 214, .6, () => P.driverTool(far, F.red)); t(108, 206, 0, () => P.scatter(far, 31, 40, 34, 24)); t(-20, 196, 1.1, () => P.tapeRoll(far));
  for (let i = 0; i < 13; i++) for (const z of [-20, 14]) if ((i * 7 + z) % 5) t(-118 + i * 49, z, .05 * ((i % 3) - 1), () => P.crate(far, 34, 20 + (i % 3) * 4, 28, ['tapeG', 'tapeB', 'tapeE', 'tapeC', 'tapeD'][(i + (z > 0)) % 5], [M('#5a7f9b', .5), M('#b9b4a4', .5), M('#a9563f', .5), M('#5e7d5a', .5), M('#3b4249', .5)][(i * 3 + (z > 0)) % 5]), FLOOR + 25.4);
  t(148, -22, .1, () => P.cableHeap(far, 8, M('#c5461f', .5), 7)); t(140, -8, 0, () => {}); far.at([60, DESK, 62], null, () => {}); put(far, scene);
  const cl = new Kit(); cl.at([128, DESK + .02, 44], [0, .2, 0], () => P.offcut(cl, M('#cfe9e6', .1), true)); put(cl);

  await breathe();
  // robots in every state of completion: a handful of builds, each on several benches
  const V8 = [{ stage: 2, base: M('#a01c12', .5), hub: F.white, front: 'sonar', seed: 2, bracket: F.black }, { stage: 1, seed: 3 }, { stage: 2, base: F.plyDark, deck: M('#bfe3ea', .08), seed: 4, front: 'tof', bracket: F.orange }, { stage: 0, seed: 6 }, { stage: 2, base: M('#24272b', .35), hub: F.yellow, front: 'sonar', seed: 7, bracket: F.green }, { stage: 1, base: M('#2c66ad', .3), seed: 8, bracket: F.white }].map((o) => { const k = buildRobot({ ...o, lod: 0, wheels: true }); return { k, geo: { solid: k.mesh('solid'), clear: k.b.clear.length ? k.mesh('clear') : null } }; });
  const crowd = [[0, 84, 36, 2.6], [1, 104, 46, .5], [3, 112, 20, -.7], [2, 172, -34, -2.2], [4, 226, -8, 2.8], [1, 246, 8, -.6], [0, 274, 2, .8], [5, 128, 46, 2.7], [5, 292, -8, 2.2], [2, 330, 6, -.4], [3, 344, 24, 1.8], [4, 376, -34, .4], [0, 430, 14, 2.6], [2, 452, -28, -1], [1, 500, 20, .5], [5, 520, -26, 2.6],
    [4, 46, 176, 2.4], [1, 68, 172, -.5], [2, -2, 200, .5], [0, 92, 180, .7], [5, 128, 192, 2.2], [3, 118, 168, -.3], [5, 196, 156, -.3], [2, 212, 188, 2.9], [0, 296, 196, .4], [4, 312, 156, -2.4], [1, 356, 206, 1.1], [2, 372, 154, -.6], [5, 430, 158, 2.1], [3, 446, 202, .3], [4, 486, 170, -.8], [0, 526, 196, 2.4], [3, 30, 206, 1.2]];
  for (const [v, x, z, yaw] of crowd) { await breathe(); const g = put(V8[v].k, scene, { geo: V8[v].geo }); g.position.set(x, DESK + (x === 84 || x === 104 ? .16 : 0), z); g.rotation.y = yaw; }

  await breathe();
  // stools, a scarf, and somebody's coat of cable
  const st = new Kit(); for (const [x, z] of [[-62, 98], [34, 104], [122, 96], [204, 100], [290, 94], [380, 102], [470, 96]]) st.at([x, FLOOR, z], [0, x, 0], () => P.stool(st)); put(st); const sc = new Kit(); sc.at([34, FLOOR - .1, 104], [0, .5, 0], () => P.scarf(sc)); put(sc, scene, { two: true });

  await breathe();
  // ---- the room ----
  const rm = new Kit(), wall = M('#ece8de', .9, 0, 5, .13), top = 352, y0 = 16, y1 = 300, bay = 214, open = 168, X0 = -420, X1 = 900, fw = M('#e8e7e0', .5, 0, 0, .2);
  const o = poly([[X0, FLOOR], [X1, FLOOR], [X1, top], [X0, top]]), cx = []; for (let x = X0 + 130; x < X1 - 90; x += bay) { cx.push(x); slot(o, x, (y0 + y1) / 2, open, y1 - y0, .5); } rm.add(slab(o, 26, 0, 1), wall, [0, 0, WALL - 13]);
  for (const x of cx) { rm.add(box(open + 6, 4, 34, .6), fw, [x, y0 - 1, WALL - 7]); for (let i = 0; i <= 4; i++) rm.add(box(i % 4 ? 3.2 : 6, y1 - y0, 4.5, .4), fw, [x - open / 2 + i * open / 4, (y0 + y1) / 2, WALL - 15]); for (let j = 0; j <= 5; j++) rm.add(box(open, j % 5 ? 3.2 : 6, 4.4, .4), fw, [x, y0 + j * (y1 - y0) / 5, WALL - 15]); rm.add(cyl(.7, 9, 10), F.brass, [x + 3, y0 + 62, WALL - 11]); }
  rm.add(box(X1 - X0, 8, 900, .1), M('#dedbd2', .95, 0, 5), [(X0 + X1) / 2, top + 4, 240]); rm.add(box(8, top - FLOOR, 900, .1), wall, [X1, (top + FLOOR) / 2, 240]); rm.add(box(8, top - FLOOR, 900, .1), wall, [X0, (top + FLOOR) / 2, 240]);
  for (const x of cx) rm.add(box(22, 14, 700, .5), M('#cfccc3', .8, 0, 5), [x + bay / 2, top - 9, 130]);
  await breathe();
  // radiators and trunking under the sills, hanging lamps over the aisle
  for (const x of cx) { for (let i = 0; i < 22; i++) rm.add(box(5, 58, 9, 1.6), M('#d9d6cc', .45), [x - 66 + i * 6.1, FLOOR + 44, WALL + 8]); } rm.add(box(X1 - X0 - 20, 9, 5, .5), M('#efede6', .5), [(X0 + X1) / 2, y0 - 12, WALL + 3]); for (let x = -330; x < 800; x += 58) rm.add(box(15, 6, .6, .3), M('#f4f2ec', .4), [x, y0 - 12, WALL + 5.8]);
  put(rm); const fl = new Kit(); fl.add(new THREE.PlaneGeometry(X1 - X0, 900).rotateX(-H), M('#8a8175', .55, 0, 7), [(X0 + X1) / 2, FLOOR, 240]); const floor = put(fl, scene, { cast: false }); noMirror.push(floor);
  await breathe();
  // the end wall: shelving with labelled crates
  const sh = new Kit(); for (let c = 0; c < 4; c++) for (let r = 0; r < 5; r++) { sh.add(box(40, 2, 118, .3), F.plyDark, [X1 - 30, FLOOR + 14 + r * 46, -110 + c * 120]); for (let i = 0; i < 3; i++) if ((c * 5 + r * 3 + i) % 7) sh.at([X1 - 28, FLOOR + 15 + r * 46, -146 + c * 120 + i * 37], [0, -H, 0], () => P.crate(sh, 30, 22, 26, ['tapeG', 'tapeB', 'tapeC', 'tapeD', 'tapeE'][(c + r + i) % 5], [M('#5a7f9b', .5), M('#a9a69a', .5), M('#b2573d', .5), M('#5e7d5a', .5)][(c * 3 + r + i * 2) % 4])); } put(sh, scene, { cast: false });

  await breathe();
  // outside: bright, soft, out of focus: sky, trees, a run of pale brick
  const oc = document.createElement('canvas'); oc.width = 1024; oc.height = 512; const g = oc.getContext('2d'), rn = rng(5), sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#dfeaf2'); sky.addColorStop(.55, '#f5f3ea'); sky.addColorStop(1, '#e9e2cf'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#d9c9a4'; g.fillRect(430, 285, 594, 230); g.fillStyle = '#b9ab8d'; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) g.fillRect(452 + i * 48, 306 + j * 66, 20, 38); g.fillStyle = '#a9a294'; g.fillRect(424, 270, 600, 18); for (let i = 0; i < 420; i++) { const x = rn() * 1024, c = 330 + 60 * Math.sin(x * .012) + 30 * Math.sin(x * .03 + 1), y = c + (rn() - .4) * 200; if (x > 520 && rn() > .22) continue; const a = 8 + rn() * 26; g.fillStyle = `hsla(${70 + rn() * 34},${20 + rn() * 18}%,${46 + rn() * 28}%,.55)`; g.beginPath(); g.ellipse(x, y, a, a * .7, 0, 0, 7); g.fill(); }
  const tiny = document.createElement('canvas'); tiny.width = 96; tiny.height = 48; const tg = tiny.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(oc, 0, 0, 96, 48); g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, 1024, 512); const ot = new THREE.CanvasTexture(oc); ot.colorSpace = THREE.SRGBColorSpace; const outM = new THREE.MeshBasicMaterial({ map: ot, color: new THREE.Color(2.9, 2.9, 2.9) }), out = new THREE.Mesh(new THREE.PlaneGeometry(1900, 760), outM); out.position.set(200, 150, WALL - 300); scene.add(out);

  await breathe();
  // ---- light ----
  const sun = new THREE.DirectionalLight('#ffd9a8', 8.2), skyL = new THREE.DirectionalLight('#e6edf6', .95); for (const l of [sun, skyL]) { l.castShadow = true; l.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); l.shadow.bias = -.00012; l.shadow.normalBias = .05; scene.add(l, l.target); } sun.shadow.mapSize.setScalar(small ? 1536 : 3072);
  const env = new THREE.Scene(), eb = (c, s, p, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); env.add(m); };
  eb('#cfc9bc', [900, 4, 900], [0, 300, 180], .62); eb('#8d7d66', [900, 4, 900], [0, -60, 180], .42); eb('#ded8ca', [900, 420, 4], [0, 120, -185], .5); eb('#cfc6b4', [900, 420, 4], [0, 120, 420], .5); eb('#cfc6b4', [4, 420, 900], [-420, 120, 180], .55); eb('#cfc6b4', [4, 420, 900], [420, 120, 180], .55); for (let i = -2; i < 3; i++) for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) eb('#f3f4f2', [39, 53, 2], [i * 214 + (a - 1.5) * 42, 45 + b * 57, -181], 7.5); eb('#ffe9c8', [260, 1, 120], [-20, -8, 20], 1.1);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .004, 1, 2000, { position: V(0, 14, 0) }).texture; pm.dispose(); scene.environmentIntensity = 1;
  scene.background = new THREE.Color('#d9d4c8');
  return { scene, bot, wheels, leds, setLine, board, sun, sky: skyL, noMirror, solid };
}
