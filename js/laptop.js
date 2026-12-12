// huggingbox: a laptop at the far end of the software desk, running the app. Three beats driven by the scroll: a model
// is found in the Hugging Face browser and downloaded, its generated code runs locally with live logs, then it's
// fine-tuned (loss curve illustrative). cm; laptop-local: x across, y up, z towards the viewer; the base sits on y = 0.
import { THREE, RoundedBoxGeometry, mergeGeometries, canvasTex, add, blob, std, V, clamp, lin, sm, mix, hash } from './kit.js';

export const LAP = { W: 30.4, D: 21.2, T: 1.45, LID: 20.4, SW: 27.4, SH: 17.1, OPEN: 1.86 };   // OPEN: lid angle from the base (rad)
const F = (w, s) => `${w} ${s}px Geist, system-ui, sans-serif`;
const FM = (w, s) => `${w} ${s}px "Geist Mono", ui-monospace, monospace`;
const INK = '#141416', INK2 = '#5a5a60', INK3 = '#65656e', SIG = '#ff4a26', HFY = '#ffd21e';
const alu = std('#d2d5d9', 0.34, 1), aluDark = std('#b9bcc1', 0.42, 1), keyM = std('#1c1c1f', 0.62), well = std('#2a2b2f', 0.7), hinge = std('#3b3c40', 0.4, 0.7);
const bezel = new THREE.MeshPhysicalMaterial({ color: '#0b0b0c', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });

