// A small modelling kit: every solid part is merged into one mesh whose vertices carry colour and surface finish.
import * as THREE from '../../../vendor/three.module.min.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Finishes. g: 0 plain, 1 plywood, 2 printed layers, 3 brushed metal, 4 rubber, 5 plaster, 6 worktop, 7 floor, 8 cloth
export const M = (c, r = .5, m = 0, g = 0, e = 0) => ({ c: new THREE.Color(c), r, m, g, e });
export const F = {
  ply: M('#d9b887', .62, 0, 1), plyDark: M('#c39a63', .62, 0, 1), black: M('#17181a', .42), blackM: M('#1b1c1e', .72), rubber: M('#1c1c1d', .86, 0, 4),
  yellow: M('#f2b414', .4), white: M('#e9e7e0', .45), brass: M('#b8965a', .2, 1), steel: M('#c9ccd0', .24, 1), brushed: M('#a4a7ab', .36, 1, 3), zinc: M('#d7d5cd', .3, 1),
  dark: M('#2a2b2e', .4, .9), tin: M('#dcdcd8', .2, 1), copper: M('#c67a45', .3, 1), pcb: M('#123f7c', .36), pcbRed: M('#9c1b1c', .36), pcbBlack: M('#15181a', .34), pcbGreen: M('#14603a', .36),
  red: M('#c2281f', .38), blue: M('#1f62b8', .4), orange: M('#e2701e', .42), green: M('#2c8a4a', .42), purple: M('#6c4a9c', .42), grey: M('#8d8f92', .5), pale: M('#d8d6cf', .55), kraft: M('#b58a5c', .85),
  wood: M('#a9743f', .5, 0, 1), cork: M('#b98a58', .9), solder: M('#e6e6e4', .16, 1),
};
export const WIRES = ['#c5261d', '#161617', '#e8b51a', '#2d8b46', '#2364bd', '#e4e2da', '#dd6a1c', '#7a4aa3', '#7b4a2b'].map((c) => M(c, .42));

const WHITE_UV = [.004, .996];
export class Kit {
  constructor() { this.b = { solid: [], clear: [] }; this.m = [new THREE.Matrix4()]; this.n = { solid: 0, clear: 0 }; }
  at(p, r, fn, s = 1) { const q = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), Array.isArray(s) ? V(...s) : V(s, s, s)); this.m.push(this.m.at(-1).clone().multiply(q)); fn(); this.m.pop(); return this; }
  add(geo, f, p = [0, 0, 0], r = null, o = {}) {
    const q = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), V(...(o.s || [1, 1, 1])));
    this.b[o.clear ? 'clear' : 'solid'].push({ geo, f, m: this.m.at(-1).clone().multiply(q), uv: o.uv, tex: o.tex }); return this;
  }
  // a flat printed face lying in the xz plane, facing up; text reads from +z
  face(reg, w, d, p, r, f = F.white) { return this.add(quad(w, d), { ...f, c: WHITE }, p, r, { tex: reg }); }
  mesh(kind) {
    const L = this.b[kind]; let nv = 0, ni = 0; for (const { geo } of L) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2), S = new Float32Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0; const a = V(), nm = new THREE.Matrix3();
    for (const { geo, f, m, tex } of L) {
      const g = geo.attributes, n = g.position.count; nm.getNormalMatrix(m); const flip = m.determinant() < 0;
      for (let k = 0; k < n; k++) {
        a.fromBufferAttribute(g.position, k).applyMatrix4(m).toArray(P, (v + k) * 3); a.fromBufferAttribute(g.normal, k).applyMatrix3(nm).normalize().toArray(N, (v + k) * 3);
        f.c.toArray(C, (v + k) * 3); S.set([f.r, f.m, f.g, f.e], (v + k) * 4);
        if (tex) { U[(v + k) * 2] = mix(tex[0], tex[2], g.uv.getX(k)); U[(v + k) * 2 + 1] = 1 - mix(tex[3], tex[1], g.uv.getY(k)); } else U.set(WHITE_UV, (v + k) * 2);
      }
      const c = geo.index ? geo.index.count : n;
      for (let k = 0; k < c; k++) { let j = k; if (flip) j = k % 3 === 1 ? k + 1 : k % 3 === 2 ? k - 1 : k; I[i + k] = v + (geo.index ? geo.index.getX(j) : j); }
      v += n; i += c;
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); o.setAttribute('aS', new THREE.BufferAttribute(S, 4)); o.setIndex(new THREE.BufferAttribute(I, 1)); return o;
  }
}
const WHITE = new THREE.Color(1, 1, 1);

