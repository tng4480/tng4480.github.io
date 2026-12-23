// The monitor standing behind the case, and what the app shows on it.
import { STORY, TITLE } from '../../tldr/src/story.js'; // the next chapter's own words, so the two always agree
import { THREE, mat, mesh, slab, block, rounded, canvas, tex, panelMat, clamp01 } from './kit.js';
export const SHEET = 206; // where the written page starts, in monitor pixels
export const PX = [1920, 1080], SIZE = [60, 33.75], AT = [6, 32, -42];
const INK = '#1a43c0', TEXT = '#1b211f', SOFT = '#59615d', RULE = '#cfd0c8', PAPER = '#f8f7f2', OK = '#146744';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Georgia, serif', SANS = '"Instrument Sans", Arial, sans-serif';
export const PROMPT = 'What do heat pipes do in a computer?', FIRST = 'Hello';
const MONO = '"SF Mono", Menlo, Consolas, monospace', slug = (m) => m.name.toLowerCase().replaceAll(' ', '-') + '-q4_k_m.gguf';
export const ANSWER = 'They move heat away from the processor. Liquid inside boils at the hot end, travels as vapour to the cooler fins, condenses, and wicks back to start again.';
const ASK = 'Write a story about a small plane.', PAGE = '#e6e9ec', BLACK = '#0c111b', LIT = '"Literata", Georgia, serif';
export const pixelAt = (x, y) => [AT[0] + (x / PX[0] - .5) * SIZE[0], AT[1] + (.5 - y / PX[1]) * SIZE[1], AT[2]];