export function buildLaptop() {
  const g = new THREE.Group();
  // base: a machined slab, with a keyboard well, keys and a trackpad
  add(new RoundedBoxGeometry(LAP.W, LAP.T, LAP.D, 4, 0.55), alu, g).position.y = LAP.T / 2;
  const wellM = add(new RoundedBoxGeometry(26.4, 0.2, 10.6, 2, 0.3), well, g); wellM.position.set(0, LAP.T - 0.05, -LAP.D / 2 + 1.6 + 5.3);
  {
    const geos = [], kw = 1.62, gap = 0.26;
    const rows = [[13, 0.62], [14, 1], [14, 1], [13, 1], [12, 1], [9, 1]];
    let z = -LAP.D / 2 + 2.0;
    rows.forEach(([n, hk], ri) => {
      const h = kw * hk, widths = Array(n).fill(kw);
      if (ri === 3) { widths[0] = kw * 1.5; widths[n - 1] = kw * 1.75; }
      if (ri === 4) { widths[0] = kw * 2.1; widths[n - 1] = kw * 2.4; }
      if (ri === 5) { widths.fill(kw); widths[4] = kw * 5.4; }
      const tot = widths.reduce((a, b) => a + b, 0) + gap * (n - 1); let x = -tot / 2;
      for (const w of widths) { const k = new RoundedBoxGeometry(w, 0.3, h, 2, 0.12); k.translate(x + w / 2, LAP.T + 0.08, z + h / 2); geos.push(k); x += w + gap; }
      z += h + gap;
    });
    add(mergeGeometries(geos), keyM, g, { cast: false });
  }
  const pad = add(new RoundedBoxGeometry(12.2, 0.06, 7.4, 2, 0.4), aluDark, g, { cast: false }); pad.position.set(0, LAP.T + 0.005, LAP.D / 2 - 1.2 - 3.7);
  // One atlas for the keyboard legends, including the wider modifier keys.
  const legends=canvasTex(1560,624,(ctx,w,h)=>{
    ctx.scale(w/27,h/10.8);
    ctx.fillStyle='#dadce1';ctx.textAlign='center';ctx.textBaseline='middle';
    const rows=['esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12','~ 1 2 3 4 5 6 7 8 9 0 - + del','tab Q W E R T Y U I O P [ ] |','caps A S D F G H J K L : " enter','shift Z X C V B N M , . / shift','fn ctrl opt cmd _ cmd ← ↓ →'];
    let z=.4;
    rows.forEach((row,r)=>{
      const labels=row.split(' '), widths=labels.map(()=>1.62), height=r?1.62:1;
      if(r===3){widths[0]*=1.5;widths[12]*=1.75}
      if(r===4){widths[0]*=2.1;widths[11]*=2.4}
      if(r===5)widths[4]*=5.4;
      let x=(27-widths.reduce((a,b)=>a+b)-.26*(labels.length-1))/2;
      labels.forEach((label,i)=>{
        ctx.font='500 '+(label.length===1 ? .6 : .36)+'px sans-serif';
        if(label!=='_')ctx.fillText(label,x+widths[i]/2,z+height/2);
        x+=widths[i]+.26;
      });
      z+=height+.26;
    });
  });
  const keys=add(new THREE.PlaneGeometry(27,10.8),new THREE.MeshBasicMaterial({map:legends,transparent:true,depthWrite:false}),g,{cast:false});
  keys.rotation.x=-Math.PI/2;keys.position.set(0,LAP.T+.24,-LAP.D/2+7);
  for(const sd of [-1,1]){
    const vent=canvasTex(64,640,c=>{
      c.fillStyle='#43474b';for(let y=0;y<640;y+=10)for(let x=0;x<64;x+=10)c.fillRect(x,y,6,6);
    });
    const speaker=add(new THREE.PlaneGeometry(.68,9.4),new THREE.MeshBasicMaterial({map:vent,transparent:true}),g,{cast:false});
    speaker.rotation.x=-Math.PI/2;speaker.position.set(sd*14.08,LAP.T+.015,-3.4);
  }
  // hinge and lid, opened back past vertical
  const hg = add(new THREE.CylinderGeometry(0.62, 0.62, 22, 20), hinge, g); hg.rotation.z = Math.PI / 2; hg.position.set(0, LAP.T + 0.2, -LAP.D / 2 + 0.55);
  const lid = new THREE.Group(); lid.position.set(0, LAP.T + 0.2, -LAP.D / 2 + 0.4); lid.rotation.x = -(LAP.OPEN - Math.PI / 2); g.add(lid);
  add(new RoundedBoxGeometry(LAP.W, LAP.LID, 0.5, 4, 0.24), alu, lid).position.set(0, LAP.LID / 2, -0.25);
  const glass = add(new THREE.PlaneGeometry(LAP.W - 0.5, LAP.LID - 0.5), bezel, lid, { cast: false }); glass.position.set(0, LAP.LID / 2, 0.012);
  const cv = document.createElement('canvas'); cv.width = 1400; cv.height = Math.round(1400 * LAP.SH / LAP.SW);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(LAP.SW, LAP.SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const SY = LAP.LID / 2 + 0.45; scr.position.set(0, SY, 0.02); lid.add(scr);
  const camDot = add(new THREE.CircleGeometry(0.16, 16), std('#222', 0.3), lid, { cast: false }); camDot.position.set(0, LAP.LID - 0.62, 0.03);
  // a bead of dark rubber along the bezel, and the soft contact shadow
  blob(LAP.W * 1.5, LAP.D * 1.6, g, 0.02, 0.6);
  g.userData = { lid, scr, cv, tex, state: '', screenAt: (x, y) => V((x - 0.5) * LAP.SW, SY + (0.5 - y) * LAP.SH, 0.05) };
  drawHB(g, { find: 0, dl: 0, run: 0, tune: 0 });
  return g;
}

// ------------------------------------------------------------------ the app on the screen
const MODELS = [
  ['Qwen/Qwen2.5-0.5B-Instruct', 'Text generation', '0.5B', 'fits', 1],
  ['google/gemma-2-2b-it', 'Text generation', '2.6B', 'fits', 1],
  ['microsoft/Phi-3-mini-4k-instruct', 'Text generation', '3.8B', 'tight', 0],
  ['meta-llama/Llama-3.1-8B-Instruct', 'Text generation', '8B', 'too big', -1],
];
const CODE = [
  [['k', 'from '], ['t', 'transformers '], ['k', 'import '], ['t', 'pipeline']],
  [],
  [['t', 'chat = pipeline('], ['s', '"text-generation"'], ['t', ',']],
  [['t', '    model='], ['s', '"Qwen/Qwen2.5-0.5B-Instruct"'], ['t', ')']],
  [['t', 'out = chat('], ['s', '"Explain deep sleep in one line."'], ['t', ', max_new_tokens='], ['n', '40'], ['t', ')']],
  [['k', 'print'], ['t', '(out['], ['n', '0'], ['t', ']['], ['s', '"generated_text"'], ['t', '])']],
];
const LOGS = ['$ python main.py   · env: qwen2.5-0.5b (venv)', 'Loading weights  ████████████  988 MB', 'Device: cpu · 2.1 s to first token'];
const ANSWER = 'During deep sleep, the hippocampus replays the day and passes it on.';
function rr(x, X, y, w, h, r) { x.beginPath(); x.roundRect(X, y, w, h, r); }
// st: find (search typed, a model picked), dl (download), run (code runs, logs and the answer stream), tune (loss curve)
export function drawHB(g, st) {
  const q = (v) => Math.round(clamp(v) * 120) / 120;
  const key = [q(st.find), q(st.dl), q(st.run), q(st.tune)].join();
  const d = g.userData; if (key === d.state) return; d.state = key;
  const x = d.cv.getContext('2d'), W = d.cv.width, H = d.cv.height;
  x.fillStyle = '#f6f6f4'; x.fillRect(0, 0, W, H);
  // title bar
  x.fillStyle = '#ececea'; x.fillRect(0, 0, W, 54);
  [['#ff5f57', 28], ['#febc2e', 52], ['#28c840', 76]].forEach(([c, cx]) => { x.fillStyle = c; x.beginPath(); x.arc(cx, 27, 8, 0, 7); x.fill(); });
  x.fillStyle = INK; x.font = F(600, 22); x.textAlign = 'center'; x.fillText('HuggingBox', W / 2, 35); x.textAlign = 'left';
  // sidebar: the step that's running is highlighted
  const step = st.tune > 0.02 ? 3 : st.run > 0.02 ? 2 : 1;
  x.fillStyle = '#efefec'; x.fillRect(0, 54, 250, H - 54);
  x.fillStyle = HFY; rr(x, 26, 82, 34, 34, 9); x.fill(); x.fillStyle = INK; x.font = F(700, 16); x.textAlign = 'center'; x.fillText('hb', 43, 105); x.textAlign = 'left';
  x.font = F(600, 21); x.fillText('HuggingBox', 72, 106);
  ['Browse', 'Workspace', 'Fine-tune'].forEach((t, i) => {
    const y = 160 + i * 58, on = step === i + 1;
    if (on) { x.fillStyle = '#ffffff'; rr(x, 16, y - 4, 218, 46, 10); x.fill(); x.strokeStyle = 'rgba(0,0,0,.07)'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = on ? INK : INK2; x.font = F(on ? 600 : 500, 22); x.fillText(t, 36, y + 26);
  });
  x.fillStyle = INK3; x.font = FM(500, 15); x.fillText('ENVIRONMENTS', 30, 380);
  const envs = st.dl > 0.98 ? ['qwen2.5-0.5b', 'whisper-small', 'sdxl-turbo'] : ['whisper-small', 'sdxl-turbo'];
  envs.forEach((e, i) => { x.fillStyle = i === 0 && st.dl > 0.98 ? '#22b85c' : '#c8c8c4'; x.beginPath(); x.arc(38, 414 + i * 36, 6, 0, 7); x.fill(); x.fillStyle = INK2; x.font = FM(400, 17); x.fillText(e, 54, 420 + i * 36); });
  // main panel: each step slides in from the right as the last one leaves to the left
  const MX = 250, MW = W - MX;
  const tRun = sm(lin(st.run, 0, 0.16)), tTune = sm(lin(st.tune, 0, 0.16));
  x.save(); x.beginPath(); x.rect(MX, 54, MW, H - 54); x.clip();
  const pane = (off, f) => { if (off <= -1 || off >= 1) return; x.save(); x.translate(MX + off * MW, 54); f(MW, H - 54); x.restore(); };
  pane(-tRun, (w, h) => browsePane(x, w, h, st));
  pane(1 - tRun - tTune, (w, h) => runPane(x, w, h, st));
  pane(1 - tTune, (w, h) => tunePane(x, w, h, st));
  x.restore();
  d.tex.needsUpdate = true;
}
function browsePane(x, w, h, st) {
  const P = 40;
  x.fillStyle = INK; x.font = F(600, 34); x.fillText('Browse models', P, 64);
  x.fillStyle = INK3; x.font = F(400, 19); x.fillText('from huggingface.co · checked against this machine (16 GB)', P, 96);
  // search box, typed
  x.fillStyle = '#ffffff'; rr(x, P, 120, w - 2 * P, 58, 12); x.fill(); x.strokeStyle = st.find > 0.02 ? INK : 'rgba(0,0,0,.12)'; x.lineWidth = 2; x.stroke();
  const qtxt = 'small chat model', n = Math.round(lin(st.find, 0.0, 0.35) * qtxt.length);
  x.fillStyle = n ? INK : INK3; x.font = F(400, 23); x.fillText(n ? qtxt.slice(0, n) : 'Search models', P + 22, 157);
  if (n && n < qtxt.length) { const tw = x.measureText(qtxt.slice(0, n)).width; x.fillStyle = INK; x.fillRect(P + 24 + tw, 136, 2, 28); }
  const shown = sm(lin(st.find, 0.3, 0.5)), pick = sm(lin(st.find, 0.62, 0.8));
  MODELS.forEach(([name, task, size, fit, ok], i) => {
    const y = 200 + i * 106, a = clamp(shown * 4 - i * 0.6);
    if (a <= 0) return;
    x.globalAlpha = a;
    const sel = i === 0 && pick > 0;
    x.fillStyle = '#ffffff'; rr(x, P, y, w - 2 * P, 92, 14); x.fill();
    x.strokeStyle = sel ? `rgba(20,20,22,${pick})` : 'rgba(0,0,0,.08)'; x.lineWidth = sel ? 3 : 2; x.stroke();
    x.fillStyle = INK; x.font = F(600, 24); x.fillText(name, P + 24, y + 40);
    x.fillStyle = INK2; x.font = F(400, 18); x.fillText(`${task}  ·  ${size} params`, P + 24, y + 70);
    const cw = 118, cx = w - P - 24 - cw;
    x.fillStyle = ok > 0 ? '#dff5e6' : ok === 0 ? '#fff1cf' : '#fde2dc'; rr(x, cx, y + 26, cw, 40, 20); x.fill();
    x.fillStyle = ok > 0 ? '#178a44' : ok === 0 ? '#9a6b00' : '#b5321a'; x.font = FM(500, 17); x.textAlign = 'center'; x.fillText(fit, cx + cw / 2, y + 52); x.textAlign = 'left';
    if (sel) {   // the download button, then its progress
      const bx = cx - 196, bw = 176;
      if (st.dl <= 0) { x.fillStyle = INK; rr(x, bx, y + 24, bw, 44, 22); x.fill(); x.fillStyle = '#fff'; x.font = F(600, 19); x.textAlign = 'center'; x.fillText('Download', bx + bw / 2, y + 53); x.textAlign = 'left'; }
      else {
        x.fillStyle = '#e8e8e4'; rr(x, bx, y + 40, bw, 12, 6); x.fill(); x.fillStyle = st.dl > 0.98 ? '#22b85c' : INK; rr(x, bx, y + 40, Math.max(12, bw * st.dl), 12, 6); x.fill();
        x.fillStyle = INK2; x.font = FM(400, 15); x.fillText(st.dl > 0.98 ? 'ready · env made' : `${Math.round(988 * st.dl)} / 988 MB`, bx, y + 30);
      }
    }
    x.globalAlpha = 1;
  });
}
function runPane(x, w, h, st) {
  const P = 40;
  x.fillStyle = INK; x.font = F(600, 30); x.fillText('Workspace · qwen2.5-0.5b', P, 58);
  x.fillStyle = INK3; x.font = F(400, 18); x.fillText('Generated starter code. Edit it, then run it in the model\'s own environment.', P, 88);
  // editor
  x.fillStyle = '#1b1c20'; rr(x, P, 110, w - 2 * P, 318, 14); x.fill();
  x.fillStyle = '#2a2b31'; rr(x, P, 110, w - 2 * P, 42, [14, 14, 0, 0]); x.fill();
  x.fillStyle = '#c9c9cf'; x.font = FM(500, 16); x.fillText('main.py', P + 20, 137);
  const runBtn = sm(lin(st.run, 0.18, 0.26));
  x.fillStyle = runBtn > 0.5 ? '#22b85c' : '#ffffff'; rr(x, w - P - 108, 117, 92, 28, 14); x.fill();
  x.fillStyle = runBtn > 0.5 ? '#fff' : INK; x.font = F(600, 16); x.fillText(runBtn > 0.5 ? 'Running' : '▶  Run', w - P - 92, 137);
  const col = { k: '#ff8a5c', t: '#e8e8ec', s: '#9fe3a4', n: '#8cc8ff' };
  CODE.forEach((line, i) => {
    let cx = P + 64; x.fillStyle = '#5c5d66'; x.font = FM(400, 19); x.fillText(String(i + 1), P + 22, 190 + i * 38);
    for (const [c, t] of line) { x.fillStyle = col[c]; x.fillText(t, cx, 190 + i * 38); cx += x.measureText(t).width; }
  });
  // run log, then the answer streams in
  const ly = 448;
  x.fillStyle = '#ffffff'; rr(x, P, ly, w - 2 * P, h - ly - 30, 14); x.fill(); x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 2; x.stroke();
  x.fillStyle = INK3; x.font = FM(500, 15); x.fillText('OUTPUT', P + 20, ly + 32);
  LOGS.forEach((l, i) => { const a = sm(lin(st.run, 0.26 + i * 0.08, 0.3 + i * 0.08)); if (a <= 0) return; x.globalAlpha = a; x.fillStyle = INK2; x.font = FM(400, 17); x.fillText(l, P + 20, ly + 64 + i * 28); x.globalAlpha = 1; });
  const n = Math.round(lin(st.run, 0.55, 0.92) * ANSWER.length);
  if (n > 0) {
    x.fillStyle = INK; x.font = F(500, 22);
    const words = ANSWER.slice(0, n).split(' '); let line = '', yy = ly + 160;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > w - 2 * P - 60) { x.fillText(line, P + 20, yy); line = wd; yy += 32; } else line = t; }
    x.fillText(line, P + 20, yy);
  }
}
function tunePane(x, w, h, st) {
  const P = 40;
  x.fillStyle = INK; x.font = F(600, 30); x.fillText('Fine-tune · qwen2.5-0.5b', P, 58);
  x.fillStyle = INK3; x.font = F(400, 18); x.fillText('LoRA on my own examples · curve illustrative', P, 88);
  const cx = P, cy = 112, cw = w - 2 * P, ch = h - cy - 110;
  x.fillStyle = '#ffffff'; rr(x, cx, cy, cw, ch, 14); x.fill(); x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 2; x.stroke();
  const gx = cx + 70, gy = cy + 30, gw = cw - 110, gh = ch - 80;
  x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(gx, gy + gh * i / 4); x.lineTo(gx + gw, gy + gh * i / 4); x.stroke(); }
  x.fillStyle = INK3; x.font = FM(400, 15); ['2.4', '1.8', '1.2', '0.6', '0'].forEach((t, i) => x.fillText(t, gx - 44, gy + gh * i / 4 + 5));
  x.fillText('steps →', gx + gw - 64, gy + gh + 34); x.fillText('loss', gx - 44, gy - 10);
  const prog = lin(st.tune, 0.15, 0.9), N = 120, loss = (t, e) => 0.62 + 1.7 * Math.exp(-4.2 * t) + (e ? 0.08 + 0.12 * t * t : 0);
  for (const [e, c, lw] of [[1, '#495ac8', 6], [0, SIG, 7]]) {
    x.strokeStyle = c; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath();
    const m = Math.floor(N * prog);
    for (let i = 0; i <= m; i++) { const t = i / N, v = loss(t, e) + (hash(i * 3.1 + e) - 0.5) * (e ? 0.03 : 0.07) * (1 - t * 0.5); const px = gx + gw * t, py = gy + gh * (1 - v / 2.4); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
  }
  const cur = loss(prog, 0);
  x.fillStyle = '#d03e12'; x.font = F(600, 26); x.fillText(`train loss ${cur.toFixed(2)}`, cx, cy + ch + 42);
  x.fillStyle = '#495ac8'; x.font = F(600, 26); x.fillText(`eval loss ${loss(prog, 1).toFixed(2)}`, cx + 230, cy + ch + 42);
  x.fillStyle=INK2; x.fillText(`step ${Math.round(prog * 600)} / 600`, cx + 470, cy + ch + 42);
  if (st.tune > 0.92) { x.fillStyle = '#22b85c'; x.font = F(600, 20); x.fillText('✓ saved adapter', w - P - 170, cy + ch + 42); }
}
