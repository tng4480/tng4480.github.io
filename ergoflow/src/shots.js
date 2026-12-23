// Camera keys, in scroll progress. at: where, to: what it looks at, f: what is sharp, D: aperture.
export const SETTLE = .46, LEAVE = .835, DONE = .965;
export const SHOTS = {
  wide: [
    { p: 0, at: [-10.6, 5.3, 1.7], to: [4, 1.3, -5.2], f: [-4.6, 1.75, -2.6], fov: 32, D: .56 },
    { p: .13, at: [-2.4, 5.0, 1.7], to: [10.4, 1.2, -4.8], f: [3.6, 1.75, -2.5], fov: 32, D: .55 },
    { p: .25, at: [7.4, 4.5, 1.5], to: [12.9, 1.75, -4.3], f: [11.9, 1.7, -2.9], fov: 34, D: .5 },
    { p: .33, at: [6.2, 9.5, 6.5], to: [7.0, 5.5, -9], f: [8, 5, -11], fov: 33, D: .8 },
    'settle', 'leave',
    { p: .965, at: [-13, 24, 66], to: [-1.5, 13.5, -10], f: [0, 11, -13], fov: 34, D: 1.5 },
  ],
  tall: [
    { p: 0, at: [-10.8, 5.5, -1.3], to: [4, 2.1, -3.4], f: [-4.4, 1.75, -2.6], fov: 48, D: .6 },
    { p: .13, at: [-2.4, 5.4, -.4], to: [10, 2.0, -3.8], f: [4.0, 1.75, -2.6], fov: 48, D: .6 },
    { p: .25, at: [7.6, 5.6, 3.4], to: [12.3, 1.9, -4.2], f: [12, 1.7, -2.9], fov: 48, D: .5 },
    { p: .33, at: [5.4, 10, 8], to: [5.0, 5.5, -9], f: [5, 5, -11], fov: 42, D: .8 },
    'settle', 'leave',
    { p: .965, at: [-9, 30, 82], to: [1.8, 20.5, -10], f: [0, 11, -13], fov: 42, D: 1.6 },
  ],
};
// smooth through every key, still at the ends and on the two holds, never overshooting
export function curve(ps, vs, end = 0) { const n = ps.length, d = [], m = Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i])); for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) m[i] = 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]); m[0] = d[0] * .9; m[n - 1] = end;
  return p => { if (p <= ps[0]) return vs[0]; if (p >= ps[n - 1]) return vs[n - 1]; let i = 0; while (p > ps[i + 1]) i++; const h = ps[i + 1] - ps[i], t = (p - ps[i]) / h, u = t * t, w = u * t; return vs[i] * (2 * w - 3 * u + 1) + m[i] * h * (w - 2 * u + t) + vs[i + 1] * (3 * u - 2 * w) + m[i + 1] * h * (w - u); }; }
