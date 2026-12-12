import { bridgeText } from './bridges.js';
import { makeFlight, passShadow } from './flight.js';
import { exhibition } from './finale.js';
import { createTour } from './tour.js';
import { buildVoiceModel } from './voice-model.js';
import { createAnima } from './anima.js';
// 19-site · hello → Hardware → Software → huggingbox → the showcase (small projects and prizes) → CU Robotics → contact. One studio, one scroll.
// The page position u is measured in screens (1 = one viewport of scrolling). Everything is a pure function of u,
// except prop spin, hover drift and sensor grain, which run on a clock while they're on screen.
import { batchDisplay, THREE, M, std, add, blob, V, clamp, lin, sm, smr, eio, ein, eout, mix, band, hash, $, canvasTex, RoundedBoxGeometry, flatGeo, rrectPts } from './kit.js';
import { makeFlow, makeTitle, navigation, lightWheel } from './exhibition.js';
import { buildSimWheel, WHEEL_H } from './simwheel.js';
import { buildBike, setBike, BIKE, RW } from './bike.js';
import { buildPhone, drawPhone } from './phone.js';
import { buildPlane, setPlane, SPAN, CUT_Z } from './plane.js';
import { scaleG, S_H, S_TOP, drawLCD, quad, quadBody, props, bladeMat, discMat } from './quad.js';
import { meter, drums, IDX, E_LOCAL, MW, MH, MD, PLH } from './meter.js';
import { buildRouter, buildPage, buildSoftware, setCalendar, drawPage, setPageChips, DESK, TAB, AT, RB, BLOCKS, PRINTER, REQUESTS, routePts, HOP, CZ, TRAY_SLOT, CARD, PG, RSVP_WORDS, CAL, STAMP_AT } from './desk.js';
import { LK, PAL, restyle, applySweep, setSweep, invalidateSweep } from './look.js';
import { buildLaptop, drawHB, LAP } from './laptop.js';
import { buildShowcase, ITEMS, TIERS, SHOW } from './showcase.js';
import { buildRobotics, ROB } from './minibots.js';
const INK = LK.ink, SIG = LK.signal, PANEL = LK.panel, ONINK = LK.onInk;

// ------------------------------------------------------------------ timeline (screens)
const Q0 = 9.45, QLEN = 6.2;                       // the quad → Melete chapter from 18-motion, as local s 0..1
const S0 = Q0 + QLEN;                               // Melete at rest ends here; the software desk follows
const ST = {
  match: [S0 - .65, S0 + 1.16], // camera status light → microphone record light
  rec: [S0 + 0.8, S0 + 1.5],                        // Anima: the consultation comes in as sound
  note: [S0 + 1.55, S0 + 2.15], codes: [S0 + 2.1, S0 + 2.85],
  agent: [S0 + 2.9, S0 + 3.4], lift: [S0 + 3.4, S0 + 3.6], fly: [S0 + 3.55, S0 + 4.15],
  r: [[S0 + 4.15, S0 + 4.7], [S0 + 4.76, S0 + 5.27], [S0 + 5.33, S0 + 5.9]],   // Ergoflow: three requests routed
  cal: [S0 + 4.25, S0 + 5.9], stamp: [S0 + 5.95, S0 + 6.35],
  print: [S0 + 6.45, S0 + 7.05],                    // the large model's answer prints out → tldr
  sink: [S0 + 7.3, S0 + 7.9], rsvp: [S0 + 8.05, S0 + 8.7],
};
// after tldr: huggingbox on the end of the desk, the showcase (small projects and prizes), CU Robotics, and contact
const X0 = ST.rsvp[1] + 0.1;
const NT = {
  hbMove: [X0, X0 + 0.5],                            // the camera dollies along the desk from the page to the laptop
  find: [X0 + 0.4, X0 + 0.75], dl: [X0 + 0.75, X0 + 0.95], run: [X0 + 0.95, X0 + 1.4], tune: [X0 + 1.4, X0 + 1.75],
  toRob: [X0 + 1.85, X0 + 2.5],                      // crane to the Minibots track; the noticeboard fills as it arrives
  pin: [X0 + 2.1, X0 + 2.65],
  lap: [X0 + 2.8, X0 + 3.65],                        // a minibot runs the track
  toShow: [X0 + 3.8, X0 + 4.4],                      // crane over to the showcase
  show: [X0 + 4.4, X0 + 5.55],                        // the showcase holds; the visitor can open any model on it
  toContact: [X0 + 5.58, X0 + 7.79],                  // the camera eases back from the display
  dark: [X0 + 5.66, X0 + 7.48],                      // the studio lights go off one by one; the cloches' LED rings stay lit
};
ST.end = [X0, X0 + 0.5];
const TOTAL = X0 + 8.1;
const TL = {
  helloOut: 0.42, wheelIn: 0.95, wheelRest: [1.0, 1.55], hub: 1.98,
  qbRest: 2.6, key: [3.15, 3.55], tap: 3.62, open: [3.78, 4.08], ride0: 4.22, ride1: 6.0,
  glide: [4.75, 5.5], wingRest: 5.55, slice: [5.95, 6.3], path: [6.3, 6.95], close: [6.95, 7.2],
  orbit: [7.1, 7.65], prop: [7.45, 7.68], take: [7.7, Q0 + 0.15], air: 8.25,   // close up; the camera goes round behind; the prop unfolds; it takes off and climbs away (a stop); the camera follows it to the quad
};
const T = {   // the 18-motion chapter, in its own s
  arm: 0.07, spin: 0.115, lift: 0.175, climbEnd: 0.375,
  orbitA: 0.205, orbitB: 0.33, cardA: 0.272, cardB: 0.35,
  walkA: 0.35, follow: 0.375, retarget: 0.5, hand: 0.56,
  outA: 0.705, outB: 0.78, restB: 0.83,
};
const qs = (u) => (u - Q0) / QLEN;
const RANGES = { all: [0, TOTAL], hw: [0, Q0 + 0.12 * QLEN], hello: [0, 1], wheel: [0.9, 2.05], qbikes: [1.9, 4.9], wing: [4.6, Q0 + 0.05], drones: [Q0, Q0 + 0.1 * QLEN], lift: [Q0 + 0.06 * QLEN, Q0 + 0.38 * QLEN], handover: [Q0 + 0.3 * QLEN, Q0 + 0.8 * QLEN], feed: [Q0 + 0.37 * QLEN, Q0 + 0.71 * QLEN], melete: [Q0 + 0.76 * QLEN, S0],
  sw: [Q0 + 0.5 * QLEN, TOTAL], anima: [S0, ST.fly[0] + 0.3], ergoflow: [ST.fly[0], ST.print[1]], tldr: [ST.print[0], X0], hb: [X0, NT.toRob[0]], robotics: [NT.toRob[0], NT.toShow[0]], show: [NT.toShow[0], NT.toContact[0]], contact: [NT.toContact[0], TOTAL] };
const SCENES = [
  { id: 'hello', name: 'Hello', at: 0, hw: true },
  { id: 'wheel', name: 'Sim wheel', at: 1.3, hw: true },
  { id: 'qbikes', name: 'QBikes', at: 2.85, hw: true },
  { id: 'wing', name: 'Fixed wing', at: 5.75, hw: true },
  { id: 'quad', name: 'Quad', at: Q0 + 0.03 * QLEN, hw: true },
  { id: 'melete', name: 'Melete', at: Q0 + 0.9 * QLEN, hw: false },
  { id: 'anima', name: 'Anima', at: ST.rec[0] + 0.35, hw: false },
  { id: 'ergoflow', name: 'Ergoflow', at: ST.r[0][0] + 0.2, hw: false },
  { id: 'tldr', name: 'tldr', at: ST.sink[0] + 0.35, hw: false },
  { id: 'hb', name: 'huggingbox', at: NT.find[0] + 0.25, hw: false },
  { id: 'robotics', name: 'CU Robotics', at: NT.pin[1] + 0.05, hw: false },
  { id: 'show', name: 'Projects and prizes', at: NT.show[0] + 0.1, hw: false },
  { id: 'contact', name: 'Contact', at: NT.dark[1] + 0.1, hw: false },
];

// ------------------------------------------------------------------ stops and timed transitions
// The page doesn't scroll. It rests at a stop (a composed point: headline, facts and labels on screen, nothing important
// changing); one gesture (a wheel notch, a trackpad flick with its momentum, a swipe, a key) plays the stretch of u to
// the next stop, or back to the previous one. Everything on the page is still a pure function of u.
// STOPS: { id, hash, u, name, narrow?: only on phones (portrait), idle?: [u0, u1, period s] (a slow back-and-forth of u
//          while resting there, so the scene keeps moving) }.
const STOP_DEFS = [
  { id: 'hello', hash: '', u: 0, name: 'Hello' },
  { id: 'wheel', hash: 'sim-wheel', u: TL.wheelIn + 0.25, name: 'Sim wheel', idle: [TL.wheelIn + 0.25, TL.wheelRest[1] - 0.24, 6] },   // it keeps working through corners
  { id: 'wheelInside', hash: 'wheel-inside', u: 1.51, name: 'Sim wheel · exploded view' },
  { id: 'qbikes', hash: 'qbikes', u: TL.qbRest + 0.15, name: 'QBikes' },                         // the lock, the rider and the app, before the key
  { id: 'unlocked', hash: 'qbikes-unlocked', u: TL.open[1] - 0.02, name: 'QBikes · unlocked' },  // shackle out, UNLOCKED
  { id: 'lockInside', hash: 'lock-inside', u: 4.16, name: 'QBikes · inside the lock' },
  { id: 'wing', hash: 'fixed-wing', u: TL.wingRest + 0.25, name: 'Fixed wing' },
  { id: 'wingPath', hash: 'fixed-wing-inside', u: TL.path[0] + 0.45, name: 'Fixed wing · inside' },   // section open, receiver → ESP32 → servos
  { id: 'wingAir', hash: 'fixed-wing-take-off', u: TL.air, name: 'Fixed wing · take-off' },     // climbing away down the road, banking towards the quad
  { id: 'quad', hash: 'quad', u: Q0 + 0.2, name: 'Quad' },
  { id: 'airborne', hash: 'quad-lift-off', u: Q0 + (T.orbitA + 0.03) * QLEN, name: 'Quad · 0.0 g' },
  { id: 'follow', hash: 'quad-follows', u: Q0 + (T.follow + 0.06) * QLEN, name: 'Quad · follows' },
  { id: 'handover', hash: 'software', u: Q0 + (T.hand + 0.07) * QLEN, name: 'Software' },   // the meter feed
  { id: 'melete', hash: 'melete', u: Q0 + (T.restB + 0.04) * QLEN, name: 'Melete' },
  { id: 'animaIn', hash: 'anima-voice', u: ST.rec[0] + 0.41, name: 'Anima' },                 // voice waveform and synthetic excerpt
  { id: 'anima', hash: 'anima', u: ST.note[1] - 0.01, name: 'Anima · note' },                     // the note written
  { id: 'agent', hash: 'anima-agent', u: ST.agent[0] + 0.35, name: 'Anima · agent' },             // codes in, agent row, request printed
  { id: 'ergoflow', hash: 'ergoflow', u: ST.r[0][1] + 0.01, name: 'Ergoflow' },                   // the first request routed
  { id: 'debug', hash: 'ergoflow-debug', u: ST.r[1][1]+.02, name: 'Ergoflow · debugging' },
  { id: 'explain', hash: 'ergoflow-explain', u: ST.r[2][1]+.01, name: 'Ergoflow · explanation' },
  { id: 'stamp', hash: 'ergoflow-demo-day', u: ST.stamp[1] + 0.05, name: 'Ergoflow · demo day' }, // 5th · CUE demo day
  { id: 'tldr', hash: 'tldr', u: ST.sink[1] - 0.05, name: 'tldr' },                               // key phrases raised
  { id: 'rsvp', hash: 'tldr-rsvp', u: ST.rsvp[1], name: 'tldr · RSVP' },
  { id: 'hb', hash: 'huggingbox', u: NT.tune[1] + 0.03, name: 'huggingbox' },                     // found, downloaded, ran, fine-tuned
  { id: 'robotics', hash: 'cu-robotics', u: NT.pin[1] + 0.08, name: 'CU Robotics' },             // the noticeboard filled, the minibot on the start line
  { id: 'lap', hash: 'minibot-lap', u: NT.lap[1] + 0.05, name: 'CU Robotics · lap' },            // across the finish, the lamp green
  { id: 'show', hash: 'showcase', u: NT.show[0] + 0.2, name: 'Projects and prizes' },             // open any model or prize (phones: the projects' tier)
  { id: 'prizes', hash: 'prizes', u: NT.show[0] + 1.05, name: 'Prizes', narrow: true },          // phones only: the camera rises to the prizes' tier
  { id: 'contact', hash: 'contact', u: TOTAL, name: 'Contact' },
];
// PACE: how fast u plays, in seconds per unit of u. It's the site's original pacing, which Tejas called the best: plain
// native scroll at the speed of the first real-speed recordings (videos/19-site-full*.mp4, a mouse wheel at about
// 500 px/s). Measured in those videos between two hard cuts, the hub cut (u 1.98) and the feed's glitch (u 11.62):
// 17.30 s on 1440×900 and 16.30 s on 390×844. Every stretch plays at this one constant speed; a move only eases in
// and out over EASE seconds at its ends, like a hand starting and stopping a scroll (see the motion, further down).
const PACE = { wide: 1.79, narrow: 1.69 };
const EASE = 0.3;
// The time axis g: seconds of animation from hello at that constant speed, so g = u × PACE.
function buildTimeline(narrow) {
  const rate = narrow ? PACE.narrow : PACE.wide;
  const tl = { rate, len: TOTAL * rate, narrow };
  tl.stops = STOP_DEFS.filter((s) => !s.narrow || narrow).map((s) => ({ ...s, g: s.u * rate }));
  return tl;
}
const uOfG = (tl, g) => clamp(g, 0, tl.len) / tl.rate;   // animation time g (s) → u
const gOfU = (tl, u) => u * tl.rate;                     // u → g

// the backdrop over the scroll (palette and its logic in look.js). Each change happens while the camera travels between
// sets; the one big jump, warm to cool, is a cut in the feed's glitch, at the moment the switch flips to Software.
const HAND_U = Q0 + T.hand * QLEN;
setSweep([
  [0, PAL.coral], [TL.helloOut + 0.03, PAL.coral],               // hello
  [TL.wheelIn, PAL.marigold], [TL.ride0, PAL.marigold],
  [TL.wingRest, '#ffcf80'], [TL.orbit[0], '#ffcf80'], [TL.take[0], '#86caff'], [TL.air, '#86caff'],
  [Q0 - 0.3, PAL.lime], [HAND_U, PAL.lime],                       // quad (the chase turns it)
  [HAND_U, PAL.teal], [ST.match[0], PAL.teal],               // Melete: cut while the feed glitches from the quad to the meter camera
  [ST.match[1], PAL.sky], [ST.print[0] + 0.15, PAL.sky],            // Anima and Ergoflow: the crane turns it
  [ST.sink[0] - 0.05, PAL.violet], [NT.toRob[0] + 0.05, PAL.violet], // tldr and huggingbox: turns as the camera moves from the stamp to the page
  [NT.toRob[1] - 0.05, PAL.pink], [NT.toShow[0] + 0.05, PAL.pink],     // CU Robotics: the crane from the desk turns it
  [NT.toShow[1] - 0.05, PAL.coral],                                    // the showcase and contact: back to hello's coral
]);

// ------------------------------------------------------------------ renderer + studio
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = LK.tone;
renderer.toneMappingExposure = LK.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;

const SWEEP = new THREE.Color(LK.sweep);
const scene = new THREE.Scene();
scene.background = SWEEP.clone();
// Update only the sets used by the current shot, once for both cameras.
scene.matrixWorldAutoUpdate = false;
scene.fog = new THREE.Fog(SWEEP.clone(), LK.fog[0], LK.fog[1]);
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const E = LK.env, env = new THREE.Scene(); env.background = new THREE.Color(...E.bg);
  const floorE = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: new THREE.Color(...E.floor) }));
  floorE.rotation.x = -Math.PI / 2; floorE.position.y = -8; env.add(floorE);
  const soft = (w, h, x, y, z, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * E.tint[0], i * E.tint[1], i * E.tint[2]), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  const [s1, s2, s3, s4, s5] = E.soft; soft(36, 24, -30, 38, 22, s1); soft(9, 44, 46, 14, -18, s2); soft(70, 14, 0, 50, -6, s3); soft(50, 18, 10, 22, -48, s4); soft(30, 12, 30, 6, 40, s5);
  scene.environment = pmrem.fromScene(env, 0.015).texture; pmrem.dispose();
}
let floorMesh;
const cycM = new THREE.MeshStandardMaterial({ color: LK.sweep, roughness: LK.cycRough, envMapIntensity: LK.cycEnv });
{ // cyclorama: a long floor sweeping up into the back wall
  const prof = []; const R = 420, zf = 9000, zw = -1300;
  for (let i = 0; i <= 40; i++) prof.push([mix(zf, zw, i / 40), 0]);
  for (let i = 1; i <= 28; i++) { const a = (i / 28) * Math.PI / 2; prof.push([zw - Math.sin(a) * R, R - Math.cos(a) * R]); }
  prof.push([zw - R, 2600]);
  const pos = [], idx = [], xs = [-6000, 6000];
  prof.forEach(([z, y]) => xs.forEach((x) => pos.push(x, y, z)));
  // wound facing up, so the floor is lit and takes the key's shadows
  for (let i = 0; i < prof.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  floorMesh = new THREE.Mesh(g, cycM); floorMesh.receiveShadow = true; scene.add(floorMesh);
}
const hemi = new THREE.HemisphereLight(LK.hemi[0], LK.sweep, LK.hemi[1]); scene.add(hemi);
const key = new THREE.DirectionalLight(...LK.key);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
key.shadow.radius = LK.shadowRadius; key.shadow.blurSamples = LK.shadowSamples; key.shadow.bias = -0.0006;
key.shadow.camera.near = 10; key.shadow.camera.far = 1400;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(...LK.rim); scene.add(rim, rim.target);
const poolL = new THREE.SpotLight(LK.pool[0], LK.pool[1], 0, LK.pool[2], LK.pool[3], 0); scene.add(poolL, poolL.target);
const glare = new THREE.SpotLight('#fff1d6', 0, 0, 0.18, 0.6, 0); scene.add(glare, glare.target);

// ------------------------------------------------------------------ layout: the quad's scale at the origin (as in 18), a road through the studio
const head = (a) => V(Math.sin(a), 0, Math.cos(a));
const yawOf = (h) => Math.atan2(-h.x, -h.z);
const P0 = V(0.3, S_TOP, -1.4);
const H0 = head(-1.0), YAW0 = yawOf(H0);
const WA = P0.clone().setY(0).addScaledVector(head(-1.38), 420);   // the stop line where the cyclist waits
const DW = head(-2.89);                                              // the road runs this way, past the meter
const RIGHT = V(-DW.z, 0, DW.x);
const UPV = V(0, 1, 0);
const road = (t, lat = 0, y = 0) => WA.clone().addScaledVector(DW, t).addScaledVector(RIGHT, lat).setY(y);
const LANE = -45;
const MPOS = V(-668, 0, -318), MYAW = 0.36;
// local frames for sets placed along the road: x forwards along the road, y up, z to the right
function frameAt(o, fwd) { const r = V(-fwd.z, 0, fwd.x); return { o, f: fwd.clone(), r, w: (v) => o.clone().addScaledVector(fwd, v.x).addScaledVector(UPV, v.y).addScaledVector(r, v.z), yaw: Math.atan2(-fwd.z, fwd.x) }; }
const QB = frameAt(road(-1450, -80), DW);
const WG = frameAt(road(-720, -235), DW);
const FAM = frameAt(V(380, 0, 2350), V(-1, 0, 0));    // hello: the family stands here; camera looks from -z towards +z (local x = screen right)
const DK = frameAt(V(-345, 0, -440), V(1, 0, 0));      // the software desk, across the road from the meter (desk-local = world offset)

let roadM = null, roadSet, finale;
{ // the road: a pale surfaced strip with kerb lines and a dashed centre line, fading into the sweep at both ends
  const L0 = -1750, L1 = 1100, HW = 105;
  const tex = canvasTex(64, 1024, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  });
  const g = new THREE.PlaneGeometry(2 * HW, L1 - L0, 1, 1);
  const mat = M.road.clone(); mat.transparent = true; roadM = mat;
  const alpha = canvasTex(4, 256, (x) => { const gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.08, '#fff'); gr.addColorStop(0.92, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256); }, false);
  mat.alphaMap = alpha;
  const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(m); m.position.y = 0.08;
  const lines = new THREE.MeshStandardMaterial({ color: LK.lines, roughness: 0.75, transparent: true, alphaMap: alpha });
  for (const x of [-HW + 9, HW - 9]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(4, L1 - L0), lines); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.12, 0); l.receiveShadow = true; grp.add(l); }
  for (let t = L0 + 60; t < L1 - 60; t += 150) { const l = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 70), lines); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.12, -(t - (L0 + L1) / 2)); l.receiveShadow = true; grp.add(l); }
  // stop line in the cyclist's lane
  { const l = new THREE.Mesh(new THREE.PlaneGeometry(HW - 4, 7), lines); l.rotation.x = -Math.PI / 2; l.position.set(-HW / 2, 0.13, -(40 - (L0 + L1) / 2)); grp.add(l); }
  grp.position.copy(road((L0 + L1) / 2, 0)); grp.rotation.y = Math.atan2(-DW.x, -DW.z) ; // local -z → DW
  // PlaneGeometry local y (after rotation, -z) runs along the road; local x across it (positive = right)
  grp.rotation.y = Math.atan2(DW.x, DW.z) + Math.PI;
  roadSet=grp; scene.add(grp);
}

