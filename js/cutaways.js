import {batchDisplay, THREE, M, V, RoundedBoxGeometry, add, std, canvasTex, tube, sm, lin} from './kit.js';

// Illustrative component layouts, in the models' local centimetres.
function circuit(w,h) {
  const board=new THREE.Group();
  const map=canvasTex(768,896,(c,W,H)=>{
    c.fillStyle='#07504b'; c.fillRect(0,0,W,H);
    c.strokeStyle='#3f9c84'; c.lineWidth=4;
    for(let side of [-1,1]){
      c.save(); c.translate(W/2,0); c.scale(side,1);
      for(let i=0;i<17;i++){
        const y=68+i*47, x=218+(i%5)*24;
        c.beginPath();c.moveTo(0,H*.5+(y-H*.5)*.34);
        c.lineTo(114,H*.5+(y-H*.5)*.34);c.lineTo(x,y);c.lineTo(345,y);c.stroke();
        c.fillStyle='#d8b15f';c.beginPath();c.arc(345,y,9,0,7);c.fill();
      }
      c.restore();
    }
    c.fillStyle='#d6efce';c.font='500 34px monospace';c.fillText('TG  /  IO',98,117);
    c.strokeStyle='#d6efce';c.lineWidth=3;c.strokeRect(20,20,W-40,H-40);
  });
  add(new RoundedBoxGeometry(w,h,.2,2,.07),std('#ffffff',.47,.2,{map}),board);
  const chip=add(new RoundedBoxGeometry(.31*w,.31*w,.25,2,.04),M.chip,board);
  chip.position.z=.22;
  for(let i=0;i<4;i++){
    const bank=new THREE.Group();bank.rotation.z=i*Math.PI/2;board.add(bank);
    for(let j=-4;j<=4;j++){
      add(new THREE.BoxGeometry(.015*w,.061*w,.075),M.steel,bank).position.set(j*w*.032,w*.176,.18);
    }
    const socket=add(new THREE.CylinderGeometry(w*.036,w*.036,.13,16),M.brass,board);
    socket.rotation.x=Math.PI/2; socket.position.set((i%2?1:-1)*.39*w,(i<2?1:-1)*.41*h,.16);
  }
  for(let i=0;i<6;i++)add(new THREE.BoxGeometry(w*.057,h*.063,.17),i%2?M.alu:M.chip,board).position.set((i-2.5)*w*.09,-.31*h,.2);
  return batchDisplay(board);
}

export function wheelLayers(rot,plate,backing) {
  const front=new THREE.Group(), controls=new THREE.Group();
  for(const part of [...rot.children]){
    if(part===backing || part.position.z < -1 || part.geometry?.type==='TubeGeometry') continue;
    (part===plate || part.geometry?.type==='CapsuleGeometry'?front:controls).add(part);
  }
  const board=circuit(13.4,16.5);
  rot.add(batchDisplay(front),batchDisplay(controls),board);
  const harness=new THREE.Group();board.add(harness);
  for(let i=0;i<4;i++){
    const x=-2.4+i*.39;
    tube([V(x,6,.3),V(x,8,1.5),V(x,9.5,-3),V(x,7,-7)],.115,[M.wire,M.silRed,M.wire,M.silRed][i],harness,28,6);
  }
  board.visible=false;
  return k=>{
    front.position.z=k*22;
    controls.position.z=k*33;
    board.position.z=k*11;
    board.visible=k>.045;
    harness.visible=k>.45;
  };
}

export function lockLayers(lock,cover) {
  const lid=new THREE.Group();
  for(const part of [...lock.children]) if(part===cover || part.position.z>=5) lid.add(part);
  lock.add(lid);
  const electronics=circuit(3.9,4.35);
  electronics.position.set(-.6,0,4.87);
  lock.add(electronics);
  const pin=add(new RoundedBoxGeometry(1.65,.39,.31,2,.1),M.alu,electronics);
  return k=>{
    electronics.visible=k>.06;
    lid.position.z=1.55*sm(lin(k,0,.45));
    lid.position.x=5.7*sm(lin(k,.18,1));
    pin.position.set(-1.02+.86*sm(lin(k,.58,1)),1.06,.46);
  };
}
