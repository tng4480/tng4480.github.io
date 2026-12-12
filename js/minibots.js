// CU Robotics (Cambridge University Robotics): a Minibots track, the society's first-robot programme, on a table.
// A minibot (laser-cut acrylic, TT gear motors, an Arduino Nano, a line sensor underneath, a time-of-flight sensor and an
// ultrasonic sensor at the front, an RC receiver: the sensors in his minibots-2026 code) follows the line, sees a block
// and steers round it, picks up three tokens and crosses the finish gate.
// Beside the table, the society's noticeboard: what a president organises, pinned up as you arrive. cm; set-local:
// floor y = 0, x right, z towards the camera. set(pin, run): both 0..1, pure functions of the page position.
import { THREE, RoundedBoxGeometry, add, blob, std, canvasTex, V, clamp, lin, sm, mix, eio, eout } from './kit.js';

const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
const INK = '#151517', SIG = '#ff4a26';
export const ROB = { TH: 62, BW: 112, BD: 72 };   // table height, board width and depth

// ------------------------------------------------------------------ the track: a line to follow, in board cm (x right, z towards the viewer)
const LINE = [[-48, 25], [-22, 25.5], [8, 24], [30, 20], [43, 8], [43, -7], [32, -18], [12, -22], [-10, -22], [-30, -18], [-44, -12]];
// the robot's own path: on the line, except a bump round the block on the back straight
const DRIVE = [[-48, 25], [-22, 25.5], [8, 24], [30, 20], [43, 8], [43, -7], [32, -18], [20, -20.5], [11, -12.5], [1, -12.5], [-8, -20.5], [-30, -18], [-44, -12], [-45.5, -11.4]];
const OBST = [6, -22], TOKENS = [[-18, 25.4, SIG], [26, 21, '#3fa9f5'], [40, -12, '#9ad13a']];
const curve = (pts, y = 0) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, y, z)), false, 'centripetal');

