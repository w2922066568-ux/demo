import * as T from 'three'
import {shop} from './shop.js'
import {surface} from './geometry.js'
import {BUBBLES} from './catalog.js'
import {TAU} from './face.js'
import {rgb} from './materials.js'

const rubbers=[
  ['#51a394','#34796e','#ff6929'],
  ['#c2cbd1','#8c9aa7','#f35e29'],
  ['#484a50','#303037','#d59648']
]
function dome(){
  const xyz=[],nrm=[],indices=[],detail=[]
  const N=76,L=25
  const rAt=j=>Math.max(.0001,.237*Math.cos(j/L*Math.PI/2))
  for(let j=0;j<=L;j++)for(let i=0;i<N;i++){
    const r=rAt(j), a=i*TAU/N
    xyz.push(Math.sin(a)*r,0,-Math.cos(a)*r)
    nrm.push(0,1,0)
    detail.push(r/.237,0,0)
    if(j===L)continue
    const ix=j*N+i,next=j*N+(i+1)%N
    indices.push(ix,ix+N,next,ix+N,next+N,next)
  }
  const g=surface(xyz,nrm,detail,indices)
  const p=g.getAttribute('position')
  let prev=-2
  function set(state){
    if(Math.abs(state-prev)<.00005)return
    prev=state
    for(let j=0;j<=L;j++){
      const v=j/L, r=Math.cos(v*Math.PI/2)
      const amp=.15-state*.235
      const buckle=.087*Math.exp(-((r-.75)**2)/.045)*Math.sin(Math.PI*state)
      const y=.326+amp*Math.pow(Math.max(0,1-r*r),.73)-buckle*.52
      for(let i=0;i<N;i++)p.setY(j*N+i,y)
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
  set(0)
  return {g,set}
}
const siliconeV=/*glsl*/`
attribute vec3 detail;
varying vec3 normalW,world,info,local;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 normalW=mat3(modelMatrix)*normal;
 world=p.xyz;
 info=detail;
 local=position;
 gl_Position=projectionMatrix*viewMatrix*p;
}
`
const siliconeF=/*glsl*/`
varying vec3 normalW,world,info,local;
uniform vec3 tint;
uniform float dipped;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec3 p){
 vec3 a=fract(p*vec3(.1031,.11369,.13787));
 a+=dot(a,a.yzx+19.19);
 return fract((a.x+a.y)*a.z);
}
void main(){
 float r=info.x;
 vec3 n=normalize(normalW), v=normalize(cameraPosition-world);
 vec3 L=normalize(vec3(-.63,1.,-.7)), fill=normalize(vec3(.55,.1,.84));
 float nx=sat(dot(n,v));
 float edge=pow(1.-nx,2.);
 float light=dot(n,L);
 float rough=hash(floor(local*1380.))-.5;
 vec3 c=tint*(.53+.56*sat(light*.88+.18)+.17*sat(dot(n,fill))-.039*world.x);
 c+=vec3(.092,.1,.118)*edge;
 float spec=sat(dot(n,normalize(v+L)));
 c+=vec3(1.,.99,.94)*(.099*pow(spec,13.)+.095*pow(spec,61.));
 c+=vec3(.052,.052,.068)*pow(sat(dot(n,normalize(v+fill))),25.);
 c*=1.-.32*smoothstep(.89,1.,r);
 c*=1.-.39*sat(dipped)*(.43+.57*sat(.5-.5*light));
 c+=vec3(.023*rough);
 gl_FragColor=vec4(c,1.);
}
`
export function buildPop(root){
  const {group,box,turn,drum,footprint,shadow,part,M,screw,finish}=shop(root)
  footprint(2.162,2.162,.224,true)
  box(root,2.05,2.05,.072,.217,.023,M.rubber,0,.008,0,true)
  box(root,2.166,2.166,.091,.228,.036,M.satin,0,.058,0,true)
  box(root,2.167,2.167,.022,.229,.009,M.trim,0,.14,0,true)
  box(root,2.152,2.152,.021,.226,.009,M.dark,0,.155,0,true)
  box(root,2.17,2.17,.049,.224,.019,M.satin,0,.165,0,true)
  box(root,2.092,2.092,.015,.223,.006,M.grip,0,.205,0,true)
  for(let i=0;i<6;i++){
    const a=(i+.5)*TAU/6
    screw(root,.776*Math.sin(a),.221,-.776*Math.cos(a),.76,a+.14)
  }
  const caps=BUBBLES.map(([x,z],i)=>{
    const base=group(root,x,0,z)
    shadow(base,.631,.631,.315,.061,.65,.007,.222,.022)
    turn(base,[[.285,.217,.62],[.294,.228],[.295,.247],[.289,.253],[.235,.253,.62],[.231,.219,.51]],M.carbon,0,0,0,88)
    turn(base,[[.294,.238,.89],[.293,.257],[.287,.271],[.279,.28],[.262,.286],[.249,.282],[.238,.273,.65],[.232,.226,.24]],M.body)
    turn(base,[[.278,.276,.86],[.273,.283],[.266,.287],[.253,.29],[.244,.285,.94],[.238,.277,.71]],i===0?M.trim:M.grip)
    turn(base,[[.255,.282,.74],[.25,.304],[.244,.319],[.237,.326],[.231,.324,.75],[.228,.294,.45]],i===0?M.redDark:M.dark)
    const mat=new T.ShaderMaterial({vertexShader:siliconeV,fragmentShader:siliconeF,
      uniforms:{tint:{value:rgb('#dc7843')},dipped:{value:0}},side:T.DoubleSide})
    const bubble=dome()
    part(base,bubble.g,mat)
    return {mat,bubble}
  })
  function skin(idx){
    finish(idx)
    for(const [i,{mat}] of caps.entries()){
      mat.uniforms.tint.value.copy(rgb(rubbers[idx][i===0?2:i%2]))
    }
  }
  return {finish:skin,update(frame){
    for(let i=0;i<7;i++){
      const v=frame.caps[i]
      caps[i].bubble.set(v)
      caps[i].mat.uniforms.dipped.value=v
    }
  }}
}

