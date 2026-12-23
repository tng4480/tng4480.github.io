// How this shot meets its neighbours. enter: out of the shaft under the last chapter's Enter key, following one red plate down
// to the memory. exit: the monitor writes tldr's story, scrolls back to the top, and its page becomes the next chapter's.
import { THREE, V3, shared, clamp01, mix, ease } from './kit.js';
import { track, LANDSCAPE, PORTRAIT } from './score.js';
import { AT, SIZE, PX, SHEET } from './monitor.js';

// The shared first frame: one plate, square on in the dark, .46 of the shorter side tall. ergoflow-desk ends on it.
const PLATE = 1.40, FACE = .14, FILL = .46, FLAT = [0x8e, 0x1a, 0x12];
const X = 2.6, Z = 11.2, LIP = 23, TOP = 60, HOLE = [3.875, 1.52]; // the shaft: where it stands, its mouth, where we start, its size
const tone1 = (x, q) => { const f = (v) => (v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14), l = Math.max(...x), p = f(l), k = clamp01((p - .85) / .2), w = k * k * (3 - 2 * k) * .9; return (f(x[q]) + mix(x[q] / Math.max(l, 1e-4) * p, p, w)) / 2; };
{ const want = FLAT.map((v) => (v / 255) ** 2.2), c = [...want]; for (let i = 0; i < 300; i++) want.map((w, q) => w / tone1(c, q)).forEach((k, q) => { c[q] *= k; }); shared.flatC.value.set(...c); } // the print's curve, backwards

// ---- in ----
const DOWN = [0, 0, -1], UP = [0, 1, 0]; // position, look-at, focus, half-width, lens radius, up
const path = (hero, wide) => track([
  [0,   X, TOP, Z,       X, TOP - 20, Z,    X, TOP - 6, Z,   hero[10], 0, ...DOWN],
  [.30, X, 26, Z,        X, 4, Z - .3,      X, 14, Z,        hero[10], .03, ...DOWN],
  [.52, X - 1.6, wide ? 16.4 : 23, Z + 6.6,   -1.9, .8, 8.5,     -1, 1.2, 9,  hero[10], .12, 0, .72, -.69],
  [.72, 5.4, wide ? 11 : 16, wide ? 21 : 26,   -1.9, 1.2, 8.1,    -1, 1.6, 8.4,    hero[10], .16, 0, 1, -.05],
  [1,   ...hero.slice(1, 12), ...UP],
], 1);
const ins = [path(LANDSCAPE[0], 1), path(PORTRAIT[0], 0)];
export function poseIn(e, portrait, o, aspect) { const m = ins[portrait](e); o.p.set(m[0], m[1], m[2]); o.l.set(m[3], m[4], m[5]); o.f.set(m[6], m[7], m[8]); o.w = m[9] * (1 + Math.max(0, Math.min(aspect, 2.6) / 1.6 - 1) * .5 * ease(.3, .46, e) * (1 - ease(.74, 1, e))); /* a short, wide window steps back to keep the memory in view */ o.a = m[10]; o.r = 0; o.u = o.u || new V3(); o.u.set(m[11], m[12], m[13]).normalize(); return o; }

const fallY = track([[0, 44], [.30, 19], [.44, 9.5], [.58, 0]], 1), q0 = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -Math.PI / 2), goal = new V3();
// Each plate already knows where it belongs (memory.set put it there). Bring it from the queue in the shaft to that place.
export function fly(e, tiles, n, need, portrait, aspect, w) { // w: the half-width at the start
  const whole = Math.floor(need + .001), lead = whole - 1, lag = Math.min(.045, .17 / (n - 1)), depth = PLATE / (2 * w / Math.min(aspect, 2) * FILL * Math.min(1, aspect));
  const order = [...Array(lead).keys(), ...(n > whole ? [whole] : []), lead]; let down = 0;
  order.forEach((i, j) => { const g = tiles[i], t = Math.min(1, e + lag * (n - 1 - j)), side = ease(.33, .56, t); if (t >= .60) { down++; return; }
    goal.copy(g.position); const chain = ins[portrait](t)[1] - depth - FACE, y = mix(chain, Math.max(goal.y, goal.y + fallY(t)[0]), ease(.03, .28, t)), home = g.quaternion.clone(), seated = i < 8;
    g.position.set(mix(X, goal.x, side), y, mix(Z, goal.z, side) + (seated ? .9 * side * (1 - ease(.5, .6, t)) : 0)); g.quaternion.slerpQuaternions(q0, home, ease(seated ? .36 : .44, .56, t)); });
  return down;
}
export function buildShaft(vertex, common) { // four black walls, open below: the same shaft the key covered
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 42, 4, 1, true).rotateY(Math.PI / 4).scale(HOLE[0], 1, HOLE[1]);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: vertex, uniforms: { ...shared }, fragmentShader: common + `void main(){ float d=vP.y-${LIP.toFixed(1)}, rib=.5+.5*smoothstep(0.,.12,abs(fract(d*1.1)-.5)); gl_FragColor=finish(vec3(.42,.44,.47)*(exp(-d*.62)*.8+exp(-d*.2)*.05*(1.-flatK))*rib*smoothstep(26.,17.,d)); }` });
  const o = new THREE.Mesh(g, m); o.position.set(X, LIP + 21, Z); o.visible = false; return o;
}

// ---- out ----
const page = document.querySelector('#page'), title = page.firstElementChild;
let S = 1, D = 1, W = 1, H = 1;
export function measure(w, h, wide) { // how big the heading is on the monitor, so that the last frame holds nothing but page
  W = w; H = h; S = Math.min(w * .07, h * .09); const em = Math.min(PX[0] * S / w, (PX[1] - SHEET) * S / h) * .96;
  D = h * em / S * SIZE[1] / PX[1] / (2 * wide / Math.min(w / h, 2)); return em; // D: the distance at which that heading is S pixels tall
}
const near = track([[0, 0], [.13, .22], [.36, .80], [.74, .93], [.96, 1], [1, 1]], 1);
export function poseOut(e, o) { // from the resting view to square on, over the middle of the page
  const k = near(e)[0], c = ease(-.06, .26, e), y = AT[1] + (.5 - (SHEET + PX[1]) / 2 / PX[1]) * SIZE[1], d0 = o.p.z - o.l.z, d = Math.exp(mix(Math.log(d0), Math.log(D), k)), dx = (o.p.x - o.l.x) / d0, dy = (o.p.y - o.l.y) / d0;
  o.l.set(mix(o.l.x, AT[0], c), mix(o.l.y, y, c), AT[2]); o.p.set(o.l.x + dx * d * (1 - c), o.l.y + dy * d * (1 - c), AT[2] + d); o.f.copy(o.l); o.a *= 1 - c; o.near = D / d; return o;
}
export function overlay(e, near) { // real type over the drawn page, glued to it, whole at the end
  const k = ease(.90, .985, e), s = e >= 1 ? 1 : near; page.style.opacity = k; page.style.visibility = k > 0 ? 'visible' : 'hidden'; title.style.transform = `translate(-50%,-50%) scale(${s.toFixed(5)})`;
}
// what the monitor is doing: typing the request, writing, then back to the top
export const writing = (e) => ({ typed: ease(.045, .15, e), words: clamp01((e - .18) / .52), back: ease(.72, .90, e) });
