// Turns "put this one back, bring that one" into joint angles.
import { ik, toolFrame, wrap } from './kinematics.js';
import { PIECES, LAYOUTS, SCORE } from './collection.js';
const clamp = (x) => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); }, mix = (a, b, t) => a + (b - a) * t;
const HOME = [0, -.35, .0, -2.25, 0, 1.95, 0], N = 360, OPENING = .078;
// share of a swap spent on each part: go, close, carry back, open, go, close, carry over, open, leave
const PARTS = [.135, .04, .19, .04, .13, .04, .22, .04, .165];
export const CARRY_IN = PARTS.slice(0, 6).reduce((a, b) => a + b, 0) + .22 * .62; // the opening starts here

export function plan(name) {
  const L = LAYOUTS[name], [bx, , bz] = L.base, H = L.heading * Math.PI / 180, cache = new Map();
  const at = (i, place) => { const p = PIECES[i], g = p.grip, c = Math.cos(place.yaw), s = Math.sin(place.yaw);
    return { x: place.x + g[0] * c + g[2] * s, y: place.y + g[1], z: place.z - g[0] * s + g[2] * c, yaw: place.yaw + (p.jaws === 'x' ? Math.PI / 2 : 0), g: OPENING }; };
  const radial = (P) => Math.atan2(-(P.z - bz), P.x - bx), near = (P, Q) => { let y = P.yaw; const r = (radial(P) + radial(Q)) / 2; // the jaws are symmetric: take the turn that keeps the wrist off its stops
    while (y - r > Math.PI / 2) y -= Math.PI; while (y - r < -Math.PI / 2) y += Math.PI; return { ...P, yaw: y }; };
  const park = { ...L.park, yaw: radial(L.park), g: OPENING };
  const lean = Math.atan2(-(L.spot.z - L.park.z), L.spot.x - L.park.x) - Math.PI / 2; // parked, the tool leans towards the piece
  function move(A, B, t, h) { // up, across in an arc about the base, down
    const s = ss(.13, .87, t), up = Math.max(A.y, B.y) + h, a0 = radial(A), a1 = a0 + wrap(radial(B) - a0), r0 = Math.hypot(A.x - bx, A.z - bz), r1 = Math.hypot(B.x - bx, B.z - bz), a = mix(a0, a1, s), r = mix(r0, r1, s);
    const y = t < .5 ? mix(A.y, up, A.tilt ? ss(0, .8, t) : ss(0, .5, t)) : mix(up, B.y, B.tilt ? ss(.2, 1, t) : ss(.5, 1, t));
    return { x: bx + r * Math.cos(a), z: bz - r * Math.sin(a), y, yaw: mix(A.yaw, A.yaw + wrap(B.yaw - A.yaw), s), tilt: mix(A.tilt || 0, B.tilt || 0, s) };
  }
  function swap(a, b, t) { // tool pose, jaw opening and where both pieces are, t in 0..1
    const Pa = PIECES[a], Pb = PIECES[b], A0 = near(at(a, L.spot), at(a, L.slots[a])), da = A0.yaw - L.spot.yaw, A1 = { ...at(a, L.slots[a]), yaw: L.slots[a].yaw + da };
    const B0 = near(at(b, L.slots[b]), at(b, L.spot)), db = B0.yaw - L.slots[b].yaw, B1 = { ...at(b, L.spot), yaw: L.spot.yaw + db };
    let k = 0, u = t; while (k < 8 && u > PARTS[k]) u -= PARTS[k++]; u = clamp(u / PARTS[k]);
    const o = OPENING, wa = Pa.width, wb = Pb.width, e = ss(0, 1, u), clear = .07;
    const [p, g, held] = [
      () => [move(park, A0, u, .03), o, -1], () => [A0, mix(o, wa, e), -1], () => [move(A0, A1, u, clear + .05), wa, a], () => [A1, mix(wa, o, e), -1],
      () => [move(A1, B0, u, clear), o, -1], () => [B0, mix(o, wb, e), -1], () => [move(B0, B1, u, clear + .05), wb, b], () => [B1, mix(wb, o, e), -1], () => [move(B1, park, u, .03), o, -1]][k]();
    const carried = held < 0 ? null : place(held, p, held === a ? da : db);
    return { p, g, held, a: held === a ? carried : k < 2 ? L.spot : L.slots[a], b: held === b ? carried : k > 6 ? L.spot : L.slots[b], phase: k };
  }
  const STOW = [.17, .06, .36, .06, .35]; // the last piece goes home and nothing replaces it: go, close, carry back, open, leave
  function stow(a, t) {
    const P = PIECES[a], A0 = near(at(a, L.spot), at(a, L.slots[a])), da = A0.yaw - L.spot.yaw, A1 = { ...at(a, L.slots[a]), yaw: L.slots[a].yaw + da }; let k = 0, u = t; while (k < 4 && u > STOW[k]) u -= STOW[k++]; u = clamp(u / STOW[k]); const o = OPENING, w = P.width, e = ss(0, 1, u);
    const [p, g] = [() => [move(park, A0, u, .03), o], () => [A0, mix(o, w, e)], () => [move(A0, A1, u, .12), w], () => [A1, mix(w, o, e)], () => [move(A1, park, u, .05), o]][k]();
    return { p, g, a: k < 2 ? L.spot : k === 2 ? place(a, p, da) : L.slots[a], phase: k };
  }
  function place(i, p, d) { const yaw = p.yaw - d, g = PIECES[i].grip, c = Math.cos(yaw), s = Math.sin(yaw); return { x: p.x - g[0] * c - g[2] * s, y: p.y - g[1], z: p.z + g[0] * s - g[2] * c, yaw }; }
  function reach(p, q, iterations) { // world pose to joint angles
    const x = p.x - bx, z = p.z - bz, c = Math.cos(H), s = Math.sin(H), lx = x * c - z * s, lz = x * s + z * c; // undo the base's heading
    const pos = [lx, -lz, p.y], home = HOME.slice(); home[0] = Math.max(-2.4, Math.min(2.4, Math.atan2(pos[1], pos[0]))) - .22; home[2] = .34; home[6] = wrap(home[0] - (p.yaw - H)) * .8;
    return ik(pos, toolFrame(p.yaw - H, p.tilt || 0, lean - H), q || home, home, { iterations });
  }
  const parked = reach(park, null, 400);
  function joints(key, tool) { // sampled once per pair, then only looked up
    if (cache.has(key)) return cache.get(key);
    const out = []; let q = parked; for (let i = 0; i <= N; i++) { q = reach(tool(i / N).p, q, 24); out.push(q); }
    const d = out[N].map((v, k) => v - parked[k]), d0 = out[0].map((v, k) => v - parked[k]); // begin and end exactly at rest
    for (let i = 0; i <= N; i++) { const e = ss(.86, 1, i / N), s = 1 - ss(0, .03, i / N); out[i] = out[i].map((v, k) => v - d[k] * e - d0[k] * s); }
    cache.set(key, out); return out;
  }
  const read = (J, t) => { const x = clamp(t) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i; return J[i].map((v, k) => mix(v, J[i + 1][k], f)); };
  const look = (a, b, t) => read(joints(a * 10 + b, (u) => swap(a, b, u)), t), lookStow = (a, t) => read(joints('stow' + a, (u) => stow(a, u)), t);
  const toBase = (p) => { const x = p.x - bx, z = p.z - bz, c = Math.cos(H), s = Math.sin(H); return [x * c - z * s, -(x * s + z * c), p.y]; };
  return { L, swap, look, stow, lookStow, parked, toBase, heading: H };
}

// Where the score is at u: which pieces, and how far through.
export const TOTAL = SCORE.reduce((s, k) => s + k.len, 0);
export const RESTS = []; { let u = 0; for (const k of SCORE) { if ('hold' in k) RESTS[k.hold] = { start: u, rest: u + (k.hold ? .34 : .72), end: u + k.len }; u += k.len; } }
export function locate(u) {
  let k = 0, x = Math.max(0, Math.min(TOTAL, u)); while (k < SCORE.length - 1 && x > SCORE[k].len) x -= SCORE[k++].len;
  const S = SCORE[k], t = clamp(x / S.len);
  if ('intro' in S) return { kind: 'intro', a: PIECES.length - 1, b: S.intro, t: mix(CARRY_IN, 1, t), raw: t };
  if ('hold' in S) return { kind: 'hold', a: S.hold, b: S.hold, t, x, act: clamp(x / (S.hold ? .32 : .68)) };
  return { kind: 'move', a: S.move[0], b: S.move[1], t };
}
