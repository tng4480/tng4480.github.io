import * as THREE from '../../vendor/three.module.min.js';
import { M, mat } from './materials.js';
import { cyl, lathe, rbox, at, merge, Kit } from './geometry.js';
import { buildArm } from './arm.js';
import { toolFrame, ik } from './kinematics.js';
const FONT = '"Instrument Sans", sans-serif', ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const rand = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const lug = (k, x, y, z) => k.add(M.steel, at(rbox(.026, .034, .024, .0022), x, y, z), at(rbox(.030, .005, .028, .0015), x, y + .0185, z)).add(M.graphite, at(cyl(.0045, .0244, 24), x, y - .004, z, Math.PI / 2)); // the steel block every jaw closes on

// Krillion bot: six keys that type "hander", and three steel cubes whose volumes are the three models' sizes.
export const MODELS = [360, 135, 1.39]; // millions of parameters
function krillion() {
  const g = new THREE.Group(), k = new Kit(), top = .054, edge = MODELS.map((m) => top * Math.cbrt(m / MODELS[0]));
  k.add(M.anod, at(rbox(.196, .016, .130, .004), 0, .008, .004)); k.add(M.spun, at(rbox(.1905, .0012, .1245, .0005), 0, .0164, .004));
  [-.030, .032, .072].forEach((x, i) => k.add(i ? M.steel : M.steel, at(rbox(edge[i], edge[i], edge[i], Math.min(.0022, edge[i] * .12)), x, .017 + edge[i] / 2, -.030)));
  for (const [x, z] of [[-.091, -.054], [.091, -.054], [-.091, .062], [.091, .062]]) k.add(M.steel, at(lathe([[.0032, 0], [.0032, .001], [.0026, .0014], [.0016, .0014], [.0014, -.0006], [.0001, -.0006]], 18), x, .0168, z));
  k.into(g);
  const bank = new THREE.Group(); bank.position.set(0, .026, .038); bank.rotation.x = .30; g.add(bank);
  const b = new Kit(); b.add(M.graphite, at(rbox(.182, .020, .036, .004), 0, -.007, 0)); b.add(M.rubber, at(rbox(.174, .001, .029, .0004), 0, .0032, 0)); b.into(bank);
  const ivory = mat({ color: 0xe6dfcd, rough: .55, surf: 'dark' }), coral = mat({ color: 0xc8452b, rough: .5, surf: 'dark' });
  const capGeo = () => { const q = rbox(.0255, .013, .0255, .0026, 4), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const t = (P.getY(i) + .0065) / .013, s = 1 - .20 * t; P.setX(i, P.getX(i) * s); P.setZ(i, P.getZ(i) * s - .0008 * t); if (t > .6) { const r = Math.hypot(P.getX(i), P.getZ(i)) / .011; P.setY(i, P.getY(i) - .0011 * Math.max(0, 1 - r * r)); } } q.computeVertexNormals(); return q; };
  const key = (ch, m, ink) => { const o = new THREE.Group(); o.add(mesh(capGeo(), m)); const t = canvas(128, 128, (c) => { c.fillStyle = ink; c.font = `600 84px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 64, 70); });
    const d = new THREE.Mesh(new THREE.PlaneGeometry(.0165, .0165), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); d.rotation.x = -Math.PI / 2; d.position.set(0, .0063, -.0008); d.receiveShadow = true; d.userData.decal = true; o.add(d); return o; };
  const keys = [...'HANDER'].map((ch, i) => { const o = key(ch, ivory, '#26241f'); o.position.x = (i - 2.5) * .0285; bank.add(o); return o; }), x = key('X', coral, '#fff6e6'); x.position.x = keys[0].position.x; bank.add(x);
  const UP = .0098, DOWN = -.0065;
  return { g, act(a) { keys.forEach((o, i) => { const t = (a - i * .075) / .09, dip = t > 0 && t < 1 ? Math.sin(t * Math.PI) ** 2 : 0; o.position.y = UP - .0042 * dip; });
    const d = ss(.60, .76, a), u = ss(.78, .97, a); keys[0].position.y -= (UP - DOWN) * d; keys[0].visible = d < 1; x.position.y = DOWN + (UP - DOWN) * u + .0012 * Math.sin(u * Math.PI); x.visible = u > 0; } };
}

// Notes server: 96 sheets, one for each indexed PDF, and the page a search brings up.
export const SHEETS = 96;
function notes() {
  const g = new THREE.Group(), k = new Kit(), W = .108, H = .124, depth = .098, n0 = 74; // n0: the sheet that rises, counted from the back
  k.add(M.anod, at(rbox(.142, .012, .124, .003), 0, .006, 0));
  for (const s of [-1, 1]) k.add(M.steel, at(rbox(.004, .150, .030, .0012), s * .0625, .086, -.016), at(rbox(.004, .040, .108, .0012), s * .0625, .030, 0)), k.add(M.graphite, at(cyl(.0042, .003, 20), s * .0655, .150, -.016, 0, 0, Math.PI / 2), at(cyl(.003, .003, 16), s * .0655, .020, .040, 0, 0, Math.PI / 2), at(cyl(.003, .003, 16), s * .0655, .020, -.040, 0, 0, Math.PI / 2));
  k.add(M.steel, at(cyl(.0052, .125, 28), 0, .1555, -.016, 0, 0, Math.PI / 2)); lug(k, 0, .172, -.016); k.into(g);
  const white = mat({ color: 0xcfcabd, rough: .86, surf: 'paper' }), warm = mat({ color: 0xbfb59e, rough: .88, surf: 'paper' }), blue = mat({ color: 0x5f7f95, rough: .8, surf: 'paper' }), red = mat({ color: 0xb5543c, rough: .8, surf: 'paper' });
  const p = new Kit(); let page;
  for (let i = 0; i < SHEETS; i++) { const z = -depth / 2 + (i + .5) / SHEETS * depth, h = H - .010 * rand(i) * (rand(i + 50) > .5 ? 1 : .3), x = (rand(i + 9) - .5) * .003, thick = depth / SHEETS * .72; if (i === n0) { page = { z, x: 0 }; continue; }
    const s = at(new THREE.BoxGeometry(W, h, thick), x, .0125 + h / 2, z, (rand(i + 3) - .5) * .008); p.add(i % 7 === 3 ? warm : white, s);
    if (i % 12 === 5) p.add(i % 24 === 5 ? blue : red, at(new THREE.BoxGeometry(.015, .009, thick * .8), -.040 + (i / 12 | 0) * .0115, .0125 + h + .003, z)); }
  p.into(g);
  const label = canvas(512, 128, (c, w, h) => { c.fillStyle = '#e4dfd2'; c.fillRect(0, 0, w, h); c.fillStyle = '#23262b'; c.font = `500 52px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('University notes', w / 2, h / 2 + 3); });
  const plate = new THREE.Group(), pk = new Kit(); pk.add(M.steel, at(rbox(.066, .022, .0022, .0008), 0, 0, 0)); pk.into(plate); const tag = new THREE.Mesh(new THREE.PlaneGeometry(.060, .015), mat({ map: label, rough: .85, surf: 'paper' })); tag.position.z = .0013; tag.receiveShadow = true; plate.add(tag); plate.position.set(0, .032, .0535); g.add(plate);
  const rail = new Kit(); rail.add(M.steel, at(rbox(.129, .007, .003, .001), 0, .032, .0515)); rail.into(g);
  const tex = canvas(1080, 1240, (c, w, h) => { // an illustrative page: the standard second-order step response
    c.fillStyle = '#e4dfd2'; c.fillRect(0, 0, w, h); c.fillStyle = '#23262b'; c.font = `600 82px ${FONT}`; c.fillText('Second-order systems', 84, 150);
    c.fillStyle = '#f0b02c'; c.fillRect(76, 214, 900, 68); c.fillRect(76, 280, 760, 68); c.fillStyle = '#1b1d21'; c.font = `500 49px ${FONT}`;
    ['The damping ratio ζ sets how far the', 'step response overshoots. At ζ = 1', 'it doesn’t overshoot at all.'].forEach((s, i) => c.fillText(s, 84, 264 + i * 66));
    c.lineWidth = 4; c.strokeStyle = '#23262b'; c.beginPath(); c.moveTo(130, 450); c.lineTo(130, 880); c.lineTo(960, 880); c.stroke(); c.setLineDash([12, 12]); c.lineWidth = 2; c.beginPath(); c.moveTo(130, 620); c.lineTo(960, 620); c.stroke(); c.setLineDash([]);
    [[.2, '#23262b', 6], [.45, '#5f7f95', 5], [1, '#b5543c', 5]].forEach(([zt, col, lw]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 200; i++) { const t = i / 200 * 14, wd = Math.sqrt(Math.max(1e-6, 1 - zt * zt)), y = zt < 1 ? 1 - Math.exp(-zt * t) * (Math.cos(wd * t) + zt / wd * Math.sin(wd * t)) : 1 - Math.exp(-t) * (1 + t); c.lineTo(130 + i * 4.1, 880 - 260 * y); } c.stroke(); });
    c.fillStyle = '#23262b'; for (let i = 0; i < 5; i++) { c.globalAlpha = .55; c.fillRect(90, 960 + i * 48, i === 4 ? 420 : 800 + rand(i) * 80, 12); } });
  const sheet = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat({ map: tex, rough: .8, surf: 'paper' })); face.position.z = .0005; face.receiveShadow = true; const card = mesh(new THREE.BoxGeometry(W, H, .0008), white); sheet.add(card, face); sheet.position.set(0, .0125 + H / 2, page.z); g.add(sheet);
  return { g, act(a) { const e = ss(.05, .95, a); sheet.position.y = .0125 + H / 2 + .074 * e; } };
}

