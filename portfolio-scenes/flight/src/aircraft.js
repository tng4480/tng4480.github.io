// The aircraft: a white foam-board high-wing pusher, modelled from photographs of the
// real one. Flat sheets with cut edges, a scored and folded wing, and a four-bar aileron
// linkage that is solved, not faked. Body frame: nose -Z, right wing +X, up +Y, metres.
import * as THREE from 'three';
const V3 = THREE.Vector3, { PI, sin, cos, abs, max, min, sqrt, pow, exp, sign, atan2, hypot } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---------- geometry helpers
function grid(rows, cols, fn, { skip, flip, uv } = {}) {
  const p = [], t = [], ix = [], n = cols.length, v = new V3();
  rows.forEach((r, i) => cols.forEach((c, j) => { fn(r, c, v); p.push(v.x, v.y, v.z); const q = uv ? uv(r, c) : [i / (rows.length - 1), j / (n - 1)]; t.push(q[0], q[1]); }));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    if (skip && skip((rows[i] + rows[i + 1]) / 2, (cols[j] + cols[j + 1]) / 2)) continue;
    const a = i * n + j, b = a + 1, c = a + n, d = c + 1; flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const withStops = (arr, stops) => { const e = 1e-6; return [...new Set([...arr.filter(x => stops.every(s => abs(s - x) > 2e-3)), ...stops])].sort((a, b) => a - b); };
function weld(g, eps = 1e-6) { // average normals across a wrapped seam
  const P = g.attributes.position, N = g.attributes.normal, m = new Map(); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x / eps)).join(); (m.get(k) || m.set(k, []).get(k)).push(i); }
  const v = new V3(), w = new V3(); for (const l of m.values()) if (l.length > 1) { v.set(0, 0, 0); for (const i of l) v.add(w.fromBufferAttribute(N, i)); v.normalize(); for (const i of l) N.setXYZ(i, v.x, v.y, v.z); } return g;
}
function fan(pts, flip) { const c = new V3(); pts.forEach(p => c.add(p)); c.multiplyScalar(1 / pts.length); const p = [], ix = [], uv = []; [c, ...pts].forEach(q => { p.push(q.x, q.y, q.z); uv.push(.02, .02); }); for (let i = 1; i <= pts.length; i++) { const j = i % pts.length + 1; flip ? ix.push(0, j, i) : ix.push(0, i, j); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
function rbox(w, h, d, r = .0006) { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, PI / 2); s.absarc(-x, y, r, PI / 2, PI); s.absarc(-x, -y, r, PI, 1.5 * PI); s.absarc(x, -y, r, 1.5 * PI, 2 * PI); const b = min(r * .6, d / 4), g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2 + b); return g; }
const mesh = (g, m, x = 0, y = 0, z = 0, parent) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent?.add(o); return o; };
const cyl = (r, l, m, parent, x, y, z, axis = 'y', r2 = r, seg = 20) => { const o = mesh(new THREE.CylinderGeometry(r, r2, l, seg), m, x, y, z, parent); if (axis === 'x') o.rotation.z = PI / 2; if (axis === 'z') o.rotation.x = PI / 2; return o; };
const tube = (pts, r, m, parent, seg = 40) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), seg, r, 7), m, 0, 0, 0, parent);

// ---------- wing definition
const af = (x, top, M = .026, p = .4, T = .112) => { // NACA 4-digit, closed to a 0.4% trailing edge
  const t = 5 * T * (.2969 * sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4), c = x < p ? M / p / p * (2 * p * x - x * x) : M / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x);
  return c + (top ? t : -t);
};
// the wing: two layers of board, scored and folded twice so it cambers like a shallow roof
export const FOLD = [.28, .74];
const TOP = [[.03, .036], [.28, .088], [.74, .076], [1, .015]], LOW = [[.02, .001], [.28, .031], [.74, .021], [1, .003]];
const sec = (x, top) => { const L = top ? TOP : LOW, [x0, y0] = L[0]; if (x < x0) return .014 + (y0 - .014) * sqrt(max(0, 1 - (1 - x / x0) ** 2)); let i = 0; while (i < 2 && x > L[i + 1][0]) i++; return lerp(L[i][1], L[i + 1][1], (x - L[i][0]) / (L[i + 1][0] - L[i][0])); };
const B = .83, C0 = .30, Q = -.025, DI = .055, TW = .03, WY = .040; // half span, chord, quarter-chord z, dihedral, incidence, root height
const chord = e => C0 * (1 - .13 * pow(smooth(.93, 1.02, e), 1.6));
function wingP(e, x, y0, out) { // y0: section height / chord
  const c = chord(e), cz = (x - .25) * c, cy = y0 * c, yy = cy * cos(TW) - cz * sin(TW), zz = cz * cos(TW) + cy * sin(TW), l = e * B;
  return out.set(l * cos(DI) - yy * sin(DI), WY + l * sin(DI) + yy * cos(DI), Q + zz);
}
// contour parameter: -1 = upper trailing edge, 0 = nose, +1 = lower trailing edge
const contour = (x1, n) => range(-1, 1, 2 * n).map(s => sign(s) * x1 * (1 - cos(abs(s) * PI / 2)) * 1);
const wingUV = (e, s) => [e, s <= 0 ? 1 - abs(s) * .5 : .5 - s * .5]; // top half of the sheet is the upper skin

export const AIL = { e0: .50, e1: .93, hx: .80, servo: .700, sx0: .581, sx1: .697 };
export const SERVO_AT = wingP(AIL.servo, .64, sec(.64, 1), new V3()).toArray();