// ------------------------------------------------------------------ sets
// quad + scale
// The four rotating propellers stay separate from the rigid airframe.
for(const {spin} of props) spin.visible=false;
batchDisplay(quadBody);
for(const {spin} of props) spin.visible=true;
scene.add(scaleG, quad);
const quadBlob = blob(26, 26, scene, S_TOP + 0.02);
// meter by the roadside
scene.add(meter); meter.position.copy(MPOS); meter.rotation.y = MYAW; meter.updateMatrixWorld(true);
const IDXW = meter.localToWorld(IDX.clone());
const MN = V(Math.sin(MYAW), 0, Math.cos(MYAW)), MX = V(Math.cos(MYAW), 0, -Math.sin(MYAW));
const EW = meter.localToWorld(E_LOCAL.clone());
const LENSW = meter.userData.cam.localToWorld(meter.userData.camLensLocal.clone());
// QBikes: bike with lock and rider; two phones on a plinth
const bike = buildBike({ rider: true }); scene.add(bike);
const phones = new THREE.Group(); scene.add(phones);
const PHONES_L = V(-84, 0, -46);   // just behind the rear wheel, so in the unlock shot the phones stand beside the lock
const QB_CAM_L = V(-330, 175, 483);
const QB_NEAR_L = V(-60, 98, 318);   // the unlock: lock large on the wheel, phones beside it, the rider cropped at the top
{
  const plinth = add(new RoundedBoxGeometry(36, 84, 26, 3, 1.2), M.plinth, phones); plinth.position.y = 42;
  blob(64, 52, phones, 0.06, 0.8);
}
const phoneA = buildPhone('A'), phoneB = buildPhone('B');
phoneA.position.set(-9.5, 84, 2); phoneB.position.set(9.5, 84, 2); phoneA.rotation.y = 0.12; phoneB.rotation.y = -0.12; phones.add(phoneA, phoneB);
phones.position.copy(QB.w(PHONES_L));
{ const c = QB_NEAR_L.clone().sub(PHONES_L); phones.rotation.y = QB.yaw + Math.atan2(c.x, c.z); }
// fixed wing on foam stands
const plane = buildPlane(); scene.add(plane);
const stands = new THREE.Group(); scene.add(stands);
const STAND_H = 11;
{
  for (const x of [13, -27]) {
    const s = new THREE.Group(); s.position.x = x; stands.add(s);
    const outline = [[-8, 0], [8, 0], [8, STAND_H + 3.2], [3.2, STAND_H + 3.2], [0, STAND_H - 1.4], [-3.2, STAND_H + 3.2], [-8, STAND_H + 3.2]];
    const geo = flatGeo(outline, [], 6, 0.5, 4); geo.rotateX(Math.PI / 2); geo.translate(0, 0, -3);
    const m = add(geo, M.foamGrey, s); m.rotation.y = Math.PI / 2; m.scale.set(0.8, 1, 0.8);
  }
  blob(80, 40, stands, 0.06, 0.8);
  stands.position.copy(WG.w(V(0, 0, 0))); stands.rotation.y = WG.yaw;
}
const PLANE_REST = V(0, STAND_H + 3.4, 0);
// sim wheel (real) at the front of the family
const wheelSet = buildSimWheel(); scene.add(wheelSet);
const WHEEL_L = V(-4, 0, 30);
wheelSet.position.copy(FAM.w(WHEEL_L)); wheelSet.rotation.y = FAM.yaw;   // faces the hello camera
// family clones (hello). Geometry and materials are shared with the real sets, so they cost almost nothing.
function cloneStatic(o) {
  const saved = []; o.traverse((c) => { saved.push([c, c.userData]); c.userData = {}; });
  const k = o.clone(true); saved.forEach(([c, d]) => { c.userData = d; }); return k;
}
const fam = new THREE.Group(); scene.add(fam);
const famBike = buildBike({ rider: false }); setBike(famBike, { kick: 1, lean: -0.07, wheelA: 0.4 });
const famItems = [];
const FAM_ROLL = 170;   // cm the family's bike rolls back during the push-in to the wheel
function famPut(obj, local, yaw, id, label, y = 0) {
  obj.position.copy(FAM.w(local)).setY(y); obj.rotation.y = FAM.yaw + yaw; fam.add(obj); famItems.push({ obj, id, label }); return obj;
}
// ------------------------------------------------------------------ cameras
const cam = new THREE.PerspectiveCamera(16, 16 / 10, 2, 9000);
const feedCam = new THREE.PerspectiveCamera(70, 16 / 10, 0.6, 6000);
let feedRT = null;   // streamed: created when the quad chapter comes near, released when far
const post = new THREE.ShaderMaterial({
  uniforms: { tex: { value: null }, alpha: { value: 1 }, time: { value: 0 }, mode: { value: 0 }, glitch: { value: 0 }, expo: { value: 1 }, radius: { value: 4 }, size: { value: new THREE.Vector2(300, 188) }, kd: { value: 0.2 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `
    uniform sampler2D tex; uniform float alpha, time, mode, glitch, expo, radius, kd; uniform vec2 size; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
    vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
    void main(){
      vec2 uv = vUv;
      if (glitch > 0.0) { float b = floor(uv.y * 22.0); float on = step(0.55, h(vec2(b, floor(time * 24.0)))); uv.x += (h(vec2(b, 3.0 + floor(time * 30.0))) - 0.5) * 0.16 * glitch * on; }
      vec2 c = uv - 0.5; float r2 = dot(c, c);
      vec2 su = 0.5 + c * (1.0 + kd * r2) / (1.0 + kd * 0.5);
      if (mode > 0.5) { vec2 px = vec2(320.0, 200.0); su = (floor(su * px) + 0.5) / px; }
      float ca = mix(0.0018, 0.0035, mode) * (1.0 + 8.0 * glitch);
      vec3 col = vec3(texture2D(tex, su + c * ca).r, texture2D(tex, su).g, texture2D(tex, su - c * ca).b);
      col *= expo * 0.95; col = aces(col);
      if (mode > 0.5) { col = mix(col, col * vec3(1.04, 1.02, 0.86), 0.9); col = (col - 0.5) * 1.12 + 0.5; col = max(col, 0.0); col += vec3(0.085, 0.08, 0.07) * pow(1.0 - min(col, 1.0), vec3(4.0)); }
      else { col = mix(col, col * vec3(0.95, 1.0, 1.05), 0.8); col = (col - 0.5) * 1.12 + 0.48; }
      col += (h(uv * size + fract(time * 7.13) * 91.0) - 0.5) * mix(0.045, 0.085, mode);
      col *= 1.0 - r2 * mix(0.9, 1.3, mode);
      col = srgb(clamp(col, 0.0, 1.0));
      vec2 p = (vUv - 0.5) * size; vec2 q = abs(p) - (size * 0.5 - radius); if (length(max(q, 0.0)) - radius > 0.0) discard;
      gl_FragColor = vec4(col, alpha);
    }`,
  depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
});
const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function feedProject(v, kd) {
  const p = v.clone().project(feedCam); if (p.z > 1) return null;
  const sx = (p.x + 1) / 2 - 0.5, sy = (p.y + 1) / 2 - 0.5; let dx = sx, dy = sy;
  for (let i = 0; i < 6; i++) { const r2 = dx * dx + dy * dy, f = (1 + kd * r2) / (1 + kd * 0.5); dx = sx / f; dy = sy / f; }
  return [dx + 0.5, 0.5 - dy];
}
function sph(t, az, el, d) { return V(t.x + d * Math.cos(el) * Math.sin(az), t.y + d * Math.sin(el), t.z + d * Math.cos(el) * Math.cos(az)); }
const pose = (pos, tgt, fov = 16, off = 0, roll = 0) => ({ pos, tgt, fov, off, roll });
// a camera move along a quadratic arc through ctrl, eased; the aim leads (it turns to the new subject first, then the
// camera travels), which keeps the subject in frame and the move calm
function swing(a, b, t, ctrl, lead = 0.3) {
  t = clamp(t); const kp = smr(t), kt = smr(clamp(t / (1 - lead))), s = 1 - kp;
  const pos = a.pos.clone().multiplyScalar(s * s).addScaledVector(ctrl, 2 * s * kp).addScaledVector(b.pos, kp * kp);
  return { pos, tgt: a.tgt.clone().lerp(b.tgt, kt), fov: mix(a.fov, b.fov, kp), off: mix(a.off, b.off, kp), roll: 0 };
}
function lerpPose(a, b, k, arc = 0) {
  const p = a.pos.clone().lerp(b.pos, k); if (arc) p.y += arc * Math.sin(Math.PI * k);
  return { pos: p, tgt: a.tgt.clone().lerp(b.tgt, k), fov: mix(a.fov, b.fov, k), off: mix(a.off, b.off, k), roll: mix(a.roll || 0, b.roll || 0, k) };
}

// keyed values: a cubic Hermite through keys [{ u, v: [..], rest? }]; tangents are Catmull-Rom (non-uniform), zero at the
// ends and at rest keys (stops), so the motion is continuous in position and speed and comes to rest where it should
function keyed(keys, u) {
  const n = keys.length; if (u <= keys[0].u) return keys[0].v.slice(); if (u >= keys[n - 1].u) return keys[n - 1].v.slice();
  let i = 0; while (keys[i + 1].u < u) i++;
  const tan = (j) => (j === 0 || j === n - 1 || keys[j].rest) ? keys[j].v.map(() => 0) : keys[j].v.map((x, c) => (keys[j + 1].v[c] - keys[j - 1].v[c]) / (keys[j + 1].u - keys[j - 1].u));
  const k0 = keys[i], k1 = keys[i + 1], h = k1.u - k0.u, t = (u - k0.u) / h, m0 = tan(i), m1 = tan(i + 1);
  const h00 = 2 * t * t * t - 3 * t * t + 1, h10 = t * t * t - 2 * t * t + t, h01 = -2 * t * t * t + 3 * t * t, h11 = t * t * t - t * t;
  return k0.v.map((x, c) => h00 * x + h10 * h * m0[c] + h01 * k1.v[c] + h11 * h * m1[c]);
}
const poseV = (p) => [...p.pos.toArray(), ...p.tgt.toArray(), p.fov, p.off];
const vPose = (v) => pose(V(v[0], v[1], v[2]), V(v[3], v[4], v[5]), v[6], v[7]);

// ------------------------------------------------------------------ the rider's ride: parked at QBikes → stop line → (quad chapter) → past the meter
const RIDE_A = 1450 - 40;   // QBikes to the stop line
const WALK_LEN = 760;
function riderAt(u) {
  const s = qs(u);
  let t, lat, mount, d, v = 0;
  if (u < TL.ride0) { t = -1450; lat = -80; mount = 0; d = 0; }
  else if (s < T.lift - 0.02) {
    const k = lin(u, TL.ride0, TL.ride1), e = smr(k);
    t = -1450 + RIDE_A * e; lat = mix(-80, LANE, sm(lin(k, 0, 0.25)));
    mount = sm(lin(u, TL.ride0, TL.ride0 + 0.12)) * (1 - sm(lin(k, 0.93, 1)));
    d = RIDE_A * e; v = k > 0 && k < 1 ? 1 : 0;
  } else {
    const e = smr(lin(s, T.lift - 0.02, 0.72));
    t = -40 + WALK_LEN * e; lat = LANE; mount = sm(lin(s, T.lift - 0.02, T.lift + 0.005)); d = RIDE_A + WALK_LEN * e;
  }
  const p = road(t, lat);
  return { p, dir: DW.clone(), d, mount, t };
}

// ------------------------------------------------------------------ hello: the family shot
let shadowPass, flight, flow, title, testTime = 2, steer = 0, aim = 0, spin = 0;
const HELLO_CAM = pose(FAM.w(V(-30, 296, 973)), FAM.w(V(-26, 65, -20)), 16, 0);
// ------------------------------------------------------------------ sim wheel
const wheelSplit = u=>smr(lin(u,1.32,1.51))*(1-smr(lin(u,1.51,1.72)));
const lockSplit = u=>smr(lin(u,4.06,4.16))*(1-smr(lin(u,4.16,4.32)));
const WHEEL_CENTRE = () => wheelSet.userData.rot.localToWorld(V(0, 0.6, 1.5));
const WHEEL_N = () => V(0, 0, 1).applyQuaternion(wheelSet.userData.rot.getWorldQuaternion(new THREE.Quaternion()));
function wheelAngle(u) {
  // a few corners, then a long turn that keeps going into the bike's wheel
  const k = lin(u, TL.wheelIn - 0.2, TL.hub);
  return -0.9 * Math.sin(k * Math.PI * 2.2) * sm(lin(k, 0, 0.3)) + 5.5 * ein(lin(u, TL.wheelRest[1] - 0.1, TL.hub));
}
// ------------------------------------------------------------------ QBikes poses (bike-local)
const QB_REST = pose(QB.w(QB_CAM_L), QB.w(V(-18, 79, 22)), 24, 0.2);
const QB_NEAR = pose(QB.w(QB_NEAR_L), QB.w(V(-60, 80, 0)), 18, 0.11);
// ------------------------------------------------------------------ fixed wing
const WING_REST = pose(WG.w(V(170, 172, 262)), WG.w(V(-10, 12, 8)), 18, 0.12);
const WING_SEC = pose(WG.w(V(175, 112, 252)), WG.w(V(-4, 20, 24)), 18, 0.13);     // in and lower, so the lifted section's face reads, without dipping under the wing
const WING_PATH = pose(WG.w(V(150, 178, 215)), WG.w(V(-8, 6, 2)), 18, 0.15);
const WING_PATH2 = pose(WG.w(V(150, 160, 255)), WG.w(V(-8, 6, 2)), 17.5, 0.17);   // a slow drift while the servos move
const WING_BACK = pose(WG.w(V(-300, 60, 450)), WG.w(V(50, 24, 0)), 18, 0.24);   // round behind the right wing, the road ahead: ready for take-off
const WING_AIR_POS = WG.w(V(-240, 42, 470));                                      // the take-off stop: the camera has drifted after it a little
// the take-off flight: a cubic Bézier in WG-local cm, walked at constant speed after a short run-up (arc-length table)
const FL = [V(0, PLANE_REST.y, 0), V(260, 60, 20), V(560, 330, 200), V(1300, 1000, 1100)];
const FL_N = 240, FL_S = [0];
for (let i = 1; i <= FL_N; i++) FL_S.push(FL_S[i - 1] + bez3v(FL, i / FL_N).distanceTo(bez3v(FL, (i - 1) / FL_N)));
function bez3v(P, t) { const s = 1 - t; return P[0].clone().multiplyScalar(s * s * s).addScaledVector(P[1], 3 * s * s * t).addScaledVector(P[2], 3 * s * t * t).addScaledVector(P[3], t * t * t); }
function flT(d) {   // arc length → Bézier t
  const L = FL_S[FL_N], x = clamp(d) * L; let i = 1; while (i < FL_N && FL_S[i] < x) i++;
  return (i - 1 + (x - FL_S[i - 1]) / Math.max(1e-6, FL_S[i] - FL_S[i - 1])) / FL_N;
}
const RUN = 0.22;   // the run-up: speed ramps from 0 over the first 22% of the flight's time
const flD = (tk) => (tk < RUN ? tk * tk / (2 * RUN) : tk - RUN / 2) / (1 - RUN / 2);
function flightAt(tk) {
  const t = flT(flD(tk)), p = bez3v(FL, t), a = bez3v(FL, Math.max(0, t - 0.004)), b = bez3v(FL, Math.min(1, t + 0.004));
  const d = b.clone().sub(a), head = Math.atan2(d.z, d.x);
  const t2 = flT(flD(tk) + 0.02), d2 = bez3v(FL, Math.min(1, t2 + 0.004)).sub(bez3v(FL, Math.max(0, t2 - 0.004)));
  let turn = Math.atan2(d2.z, d2.x) - head; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const lift = sm(lin(tk, 0.02, 0.12));
  return { p, head, pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) * lift + 0.06 * lift, roll: clamp(turn * 9, -0.6, 0.6) * sm(lin(tk, 0.08, 0.3)) };
}
function planeState(u) {
  const st = { pos: WG.w(PLANE_REST), yaw: WG.yaw, pitch: 0, roll: 0, prop: 0, slice: 0, hatch: 0, ail: 0, elev: 0, rud: 0, vis: u > TL.glide[0] - 0.05 };
  // glide in: from high and behind the QBikes set, along the road, flaring onto the stands
  if (u < TL.glide[1] + 0.06) {
    const k = lin(u, TL.glide[0], TL.glide[1]);
    const e = 1 - Math.pow(1 - k, 1.6);
    const x = mix(-760, 0, e), y = mix(300, PLANE_REST.y, 1 - Math.pow(1 - e, 2.2)), z = mix(110, 0, sm(e));
    st.pos = WG.w(V(x, y, z));
    st.pitch = mix(-0.12, 0.08, sm(lin(k, 0.6, 0.95))) * (1 - sm(lin(k, 0.97, 1)));
    st.roll = 0.18 * Math.sin(k * 7.5) * (1 - k) - 0.1 * (1 - sm(lin(k, 0, 0.5)));
    st.yaw = WG.yaw + 0.12 * (1 - sm(k));
    const settle = lin(u, TL.glide[1] - 0.02, TL.glide[1] + 0.06); if (settle > 0 && settle < 1) st.pos.y += 0.9 * Math.sin(settle * Math.PI * 2) * (1 - settle);
  }
  st.slice = sm(lin(u, TL.slice[0], TL.slice[1])) * (1 - sm(lin(u, TL.close[0], TL.close[1])));
  st.hatch = sm(lin(u, TL.slice[0] + 0.05, TL.slice[1] + 0.05)) * (1 - sm(lin(u, TL.close[0], TL.close[1] - 0.04)));
  // the controller moves the servos once the path reaches them
  const pk = lin(u, TL.path[0] + 0.35, TL.path[1]);
  st.ail = 0.32 * Math.sin(pk * Math.PI * 3) * band(pk, 0, 0.1, 0.85, 1);
  st.elev = -0.25 * Math.sin(pk * Math.PI * 2 + 1) * band(pk, 0.1, 0.25, 0.85, 1);
  // take-off: the prop unfolds and spins up; then it lifts off the stands and flies one smooth climbing curve (FLIGHT,
  // WG-local), banking right towards the quad's set and on past it, out of the frame
  st.prop = sm(lin(u, TL.prop[0], TL.prop[1]));
  const tk = lin(u, TL.take[0], TL.take[1]);
  if (tk > 0) {
    const f = flightAt(tk);
    st.pos = WG.w(f.p); st.yaw = WG.yaw - f.head; st.pitch = f.pitch; st.roll = f.roll;
  }
  return st;
}

// the camera from the wing's rest to the quad. Position, a keyed aim, fov and film offset are one Hermite path through
// these keys; after take-off the aim also tracks the plane (weight AIMW), then hands over to the quad's set slowly.
let WING_KEYS = null;
function wingKeys() {
  const qr = QUAD_REST(), air = planeState(TL.air).pos;
  const mid = WG.w(V(330, 270, 800)), midT = qr.tgt.clone().add(V(0, 12, 0));
  return [
    { u: TL.slice[0] - 0.05, v: poseV(WING_REST), rest: true },
    { u: TL.slice[1] + 0.05, v: poseV(WING_SEC) },
    { u: TL.path[0] + 0.45, v: poseV(WING_PATH), rest: true },          // the wingPath stop
    { u: TL.close[0], v: poseV(WING_PATH2) },
    { u: TL.orbit[1], v: poseV(WING_BACK), rest: true },
    { u: TL.air, v: [...WING_AIR_POS.toArray(), ...air.toArray(), 18, 0.22], rest: true },   // the take-off stop
    { u: mix(TL.air, Q0, 0.5), v: [...mid.toArray(), ...midT.toArray(), 17, 0.18] },
    { u: Q0, v: poseV(qr), rest: true },
  ];
}
const AIMW = (u) => sm(lin(u, TL.orbit[1], TL.take[0] + 0.25)) * (1 - sm(lin(u, TL.air + 0.2, Q0 - 0.4)));
function wingCam(u) {
  WING_KEYS = WING_KEYS || wingKeys();
  const p = vPose(keyed(WING_KEYS, u)), w = AIMW(u);
  if (u > TL.air) p.tgt.copy(QUAD_REST().tgt);   // after the take-off stop the aim goes from the plane to the quad's set, nowhere else
  if (w > 0) p.tgt.lerp(planeState(u).pos, w);
  const flightK=band(u,TL.take[0],TL.air,TL.air+.21,Q0-.22);
  p.pos.lerp(p.tgt,.43*flightK);
  p.off=mix(p.off,.09,flightK);
  p.roll=flightK*(-.13+.035*Math.sin(clock*.7));
  return p;
}

// ------------------------------------------------------------------ the 18-motion chapter (quad → handover → Melete), in its own s
const BASE_G = 249.3;
function followPose(s) {
  const w = riderAt(Q0 + s * QLEN), k = lin(s, T.follow, T.retarget + 0.03);
  const th = mix(-0.42, 0.5, sm(k)), dth = 0.92 * 6 * k * (1 - k);
  const back = w.dir.clone().applyAxisAngle(UPV, th);
  const pos = w.p.clone().addScaledVector(back, -mix(300, 250, sm(k))).add(V(0, mix(190, 150, sm(k)), 0));
  const look = w.p.clone().add(V(0, 80, 0)).addScaledVector(w.dir, 40);
  return { pos, look, bank: -0.16 * dth };
}
function quadState(s) {
  const st = { pos: P0.clone(), yaw: YAW0, pitch: 0, roll: 0, rpm: 0, air: 0 };
  if (s > T.arm) st.rpm = 0.22 * sm(lin(s, T.arm, T.arm + 0.012));
  if (s > T.spin) st.rpm = mix(0.22, 1.0, ein(lin(s, T.spin, T.lift)) ** 0.7);
  if (s > T.lift) st.rpm = 1.0 + 0.18 * band(s, T.lift, T.lift + 0.03, T.climbEnd - 0.06, T.climbEnd);
  const u = lin(s, T.lift, T.climbEnd);
  if (u > 0) {
    const f0 = followPose(T.follow);
    const goal = f0.pos.clone().sub(V(0, 2.6, 0)).addScaledVector(DW, 6);
    const hop = 23 * sm(lin(u, 0, 0.3)), fw = smr(lin(u, 0.36, 1)), h = mix(hop, goal.y - P0.y, fw);
    st.pos.set(mix(P0.x, goal.x, fw), P0.y + h, mix(P0.z, goal.z, fw));
    st.pitch = 0.36 * Math.sin(Math.PI * lin(u, 0.36, 1)) + 0.04 * Math.exp(-9 * u) * Math.sin(40 * u + 1);
    st.roll = 0.06 * Math.exp(-9 * u) * Math.sin(55 * u);
    st.air = 1;
    const wp = riderAt(Q0 + s * QLEN).p, to = wp.clone().sub(st.pos).setY(0).normalize();
    let dy = yawOf(to) - YAW0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    st.yaw = YAW0 + dy * smr(lin(u, 0.06, 0.4));
  }
  st.thrust = s < T.lift ? clamp(st.rpm * st.rpm) : 1;
  return st;
}
function readingAt(s, st) {
  if (s >= T.lift) return 0;
  let g = BASE_G * (1 - st.thrust);
  if (st.rpm > 0) g += (hash(Math.floor(s * 4000)) - 0.5) * 1.4 * st.rpm * (1 - st.thrust);
  return Math.max(0, g);
}
const AZ_A = 0.56, AZ_B = MYAW - 0.55;
const QUAD_REST = () => { const tA = V(0.6, 6.0, -1.2); return pose(sph(tA, AZ_A, 0.33, 150), tA, 16, 0.165); };
function chapterCam(s, st) {
  if (s < T.outA - 0.02) {
    const d0 = mix(150, 142, sm(lin(s, 0, T.arm + 0.03)));
    const tA = V(0.6, 6.0, -1.2), hopK = sm(lin(s, T.lift - 0.01, T.lift + 0.07));
    const lead = st.pos.clone().sub(P0); lead.y = 0;
    const tgt = tA.clone().add(V(0, 12 * hopK, 0)).addScaledVector(lead, 0.03);
    const az = AZ_A - 0.05 * hopK, el = mix(0.33, 0.22, hopK), d = mix(d0, 228, hopK);
    return pose(sph(tgt, az, el, d), tgt, 16, mix(0.165, 0.07, hopK));
  }
  const k = smr(lin(s, T.outA - 0.02, T.restB));
  const tB = MPOS.clone().add(V(0, 21, 0));
  const tgt = IDXW.clone().lerp(tB, sm(k));
  const startPos = IDXW.clone().addScaledVector(MN, 20).addScaledVector(MX, -8).add(V(0, 4, 0));
  const endPos = sph(tB, AZ_B, 0.2, mix(300, 290, sm(lin(s, T.restB, 1))));
  return pose(startPos.lerp(endPos, k), tgt, mix(46, 16, sm(lin(k, 0, 0.85))), mix(0, 0.075, sm(lin(k, 0.3, 1))));
}
const FEED_FOV_Q = 72, FEED_FOV_E = 52;
function feedState(s, st) {
  const f = { pos: V(), look: V(), fov: FEED_FOV_Q, mode: 0, glitch: 0, expo: 1, roll: 0 };
  const mount = quad.userData.camMount;
  const mp = mount.getWorldPosition(V()), md = V(0, 0, -1).applyQuaternion(mount.getWorldQuaternion(new THREE.Quaternion()));
  if (s < T.follow) {
    f.pos.copy(mp); const fp = followPose(T.follow), k = smr(lin(s, T.climbEnd - 0.09, T.follow));
    f.look.copy(mp.clone().addScaledVector(md, 100)).lerp(fp.look, k); f.roll = st.roll + fp.bank * k;
  } else if (s < T.hand) {
    const fp = followPose(s), r = smr(lin(s, T.retarget, T.hand));
    f.roll = fp.bank * (1 - r) + 0.12 * Math.sin(Math.PI * r);
    const near = IDXW.clone().addScaledVector(MN, 34).add(V(0, 6, 0));
    f.pos.copy(fp.pos).lerp(near, smr(lin(r, 0.1, 1)));
    f.look.copy(fp.look.clone().lerp(IDXW, sm(lin(r, 0, 0.55))));
    f.fov = mix(FEED_FOV_Q, 60, r); f.glitch = sm(lin(s, T.hand - 0.012, T.hand));
  } else {
    f.pos.copy(LENSW).addScaledVector(MN, 0.05); f.look.copy(IDXW); f.fov = FEED_FOV_E; f.mode = 1;
    f.glitch = 1 - sm(lin(s, T.hand, T.hand + 0.014));
    const ph = (s - T.hand) * 60;
    f.expo = 0.92 + 0.26 * Math.sin(ph * 1.3) * Math.sin(ph * 0.37 + 1) + 0.18 * (hash(Math.floor(s * 900)) - 0.5);
  }
  return f;
}
function cardRect(s, W, H) {
  const nar = W / H < 1.2, cw = nar ? W * 0.32 : Math.min(300, W * 0.26), ch = cw * (H / W), cx = W - (nar ? 16 : 56) - cw - 8, cy = nar ? 72 : 86;
  let k = 0; if (s < T.outA) k = eio(lin(s, T.cardA, T.cardB)); else k = 1 - eio(lin(s, T.outA, T.outB));
  const L = (a, b) => mix(a, b, k);
  return { x: L(cx, 0), y: L(cy, 0), w: L(cw, W), h: L(ch, H), r: L(4, 0), pad: L(8, 0), k };
}
function trueReading(s) { return 4827.3138 + 0.012 * lin(s, T.hand, 1) * 10 + 0.0006 * s; }
function drumValues(val) {
  const frac = val * 1000 - Math.floor(val * 1000);
  const ds = String(Math.floor(val * 1000)).padStart(8, '0').split('').map(Number);
  const out = ds.map((d) => d); let roll = frac;
  for (let i = 7; i >= 0; i--) { out[i] = ds[i] + (i === 7 ? frac : roll); if (ds[i] !== 9) roll = 0; }
  return { out };
}
const CONF = { 0: 'O8D', 1: '7Il', 2: 'Z7', 3: '8B', 4: 'A9', 5: 'S6', 6: '5b8', 7: '1?', 8: '3B0', 9: 'g4' };
function rawRead(s, k) {
  const { out } = drumValues(trueReading(s)), seed = Math.floor(s * 700) * 13 + k * 101;
  const bad = 0.2 + 0.25 * Math.max(0, Math.sin((s - T.hand) * 78 * 1.3));
  return out.map((v, i) => {
    let d = Math.floor(v) % 10; const fr = v - Math.floor(v);
    if (fr > 0.25 && hash(seed + i * 7.1) < fr) d = (d + 1) % 10;
    if (hash(seed + i * 3.7 + 2) < bad) { const c = CONF[d]; return { ch: c[Math.floor(hash(seed + i) * c.length)], bad: true }; }
    return { ch: String(d), bad: false };
  });
}
const fmtRead = (arr) => arr.slice(0, 5).map((c) => (c.bad ? `<span class="bad">${c.ch}</span>` : c.ch)).join('') + '.' + arr.slice(5).map((c) => (c.bad ? `<span class="bad">${c.ch}</span>` : c.ch)).join('');

// ------------------------------------------------------------------ software: Anima → Ergoflow → tldr on one desk (built lazily, desk-local coordinates)
const galleryRouter = buildRouter();
let SW = null, swPending = false;
const NOOBJ = new THREE.Object3D(); NOOBJ.visible = false;
const dk = (v) => DK.w(v);
function ensureSW() {
  if (SW) return;
  SW = buildSoftware(galleryRouter); SW.root.position.copy(DK.o); scene.add(SW.root); SW.root.updateMatrixWorld(true);
  // huggingbox's laptop takes the empty end of the desk
  SW.laptop = buildLaptop(); SW.laptop.position.copy(AT_LAP); SW.laptop.rotation.y = -0.2; SW.root.add(SW.laptop);
  restyle(SW.root); invalidateSweep();
  SW.root.visible=false;
  if(uC<NT.toRob[0]) preload(()=>renderer.compileAsync(SW.root,cam,scene));
}
const AT_LAP = V(286, 74, 4);
// ------------------------------------------------------------------ after the desk: the showcase, CU Robotics, and the light table (built lazily)
const ROB_O = V(360, 0, -540), SHOW_O = V(760, 0, -520);   // the desk, then CU Robotics, then the showcase: close enough that each crane keeps the next set in view
const so = (v) => SHOW_O.clone().add(v), ro = (v) => ROB_O.clone().add(v);
let SHOWC = null, SOC = null, morePending = false;
function prepareFinale(){
  if(!finale && SW && SOC) {
    finale=exhibition({scene,origin:SHOW_O,clone:cloneStatic,software:SW,robotics:SOC,quad,meter,props});
    if(uC<NT.toRob[0]) preload(()=>renderer.compileAsync(finale.hall,cam,scene));
    warmExhibits([title.mesh,finale.hall,SOC.g,SHOWC.root]);
  }
}

// Some drivers defer shader setup and buffer uploads until the first draw.
// Use the same lighting and output as the live camera, with an empty scissor
// so the warm-up never changes a pixel or touches the live shadow map.
let warmStage=null;
function warmExhibits(roots) {
  if(uC>=NT.toContact[0]) return;
  const stage=new THREE.Scene(), parts=[];
  stage.environment=scene.environment;
  stage.fog=scene.fog;
  for(const light of scene.children) if(light.isLight) stage.add(light.clone());
  for(const root of roots) root.traverse(o=>{
    if(!o.isMesh && !o.isSprite) return;
    const copy=o.isSprite ? new THREE.Sprite(o.material) : new THREE.Mesh(o.geometry,o.material);
    copy.frustumCulled=false;
    copy.receiveShadow=o.receiveShadow;
    parts.push(copy);
  });

  warmStage={stage,parts};
  lastU=-1;
  invalidate();
}
function warmBatch(u) {
  if(!warmStage) return;
  if(u>=NT.toContact[0]) { warmStage=null; return; }
  const {stage,parts}=warmStage;
  const batch=parts.splice(0,36);
  stage.add(...batch);
  renderer.setScissor(0,0,0,0);
  renderer.setScissorTest(true);
  renderer.shadowMap.needsUpdate=false;
  try {
    renderer.render(stage,cam);
  } finally {
    renderer.setScissorTest(false);
    stage.remove(...batch);
  }
  if(!parts.length) warmStage=null;
}
function ensureMore() {
  if (SHOWC) return;
  SHOWC = buildShowcase(); SHOWC.root.position.copy(SHOW_O); scene.add(SHOWC.root);
  SOC = buildRobotics(); SOC.g.position.copy(ROB_O); scene.add(SOC.g);
  for (const r of [SHOWC.root, SOC.g]) restyle(r);
  SHOWC.envMats = []; SHOWC.root.traverse((o) => { if (o.material && 'envMapIntensity' in o.material && !SHOWC.envMats.some(([m]) => m === o.material)) SHOWC.envMats.push([o.material, o.material.envMapIntensity]); });
  SOC.envMats = []; SOC.g.traverse((o) => { if (o.material && 'envMapIntensity' in o.material && !SOC.envMats.some(([m]) => m === o.material)) SOC.envMats.push([o.material, o.material.envMapIntensity]); });
  SHOWC.layout(W / H < 1.2);
  buildShelfCaps();
  if(uC<NT.toRob[0]) {
    preload(()=>renderer.compileAsync(SOC.g,cam,scene));
    preload(()=>renderer.compileAsync(SHOWC.root,cam,scene));
  }
  (window.requestIdleCallback || setTimeout)(prepareFinale);
  lastU = -1;
}
// the showcase: which model is open (-1: none), how far the camera has moved in (ok 0..1), and its animation (t 0..1)
const SCX = { open: -1, ok: 0, t: 0, dir: 0, hover: -1, hk: ITEMS.map(() => 0), uOpen: 0, back: null };
const domeOf = (i) => SHOWC.slots[i];
function scOpen(i, fromKey) {
  if (!SHOWC) return;
  if (SCX.open >= 0 && SCX.open !== i) { SCX.t = 0; SCX.ok = Math.min(SCX.ok, 0.5); }
  SCX.open = i; SCX.dir = 1; SCX.uOpen = uT; SCX.back = fromKey ? shelfEls[i] : null;
  const it = ITEMS[i];
  const tier = TIERS[it.tier], j = ITEMS.slice(0, i).filter((x) => x.tier === it.tier).length;
  $('itKb').textContent = tier.name; $('itK').textContent = `${j + 1} of ${tier.n}`;
  $('itT').textContent = it.title;
  $('itF').innerHTML = it.facts.map(([k, v], j) => `<div class="fact${j ? '' : ' now'}"><div class="k mono">${k}</div><div class="v">${v}</div></div>`).join('');
  const gh = $('itGh'); if (it.gh) { gh.href = it.gh; gh.querySelector('span').textContent = it.gh.replace('https://', ''); gh.style.display = ''; } else gh.style.display = 'none';
  $('itNo').style.display = it.gh ? 'none' : '';
  requestAnimationFrame(() => { const C = COPY.find((c) => c.el.id === 'copyItem'), e = C.el; C.rect = { x0: e.offsetLeft - 8, y0: e.offsetTop - 8, x1: e.offsetLeft + e.offsetWidth + 8, y1: e.offsetTop + e.offsetHeight + 8 }; });
  SCX.wantFocus = !!fromKey;   // moved to the close button once the panel is visible (render)
  invalidate();
}
function scClose() {
  if (SCX.open < 0 || SCX.dir < 0) return;
  SCX.dir = -1;
  SCX.wantBack = !!SCX.back;   // back to the model's tag once it's visible again (render)
  invalidate();
}
// advances the open/close and hover animations; true while anything is still moving
function scStep(dt) {
  let busy = false;
  if (SCX.open >= 0) {
    const it = ITEMS[SCX.open];
    if (SCX.dir > 0) { SCX.ok = Math.min(1, SCX.ok + dt / 1.05); if (SCX.ok > 0.5) SCX.t = Math.min(1, SCX.t + dt / it.dur); busy = SCX.ok < 1 || SCX.t < 1; }
    else if (SCX.dir < 0) { SCX.t = Math.max(0, SCX.t - dt / 0.75); SCX.ok = Math.max(0, SCX.ok - dt / 0.95); if (SCX.ok <= 0 && SCX.t <= 0) { SCX.open = -1; SCX.dir = 0; } busy = true; }
  }
  SCX.hk.forEach((h, i) => { const tgt = SCX.hover === i && SCX.open < 0 ? 1 : 0; if (Math.abs(tgt - h) > 0.002) { SCX.hk[i] = h + (tgt - h) * (1 - Math.exp(-dt / 0.09)); busy = true; } else SCX.hk[i] = tgt; });
  return busy;
}
const ringOn = (u, i) => sm(lin(u, NT.toShow[1] - 0.32 + i * 0.04, NT.toShow[1] - 0.14 + i * 0.04));
// Replay individual mechanisms in the current shot without moving the tour.
let replay=null, laptopPane=null;
const panes=[...$('copyHb').querySelectorAll('.fact')];
function playMechanism(id, seconds) {
  if(MV.busy || MV.mot) return;
  replay={id,seconds,stop:STOPS[MV.at].id,elapsed:RM.matches ? seconds : 0};
}
$('routeDemo').onclick=()=>playMechanism('route',5.4);
$('burst').onclick=()=>playMechanism('burst',4.85);
$('driveDemo').onclick=()=>playMechanism('lap',4.5);
panes.forEach((button,i)=>button.onclick=()=>{
  if (MV.mot || MV.busy) return;
  laptopPane=i;
  playMechanism('laptop',i===0?1.6:1.2);
});
function updateLaptop(u) {
  const st={find:lin(u,...NT.find),dl:lin(u,...NT.dl),run:lin(u,...NT.run),tune:lin(u,...NT.tune)};
  if(laptopPane!==null){
    const k=replay?.id==='laptop'?replay.elapsed/replay.seconds:1;
    st.find=laptopPane===0?lin(k,0,.58):1;
    st.dl=laptopPane===0?lin(k,.58,1):1;
    st.run=laptopPane===1?k:+(laptopPane===2);
    st.tune=laptopPane===2?k:0;
  }
  const active=laptopPane??(st.tune>.02?2:st.run>.02?1:0);
  panes.forEach((el,i)=>{el.classList.toggle('now',active===i);el.setAttribute('aria-pressed',active===i)});
  drawHB(SW.laptop,st);
}
function updateMore(u) {
  if (SW?.laptop && SW.root.visible && u>=NT.hbMove[0]) updateLaptop(u);
  if (SHOWC && SHOWC.root.visible) {
    SHOWC.slots.forEach((sl, i) => {
      const open = SCX.open === i ? SCX.ok : 0, hov = SCX.hk[i];
      sl.dome.position.y = 1.8 * hov + 70 * eio(clamp(open * 1.5));
      sl.dome.visible = sl.dome.position.y < 69;
      sl.ringM.emissiveIntensity = (0.9 + 1.6 * hov + 1.2 * open) * ringOn(u, i) * (1 + 2.2 * lightsAt(u).room);   // the rings stay lit, and read brighter, as the studio goes dark
      const k = SCX.open === i ? SCX.t : 0; if (k !== sl.k) { sl.k = k; sl.m.anim(k); }
    });
  }
  if (SOC && SOC.g.visible) SOC.set(lin(u,...NT.pin),replay?.id==="lap" ? replay.elapsed/replay.seconds : lin(u,...NT.lap));
}



const BOARD = (v) => AT.router.clone().add(v);
const STP = ST.stamp[0] + 0.18;   // the stamp touches the last page
// a card's route through the router: arc-length along routePts, the angle from the smoothed direction of travel
const ROUTES = [0, 1, 2].map((i) => { const p = routePts(i), L = [0]; for (let k = 1; k < p.length; k++) L.push(L[k - 1] + p[k].distanceTo(p[k - 1])); return { p, L, len: L[L.length - 1] }; });
function routeAt(i, f) {
  const R = ROUTES[i];
  const at = (s) => { s = clamp(s, 0, R.len); let k = 1; while (k < R.L.length - 1 && R.L[k] < s) k++; return R.p[k - 1].clone().lerp(R.p[k], (s - R.L[k - 1]) / (R.L[k] - R.L[k - 1])); };
  const s = f * R.len, d = at(s + 3).sub(at(s - 3));
  return { p: at(s), th: Math.atan2(d.x, -d.y) };
}
const routeWin = (i) => [i === 0 ? ST.r[0][0] : mix(ST.r[i][0], ST.r[i][1], 0.3), ST.r[i][1]];
const routeT = (i, u) => { const [a, b] = routeWin(i); return (u - a) / (b - a); };
const QZ = new THREE.Quaternion(), ZAX = V(0, 0, 1);
const qz = (a) => new THREE.Quaternion().setFromAxisAngle(ZAX, a);
const bez3 = (a, b, c, d, t) => { const s = 1 - t; return a.clone().multiplyScalar(s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
function cardState(i, u) {
  const t = routeT(i, u);
  if (t >= 1) return { vis: false };
  if (t >= 0) { const r = routeAt(REQUESTS[i].lane, sm(t)); return { vis: true, pos: BOARD(r.p), q: qz(r.th), s: 1 }; }
  // The first card arrives from the paper slip in screen space.
  if (i===0) return {vis:false};
  // the others wait in the tray, then are lifted out and carried over to the inlet
  const slot = BOARD(TRAY_SLOT(i - 1));
  const ak = lin(u, ST.r[i][0], routeWin(i)[0]);
  if (ak <= 0) return { vis: true, pos: slot, q: QZ, s: 1 };
  const e = eio(ak), H = BOARD(HOP);
  const pos = bez3(slot, slot.clone().add(V(0, 26, 0)), H.clone().add(V(-16, 16, 0)), H, e);
  return { vis: true, pos, q: qz(-0.16 * Math.sin(Math.PI * e)), s: 1 };
}
// the gate swings to each card's lane before it reaches the junction, with a little overshoot as it settles
const laneTh = (l) => { const p = ROUTES[l].p; const d = p[2].clone().sub(p[1]); return Math.atan2(d.x, -d.y); };
const settle = (k) => k <= 0 ? 0 : k >= 1 ? 1 : mix(1 - Math.exp(-5 * k) * Math.cos(7.5 * k), 1, sm(lin(k, 0.75, 1)));
function flapAngle(u) {
  let a = 0;
  for (let i = 0; i < 3; i++) { const [w0, w1] = routeWin(i), d = w1 - w0; a = mix(a, laneTh(REQUESTS[i].lane), settle(lin(u, w0 - 0.18 * d, w0 + 0.22 * d))); }
  return a;
}
function ledAt(bi, u) {
  const i = REQUESTS.findIndex((q) => q.lane === bi), [w0, w1] = routeWin(i), t = mix(w0, w1, 0.84);
  const on = sm(lin(u, t, t + 0.06));
  const off = bi !== PRINTER ? 1 - 0.75 * sm(lin(u, t + 0.35, t + 0.7)) : 1 - 0.75 * sm(lin(u, ST.print[1], ST.print[1] + 0.4));
  return 0.12 + 2.6 * on * off * (bi === PRINTER ? 0.8 + 0.2 * Math.sin(u * 60) : 1);
}
const calFlips = (u) => { const st = (ST.cal[1] - ST.cal[0]) / 5; return [0, 1, 2, 3, 4].map((i) => smr(lin(u, ST.cal[0] + i * st + st * 0.35, ST.cal[0] + (i + 1) * st))); };
const PAGE_Z = () => CZ + BLOCKS[PRINTER].d / 2 + PG.H / 2 + 6;
function pagePose(u) {   // the large model's answer feeds out of its front slot and settles on the desk (board-local)
  const p = lin(u, ST.print[0], ST.print[1]), B = BLOCKS[PRINTER], zf = CZ + B.d / 2;
  const zc = mix(zf - PG.H / 2 - 0.3, PAGE_Z(), sm(p));
  const y = mix(3.2, 0.06, sm(lin(p, 0.55, 1)));
  const tilt = 0.13 * sm(lin(p, 0.2, 0.5)) * (1 - sm(lin(p, 0.7, 1)));
  return { vis: p > 0, pos: BOARD(V(B.x, y, zc)), tilt };
}
const PAGE_C = () => BOARD(V(BLOCKS[PRINTER].x, 0, PAGE_Z()));
const BEFORE_DX = () => (W / H < 1.2 ? -15 : -16.4);   // the print-out's top sheet slides this far left and stays as printed
const beforeK = (u) => sm(lin(u, ST.print[1] + 0.02, ST.sink[0] + 0.04));
function updateSW(u) {
  SW.router.g.visible = u<ST.sink[0]-.05;
  const routing = replay?.id==='route';
  const at = routing ? mix(ST.r[0][0],ST.r[2][1]+.1,replay.elapsed/replay.seconds) : u;
  const index=at<routeWin(1)[0]?0:at<routeWin(2)[0]?1:2;
  const req=REQUESTS[index];
  SW.router.indicate(index);
  if ($('promptNo').textContent!==String(index+1)+'/3') {
    $('promptNo').textContent=String(index+1)+'/3';
    $('promptText').textContent=req.text.join(' ');
    $('selectedModel').textContent='→ '+BLOCKS[req.lane].model;
  }
  const picked=sm(lin(routeT(index,at),.35,.9));
  $('selectedModel').style.opacity=picked;
  SW.router.lights.forEach((m,i)=>{m.emissiveIntensity=i===req.lane ? .22+picked*1.25 : .08});
  SW.cards.forEach((c, i) => { const cs = cardState(i, at); c.visible = cs.vis; if (cs.vis) { c.position.copy(cs.pos); c.quaternion.copy(cs.q); c.scale.setScalar(cs.s); } });
  // An optional stress animation reuses the three verified example routes.
  // Spacing keeps tickets clear of each other through the shared throat.
  const burst = replay?.id==='burst';
  if(burst && !SW.stream) {
    SW.stream=Array.from({length:24},(_,i)=>{
      const ticket=cloneStatic(SW.cards[i%3]);
      SW.root.add(ticket);
      return ticket;
    });
  }
  let latest=-1;
  if(SW.stream) SW.stream.forEach((ticket,i)=>{
    const t=burst ? replay.elapsed*1.25-i*.212 : -1;
    ticket.visible=t>=0 && t<1;
    if(!ticket.visible)return;
    const r=routeAt(REQUESTS[i%3].lane,t);
    ticket.position.copy(BOARD(r.p));
    ticket.rotation.z=r.th;
    if(t>.18) latest=i%3;
  });
  if(burst) SW.cards.forEach(c=>c.visible=false);
  SW.router.flap.rotation.z = latest<0 ? flapAngle(at) : laneTh(REQUESTS[latest].lane);
  if (burst) {
    const finished=Math.min(24,Math.max(0,Math.floor((replay.elapsed*1.25-1)/.212)+1));
    $('burstCount').textContent=finished+' / 24 routed';
    if(latest>=0) SW.router.indicate(latest);
  } else if($('burstCount').textContent) $('burstCount').textContent='';
  $('copyEf').classList.toggle('bursting',burst);
  SW.router.blocks.forEach((b, i) => { b.ledM.emissiveIntensity = burst && latest>=0 ? (REQUESTS[latest].lane===i?3:.2) : ledAt(i, at); });
  setCalendar(SW.cal, calFlips(u), lin(u, ST.stamp[0], ST.stamp[1]));
  const pp = pagePose(u); SW.page.visible = pp.vis;
  if (pp.vis) { SW.page.position.copy(pp.pos); SW.page.rotation.x = pp.tilt; }
  SW.page0.visible = pp.vis;
  if (pp.vis) { const b = beforeK(u); SW.page0.position.copy(pp.pos).add(V(BEFORE_DX() * b, 0.05 * (1 - b) + 0.01, 0)); SW.page0.rotation.x = pp.tilt; }
  const k = lin(u, ST.sink[0], ST.sink[1]); drawPage(SW.page, k); setPageChips(SW.page, k);
}
// camera poses on the desk (desk-local, then to world)
const CALW = (v) => AT.cal.clone().add(v.clone().applyAxisAngle(UPV, AT.calYaw));
const E_REST = pose(dk(BOARD(V(-36, 119, 375))), dk(BOARD(V(-4, 39, 0))), 20, .128), E_REST_N = pose(dk(BOARD(V(-5, 112, 308))), dk(BOARD(V(2, 40, 0))), 20, 0.13);   // phone: wide enough for the tray and the calendar
const E_STAMP = pose(dk(CALW(V(40, 36, 66))), dk(CALW(V(0.5, 7.2, 0))), 20, 0.02), E_STAMP_N = pose(dk(CALW(V(28, 44, 44))), dk(CALW(V(1, 6, 0))), 20, 0.1);   // phone: steeper, so the desk (not the floor past its edge) fills the bottom
// tldr: straight down over the two sheets (Before left, After right), so they read upright and flat; phones frame the After sheet
const D_TOP = () => { const nar = W / H < 1.2, c = PAGE_C().add(V(nar ? -2.2 : BEFORE_DX() / 2, 0, 0)); return pose(dk(c.clone().add(nar ? V(0, 58, 5) : V(0, 112, 9))), dk(c.clone().add(V(0, 0, nar ? -1.2 : 0.5))), 18, nar ? 0.11 : 0.152); };
function swCam(u, st) {
  const nar = W/H < 1.2, ER = nar ? E_REST_N : E_REST, ES = nar ? E_STAMP_N : E_STAMP;
  if (u < ST.lift[0]) return chapterCam(1,st);
  if (u < ST.r[0][0]+.3) {
    // Reveal the inlet directly behind the slip. No trip past the old tablet.
    const zoom = 1-smr(lin(u,ST.lift[0],ST.r[0][0]+.3));
    const aim = ER.tgt.clone().lerp(dk(BOARD(V(0,61,0))),zoom);
    const boom = ER.pos.clone().sub(ER.tgt).multiplyScalar(1-.24*zoom);
    return pose(aim.clone().add(boom),aim,ER.fov,ER.off);
  }
  if (u < ST.print[0]) {
    // router → stamp: the camera trucks right at its distance, then comes down onto the calendar from the front right,
    // so it never passes close over the board or the blocks; the aim leads the move
    const creep = lin(u, ST.r[0][0] + 0.3, STP - 0.18);
    const e = pose(ER.pos.clone().add(V(8 * creep, -5 * creep, -24 * creep)), ER.tgt, ER.fov, ER.off);
    const ctrl = V(ES.pos.x + 25, mix(e.pos.y, ES.pos.y, 0.45), mix(e.pos.z, ES.pos.z, 0.22));
    return swing(e, ES, lin(u, STP - 0.18, ST.stamp[1] - .08), ctrl, 0.15);
  }
  if (u < ST.end[0]) {
    // stamp → page: the camera rises up and back over the desk, then settles above the page
    const D = D_TOP(), ctrl = V(mix(ES.pos.x, D.pos.x, 0.5), Math.max(ES.pos.y, D.pos.y) + (nar ? 30 : 55), nar ? Math.min(ES.pos.z, D.pos.z) : Math.max(ES.pos.z, D.pos.z));
    const p = swing(ES, D, lin(u, ST.print[0] + 0.05, ST.sink[0] + 0.1), ctrl);
    const push = sm(lin(u, ST.sink[0], ST.end[0]));
    p.pos.lerp(p.tgt, 0.16 * push);
    return p;
  }
  return moreCam(u, nar);
}
// ------------------------------------------------------------------ after tldr
const lp = (v) => dk(AT_LAP.clone().add(v));
const HB_D = pose(lp(V(-10, 38, 115)), lp(V(1, 10, -9)), 20, .17), HB_NEAR = pose(lp(V(1, 34, 102)), lp(V(0, 8.5, -9)), 20, .17);
const HB_N = pose(lp(V(-10, 30, 92)), lp(V(1, 9, -8)), 20, 0.13), HB_NN = pose(lp(V(-6, 27, 78)), lp(V(0, 9.5, -8)), 20, 0.13);
const SHOW_D = pose(so(V(-18, 148, 532)), so(V(6, 80, 0)), 20, 0.176);
// phones frame one tier at a time: the projects (front two rows), then the camera rises to the prizes (back two rows)
const SHOW_N0 = pose(so(V(0, 50 + 120, 30 + 265)), so(V(0, 50, 30)), 20, 0.05), SHOW_N1 = pose(so(V(0, 118 + 120, -30 + 265)), so(V(0, 118, -30)), 20, 0.06);
const tierK = (u) => smr(lin(u, NT.show[0] + 0.5, NT.show[0] + 0.8));
const ROB_D = pose(ro(V(84, ROB.TH + 238, 396)), ro(V(13, ROB.TH + 20, -9)), 20, 0.184), ROB_N = pose(ro(V(4, ROB.TH + 200, 330)), ro(V(10, ROB.TH + 20, -4)), 20, 0.12);
// the end: eased back from the display, so the copy sits over plain, dark backdrop and the cloches' lit rings stay in view
const endPose = nar => {
  const target=so(V(0,nar?110:111,0));
  const distance=nar ? 1120 : 1300;
  const span=nar ? 540 : Math.max(430,775*H/W);
  const fov=360/Math.PI*Math.atan(span/(2*distance*(nar?Math.min(3.2*W/H,1.6)*.9:1)));
  return pose(target.clone().add(V(0,distance*.24,distance*.971)),target,fov,0);
};
// a crane between two sets: up and back, then down onto the next
const crane = (a, b, t, lift = 120, back = 160) => swing(a, b, t, V((a.pos.x + b.pos.x) / 2, Math.max(a.pos.y, b.pos.y) + lift, Math.max(a.pos.z, b.pos.z) + back), 0.5);   // the aim turns to the next set early, so it's in view for most of the move
function openPose(i, nar) {
  const sl = SHOWC.slots[i]; sl.g.updateMatrixWorld(true);
  const c = ITEMS[i].cam || {}, P = (v) => sl.g.localToWorld(v.clone());
  return nar ? pose(P(V(0, 30, 74)), P(V(0, 10.5, 0)), 20, 0.12) : pose(P(V(...(c.d || [-16, 26, 92]))), P(V(...(c.t || [2, 10, 0]))), 20, 0.16);
}
function moreCam(u, nar) {
  const d = D_TOP(); d.pos.lerp(d.tgt, 0.16);
  const hb = lerpPose(nar ? HB_N : HB_D, nar ? HB_NN : HB_NEAR, smr(lin(u, NT.run[0] - 0.1, NT.run[0] + 0.3)));
  if (u < NT.toRob[0]) return lerpPose(d, hb, smr(lin(u, NT.hbMove[0], NT.hbMove[1])), 30);
  const RR0 = nar ? ROB_N : ROB_D, push = sm(lin(u, NT.lap[0] - 0.1, NT.lap[1]));
  const RR = pose(RR0.pos.clone().lerp(RR0.tgt, 0.08 * push), RR0.tgt, RR0.fov, RR0.off);
  if (u < NT.toShow[0]) return u < NT.toRob[1] ? crane(hb, RR, lin(u, NT.toRob[0], NT.toRob[1]), 160, 260) : RR;
  const SR0 = nar ? lerpPose(SHOW_N0, SHOW_N1, tierK(u)) : SHOW_D, drift = lin(u, NT.show[0], NT.show[1]) - 0.5;
  const SR = pose(SR0.pos.clone().add(V(14 * drift, 0, -10 * drift)), SR0.tgt, SR0.fov, SR0.off);
  let p = u < NT.toShow[1] ? crane(RR, SR, lin(u, NT.toShow[0], NT.toShow[1]), 60, 120) : u < NT.toContact[0] ? SR : lerpPose(SR, endPose(nar), smr(lin(u, NT.toContact[0], NT.toContact[1] + 0.25)));
  if (SCX.open >= 0 && SHOWC) p = lerpPose(p, openPose(SCX.open, nar), eio(SCX.ok), 34);   // arcs up over the neighbouring cloches as it moves in
  return p;
}

// ------------------------------------------------------------------ the main camera across the whole page
function mainCam(u, st) {
  const model=baseCamera(u,st);
  const wheel=wheelSplit(u), lock=lockSplit(u);
  if(wheel>0){
    const aim=WHEEL_CENTRE().addScaledVector(WHEEL_N(),12);
    const eye=aim.clone().addScaledVector(FAM.f,-144).addScaledVector(WHEEL_N(),85).add(V(0,25,0));
    return lerpPose(model,pose(eye,aim, W/H<1.2 ? 14 : 18, W/H<1.2 ? .12 : .19),wheel);
  }
  if(lock>0){
    const aim=bike.userData.lock.L.localToWorld(V(2,0,4.8));
    const eye=aim.clone().addScaledVector(QB.r, W/H<1.2?58:75).addScaledVector(QB.f,-12).add(V(0,13,0));
    return lerpPose(model,pose(eye,aim,17,W/H<1.2 ? .12 : .19),lock);
  }
  return model;
}
function baseCamera(u, st) {
  const s = qs(u);
  // hello → push in on the sim wheel
  const wc = WHEEL_CENTRE(), wn = WHEEL_N();
  const portrait = W/H < 1.2;
  const WHEEL_REST = pose(wc.clone().addScaledVector(wn, portrait ? 96 : 150).add(V(0, 15, 0)).addScaledVector(FAM.f, -36), wc.clone(), 16, portrait ? .12 : .19);
  if (u < TL.wheelRest[0]) {
    // Open on the whole exhibition. The higher portrait angle separates
    // the back row from the plinths while keeping the exhibits in view.
    const hero = portrait
      ? pose(FAM.w(V(440,620,692)),FAM.w(V(-24,42,-12)),16*Math.max(1,.5*H/W,W/H*1.3),0)
      : {...HELLO_CAM, fov:16.6*Math.max(1,1.57*H/W)};
    return lerpPose(hero, WHEEL_REST, smr(lin(u, .08, TL.wheelRest[0])));
  }
  if (u < TL.hub) {
    const k = lin(u, 1.72, TL.hub);
    if (k <= 0) { const b = lin(u, TL.wheelRest[0], TL.wheelRest[1]); const p = WHEEL_REST; return pose(p.pos.clone().addScaledVector(FAM.f, 6 * b).add(V(0, -6 * b, 0)), p.tgt, 16, p.off); }
    const HUB_D = 30;   // the cut happens with the badge at about 3/4 of the screen height, so no frame goes black
    const end = pose(wc.clone().addScaledVector(wn, HUB_D), wc.clone(), 16, 0);
    const start = pose(WHEEL_REST.pos.clone().addScaledVector(FAM.f, 6).add(V(0, -6, 0)), WHEEL_REST.tgt, 16, WHEEL_REST.off);
    // approach along the wheel's axis, speeding up
    const e = 0.75 * ein(k) + 0.25 * sm(k);
    const p = lerpPose(start, end, e);
    p.pos = wc.clone().addScaledVector(wn, mix(start.pos.distanceTo(wc), HUB_D, e)).lerp(start.pos, Math.pow(1 - e, 2) * (1 - e));
    return p;
  }
  // out of the bike's front hub → QBikes rest
  if (u < TL.qbRest + 0.05) {
    const k = lin(u, TL.hub, TL.qbRest);
    const hubFace = QB.w(V(BIKE.AX_F.x, BIKE.AX_F.y, 7.4));
    const back = smr(lin(k, 0, 0.5));
    const near = pose(hubFace.clone().addScaledVector(QB.r, mix(26, 175, 0.75 * eout(lin(k, 0, 0.5)) + 0.25 * back)), hubFace.clone().addScaledVector(QB.r, -7.4), 16, 0);
    return lerpPose(near, QB_REST, smr(lin(k, 0.38, 1)), 30);
  }
  // QBikes: lean in to the lock as it opens, then follow the rider away; the plane comes in over the road
  if (u < TL.wingRest + 0.25) {
    // during the handover the camera keeps creeping in and round, so the moment never sits still
    const creep = lin(u, TL.key[0] - 0.1, TL.open[1] + 0.05);
    const near = pose(QB_NEAR.pos.clone().lerp(QB.w(V(-66, 93, 300)), sm(creep)), QB_NEAR.tgt.clone().lerp(QB.w(V(-58, 77, 0)), sm(creep)), mix(18, 17.5, sm(creep)), mix(0.11, 0.12, sm(creep)));
    let p = lerpPose(QB_REST, near, band(u, TL.key[0] - 0.25, TL.key[0] + 0.05, TL.open[1] + 0.02, TL.ride0 + 0.2));
    const k = lin(u, TL.ride0, TL.wingRest);
    if (u > TL.ride0) {
      const r = riderAt(u);
      const follow = pose(p.pos.clone().addScaledVector(DW, 520 * sm(lin(k, 0.0, 0.8))).add(V(0, 40 * sm(k), 0)), r.p.clone().add(V(0, 70, 0)), 22, 0.04);
      const pl = planeState(u);
      const watch = pose(follow.pos, pl.vis ? pl.pos.clone().lerp(r.p.clone().add(V(0, 60, 0)), 0.25) : follow.tgt, 22, 0.04);
      const a = lerpPose(p, follow, smr(lin(k, 0, 0.35)));
      const b = lerpPose(a, watch, sm(lin(u, TL.glide[0] + 0.1, TL.glide[0] + 0.45)));
      p = lerpPose(b, WING_REST, smr(lin(u, TL.glide[0] + 0.2, TL.wingRest + 0.25)), 40);   // round to the plane's front three-quarters, arriving at the stop
    }
    return p;
  }
  // fixed wing → quad: one keyed camera path (C1: no jumps in speed), see WING_KEYS
  if (u < Q0) return wingCam(u);
  if (u >= S0) return swCam(u, st);
  return chapterCam(s, st);
}

// ------------------------------------------------------------------ HTML: labels pinned to parts, copy, overlays
const LABELS = [
  // QBikes
  { b: [TL.qbRest - 0.15, TL.qbRest + 0.05, TL.ride0 + 0.05, TL.ride0 + 0.2], obj: () => bike, p: () => bike.userData.pts.lock, t: 'Smart lock', s: 'my firmware', dx: -62, dy: -116, side: 'l', n: { dx: -40, dy: 190, side: 'l' }, status: (u) => (u < TL.key[0] - 0.1 ? '' : u < TL.open[0] ? '<i class="st lk"></i>locked' : '<i class="st ok"></i>unlocked') },
  { b: [TL.qbRest - 0.15, TL.qbRest + 0.05, TL.key[0] - 0.2, TL.key[0]], obj: () => bike, p: V(10, 150, 0), t: 'Rider', s: 'waiting for a key', dx: 120, dy: -40, side: 'r' },
  { b: [TL.qbRest - 0.15, TL.qbRest + 0.05, TL.key[0] - 0.2, TL.key[0]], obj: () => phones, p: V(0, 100, 0), t: 'My app', s: 'on the owner\'s and rider\'s phones', dx: -45, dy: -112, side: 'r', n: {dx:35,dy:-140,side:'r'} },
  { b: [TL.key[0] - 0.08, TL.key[0] + 0.05, TL.ride0 - 0.05, TL.ride0 + 0.1], obj: () => phoneA, p: V(0, 15.5, -1), t: 'Owner', s: 'sends a key', dx: -60, dy: -70, side: 'l' },
  { b: [TL.key[0] - 0.08, TL.key[0] + 0.05, TL.ride0 - 0.05, TL.ride0 + 0.1], obj: () => phoneB, p: V(0, 15.5, -1), t: 'Rider', s: 'taps to unlock', dx: 50, dy: -70, side: 'r' },
  // fixed wing
  { b: [TL.wingRest + 0.05, TL.wingRest + 0.22, TL.take[0], TL.take[0] + 0.12], obj: () => plane, p: () => plane.userData.pts.section, t: 'Wing section', s: 'my aerofoil · shape illustrative', dx: 110, dy: 90, side: 'r', when: (u) => sm(lin(u, TL.slice[0] + 0.15, TL.slice[1])) * (1 - sm(lin(u, TL.close[0], TL.close[0] + 0.12))) },
  { b: [TL.wingRest + 0.05, TL.wingRest + 0.22, TL.take[0], TL.take[0] + 0.12], obj: () => plane, p: V(-40, 8, 0), t: 'Airframe', s: 'my design, EPP foam', dx: -120, dy: -96, side: 'l', when: (u) => 1 - sm(lin(u, TL.slice[0], TL.slice[0] + 0.12)) },
  { b: [TL.wingRest + 0.05, TL.wingRest + 0.22, TL.take[0], TL.take[0] + 0.12], obj: () => plane, p: V(31, 1, 0), t: 'Motor', s: 'off, gliding in', dx: 70, dy: -90, side: 'r', when: (u) => 1 - sm(lin(u, TL.slice[0], TL.slice[0] + 0.12)) },
  // quad (18)
  { b: [Q0 - 0.3, Q0 - 0.05, Q0 + (T.arm - 0.01) * QLEN, Q0 + (T.arm + 0.025) * QLEN], obj: () => quad, p: () => quad.userData.pts.cam, t: 'Camera', s: 'video → laptop', dx: -150, dy: -86, side: 'l' },
  { b: [Q0 - 0.3, Q0 - 0.05, Q0 + (T.arm - 0.01) * QLEN, Q0 + (T.arm + 0.025) * QLEN], obj: () => quad, p: () => quad.userData.pts.prop, t: '5″ props', s: 'tri-blade, 127 mm', dx: -90, dy: -124, side: 'l' },
  { b: [Q0 - 0.3, Q0 - 0.05, Q0 + (T.arm - 0.01) * QLEN, Q0 + (T.arm + 0.025) * QLEN], obj: () => quad, p: () => quad.userData.pts.frame, t: 'Frame & arms', s: 'my design', dx: 170, dy: 90, side: 'r' },
  { b: [Q0 - 0.3, Q0 - 0.05, Q0 + (T.arm - 0.01) * QLEN, Q0 + (T.arm + 0.025) * QLEN], obj: () => scaleG, p: V(-4.2, S_H + 0.3, 8.6), t: 'Under 250 g', s: 'all up, battery on', dx: -150, dy: 92, side: 'l' },
  // Melete
  { b: [Q0 + (T.restB - 0.02) * QLEN, Q0 + (T.restB + 0.02) * QLEN, ST.match[0], S0-.32], obj: () => meter, p: E_LOCAL.clone().add(V(0, -0.6, -0.4)), t: 'ESP32 camera', s: 'my build', dx: 55, dy: 164, side: 'r', n: {dx:90,dy:74,side:'r'} },
  { b: [Q0 + (T.restB - 0.02) * QLEN, Q0 + (T.restB + 0.02) * QLEN, ST.match[0], S0-.32], obj: () => meter, p: IDX.clone().add(V(-5, 0, 0.5)), t: 'Index', s: 'what it reads', dx: -190, dy: 40, side: 'l' },
  { b: [Q0 + (T.restB - 0.02) * QLEN, Q0 + (T.restB + 0.02) * QLEN, ST.match[0], S0-.32], obj: () => meter, p: V(MW / 2, PLH + MH * 0.12, 2), t: 'Remote', s: 'USB power, readings over Wi-Fi', dx: 65, dy: 140, side: 'r', n: {dx:110,dy:96,side:'r'} },
  // the showcase: each open model's labels
  ...ITEMS.flatMap((it, i) => it.labels.map((l) => ({ b: [NT.toShow[0], NT.toShow[0] + 0.01, NT.toContact[0], NT.toContact[0] + 0.01], obj: () => (SHOWC ? SHOWC.slots[i].m.g : NOOBJ), p: () => SHOWC.slots[i].m.pts[l.p](), t: l.t, s: l.s, dx: l.dx, dy: l.dy, side: l.side,
    when: () => (SCX.open === i ? sm(lin(SCX.ok, 0.8, 1)) * (l.at ? sm(lin(SCX.t, l.at, l.at + 0.06)) : sm(lin(SCX.t, 0.02, 0.12))) : 0) }))),
  // CU Robotics
  { b: [NT.pin[0] + 0.05, NT.pin[0] + 0.15, NT.toShow[0] - 0.05, NT.toShow[0] + 0.08], obj: () => (SOC ? SOC.g : NOOBJ), p: () => SOC.pts.board(), t: 'Noticeboard', s: 'what I organised', dx: -60, dy: -60, side: 'l', n: { dx: -30, dy: -50, side: 'l' } },
  { b: [NT.toRob[1] - 0.05, NT.toRob[1] + 0.08, NT.toShow[0] - 0.05, NT.toShow[0] + 0.08], obj: () => (SOC ? SOC.g : NOOBJ), p: () => SOC.pts.bot(), t: 'Minibot', s: 'line and distance sensors', dx: 38, dy: -158, side: 'r', n: { dx: 30, dy: -60, side: 'r' } },
  { b: [NT.lap[0] + 0.05, NT.lap[0] + 0.15, NT.toShow[0] - 0.05, NT.toShow[0] + 0.08], obj: () => (SOC ? SOC.g : NOOBJ), p: () => SOC.pts.line(), t: 'The task', s: 'follow the line, avoid, collect', dx: 65, dy: 95, side: 'l', n: { dx: -30, dy: 50, side: 'l' } },
];
const labelsEl = $('labels'), leaders = $('leaders'), overlay = $('overlay');
for (const L of LABELS) { const d = document.createElement('div'); d.className = 'lab' + (L.side === 'l' ? ' r' : ''); d.innerHTML = `<div class="t">${L.t}${L.status ? '<span class="stt"></span>' : ''}</div><div class="s">${L.s}</div>`; labelsEl.appendChild(d); L.el = d; L.stEl = d.querySelector('.stt'); }
// family captions: buttons under each model
const famEls = [];
// the showcase's tags: one button per model, on the plinth under it
const shelfEls = [];
function buildShelfCaps() {
  const box = $('shelf');
  ITEMS.forEach((it, i) => {
    const b = document.createElement('button'); b.className = 'shelfcap' + (it.tier ? ' prize' : ''); b.innerHTML = it.tier ? `<span class="pt"><b>${it.tag[0]}</b><small>${it.tag[1]}</small></span><i aria-hidden="true">+</i>` : `${it.name}<i aria-hidden="true">+</i>`; b.setAttribute('aria-label', `Open ${it.name}`);
    b.style.opacity = 0; b.style.visibility = 'hidden';
    b.addEventListener('click', (e) => scOpen(i, e.detail === 0));
    b.addEventListener('mouseenter', () => { SCX.hover = i; invalidate(); }); b.addEventListener('mouseleave', () => { if (SCX.hover === i) { SCX.hover = -1; invalidate(); } });
    b.addEventListener('focus', () => { SCX.hover = i; invalidate(); }); b.addEventListener('blur', () => { if (SCX.hover === i) { SCX.hover = -1; invalidate(); } });
    box.appendChild(b); shelfEls.push(b);
  });
}
const animaFade = u => band(u,S0+.84,ST.match[1],ST.lift[0]+.03,ST.fly[0]+.27);
// Match the yellow HTML slip to the actual projected inlet in both directions.
// Keep its source measurable until the 3D card takes over.
function drawHandoff(u) {
  const card=$('handoff'), slip=$('animaCheck');
  const t=lin(u,ST.lift[0]-.1,ST.r[0][0]);
  card.hidden=t<=0 || t>=1;
  if(card.hidden) { slip.style.removeProperty('visibility');slip.style.removeProperty('scale');return; }
  if(!card.dataset.printed) {
    card.getContext('2d').drawImage(SW.cards[0].userData.cv,0,0);
    card.dataset.printed='1';
  }
  const rect=slip.getBoundingClientRect();
  const centre=dk(BOARD(HOP));
  const [x,y]=project(centre);
  const width=Math.abs(project(dk(BOARD(HOP.clone().add(V(CARD.W,0,0)))))[0]-x);
  const k=smr(lin(t,.19,1)), turn=sm(lin(t,.02,.31));
  // Flip the slip over at its thin edge so the two faces never overlap.
  slip.style.visibility=turn>=.5?'hidden':'';
  slip.style.scale=turn<.5?'1 '+Math.max(.001,Math.cos(Math.PI*turn)):'1';
  const arc=Math.sin(Math.PI*k);
  const w=mix(rect.width,width,k);
  const h=mix(rect.height,w*CARD.H/CARD.W,sm(lin(t,.05,.52)));
  Object.assign(card.style,{
    left:mix(rect.x+rect.width/2,x,k)-arc*Math.min(65,W*.065)+'px',
    top:mix(rect.y+rect.height/2,y,k)-arc*H*.10+'px',
    width:w+'px',height:h+'px',opacity:turn>=.5?1:0,scale:'1 '+Math.max(0,-Math.cos(Math.PI*turn)),
    transform:'translate(-50%,-50%) rotate('+(-2*(1-k)-arc*9)+'deg)'
  });
}
const animaStops = STOP_DEFS.filter(s=>['animaIn','anima','agent'].includes(s.id));
const drawAnima = createAnima(scene.environment);

// Schedule one group at a time, after paint. The feed needs linear-output
// shaders, distinct from the same materials drawn to the sRGB canvas.
let pending=Promise.resolve();
function preload(task) {
  pending=pending.then(()=>new Promise(resolve=>{
    if(window.requestIdleCallback) requestIdleCallback(()=>resolve(),{timeout:500});
    else setTimeout(resolve,32);
  })).then(task).catch(error=>console.warn('Scene preload failed',error));
}
function prepareTour() {
  for(const obj of [wheelSet,bike,phones,plane,quad,meter,flight.wake]) preload(()=>renderer.compileAsync(obj,cam,scene));
  preload(()=>renderer.compileAsync(postScene,postCam));
  const linear=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
  for(const obj of [bike,meter,roadSet,scaleG,floorMesh,flight.wake]) {
    preload(()=>{
      const previous=renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(linear);
        return renderer.compileAsync(obj,feedCam,scene);
      } finally {
        renderer.setRenderTarget(previous);
      }
    });
  }
  preload(()=>linear.dispose());
  preload(()=>drawAnima.preload(renderer));
}
const COPY = [
  { el: $('copyHello'), b: [-1, -1, 0.12, TL.helloOut + 0.05], y: -24 },
  { el: $('copyWheel'), b: [TL.wheelIn - 0.05, TL.wheelIn + 0.12, TL.wheelRest[1] + 0.05, TL.wheelRest[1] + 0.2], y: 24 },
  { el: $('copyQB'), b: [TL.qbRest - 0.12, TL.qbRest + 0.08, TL.ride0 + 0.15, TL.ride0 + 0.4], y: 24 },
  { el: $('copyWing'), b: [TL.wingRest + 0.04, TL.wingRest + 0.22, TL.take[0], TL.air-.12], y: 24 },
  { el: $('copyA'), b: [Q0 - 0.3, Q0 - 0.02, Q0 + (T.spin - 0.01) * QLEN, Q0 + (T.lift - 0.01) * QLEN], y: 24 },
  { el: $('copyB'), b: [Q0 + (T.outB - 0.02) * QLEN, Q0 + T.restB * QLEN, ST.match[0], S0-.27], y: 24 },
  { el: $('copyAn'), af: animaFade, y: 24 },
  { el: $('copyEf'), b: [ST.fly[0] + 0.28, ST.r[0][0] - 0.02, STP - 0.18, STP + 0.02], y: 24 },
  { el: $('copyTl'), b: [ST.sink[0] - 0.1, ST.sink[0] + 0.12, ST.end[0] - 0.05, ST.end[0] + 0.2], y: 24 },
  { el: $('copyHb'), b: [NT.hbMove[0] + 0.25, NT.find[0] + 0.05, NT.toRob[0] - 0.05, NT.toRob[0] + 0.2], y: 24 },
  { el: $('copyShow'), b: [NT.toShow[1] - 0.25, NT.toShow[1] - 0.05, NT.toContact[0] - 0.05, NT.toContact[0] + 0.15], y: 24, af: (u) => band(u, NT.toShow[1] - 0.25, NT.toShow[1] - 0.05, NT.toContact[0] - 0.05, NT.toContact[0] + 0.15) * (1 - sm(lin(SCX.ok, 0, 0.35))) },
  { el: $('copyItem'), b: [-1, -1, 99, 99], y: 16, af: (u) => (SCX.open >= 0 && u > NT.toShow[0] && u < NT.toContact[1] ? sm(lin(SCX.ok, 0.35, 0.8)) : 0) },
  { el: $('copyRob'), b: [NT.toRob[1] - 0.2, NT.toRob[1], NT.toShow[0], NT.toShow[0] + 0.15], y: 24 },
  { el: $('copyContact'), b: [mix(NT.dark[0], NT.dark[1], 0.62), NT.dark[1] + 0.05, 99, 99], y: 24 },
];
// NACA-like section drawn in the wing copy (illustrative)
{
  const m = 0.03, p = 0.38, t = 0.115, N = 60, c = 200, ox = 10, oy = 26, up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const x = 0.5 * (1 - Math.cos(Math.PI * i / N)), yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
    const yc = x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x);
    up.push([ox + x * c, oy - (yc + yt) * c]); lo.push([ox + x * c, oy - (yc - yt) * c]);
  }
  const d = 'M' + up.map((q) => q.join(' ')).join(' L') + ' L' + lo.reverse().map((q) => q.join(' ')).join(' L') + 'Z';
  $('foil').innerHTML = `<path d="M${ox} ${oy} H${ox + c}" stroke="#bdb9b2" stroke-dasharray="3 3"/><path d="${d}" fill="${PANEL}" stroke="${INK}" stroke-width="1.1"/><circle cx="${ox + c * 0.27}" cy="${oy - 0.035 * c}" r="2.6" fill="${INK}"/>`;
}
{ // raw vs cleaned chart (illustrative)
  const W = 300, H = 96, n = 64; let dots = '', line = '';
  for (let i = 0; i < n; i++) {
    const x = 8 + (W - 16) * i / (n - 1), clean = 70 - i * 0.62 - (i > 40 ? (i - 40) * 0.3 : 0);
    let raw = clean; const h = hash(i * 9.1);
    if (h < 0.22) raw = clean - 20 - 40 * hash(i * 3.3); else if (h < 0.34) raw = clean + 12 + 12 * hash(i * 5.7); else raw = clean + (hash(i * 7.7) - 0.5) * 5;
    dots += `<circle cx="${x.toFixed(1)}" cy="${clamp(raw, 4, 92).toFixed(1)}" r="1.9" fill="${SIG}" opacity=".8"/>`;
    line += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + clean.toFixed(1);
  }
  $('chartsvg').innerHTML = `<path d="M8 92 H292" stroke="${LK.axis}"/>${dots}<path d="${line}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
}

// ------------------------------------------------------------------ render one frame for page position u
let W = innerWidth, H = innerHeight, clock = 0, lastU = -1;
let swOn = null;
function setSwitch(on, none = false) {
  const key = none ? 'none' : on; if (key === swOn) return; swOn = key;
  const a = $('goHW'), b = $('goSW');
  a.classList.toggle('on', !on && !none); b.classList.toggle('on', on && !none);
  a.setAttribute('aria-pressed', !on && !none);
  b.setAttribute('aria-pressed', on && !none);
}
function project(v, c = cam) { const p = v.clone().project(c); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
const fade = (el, a, y = 0) => { el.style.opacity = a; el.style.visibility = a < 0.01 ? 'hidden' : 'visible'; if (y) el.style.transform = `translateY(${(1 - a) * y}px)`; };
let curScene = '';
function setVis(u) {
  const near = (a, b) => u > a && u < b;
  fam.visible = near(-1, TL.wheelRest[0] + 0.1);
  const { base, rot } = wheelSet.userData;
  const onStand = W/H >= 1.2 || u < .84 || u >= TL.hub;
  for (const ob of wheelSet.children) if (ob !== base) ob.visible = onStand;
  for (const ob of base.children) if (ob !== rot) ob.visible = onStand;
  // the family's bike rolls back out of the push-in (kickstand up, wheels turning), so it leaves the frame by the left
  // edge before the wheel's copy comes in, instead of standing over it and vanishing
  if (fam.visible) {
    // Clear the sightline to the wheel before the camera reaches the stand.
    const spread=smr(lin(u,.25,.75));
    for (const item of famItems) if(item.wide){
      const [x,z,yaw,anchorX=0]=W/H<1.2 ? item.tall : item.wide;
      item.obj.position.copy(FAM.w(V(x+Math.sign(x)*spread*175,0,z)));
      item.obj.visible=spread<1;
      item.obj.rotation.y=FAM.yaw+yaw;
      item.cap.x=anchorX;
    }
    const r = FAM_ROLL * eio(lin(u, 0.4, 0.9)), kick = 1 - sm(lin(u, 0.36, 0.44));
    if (r !== famBike.userData.roll || kick !== famBike.userData.kickK) {
      famBike.userData.roll = r; famBike.userData.kickK = kick;
      famBike.position.copy(FAM.w(V(-112, 0, -95))).addScaledVector(V(Math.cos(famBike.rotation.y), 0, -Math.sin(famBike.rotation.y)), -r).setY(0);
      setBike(famBike, { kick, lean: -0.07 * kick, wheelA: 0.4 - r / RW });
    }
  }
  wheelSet.visible = near(-1, TL.hub + 0.001);
  bike.visible = near(TL.hub - 0.001, Q0 + 0.73 * QLEN);
  phones.visible = near(TL.hub - 0.001, TL.wingRest + 0.3);
  stands.visible = near(TL.ride0 - 0.4, Q0 + 0.1);
  plane.visible = near(TL.glide[0] - 0.05, TL.take[1] + 0.02);
  scaleG.visible = near(TL.take[0] - 0.2, Q0 + 0.5 * QLEN);
  meter.visible = u > Q0 + 0.2 * QLEN && u < ST.match[1];
  // Build later sets during a reading pause, with a synchronous fallback for jumps.
  if (!SW && !swPending && !MV.mot && u >= TL.wingRest) { swPending = true; (window.requestIdleCallback || setTimeout)(() => { ensureSW(); lastU = -1; invalidate(); }); }
  if (!SW && u > S0 - 0.6) ensureSW();
  if (SW) SW.root.visible = u >= ST.lift[0] && u < NT.toRob[1] - 0.1;
  if (!SHOWC && !morePending && !MV.mot && u >= ST.note[0]) { morePending = true; (window.requestIdleCallback || setTimeout)(() => { ensureMore(); lastU = -1; invalidate(); }); }
  if (!SHOWC && u > X0 - 0.4) ensureMore();
  if (SHOWC) {
    SHOWC.root.visible = u > NT.toShow[0] - 0.1 || SCX.open >= 0;
    SOC.g.visible = u > NT.toRob[0] + 0.05 && u < NT.toShow[1] - 0.05;
  }
  // stream the feed's render target in and out
  const wantRT = u > Q0 - 1.2 && u < S0+.15;
  if (wantRT && !feedRT) feedRT = new THREE.WebGLRenderTarget(Math.round(Math.min(800, W * 0.5)), Math.round(Math.min(800, W * 0.5) * H / W), { type: THREE.HalfFloatType, samples: 0 });
  if (!wantRT && feedRT) { feedRT.dispose(); feedRT = null; }
}

// the end: the studio lights go off one by one (rim, pool, key), then the room; only the track's lamps stay lit
function lightsAt(u) {
  const [d0, d1] = NT.dark, st = (a) => 1 - sm(lin(u, mix(d0, d1, a), mix(d0, d1, a + 0.12)));
  return { rim: 1.42-.42*st(0), pool: st(0.18), key: .42+.58*st(0.36), room: sm(lin(u, mix(d0, d1, 0.5), mix(d0, d1, 0.85))) };
}
function render(u) {
  if (MV.mot || MV.busy || held || (replay && STOPS[MV.at]?.id !== replay.stop)) {
    replay=null; laptopPane=null;
  }
  const s = qs(u);
  const LT = lightsAt(u);
  const voice = animaFade(u);
  const match = lin(u,...ST.match);
  const push = sm(Math.min(1,match*2));
  const feedOut = sm(lin(u,ST.match[0],S0-.32));
  applySweep(u, { scene, cycM, roadM, hemi, deskM: SW && SW.deskM }, LT.room);
  key.intensity = LK.key[1] * LT.key; rim.intensity = LK.rim[1] * LT.rim; poolL.intensity = LK.pool[1] * LT.pool; hemi.intensity = LK.hemi[1] * (1 - 0.82 * LT.room);
  cycM.envMapIntensity = LK.cycEnv * (1 - 0.9 * LT.room);
  const spotlight=band(u,.02,.44,.65,1.05);
  key.intensity*=1-.88*spotlight;
  hemi.intensity*=1-.8*spotlight;
  poolL.angle=mix(.42,.18,spotlight);
  poolL.intensity+=spotlight*5;
  if (SOC) for (const [m, e] of SOC.envMats) m.envMapIntensity = e * (1 - 0.68 * LT.room);
  if (SHOWC) for (const [m, e] of SHOWC.envMats) m.envMapIntensity = e * (1 - 0.68 * LT.room);
  document.documentElement.classList.toggle('dark', LT.room > 0.5);
  document.documentElement.classList.toggle('labback', SCX.open >= 0 && ITEMS[SCX.open].tier === 0);   // a front-tier model opens against the black upper tier
  const closing=lin(u,...NT.toContact);
  if (!closing && finale) finale(0);
  setVis(u);
  // ---------------- sim wheel
  const wa = (wheelAngle(u) + steer * (1-sm(lin(u,1.4,1.8))))*(1-wheelSplit(u));
  wheelSet.userData.layers(wheelSplit(u));
  bike.userData.lock.layers(lockSplit(u));
  if (wheelSet.visible) {
    wheelSet.userData.rot.rotation.z = wa;
    let revs = clamp(Math.abs(Math.sin(u * 9)) * 0.6 + ein(lin(u, TL.wheelRest[1] - 0.1, TL.hub)), 0, 1);
    if (testTime < 1.2) revs = band(testTime,0,.44,.76,1.2);
    lightWheel(wheelSet,revs);
    $('tach').style.setProperty('--level', Math.ceil(revs*11)*100/11+'%');
    wheelSet.userData.buttons.forEach((b,i)=>{ b.position.z = i === 0 && testTime < .18 ? 1.04 : 1.25; });
  }
  // ---------------- QBikes
  const r = riderAt(u);
  shadowPass(u,r.p,DW,RIGHT,QB.yaw);
  const hubSpin = u > TL.hub ? wa * 0.55 + 4.0 * eout(lin(u, TL.hub, TL.hub + 0.4)) : 0;   // the sim wheel's turn carries into the front wheel and runs down
  const ledOk = u > TL.open[0] ? 1 : 0;
  const open = lin(u, TL.open[0], TL.open[1]);
  if (bike.visible) {
    bike.position.copy(r.p); bike.rotation.y = Math.atan2(-r.dir.z, r.dir.x);
    const wA = r.d / RW;
    setBike(bike, { wheelA: wA, crankA: wA / 2.75 + 1.2, open, ledOk, mount: r.mount, steer: 0.02 * Math.sin(u * 3) * r.mount });
    bike.userData.fw.spin.rotation.z = -(wA + hubSpin + spin * band(u,2.6,2.72,4,4.2));
  }
  if (phones.visible) {
    drawPhone(phoneA, { stage: u < TL.key[0] ? 0 : u < TL.key[0] + 0.12 ? 1 : 2 });
    drawPhone(phoneB, { stage: u < TL.key[1] - 0.05 ? 0 : u < TL.tap ? 1 : u < TL.open[0] + 0.05 ? 2 : 3 });
  }
  // ---------------- fixed wing
  const pl = planeState(u);
  flow(band(u,TL.wingRest,TL.wingRest+.2,TL.slice[0],TL.slice[1]) +
    band(u,TL.prop[0],TL.take[0],TL.air+.1,TL.air+.45), RM.matches ? 0 : clock, steer);
  if (plane.visible) {
    const bank=band(u,TL.take[0],TL.air,TL.air+.17,Q0-.28);
    const pitch=Number($('pitch').value)*Math.PI/180;
    pl.pitch+=pitch*band(u,TL.wingRest-.1,TL.wingRest+.23,TL.slice[0],TL.slice[1]);
    pl.roll+=bank*(.28+.09*Math.sin(clock*1.4));
    pl.pos.y+=bank*3*Math.sin(clock*1.8);
    plane.position.copy(pl.pos); plane.rotation.order = 'YZX'; plane.rotation.set(pl.roll, pl.yaw, pl.pitch);
    setPlane(plane, { ...pl });
    if (pl.prop > 0) plane.userData.prop.rotation.x=clock*110;
  }
  // ---------------- quad chapter
  const st = quadState(clamp(s, 0, 1));
  const hov = st.air ? 1 : 0;
  quad.position.copy(st.pos);
  quad.position.y += hov * (0.35 * Math.sin(clock * 2.3) + 0.2 * Math.sin(clock * 3.7)) * sm(lin(s, T.lift, T.lift + 0.03));
  quad.rotation.order = 'YXZ'; quad.rotation.set(-st.pitch + hov * 0.008 * Math.sin(clock * 1.9), st.yaw, st.roll + hov * steer * .21 + hov * 0.01 * Math.sin(clock * 1.3));
  if (st.rpm < 1.2 && !st.air && st.rpm > 0) quadBody.position.set((hash(Math.floor(clock * 60)) - 0.5) * 0.02 * st.rpm, 0, 0); else quadBody.position.set(0, 0, 0);
  const blur = sm(lin(st.rpm, 0.3, 0.85));
  for (const p of props) p.spin.rotation.y = p.spinA || 0;
  bladeMat.opacity = mix(0.92, 0.1, blur); discMat.opacity = 0.42 * blur; bladeMat.depthWrite = blur < 0.5;
  quad.visible = scaleG.visible && s < T.follow + 0.002;
  const hq = Math.max(0, st.pos.y - P0.y);
  quadBlob.position.set(st.pos.x, S_TOP + 0.02, st.pos.z);
  if (Math.abs(st.pos.x) > 11 || Math.abs(st.pos.z + 1.6) > 7.5) quadBlob.position.y = 0.05;
  const bs = 26 + hq * 0.9; quadBlob.scale.set(bs / 26, bs / 26, 1); quadBlob.material.opacity = 0.85 * Math.exp(-hq / 22) * (quad.visible ? 1 : 0);
  const g = readingAt(clamp(s, 0, 1), st);
  if (scaleG.visible) { drawLCD(g.toFixed(1)); $('gNum').textContent = g.toFixed(1); $('gBar').style.width = (g / 300 * 100).toFixed(2) + '%'; }
  const val = trueReading(s), dv = drumValues(val).out;
  drums.forEach((d, i) => { d.rotation.x = Math.PI * 2 * (dv[i] % 10 + 0.5) / 10; });
  const gl = band(s, T.hand, T.hand + 0.01, T.outA, T.outA + 0.04), gp = (s - T.hand) * 40;
  glare.intensity = gl * (4 + 3 * Math.sin(gp * 2.1));
  glare.position.copy(IDXW).addScaledVector(MN, 60).add(V(Math.sin(gp) * 40, 40 + 20 * Math.cos(gp * 0.7), 0));
  glare.target.position.copy(IDXW).add(V(Math.sin(gp * 1.3) * 6, 0, 0));

  // ---------------- software desk
  if (SW && SW.root.visible && voice < 1) updateSW(u);
  if (SCX.open >= 0 && (u < NT.toShow[0] || u > NT.toContact[1])) { SCX.open = -1; SCX.dir = 0; SCX.ok = 0; SCX.t = 0; }
  updateMore(u);
  roadSet.visible=closing<.1 && (u<TL.air-.2 || u>TL.air+.33);
  if (closing && !finale) prepareFinale();
  if (closing) finale(closing,RM.matches?0:clock,W/H<1.2);

  // ---------------- camera
  const dq = window.__dbgQB;   // debug: a pose in QBikes-local coordinates
  const mc = dq ? pose(QB.w(V(...dq.pos)), QB.w(V(...dq.tgt)), dq.fov || 20, dq.off || 0) : mainCam(u, st);
  // narrow screens: widen the lens so the set keeps most of its width, and lift the subject above the copy at the bottom
  const asp = W / H, narrow = asp < 1.2;
  const fovN = narrow ? 2 * Math.atan(Math.tan(mc.fov * Math.PI / 360) * Math.min(3.2, 1.6 / asp) * 0.9) * 180 / Math.PI : mc.fov;
  cam.fov = fovN; cam.aspect = asp; cam.position.copy(mc.pos); cam.up.set(0, 1, 0); cam.lookAt(mc.tgt); if (mc.roll) cam.rotateZ(mc.roll);
  if (narrow) {
    const oy = clamp(mc.off / 0.12) * mix(0.09, 0.15, lin(u, 0.2, 1)) * H, ox = 0.22 * W * band(u, Q0 - 0.45, Q0 - 0.1, Q0 + T.cardA * QLEN, Q0 + T.cardB * QLEN) + 0.22 * W * sm(lin(s, T.outB - 0.03, T.restB));
    if (oy > 0.5 || Math.abs(ox) > 0.5) cam.setViewOffset(W, H, ox, oy, W, H); else cam.clearViewOffset();
  }
  else if (mc.off) cam.setViewOffset(W, H, -mc.off * W, 0, W, H); else cam.clearViewOffset();
  if (match>0 && match<.5) {
    // Aim early so the tiny light stays in frame during the dolly.
    const light=meter.userData.light;
    const target=mc.tgt.clone().lerp(light.getWorldPosition(V()),sm(lin(match,0,.285)));
    const direction=mc.pos.clone().sub(mc.tgt);
    const distance=direction.length();
    const end=light.scale.x*H/(.26*Math.min(W,H)*Math.tan(fovN*Math.PI/360));
    direction.normalize().lerp(light.getWorldDirection(V()),push).normalize();
    cam.position.copy(target).addScaledVector(direction,distance*(end/distance)**push);
    cam.lookAt(target);
    if(cam.view?.enabled) {
      cam.view.offsetX*=1-push;
      cam.view.offsetY*=1-push;
    }
  }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const time=RM.matches?0:clock;
  flight(cam,u,TL.air,Q0,lin(s,T.spin,T.orbitB),time,narrow);
  const airborne=band(u,TL.take[0],TL.air-.1,TL.air+.32,Q0-.25);
  document.documentElement.style.setProperty('--chrome',1-airborne-band(match,.06,.22,.78,.94));
  document.documentElement.classList.toggle('flying',airborne>.95);
  document.documentElement.style.setProperty('--macro',lockSplit(u));
  if(title) title(cam,narrow,closing ? sm(lin(closing,.62,1)) : 1-sm(lin(u,0,.35)),closing>0);
  meter.userData.rig.visible = match>0 || cam.position.distanceTo(EW) > 6;

  // ---------------- light: key + pool follow what's in frame (from upper left of the camera, so every set is lit the same way)
  const focus = mc.tgt.clone(); focus.y *= Math.max(1-sm(lin(u,TL.hub,TL.qbRest)),lockSplit(u));
  const camAz = Math.atan2(mc.pos.x - mc.tgt.x, mc.pos.z - mc.tgt.z);
  const kOff = V(-170, 270, 140).applyAxisAngle(UPV, camAz - 0.56);
  const dist = mc.pos.distanceTo(mc.tgt), fsz = clamp(dist * Math.tan(mc.fov * Math.PI / 360) * 1.9, 30, 420);
  key.target.position.copy(focus); key.position.copy(focus).add(kOff.clone().multiplyScalar(Math.max(1, fsz / 120)));
  const ssz = Math.max(fsz * LK.shadowSpan, u>TL.ride0 && u<TL.wingRest ? 430:0);   // the floor is real, so long shadows need a wider shadow box
  Object.assign(key.shadow.camera, { left: -ssz, right: ssz, top: ssz, bottom: -ssz, far: 1400 * Math.max(1, fsz / 120) }); key.shadow.camera.updateProjectionMatrix();
  key.target.updateMatrixWorld(); key.updateMatrixWorld();
  rim.position.copy(focus).add(V(...LK.rimOff).applyAxisAngle(UPV, camAz - 0.56)); rim.target.position.copy(focus); rim.target.updateMatrixWorld();
  poolL.position.copy(focus).add(V(...LK.poolOff).applyAxisAngle(UPV, camAz - 0.56)); poolL.target.position.copy(focus); poolL.target.updateMatrixWorld();
  $('spot').hidden=spotlight<=0;
  if(spotlight>0){
    const centre=WHEEL_CENTRE();
    const [sx,sy]=project(centre);
    $('spot').style.background='radial-gradient(circle at '+sx+'px '+sy+'px, transparent '+mix(6,27,sm(lin(u,.4,.96)))+'vh, #100706cb 58vh)';
    $('spot').style.opacity=spotlight;
    poolL.target.position.lerp(centre,spotlight);
    poolL.position.lerp(centre.add(V(0,260,-100)),spotlight);
    poolL.target.updateMatrixWorld();
  }
  const studio = match<.5 || (u>=ST.lift[0] && voice<1);
  if(studio) {
    for(const child of scene.children) if(child.visible) child.updateMatrixWorld();
  }
  renderer.shadowMap.needsUpdate = studio;

  renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.clear();
  const card = cardRect(clamp(s, -1, 2), W, H);
  const cardOn = u > Q0-.45 && feedRT && feedOut<1;
  const feedF = cardOn ? feedState(clamp(s,0,1),st) : null;
  if (studio && !(cardOn && card.k > 0.999)) renderer.render(scene, cam);
  if(studio && warmStage && !MV.mot && u>=ST.lift[0]) warmBatch(u);

  // ---------------- the feed card (quad camera → full screen → ESP32 camera → card)
  const cardEl = $('card'), hud = $('hud');
  const cardIn = sm(lin(u, Q0 - 0.45, Q0 - 0.1));
  if (cardOn) {
    const f = feedF;
    feedCam.position.copy(f.pos); feedCam.up.set(0, 1, 0); feedCam.lookAt(f.look); feedCam.rotateZ(f.roll || 0);
    if (!f.mode) { feedCam.rotateX(0.0025 * Math.sin(clock * 23) + 0.002 * Math.sin(clock * 31)); feedCam.rotateZ(0.003 * Math.sin(clock * 17)); }
    feedCam.fov = f.fov; feedCam.aspect = card.w/card.h;
    // portrait screens: the meter camera keeps the horizontal view it has on a landscape screen (all eight drums in), by
    // opening the vertical angle instead of cropping the sides
    if (f.mode && feedCam.aspect < TAB.SW / TAB.SH) { const hx = Math.tan(f.fov * Math.PI / 360) * TAB.SW / TAB.SH * 1.12; feedCam.fov = Math.max(f.fov, 2 * Math.atan(hx / feedCam.aspect) * 180 / Math.PI); }
    feedCam.updateProjectionMatrix(); feedCam.updateMatrixWorld();
    const qv = quad.visible; quad.visible = false;
    const rv = meter.userData.rig.visible; meter.userData.rig.visible = f.mode < 0.5;
    const mv = meter.visible; meter.visible = true;
    if(!mv) meter.updateMatrixWorld();
    renderer.setRenderTarget(feedRT); renderer.clear(); renderer.render(scene, feedCam);
    quad.visible = qv; meter.userData.rig.visible = rv; meter.visible = mv;
    renderer.setRenderTarget(null);
  }
  if (cardOn) {
    const f = feedF;
    const pu = post.uniforms;
    pu.tex.value = feedRT.texture; pu.time.value = clock + u * 3; pu.mode.value = f.mode; pu.glitch.value = f.glitch; pu.alpha.value = 1 - feedOut; pu.expo.value = f.expo; pu.radius.value = card.r; pu.size.value.set(card.w, card.h); pu.kd.value = (f.mode ? 0.1 : 0.2);
    // slide the card in from the right as the chapter starts
    const slide = (1 - cardIn) * (card.w + 90);
    renderer.setViewport(card.x+slide,H-card.y-card.h,card.w,card.h);
    renderer.setScissor(card.x+slide,H-card.y-card.h,card.w,card.h);
    renderer.setScissorTest(true);
    renderer.render(postScene,postCam);
    renderer.setScissorTest(false);
    const bw = card.pad, bb = mix(30, 0, card.k);
    Object.assign(cardEl.style, { display: 'block', borderStyle: 'solid', borderColor: LK.frame, left: (card.x - bw + slide) + 'px', top: (card.y - bw) + 'px', width: (card.w + 2 * bw) + 'px', height: (card.h + bw + bb) + 'px',
      borderWidth: `${bw}px ${bw}px ${bb}px ${bw}px`, borderRadius: mix(10, 0, card.k) + 'px', opacity: card.k > 0.995 ? 0 : 1 - feedOut });
    cardEl.querySelector('.card-cap').style.opacity = (1 - sm(lin(card.k, 0, 0.3)));
    cardEl.querySelector('.card-cap').style.bottom = -bb + 7 + 'px';
    const melete = s >= T.hand;
    const compactFeed=card.w<225 && card.k<.5;
    hud.classList.toggle('compactFeed',compactFeed);
    $('capL').innerHTML = compactFeed ? (melete?'Meter':'Quad') : melete ? '<b>ESP32 camera</b> · meter feed' : '<b>Laptop</b> · quad camera feed';
    $('capR').textContent = melete ? 'reading' : st.air ? 'flying' : st.rpm > 0 ? 'armed' : 'standby';
    Object.assign(hud.style, { display: 'block', left: (card.x + slide) + 'px', top: card.y + 'px', width: card.w + 'px', height: card.h + 'px', opacity: 1 - feedOut });
    const kf = mix(0.62, 1, sm(lin(card.k, 0.2, 1)));
    hud.style.setProperty('--k', kf.toFixed(3)); hud.style.setProperty('--f', sm(lin(card.k, 0.4, 1)).toFixed(3));
    const big = card.k > 0.5;
    for (const c of ['.hud-tr', '.hud-br']) hud.querySelector(c).style.opacity = big ? 0.85 : 0;
    $('hudSrc').textContent = melete ? 'ESP32 camera → server' : 'Quad camera → laptop';
    $('hudSpec').textContent = melete ? '320×240 · 1 frame / 2 s' : '640×480 · 30 fps';
    $('hudMode').textContent = melete ? 'OCR · preprocess · Viterbi' : (s < T.retarget ? (st.air || s > T.follow ? 'Control policy · follow' : 'Control policy · standby') : 'Re-target');
    const secs = Math.max(0, Math.floor(s * 400)); $('hudTime').textContent = `00:${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    let svg = '';
    const kd = pu.kd.value;
    const boxOf = (pts) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = false; for (const p of pts) { const q = feedProject(p, kd); if (!q) continue; ok = true; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } return ok ? [x0 * card.w, y0 * card.h, x1 * card.w, y1 * card.h] : null; };
    const corner = (b, col, sw, lab) => {
      const [x0, y0, x1, y1] = b, l = Math.min(16 * kf, (x1 - x0) / 3, (y1 - y0) / 3);
      let o = `<g stroke="${col}" stroke-width="${sw}" fill="none"><path d="M${x0} ${y0 + l}V${y0}H${x0 + l}M${x1 - l} ${y0}H${x1}V${y0 + l}M${x1} ${y1 - l}V${y1}H${x1 - l}M${x0 + l} ${y1}H${x0}V${y1 - l}"/></g>`;
      if (lab) o += `<text x="${x1 + 6 * kf}" y="${y0 + 10 * kf}" font-family="Geist Mono, monospace" font-size="${11 * kf}" fill="${col}" letter-spacing=".06em">${lab}</text>`;
      return o;
    };
    if (!melete) {
      const wp = r.p, wd = r.dir, wr = V(-wd.z, 0, wd.x);
      const pts = [wp.clone().add(V(0, 160, 0)).addScaledVector(wd, 30), wp.clone().add(V(0, -2, 0)), wp.clone().addScaledVector(wr, 32).add(V(0, 100, 0)), wp.clone().addScaledVector(wr, -32).add(V(0, 100, 0)), wp.clone().addScaledVector(wd, 88).add(V(0, 20, 0)), wp.clone().addScaledVector(wd, -88).add(V(0, 20, 0))];
      const rt = sm(lin(s, T.retarget, T.retarget + 0.03));
      const b1 = boxOf(pts), ib = boxOf([IDXW.clone().addScaledVector(MX, 8.5).add(V(0, 2.4, 0)), IDXW.clone().addScaledVector(MX, -8.5).add(V(0, -2.4, 0))]);
      let b = b1; if (b1 && ib && rt > 0) b = b1.map((v, i) => mix(v, ib[i], rt)); else if (rt > 0.5 && ib) b = ib;
      if (b) {
        const conf = (0.91 + 0.06 * Math.sin(s * 300)).toFixed(2);
        const lab = rt > 0.5 ? 'METER · LOCK' : (s < T.lift ? 'CYCLIST · ' + conf : 'FOLLOWING · ' + conf);
        svg += corner(b, SIG, 1.6 * Math.max(0.8, kf), lab);
        const cx = card.w / 2, cy = card.h / 2, bx = (b[0] + b[2]) / 2, by = (b[1] + b[3]) / 2;
        svg += `<path d="M${cx - 9 * kf} ${cy}h${18 * kf}M${cx} ${cy - 9 * kf}v${18 * kf}" stroke="rgba(255,255,255,.75)" stroke-width="1"/>`;
        svg += `<path d="M${cx} ${cy}L${bx} ${by}" stroke="${SIG}" stroke-width="1" stroke-dasharray="3 4" opacity=".8"/>`;
      }
    } else {
      const raw = rawRead(s, 0);
      drums.forEach((d, i) => {
        const c = d.getWorldPosition(V());
        const b = boxOf([c.clone().addScaledVector(MX, -0.68).add(V(0, 0.6, 0)).addScaledVector(MN, 1.3), c.clone().addScaledVector(MX, 0.68).add(V(0, -0.6, 0)).addScaledVector(MN, 1.3)]);
        if (!b) return; const rr = raw[i];
        svg += `<rect x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}" fill="none" stroke="${rr.bad ? '#ff6a4a' : 'rgba(255,255,255,.8)'}" stroke-width="${1.3 * kf}"/>`;
        svg += `<text x="${(b[0] + b[2]) / 2}" y="${b[1] - 8 * kf}" text-anchor="middle" font-family="Geist Mono, monospace" font-weight="500" font-size="${20 * kf}" fill="${rr.bad ? '#ff6a4a' : '#fff'}">${rr.ch}</text>`;
      });
      $('ocrRaw').innerHTML = fmtRead(raw); $('ocrRaw2').innerHTML = fmtRead(rawRead(s - 0.004, 1)); $('ocrRaw3').innerHTML = fmtRead(rawRead(s - 0.008, 2));
      $('ocrClean').textContent = trueReading(s).toFixed(3).padStart(9, '0') + ' m³';
    }
    $('hudsvg').innerHTML = svg;
    $('ocr').style.opacity = melete ? sm(lin(s, T.hand + 0.01, T.hand + 0.03)) * (1 - sm(lin(card.k, 1, 0.6))) : 0;
  } else { cardEl.style.display = 'none'; hud.style.display = 'none'; }

  const [speech, note, codes] = animaStops;
  const progress = lin(u,speech.u,note.u)+lin(u,note.u,codes.u);
  drawAnima(renderer,voice,progress,clock,narrow,RM.matches,scene.background,u>=ST.lift[0]-.1 && u<ST.r[0][0],match);
  drawHandoff(u);

  const textTransfer=lin(u,NT.hbMove[0]-.1,NT.hbMove[1]+.18);
  const display=SW?.laptop.userData;
  const screen=textTransfer>0 && textTransfer<1 && display
    ? project(display.lid.localToWorld(display.screenAt(.43,.28))) : [0,0];
  bridgeText(textTransfer,screen);
  // ---------------- labels pinned to parts. Each label keeps inside the screen and clear of the copy: if its
  // preferred side would clip or collide, it mirrors (left ↔ right, then up ↔ down), and as a last resort is clamped in.
  let lsvg = '';
  const blocks = [];
  for (const C of COPY) { C.a = C.af ? C.af(u) : band(u, ...C.b); if (C.a > 0.05 && C.rect) blocks.push(C.rect); }
  if (W>=760) blocks.push({x0:W*.36,x1:W,y0:H-75,y1:H});
  if (cardOn && card.k < 0.5) blocks.push({ x0: card.x - 16, y0: card.y - 16, x1: card.x + card.w + 16, y1: card.y + card.h + (W>=760 && s>T.outB ? 195 : 40) });
  const margin = W < 760 ? 10 : 36, top = W < 760 ? 58 : 76;
  for (const L of LABELS) {
    let a = band(u, ...L.b); if (L.when) a *= L.when(u);
    a *= 1-sm(lin(lockSplit(u),0,.32));
    L.el.setAttribute('aria-hidden', a < .01);
    const o = L.obj();
    if (a < 0.01 || !o.visible) { L.el.style.opacity = 0; continue; }
    const pl0 = typeof L.p === 'function' ? L.p() : L.p;
    const [x, y, z] = project(o.localToWorld(pl0.clone()));
    if (z > 1) { L.el.style.opacity = 0; continue; }
    const k = W < 760 ? 0.55 : 1, lw = L.w || 160, lh = L.h || 34;
    const rectOf = (side, dx, dy) => { const lx = x + dx * k, ly = y + dy * k; const x0 = side === 'l' ? lx - 8 - lw : lx + 8; return { side, dx, dy, lx, ly, x0, y0: ly - 9, x1: x0 + lw, y1: ly - 9 + lh }; };
    const cost = (r) => {
      let c = Math.max(0, margin - r.x0) + Math.max(0, r.x1 - (W - margin)) + Math.max(0, top - r.y0) + Math.max(0, r.y1 - (H - margin));
      for (const b of blocks) c += Math.max(0, Math.min(r.x1, b.x1) - Math.max(r.x0, b.x0)) * Math.max(0, Math.min(r.y1, b.y1) - Math.max(r.y0, b.y0)) / 4;
      return c;
    };
    const flip = (sd) => (sd === 'l' ? 'r' : 'l');
    const D = W < 760 && L.n ? L.n : L;   // phone-specific placement where the desktop one lands on another model
    const tries = [rectOf(D.side, D.dx, D.dy), rectOf(flip(D.side), -D.dx, D.dy), rectOf(D.side, D.dx, -D.dy), rectOf(flip(D.side), -D.dx, -D.dy),
      rectOf(D.side, D.dx, D.dy * 1.8), rectOf(flip(D.side), -D.dx, D.dy * 1.8), rectOf(D.side, D.dx, -D.dy * 1.8), rectOf(flip(D.side), -D.dx, -D.dy * 1.8)];
    let R = tries[0], best = cost(R);
    for (const t of tries.slice(1)) { if (best <= 0) break; const c = cost(t); if (c < best - 1) { best = c; R = t; } }
    // hysteresis: while the designed side doesn't fit, keep last frame's choice unless it now costs clearly more
    if (best > 0 || R !== tries[0]) if (L.pick !== undefined && L.pick !== tries.indexOf(R) && cost(tries[0]) > 0) { const prev = tries[L.pick]; if (cost(prev) <= best + 2) R = prev; }
    L.pick = tries.indexOf(R);
    blocks.push({ x0: R.x0 - 6, y0: R.y0 - 4, x1: R.x1 + 6, y1: R.y1 + 4 });   // later labels keep clear of this one
    let { lx, ly } = R; const side = R.side;
    // last resort: slide it in along the leader's shelf
    if (side === 'r') lx = Math.min(lx, W - margin - lw - 8); else lx = Math.max(lx, margin + lw + 8);
    ly = clamp(ly, top + 9, H - margin - lh + 9);
    L.el.style.opacity = a;
    if (L.stEl) { const st = L.status(u); if (st !== L.stLast) { L.stLast = st; L.stEl.innerHTML = st ? ' · ' + st : ''; } }
    if (side === 'l') { L.el.style.left = ''; L.el.style.right = (W - lx + 8) + 'px'; L.el.classList.add('r'); } else { L.el.style.right = ''; L.el.style.left = (lx + 8) + 'px'; L.el.classList.remove('r'); }
    L.el.style.top = (ly - 9) + 'px';
    const kx = lx + (side === 'l' ? 26 : -26) * k;
    lsvg += `<g opacity="${a}"><circle cx="${x}" cy="${y}" r="2.6" fill="${INK}"/><circle cx="${x}" cy="${y}" r="5.5" fill="none" stroke="${INK}" stroke-opacity=".25"/><polyline points="${x},${y} ${kx},${ly} ${lx},${ly}" fill="none" stroke="${INK}" stroke-width="1"/></g>`;
  }
  leaders.innerHTML = lsvg;

  // ---------------- overlays: family captions, key handover + Bluetooth, the wing's control path
  let ov = '';
  const famA = 1 - sm(lin(u, 0.02, .28));
  famItems.forEach((f, i) => {
    const el = famEls[i]; if (!el) return;
    el.hidden = famA < .01; el.disabled = famA < .5; if (famA < 0.01) { el.style.opacity = 0; el.style.pointerEvents = 'none'; return; }
    const [x, y] = project(f.capObj.localToWorld(f.cap.clone()));
    el.style.opacity = famA; el.style.pointerEvents = famA > 0.5 ? 'auto' : 'none'; el.style.left = x + 'px'; el.style.top = y + 'px';
  });
  if (lockSplit(u)<.02 && phones.visible && u > TL.key[0] - 0.05 && u < TL.open[1] + 0.25) {
    phones.updateMatrixWorld(true);
    const pA = project(phoneA.userData.ph.localToWorld(phoneA.userData.screenAt(0.5, 0.86)));
    const pB = project(phoneB.userData.ph.localToWorld(phoneB.userData.screenAt(0.5, 0.42)));
    const k = lin(u, TL.key[0] + 0.05, TL.key[1] - 0.05);
    const ka = band(u, TL.key[0], TL.key[0] + 0.05, TL.key[1] - 0.04, TL.key[1] + 0.04);
    if (ka > 0.01) {
      const mx = (pA[0] + pB[0]) / 2, my = Math.min(pA[1], pB[1]) - 110;
      const bez = (t) => [(1 - t) * (1 - t) * pA[0] + 2 * (1 - t) * t * mx + t * t * pB[0], (1 - t) * (1 - t) * pA[1] + 2 * (1 - t) * t * my + t * t * pB[1]];
      const e = eio(k), [kx, ky] = bez(e);
      ov += `<g opacity="${ka}"><path d="M${pA[0]} ${pA[1]} Q${mx} ${my} ${pB[0]} ${pB[1]}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="2 5" opacity=".55"/>`;
      ov += `<g transform="translate(${kx} ${ky})"><circle r="17" fill="${INK}"/><g stroke="${ONINK}" stroke-width="2" fill="none" stroke-linecap="round"><circle cx="-5" cy="0" r="4"/><path d="M-1 0H9M6 0V4M9 0V3"/></g></g>`;
      ov += `<text x="${mx}" y="${my - 10}" text-anchor="middle" class="ovt">key, valid 2 hours</text></g>`;
    }
    const ba = band(u, TL.tap - 0.04, TL.tap + 0.02, TL.open[1] - 0.05, TL.open[1] + 0.1);
    if (ba > 0.01) {
      const lockW = bike.localToWorld(bike.userData.pts.led.clone());
      const pL = project(lockW);
      const dx = pL[0] - pB[0], dy = pL[1] - pB[1], ang = Math.atan2(dy, dx) * 180 / Math.PI, len = Math.hypot(dx, dy);
      const ph = (u - TL.tap) * 14;
      ov += `<g opacity="${ba}" transform="translate(${pB[0]} ${pB[1]}) rotate(${ang})">`;
      for (let i = 0; i < 4; i++) { const f = ((ph + i / 4) % 1 + 1) % 1, x = f * len; ov += `<path d="M${x} -14 A 16 16 0 0 1 ${x} 14" fill="none" stroke="#2f6fd6" stroke-width="2" opacity="${(1 - f) * 0.9}"/>`; }
      ov += `</g><text x="${mix(pB[0], pL[0], 0.36)}" y="${mix(pB[1], pL[1], 0.36) + 34}" text-anchor="middle" class="ovt">low-power Bluetooth</text>`;
    }
    const tapA = band(u, TL.tap - 0.03, TL.tap, TL.tap + 0.06, TL.tap + 0.12);
    if (tapA > 0.01) { const pT = project(phoneB.userData.ph.localToWorld(phoneB.userData.screenAt(0.5, 0.88))); ov += `<circle cx="${pT[0]}" cy="${pT[1]}" r="${10 + 18 * lin(u, TL.tap - 0.03, TL.tap + 0.12)}" fill="none" stroke="${INK}" stroke-width="2" opacity="${tapA}"/><circle cx="${pT[0]}" cy="${pT[1]}" r="7" fill="${INK}" opacity="${tapA * 0.5}"/>`; }
  }
  if (plane.visible && u > TL.path[0] - 0.05 && u < TL.close[1]) {
    const pa = band(u, TL.path[0], TL.path[0] + 0.08, TL.close[0] - 0.02, TL.close[0] + 0.08);
    const P = (o, v) => project(o.localToWorld(v.clone()));
    const rx = P(plane, plane.userData.pts.rx), esp = P(plane, plane.userData.pts.esp);
    const sv = P(plane.userData.servos[1].p, V(0, 0.8, 0)), sl = P(plane.userData.servos[0].p, V(0, 0.8, 0)), el = P(plane, V(-52, 3.2, 0));
    const k = lin(u, TL.path[0] + 0.03, TL.path[1] - 0.1);
    const seg = (a, b, t) => t <= 0 ? '' : `<path d="M${a[0]} ${a[1]} L${mix(a[0], b[0], clamp(t))} ${mix(a[1], b[1], clamp(t))}" stroke="${SIG}" stroke-width="1.6" fill="none"/>`;
    ov += `<g opacity="${pa}">` + seg(rx, esp, k * 3) + seg(esp, sv, k * 3 - 1) + seg(esp, sl, k * 3 - 1) + seg(esp, el, k * 3 - 1.2);
    const node = (p, t, s2, a, dx, dy, anchor = 'start') => a <= 0 ? '' : `<g opacity="${clamp(a)}"><circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${SIG}"/><text x="${p[0] + dx}" y="${p[1] + dy}" text-anchor="${anchor}" class="ovl">${t}</text><text x="${p[0] + dx}" y="${p[1] + dy + 15}" text-anchor="${anchor}" class="ovs">${s2}</text></g>`;
    const tag = (p, t, s2, a, dx, dy, anchor = 'start') => {
      if (a <= 0) return '';
      const tw = Math.max(t.length * 7.4, s2.length * 6.6) + 10;
      if (anchor === 'start' && p[0] + dx + tw > W - 12) { dx = -dx; anchor = 'end'; } else if (anchor === 'end' && p[0] + dx - tw < 12) { dx = -dx; anchor = 'start'; }
      let tx = p[0] + dx + (anchor === 'end' ? -6 : 6);
      tx = anchor === 'end' ? clamp(tx, 12 + tw, W - 12) : clamp(tx, 12, W - 12 - tw);   // never clipped
      return `<g opacity="${clamp(a)}"><path d="M${p[0]} ${p[1]}L${p[0] + dx * 0.7} ${p[1] + dy}H${p[0] + dx}" stroke="${INK}" fill="none"/><text x="${tx}" y="${p[1] + dy - 3}" text-anchor="${anchor}" class="ovl">${t}</text><text x="${tx}" y="${p[1] + dy + 13}" text-anchor="${anchor}" class="ovs">${s2}</text></g>`;
    };
    const dot = (p, a) => a <= 0 ? '' : `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${SIG}" opacity="${clamp(a)}"/>`;
    ov += dot(rx, k * 6) + dot(esp, k * 3 - 0.8) + dot(sv, k * 3 - 1.8) + dot(sl, k * 3 - 1.8) + dot(el, k * 3 - 2);
    ov += tag(rx, 'RECEIVER', 'radio link in (CRSF)', k * 6, -90, -70, 'end') + tag(esp, 'ESP32', 'my controller in the middle', k * 3 - 0.8, 110, -90) + tag(sv, 'SERVOS', 'ailerons and elevator', k * 3 - 1.8, 90, 60);
    ov += '</g>';
  }
  // the showcase's tags follow their models; they hide while one is open
  const shA = SHOWC && SHOWC.root.visible ? band(u, NT.toShow[1] - 0.2, NT.toShow[1], NT.toContact[0] - 0.05, NT.toContact[0] + 0.12) * (1 - sm(lin(SCX.ok, 0, 0.3))) : 0;
  shelfEls.forEach((el, i) => {
    const tk = tierK(u), a = shA * ringOn(u, i) * (!SHOWC.narrow ? 1 : ITEMS[i].tier ? sm(lin(tk, 0.5, 1)) : 1 - sm(lin(tk, 0, 0.5)));   // phones: only the framed tier's tags
    if (a < 0.01) { if (el.style.visibility !== 'hidden') fade(el, 0); return; }
    const sl = SHOWC.slots[i];
    const [x, y] = project(sl.g.localToWorld(sl.tag.clone()));
    el.style.left = x + 'px'; el.style.top = y + 'px'; fade(el, a); el.style.pointerEvents = a > 0.5 ? 'auto' : 'none'; el.classList.toggle('hov', SCX.hover === i);
  });
  overlay.innerHTML = ov;

  // ---------------- copy, captions, readouts
  for (const C of COPY) { C.a = C.af ? C.af(u) : band(u, ...C.b); fade(C.el, C.a, C.y); }
  // keyboard: focus follows the open model's panel, and returns to its tag when it closes
  if (SCX.wantFocus && $('copyItem').style.visibility === 'visible') { SCX.wantFocus = false; $('itClose').focus({ preventScroll: true }); }
  if (SCX.wantBack && SCX.back && SCX.back.style.visibility === 'visible') { SCX.wantBack = false; SCX.back.focus({ preventScroll: true }); }
  const cA = band(u, Q0 - 0.3, Q0 - 0.02, Q0 + (T.orbitA + 0.03) * QLEN, Q0 + (T.cardA + 0.02) * QLEN);
  fade($('readA'), cA);
  const c1 = band(s, T.follow + 0.01, T.follow + 0.03, T.retarget + 0.01, T.retarget + 0.035);
  const c2 = band(s, T.hand + 0.02, T.hand + 0.04, T.outA - 0.015, T.outA + 0.01);
  fade($('cap1'), c1, 12); fade($('cap2'), c2, 12);
  document.documentElement.classList.toggle('fullFeed',cardOn && card.k>.6);
  document.documentElement.classList.toggle('caseOpen', SCX.ok>.4);
  fade($('slop'), band(s, T.hand - 0.01, T.hand + 0.005, T.hand + 0.04, T.hand + 0.06), 10);
  const cB = sm(lin(s, T.outB - 0.02, T.restB));
  const chart = $('chart'); chart.style.opacity = cB * (1 - feedOut);
  Object.assign(chart.style, { left: (card.x - 8) + 'px', top: (card.y + card.h + 30 + 14) + 'px', width: (card.w + 16) + 'px' });
  // tldr: about a second of RSVP over the page, one word at a time, key phrases in bold
  const reading = replay?.id==='read';
  const readProgress = reading ? replay.elapsed/replay.seconds : lin(u,...ST.rsvp);
  const rsvpA = reading ? 1 : band(u, ST.rsvp[0] - 0.12, ST.rsvp[0], ST.rsvp[1] + 0.02, ST.rsvp[1] + 0.14);
  const rv = $('rsvp');
  if (rsvpA > 0.01 && SW) {
    const i = Math.min(RSVP_WORDS.length - 1, Math.max(0, Math.floor(readProgress * RSVP_WORDS.length)));
    const finished=readProgress>=.999;
    rv.classList.toggle('finished',finished);
    if (finished) {
      if(rv.dataset.i!=='all') {
        rv.dataset.i='all';
        $('rsvpW').innerHTML=RSVP_WORDS.map(([word,key])=>key?'<strong>'+word+'</strong>':word).join(' ');
      }
    } else if (rv.dataset.i !== String(i)) {
      rv.dataset.i = i; const [w, b] = RSVP_WORDS[i], o = w.length < 2 ? 0 : w.length < 6 ? 1 : w.length < 10 ? 2 : 3;
      $('rsvpW').innerHTML = `<span class="pre">${w.slice(0, o)}</span><span class="orp">${w[o]}</span><span class="post">${w.slice(o + 1)}</span>`;
      $('rsvpW').classList.toggle('b', !!b);
    }
    const c = project(dk(PAGE_C().add(V(0, 0.6, -1))));
    const ch = SW.page.userData.chips[0]; ch.updateMatrixWorld(true); const c0 = project(ch.localToWorld(V(0, 0.2, 0)));
    const e = sm(lin(u, ST.rsvp[0] - 0.12, ST.rsvp[0]));
    const k = reading ? 1 : u < ST.rsvp[1] ? e : 1;   // in from the chip; out by fading where it is
    Object.assign(rv.style, { opacity: rsvpA, visibility: 'visible', left: mix(c0[0], c[0], k) + 'px', top: mix(c0[1], c[1], k) + 'px', transform: `translate(-50%,-50%) scale(${mix(0.35, 1, k) * (u < ST.rsvp[1] ? 1 : mix(1, 0.97, 1 - rsvpA))})` });
  } else { rv.style.opacity = 0; rv.style.visibility = 'hidden'; }
  // tldr: Before / After tags over the two sheets
  const baA = SW ? band(u, ST.sink[0] - 0.02, ST.sink[0] + 0.12, ST.end[0] + 0.05, ST.end[0] + 0.25) : 0;
  for (const [id, pg] of [['baB', 'page0'], ['baA', 'page']]) {
    const el = $(id);
    if (baA < 0.01) { el.style.opacity = 0; el.style.visibility = 'hidden'; continue; }
    const g = SW[pg]; g.updateMatrixWorld(true); const [x, y] = project(g.localToWorld(V(pg === 'page0' && W / H < 1.2 ? PG.W / 2 - 2.4 : 0, 0.1, -PG.H / 2)));   // phones: Before sits on the strip of its sheet in view
    const hw = el.offsetWidth / 2 + 10, cx = clamp(x, hw, W - hw);
    Object.assign(el.style, { opacity: baA, visibility: 'visible', left: cx + 'px', top: (y - 10) + 'px' });
  }
  const stop = STOPS[MV.at].id;
  $('copyWheel').classList.toggle('inside',wheelSplit(u)>.48);
  $('copyQB').classList.toggle('inside',lockSplit(u)>.48);
  if (document.body.dataset.stop !== stop) {
    document.body.dataset.stop=stop;
    $('splitWheel').firstChild.textContent=stop==='wheelInside'?'Reassemble ':'See the layers ';
    $('unlockBike').firstChild.textContent=stop==='lockInside'?'Close the case ':stop==='unlocked'?'Inside the lock ':'Send the key ';
    $('unlockBike').lastElementChild.textContent=stop==='lockInside'?'←':'→';
    $('openWing').firstChild.textContent=stop==='wingPath'?'Take off ':stop==='wingAir'?'Return to the stand ':'Look inside ';
    $('readDemo').firstChild.textContent=stop==='rsvp'?'Read again ':'Try speed reading ';
    $('openFirst').firstChild.textContent=stop==='prizes'?'Open the first prize ':'Open the robot arm ';
  }
  setSwitch(s >= T.hand, u > NT.toRob[0] + 0.3);
  // scene indicator
  let cur = SCENES[0]; for (const sc of SCENES) if (u >= sc.at - 0.6) cur = sc;
  if (cur.id !== curScene) { curScene = cur.id; document.documentElement.dataset.scene = cur.id;
    $('next').textContent = cur.id === 'contact' ? '↺' : '↓';
    $('next').setAttribute('aria-label',cur.id === 'contact' ? 'Back to start' : 'Next scene'); $('where').innerHTML = `<b>${String(SCENES.indexOf(cur)).padStart(2, '0')}</b> ${cur.name}`; }
}

