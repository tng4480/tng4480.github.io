// Everything that was bought: the direct-drive base, the aluminium rig and the monitor. And the garage they stand in.
import * as THREE from '../../vendor/three.module.min.js';
import { M, material, screenMaterial } from './materials.js';
import { slab, outline, circle, mesh, box, lathe } from './geometry.js';
import { bolt } from './wheel.js';

export const SCREEN = { c: new THREE.Vector3(0, 17, -62), w: 60, h: 25.5 };
const sq = (w, h, r) => outline([[w, h, r], [-w, h, r], [-w, -h, r], [w, -h, r]]);

export function buildBase() { // shares the wheel's tilted axis, does not turn
  const g = new THREE.Group(), body = sq(6.6, 6.6, .9); g.add(mesh(slab(body, -31, -10.0, .18, 3, 8), M.black));
  g.add(mesh(slab(sq(7.1, 7.1, 1.2), -10.2, -9.0, .16, 3, 10), M.black), mesh(lathe([[4.6, -9.0], [4.5, -8.75], [2.7, -8.7], [2.55, -7.9]], 96), M.blackTurned));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) g.add(box(.35, .85, 19.5, M.black, -5 + i, s * 6.9, -20.5, .06));
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const b = bolt(.55, .3, M.steel); b.position.set(x * 5.8, y * 5.8, -9.0); g.add(b); }
  for (const s of [-1, 1]) g.add(box(.8, 15, 9, M.black, s * 8.2, -3.6, -16, .12)); return g;
}
function profile(w, h, len) { // T-slot extrusion
  const g = sq(w / 2, h / 2, .15), cut = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a), q = [[-.42, .1], [-.42, -.25], [-.9, -.28], [-.9, -.62], [-.45, -1.0], [.45, -1.0], [.9, -.62], [.9, -.28], [.42, -.25], [.42, .1]]; return q.map(([u, v]) => new THREE.Vector2(x + u * c - v * s, y + u * s + v * c)); };
  // cut the outline itself so the slots are open
  const pts = [], side = (n, ax, ay, bx, by, a) => { pts.push(new THREE.Vector2(ax, ay)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; pts.push(...cut(ax + (bx - ax) * t, ay + (by - ay) * t, a).map((p) => p)); } };
  const nx = Math.round(w / 4), ny = Math.round(h / 4), X = w / 2, Y = h / 2; side(nx, -X, Y, X, Y, 0); side(ny, X, Y, X, -Y, -Math.PI / 2); side(nx, X, -Y, -X, -Y, Math.PI); side(ny, -X, -Y, -X, Y, Math.PI / 2);
  // the opening strokes start just outside the face; clamp them flush
  pts.forEach((p) => { p.x = Math.max(-X, Math.min(X, p.x)); p.y = Math.max(-Y, Math.min(Y, p.y)); }); return slab(new THREE.Shape(pts), 0, len, .03, 1, 2);
}
export function buildRoom(hud, dash) {
  const g = new THREE.Group(), P = material({ albedo: [.075, .077, .084], metal: 1, rough: .36, defines: { BEAD: 1 }, coat: .25, coatRough: .2 });
  const up = profile(4, 8, 66); for (const s of [-1, 1]) { const m = mesh(up, P, s * 29, -78, -17); m.rotation.x = -Math.PI / 2; g.add(m); const f = mesh(profile(4, 8, 130), P, s * 29, -76, -72); g.add(f); }
  const cross = mesh(profile(8, 4, 54), P, -27, -15.6, -17.5); cross.rotation.y = Math.PI / 2; g.add(cross);
  for (const s of [-1, 1]) { g.add(box(6, 8, .6, M.black, s * 25.5, -12.2, -12.6, .1)); for (const y of [-14, -10.4]) { const b = bolt(.5, .3, M.steel); b.position.set(s * 25.5, y, -12.3); g.add(b); } }
  // monitor, gently curved, on its own post
  const { c, w, h } = SCREEN, R = 170, bend = (geo, zoff) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = x / R; p.setXYZ(i, Math.sin(a) * (R - z), p.getY(i), R - Math.cos(a) * (R - z) + zoff); } geo.computeVertexNormals(); return geo; };
  const face = mesh(bend(new THREE.PlaneGeometry(w * 2, h * 2, 64, 1), 0), screenMaterial(hud, dash), c.x, c.y, c.z); g.add(face);
  const fr = (W, Hh, z, d) => bend(new THREE.BoxGeometry(W, Hh, d, 64, 1, 1), z); const bez = material({ albedo: [.013, .013, .014], rough: .38, coat: .4, coatRough: .2 });
  g.add(mesh(fr(w * 2 + 2.6, h * 2 + 2.6, -1.2, 1.6), bez, c.x, c.y, c.z)); for (const s of [-1, 1]) g.add(mesh(fr(w * 2 + 2.6, 1.0, .15, 1.0), bez, c.x, c.y + s * (h + .75), c.z)); 
  g.add(box(9, 70, 5, P, 0, -44, c.z - 8, .2));
  const floor = mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), M.floor, 0, -80, 0), wall = mesh(new THREE.PlaneGeometry(1400, 600), M.wall, 0, 60, -190); g.add(floor, wall);
  return { root: g, face };
}
