// Things from the robotics workshop next door: the same Minibot, and what is lying under the window.
import * as THREE from '../../vendor/three.module.min.js';
import { workshop } from './materials.js';
import { BOT, roll } from './joins.js';
import { Kit, M, F } from './workshop/kit.js';
import { buildRobot, wheel, R } from './workshop/robot.js';
import { atlas } from './workshop/atlas.js';
import * as P from './workshop/props.js';
export async function buildVisitors(breathe) {
  const map = atlas(4), solid = workshop(map, false); await breathe();
  const put = (k, to, geo = k.mesh('solid')) => { const m = new THREE.Mesh(geo, solid); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const bot = new THREE.Group(); bot.scale.setScalar(.01); const body = buildRobot({ stage: 2, tape: 'tapeA', seed: 5 }); await breathe(); put(body, bot); await breathe();
  const wk = new Kit(); wheel(wk, 1); const wg = wk.mesh('solid'), wheels = [-1, 1].map((s) => { const g = new THREE.Group(), spin = new THREE.Group(); g.position.set(0, R.wheel, s * R.track / 2); if (s < 0) g.rotation.y = Math.PI; g.add(spin); put(wk, spin, wg); bot.add(g); return spin; }); await breathe();
  // under the window, all of it lower than the sill
  const bench = new THREE.Group(), k = new Kit(), on = (x, z, yaw, fn) => k.at([x, 0, z], [0, yaw, 0], fn); bench.scale.setScalar(.01);
  on(-38, -52, .22, () => P.notes(k)); on(-6, -60, -.5, () => P.mug(k, M('#27507e', .25))); on(26, -50, 0, () => P.solderReel(k)); on(47, -32, -.35, () => P.driverTool(k, F.red)); on(62, -56, .4, () => P.tapeRoll(k)); on(8, -30, 0, () => P.scatter(k, 9, 14, 20, 14)); k.at([84, 1.32, -44], [-Math.PI / 2, 0, .3], () => wheel(k, 1)); await breathe(); put(k, bench);
  return { bot, bench, map, drive(e, x) { const d = roll(e); bot.position.set(x + d, 0, BOT.z); const a = -d / BOT.wheel; wheels[1].rotation.z = a; wheels[0].rotation.z = -a; } };
}
