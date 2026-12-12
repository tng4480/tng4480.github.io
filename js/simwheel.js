import { wheelLayers } from './cutaways.js';
// Sim racing wheel (my build, based on the 3DRAP GT3 wheel) on a bought direct-drive wheelbase, on a stand.
// cm. The wheel faces +z; its centre sits at WHEEL_C. `rot` turns about the (tilted) column axis.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, circlePts, tube, bar, blob, V, canvasTex, brushed } from './kit.js';

export const WHEEL_H = 88;
export function buildSimWheel() {
  const g = new THREE.Group();
  const TILT = 0.12;
  // ---------------------------------------------------------------- stand: aluminium extrusions, steel deck
  // a white display plinth at desk height, the base clamped to its front edge
  const PL_H = 72;
  add(new RoundedBoxGeometry(46, PL_H, 44, 4, 1.4), M.plinth, g).position.set(0, PL_H / 2, -16);
  const CL = std('#1d1e21', 0.42, 0.55);
  add(new RoundedBoxGeometry(16, 1.2, 20, 2, 0.4), CL, g).position.set(0, PL_H + 0.6, -12);
  add(new RoundedBoxGeometry(16, 3.2, 1.2, 2, 0.4), CL, g).position.set(0, PL_H - 1.0, 6.4);
  // ---------------------------------------------------------------- direct-drive base (bought): anodised can, finned back, front flange
  const base = new THREE.Group(); base.position.set(0, WHEEL_H, 0); base.rotation.x = -TILT; g.add(base);
  const can = add(new THREE.CylinderGeometry(7.4, 7.4, 17, 48), std('#2a2b2f', 0.36, 0.8), base); can.rotation.x = Math.PI / 2; can.position.z = -14.5;
  for (let k = 0; k < 7; k++) { const f = add(new THREE.CylinderGeometry(7.9, 7.9, 0.5, 48), std('#1a1b1e', 0.5, 0.6), base); f.rotation.x = Math.PI / 2; f.position.z = -21 + k * 1.1; }
  const fl = add(new THREE.CylinderGeometry(8.2, 8.2, 1.2, 48), std('#36373b', 0.3, 0.9), base); fl.rotation.x = Math.PI / 2; fl.position.z = -5.6;
  const shaft = add(new THREE.CylinderGeometry(2.6, 2.6, 3.4, 32), M.alu, base); shaft.rotation.x = Math.PI / 2; shaft.position.z = -3.4;
  const foot = add(new RoundedBoxGeometry(12, 8.5, 15, 2, 0.6), std('#2a2b2f', 0.4, 0.7), base); foot.position.set(0, -9.0, -14);
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.0), new THREE.MeshBasicMaterial({ color: '#8a8a8e' })); sticker.position.set(0, 3.5, -5.0); base.add(sticker);
  // ---------------------------------------------------------------- the wheel (mine): printed faceplate, rubber grips, buttons, encoders, rev LEDs, paddles, QR hub
  const rot = new THREE.Group(); base.add(rot);
  const W = 15, H2 = 12.4;
  const outline = [];
  for (let i = 0; i < 96; i++) {   // squircle, flattened at the bottom
    const a = i / 96 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let x = W * Math.sign(c) * Math.pow(Math.abs(c), 0.62), y = H2 * Math.sign(s) * Math.pow(Math.abs(s), 0.62);
    if (y < -10.6) y = -10.6 + (y + 10.6) * 0.15;
    outline.push([x, y]);
  }
  const holes = [-1, 1].map((sd) => rrectPts(3.5, 14.8, 1.7, sd * 9.6, 1.2).map(([x, y]) => [x + (y < 0 ? sd * -0.0 : 0), y]));
  const plate = flatGeo(outline, holes, 1.6, 0.35, 24); plate.rotateX(Math.PI / 2); // extrude now along +z
  // Satin printed face with a recessed weave and silk-screened control markings.
  const skin = canvasTex(1536, 1280, (ctx, w, h) => {
    ctx.fillStyle = '#24262a'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 4);
    for (let j = -84; j <= 84; j++) for (let i = -84; i <= 84; i++) {
      const x = i * 12, y = j * 12;
      ctx.fillStyle = (i + j & 2) ? '#303237' : '#1b1d21';
      ctx.fillRect(x, y, 11, 11);
    }
    ctx.restore(); ctx.translate(w/2, h/2); ctx.scale(50, 50);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e5e6dd'; ctx.font = 'bold 0.49px monospace';
    ctx.scale(0.01,0.01); ctx.font = 'bold 49px monospace';
    ctx.fillText('S I M   /   0 1', 0, -645);
    ctx.fillText('1 0 0 0   H z', 0, 945);
    ctx.scale(100,100);
    for (const d of [-1,1]) {
      ctx.fillStyle = '#ff501d';
      for(let i=0;i<3;i++) ctx.fillRect(d*(8.8+i*.48)-.14,-10,.28,1.15);
      ctx.fillStyle = '#e5e6dd';
      for(let i=-6;i<=6;i++){
        ctx.save(); ctx.translate(d*5.4,6.3); ctx.rotate(i*.39); ctx.fillRect(-.04,-1.6,.08,i%3 ? .18 : .4); ctx.restore();
      }
    }
  });
  const uv = plate.attributes.uv, pos = plate.attributes.position;
  for(let i=0;i<uv.count;i++) uv.setXY(i, .5+pos.getX(i)*50/1536, .5+pos.getY(i)*50/1280);
  const pl = add(plate, std('#ffffff', .44, .22, { map:skin, bumpMap:skin, bumpScale:.018 }), rot); pl.position.z = -0.8;
  // second, slightly smaller backing plate (carbon) gives the edge a layered look
  const back = flatGeo(outline.map(([x, y]) => [x * 0.985, y * 0.985]), holes, 0.6, 0.12, 24); back.rotateX(Math.PI / 2);
  const backing=add(back, M.carbon, rot); backing.position.z=-1.5;
  // grips
  const gripGeo = new THREE.CapsuleGeometry(1.95, 12.2, 6, 20);
  for (const sd of [-1, 1]) {
    const gr = add(gripGeo, M.tyre, rot); gr.position.set(sd * 13.0, 1.0, -0.15); gr.scale.set(1, 1, 1.05); gr.rotation.z = sd * -0.06;
  }
  // centre: QR badge (where the camera goes in), buttons, encoders
  const badge = add(new THREE.CylinderGeometry(3.3, 3.4, 0.7, 48), std('#0c0c0d', 0.18, 0.3, { }), rot); badge.rotation.x = Math.PI / 2; badge.position.set(0, 0.6, 1.1);
  add(new THREE.TorusGeometry(3.35, 0.16, 10, 64), M.alu, rot).position.set(0, 0.6, 1.4);
  const emblem = canvasTex(512,512,(c)=>{
    c.fillStyle='#101114'; c.fillRect(0,0,512,512);
    c.translate(256,256);
    for(let i=0;i<60;i++){
      c.fillStyle=i<5||i>55?'#ff5123':'#a4a8b0';
      c.fillRect(-2,-228,4,i%5 ? 9 : 21); c.rotate(Math.PI/30);
    }
    c.scale(7,7); c.translate(-22,-14); c.fillStyle='#fff8e9';
    c.fill(new Path2D('M6 2H26L23 8H17L9 26H2L10 8H3ZM27 2H44L41 8H31L25 20H31L32 17H29L31 12H41L35 26H15Z'));
  });
  add(new THREE.CircleGeometry(3.19,80),std('#ffffff',.32,.34,{map:emblem}),rot).position.set(0,.6,1.46);
  const screw = std('#92979e',.38,.86,{roughnessMap:brushed});
  for(const d of [-1,1]) for(const [x,y] of [[7.2,7.3],[7.3,-8.3],[3.45,4.1],[3.45,-3.1]]){
    const bolt = add(new THREE.CylinderGeometry(.29,.34,.13,24),screw,rot);
    bolt.rotation.x=Math.PI/2; bolt.position.set(x*d,y,.86);
    add(new THREE.CircleGeometry(.16,6),M.chip,rot).position.set(x*d,y,.935);
  }
  const buttons = [];
  const capCols = ['#d8291d', '#f1c21b', '#2f6fd6', '#e8e6e0', '#1a1a1a', '#1a1a1a', '#d8291d', '#2fa45a'];
  const btnPos = [[-5.3, 4.4], [5.3, 4.4], [-5.6, 1.0], [5.6, 1.0], [-5.3, -2.4], [5.3, -2.4], [-2.2, -6.6], [2.2, -6.6]];
  btnPos.forEach(([x, y], i) => {
    add(new THREE.CylinderGeometry(1.0, 1.05, 0.35, 28), std('#2a2b2e', 0.5, 0.5), rot).rotation.x = Math.PI / 2, rot.children[rot.children.length - 1].position.set(x, y, 0.95);
    const c = add(new THREE.CylinderGeometry(0.74, 0.78, 0.55, 28), new THREE.MeshPhysicalMaterial({ color: capCols[i], roughness: 0.35, clearcoat: 0.6 }), rot); c.rotation.x = Math.PI / 2; c.position.set(x, y, 1.25);
    buttons.push(c);
    add(new THREE.TorusGeometry(.93,.075,8,40),screw,rot).position.set(x,y,1.14);
  });
  for (const sd of [-1, 1]) {
    const kn = add(new THREE.CylinderGeometry(1.05, 1.05, 1.3, 24, 1), std('#bfc2c6', 0.32, 1, { roughnessMap: M.alu.roughnessMap }), rot); kn.rotation.x = Math.PI / 2; kn.position.set(sd * 5.4, -6.3, 1.4);
    add(new THREE.CylinderGeometry(0.85, 0.85, 0.2, 24), M.chip, rot).rotation.x = Math.PI / 2, rot.children[rot.children.length - 1].position.set(sd * 5.4, -6.3, 2.1);
  }
  // rev LEDs along the top bar
  const leds = [];
  const flare = canvasTex(128,128,c=>{
    const gradient=c.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,'#ffffffff'); gradient.addColorStop(.21,'#ffffff65'); gradient.addColorStop(1,'#ffffff00');
    c.fillStyle=gradient;c.fillRect(0,0,128,128);
  });
  for (let i = 0; i < 11; i++) {
    const x = -7 + i * 1.4, col = i < 4 ? '#2fd36a' : i < 8 ? '#ffbf1f' : '#ff3b26';
    const m = new THREE.MeshStandardMaterial({ color: '#2a2a2a', emissive: col, emissiveIntensity: 0.0, roughness: 0.3 });
    const l = add(new THREE.SphereGeometry(0.42, 14, 10), m, rot, { cast: false }); l.position.set(x, 9.55 - Math.abs(x) * 0.03, 0.95); l.scale.z = 0.6;
    add(new THREE.TorusGeometry(.48,.065,8,30),M.anod,rot).position.set(x,l.position.y,.91);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({map:flare,color:col,blending:THREE.AdditiveBlending,depthWrite:false}));
    glow.position.set(x,l.position.y,1.27); glow.scale.setScalar(3.65); rot.add(glow);
    leds.push({m,glow});
  }
  // paddles behind
  for (const sd of [-1, 1]) {
    const pd = flatGeo([[0, 0], [7.5, -1.2], [8.6, 1.6], [8.4, 4.4], [1.2, 5.4], [0, 3]].map(([x, y]) => [sd * x, y]), [], 0.45, 0.1);
    pd.rotateX(Math.PI / 2);
    const p = add(pd, M.carbon, rot); p.position.set(sd * 7.2, -1.2, -2.6);
  }
  // QR hub at the back
  const qr = add(new THREE.CylinderGeometry(3.1, 3.4, 2.6, 32), M.alu, rot); qr.rotation.x = Math.PI / 2; qr.position.z = -3.0;
  // coiled cable from the wheel to the base
  {
    const pts = []; const N = 160;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = t * Math.PI * 2 * 9;
      const c = V(4.2, -4.5, -2.2).lerp(V(5.6, -6.8, -10.5), t);
      pts.push(c.add(V(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0)));
    }
    tube(pts, 0.14, M.wire, rot, 320, 6);
  }
  blob(90, 90, g, 0.05, 0.8);
  g.userData = {
    rot, leds, buttons, base, tilt: TILT, layers:wheelLayers(rot,pl,backing),
    pts: { face: V(-3.2, WHEEL_H + 3.6, 2.0), base: V(0, WHEEL_H + 6.0, -16), grip: V(-14.6, WHEEL_H - 4, 0.8), paddle: V(15.2, WHEEL_H + 2.6, -2.6), centre: V(0, WHEEL_H + 0.6, 1.5) },
  };
  return g;
}
