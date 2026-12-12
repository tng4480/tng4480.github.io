// The software desk: a lacquered desk in the studio holding the Anima tablet (and a ghost of the old pipeline), a stethoscope,
// the Ergoflow router board with its model blocks, request cards and a flip calendar, and the tldr page.
// cm. Desk-local: x along the desk (left → right seen from the front), y up, z towards the viewer; the top is at y = DESK.H.
// Built lazily the first time the scroll comes near, so the hardware half doesn't pay for it.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, tube, blob, canvasTex, V, hash, clamp, lin, sm, mix, eio, eout, brushed, lathe } from './kit.js';

export const DESK = { L: 330, D: 80, H: 74 };
const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
const INK = '#161616', INK2 = '#55534f', INK3 = '#8c8984', SIG = '#ff4a26';
function rr(x, X, y, w, h, r) { x.beginPath(); x.roundRect(X, y, w, h, r); }
function liveTex(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return { cv, tex }; }
// a flat rounded-rect face with 0..1 UVs across it
function faceGeo(w, h, r) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(rrectPts(w, h, r, 0, 0, 8).map(([x, y]) => new THREE.Vector2(x, y))));
  const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

// ------------------------------------------------------------------ materials
// the top is lacquered in a pale shade of the backdrop (its colour is set with the sweep, in look.js), with a faint
// orange-peel in the lacquer so it reads as a painted surface rather than plastic
const peel = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 128 + (hash(i * 1.7) - 0.5) * 70; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.beginPath(); g.arc(hash(i * 3.1) * w, hash(i * 5.3) * h, 2 + hash(i * 7.7) * 6, 0, 7); g.fill(); }
}, false);
peel.wrapS = peel.wrapT = THREE.RepeatWrapping; peel.repeat.set(6, 1.5);
const MM = {
  top: new THREE.MeshPhysicalMaterial({ color: '#e4eef6', roughness: 0.5, roughnessMap: peel, clearcoat: 0.55, clearcoatRoughness: 0.32, envMapIntensity: 0.7 }),
  steel: std('#2a2b2e', 0.46, 0.6),
  tabAlu: std('#cdd0d4', 0.3, 1),
  standAlu: std('#d5d7da', 0.36, 1),
  board: new THREE.MeshPhysicalMaterial({ color: '#f2f0eb', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
  groove: std('#d0ccc4', 0.75),
  rail: std('#3a3b3f', 0.4, 0.5),
  block: new THREE.MeshPhysicalMaterial({ color: '#2b2c30', roughness: 0.36, metalness: 0.75, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
  slot: std('#0c0c0d', 0.8),
  card: std('#fbfaf7', 0.62),
  calBoard: std('#d4d0c8', 0.85),
  paper: std('#faf8f3', 0.88),
  ghost: std('#b9bcc0', 0.42, 0.85),   // the old pipeline's tablet: an older, duller device, solid (not a glass ghost)
};

// ------------------------------------------------------------------ desk
function buildDesk(root) {
  const g = new THREE.Group(); root.add(g);
  add(new RoundedBoxGeometry(DESK.L, 3.4, DESK.D, 4, 1.4), MM.top, g).position.set(DESK.L / 2, DESK.H - 1.7, 0);
  const lx = [12, DESK.L - 12], lz = [-DESK.D / 2 + 12, DESK.D / 2 - 12], hh = DESK.H - 3.4;
  for (const x of lx) for (const z of lz) add(new RoundedBoxGeometry(3.6, hh, 3.6, 2, 0.6), MM.steel, g).position.set(x, hh / 2, z);
  for (const z of lz) add(new RoundedBoxGeometry(DESK.L - 24, 5, 2, 2, 0.5), MM.steel, g).position.set(DESK.L / 2, hh - 2.5, z);
  for (const x of lx) { add(new RoundedBoxGeometry(2, 5, DESK.D - 24, 2, 0.5), MM.steel, g).position.set(x, hh - 2.5, 0); add(new RoundedBoxGeometry(2, 2.4, DESK.D - 24, 2, 0.5), MM.steel, g).position.set(x, 12, 0); }
  for (const x of lx) for (const z of lz) add(new THREE.CylinderGeometry(2.4, 2.6, 0.8, 20), M.rubber, g).position.set(x, 0.4, z);
  blob(DESK.L + 70, DESK.D + 70, g, 0.22, 0.5);   // above the road surface (0.08–0.13), so it never z-fights with it from far away
  return g;
}

// the tablet's screen: the app canvas, and (during the handover from Melete) the meter feed, wiped away top to bottom
function screenMat(tex) {
  return new THREE.ShaderMaterial({
    uniforms: { app: { value: tex }, feed: { value: null }, feedOn: { value: 0 }, off: { value: 0 }, wipe: { value: 1 }, time: { value: 0 }, expo: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D app, feed; uniform float feedOn, off, wipe, time, expo; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
      vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
      void main(){
        vec3 col = srgb(texture2D(app, vUv).rgb);
        if (feedOn > 0.5) {
          vec2 px = vec2(320.0, 200.0), su = (floor(vUv * px) + 0.5) / px;
          vec3 f = aces(texture2D(feed, su).rgb * expo * 0.95);
          f = mix(f, f * vec3(1.04, 1.02, 0.86), 0.9); f = (f - 0.5) * 1.12 + 0.5; f = max(f, 0.0); f += vec3(0.085, 0.08, 0.07) * pow(1.0 - min(f, 1.0), vec3(4.0));   // a sensor's black level: the meter's dark index housing never crushes to a flat black band
          f += (h(vUv * vec2(1374.0, 960.0) + fract(time * 7.13) * 91.0) - 0.5) * 0.07;
          vec2 c = vUv - 0.5; f *= 1.0 - dot(c, c) * 1.3;
          f = srgb(clamp(f, 0.0, 1.0));
          // the wipe runs down the screen with a soft edge and a faint warm line at its front
          float y = 1.0 - vUv.y, fr = wipe * 1.16 - 0.08;
          float m = smoothstep(fr - 0.06, fr + 0.02, y);
          col = mix(col, f, m);
          col += vec3(1.0, 0.42, 0.25) * 0.22 * (1.0 - smoothstep(0.0, 0.025, abs(y - fr))) * step(0.001, wipe) * step(wipe, 0.999);
        }
        col = mix(col, vec3(0.035, 0.036, 0.04), off);
        gl_FragColor = vec4(col, 1.0);
      }`,
    toneMapped: false,
  });
}

// ------------------------------------------------------------------ tablet on an aluminium stand (landscape; the screen faces +z)
export const TAB = { W: 24.8, H: 17.9, D: 0.63, SW: 22.9, SH: 16.0, TILT: -0.3 };
function buildTablet(ghost) {
  const g = new THREE.Group();
  const bodyM = ghost ? MM.ghost : MM.tabAlu, standM = ghost ? MM.ghost : MM.standAlu, o = { cast: !ghost, recv: !ghost };
  // stand: a base plate, a spine the tablet leans on, a lip in front of its lower edge
  add(new RoundedBoxGeometry(20, 1.0, 10, 3, 0.45), standM, g, o).position.set(0, 0.5, -2.2);
  const sp = add(new RoundedBoxGeometry(11, 13.5, 0.7, 3, 0.3), standM, g, o); sp.position.set(0, 7.0, -2.1); sp.rotation.x = TAB.TILT;
  add(new RoundedBoxGeometry(21, 1.5, 0.8, 2, 0.35), standM, g, o).position.set(0, 1.5, 2.25);
  for (const x of [-8.5, 8.5]) add(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 16), ghost ? MM.ghost : M.rubber, g, o).position.set(x, 0.06, 0.5);
  const tb = new THREE.Group(); tb.position.set(0, 1.05, 1.1); tb.rotation.x = TAB.TILT; g.add(tb);
  const body = flatGeo(rrectPts(TAB.W, TAB.H, 1.85, 0, 0, 10), [], TAB.D, 0.24, 24); body.rotateX(Math.PI / 2); body.translate(0, TAB.H / 2, -TAB.D / 2);
  add(body, bodyM, tb, o);
  {
    const glass = flatGeo(rrectPts(TAB.W - 0.14, TAB.H - 0.14, 1.78, 0, 0, 10), [], 0.06, 0.02, 24); glass.rotateX(Math.PI / 2); glass.translate(0, TAB.H / 2, TAB.D / 2 - 0.02);
    add(glass, M.glassBlack, tb);
    const camDot = add(new THREE.CircleGeometry(0.2, 20), M.lens, tb, { cast: false }); camDot.position.set(0, TAB.H - 0.47, TAB.D / 2 + 0.05);
    add(new RoundedBoxGeometry(0.3, 2.4, 0.4, 1, 0.12), MM.tabAlu, tb).position.set(TAB.W / 2 - 3, TAB.H + 0.05, 0);
    add(new RoundedBoxGeometry(2.6, 0.3, 0.4, 1, 0.12), MM.tabAlu, tb).position.set(-TAB.W / 2 + 4, TAB.H + 0.05, 0);
    const cb = add(new RoundedBoxGeometry(2.8, 2.8, 0.25, 2, 0.6), MM.tabAlu, tb); cb.position.set(-TAB.W / 2 + 2.2, TAB.H - 2.2, -TAB.D / 2 - 0.08);
  }
  const { cv, tex } = liveTex(1374, 960);
  const scrM = ghost ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : screenMat(tex);
  const scr = new THREE.Mesh(faceGeo(TAB.SW, TAB.SH, 0.9), scrM); scr.position.set(0, TAB.H / 2, TAB.D / 2 + 0.05); tb.add(scr);
  if (!ghost) blob(30, 20, g, 0.04, 0.55);
  g.userData = { tb, scr, scrM, cv, tex, state: '', ghost, screenAt: (x, y) => V((x - 0.5) * TAB.SW, TAB.H / 2 + (0.5 - y) * TAB.SH, TAB.D / 2 + 0.07) };
  return g;
}

// the scribe app. st: { rec 0..1 (recording time), col 0..1 (recording → note layout), note 0..1, codes 0..1, agent 0..1, ticket 0..1, ready, prog (ghost) }
const NOTE = [
  ['Complaint', ['Sore throat and mild cough,', '3 days. No fever.']],
  ['Exam', ['Tonsils red, no exudate.', 'Chest clear.']],
  ['Plan', ['Fluids and paracetamol.', 'Review if worse.']],
];
export const CODES = [['J02.9', 'Acute pharyngitis'], ['R07.0', 'Pain in throat'], ['R05', 'Cough']];
const SOURCES = [[1, 0, 'Tonsils red'], [0, 0, 'Sore throat'], [0, 0, 'cough']];   // the words in the note each code is lifted from
const TL_ = { noteX: 64, noteY: 340, rowH: 168, lineH: 60, fs: 50, cardX: 812, cardY: 300, cardW: 498, cardH: 470, chipH: 108, agentY: 838, agentH: 84 };
export const TICKET = { cy: 0.715, scale: 0.5 };   // where the agent's printed request sits on the screen (y, 0..1), at 0.6 of the real card's size
const voice = (j) => { // a synthetic speech envelope: syllables, words, pauses, two speakers taking turns
  const turn = Math.floor(j / 34), inTurn = j - turn * 34;
  const pause = inTurn > 29 ? 0.06 : 1;
  const a = (0.22 + 0.78 * Math.abs(Math.sin(j * 0.61) * Math.sin(j * 0.17 + turn))) * (0.45 + 0.55 * hash(j * 1.31)) * pause;
  return { a: Math.max(0.05, a), spk: turn % 2 };
};
const ease = (t) => sm(clamp(t));
export function drawTablet(g, st) {
  const d = g.userData, gh = d.ghost;
  const q = (v, n) => Math.round(clamp(v) * n) / n;
  const key = [q(st.rec, 400), q(st.col, 40), q(st.note, 160), q(st.codes, 200), q(st.agent, 120), q(st.ticket || 0, 120), st.ready ? 1 : 0, gh ? q(st.prog || 0, 100) : 0, gh ? q(st.note, 100) : 0].join();
  if (key === d.state) return; d.state = key;
  const x = d.cv.getContext('2d'), W = d.cv.width, H = d.cv.height;
  const ink = gh ? '#7d7b77' : INK, ink2 = gh ? '#9b9893' : INK2, ink3 = gh ? '#b3b0aa' : INK3, bg = gh ? '#e9e7e2' : '#f6f5f2', card = gh ? '#dedbd5' : '#ebe8e2';
  x.globalAlpha = 1; x.shadowColor = 'transparent';
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  // status bar
  x.fillStyle = ink; x.font = F(600, 30); x.fillText('9:41', 46, 52);
  x.fillRect(W - 96, 32, 40, 20); x.fillRect(W - 54, 37, 4, 10);
  if (gh) {   // the old pipeline: the same visit, still being transcribed. A plain, older screen: a progress bar and a transcript that grows
    const p = st.prog || 0, writing = p >= 1;
    x.font = FM(500, 26); x.fillStyle = ink3; x.fillText('OLD PIPELINE', 64, 114);
    x.font = F(500, 58); x.fillStyle = ink; x.fillText(writing ? 'Writing note…' : 'Transcribing…', 64, 182);
    x.textAlign = 'right'; x.font = FM(500, 40); x.fillStyle = ink2; x.fillText(`${Math.round((writing ? clamp(st.note) : p) * 100)}%`, W - 64, 180); x.textAlign = 'left';
    rr(x, 64, 220, W - 128, 18, 9); x.fillStyle = '#cfccc6'; x.fill();
    rr(x, 64, 220, Math.max(18, (W - 128) * (writing ? clamp(st.note) : p)), 18, 9); x.fillStyle = '#8f8c86'; x.fill();
    const lines = Math.floor(clamp(p) * 9);
    for (let i = 0; i < lines; i++) { rr(x, 64, 300 + i * 62, (W - 128) * (0.55 + 0.4 * hash(i * 7.7)), 24, 12); x.fillStyle = '#d8d5cf'; x.fill(); }
    x.fillStyle = ink; rr(x, W / 2 - 110, H - 22, 220, 8, 4); x.fill();
    d.tex.needsUpdate = true; return;
  }
  // header
  x.font = FM(500, 25); x.fillStyle = ink3; x.fillText('SCRIBE  ·  SYNTHETIC CONSULTATION', 64, 114);
  x.font = F(500, 58); x.fillStyle = ink; x.fillText('Consultation', 64, 182);
  // status pill
  const recording = st.col < 0.5;
  let pill, dot;
  if (recording) { const t = 132 + Math.floor(st.rec * 260); pill = `Recording  ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; dot = SIG; }
  else if (!st.ready) { pill = 'Writing note…'; dot = INK3; }
  else { pill = 'Note ready'; dot = '#1f9d4c'; }
  x.font = F(500, 32); const pw = x.measureText(pill).width + 80;
  rr(x, W - 64 - pw, 128, pw, 64, 32); x.fillStyle = card; x.fill();
  x.fillStyle = dot; x.beginPath(); x.arc(W - 64 - pw + 34, 160, 10, 0, 7); x.fill();
  x.fillStyle = ink; x.fillText(pill, W - 64 - pw + 56, 171);
  // the waveform: big while recording, then it folds into a strip above the note
  const c = sm(st.col), y0 = mix(250, 214, c), hgt = mix(420, 62, c), n = Math.round(mix(84, 150, c));
  const shown = recording ? st.rec : 1, head = Math.floor(shown * 260);
  const bw = (W - 128) / n;
  for (let i = 0; i < n; i++) {
    const j = recording ? head - (n - 1 - i) : Math.floor(i * 260 / n);
    if (j < 0) continue;
    const v = voice(j); const h = Math.max(4, v.a * hgt * 0.92);
    x.fillStyle = v.spk ? '#b9b4ab' : INK;
    rr(x, 64 + i * bw + bw * 0.22, y0 + hgt / 2 - h / 2, bw * 0.56, h, Math.min(bw * 0.28, 6)); x.fill();
  }
  if (c < 0.98) {
    x.globalAlpha = 1 - sm(lin(c, 0, 0.4));
    x.font = FM(500, 26); x.fillStyle = INK; x.fillText('DOCTOR', 64, y0 + hgt + 58); x.fillStyle = '#b9b4ab'; x.fillText('PATIENT', 210, y0 + hgt + 58);
    x.fillStyle = INK3; x.textAlign = 'right'; x.fillText('LISTENING', W - 64, y0 + hgt + 58); x.textAlign = 'left';
    x.globalAlpha = 1;
  }
  // the note: three short rows that type themselves
  const T = TL_, noteA = sm(lin(c, 0.3, 1));
  const lineAt = (r, l) => [T.noteX, T.noteY + r * T.rowH + 50 + l * T.lineH];
  if (c > 0.02) {
    x.globalAlpha = noteA;
    const total = NOTE.reduce((a, [, ls]) => a + ls.join('').length, 0);
    let chars = Math.floor(st.note * total);
    // highlights under the words each code is taken from (drawn under the text)
    SOURCES.forEach(([r, l, w], i) => {
      const h = ease((st.codes - (0.2 + i * 0.22)) / 0.08); if (h <= 0) return;
      x.font = F(400, T.fs); const line = NOTE[r][1][l], at = line.indexOf(w), [lx, ly] = lineAt(r, l);
      const px = lx + x.measureText(line.slice(0, at)).width, ww = x.measureText(w).width;
      rr(x, px - 6, ly - 38, (ww + 12) * h, 52, 8); x.fillStyle = '#ffe3d8'; x.fill();
    });
    NOTE.forEach(([k, lines], r) => {
      x.font = FM(500, 25); x.fillStyle = ink3; x.fillText(k.toUpperCase(), T.noteX, T.noteY + r * T.rowH);
      lines.forEach((t, l) => {
        const nn = clamp(chars, 0, t.length); chars -= t.length;
        const [lx, ly] = lineAt(r, l);
        x.font = F(400, T.fs); x.fillStyle = ink; x.fillText(t.slice(0, nn), lx, ly);
        if (nn > 0 && nn < t.length) { const tw = x.measureText(t.slice(0, nn)).width; x.fillStyle = SIG; x.fillRect(lx + tw + 4, ly - 36, 3, 44); }
      });
    });
    x.globalAlpha = 1;
  }
  // the codes card grows out of the note's right edge; each code is lifted out of the note and slotted into it
  const cg = ease(st.codes / 0.22);
  if (cg > 0 && c > 0.5) {
    const cw = T.cardW * cg, ch = mix(T.cardH * 0.55, T.cardH, ease(st.codes / 0.3));
    x.globalAlpha = noteA * sm(lin(cg, 0, 0.35));
    rr(x, T.cardX, T.cardY + (T.cardH - ch) / 2, cw, ch, 24); x.fillStyle = card; x.fill();
    x.globalAlpha = noteA * ease((st.codes - 0.12) / 0.12);
    x.font = FM(500, 25); x.fillStyle = ink3; x.fillText('CLINICAL CODES', T.cardX + 28, T.cardY + 52);
    x.globalAlpha = 1;
    CODES.forEach(([code, name], i) => {
      const t0 = 0.2 + i * 0.22, k = clamp((st.codes - t0 - 0.06) / 0.2); if (k <= 0) return;
      const [r, l, w] = SOURCES[i]; x.font = F(400, T.fs);
      const line = NOTE[r][1][l], at = line.indexOf(w), [lx, ly] = lineAt(r, l);
      const sx = lx + x.measureText(line.slice(0, at)).width - 6, sw = x.measureText(w).width + 12, sy = ly - 38, sh = 52;
      const dx = T.cardX + 22, dy = T.cardY + 78 + i * (T.chipH + 16), dw = T.cardW - 44, dh = T.chipH;
      const e = eio(k), lift = Math.sin(Math.PI * e);
      // settle: a small overshoot as it seats
      const seat = k > 0.8 ? 1 + 0.035 * Math.sin(Math.PI * lin(k, 0.8, 1)) : 1;
      const cx0 = sx + sw / 2, cy0 = sy + sh / 2, cx1 = dx + dw / 2, cy1 = dy + dh / 2;
      const cx = mix(cx0, cx1, e), cy = mix(cy0, cy1, e) - 70 * lift, ww = mix(sw, dw, ease((k - 0.15) / 0.6)) * seat, hh = mix(sh, dh, ease((k - 0.15) / 0.6)) * seat;
      x.save();
      x.shadowColor = `rgba(40,30,20,${0.22 * lift})`; x.shadowBlur = 30 * lift; x.shadowOffsetY = 14 * lift;
      rr(x, cx - ww / 2, cy - hh / 2, ww, hh, mix(8, 18, e));
      x.fillStyle = k < 0.5 ? '#ffe3d8' : '#fbfaf7'; if (k >= 0.35 && k < 0.65) x.fillStyle = `rgb(${Math.round(mix(255, 251, (k - 0.35) / 0.3))},${Math.round(mix(227, 250, (k - 0.35) / 0.3))},${Math.round(mix(216, 247, (k - 0.35) / 0.3))})`;
      x.fill(); x.restore();
      x.save(); x.beginPath(); x.rect(cx - ww / 2, cy - hh / 2, ww, hh); x.clip();
      const tA = 1 - ease((k - 0.3) / 0.2), cA = ease((k - 0.45) / 0.25);
      if (tA > 0) { x.globalAlpha = tA; x.font = F(400, T.fs); x.fillStyle = INK; x.fillText(w, cx - ww / 2 + 6, cy + 14); }
      if (cA > 0) { x.globalAlpha = cA; x.font = FM(600, 40); x.fillStyle = INK; x.fillText(code, cx - ww / 2 + 26, cy + 14); x.font = F(400, 34); x.fillStyle = INK2; x.fillText(name, cx - ww / 2 + 172, cy + 13); }
      x.restore(); x.globalAlpha = 1;
    });
  }
  // the agent row unfolds from the bottom; then the request it makes prints out of it
  if (st.agent > 0) {
    const a = ease(st.agent / 0.3), wA = ease((st.agent - 0.05) / 0.3);
    const ah = T.agentH * a, ay = T.agentY + (T.agentH - ah), aw = mix(T.agentH, W - 128, wA);
    // the ticket: drawn under the row and clipped above it, so it slides out of the row like a printed slip
    const tk = st.ticket || 0;
    if (tk > 0 && d.ticketCv) {
      const tw = CARD.W * TICKET.scale / TAB.SW * W, th = tw * CARD.H / CARD.W;
      const cy = mix(T.agentY + T.agentH / 2 + th / 2, TICKET.cy * H, eout(clamp(tk)));
      x.save(); x.beginPath(); x.rect(0, 0, W, T.agentY + 4); x.clip();
      x.shadowColor = 'rgba(40,30,20,.2)'; x.shadowBlur = 26; x.shadowOffsetY = 10;
      rr(x, W / 2 - tw / 2, cy - th / 2, tw, th, 6); x.fillStyle = '#fbfaf7'; x.fill();
      x.shadowColor = 'transparent';
      x.drawImage(d.ticketCv, W / 2 - tw / 2, cy - th / 2, tw, th);
      x.restore();
    }
    x.globalAlpha = 1;
    rr(x, 64, ay, aw, ah, ah / 2); x.fillStyle = INK; x.fill();
    const tA = ease((st.agent - 0.22) / 0.14);
    if (tA > 0 && ah > 40) {
      x.save(); x.beginPath(); x.rect(64, ay, aw, ah); x.clip();
      const cx = 116, cy = ay + ah / 2, ang = st.agent * Math.PI * 5;
      x.globalAlpha = tA; x.strokeStyle = '#f6f5f2'; x.lineWidth = 5; x.lineCap = 'round';
      x.beginPath(); x.arc(cx, cy, 19, ang, ang + Math.PI * 1.5); x.stroke();
      const ex = cx + Math.cos(ang + Math.PI * 1.5) * 19, ey = cy + Math.sin(ang + Math.PI * 1.5) * 19, ta = ang + Math.PI * 1.5 + Math.PI / 2;
      x.fillStyle = '#f6f5f2'; x.beginPath(); x.moveTo(ex + Math.cos(ta) * 10, ey + Math.sin(ta) * 10); x.lineTo(ex + Math.cos(ta - 2.3) * 10, ey + Math.sin(ta - 2.3) * 10); x.lineTo(ex + Math.cos(ta + 2.3) * 10, ey + Math.sin(ta + 2.3) * 10); x.fill();
      x.font = F(500, 34); x.fillStyle = '#f6f5f2'; x.fillText('Agent', 158, cy + 12);
      const sw = ease((st.agent - 0.5) / 0.12);
      x.font = F(400, 34);
      x.globalAlpha = tA * (1 - sw) * 0.72; x.fillStyle = '#f6f5f2'; x.fillText('checking the codes against the note…', 262, cy + 12 - 10 * sw);
      x.globalAlpha = tA * sw * 0.72; x.fillText('asking a model', 262, cy + 12 + 10 * (1 - sw));
      x.restore(); x.globalAlpha = 1;
    }
  }
  // home indicator
  x.fillStyle = ink; rr(x, W / 2 - 110, H - 22, 220, 8, 4); x.fill();
  d.tex.needsUpdate = true;
}

// ------------------------------------------------------------------ stethoscope lying on the desk (group origin on the desk top)
function buildSteth() {
  const g = new THREE.Group();
  const r = 0.42, y = r;
  // chest piece: a chrome bell with a black diaphragm ring, lying flat
  const cp = new THREE.Group(); cp.position.set(2, 0, 9); g.add(cp);
  add(new THREE.CylinderGeometry(2.25, 2.35, 0.7, 44), M.chrome, cp).position.y = 0.35;
  add(new THREE.CylinderGeometry(2.42, 2.42, 0.4, 44), M.rubber, cp).position.y = 0.3;
  add(new THREE.CylinderGeometry(1.2, 1.9, 0.8, 36), M.chrome, cp).position.y = 1.0;
  const stem = add(new THREE.CylinderGeometry(0.32, 0.36, 3.2, 16), M.chrome, cp); stem.rotation.z = Math.PI / 2; stem.position.set(-3.4, 0.9, 0);
  // tubing: from the stem in a loose loop to the Y, then two chrome binaurals with ear tips
  tube([[-5, 0.9, 9], [-9, y, 8.5], [-12, y, 4], [-10, y, -2], [-4, y, -4], [3, y, -2.5], [6, y, 2], [3, y, 5.5], [-4, y, 3], [-8, y, -6], [-7, y, -11]], r, M.rubber, g, 140, 12);
  const Y = V(-7, y, -11);
  for (const s of [-1, 1]) {
    tube([Y, V(-7 + s * 1.5, y, -13), V(-7 + s * 4.8, y + 0.1, -18), V(-7 + s * 6.2, y + 0.2, -23)], 0.22, M.chrome, g, 40, 8);
    const tip = add(new THREE.SphereGeometry(0.75, 18, 14), M.rubber, g); tip.position.set(-7 + s * 6.4, 0.75, -23.6); tip.scale.set(1, 0.85, 1.25);
  }
  add(new THREE.SphereGeometry(0.62, 16, 12), M.rubber, g).position.copy(Y);
  // a small tension spring between the binaurals
  tube([V(-7 - 3.2, y + 0.1, -16.4), V(-7, y + 0.3, -16.0), V(-7 + 3.2, y + 0.1, -16.4)], 0.16, M.chrome, g, 20, 6);
  blob(30, 40, g, 0.03, 0.35);
  return g;
}

// ------------------------------------------------------------------ the router: a machined junction on a gantry, three model blocks under its outlets
// Board-local: origin on the desk top under the middle of the board; x across, y up, z towards the viewer.
// The channel floor is the plane z = 0; the face plate stands proud of it by RB.FD, so the channels are real recesses
// with bevelled walls. A request card rides inside a channel at z = CZ, past a pivoting gate, out of an outlet at the
// bottom edge and down into a block's slot.
export const CARD = { W: 11, H: 7 };
export const CZ = 1.25;                                   // the card rides this far in front of the channel floor
export const RB = { W: 72, B0: 18, T: 70, J: V(0, 55, 0), FD: 2.4, BD: 1.6, CH: 12.6, BEND: 35, LX: [-24, 0, 24] };
export const BLOCKS = [
  { name: 'FLASH', model: 'Gemini 2.5 Flash', x: -24, w: 19, h: 13, d: 14 },
  { name: 'GPT-4o', model: 'GPT-4o', x: 0, w: 15, h: 10.5, d: 12 },
  { name: 'PRO', model: 'Gemini 2.5 Pro', x: 24, w: 13.6, h: 8.5, d: 11 },
];
export const PRINTER = 0;
export const HOP = V(0, RB.T + 11, CZ);                  // where a card waits above the inlet hopper
export const TRAY = V(-54, 0, 10);                        // the in-tray of waiting requests, left of the board
// the path a card follows from above the inlet into lane i's block (board-local, z = CZ)
export function routePts(i) {
  const x = RB.LX[i], b = BLOCKS[i], p = [HOP.clone(), V(0, RB.J.y, CZ)];
  if (x !== 0) p.push(V(x, RB.BEND, CZ));
  p.push(V(x, RB.B0, CZ), V(x, b.h - CARD.H / 2 - 0.9, CZ));
  return p;
}
// marching squares: closed contours of f < 0, counter-clockwise around the inside
function contours(f, x0, y0, x1, y1, res) {
  const nx = Math.ceil((x1 - x0) / res), ny = Math.ceil((y1 - y0) / res), W1 = nx + 1;
  const v = new Float32Array(W1 * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * W1 + i] = f(x0 + i * res, y0 + j * res);
  const val = (i, j) => v[j * W1 + i];
  const segs = new Map();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], ins = c.map(([a, b]) => val(a, b) < 0);
    const keys = [`h${i},${j}`, `v${i + 1},${j}`, `h${i},${j + 1}`, `v${i},${j}`];
    const cr = [];
    for (let k = 0; k < 4; k++) if (ins[k] !== ins[(k + 1) % 4]) cr.push({ k, out: ins[k] });
    if (!cr.length) continue;
    const pt = (k) => { const [a, b] = c[k], [e, g] = c[(k + 1) % 4], va = val(a, b), vb = val(e, g), t = va / (va - vb); return [x0 + (a + (e - a) * t) * res, y0 + (b + (g - b) * t) * res]; };
    const connected = cr.length === 4 && (val(i, j) + val(i + 1, j) + val(i + 1, j + 1) + val(i, j + 1)) / 4 < 0;
    cr.forEach((q, n) => {
      if (!q.out) return;
      let m;
      if (cr.length === 2) m = cr[1 - n];
      else m = connected ? cr[(n + 1) % 4] : cr[(n + 3) % 4];
      segs.set(keys[q.k], { to: keys[m.k], p: pt(q.k) });
    });
  }
  const loops = [], seen = new Set();
  for (const k0 of segs.keys()) {
    if (seen.has(k0)) continue;
    const loop = []; let k = k0;
    while (k && !seen.has(k)) { seen.add(k); const s = segs.get(k); if (!s) break; loop.push(s.p); k = s.to; }
    if (loop.length > 3) loops.push(loop);
  }
  return loops;
}
function simplify(loop, tol) {   // drop points that sit on the line between their neighbours
  const out = [loop[0]];
  for (let i = 1; i < loop.length; i++) {
    const a = out[out.length - 1], p = loop[i], b = loop[(i + 1) % loop.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    if (Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L > tol) out.push(p);
  }
  return out;
}
const areaOf = (l) => { let a = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
function segDist(px, py, a, b) { const dx = b.x - a.x, dy = b.y - a.y, t = clamp(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)); return Math.hypot(px - a.x - dx * t, py - a.y - dy * t); }
function boxSdf(px, py, cx, cy, hw, hh, r) { const qx = Math.abs(px - cx) - hw + r, qy = Math.abs(py - cy) - hh + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; }
// the face plate's distance field: negative in the plate, positive inside a channel (trunk and three lanes), in cm
function channelField() {
  const segs = [];
  const J = V(0, RB.J.y), top = V(0, RB.T + 12);
  segs.push([top, J]);
  for (let i = 0; i < 3; i++) { const x = RB.LX[i]; if (x) { segs.push([J, V(x, RB.BEND)], [V(x, RB.BEND), V(x, RB.B0 - 10)]); } else segs.push([J, V(0, RB.B0 - 10)]); }
  const cy = (RB.B0 + RB.T) / 2, hh = (RB.T - RB.B0) / 2;
  return (x, y) => { let dc = 1e9; for (const [a, b] of segs) dc = Math.min(dc, segDist(x, y, a, b)); return Math.max(boxSdf(x, y, 0, cy, RB.W / 2, hh, 2.2), RB.CH / 2 - dc); };
}
// the face plate: the board with the channels routed through it and a 45° chamfer round the front edges. Its caps take
// the face material; its walls and chamfers (the extrusion's sides) take the polished one, so they catch the light.
function buildFacePlate(f) {
  const loops = contours(f, -RB.W / 2 - 1, RB.B0 - 1, RB.W / 2 + 1, RB.T + 1, 0.35).map((l) => simplify(l, 0.025)).filter((l) => Math.abs(areaOf(l)) > 2);
  const shapes = loops.filter((l) => areaOf(l) > 0).map((l) => new THREE.Shape(l.map(([x, y]) => new THREE.Vector2(x, y))));
  const bev = 0.6;
  const g = new THREE.ExtrudeGeometry(shapes, { depth: RB.FD - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, bev);
  return g;
}
// the channel floor as machined: contour-parallel toolpath rings that follow the walls, darker where the walls meet the
// floor (baked occlusion), so the pocket reads as cut into the plate rather than printed on it
function channelFloorMaps(f) {
  const PX = 14, W = Math.round(RB.W * PX), Hh = Math.round((RB.T - RB.B0) * PX);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return c; };
  const col = mk(), rgh = mk(), cx = col.getContext('2d'), rx = rgh.getContext('2d');
  const ci = cx.createImageData(W, Hh), ri = rx.createImageData(W, Hh);
  const pitch = 0.42;
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const x = -RB.W / 2 + (i + 0.5) / PX, y = RB.T - (j + 0.5) / PX, d = Math.max(0, f(x, y));    // cm in from the wall (the field is the plate's, so positive in a channel)
    const ring = 0.5 + 0.5 * Math.cos((d / pitch) * Math.PI * 2);              // one ring per pass of the cutter
    const ao = 1 - 0.45 * Math.exp(-d / 0.45) - 0.12 * Math.exp(-d / 2.2);
    // the key comes from the upper left in every Ergoflow framing: the walls on that side shade the floor below them
    const sh = clamp(0.5 - f(x - 1.1, y + 1.4) / 0.5);
    const c = (0.56 + 0.06 * ring + 0.03 * (hash(i * 7.31 + j * 1.7) - 0.5)) * ao * (1 - 0.38 * sh), r = 0.26 + 0.26 * ring;
    const k = (j * W + i) * 4, cv = Math.round(Math.min(1, c) * 255);
    ci.data[k] = ci.data[k + 1] = cv; ci.data[k + 2] = Math.min(255, Math.round(cv * 1.04)); ci.data[k + 3] = 255;
    ri.data[k] = ri.data[k + 1] = ri.data[k + 2] = Math.round(r * 255); ri.data[k + 3] = 255;
  }
  cx.putImageData(ci, 0, 0); rx.putImageData(ri, 0, 0);
  const t = (cv, srgb) => { const x = new THREE.CanvasTexture(cv); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  return { map: t(col, true), roughnessMap: t(rgh, false) };
}
const RM = {
  face: new THREE.MeshPhysicalMaterial({ color: '#202941', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.22 }),
  wall: std('#8f9db8', 0.28, .78),                                                                  // polished chamfers and walls
  floor: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 1, metalness: 0.35 }),       // machined floor (maps above)
  back: std('#5d6066', 0.4, 0.7),
};
const laneColors = ['#2477ff','#9954f6','#ff5b22'];
function buildRouter() {
  const g = new THREE.Group();
  const cy = (RB.B0 + RB.T) / 2, hh = RB.T - RB.B0;
  // back plate (the channel floor) and the face plate with the routed channels
  const f = channelField();
  add(new RoundedBoxGeometry(RB.W, hh, RB.BD, 4, 1.0), RM.back, g).position.set(0, cy, -RB.BD / 2);
  { const m = RM.floor; Object.assign(m, channelFloorMaps(f)); m.needsUpdate = true;
    add(new THREE.PlaneGeometry(RB.W, hh), m, g, { cast: false, recv: false }).position.set(0, cy, 0.06); }
  add(buildFacePlate(f), [RM.face, RM.wall], g);
  // a thin dark seam where the plates meet, so the two parts read as separate pieces
  add(new RoundedBoxGeometry(RB.W + 0.3, hh + 0.3, 0.25, 2, 0.12), RM.back, g, { cast: false }).position.set(0, cy, -RB.BD - 0.1);
  // gantry: two brushed uprights hold the board above the blocks
  for (const sx of [-1, 1]) {
    const x = sx * (RB.W / 2 + 2.1);
    add(new RoundedBoxGeometry(3.4, RB.T - 4, 5.2, 3, 0.8), M.alu, g).position.set(x, (RB.T - 4) / 2 + 0.9, -0.4);
    add(new RoundedBoxGeometry(6.5, 1.8, 22, 3, 0.7), M.alu, g).position.set(x, 0.9, 2);
    for (const z of [-7.5, 11.5]) add(new THREE.CylinderGeometry(1.4, 1.5, 0.5, 18), M.rubber, g).position.set(x, 0.25, z);
    // clamp knobs where the board meets each upright
    for (const y of [RB.B0 + 8, RB.T - 8]) { const k = add(new THREE.CylinderGeometry(1.3, 1.3, 1.5, 20), M.steel, g); k.rotation.z = Math.PI / 2; k.position.set(x + sx * 2.3, y, -0.4); }
  }
  // corner screws, flush in the face
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const sc = add(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 20), M.steel, g, { cast: false }); sc.rotation.x = Math.PI / 2; sc.position.set(sx * (RB.W / 2 - 2.6), cy + sy * (hh / 2 - 2.6), RB.FD + 0.02); }
  // nameplate
  { const t = canvasTex(512, 160, (x) => { x.fillStyle = '#171d2c'; x.fillRect(0,0,512,160); x.fillStyle='#ff6434'; for(let i=0;i<3;i++) x.fillRect(8,19+42*i,65-i*10,27); x.fillStyle='#ffffff'; x.font=F(600,94); x.fillText('Ergoflow',95,108); });
    const pl = add(new THREE.PlaneGeometry(20, 6.25), new THREE.MeshBasicMaterial({map:t,toneMapped:false}), g, { cast: false }); pl.position.set(-RB.W / 2 + 15, RB.T - 7.5, RB.FD + 0.03); }
  // Inset indicator panel shows which of the example prompts is in flight.
  const status = liveTex(640,240);
  const panel = add(new THREE.PlaneGeometry(22,8.25),new THREE.MeshBasicMaterial({map:status.tex,toneMapped:false}),g,{cast:false});
  panel.position.set(20,RB.T-8,RB.FD+.12);
  let shown=-1;
  function indicate(index) {
    if (index===shown) return;
    shown=index;
    const x=status.cv.getContext('2d');
    x.fillStyle='#0c111d';x.fillRect(0,0,640,240);
    x.fillStyle='#c0cada';x.font=FM(500,41);x.fillText('AUTO   /   0'+(index+1),34,72);
    x.fillStyle='#fff';x.font=F(600,68);x.fillText(['Code check','Debug','Explain'][index],34,177);
    for(let i=0;i<3;i++){x.fillStyle=i===index?'#6df9ae':'#374358';x.fillRect(470+42*i,40,26,32)}
    status.tex.needsUpdate=true;
  }
  const lights=[];
  // Outlet markers echo the matching request card and block.
  RB.LX.forEach((x,i)=>{
    const color=laneColors[i];
    const paint=std(color,.46,0,{emissive:color,emissiveIntensity:.12});
    lights.push(paint);
    // Lamps run beside the recessed tracks, below the point where they separate.
    for(let j=0;j<6;j++){
      const dot=add(new THREE.CircleGeometry(.54,14),paint,g,{cast:false});
      dot.position.set(x+(i===2?8.8:-8.8),RB.B0+2+j*2.1,RB.FD+.1);
    }
    for(const side of [-1,1])add(new RoundedBoxGeometry(.65,9,.18,2,.08),paint,g).position.set(x+side*6.9,RB.B0+5,RB.FD+.04);
    const arrow=canvasTex(128,128,c=>{
      c.lineWidth=14;c.strokeStyle='#fff';c.beginPath();c.moveTo(18,37);c.lineTo(64,83);c.lineTo(110,37);c.stroke();
    });
    add(new THREE.PlaneGeometry(4.8,4.8),new THREE.MeshBasicMaterial({map:arrow,transparent:true}),g,{cast:false}).position.set(x,RB.B0+5,.1);
  });
  // inlet hopper on top: two plates splayed into a funnel, with cheeks
  { const hw = CARD.W / 2 + 1.6;
    for (const s of [-1, 1]) { const p = add(new RoundedBoxGeometry(2 * hw + 1.4, 7, 0.8, 2, 0.3), RM.face, g); p.position.set(0, RB.T + 3.6, CZ + s * 2.4); p.rotation.x = -s * 0.3; }
    for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.8, 7, 5.6, 2, 0.3), RM.face, g).position.set(s * (hw + 0.3), RB.T + 3.5, CZ);
  }
  // the gate: an orange blade on a steel hub in the junction; the card slides over it
  const flap = new THREE.Group(); flap.position.set(RB.J.x, RB.J.y + 1.2, 0); g.add(flap);
  { const bl = new THREE.Shape([[-1.1, 0], [1.1, 0], [0.45, -10.5], [-0.45, -10.5]].map(([x, y]) => new THREE.Vector2(x, y)));
    const bg = new THREE.ExtrudeGeometry(bl, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2 }); bg.translate(0, 0, 0.18);
    add(bg, M.accent, flap);
    const hub = add(new THREE.CylinderGeometry(1.5, 1.5, 0.75, 28), M.steel, flap); hub.rotation.x = Math.PI / 2; hub.position.z = 0.45;
    const pin = add(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 14), M.chrome, flap); pin.rotation.x = Math.PI / 2; pin.position.z = 0.95; }
  // model blocks: machined, dark anodised, a slot on top under each outlet, an engraved name, an LED line
  const blocks = BLOCKS.map((b, i) => {
    const k = new THREE.Group(); k.position.set(b.x, 0, CZ); g.add(k);
    add(new RoundedBoxGeometry(b.w, b.h, b.d, 4, 1.0), MM.block, k).position.y = b.h / 2;
    add(new RoundedBoxGeometry(CARD.W + 0.9, 0.4, 0.9, 1, 0.15), MM.slot, k, { cast: false }).position.set(0, b.h + 0.02, 0);
    const tex = canvasTex(512, 148, (x) => {
      x.fillStyle='#fff'; x.font=FM(600,109); x.textAlign='center'; x.fillText(b.name,256,114);
    });
    const lw = b.w - 2.4;
    const lab = add(new THREE.PlaneGeometry(lw,lw*.29),new THREE.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}),k,{cast:false});
    lab.position.set(0,b.h-1-lw*.145,b.d/2+.05);
    const ledM = new THREE.MeshStandardMaterial({ color: '#3a2a24', emissive: laneColors[i], emissiveIntensity: 0, roughness: 0.3 });
    add(new RoundedBoxGeometry(b.w - 2.4, 0.45, 0.2, 1, 0.08), ledM, k, { cast: false }).position.set(0, 1.4, b.d / 2 + 0.02);
    if (i === PRINTER) add(new RoundedBoxGeometry(16.2, 0.5, 0.3, 1, 0.12), MM.slot, k, { cast: false }).position.set(0, 3.2, b.d / 2 + 0.02);
    blob(b.w * 1.7, b.d * 1.6, k, 0.03, 0.45);
    return { k, ledM, ...b };
  });
  blob(RB.W + 30, 40, g, 0.04, 0.45);
  return { g, flap, blocks, lights, indicate };
}
// the in-tray: a weighted aluminium stand with two slots; waiting requests stand in it
export const TRAY_SLOT = (n) => V(TRAY.x + 0.6 * n, 1.8 + CARD.H / 2 - 1.1, TRAY.z - 1.6 * n);
function buildTray() {
  const g = new THREE.Group(); g.position.copy(TRAY);
  add(new RoundedBoxGeometry(CARD.W + 4, 1.8, 6.4, 3, 0.6), M.alu, g).position.set(0.3, 0.9, -0.8);
  for (const n of [0, 1]) add(new RoundedBoxGeometry(CARD.W + 0.8, 0.2, 0.5, 1, 0.08), MM.slot, g, { cast: false }).position.set(0.6 * n, 1.81, -1.6 * n);
  const t = canvasTex(256, 64, (x) => { x.fillStyle = '#c9cbce'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#55534f'; x.font = FM(600, 34); x.fillText('REQUESTS', 18, 44); });
  const pl = add(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.5 }), g, { cast: false }); pl.position.set(-2, 0.95, 2.42);
  blob(CARD.W * 1.9, 14, g, 0.03, 0.5);
  return g;
}

