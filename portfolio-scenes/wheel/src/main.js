import * as THREE from '../../vendor/three.module.min.js';
import { shared, setTaps, makeMaterials, canvasTexture } from './materials.js';
import { buildWheel } from './wheel.js';
import { buildElectronics, buildLead, CHIP } from './electronics.js';
import { buildBase, buildRoom, SCREEN } from './rig.js';
import { buildSim } from './sim.js';
import { Post } from './post.js';
import * as C from './circuit.js';
import * as Q from './score.js';

const $ = (q) => document.querySelector(q), root = document.documentElement, V3 = THREE.Vector3, { clamp, mix, ease } = C;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches, TILT = 15 * Math.PI / 180;

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };

async function start() {
  const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); addEventListener('pagehide', (e) => { if (!e.persisted) renderer.forceContextLoss(); }); // hand the memory back at once
  renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0); renderer.setPixelRatio(1); setTaps(touch ? 8 : 12); makeMaterials();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 900), post = new Post(renderer);

  // ---- the sim ----
  const sim = buildSim(renderer, C.line, touch); shared.uSim.value = sim.target.texture; shared.uSimGain.value = 1.15;
  const hudC = document.createElement('canvas'); hudC.width = 1920; hudC.height = 816; const hudG = hudC.getContext('2d'), hud = canvasTexture(hudC, 4); await Promise.all([document.fonts.load('600 20px "Instrument Sans"'), document.fonts.load('500 20px "Barlow Condensed"')]);
  // The speed has its own finer texture, because the way out goes right into it. EM: digit size on the 1920 px dash; NUM: in its texture.
  const EM = 46, NUM = 300, numC = document.createElement('canvas'); numC.width = 512; numC.height = 336; const numG = numC.getContext('2d'), num = canvasTexture(numC, 8); numG.font = `500 ${NUM}px "Barlow Condensed"`; numG.textAlign = 'right'; numG.textBaseline = 'alphabetic';
  const met = numG.measureText('99'), drop = (met.fontBoundingBoxAscent - met.fontBoundingBoxDescent) / 2, k = EM / NUM, two = { x: 960 - 44 - met.width * k / 2, y: 524 + 57 - drop * k }; // middle of the line box round two digits
  const numX = 960 - 44 + 16 * k - 256 * k, dash = { num: { value: num }, uAlone: { value: 0 }, uNum: { value: new THREE.Vector4(numX / 1920, 1 - two.y / 816, 256 * k / 1920, 168 * k / 816) }, uDash: { value: new THREE.Vector4(.5, 1 - (524 + 34) / 816, 147 / 1920, 57 / 816) } };
  let numKey = ''; function drawSpeed(kmh) { if (kmh === numKey) return; numKey = kmh; numG.fillStyle = '#000'; numG.fillRect(0, 0, 512, 336); numG.fillStyle = '#fff'; const pair = String(kmh).length < 3; numG.textAlign = pair ? 'center' : 'right'; numG.fillText(kmh, 512 - 16 - (pair ? met.width / 2 : 0), 168 + drop); num.needsUpdate = true; }
  // the sim's own dash: revs, gear, speed
  let hudKey = ''; const rounded = (x, y, w, h, r) => { hudG.beginPath(); hudG.roundRect(x, y, w, h, r); hudG.fill(); };
  function drawHud(gear, kmh, revs) { drawSpeed(kmh); const lit = Math.round(revs * 12), key = [gear, lit].join(); if (key === hudKey) return; hudKey = key; hudG.clearRect(0, 0, 1920, 816); const x = 960, y = 524, w = 292;
    hudG.fillStyle = '#050608'; rounded(x - w / 2, y - 22, w, 112, 9); for (let i = 0; i < 12; i++) { hudG.fillStyle = i >= lit ? '#16181c' : i < 5 ? '#3fae4d' : i < 9 ? '#e0a02a' : '#e03a26'; rounded(x - w / 2 + 14 + i * 22.2, y - 12, 19, 9, 2); }
    hudG.textBaseline = 'alphabetic'; hudG.fillStyle = '#f4efe4'; hudG.textAlign = 'center'; hudG.font = '600 88px "Instrument Sans"'; hudG.fillText(gear, x, y + 75); hudG.fillStyle = '#9a978f'; hudG.textAlign = 'left'; hudG.font = '500 26px "Instrument Sans"'; hudG.fillText('km/h', x + 50, y + 56); hud.needsUpdate = true; }

  // ---- the cockpit ----
  const column = new THREE.Group(), turn = new THREE.Group(); column.rotation.x = -TILT; scene.add(column); column.add(turn);
  await breathe(); const wheel = await buildWheel(breathe); await breathe(); const board = buildElectronics(), lead = buildLead(); await breathe(); const room = buildRoom(hud, dash), base = buildBase(); await breathe(); turn.add(wheel.root); wheel.rear.add(board.root); column.add(base, lead.mesh); scene.add(room.root);
  for (const o of [wheel.root, base]) o.traverse((m) => m.isMesh && m.layers.enable(1)); lead.mesh.layers.enable(1);

  // ---- light ----
  const setBox = (i, c, look, h, L, up = new V3(0, 1, 0)) => { const n = new V3().subVectors(look, c).normalize(), v = up.clone().addScaledVector(n, -up.dot(n)).normalize(), u = new V3().crossVectors(v, n); shared.lc.value[i].copy(c); shared.lu.value[i].copy(u); shared.lv.value[i].copy(v); shared.lh.value[i].set(...h); shared.lL.value[i].set(...L); };
  const O = new V3();
  setBox(0, new V3(-118, 118, 96), O, [31, 11], [118, 111, 97]);        // flood bank, left of the open door
  setBox(1, new V3(46, 74, 210), O, [21, 8], [30, 28.4, 26]);            // a mast across the paddock, square behind the seat
  setBox(2, new V3(4, 96, -46), O, [58, 3.6], [52, 56, 63]);            // garage batten above the monitor
  setBox(3, new V3(60, 34, 170), O, [120, 34], [.30, .40, .62]);          // blue hour through the door
  shared.dc.value.copy(SCREEN.c); shared.du.value.set(1, 0, 0); shared.dv.value.set(0, 1, 0); shared.dh.value.set(SCREEN.w, SCREEN.h);
  const SM = touch ? 1024 : 2048, depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), lightOf = [0, 2];
  const maps = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(SM, SM, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; const c = new THREE.OrthographicCamera(-29, 29, 29, -29, 10, 190); c.layers.set(1); return { t, c }; });
  shared.s0.value = maps[0].t.depthTexture; shared.s1.value = maps[1].t.depthTexture;
  const from = new V3();
  function cast(i, ju = 0, jv = 0) { const { t, c } = maps[i], l = lightOf[i]; from.copy(shared.lc.value[l]).addScaledVector(shared.lu.value[l], ju * shared.lh.value[l].x).addScaledVector(shared.lv.value[l], jv * shared.lh.value[l].y).normalize().multiplyScalar(100);
    c.position.copy(from); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); c.updateMatrixWorld(); c.updateProjectionMatrix(); shared.sm.value[i].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); scene.overrideMaterial = depthOnly; renderer.setRenderTarget(t); renderer.render(scene, c); scene.overrideMaterial = null; }

  // ---- every program, built in parallel before anything needs it ----
  {
    const cover = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1); cover.add(new THREE.Mesh(g, depthOnly), new THREE.InstancedMesh(g, depthOnly, 1));
    renderer.setRenderTarget(sim.target); const jobs = [scene, sim.scene, cover, post.warm].map((o) => renderer.compileAsync(o, cam));
    renderer.setRenderTarget(null); post.mesh.material = post.mPrint; jobs.push(renderer.compileAsync(post.scene, post.cam)); await Promise.all(jobs); g.dispose();
  }

  // ---- camera ----
  const paths = [Q.track(Q.LANDSCAPE), Q.track(Q.PORTRAIT)], fwd = new V3(), right = new V3(), up = new V3(), at = new V3(), fp = new V3(); let W = 1, H = 1, boxW = 0, boxH = 0, aspect = 1, portrait = 0, scale = 1, tan = [1, 1], lens = [0, 0, 0, 0], sway = 0, lean = 0, enter = 1, exit = 0;
  // where the two digits stand in the room, and how tall their line is there
  const digits = new V3(SCREEN.c.x + (two.x / 1920 - .5) * SCREEN.w * 2, SCREEN.c.y + (.5 - two.y / 816) * SCREEN.h * 2, SCREEN.c.z), EMCM = EM / 1920 * SCREEN.w * 2, pos = new V3(); digits.z += digits.x ** 2 / 340;
  const fontPx = () => Math.min(innerHeight * .56, innerWidth * .76); // as in style.css
  function aim(p, j) {
    const a = paths[0](p), b = portrait ? paths[1](p) : a, m = a.map((x, i) => mix(x, b[i], portrait)); let R = m[10], th = m[9] * (portrait < .5 && aspect > 1.6 ? Math.min(1.25, aspect / 1.6) : 1) / aspect;
    pos.set(m[0] + lean, m[1], m[2]); at.set(m[3], m[4], m[5]); fp.set(m[6], m[7], m[8]);
    if (enter < 1) {
      // Begin inside the race picture. Retreat above the wheel before
      // settling into the driver's seat, keeping the vanishing point in view.
      const u = Q.settle(enter), k = ease(.54,1,enter);
      pos.lerp(up.set(0,19,-14),1-u);
      pos.y += 8*u*(1-u);
      at.lerp(up.set(0,19,-62),1-u);
      fp.lerp(up,1-k);
      th = mix(Math.min(.445,1.42/aspect),th,u);
      R = mix(.015,R,k);
    }
    if (exit > 0) { // the distance shrinks by equal ratios, so the digits grow evenly; the path clears the top of the wheel
      const w = Q.square(exit), u = Q.dive(exit), end = .30, z1 = EMCM * innerHeight / fontPx() / 2 / end, z0 = pos.z - digits.z, z = z0 * (z1 / z0) ** u, t = (z - z1) / (z0 - z1);
      pos.set(mix(digits.x, pos.x, t), mix(digits.y, pos.y, t) + 34 * t * (1 - t), digits.z + z); at.lerp(up.set(mix(digits.x, pos.x, ease(.85, 1, u)), mix(digits.y, pos.y, ease(.85, 1, u)), digits.z), w); fp.lerp(digits, ease(0, .25, exit)); th = mix(th, end, w); R = mix(R, .02, ease(.3, .8, exit)); }
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(at); cam.rotateZ(sway); cam.updateMatrixWorld();
    fwd.set(0, 0, -1).transformDirection(cam.matrixWorld); right.set(1, 0, 0).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    const focus = Math.max(3, fp.sub(cam.position).dot(fwd));
    tan = [th * aspect, th]; cam.fov = 2 * Math.atan(th) * 180 / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements;
    if (j) { const r = Math.sqrt(j[0]) * R, dx = r * Math.cos(j[1] * 6.2832), dy = r * Math.sin(j[1] * 6.2832); cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld(); e[8] += -e[0] * dx / focus + (j[2] - .5) * 2 / W; e[9] += -e[5] * dy / focus + (j[3] - .5) * 2 / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    lens = [e[5] * R, 1 / focus, 0, 0]; shared.uFwd.value.copy(fwd); room.face.material.uniforms.uLod.value = 0;
  }

  // ---- layout ----
  function resize() { const r = canvas.getBoundingClientRect(); if (Math.abs(r.width - boxW) < 1 && Math.abs(r.height - boxH) < 1) return; boxW = r.width; boxH = r.height; if (boxW < 2 || boxH < 2) return; aspect = boxW / boxH; portrait = 1 - ease(.72, 1.25, aspect);
    const dpr = Math.min(devicePixelRatio || 1, 2), fit = Math.min(1, Math.sqrt((touch ? 1.6e6 : 3.2e6) / (boxW * boxH * dpr * dpr))); W = Math.round(boxW * dpr * fit); H = Math.round(boxH * dpr * fit); renderer.setSize(W, H, false); scale = Math.min(1, Math.sqrt((touch ? 1.0e6 : 2.0e6) / (W * H))); size(); wake(); }
  const size = () => post.size(Math.round(W * scale), Math.round(H * scale), W, H);

  // ---- state ----
  let p = 0, target = 0, framed = false, dist = 70, extra = 0, need = 0, base_ = 0; // metres driven before the stop, and after it
  let hold = false, ask = 0, hand = 0, handV = 0, off = 0, yaw = 0, wob = 0, blip = [0, 0], lastGear = 0, steer = 0, entry = null, goal = null, clockT = 0, dirty = 3, running = false, last = 0, seen = 0, slow = 0, onscreen = true, visible = true, view = null, leadZ = NaN, manual = false, s = 0;
  const keys = new Set(), lines = [...document.querySelectorAll('.line')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out })), tags = [...document.querySelectorAll('.tag')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out, k: e.dataset.at })), ruler = $('.ruler'), fill = $('.ruler i'), slider = $('#steer');
  const readScroll = () => { if (framed) return; const m = root.scrollHeight - innerHeight; target = m > 0 ? clamp(scrollY / m) : 0; wake(); };
  function wake() { dirty = 3; if (!running && !manual && onscreen) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function step(dt) {
    const was = p, d = target - p; p = Math.abs(d) < 2e-5 ? target : p + d * (calm.matches ? 1 : 1 - Math.exp(-dt / (.07 * enter * (1 - exit) + 1e-6)));
    // time runs at both ends of the page and stands still in the middle, where the scroll takes over
    const run = !calm.matches || hold || keys.size ? 1 : 0, a = Q.approach(p), t0 = run * Q.hero(p) * Q.free(enter), t1 = run * Q.go(p) * (1 - ease(0, .3, exit)), flow = Math.max(t0, t1);
    if (enter === 1) entry = null; else { // the last corner behind the car; at the cut itself the drive out of it is always the same length
      if (entry === null) { entry = Math.floor((dist - C.SHIFT - Q.OPENS) / C.SECTOR) * C.SECTOR + C.SHIFT + Q.TURN_IN; } if (enter === 0) dist = entry - Q.TURN_IN + Q.OPENS; }
    if (a === 0) need = C.nextShift(dist) - dist; const stop = dist + need; if (t1 === 0 && Q.leave(p) === 0) extra = 0;
    s = p < .55 ? mix(dist, stop, a) : stop + Q.EXIT * Q.leave(p) + extra; if (enter < 1) s = mix(entry, s, Q.roll(enter));
    if (exit === 0) goal = null; else { if (goal === null || p < 1) goal = C.reaches(99 / 3.6, stop + Q.EXIT + extra); s = mix(s, goal - Q.LAST, Q.reach(exit)) + Q.LAST * Q.pull(exit); }
    const v = C.speed(s), yours = ease(.3, 1, enter) * (1 - ease(0, .4, exit)); // how much of the steering is the visitor's
    if (t0 > 0) dist += v * t0 * dt * .82; if (t1 > 0) extra += v * t1 * dt * .82;
    // hands: drag or arrow keys ask for an angle, the wheel has weight, and letting go lets it run back
    const kb = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), want = kb ? kb * .85 : hold ? ask : 0, free = yours * Math.max(1 - ease(.03, .16, p), ease(.86, .93, p));
    const n = Math.max(1, Math.ceil(dt / .006)), h = dt / n, w0 = hold || kb ? 17 : 10; for (let i = 0; i < n; i++) { handV += ((want - hand) * w0 * w0 - handV * 2 * w0 * .82) * h; hand += handV * h; }
    if (Math.abs(hand - want) < 1e-4 && Math.abs(handV) < 1e-3) { hand = want; handV = 0; }
    const driving = hold || kb; const auto = C.wheelAngle(C.driven(s)), line = C.line(s);
    if (flow > 0) { const k = Math.tan(hand * free / C.RATIO) / C.BASE; yaw += (v * k * .8 - yaw * (driving ? 1.6 : 2.6) - off * (driving ? .012 : .055)) * dt * flow; off += v * Math.sin(yaw) * dt * flow; const e = clamp(line + off, -8.6, 8.6); if (e !== line + off) { off = e - line; yaw *= .8; } }
    if (!flow) { const k = Math.exp(-Math.abs(p - was) * 30); off *= k; yaw *= k; }
    const drift = off * yours, x = Math.abs(line + drift), rough = flow * ease(5.7, 6.3, x); clockT += dt; const shake = rough * (Math.sin(s * 4.19) * .020 + Math.sin(s * 9.1) * .008); wob = mix(wob, shake, .6);
    steer = auto + hand * free + wob - yaw * .6 * free;
    const gear = p > Q.ARRIVE && p < .785 ? 2 : a > 0 && p <= Q.ARRIVE ? Math.max(3, C.gearAt(s)) : C.gearAt(s); if (lastGear && gear !== lastGear && flow > .5) blip[gear > lastGear ? 1 : 0] = 1; lastGear = gear; blip = blip.map((b) => Math.max(0, b - dt * 6));
    const moving = flow > 0 && !(calm.matches && !driving) || p !== was || p !== target || hand !== 0 || handV !== 0 || blip[0] > 0 || blip[1] > 0; dirty = moving ? 3 : Math.max(0, dirty - 1);
    // where the car is
    const c = C.centre(s), o = line + drift, [cx, , cz] = C.at(s, o - .0), slope = Math.atan((C.line(s + 1) - C.line(s - 1)) / 2), lat = v * v * C.driven(s) / 9.81, br = (C.speed(s + 3) - C.speed(s - 3)) * v / 6 / 9.81;
    view = { car: { x: cx, y: 1.22 + rough * .012 * Math.sin(s * 4.19), z: cz, h: c.h + slope + yaw + clamp(lat * .035, -.09, .09), roll: -lat * .012, pitch: -.030 + br * .010 }, dash: [gear, exit > 0 ? Math.round(v * 3.6) : Math.round(v * 3.6 / 2) * 2, clamp((v * 3.6 / [0, 80, 134, 136, 168, 203, 235][gear] - .62) / .38)] };
    const inCar = Math.max(1 - ease(.03, .2, p), ease(.84, .93, p)) * Q.settle(enter) * (1 - Q.square(exit)); lean = -clamp(lat, -2.2, 2.2) * 1.1 * inCar; sway = clamp(lat, -2.2, 2.2) * .006 * inCar;
    // what that does in the room
    turn.rotation.z = -steer; wheel.paddles[0].set(Math.max(Q.press(p), Math.sin(blip[0] * Math.PI))); wheel.paddles[1].set(Math.sin(blip[1] * Math.PI));
    const L = Q.lift(p); wheel.shade.value = mix(.22, 1, ease(1, 9, L)); wheel.front.position.set(L * .12, L * mix(-.10, -.55, portrait), L); board.lift(L, L * .12, L * mix(-.10, -.55, portrait)); const lv = Q.level(p); board.paddleRun.set(Q.paddleRun(p), Q.closed(p) ? lv : 0); board.usbRun.set(Q.usbRun(p), p > .612 ? lv : 0);
  }
  let simKey = '';
  function refresh() { // the sim's picture and the lead, redrawn only when what they show has changed
    const key = Object.values(view.car).join(); if (key !== simKey) { simKey = key; sim.draw(view.car); } drawHud(...view.dash);
    const z = turn.rotation.z; if (z === leadZ) return; leadZ = z; const rot = (X, Y, Z) => { const q = new V3(X, Y, Z); q.applyAxisAngle(new V3(0, 0, 1), z); return q; };
    lead.update([rot(3.7, 5.1, -2.1), rot(3.7, 5.55, -3.0), rot(4.0, 5.2, -5.2).lerp(new V3(4.6, 5.2, -6.0), .3), new V3(8.6, 6.4, -10.5), new V3(12.6, 3.2, -15), new V3(15.5, -7, -21)]);
  }

  const j2 = (n, k) => (n * [.7548776662, .5698402909, .8191725134, .6710436067, .5497004779, .4538][k] + .5) % 1, SAMPLES = touch ? 40 : 64;
  const takeEl = $('.take'), takeNum = $('.take b'); let taken = -1;
  function takeover() { // the page's own digits register with the ones on the display, then replace them
    const o = Q.take(exit); if (o === 0 && taken === 0) return; taken = o; takeEl.style.visibility = o > 0 ? 'visible' : 'hidden'; takeEl.style.opacity = o; if (o === 0) return;
    if (takeNum.textContent !== String(view.dash[1])) takeNum.textContent = view.dash[1]; if (o === 1) { takeNum.style.transform = ''; return; }
    const q = at.copy(digits).project(cam), size = EMCM / (2 * tan[1] * up.copy(digits).sub(cam.position).dot(fwd)) * boxH / fontPx(); takeNum.style.transform = `translate(-50%,-50%) translate(${(q.x * .5 * boxW).toFixed(2)}px,${(-q.y * .5 * boxH).toFixed(2)}px) scale(${size.toFixed(5)})`;
  }
  function draw() {
    dash.uAlone.value = Q.alone(exit); dash.uDash.value.w = 57 / 816 * (1 + (aspect < 1 ? .8 * ease(.58, .84, exit) : 0)); /* tall screens see past the display's edges */ if (Q.take(exit) === 1) { takeover(); words(); dirty = 0; post.n = SAMPLES; return; } // nothing of the room is left to draw
    const still = dirty === 0; shared.uSeed.value = 0; refresh();
    if (!still || post.n === 0) { post.n = 0; shared.sr.value = [.0085, .012]; cast(0); cast(1); aim(p); renderer.setRenderTarget(post.main); renderer.render(scene, cam); post.live({ tan, lens, seed: 0, rad: 1.7 }); }
    if (still) for (let i = 0; i < 2 && post.n < SAMPLES; i++) { const n = post.n + 1; shared.uSeed.value = j2(n, 2); shared.sr.value = [.004, .005]; cast(n & 1, (j2(n, 2) - .5) * 1.6, (j2(n, 3) - .5) * 1.6); aim(p, [j2(n, 0), j2(n, 1), j2(n, 4), j2(n, 5)]); renderer.setRenderTarget(post.fine); renderer.render(scene, cam); post.add(); if (n === SAMPLES) aim(p); }
    takeover(); const e = 1 - ease(.13, .24, p), z = ease(.80, .90, p), mid = 1 - Math.max(e, z), P = portrait > .5;
    const shade = P ? [mix(.62, .92, mid), mix(.52, .66, mid), mix(.5, .35, mid), mix(mix(1.02, 1.02, z), -.04, mid)] : [mix(.60, .82, mid), mix(.62, .60, mid), .06, mix(1.0, -.02, mid)];
    shade[0] *= ease(.4, 1, enter) * (1 - ease(0, .4, exit));
    post.print({ wAcc: still ? ease(3, 20, post.n) : 0, expo: 1.12, shadeA: shade, uLens: lens, uSeed: still ? 0 : (clockT * 7.3) % 1 }); words();
  }

  const tagPos = { switch: () => wheel.paddles[0].root.localToWorld(at.set(-8.6, 2.75, -3.3)), chip: () => board.root.localToWorld(at.set(CHIP.x, CHIP.y - 1.75, CHIP.z + .3)) };
  function words() {
    for (const { e, a, b } of lines) { const o = (a < 0 ? 1 : ease(a, a + .022, p)) * (b > 1 ? 1 : 1 - ease(b - .022, b, p)); e.style.opacity = o.toFixed(3); e.style.visibility = o > .01 ? 'visible' : 'hidden'; }
    const r = ease(.475, .50, p) * (1 - ease(.75, .77, p)); ruler.style.opacity = r; ruler.style.visibility = r > .01 ? 'visible' : 'hidden'; fill.style.transform = `scaleX(${Q.clock(p).toFixed(4)})`;
    for (const { e, a, b, k } of tags) { const o = ease(a, a + .015, p) * (1 - ease(b - .015, b, p)); e.style.visibility = o > .01 ? 'visible' : 'hidden'; if (o <= .01) continue; e.style.opacity = o; const q = tagPos[k]().clone().project(cam); e.style.transform = `translate(${((q.x * .5 + .5) * boxW).toFixed(1)}px,${((.5 - q.y * .5) * boxH).toFixed(1)}px)`; }
  }

  function frame(now) { if (manual || !onscreen) { running = false; return; } const ms = now - last, dt = Math.min(.05, ms / 1000) || .016; last = now; step(dt);
    if (visible || dirty < 2) draw(); // out of sight the clocks keep going, and only the pictures of a settled wheel are drawn
    if (visible && dirty && ++seen > 20 && ms < 200) { slow = mix(slow || ms, ms, .06); if (seen > 60 && slow > 24 && scale * Math.sqrt(W * H) > 620) { scale *= .82; seen = 0; slow = 0; size(); } }
    if (dirty > 0 || post.n < SAMPLES) requestAnimationFrame(frame); else running = false; }

  // ---- hands on ----
  const stage = $('.stage'); let sx = 0, sy = 0, id = -1, pend = false; const grab = (e) => { hold = true; stage.setPointerCapture(e.pointerId); stage.classList.add('held'); };
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; pend = true; ask = 0; if (e.pointerType === 'mouse') grab(e); wake(); });
  stage.addEventListener('pointermove', (e) => { if (e.pointerId !== id || !pend) return; const dx = e.clientX - sx; if (!hold && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(e.clientY - sy)) grab(e); if (hold) { ask = clamp(dx / Math.min(boxW * .42, 420) * 1.5, -1.6, 1.6); wake(); } });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, (e) => { if (t === 'lostpointercapture' && e.target !== stage) return; /* a touch handing over from the canvas */ hold = pend = false; ask = 0; stage.classList.remove('held'); wake(); });
  const arrow = (e) => e.key === 'ArrowLeft' || e.key === 'ArrowRight';
  addEventListener('keydown', (e) => { if (!arrow(e) || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); keys.add(e.key); slider.setAttribute('aria-valuetext', e.key === 'ArrowLeft' ? 'steering left' : 'steering right'); wake(); });
  addEventListener('keyup', (e) => { if (arrow(e)) { keys.delete(e.key); slider.setAttribute('aria-valuetext', 'straight'); wake(); } }); addEventListener('blur', () => { keys.clear(); hold = pend = false; });
  slider.addEventListener('input', () => { ask = slider.value / 100 * 1.2; hold = true; wake(); }); slider.addEventListener('change', () => { slider.value = 0; hold = false; ask = 0; wake(); });

  // ---- inside the portfolio, the parent supplies the progress ----
  addEventListener('message', (e) => { if (e.origin !== location.origin || e.source !== parent || parent === window) return;
    if (e.data?.type === 'portfolio:visibility') { visible = e.data.visible !== false; return; }
    if (e.data?.type === 'portfolio:transition') { const g = (v, d) => calm.matches || !Number.isFinite(v) ? d : clamp(v), a = g(e.data.enter, 1), b = g(e.data.exit, 0); if (a !== enter || b !== exit) { enter = a; exit = b; wake(); } return; }
    if (e.data?.type !== 'portfolio:progress' || !Number.isFinite(e.data.progress)) return; const to = clamp(e.data.progress); if (framed && to === target) return; // nothing new to show
    if (!framed) { framed = true; root.classList.add('framed'); scrollTo(0, 0); resize(); } target = to; wake(); });
  addEventListener('scroll', readScroll, { passive: true }); addEventListener('resize', () => { resize(); readScroll(); }); calm.addEventListener('change', wake);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); }); new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; if (onscreen) wake(); }).observe(stage);
  canvas.addEventListener('webglcontextlost', () => root.classList.add('still'));
  resize(); readScroll(); p = target; step(.016); draw(); root.classList.add('ready'); if (parent !== window) parent.postMessage({ type: 'portfolio:ready' }, location.origin);

  // for the capture and check scripts
  window.wheel = { get p() { return p; }, get n() { return post.n; }, get state() { return { p, s, steer, off, yaw, hand, gear: lastGear, kmh: view.dash[1], enter, exit, dirty, scale, slow, W, H, framed, lift: Q.lift(p) }; }, hold(on = true) { manual = on; if (!on) wake(); }, tick(dt) { step(dt); draw(); }, set(o) { if ('p' in o) p = target = o.p; if ('dist' in o) { dist = o.dist; need = C.nextShift(dist) - dist; extra = 0; } }, rest(n = SAMPLES) { step(0); dirty = 0; post.n = 0; n = Math.min(n, SAMPLES); while (post.n < n) draw(); }, sim, scene, cam, renderer, paths, shared, post, Q };
}
start().catch((e) => { console.error(e); root.classList.remove('js'); root.classList.add('still'); });
