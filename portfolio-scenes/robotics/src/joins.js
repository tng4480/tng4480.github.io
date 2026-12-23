// The two moments when this chapter meets its neighbours. Nothing here runs unless a parent page sends `portfolio:transition`.
// In: we are looking straight down at a black line. The camera leans back, and it is the line a Minibot is following.
// Out: leave the Minibot in the foreground and move the focus up to the arm.
import { THREE, V, clamp, mix, ease } from './kit.js';
import { base, normal, N, LEN, START, WIDTH, pointAt } from './drive.js';
import { track } from './score.js';
import { R } from './robot.js';
import { RAMP, SUN } from './world.js';
import { CUT } from './cut.js';
const DESK = -1.9, glide = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); }, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), rgb = (h) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));

export function cuts() {
  // ---- in ----
  const AT = START + 13, zero = new Float32Array(N), P = pointAt(AT, zero), A = pointAt(AT - 1, zero), B = pointAt(AT + 1, zero), tl = Math.hypot(B[0] - A[0], B[1] - A[1]), T = [(B[0] - A[0]) / tl, (B[1] - A[1]) / tl], S = [-T[1], T[0]];
  const level = new Float32Array(N), share = new Float32Array(N); // how far each part of the loop must move to lie on one straight line
  for (let i = 0; i < N; i++) { let d = i / N * LEN - AT; d -= Math.round(d / LEN) * LEN; const w = 1 - ease(17, 36, Math.abs(d)); share[i] = 1 - ease(20, 60, Math.abs(d)); if (w <= 0) continue;
    level[i] = clamp(((P[0] - base[i * 2]) * S[0] + (P[1] - base[i * 2 + 1]) * S[1]) / (normal[i * 2] * S[0] + normal[i * 2 + 1] * S[1]), -9, 9) * w; }
  const dir = V(), lineUp = Math.atan2(S[1], S[0]); // the way the page's top points on the board

  // ---- out ----
  const tyreX = -222, tyreZ = -62, go = track([[0, 0], [.16, .035], [.62, .70], [.80, .90], [.90, .968], [1, 1]]), M = 260; let key = '', road = null;
  function lay(p) { // a smooth road for the axle from wherever the robot stands
    const k = `${p.x.toFixed(3)},${p.z.toFixed(3)},${p.yaw.toFixed(4)}`; if (k === key) return; key = k; const h = [Math.cos(p.yaw), -Math.sin(p.yaw)];
    const K = [[p.x, p.z, ...h], [-84, -14, -.995, -.1], [-190, -20, -1, 0], [tyreX, -48, 0, -1], [tyreX, tyreZ - 8, 0, -1]], q = [];
    for (let i = 0; i < K.length - 1; i++) { const [x0, z0, a0, b0] = K[i], [x1, z1, a1, b1] = K[i + 1], c = Math.hypot(x1 - x0, z1 - z0) * (i === 2 ? 1.2 : 1); for (let j = i ? 1 : 0; j <= M / 4; j++) { const t = j / (M / 4), u = t * t, v = u * t, A = 2 * v - 3 * u + 1, B = (v - 2 * u + t) * c, C = -2 * v + 3 * u, D = (v - u) * c, dA = 6 * u - 6 * t, dB = (3 * u - 4 * t + 1) * c, dD = (3 * u - 2 * t) * c;
      q.push({ x: A * x0 + B * a0 + C * x1 + D * a1, z: A * z0 + B * b0 + C * z1 + D * b1, yaw: Math.atan2(-(dA * z0 + dB * b0 - dA * z1 + dD * b1), dA * x0 + dB * a0 - dA * x1 + dD * a1), l: 0, r: 0, s: 0 }); } }
    let stop = 0; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], d = Math.hypot(b.x - a.x, b.z - a.z), dy = wrap(b.yaw - a.yaw); b.yaw = a.yaw + dy; b.s = a.s + d; b.l = a.l + (d - dy * R.track / 2) / R.wheel; b.r = a.r + (d + dy * R.track / 2) / R.wheel; if (b.z >= tyreZ) stop = b.s + (b.z - tyreZ); }
    road = { q, stop };
  }
  const floor = (x) => { const [a, b, h] = RAMP; return x > a ? h * ease(a + 3.5, a, x) : x > b ? mix(h, DESK, (a - x) / (a - b)) : DESK; };
  // position, look-at, half-width of view, lens, shadow radius, focus point, shadow centre (x, z), near plane
  // Look beyond the ramp to the folded arm. The bot continues below the sightline.
  const wide = [
    [.28, -112, 68, 104, -92, -2, -22, .48, .30, 170, -86, 2, -15, -80, -10, 3],
    [.41, -102, 48, 66, -140, 3, -26, .48, .30, 150, -118, 2, -17, -120, -16, 2.2],
    [.55, -106, 39, 39, -184, 6, -22, .47, .28, 151, -174, 4, -20, -192, -26, 3],
    [.69, -124, 29, 15, -226, 8, -34, .46, .31, 144, -217, 5, -26, -231, -44, 4],
    [.86, -139, 36, -3, -288, 24, -65, .45, .42, 140, -306, 28, -78, -288, -65, 5],
    [1, -146, 41, -17, -311, 27, -79, .43, .48, 135, -314, 30, -82, -311, -79, 8],
  ], tall = [
    [.28, -118, 89, 142, -92, -2, -22, .30, .30, 170, -86, 2, -15, -80, -10, 3],
    [.41, -91, 61, 92, -140, 3, -26, .30, .30, 150, -118, 2, -17, -120, -16, 2.2],
    [.55, -96, 51, 48, -184, 7, -22, .30, .28, 151, -174, 4, -20, -192, -26, 3],
    [.69, -110, 39, 15, -226, 9, -34, .29, .31, 144, -217, 5, -26, -231, -44, 4],
    [.86, -127, 47, -23, -302, 25, -61, .27, .42, 140, -310, 28, -65, -302, -61, 5],
    [1, -133, 51, -43, -315, 29, -66, .25, .48, 135, -318, 30, -67, -315, -66, 8],
  ];
  const flat = (q) => [...q.p, ...q.l, q.w, q.a, q.R, ...q.f, q.c.x, q.c.z, q.near || Math.max(.6, q.p.y * .12)], PAPER = rgb(CUT.paper), LINE = rgb(CUT.line);
  let path = null, sized = '';

  return {
    lead: (e) => 17 * (1 - glide(.05, 1, e)), // the robot starts up the line, out of sight
    straighten(f, e) { const k = 1 - glide(.16, .92, e); for (let i = 0; i < N; i++) f[i] = f[i] * (1 - k * share[i]) + level[i] * k; return f; },
    over(q, e, aspect) { // from straight above the line, round and down to the chapter's own first frame
      const k = 1 - glide(.06, 1, e), up = 1 - glide(.04, .92, e), D = dir.subVectors(q.l, q.p), d = D.length(), pitch = Math.asin(-D.y / d), yaw = Math.atan2(D.z, D.x), tan = q.w / Math.min(aspect, 1.9), d0 = WIDTH / CUT.half / 4 / tan;
      const y = yaw + wrap(lineUp - yaw) * k, p = mix(pitch, Math.PI / 2, up), dist = Math.exp(mix(Math.log(d), Math.log(d0), k)), c = Math.cos(p), s = Math.sin(p);
      q.l.lerp(V(P[0], .13, P[1]), k); q.f.lerp(q.l, k); q.p.set(q.l.x - Math.cos(y) * c * dist, q.l.y + s * dist, q.l.z - Math.sin(y) * c * dist); q.up.set(Math.cos(y) * s, c, Math.sin(y) * s); q.a *= mix(1, .5, k); q.c.lerpVectors(q.f, q.l, .5); q.c.y = 0;
    },
    leave(pose, e) { lay(pose); const { q, stop } = road, d = go(e)[0] * stop; let i = 1; while (i < q.length - 1 && q[i].s < d) i++; const a = q[i - 1], b = q[i], t = clamp((d - a.s) / (b.s - a.s)); pose.x = mix(a.x, b.x, t); pose.z = mix(a.z, b.z, t); pose.yaw = mix(a.yaw, b.yaw, t); pose.wl += mix(a.l, b.l, t); pose.wr += mix(a.r, b.r, t); },
    ground(p) { const y = floor(p.x), f = floor(p.x + Math.cos(p.yaw) * 6.6); return { y, pitch: Math.atan2(f - y, 6.6) }; },
    copy: (q) => flat(q),
    away(q, now, e, portrait, aspect) { // q holds the chapter's last frame; now is where the page actually is, which may still be catching up
      const end = flat(q), id = end.map((v) => v.toFixed(2)).join() + portrait; if (id !== sized) { sized = id; path = track([[0, ...end], ...wide.map((k, i) => k.map((v, j) => mix(v, tall[i][j], portrait)))]); }
      const late = 1 - ease(0, .35, e), v = path(e).map((x, i) => x + (now[i] - end[i]) * late); q.p.set(v[0], v[1], v[2]); q.l.set(v[3], v[4], v[5]); q.w = v[6]; q.a = v[7]; q.R = v[8]; q.f.set(v[9], v[10], v[11]); q.c.set(v[12], 0, v[13]); q.near = v[14];
    },
    sun: (_, v) => v.copy(SUN), // one direction through the entire workshop
    mirror(e, stone) { stone.value = ease(.47, .62, e); return e > .47 ? DESK : 0; }, // once the whiteboard is out of sight, its mirror serves the stone
    dim: (e) => mix(1, .74, ease(.2, .8, e)), // the light of the next room
    plain(u, enter) { u.flat_.value = 1 - glide(0, .14, enter); u.ink.value.copy(LINE); u.band.value = CUT.half; u.paper.value.copy(PAPER); },
  };
}