// ---------- painted sheets
function sheet(w, h, draw) { const mk = f => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t; }; const color = mk(g => draw(g, 'color')); color.colorSpace = THREE.SRGBColorSpace; return { map: color, bumpMap: mk(g => draw(g, 'bump')) }; }
const WHITE = '#fcfbf7', RED = '#ec2600';
const rnd = (a = 1, b = 0) => b + (a - b) * Math.random();
function paper(g, W, H, C, k) { // coated card: faint fibre, handling marks, shallow dents
  g.fillStyle = C ? WHITE : '#808080'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const x = rnd(W), y = rnd(H), r = rnd(150, 24) / k, a = C ? .035 * rnd() : .055 * rnd(), q = g.createRadialGradient(x, y, 0, x, y, r), c = C ? '118,108,90' : i % 2 ? '0,0,0' : '255,255,255'; q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 2600; i++) { g.fillStyle = C ? `rgba(96,86,70,${.045 * rnd()})` : `rgba(${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},${i % 2 ? 0 : 255},.09)`; g.fillRect(rnd(W), rnd(H), rnd(9, 1) / k, 1.4 / k); }
}
function wingSheet(k) {
  const W = 4096 / k, H = 1024 / k; return sheet(W, H, (g, mode) => {
    const C = mode === 'color', X = e => e * W, Y = (x, top) => top ? x * H / 2 : H - x * H / 2; // canvas y is flipped against v
    paper(g, W, H, C, k);
    const line = (e0, x0, e1, x1, top, w = 2.2, a = .5) => { g.strokeStyle = C ? `rgba(70,64,54,${a})` : `rgba(0,0,0,${min(1, a * 1.6)})`; g.lineWidth = w / k; g.beginPath(); g.moveTo(X(e0), Y(x0, top)); g.lineTo(X(e1), Y(x1, top)); g.stroke(); };
    const tape = (e0, e1, x0, x1, top) => { const y = min(Y(x0, top), Y(x1, top)), h = abs(Y(x0, top) - Y(x1, top)); g.fillStyle = C ? 'rgba(150,142,120,.10)' : 'rgba(255,255,255,.20)'; g.fillRect(X(e0), y, X(e1 - e0), h); g.strokeStyle = C ? 'rgba(90,82,66,.22)' : 'rgba(0,0,0,.35)'; g.lineWidth = 1.3 / k; g.strokeRect(X(e0), y, X(e1 - e0), h); };
    for (const top of [1, 0]) {
      for (const f of FOLD) line(0, f, 1, f, top, 3, top ? .24 : .34);                    // knife scores at the folds
      line(0, .36, .97, .36, top, 1.4, .13);                                                // spar, showing through
      tape(.455, .497, 0, 1, top); line(.476, 0, .476, 1, top, 2.4, .5);                    // two sheets, butted and taped
      tape(AIL.e0, AIL.e1, AIL.hx - .055, AIL.hx - .021, top); tape(0, .985, 0, .032, top); // hinge tape, leading-edge tape
      tape(0, .075, 0, 1, top);
      for (let i = 0; i < 14; i++) { const px = X(rnd(.95, .1)), py = Y(rnd(.7, .08), top); g.fillStyle = C ? 'rgba(60,52,40,.45)' : '#222'; g.beginPath(); g.arc(px, py, 2.1 / k, 0, 7); g.fill(); } // pin holes
    }
    const s = AIL.servo, d = .0265; tape(s - d, s + d, AIL.sx0 - .035, AIL.sx1 + .022, 1);
    line(s, .30, s, AIL.sx0 - .035, 1, 1.3, .3); line(s - .012, .645, s + .012, .645, 1, 1.2, .3); // pencil, where the servo was marked out
  });
}

