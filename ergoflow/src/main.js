import * as T from '../../vendor/three.module.min.js';
import { makeDesk, PANEL } from './desk.js'; import { U, material } from './shade.js'; import { makeJoins, PLATES } from './joins.js'; import { makePost } from './post.js'; import { makeScreen } from './screen.js'; import { SHOTS, SETTLE, LEAVE, curve } from './shots.js'; import { STAKES, CARE, MODELS, choose, nearest, why } from './choice.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement, framed = root.classList.contains('framed'), Q = new URLSearchParams(location.search), manualClock = Q.has('manual');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('canvas'), stage = $('.stage'), panel = $('.panel'), open = $('.open'), end = $('.end'), radios = $$('.task input'), range = $('.care input'), pickE = $('.pick'), whyE = $('.why'), screen = makeScreen(panel);

let enter = 1, exit = 0, joins, sent = -1, joined = '';
let p = 0, want = 0, W = 0, H = 0, tall = false, dirty = true, painted = '', textDirty = true, visible = true, cam3, said = '';
const s = { slip: STAKES[0].slip, care: CARE.start, w: [1, 0, 0], rise: 0 }, hand = { stake: null, care: null };
// left alone, scrolling raises the stakes twice while the job and the priorities stay put
const script = p => STAKES[0].slip + (STAKES[1].slip - STAKES[0].slip) * ss(.565, .605, p) + (STAKES[2].slip - STAKES[1].slip) * ss(.65, .695, p);
// reduced motion: three stills instead of a journey
const view = p => (calm.matches ? (p < .26 ? 0 : p < .9 ? SETTLE + .02 : 1) : p);

function decide(dt) { const slipTo = hand.stake === null ? script(p) : STAKES[hand.stake].slip, careTo = hand.care ?? CARE.start, now = calm.matches || !dt, e = now ? 1 : 1 - Math.exp(-dt * 11), near = (a, b) => Math.abs(a - b) < 1e-3; let busy = false;
  if (hand.stake === null) s.slip = Math.abs(s.slip - slipTo) < .25 || now ? slipTo : (busy = true, mix(s.slip, slipTo, e)); else { s.slip = near(s.slip, slipTo) ? slipTo : (busy = true, mix(s.slip, slipTo, e)); } s.care = near(s.care, careTo) ? careTo : (busy = true, mix(s.care, careTo, now ? 1 : 1 - Math.exp(-dt * 22)));
  const win = choose(s.slip, s.care); s.w.forEach((v, i) => { const t = +(i === win); if (v !== t) { s.w[i] = Math.abs(v - t) < .01 || now ? t : mix(v, t, 1 - Math.exp(-dt * 16)); busy = true; } });
  const stake = hand.stake ?? nearest(s.slip), words = why(stake, win), key = stake + '|' + win; if (said !== key) { said = key; radios[stake].checked = true; $('.task em').textContent = STAKES[stake].what + '.';
    if(s.doc!==stake){s.doc=stake;s.replay=false;s.elapsed=0;}
    pickE.textContent = MODELS[win].name + ' model'; whyE.textContent = words; textDirty = true; } if (hand.care === null && +range.value !== Math.round(careTo * 100)) range.value = careTo * 100; return busy; }

// ---- camera
const cam = new T.PerspectiveCamera(34, 1, .5, 400), pc = new T.Vector3(), pn = new T.Vector3(), tmp = new T.Vector3(); let lens = {}, tracks, flat = [0, 0];
{ const g = new T.Group(); g.position.set(...PANEL.pivot); g.rotation.x = -PANEL.tilt; g.updateMatrixWorld(); pc.set(0, PANEL.y, .034).applyMatrix4(g.matrixWorld); pn.set(0, 0, 1).transformDirection(g.matrixWorld); cam3 = g.matrixWorld.clone(); }
function plan() { const L = screen.L, fov = 30, d = PANEL.w * H / (L.PW * 2 * Math.tan(fov * Math.PI / 360)), at = pc.clone().addScaledVector(pn, d).toArray(), hold = q => ({ p: q, at, to: pc.toArray(), f: pc.toArray(), fov, D: .35 });
  const K = SHOTS[tall ? 'tall' : 'wide'].map(k => (k === 'settle' ? hold(SETTLE) : k === 'leave' ? hold(LEAVE) : k)), ps = K.map(k => k.p), c = f => curve(ps, K.map(f)), v = n => [0, 1, 2].map(i => c(k => k[n][i])); tracks = { at: v('at'), to: v('to'), f: v('f'), fov: c(k => k.fov), D: c(k => k.D) }; flat = [-Math.round(L.ox), -Math.round(L.oy)];
  const first = K[0], h = 1e-3, slope = n => tracks[n].map(f => (f(h) - f(0)) / h); joins?.plan(W / H, tall, first, K.at(-1), { at: slope('at'), to: slope('to'), f: slope('f') }); joined = ''; }