// ------------------------------------------------------------------ family shot: clones placed on the sweep
{
  const qc = new THREE.Group(); { const sc = cloneStatic(scaleG), qd = cloneStatic(quad); qd.position.copy(P0); qd.rotation.y = YAW0 + 0.5; qc.add(sc, qd); }
  const mc = cloneStatic(meter); mc.position.set(0, 0, 0); mc.rotation.set(0, 0, 0);
  const pc = new THREE.Group(); { const p = cloneStatic(plane), s = cloneStatic(stands); p.position.copy(PLANE_REST); p.rotation.set(0, 0, 0); s.position.set(0, 0, 0); s.rotation.set(0, 0, 0); pc.add(p, s); }
  const riser = (w, h, d) => { const g = new THREE.Group(); add(new RoundedBoxGeometry(w, h, d, 3, 1.2), M.plinth, g).position.y = h / 2; blob(w * 1.6, d * 1.7, g, 0.06, 0.8).raycast=()=>{}; g.userData.dims = [w, h, d]; return g; };
  // each tag sits on its own model: on the front face of its riser (a plaque), or on the bike's frame
  const onRiser = (r) => ({ capObj: r, cap: V(0, r.userData.dims[1] * 0.5, r.userData.dims[2] / 2 + 0.6) });
  const tagOn = (o) => Object.assign(famItems[famItems.length - 1], o);
  // bike at the back left, wing at the back right, the wheel in front, small things on risers
  famPut(famBike, V(-112, 0, -95), 0.12, 'qbikes', 'QBikes'); tagOn({ capObj: famBike, cap: V(6, 46, 0) });
  // Give the software projects their own working objects in the opening collection.
  const voice=buildVoiceModel(scene.environment,true);
  voice.trace(2.8);
  const laptop=buildLaptop();
  laptop.userData.scr.position.z+=.11;
  drawHB(laptop,{find:1,dl:1,run:1,tune:1});
  const page=buildPage();
  drawPage(page,1);setPageChips(page,1);
  page.rotation.x=.54;
  galleryRouter.indicate(0);
  function exhibit(obj,id,label,scale,dims,wide,tall) {
    const stand=riser(...dims);
    obj.scale.setScalar(scale);
    obj.position.set(0,dims[1]+(obj===page?8:0),0);
    stand.add(batchDisplay(obj));
    famPut(stand,V(),0,id,label);
    tagOn({...onRiser(stand),wide,tall});
  }
  exhibit(pc,'wing','Fixed wing',1,[60,22,60],[134,-150,.1,-13],[118,-70,.75]);
  exhibit(qc,'quad','Quad',1,[38,40,32],[63,40,.3],[70,40,.3]);
  exhibit(mc,'melete','Melete',1,[38,14,30],[-107,52,-.35],[-68,48,.12]);
  exhibit(voice.model,'animaIn','Anima',1.12,[72,38,32],[-190,60,.28],[-160,27,.42]);
  exhibit(cloneStatic(galleryRouter.g),'ergoflow','Ergoflow',.76,[62,48,36],[54,-125,-.18],[20,-135,.28]);
  exhibit(laptop,'hb','huggingbox',1.65,[56,24,41],[130,55,-.3],[22,111,.24]);
  exhibit(page,'tldr','tldr',1.55,[32,18,34],[-56,68,.23],[-56,119,.56]);
  famItems.push({ obj: wheelSet, id: 'wheel', label: 'Sim wheel', capObj: wheelSet, cap: V(0, 44, 6.6) });
  const box = $('fam');
  famItems.forEach((f) => { const b = document.createElement('button'); b.className = 'famcap mono'; b.innerHTML = '<span>'+f.label+'</span>'; b.addEventListener('click', () => jump(f.id)); box.appendChild(b); famEls.push(b); });
}

