// Three original specimens, drawn in paper coordinates. The correction is part of the ink.
const colors=['#ff653c','#a5dacb','#b9b0ef'];
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const noise=document.createElement('canvas');
noise.width=noise.height=192;
const n=noise.getContext('2d'),grain=n.createImageData(192,192);
let seed=913;
for(let i=0;i<grain.data.length;i+=4){
  seed=seed*16807%2147483647;
  grain.data.fill(seed%255,i,i+3);grain.data[i+3]=26;
}
n.putImageData(grain,0,0);

export function proof(g,L,s){
  const {tall,W,H,ox,oy}=L;
  const x=tall?0:W*.49,y=tall?H*.225:0,w=tall?W:W-x,h=tall?H*.405:H;
  const scale=Math.min(w/700,h/820),i=s.doc, reveal=s.reveal, edited=s.edit;
  const ink=['#1327ac','#183b39','#252239'][i],paper=['#ffefcf','#fffdf4','#fffdf7'][i];
  const line=(points,color,width=2)=>{
    g.beginPath();for(const [u,v] of points)g.lineTo(u,v);
    g.strokeStyle=color;g.lineWidth=width;g.stroke();
  };
  const circle=(a,b,r,c,edge=0)=>{g.beginPath();g.arc(a,b,r,0,Math.PI*2);if(edge){g.strokeStyle=c;g.lineWidth=edge;g.stroke()}else{g.fillStyle=c;g.fill()}};
  const type=(msg,X,Y,size,weight=500,c=ink,font='"Instrument Sans"',spacing=-.035)=>{
    g.font=weight+' '+size+'px '+font;g.fillStyle=c;g.textAlign='center';
    g.letterSpacing=size*spacing+'px';g.fillText(msg,X,Y);
  };
  function edit(before,after,Y,size){
    const span=edited<.55?before:after;
    type(span,0,Y,size,600);
    const r=g.measureText(span).width*.5;
    g.strokeStyle='#e63b29';g.lineWidth=3;g.beginPath();
    const extent=ease(edited*2)*(1-ease((edited-.6)*3));
    for(let u=0;u<r*2*extent;u+=.7)g.lineTo(u-r,Y+9+2*Math.sin(u*.44));
    g.stroke();
    const flash=Math.sin(ease((edited-.5)*2)*Math.PI);
    g.fillStyle='rgba(255,185,40,'+flash*.38+')';g.fillRect(-r-5,Y-size*.82,r*2+10,size);
  }
  g.save();
  g.beginPath();g.rect(tall?-ox:x,tall?y:-oy,tall?W+2*ox:w+ox,tall?h:H+2*oy);g.clip();
  const light=g.createLinearGradient(x,y,x+w,y+h);
  light.addColorStop(0,colors[i]);light.addColorStop(1,['#b82c18','#4f9d8e','#7069af'][i]);
  g.fillStyle=light;g.fillRect(-ox,-oy,L.PW,L.PH);
  g.translate(x+w*.5,y+h*.5);g.scale(scale,scale);
  g.translate((1-reveal)*145,(1-reveal)*-65);
  g.rotate([-.12,.085,-.068][i]+(1-reveal)*.14);
  const sheet=(c,a,b,W,H,r=2)=>{
    g.beginPath();g.roundRect(a,b,W,H,r);g.fillStyle=c;
    g.shadowColor='#1b071758';g.shadowBlur=scale*36;g.shadowOffsetX=scale*14;g.shadowOffsetY=scale*25;
    g.fill();g.shadowColor='transparent';
  };
  g.save();g.rotate([.25,-.19,.12][i]);
  sheet(['#142abc','#ff6836','#e4e0fd'][i],-240,-292,492,618);
  g.restore();
  sheet(paper,-238,-305,476,610);
  if(i===0){
    for(let j=0;j<3;j++){
      g.strokeStyle=ink;g.lineWidth=j===0?4:1;
      g.strokeRect(-224+5*j,-291+5*j,448-10*j,582-10*j);
    }
    type('HAPPY',0,-194,86,750);
    type('BIRTHDAY',0,-124,76,750,ink,'"Instrument Sans"',-.07);
    // Scalloped icing and tapered candles.
    g.fillStyle='#ff5031';g.fillRect(-126,35,252,104);
    for(let k=-4;k<=4;k++){
      g.fillStyle=ink;g.fillRect(k*28-7,46,14,90);
      circle(k*28,43,15,paper);
    }
    for(let k=-2;k<=2;k++){
      const X=k*44;
      line([[X,33],[X,-39]],ink,10);
      for(let j=0;j<4;j++)line([[X-5,-25+15*j],[X+5,-32+15*j]],paper,4);
      g.beginPath();g.moveTo(X,-91);g.bezierCurveTo(X+38,-37,X-32,-32,X,-91);g.fillStyle='#ff5031';g.fill();
    }
    line([[-160,142],[160,142]],ink,9);
    edit('Make a whish!','Make a wish!',218,42);
    for(let j=0;j<34;j++){
      const a=Math.sin(j*123)*310,b=Math.cos(j*918)*392;
      if(Math.abs(a)<148&&Math.abs(b)<270||Math.abs(a)<215&&Math.abs(b)>120&&Math.abs(b)<310)continue;
      g.save();g.translate(a,b);g.rotate(j*4+edited*.4);g.fillStyle=[ink,'#fc9dd9','#ffe863'][j%3];g.fillRect(-5,-16,10,32);g.restore();
    }
  }else if(i===1){
    type('SPOKE  /  WORKS',0,-235,21,700,ink,'"Instrument Sans"',.13);
    line([[-197,-205],[197,-205]],ink);
    type('Ready to ride',0,-125,55,'italic',ink,'Georgia');
    for(let b of [-93,93]){
      for(let t=0;t<Math.PI;t+=Math.PI/12)line([[b+71*Math.sin(t),30+71*Math.cos(t)],[b-71*Math.sin(t),30-71*Math.cos(t)]],'#a7afa3',1);
      circle(b,30,71,ink,7);circle(b,30,5,ink);
    }
    line([[-93,30],[-43,-44],[64,-44],[-5,32],[-93,30],[-5,32],[-54,-72]],'#e14c21',8);
    line([[93,30],[52,-80],[78,-80]],ink,7);line([[-72,-72],[-36,-72]],ink,9);
    circle(-5,32,14,ink,4);line([[-5,32],[9,50],[19,50]],ink,4);
    line([[-197,143],[197,143]],ink);
    type('Hi Sam, your bike is ready.',0,199,30);
    edit('Collect it on Firday.','Collect it on Friday.',246,32);
  }else{
    type('01   /   01',148,-247,17,500,ink,'monospace');
    type('Agreement',0,-155,62,'normal',ink,'Georgia');
    line([[-193,-118],[193,-118]],ink);
    type('PAYMENT TERMS',0,-63,18,600,ink,'"Instrument Sans"',.14);
    type('Payment is due within',0,-5,33);
    edit('thrity days.','thirty days.',44,40);
    for(let j=0;j<5;j++)line([[-178,92+13*j],[j===4?80:178,92+13*j]],'#bbb6ae',3);
    g.strokeStyle='#2846ab';g.lineWidth=3;g.beginPath();g.moveTo(-146,232);
    g.bezierCurveTo(-38,82,-15,284,-109,230);g.bezierCurveTo(-5,155,-90,268,6,209);g.bezierCurveTo(12,219,40,243,163,195);g.stroke();
    line([[-178,248],[178,248]],ink);
  }
  g.globalCompositeOperation='multiply';g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(-2000,-2000,4000,4000);
  g.restore();
}
