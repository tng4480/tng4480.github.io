import * as T from '../../vendor/three.module.min.js';
import { makeWorld } from './world.js'; import { makeMic } from './mic.js'; import { makePost } from './post.js'; import { makeJoin } from './join.js'; import { SCREEN } from './layout.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement, framed = root.classList.contains('framed'), Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('canvas'), stage = $('.stage'), note = $('.note'), aside = $('.aside'), source = $('.source'), flight = $('.flight'), label = $('.label'), open = $('.open'), says = $$('.say');

// ---- the script: split every line into words so they can arrive as they are heard
const words = []; for (const s of says) { s.t0 = +s.dataset.in; const span = s.querySelector('span'), list = []; const cut = (n, k) => { for (const c of [...n.childNodes]) { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.data.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s/.test(w)) return f.append(w); const e = document.createElement('span'); e.textContent = w; list.push({ e, k }); f.append(e); }); c.replaceWith(f); } else cut(c, c.dataset.k); } }; cut(span, null); s.words = list; list.forEach((w, i) => { w.t = s.t0 + .01 + i * .0034; words.push(w); }); }
const ORDER = ['no review cycling - giving swelling stairs house weeks knee', 'review cycling no giving - - - swelling stairs house weeks knee'].map(s => s.split(' ')); // lowest line first, so nobody overtakes
const keys = $$('.say i').map((src, i) => { const k = src.dataset.k, dst = note.querySelector(`[data-k="${k}"]`), a = document.createElement('span'), b = document.createElement('span'), c = document.createElement('em'); a.textContent = src.textContent; b.textContent = dst.textContent; flight.append(c, a, b); return { k, i, src, dst, a, b, c, line: src.closest('.say'), same: src.textContent === dst.textContent }; });
const byK = Object.fromEntries(keys.map(k => [k.k, k])), rest = [...note.querySelectorAll('.top,:scope>h3,h2>span,:scope>p:not(.top)>span')], late = $$('.note .late');

// ---- timeline (p runs 0..1)
const T0 = .45, STEP = .0125, FLY = .15, LAND = .72, DRY = .75; // phrases leave, take this long, all home by LAND
let enter = 1, exit = 0, hold = { words: 1, page: 1, moved: false };
let p = 0, want = 0, active = null, chosen = null, pull = 0, dirty = true, visible = true, begun = false, W = 0, H = 0, tall = false, time = 0;
const shots = { wide: [
  { p: 0, at: [.09, 1.03, 1.24], to: [0, .875, -.6], fov: 43, zf: .7, D: .0125 }, { p: .4, at: [.02, 1.09, 1.27], to: [0, .93, -.6], fov: 44, zf: .76, D: .01 },
  { p: .53, at: [-.62, 1.24, .42], to: [.25, 1.0, -.72], fov: 40, zf: 1.2, D: .01 }, { p: .65, at: [-.91, 1.118, -.68], to: [1, 1.118, -.68], fov: 38, zf: 1.03, D: .011 } ],
 tall: [
  { p: 0, at: [.34, 1.2, 1.36], to: [-.47, .98, -.6], fov: 57, zf: .92, D: .012 }, { p: .4, at: [.14, 1.25, 1.44], to: [-.1, 1.06, -.6], fov: 57, zf: 1.0, D: .01 },
  { p: .53, at: [-.6, 1.3, .5], to: [.25, 1.0, -.8], fov: 52, zf: 1.2, D: .01 }, { p: .65, at: [-.86, 1.118, -.95], to: [1, 1.118, -.95], fov: 50, zf: .98, D: .011 } ] };
