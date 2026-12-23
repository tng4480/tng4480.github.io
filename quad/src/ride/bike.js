// A roadster in bottle green: lugged frame, full chaincase, rod-thin stays, sprung leather saddle. Origin is on the ground under the rear axle.
import * as THREE from '../../../vendor/three.module.min.js';
import { V, TAU, mix, clamp, ease, sweep, smoothPath, rod, turn, cut, merge, put, poly, roundRect } from './geo.js';
import { material } from './shade.js';

export const R = .35, BASE = 1.085, AXLE = V(0, R, 0), BB = V(.455, .295), SEAT = V(.248, .783), HEAD0 = V(.864, .691), HEAD1 = V(.794, .857), FRONT = V(BASE, R);
export const STAY = SEAT.clone().sub(AXLE).setZ(0).normalize(); // direction of the seat stays
const GREEN = [.006, .040, .024], DBL = THREE.DoubleSide;

export function materials() {
  const enamel = (o = {}) => material('ENAMEL', { albedo: GREEN, rough: .55, coat: 1, dew: 1, ...o });
  return {
    enamel, chrome: material('CHROME', { albedo: [.80, .79, .77], metal: 1, rough: .11, grain: .6, side: DBL }), dry: material('CHROME', { albedo: [.80, .79, .77], metal: 1, rough: .12, grain: .3, side: DBL }),
    spoke: material('CHROME', { albedo: [.74, .73, .71], metal: 1, rough: .20, grain: .2 }), brass: material('BRUSH', { albedo: [.78, .54, .22], metal: 1, rough: .28, grain: .6 }),
    leather: material('LEATHER', { albedo: [.27, .105, .036], rough: .55, coat: .75, side: DBL }), grip: material('LEATHER', { albedo: [.21, .082, .03], rough: .6, coat: .4 }), black: material('PHONE', { albedo: [.02, .02, .02], rough: .5 }),
    red: material('PHONE', { albedo: [.42, .010, .008], rough: .3, coat: 1 }), wicker: material('WICKER', { albedo: [.46, .27, .12], rough: .7, coat: .15 }),
  };
}

const spokes = (N = 36) => Array.from({ length: N }, (_, k) => {
  const s = k % 2 ? 1 : -1, i = k >> 1, th = k / N * TAU, off = (i % 2 ? 1 : -1) * 1.08, fr = .0295, z = s * .032, out = (i % 2 ? 1 : -1) * .0018, a = th + off;
  const f = V(Math.cos(a) * fr, Math.sin(a) * fr, z + out), r = V(Math.cos(th) * .3005, Math.sin(th) * .3005, s * .0022); return [f, r, z];
});
export function clearPhase(ring) { // turn the wheel so the bolt has the widest gap to pass through
  const S = spokes(), d = V(0, 0), b = V(0, 0), l = new THREE.Line3(); let best = 0, bd = -1;
  for (let k = 0; k < 160; k++) { const a = k / 160 * TAU / 9, ax = V(0, 0, 1); let m = 9; for (const [f, r] of S) { l.set(f.clone().applyAxisAngle(ax, a), r.clone().applyAxisAngle(ax, a)); for (const p of ring) { l.closestPointToPoint(p, true, d); m = Math.min(m, d.distanceTo(p)); } } if (m > bd) { bd = m; best = a; } }
  return { a: best, d: bd };
}

