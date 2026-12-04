// A phone running the QBikes app, on a small desk stand. cm; the screen faces +z, the phone stands upright on y=0.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, blob, V } from './kit.js';

const PW = 7.15, PH = 14.7, PD = 0.82;
export function buildPhone(role) {
  const g = new THREE.Group();
  // stand: a bent sheet of matte white aluminium
  const st = new THREE.Group(); g.add(st);
  const SM = std('#e9e7e2', 0.5, 0.2);
  add(new RoundedBoxGeometry(8.6, 0.5, 9.4, 2, 0.2), SM, st).position.set(0, 0.25, -2.6);
  const back = add(new RoundedBoxGeometry(6.8, 10.5, 0.5, 2, 0.2), SM, st); back.position.set(0, 5.0, -6.2); back.rotation.x = -0.32;
  const lip = add(new RoundedBoxGeometry(8.6, 1.3, 0.5, 2, 0.2), SM, st); lip.position.set(0, 0.9, 1.2);
  // phone, leaning back on the stand
  const ph = new THREE.Group(); ph.position.set(0, 1.0, 0.4); ph.rotation.x = -0.3; g.add(ph);
  const body = flatGeo(rrectPts(PW, PH, 1.05, 0, 0, 10), [], PD, 0.22, 24); body.rotateX(Math.PI / 2); body.translate(0, PH / 2, -PD / 2);
  add(body, M.phoneFrame, ph);
  const glass = flatGeo(rrectPts(PW - 0.12, PH - 0.12, 0.98, 0, 0, 10), [], 0.06, 0.02, 24); glass.rotateX(Math.PI / 2); glass.translate(0, PH / 2, PD / 2 - 0.02);
  add(glass, M.glassBlack, ph);
  // screen: a canvas the app draws into
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 1260;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(rrectPts(PW - 0.6, PH - 0.6, 0.78, 0, 0, 10).map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  { const uv = scr.geometry.attributes.uv, p = scr.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / (PW - 0.6) + 0.5, p.getY(i) / (PH - 0.6) + 0.5); }
  scr.position.set(0, PH / 2, PD / 2 + 0.05); ph.add(scr);
  // side buttons, camera bump
  for (const [y, h] of [[10.6, 1.6], [8.4, 1.4]]) add(new RoundedBoxGeometry(0.25, h, 0.36, 1, 0.1), M.phoneFrame, ph).position.set(-PW / 2 - 0.05, y, 0);
  add(new RoundedBoxGeometry(3.2, 3.2, 0.3, 2, 0.6), M.phoneFrame, ph).position.set(-1.6, PH - 2.4, -PD / 2 - 0.1);
  blob(16, 16, g, 0.03, 0.7);
  g.userData = { ph, scr, cv, tex, role, state: '', screenAt: (x, y) => V((x - 0.5) * (PW - 0.6), PH / 2 + (0.5 - y) * (PH - 0.6), PD / 2 + 0.06) };
  drawPhone(g, { stage: 0 });
  return g;
}

