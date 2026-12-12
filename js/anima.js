import { THREE, $, sm, lin, mix } from './kit.js';
import { buildVoiceModel } from './voice-model.js';

const backdrop = `
  varying vec2 uv0;
  uniform vec3 sweep;
  uniform float strength;
  void main() {
    gl_FragColor=vec4(sweep*(.91+.08*uv0.y),strength);
  }`;

export function createAnima(environment) {
  const scene = new THREE.Scene(), camera = new THREE.Camera();
  let model, started, frame;
  const uniforms = { sweep:{value:new THREE.Color()}, strength:{value:0} };
  const background = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, transparent:true, depthTest:false, depthWrite:false,
    vertexShader:'varying vec2 uv0; void main(){uv0=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:backdrop
  }));
  background.frustumCulled=false;
  scene.add(background);
  const panel=$('copyAn'), demo=$('animaDemo'), sheet=$('animaSheet'), quote=$('animaQuote');
  const stages=[...panel.querySelectorAll('button')];
  let current=-1;
  const pointer=new THREE.Vector2();
  $('gl').addEventListener('pointermove',event=>{
    if(demo.hidden) return;
    const portrait = innerWidth/innerHeight < 1.2;
    pointer.set((event.clientX/innerWidth-(portrait ? .5 : .675))*(portrait ? 2.6 : 4),
      (portrait ? .51 : .83)-event.clientY/innerHeight*2);
  });
  $('gl').addEventListener('pointerleave',()=>pointer.set(0,0));
  const draw=(renderer, alpha, progress, time, portrait, reduced, sweep, handingOff, match)=>{
    demo.hidden=alpha===0 && !handingOff;
    if (handingOff && !alpha) demo.style.opacity=0;
    const arriving=match>=.5 && match<1;
    if(!alpha && !handingOff && !arriving) { started=undefined; return; }
    if(progress>=1) started=undefined;
    const check=sm(lin(progress,1.08,1.92));
    uniforms.sweep.value.copy(sweep).convertLinearToSRGB();
    uniforms.strength.value=arriving ? 1 : alpha;
    renderer.render(scene,camera);
    if(progress < .99 && (alpha > .08 || arriving)) {
      model ??= buildVoiceModel(environment);
      if(reduced) pointer.set(0,0);
      if(match<.98) started=undefined;
      else started ??= time;
      frame=model(renderer,reduced ? 4.5 : time-(started??time),portrait,pointer,sm(lin(progress,.55,1)),sm(lin(match,.5,1)));
    }
    demo.style.opacity=alpha;
    const release=sm(lin(progress,.57,.96));
    const feed=sm(lin(progress,.13,.66));
    sheet.style.setProperty('--written',sm(lin(progress,.4,.95)));
    sheet.style.opacity=sm(lin(progress,.12,.2));
    if(progress>.1 && progress<.96 && frame){
      const width=sheet.offsetWidth,height=sheet.offsetHeight;
      const scale=mix(frame.width*.86/width,1,release);
      sheet.style.clipPath='inset(0 0 '+(100*(1-feed))+'% 0)';
      sheet.style.left=mix(frame.lipX,innerWidth*(portrait ? .5 : .675),release)+'px';
      sheet.style.top=mix(frame.lipY+height*scale*(.5-feed),innerHeight*(portrait ? .29 : .46),release)+'px';
      sheet.style.transform='translate(-50%,-50%) rotate('+mix(3,-3,release)+'deg) scale('+scale+')';
    } else {
      sheet.style.clipPath=sheet.style.top=sheet.style.left='';
      sheet.style.transform='translate(-50%,-50%) perspective(1100px) rotateY(-5deg) rotateZ('+(-3+check*4)+'deg) scale('+(1-check*.04)+')';
    }
    quote.style.opacity=1-sm(lin(progress,.02,.38));
    demo.style.setProperty('--checked',check);
    const stage=Math.round(progress);
    if(stage!==current) {
      current=stage;
      stages.forEach((b,i)=>{b.setAttribute('aria-pressed',i===stage);b.classList.toggle('now',i===stage)});
      sheet.setAttribute('aria-hidden',stage===0);
      quote.setAttribute('aria-hidden',stage!==0);
      $('animaCheck').setAttribute('aria-hidden',stage!==2);
    }

  };
  draw.preload=async renderer=>{
    await renderer.compileAsync(scene,camera);
    model ??= buildVoiceModel(environment);
    await model.preload(renderer);
  };
  return draw;
}
