uniform sampler2D tex0,tex1,tex2,tex3,tex4,tex5,tex6;
float s(float a,float b,float x){float k=clamp((x-a)/(b-a),0.,1.);return k*k*(3.-2.*k);}
float j(float t){return s(t-.76,t,beat)*s(t+.58,t,beat);}
float hit(float t){return s(t-.12,t,beat)*s(t+.63,t,beat);}
float grain(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
 float b=beat;
 float jump=j(8.)+.39*j(16.)+.21*j(24.)+j(32.)+.69*j(40.)+.23*j(48.)+.2*j(56.)+.02*j(64.)+j(72.)+j(80.)+.52*j(88.)+.43*j(96.)+.51*j(104.)+.27*j(112.)+.76*j(120.);
 float flash=.18*hit(8.)+.09*hit(16.)+.12*hit(24.)+.24*hit(32.)+.38*hit(40.)+.12*hit(48.)+.28*hit(56.)+.1*hit(72.)+.24*hit(80.)+.88*hit(88.)+.2*hit(96.)+.31*hit(104.)+.14*hit(112.)+.19*hit(120.);
 if(b<88.&&b>87.)jump*=s(87.82,88.,b);
 vec2 u=(uv-.5);
 float d=length(u);
 vec2 v=u/(1.+.37*jump*jump+.011*kick*(.25+.75*s(31.,40.,b)*s(113.,112.,b)));
 vec2 dir=v*(.0019+d*d*.0017+.032*jump*jump+.002*kick);
 vec2 x=.5+v;
 vec3 c;
 c.g=texture(tex0,x).g;
 c.r=texture(tex0,x-dir).r;
 c.b=texture(tex0,x+dir).b;
 if(jump>.08){
    vec3 m=vec3(0.);
    for(int i=0;i<10;i++){m+=texture(tex0,x-v*(float(i)*.009*jump*jump)).xyz;}
    c=mix(c,m*.1,.78*jump);
 }
 vec3 glw=texture(tex1,x).rgb*.073+texture(tex2,x).rgb*.094+texture(tex3,x).rgb*.115+texture(tex4,x).rgb*.129+texture(tex5,x).rgb*.167+texture(tex6,x).rgb*.22;
 c+=glw*vec3(.74,.9,1.1)*(1.-.52*s(88.,88.7,b)*s(96.,95.,b));
 float vign=1.-.45*s(.22,.8,d);
 c*=vign;
 c+=flash*vec3(.91,.96,1.08)*(1.65-1.68*d);
 vec3 e=max(vec3(0.),c-.76);
 c=min(c,vec3(.76))+.24*(1.-exp(-e*4.17));
 c=mix(c,vec3(dot(c,vec3(.25,.63,.12))),-.048);
 c+=.024*(grain(gl_FragCoord.xy+fract(b*.19)*791.)-.5);
 c*=s(128.,127.25,b);
 color=vec4(c,1.);
}