// request cards
export const REQUESTS = [
  { from: 'Anima agent', text: ['Check the codes match', 'the note. Return only JSON.'], lane: 2 },
  { from: 'Coding agent', text: ['Fix this', 'failing test'], lane: 1 },
  { from: 'Student', text: ['Explain how sleep', 'affects memory'], lane: 0 },
];
function buildCard(req) {
  const g = new THREE.Group();
  add(new RoundedBoxGeometry(CARD.W, CARD.H, 0.1, 1, 0.04), MM.card, g);
  const tex = canvasTex(660, 420, (x) => {
    x.fillStyle = req.lane===2?'#ffdb7b':'#fbfaf7'; x.fillRect(0, 0, 660, 420);
    x.fillStyle = laneColors[req.lane]; x.fillRect(0,0,660,19); x.beginPath(); x.arc(44, 58, 10, 0, 7); x.fill();
    x.font = FM(500, 28); x.fillStyle = INK2; x.fillText('REQUEST', 66, 68);
    x.textAlign = 'right'; x.fillText(req.from.toUpperCase(), 620, 68); x.textAlign = 'left';
    x.font = F(600, req.lane===2?44:60); x.fillStyle = INK; req.text.forEach((t, i) => x.fillText(t, 36, 184 + i * 74));
    x.strokeStyle = '#e2ded6'; x.lineWidth = 3; x.beginPath(); x.moveTo(36, 316); x.lineTo(624, 316); x.stroke();
    x.font = FM(500, 26); x.fillStyle = INK3; x.fillText('MODEL  /  AUTO', 36, 372);
  });
  const f = add(new THREE.PlaneGeometry(CARD.W - 0.1, CARD.H - 0.1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), g, { cast: false }); f.position.z = 0.056;
  g.userData.cv = tex.image;
  return g;
}

