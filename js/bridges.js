import { $, sm, lin, mix, band } from './kit.js';

// Follow the highlighted words from the printed page to the laptop.
export function bridgeText(text,screen) {
  const canvas=$('bridge');
  canvas.hidden=text===0 || text===1;
  if(canvas.hidden)return;
  const w=innerWidth,h=innerHeight,px=Math.min(devicePixelRatio,2);
  if(canvas.width!==Math.round(w*px)||canvas.height!==Math.round(h*px)){
    canvas.width=Math.round(w*px);canvas.height=Math.round(h*px);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(px,0,0,px,0,0);
  ctx.clearRect(0,0,w,h);
  const t=sm(lin(text,.54,.98));
  const font=mix(Math.min(w*.053,37),11,t);
  const start=$('rsvpW').getBoundingClientRect();
  const x=mix(mix(start.x+start.width/2,w*.53,sm(lin(text,0,.39))),screen[0],t);
  const y=mix(mix(start.y+start.height/2,h*.4,sm(lin(text,0,.39))),screen[1],t)-Math.sin(Math.PI*t)*h*.12;
  ctx.globalAlpha=band(text,0,.15,.78,1);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 '+font+'px Geist, sans-serif';
  const word='deep sleep';
  const width=ctx.measureText(word).width+font*.63;
  ctx.fillStyle='#ffdb65';ctx.fillRect(x-width/2,y-font*.7,width,font*1.4);
  ctx.fillStyle='#151515';ctx.fillText(word,x,y);
  ctx.globalAlpha=1;
}
