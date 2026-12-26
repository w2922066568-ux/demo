void main(){
 float b=beat;
 vec2 p=(uv-.5)*res/min(res.x,res.y);
 int shot=b<32.?0:(b<96.?1:2);
 float t=(b-(shot==0?24.:(shot==1?88.:104.)))*.46875;
 float u=S(0.,3.75,t);
 vec2 orb=shot==0?vec2(0.,.062+.081*u):shot==1?vec2(0.,-.032+.13*u):vec2(-.17+.17*u,.26-.196*u);
 float rad=shot==0?.179:shot==1?.176+.025*u:.143+.07*u;
 if(shot==0)p=(p-orb)*(1.-.87*sq(S(30.1,32.,b)))+orb;
 vec3 c=sea(p,t,shot);
 if(shot==0){
   c*=.85;
   c+=flare(p-orb-vec2(cos(2.7-u*1.3),sin(2.7-u*1.3))*rad,.197)*(.61+.24*kick);
   c*=1.-.55*S(.15,.32,-p.y)*S(31.,30.,b);
 }else if(shot==1){
   c*=vec3(.878,.842,.868);
   c=mix(c,cloud(p,t)*.55+stars(p,t),S(94.,96.09,b)*S(-.51,.08,p.y));
 }else{
   float top=S(104.,112.,b);
   float f=top*S(-.4,.4,p.y+top*.23);
   c=mix(c,cloud(p*.93,t)*.54+stars(p,t),f);
   c*=1.-.6*S(110.,112.,b);
   c+=flare(p-orb,.33)*S(108.,111.,b);
 }
 color=vec4(c,1.);
}
