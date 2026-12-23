import * as THREE from '../../vendor/three.module.min.js';
import { shared, setTaps, material } from './materials.js';
import { buildMeter, drumX, CELL, GLASS_Z } from './meter.js';
import { buildDevice, EYE } from './device.js';
import { Post } from './post.js';
import { buildJoin } from './join.js';
import { observe, viterbi, clamp01 } from './register.js';
import { track, LANDSCAPE, PORTRAIT, VALUE, LIGHT, FLAG, BEFORE, AFTER, START, END } from './score.js';

const $ = (q) => document.querySelector(q), root = document.documentElement;
root.classList.add('js');
const V3 = THREE.Vector3, ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse)').matches;

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };


async function start() {
  const canvas = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.debug.checkShaderErrors = new URLSearchParams(location.search).has('debug'); addEventListener('pagehide', (e) => { if (!e.persisted) renderer.forceContextLoss(); }); // hand the memory back at once
  renderer.autoClear = true; renderer.info.autoReset = true; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0, 0);
  setTaps(touch ? 8 : 14);

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .05, 400), post = new Post(renderer), live = new Post(renderer); // post: at rest, live: in motion
  const meter = await buildMeter(breathe); await breathe(); const device = buildDevice(); await breathe(); scene.add(meter.root, device); device.visible = false;
  // a wall behind, so the case has something to stand against
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(600, 120), material({ albedo: [.050, .046, .042], rough: .85, defines: { CAST: 1 }, grain: 2 })); wall.position.z = -3.1; scene.add(wall); const join = await buildJoin({ scene, wall, host: $('.arrive'), breathe }); await breathe();
  join.plant.root.traverse((o) => { o.userData.noCast = true; }); scene.traverse((o) => { if (o.isMesh && !o.userData.noShadow && !o.userData.noCast) o.layers.enable(1); }); device.traverse((o) => { if (o.isMesh) { o.layers.disable(1); o.layers.enable(2); } });

  // ---- lights ----
  const setBox = (i, c, look, len, w, long, L) => {
    const n = new V3().subVectors(look, c).normalize(), u = long.clone().addScaledVector(n, -long.dot(n)).normalize(), v = new V3().crossVectors(n, u);
    shared.lc.value[i].copy(c); shared.lu.value[i].copy(u); shared.lv.value[i].copy(v); shared.lh.value[i].set(len, w); shared.lL.value[i].set(...L);
  };
  const O = new V3(0, 0, 1);
  setBox(1, new V3(-2.2, 8.2, 8.6), O, 7.5, .85, new V3(1, .05, 0), [21, 19.6, 17.4]);
  const side = [new V3(-12, 1.5, 4.5), new V3(-32, 4, 25)], sideC = new V3(); // for the pullback the side card swings round to light the little camera's back
  const setSide = (k) => { sideC.lerpVectors(side[0], side[1], k); setBox(2, sideC, O, mix(4.5, 9, k), mix(1.5, 5, k), new V3(0, 1, 0), [mix(7.4, 7.6, k), mix(6.7, 7, k), mix(5.8, 6.3, k)]); };
  setSide(0);
  setBox(3, new V3(4.5, -8.5, 6.5), O, 6, .45, new V3(1, 0, 0), [8.4, 8.0, 7.6]);
  const KEY_Z = 11, keyTilt = new V3(Math.sin(.17), Math.cos(.17), 0), keyC = new V3();
  const setKey = (x, y) => { keyC.set(x, y, KEY_Z); setBox(0, keyC, new V3(x * .94, y * .94, 0), 5.6, .92, keyTilt, [30, 28.4, 25.6]); };

  // ---- shadows ----
  const SM = touch ? 1024 : 2048, depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const maps = [0, 1].map((i) => { const t = new THREE.WebGLRenderTarget(SM, SM, { depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter;
    const c = new THREE.OrthographicCamera(-8.5, 8.5, 8.5, -8.5, .5, 34); c.layers.set(1); if (i) c.layers.enable(2); return { t, c }; });
  shared.s0.value = maps[0].t.depthTexture; shared.s1.value = maps[1].t.depthTexture;
  const from = new V3();
  function castShadow(i, ju = 0, jv = 0) {
    const { t, c } = maps[i]; from.copy(shared.lc.value[i]).addScaledVector(shared.lu.value[i], ju * shared.lh.value[i].x * .8).addScaledVector(shared.lv.value[i], jv * shared.lh.value[i].y);
    from.sub(O).normalize().multiplyScalar(17).add(O); c.position.copy(from); c.up.set(0, 0, -1); c.lookAt(O); c.updateMatrixWorld(); c.updateProjectionMatrix();
    shared.sm.value[i].multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    scene.overrideMaterial = depthOnly; renderer.setRenderTarget(t); renderer.render(scene, c); scene.overrideMaterial = null;
  }

  // ---- every program, built in parallel before anything needs it ----
  {
    const cover = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1); cover.add(new THREE.Mesh(g, depthOnly));
    // Allocate both depth textures before the first warm-up draw. WebKit
    // rejects a sampler2DShadow bound to the default colour texture.
    renderer.setRenderTarget(maps[1].t);
    renderer.setRenderTarget(maps[0].t); const jobs = [scene, cover, live.warm].map((o) => renderer.compileAsync(o, cam));
    renderer.setRenderTarget(null); live.mesh.material = live.mPrint; jobs.push(renderer.compileAsync(live.scene, live.cam)); await Promise.all(jobs); g.dispose();
  }

  // ---- camera ----
  const pose = { p: new V3(), l: new V3(), f: new V3(), w: .5, a: .05, r: 0 }, fwd = new V3(), right = new V3(), up = new V3(), P0 = new THREE.Matrix4();
  let W = 1, H = 1, aspect = 1, scale = 1, portrait = 0, focus = 5, tanV = .4;
  const paths = [track(LANDSCAPE), track(PORTRAIT)];
  function poseAt(s, out = pose) {
    const a = paths[0](s), b = portrait > 0 ? paths[1](s) : a, m = a.map((x, i) => mix(x, b[i], portrait));
    out.p.set(m[0], m[1], m[2]); out.l.set(m[3], m[4], m[5]); out.f.set(m[6], m[7], m[8]); out.w = m[9]; out.a = m[10]; out.r = m[11]; out.o = null; return out;
  }
  function aim(q, jx = 0, jy = 0, lx = 0, ly = 0, w = W, h = H) {
    cam.position.copy(q.p); if (q.o) cam.quaternion.setFromEuler(q.o); else { cam.up.set(Math.sin(q.r), Math.cos(q.r), 0); cam.lookAt(q.l); } cam.updateMatrixWorld();
    fwd.set(0, 0, -1).transformDirection(cam.matrixWorld); right.set(1, 0, 0).transformDirection(cam.matrixWorld); up.set(0, 1, 0).transformDirection(cam.matrixWorld);
    focus = Math.max(.3, q.o ? q.z : new V3().subVectors(q.f, q.p).dot(fwd)); tanV = q.w / Math.min(aspect, 1.95);
    cam.fov = 2 * Math.atan(tanV) * 180 / Math.PI; cam.aspect = aspect; cam.updateProjectionMatrix();
    const e = cam.projectionMatrix.elements, dx = lx * q.a, dy = ly * q.a;
    cam.position.addScaledVector(right, dx).addScaledVector(up, dy); cam.updateMatrixWorld();
    e[8] += -e[0] * dx / focus + jx * 2 / w; e[9] += -e[5] * dy / focus + jy * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    shared.uFocus.value.set(e[5] * q.a, 1 / focus, 0); shared.uFwd.value.copy(fwd); shared.uGlassA.value = q.a;
  }
  const r2 = (n, k) => (n * [0.7548776662466927, 0.5698402909980532, 0.8191725133961645, 0.6710436067037893, 0.5497004779019703, 0.4538][k] + .5) % 1;
  function sample(q, n, w = W, h = H) { // one lens position, one light position
    const rad = Math.sqrt(r2(n, 0)), th = 2 * Math.PI * r2(n, 1);
    castShadow(n & 1, r2(n, 2) * 2 - 1, r2(n, 3) * 2 - 1);
    aim(q, r2(n, 4) - .5, r2(n, 5) - .5, rad * Math.cos(th), rad * Math.sin(th), w, h);
    shared.uFocus.value.z = r2(n, 2);
  }

  // ---- the two neighbouring observations: the same meter through the same lens, earlier and later ----
  // The two comparison photographs are only needed in the middle of the story.
  // Build them behind the first live frames without borrowing the live sample history.
  let before, after, pending;
  function* observations() {
    const w=Math.round(Math.min(W,touch?900:1800)), h=Math.round(w/aspect);
    const q=poseAt(6.6,{ ...pose,p:new V3(),l:new V3(),f:new V3() });
    const raw=post.target(w,h,{depthBuffer:true}), pair=[post.target(w,h),post.target(w,h)];
    // Only the centre strip is sampled in the two neighbour rows. Keep the
    // original projection, pixel density and all taps, including lens fringe.
    const halfRow=portrait>.5 ? .064 : .126;
    const reach=halfRow*(1+.055*(.25+(halfRow/aspect)**2))+.002;
    const edge=Math.max(0,Math.floor((.5-reach)*h)-12);
    const crop=t=>{
      t.scissor.set(0,edge,w,h-edge*2);
      t.scissorTest=true;
      return t;
    };
    crop(raw);pair.forEach(crop);
    try {
      for(const observation of [BEFORE,AFTER]){
        for(let n=1;n<=24;n++){
          if(n%2===1){
            setSide(0); device.visible=false;
            meter.set(observation.tenths); setKey(...observation.light);
            shared.sr.value=[.003,.002];
            // Recreate the previous shadow tap if a live frame used the same maps.
            if(n===1){castShadow(0);castShadow(1)}
            else sample(q,n-1,w,h);
          }
          sample(q,n,w,h);
          renderer.setRenderTarget(raw);renderer.render(scene,cam);
          post.pass(post.mAcc,{a:pair[0].texture,b:raw.texture,k:1/n},pair[1]);pair.reverse();
          if(n%2===0 && n<24)yield;
        }
        if(observation===BEFORE)before=pair[0];else after=pair[0];
        pair[0]=crop(post.target(w,h));
        if(observation===BEFORE)yield;
      }
    }finally{
      raw.dispose();pair.forEach(t=>t.dispose());
    }
  }
  function resetPhotos(){
    pending?.return();
    before?.dispose();after?.dispose();before=after=null;
    pending=observations();
  }
  function advancePhotos(){
    if(!pending)return;
    // A direct deep link into the comparison needs complete pictures immediately.
    const urgent=s>5.75 && s<9.05;
    do { if(pending.next().done)pending=null; } while(urgent && pending);
    meter.set(tVal(s)[0]);setKey(kx,ky);setSide(ease(9.1,10.6,s));
    device.visible=s>9 && poseAt(s).p.x>2.7;
    if(dirty===0){
      if(post.n)sample(pose,post.n);
      else {castShadow(0);castShadow(1)}
    }
    renderer.setRenderTarget(null);
  }

  // ---- layout ----
  const host = $('.inferred'), glyphs = [0, 1].map(() => Array.from({ length: 5 }, () => { const e = document.createElement('span'); e.append(document.createElement('b')); e.firstChild.style.fontWeight = 500; host.append(e); return e; }));
  let boxW = 0, boxH = 0, forced = null, booted = false;
  function resize(force) {
    const r = canvas.getBoundingClientRect(), w = r.width, h = r.height; if (!force && Math.abs(w - boxW) < 1 && Math.abs(h - boxH) < 1) return;
    boxW = w; boxH = h; aspect = w / h; portrait = 1 - ease(.72, 1.25, aspect);
    const cap = touch ? 1.8e6 : 3.6e6, dpr = Math.min(devicePixelRatio || 1, 2), fit = Math.min(1, Math.sqrt(cap / (w * h * dpr * dpr)));
    W = Math.round(w * dpr * fit); H = Math.round(h * dpr * fit);
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); post.size(W, H, false); scale = Math.min(1, Math.sqrt((touch ? 1.0e6 : 1.5e6) / (W * H))); sizeLive(); resetPhotos(); wake();
  }
  const sizeLive = () => live.size(Math.round(W * scale), Math.round(H * scale), true); // only this changes if the machine is slow
  const rows = () => portrait > .5 ? { h: .128, gap: .0045, top: .185 } : { h: .252, gap: .0065, top: 0 };

  // ---- state ----
  let s = START, target = START, kx = 0, ky = 0, vx = 0, vy = 0, ox = 0, oy = 0, dragging = false, dirty = 3, last = 0, running = false, slow = 0, seen = 0, visible = true;
  const tVal = track(VALUE), tLight = track(LIGHT), lines = [...document.querySelectorAll('.line')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out, note: e.classList.contains('note') }));
  let external = null, enter = 1, exit = 0, words1 = 1;
  if (parent !== window) addEventListener('message', ({ origin, source, data }) => {
    if (origin !== location.origin || source !== parent) return;
    if (data?.type === 'portfolio:visibility') { visible = data.visible !== false; return; }
    if (data?.type === 'portfolio:transition') { // the parent's own two numbers, used as they come
      const { enter: a, exit: b } = data; if (!Number.isFinite(a) || !Number.isFinite(b)) return; const i = calm.matches ? 1 : clamp01(a), o = calm.matches ? 0 : clamp01(b);
      if (i !== enter || o !== exit) { enter = i; exit = o; wake(); } return;
    }
    if (data?.type !== 'portfolio:progress' || !Number.isFinite(data.progress)) return;
    const to = mix(START, END, clamp01(data.progress)); if (to === external) return; // nothing new to show
    external = to;
    root.style.overflow = 'hidden';
    readScroll();
  });
  const readScroll = () => { if (external !== null) { target = external; wake(); return; } const m = root.scrollHeight - innerHeight; target = m > 0 ? mix(START, END, clamp01(scrollY / m)) : START; wake(); };
  const wake = () => { dirty = 3; if (booted && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } };

  function reading(f0) { // what the whole sequence says, given how much the glare hides
    const cx = glareAt(GLASS_Z), hidden = [0, 1, 2, 3, 4].map((i) => ease(.75, .2, Math.abs(drumX(i) - cx)));
    return viterbi([observe(BEFORE.tenths), observe(f0, hidden), observe(AFTER.tenths)])[1];
  }
  const glareAt = () => { const zm = 2 * GLASS_Z - KEY_Z, t = (1.7 - pose.p.z) / (zm - pose.p.z); return pose.p.x + (keyC.x - pose.p.x) * t; };

  let shown = -1;
  function overlay(f0) {
    const inn = ease(5.75, 6.35, s) * (1 - ease(8.62, 9.05, s)), on = ease(7.35, 7.6, s), settle = ease(7.55, 8.05, s), out = 1 - ease(8.45, 8.7, s), R = rows();
    const top = mix(0, R.top + R.h + R.gap, inn), bot = mix(1, R.top + 2 * R.h + R.gap, inn);
    host.style.visibility = on * out > 0 ? 'visible' : 'hidden';
    if (on * out > 0) {
      const px = boxW / (2 * pose.w * Math.max(1, aspect / 1.95)) / (pose.p.z - 1.7), size = px * .80 / .70, hh = (bot - top) * boxH, win = reading(f0), alt = win === 9999 ? 10000 : 9999;
      host.style.top = top * boxH + 'px'; host.style.height = hh + 'px'; host.style.fontSize = size + 'px';
      [win, alt].forEach((n, k) => String(n).padStart(5, '0').split('').forEach((d, i) => {
        const e = glyphs[k][i], off = (n === 9999 ? -1 : 1) * CELL * .49 * px * (k ? 1 + settle * .25 : 1 - settle);
        if (e.firstChild.textContent !== d) e.firstChild.textContent = d;
        e.style.transform = `translate(${boxW / 2 + drumX(i) * px * .985}px,${hh / 2 - size * .5 + off + size * .0}px)`; e.style.opacity = on * out * (k ? 1 - settle : 1);
      }));
    }
    return { rows: [top, bot, inn > 0 ? R.h : 0, R.gap], dim: 1 - .80 * settle * out * on, inn };
  }

  function words() {
    for (const { e, a, b, note } of lines) {
      const o = ease(a, a + .22, s) * (1 - ease(b - .2, b, s)) * words1; e.style.opacity = o * (note ? .8 : 1); e.style.visibility = o > .01 ? 'visible' : 'hidden';
      e.style.transform = calm.matches ? '' : `translateY(${((1 - ease(a, a + .3, s)) * 14 - ease(b - .25, b, s) * 14).toFixed(2)}px)`;
    }
  }

  let manual = false;
  function frame(now) {
    if (manual) { running = false; return; }
    const dt = Math.min(.05, (now - last) / 1000) || .016; last = now;
    step(dt); advancePhotos(); if (visible || dirty < 2) draw(dt * 1000); // out of sight the clocks keep going, and only the pictures of a settled meter are drawn
    if (pending || dirty > 0 || post.n < SAMPLES) requestAnimationFrame(frame); else running = false;
  }
  const flagT = track(FLAG), flagAt = (x) => { const [a, b, c] = flagT(x); return [a, b, c * (1 - portrait)]; };
  const SAMPLES = touch ? 64 : 128;
  function step(dt) {
    const d = target - s, k = calm.matches ? 1 : 1 - Math.exp(-dt / .075), was = s;
    s = Math.abs(d) < 4e-4 ? target : s + d * k;
    if (!dragging && s !== was) { const f = Math.exp(-Math.abs(s - was) * 2.6); ox *= f; oy *= f; }
    const L = tLight(s), [bx, by] = L.map((x, i) => mix(x, L[i + 2], portrait)); // the lamp has a little weight
    const gx = bx + ox, gy = by + oy, w = 13, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
    if (s !== was && !dragging && Math.hypot(ox, oy) < .02) { kx = gx; ky = gy; vx = vy = 0; }
    else for (let i = 0; i < n; i++) { vx += ((gx - kx) * w * w - vx * 2 * w * .82) * h; vy += ((gy - ky) * w * w - vy * 2 * w * .82) * h; kx += vx * h; ky += vy * h; }
    const rest = Math.hypot(gx - kx, gy - ky) < .002 && Math.hypot(vx, vy) < .01; if (rest) { kx = gx; ky = gy; vx = vy = 0; }
    if (s === target && rest && s === was) dirty = Math.max(0, dirty - 1); else dirty = 3;
  }
  function draw(ms = 0) {
    const still = dirty === 0; poseAt(s); setSide(ease(9.1, 10.6, s)); const grade = .92 + .3 * ease(9.4, 10.6, s), J = join.begin({ q: pose, enter, exit, aspect, portrait, W: boxW, H: boxH, expo: grade }), f0 = tVal(s)[0] + J.tenths; words1 = J.words; device.visible = s > 9 && pose.p.x > 2.7; // never while we are looking out of it
    meter.set(f0); setKey(kx + J.lampX, ky); // the photographs may have borrowed them since the last frame
    if (!still) {
      post.n = 0; shared.sr.value = [.0055, .0042]; castShadow(0); castShadow(1); aim(pose, 0, 0, 0, 0, live.w, live.h);
      renderer.setRenderTarget(live.main); renderer.render(scene, cam); live.lens();
      if (ms && visible && ++seen > 20) { slow = mix(slow || ms, ms, .06); if (seen > 50 && slow > 22 && scale > .4) { scale *= .8; seen = 0; slow = 0; sizeLive(); } }
    } else {
      shared.sr.value = [.0016, .0014];
      if (pending && (enter < 1 || exit > 0)) { castShadow(0); castShadow(1); }
      for (let i = 0; i < (touch || W * H > 2.5e6 ? 1 : 2) && post.n < SAMPLES; i++) { sample(pose, post.n + 1); renderer.setRenderTarget(post.main); renderer.render(scene, cam); post.add(); }
    }
    const o = overlay(f0);
    live.print({ acc: post.accs[0].texture, before: before?.texture, after: after?.texture, wAcc: still ? ease(5, 26, post.n) : 0, cam: ease(4.7, 5.5, s) * (1 - ease(9.0, 9.5, s)), dim: o.dim, flag: flagAt(s).map((x, i) => i ? x : x * J.flag), rows: o.rows, expo: grade * J.expo, base: J.floor, halo: J.halo, grit: J.grit });
    words(); join.end();
  }

  // ---- hand on the light ----
  const ray = new V3();
  function lightTo(x, y, both) {
    const r = canvas.getBoundingClientRect(), nx = (x - r.left) / r.width * 2 - 1; let ny = 1 - (y - r.top) / r.height * 2;
    const [top, bot, nh] = overlay(tVal(s)[0]).rows; if (nh > 0) ny = both ? ny - (1 - (top + bot)) : 0;
    ray.copy(fwd).addScaledVector(right, nx * tanV * aspect).addScaledVector(up, ny * tanV); const zm = 2 * GLASS_Z - KEY_Z, t = (zm - pose.p.z) / ray.z; if (!(t > 0)) return;
    const L = tLight(s), bx = mix(L[0], L[2], portrait), by = mix(L[1], L[3], portrait), lim = 11;
    ox = Math.max(-lim, Math.min(lim, pose.p.x + ray.x * t)) - bx; if (both) oy = Math.max(-3.5, Math.min(3.5, (pose.p.y + ray.y * t) * .55)) - by; wake();
  }
  const stage = $('.stage'); let sx = 0, sy = 0;
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; sx = e.clientX; sy = e.clientY; if (e.pointerType === 'mouse') { dragging = true; stage.setPointerCapture(e.pointerId); lightTo(e.clientX, e.clientY, true); } });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && !dragging && e.buttons && Math.abs(e.clientX - sx) > 6 && Math.abs(e.clientX - sx) > Math.abs(e.clientY - sy)) dragging = true;
    if (dragging) lightTo(e.clientX, e.clientY, e.pointerType === 'mouse'); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, () => { dragging = false; });
  $('#light').addEventListener('input', (e) => { const r = canvas.getBoundingClientRect(); lightTo(r.left + r.width * (.5 + e.target.value / 200), 0, false); });
  $('#light').addEventListener('focus', () => { if (s < 2.7 || s > 8.5) scrollTo(0, (root.scrollHeight - innerHeight) * (3.5 - START) / (END - START)); });

  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); });
  canvas.addEventListener('webglcontextlost', () => root.classList.add('still'));
  resize(true);

  booted = true;
  device.visible = join.plant.root.visible = true; aim(poseAt(10)); renderer.setRenderTarget(live.main); renderer.render(scene, cam); device.visible = join.plant.root.visible = false; // compile everything before it is needed
  readScroll(); s = target; step(.016); if(s>5.75 && s<9.05)advancePhotos(); draw(); root.classList.add('ready');

  // For the capture script: step the page by exact time instead of the wall clock.
  window.carry = { START, END, get photosReady(){return !pending;}, get s() { return s; }, get n() { return post.n; }, get size() { return [W, H, scale]; }, get slow() { return slow; }, reading: () => reading(tVal(s)[0]),
    jump(v) { scrollTo(0, (root.scrollHeight - innerHeight) * clamp01((v - START) / (END - START))); readScroll(); s = target; ox = oy = 0; const L = tLight(s); kx = mix(L[0], L[2], portrait); ky = mix(L[1], L[3], portrait); wake(); },
    hold() { manual = true; }, tick(dt) { step(dt); advancePhotos(); draw(0); return dirty; },
    lightTo, pose, shared, scene, meter, paths, cam };
}

start().catch((e) => { console.error(e); root.classList.remove('js'); root.classList.add('still'); });
