uniform sampler2D oldFrame,newFrame;
uniform float k;
uniform int which;
vec3 sampleShot(sampler2D frm,vec2 at,float soft){
 if(soft<.7)return texture(frm,at).rgb;
 vec3 sum=texture(frm,at).rgb;
 float phi=0.;
 for(int i=0;i<16;i++){
   phi+=2.39996;
   vec2 e=vec2(cos(phi),sin(phi))*sqrt((float(i)+.5)/16.);
   sum+=texture(frm,at+e*soft/res).rgb;
 }
 return sum/17.;
}
void main(){
 float w=S(.0,1.,k);
 vec2 p=POS;
 vec2 aspect=vec2(min(res.x,res.y))/res;
 vec2 a=uv,b=uv;
 float v=4.*w*(1.-w);
 float blend=0.,rough=0.;
 float mist=fbm(p*6.+vec2(w*.09,k*.17))-.515;
 float halo=0.;
 vec3 amb=vec3(1.,.73,.41);
 float fall=.0;
 if(which==0){
    float d=.5+abs(p.y-.075)*.49-.13+mist*.34+.091*p.x-w;
    blend=S(.27,-.26,d);
    halo=.27*gauss(d*5.7);
    rough=9.;
    amb=vec3(.88,.924,1.);
 }else if(which==1){
    float d=(length(p+vec2(.21,.96))-.17)*.49+.095*mist+.04*p.x-w;
    d=mix(.5-w,d,.73);
    blend=S(.184,-.142,d);
    rough=6.;
    halo=.113*gauss(d*8.1);
    amb=vec3(.88,.913,.917);
 }else if(which==2){
    float d=.51+.33*p.x+.31*p.y-.12*cos(3.*p.x)-w+mist*.133;
    blend=S(.24,-.24,d);
    halo=.08*gauss(d*7.);
    rough=10.;
 }else if(which==3){
    float d=.52+.36*p.x-.06*p.y+.136*mist-w;
    blend=S(.178,-.195,d);
    amb=vec3(1.,.49,.144);
    halo=.43*gauss(d*6.);
    rough=7.5;
 }else if(which==4){
    float d=.57+.193*p.x-.25*p.y+.223*mist-w;
    blend=S(.312,-.29,d);
    halo=.29*gauss(d*5.7);
    rough=10.;
 }else{
    float d=.52-.104*p.x-.336*p.y+.178*mist-w;
    blend=S(.23,-.23,d);
    halo=.157*gauss(d*6.);
    rough=6.;
 }
 blend=mix(w,blend,S(.0,.24,w)*S(1.,.76,w));
 float mult=v*v*rough*min(res.x,res.y)/1080.;
 vec3 first=sampleShot(oldFrame,a,mult*blend);
 vec3 second=sampleShot(newFrame,b,mult*(1.-blend));
 vec3 rgb=mix(first,second,blend);
 rgb+=v*halo*amb*(1.-.7*rgb);
 color=vec4(rgb,1.);
}
