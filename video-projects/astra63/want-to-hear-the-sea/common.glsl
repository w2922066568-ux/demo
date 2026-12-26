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
vec3 flare(vec2 p,float size){
 p/=size;float d=length(p);
 float k=.024/(d+.007)*exp(-d*2.);
 k+=1.35*exp(-65.*sqrt(abs(p.x*p.y))-.65*d)*exp(-d*.9);
 k+=.66*exp(-75.*abs(p.y)-abs(p.x)*1.7);
 return k*vec3(1.3,1.35,1.5)+vec3(.09,.19,.82)*gauss(d*5.);
}
float field(vec2 p, float freq, float t,float seed){
 vec2 pos=p*freq+seed;vec2 id=floor(pos);
 vec2 hz=hash22(id);
 vec2 q=fract(pos)-.13-.74*hz;
 float r=dot(q,q);
 float m=hash12(id+5.);
 float sparkle=.67+.33*sin((hz.y+1.)*t+hz.x*42.);
 return (exp(-r*(1100.-830.*m))+exp(-r*40.)*.055)*pow(m,12.)*sparkle;
}
vec3 stars(vec2 p, float t){
 return vec3(.7,.85,1.)*(.91*field(p,18.,t,34.)+.72*field(p*rot(.47),43.,t,129.)+.46*field(p,74.,t,576.));
}
vec3 cloud(vec2 p,float t){
 vec2 q=rot(.58)*p;
 q.x-=.035*t;
 float n1=fbm(q*vec2(1.79,3.)+vec2(57.,77.+t*.033));
 float n2=fbm(q*vec2(3.,4.3)+n1*3.2+vec2(45.,45.03-t*.045));
 float n3=fbm(q*9.+n2*3.4);
 float v=gauss((q.y-.09*sin(4.*q.x+t*.31)+.47*(n1-.52))*(3.5+2.*n2));
 float wisps=pow(sat(n2*1.48-.16),3.)*(.2+n3*1.32);
 vec3 c=mix(vec3(.24,.175,.62),vec3(.034,.42,.84),sat(n1*3.-.84));
 return c*(v*wisps+.21*n1*n2)+vec3(.56,.48,.72)*v*pow(n3,5.);
}
