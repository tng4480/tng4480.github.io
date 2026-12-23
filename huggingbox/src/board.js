// The motherboard and the white case around it. The case is lying on its side, so the board is the floor.
import { THREE, V3, mat, many, mesh, slab, block, lathe, rounded, canvas, tex, rng } from './kit.js';

export const X0 = -9, X1 = 21.5, Z0 = -8.6, Z1 = 15.8;
const W = X1 - X0, D = Z1 - Z0;

function boardMap(big) { // alpha is 0 where the copper is bare. Values are linear light, not sRGB.
  const k = big ? 134 : 67, w = Math.round(W * k), h = Math.round(D * k), [cv, g] = canvas(w, h), r = rng(5), q = k / 134;
  const X = (x) => (x - X0) * k, Y = (z) => (z - Z0) * k;
  g.fillStyle = 'rgb(3,3,3)'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgb(5,5,5)'; for (let i = 0; i < 26; i++) { const x = X(X0 + r() * W), y = Y(Z0 + r() * D), a = (1 + r() * 4) * k, b = (1 + r() * 3) * k; g.beginPath(); g.moveTo(x + 30 * q, y); g.lineTo(x + a, y); g.lineTo(x + a, y + b); g.lineTo(x, y + b); g.lineTo(x, y + 30 * q); g.fill(); }
  const cu = 'rgb(9,9,9)', via = (x, y, s = 1) => { g.fillStyle = 'rgb(15,15,15)'; g.beginPath(); g.arc(x, y, 7 * q * s, 0, 7); g.fill(); g.fillStyle = 'rgb(3,3,3)'; g.beginPath(); g.arc(x, y, 3.2 * q * s, 0, 7); g.fill(); };
  // length-matched memory traces from the processor to the slots
  g.strokeStyle = cu; g.lineWidth = 2.6 * q;
  for (let i = 0; i < 64; i++) { const x0 = -1.8 + i * .057, x1 = -5.7 + i * .18, z0 = 2.4, z1 = 5.6, m = r() * .5; g.beginPath(); g.moveTo(X(x0), Y(z0)); g.lineTo(X(x0), Y(z0 + .35)); g.lineTo(X(x1 * .8 + x0 * .2), Y(z0 + 1.6)); 
    for (let j = 0; j < 5; j++) { const zz = z0 + 1.75 + j * .2; g.lineTo(X(x1 * .8 + x0 * .2 + .05), Y(zz)); g.lineTo(X(x1 * .8 + x0 * .2 + .05), Y(zz + .1 * m + .05)); g.lineTo(X(x1 * .8 + x0 * .2 - .03), Y(zz + .1)); } g.lineTo(X(x1), Y(z1)); g.lineTo(X(x1), Y(11)); g.stroke(); }
  for (let i = 0; i < 420; i++) { g.strokeStyle = cu; g.lineWidth = (r() < .06 ? 7 : 2.6) * q; let x = Math.round(r() * w / (10 * q)) * 10 * q, y = Math.round(r() * h / (10 * q)) * 10 * q, d = Math.floor(r() * 4) * 2; const n = r() < .3 ? 5 : 1; const seg = Array.from({ length: 4 }, () => [30 + r() * 340, r() < .5 ? 1 : 7]);
    for (let b = 0; b < n; b++) { let a = x + b * 7 * q, c = y + b * 7 * q, e = d; via(a, c, .8); g.beginPath(); g.moveTo(a, c); for (const [l, t] of seg) { a += [1, .707, 0, -.707, -1, -.707, 0, .707][e] * l * q; c += [0, .707, 1, .707, 0, -.707, -1, -.707][e] * l * q; g.lineTo(a, c); e = (e + t) % 8; } g.stroke(); via(a, c, .8); } }
  for (let i = 0; i < 900; i++) via(r() * w, r() * h, .7);
  const pad = (x, z, a, b, c = 'rgba(205,160,86,0)') => { const xx = X(x - a / 2), yy = Y(z - b / 2); g.clearRect(xx, yy, a * k, b * k); g.fillStyle = 'rgba(200,196,186,.4)'; g.fillRect(xx, yy, a * k, b * k); };
  smd().forEach(([x, z, ry]) => { for (const s of [-1, 1]) ry ? pad(x, z + s * .1, .13, .1) : pad(x + s * .1, z, .1, .13); });
  // silkscreen
  g.fillStyle = g.strokeStyle = 'rgb(84,85,83)'; g.lineWidth = 2.4 * q; g.font = `500 ${34 * q}px "Instrument Sans", Arial`; g.textBaseline = 'middle';
  ['DIMM A1', 'DIMM A2', 'DIMM B1', 'DIMM B2'].forEach((t, i) => g.fillText(t, X(7.75), Y(6.2 + i * 1.35)));
  g.strokeRect(X(-3.9), Y(-3.9), 7.8 * k, 7.8 * k); g.fillText('CPU', X(-3.7), Y(4.15));
  for (let i = 0; i < 70; i++) { g.font = `500 ${17 * q}px "Instrument Sans", Arial`; g.fillText('CRLQ'[Math.floor(r() * 4)] + Math.floor(r() * 400), r() * w, r() * h); }
  g.beginPath(); g.moveTo(X(-7), Y(15.1)); g.lineTo(X(9), Y(15.1)); g.stroke();
  const t = tex(cv, 12); return t;
}
const smd = () => { const r = rng(9), o = []; const cl = (x, z, a, b, n) => { for (let i = 0; i < n; i++) o.push([x + (r() - .5) * a, z + (r() - .5) * b, r() < .5 ? 1 : 0, r()]); };
  cl(0, 4.7, 9, .5, 26); cl(8.4, 4.5, 2.2, 3, 22); cl(10.5, 8.5, 4.5, 5, 36); cl(16, 3, 8, 6, 50); cl(17, 13, 6, 3, 30); cl(-7.4, 8, 1.6, 8, 24); cl(5.5, -3.4, 1.6, 3, 14); return o; };