function shoot(q) { const j = enter < 1 ? joins.into(enter, cam) : exit > 0 ? joins.out(exit, cam) : null; if (!j) { cam.position.set(...tracks.at.map(f => f(q))); cam.up.set(0, 1, 0); cam.lookAt(...tracks.to.map(f => f(q))); cam.fov = tracks.fov(q); } cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); tmp.set(...(j ? j.f : tracks.f.map(f => f(q)))).applyMatrix4(cam.matrixWorldInverse); lens = { zf: Math.max(.5, -tmp.z), D: j ? j.D : tracks.D(q), grade: ss(0, .3, enter) * (1 - ss(.8, .97, exit)) * (1 - ss(SETTLE - .1, SETTLE - .02, q) * (1 - ss(LEAVE, LEAVE + .06, q))) }; }
const local = new T.Matrix4(), full = new T.Matrix4(), vp = new T.Matrix4();
function pin(q) { // the page is glued to the glass; once it fills the view it snaps to whole pixels
  if (q >= SETTLE && q <= LEAVE) { panel.style.transform = `translate(${flat[0]}px,${flat[1]}px)`; return; }
  const k = PANEL.w / screen.L.PW; local.set(k, 0, 0, -PANEL.w / 2, 0, -k, 0, PANEL.y + PANEL.h / 2, 0, 0, 0, .034, 0, 0, 0, 1); vp.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 0, 0, 0, 0, 0, 1); full.copy(vp).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(cam3).multiply(local); const e = full.elements; e[8] = e[9] = e[11] = 0; e[10] = 1; const w = e[15]; panel.style.transform = `matrix3d(${e.map((x, i) => (i === 10 ? 1 : x / w)).map(x => +x.toFixed(10)).join()})`; }
const set = (e, o) => { o = o < .004 ? 0 : o > .996 ? 1 : +o.toFixed(3); if (e._o === o) return; e._o = o; e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden'; };

// ---- hands on
$('.proof').addEventListener('click',()=>{s.replay=true;s.elapsed=0;dirty=true;});
const touch = () => {
  dirty = true;
  if (framed) parent.postMessage({ type: 'portfolio:choice', ...hand }, location.origin);
};
radios.forEach((r, i) => r.addEventListener('change', () => { hand.stake = i; touch(); }));
range.addEventListener('input', () => { hand.care = range.value / 100; if (hand.stake === null) hand.stake = nearest(s.slip); touch(); });
// ---- progress in: native scroll, or the parent page when framed
const read = () => { if (!framed) want = clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight)); };
addEventListener('scroll', read, { passive: true }); let restored = false;
addEventListener('message', e => {
  if (e.source !== parent || e.origin !== location.origin) return;
  if (e.data?.type === 'portfolio:progress' && Number.isFinite(e.data.progress)) {
    want = clamp(e.data.progress);
    const c = e.data.choice;
    if (!restored && want >= .3 && c && [0, 1, 2].includes(c.stake) && (c.care === null || Number.isFinite(c.care))) {
      hand.stake = c.stake;
      hand.care = c.care;
      range.value = (hand.care ?? CARE.start) * 100;
      dirty = true;
    }
    restored = true;
  } else if (e.origin === location.origin && e.source === parent && e.data?.type === 'portfolio:visibility') visible = e.data.visible !== false; else if (e.origin === location.origin && e.source === parent && parent !== self && e.data?.type === 'portfolio:transition') { const c = calm.matches, a = c || !Number.isFinite(e.data.enter) ? 1 : clamp(e.data.enter), b = c || !Number.isFinite(e.data.exit) ? 0 : clamp(e.data.exit); if (a !== enter || b !== exit) { enter = a; exit = b; dirty = true; } } });
// the next chapter runs the model picked here. Only a settled choice is worth telling.
const tell = i => { if (parent === self || i === sent) return; sent = i; parent.postMessage({ type: 'portfolio:model', index: i }, location.origin); };
const still = () => { root.classList.add('still'); root.classList.remove('js'); };