// ---- shapes ----
const cache = new Map(), memo = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
export const quad = (w, d) => memo(`q${w},${d}`, () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2));
export const box = (w, h, d, r = .06, n = 1) => memo(`b${w},${h},${d},${r},${n}`, () => { // rounded, smooth-shaded
  const seg = 2 * n + 1, g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, nn = g.attributes.normal, q = V(), u = V(), hs = .5 / seg; r = Math.min(r, w / 2, h / 2, d / 2);
  const B = [w / 2 - r, h / 2 - r, d / 2 - r];
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const s = [Math.sign(q.x), Math.sign(q.y), Math.sign(q.z)]; q.x -= s[0] * hs; q.y -= s[1] * hs; q.z -= s[2] * hs; u.copy(q).normalize(); p.setXYZ(i, B[0] * s[0] + u.x * r, B[1] * s[1] + u.y * r, B[2] * s[2] + u.z * r); nn.setXYZ(i, u.x, u.y, u.z); }
  return g;
});
// profile: [[radius, y], ...] with crisp corners: each segment gets its own normals
export const turn = (prof, n = 24) => memo(`t${prof},${n}`, () => {
  const P = [], N = [], U = [], I = [];
  for (let s = 0; s < prof.length - 1; s++) { const [r0, y0] = prof[s], [r1, y1] = prof[s + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / L, ny = -(r1 - r0) / L, b = P.length / 3;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); P.push(r0 * c, y0, r0 * z, r1 * c, y1, r1 * z); N.push(nr * c, ny, nr * z, nr * c, ny, nr * z); U.push(i / n, 0, i / n, 1); }
    for (let i = 0; i < n; i++) { const k = b + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
});
export const cyl = (r, h, n = 20, b = Math.min(r, h) * .12) => turn([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r, h / 2 - b], [r - b, h / 2], [0, h / 2]], n);
export const ring = (ro, ri, h, n = 24) => { const b = Math.min(ro - ri, h) * .1; return turn([[ri, -h / 2], [ro - b, -h / 2], [ro, -h / 2 + b], [ro, h / 2 - b], [ro - b, h / 2], [ri, h / 2], [ri, -h / 2]], n); };
export const ball = (r, n = 16) => memo(`s${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.ceil(n * .7)));
export const torus = (R, r, n = 24, m = 8) => memo(`o${R},${r},${n}`, () => new THREE.TorusGeometry(R, r, m, n).rotateX(Math.PI / 2));
export const wire = (pts, r = .07, n = 18, m = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), n, r, m, false);
export const rrect = (w, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
export const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
export const hole = (s, x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h); return s; };
export const slot = (s, x, y, w, d, r = Math.min(w, d) / 2 - .001) => { const h = new THREE.Path(rrect(w, d, r).getPoints(6).map((p) => p.add(new THREE.Vector2(x, y))).reverse()); s.holes.push(h); return s; };
// a plate cut from sheet: shape in (x, -z), lying flat, bottom at y = 0
export const sheet = (s, h, b = .02, seg = 10) => { const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g; };
// same, standing up: shape in (x, y), centred on z
export const slab = (s, h, b = .02, seg = 10) => { const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: seg }); g.translate(0, 0, b - h / 2); return g; };
export const screw = (k, p, r = null, f = F.dark, s = 1) => k.at(p, r, () => { k.add(turn([[.28 * s, 0], [.28 * s, .06 * s], [.2 * s, .16 * s], [.14 * s, .17 * s], [.13 * s, .07 * s], [0, .07 * s]], 14), f); });
export const nut = (k, p, f = F.zinc, s = 1) => k.add(turn([[.15 * s, 0], [.3 * s, 0], [.3 * s, .22 * s], [.15 * s, .22 * s]], 6), f, p);
