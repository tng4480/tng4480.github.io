import * as THREE from 'three';
import { createWorld, breathe, SUN } from './world.js';
import { createAircraft } from './aircraft.js';
import { createFlight, SLOW, FAST } from './flight.js';
import { createPost } from './post.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createHum } from './hum.js';

const Qy = new URLSearchParams(location.search), canvas = document.querySelector('canvas'), doc = document.documentElement, { min, max, abs, sin, cos, exp, PI, sqrt } = Math;
const coarse = matchMedia('(pointer: coarse)').matches, small = Qy.has('small') || coarse && min(screen.width, screen.height) < 820, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => a - 2 * PI * Math.round(a / (2 * PI));
const say = type => { if (parent !== window) parent.postMessage({ type }, '*'); }, leave = () => { say('flight:exit'); dispatchEvent(new Event('flight:leaving')); };
for (const b of document.querySelectorAll('[data-exit]')) b.addEventListener('click', leave); addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); leave(); } });
const S = window.flight = {};

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); renderer.debug.checkShaderErrors = Qy.has('debug'); renderer.info.autoReset = false;
  let gone = false; addEventListener('pagehide', e => { if (!e.persisted) { gone = true; renderer.forceContextLoss(); } }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!gone) doc.classList.add('failed'); gone = true; });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const bar = p => doc.style.setProperty('--built', p), world = await createWorld(renderer, small, bar); await breathe(); const plane = createAircraft(small); await breathe(); const post = createPost(renderer, small);
  const scene = new THREE.Scene(), holder = new THREE.Group(); holder.add(plane.root); scene.add(holder); scene.environment = world.environment(); await breathe();
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .82, .60), 5.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.normalBias = .001; sun.shadow.bias = -.0013; sun.shadow.radius = 2.2; { const c = sun.shadow.camera; c.left = c.bottom = -.95; c.right = c.top = .95; c.near = .5; c.far = 6; } scene.add(sun, sun.target);
  const key = SUN.clone(); key.y += .42; key.normalize(); sun.position.copy(key).multiplyScalar(3);
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 60), far = new THREE.PerspectiveCamera(60, 1, 1.2, 14000), f = createFlight(world), input = createInput(canvas, coarse), hud = createHud(world.D.head, input, coarse), hum = createHum();

  // ---- size and quality: resolution and the reach of fine detail give way before the frame rate does
  let q = 1, W = 0, H = 0, R0 = 0, dirty = true; const cap = small ? 1.45e6 : 2.7e6;
  const resize = () => { dirty = false; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; let r = min(devicePixelRatio, 2); r = min(r, sqrt(cap / (w * h))) * q; if (Qy.has('dpr')) r = +Qy.get('dpr'); if (w === W && h === H && r === R0) return; W = w; H = h; R0 = r; renderer.setDrawingBufferSize(W, H, r); const v = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(v.x, v.y); };
  new ResizeObserver(() => { dirty = true; }).observe(canvas); resize();

  // ---- camera: behind, a little late, looking where the turn is going
  const cam = { psi: 0, pitch: 0, roll: 0, lead: 0, d: 3.2, view: 0, shake: 0 }, settle = () => { cam.psi = f.psi; cam.pitch = f.pitch; cam.roll = cam.lead = 0; }; settle();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), eye = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(); let time = 0, fade = 1, lit = 1, crash = 0, awake = false;
  const again = () => { crash = 0; f.reset(); settle(); fade = 1; hud.restart(); };
  input.on('restart', again); input.on('view', () => { cam.view ^= 1; }); input.on('roll', d => { if (!calm) f.spin(d); }); input.on('sound', () => hud.sound(hum.toggle())); input.on('wake', () => { awake = true; });
  function advance(dt) {
    time += dt; const i = input.read(dt); let left = min(dt, .1); while (left > 1e-5) { const s = min(left, 1 / 120); f.step(s, i); left -= s; }
    if (f.crashed) { crash += dt; fade = max(fade, smooth(0, .22, crash)); if (crash > .34) { f.recover(); settle(); crash = 0; fade = 1; } } else fade = max(0, fade - dt / (crash ? .5 : .9));
    const k = a => 1 - exp(-dt * a); cam.psi += wrap(f.psi - cam.psi) * k(5.2); cam.pitch += (f.pitch - cam.pitch) * k(4.4); cam.roll += (f.bank - cam.roll) * k(5); cam.lead += (f.turn - cam.lead) * k(3.2); cam.shake += (f.bump - cam.shake) * k(20);
    const want = (cam.view ? 7.4 : 3.05) * (W / H < 1 ? 1.32 : 1) + (f.V - 32) * .018; cam.d += (want - cam.d) * k(4);
    // is the aircraft itself in the light?
    let shade = 1; for (let n = 1; n < 16; n++) { const t = n * n * .55; if (world.top.at(f.x + SUN.x * t, f.z + SUN.z * t) > f.y + SUN.y * t) { shade = .12; break; } } lit += (shade - lit) * k(9);
    hud.update(f, dt, time); hum.set(i.power, f.V, f.turn);
  }
  function draw(dt) {
    if (dirty) resize(); const tall = W / H < 1, rx = calm ? 0 : cam.shake * .02 * sin(time * 61), ry = calm ? 0 : cam.shake * .03 * sin(time * 47);
    e.set(f.pitch + .045 + min(.09, abs(f.bank) * .07), -f.psi, -(f.bank + f.roll)); holder.quaternion.setFromEuler(e); plane.pose(f.ail, f.elev, dt, time);
    const cp = cos(cam.pitch * .7), sp = sin(cam.pitch * .7), d = cam.d, h = d * (tall ? .34 : .29); eye.set(-sin(cam.psi) * cp * d, -sp * d + h, cos(cam.psi) * cp * d); // round the aircraft, which stays at the origin
    const floor = world.land.at(f.x + eye.x, f.z + eye.z) + 1.1 - f.y; if (eye.y < floor) eye.y = floor; const a = cam.psi + cam.lead * .20; aim.set(sin(a) * cp * 9, sp * 9 - h * (tall ? .55 : .75), -cos(a) * cp * 9);
    M.lookAt(eye, aim, up); camera.quaternion.setFromRotationMatrix(M); camera.rotateZ(-cam.roll * (calm ? .15 : .42) + rx); eye.y += ry * .3; camera.position.copy(eye); camera.fov = (tall ? 68 : 56) + clamp((f.V - 30) * .34, -5, 13); camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    far.position.set(f.x + eye.x, f.y + eye.y, f.z + eye.z); far.quaternion.copy(camera.quaternion); far.fov = camera.fov; far.aspect = camera.aspect; far.updateProjectionMatrix(); far.updateMatrixWorld();
    world.U.uPlane.value.set(f.x, f.y, f.z); world.U.uWing.value.set(cos(f.psi), sin(f.psi)); sun.intensity = 5.4 * lit; scene.environmentIntensity = .72 + .28 * lit; world.update(far, time, dt); post.uniforms.fade.value = fade; renderer.info.reset();
    renderer.setRenderTarget(post.main); renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.clear(); renderer.render(world.scene, far); renderer.clearDepth(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); post.render(time);
  }
  // ---- loop
  let prev = 0, n = 0, sum = 0, slow = 0, seen = true, warm = 0; const stats = { ms: 0, q: 1 }; addEventListener('message', ev => { if (ev.source === parent && parent !== window && ev.data?.type === 'flight:visibility') seen = ev.data.visible !== false; });
  const tick = now => { if (gone) return; requestAnimationFrame(tick); if (document.hidden || !seen) { prev = 0; input.clear(); hum.set(0, 0, 0); return; } const raw = prev ? now - prev : 16; prev = now; const dt = min(raw / 1000, .05); advance(dt); draw(dt);
    if (raw < 250 && ++warm > 60) { sum += raw; if (++n === 50) { stats.ms = sum / n; if (stats.ms > 20.5) { if (++slow > 1) { slow = 0; if (world.detail > .5) world.detail = world.detail > .8 ? .7 : .45; if (world.detail < .8 && q > .5) { q = max(.5, q * .86); dirty = true; } } } else slow = 0; stats.q = q; n = sum = 0; } } };
  await Promise.all([renderer.compileAsync(world.scene, far), renderer.compileAsync(scene, camera), renderer.compileAsync(post.warm, camera)]); bar(1);
  Object.assign(S, { world, f, cam, camera, far, renderer, stats, input, plane, post, settle, frame(dt = 1 / 60) { advance(dt); draw(dt); }, look() { draw(0); }, veil(v) { fade = v; } });
  advance(1 / 60); draw(1 / 60); doc.classList.add('ready'); window.focus(); say('flight:ready'); if (!Qy.has('manual')) requestAnimationFrame(tick);
}
start().catch(err => { console.error(err); doc.classList.add('failed'); });
