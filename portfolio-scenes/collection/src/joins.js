// The two shots either side of this chapter, as plain numbers: a Minibot passing the lens on the way in, a window on the way out.
// Everything is a pure function of the parent's `enter` and `exit`, so scrubbing either way always gives the same frame.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export function track(keys) { // smooth monotone interpolation: no overshoot, no stop-and-go
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]), n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]), g = h.map((q, i) => (ys[i + 1] - ys[i]) / q), m = ys.map(() => 0);
  for (let i = 1; i < n - 1; i++) if (g[i - 1] * g[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / g[i - 1] + b / g[i]); }
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
}

// Match the outgoing bench camera in metres, with +x along the robot's travel.
export const BOT = { z: .80, side: .880, wheel: .0325 };
export const roll = track([[0,0],[.18,.064],[.5,.36],[.74,.86],[1,1.75]]);
export function enterCam(e, W) {
  const u=ss(0,1,e), k=ss(.07,.91,e), x=W.p[0]+.03+Math.min(.14,roll(e))*.65;
  const slide=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  return {p:slide([x,.34,BOT.z+.2],W.p,u),l:slide([x,.04,BOT.z],W.l,k),
    focus:slide([x,.04,BOT.z],W.focus,k),near:mix(.006,.08,u)};
}
// joints wake from the wrist back to the shoulder: [start, end] of each one's share
export const WAKE = [[.60, .97], [.50, .96], [.56, .95], [.42, .94], [.46, .92], [.35, .80], [.38, .78]];
export const SLEEP = [-.42, -1.46, 0, -2.95, 0, 1.22, .55]; // the folded pose; the first is measured from the parked one

// ---- out: the camera squares up to the wall, then travels along the bench to the window ----
export const PANE = { w: 1.50, h: 1.02, wall: -1.02, front: -1.135, back: -1.195, reveal: .075 }; // clear opening, and the three planes that can cut it off
export function exitCam(x, from, L, tan) { // from: the camera that shows the last piece; tan(fov) -> [half width, half height] at 1 m
  const S = L.stand, a = ss(0, .36, x), b = ss(.34, .82, x), push = ss(.56, 1, x), f = mix(from.f, S.f, a), [tx, ty] = tan(S.f), d = Math.min(PANE.w / tx, PANE.h / ty) / 2 * .94, end = [L.window.x, L.window.y, PANE.back + d];
  const stand = [S.p[0] + Math.max(0, tx - .5) * 2.2, S.p[1], S.p[2]]; // very wide screens stand further along, so the window stays out of shot until the camera is square
  const p = [0, 1, 2].map((i) => mix(mix(from.p[i], stand[i], a), end[i], i ? push : b)), v = [0, 1, 2].map((i) => from.l[i] - from.p[i]), k = 1 - ss(0, tx > .6 ? .26 : .36, x), yaw = Math.atan2(v[0], -v[2]) * k, pitch = Math.atan2(v[1], Math.hypot(v[0], v[2])) * k;
  const c = ss(.04, .30, x), focus = [0, 1, 2].map((i) => mix(mix(from.focus[i], S.focus[i], c), [L.window.x, L.window.y, PANE.front][i], ss(.42, .70, x)));
  return { p, l: [p[0] + Math.sin(yaw) * Math.cos(pitch), p[1] + Math.sin(pitch), p[2] - Math.cos(yaw) * Math.cos(pitch)], f, focus, sx: from.sx * (1 - a), sy: S.sy * a * (1 - ss(.38, .74, x)), square: k === 0 };
}
// The clear glass on screen as [left, top, right, bottom], 0..1. Exact, because the camera is square to the wall whenever the window is in view.
export function paneRect(c, L, [tx, ty]) {
  if (!c.square) return [0, 0, 0, 0];
  const r = [-Infinity, -Infinity, Infinity, Infinity], W = L.window; // left, bottom, right, top
  for (const [z, m] of [[PANE.wall, PANE.reveal], [PANE.front, 0], [PANE.back, 0]]) { const d = c.p[2] - z, X = (v) => (v - c.p[0]) / d / tx + c.sx, Y = (v) => (v - c.p[1]) / d / ty + c.sy;
    r[0] = Math.max(r[0], X(W.x - PANE.w / 2 - m)); r[2] = Math.min(r[2], X(W.x + PANE.w / 2 + m)); r[1] = Math.max(r[1], Y(W.y - PANE.h / 2 - m)); r[3] = Math.min(r[3], Y(W.y + PANE.h / 2 + m)); }
  const u = (v) => clamp(v * .5 + .5); return [u(r[0]), 1 - u(r[3]), Math.max(u(r[0]), u(r[2])), Math.max(1 - u(r[3]), 1 - u(r[1]))];
}
