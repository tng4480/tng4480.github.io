import { buildCatalogue } from './catalogue.js';
import { THREE, canvasTex, $, V, sm, lin } from './kit.js';

// Place the lettering behind the objects in the depth buffer, sized in viewport units.
export function makeTitle(scene) {
  const map = canvasTex(4096, 768, (ctx,w,h) => {
    ctx.font = '800 460px Geist, sans-serif';
    ctx.letterSpacing = '-14px';
    const text = 'TEJAS GHARAT';
    const m = ctx.measureText(text);
    ctx.scale((w-12)/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft),
      (h-12)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, m.actualBoundingBoxLeft+4, m.actualBoundingBoxAscent+2);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map, transparent:true, depthWrite:false, toneMapped:false, fog:false
  }));
  scene.add(mesh);
  return (cam, portrait, alpha, closing=false) => {
    mesh.visible = alpha > .001;
    if (!mesh.visible) return;
    mesh.material.color.set(closing?'#ffdfb6':'#171411');
    const distance = closing ? 1830 : 1200;
    const span = 2 * distance * Math.tan(cam.fov * Math.PI/360);
    const height = portrait ? Math.min(.21,cam.aspect*.30) : closing ? .24 : .305;
    const centre = (portrait ? .142 : .14) + height/2 + .045*(1-alpha);
    const p = V(0,1-centre*2,0).unproject(cam);
    mesh.position.copy(cam.position).lerp(p,distance / -cam.worldToLocal(p.clone()).z);
    mesh.quaternion.copy(cam.quaternion);
    mesh.scale.set(span*cam.aspect*.93,span*height,1);
    mesh.material.opacity = alpha;
  };
}

// A short spring click and a quieter return. No audio context before opt-in.
let audio, enabled = false;
export function clickSound(hz=760) {
  if (!enabled) return;
  for(const [delay,level] of [[0,.055],[.044,.022]]) {
    const source=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+delay;
    source.type='triangle';
    source.frequency.setValueAtTime(hz,t);
    source.frequency.exponentialRampToValueAtTime(hz*.29,t+.036);
    gain.gain.setValueAtTime(level,t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.05);
    source.connect(gain).connect(audio.destination);
    source.start(t); source.stop(t+.05);
  }
}
export function navigation(scenes, jump) {
  buildCatalogue(scenes,jump);
  $('home').onclick=()=>jump('hello');
  $('sound').onclick=()=>{
    audio ??= new AudioContext();
    audio.resume();
    enabled=!enabled;
    $('sound').setAttribute('aria-pressed',enabled);
    clickSound();
  };
}
export function lightWheel(wheel, revs) {
  wheel.userData.leds.forEach(({m,glow},i)=>{
    const power=sm(lin(revs*11,i-.4,i+.6));
    m.emissiveIntensity=power*3.2;
    glow.material.opacity=power*.85;
    glow.visible=power>0;
  });
}

// Illustrative streamlines, in the wing's local frame. Short moving sections
// share one material and follow the wing through the take-off camera move.
export function makeFlow(plane) {
  const group = new THREE.Group();
  plane.add(group);
  const material = new THREE.LineBasicMaterial({color:0xffffff,transparent:true,depthWrite:false});
  const streams = [];
  for (const side of [-1,1]) for (let row=0;row<6;row++) {
    const z = side*(12+row*7.6);
    const points = Array.from({length:101},(_,i)=>{
      const x=42-i;
      const y=5+Math.abs(z)*.05+3*Math.exp(-((x+4)**2)/130)+.04*x;
      return V(x,y,z);
    });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material);
    group.add(line);
    streams.push(line);
  }
  return (alpha,time,breeze)=>{
    group.visible = alpha>.001;
    if(!group.visible) return;
    material.opacity=.78*alpha;
    streams.forEach((line,i)=>{
      const t=(time*.85+i*.371)%1;
      line.geometry.setDrawRange(Math.max(0,Math.floor(t*120)-20), Math.min(20,Math.floor(t*120)));
      // Offset the incoming stream against the pitched aerofoil.
      line.rotation.z=-plane.rotation.z*.82;
      line.position.y=breeze*(i%3+1)+Math.abs(plane.rotation.z)*9;
    });
  };
}
