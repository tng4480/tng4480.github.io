// Keeps the frame rate by giving up detail, and gives the detail back when there is room for it again.
// It only sees how long frames took. Drops are quick. Returns are trials: one that fails is undone and the next waits longer.
// If going all the way down does not help, the pixels were not the trouble (a 30 Hz display, a busy processor), so the
// picture is put back.

/** share of full resolution, reach of fine detail, simpler light. The first is the full picture. */
export const LEVELS = [[1, 1, 0], [.9, .85, 0], [.8, .7, 1], [.69, .57, 1], [.59, .47, 1], [.5, .4, 1]];
const SLOW = 20.5, GOOD = 18, WINDOW = 700, TRIAL = 5000, WAIT = 7000, LONGEST = 120000, HOLD = 60000;

export function createQuality(last = LEVELS.length - 1) {
  let level = 0, sum = 0, n = 0, worst = 0, second = 0, skip = 900, bad = 0, calm = 0, wait = WAIT, trial = 0, hold = 0, holding = HOLD, fell = null, ms = 0, stalls = 0;
  const clear = () => { sum = n = worst = second = 0; }, go = to => { level = to; bad = calm = 0; skip = 250; clear(); return true; };
  return {
    get level() { return level; }, get ms() { return ms; },
    /** After the graphics memory was lost: come back lighter, and be slow to ask for more. */
    ease() { trial = hold = 0; fell = null; wait = 30000; go(Math.min(last, level + 2)); },
    /** The picture was away; what was measured no longer counts. */
    pause() { clear(); stalls = 0; skip = 400; },
    /** One frame's time in ms. True when the level has changed. */
    frame(raw) {
      if (raw > 250) { if (++stalls < 3) { clear(); return false; } } else stalls = 0; // one or two are a stall; more are the rate
      if (skip > 0) { skip -= raw; return false; }
      sum += raw; n++; if (raw > worst) { second = worst; worst = raw; } else if (raw > second) second = raw;
      if (sum < WINDOW || n < (raw > 100 ? 4 : 8)) return false;
      const span = sum; ms = (sum - worst - second) / (n - 2); clear(); // two odd frames in a window are let go
      if (hold > 0) { hold -= span; if (ms < fell.ms * 1.35) return false; hold = 0; fell = null; }
      if (ms > SLOW) {
        calm = 0; if (++bad < 2 && ms < 28 && !trial) return false;
        if (trial) { trial = 0; wait = Math.min(LONGEST, wait * 2); return go(level + 1); }
        fell ??= { level, ms };
        if (level < last) return go(Math.min(last, level + (ms > 45 ? 3 : ms > 28 ? 2 : 1)));
        if (fell.level < last && ms > fell.ms * .88) { hold = holding; holding = Math.min(holding * 2, 480000); return go(fell.level); }
        return false;
      }
      bad = 0; fell = null; if (trial && (trial -= span) <= 0) { trial = 0; wait = Math.max(WAIT, wait / 2); }
      if (ms > GOOD || !level) return false;
      if ((calm += span) < wait || trial) return false;
      trial = TRIAL; return go(level - 1);
    },
  };
}
