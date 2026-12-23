import * as THREE from '../../vendor/three.module.min.js';
import { Renderer } from './render.js';
import { buildRoom, lights, environment } from './room.js';
import { loadShells, buildArm } from './arm.js';
import { buildPieces } from './pieces.js';
import { LAYOUTS, LENGTH, OPEN, PIECES } from './collection.js';
import { plan, locate, RESTS, TOTAL } from './path.js';
import { enterCam, exitCam, paneRect, WAKE, SLEEP, ss as glide } from './joins.js';
import { shared } from './materials.js';
const root = document.documentElement, $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches, V3 = THREE.Vector3;
root.classList.add('js');

// Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
let rested = performance.now();
const breathe = async () => { if (performance.now() - rested > 6) { await new Promise((f) => setTimeout(f)); rested = performance.now(); } };

export async function mountCollection(host = null) {
  const canvas = $('#view'), R = host || new Renderer(canvas, touch), here = (p) => new URL(p, import.meta.url);
  const [shells, small] = await Promise.all([loadShells(here('../assets/arm.bin')), loadShells(here('../assets/arm-small.bin')), document.fonts.load('600 40px "Instrument Sans"')]);
  await breathe(); const scene = host ? new THREE.Group() : new THREE.Scene(); const env = host ? null : environment(R.r); if (!host) scene.background = new THREE.Color(.05, .05, .045);
  await breathe(); const arm = buildArm(shells); await breathe(); const pieces = await buildPieces(small, breathe); scene.add(arm.root); pieces.forEach((p) => scene.add(p.g));
  // The arm uses metres with +X down the worktop. The workshop uses
  // centimetres with -Z down the worktop. Transform the entire rig once.
  if (host) {
    scene.scale.setScalar(100);
    scene.rotation.y = Math.PI / 2;
    host.scene.add(scene);
  }
  const guests = !host && parent !== window && !calm.matches ? await (await import('./visitors.js')).buildVisitors(breathe) : null; if (guests) scene.add(guests.bot, guests.bench); // only ever seen between chapters
  let L, path, room, lamp, kind;
  function furnish(k) { if (k === kind) return; kind = k; path = plan(k); L = path.L; if (room) { scene.remove(room.g); room.g.traverse((o) => o.geometry?.dispose()); lamp?.all.forEach((o) => scene.remove(o)); }
    room = buildRoom(L, !!host); scene.add(room.g); if (host) {
      scene.position.set(-302, -1.9, -62 + 100 * L.wideCam.p[0]);
      // Workshop light is already supplied by the parent scene.
      room.bench.geometry.dispose();
      room.bench.material.dispose();
    } else {
      const before = new Set(scene.children); lamp = lights(scene, L); lamp.all = scene.children.filter((o) => !before.has(o));
    }
    arm.root.rotation.set(-Math.PI / 2, 0, L.heading * Math.PI / 180); arm.root.position.set(...L.base); if (guests) guests.bench.position.x = L.window.x; if (host) return;
    R.decals = []; scene.traverse((o) => { const q = o.material; if (q?.isMeshStandardMaterial && q.envMap !== env) { q.envMap = env; q.envMapIntensity *= .62; q.needsUpdate = true; } if (o.userData.decal) R.decals.push(o); }); }

  { const r = canvas.parentElement.getBoundingClientRect(); furnish(r.width / r.height < .8 ? 'tall' : 'wide'); await breathe(); if (!host) await R.prepare(scene); }

  // ---- where everything is, for one moment of the score or of a chosen swap ----
  let s = 0, target = OPEN, progress = 0, opening = !host, want = null, swap = null, pinned = 0, turn = 0, turnTo = 0, dirty = 3, running = false, visible = true, shown = true, last = 0, framed = !!host, now = {}, enter = 1, exit = 0, told = ''; // enter, exit: the halves of the joins, straight from the parent
  const joining = () => enter < 1 || exit > 0;
  const act0 = [0, 0, 0, 0];
  function moment() { // -> { a, b, t, acts, close: camera weight per piece, hero, caption: weight per piece }
    const m = { acts: [0, 0, 0, 0], close: [0, 0, 0, 0], cap: [0, 0, 0, 0], hero: 1 - ss(OPEN + .10, OPEN + .42, s), rest: -1 }, l = swap ? { kind: 'move', ...swap } : locate(s); m.a = l.a; m.b = l.b; m.t = l.t; m.kind = l.kind;
    if (l.kind === 'hold') { m.t = 1; m.acts[l.a] = l.act; m.close[l.a] = l.a ? 1 : ss(.27, .62, l.x); m.cap[l.a] = 1; m.rest = l.a; }
    else if (l.kind === 'intro') { m.close[0] = 0; m.cap[0] = ss(.0, .3, l.raw); }
    else { m.acts[l.a] = (swap ? swap.act : 1) * (1 - ss(0, .11, l.t)); const c0 = swap ? swap.close : 1; m.close[l.a] = c0 * (1 - ss(.02, .30, l.t)); m.close[l.b] = ss(.74, 1, l.t); m.cap[l.a] = 1 - ss(.05, .20, l.t); m.cap[l.b] = ss(.70, .86, l.t); if (swap) m.hero = swap.hero * (1 - ss(0, .2, l.t)); }
    return m;
  }
  const put = (g, p, spin) => { g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; if (spin) { const c = Math.cos(spin), q = Math.sin(spin), x = p.x - L.spot.x, z = p.z - L.spot.z; g.position.set(L.spot.x + x * c + z * q, p.y, L.spot.z - x * q + z * c); g.rotation.y += spin; } };
  function setPose(m) {
    if (guests) { guests.bot.visible = enter < 1; guests.bench.visible = exit > 0; if (enter < 1) guests.drive(enter, L.wideCam.p[0]); }
    shared.uWinOn.value = host ? 0 : ss(.12, .42, exit); shared.uWin.value.set(L.window.x, L.window.y, 2.3); lamp?.widen(ss(.10, .40, exit), ss(0, .12, exit)); // both happen out of frame, before the window is in view
    if (exit > 0) { const a = pieces.length - 1, t = clamp(exit / .62), st = path.stow(a, t), spin = turn * (1 - ss(0, .13, t)); arm.pose(path.lookStow(a, t), st.g); room.table.rotation.y = spin; pieces.forEach((p, i) => { put(p.g, L.slots[i], 0); p.act(i === a ? 1 - ss(0, .15, t) : 0); }); put(pieces[a].g, st.a, st.phase < 2 ? spin : 0); return; }
    const st = m.kind === 'hold' ? path.swap(m.a === 0 ? 1 : 0, m.a, 1) : path.swap(m.a, m.b, m.t); arm.pose(m.kind === 'hold' ? path.parked : path.look(m.a, m.b, m.t), st.g);
    const spin = turn * (m.kind === 'hold' ? 1 : m.kind === 'move' ? 1 - ss(0, .10, m.t) : 0); room.table.rotation.y = spin;
    if (enter < 1) { const k = path.parked; arm.pose(k.map((v, i) => mix(i ? SLEEP[i] : v + SLEEP[0], v, glide(...WAKE[i], host ? .30 + .70 * enter : enter))), st.g * (glide(.46, .60, enter) - .55 * glide(.60, .68, enter) + .55 * glide(.70, .80, enter))); m.acts[0] *= glide(.80, 1, enter); }
    pieces.forEach((p, i) => { put(p.g, L.slots[i], 0); p.act(m.acts[i]); });
    if (m.kind === 'hold') put(pieces[m.a].g, L.spot, spin); else { put(pieces[m.a].g, st.a, st.phase < 2 ? spin : 0); put(pieces[m.b].g, st.b, 0); }
  }
  const cp = new V3(), cl = new V3(), fc = new V3(), tmp = new V3(), eye = {};
  function setCamera(m) {
    const W = L.wideCam, C = L.close; cp.set(...W.p); cl.set(...W.l); fc.set(...W.focus); let f = W.f, ap = .010;
    m.close.forEach((w, i) => { if (!w) return; const v = PIECES[i].view || {}, z = v.near || 1, lx = C.l[0], ly = C.l[1] + (v.y || 0), lz = C.l[2]; cp.lerp(tmp.set(lx + (C.p[0] - lx) * z + (v.side || 0), ly + (C.p[1] - ly) * z + (v.lift || 0), lz + (C.p[2] - lz) * z), w); cl.lerp(tmp.set(lx, ly, lz), w); fc.lerp(tmp.set(L.spot.x, L.spot.y + PIECES[i].look * .6, L.spot.z + .03), w); f = mix(f, C.f, w); ap = mix(ap, .012, w); });
    const a = innerW / innerH, need = kind === 'wide' ? 1.5 : .46, half = (f) => { const t = Math.tan(f * Math.PI / 360) * Math.max(1, need / a); return [t * a, t]; };
    eye.sx = shift; eye.sy = 0; eye.near = .08; eye.c = null;
    if (exit > 0) { const c = eye.c = exitCam(exit, { p: cp.toArray(), l: cl.toArray(), f, focus: fc.toArray(), sx: shift }, L, half); cp.set(...c.p); cl.set(...c.l); fc.set(...c.focus); f = c.f; eye.sx = c.sx; eye.sy = c.sy; }
    else if (!host && enter < 1) { const c = enterCam(enter, W); f = mix(360/Math.PI*Math.atan(Math.max(.28,.32/a)/Math.max(1,need/a)),f,glide(0,.75,enter)); cp.set(...c.p); cl.set(...c.l); fc.set(...c.focus); eye.near = c.near; eye.sx = shift * glide(.3, 1, enter); ap *= clamp(cp.distanceTo(fc) / 2.2, .002, 1); }
    eye.half = half(f); eye.fov = Math.atan(eye.half[1]) * 360 / Math.PI; eye.ap = ap;
  }
  function tell() { // where the glass is on screen, for the page that puts Cambridge behind it
    if (!(exit > 0) || !framed) { told = ''; return; } setCamera(moment()); const rect = paneRect(eye.c, L, eye.half), k = rect.join(); if (k !== told) { told = k; parent.postMessage({ type: 'portfolio:window', rect }, location.origin); }
  }
  function aim(w, h, jx = 0, jy = 0, lx = 0, ly = 0) {
    const c = R.cam; c.fov = eye.fov; c.near = eye.near; c.aspect = w / h; c.position.copy(cp); c.up.set(0, 1, 0); c.lookAt(cl); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const e = c.matrixWorld.elements, d = tmp.copy(fc).sub(cp).dot(new V3(-e[8], -e[9], -e[10])), dx = lx * eye.ap / 2, dy = ly * eye.ap / 2; eye.d = d;
    c.position.x += e[0] * dx + e[4] * dy; c.position.y += e[1] * dx + e[5] * dy; c.position.z += e[2] * dx + e[6] * dy; c.updateMatrixWorld();
    const p = c.projectionMatrix.elements; p[8] += -p[0] * dx / d + jx * 2 / w - eye.sx; p[9] += -p[5] * dy / d + jy * 2 / h - eye.sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  // ---- size ----
  let innerW = 1, innerH = 1, scale = 1, shift = 0; // shift: moves the picture right when the words need the room
  function resize(force) {
    const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height || (!force && Math.abs(r.width - innerW) < 1 && Math.abs(r.height - innerH) < 1)) return; innerW = r.width; innerH = r.height;
    furnish(innerW / innerH < .8 ? 'tall' : 'wide'); const words = $('.captions section').getBoundingClientRect(); shift = kind === 'wide' ? clamp(2 * ((words.right + 22) / innerW - .5 + .165 * Math.min(1, 1.6 * innerH / innerW)), 0, .22) : 0;
    if (host) return;
    const d = Math.min(devicePixelRatio || 1, 2), cap = touch ? 2.0e6 : 3.4e6, fit = Math.min(1, Math.sqrt(cap / (innerW * innerH * d * d))), W = Math.round(innerW * d * fit), H = Math.round(innerH * d * fit);
    scale = Math.min(1, Math.sqrt((touch ? .9e6 : 1.5e6) / (W * H))); R.size(W, H, scale); wake();
  }

  // ---- words ----
  const hero = $('.hero'), caps = $$('.captions section'), picks = $$('[data-pick]'), turner = $('.turn'), nav = $('nav'), stage = $('.stage');
  let wordy = 1; const show = (e, o, y = 0) => { e.style.opacity = o.toFixed(3); e.style.visibility = o > .02 ? 'visible' : 'hidden'; e.style.transform = calm.matches || !y ? '' : `translateY(${y.toFixed(1)}px)`; };
  function words(m) {
    const o = glide(.80, 1, enter) * (1 - ss(0, .10, exit)); if (o < 1) { m.hero *= o; m.cap = m.cap.map((v) => v * o); } if (o !== wordy) { wordy = o; nav.style.opacity = o < 1 ? o.toFixed(3) : ''; nav.style.visibility = turner.style.visibility = o > .02 ? '' : 'hidden'; }
    show(hero, m.hero, (m.hero - 1) * 14); caps.forEach((e, i) => { show(e, m.cap[i], (1 - m.cap[i]) * 12); });
    const cur = want ?? (m.kind === 'move' ? (m.t < .5 ? m.a : m.b) : m.b); picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur)));
    turner.classList.toggle('on', m.rest >= 0 && m.close[m.rest] > .8 && !joining()); stage.classList.toggle('turnable', m.rest >= 0 && !hover && !joining());
  }

  // ---- time ----
  const wake = () => { dirty = 3; if (host) return host.wake(); if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  const setProgress = (p) => { p = clamp(p); if (Math.abs(p - progress) < 1e-5) return; progress = p; target = OPEN + p * LENGTH; if (want !== null && Math.abs(p - pinned) > .008) { if (swap) swap.hurry = true; want = null; } if (p > .002) opening = false; wake(); };
  const readScroll = () => { if (framed) return; const h = root.scrollHeight - innerHeight; if (h > 0) setProgress(scrollY / h); };
  function step(dt) {
    const was = s, w0 = turn; let busy = false;
    if (joining()) { opening = false; swap = want = held = null; s = target = enter < 1 ? OPEN : TOTAL; } // the parent holds progress at one end
    else if (calm.matches) { opening = false; swap = null; const k = want ?? RESTS.reduce((b, r, i) => target >= r.start - .4 ? i : b, 0); s = k === 0 && want === null && target < OPEN + .15 ? OPEN : RESTS[k].rest; want = null; if (held !== null) { if (Math.abs(target - heldAt) > .05) held = null; else s = RESTS[held].rest; } }
    else if (swap) { swap.t += dt / 3.6 * (swap.hurry ? 2.6 : 1); busy = true; if (swap.t >= 1) { const b = swap.b; swap = null; turn = turnTo = 0; s = RESTS[b].start; if (want === null) held = b; } }
    else if (want !== null) { const l = locate(s); busy = true; opening = false;
      if (l.kind === 'hold' && l.a !== want) { swap = { a: l.a, b: want, t: 0, act: l.act, close: moment().close[l.a], hero: moment().hero }; }
      else if (l.kind === 'hold') { const r = RESTS[want].rest, d = r - s; s += Math.sign(d) * Math.min(Math.abs(d), dt * .34); if (s === r) { held = want; heldAt = target; want = null; } }
      else s += dt * .42 * (l.b === want || l.t > .5 ? 1 : -1); }
    else if (opening) { s = Math.min(OPEN, s + dt * (s < 1 ? .36 : .20)); busy = s < OPEN; if (!busy) opening = false; }
    else { if (held !== null && Math.abs(target - heldAt) < 1e-6) { /* a chosen piece stays until the visitor scrolls */ } else { held = null; const d = target - s; s = Math.abs(d) < 4e-4 ? target : s + d * (1 - Math.exp(-dt / .085)); } }
    turn = Math.abs(turnTo - turn) < 1e-3 ? turnTo : mix(turn, turnTo, 1 - Math.exp(-dt / .07));
    if (!swap && locate(s).kind !== 'hold' && turnTo) { const l = locate(s); if (l.kind === 'intro' || l.t > .10) turn = turnTo = 0; }
    if (busy || s !== was || turn !== w0) dirty = 3; else dirty = Math.max(0, dirty - 1);
  }
  let held = null, heldAt = 0, manual = false, slow = 0, seen = 0; const MAX = touch ? 40 : 64;
  const fixed = (i) => [.21, .5, .1, .0][i], halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  function draw(ms = 0) {
    const m = now = moment(); setCamera(m);
    if (dirty > 0) { setPose(m); lamp.jitter(fixed, true); aim(R.L.w, R.L.h); R.moving(scene, room.bench, eye.d, eye.ap); R.print(0, 1);
      if (ms && shown && ++seen > 12) { slow = mix(slow || 16, Math.min(ms, 60), .05); if (seen > 60 && slow > 25 && scale > .42) { scale *= .8; seen = 0; slow = 0; R.live(scale); } } }
    else { const n = R.n + 1, r = Math.sqrt(halton(n, 2)), a = halton(n, 3) * 6.283; lamp.jitter((i) => halton(n + 3, [5, 7, 11, 13][i])); aim(R.W, R.H, halton(n, 7) - .5, halton(n, 5) - .5, r * Math.cos(a), r * Math.sin(a)); R.still(scene); R.print(ss(2, 18, R.n), 1); }
    words(m);
  }
  function frame(t) { if (manual || !visible) { running = false; return; } const ms = t - last, dt = clamp(ms / 1000, .001, .05); last = t; step(dt); if (shown || dirty < 3) draw(ms); /* out of sight the clocks keep going, and only the pictures of a settled scene are drawn: twice, as the bench reflects the shadows of the frame before */ if (dirty > 0 || R.n < MAX) requestAnimationFrame(frame); else running = false; }

  // ---- choosing and turning ----
  function choose(k) {
    if (joining()) return;
    want = k; held = null; if (calm.matches) { held = k; heldAt = target; }
    const p = clamp((RESTS[k].rest - OPEN) / LENGTH); opening = false; pinned = p;
    if (framed) { pinned = progress; parent.postMessage({ type: 'portfolio:seek', progress: p }, location.origin); } else { progress = p; target = OPEN + p * LENGTH; heldAt = target; scrollTo({ top: p * (root.scrollHeight - innerHeight), behavior: 'instant' }); }
    if (swap) swap.hurry = swap.b !== k; wake();
  }
  picks.forEach((b) => b.addEventListener('click', () => choose(+b.dataset.pick)));
  const ray = new THREE.Raycaster(), boxes = pieces.map(() => new THREE.Box3()), hit = new V3(); let hover = false, drag = null;
  function under(e) { const r = canvas.getBoundingClientRect(); if (!host) aim(R.L.w, R.L.h); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), R.cam); let best = -1, d = host ? 900 : 9; pieces.forEach((p, i) => { boxes[i].setFromObject(p.g); if (ray.ray.intersectBox(boxes[i], hit)) { const q = hit.distanceTo(ray.ray.origin); if (q < d) { d = q; best = i; } } }); return best; }
  stage.addEventListener('pointermove', (e) => {
    if (joining()) return;
    if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true; if (drag.moved && now.rest >= 0 && !joining()) { turnTo = drag.from + dx / innerW * (innerW < 700 ? 5 : 7); turnTo = clamp(turnTo, -Math.PI, Math.PI); $('#turn').value = Math.round(turnTo * 180 / Math.PI); wake(); } }
    else if (e.pointerType === 'mouse' && !joining()) { const k = under(e); hover = k >= 0 && k !== (now.rest >= 0 ? now.rest : now.b); stage.classList.toggle('over', hover); stage.classList.toggle('turnable', now.rest >= 0 && !hover); } });
  stage.addEventListener('pointerdown', (e) => { if (e.button || joining()) return; drag = { x: e.clientX, from: turnTo, moved: false }; if (e.pointerType === 'mouse') stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.moved) { const k = under(e); if (k >= 0 && k !== now.rest) choose(k); } });
  stage.addEventListener('pointercancel', () => { drag = null; });
  $('#turn').addEventListener('input', (e) => { if (now.rest < 0) return; turnTo = e.target.value * Math.PI / 180; wake(); });

  if (host) {
    const ui = $('#projects');
    const worldPoint = (out, local) => out.copy(local).applyAxisAngle(Y_AXIS, Math.PI / 2).multiplyScalar(100).add(scene.position);
    const Y_AXIS = new V3(0, 1, 0);
    enter = 0;
    resize(true);
    framed = true;
    let parked = false;
    window.collection = {
      scene: host.scene, choose, rectAt() { return paneRect(eye.c, L, eye.half); }, get s() { return s; },
      get state() { return { enter, exit, kind, turn, want, held, swap, progress }; }
    };
    return {
      resize() { parked = false; resize(true); tell(); },
      update(a, p, b) {
        enter = a; exit = b; parked = false;
        setProgress(p);
        ui.inert = joining();
        stage.classList.toggle('projects', enter === 1);
        if (enter < 1) drag = null;
        tell();
      },
      advance(dt) {
        if (parked) return false;
        step(dt);
        now = moment();
        setPose(now);
        words(now);
        parked = enter === 0 && !dirty;
        return dirty > 0;
      },
      camera(q, aspect) {
        setCamera(now);
        worldPoint(q.p, cp); worldPoint(q.l, cl); worldPoint(q.f, fc);
        q.up.set(0, 1, 0);
        q.w = Math.min(aspect, 1.9) * eye.half[1];
        q.a = eye.ap * 50;
        q.near = eye.near * 100;
        q.sx = eye.sx; q.sy = eye.sy;
        q.c.copy(q.l); q.c.y = 0;
        q.R = 135 + exit * 80;
      }
    };
  }

  addEventListener('scroll', readScroll, { passive: true }); addEventListener('resize', () => { resize(); readScroll(); tell(); });
  addEventListener('message', (e) => { if (e.source !== parent || parent === window || e.origin !== location.origin) return; if (e.data?.type === 'portfolio:visibility') { shown = e.data.visible !== false; return; }
    const cut = e.data?.type === 'portfolio:transition'; if (cut ? !Number.isFinite(e.data.enter) || !Number.isFinite(e.data.exit) : e.data?.type !== 'portfolio:progress' || !Number.isFinite(e.data.progress)) return; if (!framed) { framed = true; root.classList.add('framed'); resize(); }
    if (!cut) return setProgress(e.data.progress); if (!guests) return; const a = clamp(e.data.enter), b = clamp(e.data.exit); if (a === enter && b === exit) { told = ''; return tell(); } enter = a; exit = a < 1 ? 0 : b; tell(); wake(); });
  canvas.addEventListener('webglcontextlost', () => { root.classList.add('still'); visible = false; });
  resize(true); readScroll(); if (progress > .002) s = target; if (calm.matches) step(.016);
  if (guests) { const e = enter, x = exit; for ([enter, exit] of [[.3, 0], [1, .8]]) draw(); enter = e; exit = x; dirty = 3; } // both ends on the GPU before anyone scrolls to them
  draw(); root.classList.add('ready');
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(stage);
  if (parent !== window) parent.postMessage({ type: 'portfolio:ready' }, location.origin);
  window.collection = { R, get s() { return s; }, get n() { return R.n; }, get state() { return { s, target, want, swap, held, scale, slow, dirty, kind, enter, exit }; }, rectAt(x) { const e = exit; exit = x; setCamera(moment()); const r = paneRect(eye.c, L, eye.half); exit = e; return r; }, choose, hold(v) { manual = true; swap = null; want = null; s = v; dirty = 3; step(0); s = v; dirty = 3; draw(); }, settle(n = 48) { dirty = 0; while (R.n < n) draw(); }, release() { manual = false; wake(); }, scene, step, draw };
}
if (!document.getElementById("projects")) mountCollection().catch((e) => { console.error(e); root.classList.remove('js'); root.classList.add('still'); });
