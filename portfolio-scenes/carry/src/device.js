// The little ESP32 camera: board, module, lens, ribbon, and the rail that holds it to the meter.
import * as THREE from '../../vendor/three.module.min.js';
import { material, nickel, canvasTexture, rng } from './materials.js';
import { rounded, slab, screw, creased } from './meter.js';

export const EYE = new THREE.Vector3(0, 0, 8.6);  // entrance pupil: the site looks through this point
const W = 4.5, H = 6.6, CY = -1.35;               // board, offset so the lens sits high on it

function boardTexture(front) {
  const k = 300, w = W * k, h = H * k, cv = new OffscreenCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: false }), r = rng(front ? 5 : 8);
  const mask = '#0b0c0d', cu = '#141617';
  g.fillStyle = mask; g.fillRect(0, 0, w, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  // traces: 45-degree routing under the solder mask
  for (let i = 0; i < 120; i++) {
    g.strokeStyle = cu; g.lineWidth = r() < .2 ? 13 : 5; let x = Math.round(r() * w / 22) * 22, y = Math.round(r() * h / 22) * 22; g.beginPath(); g.moveTo(x, y);
    let d = Math.floor(r() * 4) * 2; for (let j = 0; j < 4; j++) { const l = 30 + r() * 260; x += [1, .707, 0, -.707, -1, -.707, 0, .707][d] * l; y += [0, .707, 1, .707, 0, -.707, -1, -.707][d] * l; g.lineTo(x, y); d = (d + (r() < .5 ? 1 : 7)) % 8; } g.stroke();
    g.fillStyle = '#1b1d1e'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = '#050505'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
  }
  const gold = 'rgba(196,142,66,.4)';                // alpha below .5 marks bare metal
  const metal = (fn) => { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fn(); g.globalCompositeOperation = 'destination-over'; g.globalCompositeOperation = 'source-over'; };
  const pads = []; const pad = (x, y, a, b, round) => pads.push([x, y, a, b, round]);
  for (let i = 0; i < 8; i++) for (const x of [.24, W - .24]) pad(x, H - .75 - i * .423, .2, .2, true);
  if (!front) { for (let i = 0; i < 14; i++) for (const s of [-1, 1]) pad(W / 2 + s * 1.36, 1.55 + i * .19, .2, .1); }
  else for (let i = 0; i < 24; i++) pad(W / 2 - .98 + i * .085, 3.52, .045, .22);
  for (let i = 0; i < 34; i++) { const x = .75 + r() * (W - 1.5), y = front ? 4 + r() * 2.2 : 4.7 + r() * 1.5; pad(x, y, .09, .13); pad(x + .2, y, .09, .13); }
  for (const [x, y, a, b, rd] of pads) { g.clearRect((x - a / 2) * k, (y - b / 2) * k, a * k, b * k); g.fillStyle = gold; g.beginPath(); if (rd) g.arc(x * k, y * k, a * k / 2, 0, 7); else g.rect((x - a / 2) * k, (y - b / 2) * k, a * k, b * k); if (rd) { g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = mask; g.fillRect((x - a / 2) * k, (y - b / 2) * k, a * k, b * k); g.restore(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = gold; g.fill(); } else g.fill(); }
  g.strokeStyle = '#a9a69d'; g.lineWidth = 3.2;
  for (const x of [.24, W - .24]) g.strokeRect((x - .2) * k, (H - .95 - 7 * .423) * k, .4 * k, (7 * .423 + .4) * k);
  return canvasTexture(cv);
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

export function buildDevice() {
  const root = new THREE.Group(), g = new THREE.Group(), zc = EYE.z; root.add(g);
  const T = .26, zf = zc + 1.02, zb = zf + T; // board faces: zf looks at the meter, zb looks away
  const black = material({ albedo: [.012, .012, .013], rough: .38, coat: .5, coatRough: .16 }), edge = material({ albedo: [.045, .042, .034], rough: .6 });
  const tin = material({ albedo: [.68, .66, .62], metal: 1, rough: .24, defines: { BRUSHED: 1 }, grain: .22 }), gold = material({ albedo: [.80, .56, .24], metal: 1, rough: .22 });
  const cer = material({ albedo: [.16, .115, .07], rough: .5 }), plastic = material({ albedo: [.014, .014, .014], rough: .5 }), white = material({ albedo: [.55, .53, .48], rough: .5 });

  const bs = rounded(W, H, .12, 0, CY); g.add(new THREE.Mesh(slab(bs, zf + .004, zb - .004, .012, 1), edge));
  for (const f of [true, false]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W - .03, H - .03), material({ map: boardTexture(f), rough: .4, coat: .8, coatRough: .10 }));
    m.position.set(0, CY, f ? zf : zb); if (f) m.rotation.y = Math.PI; g.add(m);
  }
  const Y = (t) => CY + H / 2 - t; // from top edge

  // --- side facing away: the ESP32 module
  const mod = new THREE.Shape(rounded(2.72, 3.9, .05, 0, Y(2.42)).getPoints(6)); g.add(new THREE.Mesh(slab(mod, zb, zb + .13, .012, 1), black));
  const can = rounded(2.36, 2.62, .16, 0, Y(2.86)); g.add(new THREE.Mesh(slab(can, zb + .12, zb + .46, .055, 4), tin));
  const cv = new OffscreenCanvas(1024, 1024), c = cv.getContext('2d'); c.fillStyle = 'rgba(176,170,160,.4)'; c.fillRect(0, 0, 1024, 1024);
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(62,59,55,.45)'; c.font = '500 236px "Barlow Condensed"'; c.textBaseline = 'alphabetic'; c.fillText('ESP32', 70, 300);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), material({ map: canvasTexture(cv), rough: .3 })); label.position.set(0, Y(2.80), zb + .4615); g.add(label);
  // antenna: printed meander
  let ax = -1.16; const ay = Y(.62), az = zb + .137, seg = (x, y, w, h) => g.add(box(w, h, .012, gold, x, y, az));
  for (let i = 0; i < 6; i++) { seg(ax, ay, .07, .62); seg(ax + .19, ay + .275, .38, .07); seg(ax + .38, ay, .07, .62); if (i < 5) seg(ax + .19 + .2, ay - .275, .0, .0); ax += .38; }
  // header pins on the back of the board
  const pinG = new THREE.CylinderGeometry(.055, .055, 1.25, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
  for (const s of [-1, 1]) { g.add(box(.36, 3.42, .34, plastic, s * (W / 2 - .24), Y(H - .75 - 3.5 * .423), zb + .17)); for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(pinG, gold); p.position.set(s * (W / 2 - .24), Y(H - .75 - i * .423), zb + .52); g.add(p); } }
  const r = rng(21); for (let i = 0; i < 20; i++) { const x = (r() - .5) * 2.7, y = Y(4.72 + r() * 1.5); g.add(box(.17, .15, .11, r() < .5 ? cer : black, x, y, zb + .055), box(.05, .155, .115, tin, x - .1, y, zb + .055), box(.05, .155, .115, tin, x + .1, y, zb + .055)); }
  g.add(box(.72, .72, .16, black, .55, Y(5.15), zb + .08)); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.add(box(.12, .05, .03, tin, .55 + s * .4, Y(5.42 - i * .135), zb + .03));
  g.add(box(.5, .5, .2, tin, -.8, Y(5.7), zb + .1)); const btn = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .12, 32).rotateX(Math.PI / 2), black); btn.position.set(-.8, Y(5.7), zb + .25); g.add(btn);

  // --- side facing the meter: ribbon connector, lens module
  g.add(box(2.4, .42, .26, plastic, 0, Y(3.62), zf - .13), box(2.5, .14, .2, white, 0, Y(3.9), zf - .11));
  const holder = new THREE.Shape(rounded(1.5, 1.5, .1).getPoints(6)); g.add(new THREE.Mesh(slab(holder, zc + .36, zf - .06, .03, 2), plastic));
  const lat = (pts, m, seg = 96) => { const o = new THREE.Mesh(creased(new THREE.LatheGeometry(pts.map(([rr, z]) => new THREE.Vector2(rr, z)), seg).rotateX(Math.PI / 2).toNonIndexed(), .6), m); g.add(o); return o; };
  m2(lat([[.70, zc + .38], [.70, zc + .12], [.66, zc + .08], [.60, zc + .08], [.60, zc - .12], [.55, zc - .17], [.40, zc - .17], [.30, zc - .02], [.0, zc - .02]].reverse(), black));
  lat([[.565, zc - .165], [.565, zc - .2], [.535, zc - .215], [.455, zc - .215], [.44, zc - .17]].reverse(), nickel(70, { grain: .3 }));
  for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, o = box(.05, .05, .2, black, Math.cos(a) * .605, Math.sin(a) * .605, zc - .02); o.rotation.z = a; g.add(o); }
  const gl = new THREE.Mesh(new THREE.SphereGeometry(.42, 48, 24, 0, 6.2832, 0, .8).rotateX(-Math.PI / 2), material({ albedo: [.012, .010, .03], rough: .1, coat: 1.6, coatRough: .02 })); gl.position.set(0, 0, zc + .24); g.add(gl);
  // ribbon, folded from module down into its connector
  const curve = new THREE.CatmullRomCurve3([[0, -.6, zf - .1], [0, -.86, zf - .12], [0, -1.12, zf - .42], [0, -1.42, zf - .44], [0, Y(3.45), zf - .16]].map((p) => new THREE.Vector3(...p)));
  const pts = curve.getPoints(40), rg = new THREE.PlaneGeometry(1.7, 1, 1, 40), pa = rg.attributes.position; for (let i = 0; i <= 40; i++) for (const j of [0, 1]) pa.setXYZ(i * 2 + j, j ? .95 : -.95, pts[i].y, pts[i].z); rg.computeVertexNormals();
  g.add(new THREE.Mesh(rg, material({ albedo: [.20, .085, .022], rough: .35, coat: 1, coatRough: .08, side: THREE.DoubleSide })));
  const led = box(.42, .42, .08, white, 1.55, Y(5.6), zf - .05); g.add(led, box(.24, .24, .05, material({ albedo: [.62, .5, .12], rough: .3, coat: 1 }), 1.55, Y(5.6), zf - .1));

  // --- rail: two turned rods from the case, one crossbar, two clamps
  const by = CY - H / 2 - .1, rx = 4.75, bar = material({ albedo: [.66, .62, .555], metal: 1, rough: .22, defines: { BRUSHED: 1 }, grain: .8 });
  root.add(new THREE.Mesh(slab(rounded(rx * 2 + 1.3, .92, .2, 0, by), zf - .22, zb + .22, .05, 3), bar));
  for (const s of [-1, 1]) {
    const len = zb + .7 - 2.4, rod = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, len, 48).rotateX(Math.PI / 2), material({ albedo: [.70, .66, .59], metal: 1, rough: .15 })); rod.position.set(s * rx, by, 2.4 + len / 2); root.add(rod);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.42, .46, .36, 64).rotateX(Math.PI / 2), nickel(60)); foot.position.set(s * rx, by, 2.58); root.add(foot);
    const k = screw(.2, s); k.position.set(s * 1.5, by, zb + .2); root.add(k);
    const jaw = new THREE.Mesh(slab(rounded(.8, .62, .08, s * 1.5, by + .55), zb - .02, zb + .2, .03, 2), bar); root.add(jaw);
  }
  // supply lead
  const lead = new THREE.CatmullRomCurve3([[-1.9, Y(H - .5), zb + 1.0], [-1.9, Y(H - .4), zb + 1.7], [-2.3, by - 1.2, zb + 2.2], [-2.6, by - 4, zb + 1.5], [-3.2, by - 9, zb + .6], [-3.4, by - 15, zb]].map((p) => new THREE.Vector3(...p)));
  g.add(box(.42, 1.1, .8, plastic, -(W / 2 - .24), Y(H - .75 - .0), zb + .75));
  root.add(new THREE.Mesh(new THREE.TubeGeometry(lead, 120, .16, 20), material({ albedo: [.012, .012, .012], rough: .5, coat: .5, coatRough: .2 })));
  return root;
  function m2(x) { return x; }
}
