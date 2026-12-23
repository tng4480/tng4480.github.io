// The Cam through the Backs, as a curve: where the water is, how wide, and how far the town runs
// before the mist lets it begin again.
export const TOWN = 1180;
const T2 = Math.PI * 2, bump = (q, c, w) => { let d = q - c; d -= TOWN * Math.round(d / TOWN); return Math.exp(-d * d / (w * w)); };
export const riverX = q => 11 * Math.sin(T2 * (q - 470) / TOWN) + 5 * Math.sin(2 * T2 * (q - 250) / TOWN) - 15 * bump(q, 800, 95);
export const riverW = q => 15.5 + 1.6 * Math.sin(3 * T2 * q / TOWN) + 24 * bump(q, 950, 26) + 5 * bump(q, 1060, 30); // the mill pool opens out below Silver Street
