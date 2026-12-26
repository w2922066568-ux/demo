import * as T from 'three'

// A small analytic light stage keeps bevel reflections stable on a moving
// dial, even on a phone. All light and paint constants below are display RGB.
export function rgb(css) {
  const k=parseInt(css.slice(1),16)
  return new T.Vector3((k>>16)/255, ((k>>8)&255)/255, (k&255)/255)
}

const vert=/*glsl*/'\
varying vec3 vPos,vNorm,vWorld,vInfo; varying vec2 viewport; attribute vec3 detail;\n\
void main(){\n\
  vPos=position;\n\
  vNorm=normalize(mat3(modelMatrix)*normal);\n\
  vInfo=detail;\n\
  vec4 p=modelMatrix*vec4(position,1.);\n\
  vWorld=p.xyz;\n\
  gl_Position=projectionMatrix*viewMatrix*p;\n\
  viewport=gl_Position.xy/gl_Position.w;\n\
}'
const lib=/*glsl*/`
varying vec3 vPos,vNorm,vWorld,vInfo;
uniform vec3 uTint;
uniform float uRough, uMetal, uGrain, uBrush, uSheen, uBright, uPhase;
uniform sampler2D uDecal;
uniform float uD, uGlow;
const float PI=3.14159265359;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float rand(vec2 a){
  vec3 k=fract(a.xyx*vec3(.1031,.11369,.13787));
  k+=dot(k,k.yzx+19.19);
  return fract((k.x+k.y)*k.z);
}
float lineNoise(float x) {
  float i=floor(x),t=fract(x);
  return mix(rand(vec2(i,.32)),rand(vec2(i+1.,.32)),t*t*(3.-2.*t))-.5;
}
float bell(float x,float w){
  return exp(-sq(x/w));
}
float band(float x,float a,float b,float w){
  return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
float panel(vec3 d,vec3 axis,float sx,float sy,float blur){
  vec3 z=normalize(axis),x=normalize(cross(z,vec3(0,1,0))),y=cross(x,z);
  float h=dot(d,z);
  vec2 p=abs(vec2(dot(d,x),dot(d,y)))/max(h,.03);
  vec2 s=1.-smoothstep(vec2(sx,sy)-blur,vec2(sx,sy)+blur,p);
  return s.x*s.y*step(.01,h);
}
vec3 studio(vec3 r, float b){
  // Ceiling, warm tabletop and black negative fill cards.
  float k = .018+b*.65;
  vec3 c = mix(vec3(.114,.128,.155),vec3(.69,.745,.80),smoothstep(.04,.86,r.y));
  c=mix(c,vec3(.69,.655,.61),1.-smoothstep(-.60,-.13,r.y));
  c*=1.-.79*panel(r,vec3(.48,.24,1.),.45,1.33,k);
  c*=1.-.53*panel(r,vec3(-.18,.85,-.5),.23,.23,k+.18);
  // Four soft boxes, two narrow kicker strips and one overhead bounce.
  c+=vec3(1.12,1.08,1.) * panel(r,vec3(-1.,.72,-.12),.45,1.6,k);
  c+=vec3(.62,.72,.84) * panel(r,vec3(.94,.72,.14),.35,.88,k+.075);
  c+=vec3(.94,.98,1.04) * panel(r,vec3(-.25,.06,.97),.18,1.2,k);
  c+=vec3(1.2,1.1,.97) * panel(r,vec3(.86,.01,.57),.086,.92,k);
  c+=vec3(.97,1.,1.08) * panel(r,vec3(-.64,1.,-.77),.49,.23,k+.04);
  c+=vec3(.68,.71,.77)*panel(r,vec3(.54,1.,-.81),.13,1.55,k);
  c+=vec3(.84,.83,.81)*smoothstep(.77,1.,r.y);
  c+=vec3(.26,.25,.24)*bell(r.y+.08,.04+k*.4);
  return c;
}
vec3 softLimit(vec3 c) {
  vec3 x=max(vec3(0.),c-.81);
  return min(c,vec3(.81))+.19*(1.-exp(-x*5.26));
}
`