// ------------------------------------------------------------------ flip desk calendar (origin on the desk under the binding; front faces +z)
export const CAL = { W: 18, H: 14.4, A: 0.36 };
export const DAYS = [
  ['The idea', ''], ['Router v0', ''], ['FORA', 'hacker house'], ['First users', ''], ['Demo prep', ''], ['CUE', 'demo day'],
];
export const STAMP_AT = V(3.4, -CAL.H * 0.58, 0.04);   // on the last page, page-local
const woodTex = canvasTex(512, 256, (g, w, h) => {   // the rubber stamp's block
  g.fillStyle = '#d9c6a5'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const y0 = hash(i * 3.3) * h, amp = 1 + hash(i * 7.1) * 4, f = 0.004 + hash(i * 1.7) * 0.01, a = 0.03 + hash(i * 5.9) * 0.08;
    g.strokeStyle = `rgba(122,84,46,${a})`; g.lineWidth = 0.6 + hash(i * 2.3) * 1.6; g.beginPath();
    for (let x = 0; x <= w; x += 8) { const y = y0 + Math.sin(x * f + i) * amp; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
});
function buildStampTool() {   // an office rubber stamp: a round rubber die on a wooden block, with a black knob on a short stem
  const g = new THREE.Group(), t = new THREE.Group(); g.add(t); t.rotation.x = Math.PI / 2;   // its axis (y) along the page normal (z)
  const wood = new THREE.MeshPhysicalMaterial({ color: '#b98a5c', roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3, map: woodTex });
  add(new THREE.CylinderGeometry(3.95, 3.95, 0.5, 48), std('#7a2c22', 0.8), t).position.y = 0.25;
  add(new RoundedBoxGeometry(9.4, 2.2, 9.4, 3, 0.55), wood, t).position.y = 1.6;
  add(new THREE.CylinderGeometry(0.85, 1.1, 2.6, 24), wood, t).position.y = 3.9;
  const knob = add(new THREE.SphereGeometry(2.0, 32, 20), M.rubber, t); knob.position.y = 6.0; knob.scale.set(1, 0.72, 1);
  g.visible = false;
  return g;
}
function buildCalendar() {
  const g = new THREE.Group();
  const top = CAL.H * Math.cos(CAL.A) + 0.4;
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); b.position.set(0, top, 0); b.rotation.x = s * CAL.A; g.add(b);
    add(new RoundedBoxGeometry(CAL.W + 0.6, CAL.H + 0.4, 0.3, 1, 0.1), MM.calBoard, b).position.set(0, -(CAL.H + 0.4) / 2, s * 0.3);
  }
  // wire binding along the top
  for (let i = 0; i < 19; i++) { const t = add(new THREE.TorusGeometry(0.55, 0.065, 6, 14), M.steel, g); t.position.set(-CAL.W / 2 + 0.6 + i * (CAL.W - 1.2) / 18, top + 0.15, 0); t.rotation.y = Math.PI / 2; }
  const pages = DAYS.map(([a, b], i) => {
    const pv = new THREE.Group(); pv.position.set(0, top + 0.1, 0); g.add(pv);
    const tex = canvasTex(720, 576, (x) => {
      x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 720, 576);
      x.fillStyle = i === 5 ? SIG : INK; x.fillRect(0, 0, 720, 88);
      x.fillStyle = '#fbfaf6'; x.font = FM(600, 38); x.fillText('ERGOFLOW', 38, 59); x.textAlign = 'right'; x.fillText(`DAY ${i + 1} / 6`, 682, 59); x.textAlign = 'left';
      x.fillStyle = INK; x.font = F(500, 250); x.fillText(String(i + 1), 34, 350);
      x.font = F(500, 62); x.fillText(a, 38, 456); if (b) { x.fillStyle = INK2; x.fillText(b, 38, 526); }
      for (let k = 0; k < 19; k++) { x.fillStyle = '#d8d4cc'; x.beginPath(); x.arc(22 + k * 37.5, 104, 6, 0, 7); x.fill(); }
    });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CAL.W, CAL.H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    front.position.set(0, -CAL.H / 2, 0.02 + (5 - i) * 0.035); front.castShadow = true; front.receiveShadow = true; pv.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(CAL.W, CAL.H), MM.paper); back.rotation.y = Math.PI; back.position.copy(front.position); back.position.z -= 0.01; pv.add(back);
    pv.rotation.x = -CAL.A;
    return pv;
  });
  // the stamp's ink on the last page, and the stamp that puts it there
  const stampTex = canvasTex(400, 400, (x) => {
    x.translate(200, 200); x.rotate(-0.22); x.strokeStyle = 'rgba(214,40,20,.88)'; x.fillStyle = 'rgba(214,40,20,.88)';
    x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 176, 0, 7); x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 152, 0, 7); x.stroke();
    x.textAlign = 'center'; x.font = F(600, 132); x.fillText('5th', 0, 36); x.font = FM(600, 30); x.fillText('CUE DEMO DAY', 0, 98); x.fillText('6 DAYS IN', 0, -86);
    // worn ink
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { const a = hash(i * 1.7) * 7, r = hash(i * 3.1) * 190; x.fillStyle = `rgba(0,0,0,${0.25 + hash(i) * 0.6})`; x.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2 + hash(i * 5) * 5, 2 + hash(i * 7) * 4); }
  });
  const stampM = new THREE.MeshBasicMaterial({ map: stampTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), stampM); stamp.position.copy(STAMP_AT); pages[5].add(stamp);
  const tool = buildStampTool(); pages[5].add(tool);
  blob(28, 18, g, 0.03, 0.5);
  return { g, pages, stamp, stampM, tool };
}
// flips: page turns 0..1 each; k: the stamp's stroke 0..1 (comes in from the upper right, presses, lifts away)
const STAMP_DIR = V(-0.3, 0.72, 0.62).normalize();
export function setCalendar(cal, flips, k) {
  cal.pages.forEach((p, i) => { const f = i < 5 ? flips[i] : 0; p.rotation.x = -CAL.A - f * (2 * Math.PI - 2 * CAL.A); });
  k = clamp(k);
  const t = cal.tool; t.visible = k > 0 && k < 1;
  if (t.visible) {
    // in on an ease, a short press with a little squash, then lifted away a touch faster
    const d = k < 0.46 ? 34 * Math.pow(1 - sm(lin(k, 0, 0.46)), 1.4) : k < 0.6 ? 0 : 34 * Math.pow(sm(lin(k, 0.6, 1)), 1.3);
    const press = Math.sin(Math.PI * lin(k, 0.4, 0.62));
    t.position.copy(STAMP_AT).addScaledVector(STAMP_DIR, d); t.position.z += 0.04 - 0.08 * press;
    t.rotation.set(-0.3 * d / 34, 0, 0.12 * d / 34);
    t.children[0].scale.set(1 + 0.015 * press, 1 - 0.05 * press, 1 + 0.015 * press);
  }
  cal.stampM.opacity = sm(lin(k, 0.44, 0.54)); cal.stamp.scale.setScalar(1);
}

