import { THREE } from './kit.js';
export const U = { uIbl: { value: .5 }, uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uSeed: { value: 0 }, uReflOn: { value: 1 }, uFlood: { value: 1 }, uStone: { value: 0 } };
const noise = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17; }
float px(float w){ return 1.-smoothstep(.25,.8,w); }
`;
// One material for everything solid. vS = roughness, metalness, grain type, glow.
export function finish(mat, kind = 'solid') {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec3 vO, vOn, vUp, vW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvS=aS; vO=position; vOn=normal; vUp=normalize(normalMatrix*vec3(0.,1.,0.)); vW=(modelMatrix*vec4(position,1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vS; varying vec3 vO, vOn, vUp, vW; uniform float uIbl, uSeed, uReflOn, uStone; uniform sampler2D uRefl; uniform mat4 uReflM;\n${noise}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rAdd=0., bumpY=0.; int G=int(vS.z+.5); vec3 on=normalize(vOn); float fw=length(fwidth(vO));
        if(G==1){ float edge=1.-smoothstep(.35,.75,abs(on.y)); float gr=fbm(vec3(vO.x*.22,vO.y*3.,vO.z*3.2)+fbm(vO*.35)*1.6); float fine=vn(vec3(vO.x*1.1,vO.y*8.,vO.z*26.))*px(fw*13.);
            vec3 face=diffuseColor.rgb*(.84+.26*gr)*(1.-.14*fine); float ply=smoothstep(.3,.7,fract(vO.y*9.5)); vec3 burn=mix(vec3(.028,.015,.008),vec3(.12,.058,.024),ply*.8*vn(vO*vec3(2.,1.,2.)));
            face*=mix(vec3(1.),vec3(.62,.44,.30),(1.-smoothstep(.0,.5,abs(vO.y-floor(vO.y))) )*0.); diffuseColor.rgb=mix(face,burn,edge); rAdd=.1*fine+.1*edge; }
        else if(G==2){ bumpY=sin(vO.y*62.)*.30*px(fw*20.); diffuseColor.rgb*=.96+.06*vn(vec3(vO.x*.4,vO.y*14.,vO.z*.4)); }
        else if(G==3){ float b=vn(vec3(vO.x*1.5,vO.y*24.,vO.z*24.)); rAdd=(b-.5)*.24; diffuseColor.rgb*=.9+.16*b; }
        else if(G==4){ float d=fbm(vO*1.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.23),smoothstep(.52,.9,d)*.32); }
        else if(G==5){ float d=fbm(vO*.03); diffuseColor.rgb*=.93+.1*d; bumpY=(vn(vO*1.4)-.5)*.04; }
        else if(G==6){ float gr=fbm(vec3(vO.x*.05,vO.y,vO.z*.55)+fbm(vO*.05)*2.); float strip=h31(vec3(floor(vO.z/7.),floor((vO.x+h31(vec3(floor(vO.z/7.)))*90.)/92.),3.)); diffuseColor.rgb*=(.74+.32*gr)*(.84+.26*strip); float seam=smoothstep(.0,.05,abs(fract(vO.z/7.)-.5)*-1.+.5)*1.; diffuseColor.rgb*=mix(.7,1.,smoothstep(0.,.018+fw*.12,min(fract(vO.z/7.),1.-fract(vO.z/7.))));
            float st=smoothstep(.66,.8,fbm(vec3(vO.xz*.07,5.))); diffuseColor.rgb*=1.-.28*st; rAdd=.16*(gr-.5)+.12*st; }
        else if(G==7){ vec2 t=vO.xz/vec2(60.); vec2 f=abs(fract(t)-.5); float d=fbm(vec3(vO.xz*.02,1.)); diffuseColor.rgb*=(.82+.3*d)*(.94+.1*h31(vec3(floor(t),2.)))*mix(1.,.72,smoothstep(.492,.498,max(f.x,f.y))); rAdd=(d-.5)*.3; }
        else if(G==8){ float w=sin(vO.x*24.)*sin((vO.z+vO.y)*24.); diffuseColor.rgb*=.86+.2*w*px(fw*8.)+.16*(vn(vO*2.)-.5); }
        else if(G==9){ float f=fbm(vec3(vW.xz*3.,1.)); diffuseColor.rgb*=.8+.5*f; rAdd=(f-.5)*.2; }
        else if(G==10){ vec3 w=vO.zyx*.01; float ve=fbm(w*vec3(2.2,1.,5.)+fbm(w*7.)*1.4), ln=smoothstep(.035,.0,abs(fbm(w*vec3(1.6,1.,2.6)+9.)-.5)); diffuseColor.rgb*=.78+.4*ve; diffuseColor.rgb+=vec3(.022,.024,.022)*ln*fbm(w*30.); rAdd=.36*(fbm(w*vec3(9.,1.,14.))-.5); } // the stone of ../collection
        else { float f=fbm(vO*2.3); rAdd=(f-.45)*.12; float up=smoothstep(.6,1.,on.y); float dust=smoothstep(.55,.95,vn(vO*9.)*.5+f*.6)*up; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.53,.48),dust*.10*(1.-vS.y)); }
        ${kind === 'clear' ? 'float ed=1.-smoothstep(.3,.8,abs(on.y)); diffuseColor.a=mix(.26,.92,ed); diffuseColor.rgb*=1.+ed*.8;' : ''}
        ${kind === 'board' ? 'diffuseColor.rgb*=.97+.04*fbm(vO*.12);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vS.x+rAdd,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vUp*bumpY);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vS.w;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance*=uIbl;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif(G==9){ reflectedLight.indirectSpecular*=.12; reflectedLight.directSpecular*=.1; } if(G==10){ reflectedLight.indirectSpecular*=.3; reflectedLight.directSpecular*=.16; }').replace('#include <opaque_fragment>', kind === 'board' ? `
        { vec4 q=uReflM*vec4(vW,1.); vec2 b=q.xy/q.w; vec3 r=vec3(0.); float w=0.; float a0=h31(vec3(gl_FragCoord.xy,uSeed))*6.283; float dirt=fbm(vec3(vW.xz*.5,1.)); float rad=mix(.0022,.0085,dirt);
          for(int i=0;i<8;i++){ float k=(float(i)+h31(vec3(gl_FragCoord.yx,uSeed+float(i)+1.)))/8.; float an=a0+float(i)*2.4; vec2 o=vec2(cos(an),sin(an)*2.4)*sqrt(k)*rad; r+=min(texture2D(uRefl,b+o).rgb,vec3(6.)); w+=1.; }
          float c=saturate(dot(normalize(vViewPosition),normal)); float F=.04+.96*pow(1.-c,5.); outgoingLight-=reflectedLight.indirectSpecular; outgoingLight=outgoingLight*(1.-F*.8)+r/w*F*.86*uReflOn; }
        #include <opaque_fragment>` : kind === 'stone' ? `
        if(uStone>0.){ vec4 q=uReflM*vec4(vW,1.); vec2 b=q.xy/q.w; vec3 r=vec3(0.); float a0=h31(vec3(gl_FragCoord.xy,uSeed))*6.283, wr=clamp(vS.x+rAdd,0.,1.), sp=.002+.011*wr;
          for(int i=0;i<10;i++){ float an=a0+float(i)*2.4; r+=min(texture2D(uRefl,b+vec2(cos(an)*.7,sin(an)*1.9)*sqrt((float(i)+.5)/10.)*sp).rgb,vec3(3.)); }
          float F=.035+.36*pow(1.-saturate(dot(normalize(vViewPosition),normal)),4.); outgoingLight+=r*.1*F*(1.25-.6*wr)*uStone; }
        #include <opaque_fragment>` : '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => kind; return mat;
}
