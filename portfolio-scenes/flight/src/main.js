import * as THREE from 'three';
import { createWorld, breathe, SUN } from './world.js';
import { createAircraft } from './aircraft.js';
import { createFlight, SLOW, FAST } from './flight.js';
import { createPost } from './post.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createHum } from './hum.js';
import { joinRigid } from './merge.js';
import { createQuality, LEVELS } from './quality.js';

const Qy = new URLSearchParams(location.search), canvas = document.querySelector('canvas'), doc = document.documentElement, { min, max, abs, sin, cos, exp, PI, sqrt } = Math;
const coarse = matchMedia('(pointer: coarse)').matches, small = Qy.has('small') || coarse && min(screen.width, screen.height) < 820, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => a - 2 * PI * Math.round(a / (2 * PI));
const say = type => { if (parent !== window) parent.postMessage({ type }, '*'); }, leave = () => { say('flight:exit'); dispatchEvent(new Event('flight:leaving')); };
for (const b of document.querySelectorAll('[data-exit]')) b.addEventListener('click', leave); addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); leave(); } });
const S = window.flight = {};

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); renderer.debug.checkShaderErrors = Qy.has('debug'); renderer.info.autoReset = false;
  let gone = false; addEventListener('pagehide', e => { if (!e.persisted) { gone = true; renderer.forceContextLoss(); } }); const fail = () => { if (!gone) doc.classList.add('failed'); gone = true; }; let lost = 0, revive = null; // a weak device may take the graphics memory back; it usually returns it
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (gone) return; clearTimeout(lost); if (!revive) return fail(); doc.classList.remove('ready'); doc.style.setProperty('--built', 0); lost = setTimeout(fail, 8000); }); canvas.addEventListener('webglcontextrestored', () => { if (!gone && lost) revive(); });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const bar = p => doc.style.setProperty('--built', p), world = await createWorld(renderer, small, bar); await breathe(); const plane = createAircraft(small); joinRigid(plane.root, () => plane.pose(.2, .2, 0, 0)); await breathe(); const post = createPost(renderer, small);
  const scene = new THREE.Scene(), holder = new THREE.Group(); holder.add(plane.root); scene.add(holder); scene.environment = world.environment(); await breathe();
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .82, .60), 5.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.normalBias = .001; sun.shadow.bias = -.0013; sun.shadow.radius = 2.2; { const c = sun.shadow.camera; c.left = c.bottom = -.95; c.right = c.top = .95; c.near = .5; c.far = 6; } scene.add(sun, sun.target);
  const key = SUN.clone(); key.y += .42; key.normalize(); sun.position.copy(key).multiplyScalar(3);
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 60), far = new THREE.PerspectiveCamera(60, 1, 1.2, 14000), aside = new THREE.PerspectiveCamera(1, 1, 1, 2), speck = new THREE.WebGLRenderTarget(1, 1), f = createFlight(world), input = createInput(canvas, coarse), hud = createHud(world.D.head, input, coarse), hum = createHum();

  // ---- size and quality: resolution and the reach of fine detail give way before the frame rate does
  let W = 0, H = 0, R0 = 0, Q0 = 0, dirty = true; const quality = createQuality(), cap = small ? 1.45e6 : 2.7e6;
  // the canvas keeps its size and only what is drawn before the last pass shrinks, so the page never sees a change
  const px = new THREE.Vector2(), resize = () => { dirty = false; const w = canvas.clientWidth, h = canvas.clientHeight, q = Qy.has('dpr') ? 1 : LEVELS[quality.level][0]; if (!w || !h) return; let r = min(devicePixelRatio, 2); r = min(r, sqrt(cap / (w * h))); if (Qy.has('dpr')) r = +Qy.get('dpr'); if (w !== W || h !== H || r !== R0) renderer.setDrawingBufferSize(w, h, r); else if (q === Q0) return; W = w; H = h; R0 = r; Q0 = q; renderer.getDrawingBufferSize(px); post.size(max(1, Math.round(px.x * q)), max(1, Math.round(px.y * q))); };
  const settleFor = () => { const [, detail, plain] = LEVELS[quality.level]; world.detail = detail; world.plain = plain; dirty = true; };
  new ResizeObserver(() => { dirty = true; }).observe(canvas); resize();

  // ---- camera: behind, a little late, looking where the turn is going
  const cam = { psi: 0, pitch: 0, roll: 0, lead: 0, d: 3.2, view: 0, shake: 0 }, settle = () => { cam.psi = f.psi; cam.pitch = f.pitch; cam.roll = cam.lead = 0; }; settle();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), eye = new THREE.Vector3(), aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(); aside.position.set(0, 0, 1e3); aside.rotation.y = PI; const blur = []; plane.root.traverse(o => { if (!o.frustumCulled && !o.castShadow) blur.push(o); }); let time = 0, fade = 1, lit = 1, crash = 0, awake = false;
  const again = () => { crash = 0; f.reset(); settle(); fade = 1; hud.restart(); };
  input.on('restart', again); input.on('view', () => { cam.view ^= 1; }); input.on('roll', d => { if (!calm) f.spin(d); }); input.on('sound', () => hud.sound(hum.toggle())); input.on('map', () => hud.open()); input.on('wake', () => { awake = true; });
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
    // the aircraft's shadow first, so that town and aircraft then go down in one go and are averaged once
    renderer.autoClear = false; renderer.shadowMap.needsUpdate = true; for (const o of blur) o.visible = false; renderer.setRenderTarget(speck); renderer.render(scene, aside); for (const o of blur) o.visible = true;
    renderer.setRenderTarget(post.main); renderer.setClearColor(0, 0); renderer.clear(); post.unresolved(() => renderer.render(world.scene, far)); renderer.clearDepth(); renderer.render(scene, camera); post.render(time);
  }
  // ---- loop
  let prev = 0, seen = true; const stats = { get ms() { return quality.ms; }, get q() { return LEVELS[quality.level][0]; }, get level() { return quality.level; } }; addEventListener('message', ev => { if (ev.source === parent && parent !== window && ev.data?.type === 'flight:visibility') seen = ev.data.visible !== false; });
  const tick = now => { if (gone) return; requestAnimationFrame(tick); if (document.hidden || !seen || lost) { if (prev) { prev = 0; quality.pause(); } input.clear(); hum.set(0, 0, 0); return; } const raw = prev ? now - prev : 16; prev = now; const dt = min(raw / 1000, .05); if (quality.frame(raw)) settleFor(); advance(dt); draw(dt); };
  const compile = () => Promise.all([renderer.compileAsync(world.scene, far), renderer.compileAsync(scene, camera), renderer.compileAsync(post.warm, camera)]); await compile(); bar(1);
  Object.assign(S, { quality, world, f, cam, camera, far, renderer, stats, input, plane, post, settle, frame(dt = 1 / 60) { advance(dt); draw(dt); }, look() { draw(0); }, veil(v) { fade = v; } });
  advance(1 / 60); draw(1 / 60); doc.classList.add('ready');
  let times = 0; revive = async () => { const mine = lost; clearTimeout(lost); if (++times > 3) return fail(); // it keeps being taken away
    try { quality.ease(); settleFor(); await world.restore(); if (lost !== mine) return; scene.environment = world.environment(); await compile(); if (lost !== mine || gone) return; lost = 0; fade = 1; draw(0); doc.classList.add('ready'); } catch (err) { console.error(err); if (lost === mine) fail(); } };
  window.focus(); say('flight:ready'); if (!Qy.has('manual')) requestAnimationFrame(tick);
  S.wide = world.outskirts().then(head => { if (head && !gone) hud.widen(head); return !!head; }); // the rest of the map comes along once the flight has begun
}
start().catch(err => { console.error(err); doc.classList.add('failed'); });
