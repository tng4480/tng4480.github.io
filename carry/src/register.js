// The counter's arithmetic and the reading model. No rendering in here, so it can be tested in Node.

export const DRUMS = 6;            // five black drums and the red tenths barrel
export const STEP = Math.PI / 5;   // one digit = 36 degrees
const SLOP = 0.055;                // lost motion at each pinion, as a fraction of one carry

// tenths: the meter's value counted in tenths, e.g. 99995 = 09999.5
// Returns each drum's position in digits (0 = leftmost). Fractions mean "between digits".
export function positions(tenths) {
  const out = new Array(DRUMS);
  out[DRUMS - 1] = tenths;
  let turn = tenths - Math.floor(tenths);           // how far the driving drum is through its step
  let carrying = mod(Math.floor(tenths), 10) === 9; // it only drives its neighbour on 9 → 0
  let whole = Math.floor(tenths);
  for (let i = DRUMS - 2; i >= 0; i--) {
    whole = Math.floor(whole / 10);
    turn = carrying ? clamp01((turn - SLOP) / (1 - SLOP)) : 0;
    out[i] = whole + turn;
    carrying = carrying && mod(whole, 10) === 9;
  }
  return out;
}

// What one frame says about each black drum: a probability for each digit.
// `hidden` is how much of that drum the glare covers, 0..1.
export function observe(tenths, hidden = []) {
  return positions(tenths).slice(0, 5).map((p, i) => {
    const lo = Math.floor(p), f = p - lo, h = clamp01(hidden[i] || 0);
    return Array.from({ length: 10 }, (_, d) => {
      const seen = d === mod(lo, 10) ? 1 - f : d === mod(lo + 1, 10) ? f : 0;
      return (1 - h) * (seen * 0.98 + 0.002) + h * 0.1;
    });
  });
}

// Every reading a frame allows if its drums are taken one at a time.
export function candidates(frame, floor = 0.05) {
  let list = [0];
  for (const drum of frame) {
    const digits = drum.map((p, d) => [p, d]).filter(([p]) => p > floor).map(([, d]) => d);
    list = list.flatMap((n) => digits.map((d) => n * 10 + d));
  }
  return list;
}

const emission = (frame, n) => {
  let sum = 0;
  for (let i = 4; i >= 0; i--) { sum += Math.log(frame[i][n % 10]); n = Math.floor(n / 10); }
  return sum;
};
// A meter only counts up, and tends to move by a similar amount each time.
const transition = (a, b, step) => (b < a ? -Infinity : -((b - a - step) ** 2) / 2);

// Viterbi: the most likely sequence of whole readings through all frames.
export function viterbi(frames, step = 1) {
  const states = [...new Set(frames.flatMap((f) => {
    const c = f.map((d) => d.indexOf(Math.max(...d))).reduce((n, d) => n * 10 + d, 0);
    const near = []; for (let k = -4; k <= 4; k++) near.push(c + k);
    const half = candidates(f, 0.2); // glare-flattened drums sit at 0.1 and are left to the neighbours
    return [...near, ...half];
  }))].filter((n) => n >= 0 && n < 1e5).sort((a, b) => a - b);
  let score = states.map((n) => emission(frames[0], n));
  const back = [];
  for (const frame of frames.slice(1)) {
    const from = [];
    score = states.map((n) => {
      let best = -Infinity, arg = 0;
      states.forEach((m, k) => { const v = score[k] + transition(m, n, step); if (v > best) { best = v; arg = k; } });
      from.push(arg);
      return best + emission(frame, n);
    });
    back.push(from);
  }
  let k = score.indexOf(Math.max(...score));
  const path = [states[k]];
  for (let t = back.length - 1; t >= 0; t--) { k = back[t][k]; path.unshift(states[k]); }
  return path;
}

export const mod = (a, n) => ((a % n) + n) % n;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
