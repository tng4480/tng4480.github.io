// The arcade, the flagstones and the old mounting block the two phones rest on.
import * as THREE from '../../vendor/three.module.min.js';
import { V, TAU, mix, ease, turn, cut, merge, put, poly, roundRect, creased, rng } from './geo.js';
import { material, BAY, ARC, PH } from './shade.js';

export function buildPlace() {
  const root = new THREE.Group(), STONE = [.54, .455, .335], stone = material('STONE', { albedo: STONE, rough: .8, dew: 0 }), trim = material('STONE', { albedo: [.58, .49, .365], rough: .75, on: 0 });
  const opening = (g, y0 = -.05) => { const w = ARC.w + g, r = w + ARC.c, o = [[w, y0]], ap = Math.acos(ARC.c / r); for (let i = 0; i <= 26; i++) { const a = ap * i / 26; o.push([-ARC.c + Math.cos(a) * r, ARC.spring + Math.sin(a) * r]); } for (let i = 26; i >= 0; i--) { const a = ap * i / 26; o.push([ARC.c - Math.cos(a) * r, ARC.spring + Math.sin(a) * r]); } o.push([-w, y0]); return o; };
  const slab = (g, z0, z1) => { const o = opening(g), H = 5.6, s = poly([[-BAY / 2, -.05], [-ARC.w - g, -.05], ...o.slice().reverse().slice(1, -1), [ARC.w + g, -.05], [BAY / 2, -.05], [BAY / 2, H], [-BAY / 2, H]]); const m = cut(s, z1 - z0, .012, { seg: 2, crease: 30 }); return put(m, 0, 0, z0); };
  // three receding orders, a rolled moulding on each arris, and a hood
  const zf = ARC.z, bay = [slab(.19, zf - .13, zf), slab(.095, zf - .27, zf - .12), slab(0, zf - ARC.thick, zf - .26)];
  const roll = (g, z, r) => { const p = opening(g).map(([x, y]) => V(x, y, z)), c = new THREE.CurvePath(); return rollAlong(p, r); };
  const rolls = [roll(.150, zf - .115, .036), roll(.055, zf - .255, .036), roll(.255, zf + .012, .034)];
  const mouldG = merge(rolls); const shafts = []; for (const s of [1, -1]) { const x = s * BAY / 2; if (s < 0) continue; shafts.push(put(turn([[.0001, -1.72], [.120, -1.72], [.120, -1.62], [.098, -1.58], [.104, -1.55], [.088, -1.52], [.070, -1.50], [.070, -.09], [.082, -.07], [.074, -.05], [.090, .02], [.118, .07], [.118, .11], [.0001, .11]].map(([r, y]) => [r, y]), 40), x, 1.72, zf + .03, -Math.PI / 2)); }
  const string = put(cut(poly([[0, 0], [.10, .03], [.12, .07], [.05, .13], [0, .15]]), BAY, .004), -BAY / 2, 3.72, zf, 0, Math.PI / 2, 0); string.scale?.(1, 1, 1);
  const N = 15, inst = (g, m) => { const o = new THREE.InstancedMesh(g, m, N), q = new THREE.Matrix4(); for (let i = 0; i < N; i++) o.setMatrixAt(i, q.makeTranslation(PH + BAY / 2 + (i - 6) * BAY, 0, 0)); o.frustumCulled = false; o.userData.noCast = true; root.add(o); return o; };
  inst(merge(bay), stone); inst(mouldG, trim); inst(merge(shafts), trim);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), material('BACK')); back.position.set(4, 8, -16); back.userData.noCast = true; root.add(back);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), back.material); lawn.rotation.x = -Math.PI / 2; lawn.position.set(4, -.02, -9.6); lawn.userData.noCast = true; root.add(lawn);
  const fg = new THREE.PlaneGeometry(70, 12); fg.rotateX(-Math.PI / 2); const floor = new THREE.Mesh(fg, material('FLOOR')); floor.position.set(4, 0, 3.4); floor.userData.noCast = true; floor.userData.floor = true; root.add(floor);

  // mounting block: two worn treads
  const block = new THREE.Group(); block.userData.world = true; const blk = material('STONE', { albedo: [.50, .43, .33], rough: .78, dew: 1, on: 0 });
  const step = (w, h, d, x, y, z, seed) => { const g = new THREE.BoxGeometry(w, h, d, 60, Math.max(6, Math.round(h * 90)), 30), p = g.attributes.position, r = .011, v = V(0, 0), c = V(0, 0), rr = rng(seed), ph = [rr() * 9, rr() * 9]; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); const n = v.clone().sub(c); if (n.lengthSq() > 0) v.copy(c).addScaledVector(n.normalize(), r); v.y -= v.y > 0 ? .0045 * Math.exp(-Math.pow(v.x / (w * .3), 2)) + .0012 * Math.sin(v.x * 31 + ph[0]) * Math.sin(v.z * 27 + ph[1]) : 0; v.z += .0015 * Math.sin(v.x * 19 + v.y * 23 + ph[1]); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const o = new THREE.Mesh(g, blk); o.position.set(x, y, z); block.add(o); };
  step(.62, .40, .34, 0, .20, .0, 3); step(.62, .075, .15, 0, .4375, -.095, 8); root.add(block);
  return { root, block, floor };
}
function rollAlong(p, r) { const N = p.length, q = []; for (let i = 0; i < N; i++) q.push(p[i]); return sweepFlat(q, r); }
import { sweep } from './geo.js';
const sweepFlat = (p, r) => sweep(p, r, 12, { up: V(0, 0, 1) });

