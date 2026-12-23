// Mouse, keys, touch or a gamepad, all reduced to: how far to bank, how far to climb, rudder, and power.
const { min, max, abs, sign } = Math, clamp = (x, a = -1, b = 1) => min(b, max(a, x));
export function createInput(el, coarse) {
  const keys = new Set();
  const down = action => codes[action].some(code => keys.has(code));
  const steering = () => down('l') || down('r') || down('u') || down('d');
  const heard = {}, fire = (k, v) => heard[k]?.(v), mouse = { x: 0, y: 0, on: false, x0: null, y0: 0 }, stick = { id: null, x: 0, y: 0, x0: 0, y0: 0 }, out = { x: 0, y: 0, yaw: 0, power: .36 }; let cruise = .36, lastTouch = null, fast = false, woke = false, tap = { k: 0, t: 0 };
  const wake = () => { if (!woke) { woke = true; fire('wake'); } }, MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', KeyQ: 'yl', KeyE: 'yr', ShiftLeft: 'fast', ShiftRight: 'fast', Space: 'slow' };
  const codes = {};
  for (const [code, action] of Object.entries(MAP)) (codes[action] ??= []).push(code);
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = MAP[e.code]; if (k) { if (e.code === 'Space' && e.target.closest?.('button,a')) return; e.preventDefault(); wake(); if (k.length === 1) mouse.on = false; if (!e.repeat && !down(k) && (k === 'l' || k === 'r')) { const d = k === 'l' ? -1 : 1, t = performance.now(); if (tap.k === d && t - tap.t < 260) fire('roll', d); tap = { k: d, t }; } keys.add(e.code); return; } if (e.repeat) return; if (e.code === 'KeyR') fire('restart'); if (e.code === 'KeyC') fire('view'); if (e.code === 'KeyM') fire('sound'); if (e.code === 'KeyN') fire('map'); });
  addEventListener('keyup', e => { keys.delete(e.code); });
  function clear() {
    keys.clear();
    mouse.on = false; mouse.x = mouse.y = 0; mouse.x0 = null;
    stick.id = null; stick.x = stick.y = 0;
    lastTouch = null; tap.k = 0; fast = false;
    if (tf) for (const b of document.querySelectorAll('[data-fast]')) b.classList.remove('on');
    tf = false;
  }
  addEventListener('blur', clear);
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') { if (e.pointerId === stick.id) { const R = min(innerWidth, innerHeight) * .20; let x = (e.clientX - stick.x0) / R, y = (e.clientY - stick.y0) / R; const l = Math.hypot(x, y); if (l * R > 14) lastTouch = null; if (l > 1.15) { stick.x0 += (x - x / l * 1.15) * R; stick.y0 += (y - y / l * 1.15) * R; x /= l; y /= l; } stick.x = clamp(x); stick.y = clamp(-y); } return; }
    // Throttle and rudder are independent of the mouse. Only keyboard steering takes over.
    if (e.target.closest?.('button,a,header')) { mouse.on = false; mouse.x0 = null; return; }
    if (mouse.x0 === null) { mouse.x0 = e.clientX; mouse.y0 = e.clientY; } if (!mouse.on && Math.hypot(e.clientX - mouse.x0, e.clientY - mouse.y0) < 14) return; if (!mouse.on && steering()) return; mouse.on = true; wake(); const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1, dead = (v, d, g) => clamp(sign(v) * max(0, abs(v) - d) * g); mouse.x = dead(x, .05, 1.45); mouse.y = -dead(y, .07, 1.4); mouse.x0 = e.clientX; mouse.y0 = e.clientY; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.x = mouse.y = 0; fast = false; });
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { fast = e.button === 0; return; } e.preventDefault(); wake(); if (stick.id === null) { mouse.on = false; mouse.x0 = null; stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = stick.y = 0; const t = performance.now();
    if (lastTouch && t - lastTouch.t < 240 && Math.hypot(e.clientX - lastTouch.x, e.clientY - lastTouch.y) < 48) {
      fire('roll', e.clientX > innerWidth / 2 ? 1 : -1); lastTouch = null;
    } else lastTouch = { t, x: e.clientX, y: e.clientY }; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'mouse') fast = false; if (e.pointerId === stick.id) { if (n === 'pointercancel') lastTouch = null; stick.id = null; stick.x = stick.y = 0; } }); el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('wheel', e => { e.preventDefault(); cruise = clamp(cruise - e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1) * .0006, 0, 1); }, { passive: false }); let tf = false; for (const b of document.querySelectorAll('[data-fast]')) { b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } tf = true; wake(); b.classList.add('on'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { tf = false; b.classList.remove('on'); }); b.addEventListener('contextmenu', e => e.preventDefault()); }
  for (const b of document.querySelectorAll('[data-do]')) b.addEventListener('click', () => { fire(b.dataset.do); b.blur(); });
  let gp = {}, canPoll = !!navigator.getGamepads;
  function gamepad() {
    if (!canPoll) return;
    try { return navigator.getGamepads().find(g => g && g.mapping === 'standard'); }
    catch { canPoll = false; } // Embedded contexts can deny gamepad access.
  }
  return { on: (k, fn) => { heard[k] = fn; }, stick, get touching() { return stick.id !== null; }, clear,
    read(dt) {
      let x = (down('r') ? 1 : 0) - (down('l') ? 1 : 0), y = (down('u') ? 1 : 0) - (down('d') ? 1 : 0), yaw = (down('yr') ? 1 : 0) - (down('yl') ? 1 : 0), go = down('fast') || fast || tf, ease = down('slow');
      if (mouse.on && !x && !y) { x = mouse.x; y = mouse.y; } if (stick.id !== null) { x = stick.x; y = stick.y; }
      const p = gamepad(); if (p) { const z = v => abs(v) < .12 ? 0 : v; if (z(p.axes[0]) || z(p.axes[1])) { x = z(p.axes[0]); y = -z(p.axes[1]); wake(); } yaw += z(p.axes[2]); go ||= p.buttons[7].value > .2; ease ||= p.buttons[6].value > .2; if (p.buttons[3].pressed && !gp.r) fire('restart'); if (p.buttons[1].pressed && !gp.s) fire('roll', x < 0 ? -1 : 1); gp = { r: p.buttons[3].pressed, s: p.buttons[1].pressed }; }
      out.x = clamp(x); out.y = y ? clamp(-y) : 0; out.yaw = clamp(yaw); out.power = go ? 1 : ease ? 0 : cruise; return out; } };
}
