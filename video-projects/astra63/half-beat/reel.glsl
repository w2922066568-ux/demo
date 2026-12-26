// Travelling film gate with sprockets, grain and transmitted light.
vec3 emulsion(sampler2D image,vec2 x, float lod){
 vec2 coord=.5+vec2(x.x/1.5,-x.y);
 vec3 a=texture(image,coord,lod).rgb;
 return a;
}
float perf(vec2 x){
 vec2 q=abs(x)-vec2(.031,.045);
 float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.009;
 return S(.002,-.002,d);
}
void main(){
 vec2 p=POS;
 float turn=S(42.81,44.51,t);
 float escape=S(45.25,49.36,t);
 float cam=S(39.19,42.9,t);
 float fontroll=V?.035:.031;
 float tilt=.12*(1.-cam)-.029+.045*sin(1.2*t);
 float a=mix(.11,-.139,turn)+fontroll;
 a+=.034*sin(1.31*t);
 a*=1.-escape;
 float scale=V?.709:.869;
 scale*=mix(1.17,.942,cam)+.13*turn-.24*gauss((t-43.66)*1.9);
 scale*=1.+(V?2.24:.716)*escape;
 vec2 center=mix(vec2(0.,V?.111:.01),vec2(.008,-.018),turn);
 vec2 q=rot(-a)*(p-center);
 vec3 d=vec3(q*.36,-1.);
 vec3 n=vec3(.073*cos(1.12*t),sin(tilt),cos(tilt));
 float z=-n.z/dot(n,d);
 vec2 pos=q*z/scale;
 pos.x+=.013*pow(abs(pos.y),2.);
 float speed=1.58*turn+.085*(cam-.51)+.023*sin(.75*t)*(1.-escape);
 pos.x+=speed;
 pos.y+=.032*sin(pos.x*2.+t*.541)+escape*(V?.001:.072);
 int id=int(floor((pos.x+.812)/1.624));
 vec2 x=vec2(pos.x-float(id)*1.624,pos.y);
 // Full size of each exposure is 36 by 24.
 float y=abs(pos.y);
 float edge=box2(x,vec2(.747,.497))-.0034;
 float radius=length(uv-.5);
 float paperN=textureLod(noiseTex,p*1.14,0.).r-.5;
 vec3 stock=vec3(.08,.069,.053)*(.92+.14*paperN);
 float film=S(.742,.739,y);
 float tooth=perf(vec2(mod(pos.x+.1015,.203)-.1015,y-.642));
 vec3 c=mix(vec3(.144,.119,.099),vec3(.017,.018,.017),S(.707,.906,y));
 c=mix(c,stock,film);
 c+=tooth*vec3(.795,.734,.586)*(.63+.35*cos(1.25*pos.x));
 c+=vec3(.38,.164,.041)*gauss((y-.719)*508.);
 c+=.05*gauss((y-.703)*211.);
 float exposed=S(AX/scale,-AX/scale,edge);
 if(exposed>.0001){
    float dist=length(p);
    float focus=1.4*S(.46,1.16,dist)*(1.-escape);
    vec3 f=id==0?emulsion(whistle,x,focus):id==1?emulsion(carry,x,focus):emulsion(photo,x,focus);
    float light=.9+.139*gauss(.81*length(q-.11))+.03*sin(1.91*t);
    f=f*light;
    f*=1.-.19*pow(sat(length(x)*1.21),5.);
    c=mix(c,f,exposed);
 }
 float flare=gauss(3.1*(t-43.65));
 float amb=gauss((p.x-.52+.075*sin(t))*(2.7+cos(t)))*(.21+.72*flare);
 c+=vec3(.67,.175,.023)*amb;
 c+=vec3(.57,.36,.21)*flare*gauss(p.x*3.6);
 c+=vec3(.13,.074,.039)*max(0.,sin(t*2.1))*.38;
 c+=vec3(.079,.046,.011)*gauss((p.x+.35+.16*sin(.86*t))*5.);
 c+=paperN*.024;
 color=vec4(c,1.);
}