let r; try { r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { still(); throw e; }
r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = false; r.setClearColor(0, 1);
try {
  r.debug.checkShaderErrors = Q.has('debug'); addEventListener('pagehide', e => { if (!e.persisted) r.forceContextLoss(); }); // hand the memory back at once
  // Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
  let rested = performance.now(); const breathe = async () => { if (performance.now() - rested > 6) { await new Promise(f => setTimeout(f)); rested = performance.now(); } };
  await Promise.all([400, 500].map(w => document.fonts.load(`${w} 20px "Instrument Sans"`)));
  const small = Math.min(screen_w(), innerHeight) < 600, desk = await makeDesk(small, breathe), post = makePost(r, small), tex = new T.CanvasTexture(screen.canvas); tex.colorSpace = T.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 8; U.tScreen.value = tex;
  joins = makeJoins(desk, material('tile', { col: [.361, .0118, .0078], rough: .34, f0: [.045, .045, .045] }));
  { await breathe(); r.setRenderTarget(post.main); const jobs = [[desk.scene, cam], [desk.cover, cam], post.warm].map(([s, c]) => r.compileAsync(s, c)); r.setRenderTarget(null); await Promise.all(jobs); } // every program, built in parallel before it is needed
  function screen_w() { return innerWidth; }
  let q = 1, slow = 0, frames = 0, pressed = -1, prev = 0, last = performance.now();
  const fit = () => { read(); W = stage.clientWidth; H = stage.clientHeight; tall = W < H; screen.layout(W, H); plan(); const px = Q.has('dpr') ? +Q.get('dpr') : Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(3.6e6 / (W * H * px * px))) * px * q, a = Math.round(W * k) & ~1, b = Math.round(H * k) & ~1; r.setPixelRatio(1); r.setSize(a, b, false); post.size(a, b); textDirty = dirty = true; };
  let stale = false, drawn = false; const draw = () => { stale = false; drawn = true; post.render(desk.scene, cam, lens); };
  const render = dt => { const v = view(p); if (p < .3 && (hand.stake !== null || hand.care !== null)) hand.stake = hand.care = null; const busy = decide(dt); s.instant = !dt; s.rise = calm.matches ? +(v > .2) : ss(.265, .43, p);
    const thresholds=[[.455,.55],[.586,.65],[.68,.79]];
    const [from,to]=thresholds[s.doc];
    if (s.elapsed===undefined)s.elapsed=0;
    s.elapsed+=dt;
    s.reveal=calm.matches?1:hand.stake===null?s.doc===0?1:ss(from-.02,from+.02,p):ss(0,.25,s.elapsed);
    s.edit=calm.matches?1:hand.stake===null&&!s.replay?ss(from,to,p):dt===0?1:ss(.35,1.3,s.elapsed);
    const covered = v >= SETTLE && v <= LEAVE; let showDom = calm.matches ? v > .2 : ss(SETTLE - .035, SETTLE - .004, v);
    const press = calm.matches ? 0 : ss(.222, .25, p) * (1 - ss(.268, .30, p)); if (!covered && press !== pressed) { pressed = press; desk.press(press); desk.castShadow(r); }
    const win = choose(hand.stake === null ? script(p) : STAKES[hand.stake].slip, hand.care ?? CARE.start); if (p >= .8) tell(win); // where the choice is heading, not where the easing has got to
    const js = exit > 0 ? [exit, win, W, H].join() : ''; if (js !== joined) { joined = js; const L = screen.L, R = $('.result'); joins.set(exit, PLATES[win], ((L.ox + R.offsetLeft) / L.PW - .5) * PANEL.w + 1.4, PANEL.y + (.5 - (L.oy + R.offsetTop + pickE.offsetHeight / 2) / L.PH) * PANEL.h); desk.scene.updateMatrixWorld(); if (exit < .76) desk.castShadow(r); }
    U.uWake.value = ss(.3, .8, enter);
    shoot(v); showDom *= 1 - ss(0, .06, exit); set(panel, showDom); panel.style.pointerEvents = showDom > .9 ? 'auto' : 'none'; if (showDom) pin(v); set(open, (1 - ss(.10, .165, v)) * ss(.84, 1, enter)); set(end, ss(.90, .95, v) * (1 - ss(0, .1, exit)));
    { const key = [s.edit,s.reveal,s.slip, s.care, s.w, s.rise, said, W, H].join(); if (key !== painted) { painted = key; if (textDirty) { screen.measure(); textDirty = false; } screen.paint(s); tex.needsUpdate = true; } if (covered) stale = false; else if (visible || !drawn) draw(); else stale = true; }
    return busy || ((s.replay || hand.stake!==null) && s.edit<1); };
  const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; const d = want - p; let moved = false; if (d) { p = calm.matches || framed || Math.abs(d) < 1.5e-4 ? want : p + d * (1 - Math.exp(-dt * 16)); moved = true; } if (dirty || moved) { dirty = render(dt); if (visible && ++frames > 20 && prev && !document.hidden && q > .5) { slow = now - prev > 25 ? slow + 1 : Math.max(0, slow - .5); if (slow > 16) { q *= .8; slow = 0; frames = 0; fit(); } } prev = now; } else { prev = 0; if (stale) draw(); /* out of sight only the settled picture is drawn */ } requestAnimationFrame(frame); };
  fit(); p = want; new ResizeObserver(() => { if (stage.clientWidth !== W || stage.clientHeight !== H) fit(); }).observe(stage); calm.addEventListener('change', () => { dirty = true; }); document.fonts.ready.then(() => { textDirty = dirty = true; painted = ''; });
  render(0); root.classList.add('ready'); if (parent !== self) parent.postMessage({ type: 'portfolio:ready' }, location.origin); if (!manualClock) requestAnimationFrame(t => { last = t; frame(t); });
  window.ergoflow = { get state() { return { p, ...s, w: [...s.w], pick: choose(s.slip, s.care), hand: { ...hand }, scale: q, draws: r.info.render.calls }; }, jump(x) { if (!framed) scrollTo(0, x * (root.scrollHeight - innerHeight)); want = p = x; for (let i = 0; i < 2; i++) render(0); dirty = true; }, shots: SHOTS, replan() { plan(); render(0); }, cam, screen };
} catch (e) { console.error(e); still(); }