// Two phones. The screens are small canvases, redrawn only when what they say changes.
const SW = 600, SH = 1240, INK = '#14201b', PAPER = '#f3f1ea', GREEN = '#123f2c';
export function buildPhones() {
  const root = new THREE.Group(), W = .0715, H = .1478, T = .0078, out = [];
  const edge = material('PHONE', { albedo: [.55, .54, .52], metal: 1, rough: .26 }), glass = material('PHONE', { albedo: [.008, .008, .009], rough: .3, coat: 1 });
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; g.add(o); return o; };
    add(put(cut(poly(roundRect(W, H, .0112, 14)), T, .0016, { seg: 5 }), 0, 0, -T), edge); add(put(cut(poly(roundRect(W - .0022, H - .0022, .0102, 14)), .0007, .0003), 0, 0, -.0002), glass);
    const w = W - .0062, h = H - .0062, s = new THREE.ShapeGeometry(poly(roundRect(w, h, .0082, 14))), u = s.attributes.uv, p = s.attributes.position; for (let k = 0; k < p.count; k++) u.setXY(k, p.getX(k) / w + .5, p.getY(k) / h + .5);
    const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    const sc = add(s, material('PHONE', { albedo: [.004, .004, .004], rough: .4, coat: 1, map: tx, defines: { SCREEN: 1 }, on: 1.1 })); sc.position.z = .00062; sc.userData.noCast = true;
    for (const [y, l] of [[.030, .018], [.052, .008]]) add(put(cut(poly(roundRect(.0016, l, .0007)), .0008, .0002), W / 2 - .0001, y, -T / 2, 0, Math.PI / 2, 0), edge);
    root.add(g); out.push({ g, sc, tx, c: cv.getContext('2d'), key: '' });
  }
  const text = (c, s, x, y, size, w = 500, col = INK, al = 'left') => { c.fillStyle = col; c.font = `${w} ${size}px "Instrument Sans"`; c.letterSpacing = `${-size * .02}px`; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
  const rr = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
  const cycle = (c, x, y, s, col, open) => { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = col; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; const L = (...p) => { c.beginPath(); p.forEach(([a, b]) => c.lineTo(a, b)); c.stroke(); }; for (const q of [0, 217]) { c.beginPath(); c.arc(q, 0, 66, 0, TAU); c.stroke(); } L([0, 0], [91, 11], [50, -87], [0, 0]); L([50, -87], [160, -98], [172, -69], [91, 11]); L([172, -69], [204, -18], [217, 0]); L([172, -69], [158, -110], [170, -116]); L([45, -98], [42, -112]); L([24, -114], [60, -112]); c.restore(); };
  const draw = (i, s) => { const o = out[i]; if (o.key === s) return; o.key = s; const c = o.c; c.fillStyle = PAPER; c.fillRect(0, 0, SW, SH); rr(c, SW / 2 - 62, 26, 124, 34, 17, '#0a0b0b');
    if (i === 0) { const [press, done, open] = s.split('|').map(Number);
      text(c, 'My bike', 52, 190, 74, 600); text(c, open ? 'Unlocked' : 'Locked', 54, 244, 38, 400, '#5c665f'); cycle(c, 162, 500, 1.28, GREEN);
      text(c, 'Share with', 54, 742, 38, 400, '#5c665f'); text(c, 'Sam', 52, 822, 74, 600);
      rr(c, 40, 1000, SW - 80, 172, 40, done ? '#d8e3d6' : press ? '#0b2a1d' : GREEN); text(c, done ? 'Shared' : 'Share access', SW / 2, 1105, 58, 600, done ? GREEN : PAPER, 'center');
    } else { const [got, press, open] = s.split('|').map(Number);
      if (!got) { c.fillStyle = '#e2e1d9'; c.fillRect(0, 0, SW, SH); rr(c, SW / 2 - 62, 26, 124, 34, 17, '#0a0b0b'); text(c, 'No bikes yet', SW / 2, 640, 50, 500, '#7d847e', 'center'); }
      else { text(c, 'Tejas shared', 52, 190, 74, 600); text(c, 'a bike with you', 52, 268, 74, 600); cycle(c, 162, 560, 1.28, GREEN); text(c, open ? 'Unlocked' : 'Locked', 54, 822, 74, 600);
        rr(c, 40, 1000, SW - 80, 172, 40, open ? '#d8e3d6' : press ? '#0b2a1d' : GREEN); text(c, open ? 'Ready' : 'Unlock', SW / 2, 1105, 58, 600, open ? GREEN : PAPER, 'center'); } }
    o.tx.needsUpdate = true; };
  return { root, phones: out, draw, H };
}
