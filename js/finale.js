import { batchDisplay, THREE, M, add, std, V, sm, lin, RoundedBoxGeometry } from './kit.js';
import { buildVoiceModel } from './voice-model.js';
import { buildBike, setBike } from './bike.js';
import { buildPlane, setPlane } from './plane.js';
import { buildSimWheel } from './simwheel.js';
import { lightWheel } from './exhibition.js';
import { drawHB } from './laptop.js';

// The shelf stays in place while the rest of the collection comes up around
// it. Coordinates are in the shelf frame. Keep the original live textures.
export function exhibition({scene,origin,clone,software,robotics,quad,meter,props}) {
  const hall=new THREE.Group();
  hall.position.copy(origin);
  scene.add(hall);
  const stone=std('#443d3b',.48,.42), lip=std('#f4b778',.34,.65,{emissive:'#fd8a32',emissiveIntensity:.7});
  const objects=[];
  function place(object,scale,yaw,wide,tall,platform) {
    const stand=new THREE.Group();
    hall.add(stand);
    object.position.set(0,0,0);
    object.rotation.set(0,yaw,0);
    object.visible=true;
    object.scale.setScalar(scale);
    stand.add(object);
    if(platform) {
      const [w,h,d]=platform;
      add(new RoundedBoxGeometry(w,h,d,3,2),stone,stand).position.y=h/2;
      add(new RoundedBoxGeometry(w+.3,.75,d+.3,2,.3),lip,stand).position.y=h-2.4;
      object.position.y=h;
    }
    objects.push({stand,wide,tall});
    return stand;
  }
  const bike=buildBike({rider:false});
  setBike(bike,{kick:1});
  const wheel=buildSimWheel();
  wheel.traverse(o=>{if(o.material===M.plinth) o.material=stone;});
  batchDisplay(wheel.userData.rot);
  const plane=buildPlane();
  const drone=clone(quad);
  // Preserve child indices when finding each copied propeller.
  const rotors=props.map(({spin,dir})=>{
    const path=[];
    for(let p=spin;p!==quad;p=p.parent) path.unshift(p.parent.children.indexOf(p));
    return {spin:path.reduce((o,i)=>o.children[i],drone),dir};
  });
  const voice=buildVoiceModel(scene.environment,true);
  const router=clone(software.router.g);
  router.remove(router.children[software.router.g.children.indexOf(software.tray)]);
  const laptop=clone(software.laptop);
  const page=clone(software.page);
  laptop.traverse(o=>{ if(o.material?.map===software.laptop.userData.tex)o.position.z+=.11; });
  const gauge=clone(meter);
  gauge.traverse(o=>{if(o.material===M.usb)o.visible=false;});
  for(const rigid of [gauge,voice.model,router,laptop]) batchDisplay(rigid);
  const bot=robotics.g;
  const botHome=bot.position.clone();
  // Return to the opening order. Software runs across the front bench,
  // with the aircraft above and the prize shelf in the centre.
  place(gauge,1.28,.25,[-200,123],[-162,147],[82,28,66]);
  place(voice.model,1.52,.09,[-100,123],[-80,147],[108,28,66]);
  place(router,.84,0,[0,123],[0,147],[82,28,66]);
  place(page,2.3,-.14,[82,123],[74,147],[72,28,66]);
  page.rotation.x=.54;
  page.position.y+=13;
  place(laptop,2.86,-.18,[171,123],[150,147],[96,28,66]);
  place(wheel,1.24,.18,[-271,-46],[-193,-46]);
  place(bike,.96,.12,[-168,-92],[-113,-125],[174,53,57]);
  const air=place(plane,1.25,.5,[5,-63],[-50,-34]);
  const hover=place(drone,2.75,2.15,[151,-38],[122,-35]);
  const pool=add(new THREE.CylinderGeometry(1,1,.8,128),std('#191519',.81,.09,{envMapIntensity:.08}),hall);
  pool.position.y=-.38;
  hall.visible=false;
  let running=false;
  const draw=(amount,t,portrait)=>{
    if(!amount){
      if(running){
        hall.visible=false;
        bot.position.copy(botHome);bot.scale.setScalar(1);bot.rotation.y=0;bot.visible=false;
        running=false;
      }
      return;
    }
    hall.visible=true;
    if(!running){
      running=true;
      drawHB(software.laptop,{find:1,dl:1,run:1,tune:1});
      software.router.indicate(0);
    }
    const k=sm(lin(amount,.08,.8));
    pool.scale.set((portrait?325:380)*k,1,245*k);
    objects.forEach(({stand,wide,tall},i)=>{
      const [x,z]=portrait?tall:wide;
      const rise=sm(lin(amount,.09+.025*(i%4),.58+.035*(i%4)));
      stand.scale.setScalar(portrait ? .77 : 1);
      // The bench lifts out of the floor while the aircraft fly in from the wings.
      const flying=stand===air || stand===hover;
      stand.position.set(x+(flying ? Math.sign(x)*510*(1-rise) : 0),flying ? 0 : -(1-rise)*174,z);
      stand.visible=rise>0;
    });
    const seconds=t*.65;
    wheel.userData.rot.rotation.z=Math.sin(seconds*1.4)*.34;
    lightWheel(wheel,.54+.42*Math.sin(seconds*3));
    setPlane(plane,{prop:1});
    plane.userData.prop.rotation.x=seconds*32;
    air.position.y+=(portrait?209:141)+6*Math.sin(seconds*.8);
    air.position.x+=Math.sin(seconds*.46)*14;
    air.rotation.x=.12+.08*Math.sin(seconds*.75);
    air.rotation.z=.11;
    hover.position.y+=(portrait?191:148)+6*Math.sin(seconds*1.3);
    hover.position.x+=10*Math.cos(seconds*.78);
    hover.rotation.z=.12*Math.cos(seconds*.78);
    rotors.forEach(o=>o.spin.rotation.y=seconds*27*o.dir);
    voice.trace(seconds);
    bot.visible=k>.01;
    bot.scale.setScalar(portrait ? .66 : .92);
    bot.position.copy(origin).add(V(portrait?146:226,-(1-k)*160,portrait?-7:-34));
    bot.rotation.y=-.2;
    robotics.set(1,(seconds/10)%1);
  };
  draw.hall=hall;
  return draw;
}
