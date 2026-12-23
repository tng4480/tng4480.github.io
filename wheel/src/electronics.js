// What sits behind the carbon: one board, its looms, and the lead to the PC. The layout is an illustration.
import * as THREE from '../../vendor/three.module.min.js';
import { M, material, canvasTexture, rng } from './materials.js';
import { V3, slab, outline, circle, mesh, box, lathe, instanced, tube } from './geometry.js';
import { SWITCH } from './wheel.js';

const W = 12.7, H = 8.8, CY = -.1, TOP = -2.30, T = .16;          // board, and the height of its upper face
export const PADDLE_RUN = [[-5.35, .1], [-4.9, .1], [-4.3, 1.0], [-2.6, 1.0], [-2.1, .5], [-.62, .5]];
export const USB_RUN = [[.95, 1.45], [.95, 2.15], [1.65, 2.85], [3.35, 2.85], [3.7, 3.2], [3.7, 3.75]];
export const CHIP = new V3(.35, .35, TOP), PORT = new V3(3.7, 4.3, TOP + .16);
const C = [CHIP.x, CHIP.y];

function artwork() {
  const k = 200, w = W * k, h = H * k, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d'), r = rng(5); const X = (x) => (x + W / 2) * k, Y = (y) => (H / 2 - (y - CY)) * k;
  g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
  // poured copper, seen as a slightly paler shape under the mask, with clearance round everything
  g.fillStyle = '#0d1215'; g.fillRect(k * .15, k * .15, w - k * .3, h - k * .3);
  const run = (pts, wd, col = '#1a2226') => { for (const [c, q] of [['#07090b', wd + .16], [col, wd]]) { g.strokeStyle = c; g.lineWidth = q * k; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); } };
  const pads = [], pad = (x, y, a, b, rd) => pads.push([x, y, a, b, rd]);
  // every control has its own way in to the controller
  for (let i = 0; i < 8; i++) { const x = -4.9 + i * .5, py = C[1] - 1.18; run([[x, -3.4], [x, -2.5 + i * .11], [C[0] - .7 + i * .2, -2.0 + (i < 4 ? i : 7 - i) * .1], [C[0] - .7 + i * .2, py]], .07); }
  for (let i = 0; i < 8; i++) { const y = C[1] - .7 + i * .2; run([[C[0] + 1.18, y], [2.3 + (i < 4 ? i : 7 - i) * .12, y], [3.4 + i * .1, -.6 - i * .32 + 1.0], [5.2, -.6 - i * .5 + 1.4]], .07); }
  for (let i = 0; i < 5; i++) run([[C[0] - 1.18, C[1] - .6 + i * .2 - .2], [-2.4 - i * .12, C[1] - .6 + i * .2 - .2], [-3.2 - i * .1, -1.2 + i * .1], [-5.1, -1.2 - i * .5 + .6]], .07);
  run(PADDLE_RUN, .13); run(USB_RUN, .10); run(USB_RUN.map(([x, y]) => [x + .24, y - (x > 1.2 && x < 3.6 ? .24 : 0)]), .10);
  for (let i = 0; i < 90; i++) { const x = (r() - .5) * (W - 1), y = CY + (r() - .5) * (H - 1); if (Math.hypot(x - C[0], y - C[1]) < 1.7) continue; g.fillStyle = '#1b2327'; g.beginPath(); g.arc(X(x), Y(y), .075 * k, 0, 7); g.fill(); g.fillStyle = '#030303'; g.beginPath(); g.arc(X(x), Y(y), .035 * k, 0, 7); g.fill(); }
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { pad(C[0] - .75 + i * .1, C[1] + s * 1.08, .055, .24); pad(C[0] + s * 1.08, C[1] - .75 + i * .1, .24, .055); }
  for (const [x, y] of [[-W / 2 + .5, CY + H / 2 - .5], [W / 2 - .5, CY + H / 2 - .5], [-W / 2 + .5, CY - H / 2 + .5], [W / 2 - .5, CY - H / 2 + .5]]) pad(x, y, .62, .62, 1);
  for (const [x, y] of PARTS) { pad(x - .13, y, .10, .15); pad(x + .13, y, .10, .15); }
  for (let i = 0; i < 6; i++) pad(-2.6 + i * .35, 3.55, .2, .2, 1);
  for (const [x, y, a, b, rd] of pads) { g.clearRect(X(x - a / 2), Y(y + b / 2), a * k, b * k); if (rd) { g.fillStyle = '#07090b'; g.fillRect(X(x - a / 2), Y(y + b / 2), a * k, b * k); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(X(x), Y(y), a / 2 * k, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(204,146,64,.4)'; g.fill(); } else { g.fillStyle = 'rgba(204,146,64,.4)'; g.fillRect(X(x - a / 2), Y(y + b / 2), a * k, b * k); } }
  g.fillStyle = g.strokeStyle = '#a9a9a2'; g.lineWidth = .035 * k; const t = (s, x, y, z = .30) => { g.font = `600 ${z * k}px "Instrument Sans"`; g.textAlign = 'center'; g.fillText(s, X(x), Y(y)); };
  t('PADDLE L', -4.5, 1.62, .27); t('PADDLE R', 5.2, 2.75, .27); t('USB', 4.75, 3.65, .30); t('BUTTONS', -3.15, -3.05 + .1, .24); t('ROTARIES', 4.4, -4.05, .24);
  g.strokeRect(X(C[0] - 1.3), Y(C[1] + 1.3), 2.6 * k, 2.6 * k); g.beginPath(); g.arc(X(C[0] - 1.45), Y(C[1] + 1.12), .06 * k, 0, 7); g.fill();
  return canvasTexture(cv, 16);
}
const PARTS = (() => { const r = rng(21), o = []; for (const [x, y] of [[-1.3, 1.85], [-.8, 1.95], [2.1, 1.7], [2.1, 1.3], [-1.6, -1.15], [2.05, -.95], [-2.9, 2.2], [-2.9, 1.8], [4.6, 1.9], [5.0, 1.5], [-4.2, 2.3], [-3.7, 2.3], [.2, 2.2], [-4.6, -1.6], [-4.2, -.4], [4.3, -3.2], [2.6, -3.0], [3.0, -3.4]]) o.push([x, y, r() < .5]); return o; })();

function jst(n, colour) { // a small shrouded header with its plug in
  const g = new THREE.Group(), w = n * .2 + .3, m = material({ albedo: colour, rough: .5 }); g.add(box(w, .62, .52, m, 0, 0, .26, .03)); g.add(box(w - .14, .34, .24, m, 0, .02, .60, .03));
  for (let i = 0; i < n; i++) g.add(box(.07, .30, .05, M.nickel, (i - (n - 1) / 2) * .2, .43, .03, .01)); return g;
}
function runMesh(pts, wd) { // copper as a real raised ribbon, with distance along it for the shader
  const P = [], A = [], I = []; let s = 0; const v = pts.map((p) => new THREE.Vector2(...p));
  v.forEach((p, i) => { const a = v[Math.max(0, i - 1)], b = v[Math.min(v.length - 1, i + 1)], u = p.clone().sub(a).normalize(), w = b.clone().sub(p).normalize(); if (i) s += p.distanceTo(a); const t = u.lengthSq() < .1 ? w : w.lengthSq() < .1 ? u : u.clone().add(w).normalize(), n = new THREE.Vector2(-t.y, t.x), k = wd / 2 / Math.max(.5, u.lengthSq() < .1 || w.lengthSq() < .1 ? 1 : Math.sqrt((1 + u.dot(w)) / 2));
    for (const q of [-1, 1]) { P.push(p.x + n.x * k * q, p.y + n.y * k * q, 0); A.push(s, q, 0, 1); } if (i) { const c = i * 2; I.push(c - 2, c, c - 1, c - 1, c, c + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); return { g, len: s };
}

export function buildElectronics() {
  const root = new THREE.Group(), white = [.46, .44, .39];
  const bs = outline([[W / 2, CY + H / 2, .5], [-W / 2, CY + H / 2, .5], [-W / 2, CY - H / 2, .5], [W / 2, CY - H / 2, .5]]); root.add(mesh(slab(bs, TOP - T, TOP - .006, .012, 1), material({ albedo: [.045, .042, .030], rough: .6 })));
  root.add(mesh(new THREE.PlaneGeometry(W - .02, H - .02), material({ map: artwork(), rough: .42, coat: .85, coatRough: .085 }), 0, CY, TOP));
  for (const [x, y] of [[-W / 2 + .5, CY + H / 2 - .5], [W / 2 - .5, CY + H / 2 - .5], [-W / 2 + .5, CY - H / 2 + .5], [W / 2 - .5, CY - H / 2 + .5]]) root.add(mesh(lathe([[.27, 0], [.27, .08], [.20, .15], [.12, .15], [.10, .05], [0, .05]], 28), M.steel, x, y, TOP));
  // controller
  root.add(box(1.86, 1.86, .24, material({ albedo: [.020, .020, .021], rough: .52, coat: .25, coatRough: .3 }), CHIP.x, CHIP.y, TOP + .15, .035), mesh(new THREE.CircleGeometry(.08, 20), M.plastic, CHIP.x - .7, CHIP.y + .7, TOP + .2715));
  const leg = new THREE.BoxGeometry(.05, .24, .03), legs = []; for (let i = 0; i < 16; i++) for (let s = 0; s < 4; s++) legs.push((o) => { const a = s * Math.PI / 2, q = -.75 + i * .1; o.rotation.z = a; o.position.set(CHIP.x + Math.cos(a) * q - Math.sin(a) * 1.02, CHIP.y + Math.sin(a) * q + Math.cos(a) * 1.02, TOP + .045); }); root.add(instanced(leg, M.nickel, legs));
  for (const [x, y, d] of PARTS) root.add(box(.26, .16, .11, d ? material({ albedo: [.15, .105, .06], rough: .5 }) : M.plastic, x, y, TOP + .06, .012), box(.06, .165, .115, M.nickel, x - .12, y, TOP + .06, .01), box(.06, .165, .115, M.nickel, x + .12, y, TOP + .06, .01));
  root.add(box(.62, .28, .14, M.brushed, -1.7, 2.5, TOP + .08, .05)); root.add(box(.9, .62, .22, M.plastic, 4.8, .75, TOP + .12, .03)); for (let i = 0; i < 3; i++) root.add(box(.12, .24, .04, M.nickel, 4.5 + i * .3, .35, TOP + .03, .01));
  // headers
  const add = (n, x, y, rz, col = white) => { const j = jst(n, col); j.position.set(x, y, TOP); j.rotation.z = rz; root.add(j); return j; };
  add(2, -5.72, .1, Math.PI / 2 * 3); add(2, 5.75, 1.9, Math.PI / 2); add(8, -3.15, -3.85, 0); add(8, 5.6, -1.4, Math.PI / 2); add(5, -5.6, -1.75, Math.PI / 2 * 3);
  // paddle switch lead: a twisted pair through a notch in the wall
  const tw = (ph, col) => { const p = [[SWITCH.x + .2, SWITCH.y - .9 + ph * .12, SWITCH.z + .35], [-8.45, .35 + ph * .12, -2.9], [-7.9, .15 + ph * .1, -1.6]]; for (let i = 0; i <= 8; i++) { const u = i / 8, a = u * 9 + (ph > 0 ? 0 : Math.PI); p.push([-7.5 + u * 1.3, .1 + Math.cos(a) * .10, -1.35 - u * .32 + Math.sin(a) * .10]); } p.push([-6.0, .1 + ph * .1, TOP + .60]); return tube(p, .065, material({ albedo: col, rough: .42, coat: .5, coatRough: .15 }), 120, 8); };
  root.add(tw(1, [.42, .035, .022]), tw(-1, [.022, .022, .024]));
  // USB socket and plug
  root.add(box(.95, .80, .34, M.nickel, PORT.x, 3.98, TOP + .17, .08), box(1.05, .95, .58, M.rubber, PORT.x, 4.80, TOP + .19, .14));
  // the two live runs
  const mk = (pts, wd) => { const { g, len } = runMesh(pts, wd), m = material({ albedo: [.50, .33, .14], metal: .9, rough: .3, coat: .5, coatRough: .1, defines: { SIGNAL: 1 }, uniforms: { uFront: { value: -1 }, uOn: { value: 0 } } }); root.add(mesh(g, m, 0, 0, TOP + .006)); return { set(f, on) { m.uniforms.uFront.value = -.2 + f * (len + .5); m.uniforms.uOn.value = on; } }; };
  const paddleRun = mk(PADDLE_RUN, .11), usbRun = mk(USB_RUN, .10);
  // flat looms from board to controls: they unfold as the front comes away
  const looms = [[-3.15, -3.85, 1.6, -3.2], [5.3, -1.4, 1.3, 3.2]].map(([x, y, w, x1], i) => { const n = 40, wires = 8, g = new THREE.PlaneGeometry(1, 1, wires * 2, n), m = new THREE.Mesh(g, material({ albedo: [.045, .046, .05], rough: .45, coat: .6, coatRough: .16, side: THREE.DoubleSide })); m.frustumCulled = false; root.add(m); return { m, g, n, c: wires * 2, x, y, w, x1, i }; });
  const p = new V3(), B = new THREE.CubicBezierCurve3(new V3(), new V3(), new V3(), new V3());
  let lifted = ''; // the looms are rebuilt only when they move
  function lift(d, dx = 0, dy = 0) { const key = `${d},${dx},${dy}`; if (key === lifted) return; lifted = key; for (const L of looms) { const a = L.g.attributes.position, sag = 1.4 + d * .22; B.v0.set(L.x, L.y, TOP + .68); B.v1.set(L.x, L.y - (d > .5 ? sag * .5 : 0), TOP + 1.0 + d * .30); B.v2.set(L.x1 + dx, -2.4 - sag + dy, -1.2 + d * .62); B.v3.set(L.x1 + dx, -2.4 + dy, -1.25 + d);
    for (let i = 0; i <= L.n; i++) { B.getPoint(i / L.n, p); for (let j = 0; j <= L.c; j++) { const q = (j / L.c - .5) * L.w; a.setXYZ(i * (L.c + 1) + j, p.x + q, p.y + .05 * (j & 1), p.z + .05 * (j & 1)); } } a.needsUpdate = true; L.g.computeVertexNormals(); L.m.visible = d > .3; } }
  lift(0); return { root, paddleRun, usbRun, lift };
}

// The coiled lead. One end turns with the wheel, the other is tied to the rig.
export function buildLead() {
  const S = 1500, RS = 7, g = new THREE.BufferGeometry(), P = new Float32Array((S + 1) * (RS + 1) * 3), N = P.slice(), I = []; for (let i = 0; i < S; i++) for (let j = 0; j < RS; j++) { const k = i * (RS + 1) + j, w = RS + 1; I.push(k, k + 1, k + w, k + w, k + 1, k + w + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); const m = new THREE.Mesh(g, M.rubber); m.frustumCulled = false;
  const c = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, () => new V3()), false, 'centripetal'), q = new V3(), t = new V3(), n = new V3(), b = new V3(), up = new V3(1, 0, 0), a = new V3(), last = new V3(), d = new V3(), e1 = new V3(), e2 = new V3(), TURNS = 27;
  return { mesh: m, curve: c, update(pts) {
    pts.forEach((p, i) => c.points[i].copy(p)); c.updateArcLengths(); const M_ = 120, pt = [], fr = []; for (let i = 0; i <= M_; i++) { pt.push(c.getPoint(i / M_)); }
    for (let i = 0; i <= M_; i++) { t.copy(pt[Math.min(M_, i + 1)]).sub(pt[Math.max(0, i - 1)]).normalize(); n.copy(up).addScaledVector(t, -up.dot(t)).normalize(); b.crossVectors(t, n); fr.push([n.clone(), b.clone()]); }
    const at = (u, o) => { const f = Math.min(M_ - 1e-6, Math.max(0, u * M_)), i = Math.floor(f), k = f - i; o.copy(pt[i]).lerp(pt[i + 1], k); const w = Math.min(1, Math.max(0, (u - .16) / .05)) * Math.min(1, Math.max(0, (.93 - u) / .05)), r = .56 * w * w * (3 - 2 * w), th = Math.min(1, Math.max(0, (u - .16) / .77)) * TURNS * Math.PI * 2; o.addScaledVector(fr[i][0], Math.cos(th) * r).addScaledVector(fr[i][1], Math.sin(th) * r); return o; };
    at(0, last); for (let i = 0; i <= S; i++) { at(i / S, a); at(Math.min(1, (i + 1) / S), q); d.copy(q).sub(last).normalize(); e1.set(.3, .9, .2).cross(d).normalize(); e2.crossVectors(d, e1); for (let j = 0; j <= RS; j++) { const th = j / RS * Math.PI * 2, k = (i * (RS + 1) + j) * 3, x = Math.cos(th), y = Math.sin(th); for (const [l, ax] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const w = e1[ax] * x + e2[ax] * y; N[k + l] = w; P[k + l] = a[ax] + w * .14; } } last.copy(a); }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; } };
}