const metal=/*glsl*/`
void main(){
  float r=length(vPos.xz);
  vec3 eye=normalize(cameraPosition-vWorld);
  vec3 n=normalize(vNorm);
  float a=atan(vWorld.x,-vWorld.z), t=atan(vPos.x,-vPos.z);
  float side=1.-abs(n.y);
  float rad=r+vPos.y*(step(.15,side)*.5);
  #ifdef LINEAR
    rad=mix(vPos.z+.03*vPos.x,vPos.y,smoothstep(.24,.89,side));
  #endif
  float lathe=lineNoise(rad*374.)+.47*lineNoise(rad*917.)+.31*lineNoise(rad*1520.);
  float grain=(rand(floor(vPos.xz*1250.+vPos.y*1172.))-.5);
  float micro=rand(gl_FragCoord.xy)-.5;
  float tool=(lathe*.89+grain*.21)*uBrush;
  float wear=uGrain*(grain*.62+micro*.52);
  vec3 radial=normalize(vec3(vWorld.x+.0001,0,vWorld.z));
  n=normalize(n + radial*tool*.028+vec3(.014*wear,.008*wear,.024*wear));
  vec3 refl=reflect(-eye,n);
  float ndv=sat(dot(n,eye));
  float fresnel=pow(1.-ndv,3.);
  vec3 env=studio(refl,uRough);
  vec3 diff=vec3(.34,.37,.42)
     + vec3(.71,.696,.658)*sat(dot(n,normalize(vec3(-.68,1.,-.40))))
     + vec3(.185,.184,.205)*sat(dot(n,normalize(vec3(.84,.41,.32))));
  float levelness=smoothstep(.90,.998,n.y);
  // Radial anisotropy, broad opposing lobes, and fine circular tool marks.
  float lobe=abs(cos(a+.93));
  float halo=pow(lobe,15.)*.27+pow(lobe,4.)*.15+pow(abs(sin(a+.36)),19.)*.16;
  #ifdef LINEAR
    halo=.24*bell(vPos.x+.29+vPos.z*.39,.48)+.145*bell(vPos.x-.65+vPos.z*.39,.21);
  #endif
  vec3 tint=uTint;
  float varnish=uSheen;
  #ifdef SCALE
    vec4 ink=texture2D(uDecal,.5+vec2(.5,-.5)*vPos.xz);
    tint=mix(tint,ink.rgb,ink.a*levelness);
    varnish*=1.-ink.a*.88;
  #endif
  // Matte anodization retains its pigment between highlights.
  float lit=clamp(.97-.21*vWorld.x-.225*vWorld.z,.63,1.25);
  vec3 matte=tint*diff*mix(1.,lit,levelness);
  vec3 gloss=tint*(env*.88+.15);
  gloss=mix(gloss,tint*(.52+.293*lit+.082*env+halo*.89),levelness*.87);
  vec3 col=mix(matte,gloss,uMetal);
  col+=varnish*(.095*env+.035*fresnel+levelness*vec3(halo*(uBrush*.26+.20)))*vec3(.95,.99,1.);
  col=mix(col,env*.83,fresnel*(.25+.44*uMetal));
  col*=1.+tool*.115;
  col+=vec3(.054*wear+.016*tool);
  #ifdef SCALE
    col=mix(col,ink.rgb*(.79+.2*lit),ink.a*levelness*.90);
  #endif
  #ifdef GRIP
    float ridges=cos(t*120.);
    col+=.029*vec3(ridges)*(1.-levelness);
    col+=vec3(.14,.15,.15)*bell(vWorld.x+.43,.27)*smoothstep(.65,1.,vWorld.z)*(.55+.45*n.y);
  #endif
  #ifdef FLANGE
    col*=.932-.33*bell(r-.53,.017);
    col*=1.-.12*bell(r-.695,.011);
    // Reflected halos and ambient occlusion at the four recessed fasteners.
    vec2 v=abs(vPos.xz);
    float m=length(v-vec2(.485,.382));
    col*=1.-.39*bell(m,.056);
  #endif
  #ifdef RING
    col*=.924+.053*cos(2.*a+1.75);
    col+=vec3(.065,.071,.07)*pow(abs(cos(a+.87)),18.);
    col*=1.-.34*bell(r-.712,.031);
    col*=1.-.07*bell(r-.962,.015);
  #endif
  #ifdef LACQUER
    float spec=panel(refl,vec3(-.45,1.,-.6),.28,.45,.102);
    col+=vec3(1.,.94,.89)*(.18*spec+.34*panel(refl,vec3(-1.,.5,.72),.20,.7,.042));
    col+=vec3(.23,.25,.25)*panel(refl,vec3(.57,.5,.94),.04,1.,.085);
    col*=1.-.1*side;
  #endif
  col*=vInfo.x*uBright;
  gl_FragColor=vec4(softLimit(max(vec3(.001),col)),1.);
}
`