const cam = new T.PerspectiveCamera(38, 1, .05, 30), v = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), m4 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
const curve = {}; for (const k in shots) curve[k] = new T.CatmullRomCurve3(shots[k].map(s => new T.Vector3(...s.at)), false, 'centripetal');
const look = (s, q) => q.setFromRotationMatrix(m4.lookAt(v.set(...s.at), new T.Vector3(...s.to), UP));
let lens;
function shoot(p) { const S = shots[tall ? 'tall' : 'wide'], n = S.length - 1; let i = 0; while (i < n - 1 && p > S[i + 1].p) i++; const a = S[i], b = S[i + 1]; let t = clamp((p - a.p) / (b.p - a.p)); // gentle at the ends only
  const e = i === 0 ? t * t * (2 - t) * .0 + t * t * (1.6 - .6 * t) : i === n - 1 ? 1 - (1 - t) ** 2 * (1 + .0 * t) : t; curve[tall ? 'tall' : 'wide'].getPoint((i + e) / n, cam.position); if (p >= S[n].p) cam.position.set(...S[n].at); cam.quaternion.slerpQuaternions(look(a, q0), look(b, q1), i === 0 ? e : i === n - 1 ? e : t); cam.fov = mix(a.fov, b.fov, e); lens = { zf: mix(a.zf, b.zf, e), D: mix(a.D, b.D, e), exposure: 1.72 };
  cam.aspect = W / H; cam.clearViewOffset(); if (tall) { const k = ss(.4, .65, p) * (1 - ss(.12, .5, exit)), s = (.5 - (H - 34 - noteH() / 2) / H) * k; cam.setViewOffset(W, H, 0, s * H, W, H); } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
const noteW = () => { const s = shots[tall ? 'tall' : 'wide'].at(-1), D = SCREEN.x - s.at[0]; return SCREEN.w / (2 * D * Math.tan(s.fov * Math.PI / 360)) * H; }, noteH = () => noteW() * 1.5;

// ---- layout is measured once per resize; every frame after that is arithmetic
let nw = 456;
function measure() { W = stage.clientWidth; H = stage.clientHeight; tall = W < H; 
  if (tall) { const f = 2 * Math.atan(SCREEN.w / (2 * .98 * Math.min((W - 24) / H, (H * .64) / 1.5 / H))) * 180 / Math.PI; shots.tall.at(-1).fov = f; }
  nw = noteW(); note.style.setProperty('--note', nw + 'px'); note.style.transform = 'none'; const box = (e, o) => { const r = e.getBoundingClientRect(), b = o.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(e).fontSize) }; };
  for (const k of keys) { k.line.style.transform = ''; k.A = box(k.src, stage); k.B = box(k.dst, note); const cs = getComputedStyle(k.dst); k.b.style.fontWeight = cs.fontWeight; k.b.style.letterSpacing = '-.012em'; k.a.style.letterSpacing = '-.018em'; k.a.style.fontSize = k.b.style.fontSize = '40px'; k.aw = k.a.offsetWidth; k.bw = k.b.offsetWidth; k.fh = k.a.offsetHeight; k.order = ORDER[+tall].indexOf(k.k); k.pale = !tall && k.line.classList.contains('patient'); }
  { const S = shots[tall ? 'tall' : 'wide'].at(-1), D = SCREEN.x - S.at[0], f = H / (2 * D * Math.tan(S.fov * Math.PI / 360)); rest0 = [Math.round(W / 2 + (SCREEN.z - S.at[2]) * f - nw / 2), tall ? Math.round(H - 34 - nw * 1.5) : Math.round(H / 2 + (S.at[1] - SCREEN.y) * f - nw * .75)]; }
  if (active) quote(active, true); dirty = true; }
