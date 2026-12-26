vec3 pool(vec2 p, float t){
 float w=1./max(.024,-p.y-.035);
 vec2 uv=vec2(p.x*w*.84,.52*w);
 float ax=uv.x;
 uv.y-=t*.76;
 float n=fbm(uv*vec2(.52,2.)-.2*t);
 n+=.21*fbm(uv*vec2(1.,11.)+vec2(0.,t*2.));
 float rip=length(vec2(p.x,(p.y+.206)*3.6));
 float k=sin(99.*rip-12.*t+4.*n)*exp(-3.*max(0.,rip-.05))*S(4.8+rip*1.4,5.7+rip*1.4,t);
 float horiz=S(-.032,-.119,p.y);
 float light=exp(-abs(ax+.37*sin(n*7.))*1.8);
 float br=pow(sat(.086+n+.07*k),7.);
 vec3 c=vec3(.066,.23,.61)*(.64*light+.096+.1*k)*br*2.;
 c+=vec3(.39,.62,.94)*pow(light,.65)*pow(br,4.);
 c+=vec3(.017,.057,.12)*(.55+n)*light;
 return c*horiz*S(-.62,-.12,p.y);
}
vec3 halo(vec2 p,vec3 col,float power,float spread){
 float r=length(p);
 return power*col*exp(-r*spread);
}
void main(){
 float b=beat;
 bool V=res.y>res.x;
 vec2 p=(uv-.5)*res/min(res.x,res.y);
 float k=kick;
 vec3 c=vec3(.008,.014,.033);
 float t=.46875*b;
 if(b<8.){
    float dt=S(4.,5.35,b);
    vec2 e=vec2(.0,mix(-.065,-.203,dt));
    float light=.8+.2*cos(2.*b)+1.4*S(5.,6.,b);
    c+=cloud(p+vec2(0.,.45),t)*(.11+.08*light)+stars(p*.99+vec2(0.,.004*b),t*2.)*.63*S(-.07,.01,p.y);
    c+=pool(p,b);
    vec2 q=p-e;
    c+=halo(q,vec3(.05,.25,.98),.29*light,7.);
    c+=vec3(.095,.22,.53)*exp(-abs(q.y)*29.-abs(q.x)*3.6)*light;
    c+=flare(q,.23+.049*k+.17*S(6.,8.,b)+.26*S(2.35,.03,b))*(1.+k*.46);
    c+=vec3(.4,.68,.98)*exp(-abs(q.y)*450.-abs(q.x)*5.)*(.45+.24*k);
    float r=length(vec2(q.x,q.y*3.6));
    float y=(r-(b-5.3)*.275);
    c+=vec3(.15,.47,1.)*gauss(y*340.)*S(5.3,5.6,b)*S(8.,5.49,b)*.93;
    c+=vec3(.041,.29,.95)*exp(-abs(y)*25.)*S(5.3,5.6,b)*S(8.,5.49,b);
 }else if(b<16.||b>=120.){
    bool end=b>=120.;
    float u=end?b-120.:b-8.;
    vec2 center=end?vec2(0.,V?.192:.128):(V?vec2(0.,.15):vec2(.315,.0));
    vec2 q=p-center;
    float spin=u*.036;
    c+=stars(rot(spin)*p*(1.+.05*u),t*2.)*(end?.37:.87);
    c+=cloud(p,t*.36)*(end?.21:.31);
    c+=halo(q,vec3(.068,.21,.69),end?.34:.61,5.);
    c+=vec3(.04,.075,.16)*exp(-abs(q.y)*29.-abs(q.x)*1.8);
    float ring=end?.176:.383;
    float rad=length(q);
    c+=vec3(.12,.23,.51)*exp(-abs(rad-ring)*950.)*(.5+.5*cos(5.*atan(q.y,q.x)+b));
    c+=vec3(.44,.66,.97)*exp(-abs(rad-.08-u*.42)*130.)*S(2.,.2,u);
    c+=vec3(.052,.097,.16)*exp(-abs(rad-.08-u*.42)*16.)*S(2.,.2,u);
 }else if(b<24.){
    float m=S(16.,23.,b);
    c+=stars(p*(1.09-.46*m)+vec2(.03*t,.0),t)*.46;
    c+=cloud(p*.78-vec2(.0,.23),.31*t)*(.16+.24*m);
    c+=.53*halo(p,vec3(.015,.22,.7),.81,4.);
    vec2 v=rot(.023*(b-16.)*m)*p;
    vec2 g=abs(fract(v*(9.-2.3*m)+.5)-.5);
    float grid=1.-smoothstep(.0,.013,min(g.x,g.y));
    c+=vec3(.17,.43,.71)*(.142*grid+.46*S(.027,.0,length(g)))*S(24.,20.,b)*exp(-length(p));
 }else if(b<48.){
    float u=b-32.;
    float d=length(p);
    c+=cloud(rot(t*.15)*p,t*.3)*.45;
    c+=stars(rot(.022*u)*p*(1.-.015*u),t)*.61;
    vec3 C=mix(vec3(.125,.24,.93),vec3(.38,.13,.78),S(36.,42.,b));
    c+=C*exp(-d*3.)*(.59+k*.13);
    c+=C*gauss(19.*(d-.25-.1*k))*.26;
    float ph=fract(.5*b);
    c+=C*gauss((d-.18-.78*ph)*193.)*(.52-.52*ph);
    c+=C*gauss((d-.18-.78*ph)*23.)*(.2-.2*ph);
 }else if(b<64.){
    float u=b-48.;
    c+=cloud(rot(1.6)*p,t*.21)*(.24+.1*k);
    c+=stars(rot(-.03*u)*p,t)*.8;
    c+=halo(p,vec3(.08,.21,.78),.6,4.);
    c+=halo(p+vec2(.28,.25),vec3(.93,.117,.24),.38,3.18)*S(49.,57.,b);
    if(b>56.)c+=vec3(.93,.16,.21)*gauss((length(p)-.21-.52*fract(b))*(37.+k*25.))*.18;
 }else if(b<72.){
    float u=b-64.;
    vec2 q=p;
    float m=S(64.,66.,b);
    c+=stars(rot(-u*.019)*p,t)*.27;
    c+=cloud(rot(-.45)*p+vec2(.16,.08),t*.19)*.14;
    c+=halo(p,vec3(.043,.134,.64),.32+.21*k,4.);
    c+=halo(p+vec2(.3,-.1),vec3(.06,.28,1.),.11,6.);
    c+=halo(p-vec2(.35,-.06),vec3(.8,.19,.16),.14,5.);
    c+=vec3(.31,.44,.96)*exp(-length(p)*3.)*exp(-abs(p.y+.17)*300.)*.38;
    c*=.18+.82*m;
 }else if(b<88.){
    float u=b-72.;
    float d=length(p);
    vec2 q=rot(u*.13)*p;
    vec3 C=mix(vec3(.26,.26,1.),vec3(1.15,.4,.12),S(79.,87.,b));
    c+=C*exp(-d*5.)*(.5+.17*k);
    c+=cloud(q+u*.041,t*.89)*.21;
    c+=flare(p,.098+.014*u)*(1.1+.3*k);
    c*=S(87.,86.64,b);
    if(b>=87.)c+=flare(p,.092)*(.25+S(88.,87.,b));
 }else if(b<112.){
    float u=b-96.;
    vec2 q=rot(.12+u*.014)*p-vec2(.021*u,.005*u);
    c+=cloud(q*vec2(1.,1.14),u*.32)*.56;
    c+=stars(q,u*1.55)*1.07+stars(q*1.4+vec2(.03*u,.008*u),u)*.45;
    c+=halo(p+vec2(.04,.25),vec3(.011,.15,.52),.45,3.5);
    c+=vec3(.83,.19,.1)*gauss(3.9*(p.y+.61+q.x*.1))*S(99.,96.,b)*.43;
    c+=flare(p-vec2(.3,.29),.09)*.71+flare(p+vec2(.38,.21),.093)*.59;
 }else{
    float u=b-112.;
    vec2 q=rot(-.39+u*.017)*p;
    c+=stars(q*(1.+.035*u),t)*1.06;
    c+=cloud(q-vec2(0.,.16),u*.22)*(.37+.3*S(118.,112.,b));
    c+=halo(p+vec2(.0,.03),vec3(.21,.16,.57),.45,4.);
    float l=length(p);
    c+=flare(p-vec2(.0,.208),.149)*(.9+.2*k);
 }
 color=vec4(c,1.);
}
