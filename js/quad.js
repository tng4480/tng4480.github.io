// Kitchen scale and the 5-inch quad (sub-250 g), carried over from 18-motion. cm; quad front = -z.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, circlePts, tube, blob, canvasTex, hash, rot2, V } from './kit.js';

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
function seg7(x, n, ox, oy, w, h, t, on, off) {
  const segs = SEG[n] || '';
  const P = { a: [ox + t * .6, oy, w - t * 1.2, t, 'h'], d: [ox + t * .6, oy + h - t, w - t * 1.2, t, 'h'], g: [ox + t * .6, oy + h / 2 - t / 2, w - t * 1.2, t, 'h'],
    f: [ox, oy + t * .6, t, h / 2 - t * .9, 'v'], b: [ox + w - t, oy + t * .6, t, h / 2 - t * .9, 'v'], e: [ox, oy + h / 2 + t * .3, t, h / 2 - t * .9, 'v'], c: [ox + w - t, oy + h / 2 + t * .3, t, h / 2 - t * .9, 'v'] };
  for (const k of 'abcdefg') {
    const [px, py, pw, ph, o] = P[k]; x.fillStyle = segs.includes(k) ? on : off; x.beginPath();
    if (o === 'h') { x.moveTo(px, py + ph / 2); x.lineTo(px + ph / 2, py); x.lineTo(px + pw - ph / 2, py); x.lineTo(px + pw, py + ph / 2); x.lineTo(px + pw - ph / 2, py + ph); x.lineTo(px + ph / 2, py + ph); }
    else { x.moveTo(px + pw / 2, py); x.lineTo(px + pw, py + pw / 2); x.lineTo(px + pw, py + ph - pw / 2); x.lineTo(px + pw / 2, py + ph); x.lineTo(px, py + ph - pw / 2); x.lineTo(px, py + pw / 2); }
    x.closePath(); x.fill();
  }
}
const lcd = { c: document.createElement('canvas'), str: '' };
lcd.c.width = 384; lcd.c.height = 120;
const lcdContext=lcd.c.getContext('2d',{willReadFrequently:true});
lcdContext.scale(.375,.375);
const lcdTex = new THREE.CanvasTexture(lcd.c); lcdTex.colorSpace = THREE.SRGBColorSpace; lcdTex.anisotropy = 8;
function drawLCD(str) {
  if (str === lcd.str) return; lcd.str = str;
  const x = lcdContext; x.fillStyle = '#0b0c0d'; x.fillRect(0, 0, 1024, 320);
  const on = '#eef3ff', off = 'rgba(255,255,255,0.05)';
  const [ip, fp] = str.split('.'); const digits = ip.padStart(3, ' ');
  x.save(); x.translate(0, 0); x.transform(1, 0, -0.07, 1, 0, 0);
  x.shadowColor = 'rgba(200,220,255,.45)'; x.shadowBlur = 3;
  const dw = 150, dh = 240, gap = 44; let ox = 150;
  for (const ch of digits) { seg7(x, ch === ' ' ? 'x' : ch, ox, 40, dw, dh, 30, on, off); ox += dw + gap; }
  x.fillStyle = on; x.beginPath(); x.arc(ox - 10, 40 + dh - 14, 15, 0, 7); x.fill(); ox += 26;
  seg7(x, fp, ox, 40, dw, dh, 30, on, off);
  x.restore(); x.shadowBlur = 0;
  x.fillStyle = on; x.font = '500 84px "Geist Mono", monospace'; x.fillText('g', 905, 270);
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = '500 34px "Geist Mono", monospace'; x.fillText('TARE', 34, 80); x.fillText('NET', 34, 130);
  lcdTex.needsUpdate = true;
}
const scaleG = new THREE.Group();
const S_H = 2.0, S_TOP = S_H + 0.32;
{
  add(new RoundedBoxGeometry(23, S_H, 19, 5, 0.85), M.scaleBody, scaleG).position.y = S_H / 2 + 0.25;
  const top = add(new RoundedBoxGeometry(21.2, 0.3, 14.6, 3, 0.12), M.scaleTop, scaleG); top.position.set(0, S_H + 0.25 + 0.1, -1.6);
  // display strip on the front of the top
  add(new RoundedBoxGeometry(9.6, 0.08, 2.9, 2, 0.03), M.dispGlass, scaleG, { cast: false }).position.set(-4.2, S_H + 0.27, 7.4);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(9.0, 2.8), new THREE.MeshBasicMaterial({ map: lcdTex, toneMapped: false }));
  face.rotation.x = -Math.PI / 2; face.position.set(-4.2, S_H + 0.315, 7.4); scaleG.add(face);
  // printed touch keys
  const keys = canvasTex(512, 128, (g) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 512, 128); g.strokeStyle = '#8c8984'; g.lineWidth = 5; g.beginPath(); g.arc(80, 64, 30, -1.1, 4.2); g.stroke(); g.beginPath(); g.moveTo(80, 26); g.lineTo(80, 60); g.stroke();
    g.fillStyle = '#8c8984'; g.font = '500 40px "Geist Mono", monospace'; g.fillText('TARE', 300, 78); });
  const k = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: keys, transparent: true }));
  k.rotation.x = -Math.PI / 2; k.position.set(5.6, S_H + 0.255, 7.4); scaleG.add(k);
  for (const [x, z] of [[-9.6, -7.8], [9.6, -7.8], [-9.6, 7.8], [9.6, 7.8]]) add(new THREE.CylinderGeometry(0.9, 1.0, 0.3, 24), M.rubber, scaleG).position.set(x, 0.15, z);
  blob(36, 31, scaleG, 0.05);
}
export { scaleG, S_H, S_TOP, drawLCD, lcdTex };