// ------------------------------------------------------------------ loop: render on change, animate only while things move
let uT = 0, uC = 0, raf = 0, last = 0, held = false, lastDraw = 0;
const perf = { cpu: [], gap: [], last: 0 };
function animating(u) {
  const s = qs(u);
  if (RM.matches) return false;
  return u>NT.toContact[0] || (animaFade(u)>0 && u<animaStops[1].u) ||
    (u>TL.wingRest && u<TL.slice[1]) || (u > TL.prop[0] && u < Q0 + 0.2) ||
    (s > T.arm && s < T.outB);
}
let tour;
function tick(now) {
  if (!tour) { raf=0; return; }
  raf = -1;
  if (tour.paused && lastU===uC) { raf=0; last=0; return; }
  const dt = tour.paused ? 0 : (last ? Math.min(.06,(now-last)/1000) : .016)*tour.rate;
  last = now;
  const playing = replay && replay.elapsed < replay.seconds;
  if (playing) replay.elapsed=Math.min(replay.seconds,replay.elapsed+dt);
  const active = playing || testTime < 1.25 || Math.abs(steer-aim) > .001 || Math.abs(spin)> .001;
  testTime += dt;
  steer += (aim-steer)*(1-Math.exp(-8*dt));
  spin *= Math.exp(-3*dt);
  const moving = (!held && advance(dt)) || active;
  if (!held) uC = uT = curU();
  const scBusy = scStep(dt);
  const anim = animating(uC) || scBusy;
  const warming=warmStage && uC>=ST.lift[0] && !tour.paused && !MV.mot;
  if (moving || anim || warming || uC !== lastU) {
    if (moving || warming || scBusy || now - lastDraw >= 15 || uC !== lastU) {
      clock += anim && !tour.paused ? Math.min(.06, (now-lastDraw)/1000)*tour.rate : 0;
      const st = quadState(clamp(qs(uC), 0, 1)), w = 30 * st.rpm;
      for (const p of props) p.spinA = (p.spinA || 0) + p.dir * w * Math.min(0.05, (now - lastDraw) / 1000 || dt);
      const t0 = performance.now(); render(uC); perf.cpu.push(performance.now() - t0); if (perf.last) perf.gap.push(now - perf.last); perf.last = now; if (perf.cpu.length > 4000) { perf.cpu.shift(); perf.gap.shift(); }
      lastU = uC; lastDraw = now;
    }
  }

  tour.update(dt,STOPS[MV.at].id, MV.busy || MV.mot || held);
  const again = moving || anim || warming || tour.playing || MV.mot;
  raf = again ? requestAnimationFrame(tick) : 0; if (!again) last = 0;
}
function invalidate() { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); }

