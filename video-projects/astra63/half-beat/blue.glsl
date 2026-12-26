// Astra / ocean. All coordinates use units of the shorter dimension.
float blueHash(vec2 p){
    vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
}
float blueN(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 a=fract((i.x+vec4(0,1,0,1))*.1031);
    vec4 b=fract((i.y+vec4(0,0,1,1))*.1030);
    vec4 c=fract((i.x+vec4(0,1,0,1))*.0973);
    vec4 g=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);
    vec4 r=fract((a+b+2.*g)*(c+g));
    vec2 m=mix(r.xz,r.yw,f.x);
    return mix(m.x,m.y,f.y);
}
float blueF(vec2 p){
    float n=0.;
    float k=.473;
    for(int i=0;i<7;i++){
        n+=blueN(p)*k;
        k*=.54;
        p=mat2(1.47,-1.36,1.36,1.47)*p+11.7;
    }
    return n;
}
// Half a Beat. Coastal headlands through a light salt haze.
float blueG(float x){return exp(-x*x);}
float blueSat(float u){return clamp(u,0.,1.);}
mat2 blueTurn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 blueHaze(float x,float sun,bool gold){
    float dist=abs(x-sun);
    vec3 c=gold?vec3(.857,.654,.483):vec3(.831,.862,.835);
    c+=gold?vec3(.37,.317,.251)*exp(-3.2*dist):vec3(.14,.112,.069)*exp(-1.7*dist);
    return c;
}
float blueGull(vec2 x,float flap,float feather){
    float wing=abs(x.x);
    float edge=blueSat(wing);
    float bend=.185*sin(3.14159*pow(edge,.71));
    float h=flap*edge+.6*bend-.11*edge*edge;
    float fat=(1.-edge*edge)*(.042+.091*bend);
    float wingEdge=abs(x.y-h)-fat;
    float body=length((x+vec2(.013,.024))*vec2(.69,1.))-.076;
    return 1.-smoothstep(-feather,feather,min(max(wingEdge,wing-1.),body));
}
vec3 blueBirds(vec3 col,vec2 p,float t,bool gold){
    float pitch=1./min(res.x,res.y);
    for(int i=0;i<5;i++){
        float k=float(i);
        vec2 offset=vec2(-.87,.45);
        float alpha=1.-k*.10;
        if(i==0)offset=vec2(0.,0.);
        if(i==1)offset=vec2(-.108,.048);
        if(i==2)offset=vec2(-.186,-.032);
        if(i==3)offset=vec2(-.326,.056);
        if(i==4)offset=vec2(-.354,.092);
        float flight=sin(t*1.62+k*1.52);
        vec2 pos=vec2(-.32+.129*t,.214-.027*t+.029*flight);
        if(gold)pos=vec2(.619-.161*t,.238+.04*cos(t*1.281+k*.74));
        pos+=offset*(gold?vec2(-.68,.72):vec2(1.1,.9));
        vec2 d=p-pos;
        if(dot(d,d)<.002){
           float rad=(gold?.013:.021)*(.87+.19*sin(1.66*k));
           rad*=1.-k*.098;
           float tilt=.134+.217*cos(t*1.8+k*.87);
           float flap=.134+smoothstep(.33,.76,sin(2.31*t+k*5.1))*.38*sin(15.2*t+19.*k);
           float m=blueGull(blueTurn(tilt)*d/rad,flap,pitch*.84/rad);
           col=mix(col,vec3(.084,.127,.132),alpha*m*.87);
        }
    }
    return col;
}
vec3 blueCape(vec3 c,vec2 p,float sun,float yaw,bool gold){
    float pitch=1./min(res.x,res.y);
    float x=p.x+yaw;
    float span=gold?-.26:.02;
    float y=p.y;
    if(y>.27||x>span+.28)return c;
    float height=gold?.8:1.;
    vec3 back=c;
    vec3 warm=gold?vec3(.182,.164,.149):vec3(.108,.232,.258);
    for(int i=0;i<3;i++){
        float k=float(i);
        float param=18.4+k*27.61+(gold?7.23:0.);
        float s=(span+.163-k*.177)-x;
        s*=.86-.176*k;
        
        float n=blueF(vec2(param+s*7.7,5.29));
        float l=blueF(vec2(param-s*42.,4.53));
        float m=blueF(vec2(param+s*2.6,3.2));
        float h=(.013+.118*smoothstep(-.012,.74,s)+.08*k*smoothstep(.16,.68,s));
        h*=smoothstep(-.027,.072,s);
        h+=.05*(n-.57)+.017*(l-.58)+.098*(m-.47);
        h+=.0029*(blueN(vec2(870.*s+param,9.11))-.42);
        h*=height;
        float seaLevel=-.00043-(.00121+.00091*k)*k;
        float z=y-seaLevel;
        float edge=1.-smoothstep(h-pitch,h+pitch,z);
        edge*=smoothstep(-pitch*1.5,pitch*1.5,z)*smoothstep(-.118,.013,s);
        if(edge>0.){
            vec3 bg=blueHaze(x,sun,gold);
            float shade=blueF(vec2(x*33.+param-14.*z,z*13.));
            float st=blueF(vec2(x*147.+param,z*76.+12.));
            float scatter=exp(-z*24.);
            float rock=1.-smoothstep(.004,.019,z);
            float f=.14+.15*k+.087*k*k;
            vec3 terrain=warm*(.81+.21*shade);
            terrain+=.049*(.61*shade+.39*st-.16)*k;
            terrain+=.024*rock*st;
            vec3 ridge=mix(bg,terrain,f*(1.-.29*scatter));
            ridge+=vec3(.085,.057,.014)*exp(-5.*abs(x-sun));
            c=mix(c,ridge,edge);
            float shore=1.-smoothstep(.0009,.0021,abs(z));
            c+=edge*shore*vec3(.09,.084,.074)*blueN(vec2(117.*x,param));
        }
    }
    return c;
}
vec3 blueSky(vec2 p,float sun,float elevation,float t,bool gold){
    float h=max(.0,p.y);
    vec2 d=p-vec2(sun,elevation);
    float l=length(d);
    vec3 haze=blueHaze(p.x,sun,gold);
    vec3 top=gold?vec3(.34,.518,.578):vec3(.144,.449,.543);
    float mid=exp(-h*(gold?3.:4.2));
    vec3 c=mix(top,haze,mid);
    c+=vec3(.042,.091,.078)*blueG(3.5*(h-.24));
    vec3 light=gold?vec3(1.15,.861,.54):vec3(1.05,.93,.731);
    c+=light*(.26*exp(-4.4*l)+.045*exp(-2.1*l));
    if(gold)c+=vec3(.097,.031,-.037)*exp(-h*7.);
    float v=1./(.08+h);
    vec2 high=vec2(p.x+.059*t,1.75)*vec2(1.67,2.41)+6.26;
    float streak=blueF(high);
    float gauze=blueF(vec2(p.x+.008*t,h*3.24)*8.7+2.7*streak+5.42);
    c+=.10*light*smoothstep(.41,.78,gauze);
    vec2 q=vec2(p.x*v*1.08+.021*t,-.82*v)+vec2(7.61,gold?51.2:37.4);
    vec2 flow=vec2(blueF(q*.54),blueF(q*.92+.046*t));
    vec2 z=q+flow*.95;
    float mass=blueF(z);
    float fluff=blueF(z*2.6+mass*1.6);
    float detail=blueF(z*6.9+.24*flow);
    float cloud=.66*mass+.24*fluff+.10*detail;
    float edge=smoothstep(.489,.567,cloud);
    float cloudBase=smoothstep(.014,.056,h)*exp(-2.1*max(0.,h-.32));
    float rim=(1.-smoothstep(.492,.623,cloud));
    float sunward=smoothstep(.245,.635,blueF(z+vec2(.052,.089)));
    vec3 cloudShadow=gold?vec3(.522,.485,.449):vec3(.607,.727,.763);
    vec3 cloudLight=gold?vec3(1.03,.814,.582):vec3(1.023,.98,.883);
    float lit=.33+.34*rim+.38*detail-.5*sunward+.23*cloud;
    vec3 cumulus=mix(cloudShadow,cloudLight,blueSat(lit));
    cumulus+=light*(.33*exp(-3.9*l)+.04*rim);
    c=mix(c,cumulus,.84*cloudBase*edge);
    float r=gold?.024:.017;
    c+=light*(.78*exp(-22.*l)+.19*exp(-6.3*l)+.021/max(.026,l));
    c=mix(c,vec3(1.44,1.31,1.05),1.-smoothstep(r-.002,r+.002,l));
    return mix(c,haze,exp(-85.*h));
}

