// Where you are, and a map of where else there is: a small one that moves along with the aircraft, or the whole of it.
const { min, max, hypot, sin, cos } = Math, SPAN = 3600, INK = 'rgba(13,28,39,.8)';
// the names put on the open map first; the rest go where there is room
const FIRST = ["King's College Chapel", 'Cambridge Airport', 'Cambridge station', 'West Cambridge', "Addenbrooke's", 'Botanic Garden', 'Girton College', 'Grantchester', 'Cherry Hinton', 'Milton Country Park', 'Cambridge Science Park', 'Eddington', 'Trumpington', 'Cambridge North station', 'Mullard radio telescopes', 'Fen Ditton', 'Coton', 'Teversham'];
export function createHud(head, input, coarse) {
  const $ = s => document.querySelector(s), name = $('.place'), hint = $('.hint'), count = $('.count'), chart = $('.chart'), cv = $('.map'), g = cv.getContext('2d'), knob = $('.stick'), nub = $('.stick i'), place = ([n, x, z, r]) => ({ n, x, z, r, seen: false }), D = min(devicePixelRatio || 1, 2), places = head.places.map(place), base = document.createElement('canvas');
  let map = { x0: -1800, z0: -1800, size: 3600, river: head.river, rail: [], runway: null }, whole = false, P = 0, k = 1;
  const rank = n => { const i = FIRST.indexOf(n); return i < 0 ? 99 : i };
  /** everything that stays put, drawn once at the scale in use */
  const paint = () => { P = (cv.clientWidth || 132) * D; cv.width = cv.height = P; k = P / (whole ? map.size : SPAN); const b = base.getContext('2d'), X = v => (v - map.x0) * k, Z = v => (v - map.z0) * k; base.width = base.height = Math.ceil(map.size * k); b.lineCap = b.lineJoin = 'round';
    const line = (r, style, w) => { b.strokeStyle = style; b.lineWidth = w * D; b.beginPath(); r.forEach(([x, z], i) => i ? b.lineTo(X(x), Z(z)) : b.moveTo(X(x), Z(z))); b.stroke(); };
    for (const r of map.rail) line(r, 'rgba(246,243,236,.30)', 1); for (const r of map.river) line(r, 'rgba(150,200,226,.85)', 1.7); if (map.runway) line(map.runway, 'rgba(246,243,236,.8)', whole ? 4 : 3);
    for (const p of places) { b.fillStyle = p.seen ? '#ff5a36' : 'rgba(246,243,236,.55)'; b.beginPath(); b.arc(X(p.x), Z(p.z), (p.seen ? 2.3 : 1.5) * (whole ? 1.35 : 1) * D, 0, 7); b.fill(); }
    if (whole) { const px = P < 420 * D ? 10.5 : 12.5, put = []; b.font = `500 ${px * D}px "Schibsted Grotesk", sans-serif`; b.textBaseline = 'middle'; b.lineWidth = 3 * D; b.strokeStyle = INK; for (const p of [...places].sort((a, c) => rank(a.n) - rank(c.n))) { if (rank(p.n) === 99 && P < 420 * D) break; const w = b.measureText(p.n).width, h = px * 1.3 * D, x = X(p.x) + 6 * D, right = x + w < P - 4 * D, l = right ? x : X(p.x) - 6 * D - w, t = Z(p.z) - h / 2; if (l < 2 || put.some(q => l < q[2] && l + w > q[0] && t < q[3] && t + h > q[1])) continue; put.push([l - 4 * D, t, l + w + 4 * D, t + h]); b.strokeText(p.n, l, Z(p.z)); b.fillStyle = p.seen ? '#ff9a7e' : rank(p.n) < 99 ? '#f6f3ec' : 'rgba(246,243,236,.72)'; b.fillText(p.n, l, Z(p.z)); } }
    last = -1; };
  let now = null, shown = 0, seen = 0, gone = false, last = -1, moved = 0; const tally = () => { count.textContent = `${seen} of ${places.length} places`; }; tally(); paint();
  const open = () => { whole = !whole; chart.classList.toggle('open', whole); chart.setAttribute('aria-expanded', whole); paint(); }; addEventListener('resize', paint);
  return {
    open,
    /** The outskirts have arrived. head: { places, river, rail, runway, X0, Z0, SIZE } */
    widen(h) { places.push(...h.places.map(place)); map = { x0: h.X0, z0: h.Z0, size: h.SIZE, river: h.river, rail: h.rail, runway: h.runway }; tally(); paint(); },
    sound(on) { const b = $('[data-do=sound]'); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sound on' : 'Sound off'; }, restart() { now = null; name.classList.remove('on'); },
    update(f, dt, t) {
      if (!gone) { if (Math.abs(f.sx) + Math.abs(f.sy) > .3) moved += dt; if (moved > 2.5 || t > 14) { gone = true; hint.classList.add('off'); } }
      let best = null, bd = 1; for (const p of places) { const ahead = 40, d = hypot(f.x + sin(f.psi) * ahead - p.x, f.z - cos(f.psi) * ahead - p.z) / p.r; if (d < bd && f.y < 260) { bd = d; best = p; } } shown += dt;
      if (best && best !== now && shown > 1.1) { now = best; shown = 0; name.classList.remove('on'); setTimeout(() => { if (now === best) { name.textContent = best.n; name.classList.add('on'); } }, name.textContent ? 180 : 0); if (!best.seen) { best.seen = true; seen++; tally(); paint(); } } else if (!best && now && shown > 2.4) { now = null; name.classList.remove('on'); }
      if (t - last > .05 || t < last) { last = t; const v = P / k, at = (p, o) => whole ? o : min(o + map.size - v, max(o, p - v / 2)), ox = at(f.x, map.x0), oz = at(f.z, map.z0), X = v => (v - ox) * k, Z = v => (v - oz) * k; g.clearRect(0, 0, P, P); g.drawImage(base, -(ox - map.x0) * k, -(oz - map.z0) * k);
        if (!whole) for (const p of places) { if (rank(p.n) > 11) continue; const x = X(p.x), z = Z(p.z); if (x > 0 && x < P && z > 0 && z < P) continue; g.fillStyle = p.seen ? '#ff5a36' : 'rgba(246,243,236,.85)'; g.fillRect(min(P - 3 * D, max(0, x - 1.5 * D)), min(P - 3 * D, max(0, z - 1.5 * D)), 3 * D, 3 * D); } // ticks on the rim: something that way
        g.save(); g.translate(min(P - 5 * D, max(5 * D, X(f.x))), min(P - 5 * D, max(5 * D, Z(f.z)))); g.rotate(f.psi); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = D; g.beginPath(); g.moveTo(0, -7 * D); g.lineTo(5 * D, 5.5 * D); g.lineTo(0, 2.6 * D); g.lineTo(-5 * D, 5.5 * D); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      if (coarse) { const s = input.stick; knob.classList.toggle('on', s.id !== null); if (s.id !== null) { knob.style.transform = `translate(${s.x0}px,${s.y0}px)`; nub.style.transform = `translate(${s.x * 34}px,${-s.y * 34}px)`; } } } };
}