// ------------------------------------------------------------------ stops: the motion between them
// MV.g is the position on the animation-time axis (see buildTimeline), MV.v its speed in g per second, so 1 is the
// original scroll speed. A step cruises at exactly that speed and only eases in and out over EASE (0.3 s) at its ends,
// so a move takes its stretch's length in g plus 0.3 s, and a step back plays the same stretch in reverse at the same
// speed. Going the other way first brakes (about 0.28 s), so a reversal is smooth. A gesture the same way during a
// move finishes it fast (0.15–0.3 s) and queues one more step.
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let TLN = buildTimeline(innerWidth / innerHeight < 1.2), STOPS = TLN.stops;
const MV = { g: 0, v: 0, mot: null, queued: 0, at: 0, idleT: 0, idleOff: 0, busy: false, log: [] };
const curU = () => uOfG(TLN, MV.g) + MV.idleOff;
function hermite(m, t) {
  const D = m.D;
  if (m.kind === 'brake') { const tt = Math.min(t, D); return [m.g0 + m.v0 * tt - m.v0 * tt * tt / (2 * D), m.v0 * (1 - tt / D)]; }
  const k = Math.min(1, t / D), k2 = k * k, k3 = k2 * k;
  return [(2 * k3 - 3 * k2 + 1) * m.g0 + (k3 - 2 * k2 + k) * D * m.v0 + (-2 * k3 + 3 * k2) * m.g1,
    ((6 * k2 - 6 * k) * m.g0 + (3 * k2 - 4 * k + 1) * D * m.v0 + (-6 * k2 + 6 * k) * m.g1) / D];
}
// A cruise from g0 (at speed v0) to g1: a smooth ramp to the original speed (or less, on a very short stretch), constant
// speed, and a smooth ramp to rest. Ramps are smoothstep in speed, EASE long from rest to full speed.
function cruise(g0, v0, g1, to) {
  const dir = Math.sign(g1 - g0), L = Math.abs(g1 - g0), a = Math.max(0, v0 * dir);
  const parts = (vp) => { const t1 = EASE * Math.abs(vp - a), t3 = EASE * vp; return { vp, t1, t3, d1: t1 * (a + vp) / 2, d3: t3 * vp / 2 }; };
  let p = parts(1);
  if (p.d1 + p.d3 > L) {   // too short to reach full speed: the peak that just fits
    if (parts(0).d1 > L) return { kind: 'step', g0, v0, g1, D: Math.max(0.2, 1.5 * L / Math.max(a, 1e-3)), t: 0, to };   // coming in too fast to stop smoothly in a cruise
    let lo = 0, hi = 1; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, q = parts(m); if (q.d1 + q.d3 > L) hi = m; else lo = m; }
    p = parts(lo);
  }
  const tc = Math.max(0, L - p.d1 - p.d3) / p.vp || 0;
  return { kind: 'cruise', g0, g1, dir, a, ...p, tc, D: p.t1 + tc + p.t3, t: 0, to };
}
function cruiseAt(m, t) {   // [g, v] at time t into a cruise
  const S = (x) => x * x * (3 - 2 * x), I = (x) => x * x * x - x * x * x * x / 2;   // smoothstep and its integral
  let d, v;
  if (t < m.t1) { const x = t / m.t1; d = m.a * t + (m.vp - m.a) * m.t1 * I(x); v = m.a + (m.vp - m.a) * S(x); }
  else if (t < m.t1 + m.tc) { d = m.d1 + m.vp * (t - m.t1); v = m.vp; }
  else { const x = m.t3 > 0 ? Math.min(1, (t - m.t1 - m.tc) / m.t3) : 1; d = m.d1 + m.vp * m.tc + m.vp * m.t3 * (x - I(x)); v = m.vp * (1 - S(x)); }
  return [m.g0 + m.dir * d, m.dir * v];
}
function nextFrom(g, dir) {   // the first stop strictly beyond g that way
  if (dir > 0) { const i = STOPS.findIndex((s) => s.g > g + 1e-3); return i < 0 ? null : i; }
  for (let i = STOPS.length - 1; i >= 0; i--) if (STOPS[i].g < g - 1e-3) return i;
  return null;
}
function posIndex() {   // where we are, as a fractional stop index
  for (let k = 0; k < STOPS.length - 1; k++) if (MV.g <= STOPS[k + 1].g) return k + clamp((MV.g - STOPS[k].g) / (STOPS[k + 1].g - STOPS[k].g));
  return STOPS.length - 1;
}
function leaveIdle() {   // fold a resting back-and-forth into g, so the move starts from what's on screen, at its speed
  if (!MV.idleOff) return;
  const s = STOPS[MV.at], [a, b, P] = s.idle, u = curU(), g = gOfU(TLN, u);
  const du = (b - a) * Math.PI / P * Math.sin(2 * Math.PI * MV.idleT / P), dudg = (uOfG(TLN, g + 0.01) - uOfG(TLN, g - 0.01)) / 0.02;
  MV.g = g; MV.v = dudg > 1e-6 ? du / dudg : 0; MV.idleOff = 0;
}
function goTo(i, D) {   // move to stop i from wherever we are (keeping the speed; braking first if it's going the other way)
  leaveIdle();
  if(D==null && (STOPS[i].id==='wheelInside'||STOPS[MV.at].id==='wheelInside')) D=STOPS[i].id==='qbikes'||STOPS[MV.at].id==='qbikes'?3.25:1.6;
  if(D==null && (STOPS[i].id==='lockInside'||STOPS[MV.at].id==='lockInside')) D=STOPS[i].id==='wing'||STOPS[MV.at].id==='wing'?4.35:1.6;
  if (D==null && ((STOPS[MV.at].id==='melete' && STOPS[i].id==='animaIn') ||
      (STOPS[MV.at].id==='animaIn' && STOPS[i].id==='melete'))) D=3.65;
  if(D==null && STOPS[MV.at].id==='rsvp' && STOPS[i].id==='hb') D=4.8;
  if (D==null && STOPS[MV.at].id==='wingAir' && STOPS[i].id==='quad') D=3.25;
  if (D==null && STOPS[MV.at].id==='quad' && STOPS[i].id==='airborne') D=3.5;
  if (D==null && STOPS[i].id==='rsvp' && STOPS[MV.at].id==='tldr') D=3.9;
  // Give the short move onto the desk calendar time to settle in either direction.
  if (D == null && !MV.mot && ['explain','stamp'].includes(STOPS[i].id) &&
      ['explain','stamp'].includes(STOPS[MV.at].id)) D=1.65;
  const g1 = STOPS[i].g, dir = Math.sign(g1 - MV.g), dist = Math.abs(g1 - MV.g);
  if (MV.v * dir < -0.05) MV.mot = { kind: 'brake', g0: MV.g, v0: MV.v, D: 0.28, t: 0, to: i, then: D };
  else if (D != null) { const v0 = dir > 0 === MV.v > 0 ? dir * Math.min(Math.abs(MV.v), 3 * dist / D) : 0; MV.mot = { kind: 'step', g0: MV.g, v0, g1, D, t: 0, to: i }; }
  else MV.mot = cruise(MV.g, MV.v, g1, i);
  setRail(i); invalidate();
}
function arrive(i) {
  MV.g = STOPS[i].g; MV.v = 0; MV.mot = null; MV.at = i; MV.idleT = 0; MV.idleOff = 0;
  MV.log.push({ id: STOPS[i].id, t: +performance.now().toFixed(0) }); if (MV.log.length > 200) MV.log.shift();
  setRail(i); setHash(i);
  if (MV.queued) { const d = MV.queued; MV.queued = 0; const j = nextFrom(MV.g, d); if (j != null) goTo(j); }
}
function advance(dt) {   // true while anything moves
  const m = MV.mot;
  if (m) {
    m.t += dt; [MV.g, MV.v] = m.kind === 'cruise' ? cruiseAt(m, m.t) : hermite(m, m.t);
    if (m.t >= m.D) { if (m.kind === 'brake') { MV.v = 0; MV.mot = null; goTo(m.to, m.then); } else arrive(m.to); }
    return true;
  }
  const s = STOPS[MV.at];
  if (s && s.idle && !RM.matches && Math.abs(MV.g - s.g) < 1e-6) {   // a scene that keeps moving at rest
    MV.idleT += dt; const [a, b, P] = s.idle; MV.idleOff = (b - a) * (0.5 - 0.5 * Math.cos(2 * Math.PI * MV.idleT / P)); return true;
  }
  return false;
}
// one gesture: one step. An open model on the showcase closes first.
function step(dir) {
  tour.manual();
  if ($('index').open) return;
  if (MV.busy) return;
  held = false;
  if (SCX.open >= 0 && SCX.dir > 0) { scClose(); return; }
  // A completed replay of the lap is already at the next tour stop.
  if (replay?.id==='lap' && replay.elapsed===replay.seconds && STOPS[MV.at].id==='robotics') {
    arrive(MV.at+1);
    replay=null;
  }
  if (replay?.id==='route' && replay.elapsed===replay.seconds) {
    arrive(stopOfHash('explain'));
    replay=null;
  }
  const m = MV.mot;
  if (RM.matches) { const i = nextFrom(m ? STOPS[m.to].g : MV.g, dir); if (i != null) crossTo(i, 0.35); return; }
  if (!m) { const i = nextFrom(MV.g, dir); if (i != null) goTo(i); return; }
  const mdir = Math.sign(STOPS[m.to].g - MV.g) || Math.sign(MV.v);
  if (dir === mdir) {   // the same way: finish this one fast, then play the next (at most one waiting)
    if (MV.queued) return;
    if (nextFrom(STOPS[m.to].g, dir) == null && m.kind !== 'brake') return;   // nothing after it: let it play
    MV.queued = dir;
    if (m.kind === 'step' || m.kind === 'cruise') { const rem = Math.abs(STOPS[m.to].g - MV.g), D = clamp(0.15 + 0.06 * rem, 0.15, 0.3), v0 = mdir * Math.min(Math.abs(MV.v), 3 * rem / D); MV.mot = { kind: 'skip', g0: MV.g, v0, g1: STOPS[m.to].g, D, t: 0, to: m.to }; }
    return;
  }
  MV.queued = 0;   // the other way: reverse smoothly from here to the stop behind
  const i = nextFrom(MV.g, dir); if (i != null) goTo(i);
}
// far jumps (the switch, the family shot, Home/End, a new hash) crossfade instead of playing every scene in between:
// the page's HTML fades out (0.15 s), a snapshot of the frame fades over the new stop (0.6 s) and its HTML fades in
function crossTo(i, D = 0.6) {
  if (MV.busy) return;
  MV.busy = true; MV.queued = 0;
  const html = document.documentElement, out = D > 0.4 ? 150 : 80;
  html.classList.remove('xfin'); html.classList.add('xfout');
  setTimeout(() => {
    const xf = $('xf');
    render(uC); xf.width = canvas.width; xf.height = canvas.height; xf.getContext('2d').drawImage(canvas, 0, 0);
    xf.style.transition = 'none'; xf.style.opacity = 1;
    if (SCX.open >= 0) { SCX.open = -1; SCX.dir = 0; SCX.ok = 0; SCX.t = 0; }
    MV.mot = null; held = false; arrive(i);
    uC = uT = curU(); render(uC); lastU = uC;
    html.classList.remove('xfout'); void html.offsetWidth; html.classList.add('xfin');
    void xf.offsetWidth; xf.style.transition = `opacity ${D}s ease`; xf.style.opacity = 0;
    setTimeout(() => { html.classList.remove('xfin'); xf.width = xf.height = 0; MV.busy = false; }, D * 1000 + 40);
    invalidate();
  }, out);
}
function jumpTo(i) {
  tour.manual();
  if (i == null || i < 0 || MV.busy) return;
  held = false; MV.queued = 0;
  if (SCX.open >= 0) scClose();
  if (!MV.mot && Math.abs(MV.g - STOPS[i].g) < 1e-6) return;
  if (!RM.matches && animaFade(curU()) === 1 && animaFade(STOPS[i].u) === 1) {
    goTo(i, .65 + .18 * Math.abs(i-posIndex()));
    return;
  }
  if (RM.matches || Math.abs(i - posIndex()) > 1.001) crossTo(i, RM.matches ? 0.35 : 0.6);
  else goTo(i);
}
function jump(id) { jumpTo(STOPS.findIndex((s) => s.id === id)); }
// each stop has a hash (#qbikes, #anima…); the URL follows the stop with replaceState, so Back leaves the page
function stopOfHash(h) {
  h = decodeURIComponent((h || '').replace(/^#/, '')); if (!h) return 0;
  if (h === 'anima-tablet') h = 'anima-voice';
  const d = STOP_DEFS.find((s) => s.hash === h || s.id === h); if (!d) return 0;
  let best = 0; STOPS.forEach((s, i) => { if (s.u <= d.u + 1e-9) best = i; }); return best;   // a phones-only stop on a desktop: the one before it
}
function setHash(i) {
  const h = STOPS[i].hash, url = location.pathname + location.search + (h ? '#' + h : '');
  if (url !== location.pathname + location.search + location.hash) history.replaceState(null, '', url);
}
addEventListener('hashchange', () => jumpTo(stopOfHash(location.hash)));
// the progress rail: one tick per stop
let railAt = -1;
function buildRail() { $('rail').innerHTML = STOPS.map(() => '<i></i>').join(''); railAt = -1; }
function setRail(i) { const r = $('rail').children; if (i === railAt) return; r[railAt]?.classList.remove('on'); r[i]?.classList.add('on'); railAt = i; }
// ------------------------------------------------------------------ input: one gesture, one step
// Wheel and trackpad: events closer than WHEEL_GAP ms apart are one gesture (so a flick's whole momentum tail is one),
// unless the direction flips or a new flick rises out of a decaying tail. A gesture steps once it has moved 24 px;
// a lone coarse notch (one or two events of 3 px or more) steps when it ends. Smaller drifts do nothing.
const WHEEL_GAP = 160;
const WH = { on: false, last: 0, dir: 0, acc: 0, n: 0, fired: false, peak: 0, rec: [], end: 0 };
function wheelEnd() { clearTimeout(WH.end); WH.end = setTimeout(() => { if (WH.on && !WH.fired && WH.n <= 2 && WH.acc >= 3) step(WH.dir); WH.on = WH.fired; }, WHEEL_GAP); }   // a fired gesture stays open, so a tail that resumes after a stall is still the same one
addEventListener('wheel', (e) => {
  if (e.ctrlKey || $('index').open || scrollable(e.target)) return;   // pinch-zoom
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
  if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;   // sideways
  const a = Math.abs(dy), sg = Math.sign(dy), now = e.timeStamp, gap = now - WH.last;
  if (WH.on && gap < WHEEL_GAP && sg !== WH.dir && a < 4) { WH.last = now; wheelEnd(); return; }   // jitter at the end of a tail
  const avg = WH.rec.length ? WH.rec.reduce((x, y) => x + y) / WH.rec.length : 0;
  const tail = WH.on && sg === WH.dir && gap < 450 && WH.fired && a < 0.6 * WH.peak && a <= 1.15 * (WH.rec.at(-1) || 0);   // a momentum tail that resumes after a stall
  if (!tail && (!WH.on || gap >= WHEEL_GAP || sg !== WH.dir || (WH.rec.length >= 3 && avg < 0.45 * WH.peak && a >= Math.max(12, 3 * avg)))) Object.assign(WH, { on: true, dir: sg, acc: 0, n: 0, fired: false, peak: 0, rec: [] });
  WH.last = now; WH.acc += a; WH.n++; WH.peak = Math.max(WH.peak, a); WH.rec.push(a); if (WH.rec.length > 3) WH.rec.shift();
  if (!WH.fired && WH.acc >= 24) { WH.fired = true; step(sg); }
  wheelEnd();
}, { passive: false });
// touch: a swipe steps once it has moved 44 px (or a quick flick of 20 px when it ends); taps still click
function scrollable(target) {
  const panel = target.closest?.('.copy');
  return panel && panel.scrollHeight > panel.clientHeight+1;
}
let TS = null;
addEventListener('touchstart', (e) => { const t = e.touches[0]; TS = !$('index').open && e.target!==$('pitch') && !scrollable(e.target) && e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: e.timeStamp, fired: false } : null; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (!TS || e.touches.length !== 1) return;
  if (e.cancelable) e.preventDefault();   // no native scroll, rubber-band or pull-to-refresh
  const t = e.touches[0], dx = t.clientX - TS.x, dy = TS.y - t.clientY;
  if (!TS.fired && Math.abs(dy) >= 44 && Math.abs(dy) > 1.3 * Math.abs(dx)) { TS.fired = true; step(Math.sign(dy)); }
}, { passive: false });
addEventListener('touchend', (e) => {
  if (!TS) return; const t = e.changedTouches[0], dx = t.clientX - TS.x, dy = TS.y - t.clientY, dt = e.timeStamp - TS.t;
  if (!TS.fired && Math.abs(dy) >= 20 && Math.abs(dy) / Math.max(1, dt) > 0.3 && Math.abs(dy) > 1.3 * Math.abs(dx)) step(Math.sign(dy));
  TS = null;
}, { passive: true });
addEventListener('touchcancel', () => { TS = null; }, { passive: true });
// keys: ↓ PageDown Space forward, ↑ PageUp Shift+Space back, Home and End to the first and last stop, Esc closes a model
addEventListener('keydown', (e) => {
  if ($('index').open) return;
  if (e.key === 'Escape') { if (SCX.open >= 0) scClose(); return; }
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target, tag = t && t.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
  let d = 0;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') d = 1;
  else if (e.key === 'ArrowUp' || e.key === 'PageUp') d = -1;
  else if (e.key === ' ') { if (tag === 'BUTTON' || tag === 'A') return; d = e.shiftKey ? -1 : 1; }   // Space on a button presses it
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); if (!e.repeat) jumpTo(e.key === 'Home' ? 0 : STOPS.length - 1); return; }
  else return;
  e.preventDefault(); if (!e.repeat) step(d);
});

