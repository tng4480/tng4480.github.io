import * as THREE from '../../vendor/three.module.min.js';
import { shared, setTaps, material, dewTile } from './shade.js';
import { rng, V, clamp, ease, mix, turn } from './geo.js';
import { buildBike, clearPhase, R, AXLE, BB } from './bike.js';
import { buildLock, buildCable, hangPoint, clampGeo } from './lock.js';
import { buildPlace, buildPhones } from './place.js';
import { Post } from './post.js';
import { track, WIDE, TALL, light, opened, travel, stand, share, waiting, atNight, drawn, ride, follow, JOIN } from './score.js';

const $ = (q) => document.querySelector(q), doc = document.documentElement; doc.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
let framed = null; // progress from a parent page, once it has sent any
let leaving = 0; // 0..1 through the outgoing half of the cut into the sim wheel
let visible = true; // whether the parent page is showing this chapter
const early = (e) => { if (e.source !== parent || parent === window || e.origin !== location.origin) return; if (e.data?.type === 'portfolio:visibility') { visible = e.data.visible !== false; return; }
  if (e.data?.type === 'portfolio:transition') { const to = calm.matches || !Number.isFinite(e.data.exit) ? 0 : clamp(e.data.exit); if (to !== leaving) { leaving = to; wakeUp?.(); } return; }
  if (e.data?.type !== 'portfolio:progress' || !isFinite(e.data.progress)) return; const to = clamp(+e.data.progress); if (to === framed) return; framed = to; /* only news is worth waking for */ doc.classList.add('framed'); wakeUp?.(); };
let wakeUp = null; addEventListener('message', early); if (parent !== window) doc.classList.add('framed');

// ---- words, independent of WebGL
const lines = [...document.querySelectorAll('.line')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out, o: -1 }));
const words = (p) => { for (const l of lines) { const o = Math.round((l.a < 0 ? 1 : ease(l.a, l.a + .022, p)) * (1 - ease(l.b - .022, l.b, p)) * 200) / 200; if (o === l.o) continue; l.o = o; l.e.style.opacity = o; l.e.style.visibility = o > .02 ? 'visible' : 'hidden'; } };

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };

