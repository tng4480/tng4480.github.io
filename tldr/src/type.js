// Typesets the story once into a texture. Units: 1 = one line of text.
// red = the page as written, green = the key phrases a little heavier, blue = the area each phrase covers.
import { TITLE, NOTE, WORDS } from './story.js';

export const FONT = 'Literata', EM = .665;
const SERIF = (px, w = 400) => `${w} ${px}px "${FONT}", Georgia, serif`;

function breakLines(widths, space, measure, list) { // least-squares ragged right: no short, lonely lines
  const n = widths.length, cost = Array(n + 1).fill(Infinity), next = Array(n + 1).fill(n); cost[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    let w = -space;
    for (let j = i; j < n; j++) {
      w += widths[j] + space; if (w > measure) break;
      const last = j === n - 1, slack = (measure - w) / measure, words = j - i + 1;
      const c = (last ? (words < 3 ? .12 : 0) : slack * slack) + (!last && list[j].key && list[j].key === list[j + 1].key ? .08 : 0) + cost[j + 1];
      if (c < cost[i]) { cost[i] = c; next[i] = j + 1; }
    }
  }
  const lines = []; for (let i = 0; i < n; i = next[i]) lines.push([i, next[i]]); return lines;
}

export function typeset({ measure, titleSize, density }) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { alpha: false });
  const u = density, px = EM * u; g.font = SERIF(px); g.fontKerning = 'normal';
  const space = g.measureText(' ').width / u, rows = [];
  let y = 0; // baseline of the first line of text
  for (const para of WORDS) {
    const ws = para.map((w) => g.measureText(w.text).width / u);
    for (const [a, b] of breakLines(ws, space, measure, para)) { rows.push({ words: para.slice(a, b), ws: ws.slice(a, b), y }); y -= 1; }
    y -= .5;
  }
  const last = rows.at(-1).y, pad = 1, titleY = 1.95, top = titleY + titleSize + .2, bottom = last - 1;
  const w = measure + pad * 2, h = top - bottom;
  cv.width = Math.round(w * u); cv.height = Math.round(h * u);
  const X = (x) => (x + pad) * u, Y = (v) => (top - v) * u;
  g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
  g.fontKerning = 'normal'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  // title and byline
  g.fillStyle = '#f00'; g.font = SERIF(titleSize * u, 400);
  g.fillText(TITLE, X(-.05 * titleSize), Y(titleY + .55));
  const tm = g.measureText(TITLE), em = titleSize * u; // the middle of the title's line box, which is where a centred line of HTML puts it
  const title = { size: titleSize, x: -measure / 2 - .05 * titleSize + tm.width / u / 2, y: titleY + .55 + (tm.fontBoundingBoxAscent - tm.fontBoundingBoxDescent) / em / 2 * titleSize, foot: titleY };
  // reading order, one flat box per word, so the story can arrive the way a model writes it
  const oc = document.createElement('canvas'), o = oc.getContext('2d', { alpha: false }), q = 12; oc.width = Math.round(w * q); oc.height = Math.round(h * q); o.fillStyle = '#000'; o.fillRect(0, 0, oc.width, oc.height);
  let turn = 1; const order = (x0, x1, y0, y1) => { o.fillStyle = `rgb(${turn},0,0)`; turn++; o.fillRect(Math.round((x0 + pad) * q), Math.round((top - y1) * q), Math.round((x1 - x0) * q), Math.round((y1 - y0) * q)); };
  order(-.5, measure, titleY - .75, titleY); let end = null;
  g.font = `400 ${.5 * u}px "Instrument Sans", sans-serif`;
  g.fillText(NOTE, X(0), Y(titleY - .42));
  g.font = SERIF(px);
  for (const r of rows) {
    let x = 0, mark = null; const by = Y(r.y);
    const flush = () => { if (!mark) return; end = { a: mark.a - .09 - measure / 2, b: mark.b + .09 - measure / 2, y0: r.y - .22, y1: r.y + .56 }; g.fillStyle = '#00f'; g.beginPath(); g.roundRect(X(mark.a - .09), by - .56 * u, (mark.b - mark.a + .18) * u, .78 * u, .07 * u); g.fill(); mark = null; };
    r.words.forEach((w, i) => {
      g.fillStyle = '#f00'; g.fillText(w.text, X(x), by); order(x - space / 2, x + r.ws[i] + space / 2, r.y - .34, r.y + .66);
      if (w.key) {
        const part = w.text.slice(0, w.len), end = x + g.measureText(part).width / u;
        g.fillStyle = g.strokeStyle = '#0f0'; g.lineWidth = .034 * px; g.globalCompositeOperation = 'lighten';
        g.strokeText(part, X(x), by); g.fillText(part, X(x), by); g.globalCompositeOperation = 'lighter';
        if (mark && mark.key === w.key) mark.b = end; else { flush(); mark = { key: w.key, a: x, b: end }; }
      }
      x += r.ws[i] + space;
    });
    flush();
  }
  return { canvas: cv, density: u, w, h, left: -measure / 2 - pad, top, last, measure, title, order: oc, words: turn, end, rows: rows.length, gust: rows.find((r) => r.words.some((w) => w.text === 'gust')).y };
}

// One word for the lens. The coloured letter always sits on the same spot, which is what keeps the eye still.
const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 512;
export const WORD_W = 4, anchorAt = (n) => n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : 3; // the same letter tldr picks
export function setWord({ text, key }) {
  const g = wc.getContext('2d', { alpha: false }); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 512);
  g.globalCompositeOperation = 'lighter'; g.textBaseline = 'alphabetic'; g.fontKerning = 'normal'; g.font = SERIF(290, key ? 700 : 400);
  let i = Math.min(anchorAt(text.length), text.length - 1); while (i > 0 && !/[a-z0-9]/i.test(text[i])) i--;
  const before = g.measureText(text.slice(0, i)).width, letter = g.measureText(text[i]).width, x = 2048 * .36 - before - letter / 2;
  g.fillStyle = '#f00'; g.fillText(text.slice(0, i), x, 335); g.fillText(text.slice(i + 1), x + before + letter, 335);
  g.fillStyle = '#0f0'; g.fillText(text[i], x + before, 335);
  return wc;
}