// ------------------------------------------------------------------ the printed page (A5, lies on the desk; page-local x across, z down the page, text up)
export const PG = { W: 14.8, H: 21, PX: 70 };
const PAGE_TEXT = [
  { h: 'How sleep affects memory' },
  { p: 'While you sleep, your brain is far from idle. During [deep sleep], the [hippocampus replays the day] and passes what it learned to the cortex for long-term storage. This is how sleep [consolidates memories]: what you studied in the afternoon is steadier by morning.' },
  { p: '[REM sleep] seems to matter more for [skills and emotions]. People who practise a task and then sleep tend to do it better the next day than people who stay awake for the same number of hours.' },
  { p: 'It works in reverse too. After a night without sleep the hippocampus takes in new information poorly, so [an all-nighter] before an exam usually means you [remember less], not more.' },
  { p: '[Naps help] a little: twenty minutes can protect what you learned that morning.' },
];
export const RSVP_WORDS = [['During', 0], ['deep', 1], ['sleep,', 1], ['the', 0], ['hippocampus', 1], ['replays', 1], ['the', 1], ['day', 1], ['and', 0], ['passes', 0], ['it', 0], ['on.', 0]];
const curl = (x, z) => 0.18 * Math.pow(Math.abs(x) / (PG.W / 2), 3) + 0.35 * Math.pow(clamp((z - PG.H * 0.3) / (PG.H * 0.2)), 2) * 0;
const PF = { fs: 40, lh: 60, asc: 42, ph: 58, px: 11, head: 54 };   // the page's type, in canvas px (70 px = 1 cm): big enough to read from above
function layoutPage(x) {
  const W = PG.W * PG.PX, M0 = 1.15 * PG.PX, words = [];
  let y = M0 + 40, phrase = -1, pid = 0;
  for (const blk of PAGE_TEXT) {
    if (blk.h) { words.push({ t: blk.h, x: M0, y, w: 0, head: true, key: -1 }); y += PF.head + 40; continue; }
    x.font = F(500, PF.fs); const sp = x.measureText(' ').width;
    let cx = M0;
    for (const raw of blk.p.split(' ')) {
      let t = raw, open = false, close = false;
      if (t.startsWith('[')) { t = t.slice(1); open = true; }
      if (t.includes(']')) { t = t.replace(']', ''); close = true; }
      if (open) phrase = pid++;
      const w = x.measureText(t).width;
      if (cx + w > W - M0) { cx = M0; y += PF.lh; }
      words.push({ t, x: cx, y, w, key: phrase });
      cx += w + sp;
      if (close) phrase = -1;
    }
    y += PF.lh + 20;
  }
  return words;
}
function buildPage() {
  const g = new THREE.Group();
  const { cv, tex } = liveTex(Math.round(PG.W * PG.PX), Math.round(PG.H * PG.PX));
  const x = cv.getContext('2d');
  const words = layoutPage(x);
  const geo = new THREE.PlaneGeometry(PG.W, PG.H, 12, 16); geo.rotateX(-Math.PI / 2);
  { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, curl(p.getX(i), p.getZ(i)) + 0.02); geo.computeVertexNormals(); }
  const mat = new THREE.MeshBasicMaterial({map:tex,toneMapped:false,side:THREE.DoubleSide});
  const sheet = new THREE.Mesh(geo, mat); sheet.receiveShadow = true; sheet.castShadow = true; g.add(sheet);
  // raised key phrases: one chip per run of key words on a line, cut from an atlas
  const runs = [];
  for (const w of words) { if (w.key < 0 || w.head) continue; const r = runs[runs.length - 1]; if (r && r.key === w.key && r.y === w.y) { r.x1 = w.x + w.w; r.t += ' ' + w.t; } else runs.push({ key: w.key, y: w.y, x0: w.x, x1: w.x + w.w, t: w.t }); }
  const atlas = document.createElement('canvas'); atlas.width = 1024; atlas.height = 1024; const ax = atlas.getContext('2d');
  let ay = 0; ax.font = F(500, PF.fs);
  for (const r of runs) {
    const pw = r.x1 - r.x0 + 2 * PF.px, ph = PF.ph;
    r.ax = 4; r.ay = ay; r.pw = pw; r.ph = ph;
    ax.fillStyle = HL; rr(ax, 4, ay, pw, ph, 8); ax.fill();
    ax.fillStyle = INK; ax.font = F(500, PF.fs); ax.fillText(r.t, 4 + PF.px, ay + PF.asc);
    ay += ph + 8;
  }
  const atex = new THREE.CanvasTexture(atlas); atex.colorSpace = THREE.SRGBColorSpace; atex.anisotropy = 8;
  const chips = runs.map((r, ri) => {
    const chipM = new THREE.MeshBasicMaterial({map:atex,toneMapped:false,transparent:true,opacity:0});
    const w = r.pw / PG.PX, h = r.ph / PG.PX;
    const cg = new RoundedBoxGeometry(w, 0.12, h, 1, 0.04);
    // map the top face to the run's patch of the atlas
    const uv = cg.attributes.uv, p = cg.attributes.position, n = cg.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const u0 = (p.getX(i) / w + 0.5), v0 = (p.getZ(i) / h + 0.5); uv.setXY(i, (r.ax + u0 * r.pw) / 1024, 1 - (r.ay + v0 * r.ph) / 1024); }
    const m = new THREE.Mesh(cg, chipM); m.castShadow = true; m.receiveShadow = true;
    const cx = (r.x0 - PF.px + r.pw / 2) / PG.PX - PG.W / 2, cz = (r.y - PF.asc + r.ph / 2 + 2) / PG.PX - PG.H / 2;
    m.position.set(cx, 0.06, cz); m.userData.base = 0.035 + curl(cx, cz); m.userData.run = r; m.visible = false; g.add(m);
    return m;
  });
  blob(PG.W * 1.5, PG.H * 1.3, g, 0.01, 0.4);
  g.userData = { cv, tex, words, chips, runs, state: '' };
  drawPage(g, 0);
  return g;
}
// k: 0 → the page as printed. Each key phrase is swept with a highlighter in turn (0 → 0.4); once a sweep is done a chip
// identical to it takes its place and lifts (0.3 → 0.75), and the rest of the text presses into the paper (0.3 → 1)
const HL = '#ffd556';
const sweepK = (k, i) => sm(lin(k, 0.02 + i * 0.03, 0.1 + i * 0.03));
const liftK = (k, i) => sm(lin(k, 0.3 + i * 0.025, 0.62 + i * 0.025));
export function drawPage(g, k) {
  const d = g.userData, q = Math.round(k * 200) / 200; if (q === d.state) return; d.state = q;
  const x = d.cv.getContext('2d'), W = d.cv.width, H = d.cv.height;
  x.fillStyle = '#faf8f3'; x.fillRect(0, 0, W, H);
  x.fillStyle=SIG; x.fillRect(80,54,94,9);
  x.fillStyle='#383837'; x.fillRect(80,166,W-160,2);
  // faint paper fibre
  x.fillStyle = 'rgba(120,110,90,.035)'; for (let i = 0; i < 500; i++) x.fillRect(hash(i * 1.3) * W, hash(i * 2.9) * H, 1 + hash(i) * 8, 1);
  const mixc = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  const ink = [26, 26, 26], sunk = [156, 151, 141];
  const sink = sm(lin(q, 0.3, 1));
  // highlighter sweeps, left to right; under a lifted chip a faint socket stays
  d.runs.forEach((r, i) => {
    const s = sweepK(q, i); if (s <= 0) return;
    const L = liftK(q, i);
    rr(x, r.x0 - PF.px, r.y - PF.asc, (r.x1 - r.x0 + 2 * PF.px) * s, PF.ph, 8);
    x.fillStyle = L > 0 ? `rgba(${Math.round(mix(249, 214, L))},${Math.round(mix(220, 206, L))},${Math.round(mix(120, 190, L))},1)` : HL; x.fill();
  });
  for (const w of d.words) {
    if (w.head) { x.font = F(600, PF.head); x.fillStyle = INK; x.fillText(w.t, w.x, w.y); continue; }
    x.font = F(500, PF.fs);
    if (w.key >= 0) { const L = liftK(q, d.runs.findIndex((r) => r.key === w.key && r.y === w.y)); x.fillStyle = mixc(ink, [190, 182, 168], L); x.fillText(w.t, w.x, w.y); continue; }
    if (sink > 0.05) { x.fillStyle = `rgba(255,255,255,${0.9 * sink})`; x.fillText(w.t, w.x + 0.8, w.y + 1.6); x.fillStyle = `rgba(150,142,128,${0.4 * sink})`; x.fillText(w.t, w.x - 0.4, w.y - 0.9); }
    x.fillStyle = mixc(ink, sunk, sink); x.fillText(w.t, w.x, w.y);
  }
  d.tex.needsUpdate = true;
}
export function setPageChips(g, k) {
  g.userData.chips.forEach((m, i) => {
    const s = sweepK(k, i), L = liftK(k, i);
    m.visible = s >= 1 && k > 0;
    m.material.opacity = sm(lin(L, 0, 0.12));
    m.position.y = m.userData.base + 0.85 * L;
  });
}

