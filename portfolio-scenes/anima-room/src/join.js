// The two ends of the chapter, as functions of the parent's two numbers.
// enter: up the riser with the copper, round the bend, out beside the radiator, and up to the table.
// exit: the sun goes down, the doctor's screen switches off, and the camera closes on the black glass.
import * as T from '../../vendor/three.module.min.js';
import { patch } from './glsl.js';
import { SCREEN, SUN, SUN_E, WINDOWS } from './layout.js';
import { buildChase, run, merge, cyl, glide, cutTan, CHASE as C, PIPES as P, CUT } from './chase.js';
const clamp = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, UP = Math.PI / 2, RAD = Math.PI / 360;
const VALVE = [P.flow, .2, -.135]; // the end of the radiator under the second window

export function makeJoin(w) {
  const root = new T.Group(), chase = buildChase(0), live = (c, p, k) => { const m = patch(new T.MeshPhysicalMaterial({ color: new T.Color(...c), ...p }), k, { U: { ...w.U, uObj: { value: new T.Matrix4() } }, live: true }); return m; };
  const y = P.y, r = P.r, F = P.flow, copper = [run([[F, y, C.mouth + .01], [F, y, VALVE[2] + .012]], r), run([[F, P.low, C.mouth + .01], [F, P.low, -2.02], [F, .2, -2.02]], r)], brass = [cyl([F, y, .02], [F, y, -.02], r * 1.45, 6), cyl([F, y, -.02], [F, y, -.115], r * 1.1)];
  for (const z of [1.72, .55]) copper.push(cyl([F, y, z], [F, y, z + .05], r * 1.13), cyl([F, P.low, z + .3], [F, P.low, z + .35], r * 1.13));
  for (const z of [2.2, 1.25, .3]) for (const h of [y, P.low]) brass.push(cyl([F, h, z], [F, h, z + .013], r * 1.34), cyl([F, h, z + .0065], [C.x0, h, z + .0065], .0035, 10));
  root.add(chase.root, new T.Mesh(merge(copper), live([.90, .53, .37], { roughness: .27, metalness: 1 }, 'brushed')), new T.Mesh(merge(brass), live([.66, .54, .33], { roughness: .34, metalness: 1 }, 'brushed')));
  // what only a camera down here would notice: the radiators' ends, and sky beyond the edge of the view outside
  const ends = []; for (const s of WINDOWS) for (const k of [-1, 1]) ends.push(new T.BoxGeometry(.105, .572, .012).translate(C.x0 + .0525, .452, (s.z0 + s.z1) / 2 + k * .502));
  const beyond = new T.Mesh(new T.BoxGeometry(4.7, 40, 17).translate(-4.33, 17, -4.4), new T.MeshBasicMaterial({ color: w.sky.material.color.clone().multiply(new T.Color(.74, .80, .80)), side: T.BackSide }));
  root.add(new T.Mesh(merge(ends), live([.86, .86, .83], { roughness: .36 }, 'plain')), beyond);
  root.traverse(o => { o.frustumCulled = false; }); root.visible = false; w.scene.add(root);

  // the switched-off screen: near-black glass with the last of the window in it. Alpha 0 = already graded.
  const glass = new T.Mesh(w.screen.geometry, new T.ShaderMaterial({ uniforms: { on: { value: 0 }, k: { value: 0 }, sheen: { value: 0 } }, blending: T.NoBlending,
    vertexShader: 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec3 p; uniform float on,k,sheen; float slot(float x,float a,float b){ return smoothstep(a-.05,a+.05,x)*smoothstep(b+.05,b-.05,x); }
      void main(){ vec3 c=vec3(9.,10.,13.)/255.; if(sheen>0.){ vec3 d=reflect(p-cameraPosition,vec3(-1.,0.,0.)); vec2 h=(p+d*((-1.75-p.x)/d.x)).zy; float y=slot(h.y,1.,1.66)+slot(h.y,1.71,2.35); c+=vec3(.035,.05,.085)*sheen*y*(slot(h.x,-2.9,-1.75)+slot(h.x,-1.27,-.12)); }
      gl_FragColor=vec4(mix(vec3(on),c,k),1.-k); }` }));
  glass.rotation.copy(w.screen.rotation); glass.position.copy(w.screen.position); glass.position.x -= .0006; glass.visible = false; w.scene.add(glass);

  const e = new T.Euler(0, 0, 0, 'YXZ'), dusk = glide([[-.1, 1, 1, 1], [0, 1, 1, 1], [.2, .86, .64, .43], [.36, .30, .27, .33], [.52, .085, .125, .235], [.8, .04, .066, .14], [1, .035, .06, .13]]), sun = new T.Vector3(...SUN), sky0 = w.sky.material.color.clone();
  let sunk = 0; // how far down the sun last was
  const set = (cam, m) => { cam.position.set(m[0], m[1], m[2]); cam.quaternion.setFromEuler(e.set(m[4], m[3], 0, 'YXZ')); cam.fov = Math.atan(m[5]) / RAD; };
  const hold = { words: 1, page: 1, grain: 1, moved: false };
  return {
    apply({ cam, lens, enter, exit, aspect, mic }) {
      const base = () => { e.setFromQuaternion(cam.quaternion, 'YXZ'); return [cam.position.x, cam.position.y, cam.position.z, e.y, e.x, Math.tan(cam.fov * RAD), lens.zf, lens.D]; };
      root.visible = enter < 1; w.room.visible = mic.visible = true; hold.words = hold.page = hold.grain = 1; hold.moved = false; w.screen.material.color.setScalar(1.8); w.U.uScr.value = 0; glass.visible = false;
      if (enter < 1) {
        const t = cutTan(aspect), end = base(), rise = CUT.rate * .2, m = glide([
          [-.2, CUT.x, CUT.y - rise, CUT.z, 0, UP, t, 1, .002], [0, CUT.x, CUT.y, CUT.z, 0, UP, t, 1, .002], [.2, CUT.x, CUT.y + rise, CUT.z + .02, .16, 1.10, t, 1, .002],
          [.29, CUT.x + .01, .27, 3.99, .20, .16, t, 1, .002], [.38, CUT.x + .02, .40, 3.72, .15, -.17, t, 1.2, .003], [.52, -1.44, .39, 2.72, .07, -.12, t, 2.2, .005],
          [.68, -1.2, .46, 1.62, .19, -.055, mix(t, end[5], .4), 1.75, .009], [.82, -.72, .74, 1.22, .20, -.05, mix(t, end[5], .8), 1.3, .011], [1, ...end]])(enter);
        set(cam, m); lens.zf = m[6]; lens.D = m[7]; chase.eye.value.copy(cam.position); hold.words = ss(.84, 1, enter); hold.moved = true; w.room.visible = mic.visible = enter > .2; // nothing of the room can be seen from the shaft
      }
      if (exit > 0) {
        const b = base(), tan = b[5], near = .82 * Math.min(SCREEN.w / 2 / (tan * aspect), SCREEN.h / 2 / tan), X = SCREEN.x - near;
        const m = glide([[0, ...b], [.12, ...b], [.5, mix(b[0], -.93, .8), SCREEN.y, SCREEN.z + .004, -UP, 0, tan, 1.05, .009], [.94, X, SCREEN.y, SCREEN.z, -UP, 0, tan, near, .002], [1, X, SCREEN.y, SCREEN.z, -UP, 0, tan, near, .002]])(exit);
        set(cam, m); lens.zf = Math.max(near, SCREEN.x - m[0]); lens.D = m[7]; hold.moved = exit > .12;
        const on = 1 - ss(.45, .555, exit), k = ss(.545, .575, exit); hold.words = 1 - ss(0, .09, exit); hold.page = on; hold.grain = 1 - ss(.8, .94, exit);
        w.screen.material.color.setScalar(1.8 * on); w.U.uScr.value = 1.8 * .194 * on * ss(.06, .4, exit); glass.visible = k > 0; glass.material.uniforms.on.value = 1.8 * on; glass.material.uniforms.k.value = k; glass.material.uniforms.sheen.value = ss(.56, .66, exit) * (1 - ss(.74, .93, exit));
        w.room.visible = mic.visible = exit < .96;
      }
      // the light in the room: the sun lowers, so its patches climb the far wall and redden before they go
      const d = dusk(exit), low = ss(0, .42, exit), warm = ss(0, .3, exit), left = 1 - ss(.16, .44, exit); w.U.uSky.value.set(...d); w.sky.material.color.set(sky0.r * d[0], sky0.g * d[1], sky0.b * d[2]);
      w.sun.color.setRGB(SUN_E[0] * left, SUN_E[1] * left * mix(1, .52, warm), SUN_E[2] * left * mix(1, .2, warm));
      if (low !== sunk && (left > 0 || !low)) { sunk = low; w.castSun(low ? sun.set(SUN[0], SUN[1] * mix(1, .12, low), SUN[2] * mix(1, .9, low)).normalize() : sun.set(...SUN)); }
      return hold;
    } };
}
