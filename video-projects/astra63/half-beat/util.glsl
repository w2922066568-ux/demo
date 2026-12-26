const float PI=3.141592654, TAU=6.283185307;
float sat(float x){return clamp(x,0.,1.);}
float S(float a,float b,float x){float r=sat((x-a)/(b-a));return r*r*(3.-2.*r);}
float expo(float x){return 1.-pow(1.-sat(x),4.);}
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
mat2 rot(float a){float u=cos(a),v=sin(a);return mat2(u,v,-v,u);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float N(vec2 x){vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);return textureLod(noiseTex,(i+f+.5)/512.,0.).r;}
float fbm(vec2 p){
 float a=.51,sum=0.;
 for(int i=0;i<6;i++){sum+=a*N(p);p=mat2(1.64,-1.26,1.26,1.64)*p+3.43;a*=.51;}return sum;
}
vec3 paper(vec2 p){
 vec3 f=textureLod(noiseTex,p*1.8,0.).rgb;
 float pulp=(N(p*110.)-.5)*.021+(N(p*34.)-.5)*.019+(N(p*3.1)-.5)*.016;
 float grain=dot(f,vec3(.45,.36,.19))-.5;
 float fibre=.018*(N(p*vec2(105.,830.))-.5);
 return vec3(.933,.899,.823)+pulp+grain*.105+fibre;
}
float shade(vec2 p, float sec){
 vec2 k=rot(-.68)*p;
 k.x+=.017*sin(.41*sec);k.y+=.041*sin(.59*sec)+.016*sin(1.93*sec+13.*p.x);
 float cloud=fbm(k*5.+vec2(-3.,sec*.047));
 float blinds=S(-.045,.043,abs(k.x+.12)-.61)*.62+S(.143,.009,abs(k.x-.44))*.33;
 float leaf=S(.26,.74,cloud)*.78;
 float val=S(.31,.93,length(p))*(.12+leaf*.93);
 return sat(val+blinds*.79);
}
vec3 daylight(vec3 rgb,float shadow){
 return rgb*mix(vec3(1.057,1.042,.986),vec3(.66,.681,.726),shadow);
}
float box2(vec2 p,vec2 b){
 vec2 q=abs(p)-b;
 return length(max(q,0.))+min(max(q.x,q.y),0.);
}
float audioLevel(float when){return textureLod(track,vec2(sat(when/60.),.5),0.).r;}
