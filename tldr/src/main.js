import { GL } from './gl.js';
import { VERT, SCENE, ACC, PRINT } from './shaders.js';
import { R, CAUSTIC, caustic, magnification } from './optics.js';
import { typeset, setWord, FONT } from './type.js';
import { WORDS, COUNT } from './story.js';
import { CUT } from './cut.js';

const $ = (q) => document.querySelector(q), root = document.documentElement; root.classList.add('js');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
let framed = false; try { framed = window.parent !== window; } catch { framed = true; }

const ROLLED = .80;                       // the rod reaches the foot of the page here; the rest is for reading
const SAMPLES = touch ? 48 : 96;

async function start() {
  const canvas = $('#view'), gl = new GL(canvas), { g } = gl; addEventListener('pagehide', (e) => { if (!e.persisted) g.getExtension('WEBGL_lose_context')?.loseContext(); }); // hand the memory back at once
  const progs = [gl.begin(VERT, SCENE(touch ? 2 : 4)), gl.begin(VERT, SCENE(1)), gl.begin(VERT, ACC), gl.begin(VERT, PRINT)];
  await Promise.all([document.fonts.load(`400 40px "${FONT}"`), document.fonts.load(`700 40px "${FONT}"`), document.fonts.load('400 20px "Instrument Sans"')]);
  const tCaustic = gl.tex({ w: CAUSTIC.n, h: 1, data: caustic(), internal: g.RGBA16F, format: g.RGBA, type: g.FLOAT, mips: true });
  const tWord = gl.tex({ source: setWord({ text: ' a', key: 0 }), mips: true, max: 4 });
  const [pLive, pStill, pAcc, pPrint] = await Promise.all(progs.map((p) => gl.ready(p)));

  // ---- layout: the story is set twice, once for wide screens and once for narrow ones ----
  let W = 0, H = 0, bw = 0, bh = 0, aspect = 1, narrow = false, page = null, tPage = null, tOrder = null, first = null, final = null, half = 1, y0 = 0, y1 = 0, fit = null, hero = null, lens = null, lensFit = [2, 0], scale = 1;
  let live = null, still = null, accs = null;
  const limit = Math.min(g.getParameter(g.MAX_TEXTURE_SIZE), 4096);
  function layout(force) {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height || (!force && Math.abs(r.width - bw) < 1 && Math.abs(r.height - bh) < 1)) return;
    bw = r.width; bh = r.height; aspect = bw / bh; const n = aspect < .95;
    if (!page || n !== narrow) {
      narrow = n; root.classList.toggle('narrow', narrow);
      const o = narrow ? { measure: 15.2, titleSize: 1.6 } : { measure: 19.4, titleSize: 2.0 };
      page = typeset({ ...o, density: touch ? 112 : 150 });
      if (Math.max(page.canvas.width, page.canvas.height) > limit) page = typeset({ ...o, density: Math.floor(.98 * page.density * limit / Math.max(page.canvas.width, page.canvas.height)) });
      if (tPage) g.deleteTexture(tPage); tPage = gl.tex({ source: page.canvas, mips: true, max: 8 }); page.canvas.width = page.canvas.height = 1;
      if (tOrder) g.deleteTexture(tOrder); tOrder = gl.tex({ source: page.order }); page.order.width = 1;
      half = page.measure / 2 + (narrow ? .92 : 1.5); y0 = page.gust - .69; // opening frame: "sudden gust" sits in the glass
      y1 = page.last - 1 - R - .55;
    }
    const dpr = Math.min(devicePixelRatio || 1, touch ? 2.5 : 2), cap = touch ? 2.2e6 : 4.6e6, k = Math.min(1, Math.sqrt(cap / (bw * bh * dpr * dpr)));
    W = Math.round(bw * dpr * k); H = Math.round(bh * dpr * k); canvas.width = W; canvas.height = H;
    [still, ...(accs || [])].forEach((t) => gl.free(t)); still = gl.target(W, H); accs = [gl.target(W, H), gl.target(W, H)];
    scale = Math.min(1, Math.sqrt((touch ? 1.0e6 : 2.6e6) / (W * H))); sizeLive();

    // the whole page, square on, inside the space the words leave free
    const safe = $('.safe').getBoundingClientRect(), top = page.top - .1, foot = y1 - R - .5, span = top - foot, end = $('[data-at="end"]');
    const x0 = narrow ? 0 : $('.intro').getBoundingClientRect().right + bw * .03, x1 = narrow ? bw : bw - bw * .035;
    const a = safe.top + (narrow ? 6 : bh * .035), b = narrow ? end.getBoundingClientRect().top - 12 : safe.bottom - bh * .03;
    const upp = Math.max(span / (b - a), (2 * half + (narrow ? .5 : .2)) / (x1 - x0)); // lines of text per css pixel
    const V = upp * bh, cx = ((x0 + x1) / 2 - bw / 2) * upp, cy = ((a + b) / 2 - bh / 2) * upp; // where the page's middle should sit, relative to the screen's
    const fov = .30, sx = -cx / (V / 2), sy = cy / (V / 2);
    fit = { x: 0, y: (top + foot) / 2, tilt: 0, az: 0, roll: 0, V, fov, sx, sy, ap: 0 };
    hero = narrow ? { x: -5.0, y: 0, tilt: .62, az: -.24, roll: -.05, V: 18.6, fov: .36, sx: 0, sy: .33, ap: .10 }
      : { x: -5.6, y: 0, tilt: .62, az: -.34, roll: -.03, V: 12.2, fov: .42, sx: -.18, sy: .14, ap: .09 };
    if (narrow) hero.sy += Math.max(0, $('.intro').getBoundingClientRect().bottom / bh - .19) * 2.4;
    const LV = Math.max(10.5, 14.2 / aspect);
    lens = { x: -1.3, y: y1, tilt: 0, az: 0, roll: 0, V: LV, fov: .30, sx: 0, sy: narrow ? .12 : 0, ap: 0 };
    // the first and last frames, shared with the chapters on either side
    const px = Math.min(bw * .07, bh * .09), e = page.end, flat = { tilt: 0, az: 0, roll: 0, fov: .30, sx: 0, sy: 0, ap: 0 };
    first = { ...flat, x: page.title.x, y: page.title.y, V: page.title.size * bh / px, px }; first.rod = first.y + first.V / 2 + 7.5;
    final = { ...flat, x: (e.a + e.b) / 2, y: (e.y0 + e.y1) / 2, V: .15 / CUT.half };
    lensFit = magnification(LV / 2 / Math.tan(.15)); wake();
  }
  function sizeLive() { gl.free(live); live = gl.target(Math.round(W * scale), Math.round(H * scale), true); }

  // ---- state ----
  let s = 0, target = 0, forced = null, near = 0, nearTo = 0, n = 0, busy = 3, running = false, last = 0, seen = 0, slow = 0, manual = false, visible = true;
  const track = () => Math.max(1, root.scrollHeight - innerHeight);
  const read = () => { target = clamp(forced ?? scrollY / track()); wake(); };
  function wake() { busy = 3; n = 0; if (!running && !manual) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  const rodAt = (v) => mix(y0, y1, clamp(v / ROLLED));
  let arrive = 1, exit = 0; // sent by a parent page round its cuts. Used as they come: only the page's own motion is smoothed.
  const blend = (c, to, k) => { for (const q in c) c[q] = q === 'V' ? Math.exp(mix(Math.log(c.V), Math.log(to.V), k)) : mix(c[q], to[q], k); };
  const lensOn = () => near * (1 - ease(0, .4, exit)) * ease(.6, 1, arrive), rodNow = () => mix(first.rod, rodAt(s), ease(.10, .97, arrive)) - 3 * ease(0, .7, exit);

  function camera() {
    const k = calm.matches ? 1 : ease(.03, .50, s), y = rodAt(s), close = lensOn(), h = { ...hero, y: y + (narrow ? .2 : .5) }, c = {};
    for (const q in fit) c[q] = q === 'V' ? Math.exp(mix(Math.log(h.V), Math.log(fit.V), k)) : mix(h[q], fit[q], k);
    if (close > 0) for (const q in c) c[q] = mix(c[q], lens[q], close);
    const a = 1 - ease(.12, 1, arrive), b = ease(0, .74, exit), lift = (1 - a) * (1 - b);
    if (a) blend(c, first, a); if (b) { const V = c.V, x = (c.x - final.x) / V, y = (c.y - final.y) / V; blend(c, final, b); c.x = final.x + x * (1 - b) * c.V; c.y = final.y + y * (1 - b) * c.V; /* the word stays in sight all the way down */ const w = Math.sin(Math.PI * b); c.tilt += .5 * w * w; c.az += .22 * w * w; c.ap += .03 * w * w; }
    const t = Math.tan(c.fov / 2), d = c.V / 2 / t, st = Math.sin(c.tilt), ct = Math.cos(c.tilt), sa = Math.sin(c.az), ca = Math.cos(c.az);
    const Z = [sa * st, -ca * st, ct]; let X = [ca, sa, 0], Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    const cr = Math.cos(c.roll), sr = Math.sin(c.roll), X2 = X.map((v, i) => v * cr + Y[i] * sr), Y2 = Y.map((v, i) => v * cr - X[i] * sr);
    const z = R * (1 - k) * .9 * lift, E = [c.x + Z[0] * d, c.y + Z[1] * d, z + Z[2] * d];
    return { E, X: X2, Y: Y2, Z, t, d, c, y: rodNow(), k };
  }

  function draw() {
    const cam = camera(), close = lensOn(), on = ease(.55, 1, close), e = page.end, run = ease(.30, .80, exit) ** 2, reach = final.V * Math.max(aspect, 1) * 2.4;
    const u = { tPage, tWord, tCaustic, uPage: [page.left, page.top, page.w, page.h], uDensity: page.density, uShift: [cam.c.sx, cam.c.sy], uEye: cam.E, uX: cam.X, uY: cam.Y, uZ: cam.Z,
      uTan: cam.t, uAperture: cam.c.ap, uFocus: cam.d, uRod: cam.y, uHalf: half, uFade: mix(.60, .45, ease(.78, .93, s)) * (1 - ease(.08, .5, exit)), uInk: 1 - ease(.1, .6, close), uWord: [on, lensFit[0], lensFit[1], 2.75], uWordX: lens.x,
      tOrder, uPrint: arrive < 1 ? mix(0, page.words + 3, clamp((arrive - .12) / .5)) : 999, uTitle: +(arrive >= HAND), uTitleY: page.title.foot,
      // a black marker goes over the last highlight, runs on past the edge of the page, and thins
      uGrid: 1 - ease(.2, .4, exit), uBarOn: +(exit > .30), uBar: [mix(e.a, e.a - reach, ease(.52, .82, exit)), mix(e.a + .001, e.b + reach, run), final.y, mix((e.y1 - e.y0) / 2, .15, ease(.55, .85, exit))], uLast: [e.a, e.b, e.y0, e.y1], uHold: +(e.a + (e.b - e.a + reach) * run < e.b + .05) };
    const quiet = busy === 0;
    if (!quiet || n === 0) {
      gl.draw(pLive, live, live.w, live.h, { ...u, uRes: [live.w, live.h], uJit: [0, 0], uSeed: 0 }); g.bindTexture(g.TEXTURE_2D, live.t); g.generateMipmap(g.TEXTURE_2D);
    }
    if (quiet) for (let i = 0; i < 2 && n < SAMPLES; i++) {
      n++; const jx = (n * .7548776662) % 1 - .5, jy = (n * .5698402910) % 1 - .5;
      gl.draw(pStill, still, W, H, { ...u, uRes: [W, H], uJit: [jx, jy], uSeed: n }); gl.draw(pAcc, accs[1], W, H, { a: accs[0].t, b: still.t, k: 1 / n }); accs.reverse();
    }
    gl.draw(pPrint, null, W, H, { live: live.t, still: accs[0].t, uRes: [W, H], w: quiet ? ease(4, 26, n) : 0, uFlat: Math.max(1 - ease(0, HAND, arrive), ease(.86, .98, exit)), uBand: exit > 0 ? CUT.half : 0 });
    return cam;
  }

  const lines = [...document.querySelectorAll('[data-in]')].map((e) => ({ e, a: +e.dataset.in, b: +e.dataset.out }));
  // At the cut the title is ordinary HTML, set exactly as the chapter before leaves it. Over the first moments it settles into the page's own ink, and the page takes over.
  const HAND = .12, cue = $('.cue'), INK = [12, 17, 27], WET = [39, 43, 53]; let cued0 = false;
  function title() {
    const on = arrive < HAND; if (!on && !cued0) return; cued0 = on; cue.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
    const k = ease(.01, HAND * .92, arrive); cue.style.fontSize = `${first.px}px`; cue.style.color = `rgb(${INK.map((v, i) => mix(v, WET[i], k)).join(' ')})`;
    cue.style.fontVariationSettings = k ? `"opsz" ${mix(clamp(first.px, 7, 72), 72, k)}` : 'normal';
  }
  function words() {
    title(); const cut = ease(.8, 1, arrive) * (1 - ease(0, .12, exit));
    for (const { e, a, b } of lines) {
      const intro = e.classList.contains('intro'); let o = (a < 0 ? 1 : ease(a, a + .05, s)) * (b > 1 ? 1 : 1 - ease(b - .05, b, s)); if (intro) o = narrow ? 1 - ease(.015, .075, s) : 1;
      if (e.dataset.at === 'end') o *= near > 0 || nearTo ? 1 - ease(0, .3, near) : 1; if (e.dataset.at === 'read') o = ease(.4, .9, near);
      o *= cut; e.style.opacity = o; e.inert = o < .5; e.style.visibility = o > .004 ? 'visible' : 'hidden';
    }
  }

  function step(dt) {
    const was = s, w0 = near, d = target - s, k = 1 - Math.exp(-dt / .07);
    s = calm.matches || Math.abs(d) < 2e-4 ? target : s + d * k;
    if (near !== nearTo) { near = calm.matches ? nearTo : clamp(near + Math.sign(nearTo - near) * dt / .95); if (nearTo && near === 1) begin(); if (!near && refocus) { refocus = false; words(); $('#try').focus({ preventScroll: true }); } }
    if (s === was && near === w0) busy = Math.max(0, busy - 1); else { busy = 3; n = 0; }
    read1(dt);
  }
  function frame(now) {
    if (manual) { running = false; return; }
    const ms = now - last, dt = clamp(ms / 1000, .001, .05); last = now; step(dt); if (visible || busy < 2) { draw(); words(); } // out of sight the clocks keep going, and only the pictures of a settled page are drawn
    if (visible && busy > 0 && ++seen > 12) { slow = mix(slow || ms, ms, .08); if (seen > 40 && slow > 24 && scale > .45) { scale *= .82; seen = 0; slow = 0; sizeLive(); } }
    if (busy > 0 || n < SAMPLES || playing) requestAnimationFrame(frame); else running = false;
  }

  // ---- one word at a time, only when asked ----
  const all = WORDS.flat(), play = $('#play'), rate = $('#rate'), out = $('#rate-out'); let at = 0, playing = false, left = 0, cued = 0;
  const show = () => { gl.update(tWord, setWord(all[at])); left = hold(all[at]); n = 0; busy = Math.max(busy, 1); };
  const hold = ({ text }) => 60 / rate.value * (/[.]$/.test(text) ? 2.1 : /[,:]$/.test(text) ? 1.5 : 1) * (text.length > 8 ? 1.2 : 1);
  const label = () => { play.textContent = playing ? 'Pause' : at >= all.length - 1 ? 'Read it again' : 'Play'; };
  function begin() { cued = .45; playing = true; label(); }
  function read1(dt) {
    if (!playing || near < 1) return; if (cued > 0) { cued -= dt; return; }
    left -= dt; if (left > 0) return;
    if (at < all.length - 1) { at++; show(); } else { playing = false; label(); }
  }
  let leftAt = 0, refocus = false;
  function enter() { at = 0; show(); nearTo = 1; leftAt = target; label(); wake(); play.focus({ preventScroll: true }); }
  function leave(back) { if (!nearTo) return; nearTo = 0; playing = false; wake(); refocus = back; }
  $('#try').addEventListener('click', enter); $('#back').addEventListener('click', () => leave(true));
  play.addEventListener('click', () => { if (!playing && at >= all.length - 1) { at = 0; show(); } playing = !playing; label(); wake(); });
  rate.addEventListener('input', () => { out.textContent = `${rate.value} words a minute`; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(true); });
  const moved = () => { if (nearTo && Math.abs(target - leftAt) > .012) leave(false); };

  // ---- hand on the rod ----
  let drag = null; const stage = $('.stage');
  const seek = (v) => { v = clamp(v); if (forced !== null) { forced = v; read(); parent.postMessage({ type: 'portfolio:seek', progress: v }, location.origin); } else scrollTo({ top: v * track(), behavior: 'instant' }); };
  function hit(e) { // is the pointer over the glass?
    const { E, X, Y, Z, t, c, y } = camera(), r = canvas.getBoundingClientRect(), a = ((e.clientX - r.left) / r.width * 2 - 1) * aspect + c.sx, b = 1 - (e.clientY - r.top) / r.height * 2 + c.sy;
    const d = [0, 1, 2].map((i) => X[i] * a * t + Y[i] * b * t - Z[i]), q = (R - E[2]) / d[2], py = E[1] + d[1] * q, px = E[0] + d[0] * q; return Math.abs(px) < half + .3 && Math.abs(py - y) < R * 1.25 && near === 0 && arrive === 1 && exit === 0;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || arrive < 1 || exit > 0) return; if (e.pointerType === 'mouse' ? !hit(e) : false) return;
    drag = { x: e.clientX, y: e.clientY, s: target, live: e.pointerType === 'mouse', k: ROLLED / (y0 - y1) * camera().c.V / bh }; if (drag.live) { stage.setPointerCapture(e.pointerId); stage.classList.add('held'); }
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) { if (e.pointerType === 'mouse') stage.classList.toggle('over', hit(e)); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (e.pointerType === 'mouse') seek(drag.s + dy * drag.k); else { if (!drag.live && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) drag.live = true; if (drag.live) seek(drag.s + dx / bw * .9); } // a sideways swipe leaves scrolling alone
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, () => { drag = null; stage.classList.remove('held'); });
  const roll = $('#roll'); roll.addEventListener('input', () => seek(roll.value / 100 * ROLLED));

  addEventListener('scroll', () => { if (forced === null) { read(); moved(); roll.value = Math.round(clamp(target / ROLLED) * 100); } }, { passive: true });
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== parent) return; if (e.data?.type === 'portfolio:visibility') { visible = e.data.visible !== false; return; }
    if (e.data?.type === 'portfolio:transition') {
      const a = calm.matches ? 1 : clamp(e.data.enter), b = calm.matches ? 0 : clamp(e.data.exit); if (!Number.isFinite(a) || !Number.isFinite(b) || (a === arrive && b === exit)) return;
      arrive = a; exit = b; if (exit > .02) leave(false); wake(); return; // scrolling on puts the reading lens down
    }
    if (e.data?.type !== 'portfolio:progress' || !Number.isFinite(e.data.progress)) return;
    root.classList.add('framed'); const to = clamp(e.data.progress); if (to !== forced) { forced = to; read(); } moved(); roll.value = Math.round(clamp(target / ROLLED) * 100);
  });
  addEventListener('resize', () => { layout(); read(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback(); });
  if (framed) root.classList.add('framed');
  document.querySelectorAll('[data-count]').forEach((e) => { e.textContent = COUNT[e.dataset.count]; });
  layout(true); target = clamp(forced ?? scrollY / track()); s = target; step(.016); draw(); words(); root.classList.add('ready'); wake();

  // for tools/capture.mjs
  window.tldr = { get n() { return n; }, get s() { return s; }, get at() { return at; }, get near() { return near; }, get slow() { return slow; }, get size() { return [W, H, scale]; }, SAMPLES, page: () => page, jump(v) { scrollTo({ top: v * track(), behavior: 'instant' }); read(); s = target; wake(); } };
}
function fallback() { root.classList.remove('js', 'ready'); root.classList.add('flat'); document.querySelectorAll('[data-in]').forEach((e) => { e.removeAttribute('style'); e.inert = false; }); }
start().catch((e) => { console.error(e); fallback(); });