const local = new T.Matrix4(), full = new T.Matrix4(), vp = new T.Matrix4();
let rest0 = [0, 0];
function pin() { // glue the note to the glass of the modelled screen
  const s = SCREEN.w / nw; local.set(0, 0, 0, SCREEN.x - .001, 0, -s, 0, SCREEN.y + SCREEN.h / 2, s, 0, 0, SCREEN.z - SCREEN.w / 2, 0, 0, 0, 1); vp.set(W / 2, 0, 0, W / 2, 0, -H / 2, 0, H / 2, 0, 0, 0, 0, 0, 0, 0, 1); full.copy(vp).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(local); const e = full.elements; e[8] = e[9] = e[11] = 0; e[10] = 1; const w = e[15]; for (let i = 0; i < 16; i++) e[i] /= w; e[10] = 1;
  const flat = p >= shots.wide.at(-1).p && !hold.moved; note.style.transform = flat ? `translate(${rest0[0]}px,${rest0[1]}px)` : `matrix3d(${e.map(x => +x.toFixed(9)).join()})`; }
const set = (e, o) => { o = o < .004 ? 0 : o > .996 ? 1 : +o.toFixed(3); if (e._o === o) return; e._o = o; e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden'; };
// One phrase between two places. Rows are settled before columns (or the reverse), which keeps the paths clear of each other.
function carry(k, A, B, t, hl, way) {
  const lead = ss(0, .62, t), lag = ss(.3, 1, t), x = mix(A[0], B[0], way ? lead : lag), y = mix(A[1], B[1], way === 'across' ? lag : lead), g = ss(0, 1, t), h = mix(A[2], B[2], g), w = mix(A[3], B[3], g);
  const put = (e, ew, o) => { const s = w / ew; e.style.transform = `translate(${x.toFixed(2)}px,${(y + (h - k.fh * s) / 2).toFixed(2)}px) scale(${s.toFixed(5)})`; e.style.color = k.pale && t < .5 && hl < 1 ? `rgb(${[242, 238, 228].map((v, i) => Math.round(mix(v, [23, 25, 26][i], hl)))})` : ''; set(e, o); };
  put(k.a, k.aw, k.same ? 1 : 1 - ss(.66, .715, t)); put(k.b, k.bw, k.same ? 0 : ss(.695, .75, t)); const m = h * .06; k.c.style.transform = `translate(${(x - m * 2).toFixed(2)}px,${(y - m).toFixed(2)}px)`; k.c.style.width = (w + m * 4).toFixed(2) + 'px'; k.c.style.height = (h + m * 2).toFixed(2) + 'px'; set(k.c, hl); }
const drop = k => { set(k.a, 0); set(k.b, 0); set(k.c, 0); }, rect = r => [r.x, r.y, r.h, r.w];
// where a phrase will sit once the camera has settled: the note assembles in the air and the screen slides in behind it
const goal = k => [k.B.x + rest0[0], k.B.y + rest0[1], k.B.h, k.B.w];

// ---- trace a phrase back: it travels out of the note to its place in the spoken line
const ask = { no: [2, 3], swelling: [2, 3], giving: [2, 3] };
function quote(k, force) { if (active === k && !force) return; if (active && active !== k) drop(active); active = k; source.replaceChildren(); $$('.note .on').forEach(e => e.classList.remove('on')); k.dst.classList.add('on'); const li = says.indexOf(k.line); for (const i of ask[k.k] || [li]) { const s = says[i], e = document.createElement('p'), b = document.createElement('b'); b.textContent = s.querySelector('b').textContent; e.append(b); const t = document.createElement('span'); s.querySelector('span').querySelectorAll(':scope > *').length; for (const n of s.querySelector('span').childNodes) { if (n.dataset?.k) { const m = document.createElement(n.dataset.k === k.k ? 'i' : 'span'); m.textContent = n.textContent; if (n.dataset.k !== k.k) m.className = 'dim'; t.append(m); } else { const m = document.createElement('span'); m.className = 'dim'; m.textContent = n.textContent; t.append(m); } } e.append(t); source.append(e); } const i = source.querySelector('i'), r = i.getBoundingClientRect(), b = stage.getBoundingClientRect(); k.C = { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(i).fontSize) }; active.i2 = i; dirty = true; }
const code = $('.code'), verdict = $('.verdict'); $('.verdict').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = b.dataset.v; code.dataset.state = v; const say = { yes: 'Accepted', no: 'Dismissed' }[v]; verdict.querySelector('output').textContent = say || ''; verdict.querySelectorAll('button').forEach(x => { x.hidden = say ? x.dataset.v !== '' : x.dataset.v === ''; }); verdict.querySelector('button:not([hidden])').focus({ preventScroll: true }); });
note.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') choose(e.target.closest('[data-k]')); }); note.addEventListener('click', e => choose(e.target.closest('[data-k]'))); note.addEventListener('focusin', e => choose(e.target.closest('[data-k]')));
function choose(b) { if (!b || p < .8) return; const k = byK[b.dataset.k]; if (chosen === k) return; chosen = k; if (active !== k || p < .86) { quote(k); pull = calm.matches ? 1 : 0; } else pull = 1; dirty = true; }