function resize() {
  W = innerWidth; H = innerHeight;
  // Bound fill cost on high-density displays without undersampling phones.
  renderer.setDrawingBufferSize(W,H,Math.min(devicePixelRatio,1.5,Math.sqrt(2200000/(W*H))));
  const nar = W / H < 1.2;
  if (nar !== TLN.narrow) {   // phones have their own stops and stretches: keep the same stop (or the same u)
    const target = STOPS[MV.mot?.to ?? MV.at];
    const id = !held && target && (MV.mot || Math.abs(target.g - MV.g) < 1e-6) ? target.id : null, u = curU();
    TLN = buildTimeline(nar); STOPS = TLN.stops; MV.mot = null; MV.v = 0; MV.queued = 0; MV.idleOff = 0;
    const i = id ? stopOfHash(id) : -1;
    if (i >= 0) { MV.g = STOPS[i].g; MV.at = i; MV.idleT = 0; if (document.body.dataset.ready) setHash(i); } else { MV.g = gOfU(TLN, u); MV.at = Math.max(0, nextFrom(MV.g + 2e-3, -1) ?? 0); }
    buildRail(); setRail(MV.at);
  }
  if (feedRT) { const fw = Math.round(Math.min(800, W * 0.5)); feedRT.setSize(fw, Math.round(fw * H / W)); }
  for (const L of LABELS) { const st = L.stEl && L.stEl.innerHTML; if (L.stEl) L.stEl.innerHTML = ' · <i class="st"></i>unlocked'; L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; if (L.stEl) L.stEl.innerHTML = st; }
  for (const C of COPY) { const e = C.el, x0 = e.offsetLeft, y0 = e.offsetTop; C.rect = { x0: x0 - 8, y0: y0 - 8, x1: x0 + e.offsetWidth + 8, y1: y0 + e.offsetHeight + 8 }; }
  if (SHOWC) SHOWC.layout(W / H < 1.2);
  lastU = -1; invalidate();
}
addEventListener('resize', resize);
$('itClose').addEventListener('click', () => scClose());
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else invalidate(); });
$('goHW').addEventListener('click', () => jump('wheel'));
$('goSW').addEventListener('click', () => jump('melete'));
// click a model in the family shot
const ray = new THREE.Raycaster();
// the showcase: which model (cloche, puck or model) is under the pointer
function shelfHit(e) {
  if (!SHOWC || !SHOWC.root.visible || SCX.open >= 0 || uC < NT.toShow[1] - 0.12 || uC > NT.toContact[0] + 0.05) return -1;
  ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1), cam);
  let best = -1, bd = 1e9;
  SHOWC.slots.forEach((sl, i) => { const h = ray.intersectObject(sl.g, true)[0]; if (h && h.distance < bd) { bd = h.distance; best = i; } });
  return best;
}
function testLights() {
  testTime = 0; invalidate();
}
$('pitch').oninput=()=>{
  tour.manual();
  $('degrees').textContent=$('pitch').value+'°';
  lastU=-1;invalidate();
};
$('rev').onclick = testLights;
$('explore').onclick = () => step(1);
$('splitWheel').onclick=()=>jump(STOPS[MV.at].id==='wheelInside'?'wheel':'wheelInside');
$('unlockBike').onclick=()=>jump(STOPS[MV.at].id==='lockInside'?'unlocked':STOPS[MV.at].id==='unlocked'?'lockInside':'unlocked');
$('openWing').onclick=()=>jump(({wing:'wingPath',wingPath:'wingAir',wingAir:'wing'})[STOPS[MV.at].id]);
$('launch').onclick=()=>jump('airborne');
$('seeFeed').onclick=()=>jump('handover');
$('returnMeter').onclick=()=>jump('melete');
$('readDemo').onclick=()=>{
  if(STOPS[MV.at].id==='rsvp') playMechanism('read',3.6);
  else jump('rsvp');
};
$('openFirst').onclick=()=>{
  const tier=STOPS[MV.at].id==='prizes'?1:0;
  scOpen(ITEMS.findIndex(it=>it.tier===tier),true);
};
$('itReplay').onclick=()=>{
  if(SCX.open<0 || SCX.dir<0)return;
  SCX.t=0;invalidate();
};
canvas.addEventListener('mouseleave',()=>{aim=0; invalidate()});
canvas.addEventListener('click', (e) => {
  if (STOPS[MV.at].id === 'wheel' && !MV.mot) { testLights(); return; }
  if (STOPS[MV.at].id === 'qbikes' && !MV.mot && !RM.matches) {
    ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam);
    if (ray.intersectObject(bike,true).length) { spin=2*Math.PI; invalidate(); }
    return;
  }
  if (uC > TL.helloOut) { const i = shelfHit(e); if (i >= 0) scOpen(i, false); return; }
  ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1), cam);
  let best = null;
  for (const f of famItems) { const h = ray.intersectObject(f.obj, true)[0]; if (h && (!best || h.distance < best.d)) best = { d: h.distance, id: f.id }; }
  if (best) jump(best.id);
});
canvas.addEventListener('mousemove', (e) => {
  if (MV.mot || MV.busy) return;
  if (!RM.matches && (uC < TL.hub || (uC > TL.wingRest && uC<Q0+QLEN*T.follow))) {
    aim = (e.clientX/W-.5)*(uC < .1 ? .46 : .95); invalidate();
  }
  if (STOPS[MV.at].id === 'qbikes' && !MV.mot) {
    ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam);
    canvas.style.cursor = !RM.matches && ray.intersectObject(bike,true).length ? 'pointer' : '';
    return;
  }
  if (STOPS[MV.at].id === 'wheel' && !MV.mot) {canvas.style.cursor='pointer';return}
  if (uC > TL.helloOut) { const i = shelfHit(e); if (i !== SCX.hover && !shelfEls.includes(document.activeElement)) { SCX.hover = i; invalidate(); } canvas.style.cursor = i >= 0 ? 'pointer' : ''; return; }
  ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, -(e.clientY / H) * 2 + 1), cam);
  const hit = famItems.findIndex(f=>ray.intersectObject(f.obj,true).length);
  famEls.forEach((el,i)=>el.classList.toggle('hot',i===hit));
  canvas.style.cursor = hit>=0 ? 'pointer' : '';
});