// ------------------------------------------------------------------ assemble; positions are desk-local
export const AT = {
  steth: V(-14, DESK.H, 14), tablet: V(48, DESK.H, 2), tabYaw: -0.14, ghost: V(64, DESK.H, -30), ghostYaw: -0.32,
  router: V(160, DESK.H, -16), cal: V(201, DESK.H, 18), calYaw: -0.3, tent: V(290, DESK.H, 8), tentYaw: -0.28,
};
export function buildSoftware() {
  const root = new THREE.Group();
  buildDesk(root);
  const steth = buildSteth(); steth.position.copy(AT.steth); steth.rotation.y = 0.5; root.add(steth);
  const tablet = buildTablet(false); tablet.position.copy(AT.tablet); tablet.rotation.y = AT.tabYaw; root.add(tablet);
  const ghost = buildTablet(true); ghost.position.copy(AT.ghost); ghost.rotation.y = AT.ghostYaw; root.add(ghost);
  ghost.traverse((o) => { o.castShadow = false; o.renderOrder = 2; });
  const router = buildRouter(); router.g.position.copy(AT.router); root.add(router.g);
  const tray = buildTray(); router.g.add(tray);
  const cards = REQUESTS.map((r) => { const c = buildCard(r); root.add(c); return c; });
  tablet.userData.ticketCv = cards[0].userData.cv;
  const cal = buildCalendar(); cal.g.position.copy(AT.cal); cal.g.rotation.y = AT.calYaw; root.add(cal.g);
  const page = buildPage(); root.add(page);
  const page0 = buildPage(); root.add(page0);   // the second sheet of the print-out: it slides aside and stays as printed (Before)
  drawTablet(tablet, { rec: 0, col: 0, note: 0, codes: 0, agent: 0, ready: false });
  drawTablet(ghost, { rec: 0, col: 1, note: 0, codes: 0, agent: 0, prog: 0 });
  return { root, steth, tablet, ghost, router, tray, cards, cal, page, page0, deskM: MM.top };   // the desk's far end holds huggingbox's laptop (app.js)
}
