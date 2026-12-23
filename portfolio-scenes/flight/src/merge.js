// The aircraft is built from some 280 small parts, each drawn twice (once for its shadow). Parts that never move against
// each other and share a material can be one draw, which is what a slow processor needs; the picture is the same.
import * as THREE from 'three';

/** Joins the rigid parts under root. wiggle() must move everything that ever moves. */
export function joinRigid(root, wiggle) {
  const rest = new Map(); root.traverse(o => { o.updateMatrix(); rest.set(o, o.matrix.clone()); }); wiggle();
  const moving = new Set([root]); root.traverse(o => { o.updateMatrix(); if (!o.matrix.equals(rest.get(o))) moving.add(o); });
  const within = (o, frame) => { const m = new THREE.Matrix4(); for (; o !== frame; o = o.parent) m.premultiply(o.matrix); return m; };
  const lots = new Map(), taken = new Set(); root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length) return; const mats = [o.material].flat(); if (mats.some(m => m.transparent)) return; // those are drawn in order of distance
    let frame = o; while (!moving.has(frame)) frame = frame.parent; const M = within(o, frame), g = o.geometry, count = g.index ? g.index.count : g.attributes.position.count;
    const runs = Array.isArray(o.material) ? g.groups.map(r => [o.material[r.materialIndex], r.start, r.count]) : [[o.material, 0, count]];
    for (const [m, start, n] of runs) { const k = [frame.id, m.id, o.castShadow, o.receiveShadow, o.renderOrder].join(); (lots.get(k) || lots.set(k, { frame, m, o, parts: [] }).get(k)).parts.push({ g, M, start, n }); }
    taken.add(o);
  });
  for (const { frame, m, o, parts } of lots.values()) { const mesh = new THREE.Mesh(join(parts), m); mesh.castShadow = o.castShadow; mesh.receiveShadow = o.receiveShadow; mesh.renderOrder = o.renderOrder; frame.add(mesh); }
  for (const o of taken) o.removeFromParent();
  // groups left with nothing in them still cost a visit each frame
  const prune = o => { for (const c of [...o.children]) prune(c); if (o !== root && !moving.has(o) && !o.isMesh && !o.children.length) o.removeFromParent(); }; prune(root);
}

function join(parts) {
  const P = [], N = [], T = [], ix = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { g, M, start, n } of parts) {
    const { position, normal, uv } = g.attributes, flip = M.determinant() < 0, seen = new Map(), at = i => { let k = seen.get(i); if (k !== undefined) return k; seen.set(i, k = P.length / 3); v.fromBufferAttribute(position, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(normal, i).applyNormalMatrix(nm); N.push(v.x, v.y, v.z); T.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); return k; };
    nm.getNormalMatrix(M); const id = i => g.index ? g.index.getX(i) : i;
    for (let i = start; i < start + n; i += 3) { const a = at(id(i)), b = at(id(i + 1)), c = at(id(i + 2)); flip ? ix.push(a, c, b) : ix.push(a, b, c); }
  }
  const F = THREE.Float32BufferAttribute, g = new THREE.BufferGeometry(); g.setAttribute('position', new F(P, 3)); g.setAttribute('normal', new F(N, 3)); g.setAttribute('uv', new F(T, 2)); g.setIndex(ix); return g;
}
