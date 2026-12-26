// Groove and cartridge study
float stroke(float r, float d, float width, float aa){return S(width+aa,width-aa,abs(r-d));}
vec3 metal(float y, float x){
 float a=sat(.45-y*.37);
 float v=.125+.56*a+.31*gauss((y+.44)*9.)-.244*gauss((y-.4)*6.)+.45*gauss((y-.906)*16.);
 v*=.89+.11*sin(x*17.);
 return mix(vec3(.08,.103,.108),vec3(1.,.97,.86),v);
}
vec3 cartridge(vec3 c,vec2 p, float aa){
 vec2 q=rot(-1.08)*p;
 float sh=box2(q-vec2(.42,-.019),vec2(.36,.021));
 c*=1.-.54*S(.022,-.016,sh);
 c*=1.-.74*S(.017,-.016,box2(q-vec2(.072,-.012),vec2(.065,.03)));
 c*=1.-.87*S(.01,-.008,box2(q-vec2(.022,-.004),vec2(.03,.017)));
 if(q.x>.103){
    float w=.014;
    float bright=mod(q.x,.25);
    vec3 silver=metal(q.y/w,q.x);
    vec3 tube=mix(vec3(.071,.075,.078),silver,.37+.63*S(.21,.19,q.x));
    tube*=.995-.46*stroke(q.x,.187,.002,aa);
    c=mix(c,tube,S(w+aa,w-aa,abs(q.y)));
 }
 vec2 a=q-vec2(.043,0.);
 float base=box2(a,vec2(.038,.0234));
 c=mix(c,vec3(.62,.109,.054)+.19*S(-.012,.018,-q.y),S(aa,-aa,base));
 a=vec2(q.x-.082,q.y);
 float shell=box2(a,vec2(.067,.029))-.003;
 vec3 black=vec3(.106,.107,.105)*(.96+.39*S(.018,-.022,a.y));
 black+=.37*gauss(908.*(a.y+.029))+.23*gauss(1100.*(a.x+.065));
 black*=1.-.51*gauss(372.*(a.y-.028));
 black+=.08*stroke(a.y,-.023,.0008,aa);
 black+=.09*S(aa,-aa,box2(a-vec2(.044,0.),vec2(.014,.023)))*(.4+.6*cos(1120.*a.x));
 c=mix(c,black,S(aa,-aa,shell));
 for(int i=0;i<2;i++){
   vec2 b=a-vec2(-.027,.015*(i==0?-1.:1.));
   float r=length(b);vec2 k=rot(i==0?.41:1.95)*b;
   c=mix(c,vec3(.017),S(.009+aa,.009-aa,r));
   vec3 m=metal(dot(b,vec2(.42,.75))/.008,.1);
   m*=1.-.81*S(aa,-aa,box2(k,vec2(.006,.001)));
   c=mix(c,m,S(.007+aa,.007-aa,r));
 }
 return c;
}
void main(){
 vec2 p=POS;
 float outT=S(28.3,31.72,t);
 float inT=S(19.8,24.03,t);
 float roll=-.24*(1.-inT)-.086*outT+.017*sin(.75*t);
 vec2 c0=V?vec2(.0,.207):vec2(.397,.014);
 float base=V?.4:.424;
 float scale=base*(1.036+.043*sin(t*.68)+3.5*pow(1.-inT,2.)+3.*outT*outT);
 float tilt=(1.-inT)*.61+.115+.49*outT;
 vec2 center=mix(vec2(.22,-.85),c0,inT);
 center=mix(center,V?vec2(.0,.77):vec2(.87,.49),outT);
 vec2 ray=rot(-roll)*(p-center);
 vec2 x=vec2(ray.x,ray.y/cos(tilt))/(scale*(1.+ray.y*tan(tilt)*.41));
 float aa=.75*length(fwidth(x));
 float angle=atan(x.y,x.x);
 float spin=(t-26.)*3.4906585+.17;
 float phase=angle+spin;
 float r=length(x);
 float d=length(x-vec2(.007,-.038));
 vec3 c=daylight(paper(x*.42),shade(p,t+2.2)*.75);
 c*=1.-.46*S(1.096,.982,d);
 c*=1.-.68*S(1.023,.987,d);
 c*=1.-.8*S(1.014,.99,length(x));
 float surf=textureLod(noiseTex,x*1.9,0.).r;
 if(r<1.004+aa){
    float rr=r+.00044*sin(phase);
    float sp=rr*180.+phase/TAU;
    float groove=.5+.5*sin(sp*TAU);
    float atten=S(.009,.0013,aa);
    float vin=.45+.55*atten*groove;
    float gap=1.-.72*stroke(rr,.67,.008,aa)-.54*stroke(rr,.828,.004,aa)-.67*stroke(rr,.476,.007,aa);
    float g=mix(1.,vin,gap);
    float optical=angle+.53+.05*sin(t*1.31)+.032*sin(phase*2.);
    float e=sin(optical),v=cos(optical-.24);
    float band=.13*gauss(e*1.9)+.27*gauss(e*5.4)+.21*gauss(e*16.);
    band+=.057*gauss(v*4.2)+.11*gauss(v*11.);
    float light=band*g*mix(.54,1.4,S(-1.,1.,x.y));
    float fine=N(vec2(floor(rr*462.),.5))-.5;
    float shiny=.5+.5*cos(phase*3.8+.6*rr);
    vec3 lp=vec3(.036,.045,.054)+vec3(.98,.94,.87)*(light+.042*g+.02*shiny+.046*fine);
    lp+=.08*gauss(17.*(rr-.346))*g+.032*(surf-.5);
    lp*=1.-.44*S(.945,.982,r);
    lp+=.165*stroke(r,.983,.001,aa)+.083*stroke(r,.953,.002,aa);
    lp+=.113*stroke(r,.355,.0027,aa);
    lp+=metal(cos(angle+1.),r)*.36*stroke(r,.997,.002,aa);
    vec2 u=rot(spin)*x;
    float label=.342;
    if(r<label+aa){
       float l=texture(ink,.5+.5*vec2(u.x,-u.y)/label).r;
       vec3 card=mix(vec3(.758,.216,.119),vec3(.91,.284,.16),.55+.41*x.y/.34);
       card+=.018*gauss(78.*(r-.178))-.055*gauss(380.*(r-.174));
       card-=.095*stroke(r,.336,.0015,aa);
       card=mix(card,vec3(1.0,.952,.818),l);
       card+=.047*(textureLod(noiseTex,u*3.26,0.).r-.5);
       lp=mix(lp,card,S(label+aa,label-aa,r));
    }
    lp*=1.-.66*S(.032,.014,length(x-vec2(.006,-.009)));
    lp=mix(lp,metal(sin(angle)*.9,.08),S(.023+aa,.022-aa,r));
    lp=mix(lp,mix(vec3(.35,.31,.25),vec3(1.,1.,.94),S(.016,-.016,x.x)),S(.017+aa,.017-aa,r));
    c=mix(c,lp,S(1.+aa,1.-aa,r));
 }
 vec2 arm=vec2(.628-.098*inT,.189);
 c=cartridge(c,x-arm,aa);
 color=vec4(c,1.);
}
