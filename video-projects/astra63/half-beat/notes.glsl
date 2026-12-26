float tickline(float d,float w){return S(w+AX,w-AX,abs(d));}
float tickDisc(float d, float w){return S(w+AX,w-AX,d);}
float pitch(float phase){
 return -.052+.068*S(.66,.998,phase)+.034*S(1.57,1.998,phase)-.034*S(2.57,2.998,phase);
}
void main(){
 vec2 p=POS;
 float move=S(30.,33.,t);
 vec2 q=rot(.059*(1.-move))*(p-vec2(0.,V?-.091:-.083));
 float zoom=1.+.72*(1.-move)+1.76*S(39.88,40.8,t);
 q/=zoom;
 vec3 desk=daylight(paper(q),.54*shade(p,t*.74));
 vec3 charcoal=vec3(.091,.123,.121),red=vec3(.755,.202,.106);
 vec3 c=desk;
 float gap=V?.187:.276;
 float x=q.x/gap+1.75;
 float measure=(t-32.5)/.625;
 float offset=.5*S(34.86,37.46,t);
 float where=mod(measure,4.);
 float y=q.y;
 float ty=-.14;
 float rev=S(30.,32.7,t);
 float k=S(30.24,31.62,t);
 float staff=0.;
 float go= S(29.8,32.,t);
 float depth=pow(abs(y)*1.84,2.);
 float window=S(2.52,1.98,abs(x-1.75));
 // Fine engraved bars gently slide into place.
 for(int i=0;i<5;i++){
    float bar=(float(i)-2.)*.034-.002;
    float wobble=.023*(1.-rev)*sin(7.*q.x+float(i)*.9+t*1.75);
    staff+=tickline(y-bar-wobble,.00048);
 }
 c=mix(c,charcoal,.34*sat(staff)*window);
 float rule=ty-y;
 float grid=abs(fract(x*4.+.5)-.5);
 float major=abs(fract(x+.5)-.5);
 float sm=abs(fract(x*2.+.5)-.5);
 float tick=.009+.01*S(.12,.01,sm)+.017*S(.12,.01,major);
 float line=tickline(grid,2.*AX/gap)*S(tick+.001,tick-.001,abs(rule));
 c=mix(c,charcoal,.62*line*window);
 float pr=32.5+(.625*clamp(x,0.,4.));
 float amp=audioLevel(pr);
 float osc=(.015+.023*amp)*sin(x*42.+.25*t)*sin(x*PI)*cos(x*5.);
 float old=1.-S(31.6,32.95,t);
 vec2 z=vec2(p.x,y-.004);
 float g=0.;
 for(int n=0;n<9;n++){
    float f=float(n)/9.;
    float L=.035*sin(5.*x+2.*t+2.*f)+sin(8.*x-t*3.)*.012+.093*osc*12.;
    g+=.29*gauss((y-L-.079*(f-.5))/.002);
 }
 c=mix(c,charcoal,sat(g*old*window));
 float phase=x-offset;
 float phraseTime=measure<4.?measure:measure-8.;
 float tail=1.-S(34.87,35.6,t)+S(37.32,37.71,t);
 float pathY=pitch(phase)+.0031*sin(phase*42.)+.035*osc;
 float path=tickline(y-pathY,.00106)*S(-.16,.0,phase)*S(3.75,3.25,phase)*S(.05,0.,phase-phraseTime)*tail;
 c=mix(c,red,.74*path);
 for(int i=0;i<4;i++){
    float j=float(i);
    float X=(x-j)*gap;
    float rel=t-(32.5+.625*j);
    float m1=gauss(rel*9.)+gauss((rel-2.5)*9.)+gauss((rel-5.)*9.);
    float line2=tickline(X,.00062)*S(.163,.146,abs(y))*k;
    c=mix(c,charcoal,(.23+.44*m1)*line2);
    vec2 z=vec2(X,y-ty);
    c=mix(c,charcoal,tickDisc(length(z),.0053+.009*m1));
    float born=S(31.32+.133*j,32.25+.08*j,t);
    float rr=rel-5.-.3125;
    float m2=gauss(rel*7.6)+gauss(rr*7.6);
    float yy=pitch(j);
    vec2 u=vec2(X-offset*gap,y-yy);
    vec2 dotQ=rot(-.4)*u;
    dotQ.y*=1.23;
    float nd=length(dotQ);
    float rad=(.0131+.006*m2)*born;
    if(born>.001){
       float prev=tickDisc(length(vec2(X,y-yy)),.011)*S(35.,36.,t);
       c=mix(c,charcoal,.193*prev);
       float ac=gauss((length(u)-.022-.089*(1.-m2))*460.)*m2;
       c=mix(c,red,.5*ac);
       c=mix(c,mix(charcoal,red,S(34.53,35.4,t)*.89+.11*m2),tickDisc(nd,rad));
       c=mix(c,desk,.85*S(.0,.04,-rr)*S(34.85,35.25,t)*tickDisc(nd,rad*.69));
    }
 }
 float run=(t-32.5)/.625;
 float pos=mod(run,4.);
 float needle=(x-pos)*gap;
 float head=tickline(needle,.00088)*S(.174,.157,abs(y))*S(.0,.22,pos)*S(3.999,3.7,pos);
 c=mix(c,red,.61*head*S(32.41,32.65,t)*window);
 color=vec4(c,1.);
}
