import * as THREE from '../../vendor/three.module.min.js';
import * as S from './shaders.js';
const V3 = THREE.Vector3;
export { THREE, V3 };

export const shared = {
  wc: { value: new V3() }, wu: { value: new V3() }, wv: { value: new V3() }, wL: { value: new V3() }, wh: { value: new THREE.Vector2() },
  sunD: { value: new V3() }, sunL: { value: new V3() },
  sm: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, s0: { value: null }, s1: { value: null }, s2: { value: null }, sr: { value: [.004, .001] }, sb: { value: .03 },
  skyD: { value: new V3(0, 1, 0) }, still: { value: 0 }, vol: { value: null }, stick: { value: new THREE.Vector4() }, taken: { value: 0 },
  flatK: { value: 0 }, flatC: { value: new V3() }, // the red plates without their light, for the cut from the chapter before
  uFocus: { value: new V3() }, uFwd: { value: new V3() },
};
let taps = 12; export const setTaps = (n) => { taps = n; };
const head = () => S.common.replace('precision highp float;', `precision highp float;\n#define TAPS ${taps}\n`);
export function mat({ albedo = [.5, .5, .5], metal = 0, rough = .4, coat = 0, coatRough = .06, grain = 1, opt = [0, 0, 0, 0], is = '', map, side } = {}) {
  const defines = Object.fromEntries(is.split(' ').filter(Boolean).map((k) => [k, 1])); if (map) defines.MAPPED = 1;
  const m = new THREE.ShaderMaterial({ vertexShader: S.vertex, fragmentShader: head() + S.surface + S.generic, defines,
    uniforms: { ...shared, albedo: { value: new V3(...albedo) }, metal: { value: metal }, rough: { value: rough }, coat: { value: coat }, coatRough: { value: coatRough }, grain: { value: grain }, opt: { value: new THREE.Vector4(...opt) }, ...(map ? { map: { value: map } } : {}) } });
  if (side) m.side = side; return m;
}
export const panelMat = (map, px) => new THREE.ShaderMaterial({ vertexShader: S.vertex, fragmentShader: head() + S.panel, uniforms: { ...shared, map: { value: map }, px: { value: new THREE.Vector2(...px) }, glow: { value: 1 } } });

export function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function tex(cv, aniso = 8) { const t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.premultiplyAlpha = false; return t; }

export function creased(g, a = .55) { // smooth along curves, crisp at machined edges
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, n = p.count, fn = [], key = new Map(), v = [new V3(), new V3(), new V3()], e = new V3();
  const id = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < n; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, i + k)); const f = new V3().subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])), u = f.clone().normalize(); for (let k = 0; k < 3; k++) { fn[i + k] = [f, u]; const s = id(i + k); (key.get(s) || key.set(s, []).get(s)).push(i + k); } }
  const out = new Float32Array(n * 3), c = Math.cos(a), s = new V3();
  for (const l of key.values()) for (const i of l) { s.set(0, 0, 0); for (const j of l) if (fn[i][1].dot(fn[j][1]) > c) s.add(fn[j][0]); s.normalize(); s.toArray(out, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
export function rounded(w, h, r, x = 0, y = 0) { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(x - a + r, y - b); s.lineTo(x + a - r, y - b); s.absarc(x + a - r, y - b + r, r, -Math.PI / 2, 0); s.lineTo(x + a, y + b - r); s.absarc(x + a - r, y + b - r, r, 0, Math.PI / 2); s.lineTo(x - a + r, y + b); s.absarc(x - a + r, y + b - r, r, Math.PI / 2, Math.PI); s.lineTo(x - a, y - b + r); s.absarc(x - a + r, y - b + r, r, Math.PI, Math.PI * 1.5); return s; }
export function slab(shape, z0, z1, bevel = .05, seg = 3, curve = 12) { const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve }); g.translate(0, 0, z0 + bevel); return creased(g, .5); }
// A chamfered box, w × h × d centred on x and z, standing on y.
export function block(w, h, d, { r = .06, bevel = .03, seg = 2 } = {}) { return slab(rounded(w, d, r), 0, h, bevel, seg, 5).rotateX(-Math.PI / 2); }
export function lathe(pts, seg = 48, crease = .5) { return creased(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), crease); }
export function mesh(g, m, x = 0, y = 0, z = 0, o = {}) { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); if (o.ry) k.rotation.y = o.ry; if (o.rx) k.rotation.x = o.rx; if (o.rz) k.rotation.z = o.rz; if (o.noCast) k.userData.noCast = 1; return k; }
// Many copies of one part. `list` holds [x, y, z, rotY, scaleX, scaleY, scaleZ].
export function many(g, m, list) {
  const k = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D(), info = new Float32Array(list.length * 4);
  list.forEach(([x, y, z, ry = 0, a = 1, b = 1, c = 1], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(a, b, c); o.updateMatrix(); k.setMatrixAt(i, o.matrix); info[i * 4] = i; });
  g.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4)); k.frustumCulled = false; return k;
}
export const clamp01 = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
