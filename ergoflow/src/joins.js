// How this shot meets its neighbours. enter: down off the last computer's dark glass, over the hinge, to the keys.
// exit: the chosen model leaves the screen as red plates (one per gigabyte, as in huggingbox) and drops through the Enter key.
import * as T from '../../vendor/three.module.min.js';
import { PANEL, WELL } from './desk.js'; import { curve } from './shots.js'; import { TILE } from './shade.js';
import { slab } from './geo.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, V = (...a) => new T.Vector3(...a);
export const PLATES = [3, 6, 11]; // 2.4, 5.6 and 10.8 GB, the first three models in huggingbox
export const MATCH = { w: 1.22, h: 1.40, t: .14, r: .07, size: .46 }; // the last frame: one plate, square on in the dark, .46 of the shorter side tall. huggingbox opens on the same one
const GAP = .66, TRIP = .7 / 3.2; // when the last plate is over the hole; the length of a join against the length of the chapter

export function makeJoins(desk, material) {
  const plates = Array.from({ length: PLATES.at(-1) }, () => { const o = new T.Mesh(slab(MATCH.w, MATCH.t, MATCH.h, MATCH.r, .022), material); o.layers.enable(1); o.visible = false; desk.scene.add(o); return o; });
  const lidM = new T.Matrix4(), lidQ = new T.Quaternion(), pn = V(), flat = new T.Quaternion(), up = V();
  { const g = new T.Group(); g.position.set(...PANEL.pivot); g.rotation.x = -PANEL.tilt; g.updateMatrixWorld(); lidM.copy(g.matrixWorld); lidQ.copy(g.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)); pn.set(0, 0, 1).transformDirection(lidM); }
  const onGlass = (x, y) => V(x, y, .034).applyMatrix4(lidM), E = desk.enter;
  let tall, aspect, inT, outT, last, depth;
  const tracks = (K, ends) => { const ps = K.map(k => k.p), c = (f, end = 0) => curve(ps, K.map(f), end), v = n => [0, 1, 2].map(i => c(k => k[n][i], ends?.[n][i])); return { at: v('at'), to: v('to'), f: v('f'), up: v('up'), fov: c(k => k.fov), D: c(k => k.D) }; };
  function plan(a, isTall, first, end, slope) { aspect = a; tall = isTall;
    { const tan = Math.tan(first.fov * Math.PI / 360), d = Math.min(13, 15 / (2 * tan), 26 / (2 * tan * aspect)), hh = d * tan, x = -Math.min(4, 14 - hh * aspect), c = onGlass(x, PANEL.y - PANEL.h / 2 + hh * 1.06 + .1), at = c.clone().addScaledVector(pn, d), U = [0, 1, 0];
      const K = [{ p: 0, at: at.toArray(), to: c.toArray(), f: c.toArray(), fov: first.fov, D: .3 },
        { p: .34, at: [-4.8, 7.4, tall ? 2.4 : .8], to: [-3.8, 1.9, -10.6], f: [-4, 1.6, -10.4], fov: first.fov, D: .4 },
        { p: .66, at: [-8.2, 5.9, tall ? .6 : 2.1], to: [-1.6, 1.5, -6.9], f: [-4.6, 1.75, -5.4], fov: first.fov, D: .5 },
        { ...first, p: 1 }].map(k => ({ ...k, up: U }));
      inT = tracks(K, { at: slope.at.map(x => x * TRIP), to: slope.to.map(x => x * TRIP), f: slope.f.map(x => x * TRIP), up: [0, 0, 0] }); }
    { const fov = tall ? 46 : 34, tan = Math.tan(fov * Math.PI / 360), [x, , z] = E, down = [0, 0, -1], Y = [0, 1, 0]; depth = MATCH.h / (2 * tan * MATCH.size * Math.min(1, aspect)); last = -9;
      outT = tracks([{ ...end, p: 0, up: Y },
        { p: .36, at: tall ? [2, 19, 22] : [2.5, 14, 17], to: [tall ? 5 : 5.5, 2.4, -7], f: [5, 4, -7], fov: tall ? 46 : 34, D: .6, up: Y },
        { p: .60, at: [x - .6, 10.6, z + 7.2], to: [x, 1.5, z - .4], f: [x, 2, z], fov, D: .4, up: [0, .8, -.6] },
        { p: .76, at: [x, 6.4, z], to: [x, 0, z], f: [x, 1, z], fov, D: .22, up: down },
        { p: 1, at: [x, last, z], to: [x, last - 6, z], f: [x, last - depth, z], fov, D: 0, up: down }]);
      outT.at[1] = curve([0, .36, .60, .76, 1], [end.at[1], tall ? 19 : 14, 10.6, 6.4, last], (last - 6.4) / .24); }
  }
  // ---- the plates. t: this plate's own clock. They all take one route, a moment apart.
  let route, from = V();
  function aim(px, py) { from.copy(onGlass(px, py)); const a = from.clone().addScaledVector(pn, -.4), b = from.clone().addScaledVector(pn, 1.6), rim = lead(GAP); const K = [[0, a.x, a.y, a.z], [.16, b.x, b.y, b.z], [.58, mix(b.x, E[0], .62), 6.6, mix(b.z, E[2], .72)], [.86, E[0], 4.9, E[2]], [1, E[0], rim, E[2]]]; route = [1, 2, 3].map(i => curve(K.map(k => k[0]), K.map(k => k[i]), i === 2 ? (rim - 4.9) / .14 : 0)); }
  const lead = t => { const y = t <= 1 ? outT.at[1](t) : last + (t - 1) * (last - 6.4) / .24; return y - MATCH.t - depth * (1 + .22 * (1 - ss(GAP, .97, t))); };
  const spot = V();
  function set(e, n, px, py) { const on = e > 0; plates.forEach((o, i) => { o.visible = on && i < n; }); desk.open(on ? ss(.22, .42, e) : 0); if (!on) return; aim(px, py);
    const lag = Math.min(.045, .17 / (n - 1)), t0 = .07 + lag * (n - 1);
    for (let k = 0; k < n; k++) { const o = plates[k], t = e + lag * k; // 0 is the one we follow, last in line
      if (t >= GAP) { o.position.set(E[0], lead(t), E[2]); o.quaternion.copy(flat); } else { const u = clamp((t - t0) / (GAP - t0)); o.position.set(...route.map(f => f(u))); o.visible = u > 0; o.quaternion.slerpQuaternions(lidQ, flat, ss(.18, .84, u)); }
      if (!k) spot.copy(o.position); }
    TILE.uFlatK.value = ss(.60, .86, e); }
  function camera(T_, q, cam) { cam.position.set(...T_.at.map(f => f(q))); cam.up.copy(up.set(...T_.up.map(f => f(q))).normalize()); cam.lookAt(...T_.to.map(f => f(q))); cam.fov = T_.fov(q); return { f: T_.f.map(f => f(q)), D: T_.D(q) }; }
  return { plan, set, into: (e, cam) => camera(inT, e, cam), out: (e, cam) => { const l = camera(outT, e, cam), k = ss(.3, .5, e); l.f = l.f.map((v, i) => mix(v, spot.getComponent(i), k)); return l; } };
}
