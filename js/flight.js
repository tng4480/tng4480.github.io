import {THREE,V,canvasTex,sm,lin,mix,hash,band} from './kit.js';

// A close pass by the second aircraft before cutting back to the weigh-in.
// Position the pass in camera space so the near miss also works in portrait.
export function makeFlight(scene,quad,props,clone) {
  const flyby=clone(quad);
  const rotors=props.map(({spin,dir})=>{
    const path=[];
    for(let p=spin;p!==quad;p=p.parent) path.unshift(p.parent.children.indexOf(p));
    return {spin:path.reduce((o,i)=>o.children[i],flyby),dir};
  });
  const haze=canvasTex(512,256,(g,w,h)=>{
    for(let i=0;i<95;i++){
      const x=.1+.8*hash(i+3), y=.56+(hash(i*13)-.5)*.35*Math.sin(x*Math.PI);
      const radius=12+64*hash(i*23);
      const gr=g.createRadialGradient(w*x,h*y,0,w*x,h*y,radius);
      gr.addColorStop(0,'#ffffff49');gr.addColorStop(1,'#ffffff00');
      g.fillStyle=gr;g.fillRect(0,0,w,h);
    }
  });
  const clouds = Array.from({length:11},()=>{
    const cloud=new THREE.Sprite(new THREE.SpriteMaterial({map:haze,transparent:true,depthWrite:false,fog:false}));
    scene.add(cloud);
    return cloud;
  });
  const dust = new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false,side:THREE.DoubleSide});
  dust.forceSinglePass=true;
  const wake=new THREE.InstancedMesh(new THREE.PlaneGeometry(),dust,84);
  wake.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wake.frustumCulled=false;
  const fragment=new THREE.Object3D();
  scene.add(wake,flyby);
  const draw=(cam,u,air,quadStart,spinUp,seconds,portrait)=>{
    const sky=band(u,air-.51,air-.14,air+.33,quadStart-.38);
    clouds.forEach((cloud,i)=>{
      cloud.visible=sky>.001;
      if(!cloud.visible)return;
      const z=960+hash(i+3)*280;
      const width=2*z*Math.tan(cam.fov*Math.PI/360)*cam.aspect;
      const x=((hash(i*6.7)+1+(u-air)*.35+seconds*.007)%1)-.5;
      const y=(i%2?1:-1)*(.15+hash(i+68)*.3);
      cloud.position.copy(cam.localToWorld(V(x*width*1.6,y*width/cam.aspect,-z)));
      cloud.scale.set(width*.54,width*.2,1);
      cloud.material.opacity=sky*.67*sm(lin(.5-Math.abs(x),0,.16));
    });
    const pass=lin(u,air-.23,air+.46);
    flyby.visible=pass>0 && pass<1;
    if(flyby.visible){
      const z=mix(365,52,pass*pass);
      const width=2*z*Math.tan(cam.fov*Math.PI/360)*cam.aspect;
      const x=mix(-.59,1.45,pass*pass);
      const y=((portrait?-.065:-.12)+.43*pass)*width/cam.aspect;
      flyby.position.copy(cam.localToWorld(V(x*width,y,-z)));
      flyby.quaternion.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.52,Math.PI+.45,-.28,'YXZ')));
      rotors.forEach(o=>o.spin.rotation.y=(seconds*35+pass*18)*o.dir);
    }
    // Light scraps move outwards under the propellers, then fall to the floor.
    wake.visible=spinUp>0 && spinUp<1;
    if(!wake.visible)return;
    dust.opacity=band(spinUp,0,.18,.72,1);
    for(let i=0;i<wake.count;i++){
      const t=lin(spinUp,hash(i+24)*.29,1), angle=i*2.4, radius=9+(13+hash(i*5)*28)*t;
      fragment.position.set(Math.cos(angle)*radius,.2+Math.max(0,1-t*3)*5+Math.sin(t*Math.PI)*(4+hash(i+8)*11),Math.sin(angle)*radius);
      fragment.rotation.set(t*11+i,angle,t*19);
      fragment.scale.set(.16+.29*hash(i),.12+.15*hash(i+29),1);
      fragment.updateMatrix();
      wake.setMatrixAt(i,fragment.matrix);
    }
    wake.instanceMatrix.needsUpdate=true;
  };
  draw.wake=wake;
  return draw;
}

// A soft projected silhouette on the road precedes the airframe entering
// the cycling shot. The full geometry takes over as the aircraft descends.
export function passShadow(scene) {
  const map=canvasTex(512,512,c=>{
    c.translate(256,256);c.scale(3.6,3.6);
    c.fillStyle='#291d22';c.filter='blur(5px)';
    c.fill(new Path2D('M35 0 L27 -4 L6 -4 L2 -56 L-12 -56 L-15 -4 L-49 -2 L-54 -18 L-62 -18 L-60 0 L-62 18 L-54 18 L-49 2 L-15 4 L-12 56 L2 56 L6 4 L27 4Z'));
  });
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(185,185),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  shadow.rotation.order='YXZ'; shadow.rotation.x=-Math.PI/2;
  shadow.renderOrder=4;
  scene.add(shadow);
  return (u,rider,forward,right,yaw)=>{
    shadow.visible=u>4.48 && u<5.12;
    if(!shadow.visible)return;
    const k=lin(u,4.48,5.12);
    shadow.material.opacity=.34*band(k,0,.21,.74,1);
    shadow.position.copy(rider).addScaledVector(forward,mix(-248,280,k)).addScaledVector(right,mix(65,-32,k)).setY(.24);
    shadow.rotation.y=yaw;
  };
}