// ------------------------------------------------------------------ a minibot, about 14 cm long, facing +x
const tyreM = std('#17171a', 0.85), yellow = std('#ffc531', 0.55), pcbBlue = std('#1f5fb0', 0.5), brassM = std('#c9a35d', 0.3, 1), chromeM = std('#e2e4e7', 0.12, 1);
export function buildMinibot(acrylic = '#ff6a3d') {
  const g = new THREE.Group();
  const acr = new THREE.MeshPhysicalMaterial({ color: acrylic, roughness: 0.18, transmission: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
  const plate = (y) => add(new RoundedBoxGeometry(14, 0.4, 11, 3, 0.2), acr, g).position.set(0, y, 0);
  plate(3.2); plate(7.2);
  for (const [x, z] of [[-5.8, -4.4], [-5.8, 4.4], [5.2, -4.4], [5.2, 4.4]]) add(new THREE.CylinderGeometry(0.25, 0.25, 4, 8), brassM, g).position.set(x, 5.2, z);
  // two TT gear motors and their wheels, at the back; a ball caster at the front
  const wheels = [];
  for (const s of [-1, 1]) {
    add(new RoundedBoxGeometry(6.6, 2.2, 1.9, 2, 0.3), yellow, g).position.set(-2.6, 2.0, s * 3.6);
    const w = new THREE.Group(); w.position.set(-3.4, 3.3, s * 6.3); g.add(w);
    const t = add(new THREE.CylinderGeometry(3.3, 3.3, 2.4, 28), tyreM, w); t.rotation.x = Math.PI / 2;
    const h = add(new THREE.CylinderGeometry(2.2, 2.2, 2.5, 6), yellow, w); h.rotation.x = Math.PI / 2;
    wheels.push(w);
  }
  add(new THREE.SphereGeometry(1.0, 16, 10), chromeM, g).position.set(5.2, 1.0, 0);
  add(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 16), std('#2a2b2f', 0.5), g).position.set(5.2, 2.2, 0);
  // the line sensor under the nose, its five IR pairs
  add(new RoundedBoxGeometry(1.6, 0.25, 7, 1, 0.08), pcbBlue, g).position.set(7.2, 1.2, 0);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.5, 0.3, 0.5), std('#0e0e10', 0.4), g).position.set(7.2, 0.95, -2.6 + i * 1.3);
  // the ultrasonic sensor (two silver transducers) and the time-of-flight sensor below it, at the front
  const us = new THREE.Group(); us.position.set(7.2, 9.2, 0); g.add(us);
  add(new RoundedBoxGeometry(0.25, 2.1, 4.6, 1, 0.08), pcbBlue, us);
  for (const z of [-1.3, 1.3]) { const c = add(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 20), chromeM, us); c.rotation.z = Math.PI / 2; c.position.set(0.7, 0, z); }
  add(new RoundedBoxGeometry(0.25, 1.3, 1.3, 1, 0.06), std('#6b3fb5', 0.5), g).position.set(7.2, 5.2, 0);
  add(new THREE.BoxGeometry(0.3, 0.4, 0.4), std('#0e0e10', 0.4), g).position.set(7.35, 5.2, 0);
  // an Arduino Nano on the top plate, the battery box, the RC receiver and its aerial, a few jumpers
  add(new RoundedBoxGeometry(4.4, 0.18, 1.8, 1, 0.05), pcbBlue, g).position.set(0.6, 7.55, 0);
  add(new THREE.BoxGeometry(1.4, 0.6, 1.0), std('#0e0e10', 0.4), g).position.set(0.6, 7.9, 0);
  add(new THREE.BoxGeometry(0.8, 0.4, 0.9), chromeM, g).position.set(-1.8, 7.85, 0);
  add(new RoundedBoxGeometry(5.6, 1.6, 3.4, 2, 0.2), std('#1d1d20', 0.6), g).position.set(-3.0, 4.3, 0);
  add(new RoundedBoxGeometry(2.4, 0.9, 1.8, 2, 0.15), std('#1d1d20', 0.5), g).position.set(-4.4, 7.85, 2.8);
  const aer = new THREE.CatmullRomCurve3([V(-4.4, 8.2, 2.8), V(-5.6, 11, 3.4), V(-6.4, 14.5, 3.8)]);
  add(new THREE.TubeGeometry(aer, 12, 0.07, 6), std('#151517', 0.5), g, { cast: false });
  for (const [c, a, b] of [['#ff4a26', V(0.4, 7.7, 0.8), V(6.9, 9.6, 1.6)], ['#2aa84a', V(1.2, 7.7, -0.8), V(6.9, 5.6, -0.4)], ['#f5d000', V(-0.6, 7.7, -0.6), V(-4.4, 8.2, 2.0)]]) {
    const m = a.clone().lerp(b, 0.5).add(V(0, 1.6, 0)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 10, 0.09, 5), std(c, 0.5), g, { cast: false });
  }
  // the scoop: a laser-cut tray at the front that holds the tokens it picks up
  add(new RoundedBoxGeometry(3.4, 0.3, 7.6, 1, 0.1), acr, g).position.set(9.0, 0.5, 0);
  for (const z of [-3.8, 3.8]) add(new RoundedBoxGeometry(3.4, 1.4, 0.3, 1, 0.1), acr, g).position.set(9.0, 1.1, z);
  const ledM = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#7dff9a', emissiveIntensity: 1.2, roughness: 0.3 });
  add(new THREE.SphereGeometry(0.32, 10, 8), ledM, g, { cast: false }).position.set(1.9, 7.75, 0.6);
  blob(19, 15, g, 0.05, 0.6);
  g.userData = { wheels, ledM };
  return g;
}

