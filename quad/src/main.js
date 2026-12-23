import * as THREE from '../../vendor/three.module.min.js';
import { mats, patch, outdoors, SUN, SUNCOL } from './light.js';
import { quadSteps, EYE, EYE_TILT } from './quad.js';
import { buildScale, buildLaptop, buildRadio, buildBench, NEEDLE, PAN_Y, SIZE } from './objects.js';
import { viewFromBench, approach, weight, spinUp } from './bench.js';
import { Post, PICK } from './post.js';
import { Flight, FIELD, HEIGHT, CHEST } from './flight.js';
import { BEAT, WIDE, TALL, LIFT, LAPTOP, END_WIDE, END_TALL, SIDE_WIDE, SIDE_TALL, ss, mix } from './shots.js';
import { buildRide } from './ride/ride.js';
import { rest as breathe, spread, compile } from './spread.js';

const $ = q => document.querySelector(q), doc = document.documentElement; doc.classList.add('js');
const framed = window.parent !== window; const touch = matchMedia('(pointer: coarse)').matches, calmQ = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), V3 = THREE.Vector3, UP = new V3(0, 1, 0), FEED = 1.6, FEED_TAN = Math.tan(27 * Math.PI / 180);

let visible = true, started = false;
async function start() {
  if (!framed && scrollY > innerHeight * .1) doc.classList.add('late'); // the poster shows the opening, so only use it there
  const canvas = $('#view'), r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  addEventListener('pagehide', e => { if (!e.persisted) { visible = false; r.dispose(); r.forceContextLoss(); } });
  r.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); // reading the logs waits for every link
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
  await Promise.race([document.fonts.load('600 40px "Instrument Sans"', '0 250 g'), new Promise(f => setTimeout(f, 1500))]);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .02, 1500), M = mats();
  const quad = await spread(quadSteps(M));
  await breathe();
  const scale = buildScale(M, patch);
  await breathe();
  const radio = buildRadio(M), bench = buildBench(M);
  await breathe();
  const feed = new THREE.WebGLRenderTarget(touch ? 1024 : 1280, touch ? 640 : 800, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const screenMat = new THREE.ShaderMaterial({ uniforms: { feed: { value: feed.texture }, pick: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform sampler2D feed; ${PICK} void main(){ gl_FragColor=vec4(seen(feed,v,${FEED})*.92,1.); }` });
  const laptop = buildLaptop(M, screenMat); laptop.root.position.set(LAPTOP.x, 0, LAPTOP.z); laptop.root.rotation.y = LAPTOP.ry; radio.position.set(LAPTOP.x + .275, 0, LAPTOP.z - .03); radio.rotation.y = LAPTOP.ry; scale.root.position.y = .0155 * SIZE;
  const PANTOP = PAN_Y * .001 + .0155 * SIZE + .0012; scene.add(bench, scale.root, laptop.root, radio, quad.root);
  const sun = new THREE.DirectionalLight(new THREE.Color(...SUNCOL), 15); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1536 : 2048); scene.add(sun, sun.target);
  await breathe();
  const ride = await buildRide(r, touch);
  await ride.warm();
  ride.env();
  await breathe();
  scene.environment=ride.scene.environment;
  scene.environmentIntensity=1.15;
  const backdrop=viewFromBench(ride,scene);
  const tracking={p:new V3(),q:new THREE.Quaternion()};
  r.shadowMap.needsUpdate=true;
  r.setRenderTarget(feed);

  // the quad's prop discs test themselves against a depth picture at the bench; outdoors nothing is ever in front of them
  const clear = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); clear.needsUpdate = true;
  function outside(on) { if (outdoors.uOpen.value === +on) return; outdoors.uOpen.value = +on; (on ? ride.scene : scene).add(quad.root); for (const d of M.disc) { d.blendSrcAlpha = on ? THREE.ZeroFactor : null; d.blendDstAlpha = on ? THREE.OneFactor : null; } }

  const live = new Post(r), rest = new Post(r);
  { const g = new THREE.PlaneGeometry(1, 1), all = new THREE.Group(); for (const k in live.m) all.add(new THREE.Mesh(g, live.m[k])); await compile(r, [scene,cam], [quad.root,ride.cam,ride.scene], [all,live.cam,live.scene]); g.dispose(); }
  const SAMPLES = touch ? 40 : 72; let W = 0, H = 0, asp = 1, tall = 0, rtall = 0, q = 1, bw = 0, bh = 0;
  function resize(force) { const b = canvas.getBoundingClientRect(); if (!b.width || (!force && Math.abs(b.width - bw) < 1 && Math.abs(b.height - bh) < 1)) return; bw = b.width; bh = b.height; asp = bw / bh; tall = 1 - ss(.72, 1.25, asp); rtall = 1 - ss(.8, 1.15, asp); const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((touch ? 1.5e6 : 3.2e6) / (bw * bh * d * d))); W = Math.round(bw * d * k); H = Math.round(bh * d * k); r.setPixelRatio(1); r.setSize(W, H, false); rest.size(W, H, true); sizeLive(); ride.resize(W, H); wake(); }
  const sizeLive = () => { const k = Math.min(1, Math.sqrt((touch ? 9e5 : 1.8e6) / (W * H))) * q; live.size(Math.round(W * k), Math.round(H * k), false); };

  // ---- state
  let p = 0, want = 0, ext = null, last = 0, running = false, still = 0, time = 0, spin = 0, seen = 0, slow = 0, manual = false, falls = 0, good = 0; const off = { x: 0, z: 0 }, S = {}, drag = { on: false, x: 0, y: 0, key: new Set(), used: false };
  const fl = new Flight(); fl.settle(5); const calm = () => calmQ.matches, act = () => p > BEAT.hold0 && p < BEAT.hold1;
  const onRide = () => (p >= BEAT.eye1 && p < BEAT.cut) || p >= BEAT.in1; // otherwise we are at the bench
  const read = () => { const m = doc.scrollHeight - innerHeight; want = ext !== null ? ext : m > 0 ? clamp(scrollY / m) : 0; wake(); };
  const wake = () => { still = 0; if (started && visible && !running && !manual) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  function advance(dt) {
    const was = p; p = calm() ? want : want + (p - want) * Math.exp(-dt / .07); if (Math.abs(p - want) < 2e-4) p = want; const moved = Math.abs(p - was); time += dt;
    if (!act()) { drag.key.clear(); if (drag.on) drag.on = false; } if (!drag.on && (moved > 0 || !act())) { const f = Math.exp(-moved * 14 - (act() ? 0 : dt * 3)); off.x *= f; off.z *= f; if (p < BEAT.cut) drag.used = false; }
    if (drag.key.size) { const s = 1.3 * dt; off.x += (drag.key.has('ArrowRight') - drag.key.has('ArrowLeft')) * s; off.z += (drag.key.has('ArrowDown') - drag.key.has('ArrowUp')) * s; }
    off.x = clamp(off.x, FIELD.x0, FIELD.x1); off.z = clamp(off.z, FIELD.z0, FIELD.z1); fl.goal.x = off.x; fl.goal.z = off.z;
    const rides = p > BEAT.up0, held = drag.on || drag.key.size > 0, n = Math.max(1, Math.ceil(dt * 60)), T = ride.T;
    if (rides || T.from) for (let i = 0; i < n; i++) { ride.step(dt / n, p, calm(), fl.rover); fl.step(dt / n, T.v || (calm() ? 4.1 : 0), T.acc); }
    const th = spinUp(p), om = Math.sqrt(th); if (!calm()) spin = (spin + om * om * 160 * dt + (th > 0 ? 1.2 * dt : 0)) % (Math.PI * 200); S.w = (calm() ? (th > 0 ? 3 : 0) : om * 4.2)*ss(0,.015,p);
    const drift = Math.hypot(fl.goal.x - fl.rover.x, fl.goal.z - fl.rover.z) > .01 || Math.abs(fl.seen.u) > .02, parked = T.a >= 1 && T.off >= 1; // the only things at rest are the opening and the end
    const moving = moved > 0 || p !== want || held || (calm() ? rides && p < BEAT.hold1 && drift : th > 0 && !(parked && p >= BEAT.parked)); still = moving ? 0 : still + 1;
  }
  const pitchAxis = new V3(1,0,0), L = new V3(), eyeP = new V3(), eyeQ = new THREE.Quaternion(), camQ = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), tmp = new V3(), t2 = new V3(), m4 = new THREE.Matrix4(), scrP = new V3(), scrQ = new THREE.Quaternion(); let focus = 1, ap = .004, half = .2;
  const view = { p: new V3(), q: new THREE.Quaternion(), focus: 3, half: .3, ap: .01 }, eyeView = { p: eyeP, q: eyeQ, focus: 3.4, half: FEED_TAN, ap: 0 };
  // the quad on the ride, and what its camera sees
  function fly(out) { const f = fl.quad, T = ride.T, hum = calm() ? 0 : 1, away = ss(.872, .915, p); ride.put(fl.rover, out * .16 * ss(.80, .83, p) * (1 - ss(.85, .87, p))); quad.root.position.set(T.x + f.x + away * 3.2, HEIGHT + Math.sin(time * 1.9) * .010 * hum + Math.sin(time * 3.1 + 1) * .004 * hum + away * away * 3.6, f.z + away * 3.0); E.set(f.pitch + hum * .007 * Math.sin(time * 2.3), f.yaw, f.roll + hum * .007 * Math.sin(time * 1.7 + 2)); quad.root.quaternion.setFromEuler(E); quad.root.updateMatrixWorld(true); eye(); eyeView.focus = Math.max(.6, eyeP.distanceTo(tmp.set(T.bx + .45, CHEST, fl.rover.z))); }
  function eye() { eyeP.copy(EYE); quad.root.localToWorld(eyeP); E.set(EYE_TILT, 0, 0); eyeQ.setFromEuler(E).premultiply(quad.root.quaternion); }
  function poseRide() {
    outside(true); quad.spin(spin*ss(0,.01,p), S.w); const e = p < BEAT.cut ? 0 : ss(BEAT.in1 + .008, BEAT.out, p); fly(e); S.pick = p < BEAT.cut ? ss(BEAT.pick0, BEAT.pick1, p) : 1 - ss(BEAT.in1, BEAT.in1 + .022, p);
    const feedTan = asp > FEED ? FEED_TAN * FEED / asp : FEED_TAN; quad.root.visible = e > .0 && p < .93;
    if (e <= 0) { view.p.copy(eyeP); view.q.copy(eyeQ); view.half = feedTan; view.focus = eyeView.focus; view.ap = 0; S.eye = 1; return; } S.eye = 0;
    const A = SIDE_WIDE(p), B = SIDE_TALL(p), K = A.map((v, i) => mix(v, B[i], rtall)), x = ride.T.x; view.p.set(K[0] + x, K[1], K[2]); L.set(K[3] + x, K[4], K[5]); view.q.setFromRotationMatrix(m4.lookAt(view.p, L, UP)); view.half = K[9] * (rtall < .5 ? Math.max(1, 1.5 / asp) : 1); view.ap = K[10]; L.set(K[6] + x, K[7], K[8]);
    if (e < 1) { // up out of the lens, back over the battery, then out across the water
      const a = tmp.set(0, .30, .10).applyQuaternion(quad.root.quaternion).add(eyeP), b = t2.set(.25, 1.25, 1.7).applyQuaternion(quad.root.quaternion).add(eyeP), u = 1 - e, c0 = u * u * u, c1 = 3 * u * u * e, c2 = 3 * u * e * e, c3 = e * e * e; view.p.multiplyScalar(c3).addScaledVector(eyeP, c0).addScaledVector(a, c1).addScaledVector(b, c2);
      const near = camQ.copy(eyeQ), look = tmp.set(ride.T.x + mix(.6, K[3], e), mix(1.02, K[4], e), 0); m4.lookAt(view.p, look, UP); view.q.setFromRotationMatrix(m4); view.q.copy(near.slerp(view.q, ss(0, .45, e))); view.half = mix(feedTan, view.half, ss(.05, 1, e)); view.ap *= ss(.1, .9, e) * .9 + .1; L.set(ride.T.bx + .45, CHEST, 0); }
    view.focus = tmp.copy(L).sub(view.p).dot(t2.set(0, 0, -1).applyQuaternion(view.q));
  }
  function poseBench() {
    const T = spinUp(p), l = LIFT(p), hum = calm() ? 0 : 1, bob = hum * ss(BEAT.off, .3, p), panUp = (1-weight(p)) * .0022, after = p >= BEAT.cut; S.pick = after ? 1 : 0; S.after = after; S.eye = 0;
    if (p > BEAT.up0) { outside(true); quad.root.visible = false; fly(0); } outside(false); // the picture it is sending, before we borrow it for this scene
    if (!after) { const buzz = hum * ss(0, .12, T) * (1 - ss(BEAT.off, BEAT.off + .02, p)) * .00012, by = Math.sin(time * 1.9) * .006 * bob + Math.sin(time * 3.1 + 1) * .003 * bob; if (p>BEAT.up0) { tracking.p.copy(eyeP); tracking.q.copy(eyeQ); }
      quad.root.position.set(l[0] + Math.sin(time * 1.3) * .004 * bob, PANTOP + l[1] + panUp + approach(p) + by + buzz * Math.sin(time * 173), l[2]); E.set(l[4] + bob * .012 * Math.sin(time * 2.3), l[3], l[5] + bob * .012 * Math.sin(time * 1.7 + 2)); quad.root.quaternion.setFromEuler(E); quad.root.updateMatrixWorld(true); eye(); }
    quad.spin(spin*ss(0,.01,p), S.w); scale.pan.position.y = 6 - 2.2 * weight(p); scale.needle.rotation.z = mix(NEEDLE.zero, NEEDLE.loaded, weight(p)) + hum * .004 * Math.sin(time * 61) * ss(0, .2, T) * ss(1, .8, T);
    if (!after) { const A = WIDE(p), B = TALL(p), K = A.map((v, i) => mix(v, B[i], tall)), feedTan = asp > FEED ? FEED_TAN * FEED / asp : FEED_TAN; const height=approach(p)+.0022*(1-ss(0,.1,p)); cam.position.set(K[0], K[1]+height, K[2]); L.set(K[3], K[4]+height, K[5]); if(p<.089){
        const up=1.12*(1-ss(0,.089,p));
        for(const v of [cam.position,L])v.sub(quad.root.position).applyAxisAngle(pitchAxis,up).add(quad.root.position);
      }
      half = K[6]; focus = K[7]; ap = K[8]; const e = ss(BEAT.eye0, BEAT.eye1 - .006, p); m4.lookAt(cam.position, L, UP); camQ.setFromRotationMatrix(m4);
      if (e > 0) { const c = tmp.set(0, .115, .06).applyQuaternion(quad.root.quaternion).add(quad.root.position), u = 1 - e; cam.position.multiplyScalar(u * u).addScaledVector(c, 2 * u * e).addScaledVector(eyeP, e * e); camQ.slerp(eyeQ, ss(.25, 1, e)); half = mix(half, feedTan, e); focus = mix(focus, 2.6, e * e); ap *= 1 - e; } cam.quaternion.copy(camQ); quad.root.visible = e < .927; }
    else { quad.root.visible = false; const e = ss(BEAT.cut, BEAT.back, p) * (1 - ss(BEAT.in0, BEAT.in1, p)), X = END_WIDE, Y = END_TALL, z = (i, a) => mix(X[a][i], Y[a][i], tall); laptop.screen.getWorldPosition(scrP); laptop.screen.getWorldQuaternion(scrQ); const dist = .40, cover = asp > FEED ? laptop.size[0] / asp : laptop.size[1], h0 = cover / 2 / dist * .985;
      const p0 = tmp.set(0, 0, 1).applyQuaternion(scrQ).multiplyScalar(dist).add(scrP); L.set(z(0, 'l'), z(1, 'l'), z(2, 'l')); cam.position.set(z(0, 'p'), z(1, 'p'), z(2, 'p')); m4.lookAt(cam.position, L, UP); camQ.setFromRotationMatrix(m4); cam.position.lerp(p0, 1 - e); cam.quaternion.copy(scrQ).slerp(camQ, ss(0, .9, e)); half = mix(h0, mix(X.h, Y.h, tall), e); focus = mix(dist, mix(X.f, Y.f, tall), e); ap = mix(.0005, mix(X.a, Y.a, tall), e); }
    screenMat.uniforms.pick.value = S.pick; laptop.root.visible = radio.visible = p > .28;
    cam.fov = Math.atan(half) * 360 / Math.PI; cam.aspect = asp; cam.near = p > .33 && p < .5 ? .008 : .03; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const F = new V3(), R = new V3(), U = new V3();
  function lens(jx, jy, lx, ly, w, h) { const e = cam.projectionMatrix.elements; cam.matrixWorld.extractBasis(R, U, F); cam.position.addScaledVector(R, lx * ap).addScaledVector(U, ly * ap); cam.updateMatrixWorld(); e[8] += -e[0] * lx * ap / focus + jx * 2 / w; e[9] += -e[5] * ly * ap / focus + jy * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
  const bright = new V3();
  function shadow(j = 0, k = 0) { const wide = p > .275, c = wide ? tmp.set(-.7, -.35, -2.2) : tmp.set(-.02, .06+approach(p), -.02), x = wide ? 3.3 : .36; bright.copy(SUN); bright.x += j * .016; bright.y += k * .016; bright.normalize(); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(bright, 9); sun.target.updateMatrixWorld(); const s = sun.shadow.camera; if (s.right !== x) { s.left = s.bottom = -x; s.right = s.top = x; s.near = .5; s.far = 18; s.updateProjectionMatrix(); sun.shadow.normalBias = x * .0011; sun.shadow.bias = -.00006 - x * .00006; sun.shadow.radius = wide ? 1.5 : 2; } r.shadowMap.needsUpdate = true; }
  const r2 = (n, k) => (n * [.7548776662, .569840291, .8191725134, .6710436067, .5497004779, .4538][k] + .5) % 1;
  function draw() { seen++; const calmly = still > 2; S.ride = onRide(); if (S.ride) drawRide(calmly); else drawBench(calmly); words(); handle(); }
  function drawRide(calmly) {
    scene.background = null; // The live ride is about to reuse the backdrop texture.
    rest.n = 0; poseRide(); M.veil.depth.value = clear; M.veil.pinv.value.copy(cam.projectionMatrixInverse); M.veil.res.value.set(1, 1); r.shadowMap.needsUpdate = false;
    const dark = Math.max(p < BEAT.cut ? .55 : 0, tall > .5 ? .85 * ss(.775, .795, p) * ss(.88, .865, p) : .30 * ss(.775, .795, p) * ss(.88, .865, p)); ride.draw(view, { p, moving: !calmly, pick: S.pick, tall: rtall, dark });
  }
  function drawBench(calmly) {
    ride.post.n = 0; if (!(calmly && rest.n > 0)) { poseBench(); if (S.after) { ride.shot(feed, eyeView, { p, mask: 1 }); } backdrop(cam,p,tracking,fl.rover); shadow(); }
    const dust = 0, fov = () => new V3(cam.projectionMatrix.elements[5] * ap, 1 / focus, 0);
    if (calmly) { for (let i = 0; i < (touch ? 1 : 2) && rest.n < SAMPLES; i++) { const n = rest.n + 1; poseBench(); const rad = Math.sqrt(r2(n, 0)), th = 6.28318 * r2(n, 1); shadow(r2(n, 2) * 2 - 1, r2(n, 3) * 2 - 1); lens(r2(n, 4) - .5, r2(n, 5) - .5, rad * Math.cos(th), rad * Math.sin(th), W, H); r.setRenderTarget(rest.main); r.render(scene, cam); rest.light(cam, fov(), n % 61, dust); rest.add(); } if (rest.n === SAMPLES || rest.n % 12 === 0) live.glow(rest.acc[0]); }
    else { rest.n = 0; r.setRenderTarget(live.main); r.render(scene, cam); live.light(cam, fov(), 0, dust); live.lens(); }
    const veil = S.w > .1 && quad.root.visible; if (veil) { const src = calmly ? rest : live; M.veil.depth.value = src.main.depthTexture; M.veil.res.value.set(live.w, live.h); M.veil.pinv.value.copy(cam.projectionMatrixInverse); cam.layers.set(1); r.setRenderTarget(live.veil); r.setClearColor(0, 0); r.clear(); const backdropTexture = scene.background; scene.background = null; r.render(scene, cam); scene.background = backdropTexture; cam.layers.set(0); }
    const o = Math.max(ss(.115, .06, p) * ss(.02,.06,p) * (1 - tall), tall > .5 ? 0 : ss(.61, .64, p) * .8); live.pass('PRINT', { veil: live.veil.texture, hasVeil: veil ? 1 : 0, sharp: live.lit.texture, soft: live.half[1].texture, acc: rest.acc[0].texture, bloom: live.b[1].texture, feed: feed.texture, res: new THREE.Vector2(W, H), H: live.h / 2, wAcc: calmly ? ss(3, 18, rest.n) : 0, seed: calm() || calmly ? 1 : seen % 97, expo: 1.0, eye: S.eye, small: tall, shade: .55 * Math.max(ss(.15, .19, p) * ss(.32, .29, p) * .6, tall > .5 ? ss(.42, .44, p) : 0), feedAsp: FEED, flag: new THREE.Vector4(.45 * o, 0, tall > .5 ? .62 : .5, tall > .5 ? .92 : .1), pick: S.pick }, null);
  }
  // ---- words and the one you can move
  const lines = [...document.querySelectorAll('.line')].map(e => ({ e, a: +e.dataset.in, b: +e.dataset.out, hint: e.classList.contains('hint') })), knob = $('#rider');
  const show = (e, o) => { o = Math.round(o * 100) / 100; if (e._o === o) return; e._o = o; e.style.opacity = o; e.style.visibility = o > .01 ? 'visible' : 'hidden'; };
  function words() { for (const l of lines) show(l.e, ss(l.a, l.a + .02, p) * (1 - ss(l.b - .02, l.b, p))); }
  let kx = 0, ky = 0, metre = 100;
  function handle() { const on = act(); if (knob._on !== on) { knob._on = on; knob.style.visibility = on ? 'visible' : 'hidden'; knob.tabIndex = on ? 0 : -1; if (!on && document.activeElement === knob) knob.blur(); } if (!on) return; const c = ride.cam; tmp.set(ride.T.bx + .45, .92, fl.rover.z); const d = -tmp.clone().applyMatrix4(c.matrixWorldInverse).z; tmp.project(c); kx = (tmp.x * .5 + .5) * bw; ky = (.5 - tmp.y * .5) * bh; metre = bh / 2 / view.half / d; const w = Math.max(76, metre * 1.35), h = Math.max(96, metre * 1.75); knob.style.width = w + 'px'; knob.style.height = h + 'px'; knob.style.transform = `translate(${kx - w / 2}px,${ky - h / 2}px)`; }
  knob.addEventListener('pointerdown', e => { if (e.button) return; drag.on = drag.used = true; drag.x = off.x - e.clientX / metre; drag.y = off.z - e.clientY / metre * 1.5; knob.setPointerCapture(e.pointerId); wake(); });
  knob.addEventListener('pointermove', e => { if (!drag.on) return; off.x = clamp(e.clientX / metre + drag.x, FIELD.x0, FIELD.x1); off.z = clamp(e.clientY / metre * 1.5 + drag.y, FIELD.z0, FIELD.z1); wake(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) knob.addEventListener(t, () => { drag.on = false; });
  knob.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { e.preventDefault(); drag.used = true; drag.key.add(e.key); wake(); } }); knob.addEventListener('keyup', e => drag.key.delete(e.key)); knob.addEventListener('blur', () => drag.key.clear());
  // ---- loop
  let rq = 1, rslow = 0, rn = 0; // the ride keeps its own idea of what this machine can do
  function pace(raw) { if (raw >= 200 || still > 0 || seen < 40) return;
    if (S.ride) { rslow = mix(rslow || raw, raw, .06); if (++rn % 40 === 0 && rslow > 22 && rq > .5) { rq = Math.max(.5, rq * .85); rslow = 0; ride.quality(ride.full * rq); } return; }
    slow = mix(slow || raw, raw, .05); if (seen % 50 === 0) { if (slow > 23 && q > .5) { q = Math.max(.5, q * .85); slow = 0; falls++; good = 0; sizeLive(); } else if (slow < 18 && q < 1 && falls < 6 && ++good > 3) { q = Math.min(1, q / .85); good = 0; slow = 0; sizeLive(); } } }
  // The tracking mask uses a single pass. It never accumulates lens samples.
  const finished = () => still > 2 && (S.ride ? (S.pick > 0 || ride.post.n >= ride.N) : rest.n >= SAMPLES);
  function frame(now) { if (manual || !visible || document.hidden) { running = false; return; } const raw = now - last; last = now; advance(clamp(raw / 1000, .001, .05)); draw(); pace(raw); if (document.hidden || finished()) running = false; else requestAnimationFrame(frame); }
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { resize(); read(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); }); calmQ.addEventListener('change', wake);
  addEventListener('message', ({origin, source, data}) => {
    if (!framed || source !== parent || origin !== location.origin) return;
    if (data?.type === 'portfolio:visibility') {
      const next = data.visible !== false;
      if (next === visible) return;
      visible = next;
      if (visible) { last = performance.now(); wake(); }
    } else if (data?.type === 'portfolio:progress' && Number.isFinite(data.progress)) {
      if (ext === null) doc.classList.add('framed');
      if (ext === clamp(data.progress)) return;
      ext = clamp(data.progress);
      read();
    }
  });
  canvas.addEventListener('webglcontextlost', () => { doc.classList.add('still'); doc.classList.remove('js'); });
  await breathe();
  resize(true); read(); p = want;
  { const keep = p; for (const x of [.40, .62, .75, .97]) { await breathe(); p = x; S.w = 1; still = 0; draw(); } S.w = 0; p = keep; } // compile everything now, not mid-scroll
  started = true; p = want; advance(.016); draw(); doc.classList.add('ready'); wake();
  window.quad = { scaleModel:scale, quadModel:quad, get p() { return p; }, get n() { return S.ride ? ride.post.n : rest.n; }, get slow() { return S.ride ? rslow : slow; }, get q() { return S.ride ? rq : q; }, get SAMPLES() { return S.ride ? ride.N : SAMPLES; }, get held() { return finished(); }, fl, cam, S, info: r.info, scene, M, sun, drag, off, ride, view, BEAT, knobAt: () => [kx, ky],
    hold(v = true) { manual = v; if (!v) wake(); }, to(v, sec = 0) { ext = v; want = v; p = v; still = 0; for (let i = 0; i < Math.max(1, sec * 60); i++) advance(1 / 60); draw(); }, tick(dt) { advance(dt); draw(); }, release() { ext = null; read(); } };
}
start().catch(e => { console.error(e); doc.classList.remove('js'); doc.classList.add('still'); });