// stage: owner (A): 0 idle, 1 sending, 2 sent.  rider (B): 0 waiting, 1 key received, 2 tapped (unlocking), 3 unlocked.
const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
function rr(x, X, y, w, h, r) { x.beginPath(); x.roundRect(X, y, w, h, r); }
function keyGlyph(x, cx, cy, s, col) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.strokeStyle = col; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.arc(-22, 0, 15, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(-7, 0); x.lineTo(30, 0); x.moveTo(20, 0); x.lineTo(20, 13); x.moveTo(30, 0); x.lineTo(30, 10); x.stroke(); x.restore();
}
function lockGlyph(x, cx, cy, s, col, open) {
  x.save(); x.translate(cx, cy); x.scale(s, s); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 8; x.lineCap = 'round';
  rr(x, -26, -6, 52, 40, 8); x.fill();
  x.beginPath(); x.moveTo(-15, -6); x.lineTo(-15, -20 - open * 12); x.arc(0, -20 - open * 12, 15, Math.PI, 0); x.lineTo(15, open ? -20 - open * 12 + 6 : -6); x.stroke(); x.restore();
}
export function drawPhone(g, st) {
  const d = g.userData, key = d.role + JSON.stringify(st);
  if (key === d.state) return; d.state = key;
  const x = d.cv.getContext('2d'), W = d.cv.width, H = d.cv.height;
  x.fillStyle = '#f6f5f2'; x.fillRect(0, 0, W, H);
  // status bar
  x.fillStyle = '#161616'; x.font = F(600, 30); x.fillText('9:41', 52, 70);
  x.fillRect(W - 104, 50, 46, 22); x.fillRect(W - 56, 56, 5, 10);
  // app bar
  x.font = FM(500, 25); x.fillStyle = '#8c8984'; x.fillText('QBIKES', 52, 150);
  x.font = F(500, 52); x.fillStyle = '#161616';
  if (d.role === 'A') {
    x.fillText('Share my bike', 52, 222);
    x.font = F(400, 30); x.fillStyle = '#55534f'; x.fillText('Green commuter · parked', 52, 270);
    // bike card
    rr(x, 40, 310, W - 80, 300, 28); x.fillStyle = '#e8e5df'; x.fill();
    x.strokeStyle = '#161616'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.arc(185, 500, 62, 0, 7); x.stroke(); x.beginPath(); x.arc(415, 500, 62, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(185, 500); x.lineTo(258, 410); x.lineTo(380, 410); x.lineTo(415, 500); x.moveTo(258, 410); x.lineTo(300, 500); x.lineTo(380, 410); x.moveTo(245, 392); x.lineTo(280, 392); x.moveTo(370, 395); x.lineTo(392, 380); x.stroke();
    x.fillStyle = '#ff4a26'; rr(x, 155, 445, 40, 30, 7); x.fill();
    // recipient
    x.font = FM(500, 24); x.fillStyle = '#8c8984'; x.fillText('SEND A KEY TO', 52, 680);
    rr(x, 40, 704, W - 80, 120, 24); x.fillStyle = '#ffffff'; x.fill(); x.strokeStyle = '#d6d2ca'; x.lineWidth = 2; x.stroke();
    x.fillStyle = '#c9c4bb'; x.beginPath(); x.arc(112, 764, 36, 0, 7); x.fill();
    x.fillStyle = '#161616'; x.font = F(500, 34); x.fillText('Rider', 170, 756); x.font = F(400, 26); x.fillStyle = '#55534f'; x.fillText('today, 2 hours', 170, 796);
    // button
    const sent = st.stage >= 2, sending = st.stage === 1;
    rr(x, 40, 1040, W - 80, 128, 64); x.fillStyle = sent ? '#e8e5df' : '#161616'; x.fill();
    x.fillStyle = sent ? '#161616' : '#f6f5f2'; x.font = F(500, 38); x.textAlign = 'center';
    x.fillText(sent ? 'Key sent ✓' : sending ? 'Sending…' : 'Send key', W / 2, 1118); x.textAlign = 'left';
    if (!sent) keyGlyph(x, 128, 1104, 0.75, '#f6f5f2');
  } else {
    const s = st.stage;
    x.fillText(s >= 3 ? 'Unlocked' : s >= 1 ? 'You have a key' : 'Waiting for a key', 52, 222);
    x.font = F(400, 30); x.fillStyle = '#55534f'; x.fillText(s >= 1 ? 'From the owner · valid 2 hours' : 'Ask the owner to share', 52, 270);
    // big lock
    const cx = W / 2, cy = 560;
    x.fillStyle = s >= 3 ? '#e2f4e6' : '#ebe8e2'; x.beginPath(); x.arc(cx, cy, 190, 0, 7); x.fill();
    if (s === 2) { x.strokeStyle = 'rgba(22,22,22,.18)'; x.lineWidth = 6; for (const r of [210, 238]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); } }
    lockGlyph(x, cx, cy + 10, 2.2, s >= 3 ? '#1f9d4c' : s >= 1 ? '#161616' : '#b8b3aa', s >= 3 ? 1 : 0);
    x.font = FM(500, 24); x.fillStyle = '#8c8984'; x.textAlign = 'center';
    x.fillText(s >= 3 ? 'LOCK OPEN · RIDE SAFE' : s === 2 ? 'BLUETOOTH · UNLOCKING' : s === 1 ? 'BIKE NEARBY · BLUETOOTH' : 'NO KEY YET', cx, 860);
    rr(x, 40, 1040, W - 80, 128, 64); x.fillStyle = s >= 1 && s < 3 ? '#161616' : '#e8e5df'; x.fill();
    x.fillStyle = s >= 1 && s < 3 ? '#f6f5f2' : '#9a968f'; x.font = F(500, 38);
    x.fillText(s >= 3 ? 'End ride' : s === 2 ? 'Unlocking…' : 'Tap to unlock', cx, 1118); x.textAlign = 'left';
    if (s === 2) { x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.arc(cx, 1104, 70, 0, 7); x.fill(); }
  }
  // home indicator
  x.fillStyle = '#161616'; rr(x, W / 2 - 90, H - 34, 180, 9, 5); x.fill();
  d.tex.needsUpdate = true;
}