const blades=/*glsl*/`
void main(){
  float u=vInfo.x,v=vInfo.y;
  float r=length(vPos.xz);
  vec3 n=normalize(vNorm);
  float seg=vInfo.z;
  float dir=seg*(2.*PI/9.)+uD*2.13+.23;
  vec2 radial=vec2(sin(dir),-cos(dir));
  float brush=dot(radial,vPos.xz);
  float noise=rand(floor(vPos.xz*911.))-.5;
  float shine=.57+.29*sin(dir+1.67)+.105*cos(2.*dir-.8);
  float line=lineNoise(brush*524.)*.041;
  float m=.148+shine*.202+noise*.032+line+.064*(1.-u);
  // Lapped spring steel. The underside of one leaf shades the next.
  float footprint=max(fwidth(u),.0007);
  float overlap=1.-smoothstep(.0,.10+footprint,u);
  float lip=1.-smoothstep(.001,.009+footprint,1.-u);
  float seam=1.-smoothstep(.002+footprint*.24,.01+footprint*.76,u);
  float cutting=1.-smoothstep(.0,.01+fwidth(v),v);
  m*=1.-.48*overlap-.24*u;
  m*=1.-.58*seam;
  m+=.16*lip+.11*cutting;
  m+=.017*n.y-.014*(vPos.x+vPos.z);
  m*=1.-.74*smoothstep(.402,.515,r);
  m*=.77+.23*smoothstep(.015,.095,r);
  float rim=bell(r-uD,.022);
  vec3 c=vec3(.87,.94,1.02)*m;
  c+=vec3(.016,.032,.036)*rim;
  gl_FragColor=vec4(c,1.);
}
`
const optics=/*glsl*/`
void main(){
  vec2 p=vPos.xz/.51;
  vec3 view=normalize(cameraPosition-vWorld);
  float r=length(p),a=atan(p.y,p.x);
  vec2 shift=vec2(view.x,view.z-.5)*.31;
  vec2 xy=p+shift;
  vec3 n=normalize(vNorm);
  vec3 b=reflect(-view,n);
  // Several lens groups behind the diaphragm.
  float d=length(xy-vec2(-.014,.028));
  float vig=sat(1.-r*r);
  float cyan=bell(d-.37,.12)*(.45+.55*cos(a-.85));
  float indigo=bell(d-.47,.08)*(.5+.5*cos(a+2.0));
  float edge=bell(d-.59,.03)+.54*bell(d-.52,.01)+.2*bell(d-.71,.015);
  vec3 l=vec3(.023,.046,.061)+vec3(.02,.046,.066)*vig;
  l+=vec3(.036,.26,.246)*cyan;
  l+=vec3(.17,.034,.26)*indigo;
  l+=vec3(.082,.103,.113)*edge;
  l+=vec3(.10,.29,.29)*bell(d-.147,.08)*(.50+.5*cos(a+2.65));
  l+=vec3(.045,.064,.1)*bell(d-.19,.009);
  l*=.46+.54*smoothstep(.038,.24,d);
  l+=vec3(.082,.20,.22)*bell(length(xy-vec2(-.15,-.18)),.075);
  l+=vec3(.34,.54,.63)*panel(b,vec3(-.27,.52,-.89),.088,.116,.029);
  l+=vec3(.30,.54,.51)*bell(length(xy-vec2(-.069,-.068)),.028);
  l+=vec3(.83,.96,.73)*bell(length(xy-vec2(-.063,-.064)),.011);
  l+=vec3(.25,.11,.19)*bell(length(xy-vec2(.13,.1)),.056);
  l+=vec3(.27,.39,.46)*bell(length(xy-vec2(.21,.21)),.03);
  vec2 c=vec2(.84*xy.x+.54*xy.y,.84*xy.y-.54*xy.x);
  float spec=band(c.x,-.46,-.328,.008)*band(c.y,-.14,.173,.012);
  l+=vec3(.26,.37,.43)*spec;
  l+=vec3(.15,.36,.34)*band(c.x,-.314,-.287,.005)*band(c.y,-.14,.17,.014);
  l+=vec3(.45,.56,.5)*bell(d-.445,.005)*bell(a+2.15,.62);
  l+=vec3(.12,.28,.30)*bell(d-.293,.008)*bell(a-.94,.57);
  l*=.48+.52*sat((uD-length(vPos.xz))/.041);
  l*=smoothstep(.003,.026,uD);
  gl_FragColor=vec4(softLimit(l),1.);
}
`
const crystal=/*glsl*/`
void main(){
  vec3 eye=normalize(cameraPosition-vWorld);
  vec3 n=normalize(vNorm);
  vec3 b=reflect(-eye,n);
  vec2 v=vPos.xz/.495;
  float r=length(v);
  float edge=bell(r-.984,.012);
  vec2 xy=v+vec2(eye.x,eye.z-.51)*2.7;
  float lum=panel(b,vec3(-.245,.72,-.67),.118,.203,.013);
  float grad=sat(-v.y*.83-v.x*.51);
  float strip=panel(b,vec3(.34,.87,-.54),.021,.31,.024);
  vec3 color=vec3(.19,.29,.36)*(.068+grad*.25);
  color+=vec3(.67,.77,.86)*lum*.13;
  color+=vec3(.93,1.,.91)*strip*.18;
  color+=vec3(.93,1.,1.)*edge*(.12+.082*grad);
  color+=vec3(.16,.32,.44)*uGlow*(1.-r*r)*.36;
  color*=1.-smoothstep(.87,1.,r)*.44;
  gl_FragColor=vec4(color,1.);
}
`
const shadow=/*glsl*/`
varying vec2 viewport;
void main(){
  vec2 p=vPos.xz;
  float r=length(p);
  float contact=1.-smoothstep(.916,1.026,r);
  float core=1.-smoothstep(.787,1.09,length(p-vec2(.024,.033)));
  float m=length((p-vec2(.090,.115))*vec2(.98,.965));
  float s=1.-smoothstep(.598,1.34,m);
  float air=1.-smoothstep(.37,1.64,length(p-vec2(.13,.24)));
  float alpha=contact*.53+core*.43+s*.347+air*.155;
  float border=1.-smoothstep(.84,1.,max(abs(viewport.x),abs(viewport.y)));
  gl_FragColor=vec4(.094,.074,.057,min(alpha,.94)*border);
}
`

export function alloy({color='#aaaaaa',metalness=.8,rough=.23,brush=.35,grain=.62,sheen=.45,gain=1,decal,flags=[]}={}){
  return new T.ShaderMaterial({
    uniforms:{uTint:{value:rgb(color)}, uMetal:{value:metalness},uRough:{value:rough},
      uBrush:{value:brush},uGrain:{value:grain},uSheen:{value:sheen},uBright:{value:gain},uDecal:{value:decal||null}},
    defines:[...flags,...(decal?['SCALE']:[])].reduce((acc,k)=>{acc[k]=1;return acc},{}),
    vertexShader:vert,fragmentShader:lib+metal,
  })
}
export function optical(kind,state){
  const fragments={blades,optics,crystal,shadow}
  return new T.ShaderMaterial({
    uniforms:state,
    vertexShader:vert,fragmentShader:lib+fragments[kind],
    transparent:['crystal','shadow'].includes(kind),
    depthWrite:!['crystal','shadow'].includes(kind),
    blending:kind==='crystal'?T.AdditiveBlending:T.NormalBlending,
    side:kind==='blades'?T.DoubleSide:T.FrontSide
  })
}