window.__story = {
  ranges: RANGES, TL, T, Q0, QLEN, PACE, EASE,
  get stops() { return STOPS.map(({ id, hash, u, g, name }) => ({ id, hash, u: +u.toFixed(4), g: +g.toFixed(3), name })); },
  state() { const s = STOPS[MV.at]; return { at: MV.at, id: s && s.id, n: STOPS.length, moving: !!MV.mot || MV.busy, rest: !MV.mot && !MV.busy && !!s && Math.abs(MV.g - s.g) < 1e-6, queued: MV.queued, g: +MV.g.toFixed(3), u: +uC.toFixed(4), open: SCX.open, arrivals: MV.log.length, log: MV.log.slice(-20) }; },
  step: (d) => step(d), go: (id) => jumpTo(stopOfHash(id)), stopU: (id) => (STOP_DEFS.find((s) => s.id === id || s.hash === id) || {}).u,
  moves: () => STOPS.slice(1).map((s, i) => ({ from: STOPS[i].id, to: s.id, du: +(s.u - STOPS[i].u).toFixed(3), s: +cruise(STOPS[i].g, 0, s.g, i + 1).D.toFixed(2) })),   // each step's duration from rest
  get s() { return uC; },
  at(id, p) {
    const r = RANGES[id] || RANGES.all; held = true;
    uC = uT = r[0] + (r[1] - r[0]) * clamp(+p); MV.mot = null; MV.v = 0; MV.idleOff = 0; MV.g = gOfU(TLN, uC);
    const st = quadState(clamp(qs(uC), 0, 1)); clock += 0.37;
    for (const q of props) q.spinA = (q.spinA || 0) + q.dir * 1.3 * st.rpm;
    cancelAnimationFrame(raf); raf = 0; render(uC); lastU = uC;
  },
  atU(u) { held = true; uC = uT = u; MV.mot = null; MV.v = 0; MV.idleOff = 0; MV.g = gOfU(TLN, u); clock += 0.37; cancelAnimationFrame(raf); raf = 0; render(uC); lastU = uC; },
  release() { held = false; MV.at = Math.max(0, nextFrom(MV.g + 2e-3, -1) ?? 0); },
  perf() { const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return +(b[Math.floor((b.length - 1) * p)] || 0).toFixed(2); }; return { frames: perf.cpu.length, cpuMedian: q(perf.cpu, 0.5), cpuP95: q(perf.cpu, 0.95), intervalMedian: q(perf.gap.filter((g) => g < 200), 0.5), intervalP95: q(perf.gap.filter((g) => g < 200), 0.95), heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1e6).toFixed(1) : null, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, calls: renderer.info.render.calls }; },
  resetPerf() { perf.cpu.length = 0; perf.gap.length = 0; perf.last = 0; },
  render: () => render(uC),
  NT, open: (i) => scOpen(i, false), close: () => scClose(), sc: SCX,
  get gl() { return { scene, cam, key, rim, poolL, hemi, cycM, renderer, bike, plane }; },
};

