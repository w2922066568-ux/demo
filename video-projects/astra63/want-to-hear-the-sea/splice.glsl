uniform sampler2D first,second;
uniform int stepAt;
uniform float progress;
vec3 fringe(sampler2D tex,vec2 at,vec2 dir){
 vec3 v=texture(tex,at).rgb; v.r=texture(tex,at+dir).r;v.b=texture(tex,at-dir).b;return v;
}
void main(){
 vec2 fac=min(res.x,res.y)/res;
 vec2 p=(uv-.5)/fac;
 float d=length(p);
 float w=progress;
 float force=sin(w*PI);
 float f=0.;
 vec2 a=uv,b=uv;
 vec2 dir=vec2(0.);
 vec3 glow=vec3(0.);
 float theta=atan(p.y,p.x);
 if(stepAt==16||stepAt==56){
    float m=stepAt==16?1.:-1.;
    vec2 h=rot(m*.286)*p;
    float slat=fract(13.*h.x);
    float D=h.x*m+1.29-w*2.58+.083*(slat-.5);
    float mask=gauss(D*3.7);
    float bend=.24*mask*(slat-.5);
    f=S(.126,-.126,D);
    vec2 v=vec2(m*bend,-.33*bend)*fac;
    a+=v;
    b-=v*.63;
    dir=vec2(.031*mask*slat,0.);
    glow=mask*(.29*pow(slat,4.)+.14)*vec3(.28,.62,1.);
 }else if(stepAt==24){
    float D=d+.019*sin(theta*13.+18.*w)-1.48*w+.221;
    float q=gauss(D*9.);
    vec2 radial=normalize(p+vec2(1e-5))*fac;
    f=S(.062,-.062,D);
    a-=radial*(q*.126+.38*w*w*d);
    b+=radial*q*.081;
    dir=radial*q*.019;
    glow=vec3(.21,.48,1.)*(q*.41+1.6*gauss(200.*D));
 }else if(stepAt==48||stepAt==112){
    float D=.97*p.y+.137*sin(p.x*5.+8.*w)+.048*sin(10.*p.x-9.*w)+2.71*w-1.355;
    float m=gauss(4.41*D);
    f=S(-.107,.107,D);
    dir=vec2(.019,-.044)*fac*m;
    a+=fac*m*vec2(-.097,.236);
    b-=fac*m*vec2(-.08,.16);
    glow=vec3(.43,.62,1.)*(.25*m+.93*gauss(D*85.));
 }else if(stepAt==64){
    float ht=1.-S(.0,.7,w);
    float line=exp(-abs(p.y)*134.);
    a.y=.5+p.y*fac.y/max(.0001,ht);
    a.x=.5+p.x*fac.x*(1.-.2*w);
    f=max(S(ht*.49-.014,ht*.49+.014,abs(uv.y-.5)),S(.47,.77,w));
    glow=vec3(.27,.44,.89)*line*gauss(p.x*2.4)*gauss(10.*(w-.64))*1.78;
 }else if(stepAt==96||stepAt==104){
    float signY=stepAt==96?1.:-1.;
    float D=(.38*p.x-p.y)*signY+(1.-w*2.)*1.63+.28*(fbm(p*4.97+w*.32)-.5);
    float fade=gauss(2.2*D);
    f=S(.5,-.5,D);
    a=.5+(uv-.5)*(1.-.17*w*w);
    b=.5+(uv-.5)*(1.-.12*sq(1.-w));
    dir=.013*fade*p*fac;
    glow=mix(vec3(.069,.14,.44),vec3(.67,.18,.031),S(.0,.8,w))*fade*.55;
 }else{
    float pwr=pow(abs(p.x),.68)+pow(abs(p.y),.68);
    float D=pwr-2.07*w+.234;
    float g=gauss(D*6.4);
    a-=p*fac*(.2*w+.24*g);
    b+=p*fac*g*.034;
    dir=p*fac*g*.032;
    glow=g*vec3(.24,.43,.91)*.69;
    f=S(.13,-.13,D);
 }
 color=vec4(mix(fringe(first,a,dir),fringe(second,b,dir),f)+glow*force,1.);
}
