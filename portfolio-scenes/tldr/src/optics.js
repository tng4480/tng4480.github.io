// The glass, in one place, so the shader and the caustic agree.
export const R = 1.42;                       // rod radius, in lines of text
export const N0 = 1.438, NB = .0108;         // Cauchy: n = N0 + NB / λ² (µm). Dispersion is stronger than real crown glass.
export const index = (um) => N0 + NB / (um * um);
export const SUN = (() => { const v = [.30, -1, -.70], l = Math.hypot(...v); return v.map((x) => x / l); })(); // direction the light travels

const bump = (x, m, a, b) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2);
function rgb(nm) { // CIE 1931 (Wyman et al. fit) to linear sRGB
  const x = 1.056 * bump(nm, 599.8, 37.9, 31) + .362 * bump(nm, 442, 16, 26.7) - .065 * bump(nm, 501.1, 20.4, 26.2);
  const y = .821 * bump(nm, 568.8, 46.9, 40.5) + .286 * bump(nm, 530.9, 16.3, 31.1), z = 1.217 * bump(nm, 437, 11.8, 36) + .681 * bump(nm, 459, 26, 13.8);
  return [3.2406 * x - 1.5372 * y - .4986 * z, -.9689 * x + 1.8758 * y + .0415 * z, .0557 * x - .2040 * y + 1.0570 * z];
}
function refract(dx, dy, nx, ny, eta) {
  const c = -(dx * nx + dy * ny), k = 1 - eta * eta * (1 - c * c); if (k < 0) return null; const s = eta * c - Math.sqrt(k); return [eta * dx + s * nx, eta * dy + s * ny];
}
function fresnel(c, n) { const s = Math.sqrt(1 - c * c) / n, t = Math.sqrt(1 - s * s), a = (c - n * t) / (c + n * t), b = (t - n * c) / (t + n * c); return (a * a + b * b) / 2; }

// Where sunlight lands after passing through the rod, relative to an unshaded page.
// Traced once: light is parallel and the rod is straight, so one cross-section covers its whole length.
export const CAUSTIC = { n: 2048, a: -7, b: 1.5 };
export function caustic() {
  const { n, a, b } = CAUSTIC, bin = (b - a) / n, out = new Float32Array(n * 4), acc = [0, 1, 2].map(() => new Float64Array(n));
  const [sx, sy, sz] = SUN, p = Math.hypot(sy, sz), dy = sy / p, dz = sz / p, skew = sx * sx; // skew rays see a slightly higher index
  const L = 40, waves = Array.from({ length: L }, (_, i) => 410 + 270 * (i + .5) / L), cols = waves.map(rgb), sum = [0, 1, 2].map((k) => cols.reduce((s, c) => s + c[k], 0));
  const RAYS = 24000, db = 2 / RAYS, unit = db / (bin * -dz);
  waves.forEach((nm, w) => {
    const n0 = index(nm / 1000), ne = Math.sqrt((n0 * n0 - skew) / (1 - skew));
    for (let i = 0; i < RAYS; i++) {
      const o = -1 + (i + .5) * db, px = -dz * o, pz = dy * o, h = Math.sqrt(1 - o * o); // unit circle centred on 0
      const ax = px - dy * h, az = pz - dz * h, d = refract(dy, dz, ax, az, 1 / ne); if (!d) continue;
      const c1 = h, t = -2 * (ax * d[0] + az * d[1]), bx = ax + d[0] * t, bz = az + d[1] * t, e = refract(d[0], d[1], -bx, -bz, ne);
      if (!e || e[1] >= -1e-3) continue;
      const y = bx + e[0] * (-1 - bz) / e[1], j = Math.floor((y - a) / bin); if (j < 0 || j >= n) continue;
      const T = (1 - fresnel(c1, ne)) ** 2 * unit; for (let k = 0; k < 3; k++) acc[k][j] += T * cols[w][k] / sum[k];
    }
  });
  const c = dy / -dz, half = 1 / -dz, edge = [c - half, c + half]; // the shadow's two edges on the page
  for (let i = 0; i < n; i++) { const y = a + (i + .5) * bin; if (y < edge[0] || y > edge[1]) for (let k = 0; k < 3; k++) acc[k][i] += 1; }
  for (let i = 0; i < n; i++) { // the sun is a disc, so everything softens a little with distance
    const y = a + (i + .5) * bin, sg = (.012 + .012 * Math.abs(y)) / bin, m = Math.ceil(sg * 3); let W = 0;
    for (let q = -m; q <= m; q++) { const g = Math.exp(-.5 * (q / sg) ** 2), j = Math.min(n - 1, Math.max(0, i + q)); W += g; for (let k = 0; k < 3; k++) out[i * 4 + k] += g * acc[k][j]; }
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.max(0, out[i * 4 + k] / W); out[i * 4 + 3] = 1;
  }
  return out;
}

// Looking straight down from `dist` above the page: apparent height in the lens = a·y + b·y³ for a mark at height y on the page.
export function magnification(dist) {
  const n = index(.55), pts = [];
  for (let i = 1; i <= 24; i++) { // aim at apparent height q, measured on the page plane's scale at the rod's axis
    const q = R * .74 * i / 24; let dy = q, dz = -(dist - R), l = Math.hypot(dy, dz); dy /= l; dz /= l;
    const oz = dist - R, B = oz * dz, t0 = -B - Math.sqrt(B * B - oz * oz + R * R), ax = dy * t0, az = oz + dz * t0;
    const d = refract(dy, dz, ax / R, az / R, 1 / n), t = -2 * (ax * d[0] + az * d[1]), bx = ax + d[0] * t, bz = az + d[1] * t, e = refract(d[0], d[1], -bx / R, -bz / R, n);
    pts.push([bx + e[0] * (-R - bz) / e[1], q]);
  }
  let s2 = 0, s4 = 0, s6 = 0, q1 = 0, q3 = 0; for (const [y, q] of pts) { s2 += y * y; s4 += y ** 4; s6 += y ** 6; q1 += y * q; q3 += y ** 3 * q; }
  const D = s2 * s6 - s4 * s4; return [(q1 * s6 - q3 * s4) / D, (q3 * s2 - q1 * s4) / D];
}
