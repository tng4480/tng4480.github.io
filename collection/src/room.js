import * as THREE from '../../vendor/three.module.min.js';
import { M, mat } from './materials.js';
import { cyl, lathe, rbox, at, Kit } from './geometry.js';
import { PANE } from './joins.js';
// A plaster-walled workshop. One tall window behind the viewer throws the sun; another, further along the bench, looks out.
const mix = (a, b, t) => a + (b - a) * t;
export function buildRoom(L, joined = false) {
  const g = new THREE.Group(), wall = new THREE.Mesh(pierced(L.window), mat({ color: joined ? 0x43484c : 0x7b7c7c, rough: .94, surf: 'plaster', env: .75 })); wall.position.set(0, 1.4, -1.02); wall.receiveShadow = true; g.add(wall);
  const bench = new THREE.Mesh(rbox(8.6, .07, 1.92, .006), mat({ color: 0x3b3d3a, rough: .36, surf: 'bench', env: .5 })); bench.position.set(-1.6, -.035, .06); bench.receiveShadow = bench.castShadow = true; if (!joined) g.add(bench);
  const k = new Kit(), S = L.spot; // the inspection spot: a turntable in spun steel with a honed stone top
  k.add(M.graphite, at(cyl(.128, .008, 96), S.x, .004, S.z)); k.into(g);
  const table = new THREE.Group(); table.position.set(S.x, 0, S.z); const t = new Kit();
  t.add(M.spun, lathe([[.136, .008], [.1405, .0085], [.142, .010], [.142, .0315], [.1405, .033], [.1365, .033], [.1365, .0372]], 128)); t.add(mat({ color: 0xb9b2a4, rough: .62, surf: 'dark' }), lathe([[.1365, .0372], [.1355, .0398], [.1335, .0400], [.0001, .0400]], 128)); t.into(table);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(.0009, i % 6 ? .006 : .012, .0012), M.graphite); m.position.set(Math.sin(a) * .1422, .021, Math.cos(a) * .1422); m.rotation.y = a; table.add(m); } g.add(table);
  const ledgeMat = mat({ color: 0xa79f90, rough: .6, surf: 'dark' });
  if (L.ledge) { const [r, a0, a1] = L.ledge, w = .084, s = new THREE.Shape(), d = Math.PI / 180; s.absarc(0, 0, r + w, a0 * d, a1 * d, false); s.absarc(0, 0, r - w, a1 * d, a0 * d, true); // the shelf follows the arm's reach
    const e = new THREE.ExtrudeGeometry(s, { depth: .020, bevelSize: .002, bevelThickness: .002, bevelSegments: 3, curveSegments: 90 }); at(e, L.base[0], .026, L.base[2], Math.PI / 2); const o = new THREE.Mesh(e, ledgeMat); o.castShadow = o.receiveShadow = true; g.add(o);
    const f = new Kit(); for (const q of [.06, .36, .66, .95].map((v) => mix(a0, a1, v))) for (const u of [-.06, .06]) f.add(M.graphite, at(cyl(.007, .006, 20), L.base[0] + (r + u) * Math.cos(q * d), .003, L.base[2] + (r + u) * Math.sin(q * d))); f.into(g);
  } else { const f = new Kit(); for (const s of L.slots) f.add(ledgeMat, at(rbox(.202, .022, .150, .003), s.x, .017, s.z, 0, s.yaw)).add(M.graphite, at(rbox(.180, .006, .130, .002), s.x, .003, s.z, 0, s.yaw)); f.into(g); }
  // the arm's cable, running back off the bench
  const c = new THREE.CatmullRomCurve3([[-.185, .050], [-.235, .046], [-.285, .012], [-.36, .0066], [-.52, .0066], [-.75, .0066]].map(([x, y], i) => { const h = L.heading * Math.PI / 180, w = [.0, 0, .004, .02, .05, .02][i]; return new THREE.Vector3(L.base[0] + x * Math.cos(h) + w, y, L.base[2] - x * Math.sin(h)); }));
  for (const y of [-.018, .014]) { const h = L.heading * Math.PI / 180, o = new THREE.Mesh(new THREE.TubeGeometry(c, 80, .0062, 12), M.rubber); o.position.set(-y * Math.sin(h), 0, -y * Math.cos(h)); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.add(windowIn(L.window)); return { g, bench, table };
}
function pierced({ x, y }) { // the wall, with the opening cut out of it
  const s = new THREE.Shape([[-7.5, -2.3], [4.5, -2.3], [4.5, 2.3], [-7.5, 2.3]].map((p) => new THREE.Vector2(...p))), w = PANE.w / 2 + PANE.reveal, h = PANE.h / 2 + PANE.reveal; y -= 1.4;
  s.holes.push(new THREE.Path([[-w, -h], [-w, h], [w, h], [w, -h]].map(([a, b]) => new THREE.Vector2(x + a, y + b)))); return new THREE.ShapeGeometry(s);
}
function windowIn({ x, y }) { // one clear pane in a painted timber sash, deep in the wall
  const g = new THREE.Group(), k = new Kit(), { w, h, wall, front, back, reveal: r } = PANE, W = w / 2 + r, H = h / 2 + r, deep = .24, mid = wall - deep / 2 - .003; g.position.set(x, y, 0);
  const plaster = mat({ color: 0x928f87, rough: .9, surf: 'dark', env: .8 }), paint = mat({ color: 0xbdbab0, rough: .42, surf: 'dark', env: .8 });
  for (const s of [-1, 1]) k.add(plaster, at(new THREE.BoxGeometry(.04, 2 * H + .08, deep), s * (W + .02), 0, mid)); k.add(plaster, at(new THREE.BoxGeometry(2 * W, .04, deep), 0, H + .02, mid));
  k.add(paint, at(rbox(2 * W + .13, .032, .165, .006), 0, -H - .0162, wall - .032)); // the board, standing a little proud
  const bars = (inner, t, d, z) => { const a = w / 2 + inner, b = h / 2 + inner; for (const s of [-1, 1]) k.add(paint, at(rbox(t, 2 * (b + t), d, .004), s * (a + t / 2), 0, z), at(rbox(2 * a, t, d, .004), 0, s * (b + t / 2), z)); };
  bars(.043, .04, .085, wall - .165); bars(0, .040, front - back, (front + back) / 2); // frame, then sash
  k.add(M.brass, at(rbox(.012, .052, .006, .002), w / 2 + .020, -.02, front + .002), at(cyl(.0055, .020, 20), w / 2 + .020, -.004, front + .013, Math.PI / 2), at(rbox(.011, .105, .009, .004), w / 2 + .020, -.050, front + .024)); // catch
  k.add(M.brass, at(rbox(.26, .009, .005, .002), -.36, -h / 2 - .012, front + .020), at(cyl(.007, .012, 20), -.49, -h / 2 - .012, front + .012, Math.PI / 2)); for (const q of [-.42, -.36, -.30]) k.add(M.graphite, at(cyl(.0024, .0054, 14), q, -h / 2 - .012, front + .020, Math.PI / 2)); k.into(g); // stay
  const c = document.createElement('canvas'); c.width = 4; c.height = 128; const q = c.getContext('2d'), f = q.createLinearGradient(0, 0, 0, 128); [[0, '#d9cdb4'], [.24, '#cbbf9f'], [.36, '#8e9569'], [.7, '#64763f'], [1, '#4c5d34']].forEach((v) => f.addColorStop(...v)); q.fillStyle = f; q.fillRect(0, 0, 4, 128); // the parent puts Cambridge here; this only lights the bench's reflection
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const out = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.7, 1.7, 1.7) })); out.position.z = wall - .40; g.add(out); return g;
}
export function lights(scene, L) {
  const sunDir = new THREE.Vector3(-.62, .40, .70).normalize(), u = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), v = sunDir.clone().cross(u), T = new THREE.Vector3(.1, .3, -.1);
  const suns = [0, 1, 2].map(() => { const l = new THREE.DirectionalLight(0xffdcb4, 2.1); l.castShadow = true; Object.assign(l.shadow.camera, { left: -2.3, right: 1.6, top: 1.35, bottom: -1.35, near: .5, far: 6.5 }); l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0004; l.shadow.normalBias = .0022; l.shadow.radius = 2.4; l.target.position.copy(T); scene.add(l, l.target); return l; });
  // the window itself: panes are gaps between these bars, which only ever cast shadows
  const bars = new THREE.Group(), blind = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), W = .62, H = .74, gap = .05, cx = -.02, cy = .16, put = (x, y, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), blind); m.position.copy(T).addScaledVector(sunDir, 2.2).addScaledVector(u, x + cx).addScaledVector(v, y + cy); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, sunDir)); m.castShadow = true; m.layers.set(1); bars.add(m); };
  put(-2 - W, 0, 4, 6); put(2 + W, 0, 4, 6); put(0, 2 + H, 4, 4); put(0, -2 - H, 4, 4); put(-.21, 0, gap, 4); put(.21, 0, gap, 4); put(0, .20, 4, gap * .8);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), blind); m.position.copy(T).addScaledVector(sunDir, 2.98).addScaledVector(u, -5.5); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, sunDir)); m.castShadow = true; m.layers.set(1); bars.add(m); } scene.add(bars); // the wall that keeps the sun off the far end of the bench
  const spot = new THREE.SpotLight(0xfff0dc, 6, 0, .150, .55, 2); spot.position.set(L.spot.x - .25, 1.75, L.spot.z + .42); spot.target.position.set(L.spot.x, .06, L.spot.z); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = .6; spot.shadow.camera.far = 2.6; spot.shadow.bias = -.0006; spot.shadow.normalBias = .001; spot.shadow.radius = 3; scene.add(spot, spot.target);
  const home = spot.position.clone();
  let wide = -1;
  return { spot, widen(k, up) { if (k + up === wide) return; wide = k + up; suns.forEach((l) => { l.shadow.camera.left = -2.3 - 2.3 * k; l.shadow.camera.top = 1.35 + 1.25 * up; l.shadow.camera.updateProjectionMatrix(); }); }, // the sun's shadows reach along the bench only when the camera does
    jitter(r, moving) { // move each lamp within its own area, so shadows soften with distance; in motion, fewer positions and a wider filter
    suns.forEach((l, i) => { const a = (i / 3 + r(0)) * Math.PI * 2, q = moving ? .024 : .075 * Math.sqrt((i + r(1)) / 3); l.shadow.radius = moving ? 9 : 2.4; l.position.copy(T).addScaledVector(sunDir, 3.6).addScaledVector(u, Math.cos(a) * q).addScaledVector(v, Math.sin(a) * q); });
    const a = r(2) * 6.283, q = .05 * Math.sqrt(r(3)); spot.position.set(home.x + Math.cos(a) * q, home.y, home.z + Math.sin(a) * q); } };
}
export function environment(renderer) { // soft boxes that only exist as reflections and fill
  const s = new THREE.Scene(), room = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .105, .115), side: THREE.BackSide })); room.position.y = 1; s.add(room);
  const panel = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .3, 0); s.add(m); };
  for (const y of [.7, 1.9]) for (const z of [.2, 1.5, 2.8]) panel(-3.4, y, z, 1.05, 1.0, [1, .97, .92], 7);
  panel(.6, 3.3, .4, 3.2, .5, [1, .95, .88], 5); panel(3.6, 1.2, -.6, .5, 2.6, [.75, .86, 1], 2.6); panel(.8, 1.3, 3.8, 3.6, 1.5, [.86, .92, 1], 1.5); panel(0, -1.3, 0, 6, 6, [.30, .27, .23], 1);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .02).texture; p.dispose(); return t;
}