// Each group has 4 oblique deep water waves, with a steepened peak.
const vec4 blueWX0=vec4(.19,-.49,.91,-.95);
const vec4 blueWZ0=vec4(-.55,-.71,-.37,.72);
const vec4 blueWX1=vec4(1.05,-1.75,2.32,-2.9);
const vec4 blueWZ1=vec4(-1.33,-1.1,-1.62,.93);
const vec4 blueWX2=vec4(-1.27,3.55,-4.17,4.91);
const vec4 blueWZ2=vec4(-3.84,-1.91,-2.53,-3.76);
const vec4 blueA2=vec4(.021,.017,.014,.011);
const vec4 blueA0=vec4(.231,.162,.096,.070);
const vec4 blueA1=vec4(.056,.043,.032,.027);
float blueH(vec2 x,vec4 u,vec4 v,vec4 w){
    vec4 a=sin(blueWX0*x.x+blueWZ0*x.y+u);
    vec4 b=sin(blueWX1*x.x+blueWZ1*x.y+v);
    vec4 c=sin(blueWX2*x.x+blueWZ2*x.y+w);
    return dot(a+.26*a*a,blueA0)+dot(b+.24*b*b,blueA1)+dot(c+.23*c*c,blueA2);
}
vec2 blueDeriv(vec2 p,vec4 x,vec4 z,vec4 u,vec4 a){
    vec4 arg=p.x*x+p.y*z+u;
    vec4 dw=cos(arg)*(1.+.51*sin(arg))*a;
    return vec2(dot(x,dw),dot(z,dw));
}
vec2 blueRipple(vec2 p,float t,float far){
    vec2 g=vec2(0);
    float f=6.97,k=.099;
    vec2 d=vec2(.26,.96);
    for(int j=0;j<7;j++){
        vec4 x=vec4(d.x,d.y,-d.x*.9+d.y*.44,d.x*.44+d.y*.9)*f;
        vec4 z=vec4(-d.y,d.x,d.y*.9+d.x*.44,d.x*.9-d.y*.44)*f;
        vec4 arg=p.x*x+p.y*z+sqrt(f)*t*vec4(-2.65,3.0,2.9,2.52)+vec4(1,3,4,5);
        vec4 si=sin(arg);
        vec4 dw=cos(arg)*(1.+.40*si)*vec4(.91,.65,.56,.72);
        float aa=1.-smoothstep(1.2,5.,f*far);
        vec2 grad=vec2(dot(x,dw),dot(z,dw))*(k/f);
        g+=grad*aa;
        p+=1.83*grad/f;
        d=mat2(.896,-.444,.444,.896)*d;
        f*=1.87;
        k*=.78;
    }
    return g;
}
float blueSwell(vec2 x,float t){
    return 1.018*x.y+1.61*t+.27*sin(x.x*.73+t*.11)+.16*sin(1.41*x.x+.21*x.y)+.085*sin(2.82*x.x-.83*t);
}
vec2 blueSwellSlope(vec2 x,float t,float a){
    float ma=pow(.5+.5*cos(a),3.);
    float slope=-.676*ma*sin(a);
    return vec2(.197*cos(.73*x.x+t*.11)+.226*cos(1.41*x.x+.21*x.y)+.24*cos(2.82*x.x-.83*t),1.018)*slope;
}
float blueSurf(vec2 p,float t,float d,float band){
    if(d>39.)return 0.;
    vec2 q=p+vec2(0,.74*t);
    float base=blueF(q*vec2(.91,1.4));
    float m=blueF(q*vec2(3.22,4.62)+base*3.9+vec2(.17*t,-.54*t));
    float top=blueN(q*14.+.87*t+base*5.+m*3.);
    float finer=blueN(q*41.+base*6.+m*2.+t);
    float crest=cos(band+.012+1.27*(base-.5)+.529*(m-.5)+.183*(top-.5));
    float threshold=.939+.46*(base-.51)+.229*(m-.5)+.143*(top-.5);
    float froth=smoothstep(threshold-.046,threshold+.035,crest);
    float wash=1.-smoothstep(.0,.7,abs(sin(.5*band-.51+.21*m)));
    float wake=smoothstep(.65,.87,m+.17*top+.072*finer)*wash;
    float spray=smoothstep(.47,.79,m+.24*finer)*smoothstep(.68,.94,crest);
    float ebb=1.-smoothstep(7.,31.,d);
    float frothLace=smoothstep(.44,.86,.54*top+.34*m+.52*finer);
    float net=smoothstep(.16,.52,base)*smoothstep(.53,.91,crest)*frothLace;
    return ebb*clamp(froth*(.61+.41*top+.19*finer)+wake+spray*.34+net*.56,0.,1.);
}
vec3 blueSummerSky(vec2 u,float t,float sun){
    float summer=exp(-1.07*max(.0,u.x+.81));
    float h=max(0.,u.y);
    vec3 zenith=vec3(.412,.591,.737);
    vec3 overcast=vec3(.688,.705,.764);
    vec3 c=mix(zenith,overcast,exp(-3.94*h));
    c=mix(c,vec3(.914,.882,.876),.73*summer+.17);
    c+=.017*blueF(u*8.);
    float haze=blueF((u+vec2(-.015*t,0.))*vec2(3.47,17.2));
    float cloud=blueF((u+vec2(-.014*t,0.))*vec2(11.7,76.)+haze*1.3);
    float stratus=smoothstep(.564,.741,.57*haze+.43*cloud);
    c+=vec3(.077,.074,.071)*stratus;
    c+=vec3(.071,.053,.032)*blueG((h-.154)*6.)*summer;
    return c;
}
vec3 blueSummerLand(vec3 c,vec2 u,float yaw){
    float pixel=1./min(res.x,res.y);
    float start=res.y>res.x?.233:.465;
    float x=u.x-start+yaw;
    if(x<-.128||u.y>.166||u.y<-.01)return c;
    float h=.041*smoothstep(.05,.49,x)+.023*smoothstep(-.006,.074,x);
    h+=.006*sin(x*42.)+.005*sin(x*19.);
    h+=.008*blueF(vec2(x*57.,.15))+.021*(blueF(vec2(x*8.,1.2))-.56);
    h*=smoothstep(-.015,.015,x);
    float fill=smoothstep(-pixel,pixel*1.6,h-u.y)*smoothstep(-.0035,.0019,u.y)*smoothstep(-.008,.012,x);
    float m=blueF(vec2(x*41.,u.y*16.));
    vec3 hill=mix(vec3(.275,.415,.509),vec3(.399,.536,.653),.37+.38*m);
    hill+=vec3(.051,.043,.029)*(1.-smoothstep(.0,.03,u.y));
    float place=blueF(vec2(x*27.4,.8));
    float village=smoothstep(.53,.9,blueN(vec2(318.*x,2.74)))*smoothstep(.42,.74,place);
    village+=.24*smoothstep(.38,.72,blueN(vec2(74.*x+5.,1.87)));
    village*=smoothstep(-.001,.002,u.y)*(1.-smoothstep(.003,.008,u.y));
    hill+=vec3(.39,.289,.192)*village;
    hill*=.97+.093*blueF(vec2(x*81.,u.y*187.));
    return mix(c,hill,fill);
}