function wheel(M) {
  const g = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); g.add(o); return o; };
  const tyre = []; for (let i = 0; i <= 34; i++) { const t = mix(-2.42, 2.42, i / 34); tyre.push([.3318 + Math.cos(t) * .0182, Math.sin(t) * .0178]); } const L = .0180 * 4.84; // bead to bead
  add(turn(tyre, 200), material('RUBBER', { lines: [L * .25, L * .75, 0, 0], side: DBL }));
  // Westwood rim: rolled edges, a raised centre
  const rim = [[.3185, .0150], [.3205, .0138], [.3200, .0118], [.3150, .0108], [.3090, .0112], [.3035, .0098], [.3003, .0062], [.2990, .0022], [.2990, -.0022], [.3003, -.0062], [.3035, -.0098], [.3090, -.0112], [.3150, -.0108], [.3200, -.0118], [.3205, -.0138], [.3185, -.0150], [.3150, -.0146], [.3080, -.0146], [.3010, -.0125], [.2975, -.0075], [.2962, -.0025], [.2962, .0025], [.2975, .0075], [.3010, .0125], [.3080, .0146], [.3150, .0146]].reverse();
  add(turn(rim.map(([r, z]) => [r, z]).reverse(), 200, { closed: true }), M.dry);
  add(merge(spokes().map(([f, r, z]) => sweep([V(f.x, f.y, z * .955), V(f.x, f.y, mix(z, f.z, .8)), f.clone().lerp(r, .012), f.clone().lerp(r, .5), r], .00102, 8))), M.spoke);
  add(merge(spokes().map(([f, r]) => { const d = r.clone().sub(f).normalize(), b = r.clone().addScaledVector(d, -.0115); return sweep([b, b.clone().addScaledVector(d, .001), r.clone().addScaledVector(d, -.004), r], (t) => t < .1 ? .0014 : .0018, 6); })), M.brass);
  const hub = [[.0001, -.052], [.0065, -.052], [.0065, -.0375], [.018, -.0372], [.0335, -.0338], [.0338, -.0322], [.0335, -.0306], [.024, -.0300], [.0170, -.024], [.0150, -.016], [.0150, .016], [.0170, .024], [.024, .0300], [.0335, .0306], [.0338, .0322], [.0335, .0338], [.018, .0372], [.0065, .0375], [.0065, .052], [.0001, .052]];
  add(turn(hub, 72), M.dry); return g;
}

function guard(M, a0, a1) { // a rolled steel blade with a lip
  const o = [], inn = [], r0 = .3560, w = .0268, h = .0175; for (let i = 0; i <= 26; i++) { const t = mix(-1.42, 1.42, i / 26), z = Math.sin(t) / Math.sin(1.42) * w, y = r0 + (Math.cos(t) - Math.cos(1.42)) / (1 - Math.cos(1.42)) * h; o.push([y, z]); inn.unshift([y - .0013, z * .955]); }
  const prof = [[r0 - .0016, -w * 1.02], ...o, [r0 - .0016, w * 1.02], ...inn]; let L = 0; for (let i = 1; i < o.length; i++) L += Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]);
  return new THREE.Mesh(turn(prof, 150, { closed: true, a0, a1 }), M.enamel({ lines: [L / 2 + .0016, .0125, .00042, 1], side: DBL }));
}

