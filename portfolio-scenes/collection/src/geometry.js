import * as THREE from '../../vendor/three.module.min.js';
export function rbox(w, h, d, r, s = 3) { // box with true rounded edges, centred
  const n = s * 2 + 1, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), P = g.attributes.position, N = g.attributes.normal, half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const v = [0, 0, 0];
  for (let i = 0; i < P.count; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)], side = [], o = [];
    for (let a = 0; a < 3; a++) { const k = Math.round((p[a] + 1) / 2 * n); side[a] = k <= s ? -1 : 1; o[a] = Math.tan((k <= s ? -(1 - k / s) : (k - s - 1) / s) * Math.PI / 4); }
    const l = Math.hypot(...o); for (let a = 0; a < 3; a++) v[a] = o[a] / l;
    N.setXYZ(i, ...v); P.setXYZ(i, side[0] * half[0] + v[0] * r, side[1] * half[1] + v[1] * r, side[2] * half[2] + v[2] * r);
  }
  return g;
}
export const cyl = (r, h, s = 48, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s);
export const lathe = (pts, s = 64) => { // profile with crisp corners: each segment has its own normals
  const gs = []; for (let i = 0; i < pts.length - 1; i++) gs.push(new THREE.LatheGeometry([new THREE.Vector2(...pts[i]), new THREE.Vector2(...pts[i + 1])], s)); return merge(gs);
};
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
export function merge(gs) {
  let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2), ix = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of gs) { const a = g.attributes, c = a.position.count; p.set(a.position.array, v * 3); n.set(a.normal.array, v * 3); if (a.uv) u.set(a.uv.array, v * 2); if (g.index) for (let k = 0; k < g.index.count; k++) ix[i++] = g.index.array[k] + v; else for (let k = 0; k < c; k++) ix[i++] = k + v; v += c; g.dispose(); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.BufferAttribute(u, 2)); o.setIndex(new THREE.BufferAttribute(ix, 1)); return o;
}
// Collects parts per material, then makes one mesh for each: few draw calls, any amount of detail.
export class Kit { constructor() { this.m = new Map(); } add(mat, ...g) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(...g); return this; }
  into(group) { for (const [m, g] of this.m) { const o = new THREE.Mesh(merge(g), m); o.castShadow = o.receiveShadow = true; group.add(o); } return group; } }