// design demo: fifteen enamel tiles, one for each design direction in the library.
export const DIRECTIONS = ['Quiet product', 'Dark technical', 'Editorial catalogue', 'Newsprint', 'Swiss grid', 'Operational enterprise', 'Casework and service', 'Warm consumer', 'Organic botanical', 'Bold maximal', 'Neo brutal', 'Luxury deco', 'Retro playful', 'Immersive showcase', 'Data report'];
const TILE = [ // small abstract compositions, drawn on a 100 x 100 square
  (c) => { bg(c, '#e9e8e4'); r(c, '#cfcdc6', 18, 22, 64, 40, 6); r(c, '#2d2d2b', 18, 72, 26, 6, 3); },
  (c) => { bg(c, '#12161b'); c.strokeStyle = '#33414c'; c.lineWidth = .8; for (let i = 1; i < 8; i++) { ln(c, i * 12.5, 0, i * 12.5, 100); ln(c, 0, i * 12.5, 100, i * 12.5); } c.strokeStyle = '#8fd0c4'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 74); c.lineTo(37, 50); c.lineTo(56, 62); c.lineTo(88, 24); c.stroke(); },
  (c) => { bg(c, '#efe6d6'); r(c, '#8a2f24', 12, 12, 38, 76); txt(c, 'a', 70, 60, '#1f1a17', 54, 'Georgia, serif', 'italic 400'); },
  (c) => { bg(c, '#ddd6c6'); r(c, '#1e1d1b', 10, 10, 80, 13); for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) r(c, '#5b5851', 10 + k * 28, 31 + i * 6, 24, 2.4); r(c, '#38352f', 38, 31, 52, 26); },
  (c) => { bg(c, '#d5281e'); r(c, '#fff', 12, 12, 24, 24); r(c, '#fff', 40, 40, 48, 24); r(c, '#141414', 40, 68, 20, 20); r(c, '#fff', 12, 68, 24, 20); },
  (c) => { bg(c, '#26435f'); for (let i = 0; i < 5; i++) { r(c, i === 1 ? '#6fa2c8' : '#3a5b7b', 10, 12 + i * 16, 80, 12, 1); r(c, '#dbe7f0', 14, 16 + i * 16, 20 + rand(i) * 22, 4); } },
  (c) => { bg(c, '#f1efe9'); r(c, '#1d5c46', 0, 0, 100, 18); for (let i = 0; i < 4; i++) { c.strokeStyle = '#1d5c46'; c.lineWidth = 3; c.beginPath(); c.arc(20, 32 + i * 17, 5, 0, 7); i < 2 ? (c.fillStyle = '#1d5c46', c.fill()) : 0; c.stroke(); r(c, '#6c6a63', 34, 30 + i * 17, 48 - i * 6, 4); } },
  (c) => { bg(c, '#e9a76b'); c.fillStyle = '#f7e6cf'; c.beginPath(); c.arc(50, 58, 28, 0, 7); c.fill(); c.fillStyle = '#b1522f'; c.beginPath(); c.arc(50, 58, 28, 0, Math.PI); c.fill(); },
  (c) => { bg(c, '#dfe3cd'); c.fillStyle = '#3f6242'; for (let i = 0; i < 7; i++) { c.save(); c.translate(50, 88 - i * 11); c.rotate((i % 2 ? 1 : -1) * .9); c.beginPath(); c.ellipse(0, -17 + i, 7 - i * .5, 17 - i * 1.4, 0, 0, 7); c.fill(); c.restore(); } r(c, '#2c472f', 49, 14, 2, 80); },
  (c) => { ['#e23d6d', '#f3c012', '#2456c9', '#0f9a74'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 90, i * 1.571, (i + 1) * 1.571); c.fill(); }); c.fillStyle = '#fff3dd'; star(c, 50, 50, 36, 20, 12); c.fillStyle = '#17151a'; c.beginPath(); c.arc(50, 50, 9, 0, 7); c.fill(); },
  (c) => { bg(c, '#f5d231'); r(c, '#111', 24, 28, 60, 52); r(c, '#fff', 16, 20, 60, 52); c.strokeStyle = '#111'; c.lineWidth = 5; c.strokeRect(16, 20, 60, 52); r(c, '#ef6a9a', 26, 50, 30, 12); },
  (c) => { bg(c, '#14201d'); c.strokeStyle = '#c9a35a'; c.lineWidth = 2; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 + i / 12); ln(c, 50, 88, 50 + Math.cos(a) * 80, 88 + Math.sin(a) * 74); } c.fillStyle = '#c9a35a'; c.beginPath(); c.arc(50, 88, 18, Math.PI, 0); c.fill(); },
  (c) => { bg(c, '#f0e3c4'); ['#d9522c', '#e79a2f', '#3d8a86'].forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 11; c.beginPath(); c.arc(28, 100, 28 + i * 14, Math.PI, 0); c.stroke(); }); },
  (c) => { const q = c.createLinearGradient(0, 0, 0, 100); q.addColorStop(0, '#0c1a33'); q.addColorStop(.62, '#a4566a'); q.addColorStop(.66, '#1a1528'); q.addColorStop(1, '#0a0d18'); c.fillStyle = q; c.fillRect(0, 0, 100, 100); c.fillStyle = '#f3c9a0'; c.beginPath(); c.arc(50, 63, 17, Math.PI, 0); c.fill(); },
  (c) => { bg(c, '#eef0ee'); [34, 52, 41, 66, 58].forEach((h, i) => r(c, i === 3 ? '#d2622a' : '#54707f', 14 + i * 15, 84 - h, 10, h)); r(c, '#333', 10, 85, 80, 2); },
];
const bg = (c, q) => { c.fillStyle = q; c.fillRect(0, 0, 100, 100); }, r = (c, q, x, y, w, h, e = 0) => { c.fillStyle = q; c.beginPath(); c.roundRect(x, y, w, h, e); c.fill(); }, ln = (c, a, b, d, e) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
const txt = (c, s, x, y, q, z, f, w) => { c.fillStyle = q; c.font = `${w} ${z}px ${f}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }, star = (c, x, y, R, q, n) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, k = i % 2 ? q : R; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.fill(); };
function design() {
  const g = new THREE.Group(), k = new Kit(), P = .0375, S = .0345, lean = -.42, pick = 4;
  k.add(M.anod, at(rbox(.208, .010, .118, .003), 0, .005, -.008)); k.into(g);
  const b = new THREE.Group(); b.position.set(0, .012, .034); b.rotation.x = lean; g.add(b); const f = new Kit();
  f.add(M.shell, at(rbox(.200, .128, .010, .003), 0, .066, -.005)); for (let i = 0; i <= 5; i++) f.add(M.steel, at(new THREE.BoxGeometry(.0013, .1145, .003), (i - 2.5) * P, .066, .0012)); for (let i = 0; i <= 3; i++) f.add(M.steel, at(new THREE.BoxGeometry(.1890, .0013, .003), 0, .066 + (i - 1.5) * P, .0012)); f.into(b);
  const s = new Kit(); s.add(M.steel, at(rbox(.016, .146, .008, .002), 0, .078, -.056), at(rbox(.090, .008, .012, .002), 0, .090, -.052), at(rbox(.012, .008, .040, .002), 0, .090, -.036)); lug(s, 0, .156, -.052); s.into(g);
  const atlas = canvas(1280, 768, (c) => TILE.forEach((d, i) => { c.save(); c.translate(i % 5 * 256, (i / 5 | 0) * 256); c.beginPath(); c.rect(0, 0, 256, 256); c.clip(); c.scale(2.56, 2.56); d(c); c.restore(); }));
  const glaze = mat({ map: atlas, rough: .30, coat: .8 }), body = mat({ color: 0xdcd6c8, rough: .7, surf: 'dark' }), faces = [], bodies = []; let hero;
  for (let i = 0; i < 15; i++) { const q = rbox(S, S, .005, .0012, 2), U = q.attributes.uv, X = q.attributes.position, x = (i % 5 - 2) * P, y = .066 + (1 - (i / 5 | 0)) * P;
    for (let v = 0; v < U.count; v++) U.setXY(v, (i % 5 + .015 + .97 * (X.getX(v) / S + .5)) / 5, 1 - ((i / 5 | 0) + 1 - (.015 + .97 * (X.getY(v) / S + .5))) / 3);
    if (i === pick) { hero = new THREE.Group(); hero.add(mesh(q, glaze), mesh(at(rbox(S * .9, S * .9, .003, .001, 2), 0, 0, -.003), body)); hero.position.set(x, y, .003); hero.userData.y = y; b.add(hero); } else faces.push(at(q, x, y, .003)); }
  b.add(mesh(merge(faces), glaze));
  return { g, act(a) { const e = ss(.1, .95, a); hero.position.z = .003 + .030 * e; hero.position.y = hero.userData.y + .003 * e; hero.rotation.y = -.30 * e; hero.rotation.x = .16 * e; } };
}

// Robot arm: the simulator's chequered floor, a cube, and the same arm at 1:6.
function sim(small) {
  const g = new THREE.Group(), k = new Kit(), S = 1 / 6.2, hx = -.052, hz = .012;
  k.add(M.anod, at(rbox(.200, .014, .136, .003), 0, .007, 0)); k.add(M.steel, at(cyl(.0055, .124, 24), .052, .076, -.050), at(lathe([[.0105, 0], [.0105, .003], [.0085, .005], [.0001, .005]], 28), .052, .0148, -.050)); lug(k, .052, .148, -.050); k.into(g);
  const floor = canvas(960, 640, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) { c.fillStyle = (x + y) % 2 ? '#2f4a63' : '#5d7f9b'; c.fillRect(x * 80, y * 80, 80, 80); } c.strokeStyle = '#c8d6e0'; c.lineWidth = 2; for (let i = 0; i <= 12; i += 2) { ln(c, i * 80, 0, i * 80, h); } for (let i = 0; i <= 8; i += 2) ln(c, 0, i * 80, w, i * 80); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(.192, .128), mat({ map: floor, rough: .34, coat: .3 })); f.rotation.x = -Math.PI / 2; f.position.y = .0144; f.receiveShadow = true; g.add(f);
  const arm = buildArm(small, true), y0 = .0145; arm.root.scale.setScalar(S); arm.root.position.set(hx, y0, hz); g.add(arm.root);
  const cube = mesh(rbox(.0085, .0085, .0085, .0006, 2), mat({ color: 0xc8452b, rough: .5 })); g.add(cube);
  // its own small pickup, solved by the same inverse kinematics
  const home = [0, -.1, .15, -2.35, 0, 2.2, .1], F = toolFrame(0), J = []; let q = home; const cz = .026; // robot frame, metres at full size
  for (let i = 0; i <= 60; i++) { const t = i / 60, down = 1 - ss(0, .45, t), up = ss(.6, 1, t); q = ik([.50 - .06 * down, .02 + .04 * down - .02 * up, cz + .22 * down + .17 * up], F, q, home, { iterations: i ? 16 : 200 }); J.push(q); }
  return { g, act(a) { const x = Math.max(0, Math.min(1, a)) * 60, i = Math.min(59, x | 0), m = x - i, c = ss(.46, .58, a), up = ss(.6, 1, a), w = .0085 / S; arm.pose(J[i].map((v, n) => v + (J[i + 1][n] - v) * m), .078 + (w - .078) * c); cube.position.set(hx + .50 * S, y0 + .00425 + .17 * S * up, hz - (.02 - .02 * up) * S); } };
}
export async function buildPieces(small, breathe) { const made = []; for (const f of [krillion, notes, design, () => sim(small)]) { made.push(f()); await breathe(); } return made; }