function dom() {
  const inn = p; set(open, (1 - ss(.075, .125, inn)) * hold.words); set(label, ss(.1, .14, p) * hold.words); const gone = ss(T0 - .03, T0 + .025, p);
  for (const s of says) { const a = ss(s.t0 - .008, s.t0 + .012, p); set(s, a * (p < DRY ? 1 : 0)); { const d = 1 - ss(s.t0 - .008, s.t0 + .03, p); s.style.transform = d ? `translate(${(s.classList.contains('doctor') ? -1 : 1) * d * 34}px,${d * 46}px)` : ''; } set(s.firstChild, .72 * (1 - gone)); for (const w of s.words) { const o = ss(w.t, w.t + .008, p); set(w.e, w.k ? (p < T0 - .045 ? o : 0) : o * (1 - gone)); } }
  pin(); const front = cam.position.x < SCREEN.x - .05; set(note, front && p > T0 ? hold.page : 0); note.style.pointerEvents = p > .8 && !exit ? 'auto' : 'none'; root.classList.toggle('live', p > .84);
  rest.forEach((e, i) => set(e, ss(.655 + i * .006, .68 + i * .006, p))); late.forEach((e, i) => set(e, ss(.765 + i * .012, .79 + i * .012, p)));
  for (const k of keys) { const t0 = T0 + k.order * (tall ? .0108 : STEP), t = clamp((p - t0) / FLY), up = p >= T0 - .045 && p < DRY; set(k.dst, p >= DRY ? 1 : 0); if (up) carry(k, rect(k.A), goal(k), t, ss(T0 - .045, T0 - .015, p) * (1 - ss(LAND, DRY, p)), tall ? (k.k === 'giving' || k.k === 'swelling' ? 'both' : '') : k.k === 'no' ? 'across' : ''); else drop(k); }
  set(aside, p > .76 ? hold.words : 0); set($('.credit'), ss(.775, .81, p)); set($('.hint'), .85 * ss(.955, .98, p) * (chosen ? 0 : 1));
  // left alone, scrolling traces one phrase by itself
  if (p < .84) { if (active) { drop(active); active.dst.classList.remove('on'); active = chosen = null; source.replaceChildren(); } } else if (!chosen) { if (p > .87) quote(byK.stairs); else if (active) { drop(active); active.dst.classList.remove('on'); active = null; source.replaceChildren(); } }
  if (active) { const t = chosen ? pull : ss(.875, .955, p), e = t * t * (3 - 2 * t); for (const d of source.children) set(d, ss(.35, 1, t)); set(active.i2, e >= 1 ? 1 : 0); if (e < 1) carry(active, rect(active.C), goal(active), 1 - e, 1); else drop(active); }
}
// ---- progress in: native scroll, or the parent page when framed
const read = () => { if (!framed) want = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); };
addEventListener('scroll', read, { passive: true }); addEventListener('message', e => { if (e.origin === location.origin && e.data?.type === 'portfolio:progress' && Number.isFinite(e.data.progress)) want = clamp(e.data.progress); else if (e.origin === location.origin && e.source === parent && e.data?.type === 'portfolio:visibility') visible = e.data.visible !== false;
  else if (e.origin === location.origin && e.source === parent && e.data?.type === 'portfolio:transition' && Number.isFinite(e.data.enter) && Number.isFinite(e.data.exit)) { const a = calm.matches ? 1 : clamp(e.data.enter), b = calm.matches ? 0 : clamp(e.data.exit); if (a !== enter || b !== exit) { enter = a; exit = b; dirty = true; } } });