export function createAircraft(small) {
  const root = new THREE.Group(), k = small ? 2 : 1, phys = o => new THREE.MeshPhysicalMaterial(o), std = o => new THREE.MeshStandardMaterial(o);
  const card = { roughness: .54, clearcoat: .22, clearcoatRoughness: .42, bumpScale: .7, side: THREE.DoubleSide };
  const skin = phys({ ...card, ...wingSheet(k) }), sq = sheet(1024 / k, 1024 / k, (g, m) => paper(g, 1024 / k, 1024 / k, m === 'color', k));
  for (const t of Object.values(sq)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(2.6); } // plate UVs are in metres
  const board = phys({ ...card, ...sq });
  const es = sheet(1024 / k, 64, (g, m) => { const C = m === 'color', W = 1024 / k; g.fillStyle = C ? '#e9e3d4' : '#808080'; g.fillRect(0, 0, W, 64); for (let i = 0; i < 2600 / k; i++) { g.fillStyle = C ? `rgba(${i % 2 ? '255,255,250' : '128,112,86'},.20)` : `rgba(${i % 2 ? '255,255,255' : '0,0,0'},.4)`; g.beginPath(); g.arc(rnd(W), rnd(64), rnd(3.2, 1), 0, 7); g.fill(); } if (C) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 0, W, 5); g.fillRect(0, 59, W, 5); g.fillStyle = 'rgba(110,96,74,.38)'; g.fillRect(0, 31, W, 2); } });
  const cutEdge = std({ ...es, roughness: .86, bumpScale: .8, side: THREE.DoubleSide }), foam = std({ color: '#ebe6d9', roughness: .85, side: THREE.DoubleSide }), glue = phys({ color: '#f1ead8', roughness: .22, transparent: true, opacity: .62, clearcoat: .6 }), wood = std({ color: '#c79a5c', roughness: .7 }), ply = std({ color: '#b78a4e', roughness: .62 }), blue = phys({ color: '#0a4fd0', roughness: .24, metalness: .82, clearcoat: .7, clearcoatRoughness: .12 });
  const black = std({ color: '#17181a', roughness: .55 }), dark = std({ color: '#1d2024', roughness: .9, side: THREE.DoubleSide }), steel = std({ color: '#c9ccd0', roughness: .26, metalness: 1 }), alu = std({ color: '#b4b8be', roughness: .34, metalness: 1 }), brass = std({ color: '#c79a4b', roughness: .32, metalness: 1 }), copper = std({ color: '#b5612c', roughness: .34, metalness: .9 }), nylon = phys({ color: '#f1f0ec', roughness: .45, sheen: .2 });
  const wires = ['#d9641c', '#a51d17', '#4a2a1c'].map(c => std({ color: c, roughness: .5 })), signal = std({ color: '#e8e4d8', roughness: .5 });

  // ---- one wing half, mirrored for the other
  function half() {
    const g = new THREE.Group(), n = small ? 26 : 40, surf = (e, s, v) => wingP(e, abs(s), sec(abs(s), s <= 0), v), hx = AIL.hx - .0100, crease = a => withStops(a, FOLD.filter(f => f < abs(a[0])).flatMap(f => [-f, f]));
    const inner = range(0, AIL.e0, 24);
    const full = crease(contour(1, n)), cut = crease(contour(hx, n));
    mesh(grid(inner, full, surf, { uv: wingUV, flip: true }), skin, 0, 0, 0, g);
    mesh(grid(range(AIL.e1, 1, 14), full, surf, { uv: wingUV, flip: true }), skin, 0, 0, 0, g);
    // a cut edge: the end grain of the board, paper either side of foam
    const rib = (e, x0) => mesh(grid([0, .5, 1], crease(range(-1, -x0, 40)).filter(x => x <= -x0), (t, x, v) => wingP(e, -x, lerp(sec(-x, 0), sec(-x, 1), t), v), { uv: (t, x) => [-x * 1.6, t] }), cutEdge, 0, 0, 0, g);
    rib(1, 0);
    // mid bay: the skin is genuinely open over the servo
    const s0 = AIL.servo - .0196, s1 = AIL.servo + .0196, rows = withStops(range(AIL.e0, AIL.e1, 34), [s0, s1]), cols = withStops(cut, [-AIL.sx0, -AIL.sx1]);
    const inPocket = (e, s) => e > s0 && e < s1 && s < -AIL.sx0 && s > -AIL.sx1;
    mesh(grid(rows, cols, surf, { uv: wingUV, flip: true, skip: inPocket }), skin, 0, 0, 0, g);
    // pocket walls and floor
    const lip = [], floor = [], v = new V3(), xs = range(AIL.sx0, AIL.sx1, 6), es = range(s0, s1, 4);
    const ring = [...es.map(e => [e, AIL.sx0]), ...xs.slice(1).map(x => [s1, x]), ...es.slice(0, -1).reverse().map(e => [e, AIL.sx1]), ...xs.slice(1, -1).reverse().map(x => [s0, x])];
    for (const [e, x] of ring) { lip.push(wingP(e, x, sec(x, 1), v).clone()); floor.push(wingP(e, x, lerp(sec(x, 1), sec(x, 0), .93), v).clone()); }
    const wall = grid(range(0, 1, 1), ring.map((_, i) => i).concat(ring.length), (r, c, o) => o.lerpVectors(lip[c % ring.length], floor[c % ring.length], r)); mesh(wall.toNonIndexed(), foam, 0, 0, 0, g).geometry.computeVertexNormals(); mesh(fan(floor), foam, 0, 0, 0, g);
    // cove behind the main skin, and closing ribs either side of the aileron
    mesh(grid(range(AIL.e0, AIL.e1, 20), range(0, 1, 6), (e, t, o) => wingP(e, hx - .014 * sin(t * PI), lerp(sec(hx, 1), sec(hx, 0), t), o)), foam, 0, 0, 0, g);
    for (const e of [AIL.e0, AIL.e1]) rib(e, hx - .02);

    // ---- aileron on its true hinge line
    const gap = .0016, ea = AIL.e0 + gap, eb = AIL.e1 - gap, mid = (sec(AIL.hx, 1) + sec(AIL.hx, 0)) / 2, A = wingP(ea, AIL.hx, mid, new V3()).clone(), Bp = wingP(eb, AIL.hx, mid, new V3()).clone();
    const hinge = new THREE.Group(), xAx = Bp.clone().sub(A).normalize(), up = new V3(0, 1, 0), zAx = new V3().crossVectors(xAx, up).normalize(), yAx = new V3().crossVectors(zAx, xAx);
    const sv = wingP(AIL.servo, AIL.hx, mid, new V3()).clone(), HM = new THREE.Matrix4().makeBasis(xAx, yAx, zAx).setPosition(sv); hinge.applyMatrix4(HM); g.add(hinge);
    const inv = HM.clone().invert(), flap = new THREE.Group(); hinge.add(flap);
    const r = (sec(AIL.hx, 1) - sec(AIL.hx, 0)) / 2, asp = [...range(-1, 0, 14).map(t => [1 - (1 - AIL.hx) * sin((t + 1) * PI / 2), 1, 0]), ...range(0, 1, 12).slice(1, -1).map(t => [AIL.hx, 0, t]), ...range(0, 1, 14).map(t => [AIL.hx + (1 - AIL.hx) * (1 - cos(t * PI / 2)), 0, 0, 1])];
    const aP = (e, i, o) => { const [x, top, t, lo] = asp[i]; if (t) return wingP(e, AIL.hx - r * .35 * sin(t * PI), mid + r * cos(t * PI), o); return wingP(e, x, sec(x, lo ? 0 : 1), o); };
    const ag = grid(range(ea, eb, 24), asp.map((_, i) => i), aP, { flip: true, uv: (e, i) => { const [x, top, t, lo] = asp[i]; return t ? [e, .62] : wingUV(e, lo ? x : -x); } }); ag.applyMatrix4(inv); mesh(ag, skin, 0, 0, 0, flap);
    for (const e of [ea, eb]) mesh(fan(asp.map((_, i) => aP(e, i, new V3()).clone())).applyMatrix4(inv), foam, 0, 0, 0, flap);

    // ---- servo, on its side in the pocket: arm swings in the chordwise plane
    const c = chord(AIL.servo), xs0 = (AIL.sx0 + AIL.sx1) / 2, sp = wingP(AIL.servo, xs0, sec(xs0, 1), new V3()).applyMatrix4(inv), fall = (sec(.6, 1) - sec(.7, 1)) / .1 + TW, S = new THREE.Group(); S.position.set(-.0035, sp.y - .0088, sp.z); S.rotation.x = fall; hinge.add(S);
    const cs = phys({ color: '#1d2023', roughness: .42, clearcoat: .25 });
    mesh(rbox(.0085, .0118, .0228, .0009), cs, -.0042, 0, 0, S); mesh(rbox(.0062, .0119, .0229, .0007), alu, .0033, 0, 0, S); mesh(rbox(.0036, .0118, .0228, .0009), cs, .0083, 0, 0, S);
    mesh(rbox(.0018, .0112, .0318, .0005), cs, .0048, 0, 0, S); for (const z of [-.0138, .0138]) { cyl(.0016, .0012, steel, S, .0061, 0, z, 'x', .0016, 16); cyl(.0007, .0014, dark, S, .0063, 0, z, 'x', .0007, 6); }
    mesh(new THREE.PlaneGeometry(.0165, .0062).rotateX(-PI / 2).rotateY(PI / 2), std({ color: '#c8cbc9', roughness: .5 }), -.0042, .00602, 0, S);
    mesh(new THREE.PlaneGeometry(.0165, .0011).rotateX(-PI / 2).rotateY(PI / 2), std({ color: RED, roughness: .5 }), -.0021, .00606, 0, S);
    const sh = new THREE.Vector2(.0004, .0052); // shaft (y, z) in the servo frame
    cyl(.0052, .0024, cs, S, .0108, sh.x, sh.y, 'x', .0052, 28); cyl(.0023, .0030, brass, S, .0128, sh.x, sh.y, 'x', .0023, 24);
    const AX = .0143, arm = new THREE.Group(); arm.position.set(AX, sh.x, sh.y); S.add(arm);
    const armLen = .0138; { const s = new THREE.Shape(), a = .0036, b = .0019; s.absarc(0, 0, a, PI + .16, 2 * PI - .16); s.absarc(0, armLen, b, 0, PI); for (const y of [armLen, armLen * .76, armLen * .55]) { const h = new THREE.Path(); h.absarc(0, y, .00058, 0, 2 * PI); s.holes.push(h); } const G = new THREE.ExtrudeGeometry(s, { depth: .0014, bevelSize: .0002, bevelThickness: .0002, bevelSegments: 2, curveSegments: 14 }); G.translate(0, 0, -.0007); G.rotateY(PI / 2); mesh(G, nylon, 0, 0, 0, arm); cyl(.0031, .0022, nylon, arm, .0002, 0, 0, 'x', .0031, 24); cyl(.0017, .0012, steel, arm, .0017, 0, 0, 'x', .0017, 18); cyl(.0008, .0013, dark, arm, .0018, 0, 0, 'x', .0008, 6); }
    // lead, three conductors, into the spar tunnel
    wires.forEach((m, i) => tube([[-.0048, -.0025 + i * .0013, -.0116], [-.0062, -.002 + i * .0013, -.0142], [-.0115, -.0015 + i * .0013, -.0150], [-.0165, -.002 + i * .0013, -.0135]], .00062, m, S, 16));

    // ---- control horn on the aileron
    const HX = -.0035 + AX, hz = .0062, slope = (sec(.8, 1) - sec(.9, 1)) / .1 + TW, topA = x => sec(AIL.hx + x / c, 1) * c - mid * c - x * TW, hy = topA(hz), HL = .0135, horn = new THREE.Group(); horn.position.set(HX, hy, hz); flap.add(horn);
    { const s = new THREE.Shape(); s.moveTo(-.0035, 0); s.lineTo(.0105, 0); s.lineTo(.0100, .0010); s.quadraticCurveTo(.0032, .0035, -.0036, HL + .0010); s.absarc(-.0058, HL, .0022, .35, PI + .2); s.quadraticCurveTo(-.0052, .004, -.0035, 0); for (const t of [1, .78, .57]) { const h = new THREE.Path(); h.absarc(-.0058 + (1 - t) * .003, HL * t, .0006, 0, 2 * PI); s.holes.push(h); } const G = new THREE.ExtrudeGeometry(s, { depth: .0012, bevelSize: .00015, bevelThickness: .00015, bevelSegments: 2, curveSegments: 12 }); G.translate(0, 0, -.0006); G.rotateY(-PI / 2); mesh(G, black, 0, 0, 0, horn); const base = mesh(rbox(.0125, .0011, .0165, .0004), black, 0, .0002, .0036, horn); base.rotation.x = slope; for (const [x, z] of [[-.0042, -.002], [.0042, -.002], [-.0042, .009], [.0042, .009]]) cyl(.0011, .0010, steel, horn, x, .0011 - (z - .0036) * slope, z, 'y', .0011, 12); }
    const hole = new THREE.Vector2(hy + HL, hz - .0058); // (y, z) in the aileron frame

    // ---- pushrod: fixed length, both ends solved every frame
    const rod = new THREE.Group(); hinge.add(rod); const o = new THREE.Vector2(S.position.y + sh.x, S.position.z + sh.y), th0 = -.02, tip0 = new THREE.Vector2(o.x + armLen * cos(th0), o.y + armLen * sin(th0)), L = tip0.distanceTo(hole);
    cyl(.00072, L - .012, steel, rod, 0, 0, L / 2 - .004, 'z', .00072, 12); cyl(.00125, .0075, brass, rod, 0, 0, L - .0125, 'z', .00125, 14); // threaded coupler
    for (const s of [-1, 1]) mesh(rbox(.0007, .0030, .0098, .0003), steel, s * .00145, 0, L - .0042, rod); mesh(rbox(.0036, .0030, .0022, .0004), steel, 0, 0, L - .0092, rod); cyl(.00055, .0048, steel, rod, 0, 0, L, 'x', .00055, 10); cyl(.0009, .0004, steel, rod, .0025, 0, L, 'x', .0009, 12);
    cyl(.00065, .0044, steel, rod, 0, 0, 0, 'x', .00065, 10); mesh(rbox(.0016, .0016, .0030, .0004), steel, 0, 0, .0012, rod);
    let th = th0; const set = d => { flap.rotation.x = d; const hyy = hole.x * cos(d) - hole.y * sin(d), hzz = hole.x * sin(d) + hole.y * cos(d);
      for (let i = 0; i < 6; i++) { const f = t => hypot(o.x + armLen * cos(t) - hyy, o.y + armLen * sin(t) - hzz) - L, y = f(th); th = clamp(th - y / ((f(th + 1e-4) - y) / 1e-4), -1.2, 1.2); }
      arm.rotation.x = th; const ay = o.x + armLen * cos(th), az = o.y + armLen * sin(th); rod.position.set(HX, ay, az); rod.rotation.x = -atan2(hyy - ay, hzz - az); };
    set(0); return { g, set, hinge };
  }
  const R = half(), Lw = half(); Lw.g.scale.x = -1; root.add(R.g, Lw.g);

  // ---- sheet parts. plate(): an outline in (z, y) stood on edge. deck(): an outline in (x, z) laid flat.
  const BT = .005, bev = { bevelSize: .0005, bevelThickness: .0005, bevelOffset: -.0005, bevelSegments: 2, curveSegments: 12 };
  const outline = (pts, holes = []) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); return s; };
  const plate = (pts, x, parent = root, t = BT) => mesh(new THREE.ExtrudeGeometry(outline(pts.map(([z, y]) => [-z, y])), { ...bev, depth: t - .001 }).translate(0, 0, .0005 - t / 2).rotateY(PI / 2), [board, foam], x, 0, 0, parent);
  const deck = (pts, y, parent = root, t = BT, holes = []) => { const f = ([x, z]) => [x, -z]; return mesh(new THREE.ExtrudeGeometry(outline(pts.map(f), holes.map(h => h.map(f))), { ...bev, depth: t - .001 }).translate(0, 0, .0005 - t / 2).rotateX(-PI / 2), [board, foam], 0, y, 0, parent); };
  const bead = (a, b, r = .0016) => { const n = 12, w = new THREE.CatmullRomCurve3(range(0, 1, n).map(t => new V3(...a).lerp(new V3(...b), t).add(new V3(rnd(.0005), rnd(.0005), rnd(.0005))))); mesh(new THREE.TubeGeometry(w, 40, r, 6), glue, 0, 0, 0, root).castShadow = false; }; // hot glue

  // ---- pod: two flat cheeks with a curved strip between them, split just behind the nose
  const PW = .050, SEAM = -.006, under = x => { const p = wingP(PW / B, x, (sec(x, 0) + sec(x, 1)) / 2, new V3()); return [p.z, p.y]; };
  const bez = (a, b, c, d, n) => range(0, 1, n).map(t => [0, 1].map(i => (1 - t) ** 3 * a[i] + 3 * t * (1 - t) ** 2 * b[i] + 3 * t * t * (1 - t) * c[i] + t ** 3 * d[i]));
  const chin = bez([-.115, -.100], [-.185, -.100], [-.242, -.088], [-.242, -.050], 22), brow = bez([-.242, -.050], [-.242, -.012], [-.170, .010], [-.096, .042], 24);
  const tuck = range(.04, .97, 24).map(under), split = tuck.findIndex(p => p[0] > SEAM), yTop = tuck[split][1];
  const nose = [[SEAM - .0009, -.100], ...chin, ...brow.slice(1), ...tuck.slice(0, split), [SEAM - .0009, yTop]];
  const back = [...bez([.257, .034], [.252, .014], [.224, .004], [.219, -.034], 10)];
  const main = [[SEAM + .0009, yTop], ...tuck.slice(split), [.196, .052], [.206, .118], [.257, .118], ...back, [.216, -.102], [SEAM + .0009, -.102]];
  const cheek = z => PW * (1 - .17 * clamp((SEAM - z) / .236, 0, 1)); // the nose draws in slightly in plan
  for (const s of [1, -1]) { plate(main, s * PW); const n = plate(nose, 0), P = n.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + s * cheek(P.getZ(i))); }
  const strip = (pts, inset = .0012) => { const d = [], out = []; pts.forEach((p, i) => { if (!i) return; const a = pts[i - 1], l = hypot(p[0] - a[0], p[1] - a[1]), n = max(1, Math.ceil(l / .006)); const m = [(p[1] - a[1]) / l, -(p[0] - a[0]) / l]; for (let j = 0; j <= n; j++) if (j || i === 1 || abs(m[0] * d[0] + m[1] * d[1] - 1) > .05) out.push([lerp(a[0], p[0], j / n) + m[0] * inset, lerp(a[1], p[1], j / n) + m[1] * inset]); d[0] = m[0]; d[1] = m[1]; });
    let L = 0; const len = out.map((p, i) => (L += i ? hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) : 0)); mesh(grid(range(0, out.length - 1, out.length - 1), [-1, 0, 1], (i, x, v) => { const p = out[Math.round(i)]; v.set(x * (cheek(p[0]) - .002), p[1], p[0]); }, { uv: (i, x) => [len[Math.round(i)], x * PW] }), board, 0, 0, 0, root); };
  strip(nose); strip(main);
  for (const s of [1, -1]) { // skewer holes, the seam's tape, and the lead that crosses it
    for (const [z, y] of [[.062, .020], [.066, .030], [.182, .008], [.170, -.002]]) cyl(.0014, .0008, dark, root, s * (PW + .0026), y, z, 'x', .0014, 12);
    const tp = mesh(new THREE.PlaneGeometry(.018, .118).rotateY(s * PI / 2), phys({ color: '#efeadb', transparent: true, opacity: .30, roughness: .16, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), s * (PW + .00275), -.038, SEAM + .008, root); tp.castShadow = false;
  }
  tube([[PW + .003, .038, -.001], [PW + .008, .032, -.004], [PW + .006, .026, .004], [PW + .010, .020, .009], [PW + .003, .015, .012]], .0011, black, root, 24);

  // ---- hatch box over the wing root, with a window cut in its roof
  const HW = .043, Z0 = -.038, Z1 = .136, HY = .110, box = [[-.068, .055], [Z0 - .008, HY], [Z1 + .008, HY], [.166, .045]];
  for (const s of [1, -1]) plate(box, s * HW);
  const hw = HW - BT / 2, wx = .0315;
  deck([[-hw, Z0 - .006], [hw, Z0 - .006], [hw, Z1 + .006], [-hw, Z1 + .006]], HY - .0035, root, BT, [[[-wx, Z0 + .006], [wx, Z0 + .006], [wx, Z1 - .006], [-wx, Z1 - .006]]]);
  for (const [a, b] of [[box[0], box[1]], [box[3], box[2]]]) { const l = hypot(a[0] - b[0], a[1] - b[1]), o = mesh(rbox(2 * hw, l - .001, BT, .0005), board, 0, (a[1] + b[1]) / 2 - .001, (a[0] + b[0]) / 2 + sign(b[0] - a[0]) * .003, root); o.rotation.x = atan2(b[0] - a[0], b[1] - a[1]); }
  const glass = phys({ color: '#dfe9ec', roughness: .03, transparent: true, opacity: .07, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .55, depthWrite: false });
  const cover = mesh(new THREE.PlaneGeometry(2 * wx + .010, Z1 - Z0).rotateX(-PI / 2), glass, 0, HY - .0006, (Z0 + Z1) / 2, root); cover.castShadow = false; cover.renderOrder = 5;

  // ---- receiver > ESP32 > servo rail, in signal order from the nose aft
  const bay = new THREE.Group(); bay.position.set(0, .0725, .245); root.add(bay);
  const pcb = std({ color: '#0b1218', roughness: .5 }), pcb2 = std({ color: '#12233a', roughness: .5 }), can = std({ color: '#c3c6c8', roughness: .3, metalness: 1 }), gold = std({ color: '#d9b15a', roughness: .3, metalness: 1 }), tray = mesh(rbox(.056, .0016, .186, .0006), std({ color: '#a8a294', roughness: .7 }), 0, -.001, -.195, bay);
  const E = new THREE.Group(); E.position.set(0, .0075, -.186); bay.add(E); // ESP32 dev board, about 28 x 52 mm
  mesh(rbox(.0280, .0016, .0520, .0006), pcb, 0, 0, 0, E); mesh(rbox(.0180, .0008, .0255, .0003), std({ color: '#0c0f12', roughness: .45 }), 0, .0012, -.0140, E); mesh(rbox(.0158, .0030, .0176, .0005), can, 0, .0030, -.0110, E);
  { const m = std({ color: '#c9a557', roughness: .35, metalness: 1 }); let x = -.0072; for (let i = 0; i < 7; i++) { mesh(new THREE.BoxGeometry(.0005, .0001, .0040), m, x, .00168, -.0236, E); if (i < 6) mesh(new THREE.BoxGeometry(.0024, .0001, .0005), m, x + .0012, .00168, i % 2 ? -.0218 : -.0254, E); x += .0024; }
    const n = 15, pads = new THREE.InstancedMesh(new THREE.CylinderGeometry(.00062, .00062, .0034, 8), gold, n * 2), soc = [-1, 1], M = new THREE.Matrix4(); for (let i = 0; i < n; i++) soc.forEach((s, j) => pads.setMatrixAt(i * 2 + j, M.makeTranslation(s * .0127, .0010, -.0190 + i * .00254))); E.add(pads); for (const s of soc) mesh(rbox(.0024, .0024, .0390, .0003), black, s * .0127, -.0019, -.0012, E); }
  mesh(rbox(.0078, .0028, .0058, .0008), can, 0, .0020, .0242, E); mesh(rbox(.0060, .0014, .0060, .0003), black, .0040, .0014, .0085, E); mesh(rbox(.0042, .0018, .0032, .0003), black, -.0060, .0016, .0090, E); for (const s of [-1, 1]) { mesh(rbox(.0034, .0016, .0034, .0003), can, s * .0086, .0015, .0208, E); cyl(.0009, .0010, black, E, s * .0086, .0026, .0208, 'y', .0009, 12); }
  for (let i = 0; i < 12; i++) mesh(new THREE.BoxGeometry(.0011, .0006, .0006), i % 3 ? std({ color: '#b8a990', roughness: .5 }) : black, -.0085 + (i % 6) * .0032, .0011, .0035 + (i > 5 ? .0105 : 0), E);
  const led = new THREE.MeshBasicMaterial({ color: '#ff5a33' }); mesh(new THREE.BoxGeometry(.0018, .0009, .0012), led, -.0062, .0012, .0150, E);
  const X = new THREE.Group(); X.position.set(.002, .005, -.254); bay.add(X); mesh(rbox(.0165, .0012, .0250, .0004), pcb2, 0, 0, 0, X); mesh(rbox(.0085, .0014, .0085, .0003), can, 0, .0012, -.0035, X); mesh(rbox(.0045, .0010, .0045, .0002), black, .0010, .0010, .0060, X); mesh(rbox(.0030, .0018, .0030, .0003), gold, -.0055, .0013, -.0100, X);
  const J = new THREE.Group(); J.position.set(0, .004, -.126); bay.add(J); mesh(rbox(.0340, .0014, .0150, .0005), pcb, 0, 0, 0, J); for (let i = 0; i < 6; i++) { mesh(rbox(.0040, .0070, .0078, .0004), black, -.0130 + i * .0052, .0040, 0, J); }
  // looms: receiver to board, board to rail, rail to wings
  [signal, wires[1], black, wires[0]].forEach((m, i) => tube([[-.0025 + i * .0016, .0055, -.2425], [-.0040 + i * .0020, .0120, -.2340], [-.0060 + i * .0022, .0125, -.2240], [-.0127, .0110 + i * .0002, -.2050 + i * .00254]], .00058, m, bay, 24));
  for (let i = 0; i < 6; i++) tube([[.0127, .0105, -.1975 + i * .0051], [.0165 + .0002 * i, .0125, -.1790 + i * .0035], [.0120 - i * .0035, .0145, -.1480], [-.0130 + i * .0052, .0100, -.1300]], .00058, [signal, wires[0], signal, wires[0], signal, wires[1]][i], bay, 30);
  for (const s of [-1, 1]) for (const n of [0, 1]) wires.forEach((m, i) => tube([[s * (.0130 - n * .0052) + (i - 1) * .0011, .0110, -.1230], [s * (.0140 - n * .004) + (i - 1) * .0011, .0135, -.1130], [s * .0180 + (i - 1) * .0011, .0060 + n * .002, -.1020], [s * .0210 + (i - 1) * .0011, .001, -.0900]], .00060, m, bay, 20));
  for (const s of [-1, 1]) tube([[s * .001, .0065, -.2660], [s * .012, .0100, -.2750], [s * .0240, .0060, -.2820], [s * .0350, -.004, -.2900]], .00055, black, bay, 20);

  // ---- boom: a square tube of board, with the ply clamp half way along
  const BY = -.0705, BH = .024, BW = .023, Z9 = .865, side = [[.19, BY - BH], [.79, BY - BH], [Z9, BY + .004], [Z9, BY + BH], [.19, BY + BH]];
  for (const s of [1, -1]) plate(side, s * BW);
  for (const [y, z] of [[BY + BH - .0033, Z9], [BY - BH + .0033, .79]]) deck([[-.0205, .19], [.0205, .19], [.0205, z - .001], [-.0205, z - .001]], y);
  { const l = hypot(Z9 - .79, BH + .004), o = mesh(rbox(.041, .004, l, .0004), board, 0, BY - (BH - .004) / 2 + .003, (Z9 + .79) / 2, root); o.rotation.x = -atan2(BH + .004, Z9 - .79); }
  mesh(rbox(.041, BH - .006, .004, .0004), board, 0, BY + (BH + .004) / 2 - .0005, Z9 - .003, root);
  for (const s of [1, -1]) { bead([s * (BW + .003), BY - BH, .218], [s * (BW + .003), BY + BH, .218], .0022); mesh(rbox(.0022, .052, .030, .0004), ply, s * (BW + .0037), BY, .392, root); for (const y of [-.016, .016]) for (const z of [-.009, .009]) { cyl(.0026, .0018, steel, root, s * (BW + .0056), BY + y, .392 + z, 'x', .0026, 14); cyl(.0011, .0006, dark, root, s * (BW + .0066), BY + y, .392 + z, 'x', .0011, 6); } }
  mesh(rbox(.052, .0022, .030, .0004), ply, 0, BY + BH + .0012, .392, root);
  mesh(rbox(.0474, .0003, .014, .0001), foam, 0, BY + BH + .0002, .520, root); // tape where two lengths join

  // ---- tail: flat plates. Fin over tailplane, a dowel brace each side
  const TY = BY + BH + .003, EH = .805, TS = .25, tail = [], tz = x => lerp(.595, .735, x / TS);
  deck([[0, tz(0)], [TS, tz(TS)], [TS, EH], [-TS, EH], [-TS, tz(TS)]], TY);
  const el = new THREE.Group(); el.position.set(0, TY, EH + .0014); root.add(el); tail.push(el);
  deck([[-TS, 0], [TS, 0], [TS - .006, .058], [-TS + .006, .058]], 0, el);
  const FY = TY + BT / 2; plate([[.555, FY - BT], [.600, FY - BT], [.600, FY], [EH - .002, FY], [EH - .002, FY + .206], [.728, FY + .206]], 0);
  plate([[EH - .0004, FY + .012], [EH + .055, FY + .060], [EH + .055, FY + .206], [EH - .0004, FY + .206]], 0);
  for (const s of [1, -1]) {
    const a = new V3(s * .0015, FY + .166, .778), b = new V3(s * .196, TY + .001, .778), d = b.clone().sub(a), o = mesh(new THREE.CylinderGeometry(.0016, .0016, d.length() + .008, 10), wood, 0, 0, 0, root); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
    for (const p of [a, b]) { const m = mesh(new THREE.SphereGeometry(.0036, 12, 8), glue, p.x + s * .001, p.y + .001, p.z, root); m.scale.set(1, .8, 1.3); }
    bead([s * .0034, FY + .0006, .61], [s * .0034, FY + .0006, .795], .0013);
  }
  { mesh(rbox(.0012, .016, .009, .0004), black, .012, .009, .006, el); tube([[.012, TY + .015, EH + .006], [.012, TY + .012, .70], [.012, TY + .006, .50], [.012, TY + .004, .22]], .0007, steel, root, 24); } // elevator pushrod
  tube([[-.018, -.100, .150], [-.022, -.112, .175], [-.024, -.124, .225], [-.024, -.128, .275]], .0008, black, root, 20); // receiver whip

  // ---- outrunner and propeller
  const mot = new THREE.Group(); mot.position.set(0, .076, .2590); mot.rotation.y = PI; mot.scale.setScalar(.82); root.add(mot); mesh(rbox(.044, .044, .003, .003), ply, 0, .076, .2585, root); // pusher: everything below faces aft
  cyl(.0200, .0030, alu, mot, 0, 0, -.0015, 'z', .0200, 36); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .785; cyl(.0019, .0022, steel, mot, .0150 * cos(a), .0150 * sin(a), -.0038, 'z', .0019, 14); }
  for (let i = 0; i < 12; i++) { const a = i * PI / 6, o = mesh(new THREE.CapsuleGeometry(.0024, .0105, 4, 10), copper, .0112 * cos(a), .0112 * sin(a), -.0155, mot); o.rotation.x = PI / 2; } cyl(.0085, .017, dark, mot, 0, 0, -.0140, 'z', .0085, 20);
  const spin = new THREE.Group(); mot.add(spin); { const pr = [[.0152, -.0060], [.0172, -.0060], [.0172, -.0205], [.0165, -.0222], [.0150, -.0228], [.0148, -.0215], [.0154, -.0200], [.0152, -.0060]].map(p => new THREE.Vector2(p[0], p[1])); const b = mesh(new THREE.LatheGeometry(pr, 48), blue, 0, 0, 0, spin); b.rotation.x = PI / 2; b.scale.y = 1; b.material.side = THREE.DoubleSide;
    for (let i = 0; i < 14; i++) { const a = i * PI / 7, o = mesh(new THREE.BoxGeometry(.0048, .0009, .0125), steel, .0148 * cos(a), .0148 * sin(a), -.0135, spin); o.rotation.z = a + PI / 2; } for (let i = 0; i < 6; i++) { const a = i * PI / 3, o = mesh(rbox(.0110, .0030, .0016, .0004), blue, .0098 * cos(a), .0098 * sin(a), -.0222, spin); o.rotation.z = a; } cyl(.0050, .0050, blue, spin, 0, 0, -.0235, 'z', .0050, 24); }
  cyl(.0088, .0072, std({ color: '#5b6167', roughness: .4 }), spin, 0, 0, -.0302, 'z', .0088, 28); cyl(.0078, .0024, blue, spin, 0, 0, -.0262, 'z', .0078, 32); cyl(.0068, .0068, blue, spin, 0, 0, -.0370, 'z', .0062, 6); cyl(.0030, .0190, steel, spin, 0, 0, -.0400, 'z', .0030, 16); { const n = mesh(new THREE.SphereGeometry(.0052, 20, 12), blue, 0, 0, -.0420, spin); n.scale.z = 1.7; } // prop adapter and nut
  const PR = .093, blade = s => grid(range(.09, 1, 26), contour(1, 12), (e, x, v) => { const t = abs(x), c = .0200 * (e < .16 ? lerp(.5, .72, (e - .09) / .07) : lerp(.72, 1.06, smooth(.1, .42, e)) * pow(max(0, 1 - pow(e, 7)), .5) * lerp(1, .62, smooth(.4, 1, e))) + .0004, r = e * PR, p = atan2(.100, 2 * PI * r), cx = (t - .32) * c, cy = af(t, x <= 0, .045, .4, lerp(.22, .10, smooth(.09, .5, e))) * c, X = -(cx * cos(p) - cy * sin(p)), Zz = cy * cos(p) + cx * sin(p); v.set(s * X, s * r, Zz - .0300); }, { flip: false });
  const N = small ? 28 : 44, pm = phys({ color: '#5b6167', roughness: .32, clearcoat: .6, transparent: true, depthWrite: false, side: THREE.DoubleSide }), wgt = new Float32Array(N), props = [];
  for (let i = 0; i < N; i++) wgt[i] = (.16 * pow(1 - i / N, 1.1) + .018) * 22 / N * .72;
  pm.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float wgt; varying float vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=wgt;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vW;').replace('#include <opaque_fragment>', 'diffuseColor.a*=vW;\n#include <opaque_fragment>'); };
  for (const s of [1, -1]) { const G = blade(s); G.setAttribute('wgt', new THREE.InstancedBufferAttribute(wgt, 1)); const im = new THREE.InstancedMesh(G, pm, N); im.frustumCulled = false; im.renderOrder = 4; mot.add(im); props.push(im); }
  const M4 = new THREE.Matrix4(); let ang = .5;
  const glow = new THREE.Color();
  return {
    root, ail: { R: R.hinge, L: Lw.hinge }, bay: E,
    /** Radians. Aileron is positive for a right roll; elevator positive for nose up. dt advances the propeller. */
    pose(aileron, elevator, dt, time) {
      R.set(-aileron); Lw.set(aileron); for (const f of tail) f.rotation.x = -elevator; ang += dt * 57; spin.rotation.z = ang;
      for (let i = 0; i < N; i++) { M4.makeRotationZ(ang - i / N * 1.5 * (dt ? 1 : 1)); for (const p of props) p.setMatrixAt(i, M4); } for (const p of props) p.instanceMatrix.needsUpdate = true;
      const b = time % 1.6 < .09 || (time % 1.6 > .22 && time % 1.6 < .31) ? 1 : .12; led.color.copy(glow.set('#ff5226')).multiplyScalar(9 * b);
    },
  };
}
export const SPAN = 2 * B * cos(DI);
