import { THREE, V, M, add, tube, std, blob, canvasTex, RoundedBoxGeometry, sm, lin, mix, pilotLight } from './kit.js';
import { LK } from './look.js';

// Normalised 25 ms RMS bins from a local synthetic reading of the quoted line.
// Only the envelope is used. This exhibit neither plays nor records audio.
const levels = [33, 50, 66, 84, 82, 76, 73, 67, 31, 5, 5, 5, 21, 78, 100, 96, 92, 89, 91, 86, 49, 24, 16, 24, 30, 13, 19, 21, 23, 48, 86, 83, 78, 68, 59, 60, 61, 45, 29, 32, 37, 38, 84, 97, 92, 88, 86, 71, 37, 9, 8, 23, 71, 86, 87, 80, 56, 22, 5, 5, 5, 24, 61, 83, 80, 67, 68, 62, 47, 31, 33, 67, 75, 66, 55, 49, 41, 34, 34, 26, 30, 27, 24, 26, 23, 24, 23, 18, 5, 1, 0, 0, 1, 1, 1, 1, 21, 63, 71, 64, 64, 62, 76, 74, 71, 71, 66, 41, 33, 33, 26, 60, 94, 85, 83, 77, 44, 26, 65, 87, 68, 39, 36, 26, 78, 100, 94, 65, 23, 47, 82, 81, 51, 35, 67, 85, 63, 13, 6, 10, 15, 43, 56, 53, 42, 35, 34, 25, 14, 8, 11, 11, 11, 11, 9, 5, 3, 0];
const phrases = [...document.querySelectorAll('#animaQuote q span')];