try { await Promise.race([Promise.all([document.fonts.load('800 40px Geist'), document.fonts.load('500 40px Geist'), document.fonts.load('500 40px "Geist Mono"')]), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fall back */ }
restyle(scene);   // the look's inline colours and environment strength, once every set is built
history.scrollRestoration = 'manual';
drawLCD(BASE_G.toFixed(1));
shadowPass=passShadow(scene);
flight=makeFlight(scene,quad,props,cloneStatic);
flow = makeFlow(plane);
title = makeTitle(scene);
navigation(SCENES,id=>jump(id==='anima'?'animaIn':id));
tour=createTour({
  toggle:$('tour'), speed:$('speed'), start:$('start'), wake:()=>{lastDraw=performance.now();invalidate()},
  atEnd:()=>!MV.mot && MV.at===STOPS.length-1,
  home:()=>crossTo(0),
  advance:()=>{
    const next=MV.at+1;
    if (next>=STOPS.length) return;
    if (SCX.open>=0) {scClose();return;}
    if (RM.matches) crossTo(next,.35);
    else goTo(next);
  }
});
for (const button of $('copyAn').querySelectorAll('button')) button.onclick=()=>jump(button.dataset.stop);
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>MV.at===STOPS.length-1 ? jump('hello') : step(1);
resize(); buildRail();
{ // ?u=14 starts at that page position (for tools); otherwise a hash (#anima) starts at that stop
  const q = +new URLSearchParams(location.search).get('u');
  if (q > 0) { MV.g = gOfU(TLN, Math.min(q, TOTAL)); MV.at = Math.max(0, nextFrom(MV.g + 2e-3, -1) ?? 0); }
  else { const i = stopOfHash(location.hash); MV.g = STOPS[i].g; MV.at = i; }
}
uT = uC = curU(); setRail(MV.at);
render(uC); lastU = uC; invalidate();
document.body.dataset.ready = '1';
if(uC<NT.toRob[0]) prepareTour();
