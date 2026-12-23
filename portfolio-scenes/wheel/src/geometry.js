import * as THREE from '../../vendor/three.module.min.js';
export const V2 = THREE.Vector2, V3 = THREE.Vector3;
export function creased(g, a = .55) { // smooth along curves, crisp at machined edges
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, n = p.count, fn = [], key = new Map(), v = [new V3(), new V3(), new V3()], e = new V3();
  const id = (i) => `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`;
  for (let i = 0; i < n; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, i + k)); const f = new V3().subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])), u = f.clone().normalize(); for (let k = 0; k < 3; k++) { fn[i + k] = [f, u]; const s = id(i + k); (key.get(s) || key.set(s, []).get(s)).push(i + k); } }
  const out = new Float32Array(n * 3), c = Math.cos(a), s = new V3();
  for (const l of key.values()) for (const i of l) { s.set(0, 0, 0); for (const j of l) if (fn[i][1].dot(fn[j][1]) > c) s.add(fn[j][0]); s.normalize().toArray(out, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
// A closed outline from corner points [x, y, radius], each corner rounded.
export function outline(pts, C = THREE.Shape) {
  const s = new C(), n = pts.length;
  pts.forEach(([x, y, r = .3], i) => {
    const a = new V2(...pts[(i + n - 1) % n]), b = new V2(x, y), c = new V2(...pts[(i + 1) % n]), u = a.clone().sub(b), w = c.clone().sub(b), th = Math.acos(Math.min(1, Math.max(-1, u.clone().normalize().dot(w.clone().normalize()))));
    const d = Math.min(r / Math.tan(th / 2), u.length() * .48, w.length() * .48), p = b.clone().add(u.normalize().multiplyScalar(d)), q = b.clone().add(w.normalize().multiplyScalar(d));
    i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); s.quadraticCurveTo(b.x, b.y, q.x, q.y);
  }); s.closePath(); return s;
}
export const mirror = (half) => [...half, ...half.filter(([x]) => Math.abs(x) > 1e-6).reverse().map(([x, y, r]) => [-x, y, r])];
export const flip = (pts) => pts.map(([x, y, r]) => [-x, y, r]).reverse();
export function slab(shape, z0, z1, bevel = .04, seg = 3, curve = 10) {
  const o = shape.extractPoints(curve); if (THREE.ShapeUtils.isClockWise(o.shape)) o.shape.reverse(); // three only turns the holes the right way when the outline is anticlockwise
  shape = new THREE.Shape(o.shape); shape.holes = o.holes.map((h) => new THREE.Path(h));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-3, z1 - z0 - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, z0 + bevel); return creased(g);
}
export const circle = (r, x = 0, y = 0, C = THREE.Shape) => { const s = new C(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
export function lathe(pts, seg = 64, a = .5) { return creased(new THREE.LatheGeometry(pts.map(([r, z]) => new V2(r, z)), seg).rotateX(Math.PI / 2), a); } // axis is z, pts go (radius, z) from low z to high
export function mesh(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }
export const box = (w, h, d, m, x, y, z, b = .03) => mesh(slab(outline([[w / 2, h / 2, b * 1.5], [-w / 2, h / 2, b * 1.5], [-w / 2, -h / 2, b * 1.5], [w / 2, -h / 2, b * 1.5]]), -d / 2, d / 2, Math.min(b, d * .3), 2, 3), m, x, y, z);
export async function param(fn, nu, nv, breathe) { // fn(u,v) -> [Vector3, extra vec4]; v wraps
  const P = new Float32Array((nu + 1) * (nv + 1) * 3), N = P.slice(), A = new Float32Array((nu + 1) * (nv + 1) * 4), I = []; const e = 1e-3, a = new V3(), b = new V3();
  for (let i = 0; i <= nu; i++, await breathe()) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, k = i * (nv + 1) + j, [p, x] = fn(u, v); p.toArray(P, k * 3); A.set(x, k * 4);
    a.copy(fn(Math.min(1, u + e), v)[0]).sub(fn(Math.max(0, u - e), v)[0]); b.copy(fn(u, v + e)[0]).sub(fn(u, v - e)[0]); b.cross(a).normalize().toArray(N, k * 3);
    if (i < nu && j < nv) { const w = nv + 1; I.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 4)); g.setIndex(I); return g;
}
export function instanced(g, m, list) { const o = new THREE.InstancedMesh(g, m, list.length), t = new THREE.Object3D(); list.forEach((f, i) => { t.position.set(0, 0, 0); t.quaternion.identity(); t.scale.set(1, 1, 1); f(t); t.updateMatrix(); o.setMatrixAt(i, t.matrix); }); o.frustumCulled = false; return o; }
export function tube(pts, r, m, seg = 60, rs = 10) { return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal'), seg, r, rs), m); }
