// Domestic diaphragm gas meter (pressed-steel case, moulded index housing, brass unions, copper pipes with a yellow
// emergency control valve), with my ESP32 camera clamped on in a printed arm. cm; the meter faces +z.
import { THREE, RoundedBoxGeometry, M, std, add, flatGeo, rrectPts, circlePts, tube, bar, blob, canvasTex, V, hash, pilotLight } from './kit.js';

export const MW = 20, MH = 26, MD = 15, PLH = 3;
export const IDX = V(0, PLH + 20.6, MD / 2 + 2.05);      // index window centre (meter local)
export const E_LOCAL = V(2.2, PLH + 23.0, MD / 2 + 12.6); // ESP32 lens position
export const drums = [];
export const meter = new THREE.Group();

function drumTex(bg, fg) {
  return canvasTex(128, 772, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 128, 772);
    g.fillStyle = fg; g.font = '500 66px "Geist Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) { const v = (i + 0.5) / 10; g.fillText(String(i), 64, (1 - v) * 772 + 3); }
  });
}
function drumGeo(r, w) {
  const N = 48, pos = [], nor = [], uv = [], idx = [];
  for (let k = 0; k <= N; k++) {
    const p = (k / N) * Math.PI * 2;
    for (const s of [0, 1]) { pos.push((s - 0.5) * w, r * Math.sin(p), r * Math.cos(p)); nor.push(0, Math.sin(p), Math.cos(p)); uv.push(s, k / N); }
  }
  for (let k = 0; k < N; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

{
  const C = M.meterCase;
  // low chamfered slab it stands on
  add(new RoundedBoxGeometry(30, PLH, 24, 3, 0.6), std('#cfcac1', 0.95), meter).position.set(0, PLH / 2, -1);
  for (const [x, z] of [[-8.2, -5.6], [8.2, -5.6], [-8.2, 5.6], [8.2, 5.6]]) add(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 16), M.rubber, meter).position.set(x, PLH + 0.3, z);
  const Y0 = PLH + 0.6;
  // pressed case: lower half, upper half with a domed top, and the rolled seam between them
  const low = 12.4, up = MH - low;
  add(new RoundedBoxGeometry(MW, low, MD, 6, 2.2), C, meter).position.y = Y0 + low / 2;
  add(new RoundedBoxGeometry(MW, up, MD, 6, 2.6), C, meter).position.y = Y0 + low + up / 2;
  const seam = add(new RoundedBoxGeometry(MW + 1.3, 1.1, MD + 1.3, 3, 0.5), C, meter); seam.position.y = Y0 + low;
  for (let i = -4; i <= 4; i++) for (const zf of [1, -1]) { const r = add(new THREE.SphereGeometry(0.26, 10, 8), M.steel, meter); r.position.set(i * 2.2, Y0 + low, zf * (MD / 2 + 0.66)); r.scale.z = 0.6; }
  for (let i = -3; i <= 3; i++) for (const xf of [1, -1]) { const r = add(new THREE.SphereGeometry(0.26, 10, 8), M.steel, meter); r.position.set(xf * (MW / 2 + 0.66), Y0 + low, i * 2.1); r.scale.x = 0.6; }
  // pressed stiffening beads on the sides, a raised panel on the front of the lower half
  for (const xf of [-1, 1]) for (const y of [Y0 + 4.2, Y0 + 8.2, Y0 + low + 5.5]) { const b = add(new THREE.CapsuleGeometry(0.34, MD - 6.5, 4, 10), C, meter); b.rotation.x = Math.PI / 2; b.position.set(xf * (MW / 2 - 0.05), y, 0); }
  add(new RoundedBoxGeometry(MW - 5, low - 4.2, 0.8, 3, 0.35), C, meter).position.set(0, Y0 + low / 2 - 0.2, MD / 2 - 0.05);
  // data plate on the raised panel
  const plate = canvasTex(1024, 512, (g) => {
    g.fillStyle = '#e6e4dd'; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#2a2a2a'; g.font = '600 64px Geist, sans-serif'; g.fillText('G4', 60, 116);
    g.font = '500 29px "Geist Mono", monospace'; g.fillStyle = '#4a4a48';
    ['Qmax 6 m³/h     Qmin 0.04 m³/h', 'Pmax 0.5 bar    V 1.2 dm³', 'tm −10 … +40 °C', 'No. 07 41 8823'].forEach((t, i) => g.fillText(t, 60, 196 + i * 50));
    g.font = '600 88px Geist, sans-serif'; g.fillStyle = '#2a2a2a'; g.fillText('m³', 820, 124);
    for (let i = 0; i < 46; i++) { const w = 2 + Math.floor(hash(i * 3.1) * 7); g.fillRect(640 + i * 7.6, 380, w * 0.7, 80); }
    g.strokeStyle = '#9a9890'; g.lineWidth = 4; g.strokeRect(20, 20, 984, 472);
  });
  const pl = add(new THREE.PlaneGeometry(12.4, 6.2), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.55, metalness: 0.2 }), meter, { cast: false });
  pl.position.set(0, Y0 + low / 2 - 0.2, MD / 2 + 0.37);
  for (const x of [-5.7, 5.7]) { const s = add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), M.steel, meter); s.rotation.x = Math.PI / 2; s.position.set(x, Y0 + low / 2 + 2.6, MD / 2 + 0.42); }
  // index housing: moulded dark grey box standing proud of the upper case, clear window, drums behind
  const bz = new THREE.Group(); bz.position.copy(IDX); meter.add(bz);
  const ow = 13.4, oh = 1.3;
  add(new RoundedBoxGeometry(17.2, 5.6, 2.6, 4, 0.7), std('#2b2c2f', 0.55, 0.1), bz).position.z = -2.5;
  const frame = flatGeo(rrectPts(16.2, 4.6, 0.6), [rrectPts(ow, oh, 0.3)], 0.5, 0.1); frame.rotateX(Math.PI / 2);
  add(frame, M.meterDark, bz).position.z = 0.15;
  add(new THREE.BoxGeometry(ow + 0.2, oh + 0.2, 0.1), std('#0d0d0e', 0.7), bz).position.z = -1.9;
  const black = new THREE.MeshStandardMaterial({ map: drumTex('#151516', '#f1efe8'), roughness: 0.5 });
  const red = new THREE.MeshStandardMaterial({ map: drumTex('#a8231b', '#fbf4ea'), roughness: 0.5 });
  const dg = drumGeo(1.25, 1.3);
  for (let i = 0; i < 8; i++) { const d = add(dg, i < 5 ? black : red, bz, { cast: false }); d.position.set(-5.95 + i * 1.6 + (i >= 5 ? 0.35 : 0), 0, -1.3); drums.push(d); }
  const win = add(new THREE.PlaneGeometry(ow + 0.4, oh + 0.4), M.window, bz, { cast: false }); win.position.z = 0.25;
  // the window's printed legend and two seal screws with a lead seal on a wire
  const leg = canvasTex(512, 64, (g) => { g.fillStyle = '#2b2c2f'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#c9c6bd'; g.font = '500 30px "Geist Mono", monospace'; g.fillText('m³', 16, 42); g.fillText('×0.001', 380, 42); });
  const lg = add(new THREE.PlaneGeometry(13, 1.6), new THREE.MeshBasicMaterial({ map: leg }), bz, { cast: false }); lg.position.set(0, -1.65, 0.31);
  for (const x of [-7.6, 7.6]) { const s = add(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 12), M.steel, bz); s.rotation.x = Math.PI / 2; s.position.set(x, 1.9, 0.35); }
  tube([[-7.6, 1.9, 0.5], [-8.4, 0.2, 1.0], [-8.0, -1.6, 0.9]], 0.04, M.steel, bz, 12, 4);
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 14), std('#7d7f84', 0.45, 0.7), bz).position.set(-8.0, -1.9, 0.95);
  // unions, copper pipes up, an elbow back and down to the floor; ECV (yellow lever) on the inlet
  const topY = Y0 + MH;
  for (const sx of [-6.2, 6.2]) {
    add(new THREE.CylinderGeometry(1.0, 1.0, 1.0, 24), M.brass, meter).position.set(sx, topY + 0.5, -1);
    add(new THREE.CylinderGeometry(1.75, 1.75, 1.6, 6), M.brass, meter).position.set(sx, topY + 1.6, -1);
    add(new THREE.CylinderGeometry(1.35, 1.35, 0.6, 24), M.brass, meter).position.set(sx, topY + 2.7, -1);
    const pts = [V(sx, topY + 2.8, -1), V(sx, topY + 9.5, -1)];
    for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(V(sx, topY + 9.5 + Math.sin(a) * 3.2, -1 - (1 - Math.cos(a)) * 3.2)); }
    pts.push(V(sx, topY + 12.7, -10));
    for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(V(sx, topY + 12.7 - (1 - Math.cos(a)) * 3.2, -10 - Math.sin(a) * 3.2)); }
    pts.push(V(sx, 0.4, -13.2));
    const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    add(new THREE.TubeGeometry(path, 140, 1.1, 18), M.copperPipe, meter);
    const fp = add(new THREE.CylinderGeometry(2.6, 2.8, 0.5, 28), M.steel, meter); fp.position.set(sx, 0.25, -13.2);
  }
  { // ECV on the inlet riser
    const v = new THREE.Group(); v.position.set(-6.2, topY + 6.4, -1); meter.add(v);
    add(new THREE.CylinderGeometry(1.55, 1.55, 3.0, 24), M.brass, v);
    add(new THREE.CylinderGeometry(0.75, 0.75, 1.6, 16), M.brass, v).rotation.x = Math.PI / 2, v.children[v.children.length - 1].position.z = 1.4;
    const lev = add(new RoundedBoxGeometry(1.1, 0.7, 7.4, 2, 0.3), M.ecv, v); lev.position.set(0, 0, 4.6);
  }
  // barcode sticker on the right side
  const stk = canvasTex(256, 128, (g) => { g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#222'; for (let i = 0; i < 40; i++) g.fillRect(16 + i * 5.6, 18, 1 + Math.floor(hash(i * 7.7) * 3), 66); g.font = '500 18px "Geist Mono", monospace'; g.fillText('07418823', 70, 112); });
  const sk = add(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshStandardMaterial({ map: stk, roughness: 0.6 }), meter, { cast: false }); sk.position.set(MW / 2 + 0.02, Y0 + low + 3.0, 2.5); sk.rotation.y = Math.PI / 2;
  // ---------------------------------------------------------------- clamp, arm and ESP32-CAM on a printed back plate
  const rig = new THREE.Group(); meter.add(rig); meter.userData.rig = rig;
  const cx = 2.2;
  add(new RoundedBoxGeometry(3.0, 1.0, 5.6, 2, 0.25), M.pla, rig).position.set(cx, topY + 0.5, MD / 2 - 2.2);
  add(new RoundedBoxGeometry(3.0, 3.4, 1.0, 2, 0.25), M.pla, rig).position.set(cx, topY - 1.2, MD / 2 + 0.95);
  const knob = add(new THREE.CylinderGeometry(0.8, 0.8, 0.8, 16), M.plaDark, rig); knob.rotation.x = Math.PI / 2; knob.position.set(cx, topY - 2.0, MD / 2 + 1.85);
  const armA = V(cx, topY + 0.9, MD / 2 + 0.6), armB = V(cx + 0.2, topY + 4.4, MD / 2 + 7.0), armC = E_LOCAL.clone().add(V(0, 2.6, 0.9));
  for (const [a, b] of [[armA, armB], [armB, armC]]) { const len = a.distanceTo(b), m = add(new RoundedBoxGeometry(1.0, 0.8, len + 0.6, 2, 0.35), M.pla, rig); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); }
  for (const p of [armA, armB, armC]) { const k = add(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 20), M.plaDark, rig); k.rotation.z = Math.PI / 2; k.position.copy(p); }
  const cam = new THREE.Group(); cam.position.copy(E_LOCAL); rig.add(cam); meter.userData.cam = cam;
  cam.lookAt(IDX);
  add(new RoundedBoxGeometry(2.7, 4.0, 0.12, 1, 0.03), M.pcb, cam).position.z = -0.4;
  add(new THREE.BoxGeometry(1.6, 1.75, 0.28), M.steel, cam).position.set(0, 0.8, -0.2);
  add(new THREE.BoxGeometry(0.85, 0.85, 0.3), M.chip, cam).position.set(0, -0.6, -0.2);
  const lb = add(new THREE.CylinderGeometry(0.42, 0.45, 0.6, 24), M.camBody, cam); lb.rotation.x = Math.PI / 2; lb.position.set(0, -0.6, 0.2);
  const lgl = add(new THREE.CircleGeometry(0.32, 24), M.lens, cam); lgl.position.set(0, -0.6, 0.51);
  add(new THREE.BoxGeometry(0.45, 0.45, 0.12), std('#fffbe8', 0.3, 0, { emissive: '#fff4d0', emissiveIntensity: 0.8 }), cam).position.set(0.85, -1.55, -0.3);
  add(new THREE.BoxGeometry(1.5, 1.6, 0.2), M.steel, cam).position.set(0, -0.6, -0.56);
  for (const sx of [-1.15, 1.15]) {
    add(new THREE.BoxGeometry(0.26, 3.4, 0.26), M.chip, cam).position.set(sx, -0.13, -0.6);
    for (let k = 0; k < 8; k++) add(new THREE.BoxGeometry(0.07, 0.07, 0.7), M.gold, cam).position.set(sx, -1.6 + k * 0.42, -1.0);
  }
  for (const [x, y, w, h] of [[-1.55, 0, 0.4, 4.6], [1.55, 0, 0.4, 4.6], [0, 2.2, 3.5, 0.4], [0, -2.2, 3.5, 0.4]]) add(new RoundedBoxGeometry(w, h, 0.7, 2, 0.12), M.pla, cam).position.set(x, y, -0.4);
  add(new RoundedBoxGeometry(1.4, 1.4, 1.2, 2, 0.3), M.pla, cam).position.set(0, 2.5, -0.9);
  {
    const back = E_LOCAL.clone().add(E_LOCAL.clone().sub(IDX).normalize().multiplyScalar(1.7));
    tube([[back.x, back.y - 1.5, back.z], [back.x + 0.8, back.y + 1.5, back.z + 1.2], [cx + 2.2, topY + 5.5, MD / 2 + 2], [cx + 3.2, topY + 3.2, -2], [cx + 4, topY - 2, -MD / 2 - 1.4],
      [cx + 4.5, PLH + 6, -MD / 2 - 2.2], [cx + 6, PLH + 0.5, -MD / 2 - 4.5], [cx + 22, 0.25, -MD / 2 - 9], [cx + 60, 0.25, -MD / 2 - 14]], 0.22, M.usb, rig, 90);
  }
  // Back of the PCB, seen at macro distance on the way to Anima.
  const silk=canvasTex(810,1200,g=>{
    g.fillStyle='#19212a';g.fillRect(0,0,810,1200);
    g.lineWidth=6;g.strokeStyle='#37404b';
    for(let i=0;i<8;i++){
      const y=198+i*126;
      for(const sign of [-1,1]){
        const pin=405+sign*345, via=405+sign*(35+i*12);
        g.beginPath();g.moveTo(pin,y);g.lineTo(via+sign*52,y);
        g.lineTo(via,y-52);g.lineTo(via,y-84);g.stroke();
        g.fillStyle='#bb9556';g.beginPath();g.arc(via,y-84,9,0,2*Math.PI);g.fill();
        g.fillStyle='#090c11';g.beginPath();g.arc(via,y-84,5,0,2*Math.PI);g.fill();
      }
    }
    g.fillStyle='#dedcd2';g.font='bold 34px monospace';
    g.fillText('PWR',270,267);
    g.font='bold 46px monospace';g.fillText('ESP32-CAM',124,420);
    g.strokeStyle='#b6b7af';g.lineWidth=3;g.strokeRect(144,200,96,110);
  });
  const board=add(new THREE.PlaneGeometry(2.65,3.95),std('#ffffff',.47,.12,{map:silk}),cam,{cast:false});
  board.rotation.y=Math.PI;
  board.position.z=-.463;
  meter.userData.light=pilotLight(cam,V(.71,1.15,-.55),.17,true);
  meter.userData.camLensLocal = V(0, -0.55, 0.6);
  blob(50, 40, meter, 0.05);
}
