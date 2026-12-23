import { THREE, V3, shared, setTaps, clamp01, mix, ease } from './kit.js';
import { buildCooler } from './cooler.js';
import { buildBoard } from './board.js';
import { buildMemory } from './memory.js';
import { buildMonitor, pixelAt, AT } from './monitor.js';
import { Post } from './post.js';
import { MODELS, PER_STICK, fit, LABEL } from './fit.js';
import * as S from './shaders.js';
import { poseIn, poseOut, fly, buildShaft, measure, overlay, writing } from './joins.js';
import { track, LANDSCAPE, PORTRAIT, OUT, VEIL, VEIL_P, END, CUT } from './score.js';

const $ = (q) => document.querySelector(q), root = document.documentElement;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };
const nextFrame = () => new Promise((f) => { requestAnimationFrame(f); setTimeout(f, 50); });

async function start() {
  await Promise.all([document.fonts.load('500 40px "Instrument Sans"'), document.fonts.load('400 40px "Literata"')]);
  const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  addEventListener('pagehide', (e) => { if (!e.persisted) renderer.forceContextLoss(); }); // hand the memory back at once
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(0x9a9a98, 0); renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); setTaps(touch ? 8 : 12);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 600), post = new Post(renderer), live = new Post(renderer); // post: at rest, live: in motion
  await breathe(); const cooler = buildCooler(); await breathe(); const board = buildBoard(!touch); await breathe(); const memory = buildMemory(); await breathe(); const monitor = buildMonitor(); await breathe(); const shaft = buildShaft(S.vertex, S.common.replace('precision highp float;', 'precision highp float;\n#define TAPS 1\n')); scene.add(cooler, board, memory.root, monitor.root, shaft);
  scene.traverse((o) => { if (o.isMesh && o.castShadow) o.layers.enable(1); });
  memory.root.traverse((o) => { if (o.isMesh) o.layers.enable(2); }); // moving parts stay out of the baked sky

  // ---- light ----
  const wc = shared.wc.value.set(-12, 40, 46), aimAt = new V3(3, 4, 3), n = new V3().subVectors(aimAt, wc).normalize();
  shared.wu.value.crossVectors(new V3(0, 1, 0), n).normalize().negate(); shared.wv.value.crossVectors(n, shared.wu.value).normalize(); if (shared.wv.value.y < 0) shared.wv.value.negate();
  shared.wh.value.set(19, 15); shared.wL.value.set(3.2, 3.25, 3.35); shared.sunD.value.set(-.27, .56, .72).normalize(); shared.sunL.value.set(2.9, 2.55, 2.05);

  const SM = touch ? 1024 : 2048, depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const maps = [SM, SM, 1024].map((z) => { const t = new THREE.WebGLRenderTarget(z, z, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(z, z, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 140); c.layers.set(1); return { t, c }; });
  shared.s0.value = maps[0].t.depthTexture; shared.s1.value = maps[1].t.depthTexture; shared.s2.value = maps[2].t.depthTexture;
  const region = { c: new V3(4, 5, 3), r: 22 }, dir = new V3();
  function cast(i, d) {
    const { t, c } = maps[i], r = region.r; c.left = c.bottom = -r; c.right = c.top = r; c.position.copy(region.c).addScaledVector(d, 70); c.up.set(0, Math.abs(d.y) > .95 ? 0 : 1, Math.abs(d.y) > .95 ? 1 : 0); c.lookAt(region.c); c.updateMatrixWorld(); c.updateProjectionMatrix();
    shared.sm.value[i].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); scene.overrideMaterial = depthOnly; renderer.setRenderTarget(t); renderer.clear(); renderer.render(scene, c); scene.overrideMaterial = null;
  }
  const keyDir = (a = 0, b = 0) => dir.copy(wc).addScaledVector(shared.wu.value, a * shared.wh.value.x).addScaledVector(shared.wv.value, b * shared.wh.value.y).sub(region.c).normalize();
  const sunDir = (a = 0, b = 0) => dir.copy(shared.sunD.value).addScaledVector(shared.wu.value, a * .02).addScaledVector(shared.wv.value, b * .02).normalize();
  const skyDir = (a, b) => { const y = a, r = Math.sqrt(1 - y * y); return dir.set(r * Math.cos(b * 6.2832), y, r * Math.sin(b * 6.2832)); };

  { // every program in parallel, while the hero photograph stands in
    const cover = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1); cover.add(new THREE.Mesh(g, depthOnly), new THREE.InstancedMesh(g, depthOnly, 1));
    renderer.setRenderTarget(maps[0].t); const jobs = [scene, cover, post.warm].map((o) => renderer.compileAsync(o, cam));
    renderer.setRenderTarget(null); live.mesh.material = live.mPrint; jobs.push(renderer.compileAsync(live.scene, live.cam)); await Promise.all(jobs); g.dispose();
  }

  // Sky visibility around the still parts, baked once into a small grid.
  const vol = post.target(576, 360); { const K = 72; memory.root.visible = false; renderer.setRenderTarget(vol); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; region.c.set(7, 5, 3); region.r = 27;
    for (let k = 0; k < K; k++) { const d = skyDir((k + .5) / K, k * .618034).clone(); renderer.autoClear = true; cast(2, d); renderer.autoClear = false; post.pass(post.mBake, { s: maps[2].t.depthTexture, m: shared.sm.value[2], d: d.toArray(), k: 1 / K }, vol); if (k % 12 === 11) await nextFrame(); }
    renderer.autoClear = true; memory.root.visible = true; } shared.vol.value = vol.texture;

  // ---- camera ----
  const pose = { p: new V3(), l: new V3(), f: new V3(), w: .5, a: .05, r: 0 }, fwd = new V3(), right = new V3(), up = new V3(), paths = [track(LANDSCAPE), track(PORTRAIT)], outT = track(OUT), veils = [track(VEIL), track(VEIL_P)];
  let W = 1, H = 1, boxW = 0, boxH = 0, aspect = 1, scale = 1, portrait = 0;
  const RED_PX = pixelAt(800 + 1 / 6, 178.3);
  function poseAt(s) { if (enter < 1) return poseIn(enter, portrait, pose, aspect); const o = shotAt(s); pose.u = null; return exit > 0 ? poseOut(exit, o) : o; }
  function shotAt(s) {
    const o = pose;
    if (s < CUT) { const a = paths[0](s), b = paths[1](s), m = a.map((x, i) => mix(x, b[i], portrait)); o.p.set(m[0], m[1], m[2]); o.l.set(m[3], m[4], m[5]); o.f.set(m[6], m[7], m[8]); o.w = m[9]; o.a = m[10]; o.r = m[11]; return o; }
    const d = Math.exp(outT(s)[0]), k = ease(0, 1, clamp01(d / 84)), z = clamp01(d / 84) ** .8, fx = mix(AT[0] - 1, AT[0] - 14.2, portrait), fy = mix(AT[1] - 7.5, AT[1] - 9, portrait);
    o.w = mix(.36, mix(.44, .268, portrait), z); o.l.set(mix(RED_PX[0], fx, k), mix(RED_PX[1], fy, k), AT[2]); o.p.copy(o.l); o.p.z += d * mix(1, mix(1, .84, portrait), z); o.p.y += 3 * k; o.p.x += mix(3, 1, portrait) * k; o.f.set(o.l.x, o.l.y, AT[2]); o.a = Math.min(.34, d * .012); o.r = 0; return o;
  }
  function aim(q, jx = 0, jy = 0, lx = 0, ly = 0, w = W, h = H) {
    cam.position.copy(q.p); if (q.u) cam.up.copy(q.u); else cam.up.set(Math.sin(q.r), Math.cos(q.r), 0); cam.lookAt(q.l); cam.updateMatrixWorld();
    fwd.set(0, 0, -1).transformDirection(cam.matrixWorld); right.set(1, 0, 0).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    const focus = Math.max(.002, new V3().subVectors(q.f, q.p).dot(fwd)), tanV = q.w / Math.min(aspect, 2);
    cam.near = Math.min(.2, focus * .25); cam.far = focus < 1 ? 160 : 500; cam.fov = 2 * Math.atan(tanV) * 180 / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix();
    const e = cam.projectionMatrix.elements, dx = lx * q.a, dy = ly * q.a;
    cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld();
    e[8] += -e[0] * dx / focus + jx * 2 / w; e[9] += -e[5] * dy / focus + jy * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    shared.uFocus.value.set(e[5] * q.a, 1 / focus, 0); shared.uFwd.value.copy(fwd);
  }
  const r2 = (n, k) => (n * [.7548776662466927, .5698402909980532, .8191725133961645, .6710436067037893, .5497004779019703, .4538, .3247179572, .2207440846][k] + .5) % 1;
  function sample(q, n) { // one lens position, one spot on the window, one direction of sky
    const rad = Math.sqrt(r2(n, 0)), th = 2 * Math.PI * r2(n, 1), a = r2(n, 2) * 2 - 1, b = r2(n, 3) * 2 - 1;
    if (s < CUT) { if (n & 1) cast(0, keyDir(a * .95, b * .95)); else cast(1, sunDir(a, b)); shared.skyD.value.copy(skyDir(r2(n, 6), r2(n, 7))); cast(2, dir.clone()); shared.still.value = 1; }
    aim(q, r2(n, 4) - .5, r2(n, 5) - .5, rad * Math.cos(th), rad * Math.sin(th)); shared.uFocus.value.z = r2(n, 2);
  }
  function shadows() { cast(0, keyDir()); cast(1, sunDir()); }

  // ---- layout ----
  function resize(force) {
    const b = canvas.getBoundingClientRect(), w = b.width, h = b.height; if (!w || !h || (!force && Math.abs(w - boxW) < 1 && Math.abs(h - boxH) < 1)) return;
    boxW = w; boxH = h; aspect = w / h; portrait = aspect < .95 ? 1 : 0; root.classList.toggle('tall', !!portrait); monitor.compose(measure(w, h, shotAt(END).w));
    const cap = touch ? 1.8e6 : 3.4e6, dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(cap / (w * h * dpr * dpr)));
    W = Math.round(w * dpr * k); H = Math.round(h * dpr * k); renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H, false); scale = Math.min(1, Math.sqrt((touch ? .9e6 : 1.4e6) / (W * H))); sizeLive(); wake();
  }
  const sizeLive = () => live.size(Math.round(W * scale), Math.round(H * scale), true);

  // ---- memory: scroll tells one story; touching a control hands it to the visitor ----
  const form = $('#fit'), slider = $('#ram'), out = $('#ramOut'), say = $('#say'), list = $('#models');
  MODELS.forEach((m, i) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="model" value="${i}"><span class="n"></span><span class="g"></span><span class="v"></span>`; l.children[1].textContent = m.name; l.children[2].textContent = m.need.toFixed(1) + ' GB'; list.append(l); });
  let enter = 1, exit = 0, told_ = null, cast_ = false; // the joins with the chapters either side, and the model chosen in the one before
  const DEF = 2; let base = DEF, user = null, seats = 1; const N = 24, drop = new Array(N).fill(0); let need = MODELS[DEF].need, model = DEF, ram = 8;
  const plates = (m) => Math.ceil(m - .001), auto = (s) => ({ seats: 1 + clamp01((s - 1.78) / .30), drop: clamp01((s - .82) / .50) * (plates(MODELS[base].need) + 1.2) });
  const pick = () => { if (!user) user = { ram, model }; };
  slider.addEventListener('input', () => { pick(); user.ram = slider.value * PER_STICK; wake(); });
  list.addEventListener('change', (e) => { pick(); user.model = +e.target.value; wake(); });
  let told = '';
  function tell() {
    const m = MODELS[model], f = fit(m.need, ram), key = ram + '/' + model; if (key === told) return; told = key;
    slider.value = ram / PER_STICK; slider.setAttribute('aria-valuetext', ram + ' gigabytes'); out.textContent = ram + ' GB';
    list.querySelectorAll('label').forEach((l, i) => { const v = fit(MODELS[i].need, ram); l.className = v; l.children[0].checked = i === model; l.children[3].textContent = LABEL[v]; });
    const over = m.need - ram; say.textContent = f === 'large' ? (over > 0 ? `${m.name} needs ${over.toFixed(1)} GB more than you have.` : `${m.name} leaves too little for everything else.`) : `${m.name} takes ${m.need.toFixed(1)} GB and leaves ${(ram - m.need).toFixed(1)} GB for everything else.`;
  }
  const running = () => { let m = MODELS[model]; if (fit(m.need, ram) === 'large') m = MODELS.filter((q) => fit(q.need, ram) !== 'large').at(-1); return m; };

  // ---- time ----
  let s = 0, target = 0, dirty = 3, last = 0, going = false, slow = 0, seen = 0, framed = false, joined = false, manual = false, visible = true, heard = null;
  const held = [0, 1.62, 2.3, 3.74, 4], quiet = (x) => (calm.matches ? held[[.7, 1.75, 2.75, 3.8].filter((e) => x > e).length] : x); // reduced motion: five stills instead of a flight
  const go = (p) => { target = quiet(clamp01(p) * END); wake(); };
  const readScroll = () => { if (framed) return; const m = root.scrollHeight - innerHeight; go(m > 0 ? scrollY / m : 0); };
  const wake = () => { dirty = 3; if (!going) { going = true; last = performance.now(); requestAnimationFrame(frame); } };
  const lines = [...document.querySelectorAll('.line')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out }));
  function words() { for (const { e, a, b } of lines) { const o = ease(a, a + .16, s) * (1 - ease(b - .16, b, s)) * (enter < 1 ? ease(.86, 1, enter) : 1 - ease(0, .1, exit)); e.style.opacity = o.toFixed(3); e.style.visibility = o > .01 ? 'visible' : 'hidden'; e.inert = o < .5; e.style.transform = calm.matches ? '' : `translateY(${((1 - ease(a, a + .24, s)) * 16 - ease(b - .22, b, s) * 16).toFixed(2)}px)`; } }
  const SAMPLES = touch ? 64 : 160;
  function frame(now) { if (manual) { going = false; return; } const dt = Math.min(.05, (now - last) / 1000) || .016; last = now; step(dt); if (visible || dirty < 2) draw(dt * 1000); /* out of sight the clocks keep going, and only the pictures of a settled scene are drawn */ if (dirty > 0 || post.n < SAMPLES) requestAnimationFrame(frame); else going = false; }
  const toward = (x, y, d) => (calm.matches || Math.abs(y - x) <= d ? y : x + Math.sign(y - x) * d);
  function step(dt) {
    if (enter < 1 || exit > 0) s = target; // inside a join the page sets the pace
    const d = target - s, was = s; s = Math.abs(d) < 3e-4 ? target : s + d * (calm.matches ? 1 : 1 - Math.exp(-dt / .07));
    let settled = true;
    if (user) { model = user.model; ram = user.ram; need = MODELS[model].need; const n = plates(need), ts = ram / PER_STICK; settled = seats === ts && drop.every((d, i) => d === (i < n ? 1 : 0)); seats = toward(seats, ts, dt * 2.1);
      const was_ = [...drop]; for (let i = 0; i < N; i++) if (calm.matches || (i < n ? i === 0 || was_[i - 1] > .3 : i === N - 1 || was_[i + 1] < .7)) drop[i] = toward(drop[i], i < n ? 1 : 0, dt * 3.2); }
    else { const a = auto(s); if (joined) a.drop = 99; seats = a.seats; model = base; need = MODELS[base].need; const n = plates(need); for (let i = 0; i < N; i++) drop[i] = i < n ? clamp01((a.drop - i) / 2.2) : 0; ram = seats > 1.8 ? 16 : 8; }
    dirty = s === target && s === was && settled ? Math.max(0, dirty - 1) : 3;
  }
  function draw(ms = 0) {
    const rest = dirty === 0; poseAt(s); const near = s > CUT;
    monitor.root.visible = near || pose.p.y > 0; const wr = exit > .04 && writing(exit); monitor.draw(wr ? { tab: 'Playground', ...wr, model: running() } : { tab: s < 3.8 ? 'Discover' : 'Model Lab', typed: clamp01((s - 3.26) / .2), run: s > 3.48, words: Math.round(clamp01((s - 3.5) / .22) * monitor.total), model: running(), trained: s > 3.95 });
    if (!rest) {
      post.n = 0; memory.set(seats, drop, need); const inside = enter < 1, landed = inside ? fly(enter, memory.tiles, plates(need), need, portrait, aspect, (portrait ? PORTRAIT : LANDSCAPE)[0][10]) : 99; shaft.visible = enter < .5; shared.flatK.value = 1 - ease(.10, .32, enter); shared.stick.value.set(...[0, 1, 2, 3].map((k) => ease(.8, 1, clamp01(seats - k)))); shared.taken.value = Math.min(need, drop.filter((d) => d > .9).length, landed);
      const m = near ? 0 : ease(.8, 1.3, s); region.c.set(mix(5, 0, m), mix(5, 3, m), mix(3, 9, m)); region.r = near ? 34 : mix(22, 11, m); shared.sb.value = region.r * .0016;
      shared.still.value = 0; shared.sr.value = [.30 / region.r, .05 / region.r]; if (!(exit > 0 && cast_)) shadows(); cast_ = exit > 0; /* nothing in the case moves on the way out */ aim(pose, 0, 0, 0, 0, live.w, live.h);
      renderer.setRenderTarget(live.main); renderer.render(scene, cam); live.lens();
      if (ms && visible && ++seen > 20) { slow = mix(slow || ms, ms, .06); if (seen > 50 && slow > 22 && scale > .4) { scale *= .8; seen = 0; slow = 0; sizeLive(); wake(); } }
    } else { shared.sr.value = [.05 / region.r, .02 / region.r]; for (let i = 0; i < (touch || W * H > 2.5e6 ? 1 : 2) && post.n < SAMPLES; i++) { sample(pose, post.n + 1); renderer.setRenderTarget(post.main); renderer.render(scene, cam); post.add(); } }
    const v = [...veils[portrait](s)]; v[3] *= ease(.7, 1, enter) * (1 - ease(0, .3, exit)); overlay(exit, pose.near || 1);
    live.print({ acc: post.accs[0].texture, wAcc: rest ? ease(6, 30, post.n) : 0, expo: 1.0, raw: 1 - ease(.04, .26, enter), red: ease(2.74, 2.85, s) * (1 - ease(2.865, 2.93, s)), veilS: portrait && s > .6 && s < 3 ? .82 : .52, veil: v.slice(0, 4), veilC: v.slice(4, 7), veilD: v.slice(7, 9) });
    tell(); words();
  }

  // ---- press a slot: add up to that stick, or pull the last one ----
  const stage = $('.stage'), ray = new THREE.Raycaster(), hit = new V3(), plane = new THREE.Plane(new V3(0, 1, 0), -1.7);
  const slotAt = (e) => { if (s < 1.15 || s > 2.5) return -1; const b = canvas.getBoundingClientRect(); aim(pose); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); if (!ray.ray.intersectPlane(plane, hit) || Math.abs(hit.x) > 7.6) return -1; const k = Math.round((hit.z - 6.2) / 1.35); return k >= 0 && k < 4 && Math.abs(hit.z - 6.2 - k * 1.35) < .68 ? k : -1; };
  stage.addEventListener('click', (e) => { const k = slotAt(e); if (k < 0) return; pick(); const n = user.ram / PER_STICK; user.ram = PER_STICK * (k + 1 === n && n > 1 ? k : k + 1); wake(); });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) stage.style.cursor = slotAt(e) >= 0 ? 'pointer' : ''; });

  // ---- inside the portfolio the parent page drives the same timeline ----
  addEventListener('message', (e) => { if (e.source !== parent || parent === window || e.origin !== location.origin) return;
    if (e.data?.type === 'portfolio:visibility') { visible = e.data.visible !== false; return; }
    if (e.data?.type === 'portfolio:transition') { const num = (x, d) => (calm.matches || !Number.isFinite(x) ? d : clamp01(x)), a = num(e.data.enter, 1), b = num(e.data.exit, 0); if (!joined || a !== enter || b !== exit) { joined = true; enter = a; exit = b; wake(); } return; }
    if (e.data?.type === 'portfolio:model') { const i = e.data.index; if (Number.isInteger(i) && i >= 0 && i < 3 && i !== told_) { told_ = base = i; user = null; wake(); } return; } // a new choice up there replaces one made down here
    if (e.data?.type !== 'portfolio:progress' || !Number.isFinite(e.data.progress) || e.data.progress === heard) return; heard = e.data.progress;
    if (!framed) { framed = true; root.classList.add('framed'); scrollTo(0, 0); } go(e.data.progress); });
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); }); calm.addEventListener('change', readScroll);
  canvas.addEventListener('webglcontextlost', () => { root.classList.remove('js'); root.classList.add('flat'); });
  resize(true); readScroll(); s = target; step(.016); draw(); root.classList.add('ready');

  if (parent !== window) parent.postMessage({ type: 'portfolio:ready' }, location.origin);
  window.chapter = { END, get s() { return s; }, get n() { return post.n; }, get size() { return [W, H, scale]; }, get slow() { return slow; }, get tris() { return renderer.info.render; }, cam, state: () => ({ ram, model, seats, drop, framed }),
    jump(v) { scrollTo(0, (root.scrollHeight - innerHeight) * v / END); readScroll(); s = target; wake(); }, pose, shared, scene, wake, LANDSCAPE, PORTRAIT, paths };
}
start().catch((e) => { console.error(e); root.classList.remove('js'); root.classList.add('flat'); });
