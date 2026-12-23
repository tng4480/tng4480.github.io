// Where you are, and a small map of where else there is.
const { min, max, hypot, sin, cos, PI } = Math;
export function createHud(head, input, coarse) {
  const $ = s => document.querySelector(s), name = $('.place'), hint = $('.hint'), count = $('.count'), cv = $('.map'), g = cv.getContext('2d'), knob = $('.stick'), nub = $('.stick i'), places = head.places.map(([n, x, z, r]) => ({ n, x, z, r, seen: false })), D = min(devicePixelRatio || 1, 2), P = cv.clientWidth || 132; cv.width = cv.height = P * D;
  const base = document.createElement('canvas'), k = P * D / 3600, X = v => (v + 1800) * k; base.width = base.height = P * D; const paint = () => { const b = base.getContext('2d'); b.clearRect(0, 0, base.width, base.height); b.lineCap = b.lineJoin = 'round'; b.strokeStyle = 'rgba(246,243,236,.62)'; b.lineWidth = 1.7 * D; for (const r of head.river) { b.beginPath(); r.forEach(([x, z], i) => i ? b.lineTo(X(x), X(z)) : b.moveTo(X(x), X(z))); b.stroke(); } for (const p of places) { b.fillStyle = p.seen ? '#ff5a36' : 'rgba(246,243,236,.55)'; b.beginPath(); b.arc(X(p.x), X(p.z), (p.seen ? 2.3 : 1.5) * D, 0, 7); b.fill(); } }; paint();
  let now = null, shown = 0, seen = 0, gone = false, last = -1, moved = 0; const tally = () => { count.textContent = `${seen} of ${places.length} places`; }; tally();
  return {
    sound(on) { const b = $('[data-do=sound]'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sound on' : 'Sound off'; }, restart() { now = null; name.classList.remove('on'); },
    update(f, dt, t) {
      if (!gone) { if (Math.abs(f.sx) + Math.abs(f.sy) > .3) moved += dt; if (moved > 2.5 || t > 14) { gone = true; hint.classList.add('off'); } }
      let best = null, bd = 1; for (const p of places) { const ahead = 40, d = hypot(f.x + sin(f.psi) * ahead - p.x, f.z - cos(f.psi) * ahead - p.z) / p.r; if (d < bd && f.y < 260) { bd = d; best = p; } } shown += dt;
      if (best && best !== now && shown > 1.1) { now = best; shown = 0; name.classList.remove('on'); setTimeout(() => { if (now === best) { name.textContent = best.n; name.classList.add('on'); } }, name.textContent ? 180 : 0); if (!best.seen) { best.seen = true; seen++; tally(); paint(); } } else if (!best && now && shown > 2.4) { now = null; name.classList.remove('on'); }
      if (t - last > .05 || t < last) { last = t; g.clearRect(0, 0, cv.width, cv.height); g.drawImage(base, 0, 0); g.save(); g.translate(min(cv.width - 5 * D, max(5 * D, X(f.x))), min(cv.width - 5 * D, max(5 * D, X(f.z)))); g.rotate(f.psi); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(13,28,39,.8)'; g.lineWidth = D; g.beginPath(); g.moveTo(0, -7 * D); g.lineTo(5 * D, 5.5 * D); g.lineTo(0, 2.6 * D); g.lineTo(-5 * D, 5.5 * D); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      if (coarse) { const s = input.stick; knob.classList.toggle('on', s.id !== null); if (s.id !== null) { knob.style.transform = `translate(${s.x0}px,${s.y0}px)`; nub.style.transform = `translate(${s.x * 34}px,${-s.y * 34}px)`; } } } };
}
