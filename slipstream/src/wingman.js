// The other aircraft. It comes up from under the wing, turns to look back at us, and the camera lets the
// plane go and stays with it. At progress 1 it sits exactly where the next chapter finds it above the river:
// same lens, same angle, same place in the frame, wide and tall.
import * as THREE from 'three';
import { quadParts } from './quad.js';
import { mats, SUNCOL } from './quad-surfaces.js';
const { min, max, sin, cos, PI, atan } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, V3 = THREE.Vector3;

// from chapters/quad: shots.js (first key of WIDE and TALL), LIFT and the height of the pan
const REST = { y: .10158, z: -.019, yaw: 2.56 };
const WIDE = { p: [.12, .285, .56], l: [-.055, .134, 0], h: .270 }, TALL = { p: [.13, .40, .84], l: [.014, .148, 0], h: .405 };
const pitchAxis = new V3(1,0,0);
const LIGHT = new V3(.70, .205, -.69).normalize();
//            p    across   up    along   yaw   pitch  roll       metres from the plane, along the way we are looking
const PATH = [[.755, 1.95, -1.1, 2.0, .15, -.30, .10], [.80, 1.75, -.22, 1.55, .30, -.34, .16], [.855, 1.36, .50, .70, .95, -.16, .20], [.91, 1.10, 1.06, -.50, 1.95, .05, .10], [.955, 1.0, 1.52, -1.5, 2.46, .05, .02], [1, 1.0, 1.75, -2.0, REST.yaw, 0, 0]];
function along(p) { let i = 0; while (i < PATH.length - 2 && p > PATH[i + 1][0]) i++; const A = PATH[i], B = PATH[i + 1], h = B[0] - A[0], t = clamp((p - A[0]) / h), t2 = t * t, t3 = t2 * t, m = (j, k) => j <= 0 || j >= PATH.length - 1 ? 0 : (PATH[j + 1][k] - PATH[j - 1][k]) / (PATH[j + 1][0] - PATH[j - 1][0]); return [1, 2, 3, 4, 5, 6].map(k => (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * h * m(i, k) + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * h * m(i + 1, k)); }

export function createWingman() {
  let quad = null, M = null; const root = new THREE.Group(), sun = new V3(), rig = new THREE.Quaternion(), up = new V3(0, 1, 0), at = new V3(), look = new V3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), day = new THREE.Color(1, .82, .60), dawn = new THREE.Color(...SUNCOL), out = { eye: 0, blur: 0 }; let half = .27;
  let parts = null; const more = () => { if (quad) return true; if (!parts) { M = mats(); parts = quadParts(M); } const s = parts.next(); if (s.done) { quad = s.value; root.add(quad.root); } return s.done; };
  const build = () => { while (!more()); }; // all at once, if it is needed before it is ready
  const prepare = async () => { let t = performance.now(); while (!more()) if (performance.now() - t > 5) { await new Promise(r => setTimeout(r)); t = performance.now(); } }; // a few milliseconds at a time, between frames
  return { root, sun, build, prepare,
    pose(p, asp, yaw, time, calm) {
      if (p <= .752) return null;
      // Settle on the sky match just before the cut, allowing for camera damping.
      p=Math.min(1,p+.019*ss(.89,.98,p));
      build(); rig.setFromAxisAngle(up, yaw); sun.copy(LIGHT).applyQuaternion(rig); M.key.value.copy(sun);
      const [x, y, z, a, pitch, roll] = along(p), e = ss(.79, .968, p), rest = ss(.90, .985, p), hum = calm ? 0 : 1 - ss(.93, 1, p), tall = 1 - ss(.72, 1.25, asp), A = i => mix(WIDE.p[i], TALL.p[i], tall), L = i => mix(WIDE.l[i], TALL.l[i], tall);
      root.position.set(x + hum * .012 * sin(time * 1.3), y + hum * (.014 * sin(time * 1.9) + .006 * sin(time * 3.1 + 1)), z).applyQuaternion(rig); E.set(pitch + hum * .02 * sin(time * 2.3), a, roll + hum * .025 * sin(time * 1.7 + 2)); root.quaternion.setFromEuler(E).premultiply(rig);
      quad.spin((1 - p) * 150 * (1 - ss(.96,.995,p)), 4.2, mix(.5, 1, ss(.93, .99, p))); M.glow.value = 1 - ss(.95, .998, p); // caught by a fast shutter at the end
      at.set(A(0), A(1) - REST.y, A(2) - REST.z); look.set(L(0), L(1) - REST.y, L(2) - REST.z); // Orbit below the aircraft. Both cameras meet looking into open sky.
      const pitchUp=1.12*ss(.892,1,p);
      at.applyAxisAngle(pitchAxis,pitchUp);
      look.applyAxisAngle(pitchAxis,pitchUp);
      m4.lookAt(at, look, up); q.setFromRotationMatrix(m4).premultiply(rig); at.applyQuaternion(rig).add(root.position); half = mix(WIDE.h, TALL.h, tall);
      out.eye = e; out.blur = .16 * ss(.86,.93,p) * (1-ss(.93,.98,p)); return out; },
    take(camera, alt, e) { // hand the camera over
      root.position.y += alt; at.y += alt; if (e > 0) { const P = camera.projectionMatrix.elements, sx = P[8] * (1 - e), sy = P[9] * (1 - e); camera.position.lerp(at, e); camera.quaternion.slerp(q, e); camera.fov = atan(mix(Math.tan(camera.fov * PI / 360), half, e)) * 360 / PI; camera.near = mix(camera.near, .05, e); camera.updateProjectionMatrix(); P[8] = sx; P[9] = sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); } camera.updateMatrixWorld(); root.updateMatrixWorld(true); },
    light(lamp, scene, e, reg) { const k = ss(.62, .98, e); lamp.color.copy(day).lerp(dawn, k); lamp.intensity = mix(5.6, 14, k); scene.environmentIntensity = mix(.72 - .12 * reg, .8, k); } };
}
