// Astra's four-point glyph, mercury drop and nacre
int kind;
float U,K,T,petal;
mat3 R;
vec3 tx(vec3 p){return R*p;}
float shape(vec3 w){
 vec3 p=tx(w);
 if(kind==0){
   vec2 d=abs(p.xy);
   d=sqrt(d*d+.00066);
   float L=1.162-length(vec2(1.14)-min(d,1.14));
   float z=p.z+.153*sin(2.6*p.x)*sin(2.6*p.y);
   return length(vec2(max(0.,L+.233),z*1.09))-.236;
 }
 if(kind==1){
   float m=length(p);
   float h=.45+.55*sin(2.*T);
   vec3 q=p/m;
   float amp=.009+.038*S(.0,6.,U)+.044*S(7.,8.,U)+.046*K;
   float wave=sin(4.2*q.x+.55*sin(q.z*4.-T)+T)*sin(4.8*q.y+T*1.07)*sin(5.2*q.z+T*.4);
   float wave2=sin(q.z*16.-3.*T+2.3*q.x)*cos(q.x*9.+T+q.y*8.)*cos(q.y*7.-T);
   float A=m-.74+amp*(1.51*wave+.48*wave2);
   return A;
 }
 float a=atan(p.y,p.x);
 float r=length(p.xy);
 float h=a*7.+5.*r+3.*p.z-1.08*T;
 float z=p.z-.155*sin(h)*r;
 float f=.51+r*.21*cos(h)+.086*cos(h*2.+T*.5);
 return length(vec2(r-f,z))-.138-.051*cos(h+T);
}
vec3 normalAt(vec3 p){
 vec2 d=vec2(.0012,0.);
 return normalize(vec3(shape(p+d.xyy)-shape(p-d.xyy),shape(p+d.yxy)-shape(p-d.yxy),shape(p+d.yyx)-shape(p-d.yyx)));
}
vec3 thinfilm(float x){return .5+.5*cos(TAU*(x+vec3(.04,.34,.69)));}
float bar(float d,float width,float edge){return S(width+edge,width-edge,abs(d));}
vec3 studio(vec3 q,float phi){
 q.yz=rot(.54+T*.41)*q.yz;
 q.xy=rot(.51*sin(T*.77)+.25)*q.xy;
 float k=q.y+.22*q.x*q.x-.19*q.z;
 float v=dot(q,vec3(.72,.32,-.58));
 float o=q.x+.5*q.z;
 vec3 blue=vec3(.019,.117,.77),rose=vec3(.77,.172,.426);
 if(kind==2){blue=vec3(.5,.019,.17);rose=vec3(.96,.36,.07);}
 vec3 col=vec3(.009,.019,.056);
 col+=blue*pow(.5+.5*q.x,2.)*(1.5-.62*k);
 col+=rose*gauss(3.39*(v-.38))*gauss(1.1*(q.z-.7));
 col+=vec3(.23,.71,1.14)*gauss((k-.47)*4.1);
 col+=vec3(1.11,1.17,1.38)*bar(k-.58,.083,.014)*S(-.61,.61,q.z+.23);
 col+=vec3(.39,.56,.86)*bar(k-.69,.009,.007);
 col+=vec3(1.3,1.04,.9)*bar(v-.063,.062,.007)*S(-.25,.4,-q.z);
 col+=vec3(.78,.87,.95)*gauss((k+.57)*17.)*S(-.26,.4,q.x);
 col+=vec3(1.,.98,.85)*gauss((o-.19)*27.);
 col+=vec3(.68,.75,1.)*S(-.64,-.99,q.y);
 col+=vec3(1.,.91,.91)*bar(o+.8,.09,.023)*S(.05,.36,-q.y);
 col*=.81+.28*q.z;
 col+=.21*thinfilm(phi+.16*k)*gauss(4.6*(v+.8));
 return col;
}
vec3 enamel(vec3 p,vec3 rd,vec3 n){
 float NoV=abs(dot(n,rd));
 float f=pow(1.-NoV,3.);
 vec3 r=reflect(rd,n);
 float film=.47*NoV+.18*T-.17*dot(p,vec3(.2,.7,.8));
 vec3 outside=studio(r,film);
 vec3 a=refract(rd,n,.62);
 vec3 back=tx(p+.34*a);
 vec3 bn=normalize(vec3(-n.x,-n.y,n.z)+back*.63);
 vec3 ir=reflect(a,bn);
 vec3 glass=studio(ir,film+.36);
 vec3 pigment=thinfilm(film+.065*sin(r.y*4.+r.z));
 vec3 c=outside*(.57+.34*f+.14*pigment);
 c+=glass*(1.-f)*(.12+.26*pigment);
 c+=pow(1.-NoV,1.6)*(.16+.28*thinfilm(film+.46));
 float edge=dot(n,normalize(vec3(.54,.71,.31)));
 c+=vec3(1.,.93,.83)*pow(max(0.,edge),82.)*.98;
 float beam=abs(dot(r,normalize(vec3(.57,-.5,.79))));
 c+=vec3(.5,.69,1.)*pow(beam,130.)*1.91;
 c+=.15*pow(max(pigment,0.),vec3(2.))*(.19+f);
 if(kind==0){
   vec3 local=tx(p);
   float z=min(abs(local.x),abs(local.y));
   c+=vec3(.49,.71,1.)*gauss(515.*z)*.39;
   c+=vec3(.24,.26,.35)*exp(-10.*z);
   c+=vec3(.072,.1,.25)*gauss(length(local.xy)*4.);
   c+=.19*thinfilm(film+.27)*pow(NoV,5.); c*=.69;
 }
 return c;
}
void main(){
 float b=beat;
 bool V=res.y>res.x;
 bool end=b>=120.;
 kind=(b<16.||end)?0:b<48.?1:2;
 K=kick;
 vec2 center=vec2(0.);
 vec2 xy=(uv-.5)*res/min(res.x,res.y);
 float scale=1.,az=0.,el=0.,tilt=0.;
 if(kind==0){
   U=end?b-120.:b-8.;
   T=U*.66;
   float inA=1.-expo(U/2.63),outA=end?0.:sq(S(14.5,16.,b));
   center=end?vec2(0.,V?.192:.128):(V?vec2(0.,.15):vec2(.315,.0));
   center*=1.-inA-outA;
   scale=(end?.143:.369)*(1.+.018*K+2.27*inA+3.9*outA);
   az=(end?.18:.32)*sin(.6*U)-3.41*inA+4.25*outA;
   el=.23*cos(.41*U)+.46*inA;
   tilt=.034+.094*sin(.8*U)-.91*inA+1.4*outA;
 }else if(kind==1){
   U=b-32.;T=U*.91;
   float rise=expo(U/2.3);
   float acid=S(7.2,8.,U);
   scale=mix(.76,.286,rise)+.035*K+.017*cos(U*1.56)+.028*acid;
   scale+=.41*sq(S(14.8,16.,U))+.19*sq(S(7.1,8.,U))*S(9.35,8.,U);
   az=.25+.4*sin(U*.63)+.8*acid;
   el=.24*U;
   tilt=U*.17;
 }else{
   U=b-56.;T=U;
   scale=.388+.018*K+.32*(1.-expo(U*.48))+.6*sq(S(6.6,8.,U));
   az=.51*sin(U*.78);el=.67*cos(.4*U)+1.25*sq(S(6.5,8.,U));
   tilt=.22*U+.07*K;
 }
 vec2 q=(xy-center)/scale;
 if(length(q)>1.17)discard;
 R=mat3(1.);
 R[0].xy=rot(tilt)[0];R[1].xy=rot(tilt)[1];
 R=mat3(cos(az),0.,sin(az),0.,1.,0.,-sin(az),0.,cos(az))*R;
 R=mat3(1.,0.,0.,0.,cos(el),sin(el),0.,-sin(el),cos(el))*R;
 vec3 ro=vec3(0.,0.,3.8),rd=normalize(vec3(q,-3.8));
 float m=2.62; vec3 p;
 for(int i=0;i<88;i++){
    p=ro+rd*m;float d=shape(p);
    if(d<.00073)break;
    m+=d*(kind==0?.9:(kind==1?.59:.43));
    if(m>5.)discard;
 }
 if(shape(p)>.003)discard;
 vec3 n=normalAt(p);
 vec3 rgb=enamel(p,rd,n);
 color=vec4(rgb,1.);
}