export async function buildBike(pause) {
  const M = materials(), root = new THREE.Group(), add = (geo, m, p = root) => { const o = new THREE.Mesh(geo, m); p.add(o); return o; };
  const back = V(0, 0, -1), tube = (a, b, r, lined = 1) => add(sweep(Array.from({ length: 13 }, (_, i) => a.clone().lerp(b, i / 12)), r, 40, { up: back }), M.enamel({ lines: [Math.PI * r, .62 * r, .00038, lined], grain: 1 }));
  tube(BB, SEAT.clone().add(V(-.004, .009)), .0145); tube(SEAT.clone().add(V(0, -.012)), HEAD1.clone().add(V(.012, -.03)), .0128); tube(BB, HEAD0.clone().add(V(-.004, .02)), .0145);
  const hd = HEAD1.clone().sub(HEAD0).normalize(); tube(HEAD0.clone().addScaledVector(hd, -.006), HEAD1, .0172, 0);
  // lugs: a second skin over each joint, with a scalloped lip picked out in gold
  const lug = (p, d, len, r) => { const c = p.clone(), e = p.clone().addScaledVector(d, len); add(sweep(Array.from({ length: 22 }, (_, i) => c.clone().lerp(e, i / 21)), (t, a) => { const lip = 1 - .30 * (0.5 + .5 * Math.cos(a * 2)); return r + .0017 * ease(lip + .002, lip - .055, t); }, 48, { up: back }), M.enamel({ grain: 0 })); };
  const dir = (a, b) => b.clone().sub(a).normalize(); const st = dir(SEAT, BB), tt = dir(SEAT, HEAD1.clone().add(V(.012, -.03)));
  lug(SEAT.clone().addScaledVector(st, -.012), st, .062, .0147); lug(SEAT.clone().add(V(0, -.012)), tt, .052, .0130); lug(BB, st.clone().negate(), .06, .0147); lug(BB, dir(BB, HEAD0), .06, .0147); lug(HEAD0.clone().add(V(-.004, .02)), dir(HEAD0, BB), .055, .0147); lug(HEAD1.clone().add(V(.012, -.03)), tt.clone().negate(), .05, .0130);
  await pause();
  add(put(turn([[.0001, -.036], [.017, -.036], [.0205, -.034], [.0205, .034], [.017, .036], [.0001, .036]], 48), BB.x, BB.y), M.enamel({ grain: 0 }));
  for (const s of [1, -1]) {
    const p = (t, z) => AXLE.clone().lerp(SEAT, t).setZ(s * z); add(sweep(smoothPath([p(.02, .062), p(.2, .060), p(.55, .0475), p(.8, .0465), p(.93, .030), p(1.0, .0175).add(V(.004, .004))], 48), (t) => mix(.0062, .0078, ease(0, .3, t)) * (1 - .25 * ease(.93, 1, t)), 24, { up: back }), M.enamel({ grain: 1 }));
    const q = (t, z, y = 0) => AXLE.clone().lerp(BB, t).setZ(s * z).add(V(0, y)); add(sweep(smoothPath([q(.02, .062), q(.3, .056), q(.7, .034), q(1, .022)], 36), .0085, 24, { up: back }), M.enamel({ grain: 1 }));
    add(put(cut(poly(roundRect(.034, .052, .010)), .005, .0008), 0, R + .002, s * .0625 - .0025), M.enamel({ grain: 1 }));
    add(put(turn([[.0001, 0], [.0105, 0], [.0105, .006], [.0075, .0085], [.0055, .0085], [.0052, .017], [.0001, .0175]], 6), 0, R, s * .0655, s > 0 ? 0 : Math.PI), M.chrome);
  }
  await pause();
  // seat clamp bolt, post, saddle
  add(rod(SEAT.clone().add(V(-.018, .004, -.017)), SEAT.clone().add(V(-.018, .004, .017)), .0045, 6), M.chrome);
  const up = SEAT.clone().sub(BB).normalize(), top = SEAT.clone().addScaledVector(up, .115); add(rod(SEAT, top, .0127, 36), M.chrome); add(saddle(M), M.leather); root.children.at(-1).position.copy(top).add(V(-.012, .042)); saddleSteel(M, root, V(top.x - .012, top.y + .042));

  await pause();
  // chaincase, hand lettered
  const hull = (r0, r1, n = 40) => { const d = V(BB.x, BB.y - R), l = Math.hypot(d.x, d.y), a = Math.atan2(d.y, d.x), k = Math.acos((r0 - r1) / l), o = []; for (let i = 0; i <= n; i++) { const t = a + k + (TAU - 2 * k) * i / n; o.push([Math.cos(t) * r0, Math.sin(t) * r0]); } for (let i = 0; i <= n; i++) { const t = a - k + 2 * k * i / n; o.push([d.x + Math.cos(t) * r1, d.y + Math.sin(t) * r1]); } return o; };
  await document.fonts.load('600 100px "Instrument Sans"'); const cv = document.createElement('canvas'); cv.width = cv.height = 2048; const c = cv.getContext('2d'), k = 2048 * 1.4; c.fillStyle = '#000'; c.fillRect(0, 0, 2048, 2048); c.setTransform(k, 0, 0, -k, .14 * 2048, 1024); c.strokeStyle = c.fillStyle = '#fff'; c.lineJoin = 'round';
  for (const [i, w] of [[.0125, .0011], [.0155, .00045]]) { c.lineWidth = w; c.beginPath(); hull(.056 - i, .102 - i).forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.stroke(); }
  c.save(); c.translate(.232, -.030); c.rotate(-.121); c.scale(.001, -.001); c.font = '600 56px "Instrument Sans"'; c.letterSpacing = '-1px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('QBikes', 0, 3); c.restore();
  const tx = new THREE.CanvasTexture(cv); tx.flipY = true; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
  const cc = add(cut(poly(hull(.056, .102)), .030, .0085, { seg: 7, curve: 24, crease: 50 }), M.enamel({ map: tx, defines: { DECAL: 1, PLANAR: 1 }, grain: 1 })); cc.position.set(0, R, .0385);

  // cranks
  const crank = new THREE.Group(); crank.position.copy(BB); root.add(crank);
  for (const s of [1, -1]) { const g = merge([sweep([V(0, 0, s * .079), V(s * .05, 0, s * .082), V(s * .12, 0, s * .089), V(s * .17, 0, s * .092)], (t) => mix(.0088, .0066, t), 20), put(turn([[.0001, -.011], [.0145, -.011], [.016, -.009], [.016, .009], [.0145, .011], [.0001, .011]], 40), 0, 0, s * .079), put(turn([[.0001, -.009], [.0115, -.009], [.0115, .009], [.0001, .009]], 32), s * .17, 0, s * .092)]); add(g, M.chrome, crank);
    const ped = new THREE.Group(); ped.position.set(s * .17, 0, s * .147); crank.add(ped); crank.userData[s] = ped; for (const x of [-.026, .026]) add(put(cut(poly(roundRect(.020, .022, .004)), .086, .001), x, 0, -.043), M.black, ped); for (const z of [-.046, .044]) add(put(cut(poly(roundRect(.072, .014, .005)), .003, .0004), 0, 0, z), M.dry, ped); add(rod(V(0, 0, -.055), V(0, 0, .046), .005), M.dry, ped); }
  crank.rotation.z = -.5;

  await pause();
  // wheels and guards
  const rear = wheel(M), front = wheel(M); rear.position.copy(AXLE); front.position.copy(FRONT); root.add(rear, front);
  const g1 = guard(M, .02, 3.62); g1.position.copy(AXLE); const g2 = guard(M, .62, 3.75); g2.position.copy(FRONT); root.add(g1, g2);
  const stays = (C, a, off) => { for (const s of [1, -1]) for (const d of [0, off]) add(rod(V(C.x, C.y, s * .058), V(C.x + Math.cos(a + d) * .3545, C.y + Math.sin(a + d) * .3545, s * .0275), .0020, 10), M.chrome); };
  stays(AXLE, 2.72, .62); stays(FRONT, 2.95, .55);
  await pause();
  // tail reflector
  const ra = 2.62, rg = new THREE.Group(); rg.position.set(Math.cos(ra) * .3695, R + Math.sin(ra) * .3695, 0); rg.quaternion.setFromUnitVectors(V(0, 0, 1), V(Math.cos(ra + .25), Math.sin(ra + .25))); root.add(rg); add(turn([[.0001, .004], [.015, .004], [.021, .010], [.0212, .0145], [.0195, .0152], [.0190, .0135]], 48), M.chrome, rg); add(turn([[.0190, .0130], [.0150, .0165], [.008, .0188], [.0001, .0195]], 48), M.red, rg);

  await pause();
  // fork, bars, bell, lamp, basket
  const crown = HEAD0.clone().addScaledVector(hd, -.02);
  for (const s of [1, -1]) add(sweep(smoothPath([crown.clone().setZ(s * .012), crown.clone().addScaledVector(hd, -.02).setZ(s * .043), crown.clone().addScaledVector(hd, -.2).setZ(s * .052), V(1.02, .435, s * .056), V(1.068, .366, s * .057), V(1.092, .352, s * .057)], 44), (t) => mix(.0125, .0070, t), 24, { up: back }), M.enamel({ grain: 1 }));
  add(put(cut(poly(roundRect(.03, .110, .012)), .026, .004), crown.x, crown.y, 0, Math.PI / 2, 0, 0).translate(0, .012, 0), M.chrome);
  for (const [p, r] of [[HEAD0, .0205], [HEAD1, .0205]]) { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), hd), o = add(turn([[.0001, -.007], [r, -.007], [r + .001, -.003], [r - .002, .006], [.0001, .007]], 48), M.chrome); o.position.copy(p); o.quaternion.copy(q); }
  const stem = HEAD1.clone().addScaledVector(hd, .085), clamp_ = stem.clone().add(V(.052, .008)); add(sweep(smoothPath([HEAD1, HEAD1.clone().addScaledVector(hd, .07), stem, clamp_], 24), .0112, 24), M.chrome); add(rod(clamp_.clone().setZ(-.02), clamp_.clone().setZ(.02), .0168, 28), M.chrome);
  for (const s of [1, -1]) { const q = (x, y, z) => clamp_.clone().add(V(x, y, s * z)); const P = smoothPath([q(0, 0, 0), q(.004, 0, .05), q(.034, .030, .115), q(.010, .048, .195), q(-.09, .040, .262), q(-.20, .026, .285)], 60); add(sweep(P, .0111, 22), M.chrome); add(sweep(P.slice(40), (t) => .0142 + .0008 * Math.sin(t * 60) + .002 * ease(.94, 1, t), 26), M.grip);
    add(sweep(smoothPath([P[34], P[34].clone().add(V(-.01, -.018, 0)), P[44].clone().add(V(0, -.034, 0)), P[54].clone().add(V(0, -.040, 0))], 24), (t) => mix(.0055, .0042, t), 12), M.chrome); add(sweep(smoothPath([P[34].clone().add(V(.01, -.01)), P[26].clone().add(V(.07, -.03)), V(.86, .87, s * .02), s > 0 ? V(.80, .78, .02) : V(.90, .70, -.02)], 40), .0024, 8), M.black); }
  const bell = add(turn([[.026, -.010], [.0268, -.006], [.0262, .002], [.0225, .0105], [.0140, .0165], [.0045, .0188], [.0045, .0205], [.0001, .021]], 56), M.dry); bell.position.copy(clamp_).add(V(.018, .034, -.07)); bell.rotation.x = -Math.PI / 2 + .1;
  const lamp = new THREE.Group(); lamp.position.copy(HEAD0).add(V(.075, .055, 0)); lamp.rotation.y = Math.PI / 2; root.add(lamp); add(turn([[.0001, -.055], [.012, -.050], [.026, -.034], [.034, -.012], [.037, .008], [.0392, .010], [.0392, .015], [.0355, .016]], 56), M.dry, lamp); add(turn([[.0355, .012], [.02, .0165], [.0001, .018]], 48), material('PHONE', { albedo: [.35, .34, .30], rough: .12, coat: 1 }), lamp); add(rod(V(0, 0, -.03), V(0, -.02, -.075), .005), M.dry, lamp);
  await pause();
  add(basket(M), M.wicker).position.copy(clamp_).add(V(.172, -.050, 0));
  // side stand, left
  const stand = new THREE.Group(); stand.position.set(.30, .315, -.052); root.add(stand); add(sweep(smoothPath([V(0, 0, 0), V(-.005, -.04, -.012), V(-.055, -.300, -.125), V(-.072, -.311, -.132)], 24), .0062, 14), M.dry, stand);

  root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  // Keep the prototype attached during the ride. Only the removable braided
  // cable is absent. The QBikes macro shot supplies the fasteners and ports.
  const lock = new THREE.Group();
  lock.position.set(.045,.536,-.107);
  lock.rotation.y=.16;
  const housing = cut(poly(roundRect(.072,.072,.013)),.170,.001);
  housing.rotateX(-Math.PI/2);
  housing.translate(0,-.170,0);
  const fixture = new THREE.BoxGeometry(.046,.070,.014);
  fixture.translate(0,-.096,.039);
  add(merge([housing, fixture]),M.black,lock);
  const loop = cut(poly([[-.0232,0],[-.0232,.036],[.0248,.036],[.0248,0],
    [.0148,0],[.0148,.026],[-.0132,.026],[-.0132,0]]),.010,.00045);
  loop.translate(0,0,.005);
  add(loop,M.dry,lock);
  const cap=new THREE.CylinderGeometry(.006,.007,.007,24);
  cap.translate(.0085,.0035,-.0175);
  add(cap,material('PHONE',{albedo:[.01,.27,.10],rough:.35}),lock);
  root.add(lock);
  return { root, rear, front, crank, stand, M };
}

