uniform sampler2D src;
void main(){
 vec2 p=POS;
 vec3 c=texture(src,uv).rgb;
 float r=length(uv-.5);
 float paperScene=max(S(12.,9.,t),max(S(31.,32.,t)*S(40.,39.,t),S(54.,56.,t)));
 float vignette=.17-.055*paperScene;
 c*=1.-vignette*S(.245,.778,r);
 vec2 pos=gl_FragCoord.xy+floor(t*30.)*vec2(147.,237.);
 vec3 grain=texture(noiseTex,(floor(pos)+.5)/512.).rgb-.5;
 float insideGate=S(9.2,12.,t)*S(54.,50.,t);
 vec3 warm=vec3(1.21,.59,.28);
 float scatter=hash12(vec2(127.,floor(t*21.)))-.5;
 c+=vec3(.007,.009,.011);
 c+=.014*insideGate*scatter;
 if(t>39.65&&t<49.){
  float opacity=sin(PI*S(39.65,49.,t));
  c+=.017*opacity*hash12(vec2(floor(t*18.),.81))*warm;
 }
 c=clamp(c,0.,1.);
 c+=mix(vec3(grain.r),grain,.19)*(.037+insideGate*.016);
 c*=S(60.,59.51,t);
 color=vec4(c,1.);
}
