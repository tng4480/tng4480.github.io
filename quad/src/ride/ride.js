// The ride: one cyclist, one stretch of river, and the clock that carries them. It renders with QBikes' own light, bike and lens so that the last frame can be its first.
import * as THREE from '../../../vendor/three.module.min.js';
import { shared, setTaps, material, dewTile, LAP } from './shade.js';
import { V, TAU, rng, clamp, ease, mix } from './geo.js';
import { buildBike, R, AXLE, FRONT, BB } from './bike.js';
import { townSteps, WATER } from './town.js';
import { buildRider, loadSolids } from './rider.js';
import { Post } from './post.js';
import { BEAT } from '../shots.js';
import { outdoors } from '../light.js';
import { pause, rest, spread, compile } from '../spread.js';

// How far QBikes turns its back wheel at rest (its `phase.a`, chosen there so the cable clears the spokes). Change it here if that chapter changes.
export const WHEEL_AT_REST = .59778;
const CRUISE = 4.1, GEAR = .4285, CRANK_AT_REST = -.5, EXPOSURE = .92;
const wrap = (x, m) => x - m * Math.round(x / m), HERO_FLAG = { wide: [.12, .86, .15, .62], tall: [.4, .90, .12, .42] };

export async function buildRide(r, touch) {
  const solids=loadSolids();
  setTaps(touch ? 6 : 8); shared.uTile.value = await dewTile(rng(41), rest); shared.uTile.value.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
  const s = shared; s.uSun.value.set(-.62, .27, -.74).normalize(); s.uSunC.value.set(17, 10.6, 5.6); s.uHaze.value.set(1.36, 1.04, .76); s.uZen.value.set(.30, .44, .62); s.uFront.value.set(.62, .50, .38); // QBikes' dawn
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .015, 90), post = new Post(r), town = await spread(townSteps(touch));
  await rest();
  const bike = await buildBike(pause);
  await rest();
  const rider = buildRider(await solids); scene.add(town.root, bike.root); bike.root.add(rider.root);
  bike.root.traverse((o) => { if (o.isMesh) { o.layers.enable(2); o.layers.enable(3); if (o.material.uniforms?.uId) o.material.uniforms.uId.value = 1; } });
  // spokes at speed: a turning wheel is a sheen, not thirty-six lines
  const sheen = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(.50, .43, .35) } }, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform float k; uniform vec3 c; void main(){ float r=length(v.xy), a=atan(v.y,v.x); gl_FragColor=vec4(c*(.75+.5*pow(abs(cos(a-2.2)),6.)),clamp(.0125/r,0.,.45)*k*smoothstep(.299,.296,r)*smoothstep(.03,.036,r)); }' });
  const veils = [bike.rear, bike.front].map((w) => { const o = new THREE.Mesh(new THREE.RingGeometry(.03, .30, 64, 1), sheen); o.frustumCulled = false; o.renderOrder = 6; o.position.copy(w === bike.rear ? AXLE : FRONT); bike.root.add(o); return o; }), wires = [bike.rear, bike.front].flatMap((w) => [w.children[2], w.children[3]]);
  // the quad is made of ordinary materials: give it the same sun, and the river to reflect
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .68, .40), 13); sun.position.copy(s.uSun.value).multiplyScalar(10); scene.add(sun, sun.target);

  const SM = touch ? 1536 : 2048, dOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), sT = new THREE.WebGLRenderTarget(SM, SM), sC = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 9); sT.depthTexture = new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType); sT.depthTexture.compareFunction = THREE.LessEqualCompare; sT.depthTexture.minFilter = sT.depthTexture.magFilter = THREE.LinearFilter; sC.layers.set(3); s.uShadow.value = sT.depthTexture;
  const sv = V(0, 0), tmp = V(0, 0), fwd = V(0, 0), right = V(0, 0), up = V(0, 0), M = new THREE.Matrix4(); let mirror = null, W = 2, H = 2, scale = 1;
  function shadow(c, ext, jx, jy) { sv.copy(s.uSun.value); tmp.set(-sv.z, 0, sv.x).normalize(); sv.addScaledVector(tmp, jx * .012); sv.y += jy * .012; sC.left = sC.bottom = -ext; sC.right = sC.top = ext; sC.position.copy(c).addScaledVector(sv.normalize(), 4.5); sC.lookAt(c); sC.updateMatrixWorld(); sC.updateProjectionMatrix(); s.uSM.value.multiplyMatrices(sC.projectionMatrix, sC.matrixWorldInverse); s.uSB.value = ext * .0028 + .0002; scene.overrideMaterial = dOnly; r.setRenderTarget(sT); r.render(scene, sC); scene.overrideMaterial = null; }

  // view: { p, q, focus, half, ap }. plane: reflect in this height instead of looking straight
  function aim(v, asp, jx, jy, lx, ly, plane, w, h) { const f = plane !== null, k = f ? -1 : 1; M.makeRotationFromQuaternion(v.q); M.extractBasis(right, up, fwd); if (f) { right.y *= -1; fwd.y *= -1; up.set(-up.x, up.y, -up.z); } M.makeBasis(right, up, fwd); cam.quaternion.setFromRotationMatrix(M); cam.position.copy(v.p); if (f) cam.position.y = 2 * plane - v.p.y; fwd.negate();
    const F = Math.max(.03, v.focus); cam.fov = 2 * Math.atan(v.half) * 180 / Math.PI; cam.aspect = asp; cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements, dx = lx * v.ap, dy = ly * v.ap * k; cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld(); e[8] += -e[0] * dx / F + jx * 2 / w; e[9] += -e[5] * dy / F + jy * 2 / h * k; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); s.uFocus.value.set(e[5] * v.ap, 1 / F, 0); s.uFwd.value.copy(fwd); }
  function resize(w, h) { W = w; H = h; post.full(W, H); scale = Math.min(1, Math.sqrt((touch ? .8e6 : 1.25e6) / (W * H))); live(); mirror?.dispose(); const k = Math.min(.5, 720 / W); mirror = new THREE.WebGLRenderTarget(Math.round(W * k), Math.round(H * k), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); }
  const live = () => post.live(W * scale, H * scale);

  // ---- the clock
  const T = { odo: 0, x: 0, v: CRUISE, acc: 0, wheel: 0, crank: 1.2, a: 0, t: 0, from: null, time: 0, bx: 0, off: 0, push: 1 };
  function step(dt, p, calm, rover) {
    T.time += calm ? 0 : dt; const was = T.v, dr = (rover.vx || 0) * dt; if (p <= BEAT.stop) { if (T.from) { T.from = null; T.a = T.t = 0; T.v = 0; } T.v += ((calm ? 0 : CRUISE) - T.v) * (calm ? 1 : 1 - Math.exp(-dt / .7)); const d = T.v * dt + (calm ? 0 : dr); T.odo += T.v * dt; T.wheel -= d / R; T.crank -= d / R * GEAR; }
    else { if (!T.from) { const goal = LAP * Math.ceil((T.odo + 3.0) / LAP), D = goal - T.odo; T.from = { odo: T.odo, D, wheel: T.wheel, crank: T.crank, T: clamp(1.7 * D / Math.max(T.v, 1.5), 1.6, 3.8), v: T.v }; T.t = 0; }
      const f = T.from, a0 = T.a; if (!calm) T.t = Math.min(1, T.t + dt / f.T); T.a = Math.max(T.t, clamp((p - BEAT.stop) / (BEAT.parked - BEAT.stop))); const a = T.a, m = Math.min(3, f.v * f.T / f.D), h = m * (a * a * a - 2 * a * a + a) + 3 * a * a - 2 * a * a * a; const o = T.odo; T.odo = f.odo + f.D * h; T.v = a >= 1 ? 0 : dt > 0 ? Math.max(0, (T.odo - o) / dt) : T.v; if (a === a0 && a >= 1) T.v = 0;
      const w1 = f.wheel - f.D / R; T.wheel = f.wheel - f.D * h / R + wrap(api.phase - w1, TAU / 9) * ease(0, 1, a); let c1 = CRANK_AT_REST; while (c1 > f.crank - .9) c1 -= TAU; while (c1 < f.crank - .9 - TAU) c1 += TAU; T.crank = f.crank + (c1 - f.crank) * (1 - (1 - Math.min(a / .5, 1)) ** 2); if (a >= 1) { T.wheel = api.phase; T.crank = CRANK_AT_REST; } }
    const toward = (x, g, k) => calm || Math.abs(g - x) < dt * k ? g : x + Math.sign(g - x) * dt * k; T.off = Math.max(toward(T.off, ease(.42, 1, T.a), 1.3), clamp((p - .93) / (BEAT.parked - .93)) * (T.from ? 1 : 0)); T.push = toward(T.push, 1 - ease(0, .4, T.a), 1.6);
    T.acc = mix(T.acc, clamp((T.v - was) / Math.max(dt, .001), -4, 4), .2); T.x = wrap(T.odo, LAP); }
  function put(rover, look = 0) { const free = 1 - ease(0, .5, T.a), B = bike.root; T.bx = T.x + rover.x * free; B.position.set(T.bx, 0, rover.z * free); B.rotation.set(rover.lean * free, -Math.atan2(rover.vz * free, Math.max(T.v, 2)), 0, 'YXZ'); s.uBike.value = T.bx; bike.rear.rotation.z = T.wheel; bike.front.rotation.z = T.a >= 1 ? 0 : T.wheel; bike.crank.rotation.z = T.crank; for (const k of [1, -1]) bike.crank.userData[k].rotation.z = -T.crank; bike.stand.rotation.z = -1.45 * (1 - ease(.8, 1, T.off));
    rider.pose({ crank: T.crank, off: T.off, t: T.time, look, lean: rover.lean * free, effort: T.push, BB }); const spin = ease(1.0, 2.4, T.v); sheen.uniforms.k.value = spin; for (const o of veils) o.visible = spin > .01; for (const o of wires) o.visible = spin < .85; s.uTime.value = T.time; s.uOdo.value = T.odo - T.x; }

  // ---- pictures
  function shot(to, v, { p, mask = 0, jx = 0, jy = 0, lx = 0, ly = 0, sx = 0, sy = 0, tall = 0, w = to.width, h = to.height, still = false }) {
    const asp = w / h, land = ease(.885, .925, p); s.uFar.value = 1 - ease(.86, .925, p); s.uDry.value = 1 - land; town.place(T.x, T.odo, T.time, s.uFar.value); scene.updateMatrixWorld();
    tmp.copy(v.p).addScaledVector(fwd.set(0, 0, -1).applyQuaternion(v.q), v.focus); const need = v.focus * v.half * Math.max(1, asp) * 1.9, ext = clamp(need, .16, 1.32); if (need > 1.1 || v.ap > .01 || mask) tmp.set(T.bx + .5, .88, bike.root.position.z); shadow(tmp.clone(), need > 1.1 || mask ? 1.32 : ext, sx, sy); s.uSR.value = still ? .0012 : .0022;
    s.uMask.value = 0; const plane = land > 0 ? 0 : WATER; aim(v, asp, jx, jy, lx, ly, plane, w, h); s.uClip.value = 1; s.uClipY.value = plane; cam.layers.set(2); s.uMirror.value = null; r.setRenderTarget(mirror); r.render(scene, cam); s.uClip.value = 0;
    s.uMirror.value = mirror.texture; s.uRes.value.set(w, h); aim(v, asp, jx, jy, lx, ly, null, w, h); cam.layers.set(0); cam.layers.enable(1); s.uFocus.value.z = sx * .5 + .5; s.uMask.value = mask; outdoors.uCoc.value.copy(s.uFocus.value); r.setRenderTarget(to); r.render(scene, cam); s.uMirror.value = null; }
  const r2 = (n, k) => (n * [.7548776662, .5698402909, .8191725134, .6710436067, .5497004779, .4538][k] + .5) % 1, N = touch ? 72 : 144;
  function draw(v, { p, moving, pick = 0, tall = 0, dark = 0 }) { const k = ease(.90, BEAT.match, p), f = HERO_FLAG.wide.map((a, i) => mix(a, HERO_FLAG.tall[i], tall > .5 ? 1 : 0)); f[2] *= k;
    if (moving || pick > 0) { post.n = 0; shot(post.main, v, { p, mask: pick > 0 ? 1 : 0, tall }); post.lens(post.main); }
    else if (post.n < N) { if (!post.n) { shot(post.main, v, { p, tall }); post.lens(post.main); } /* the glow must belong to this frame, however we got here */ const n = post.n + 1, a = Math.sqrt(r2(n, 0)), t = TAU * r2(n, 1); shot(post.one, v, { p, tall, jx: r2(n, 4) - .5, jy: r2(n, 5) - .5, lx: a * Math.cos(t), ly: a * Math.sin(t), sx: r2(n, 2) * 2 - 1, sy: r2(n, 3) * 2 - 1, still: true }); post.add(); }
    post.print({ wS: moving || pick > 0 ? 0 : ease(4, 22, post.n), expo: EXPOSURE, flag: f, aspect: [W / H, 1], pick, dark, seed: 0 }); }
  // every program the ride draws with, before anything asks for one. The shadow pass sees no lamp, so it is compiled from its own camera
  async function warm() {
    const g = new THREE.PlaneGeometry(1, 1), flat = new THREE.Group(), glass = new THREE.Group(); flat.add(new THREE.Mesh(g, dOnly), new THREE.InstancedMesh(g, dOnly, 1));
    for (const m of [post.mHalf, post.mLens, post.mBlur, post.mAcc, post.mPrint]) glass.add(new THREE.Mesh(g, m));
    // three.js picks a program by the lamps in view at a material's first draw. The bike is first drawn in the mirror, whose layer has none
    const low = cam.clone(); low.layers.set(2);
    await compile(r, [town.root, cam, scene], [bike.root, low, scene],
      [veils[0], cam, scene], [flat, sC, scene], [glass, post.cam, post.scene]);
    g.dispose();
  }
  const api = { warm, scene, cam, post, bike, rider, town, T, shared: s, N, phase: WHEEL_AT_REST, exposure: EXPOSURE, step, put, shot, draw, resize, get scale() { return scale; }, quality(k) { scale = k; live(); }, get full() { return Math.min(1, Math.sqrt((touch ? .8e6 : 1.25e6) / (W * H))); },
    env() { const c = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true }), cc = new THREE.CubeCamera(.1, 90, c), pm = new THREE.PMREMGenerator(r); cc.position.set(2.9, 1.7, 1.9); bike.root.visible = false; town.water.visible = false; put({ x: 0, z: 0, vz: 0, lean: 0 }); town.place(0, 0, 0); s.uFwd.value.set(0, 0, -1); shadow(V(.5, .9), 1.3, 0, 0); cc.update(r, scene); scene.environment = pm.fromCubemap(c.texture).texture; scene.environmentIntensity = 1.6; c.dispose(); pm.dispose(); bike.root.visible = town.water.visible = true; } };
  return api;
}