export function buildVoiceModel(environment, exhibitOnly=false) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,1,300);
  const model = new THREE.Group();
  scene.add(model);
  const box = (w,h,d,r,m,x,y,z) => {
    const part = add(new RoundedBoxGeometry(w,h,d,3,r),m,model);
    part.position.set(x,y,z);
    return part;
  };
  const shell = std('#fcfaf2',.36,.12), ink = std('#181a20',.48,.23);
  const orange = std('#ff4a1b',.33,.1);
  const cylinder=(r,h,m,x,y,z,parent=model)=>{
    const piece=add(new THREE.CylinderGeometry(r,r,h,64),m,parent);
    piece.position.set(x,y,z);
    return piece;
  };

  // Table microphone. The grille is a woven cylinder under a metal cage.
  const micX=-17;
  cylinder(8.3,.62,ink,micX,.36,0);
  cylinder(8.15,1.02,M.alu,micX,1.02,0);
  cylinder(7.7,.49,shell,micX,1.7,0);
  cylinder(2.1,1.4,M.anod,micX,2.5,0);
  cylinder(1.18,7,M.alu,micX,6,0);
  cylinder(1.43,.6,ink,micX,8.55,0);
  box(14.8,1.35,2.7,.6,M.alu,micX,9.8,0);
  for (const side of [-1,1]) {
    const x=micX+side*6.85;
    box(1.2,12.5,2.7,.58,M.alu,x,15.4,0);
    for(const [r,d,m] of [[1.78,2.8,M.anod],[1.31,3.1,M.alu],[.55,3.3,ink]]) {
      cylinder(r,d,m,x,20.55,0).rotation.z=Math.PI/2;
    }
  }
  const head = new THREE.Group();
  head.position.set(micX,20.55,0);
  head.rotation.order='YXZ';
  head.rotation.x=-.21;
  model.add(head);
  const mesh=canvasTex(1024,512,(g,w,h)=>{
    g.fillStyle='#272b30';g.fillRect(0,0,w,h);
    g.fillStyle='#949595';
    for(let j=0;j<h;j+=8)for(let i=0;i<w;i+=8)g.fillRect(i+(j%16?4:0),j,4.2,4.2);
  });
  const grille=std('#d7deea',.55,.6,{map:mesh,bumpMap:mesh,bumpScale:.025});
  const housing=add(new RoundedBoxGeometry(10.65,17.8,10.65,10,5.29),ink,head);
  housing.position.y=1;
  cylinder(5.41,10,grille,0,1.65,0,head);
  for(let i=0;i<9;i++) cylinder(5.55,.43,M.alu,0,-3+i*1.2,0,head);
  for(const side of [-1,1]){
    add(new RoundedBoxGeometry(1.17,10.65,.52,4,.24),M.alu,head).position.set(0,1.7,side*5.36);
  }
  cylinder(5.58,1.25,shell,0,7.21,0,head);
  cylinder(5.2,.4,M.alu,0,8,0,head);
  cylinder(4.9,.14,grille,0,8.23,0,head);
  cylinder(5.58,3.35,shell,0,-5.02,0,head);
  cylinder(5.21,.68,ink,0,-7,0,head);
  const lamp=pilotLight(head,V(0,-5.1,5.72),.51);

  // Cable between microphone and recorder, resting on the studio floor.
  const cable = [[-10,1,0],[-6,.45,1],[-4,.4,5],[-5,.4,10],[-2,.4,12],[1,.4,10],[1,.4,5],[3,1.45,1],[6,1.55,1]];
  tube(cable,.34,ink,model,80,10);
  for(const x of [-8.2,4.2]) cylinder(.69,2.9,M.anod,x,x<0?1:1.5,x<0?.15:1).rotation.z=Math.PI/2;

  // Recorder with a scrolling playhead and an input meter.
  const recorder = new THREE.Group();
  recorder.position.set(17,9,-1); recorder.rotation.x=-.26;
  model.add(recorder);
  box(25.8,1.65,11,.68,ink,17,.86,-1.2);
  box(26.5,1.22,11.2,.57,shell,17,1.62,-1.2);
  const part=(w,h,d,r,m,x,y,z)=>{
    const o=add(new RoundedBoxGeometry(w,h,d,4,r),m,recorder);
    o.position.set(x,y,z);
  };
  part(27,16,5,.95,shell,0,0,0);
  part(25.4,11.3,.38,.19,ink,0,1.55,2.5);
  // Recess and feed lip for the paper that appears in the next shot.
  part(22,.12,.48,.055,ink,0,8,.18);
  part(22,.14,.13,.05,M.alu,0,8,.54);
  const display=canvasTex(exhibitOnly?240:960,exhibitOnly?100:400,()=>{});
  display.generateMipmaps=false;
  display.minFilter=THREE.LinearFilter;
  const screen=add(new THREE.PlaneGeometry(24.6,10.25),new THREE.MeshBasicMaterial({map:display,toneMapped:false}),recorder,{cast:false,recv:false});
  screen.position.set(0,1.55,2.71);
  for(let i=0;i<19;i++) part(.27,1.6,.15,.07,ink,-11.8+i*.52,-5.98,2.5);
  for(let i=0;i<3;i++) {
    const x=5.6+i*2.85;
    cylinder(1.08,.4,M.anod,x,-5.93,2.56,recorder).rotation.x=Math.PI/2;
    cylinder(.87,.53,i===2?orange:M.alu,x,-5.93,2.66,recorder).rotation.x=Math.PI/2;
  }
  const ctx=display.image.getContext('2d');
  if(exhibitOnly) ctx.scale(.25,.25);
  let lastSample;
  function trace(elapsed) {
    const t = (elapsed%5.2)-.32;
    const progress=lin(t,0,levels.length*.025);
    const sample=Math.floor(t/.025);
    if(sample===lastSample) return t;
    lastSample=sample;
    const level=levels[sample] || 0;
    ctx.fillStyle='#101824';ctx.fillRect(0,0,960,400);
    ctx.fillStyle='#ff5835';ctx.beginPath();ctx.arc(45,55,15,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#fff';ctx.font='500 41px "Geist Mono", monospace';
    ctx.fillText('ANIMA   /   VOICE',85,70);
    ctx.fillText('00:0'+Math.floor(progress*levels.length*.025),800,70);
    for(let i=0;i<levels.length;i++){
      const h=3+levels[i]*1.95;
      ctx.fillStyle=i<=sample?'#81f1da':'#41516b';
      ctx.fillRect(27+i*906/levels.length,213-h/2,4,h);
    }
    ctx.fillStyle='#fff';ctx.fillRect(26+906*progress,104,3,218);
    for(let i=0;i<49;i++){
      ctx.fillStyle=i<level*.49?(i<38?'#79eeaf':'#ff794d'):'#28374b';
      ctx.fillRect(28+i*18.5,350,14,20);
    }
    display.needsUpdate=true;
    return t;
  }
  if (exhibitOnly) return {model,trace};
  const shadow = add(new THREE.PlaneGeometry(500,500),new THREE.ShadowMaterial({opacity:.22}),model,{cast:false});
  shadow.rotation.x=-Math.PI/2;
  const left=blob(24,23,model,.01,.8), right=blob(40,19,model,.01,.8);
  left.position.x=micX; right.position.x=17;
  const key=new THREE.DirectionalLight(...LK.key);
  key.position.set(-38,72,35);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:160});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00045;
  key.shadow.radius=2.6;
  const rim=new THREE.DirectionalLight(...LK.rim);
  rim.position.set(18,30,-26);
  scene.add(key,rim,new THREE.HemisphereLight('#ffffff','#87caff',.72));

  const mouse=new THREE.Vector2();
  let shadowScale;
  const draw=(renderer,t,portrait,pointer,gather,reveal)=>{
    const w=innerWidth,h=innerHeight;
    const span=portrait ? Math.min(w*.91,h*.47) : Math.min(w*.55,h*1.04);
    // Hold the red disc at the same diameter through the cut. Unwind
    // the camera off the mic and frame the recorder as it comes into view.
    const macro=.26*Math.min(w,h)/(2*lamp.scale.x);
    const unit=macro*(span/64/macro)**reveal;
    const wide=sm(lin(reveal,.48,1));
    const cx=w*mix(.5,portrait ? .5 : .675,wide),cy=h*mix(.5,portrait ? .255 : .417,wide);
    Object.assign(camera,{left:-cx/unit,right:(w-cx)/unit,top:cy/unit,bottom:(cy-h)/unit});
    mouse.lerp(pointer,.085);
    const target=V(0,14.7,0);
    camera.position.set(25+mouse.x*6,44+mouse.y*5,112);
    if(reveal<1){
      const axis=lamp.getWorldDirection(V()).multiplyScalar(118);
      const normal=camera.position.clone().sub(target);
      target.lerp(lamp.getWorldPosition(V()),1-wide);
      camera.position.copy(target).add(axis.lerp(normal,reveal));
      camera.position.x-=32*Math.sin(Math.PI*reveal);
    }
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    const close=sm(lin(gather,.23,.93));
    const scale=1-close;
    model.scale.setScalar(scale);
    model.position.y=14.7*(1-scale);
    model.rotation.y=.23*(1-scale);
    left.material.opacity=right.material.opacity=.8*scale;
    shadow.material.opacity=.22*scale;
    const seconds=trace(t);
    phrases.forEach((el,i)=>el.classList.toggle('spoken',seconds >= [0,1.2,2.4][i] && seconds < [1.2,2.2,3.71][i]));
    renderer.clearDepth();
    // Camera motion and the waveform do not move the shadow caster.
    renderer.shadowMap.needsUpdate=shadowScale!==scale;
    shadowScale=scale;
    renderer.render(scene,camera);
    const centre=screen.getWorldPosition(V()).project(camera);
    const lip=recorder.localToWorld(V(0,8,.18)).project(camera);
    return {x:(centre.x+1)*w/2,y:(1-centre.y)*h/2,width:23*unit,
      lipX:(lip.x+1)*w/2,lipY:(1-lip.y)*h/2};
  };
  draw.preload=renderer=>renderer.compileAsync(scene,camera);
  return draw;
}
