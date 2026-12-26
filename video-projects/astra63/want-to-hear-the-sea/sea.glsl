// Astra / ocean. All coordinates use units of the shorter dimension.
float seaHash(vec2 p){
    vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
}
float seaN(vec2 p){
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
float seaF(vec2 p){
    float n=0.;
    float k=.473;
    for(int i=0;i<7;i++){
        n+=seaN(p)*k;
        k*=.54;
        p=mat2(1.47,-1.36,1.36,1.47)*p+11.7;
    }
    return n;
}
float seaStars(vec2 p,float f){
    p*=f;
    vec2 i=floor(p);
    float sz=seaHash(i+15.);
    vec2 q=fract(p)-mix(vec2(.12),vec2(.88),vec2(seaHash(i),seaHash(i-34.)));
    float g=dot(q,q)/(.0004+.0015*sz*sz);
    return smoothstep(.80,1.,sz)*(.75*exp(-g)+.28*exp(-g*.1));
}
vec3 seaSky(vec2 p,vec2 m,float y,float r,float t,bool night){
    vec2 d=p-m;
    float l=length(d),a=l/r,h=y;
    float q=abs(l-r);
    vec3 c;
    if(night){
        c=vec3(.006,.013,.062)+vec3(.025,.063,.25)*exp(-3.9*h)
            +vec3(.05,.12,.59)*exp(-8.*l)
            +vec3(.085,.18,.43)*exp(-2.8*h-5.5*abs(d.x))
            +vec3(.14,.23,.22)*exp(-25.*h);
        float stars=seaStars(p+t*vec2(.006,0),42.)+seaStars(p+t*vec2(.006,0),83.)*.55;
        c+=vec3(.66,.80,1)*stars*smoothstep(0.,.18,h);
        c+=vec3(.18,.33,.44)*exp(-13.*q)+vec3(.22,.33,.41)*exp(-70.*q);
        vec3 sphere=vec3(.008,.011,.055)+vec3(.025,.05,.17)*a*a;
        
        float lit=smoothstep(0.,.025,length(d+vec2(.018,.015))-r*.91);
        float grain=seaF(p*17.+26.);
        sphere+=lit*(vec3(.38,.51,.68)+grain*vec3(.60,.67,.57))*pow(a,4.);
        sphere+=vec3(.027,.045,.25)*grain*a+vec3(.22,.31,.5)*exp(-17.*h);
        c=mix(c,sphere,1.-smoothstep(r-.001,r+.001,l));
        c+=vec3(.56,.74,1.1)*exp(-q*480.);
        c+=vec3(.32,.46,.78)*exp(-q*66.)*smoothstep(-.07,.1,d.x+d.y);
    }else{
        c=vec3(.003,.062,.17)+vec3(.13,.19,.28)*exp(-1.6*h)
            +vec3(.62,.187,.037)*exp(-4.0*h)+vec3(.32,.26,.065)*exp(-15.*h)
            +vec3(.73,.44,.16)*exp(-3.5*l);
        c+=vec3(.60,.42,.30)*exp(-7.*l);
        vec3 sun=vec3(1.43,1.02,.58)+vec3(.16,.37,.64)*smoothstep(.015,.27,h);
        c=mix(c,sun,1.-smoothstep(r-.0015,r+.0015,l));
        c+=vec3(.22,.19,.1)*exp(-q*33.);
    }
    // A lofty second layer of cloud, slowly advected.
    vec2 top=vec2(p.x+t*.005,h)*vec2(3.3,7.)+vec2(15.37,3.28);
    float top1=seaF(top);
    float top2=seaF(top*1.72+vec2(-.024*t+top1,.4*top1));
    float top3=seaF(top*2.87+top1*2.);
    float tex=.58*top1+.24*top2+.18*top3;
    float opacity=smoothstep(.457,.635,tex)*smoothstep(.06,.33,h);
    float lining=smoothstep(.42,.509,tex)*(1.-smoothstep(.53,.614,tex));
    vec3 lead=night?vec3(.21,.27,.73):vec3(.99,.325,.14);
    vec3 lower=night?vec3(.002,.008,.059):vec3(.064,.095,.26);
    vec3 cumulus=lower+lead*(.53+lining)*exp(-l*1.7)*(.48+top3);
    c=mix(c,cumulus,(night?.31:.86)*opacity);
    c+=lead*lining*.19*(top3+.31)*exp(-l*2.5);
    if(night){
        float ray=seaF(23.*d/max(l,.01)+vec2(.24*t,.0));
        c+=vec3(.156,.293,.625)*exp(-14.*q)*smoothstep(.38,.84,ray)*smoothstep(r,r+.028,l);
        c+=vec3(.51,.20,.6)*exp(-14.*q)*smoothstep(r,r+.012,l)*max(0.,-d.x*4.);
    }
    // Long wind-blown banks of cirrus, with forward scattering on the sunward edges
    vec2 v=vec2(p.x/(.15+h)*.8+t*.026,-1.55/(.112+h))+vec2(9.6,13.1);
    float warp=seaF(v*.87);
    float n=seaF(v+vec2(0,warp*1.35));
    float w=seaF(v*vec2(1.5,2.6)+vec2(.045*t+4.1,warp*.44));
    n=mix(n,w,.25);
    float cloud=smoothstep(.438,.655,n)*smoothstep(.0,.045,h);
    cloud*=1.-.62*smoothstep(.065,.40,h);
    float rim=(1.-smoothstep(.48,.59,n))*(.55+w);
    vec3 dark=night?vec3(.025,.049,.17):vec3(.121,.105,.223);
    vec3 light=night?vec3(.19,.38,.66):vec3(1.22,.53,.19);
    vec3 clouds=dark+light*(rim+.25)*exp(-2.*l)+light*.48*exp(-9.*h);
    c=mix(c,clouds,cloud*(night?.67:.94));
    c+=light*.08*w*exp(-4.*h);
    c+=vec3(.31,.35,.38)*exp(-h*44.-abs(d.x)*3.);
    if(!night){
        c=mix(c,vec3(1.31,.89,.5),.73*exp(-22.*h));
        c+=vec3(.28,.111,.04)*exp(-34.*max(0.,l-r));
        vec3 rays=vec3(1.02,.6,.33)*exp(-8.*q);
        float sunRay=seaF(9.*d/max(l,.01)+vec2(.03*t,.0));
        c+=rays*.42*smoothstep(.29,.83,sunRay)*smoothstep(r,r+.018,l);
    }
    return c;
}
// Each group has 4 oblique deep water waves, with a steepened peak.
const vec4 seaWX0=vec4(.19,-.49,.91,-.95);
const vec4 seaWZ0=vec4(-.55,-.71,-.37,.72);
const vec4 seaWX1=vec4(1.05,-1.75,2.32,-2.9);
const vec4 seaWZ1=vec4(-1.33,-1.1,-1.62,.93);
const vec4 seaWX2=vec4(-1.27,3.55,-4.17,4.91);
const vec4 seaWZ2=vec4(-3.84,-1.91,-2.53,-3.76);
const vec4 seaA2=vec4(.021,.017,.014,.011);
const vec4 seaA0=vec4(.231,.162,.096,.070);
const vec4 seaA1=vec4(.056,.043,.032,.027);
float seaH(vec2 x,vec4 u,vec4 v,vec4 w){
    vec4 a=sin(seaWX0*x.x+seaWZ0*x.y+u);
    vec4 b=sin(seaWX1*x.x+seaWZ1*x.y+v);
    vec4 c=sin(seaWX2*x.x+seaWZ2*x.y+w);
    return dot(a+.26*a*a,seaA0)+dot(b+.24*b*b,seaA1)+dot(c+.23*c*c,seaA2);
}
vec2 seaDeriv(vec2 p,vec4 x,vec4 z,vec4 u,vec4 a){
    vec4 arg=p.x*x+p.y*z+u;
    vec4 dw=cos(arg)*(1.+.51*sin(arg))*a;
    return vec2(dot(x,dw),dot(z,dw));
}
vec2 seaRipple(vec2 p,float t,float far){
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
vec3 seaExposure(vec2 p,float t,int shot) {
    bool night=shot==0;
    bool fast=shot==2;
    float u=clamp(t/3.75,0.,1.);
    float s=u*u*(3.-2.*u);
    vec2 m=night?vec2(0.,.062+.081*s):fast?vec2(-.17+.17*s,.26-.196*s):vec2(0.,-.032+.13*s);
    float r=night?.179:fast?.143+.07*s:.176+.025*s;
    float roll=night?.044*(1.-s):fast?-.16*(1.-s):.046*(1.-s);
    p=m+mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*(p-m);
    float y0=night?-.092+.035*s:fast?.16-.23*s:-.043-.066*s;
    float y=p.y-y0;
    float mist=exp(-abs(y)*(y<0.?136.:75.));
    vec3 haze=night?vec3(.15,.29,.63):vec3(.91,.535,.294);
    haze+=(night?vec3(.61,.68,.64):vec3(.61,.67,.45))*exp(-4.*abs(p.x-m.x));
    if(y>=0.)return mix(seaSky(p,m,y,r,t+(fast?113.:0.),night),haze,mist);
    float fov=night?1.21:fast?.92+.32*s:1.22;
    float el=night?1.85-.8*s:fast?2.63-1.40*s:1.23+.75*s;
    vec3 cam=vec3(0.,el,0.);
    cam.xz=night?vec2(t*.22,t*1.24):fast?vec2(4.-3.*t,-47.+t*9.4):vec2(-7.+t*.35,-3.+t*2.38);
    vec3 rd=normalize(vec3(p.x,y,fov));
    vec3 sunDir=normalize(vec3(m.x,m.y-y0,fov));
    float time=t*.63+(fast?12.:night?0.:7.);
    vec4 a=vec4(.7,3.3,6.2,5.1)+time*vec4(2.4,2.95,3.13,3.4);
    vec4 b=vec4(2.3,1.4,.8,5.3)+time*vec4(4.0,4.5,5.2,5.54);
    vec4 v=vec4(1.24,3.93,4.73,5.33)+time*vec4(6.31,6.27,6.91,7.8);
    float dist=(cam.y-.96)/max(-rd.y,.0004);
    for(int i=0;i<40;i++){
        vec3 q=cam+rd*dist;
        float h=q.y-seaH(q.xz,a,b,v);
        dist+=h*.97/(.61-rd.y);
    }
    vec3 world=cam+rd*dist;
    vec2 g=seaDeriv(world.xz,seaWX0,seaWZ0,a,seaA0)
           +seaDeriv(world.xz,seaWX1,seaWZ1,b,seaA1)+seaDeriv(world.xz,seaWX2,seaWZ2,v,seaA2);
    vec2 finer=seaRipple(world.xz+g*.32,time,dist/(800.*(abs(rd.y)+.18)));
    vec3 N=normalize(vec3(-g.x-finer.x,1.,-g.y-finer.y));
    vec3 R=reflect(rd,N);

    float up=clamp(abs(R.y),0.,1.);
    float fresnel=clamp(1.-dot(-rd,N),0.,1.);
    float F=fresnel*fresnel*fresnel*fresnel;
    float d=length(R-sunDir)*fov;
    float range=abs(p.x-m.x);
    float side=exp(-range*5.);
    vec3 base=night?vec3(.003,.010,.036):vec3(.003,.034,.074);
    vec3 blue=night?vec3(.042,.243,.79):vec3(.005,.51,.74);
    vec3 sky=night?vec3(.27,.32,.87):vec3(1.,.431,.232);
    vec3 light=night?vec3(.71,.96,1.23):vec3(1.37,.694,.311);
    float crest=smoothstep(-.14,.74,world.y);
    float window=smoothstep(-.54,.53,N.z);
    float shadow=smoothstep(-.25,.35,R.y);
    vec3 c=base+blue*(.023+.72*crest*window)*(.72+.28*side);
    c+=blue*(.18-.14*shadow)*fresnel;
    vec2 reflection=vec2(R.x,up)*vec2(3.3,7.)+vec2(15.37,3.28);
    float breakup=seaN(reflection)+.49*seaN(reflection*2.21);
    float band=1.-smoothstep(.56,.91,breakup);
    vec3 env=sky*exp(-up*3.2)*(.65+.35*side)*(.31+.81*band)+blue*.15;
    c+=(.10+.67*F)*env;
    c+=light*(.115+.48*F)*exp(-3.7*d);
    float blur=.018+.043*smoothstep(4.,41.,dist);
    float lobe=1.-smoothstep(r*.94-blur,r+blur,d);
    if(night)lobe*=.14+.86*smoothstep(.62,.93,d/r);
    c+=light*lobe*(.43+1.46*sqrt(F))*smoothstep(-.21,.11,R.y);
    c+=light*.125*exp(-2.9*d);
    c=mix(c,sky*.72+light*.57*exp(-range*4.3),1.-exp(-.010*dist));
    c+=light*.22*exp(-range*4.+y*26.);
    c+=light*.23*exp(-range*6.+y*12.);
    c=mix(c,haze,mist);
    return c;
}

vec3 sea(vec2 p,float t,int shot){
    float pitch=1./min(res.x,res.y);
    const float shutter=1./120.;
    vec3 sum=vec3(0.);
    int samples=p.y>.35?3:8;
    for(int i=0;i<samples;i++){
        float u=float(i)+.5;
        vec2 offset=(fract(vec2(u*.754878,u*.56984))-.5)*pitch;
        sum+=seaExposure(p+offset,t+shutter*(u/float(samples)-.5),shot);
    }
    vec3 c=sum/float(samples);
    if(shot==2)c*=vec3(1.03,.927,1.12);
    else if(shot==1)c*=vec3(1.05,1.02,.96);
    return c;
}
