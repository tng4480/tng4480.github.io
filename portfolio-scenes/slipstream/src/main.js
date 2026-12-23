import * as THREE from 'three';
import { createWorld, breathe } from './world.js';
import { createAircraft, SPAN } from './aircraft.js';
import { createWingman } from './wingman.js';
import { createFlight } from './flight.js';
import { createPost } from './post.js';
import { SHOTS } from './shots.js';

const Qy = new URLSearchParams(location.search), canvas = document.querySelector('canvas'), doc = document.documentElement;
const coarse = matchMedia('(pointer: coarse)').matches, small = coarse && Math.min(screen.width, screen.height) < 820, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const fail = e => { console.error(e); doc.classList.add('still'); };
const S = window.slipstream = {};
const lines = [...document.querySelectorAll('section')].map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, o: -1 }));
function type(p) { for (const l of lines) { const o = Math.round(smooth(l.a, l.a + .035, p) * (1 - smooth(l.b - .035, l.b, p)) * 200) / 200; if (o === l.o) continue; l.o = o; l.el.style.opacity = o; l.el.style.visibility = o > .01 ? 'visible' : 'hidden'; } }
async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.debug.checkShaderErrors = Qy.has('debug'); addEventListener('pagehide', e => { if (!e.persisted) renderer.forceContextLoss(); }); // give the memory back as soon as the page is gone
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .02, 400), far = new THREE.PerspectiveCamera(30, 1, 2, 5000), world = await createWorld(renderer, small); await breathe(); const plane = createAircraft(small); await breathe(); const post = createPost(renderer, small);
  const holder = new THREE.Group(); holder.add(plane.root); scene.add(holder); scene.environment = world.environment(); await breathe(); scene.environmentIntensity = 1;
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .82, .60), 5.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -.00025; sun.shadow.normalBias = .0012; sun.shadow.radius = 2.2; scene.add(sun, sun.target);

  // The key light on the airframe stands a little higher and further round than the sun over the town, and leans a little with the bank, so that the wing still catches it
  const KEY = new THREE.Vector3().setFromSphericalCoords(1, 45 * Math.PI / 180, Math.PI + 66 * Math.PI / 180), key = new THREE.Vector3(), wing = createWingman(), PACE = .34, home = { x: 34, q: 388 };

  // ---- size and quality: resolution bends before frame rate does
  let q = 1, W = 0, H = 0, W0 = 0, H0 = 0, R0 = 0; const maxPx = small ? 1.7e6 : 3.0e6;
  const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return; let r = Math.min(devicePixelRatio, 2); r = Math.min(r, Math.sqrt(maxPx / (W * H))) * q; if (Qy.has('dpr')) r = +Qy.get('dpr'); if (W === W0 && H === H0 && r === R0) return; W0 = W; H0 = H; R0 = r; renderer.setDrawingBufferSize(W, H, r); /* one allocation, not three */ const v = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(v.x, v.y); };
  new ResizeObserver(resize).observe(canvas); resize();

  // ---- the visitor's hand
  const hand = { x: 0, y: 0, on: 0, last: -99, id: null, x0: 0, y0: 0 }; let clock = 0;
  const touchLike = e => e.pointerType !== 'mouse';
  addEventListener('pointermove', e => { if (touchLike(e)) { if (e.pointerId === hand.id) { hand.x = clamp((e.clientX - hand.x0) / (W * .32), -1, 1); hand.last = clock; } return; } const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; hand.x = clamp(Math.sign(x) * Math.max(0, Math.abs(x) - .06) * 1.25, -1, 1); hand.y = clamp(y, -1, 1); hand.last = clock; }, { passive: true });
  addEventListener('pointerdown', e => { if (touchLike(e) && !e.target.closest('a')) { hand.id = e.pointerId; hand.x0 = e.clientX; hand.x = hand.y = 0; } }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (touchLike(e)) { hand.id = null; hand.x = 0; } });
  doc.addEventListener('pointerleave', () => { hand.x = hand.y = 0; }); addEventListener('blur', () => { hand.x = hand.y = 0; });
  addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { hand.x = k; hand.last = clock; hand.key = true; } }); addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { hand.x = 0; hand.key = false; } });

  // ---- flight and camera
  const s0 = +(Qy.get('s') || SHOTS.start), flight = createFlight(s0), first = { ...flight };
  let p = null, time = 0, yawLag = flight.psi, rollLag = flight.bank, fixed = null, acc = 0; const K = {}, e = new THREE.Euler(0, 0, 0, 'YXZ'), qBody = new THREE.Quaternion(), qCam = new THREE.Quaternion(), off = new THREE.Vector3(), tgt = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  let external = null, seen = true; // seen: false while the parent page has us fully covered or out of view
  if (parent !== window) addEventListener('message', ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent) return;
    if (data?.type === 'portfolio:visibility') { seen = data.visible !== false; return; }
    if (data?.type !== 'portfolio:progress' || !Number.isFinite(data.progress)) return;
    doc.classList.add('embedded');
    external = clamp(data.progress);
    if (external > .02 && !doc.classList.contains("past-opening")) doc.classList.add("past-opening");
  });
  const target = () => fixed ?? external ?? clamp(scrollY / Math.max(1, doc.scrollHeight - innerHeight));
  function advance(dt) {
    const want = target(); p = p === null ? want : want + (p - want) * Math.exp(-dt * 7); if (Math.abs(p - want) < 1e-5) p = want; // takes the notches out of a mouse wheel, nothing more
    SHOTS.sample(p, W / H, K); if (S.over) Object.assign(K, S.over); clock += dt; time += dt;
    const idle = hand.key || hand.id !== null ? 1 : 1 - smooth(4, 7, clock - hand.last), step = 1 / 120; acc = Math.min(acc + dt, .1);
    while (acc >= step) { flight.step(step * (calm ? .45 : 1), hand.x * idle, -hand.y * idle * .8, K.auth, K.busy, calm); acc -= step; }
    const a = 1 - Math.exp(-dt * 2.6); yawLag += (flight.psi - yawLag) * a; rollLag += (flight.bank - rollLag) * (1 - Math.exp(-dt * 4.5));
  }
  function draw(dt) {
    e.set(flight.pitch, -flight.psi, -flight.bank); qBody.setFromEuler(e); holder.quaternion.copy(qBody);
    const bob = calm ? 0 : Math.sin(time * .9) * .25 + Math.sin(time * .53 + 1) * .3; holder.position.set(0, 0, 0); const alt = K.alt + bob - hand.y * 0;
    plane.pose(flight.ail, flight.elev, dt, time);
    // the rig: yaw follows late, roll follows only as much as the shot asks for
    e.set(flight.pitch * K.att, -(yawLag * K.follow * (1 - K.att) + flight.psi * K.att), -flight.bank * K.att); qCam.setFromEuler(e);
    tgt.set(K.tx, K.ty, K.tz).applyQuaternion(qBody); const c = Math.cos(K.el), d = Math.exp(K.ld); off.set(Math.sin(K.az) * c, Math.sin(K.el), Math.cos(K.az) * c).multiplyScalar(d).applyQuaternion(qCam);
    if (!calm) { off.x += d * .006 * Math.sin(time * .7); off.y += d * .005 * Math.sin(time * .83 + 2); }
    camera.position.copy(tgt).add(off);
    M.lookAt(camera.position, tgt, new THREE.Vector3(0, 1, 0).applyQuaternion(qCam)); camera.quaternion.setFromRotationMatrix(M); camera.rotateZ(K.roll - rollLag * K.lean * (1 - K.att));
    holder.position.y = alt; camera.position.y += alt; tgt.y += alt; camera.position.y = Math.max(camera.position.y, 3);
    camera.fov = K.fov; camera.aspect = W / H; camera.near = Math.max(.01, d * .04); camera.updateProjectionMatrix(); camera.projectionMatrix.elements[8] = -K.sx; camera.projectionMatrix.elements[9] = -K.sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
    // a second aircraft climbs through, and the camera goes with it
    const w = S.over ? null : wing.pose(p, W / H, -yawLag * K.follow, time, calm), eye = w ? w.eye : 0;
    if (w && !wing.root.parent) scene.add(wing.root); wing.root.visible = !!w;
    if (w) wing.take(camera, alt, eye);
    // key light, tightened around whatever the camera is close to
    key.copy(KEY).applyAxisAngle(off.set(Math.sin(flight.psi), 0, -Math.cos(flight.psi)), flight.bank * .5); if (eye) key.lerp(wing.sun, smooth(.15, .85, eye)).normalize();
    const near = w ? THREE.MathUtils.lerp(clamp(d * 1.7, .5, SPAN * .56), .2, smooth(.55, .9, eye)) : clamp(d * 1.7, .5, SPAN * .56), ctr = eye > .55 ? wing.root.position : near < SPAN * .5 ? tgt : holder.position; sun.target.position.copy(ctr); sun.position.copy(ctr).addScaledVector(key, 3); const sc = sun.shadow.camera; if (Math.abs(sc.right - near) > .002) { sc.left = sc.bottom = -near; sc.right = sc.top = near; sc.near = .5; sc.far = 6; sc.updateProjectionMatrix(); } const own = eye > .55; sun.shadow.normalBias = near * (own ? .0022 : .001); sun.shadow.bias = own ? -.00008 : -.0002 - near * .0013; // the folded skin is one sheet: too tight a bias and it shades itself
    wing.light(sun, scene, eye, K.reg);
    far.position.copy(camera.position); far.quaternion.copy(camera.quaternion); far.fov = camera.fov; far.aspect = camera.aspect; far.updateProjectionMatrix(); far.projectionMatrix.elements[8] = camera.projectionMatrix.elements[8]; far.projectionMatrix.elements[9] = camera.projectionMatrix.elements[9]; far.projectionMatrixInverse.copy(far.projectionMatrix).invert(); far.updateMatrixWorld();
    world.update(far, home.x + (flight.x - first.x) * PACE, home.q + (flight.q - first.q) * PACE, time);
    post.uniforms.expo.value = K.expo; post.uniforms.dim.value.set(K.dim, W / H < 1 ? 1 : 0); post.uniforms.blur.value = Math.max(K.blur, w ? w.blur : 0); post.uniforms.warm.value = smooth(.6, 1, eye); type(p);
    renderer.setRenderTarget(post.main); renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.clear(); renderer.shadowMap.autoUpdate = false; renderer.render(world.scene, far); renderer.clearDepth(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); post.render(time);
  }
  // ---- loop
  let prev = 0, slow = 0, n = 0, sum = 0; const stats = { ms: 0 };
  const tick = now => { requestAnimationFrame(tick); if (document.hidden) { prev = 0; return; } const raw = prev ? now - prev : 16; prev = now; const dt = Math.min(raw / 1000, .05); advance(dt);
    if (!seen) { plane.pose(flight.ail, flight.elev, dt, time); type(p); n = sum = slow = 0; return; } // time and flight go on, only the picture nobody sees is skipped
    draw(dt);
    if (raw < 200) { sum += raw; if (++n === 45) { stats.ms = sum / n; stats.q = q; if (stats.ms > 21 && q > .5) { if (++slow > 1) { q = Math.max(.5, q * .85); slow = 0; resize(); } } else slow = 0; n = sum = 0; } } };
  if (coarse) for (const el of document.querySelectorAll('[data-touch]')) el.textContent = el.dataset.touch;
  await Promise.all([renderer.compileAsync(world.scene, far), renderer.compileAsync(scene, camera), renderer.compileAsync(post.warm, camera)]); // in parallel, off this thread
  Object.assign(S, { world, wing, step: advance, reset(s = s0) { Object.assign(flight, createFlight(s), { step: first.step }); time = clock = 0; yawLag = flight.psi; rollLag = flight.bank; }, main: post.main, flight, stats, camera, renderer, plane, hand, K, frame(dt, at) { if (at !== undefined) fixed = at; advance(dt); draw(dt); }, jump(at) { fixed = at; p = at; } });
  advance(1 / 60); draw(1 / 60); doc.classList.add('ready'); if (!Qy.has('manual')) { requestAnimationFrame(tick);
    // build and compile the second aircraft while nothing much is happening, long before it is needed
    setTimeout(async () => { if (S.over) return; await wing.prepare(); if (S.over || wing.root.parent) return; scene.add(wing.root); wing.root.visible = true; renderer.compileAsync(scene, camera).catch(() => {}); wing.root.visible = false; }, 900); }
}
start().catch(fail);
