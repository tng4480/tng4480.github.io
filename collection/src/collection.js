// The collection, as data. Add a piece here and a model in pieces.js; the paths, timeline and controls follow from it.
export const PIECES = [
  { id: 'krillion', grip: [-.030, .058, -.030], jaws: 'z', width: .054, look: .07, view: { near: .84, y: -.006 } },
  { id: 'notes', grip: [0, .176, -.016], jaws: 'x', width: .026, look: .17, view: { near: .92, y: .012 } },
  { id: 'design', grip: [0, .160, -.052], jaws: 'x', width: .026, look: .12, view: { near: .88, y: .004 } },
  { id: 'arm', grip: [.052, .152, -.050], jaws: 'x', width: .026, look: .10, view: { near: .86, y: .004 } },
];
const deg = Math.PI / 180, arc = (B, r, angles, y, face) => angles.map((a, i) => ({ x: B[0] + r * Math.cos(a * deg), y, z: B[2] + r * Math.sin(a * deg), yaw: face[i] * deg }));

// One room, set out twice. Angles run from the arm's right round towards the viewer.
export const LAYOUTS = {
  wide: {
    base: [.13, 0, -.26], heading: -62, spot: { x: -.205, y: .040, z: .185, yaw: -4 * deg },
    slots: arc([.13, 0, -.26], .60, [83, -2, 56, 28], .028, [4, -18, -8, -14]), ledge: [.60, -15, 96],
    park: { x: -.115, y: .30, z: .05, tilt: .50 },
    wideCam: { p: [-.24, .80, 2.32], l: [-.02, .315, 0], f: 31, focus: [-.08, .25, .1] },
    close: { p: [-.36, .46, 1.00], l: [-.235, .115, .185], f: 30 },
    stand: { p: [.10, .62, 2.30], f: 31, sy: .42, focus: [.30, .2, 0] }, window: { x: -3.05, y: .87 },
  },
  tall: {
    base: [-.17, 0, -.30], heading: -50, spot: { x: -.035, y: .040, z: .205, yaw: -4 * deg },
    slots: arc([-.17, 0, -.30], .56, [40, -40, 13.5, -13], .028, [-16, -16, -18, -18]), ledge: [.56, -53, 53],
    park: { x: -.03, y: .30, z: .06, tilt: .5 },
    wideCam: { p: [-.20, 1.22, 2.42], l: [.05, .20, -.06], f: 43, focus: [0, .2, .1] },
    close: { p: [-.20, .60, 1.20], l: [-.03, .035, .205], f: 34 },
    stand: { p: [.10, .66, 2.42], f: 43, sy: .10, focus: [.1, .2, 0] }, window: { x: -2.05, y: .87 },
  },
};
export const LENGTH = 4.2; // screens of scroll, as in style.css
export const SCORE = [ // lengths in screens
  { intro: 0, len: 1 }, { hold: 0, len: .75 }, { move: [0, 1], len: .8 }, { hold: 1, len: .45 }, { move: [1, 2], len: .8 }, { hold: 2, len: .45 }, { move: [2, 3], len: .8 }, { hold: 3, len: .40 },
];
export const OPEN = 1.25; // where on the score scroll begins: the opening plays up to here by itself
