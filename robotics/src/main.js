import { mountCollection } from './extension.js';
import { THREE, V, clamp, mix, ease } from './kit.js';
import { buildWorld } from './world.js';
import { cuts } from './joins.js';
import { U } from './material.js';
import { Render } from './render.js';
import { drive, sense, pull, pointAt, base, normal, idx, N, START } from './drive.js';
import { track, END, DIST, BEND, LAND, PORT, EXPO } from './score.js';
import { R } from './robot.js';
const $ = (q) => document.querySelector(q), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), small = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
root.classList.add('js'); const framed = window.parent !== window; if (framed) root.classList.add('framed');

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };

async function start() {
  const canvas = $('#view'), r = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); r.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); addEventListener('pagehide', (e) => { if (!e.persisted) r.forceContextLoss(); }); /* hand the memory back at once */ r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.setPixelRatio(1);
  const w = await buildWorld(r, small, breathe, !!mountCollection), { scene } = w, post = new Render(r), cam = new THREE.PerspectiveCamera(30, 1, 1, 1600), mir = new THREE.PerspectiveCamera(30, 1, 1, 1600);

  const projects = mountCollection && await mountCollection({ scene, cam, wake: () => wake() });
  let arrival = 0;
  { // every program, built in parallel before anything needs it
    await breathe(); const to = post.t(2, 2); r.setRenderTarget(to); const jobs = [r.compileAsync(scene, cam), r.compileAsync(post.warm, post.c)];
    r.setRenderTarget(null); post.q.material = post.m.print; jobs.push(r.compileAsync(post.s, post.c)); await Promise.all(jobs); to.dispose();
  }

  // ---- state: where we are in the scroll, how the line is bent, and the bend the robot has caught up with ----
  let s = 0, target = 0, W = 1, H = 1, aspect = 1, portrait = 0, live = 1, dirty = 3, running = false, last = 0, slow = 0, seen = 0, manual = false, dragging = false, visible = true;
  const hand = new Float32Array(N), handFrom = new Float32Array(N), field = new Float32Array(N), laid = new Float32Array(N).fill(NaN), felt = new Float32Array(N), script = new Float32Array(N), lain = new Float32Array(N), pose = {}, guide = {}, tD = track(DIST), tB = track(BEND), tE = track(EXPO), cams = [track(LAND), track(PORT)], ANCHOR = START;
  const scripted = (x) => { script.fill(0); pull(script, ANCHOR, tB(x)[0]); return script; };
  const J = cuts(); let arrive = 1, exit = 0; // sent by a parent page round its cuts. Used as they come: only the page's own motion is smoothed.
  function mechanics(dt) {
    scripted(s); let gap = 0; const k = calm.matches ? 1 : 1 - Math.exp(-dt / .11); for (let i = 0; i < N; i++) { field[i] = script[i] + hand[i]; const d = field[i] - felt[i]; felt[i] += d * k; gap = Math.max(gap, Math.abs(d)); } if (gap < .004) felt.set(field);
    const D = tD(s)[0] - J.lead(arrive); let lay = felt; if (arrive < 1) { J.straighten(field, arrive); lain.set(felt); lay = J.straighten(lain, arrive); }
    drive(D, lay, pose); drive(tD(s)[0], script, guide); if (exit > 0) J.leave(pose, exit); const y = exit > 0 ? J.ground(pose) : null; if (field.some((v, i) => v !== laid[i])) { laid.set(field); w.setLine(field); } w.bot.position.set(pose.x, y ? y.y : 0, pose.z); w.bot.rotation.y = pose.yaw; w.bot.rotation.z = y ? y.pitch : 0; w.wheels[0].rotation.z = pose.wl; w.wheels[1].rotation.z = -pose.wr;
    if (projects && arrival > 0) {
      // Continue the Minibot along the same worktop, using the same axle and wheels.
      // Brake before the window jamb. On wide displays the parked bot
      // can still be seen at the edge of the worktop.
      const t = Math.min(1, arrival / .86);
      const d = 92 * t * (1 + t - t * t);
      w.bot.position.z -= d;
      w.wheels[0].rotation.z += d / R.wheel;
      w.wheels[1].rotation.z -= d / R.wheel;
    }
    sense(pose, field, START + D).forEach((d, i) => { w.leds[i].emissiveIntensity = 5 * (1 - ease(.92, 1.12, d)); }); return gap >= .004;
  }
  // ---- camera ----
  const q = { p: V(), l: V(), f: V(), w: .4, a: 0, R: 30, c: V(), up: V(0, 1, 0), near: 0 }, fwd = V(), right = V(), up = V(); let focus = 30;
  function poseAt(x) { const a = cams[0](x), b = cams[1](x), m = a.map((v, i) => mix(v, b[i], portrait)), F = m[6], gx = guide.sx * F, gz = guide.sz * F; q.p.set(m[0] + gx, m[1], m[2] + gz); q.l.set(m[3] + gx, m[4], m[5] + gz); q.w = m[7]; q.a = m[8]; q.R = m[9]; q.f.set(m[10] + gx, m[11], m[12] + gz); q.c.lerpVectors(q.f, q.l, .5); q.c.y = 0; if (m[9] > 60) q.c.set(mix(q.c.x, 120, ease(60, 260, m[9])), 0, mix(q.c.z, 30, ease(60, 260, m[9]))); }
  const chassis = V(), boom = V();
  const bench = {p: V(), l: V(), f: V(), c: V(), up: V()};
  function shot() {
    q.sx = q.sy = 0;
    if (projects && arrival >= 1) return projects.camera(q, aspect);
    q.up.set(0, 1, 0); q.near = 0;
    poseAt(s);
    if (arrive < 1) J.over(q, arrive, aspect);
    if (exit > 0) {
      const o = J.copy(q);
      poseAt(END);
      J.away(q, o, exit, portrait, aspect);
      // Track the board above the axle through the crossing. Move alongside
      // it so the lens never has to whip round as the robot passes.
      const follow = ease(.14, .36, exit) * (1 - ease(.73, 1, exit));
      if (follow > 0) {
        chassis.set(3, 5.6, 0).applyQuaternion(w.bot.quaternion).add(w.bot.position);
        const arc = ease(.24, .74, exit);
        boom.set(mix(10, 73, arc), mix(47, 19, arc), mix(76, 30, arc))
          .multiplyScalar(1 + .25 * portrait).add(chassis);
        q.p.lerp(boom, follow);
        q.l.lerp(chassis, follow);
        q.f.lerp(chassis, follow);
      }
    }
    if (projects && arrival > 0) {
      // Continue from the bench view to the project framing, without chasing the axle.
      projects.camera(bench, aspect);
      const u = ease(0, 1, arrival);
      for (const key of ['p','l','f','c']) q[key].lerp(bench[key],u);
      for (const key of ['w','a','R','near','sx','sy']) q[key] = mix(q[key],bench[key],u);
    }
  }
  function aim(lx = 0, ly = 0, jx = 0, jy = 0) {
    cam.position.copy(q.p); cam.up.copy(q.up); cam.lookAt(q.l); cam.updateMatrixWorld(); const m = cam.matrixWorld; right.setFromMatrixColumn(m, 0); up.setFromMatrixColumn(m, 1); fwd.setFromMatrixColumn(m, 2).negate(); focus = Math.max(q.near ? .3 : 4, V().subVectors(q.f, q.p).dot(fwd));
    cam.aspect = aspect; cam.fov = 2 * Math.atan(q.w / Math.min(aspect, 1.9)) * 180 / Math.PI; cam.near = q.near || Math.max(.6, q.p.y * .12); cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements, dx = lx * q.a, dy = ly * q.a; cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld(); e[8] += -q.sx - e[0] * dx / focus + jx * 2 / W; e[9] += -q.sy - e[5] * dy / focus + jy * 2 / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), mp = V(), ml = V();
  function mirror() { // the room as the board sees it
    const level = 2 * J.mirror(exit, U.uStone); mp.copy(cam.position); mp.y = level - mp.y; ml.copy(cam.position).add(fwd); ml.y = level - ml.y; mir.position.copy(mp); mir.up.set(-q.up.x, q.up.y, -q.up.z); mir.lookAt(ml); mir.fov = Math.min(100, cam.fov * 1.12); mir.aspect = aspect; mir.near = cam.near; mir.updateProjectionMatrix(); mir.updateMatrixWorld(); mir.matrixWorldInverse.copy(mir.matrixWorld).invert(); U.uReflM.value.multiplyMatrices(bias, mir.projectionMatrix).multiply(mir.matrixWorldInverse);
    for (const m of w.noMirror) m.visible = false; U.uRefl.value = null; r.setRenderTarget(post.mirror); r.render(scene, mir); for (const m of w.noMirror) m.visible = true; U.uRefl.value = post.mirror.texture; }
  // ---- light ----
  const dir = V(), tA = V(), tC = V(), day = V();
  function shine(l, d, back, soft) { const D = l === w.sun ? 640 : Math.max(120, q.R * 1.5), c = l.shadow.camera; l.target.position.copy(q.c); l.position.copy(q.c).addScaledVector(d, D); l.target.updateMatrixWorld(); const S = q.R; if (c.right !== S || c.far !== D + back) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = D + back; c.updateProjectionMatrix(); } l.shadow.radius = soft; l.shadow.normalBias = Math.max(.03, S / l.shadow.mapSize.x * (soft > 2 ? 9 : 1.6)); l.shadow.bias = -.00006 - S * 1e-6; }
  const h2 = (n, k) => (n * [0.7548776662466927, 0.5698402909980532, 0.8191725133961645, 0.6710436067037893, 0.5497004779019703, 0.4538][k] + .5) % 1;
  function lightLive() { shine(w.sun, J.sun(exit, day), 200 + q.R, 1.6); dir.set(-.05, .84, -.42).normalize(); shine(w.sky, dir, q.R + 60, 5); w.sky.intensity = .72; U.uIbl.value = .40; r.shadowMap.needsUpdate = true; }
  function lightStill(n) { // a wide sun, and a sky seen from everywhere above: soft contact without baking anything
    const a = h2(n, 0) * 6.283, b = Math.sqrt(h2(n, 1)) * .0065; J.sun(exit, day); tA.set(0, 1, 0).cross(day).normalize(); tC.crossVectors(day, tA); dir.copy(day).addScaledVector(tA, Math.cos(a) * b).addScaledVector(tC, Math.sin(a) * b).normalize(); shine(w.sun, dir, 200 + q.R, 1);
    const u = h2(n, 2) * 6.283, v = Math.sqrt(h2(n, 3)) * .96; dir.set(Math.cos(u) * v, Math.sqrt(1 - v * v), Math.sin(u) * v - .22); dir.y = Math.max(dir.y, .16); dir.normalize(); shine(w.sky, dir, q.R + 60, 1.5); w.sky.intensity = 1.15; U.uIbl.value = .27; r.shadowMap.needsUpdate = true; }

  // ---- drawing ----
  const SAMPLES = small ? 56 : 128, lines = [...document.querySelectorAll('.line')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out }));
  function words() { for (const { e, a, b } of lines) { const o = ease(a, a + .16, s) * (1 - ease(b - .14, b, s)) * ease(.8, 1, arrive) * (1 - ease(0, .12, exit)); e.style.opacity = o; e.style.visibility = o > .01 ? 'visible' : 'hidden'; e.style.transform = calm.matches ? '' : `translateY(${((1 - ease(a, a + .2, s)) * 12 - ease(b - .16, b, s) * 12).toFixed(2)}px)`; } }
  function draw(ms = 0) {
    shot(); const still = dirty === 0, expo = tE(s)[0] * J.dim(exit); J.plain(post.m.print.uniforms, arrive, exit);
    if (!still) { post.n = 0; U.uSeed.value = 1; lightLive(); aim(); mirror(); r.setRenderTarget(post.main); r.render(scene, cam); post.live(cam, focus, q.a); if (ms && visible && ++seen > 16) { slow = mix(slow || ms, ms, .07); if (seen > 44 && slow > 24 && live > .42) { live *= .8; seen = 0; slow = 0; post.size(W, H, live); return draw(0); } } }
    else for (let i = 0; i < 1 && post.n < SAMPLES; i++) { const n = post.n + 1, rad = Math.sqrt(h2(n, 0)), th = n * 2.399963; U.uSeed.value = n * 1.37; lightStill(n); aim(rad * Math.cos(th), rad * Math.sin(th), h2(n, 4) - .5, h2(n, 5) - .5); mirror(); r.setRenderTarget(post.raw); r.render(scene, cam); post.add(); if (n === 40) post.bloom(post.pair[0]); }
    post.print(still ? ease(6, 30, post.n) : 0, expo, still ? 3 : (s * 977) % 50); words();
  }
  function step(dt) { const was = s, d = target - s; s = calm.matches || Math.abs(d) < 5e-4 ? target : s + d * (1 - Math.exp(-dt / .07)); const armMoving = projects?.advance(dt); const busy = mechanics(dt) || armMoving; if (busy || s !== was || s !== target || dragging) dirty = 3; else dirty = Math.max(0, dirty - 1); }
  function frame(now) { if (manual) { running = false; return; } const dt = Math.min(.05, (now - last) / 1000) || .016; last = now; step(dt); if (visible || dirty < 2) draw(dt * 1000); /* out of sight the clocks keep going, and only the pictures of a settled scene are drawn */ if (dirty || post.n < SAMPLES) requestAnimationFrame(frame); else running = false; }
  const wake = () => { dirty = 3; if (!running && !manual) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  // ---- scroll, or progress from a parent page ----
  let told = null; const read = () => { const m = root.scrollHeight - innerHeight; target = END * (told !== null ? told : m > 0 ? clamp(scrollY / m) : 0); wake(); };
  addEventListener('scroll', read, { passive: true }); addEventListener('message', (e) => { if (e.source !== window.parent || e.origin !== location.origin) return; if (e.data?.type === 'portfolio:visibility') { visible = e.data.visible !== false; return; }
    if (projects && e.data?.type === 'portfolio:workshop') {
      if (![e.data.arrival, e.data.progress, e.data.departure].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return;
      arrival = e.data.arrival;
      projects.update(arrival, e.data.progress, e.data.departure);
      wake(); return;
    }
    if (e.data?.type === 'portfolio:transition') { const a = calm.matches ? 1 : clamp(e.data.enter), b = calm.matches && !projects ? 0 : clamp(e.data.exit); if (!Number.isFinite(a) || !Number.isFinite(b) || (a === arrive && b === exit)) return; arrive = a; exit = b; wake(); return; }
    if (e.data?.type !== 'portfolio:progress' || !Number.isFinite(e.data.progress)) return; const to = clamp(e.data.progress); if (to === told) return; told = to; read(); });
  function resize() { const b = canvas.getBoundingClientRect(); if (!b.width) return; const nw = b.width, nh = b.height; aspect = nw / nh; portrait = 1 - ease(.7, 1.2, aspect); const dpr = Math.min(devicePixelRatio || 1, 2), cap = small ? 1.5e6 : 3.2e6, fit = Math.min(1, Math.sqrt(cap / (nw * nh * dpr * dpr))); W = Math.round(nw * dpr * fit); H = Math.round(nh * dpr * fit); live = Math.min(live, Math.sqrt((small ? .8e6 : 1.7e6) / (W * H)), 1); r.setSize(W, H, false); post.size(W, H, live); projects?.resize(); wake(); }
  addEventListener('resize', () => { resize(); read(); });

  // ---- a hand on the line ----
  const stage = $('.stage'), slider = $('#bend'); let sx = 0, sy = 0, anchor = 0, held = null, ax = [1, 0];
  function grab() { anchor = START + tD(s)[0]; handFrom.set(hand); const i = Math.round(idx(anchor + 3)) % N, p = V(...[pointAt(anchor + 3, field)].flatMap(([x, z]) => [x, .1, z])), a = p.clone().project(cam), b = p.clone().add(V(normal[i * 2], 0, normal[i * 2 + 1])).project(cam), k = canvas.getBoundingClientRect(); ax = [(b.x - a.x) * k.width / 2, -(b.y - a.y) * k.height / 2]; }
  function tug(x, y) { const l = Math.max(Math.hypot(...ax), 7), d = ((x - sx) * ax[0] + (y - sy) * ax[1]) / (l * l); pull(hand, anchor, clamp(d * 1.7, -14, 14), handFrom); root.classList.add('touched'); wake(); }
  stage.addEventListener('pointerdown', (e) => { if (e.button || arrive < 1 || exit > 0) return; sx = e.clientX; sy = e.clientY; held = e.pointerId; if (e.pointerType === 'mouse') { dragging = true; stage.setPointerCapture(held); grab(); wake(); } });
  stage.addEventListener('pointermove', (e) => { if (e.pointerId !== held) return; if (!dragging && Math.abs(e.clientX - sx) > 6 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy)) { dragging = true; grab(); } if (dragging) tug(e.clientX, e.pointerType === 'mouse' ? e.clientY : sy); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(n, () => { dragging = false; held = null; });
  let was = 0; slider.addEventListener('input', () => { anchor = START + tD(s)[0]; pull(hand, anchor, (slider.value - was) * .12); was = +slider.value; slider.setAttribute('aria-valuetext', was < 0 ? 'bent one way' : was > 0 ? 'bent the other way' : 'as laid'); root.classList.add('touched'); wake(); });

  canvas.addEventListener('webglcontextlost', () => { manual = true; root.classList.add('still'); });
  resize(); read(); s = target; mechanics(1); felt.set(field);  root.classList.add('ready'); wake();
  window.robotics = { END, jump(v) { if (told !== null) told = v / END; else scrollTo(0, (root.scrollHeight - innerHeight) * v / END); read(); target = s = v; wake(); }, hold(v = true) { manual = v; if (!v) wake(); }, tick(dt) { step(dt); draw(0); }, still(n = 64) { step(1); step(1); draw(0); dirty = 0; while (post.n < Math.min(n, SAMPLES)) draw(0); }, get n() { return post.n; }, get s() { return s; }, get slow() { return slow; }, get live() { return live; }, scene, camera: cam, bot: w.bot, pose, hand, guide, info: r.info, cams, J, q, sensed: () => sense(pose, field, START + tD(s)[0]), leds: w.leds };
}
start().catch((e) => { console.error(e); root.classList.remove('js'); root.classList.add('still'); });
