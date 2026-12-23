// The scale, the laptop with its radio, and the bench. Millimetres.
import * as THREE from '../../vendor/three.module.min.js';
import { V, merge, at, sd, plate, lathe, rod, tube, rbox, screw, rng } from './geo.js';
const { PI, sin, cos, abs, min, max, hypot } = Math;
const kit = M => { const root = new THREE.Group(), S = {}; return { root, add: (k, ...g) => (S[k] ||= []).push(...g.flat()), done(parent = root) { for (const k in S) { const o = new THREE.Mesh(merge(S[k]), M[k]); o.castShadow = o.receiveShadow = true; o.name = k; parent.add(o); delete S[k]; } }, mesh(g, m, parent = root) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; } }; };
export const NEEDLE = { zero: .92, limit: -.92, loaded: -.835 }; // rotation about z, left is positive
export const SIZE = .84, PAN_Y = 104 * SIZE;

export function buildScale(M, patchMat) {
  const { root, add, done, mesh } = kit(M), tilt = -.40, front = 47, cy = 16;
  // cast housing: an arch the shape of the needle's sweep, leaning back to be read from above
  const arch = (x, z, g = 0) => { const y = -z; let d = sd.join(sd.box(x, y, 0, 6, 84, 14, 9), max(hypot(x, y - cy + 4) - 74, -y - 4), 26); d = max(d, -y - 6); return d - g; };
  const body = at(plate((x, z) => arch(x, z), [-92, -88, 92, 14], 1.6, -front - 38, front, 6, 6), 0, 0, 0, PI / 2); // extruded along +z
  { const p = body.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + tilt * p.getY(i) * Math.max(0, p.getZ(i) + 30) / 77); } add('enamel', body);
  for (const x of [-68, 68]) for (const z of [-62, 26]) { add('brass', at(lathe([[0, -13], [7, -13], [8, -12], [8, -8.6], [6, -8], [6, -4]], 28), x, 0, z)); add('rubber', at(rod(6.6, 2.4), x, -15, z)); }
  add('enamel', at(rbox(174, 7, 134, 3, 2), 0, -4.5, -19));
  // dial, bezel and glass share the face's plane
  const face = new THREE.Group(); face.position.set(0, 0, front + .2); face.rotation.x = Math.atan(tilt); root.add(face);
  const win = (x, z) => { const y = -z, r = hypot(x, y - cy); let d = max(r - 60, 0 - (y - cy) - 7 + 0 * abs(x)); const a = 1.12; d = max(d, sin(a) * 0 - (y - cy) * sin(PI / 2 - a) * -1 * 0 + abs(x) * cos(a) - (y - cy + 7) * sin(a)); return sd.join(d, sd.circle(x, y, 0, cy, 10), 8); };
  const up = g => at(g, 0, 0, 0, PI / 2), fk = kit(M); fk.add('nickel', up(plate((x, z) => sd.cut(win(x, z) - 4.2, win(x, z)), [-68, -86, 68, 4], .8, -1, 3.2, 1.1, 4))); 
  const W = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = W * .75; const g = cv.getContext('2d'), k = W / 128, tx = x => W / 2 + x * k, ty = y => (82 - y) * k; g.fillStyle = '#e9e1cd'; g.fillRect(0, 0, W, W); const r = rng(5);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 40},30,${r() * .05})`; const s = r() ** 4 * 60 + 1; g.beginPath(); g.arc(r() * W, r() * W, s, 0, 7); g.fill(); }
  const pol = (R, a) => [tx(R * sin(a)), ty(cy + R * cos(a))]; g.fillStyle = '#1a1c1e'; g.beginPath(); for (let i = 0; i <= 80; i++) g.lineTo(...pol(48, -.92 + i / 80 * 1.84)); for (let i = 80; i >= 0; i--) g.lineTo(...pol(47.4 - 4.6 * (i / 80) ** 1.4, -.92 + i / 80 * 1.84)); g.fill();
  const tick = (a, r0, r1, w, c) => { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(...pol(r0, a)); g.lineTo(...pol(r1, a)); g.stroke(); }; tick(-.92, 40, 53.5, .8, '#1a1c1e'); tick(.92, 40, 53.5, 1.3, '#b3200d');
  const word = (t, a, R, size, c) => { g.save(); g.translate(...pol(R, a)); g.rotate(a); g.fillStyle = c; g.font = `600 ${size * k}px "Instrument Sans"`; g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); }; word('0', -.80, 50.2, 7.6, '#1a1c1e'); word('250 g', .66, 50.6, 6.6, '#1a1c1e');
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16; const dial = new THREE.Mesh(plate(win, [-68, -86, 68, 4], .8, 0, .3, .05), patchMat(new THREE.MeshPhysicalMaterial({ map, roughness: .48 }), { key: 'dial' })); { const p = dial.geometry.attributes.position, u = dial.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 128 + .5, 1 - (82 + p.getZ(i)) / 96); } dial.rotation.x = PI / 2; dial.receiveShadow = true; face.add(dial);
  const needle = new THREE.Group(); needle.position.set(0, cy, 1.7); face.add(needle); const nk = kit(M); nk.add('blued', up(plate((x, z) => { const y = -z; let d = sd.bone(x, y, 0, -4, 0, 51, 1.15, .28); return sd.join(d, sd.bone(x, y, 0, -11, 0, -7, 2.5, 1.3), 3); }, [-5, -53, 5, 16], .3, 0, .5, .12))); nk.done(needle); fk.add('brass', at(lathe([[0, 0], [4.6, 0], [4.6, 1.6], [3.8, 2.6], [0, 2.9]], 32, .5), 0, cy, 1.9, PI / 2)); fk.done(face);
  const glass = new THREE.Mesh(up(plate(win, [-68, -86, 68, 4], 1.2, 3, 3.6, .2)), patchMat(new THREE.MeshPhysicalMaterial({ color: 0, roughness: .03, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false }), { key: 'glass', end: 'gl_FragColor.rgb*=.75;', light: 'reflectedLight.directDiffuse+=directLight.color*vec3(.0025)*fbm2(vO.xy*.2);' })); glass.renderOrder = 3; face.add(glass);
  for (const [x, y] of [[-73, 9], [73, 9]]) { const s = at(screw(3.1, 1.8), 0, 0, 0, PI / 2); face.add(mesh(at(s, x, y, .1), M.nickel)); }
  // pan on its spindle
  const pan = new THREE.Group(); root.add(pan); const pk = kit(M); pk.add('nickel', lathe([[7, 72], [7, 90], [11, 92.5], [24, 94], [24, 96]], 40, .4)); pk.add('pan', lathe([[0, 96], [58, 96], [65.6, 97.4], [66.6, 99.2], [66.2, 100.6], [64.9, 100.6], [63.8, 99.3], [58, 98], [0, 98]], 128, .8)); pk.done(pan); pan.position.set(0, 6, -19); add('nickel', at(lathe([[7.4, 80], [17, 80], [17, 88], [14.5, 91], [7.4, 91]], 40, .4), 0, 0, -19)); 
  done(); root.scale.setScalar(.001 * SIZE); return { root, needle, pan, face };
}

export function buildLaptop(M, screenMat) {
  const { root, add, done, mesh } = kit(M), W = 304, D = 212; const slab = (w, d, r) => (x, z) => sd.box(x, z, 0, 0, w / 2, d / 2, r);
  add('laptop', plate((x, z) => sd.cut(sd.cut(slab(W, D, 11)(x, z), sd.box(x, z, 0, -30, 137, 55, 3), .5), sd.box(x, z, 0, D / 2, 17, 3, 3), 1), [-155, -109, 155, 109], 1.6, 3.4, 11.5, .7, 3), at(rbox(W - 14, 3, D - 14, 1, 1), 0, 2.4, 0)); add('rubber', at(rbox(230, 1.4, 8, .5, 1), 0, .6, 84), at(rbox(230, 1.4, 8, .5, 1), 0, .6, -84)); add('key', at(rbox(276, .6, 112, .2, 1), 0, 8.8, -30));
  const rows = [[14, 9], [14, 16.4], [14, 16.4], [13, 16.4], [12, 16.4]]; let z = -79; for (const [n, h] of rows) { const w = 270 / n; for (let i = 0; i < n; i++) add('key', at(rbox(w - 2.6, 1.7, h - 2, .5, 1), -135 + w * (i + .5), 10.1, z + h / 2)); z += h + 1.4; } { const ws = [18, 18, 18, 23, 110, 23, 18, 38]; let x = -135; for (const w of ws) { add('key', at(rbox(w - 2.6, 1.7, 16, .5, 1), x + w / 2 + .5, 10.1, z + 9)); x += w + .6; } }
  add('laptop', at(plate(slab(118, 66, 5), [-62, -36, 62, 36], 1.2, 11.3, 11.65, .15), 0, 0, 66)); add('dark', at(rod(4.2, 240, .5), -120, 9.4, -104, 0, 0, -PI / 2)); done();
  const lid = new THREE.Group(); lid.position.set(0, 10.5, -105); lid.rotation.x = -.30; root.add(lid); const L = kit(M), H = 206; L.add('laptop', at(plate(slab(W, H, 10), [-155, -106, 155, 106], 1.6, -4.4, 0, 1.4, 4), 0, H / 2 + 1, 0, PI / 2)); L.add('key', at(plate(slab(W - 3, H - 3, 9), [-155, -106, 155, 106], 1.6, 0, .5, .2), 0, H / 2 + 1, 0, PI / 2)); L.done(lid);
  const sw = 288, sh = 180, screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat); screen.position.set(0, 18 + sh / 2, .7); lid.add(screen); root.scale.setScalar(.001); return { root, lid, screen, size: [sw * .001, sh * .001] };
}
export function buildRadio(M) { // the link: a small receiver with its aerial, cabled to the laptop
  const { root, add, done } = kit(M); add('black', at(rbox(54, 15, 38, 3, 2), 0, 8.5, 0)); for (const x of [-22, 22]) for (const z of [-14, 14]) add('steel', at(screw(1.8, .8), x, 16, z)); add('brass', at(lathe([[0, 0], [3.2, 0], [3.2, 7], [2.5, 7.4], [2.5, 9]], 20), 16, 14, -21, 0)); add('black', at(lathe([[0, 0], [4.4, 0], [4.8, 1], [4.8, 13], [3.4, 17], [3.1, 90], [2.2, 92], [0, 92.4]], 24, .5), 16, 21, -21)); add('siliBlack', tube([[-27, 8, 6], [-46, 6, 9], [-66, 3, 24], [-88, 2.4, 8], [-104, 6.5, -4], [-118, 7.5, -4]], 1.9, 60, 8)); done(); root.scale.setScalar(.001); return root; }
export function buildBench(M) { const { root, add, done } = kit(M); add('wood', at(rbox(2300, 46, 760, 3, 2), 60, -23, -70)); done(); const t = kit(M);
  t.add('dark', at(rbox(2200, 80, 40, 3, 1), 60, -86, -400), at(rbox(2200, 80, 40, 3, 1), 60, -86, 260)); for (const x of [-1000, 1120]) for (const z of [-400, 260]) t.add('dark', at(rbox(60, 860, 60, 3, 1), x, -470, z)); t.done(root);
  // the driver that did the last screw, and three it didn't need
  const d = kit(M), prof = [[0, 0], [5, 0], [6.6, 1.2], [6.6, 8], [5.2, 11], [5.2, 14], [7, 18], [7, 60], [6, 66], [3.4, 70], [3.4, 74], [1.05, 74.4], [1.05, 128], [0, 128]]; d.add('alu', at(lathe(prof.slice(0, 11), 48, .3), 0, 0, 0, 0, 0, -PI / 2)); d.add('dark', at(lathe(prof.slice(10), 12, .3), 0, 0, 0, 0, 0, -PI / 2)); for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; d.add('dark', at(rbox(38, .7, .5, .1, 1), 39, 7 * cos(a), 7 * sin(a), a)); } d.done(); d.root.position.set(158, 7, 62); d.root.rotation.y = .62; root.add(d.root);
  const s = kit(M); for (const [x, z, a, b] of [[128, 84, .3, 1], [141, 96, 1.9, 1], [118, 101, 4, 0]]) s.add('steel', at(merge([screw(2, 1.4), at(rod(1, 8, .1, 14), 0, 0, 0, PI)]), x, b ? 1.9 : 1.5, z, PI / 2 + .1, a)); s.done(root); root.scale.setScalar(.001); return root; }
