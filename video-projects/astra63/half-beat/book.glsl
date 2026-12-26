uniform int scene;
vec3 printPhoto(vec3 floorCol, vec2 x, float watts, float shadow, sampler2D pic, bool back){
 // A gently curled fibre print and its projected contact shadow.
 float bend=pow(sat(abs(x.x)*1.32),3.)*(.029-.017*x.y);
 vec2 halfFrame=vec2(.779,.529);
 float sh=box2(x+vec2(-.009-bend,.018+bend),halfFrame);
 float farsh=box2(x+vec2(-.03,.055),halfFrame);
 float diff=.014+.64*bend;
 vec3 c=floorCol*(1.-.33*S(.065,-.06,farsh))*(1.-.34*S(diff,-diff-.015,sh));
 x.y+=.009*x.x*x.x;
 float d=box2(x,halfFrame);
 c*=1.-.26*exp(-abs(d)*78.);
 float aa=.86*fwidth(x.y);
 if(d<aa){
    vec3 mat=vec3(1.,.969,.907);
    float inPhoto=S(aa,-aa,box2(x,vec2(.75,.5)));
    float depth=back?2.1:clamp(.14+abs(x.y+.06)*1.05-watts*.72,.0,2.);
    vec2 tex=vec2(x.x/1.5,-x.y)+.5;
    vec3 emulsion=texture(pic,tex,depth).rgb;
    mat=mix(mat,emulsion,inPhoto);
    mat=daylight(mat,.73*shadow);
    mat+=vec3(.084,.073,.063)*(.6+1.1*bend)*gauss((x.x-x.y*.56-.64+.056*t)*3.)*(1.-watts);
    mat+=vec3(.078,.059,.039)*(textureLod(noiseTex,x*1.65,0.).r-.5)*(1.-watts);
    float edge=S(.005,0.,abs(d));
    mat-=.116*edge;
    c=mix(c,mat,S(aa,-aa,d));
 }
 return c;
}
void main(){
 vec2 p=POS;
 if(scene==6){
    float clock=t-55.;
    vec3 card=paper(p*.97+clock*.003);
    card=daylight(card,shade(p*1.06+vec2(.1,.05),clock+10.)*.8);
    // The four-note motif returns above the logotype, shifted by half a beat.
    vec2 note=p-vec2(0.,V?.435:.349);
    float span=V?.056:.045;
    note.x+=span*1.64;
    float enter=S(55.18,55.95,t);
    for(int i=0;i<4;i++){
       float onset=55.36+.21*float(i);
       float move=S(onset,onset+.75,t);
       vec2 pt=note-vec2(float(i)*span,(i==0?-.014:i==2?.013:0.));
       float halo=length(pt-vec2(.36*span*move,0.));
       float r=V?.01:.008;
       float l=S(r+AX,r-AX,halo);
       card=mix(card,vec3(.77,.22,.119),l*enter);
       pt+=vec2(.1*span,0.);
       float prev=S(r+AX,r-AX,length(pt));
       card=mix(card,vec3(.151,.192,.181),prev*.68*enter);
    }
    color=vec4(card,1.);return;
 }
 float m=S(3.95,6.47,t);
 float n=S(9.06,12.02,t);
 float z=1.-pow(1.-S(-.35,1.53,t),2.);
 vec2 center=mix(V?vec2(.0,.315):vec2(.346,-.003),V?vec2(0.,.167):vec2(0.,.107),m);
 float h=(V?.486:.506)+.029*(t/5.)+.018*z;
 h=mix(h,V?.727:.53,m);
 h+=.027*S(5.9,8.9,t);
 h*=exp((V?1.44:1.29)*n);
 center=mix(center,vec2(0.,.08-.083*h),n);
 float angle=mix(V?-.071:.079,V?.019:-.022,m)+.018*sin(.73*t);
 angle=mix(angle,.009,n);
 float dx=(1.-m)*.03;
 vec2 q=rot(-angle)*(p-center);
 float tilt=(1.-n)*(.19+.057*sin(.8*t));
 vec3 ray=vec3(q/2.92,-1.);
 vec3 up=vec3(0.,cos(tilt),sin(tilt));
 vec3 norm=vec3(0.,-sin(tilt),cos(tilt));
 float lambda=dot(norm,vec3(0.,0.,-2.92))/dot(norm,ray);
 vec3 world=ray*lambda+vec3(0.,0.,2.92);
 vec2 x=vec2(world.x,dot(world,up))/h;
 vec2 desk=(p-center)/h*.61+vec2(.29,.036);
 float L=shade(desk, t)*(1.-n);
 vec3 c=daylight(paper(desk),L);
 c=printPhoto(c,rot(-.13)*x+vec2(.008,.029),n,L,carry,true);
 c=printPhoto(c,rot(.077)*x+vec2(-.024,.009),n,L,whistle,true);
 c=printPhoto(c,x,n,L,photo,false);
 color=vec4(c,1.);
}