// ------------------------------------------------------------------ the set
export function buildRobotics() {
  const g = new THREE.Group();
  const { TH, BW, BD } = ROB;
  // the table: a lacquered top on slim black legs (no big white block)
  const topM = new THREE.MeshPhysicalMaterial({ color: '#f4f3ef', roughness: 0.45, clearcoat: 0.3 }), legM = std('#1b1b1e', 0.45, 0.6);
  add(new RoundedBoxGeometry(BW + 10, 3, BD + 10, 3, 0.8), topM, g).position.y = TH - 1.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new RoundedBoxGeometry(3, TH - 3, 3, 2, 0.6), legM, g).position.set(sx * (BW / 2 + 1), (TH - 3) / 2, sz * (BD / 2 + 1));
  add(new RoundedBoxGeometry(BW + 2, 4, 2, 2, 0.5), legM, g).position.set(0, TH - 5, -(BD / 2 + 1));
  blob(BW * 1.5, BD * 1.9, g, 0.25, 0.55);
  // the board: white, with the black line and a start box, low wooden walls
  const B = new THREE.Group(); B.position.y = TH; g.add(B);
  const PX = 10, lineC = curve(LINE);
  const boardTex = canvasTex(BW * PX, BD * PX, (x, w, h) => {
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.fillStyle='#ebe8df';
    for(let j=35;j<h;j+=40)for(let i=35;i<w;i+=40)x.fillRect(i,j,4,4);
    x.textAlign='center';x.font=F(600,65);x.fillStyle='#29282a';x.fillText('MINIBOTS',w*.5,h*.51);
    x.font=FM(500,27);x.fillStyle='#605c59';x.fillText('FOLLOW   /   COLLECT   /   AVOID',w*.5,h*.58);
    x.textAlign='left';
    const P = (p) => [(p.x + BW / 2) * PX, (p.z + BD / 2) * PX];
    x.strokeStyle = '#161618'; x.lineWidth = 2.2 * PX; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
    lineC.getPoints(160).forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke();
    x.strokeStyle = '#161618'; x.lineWidth = 0.5 * PX; x.setLineDash([1.2 * PX, 1.2 * PX]); x.strokeRect((-54 + BW / 2) * PX, (18 + BD / 2) * PX, 12 * PX, 14 * PX); x.setLineDash([]);
    x.fillStyle = '#9a9a9f'; x.font = FM(500, 22); x.fillText('START', (-53 + BW / 2) * PX, (16.5 + BD / 2) * PX);
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#161618' : '#fbfaf6'; x.fillRect((-41.2 + BW / 2) * PX, (-19 + i * 1.2 + BD / 2) * PX, 2.4 * PX, 1.2 * PX); x.fillStyle = i % 2 ? '#fbfaf6' : '#161618'; x.fillRect((-38.8 + BW / 2) * PX, (-19 + i * 1.2 + BD / 2) * PX, 2.4 * PX, 1.2 * PX); }
  });
  const bt = add(new THREE.PlaneGeometry(BW, BD), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.92, envMapIntensity: 0.3 }), B, { cast: false }); bt.rotation.x = -Math.PI / 2; bt.position.y = 0.02;
  const wallM = std('#e0c9a0', 0.7);
  for (const [w, d, x, z] of [[BW, 1.2, 0, -BD / 2], [BW, 1.2, 0, BD / 2], [1.2, BD, -BW / 2, 0], [1.2, BD, BW / 2, 0]]) add(new RoundedBoxGeometry(w + 1.2, 3.4, d, 1, 0.3), wallM, B).position.set(x, 1.7, z);
  // the block to steer round, and the tokens
  add(new RoundedBoxGeometry(7, 7, 7, 2, 0.6), std('#ff6828', 0.55), B).position.set(OBST[0], 3.5, OBST[1]);
  const tokens = TOKENS.map(([x, z, c]) => { const t = add(new THREE.CylinderGeometry(1.7, 1.7, 0.7, 28), std(c, 0.45), B); t.position.set(x, 0.35, z); return { t, home: V(x, 0.35, z) }; });
  // the finish gate, with its lamp and a timer
  const gate = new THREE.Group(); gate.position.set(-40, TH, -9.5); g.add(gate);
  for (const z of [-9, 9]) add(new RoundedBoxGeometry(1.6, 20, 1.6, 2, 0.3), legM, gate).position.set(0, 10, z);
  add(new RoundedBoxGeometry(2.4, 3.4, 20.6, 2, 0.4), std('#f4f3ef', 0.4), gate).position.y = 21;
  const lampM = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff5a3a', emissiveIntensity: 0.8, roughness: 0.3 });
  add(new THREE.SphereGeometry(1.05, 18, 12), lampM, gate, { cast: false }).position.set(1.3, 21, 6);
  // the minibot that runs
  const bot = buildMinibot('#ff6a3d'); bot.scale.setScalar(1.0); B.add(bot);
  // the noticeboard on an easel, back right: what the society runs, pinned up one card at a time
  const nb = new THREE.Group(); nb.position.set(BW / 2 - 4, 0, -BD / 2 - 26); nb.rotation.y = -0.3; nb.scale.setScalar(0.92); g.add(nb);
  for (const [x, z, r] of [[-22, 6, 0.16], [22, 6, -0.16], [0, -10, 0]]) { const l = add(new RoundedBoxGeometry(2, 120, 2, 2, 0.5), std('#c69a62', 0.6), nb); l.position.set(x, 58, z); l.rotation.x = r ? 0 : 0.18; l.rotation.z = r; }
  const corkTex = canvasTex(512, 384, (x, w, h) => { x.fillStyle = '#c4935c'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${90 + Math.random() * 60},${55 + Math.random() * 40},${25 + Math.random() * 20},${0.25 + Math.random() * 0.3})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } });
  const frameM = std('#1b1b1e', 0.45, 0.4);
  add(new RoundedBoxGeometry(60, 46, 2.4, 3, 0.6), frameM, nb).position.set(0, 96, 6.2);
  const cork = add(new THREE.PlaneGeometry(56, 42), new THREE.MeshStandardMaterial({ map: corkTex, roughness: 0.95 }), nb, { cast: false }); cork.position.set(0, 96, 7.45);
  const head = (x) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 560, 120); x.fillStyle = INK; x.font = F(600, 52); x.fillText('CU Robotics', 24, 70); x.fillStyle = '#6a6a70'; x.font = FM(500, 26); x.fillText('70+ MEMBERS', 330, 66); x.fillStyle = SIG; x.fillRect(24, 92, 60, 8); };
  const cardTex = (title, sub, col) => canvasTex(360, 260, (x) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 360, 260); x.fillStyle = col; x.fillRect(0, 0, 360, 22); x.fillStyle = INK; x.font = F(600, 50); x.fillText(title, 22, 108); x.fillStyle = '#6a6a70'; x.font = F(500, 27); sub.split('|').forEach((s, i) => x.fillText(s, 22, 160 + i * 38)); });
  const CARDS = [['Socials', 'Nights out,|fireside chats', '#ff8fc8'], ['Workshops', 'Minibots and|first circuits', '#3fa9f5'], ['Hackathons', 'Weekend builds', '#ffc531'], ['Sponsors', 'Parts, funding|and careers', '#9ad13a']];
  const pinM = std(SIG, 0.35, 0.2);
  const hdr = add(new THREE.PlaneGeometry(26, 5.6), new THREE.MeshStandardMaterial({ map: canvasTex(560, 120, head), roughness: 0.8 }), nb); hdr.position.set(-12.5, 112.6, 7.6);
  const cards = CARDS.map(([t, s, c], i) => {
    const grp = new THREE.Group(); nb.add(grp);
    const home = V(-14 + (i % 2) * 27, 101 - Math.floor(i / 2) * 18.5, 7.6), rot = (i % 2 ? 1 : -1) * 0.035 * (1 + i * 0.3);
    add(new THREE.PlaneGeometry(22, 15.9), new THREE.MeshStandardMaterial({ map: cardTex(t, s, c), roughness: 0.85 }), grp);
    const pin = add(new THREE.SphereGeometry(0.75, 12, 8), pinM, grp); pin.position.set(0, 6.6, 0.6);
    grp.userData = { home, rot, pin };
    return grp;
  });
  const dc = curve(DRIVE);
  // Precompute the closest approach of the scoop to each token. Sampling
  // the path once also keeps the pickup reversible when scrolling back.
  const scoopPath = Array.from({length:401},(_,i)=>{
    const t=i/400;
    return dc.getPointAt(t).addScaledVector(dc.getTangentAt(t),9);
  });
  for (const token of tokens) {
    const distances = scoopPath.map(p=>p.distanceToSquared(token.home));
    token.pickup = distances.indexOf(Math.min(...distances))/400;
  }
  function set(pin, run) {
    // the cards go up one after another: each slides in from below the frame's edge and is pinned
    cards.forEach((c, i) => {
      const k = eout(lin(pin, i * 0.18, i * 0.18 + 0.32)), { home, rot } = c.userData;
      c.visible = k > 0; c.position.copy(home).add(V(18 * (1 - k) * (i % 2 ? 1 : -1), -26 * (1 - k), 6 * (1 - k)));
      c.rotation.z = rot + 0.6 * (1 - k); c.userData.pin.position.z = 0.6 + 1.6 * (1 - sm(lin(pin, i * 0.18 + 0.26, i * 0.18 + 0.34)));
    });
    // the lap: along the drive path, speed easing in and out
    const t = sm(run);
    const p = dc.getPointAt(t), tg = dc.getTangentAt(t);
    bot.position.set(p.x, 0, p.z); bot.rotation.y = Math.atan2(-tg.z, tg.x);
    const wa = t * dc.getLength() / 3.3; bot.userData.wheels.forEach((w) => { w.rotation.z = -wa; });
    // tokens: when the scoop reaches one it rides along in the scoop
    tokens.forEach((tk, i) => {
      const inS = t >= tk.pickup;
      if (inS) { const s = V(9.0, 0.95 + i * 0.75, 0).applyAxisAngle(V(0, 1, 0), bot.rotation.y).add(bot.position); tk.t.position.copy(s); } else tk.t.position.copy(tk.home);
    });
    const done = sm(lin(run, 0.95, 1.0));
    lampM.emissive.set(done > 0.5 ? '#3bff74' : '#ff5a3a'); lampM.emissiveIntensity = 0.8 + 1.6 * done;
  }
  set(0, 0);
  const lit = [lampM, bot.userData.ledM];
  return { g, set, lit, pts: {
    bot: () => bot.position.clone().add(V(0, TH + 10, 0)), line: () => V(20, TH + 0.3, 22.5), grid: () => V(-22, TH + 12, 1), board: () => nb.localToWorld(V(-28, 110, 7.6)).sub(g.position),
    gate: () => V(-40, TH + 23, -3),
  } };
}
