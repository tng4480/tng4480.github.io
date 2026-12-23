import {proof} from './proofs.js';
// Two matching views: live HTML controls and the same layout on the laptop texture.
export function makeScreen(panel) {
  const ui = panel.querySelector('.ui');
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const flow = document.createElement('canvas');
  flow.setAttribute('aria-hidden','true');
  flow.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:1;pointer-events:none';
  panel.prepend(flow);
  const amber='#ffad71';
  let L, labels, track, selected;
  function layout(W,H) {
    const tall=W<H, PW=Math.ceil(Math.max(W,H*1.6)*1.012),PH=Math.ceil(PW/1.6);
    const ox=(PW-W)/2,oy=(PH-H)/2;
    const t=tall?Math.min(W*.047,H*.023):Math.min(W*.017,H*.028);
    L={W,H,PW,PH,ox,oy,tall,t};
    Object.assign(panel.style,{width:PW+'px',height:PH+'px'});
    Object.assign(ui.style,{left:ox+'px',top:oy+'px',width:W+'px',height:H+'px'});
    panel.style.setProperty('--t',t+'px');
    for(const c of [canvas,flow]){c.width=2048;c.height=1280}
  }
  function measure(){
    const transform=panel.style.transform;
    panel.style.transform='none';
    const origin=ui.getBoundingClientRect();
    const rect=r=>({x:r.left-origin.left,y:r.top-origin.top+r.height/2,w:r.width});
    labels=[];
    const nodes=document.createTreeWalker(ui,NodeFilter.SHOW_TEXT),range=new Range();
    for(let n=nodes.nextNode();n;n=nodes.nextNode()){
      if(!n.data.trim())continue;
      const cs=getComputedStyle(n.parentElement);
      for(const word of n.data.matchAll(/\S+/g)){
        range.setStart(n,word.index);range.setEnd(n,word.index+word[0].length);
        labels.push({...rect(range.getBoundingClientRect()),text:word[0],font:[cs.fontStyle,cs.fontWeight,cs.fontSize,cs.fontFamily].join(' '),spacing:cs.letterSpacing,color:cs.color});
      }
    }
    const at=q=>rect(ui.querySelector(q).getBoundingClientRect());
    track=at('.care input');selected=at('input:checked + span');
    panel.style.transform=transform;
  }
  function paint(s){
    const {PW,PH,W,H,ox,oy,t,tall}=L,k=canvas.width/PW;
    const g=flow.getContext('2d');
    g.setTransform(k,0,0,k,ox*k,oy*k);
    g.fillStyle='#141718';g.fillRect(-ox,-oy,PW,PH);
    proof(g,L,s);
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(flow,0,0);
    ctx.setTransform(k,0,0,k,ox*k,oy*k);ctx.textBaseline='middle';
    for(const label of labels){
      ctx.fillStyle=label.color;ctx.font=label.font;ctx.letterSpacing=label.spacing;
      ctx.fillText(label.text,label.x,label.y);
    }
    ctx.fillStyle=amber;ctx.fillRect(selected.x,selected.y+t*.9,selected.w,1.2);
    ui.style.setProperty("--fill", ((s.care-.1)/.85*100)+"%");
    const thumb=track.x+track.w*(s.care-.1)/.85;
    ctx.fillStyle='#606467';ctx.fillRect(track.x,track.y-1,track.w,2);
    ctx.fillStyle=amber;ctx.fillRect(track.x,track.y-1,thumb-track.x,2);
    ctx.beginPath();ctx.arc(thumb,track.y,7,0,Math.PI*2);ctx.fill();
  }
  return {canvas,layout,measure,paint,get L(){return L}};
}