function saddle() { // one cowhide, stretched nose to cantle
  const U = 72, W = 48, L = .262, pts = [], half = (u) => { const a = mix(.0185, .024, ease(0, .3, u)), b = .088 * ease(.34, .90, u); return (a + b) * Math.sqrt(clamp(1 - Math.pow(clamp((u - .86) / .14), 2.2))) * Math.sqrt(clamp(u / .06)); };
  const topY = (u) => .012 * (1 - ease(0, .16, u)) * -1 + .010 * Math.cos(u * TAU) * .6 + .012 * ease(.6, 1, u) - .012 * Math.pow(ease(.93, 1, u), 2);
  for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const ii = i / U, u = ii + .05 * Math.sin(ii * TAU * 1) * -1 * .8 + 0, v = j / W * 2 - 1, w = Math.max(.0004, half(u)), s = Math.sign(v), k = Math.abs(v), flat = .72, q = k / flat, skirt = mix(.036, .056, ease(.12, .4, u)) * mix(1, .92, ease(.6, 1, u));
    let z, y; if (k < flat) { z = w * Math.sin(q * Math.PI / 2 * .98); y = -w * .34 * Math.pow(q, 3.2); } else { const t = (k - flat) / (1 - flat); z = w * (1 - .10 * t * t * (1 - ease(.5, .9, u) * .6)); y = -w * .34 - skirt * t; }
    const end = ease(.86, 1, u), xEnd = k > flat ? .0 : 0; pts.push([mix(L * .55, -L * .45, u) + xEnd - end * .004, topY(u) + y, s * z]); }
  const p = pts.flat(), idx = [], uv = pts.flatMap(([x, , z]) => [x, z]); for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const k = i * (W + 1) + j; idx.push(k, k + W + 1, k + 1, k + 1, k + W + 1, k + W + 2); }
  const c = p.length / 3; // close the cantle with a skirt
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function saddleSteel(M, root, o) {
  const add = (g, m) => { const x = new THREE.Mesh(g, m); x.position.copy(o); root.add(x); };
  for (const s of [1, -1]) {
    add(sweep(smoothPath([V(.118, -.034, 0), V(.10, -.048, s * .009), V(.03, -.058, s * .012), V(-.045, -.048, s * .026), V(-.064, -.060, s * .034)], 40), .0036, 12), M.chrome);
    const n = 170, c = []; for (let i = 0; i <= n; i++) { const t = i / n, a = t * TAU * 5.5; c.push(V(-.064 + Math.cos(a) * .0135, -.062 + t * .042, s * .034 + Math.sin(a) * .0145)); } add(sweep(c, .0026, 10), M.chrome);
  }
  add(sweep(smoothPath([V(-.076, -.018, -.060), V(-.098, -.018, -.036), V(-.104, -.018, 0), V(-.098, -.018, .036), V(-.076, -.018, .060)], 40), .0040, 12), M.chrome);
  const riv = (x, y, z, n) => { const g = turn([[.0052, 0], [.0048, .0012], [.003, .0021], [.0001, .0024]], 20), m = new THREE.Mesh(g, M.brass); m.position.set(x, y, z).add(o); m.quaternion.setFromUnitVectors(V(0, 0, 1), n.normalize()); root.add(m); };
  for (const z of [-.066, -.036, 0, .036, .066]) riv(-.1165 + z * z * 4.2, .012 - Math.abs(z) * .11, z, V(-.8, .7, z * 5)); for (const z of [-.009, .009]) riv(.134, -.013, z, V(.7, .7, z * 20));
}
function basket() { // a plain woven willow basket
  const g = [], N = 44, H = .205, ring = (h, a) => { const w = mix(.145, .175, h), d = mix(.095, .120, h), q = 4.2, c = Math.cos(a), s = Math.sin(a), m = Math.pow(Math.pow(Math.abs(c), q) + Math.pow(Math.abs(s), q), -1 / q); return V(c * m * d, h * H, s * m * w); };
  for (let i = 0; i < N; i++) g.push(sweep([0, .5, 1].map((h) => ring(h, i / N * TAU)), .0024, 6));
  for (let k = 0; k < 31; k++) { const h = (k + .5) / 31, P = []; for (let i = 0; i < N * 3; i++) { const a = i / (N * 3) * TAU, p = ring(h, a), n = V(p.x * 1.6, 0, p.z).normalize(); P.push(p.addScaledVector(n, Math.cos(a * N / 2 + (k % 2) * Math.PI) * .0034)); } g.push(sweep(P, .0030, 6, { closed: true })); }
  for (const [h, r] of [[0, .006], [1, .0075]]) for (const q of [0, 1]) { const P = []; for (let i = 0; i < 160; i++) { const a = i / 160 * TAU, p = ring(h, a), n = V(p.x * 1.6, 0, p.z).normalize(), t = a * 34 + q * Math.PI; P.push(p.addScaledVector(n, Math.cos(t) * r * .6).add(V(0, Math.sin(t) * r * .6))); } g.push(sweep(P, r * .72, 8, { closed: true })); }
  g.push(put(cut(poly(roundRect(.19, .28, .03)), .006, .001), 0, .002, 0, Math.PI / 2)); return merge(g);
}