export function buildBoard(big) {
  const root = new THREE.Group(), r = rng(3);
  const black = mat({ albedo: [.012, .012, .013], rough: .5, coat: .5, coatRough: .2, is: 'SATIN', grain: .5 }), grey = mat({ albedo: [.045, .046, .048], rough: .55, is: 'SATIN' });
  const satin = mat({ albedo: [.58, .585, .59], metal: 1, rough: .46, is: 'SATIN' }), brushed = mat({ albedo: [.60, .605, .61], metal: 1, rough: .36, is: 'BRUSHED', opt: [0, 0, 1, 1], grain: .9 });
  const steel = mat({ albedo: [.62, .61, .58], metal: 1, rough: .25 }), tin = mat({ albedo: [.72, .70, .66], metal: 1, rough: .3 }), cer = mat({ albedo: [.17, .125, .08], rough: .5 }), res = mat({ albedo: [.015, .015, .016], rough: .35, coat: .7 });
  const pcb = mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), mat({ map: boardMap(big), rough: .5, coat: .5, coatRough: .15, is: 'BOARD' }), (X0 + X1) / 2, 0, (Z0 + Z1) / 2); root.add(pcb);
  root.add(mesh(block(W, .15, D, { r: .1, bevel: .01, seg: 1 }), mat({ albedo: [.05, .045, .035], rough: .6 }), (X0 + X1) / 2, -.156, (Z0 + Z1) / 2));
  // processor and its frame
  root.add(mesh(block(5.4, .42, 5.4, { r: .2, bevel: .05 }), steel, 0, 0, 0), mesh(block(3.9, .5, 3.9, { r: .25, bevel: .06 }), satin, 0, .38, 0));
  const parts = smd(); root.add(many(new THREE.BoxGeometry(.17, .1, .11), cer, parts.filter((p) => p[3] < .6).map((p) => [p[0], .05, p[1], p[2] * Math.PI / 2])), many(new THREE.BoxGeometry(.17, .07, .11), res, parts.filter((p) => p[3] >= .6).map((p) => [p[0], .035, p[1], p[2] * Math.PI / 2])));
  root.add(many(new THREE.BoxGeometry(.055, .11, .118), tin, parts.flatMap((p) => [-1, 1].map((s) => (p[2] ? [p[0], .055, p[1] + s * .085, Math.PI / 2] : [p[0] + s * .085, .055, p[1], 0])))));
  // power stages: chokes, polymer capacitors, two satin heatsinks
  const ch = [], cp = []; for (let i = 0; i < 8; i++) { ch.push([-4.75, 0, -4 + i * 1.12]); cp.push([-3.95 + (i % 2) * .06, 0, -4 + i * 1.12]); } for (let i = 0; i < 6; i++) { ch.push([-2.6 + i * 1.12, 0, -5.0]); cp.push([-2.6 + i * 1.12, 0, -4.15]); }
  for (let i = 0; i < 5; i++) cp.push([6.7 + (i % 2) * .15, 0, 1.0 + i * .95]); cp.push([10.3, 0, 12.4], [11.3, 0, 12.5], [14, 0, -5.4], [14.95, 0, -5.4]);
  root.add(many(block(.98, .72, .98, { r: .14, bevel: .07, seg: 3 }), grey, ch.map((c) => [...c, 0])));
  root.add(many(lathe([[.37, 0], [.37, .12], [.34, .16], [.355, .2], [.355, .78], [.33, .84], [.30, .845], [.29, .82], [0, .82]], 32), tin, cp.map((c) => [...c, r() * 6])));
  const [cc, c2] = canvas(128, 128); c2.fillStyle = 'rgba(178,176,170,1)'; c2.fillRect(0, 0, 128, 128); c2.fillStyle = 'rgb(9,9,12)'; c2.beginPath(); c2.arc(64, 64, 64, -.9, .9); c2.fill();
  root.add(many(new THREE.CircleGeometry(.285, 32).rotateX(-Math.PI / 2), mat({ map: tex(cc), rough: .5 }), cp.map((c) => [c[0], .823, c[2], r() * 6])));
  const sink = (len, wide, high, n, x, z, ry) => { const g = new THREE.Group(); g.add(mesh(block(wide, .5, len, { r: .12, bevel: .05 }), satin, 0, .75, 0)); g.add(many(block(wide, high, len / n * .52, { r: .06, bevel: .04 }), satin, Array.from({ length: n }, (_, i) => [0, 1.2, -len / 2 + len / n * (i + .5), 0, 1, i % 5 === 2 ? .82 : 1]))); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g); };
  sink(10.2, 2.3, 2.1, 22, -7.1, .4, 0); sink(7.6, 2.0, 2.1, 17, .6, -7.0, Math.PI / 2);
  // rear connectors under a painted shroud
  root.add(mesh(block(13, 3.6, 2.6, { r: .3, bevel: .16, seg: 4 }), grey, 12.2, 0, -7.2));
  // expansion slots, drive heatsink, chipset
  const slot = (x) => { root.add(mesh(block(.72, 1.08, 8.9, { r: .08, bevel: .05 }), black, x, 0, -.6), mesh(block(.16, .02, 8.3, { r: .02, bevel: .004, seg: 1 }), res, x, 1.075, -.6), mesh(block(.8, 1.12, 8.4, { r: .1, bevel: .04 }), steel, x, -.06, -.6)); };
  [9.6, 13.7, 17.8].forEach(slot);
  root.add(mesh(block(2.3, .62, 8.2, { r: .16, bevel: .06, seg: 3 }), brushed, 11.65, .16, .2), mesh(block(5.2, .8, 5.2, { r: .3, bevel: .07, seg: 3 }), brushed, 16.2, .1, 9.2));
  const head = lathe([[0, .10], [.09, .10], [.10, .16], [.24, .15], [.30, .06], [.30, 0]].reverse(), 32); root.add(many(head, steel, [[11.65, .78, 3.9], [18.3, .9, 11.3], [14.1, .9, 7.1], [-8.3, .02, 15.1], [9.2, .02, 15.1], [-8.4, .02, 6.6], [8.2, .02, -4.6]].map((c) => [...c, r() * 6])));
  // 24-pin power connector with its sleeved cable
  root.add(mesh(block(5.2, 1.1, 1.05, { r: .08, bevel: .05 }), black, 12.4, 0, 14.6));
  const cable = mat({ albedo: [.50, .49, .47], rough: .8 }); for (let i = 0; i < 12; i++) for (const s of [0, 1]) { const x = 10.1 + i * .42, c = new THREE.CatmullRomCurve3([new V3(x, .9, 14.4 + s * .42), new V3(x, 2.4, 14.45 + s * .42), new V3(x + .1, 3.7 + s * .3, 15.3 + s * .2), new V3(x + .3, 2.5 + s * .35, 17), new V3(x + .4, 1.2 + s * .4, 18.2)]); root.add(mesh(new THREE.TubeGeometry(c, 40, .17, 10), cable)); }

  // ---- white case ----
  const white = mat({ albedo: [.70, .69, .665], rough: .55, coat: .5, coatRough: .3, is: 'PAINT' }), vent = (o) => mat({ albedo: [.70, .69, .665], rough: .55, coat: .5, coatRough: .3, is: 'PAINT VENT', opt: o });
  const wall = (w, m, x, z, ry) => { const g = slab(rounded(w, 17.6, .25), -.08, .08, .03, 2, 5), k = mesh(g, m, x, 7.6, z, { ry }); root.add(k); return k; };
  wall(39, vent([11, 0, 6, 6]), 6.75, -12.1, 0); wall(30.6, vent([1, -.2, 9.5, 5.4]), -12.6, 3, Math.PI / 2); wall(30.6, white, 26.1, 3, Math.PI / 2);
  root.add(mesh(block(39, .2, 30.6, { r: .2, bevel: .03 }), white, 6.75, -1.1, 3)); // tray under the board
  for (const [x, z, w, d] of [[6.75, -11.6, 39, 1.2], [-12.1, 3, 1.2, 30.6], [25.6, 3, 1.2, 30.6]]) root.add(mesh(block(w, .16, d, { r: .1, bevel: .03 }), white, x, 16.3, z)); // folded lip
  root.add(mesh(block(38.4, .5, 2.9, { r: .2, bevel: .08, seg: 3 }), black, 6.75, -.95, 17.35)); // front rail, where the panel clips on
  root.traverse((o) => { if (o.isMesh) o.castShadow = o !== pcb; });
  return root;
}