vec3 blueSurface(vec2 p,float sun,float elevation,float t,float st,float fov,bool gold){
    
    float height=gold?1.87+.79*st:1.41-.52*st;
    // Ease the dolly and wave motion as the lens approaches the water.
    float since=max(0.,t-3.52);
    float slow=since<3.68?.5*since*since/3.68:since-1.84;
    float dolly=t-.935*slow;
    vec3 cam=vec3(-1.18+.23*dolly,height,-4.7+1.23*dolly);
    if(gold)cam=vec3(3.13-.39*t,height,14.31+.84*t);
    vec3 rd=normalize(vec3(p.x,p.y,fov));
    vec3 sunDir=normalize(vec3(sun,elevation,fov));
    float speed=gold?.41*t+.6:.36*(t-.775*slow);
    vec4 a=vec4(.7,3.3,6.2,5.1)+speed*vec4(2.4,2.95,3.13,3.4);
    vec4 b=vec4(2.3,1.4,.8,5.3)+speed*vec4(4.,4.5,5.2,5.54);
    vec4 v=vec4(1.24,3.93,4.73,5.33)+speed*vec4(6.31,6.27,6.91,7.8);
    float choppy=gold?.69:.464+.15*st;
    float surf=gold?0.:1.-smoothstep(1.7,6.97,t);
    float dist=(cam.y-.67)/max(-rd.y,.0004);
    for(int i=0;i<23;i++){
        vec3 q=cam+rd*dist;
        float h=q.y-choppy*blueH(q.xz,a,b,v);
        if(surf>.0001){float crest=.5+.5*cos(blueSwell(q.xz,t)); h-=surf*(.338*crest*crest*crest*crest-.089);}
        dist+=h*.94/(.463-rd.y);
    }
    vec3 world=cam+rd*dist;
    vec2 g=blueDeriv(world.xz,blueWX0,blueWZ0,a,blueA0)
           +blueDeriv(world.xz,blueWX1,blueWZ1,b,blueA1)+blueDeriv(world.xz,blueWX2,blueWZ2,v,blueA2);
    vec2 finer=blueRipple(world.xz+g*.28,speed,dist/(1250.*(abs(rd.y)+.23)));
    g=g*choppy+finer*(gold?.93:1.01+.17*st);
    float bandAngle=blueSwell(world.xz,t);
    if(!gold)g+=surf*blueSwellSlope(world.xz,t,bandAngle);
    vec3 N=normalize(vec3(-g.x,1.,-g.y));
    vec3 R=reflect(rd,N);
    float up=abs(R.y);
    float fresnel=pow(clamp(1.-dot(-rd,N),0.,1.),4.5);
    float d=length(R-sunDir)*fov;
    float dx=abs(p.x-sun);
    float side=exp(-4.2*dx);
    vec3 base=gold?vec3(.029,.096,.107):vec3(.031,.115,.14);
    vec3 teal=gold?vec3(.098,.285,.261):vec3(.071,.356,.376);
    vec3 sky=gold?vec3(.878,.72,.511):vec3(.697,.846,.854);
    vec3 light=gold?vec3(1.36,.971,.586):vec3(1.19,1.053,.83);
    float crest=smoothstep(-.32,.43,world.y);
    float window=smoothstep(-.29,.49,N.z);
    float shadow=smoothstep(-.19,.36,R.y);
    vec3 c=base+teal*(.23+.68*crest*window)*(.95+.18*side);
    c+=teal*(.16-.13*shadow)*fresnel;
    vec2 reflection=vec2(R.x,up)*vec2(4.2,5.7)+vec2(12.37,4.28);
    float breakup=blueN(reflection)+.49*blueN(reflection*2.21);
    float band=1.-smoothstep(.56,.91,breakup);
    vec3 env=sky*exp(-up*1.48)*(.73+.33*side)*(.4+.77*band)+teal*.157;
    c+=(.148+.596*fresnel)*env;
    c+=light*(.144+.249*fresnel)*exp(-4.1*d);
    float width=.022+.046*smoothstep(4.,38.,dist)+.026*st*(gold?0.:1.);
    float lobe=exp(-d*d/(width*width));
    c+=light*lobe*(2.26+1.28*fresnel)*smoothstep(-.21,.11,R.y);
    c+=light*.63*exp(-d*13.);
    vec3 fog=sky*(.531+.123*side)+teal*.129;
    c=mix(c,fog,1.-exp(-.0044*dist));
    c+=light*.19*exp(-dx*5.+p.y*23.);
    c+=light*.19*exp(-dx*10.+p.y*9.);
    if(!gold){
        float mask=surf>.0001?surf*blueSurf(world.xz,t,dist,bandAngle):0.;
        float underwater=blueF(world.xz*2.1+g*1.64+speed*.19);
        c+=teal*.72*st*underwater*underwater;
        c+=vec3(.097,.09,.075)*smoothstep(.61,.943,underwater);
        float glint=exp(-d*d*46.);
        c+=st*vec3(.56,.48,.34)*glint;
        float gain=smoothstep(2.,6.14,t);
        float gray=dot(c,vec3(.29,.61,.1));
        c=mix(c,vec3(gray),.28-.14*gain);
        vec3 lifted=vec3(.164,.208,.257)+c*vec3(.827,.762,.703);
        c=mix(lifted,c,gain*.79);
        c+=vec3(.052,.041,.013)*exp(-abs(p.x+.84)*1.75);
        c=mix(c,vec3(.291,.463,.559)+.21*c,smoothstep(15.,120.,dist)*.9);
        vec3 foam=vec3(.823,.834,.801)+vec3(.26)*g.y+.43*world.y;
        c=mix(c,foam,mask);
        return mix(c,vec3(.676,.747,.821),exp(411.*p.y));
    }
    c=vec3(.037,.028,.019)+c*vec3(1.,.941,.986);
    return mix(c,blueHaze(p.x,sun,gold),exp(144.*p.y));
}
vec3 blueSea(vec2 p,float t,int shot){
    bool gold=shot==1;
    bool portrait=res.y>res.x;
    float st=gold?smoothstep(0.,8.7,t):smoothstep(2.4,10.,t);
    float horiz=gold?.125-.257*st:.08+1.18*st;
    float roll=.005*sin(.93*t-.88);
    p=blueTurn(roll)*p;
    float fov=gold?1.63:1.23;
    float ct=fov/sqrt(fov*fov+horiz*horiz);
    float sn=ct*horiz/fov;
    vec2 u=vec2(p.x,p.y*ct-fov*sn)*(fov/(fov*ct+p.y*sn));
    float yaw=(gold?-.013:.019)*t;
    float sun=(gold?(portrait?.205:.369):(portrait?.258:.463))-yaw;
    float elevation=gold?.16:mix(.574,1.034,smoothstep(4.9,9.6,t));
    if(!gold)sun=mix(-.89,.064,smoothstep(1.7,8.7,t));
    float pitch=1./min(res.x,res.y);
    vec3 c;
    if(u.y>=0.){
        c=gold?blueSky(u,sun,elevation,t,gold):blueSummerSky(u,t,sun);
        c=blueBirds(c,u+vec2(yaw,0),t,gold);
    }else{
        c=vec3(0.);
        const int count=5;
        for(int i=0;i<count;i++){
            float q=float(i)+.5;
            vec2 shift=(fract(vec2(.754877,.56984)*q)-.5)*pitch;
            vec2 v=p+shift;
            v=vec2(v.x,v.y*ct-fov*sn)*(fov/(fov*ct+v.y*sn));
            v.y=min(-.00001,v.y);
            c+=blueSurface(v,sun,elevation,t+(q/float(count)-.5)/140.,st,fov,gold);
        }
        c/=float(count);
    }
    if(!gold && abs(u.y)<pitch){
        vec3 lim=blueSummerSky(vec2(u.x,0.),t,sun);
        float m=smoothstep(-pitch*.85,pitch*.85,u.y);
        c=mix(c,mix(vec3(.514,.649,.748),lim,m),1.-smoothstep(.0,pitch,abs(u.y)));
    }
    c=gold?blueCape(c,u,sun,yaw,gold):blueSummerLand(c,u,yaw);
    return c;
}