// ------------------------------------------------------------------ the quad: 5-inch, sub-250 g (cm, front = -z)
const ROT_ANGLES = [];
const quad = new THREE.Group();
const quadBody = new THREE.Group(); quad.add(quadBody);   // wobble applied here
const props = [];
const bladeMat = M.prop;
const discMat = new THREE.MeshStandardMaterial({ color: '#ff6a36', roughness: 0.5, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
discMat.map = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.12, 'rgba(255,255,255,.9)'); gr.addColorStop(0.22, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.7, 'rgba(255,255,255,.35)'); gr.addColorStop(0.93, 'rgba(255,255,255,.5)'); gr.addColorStop(0.985, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(255,255,255,${0.08 + 0.1 * hash(i)})`; g.lineWidth = 1 + 2 * hash(i + 3); g.beginPath(); g.arc(128, 128, 40 + i * 9.5, 0, 7); g.stroke(); }
});
discMat.alphaMap = null;

function bladeGeometry(R, dir) {
  // lofted blade: cosine-spaced cambered section, chord and twist vary along the span
  const NS = 18, NC = 9, pos = [], idx = [], P = 10.9, root = 0.62;
  const ring = [];
  for (let j = 0; j <= NC; j++) ring.push(0.5 * (1 - Math.cos(Math.PI * j / NC)));
  for (let i = 0; i < NS; i++) {
    const u = i / (NS - 1), r = root + (R - root) * u;
    let c = u < 0.32 ? 1.05 + 0.5 * Math.sin((u / 0.32) * Math.PI / 2) : 1.55 - 0.78 * Math.pow((u - 0.32) / 0.68, 1.4);
    if (u > 0.86) c *= Math.sqrt(Math.max(0.02, 1 - Math.pow((u - 0.86) / 0.14, 2))) * 0.9 + 0.1;
    const th = Math.min(0.62, Math.atan(P / (2 * Math.PI * r)));
    const t = 0.24 * (1 - u) + 0.06, sweep = 0.34 * u * u - 0.08;
    const sec = [];
    for (let j = 0; j <= NC; j++) { const x = ring[j]; sec.push([x, 1]); }
    for (let j = NC - 1; j >= 1; j--) { const x = ring[j]; sec.push([x, -1]); }
    for (const [x, sgn] of sec) {
      const yt = (t / 2) * (Math.sqrt(x) * (1 - x)) / 0.385, yc = 0.045 * c * 4 * x * (1 - x);
      const a = (x - 0.5) * c + sweep * c, v = yc + sgn * yt;           // a: chord coord (LE negative), v: normal
      const z = a * Math.cos(th) + v * Math.sin(th), y = -a * Math.sin(th) + v * Math.cos(th);
      pos.push(r, y, z * dir);
    }
  }
  const NR = 2 * NC;
  for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NR; j++) {
    const a = i * NR + j, b = i * NR + (j + 1) % NR, c2 = (i + 1) * NR + j, d = (i + 1) * NR + (j + 1) % NR;
    if (dir > 0) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
  }
  const tipC = pos.length / 3; const last = (NS - 1) * NR; let cx = 0, cy = 0, cz = 0;
  for (let j = 0; j < NR; j++) { cx += pos[(last + j) * 3]; cy += pos[(last + j) * 3 + 1]; cz += pos[(last + j) * 3 + 2]; }
  pos.push(cx / NR + 0.03, cy / NR, cz / NR);
  for (let j = 0; j < NR; j++) { const a = last + j, b = last + (j + 1) % NR; if (dir > 0) idx.push(a, tipC, b); else idx.push(a, b, tipC); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function buildMotor(parent) {
  const m = new THREE.Group(); parent.add(m);
  const base = [[0, 0], [1.22, 0], [1.3, 0.06], [1.3, 0.36], [1.16, 0.46], [0.5, 0.5], [0, 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
  add(new THREE.LatheGeometry(base, 40), M.anodDark, m);
  add(new THREE.CylinderGeometry(1.08, 1.08, 0.2, 36), M.copper, m).position.y = 0.56;
  // can: open lathe with a chamfered top edge, and a cap with five spokes
  const can = [[1.33, 0.62], [1.36, 0.66], [1.36, 1.38], [1.3, 1.5], [1.22, 1.52]].map(([a, b]) => new THREE.Vector2(a, b));
  const c = add(new THREE.LatheGeometry(can, 48), M.anod, m); c.material = M.anod; c.material.side = THREE.DoubleSide;
  const inner = add(new THREE.CylinderGeometry(1.24, 1.24, 0.82, 40, 1, true), std('#2d2d30', 0.6, 0.3, { side: THREE.BackSide }), m); inner.position.y = 1.08;
  const holes = []; for (let k = 0; k < 5; k++) { const a0 = k / 5 * Math.PI * 2 + 0.2, pts = []; for (let i = 0; i <= 6; i++) { const a = a0 + 0.85 * i / 6; pts.push([Math.cos(a) * 1.0, Math.sin(a) * 1.0]); } for (let i = 6; i >= 0; i--) { const a = a0 + 0.85 * i / 6; pts.push([Math.cos(a) * 0.52, Math.sin(a) * 0.52]); } holes.push(pts); }
  const cap = add(flatGeo(circlePts(0, 0, 1.23, 48), holes, 0.14, 0.03), M.anod, m); cap.position.y = 1.46;
  for (const y of [0.86, 1.18]) add(new THREE.TorusGeometry(1.365, 0.012, 4, 60), M.anodDark, m).rotation.x = Math.PI / 2, m.children[m.children.length - 1].position.y = y;
  add(new THREE.CylinderGeometry(0.25, 0.25, 1.0, 16), M.steel, m).position.y = 1.95;
  return m;
}
const ARM_R0 = 1.4, MOTOR_R = 11.0;   // 220 mm motor-to-motor diagonal
{
  const Y_ARM = 0.22, ARM_T = 0.4, Y_TOP = Y_ARM + ARM_T + 2.0;
  // bottom plate
  add(flatGeo(rrectPts(4.0, 11.0, 0.9), [], 0.2, 0.04), [M.carbon, M.cEdge], quadBody).position.z = -0.4;
  // arms, each clamped at the centre; motor pads with 16x16 bolt pattern and a lightening slot
  const angles = [-Math.PI / 4, -3 * Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4]; // shape space (x, y=-z): FR, FL, RR, RL
  angles.forEach((a, i) => {
    const w0 = 1.7, w1 = 1.15, rp = 1.5, L = MOTOR_R;
    const out = [];
    const xs = L - Math.sqrt(rp * rp - (w1 / 2) ** 2), th1 = Math.PI - Math.asin((w1 / 2) / rp);
    out.push([ARM_R0, w0 / 2]); out.push([xs, w1 / 2]);
    for (let k = 1; k < 20; k++) { const t = th1 - (2 * th1) * k / 20; out.push([L + Math.cos(t) * rp, Math.sin(t) * rp]); }
    out.push([xs, -w1 / 2]); out.push([ARM_R0, -w0 / 2]);
    for (let k = 1; k < 10; k++) { const t = -Math.PI / 2 - Math.PI * k / 10; out.push([ARM_R0 + Math.cos(t) * w0 / 2 * 0.35, Math.sin(t) * w0 / 2]); }
    const hs = [circlePts(L, 0, 0.36, 16)];
    for (const [dx, dy] of [[0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8]]) hs.push(circlePts(L + dx * 0.95, dy * 0.95, 0.14, 10));
    const slot = []; const sx0 = ARM_R0 + 2.6, sx1 = L - 3.0, sr = 0.2;
    for (let k = 0; k <= 8; k++) { const t = Math.PI / 2 - Math.PI * k / 8; slot.push([sx1 + Math.cos(t) * sr, Math.sin(t) * sr]); }
    for (let k = 0; k <= 8; k++) { const t = -Math.PI / 2 - Math.PI * k / 8; slot.push([sx0 + Math.cos(t) * sr, Math.sin(t) * sr]); }
    hs.push(slot);
    const g = flatGeo(out.map((p) => rot2(p, a)), hs.map((h) => h.map((p) => rot2(p, a))), ARM_T, 0.05);
    add(g, [M.carbon, M.cEdge], quadBody).position.y = Y_ARM;
    const [mx, my] = rot2([L, 0], a); const mz = -my;
    const mot = buildMotor(quadBody); mot.position.set(mx, Y_ARM + ARM_T, mz);
    // three motor wires run along the arm into the stack
    const dirx = Math.cos(a), dirz = -Math.sin(a), px = -dirz, pz = dirx;
    for (let w = -1; w <= 1; w++) {
      const o = w * 0.13;
      tube([[mx - dirx * 1.3 + px * o, Y_ARM + ARM_T + 0.32, mz - dirz * 1.3 + pz * o], [mx - dirx * 2.0 + px * o, Y_ARM + ARM_T + 0.08, mz - dirz * 2.0 + pz * o],
        [dirx * 3.2 + px * o, Y_ARM + ARM_T + 0.08, dirz * 3.2 + pz * o], [dirx * 1.9 + px * o * 0.6, Y_ARM + ARM_T + 0.55, dirz * 1.9 + pz * o * 0.6]], 0.05, M.wire, quadBody, 24);
    }
    // prop: hub, three lofted blades, nut, and a blur disc for when it's spinning
    const dir = (i === 0 || i === 3) ? 1 : -1;
    const p = new THREE.Group(); p.position.set(mx, Y_ARM + ARM_T + 1.55, mz); quadBody.add(p);
    const spin = new THREE.Group(); p.add(spin);
    add(new THREE.CylinderGeometry(0.62, 0.68, 0.55, 28), bladeMat, spin).position.y = 0.3;
    const bg = bladeGeometry(6.35, dir);
    for (let b = 0; b < 3; b++) { const bl = add(bg, bladeMat, spin); bl.rotation.y = b * Math.PI * 2 / 3; bl.position.y = 0.3; }
    const nut = add(new THREE.CylinderGeometry(0.44, 0.44, 0.3, 6), M.steel, spin); nut.position.y = 0.72;
    add(new THREE.CylinderGeometry(0.36, 0.4, 0.16, 16), std('#1b3d8f', 0.5), spin).position.y = 0.94;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(6.45, 64), discMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.3; disc.renderOrder = 2; p.add(disc);
    spin.rotation.y = i * 0.9;
    props.push({ spin, dir, disc });
  });
  // stack: one AIO board on soft mounts, with MOSFETs, MCU and pads
  const pcb = add(new RoundedBoxGeometry(2.8, 0.14, 2.8, 2, 0.04), M.pcb, quadBody); pcb.position.set(0, Y_ARM + ARM_T + 0.6, 0.3);
  for (const [x, z] of [[-1.0, -0.7], [1.0, -0.7], [-1.0, 1.3], [1.0, 1.3], [-0.5, 1.3], [0.5, -0.7]]) add(new THREE.BoxGeometry(0.42, 0.1, 0.5), M.chip, quadBody).position.set(x, Y_ARM + ARM_T + 0.72, z);
  add(new THREE.BoxGeometry(0.75, 0.1, 0.75), M.chip, quadBody).position.set(0, Y_ARM + ARM_T + 0.72, 0.3);
  for (const [x, z] of [[-1.25, -0.95], [1.25, -0.95], [-1.25, 1.55], [1.25, 1.55]]) add(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 12), std('#5a3a7a', 0.7), quadBody).position.set(x, Y_ARM + ARM_T + 0.6, z);
  // standoffs (20 mm) and top plate with strap slots
  for (const [x, z] of [[-1.55, -2.9], [1.55, -2.9], [-1.55, 3.2], [1.55, 3.2]]) {
    add(new THREE.CylinderGeometry(0.24, 0.24, 2.0, 6), M.anodDark, quadBody).position.set(x, Y_ARM + ARM_T + 1.0, z);
  }
  const slots = [rrectPts(2.6, 0.36, 0.17, 0, 1.7), rrectPts(2.6, 0.36, 0.17, 0, -1.9)];
  const tp = add(flatGeo(rrectPts(3.8, 8.0, 0.8), slots, 0.2, 0.04), [M.carbon, M.cEdge], quadBody); tp.position.set(0, Y_TOP, 0.2);
  for (const [x, z] of [[-1.55, -2.9], [1.55, -2.9], [-1.55, 3.2], [1.55, 3.2]]) add(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 16), M.steel, quadBody).position.set(x, Y_TOP + 0.24, z);
  // camera cage + 19 mm camera, tilted up
  for (const sx of [-1.12, 1.12]) add(new RoundedBoxGeometry(0.16, 2.2, 2.7, 2, 0.05), M.carbon, quadBody).position.set(sx, Y_ARM + ARM_T + 1.05, -4.25);
  const camG = new THREE.Group(); camG.position.set(0, Y_ARM + ARM_T + 1.15, -4.35); camG.rotation.x = 0.44; quadBody.add(camG);
  add(new RoundedBoxGeometry(1.9, 1.9, 1.7, 3, 0.22), M.camBody, camG);
  const barrel = add(new THREE.CylinderGeometry(0.72, 0.76, 0.75, 32), M.camBody, camG); barrel.rotation.x = Math.PI / 2; barrel.position.z = -1.15;
  const hood = add(new THREE.TorusGeometry(0.66, 0.08, 8, 32), std('#2a2a2c', 0.5, 0.4), camG); hood.position.z = -1.52;
  const glassL = add(new THREE.CircleGeometry(0.58, 32), M.lens, camG); glassL.position.z = -1.5; glassL.rotation.y = Math.PI;
  const camMount = new THREE.Object3D(); camMount.position.z = -1.7; camG.add(camMount);
  quad.userData.camMount = camMount; quad.userData.lens = camG;
  // battery: 4S 650 mAh pack on a grip pad, strap, balance lead, XT30
  const label = canvasTex(512, 256, (g) => {
    g.fillStyle = '#2a2c30'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#3a3d42'; g.fillRect(0, 0, 512, 60);
    g.fillStyle = '#ff5a24'; g.fillRect(0, 60, 512, 10);
    g.fillStyle = '#e9e6df'; g.font = '600 48px Geist, sans-serif'; g.fillText('650 mAh', 122, 150);
    g.font = '500 28px "Geist Mono", monospace'; g.fillStyle = '#eae6db'; g.fillText('4S · 14.8 V', 133, 200);
  });
  const batt = add(new RoundedBoxGeometry(3.15, 2.35, 5.7, 4, 0.32), new THREE.MeshPhysicalMaterial({ map: label, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 }), quadBody);
  batt.position.set(0, Y_TOP + 0.2 + 0.14 + 1.18, 0.45);
  add(new RoundedBoxGeometry(3.0, 0.14, 5.0, 2, 0.05), M.rubber, quadBody).position.set(0, Y_TOP + 0.27, 0.45);
  for (const z of [-1.9, 1.7]) {
    const st = add(new RoundedBoxGeometry(3.42, 2.62, 0.95, 2, 0.12), std('#1a1a1b', 0.92), quadBody); st.position.set(0, Y_TOP + 1.38, z + 0.2);
    st.scale.set(1, 1, 1);
  }
  add(new RoundedBoxGeometry(0.5, 1.0, 1.1, 2, 0.08), M.steel, quadBody).position.set(1.75, Y_TOP + 1.4, 1.9);
  // battery lead → XT30 pair ← pigtail from the board, capacitor on the pigtail
  const by = Y_TOP + 1.2, bz = 0.45 + 2.85;
  tube([[0.45, by + 0.3, bz - 0.2], [0.5, by + 0.4, bz + 0.6], [0.7, by - 0.4, bz + 1.4], [0.75, Y_TOP - 0.3, bz + 1.6]], 0.085, M.silRed, quadBody, 30);
  tube([[0.0, by + 0.3, bz - 0.2], [0.1, by + 0.45, bz + 0.65], [0.35, by - 0.35, bz + 1.45], [0.4, Y_TOP - 0.3, bz + 1.65]], 0.085, M.silBlk, quadBody, 30);
  const xtG = new THREE.Group(); xtG.position.set(0.58, Y_TOP - 0.95, bz + 1.6); xtG.rotation.set(0.15, 0.25, 0); quadBody.add(xtG);
  const xtShape = [[-0.51, -0.26], [0.51, -0.26], [0.51, 0.1], [0.35, 0.26], [-0.35, 0.26], [-0.51, 0.1]];
  const xtGeo = (len) => flatGeo(xtShape, [], len, 0.03);
  add(xtGeo(0.75), M.xt, xtG).position.y = 0.0;
  add(xtGeo(0.8), M.xt2, xtG).position.y = -0.78;
  for (const x of [-0.25, 0.25]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), M.gold, xtG).position.set(x, -0.84, 0);
  tube([[0.4, -0.85, 0], [0.4, -1.4, -0.2], [0.2, -1.7, -1.4], [0.2, -1.4, -2.6]], 0.08, M.silRed, xtG, 24);
  tube([[-0.2, -0.85, 0], [-0.2, -1.4, -0.2], [-0.3, -1.75, -1.3], [-0.2, -1.45, -2.6]], 0.08, M.silBlk, xtG, 24);
  const cap = add(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 20), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#141416'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#9a9a9e'; g.fillRect(0, 0, 18, 128); }), roughness: 0.5 }) , quadBody);
  cap.rotation.x = Math.PI / 2; cap.rotation.z = 0.2; cap.position.set(-0.95, Y_ARM + ARM_T + 0.55, 4.6);
  add(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 20), M.steel, quadBody).position.set(-0.95, Y_ARM + ARM_T + 0.55, 5.27), quadBody.children[quadBody.children.length - 1].rotation.x = Math.PI / 2;
  // balance lead tucked under the strap
  for (let k = 0; k < 5; k++) tube([[-0.9 + k * 0.1, by + 0.6, bz - 0.1], [-1.0 + k * 0.1, by + 1.2, bz + 0.4], [-1.1 + k * 0.1, by + 1.25, bz - 0.8]], 0.03, k === 4 ? M.silRed : std('#e8e8e2', 0.6), quadBody, 12);
  add(new RoundedBoxGeometry(0.75, 0.42, 0.62, 2, 0.06), std('#f0eee6', 0.55), quadBody).position.set(-0.8, by + 1.32, bz - 1.0);
  // video antenna in a TPU mount at the back; receiver dipole on the rear arm
  const am = add(new RoundedBoxGeometry(3.5, 0.9, 0.8, 2, 0.2), M.tpu, quadBody); am.position.set(0, Y_ARM + ARM_T + 1.6, 3.9);
  const ant = add(new THREE.CylinderGeometry(0.11, 0.11, 4.4, 10), M.camBody, quadBody); ant.position.set(0, Y_ARM + ARM_T + 3.2, 5.1); ant.rotation.x = 0.7;
  const antC = add(new THREE.CapsuleGeometry(0.32, 1.0, 4, 14), M.camBody, quadBody); antC.position.set(0, Y_ARM + ARM_T + 4.9, 6.55); antC.rotation.x = 0.7;
  tube([[-3.0, Y_ARM + ARM_T + 0.1, 3.0], [-3.8, Y_ARM + ARM_T + 0.6, 4.2], [-4.4, Y_ARM + ARM_T + 0.9, 5.2]], 0.04, M.wire, quadBody, 10);
  tube([[-3.0, Y_ARM + ARM_T + 0.1, 3.0], [-2.4, Y_ARM + ARM_T + 0.6, 4.4], [-1.9, Y_ARM + ARM_T + 0.9, 5.4]], 0.04, M.wire, quadBody, 10);
  quad.userData.pts = {
    cam: V(0, Y_ARM + ARM_T + 1.4, -5.6), prop: V(rot2([MOTOR_R, 0], -Math.PI / 4)[0] + 2.5, Y_ARM + ARM_T + 1.9, -rot2([MOTOR_R, 0], -Math.PI / 4)[1] - 2.5),
    frame: V(-6.4, Y_ARM + 0.3, 6.4), batt: V(0, Y_TOP + 2.5, 0.4),
  };
}
quad.traverse((o) => { if (o.isMesh && o.material === discMat) { o.castShadow = false; } });
quad.traverse((o) => { if (o.isMesh && o.material === discMat) { o.castShadow = false; } });
export { quad, quadBody, props, bladeMat, discMat, MOTOR_R };
