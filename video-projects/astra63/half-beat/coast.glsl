uniform int scene;
void main(){
 vec2 p=POS;
 bool gold=scene==5;
 float u=gold?t-46.71:t-10.06;
 vec3 c=blueSea(p,u,gold?1:0);
 if(!gold){
    float focus=S(12.6,11.,t);
    c=mix(c,vec3(.88,.862,.78),.125*focus);
    // Hold a shadow just behind the subtitles, but leave the horizon untouched.
    c*=1.-.47*S(-.11,-.32,p.y);
    c=mix(c,c*vec3(.67,.8,.92),S(18.,21.,t));
 }else{
    c*=1.-.51*S(-.11,-.33,p.y);
    c=mix(c,c*vec3(1.054,1.,.97),.48);
 }
 color=vec4(c,1.);
}
