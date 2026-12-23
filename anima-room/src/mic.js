// The microphone: a woven-wire head in a steel yoke on a weighted base. Metres, origin where it touches the table.
import { T, V, mat4, finish, rbox, lathe, tube, deform } from './geo.js';
import { patch } from './glsl.js';
// head profile [radius, height] by arc parameter: straight sides, then a full round top
const HR = .0305, S0 = .004, S1 = .034, prof = t => { const L = S1 - S0, q = HR * Math.PI / 2 * .8, s = t * (L + q); if (s < L) return [HR, S0 + s, 1, 0]; const a = (s - L) / (HR * .8) ; return [HR * Math.cos(a) ** .82, S1 + HR * .82 * Math.sin(a), Math.cos(a), Math.sin(a)]; };
function weave() { // over-under woven wire; each wire is real geometry
  const M = 64, K = 27, TOP = .93, w = .00044, amp = .00046, pos = [], nor = [], idx = [], SD = 5;
  const wire = (n, closed, fn) => { const b = pos.length / 3, P = [], O = []; for (let i = 0; i < n; i++) { const [p, o] = fn(i); P.push(p); O.push(o); } for (let i = 0; i < n; i++) { const a = P[closed ? (i + n - 1) % n : Math.max(0, i - 1)], c = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = c.clone().sub(a).normalize(), s = t.clone().cross(O[i]).normalize(), u = s.clone().cross(t); for (let k = 0; k < SD; k++) { const h = k / SD * Math.PI * 2, d = s.clone().multiplyScalar(Math.cos(h)).addScaledVector(u, Math.sin(h)); pos.push(P[i].x + d.x * w, P[i].y + d.y * w, P[i].z + d.z * w); nor.push(d.x, d.y, d.z); } }
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < SD; k++) { const a = b + i * SD + k, c = b + i * SD + (k + 1) % SD, i2 = (i + 1) % n, e = b + i2 * SD + k, f = b + i2 * SD + (k + 1) % SD; idx.push(a, e, c, c, e, f); } };
  const pt = (t, a, off) => { const [r, y, nr, ny] = prof(t), l = Math.hypot(nr, ny), R = r + off * nr / l; return [V(R * Math.cos(a), y + off * ny / l, R * Math.sin(a)), V(nr * Math.cos(a), ny, nr * Math.sin(a)).normalize()]; };
  for (let k = 0; k <= K; k++) wire(M * 4, true, i => pt(k / K * TOP, i / (M * 4) * Math.PI * 2, amp * Math.cos(i / 4 * Math.PI) * (k % 2 ? 1 : -1)));
  for (let m = 0; m < M; m++) wire(K * 4 + 1, false, i => pt(i / (K * 4) * TOP, m / M * Math.PI * 2, -amp * Math.cos(i / 4 * Math.PI) * (m % 2 ? -1 : 1)));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const knurl = (r, h, n, d = .0005) => { const rows = 8, g = lathe([[0, 0], [r - .0008, 0], ...Array.from({ length: rows + 1 }, (_, i) => [r, .0008 + (h - .0016) * i / rows]), [r - .0008, h], [0, h]], n * 2); let i = 0; return deform(g, v => { const a = Math.atan2(v.z, v.x), q = Math.hypot(v.x, v.z); if (q > r - .0002) { const c = Math.cos(a * n + v.y / h * 9) * Math.cos(a * n - v.y / h * 9), k = 1 + d * c / r; v.x *= k; v.z *= k; } }); };
