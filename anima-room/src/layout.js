// Shared by the baker and the page. Metres. +x is the patient's side, +z is towards the first camera.
export const ROOM = { x0: -1.75, x1: 1.95, z0: -3.2, z1: 2.7, h: 2.7 };
export const WINDOWS = [{ z0: -2.95, z1: -1.7, y0: .95, y1: 2.4 }, { z0: -1.32, z1: -.07, y0: .95, y1: 2.4 }];
export const REVEAL = .22;
export const SUN = (() => { const d = [1, -.33, .56], l = Math.hypot(...d); return d.map(v => v / l); })(); // direction light travels
export const SUN_E = [13.5, 10.1, 6.5], DAPPLE = .74;
export const TABLE = { y: .74, z: -.28, w: .92, l: 2.05 };
export const SCREEN = { x: .12, y: 1.118, z: -.95, w: .36, h: .54 };
export const LM_MAX = 8;
export const sky = (dx, dy, dz) => { const l = Math.hypot(dx, dy, dz); dy /= l; const t = Math.max(0, Math.min(1, (dy + .02) / .22)), g = [2.1, 2.05, 1.6], s = [6.4, 6.6, 6.7]; return g.map((v, i) => v + (s[i] - v) * t); };
export const ALBEDO = { plaster: [.8, .775, .71], ceiling: [.82, .81, .78], floor: [.2, .27, .25], oakX: [.5, .32, .17], oakY: [.5, .32, .17], oakZ: [.5, .32, .17], ochre: [.56, .23, .07], petrol: [.045, .12, .15], curtain: [.16, .24, .185], white: [.76, .76, .73], vinyl: [.06, .1, .095], paper: [.82, .82, .8], alu: [.6, .6, .59], black: [.03, .03, .032], cloth: [.09, .11, .13], keys: [.62, .62, .6], screen: [.05, .05, .05] };
