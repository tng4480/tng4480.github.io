// The two ends of the chapter. enter: a lit 99 is seated on the drums as they slow. exit: back from the camera, into the plant room, up the pipes.
// Everything here is a function of the parent's two numbers. begin() sets it up for one frame and end() puts it all back,
// so nothing else in the chapter (the observation bake included) ever sees it.
import * as THREE from '../../vendor/three.module.min.js';
import { shared } from './materials.js';
import { buildPlant, toUnits, SOFFIT } from './plant.js';
import { CUT, cutTan, glide } from './chase.js';

const V3 = THREE.Vector3, clamp01 = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const FACE = 1.7, SEAT_Z = 9, SEAT = .3; // drum face; where the camera waits; when the figures are home

export async function buildJoin({ scene, wall, host, breathe }) {
  const plant = await buildPlant(breathe, wall.material); plant.root.visible = false; scene.add(plant.root);
  const g = new OffscreenCanvas(8, 8).getContext('2d'); g.font = '500 1000px "Barlow Condensed"';
  const zero = g.measureText('0').actualBoundingBoxAscent / 1000, nine = g.measureText('9'), adv = nine.width / 1000;
  const cx = (nine.actualBoundingBoxRight - nine.actualBoundingBoxLeft) / 2000 - adv / 2; // the ink's middle against the box's middle
  const cy = (nine.fontBoundingBoxAscent - nine.fontBoundingBoxDescent) / 2000 - (nine.actualBoundingBoxAscent - nine.actualBoundingBoxDescent) / 2000;
  const digits = [...host.querySelectorAll('span')], m4 = new THREE.Matrix4(), up = new V3(), e = new THREE.Euler(0, 0, 0, 'YXZ'), quat = new THREE.Quaternion();
  const fly = (q) => { m4.lookAt(q.p, q.l, up.set(Math.sin(q.r), Math.cos(q.r), 0)); e.setFromQuaternion(quat.setFromRotationMatrix(m4), 'YXZ'); const d = new V3(0, 0, -1).applyQuaternion(quat); return [q.p.x, q.p.y, q.p.z, e.y, e.x, e.z, 0, q.a, new V3().subVectors(q.f, q.p).dot(d)]; };
  const put = (q, m, aspect) => { q.p.set(m[0], m[1], m[2]); q.o = e.set(m[4], m[3], m[5], 'YXZ'); q.w = m[6] * Math.min(aspect, 1.95); q.a = m[7]; q.z = m[8]; };
  const rise = CUT.rate * .2, [X, , Z] = toUnits(CUT.x, 0, CUT.z), height = (y) => toUnits(0, y, 0)[1];

  return {
    plant,
    begin({ q, enter, exit, aspect, portrait, W, H, expo }) {
      const j = { value: 0, lampX: 0, lampY: 0, expo: 1, floor: 0, flag: 1, halo: 1, grit: 1, words: 1, tenths: 0 }; q.o = null;
      if (exit > 0) {
        const from = fly(q), wide = 1 - portrait; from[6] = q.w / Math.min(aspect, 1.95);
        const T = cutTan(aspect), top = height(CUT.y), back = [mix(19, 21, wide), 4.6, mix(62, 54, wide)]; // backing away with the meter held in frame
        put(q, glide([
          [0, ...from], [.13, back[0], back[1], back[2], Math.atan2(back[0], back[2] - 2), -.07, 0, mix(from[6], .5, .35), .07, back[2]],
          [.36, mix(17, 25, wide), mix(6, 4, wide), mix(188, 140, wide), mix(.10, .165, wide), .0, 0, mix(.58, .5, wide), .08, mix(188, 142, wide)],
          [.58, mix(10, 14, wide), 30, mix(62, 54, wide), .14, .55, 0, mix(.58, .45, wide), .06, 60],
          [.72, X + 1, SOFFIT - 16, Z + 3, .0, 1.42, 0, T, .012, 30],
          [.8, X, height(CUT.y - rise), Z, 0, Math.PI / 2, 0, T, 0, 60],
          [1, X, top, Z, 0, Math.PI / 2, 0, T, 0, 60],
          [1.2, X, height(CUT.y + rise), Z, 0, Math.PI / 2, 0, T, 0, 60]])(exit), aspect);
        plant.root.visible = true; plant.look(q.p); shared.uPlant.value = ease(.02, .34, exit);
        j.flag = 1 - ease(0, .3, exit); j.words = 1 - ease(0, .1, exit);
      }
      host.style.visibility = 'hidden';
      if (enter < 1) {
        const size = Math.min(.56 * H, .76 * W), px = size * zero / .8, tan = H / (2 * px * (SEAT_Z - FACE)), to = fly(q); to[6] = q.w / Math.min(aspect, 1.95);
        const go = ease(SEAT, 1, enter), rate = 1 - enter;
        const seat = [0, 0, SEAT_Z, 0, 0, 0, tan, .004, SEAT_Z - FACE];
        put(q, seat.map((v, i) => i === 6 ? v * (to[6] / v) ** go : mix(v, to[i], go)), aspect);
        j.tenths = -98 * rate ** 3; j.expo = ease(.1, .72, enter); j.floor = 16 / 255 * (1 - ease(.22, .8, enter));
        j.lampX = -13 * (1 - ease(.12, .95, enter)); j.words = ease(.8, 1, enter); j.flag = ease(.3, 1, enter);
        const glow = 1 - ease(SEAT + .04, .74, enter), home = enter >= SEAT; j.halo = 1 - glow; j.grit = ease(0, .2, enter);
        shared.uNum.value = home ? glow * 3 / Math.max(.02, expo * j.expo) : -1;
        if (!home) { // the figures travel out to their drums at the size they arrived
          host.style.visibility = 'visible'; host.style.fontSize = size + 'px'; const t = ease(.02, SEAT, enter);
          digits.forEach((d, i) => { const s = i ? 1 : -1; d.style.transform = `translate(${(s * mix(adv / 2 * size, px * .5 - s * cx * size, t) - adv / 2 * size).toFixed(3)}px,${(-size / 2 - cy * size * t).toFixed(3)}px)`; });
        }
      }
      return j;
    },
    end() { plant.root.visible = false; shared.uPlant.value = 0; shared.uNum.value = 0; },
  };
}