export async function makeMic(U, breathe) {
  const root = new T.Group(), head = new T.Group(), live = (c, p, k) => { const obj = { value: new T.Matrix4() }, m = patch(new T.MeshPhysicalMaterial({ color: new T.Color(...c), ...p }), k, { U: { ...U, uObj: obj }, live: true }); m.userData.obj = obj; return m; };
  const steel = () => live([.80, .765, .71], { metalness: 1, roughness: .27 }, 'turned'), black = () => live([.017, .018, .019], { roughness: .43 }, 'crinkle'), rubber = () => live([.012, .012, .013], { roughness: .7 }, 'plain'), wire = () => live([.86, .82, .75], { metalness: 1, roughness: .24 }, 'turned');
  const put = (g, geo, mat, m, crease = 38) => { geo = geo.attributes.normal ? geo : finish(geo, crease); if (m) geo.applyMatrix4(m); const o = new T.Mesh(geo, mat); o.onBeforeRender = () => mat.userData.obj?.value.copy(o.matrixWorld); g.add(o); return o; };
  // base: rubber foot, cast body, turned bright edge, sunk top
  put(root, lathe([[0, 0], [.0475, 0], [.0485, .0008], [.0485, .003], [0, .003]], 96), rubber());
  put(root, lathe([[.0480, .0026], [.0515, .0028], [.0525, .0040], [.0525, .0128]], 128), black());
  put(root, lathe([[.0525, .0128], [.0529, .0131], [.0529, .0142], [.0506, .0168], [.0494, .0170], [.0488, .0164]], 128), steel(), null, 22);
  put(root, lathe([[.0488, .0164], [.0480, .0158], [.030, .0172], [.0165, .0180], [.0160, .0176]], 128), black());
  put(root, lathe([[.0160, .0172], [.0158, .0188], [.0150, .0196], [.0098, .0196], [.0090, .0204], [.0090, .0225], [.0062, .0232]], 72), steel(), null, 22);
  put(root, knurl(.0098, .0120, 44), steel(), mat4([0, .0262, 0]), 60); put(root, lathe([[.0062, .022], [.0062, .0262], [.0085, .0262]], 40), steel()); put(root, lathe([[.0085, .0382], [.0085, .0392], [.0062, .0402], [.0062, .0615], [.0086, .0622], [.0092, .0632], [.0092, .0668], [0, .0668]], 48), steel(), null, 22);
  await breathe();
  // yoke: one bent strip
  const Y = .0675, X = .0405, PY = .1285; { const pts = [], add = (x, y, a) => pts.push([x, y, a]); add(-X, PY, 0); for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; add(-X + .017 * (1 - Math.cos(a)), Y + .017 * (1 - Math.sin(a)), a); } for (let i = 12; i >= 0; i--) { const a = i / 12 * Math.PI / 2; add(X - .017 * (1 - Math.cos(a)), Y + .017 * (1 - Math.sin(a)), Math.PI - a); } add(X, PY, Math.PI);
    const n = pts.length, pr = [[-1, -.8], [-1, .8], [-.86, 1], [.86, 1], [1, .8], [1, -.8], [.86, -1], [-.86, -1]], pos = [], idx = []; for (const [x, y, a] of pts) for (const [u, v] of pr) { const nx = Math.cos(a), ny = Math.sin(a); pos.push(x + nx * v * .0013, y + ny * v * .0013, u * .0072); } for (let i = 0; i < n - 1; i++) for (let k = 0; k < 8; k++) { const a = i * 8 + k, b = i * 8 + (k + 1) % 8; idx.push(a, a + 8, b, b, a + 8, b + 8); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = steel(); m.side = T.DoubleSide; put(root, g, m, null, 40);
    for (const s of [-1, 1]) { const R = [0, 0, -s * Math.PI / 2], at = d => mat4([s * d, PY, 0], R); put(root, lathe([[0, 0], [.0078, 0], [.0084, .0005], [.0084, .0021], [.0078, .0026], [0, .0026]], 48), steel(), at(X - .0013)); put(root, lathe([[0, 0], [.0044, 0], [.0044, .0026], [0, .0026]], 32), rubber(), at(X + .0013)); put(root, knurl(.0092, .0088, 34, .0007), black(), at(X + .0036), 60); put(root, lathe([[0, .0004], [.0052, .0004], [.0062, 0], [.0066, 0], [.0066, .0007], [.006, .0012], [0, .0012]], 40), steel(), at(X + .0122)); put(root, lathe([[0, 0], [.0052, 0], [.0052, .008], [0, .008]], 32), steel(), at(X - .0100)); } }
  await breathe();
  // head
  head.position.set(0, PY, 0); head.rotation.set(.20, 0, 0); root.add(head);
  put(head, lathe([[0, -.0600], [.0080, -.0600], [.0092, -.0592], [.0092, -.0545], [.0120, -.0530], [.0190, -.0500], [.0262, -.0445], [.0300, -.0370], [.0310, -.0290], [.0310, -.0092]], 128), black());
  put(head, lathe([[.0305, -.0098], [.0318, -.0092], [.0325, -.0085], [.0325, -.0048], [.0319, -.0042], [.0319, -.0034], [.0325, -.0028], [.0325, .0032], [.0319, .0040], [.0296, .0042]], 160), steel(), null, 22);
  put(head, lathe([[0, .001], [.0264, .001], [.0264, .0335], [.0225, .0475], [.0125, .0555], [0, .0575]], 64), live([.007, .007, .0075], { roughness: .8 }, 'plain'));
  await breathe(); put(head, weave(), wire()); await breathe();
  { const [r, y] = prof(.93); put(head, lathe([[0, .0042], [.004, .0039], [r + .0006, .0014], [r + .0016, .0002], [r + .0014, -.0008], [r - .001, -.001]].reverse(), 64), steel(), mat4([0, y, 0]), 60); }
  for (const a of [.62, Math.PI - .62]) { const m = new T.Matrix4().makeRotationY(-(a - Math.PI / 2)).multiply(mat4([0, -.021, .0308], [Math.PI / 2, 0, 0])); put(head, lathe([[0, .0001], [.0011, .0001], [.0012, .0007], [.0023, .0006], [.0025, 0]].reverse(), 24), steel(), m); }
  put(head, lathe([[.0312, -.0402 + .0095], [.0314, -.0302], [.0312, -.0297]], 128), steel()); // engraved line, worn to metal
  // status light, sunk in the base
  const led = new T.Mesh(new T.CircleGeometry(.0011, 24), new T.MeshBasicMaterial({ color: new T.Color(1.6, .62, .12) })); led.rotation.x = -Math.PI / 2 + .07; led.position.set(0, .01705, .0375); root.add(led); put(root, lathe([[.0012, .0002], [.0018, .0004], [.0022, 0]], 32), steel(), mat4([0, .01675, .0375], [.07, 0, 0]));
  await breathe();
  // cable and ribbed strain relief, leaving from the back
  const ex = V(-.0515, .0085, -.012); put(root, tube([ex, V(-.066, .0082, -.0155), V(-.078, .0062, -.0185)], t => .0042 - .0012 * t + .0004 * Math.sin(t * 60), 20, 60), rubber(), null, 70);
  put(root, tube([V(-.074, .0068, -.0175), V(-.095, .0031, -.024), V(-.15, .0027, -.06), V(-.20, .0027, -.16), V(-.19, .0027, -.30), V(-.24, .0027, -.43), V(-.36, .0027, -.50), V(-.455, .0029, -.52), V(-.4755, -.012, -.523), V(-.477, -.08, -.523), V(-.47, -.5, -.525)], .0026, 12, 170), rubber(), null, 70);
  return root;
}