export function buildMonitor() {
  const root = new THREE.Group(), [cv, g] = canvas(...PX), t = tex(cv, 12); t.colorSpace = THREE.SRGBColorSpace;
  const shell = mat({ albedo: [.52, .525, .53], metal: 1, rough: .42, is: 'SATIN' }), bezel = mat({ albedo: [.012, .012, .013], rough: .3, coat: .8, coatRough: .1 });
  root.add(mesh(slab(rounded(61.6, 35.6, .9), -1.5, -.12, .12, 3), shell, ...AT), mesh(slab(rounded(61.3, 35.3, .8), -.2, -.03, .02, 1), bezel, ...AT), mesh(new THREE.PlaneGeometry(...SIZE), panelMat(t, PX), ...AT));
  root.add(mesh(block(5, 26, 1.4, { r: .5, bevel: .1 }), shell, AT[0], -1, AT[2] - 3.4), mesh(block(24, .8, 18, { r: .8, bevel: .15 }), shell, AT[0], -1.4, AT[2] - 2));
  const desk = mat({ albedo: [.36, .30, .235], rough: .6, coat: .25, coatRough: .3, is: 'PAINT', grain: .5 }), wall = mat({ albedo: [.60, .60, .585], rough: .9, is: 'PAINT', grain: .3 });
  root.add(mesh(new THREE.PlaneGeometry(400, 150).rotateX(-Math.PI / 2), desk, 0, -1.4, 10), mesh(new THREE.PlaneGeometry(600, 300), wall, 0, 100, -66));
  root.traverse((o) => { o.castShadow = false; });

  const text = (s, x, y, size, color, family = SANS, weight = 400) => { g.font = `${weight} ${size}px ${family}`; g.fillStyle = color; g.fillText(s, x, y); return g.measureText(s).width; };
  function wrap(s, x, y, width, lead) { let line = ''; for (const w of s.split(' ')) { if (g.measureText(line + w).width > width) { g.fillText(line, x, y); y += lead; line = ''; } line += w + ' '; } g.fillText(line, x, y); return [x + g.measureText(line).width, y]; }
  const rule = (y, x = 150, w = 1620) => { g.fillStyle = RULE; g.fillRect(x, y, w, 2); };
  let was = '', em = 80, set = null;
  // The story, set once for this window: heading alone in the middle of the page, the first line a screen below it.
  function compose(size) { em = size; const body = Math.min(42, em * .62 + (em < 50 ? 5 : 0)), lead = body * 1.5, wide = em < 50 ? em * 12.6 : body * 20, high = PX[1] - SHEET, rows = []; let y = high / 2 + high * .56, n = 0;
    g.font = `400 ${body}px ${LIT}`; g.letterSpacing = '0px'; for (const para of STORY) { let line = []; const flush = () => { rows.push({ line, y, n }); n += line.length; line = []; y += lead; }; for (const w of para.replace(/[[\]]/g, '').split(' ')) { if (line.length && g.measureText([...line, w].join(' ')).width > wide) flush(); line.push(w); } flush(); y += lead * .55; }
    set = { body, wide, high, rows, n }; was = ''; }
  function write({ typed, words, back, model }) {
    const { body, wide, high, rows, n } = set, w = words * (n + 4) - 4, left = PX[0] / 2 - wide / 2, ask = ASK.slice(0, Math.round(ASK.length * typed)), busy = typed === 1 && words < 1;
    const slim = em < 50, x0 = slim ? 610 : 150, x1 = slim ? 1310 : 1770; // a phone only sees the middle of the monitor
    text(ask, x0, 175, 34, TEXT); if (typed < 1) { g.fillStyle = INK; g.fillRect(x0 + 2 + g.measureText(ask).width, 146, 3, 38); }
    g.font = `400 28px ${SANS}`; const mw = g.measureText(model.name).width; if (!slim) text(model.name, 1580 - mw, 174, 28, SOFT);
    g.fillStyle = INK; g.beginPath(); g.roundRect(x1 - 150, 134, 150, 58, 4); g.fill(); g.font = `500 32px ${SANS}`; const lab = busy ? 'Stop' : 'Run'; text(lab, x1 - 75 - g.measureText(lab).width / 2, 174, 32, '#fffefa', SANS, 500);
    g.save(); g.beginPath(); g.rect(0, SHEET, PX[0], high); g.clip(); g.fillStyle = PAGE; g.fillRect(0, SHEET, PX[0], high);
    let i = 0; while (i < rows.length - 1 && w >= rows[i + 1].n) i++; const row = rows[i], next = rows[i + 1]?.y ?? row.y, at = w <= 0 ? rows[0].y : row.y + (next - row.y) * (w - row.n) / row.line.length;
    const start = clamp01((words * (n + 4)) / 4), roll = Math.max(0, at - high * .70) * start * (1 - back); g.translate(0, SHEET - roll);
    g.font = `400 ${em}px ${LIT}`; g.fillStyle = BLACK; const t = TITLE.slice(0, Math.ceil(TITLE.length * start - 1e-6)), full = g.measureText(TITLE), base = high / 2 + (full.fontBoundingBoxAscent - full.fontBoundingBoxDescent) / 2; g.fillText(t, PX[0] / 2 - full.width / 2, base);
    g.font = `400 ${body}px ${LIT}`; for (const r of rows) { const m = Math.min(r.line.length, Math.floor(w - r.n)); if (m <= 0) break; if (r.y - roll < -body || r.y - roll > high + body) continue; const s = r.line.slice(0, m).join(' '); g.fillText(s, left, r.y); if (busy && r === row) { g.fillStyle = INK; g.fillRect(left + g.measureText(s).width + body * .2, r.y - body * .8, 4, body); g.fillStyle = BLACK; } }
    g.restore();
  }
  // typed: 0 to 1 through the edit to the prompt. run: the button has been pressed. words: how much has come back.
  function draw({ tab, typed, run, words, model, trained, back }) {
    const edit = typed < .15 ? FIRST.slice(0, Math.round(FIRST.length * (1 - typed / .15))) : PROMPT.slice(0, Math.round(PROMPT.length * (typed - .15) / .85));
    const key = [tab, tab === 'Playground' ? typed : edit, run, words, model.name, trained, back].join(); if (key === was) return; was = key;
    g.fillStyle = PAPER; g.fillRect(0, 0, ...PX); g.textBaseline = 'alphabetic';
    g.save(); g.translate(172, 72); g.strokeStyle = INK; g.lineWidth = 3; for (const a of [0, 60, 120]) { g.save(); g.rotate(a * Math.PI / 180); g.beginPath(); g.ellipse(0, 0, 9, 24, 0, 0, 7); g.stroke(); g.restore(); } g.restore();
    text('HuggingBox', 212, 85, 38, TEXT, SERIF);
    let x = 500; for (const n of ['Discover', 'Playground', 'Model Lab']) { const w = text(n, x, 84, 32, n === tab ? INK : SOFT, SANS, n === tab ? 500 : 400); if (n === tab) { g.fillStyle = INK; g.fillRect(x, 116, w, 4); } x += w + 54; }
    rule(119);
    if (tab === 'Discover') {
      text(model.name, 150, 214, 68, TEXT, SERIF); 
      g.fillStyle = INK; g.beginPath(); g.roundRect(900, 160, 150, 66, 4); g.fill(); text(run && words < ANSWER.split(' ').length ? 'Stop' : 'Run', run && words < ANSWER.split(' ').length ? 940 : 945, 205, 36, '#fffefa', SANS, 500);
      g.fillStyle = '#fffefa'; g.fillRect(150, 256, 1620, 430); g.strokeStyle = RULE; g.lineWidth = 2; g.strokeRect(150, 256, 1620, 430);
      text('huggingbox_main.py, editable', 178, 300, 26, SOFT);
      const code = [['from llama_cpp import Llama'], [`llm = Llama("${slug(model)}")`], [''], ['prompt = "', edit, '"'], ['reply = llm.create_chat_completion('], ['    messages=[{"role": "user", "content": prompt}])'], ['print(reply["choices"][0]["message"]["content"])']];
      code.forEach((c, i) => { const y = 354 + i * 48; if (c.length > 1) { g.fillStyle = '#ebeffb'; g.fillRect(152, y - 35, 1616, 48); } let cx = 178; c.forEach((t, j) => { cx += text(t, cx, y, 31, j === 1 ? INK : TEXT, MONO); if (j === 1 && !run) { g.fillStyle = INK; g.fillRect(cx + 1, y - 28, 3, 36); } }); });
      text(run ? 'Output, from this computer' : 'Output', 150, 752, 30, SOFT);
      if (words > 0) { g.font = `400 40px ${SANS}`; g.fillStyle = TEXT; const all = ANSWER.split(' '), [cx, cy] = wrap(all.slice(0, words).join(' '), 150, 812, 960, 56); if (words < all.length) { g.fillStyle = INK; g.fillRect(cx, cy - 33, 4, 42); } }
    } else if (tab === 'Playground') write({ typed, words, back, model });
    else {
      text('Fine-tune', 150, 262, 78, TEXT, SERIF); text('Teach Qwen2.5 0.5B from your own examples.', 152, 326, 34, SOFT); rule(380);
      text('Prompt', 150, 440, 30, SOFT); text('Answer', 760, 440, 30, SOFT);
      [['Fan is loud at idle', 'Cooling'], ['Screen stays black', 'Display'], ['Files copy slowly', 'Storage'], ['No sound from speakers', 'Audio']].forEach(([a, b], i) => { rule(468 + i * 84, 150, 960); text(a, 150, 523 + i * 84, 40, TEXT); text(b, 760, 523 + i * 84, 40, TEXT); });
      rule(804, 150, 960); g.fillStyle = INK; g.beginPath(); g.roundRect(150, 856, 330, 84, 4); g.fill(); text(trained ? 'Training…' : 'Train adapter', 188, 910, 38, '#fffefa', SANS, 500);
      text('The original model stays unchanged.', 520, 910, 32, SOFT);
    }
    t.needsUpdate = true;
  }
  return { root, draw, compose, total: ANSWER.split(' ').length };
}
