import * as T from 'three'
import {turned,socket,surface} from './geometry.js'
import {FINISHES,TAU,clamp} from './face.js'
import {alloy,rgb} from './materials.js'

// Solid machining helpers in X/Z, with Y as the spindle/up axis.
const RECT=new Map(),PARTS=new Map()
const memo=(key,f)=>{
  if(!PARTS.has(key))PARTS.set(key,f())
  return PARTS.get(key)
}

function billetGeometry(w,l,h,r,b,hex=false){
  const key=[w,l,h,r,b,hex].join('/')
  if(RECT.has(key))return RECT.get(key)
  r=Math.min(r,w*.5-.00001,l*.5-.00001)
  b=Math.max(.0002,Math.min(r-.0001,h*.5-.0001,b))
  const corners=hex?6:4,n=hex?14:18
  const center=hex?w*.5-r/Math.cos(Math.PI/6):0
  const path=[]
  for(let k=0;k<corners;k++){
    const theta=TAU*k/corners
    for(let i=0;i<=n;i++){
      const a=theta+TAU*(i/n-.5)/corners+(hex?0:Math.PI/4)
      const cx=hex?center*Math.sin(theta):(k<2?1:-1)*(w/2-r)
      const cz=hex?-center*Math.cos(theta):(k===0||k===3?-1:1)*(l/2-r)
      path.push([cx,cz,Math.sin(a),-Math.cos(a)])
    }
  }
  const xyz=[],nrm=[],dat=[],idx=[],N=path.length
  const ring=(inset,y,ny,nr,oc)=>{
    const start=xyz.length/3
    for(let i=0;i<N;i++){
      const [cx,cz,dx,dz]=path[i]
      xyz.push(cx+dx*(r-inset),y,cz+dz*(r-inset))
      nrm.push(dx*nr,ny,dz*nr)
      dat.push(oc,0,0)
      if(!start)continue
      const a=start+i,b=start+(i+1)%N
      idx.push(a-N,a,b-N,a,b,b-N)
    }
  }
  for(let j=-4;j<=0;j++){
    const a=Math.PI*j/8
    ring(b*(1-Math.cos(a)),b*(1+Math.sin(a)),Math.sin(a),Math.cos(a),.9+.1*Math.sin(a))
  }
  for(let j=0;j<=5;j++){
    const a=Math.PI*j/10
    ring(b*(1-Math.cos(a)),h-b+b*Math.sin(a),Math.sin(a),Math.cos(a),1)
  }
  const base=xyz.length/3-N
  const cc=xyz.length/3
  xyz.push(0,h,0,0,0,0);nrm.push(0,1,0,0,-1,0);dat.push(1,0,0,.5,0,0)
  for(let i=0;i<N;i++){
    let j=(i+1)%N
    idx.push(cc,base+j,base+i,cc+1,i,j)
  }
  const g=surface(xyz,nrm,dat,idx)
  RECT.set(key,g)
  return g
}
const groundV=/*glsl*/`
varying vec2 p;
varying vec2 viewport;
void main(){
 p=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 viewport=gl_Position.xy/gl_Position.w;
}
`
const groundF=/*glsl*/`
varying vec2 p;
varying vec2 viewport;
uniform vec2 rect;
uniform float corner,softness,opacity,hex;
uniform vec3 ink;
float box(vec2 xy){
 vec2 q=abs(xy)-rect+corner;
 return length(max(q,0.))+min(max(q.x,q.y),0.)-corner;
}
float polygon(vec2 xy){
 vec2 v=abs(xy);
 vec3 k=vec3(-.8660254,.5,.57735026);
 v-=2.*min(dot(k.xy,v),0.)*k.xy;
 float r=rect.x*.8660254-corner;
 v-=vec2(clamp(v.x,-k.z*r,k.z*r),r);
 return length(v)*sign(v.y)-corner;
}
void main(){
 float d=hex>.5?polygon(p.yx):box(p);
 float a=1.-smoothstep(-softness*.62,softness,d);
 a=a*.84+.16*(1.-smoothstep(-softness*.81,softness*1.7,d));
 float border=1.-smoothstep(.82,1.,max(abs(viewport.x),abs(viewport.y)));
 gl_FragColor=vec4(ink,a*opacity*border);
}
`
export function shop(root){
  function group(parent=root,x=0,y=0,z=0){
    const o=new T.Group()
    parent.add(o)
    o.position.set(x,y,z)
    return o
  }
  function part(parent,g,mat,x=0,y=0,z=0){
    const o=new T.Mesh(g,mat)
    o.frustumCulled=false
    o.position.set(x,y,z)
    parent.add(o)
    return o
  }
  function box(parent,w,l,h,r,b,material,x=0,y=0,z=0,hex=false){
    return part(parent,billetGeometry(w,l,h,r,b,hex),material,x,y,z)
  }
  function turn(parent,profile,material,x=0,y=0,z=0,segments=84,flute=null){
    const geo=memo('T'+JSON.stringify([profile,segments,flute]),()=>turned(profile,segments,flute))
    return part(parent,geo,material,x,y,z)
  }
  function drum(parent,r,h,b,material,x=0,y=0,z=0,n=96,flute=null){
    const p=[[r-b,.0001,.72,0],[r-b*.3,b*.23,.88,.4],[r,b,1,1],
      [r,h-b,1,1],[r-.27*b,h-.27*b,1,.52],[r-b,h,1,0],[.00001,h,1,0]]
    return turn(parent,p,material,x,y,z,n,flute)
  }
  function sphere(parent,r,material,x=0,y=0,z=0,sy=1,sz=1){
    const geo=memo('S'+r,()=>{
      const g=new T.SphereGeometry(r,48,32)
      const a=new Float32Array(g.attributes.position.count*3)
      a.fill(1)
      g.setAttribute('detail',new T.BufferAttribute(a,3))
      return g
    })
    const s=part(parent,geo,material,x,y,z);s.scale.set(1,sy,sz);return s
  }
  function shadow(parent,w,l,r,blur,opacity,x=0,y=.001,z=0,hex=false,color='#19170f'){
    const g=memo('P'+[w,l,blur].join(','),()=>new T.PlaneGeometry(w+blur*3.5,l+blur*3.5))
    const mat=new T.ShaderMaterial({
      uniforms:{rect:{value:new T.Vector2(w/2,l/2)}, corner:{value:r},
        opacity:{value:opacity},softness:{value:blur},hex:{value:+hex},ink:{value:rgb(color)}},
      transparent:true,depthWrite:false,vertexShader:groundV,fragmentShader:groundF})
    const obj=part(parent,g,mat,x,y,z)
    obj.rotation.x=-Math.PI/2
    obj.renderOrder=2
    return obj
  }
  function footprint(w,l,r,hex=false,x=0,z=0){
    shadow(root,w-.035,l-.035,r,.082,.69,x+.012,.002,z+.023,hex)
    shadow(root,w,l,r+.022,.216,.43,x+.054,.003,z+.067,hex)
    shadow(root,w+.045,l+.05,r+.044,.39,.205,x+.09,.004,z+.147,hex)
  }
  const bind=[],art=[]
  function material(key,metalness,rough,sheen,brush=0,grain=.72,flags=[],gain=1){
    const fixed=key.startsWith('#')
    const mat=alloy({color:fixed?key:FINISHES[0][key]||'#888888',metalness,rough,brush,grain,sheen,flags,gain})
    if(!fixed)bind.push([mat,key])
    return mat
  }
  const M={
    chrome:material('#ced0cc',.99,.066,.28,.21,.24),
    silver:material('#b5b9b8',.96,.2,.24,.73,.48),
    trim:material('rim',.965,.118,.17,.71,.49,['LINEAR']),
    panel:material('steel',.83,.28,.23,.98,.95,['LINEAR'],.91),
    satin:material('enamel',.51,.31,.55,.39,.89,['LINEAR']),
    body:material('enamel',.62,.26,.55,.28,.95,['LINEAR'],.85),
    grip:material('shadow',.45,.32,.35,.49,1.05,['LINEAR'],.87),
    face:material('#262c30',.69,.34,.29,.61,1.18,['LINEAR']),
    carbon:material('#16191b',.54,.3,.21,.23,.82,['LINEAR']),
    rubber:material('#222429',.18,.4,.15,.15,.91,['LINEAR']),
    dark:material('#0b0d10',.45,.31,.065,.12,.59,['LINEAR']),
    cavity:material('#07090b',.09,.45,.025,.06,.32,['LINEAR']),
    red:material('#dc3a10',.19,.14,.87,.08,.43,['LACQUER']),
    redDark:material('#872c19',.5,.25,.37,.13,.69,['LINEAR']),
    orange:material('#ff6223',.24,.2,.34,.11,.67,['LINEAR']),
    gold:material('#b78442',.95,.18,.21,.78,.48),
    steel:material('#666c72',.945,.17,.34,.41,.44),
    ceramic:material('#dedbcc',.13,.24,.49,.1,.81),
    green:material('#205b52',.22,.28,.48,.21,.81),
  }
  function screw(parent,x,y,z,scale=1,rotation=.2){
    const g=group(parent,x,y,z)
    g.scale.setScalar(scale)
    g.rotation.y=rotation
    drum(g,.053,.004,.0017,M.dark,0,0,0,54)
    drum(g,.048,.005,.001,M.cavity,0,.0002,0,54)
    turn(g,[[.044,.003,.72],[.043,.008,.76],[.038,.010],[.032,.0098]],M.chrome,0,0,0,60)
    part(g,memo('socket',socket),M.silver,0,.0005,0)
    return g
  }
  function screws(parent,x,z,y,size){
    for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2)screw(parent,x*i,y,z*j,size,i*1.3+j*.7)
  }
  // Ink is baked only on a colour change. Local artwork stays fixed to its part.
  function print(parent,w,l,x,y,z,painter,density=940){
    const c=document.createElement('canvas')
    c.width=Math.max(32,Math.min(2048,Math.round(w*density)));c.height=Math.max(32,Math.min(2048,Math.round(l*density)))
    const ctx=c.getContext('2d')
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
    const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:tex,polygonOffset:true,polygonOffsetFactor:-1})
    const g=memo('D'+[w,l],()=>new T.PlaneGeometry(w,l))
    const o=part(parent,g,mat,x,y,z)
    o.rotation.x=-Math.PI/2
    o.renderOrder=1
    art.push(s=>{
      ctx.setTransform(1,0,0,1,0,0)
      ctx.clearRect(0,0,c.width,c.height)
      ctx.save()
      ctx.scale(c.width/w/1000,c.height/l/1000)
      ctx.translate(w*500,l*500)
      ctx.textAlign='center';ctx.textBaseline='middle'
      painter(ctx,s)
      ctx.restore()
      tex.needsUpdate=true
    })
    return o
  }
  let f=-1
  function finish(index){
    if(f===index)return
    f=index
    const s=FINISHES[f]
    for(const [m,k] of bind)m.uniforms.uTint.value.copy(rgb(s[k]))
    for(const a of art)a(s)
  }
  return {group,part,box,turn,drum,sphere,shadow,footprint,material,M,screw,screws,print,finish}
}

export function textOn(c,word,x,y,size,col,space=0,weight=600){
  c.save()
  c.font=weight+' '+size+'px "Bahnschrift","Arial",sans-serif'
  c.fillStyle=col
  c.textAlign='center'
  c.textBaseline='middle'
  const ww=Array.from(word,k=>c.measureText(k).width+space)
  let dx=x-ww.reduce((a,b)=>a+b,0)/2
  Array.from(word).forEach((k,i)=>{
    c.fillText(k,dx+ww[i]/2,y+size*.035)
    dx+=ww[i]
  })
  c.restore()
}

export function chevron(c,x,y,size,rot,color,thick=6){
  c.save();c.translate(x,y);c.rotate(rot)
  c.lineJoin='round';c.lineCap='round';c.beginPath()
  c.moveTo(-size, size*.23);c.lineTo(0,-size*.32);c.lineTo(size,size*.23)
  c.lineWidth=thick;c.strokeStyle=color;c.stroke();c.restore()
}