let r; try { r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { root.classList.add('still'); root.classList.remove('js'); throw Error('WebGL unavailable: showing the plain page'); }
r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = false; r.setClearColor(0, 1);
try {
  r.debug.checkShaderErrors = Q.has('debug'); addEventListener('pagehide', e => { if (!e.persisted) r.forceContextLoss(); }); // hand the memory back at once
  // Building yields to the page above every few milliseconds, so nothing on screen waits for this chapter.
  let rested = performance.now(); const pause = () => new Promise(f => setTimeout(f)), breathe = async () => { if (performance.now() - rested > 6) { await pause(); rested = performance.now(); } };
  const [w] = await Promise.all([makeWorld(r, new URL('..', import.meta.url), breathe), document.fonts.load('18px "Instrument Sans"')]); await document.fonts.ready;
  const post = makePost(r), built = w.compile(post.warm), mic = await makeMic(w.U, breathe); await built; w.scene.add(mic); const join = makeJoin(w); await breathe(); let q = 1, slow = 0, frames = 0;
  const fit = () => { read(); measure(); const px = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, Math.sqrt(3.4e6 / (W * H * px * px))) * px * q, a = Math.round(W * k), b = Math.round(H * k); r.setPixelRatio(1); r.setSize(a, b, false); post.size(a, b); };
  const place = () => { const t = tall; mic.position.set(t ? .02 : .1, .74, t ? .6 : .6); mic.rotation.y = t ? -.35 : -.42; w.U.uMic.value.copy(mic.position); mic.updateMatrixWorld(); w.castSun(); };
  fit(); place(); let was = tall; await pause(); mic.visible = false; w.probe(); mic.visible = true; await pause(); await w.compile();
  new ResizeObserver(() => { fit(); if (was !== tall) { was = tall; place(); } }).observe(stage);
  p = want; let last = performance.now();
  const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; const d = want - p; if (Math.abs(d) > 1e-5) { p = calm.matches || framed || Math.abs(d) < 2e-4 ? want : p + d * (1 - Math.exp(-dt * 16)); dirty = true; } if (chosen && pull < 1) { pull = Math.min(1, pull + dt / .55); dirty = true; }
    const alive = !calm.matches && !document.hidden; if (alive) time += dt; if ((dirty || alive) && (visible || !begun)) { begun = true; /* out of sight the clocks keep going, and nothing is drawn */ w.U.uTime.value = Q.has('t') ? 0 : time; shoot(p); hold = join.apply({ cam, lens, enter, exit, aspect: W / H, mic }); if (enter < 1 || exit > 0) { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } if (dirty) dom(); post.render(w.scene, cam, { ...lens, time: calm.matches ? 0 : time, grain: hold.grain }); dirty = false; }
    if (visible && ++frames > 30 && !document.hidden && q > .55 && !Q.has('t')) { slow = now - prev > 24 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24) { q *= .8; slow = 0; frames = 0; fit(); } } prev = now; requestAnimationFrame(frame); }; let prev = last;
  requestAnimationFrame(t => { frame(t); requestAnimationFrame(() => { root.classList.add('ready'); }); });
  window.anima = { get p() { return p; }, get q() { return q; }, jump(x) { if (!framed) scrollTo(0, x * (document.documentElement.scrollHeight - innerHeight)); want = p = x; dirty = true; }, cam, w, shots, r };
} catch (e) { console.error(e); root.classList.add('still'); root.classList.remove('js'); }
