import * as THREE from '../../vendor/three.module.min.js';
import {ss,BEAT,mix} from './shots.js';
import {R} from './ride/bike.js';

// The bench stands inside the arcade looking along the towpath. Render the actual
// ride behind the bench, reusing its idle HDR target, bike, shadows and reflections.
export function viewFromBench(ride, scene) {
  const yaw = new THREE.Quaternion(), up=new THREE.Vector3(0,1,0);
  const anchor = new THREE.Vector3(4.8,.90,1.22);
  const view = {p:new THREE.Vector3(), q:new THREE.Quaternion(),half:0,focus:4,ap:0};
  const rider = {x:0,z:0,lean:0,vz:0};
  const saved = {};
  let last=-1, buffer;
  return function backdrop(cam,p,tracking,subject) {
    const target=ride.post.main;
    const follow=p>BEAT.up0 && p<BEAT.eye1;
    if(!follow && buffer===target && last===p && scene.background===target.texture)return;
    last=p;buffer=target;
    const t=ride.T;
    Object.assign(saved,t);
    const x=(p-.345)*34-24*(1-ss(.105,.273,p));
    yaw.setFromAxisAngle(up, mix(2.36,1.28,ss(0,.089,p)));
    view.p.copy(cam.position).applyQuaternion(yaw).add(anchor);
    view.q.copy(yaw).multiply(cam.quaternion);
    if(follow){
      // Move one camera onto the live tracker rather than fading two riders together.
      const k=ss(BEAT.up0,BEAT.eye1,p);
      view.p.x+=t.x;
      view.p.lerp(tracking.p,k);
      view.q.slerp(tracking.q,k);
      rider.x=mix(x,subject.x,k);
      rider.z=subject.z*k;
      t.crank=mix(1.2-x/R*.4285,t.crank,k);
      t.wheel=mix(-x/R,t.wheel,k);
    }else{
      rider.x=x;
      rider.z=0;
      Object.assign(t,{x:0,odo:0,v:4.1,off:0,a:0,crank:1.2-x/R*.4285,wheel:-x/R,push:1,time:x/4.1});
    }
    ride.put(rider);
    ride.bike.root.visible=p<.43;
    view.half=Math.tan(cam.fov*Math.PI/360);
    ride.shot(target,view,{p:0});
    ride.bike.root.visible=true;
    Object.assign(t,saved);
    scene.background=target.texture;
  };
}

// Match the outgoing flight camera exactly, then let the pan enter from below.
// Once the skids touch, thrust transfers smoothly into load on the spring.
export const approach=p=>2.65*(1-ss(0,.105,p));
export const weight=p=>ss(.105,.13,p)*(1-ss(.174,.241,p));
export const spinUp=p=>1-ss(.105,.138,p)+ss(.167,.241,p);