async function start() {
  const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); addEventListener('pagehide', (e) => { if (!e.persisted) renderer.forceContextLoss(); }); // hand the memory back at once
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 1); setTaps(touch ? 6 : 8);
  await document.fonts.load('600 40px "Instrument Sans"');
  shared.uTile.value = await dewTile(rng(41), breathe); const maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy()); shared.uTile.value.anisotropy = maxA;

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .015, 80), post = new Post(renderer);
  await breathe(); const place = buildPlace(); await breathe(); const bike = await buildBike(); await breathe(); const lock = buildLock(bike.M), phones = buildPhones(); await breathe(); scene.add(place.root, bike.root, phones.root);
  const cable = buildCable(), bracket = new THREE.Mesh(clampGeo(), bike.M.black), hang = hangPoint(), phase = clearPhase(cable.crossing); bike.root.add(lock.root, cable.root, bracket);
  const dropM = material('DROP'), drop = new THREE.Mesh(turn(Array.from({ length: 41 }, (_, i) => { const t = i / 40 * Math.PI, y = -Math.cos(t); return [Math.max(.00001, Math.sin(t) * (1 - .22 * ease(-.1, 1, y))), y > 0 ? y * 1.22 : y]; }), 72), dropM); drop.userData.noCast = true; drop.frustumCulled = false; bike.root.add(drop);
  // phones lean back on the upper tread
  const BLOCK = V(.045, 0, .47); place.block.position.copy(BLOCK); phones.phones.forEach(({ g }, i) => { g.position.set(BLOCK.x + (i ? .052 : -.052), .3985 + phones.H / 2 * Math.cos(.26) , BLOCK.z + .010); g.rotation.set(-.26, i ? -.10 : .10, 0, 'YXZ'); });
  scene.traverse((o) => { if (o.isMesh && !o.userData.noCast) o.layers.enable(1); if (o.isMesh && !o.userData.floor) o.layers.enable(2); });

  place.root.traverse((o) => { o.renderOrder = o.userData.floor ? 2 : 1; }); place.block.traverse((o) => { o.renderOrder = -2; }); phones.root.traverse((o) => { o.renderOrder = -3; }); lock.root.traverse((o) => { o.renderOrder = -1; }); // near things first, so hidden stone is never shaded

  // ---- sun shadow
  const SM = touch ? 1536 : 2048, dOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), sT = new THREE.WebGLRenderTarget(SM, SM), sC = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 9); sT.depthTexture = new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType); sT.depthTexture.compareFunction = THREE.LessEqualCompare; sT.depthTexture.minFilter = sT.depthTexture.magFilter = THREE.LinearFilter; sC.layers.set(1); shared.uShadow.value = sT.depthTexture;
  const sv = V(0, 0), tmp = V(0, 0);
  function shadow(c, ext, jx = 0, jy = 0) { sv.copy(shared.uSun.value); tmp.set(-sv.z, 0, sv.x).normalize(); sv.addScaledVector(tmp, jx * .012); sv.y += jy * .012; sC.left = sC.bottom = -ext; sC.right = sC.top = ext; sC.position.copy(c).addScaledVector(sv.normalize(), 4.5); sC.lookAt(c); sC.updateMatrixWorld(); sC.updateProjectionMatrix(); shared.uSM.value.multiplyMatrices(sC.projectionMatrix, sC.matrixWorldInverse); shared.uSB.value = ext * .0028 + .0002; scene.overrideMaterial = dOnly; renderer.setRenderTarget(sT); renderer.render(scene, sC); scene.overrideMaterial = null; }

  // ---- every program, built in parallel before anything needs it
  { const cover = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1); cover.add(new THREE.Mesh(g, dOnly), new THREE.InstancedMesh(g, dOnly, 1));
    renderer.setRenderTarget(sT); const jobs = [scene, cover, post.warm].map((o) => renderer.compileAsync(o, cam));
    renderer.setRenderTarget(null); post.mesh.material = post.mPrint; jobs.push(renderer.compileAsync(post.scene, post.cam)); await Promise.all(jobs); g.dispose(); }

  // ---- camera
  const paths = [track(WIDE), track(TALL)], q = { p: V(0, 0), l: V(0, 0), f: V(0, 0), h: .2, a: .01, r: 0 }, fwd = V(0, 0), right = V(0, 0), up = V(0, 0); let W = 1, H = 1, asp = 1, tall = 0, focus = 1, over = null;
  function pose(p, x) { const a = Array.from(paths[0](p)), b = paths[1](p), m = over || a.map((v, i) => mix(v, b[i], tall)); q.p.set(m[0] + x, m[1], m[2]); q.l.set(m[3] + x, m[4], m[5]); q.f.set(m[6] + x, m[7], m[8]); q.h = m[9] * (tall < .5 ? Math.max(1, 1.5 / asp) : 1); q.a = m[10]; q.r = m[11];
    if (over || !leaving) return;
    // Ease back alongside the bicycle. Let it overtake as the mirror lifts.
    const u = follow(leaving), lead = JOIN.pass * ease(.61,1,leaving);
    q.p.lerp(tmp.set(x+.26-lead,.40,JOIN.distance),u);
    q.l.lerp(tmp.set(x+.35-lead,.37,0),u);
    q.f.lerp(tmp,u);
    q.h = mix(q.h, .48 / Math.min(asp,1.65),u);
    q.a = mix(q.a,.003,u); q.r *= 1-u;
  }
  function aim(jx, jy, lx, ly, flip, w, h) { const s = flip ? -1 : 1; cam.position.set(q.p.x, q.p.y * s, q.p.z); cam.up.set(Math.sin(q.r) * s, Math.cos(q.r), 0); tmp.set(q.l.x, q.l.y * s, q.l.z); cam.lookAt(tmp); cam.updateMatrixWorld(); fwd.set(0, 0, -1).transformDirection(cam.matrixWorld); right.set(1, 0, 0).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    focus = Math.max(.03, tmp.set(q.f.x, q.f.y * s, q.f.z).sub(cam.position).dot(fwd)); cam.fov = 2 * Math.atan(q.h) * 180 / Math.PI; cam.aspect = asp; cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements, dx = lx * q.a, dy = ly * q.a * s; cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld(); e[8] += -e[0] * dx / focus + jx * 2 / w; e[9] += -e[5] * dy / focus + jy * 2 / h * s; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); shared.uFocus.value.set(e[5] * q.a, 1 / focus, 0); shared.uFwd.value.copy(fwd); }

  // ---- size
  let cw = 0, ch = 0, scale = 1, mirror = null;
  const live = () => post.live(W * scale, H * scale);
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (Math.abs(w - cw) < 1 && Math.abs(h - ch) < 1)) return; cw = w; ch = h; asp = w / h; tall = 1 - ease(.8, 1.15, asp); const d = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt((touch ? 1.7e6 : 3.6e6) / (w * h * d * d))); W = Math.round(w * d * k); H = Math.round(h * d * k); renderer.setSize(W, H, false); post.full(W, H); scale = Math.min(scale, Math.sqrt((touch ? .85e6 : 1.05e6) / (W * H)), 1); live(); mirror?.dispose(); mirror = new THREE.WebGLRenderTarget(Math.round(W * Math.min(.5, 640 / W)), Math.round(H * Math.min(.5, 640 / W)), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); wake(); }

  // ---- state
  const S = { p: 0, want: 0, x: 0, dx: 0, press: null, u: 0, w: 0, quiver: 0, nq: 3 }; let dirty = 3, running = false, booted = false, last = 0, manual = false, slow = 0, seen = 0, expo = 1, timer = 0;
  const read = () => { if (framed !== null) S.want = framed; else if (!doc.classList.contains('framed')) { const m = doc.scrollHeight - innerHeight; S.want = m > 0 ? clamp(scrollY / m) : 0; } wake(); };
  const wake = () => { dirty = 3; if (booted && !running && !manual) { running = true; last = performance.now(); requestAnimationFrame(loop); } }; wakeUp = read;
  const inReach = () => S.p > .542 && S.p < .739;
  const btn = $('#release'); let label = '';

  function step(dt) {
    const d = S.want - S.p, was = S.p; S.p = Math.abs(d) < 2e-5 ? S.want : S.p + d * (calm.matches ? 1 : 1 - Math.exp(-dt / (.07 * (1 - leaving) + 1e-6))); const p = S.p;
    if (!inReach()) S.press = null; const goal = S.press ?? opened(p);
    // Only a tap needs a clock. The scroll timeline already eases in both directions.
    S.u = S.press === null || calm.matches ? goal : Math.max(opened(p), Math.min(1, S.u + dt * 1.15));
    const wg = drawn(p);
    S.w = wg;
    const x = travel(p) + ride(leaving);
    S.dx = x - S.x; S.x = x;
    if (S.quiver > 0) S.quiver = Math.max(0, S.quiver - dt);
    const busy = S.p !== was || S.p !== S.want || Math.abs(goal - S.u) > 1e-4 || S.quiver > 0; dirty = busy ? 3 : Math.max(0, dirty - 1);
    const on = S.press !== null ? S.press > .5 : opened(p) > .3, t = on ? 'Unlocked' : 'Unlock'; if (t !== label) { label = t; btn.textContent = t; btn.setAttribute('aria-disabled', on); } doc.classList.toggle('pick', inReach());
    words(p);
  }
  function put(x) { // everything that moves, at bike position x
    bike.root.position.x = x; shared.uBike.value = x; const a = -x / R; bike.rear.rotation.z = phase.a + a; bike.front.rotation.z = a; bike.crank.rotation.z = -.5 + a * .4285; for (const s of [1, -1]) bike.crank.userData[s].rotation.z = -bike.crank.rotation.z;
    bike.stand.rotation.z = -stand(S.p) * 1.45; lock.set(S.u); cable.set(S.u, S.w);
    const [pr, sh, got] = share(S.p); const unlocked = S.u >= .15 && S.p < .75 ? 1 : 0; phones.draw(0, `${pr}|${sh}|${unlocked}`); phones.draw(1, `${got}|${S.u > .01 && S.u < .15 ? 1 : 0}|${unlocked}`); const near = S.p > .415 && S.p < .75; place.block.visible = phones.root.visible = near;
    const w = waiting(S.p), dr = drop; dr.visible = atNight(S.p) && S.u <= 0; if (dr.visible) { const k = mix(.0004, .0034, Math.pow(w, .6)), s = S.quiver > 0 ? Math.sin(S.quiver * 42) * Math.exp(-(1 - S.quiver) * 4.2) * .16 : 0; dr.scale.set(k * (1 - s * .5), k * (1 - s * .5), k * (1 + s)); dr.rotation.x = -Math.PI / 2; const top = 1.16 * k * (1 + s) - .0007 * w; dr.position.set(hang.x, hang.y - top + .0002, hang.z); dropM.uniforms.uC.value.set(hang.x + x, dr.position.y, hang.z); dropM.uniforms.uRad.value = k; }
    scene.updateMatrixWorld();
  }
  const wet = (p) => over || p < .255 || (p > .415 && p < .64) || p > .74; // the lens is too close to the lock for the ground to matter
  function shot(to, jx = 0, jy = 0, lx = 0, ly = 0, sx = 0, sy = 0, w = to.width, h = to.height, cast = true) {
    if (cast) { const d = q.p.distanceTo(q.f), ext = clamp(d * q.h * Math.max(1, asp) * 1.9, .16, 1.7); tmp.copy(q.f); if (ext > 1.1) tmp.set(S.x + .5, .5, 0); shadow(tmp.clone(), ext, sx, sy); shared.uSR.value = to === post.one ? .0012 : .0022; }
    const low = q.p.y - q.h * 1.3 * 3 < .3 || q.l.y < .5; place.floor.visible = true;
    if (cast && wet(S.p)) { aim(jx, jy, lx, ly, true, w, h); shared.uClip.value = 1; cam.layers.set(2); renderer.setRenderTarget(mirror); renderer.render(scene, cam); shared.uClip.value = 0; }
    shared.uMirror.value = mirror.texture; shared.uRes.value.set(w, h); aim(jx, jy, lx, ly, false, w, h); cam.layers.set(0); shared.uFocus.value.z = sx * .5 + .5; renderer.setRenderTarget(to); renderer.render(scene, cam); shared.uMirror.value = null;
  }
  const N = touch ? 72 : 144, r2 = (n, k) => (n * [.7548776662, .5698402909, .8191725134, .6710436067, .5497004779, .4538][k] + .5) % 1;
  function draw(ms = 0) {
    expo = light(S.p); pose(S.p, S.x); const still = dirty === 0;
    if (!still) { post.n = 0; const turnBy = Math.abs(S.dx) / R, n = Math.round(clamp(turnBy / .035, 1, touch ? 2 : 3)), x = S.x; put(x); if (n === 1) { shot(post.main); post.lens(post.main); } else { for (let i = 0; i < n; i++) { const xi = x - S.dx * .5 * (i / n); put(xi); pose(S.p, xi); shot(post.main, 0, 0, 0, 0, 0, 0, post.w, post.h, i === 0); post.mix(i + 1); } S.x = x; post.lens(post.m1); }
      if (ms && visible && ++seen > 12) { slow = mix(slow || ms, ms, .1); if (seen > 34 && slow > 21 && scale > .42) { scale *= .82; seen = 0; slow = 0; live(); } } }
    else if (post.n < N) { if (post.n === 0) { put(S.x); } const n = post.n + 1, a = Math.sqrt(r2(n, 0)), t = 6.28318 * r2(n, 1); shot(post.one, r2(n, 4) - .5, r2(n, 5) - .5, a * Math.cos(t), a * Math.sin(t), r2(n, 2) * 2 - 1, r2(n, 3) * 2 - 1); post.add(); }
    post.print({ wS: still ? ease(4, 22, post.n) : 0, expo, flag: flagAt(S.p, 1 - ease(0, .4, leaving)), aspect: [asp, 1] });
  }
  const flagAt = (p, k) => { const o = 1 - ease(.06, .15, p); return tall > .5 ? [.4, mix(.02, .90, o), mix(mix(.86, .93, ease(.25, .30, p)*(1-ease(.39,.425,p))), .12, o), mix(.40, .42, o)].map((v, i) => i === 2 ? v * k : v) : [mix(.12, .12, o), mix(.02, .86, o), mix(mix(.80, .92, ease(.25, .30, p)*(1-ease(.39,.425,p))), .15, o), mix(.62, .62, o)].map((v, i) => i === 2 ? v * k : v); };
  function loop(now) { if (manual) { running = false; return; } const ms = now - last, dt = Math.min(.05, ms / 1000) || .016; last = now; step(dt); if (visible || dirty < 2 || wet(S.p)) draw(ms); /* out of sight the clocks keep going; drawn are the settled picture, and the wet ground, whose last reflection stays on in the close-ups */ if (dirty > 0 || post.n < N) requestAnimationFrame(loop); else { running = false; rest(); } }
  // Like the lock: asleep, except for a moment every few seconds.
  function rest() { clearTimeout(timer); if (atNight(S.p) && !calm.matches && !document.hidden) timer = setTimeout(() => { if (!visible) return rest(); if (atNight(S.p) && !running) { S.quiver = 1; wake(); } }, 3800); }

  // ---- hands
  const unlock = () => { if (!inReach()) return; S.press = 1; wake(); };
  btn.addEventListener('click', unlock); let dn = null; canvas.addEventListener('pointerdown', (e) => { dn = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', (e) => { if (dn && inReach() && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 8) unlock(); dn = null; });
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', () => { resize(); read(); }); new ResizeObserver(resize).observe(canvas); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  canvas.addEventListener('webglcontextlost', () => { doc.classList.add('still'); manual = true; });

  resize(); for (const p of [.35, .52]) { await new Promise((f) => setTimeout(f)); S.p = p; S.x = travel(p); put(S.x); pose(p, S.x); shot(post.main); } post.lens(post.main); // compile and upload everything before it is needed
  booted = true; read(); S.p = S.want; S.x = travel(S.p) + ride(leaving); S.u = opened(S.p); S.w = drawn(S.p); step(.016); draw(); doc.classList.add('ready');
  window.qb = { S, q, lock, cable, bike, phase, shared, scene, post, renderer, get n() { return post.n; }, N, get slow() { return slow; }, get scale() { return scale; }, set cam(v) { over = v; wake(); }, hold(v = true) { manual = v; if (!v) wake(); }, tick(dt) { step(dt); draw(); }, jump(p) { S.want = S.p = p; S.x = travel(p) + ride(leaving); S.u = opened(p); S.w = drawn(p); wake(); }, get exit() { return leaving; }, get cam() { return cam; } };
}
start().catch((e) => { console.error(e); doc.classList.remove('js'); doc.classList.add('still'); });
