vec3 prism(float t){return .52+.48*cos(TAU*(vec3(.08,.39,.71)+t));}
float energy(float idx){return textureLod(spec,vec2(sat(idx),beat/128.),0.).r;}
void main(){
 float b=beat; float t=.46875*b;
 float i=float(gl_InstanceID);
 float j=float(gl_VertexID);
 float v=i/max(1.,float(rows-1)),u=j/max(1.,float(cols-1));
 vec2 H=hash22(vec2(i,j)+.25),A=hash22(vec2(j+.4,i+380.)),G=hash22(vec2(i+4.24,12.2));
 float L=hash12(vec2(3.*j,i+.62));
 float scale=min(res.x,res.y);
 bool V=res.y>res.x;
 vec3 blue=vec3(.07,.39,1.);
 vec3 ice=vec3(.49,.88,1.16);
 vec3 hot=vec3(1.24,.285,.071);
 vec3 pink=vec3(.97,.193,.71);
 float k=kick;
 vec2 p=vec2(0.);
 float point=2.,amp=1.;
 m=mode;
 col=ice;
 if(mode==10){
   float z=fract(A.x+.087*b);
   float d=(.034+z*z*1.13)*(.47+H.y*.6);
   float a=H.x*TAU+.08*b;
   vec2 q=vec2(cos(a)*1.7,.28*sin(a)-.076)*d;
   q.y+=.17*(L-.5)*pow(z,.6)+.029*sin(q.x*13.+t*2.+A.y*7.)*z;
   p=q-vec2(0.,mix(.065,.203,S(4.,5.35,b)));
   point=1.+4.*pow(L,7.)+2.*S(6.,8.,b);
   col=mix(blue,ice,H.x)*(.04+.36*pow(A.y,4.))*S(1.,.76,z)*S(0.,.41,z);
   col*=.71+.29*sin(t*4.+L*17.);
 }else if(mode==11){
   float a=H.x*TAU+t*.24+L*.14;
   float w=.035*(A.x-.5)+.029*sin(a*3.+A.y*t*.27);
   float r=.382+w+.12*pow(H.y,18.)+.038*k;
   vec2 offset=V?vec2(0.,.15):vec2(.315,0.);
   vec3 q=vec3(r*cos(a),r*sin(a),0.);
   q.yz=rot(.46+.45*sin(.76*b))*q.yz;
   q.xy=rot(.45*t)*q.xy;
   p=offset+q.xy/(1.+q.z*.63);
   point=1.25+2.5*pow(A.y,8.);
   col=mix(blue,ice,L)*(.035+.42*pow(L,12.))*S(8.,10.2,b)*S(16.,14.5,b);
 }else if(mode==1||mode==12){
   float x=(u-.5)*2.84;
   float e=b-16.;
   float build=S(16.42,21.,b);
   float z=(v-.5)*2.65;
   if(mode==12){x+=(H.x-.5)*.02;z+=(H.y-.5)*.026;}
   z*=.22+.78*build;
   float h=.105*sin(6.2*x+4.8*z+t*2.1)+.061*sin(12.*x-7.*z-t*1.7)+.032*cos(19.*z+8.*x+4.*t)+.017*sin(31.*x+13.*z-t);
   float d=1.12-.45*z;
   float y=mix(.06*sin(11.*x-t*3.),h,build);
   y+=.019*k*sin(10.*x+z*8.+t);
   p=vec2(x,(y-.056-.21*z*build))/d;
   p.y+=mix(-.13,-.05,build);
   p=rot((.06*sin(e)-.09)*build)*p;
   float alpha=S(-1.,-.04,(e-.25)*.64-u*1.37-abs(2.*v-1.)*2.);
   float light=pow(sat(.5+h*2.2),3.);
   col=mix(blue,ice,light+G.y*.12);
   if(mode==1){
     col*=(.094+.41*light+.061*G.x+.23*step(.935,G.y))*mix(.26,1.,build);
     col+=vec3(.22,.48,.98)*gauss((v-.5)*100.)*.58;
   }else{
     point=1.46+(1.+L*2.)/d;
     p.y+=.071*pow(A.y,16.);
     col*=.074+pow(A.x,12.);
   }
   col*=alpha*S(24.76,23.5,b)*S(1.,.82,abs(2.*v-1.));
 }else if(mode==2||mode==13||mode==3){
   float e=b-32.;
   float reverb=S(38.4,40.,b);
   float a=TAU*(mode==3?v:u);
   float f=.5+.5*sin(3.*a+t);
   float r=.295+(.118+.07*k)*v+.035*cos(a*5.-t*3.+v*2.)+.038*sin(a*2.+t*1.3+v);
   r+=reverb*.08*sin(6.*a+t*3.7-3.*v)+.014*cos(12.*a-v*6.+t);
   float z=.038*sin(a*6.+t*1.6+v*6.)+.054*cos(a*3.-t);
   vec3 pos=vec3(cos(a)*r,sin(a)*r,z);
   pos.xz=rot(.61*sin(e*.61))*pos.xz;
   pos.xy=rot(.33*e)*pos.xy;
   p=pos.xy/(1.+pos.z*.91);
   float specCol=energy(abs(2.*v-1.));
   col=mix(blue,pink,.5+.5*cos(2.*a+t*.86+v*2.));
   col=mix(col,ice,.15+G.y*.35);
   if(mode==2){
     col*=(.026+.026*G.y+.054*pow(f,5.))*(.24+.81*reverb);
     if(gl_InstanceID==0||gl_InstanceID==93)col+=ice*.33;
   }else if(mode==3){
     a+=.13*t;
     float l=.055*specCol+.021*k;
     r=.423+u*(.007+l*(1.+1.3*reverb));
     p=vec2(cos(a),sin(a))*r*(1.+.022*k);
     col=mix(ice,pink,.52+.48*cos(a*4.))*mix(.087,.68,specCol)*S(34.,36.,b);
   }else{
     p*=1.+(.22+.43*reverb)*pow(L,4.);
     p+=(H-.5)*(.006+.035*L);
     point=1.4+3.*pow(A.x,9.);
     col*=.043+.28*pow(A.y,7.);
   }
   col*=S(32.,34.,b);
 }else if(mode==4||mode==14){
   float e=b-48.;
   float phase=mod(i,3.);
   float w=(floor(i/3.)*3./float(rows));
   float x=(u-.5)*2.65;
   if(mode==14)x+=(A.x-.5)*.015;
   float o=e*1.1+phase*1.41;
   float r=.12+.125*sin(x*4.1+o+w);
   vec3 q=vec3(x,.15*sin(5.5*x-o+w*2.)+.19*sin(3.*x+1.15*o+w*.5)+r*(w-.5),.44*cos(x*4.+w*3.+o));
   q.y+=.041*sin(14.*x+3.*o+5.*w)*(.33+.55*k);
   q.xy=rot(.24*sin(.82*e)+.18+.057*phase)*q.xy;
   if(V)q.xy=rot(.74+.41*sin(e*.7))*q.xy;
   p=q.xy/(1.+.68*q.z);
   col=mix(blue,ice,w*.73);
   if(phase==1.)col=mix(vec3(.42,.08,1.),pink,w);
   if(phase==2.)col=mix(pink,vec3(.99,.56,.32),w+.14);
   float l=.5+.5*sin(x*7.+o+w*3.);
   if(mode==4){
      col*=(.061+.019*G.y+.065*l)*(.6+.48*cos(w*3.14-.86));
      if(w<.012||w>.977)col+=ice*.39;
   }else{
      float sd=pow(A.y,6.);
      p+=(H-.5)*(.009+.275*sd);
      point=1.1+4.*pow(L,9.)+sd;
      col*=.13+.63*pow(A.x,8.);
   }
 }else if(mode==5||mode==15){
   float e=b-56.;
   float a=u*TAU;
   float jolt=.027*cos(e*2.28);
   float r=.164+(.39+jolt)*v+.11*v*sin(a*7.+v*4.+t*1.6)+.068*sin(a*3.+t-5.*v);
   float z=.22*sin(a*5.+t*2.+v*4.)*v;
   vec3 q=vec3(r*cos(a),r*sin(a),z);
   q.xz=rot(.36*cos(t))*q.xz;
   q.xy=rot(.39*e)*q.xy;
   p=q.xy/(1.+q.z*.94);
   col=mix(hot,pink,.5+.5*sin(2.*a-v*5.+t));
   col=mix(col,ice,G.y*.69);
   if(mode==5){
      col*=(.025+.044*G.y)*S(1.,.64,v);
   }else{
      float f=fract(A.y+e*.41);
      p*=(1.+f*f*.72+.11*k);
      p+=(H-.5)*.09;
      point=1.1+4.*pow(L,9.)+2.*pow(f,7.);
      col*=.24*S(1.,.76,f)*(.15+pow(A.x,3.));
   }
 }else if(mode==6||mode==7||mode==16){
   float e=b-72.;
   float accel=S(77.,86.4,b);
   float closing=1.-S(86.05,87.,b);
   float travel=.096*e+1.08*accel;
   bool wire=mode==6;
   float a=wire?u*TAU:(mode==7?G.y*TAU:H.x*TAU);
   float z=fract((wire?v:(mode==7?G.x:A.y))+travel);
   if(mode==7)z+=.054*(u-.5)*(.34+accel);
   float d=(.099+.034*sin(e*1.49))/(1.05-z);
   float m=sin(5.*a+e+12.*z);
   float r=d*(1.+.17*m+.21*sin(3.*a-e*.3-4.*z)+.034*k);
   if(!wire)r*=mode==7?(.37+.89*hash12(G*92.)):(.48+1.1*L);
   a+=e*.21+1.92*z+.61*sin(e*.52);
   vec2 center=vec2(.035*sin(.72*e+z*4.),.038*cos(.87*e-z*4.))*(1.-z);
   p=(center+r*vec2(cos(a),sin(a)))*closing;
   float hue=.54+.46*cos(2.*a+z*11.+e);
   col=mix(blue,ice,hue*G.y);
   col=mix(col,mix(hot,vec3(1.1,.69,.37),hue),S(77.,86.,b)*(.58+.42*sin(a*3.-z*7.+e)));
   float alpha=S(.0,.43,z)*S(1.,.97,z);
   if(wire){
     col*=(.008+.041*pow(G.y,7.)+.13*step(.976,G.x)+.058*k)*(.4+.6*hue);
   }else if(mode==7){
     col*=.5*u*(.18+.61*G.y);
   }else{
     point=1.12+2.4*pow(A.x,7.)+z*z;
     col*=.24+.26*pow(A.x,4.);
   }
   col*=alpha*closing*S(72.,72.85,b);
 }else if(mode==17||mode==18){
   bool dawn=b<96.;
   float e=dawn?b-88.:b-104.;
   float h=fract(L+.18*e);
   float start=(dawn?.0:-.17+.17*S(0.,8.,e));
   float orb=dawn?(-.032+.13*S(0.,8.,e)):(.26-.196*S(0.,8.,e));
   float a=TAU*H.x;
   float r=.04+pow(A.x,1.6)*.87;
   if(mode==17){
     float y=-.25*A.y+orb*H.y+h*h*(.32+.76*H.y);
     p=vec2(start+r*cos(a)+h*.18*sin(3.*a+e*.57+h*5.),y);
     point=1.2+3.*pow(H.y,5.);
     col=mix(ice,vec3(1.24,.8,.31),A.x)*(.02+.56*pow(A.y,9.))*S(0.,.28,h)*S(1.,.6,h);
   }else{
     float w=mod(i,3.);
     float R=fract(G.x+.151*e);
     float m=fract(u+.2*e+G.y);
     float streak=.021*(1.-m)+.003;
     float x=(A.x-.5)*streak*7.;
     float y=m*m*(V?1.5:.92)-.25-.27*G.x;
     p=vec2(start+(w-1.)*.2+.11*G.y+.26*sin(4.*m+w*2.+.65*e)+x,y+.04*(H.x-.5));
     point=1.37+3.1*pow(L,7.);
     col=mix(ice,vec3(1.,.53,.21),G.x)*(.042+.187*pow(A.y,5.))*S(.1,.44,m)*S(1.,.81,m);
   }
   col*=dawn?S(89.,95.,b):S(104.,108.,b);
 }else if(mode==19){
   float e=b-112.;
   float r=pow(u,.71)*1.15;
   float f=pow(G.y,1.6);
   float a=mod(i,4.)*1.571+4.6*log(.23+r)+.23*e+(G.x-.5)*.63+(H.x-.5)*f;
   float collapse=S(117.,119.94,b);
   vec3 q=vec3(cos(a)*r,sin(a)*r,(A.y-.5)*(.008+.29*f));
   q.yz=rot(.97+.31*S(112.,117.,b))*q.yz;
   q.xy=rot(.38-.088*e)*q.xy;
   p=q.xy/(1.+q.z*.59);
   p=rot(1.59*collapse)*p*(1.-.98*collapse);
   p.y+=.208;
   point=1.26+3.6*pow(L,9.);
   col=mix(blue,ice,A.x);
   col=mix(col,hot,pow(G.y,5.));
   col*=(.027+.196*pow(H.y,6.))*S(1.15,.56,r)*(1.-.92*collapse);
 }
 if(mode==19){col*=7.8;point*=1.63;}
 if(mode==17){col*=3.4;point*=1.23;}
 if(mode==18){col*=5.5;point*=1.52;}
 if(mode==10||mode==11){col*=3.45;point*=1.42;}
 if(mode==1||mode==12){col*=1.65*S(V?.316:.187,V?.08:-.02,p.y);col*=1.-.89*S(.28,.372,-p.y)*S(.1,.35,p.x);if(V)col*=S(-.48,-.34,p.y);}
 if(mode==2||mode==3||mode==13)col*=1.7;
 if(mode==4||mode==14)col*=2.14*(1.-.87*S(V?.34:.147,V?.46:.281,abs(p.y))*S(.08,.28,abs(p.x)));
 if(mode==5||mode==15)col*=3.12;
 if(mode==6)col*=4.65*S(1.1,.8,length(p));
 if(mode==7)col*=2.6;
 float sz=max(scale/1080.,.001);
 if(mode>=10){
   point*=sz;
   gl_PointSize=max(1.,point);
   col*=min(1.,point*point);
 }else{
   gl_PointSize=1.;
   col*=sz;
 }
 gl_Position=vec4(2.*p*scale/res,0.,1.);
}
