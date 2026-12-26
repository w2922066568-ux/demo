import * as T from 'three'
import {infinityOrigin} from './intro.js'
import {TAU,clamp} from '../src/face.js'
import {seed,glow,white,group,circle,gradient,flareStamp,label,LAT} from './drawing.js'
import {s,out,mix,norm,ease,peak,punch,mod} from './score.js'

const rand=seed(47127)
const stars=Array.from({length:448},(_,i)=>({u:rand(),a:rand()*TAU,k:rand(),v:rand(),m:rand(),j:i}))
const rgb=[[117,146,255],[160,97,251],[251,194,255],[255,123,72],[114,215,255],[235,225,255]]
const vertex=/*glsl*/`
varying vec2 st;
varying vec3 nv, view;
void main(){
  st=uv;
  vec4 p=modelViewMatrix*vec4(position,1.);
  view=-p.xyz;
  nv=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*p;
}
`
const glass=/*glsl*/`
varying vec2 st;
varying vec3 nv,view;
uniform float sec;
uniform float boost;
const float TAU=6.28318530718;
float sat(float x){return clamp(x,0.,1.);}
float hash(float n){return fract(sin(n*41.391+7.1)*4813.5413);}
float b(float n,float w){return exp(-n*n/(w*w));}
void main(){
  vec3 n=normalize(nv),v=normalize(view);
  vec3 r=reflect(-v,n);
  float u=st.x,vv=st.y;
  float edge=pow(1.-abs(dot(n,v)),1.66);
  float w=vv+u*3.+.049*cos(TAU*(u*8.-sec*.46))+.036*sin(TAU*(u*13.+sec*.51));
  float fil=fract(w*32.+sec*.67);
  float strand=hash(floor(mod(w*32.+sec*.67,32.)));
  float g=sin(u*TAU*3.+3.*sec+cos(vv*TAU));
  float a=dot(r,normalize(vec3(-.38,.64,1.)));
  float d=dot(r,normalize(vec3(.61,.18,1.)));
  float glint=pow(sat(a),11.)+.44*pow(sat(d),31.);
  float vein=b(fil-.5,.062)*(.26+strand*.33);
  float m=pow(sat(.48+.53*sin(4.*TAU*u+sec*5.9)),6.);
  vec3 violet=vec3(.354,.055,.97);
  vec3 ice=vec3(.18,.59,1.06);
  vec3 tint=mix(violet,ice,.48+.47*g);
  vec3 material=tint*(.31+.29*strand+.32*fil+.59*edge+.58*glint+.32*m);
  material+=vec3(.66,.50,.96)*(edge*.76+glint*.84+vein);
  float line=pow(sat(1.-abs(r.y+.16)),32.);
  float second=pow(sat(1.-abs(r.x+.53)),48.);
  material+=vec3(.72,.83,1.)*line*.81+vec3(.93,.59,.93)*second*.67;
  float line2=pow(sat(.5+.5*sin(w*TAU*4.-sec*1.3)),43.);
  material+=vec3(.85,.78,.96)*line2*.42;
  float spark=pow(sat(.5+.5*cos(TAU*(u*13.+strand-sec*.8))),26.);
  material+=spark*vein*vec3(2.4,2.1,2.6);
  material+=vec3(1.,.64,.34)*.75*pow(sat(cos(w*TAU*5.-.31*sec)),36.)*(.3+.7*m);
  gl_FragColor=vec4(material*(.94+boost*.59),1.);
}
`
function knot(){
  const positions=[],uv=[],indices=[]
  const n=640,segments=52
  for(let i=0;i<=n;i++){
    const t=TAU*i/n
    const center=new T.Vector3(1.2*Math.cos(t),.499*Math.sin(2*t),.315*Math.sin(t))
    const tangent=new T.Vector3(-1.2*Math.sin(t),.998*Math.cos(2*t),.315*Math.cos(t)).normalize()
    const nx=new T.Vector3().crossVectors(tangent,new T.Vector3(0,0,1)).normalize()
    const ny=new T.Vector3().crossVectors(tangent,nx).normalize()
    for(let j=0;j<=segments;j++){
      const q=j*TAU/segments
      const r=.136+.009*Math.sin(q*4+t*12)+.018*Math.cos(2*t)
      const v=center.clone().addScaledVector(nx,Math.cos(q)*r).addScaledVector(ny,Math.sin(q)*r)
      positions.push(...v.toArray())
      uv.push(i/n,j/segments)
      if(i<n&&j<segments){
        const k=i*(segments+1)+j
        indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
function sky(c,t){
  c.save()
  c.fillStyle='#050416'
  c.fillRect(-800,-1500,2750,4400)
  const arrival=punch(t-8.375,3.85)
  const whoo=s(t,10.18,10.58), focus=1-whoo
  glow(c,542,691,884,'#341878',.71)
  glow(c,261,613,543,'#4c22bb',.21+.12*arrival)
  glow(c,801,688,542,'#003eb1',.26)
  glow(c,544,737,921,'#6a2aee',arrival*.68)
  c.globalCompositeOperation='lighter'
  for(const a of stars){
    const spin=t-8.3
    const r=mod(a.u+spin*.21*(.48+a.v)+s(t,8.29,8.74)*.192+whoo*.66,1)
    const phi=a.a+.038*Math.sin(a.m*9+t)+spin*(a.j%2?1:-1)*.038
    let dist=r*r*1230
    const tail=(1+6*arrival+whoo*13)*(.66+22*a.m**6)*r*r
    if(dist<65||dist>1300)continue
    const vx=Math.cos(phi),vy=Math.sin(phi)
    const X=540+vx*dist,Y=654+vy*dist
    const intensity=.29+.59*a.k+.1*Math.cos(a.u*34+t*6)
    const col=rgb[a.j%6]
    const alpha=intensity*s(dist,80,260)*(1-s(dist,773,1210))*focus
    c.strokeStyle='rgba('+col.join(',')+','+alpha+')'
    c.lineWidth=(.34+1.92*a.k*a.k)*r;c.lineCap='round'
    c.beginPath();c.moveTo(X,Y);c.lineTo(X-tail*vx,Y-tail*vy);c.stroke()
    if(a.k>.925&&tail>5)glow(c,X,Y,6*a.k,col[0]===255?'#ff5615':'#6957ff',alpha*.52)
  }
  c.restore()
}
let flare
export function drawWake(c,t){
  if(t<8.365||t>10.831)return
  if(!flare)flare=flareStamp()
  const age=t-8.374
  c.save();c.globalCompositeOperation='lighter'
  if(age>0&&age<.57){
    const a=1-s(age,.02,.563),r=120+out(age,0,.82,2.2)*978
    circle(c,540,723,r,null,'rgba(174,117,248,'+a*.43+')',a*8+.15)
    circle(c,540,722,r*1.105,null,'rgba(145,170,255,'+a*.35+')',.97)
    glow(c,540,740,850,'#944bff',a*.42)
    glow(c,540,739,787,'#f4e6ff',a*.75,.066)
  }
  const pop=s(t,10.182,10.225)*(1-s(t,10.225,10.353))
  const dash=s(t,10.198,10.51)*(1-s(t,10.52,10.79))
  if(dash>0){
    const rng=seed(736),exp=ease(t,10.19,10.822)
    for(let i=0;i<175;i++){
      const a=rng()*TAU,x=Math.sin(a),y=Math.cos(a)
      const r=(.08+exp*1.14)*rng()**.73*1643
      const w=r*(.048+.63*rng())
      const ink=i%3===0?'#6ecaf7':i%3===1?'#bda0ff':'#e5e1f9'
      c.globalAlpha=dash*(.26+.6*rng())*s(r,110,580)
      const g=gradient(c,540+x*(r-w),680+y*(r-w),540+x*r,680+y*r,[ink+'00',ink+'44',ink])
      c.lineWidth=.7+3.8*rng()**3;c.strokeStyle=g
      c.beginPath();c.moveTo(540+x*(r-w),680+y*(r-w));c.lineTo(540+x*r,680+y*r);c.stroke()
    }
    c.globalAlpha=1
    glow(c,540,672,900,'#803feb',dash*.55)
    glow(c,540,672,726,'#d3f9ff',peak(t-10.486,.049)*.8)
  }
  if(pop>.001){
    glow(c,529,658,718,'#e7ddff',pop*.75,.157)
    glow(c,529,658,394,'#b969ff',pop*.88)
    c.globalAlpha=pop*.86
    c.drawImage(flare,236,381,613,613)
  }
  c.restore()
}

export function makeInfinity(view){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33.5,1,.1,28)
  const uniforms={sec:{value:0},boost:{value:0}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:glass,side:T.DoubleSide})
  const ring=new T.Mesh(knot(),material)
  scene.add(ring)
  camera.position.z=5.45;camera.updateMatrixWorld()
  const small=document.createElement('canvas')
  small.width=small.height=400
  const half=small.getContext('2d')
  function render(c,t){
    const birth=ease(t,9.01,9.454)
    if(!birth||t>10.586)return
    const dash=norm(t,10.201,10.625)**1.82
    const moment=t-9.34
    ring.rotation.x=.085*Math.sin(moment*5)-.045-.71*(1-birth)
    ring.rotation.y=.19*Math.sin(moment*3.91-.68)+.76*(1-birth)-dash*.43
    ring.rotation.z=.051*Math.sin(moment*4.33)-.49*(1-birth)-dash*.41
    uniforms.sec.value=t-9
    uniforms.boost.value=peak(t-10.257,.117)+.32*peak(t-9.353,.092)
    view.renderer.render(scene,camera)
    const canvas=view.renderer.domElement
    const origin=infinityOrigin(t)
    const hw=mix(origin.size,1088,birth)*(1+3.95*dash+.043*Math.sin(moment*4.54)+.154*punch(t-10.2,7))
    const x=mix(origin.x,540,birth)-hw*.212*s(t,10.16,10.444),y=mix(origin.y,608,birth)+dash*170
    half.clearRect(0,0,400,400)
    half.drawImage(canvas,0,0,400,400)
    c.save()
    c.globalAlpha=s(t,9.011,9.124)*(1-s(t,10.424,10.58))
    if(t<9.4){
      const reveal=s(t,9.012,9.097)*(1-s(t,9.14,9.32))
      glow(c,x,y,hw*.91,'#2c0a7f',reveal)
      circle(c,x,y,hw*.59,null,'rgba(195,155,255,'+reveal*.69+')',3)
      circle(c,x,y,hw*.694,null,'rgba(143,101,255,'+reveal*.54+')',1.5)
    }
    c.globalCompositeOperation='lighter'
    const px=c.getTransform().a
    c.filter='blur('+Math.round(27*px)+'px)'
    c.drawImage(small,x-hw/2,y-hw/2,hw,hw)
    c.filter='none'
    c.globalCompositeOperation='source-over'
    c.drawImage(canvas,x-hw/2,y-hw/2,hw,hw)
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=.39
    c.filter='blur('+Math.round(6*px)+'px)'
    c.drawImage(small,x-hw/2,y-hw/2,hw,hw)
    c.restore()
    const typ=s(t,9.157,9.40)*(1-s(t,10.185,10.356))
    const y0=1018-54*out(t,9.16,9.535)+dash*230
    group(c,540,y0,1+.085*punch(t-9.356,9),c=>{
      const color=gradient(c,0,-57,0,54,['#ffffff','#fafaff','#d6c6ff'])
      label(c,'Persistent',0,0,128,color,730,'center',LAT,-4)
      label(c,'GPT-6.3 Astra',0,102,31,'#c5bef9',550,'center',LAT,3.6)
    },typ)
  }
  return render
}
export {sky}

