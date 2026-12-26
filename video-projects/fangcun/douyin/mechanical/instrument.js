import * as T from 'three'
import {alloy,optical,rgb} from './materials.js'
import {socket,turned,diaphragm} from './geometry.js'
import {STEP,FINISHES,SCREWS,paintScale,opening} from './face.js'
import {ITEMS} from './catalog.js'
import {buildShift} from './shift.js'
import {buildLatch} from './latch.js'
import {buildCoil} from './coil.js'
import {buildPop} from './pop.js'

export const FRAME=1.54
const focus=.194
const nearTop=.372
const projectionRadius=FRAME
const decalContexts=new Map();
function makeDecal(size){
  const decalCanvas=document.createElement('canvas')
  decalCanvas.width=decalCanvas.height=size
  const ctx=decalCanvas.getContext("2d"); const tex=new T.CanvasTexture(decalCanvas);decalContexts.set(tex,ctx)
  tex.anisotropy=4
  tex.generateMipmaps=false
  tex.minFilter=T.LinearFilter
  return tex
}
export function instrument(canvas,{pixelBudget=2600,exporting=false}={}){
  const renderer=new T.WebGLRenderer({
    canvas, alpha:true,antialias:true,premultipliedAlpha:true,
    powerPreference:'high-performance',preserveDrawingBuffer:exporting
  })
  const scene=new T.Scene(), distance=7.7
  const camera=new T.PerspectiveCamera(2*Math.atan(projectionRadius/distance)*180/Math.PI,1,.1,28)
  const body=new T.Group(), rim=new T.Group(), hub=new T.Group()
  const values={uD:{value:opening(0)},uGlow:{value:0}}
  const ringTex=makeDecal(2048), hubTex=makeDecal(1536)
  const shades={}
  let finish=-1
  renderer.setClearColor(0x000000,0)
  body.add(rim,hub)
  scene.add(body)
  const make=(g,mat,group=body)=>{
    const mesh=new T.Mesh(g,mat)
    mesh.frustumCulled=false
    group.add(mesh)
    return mesh
  }
  const lathe=(group,mat,p,seg,flute)=>make(turned(p,seg,flute),mat,group)
  const mat=(name,opt)=>shades[name]=alloy(opt)
  const chrome=mat('chrome',{color:'#cdd1d3',metalness:.99,rough:.075,gain:1.01,sheen:.23,grain:.14})
  const trim=mat('rim',{metalness:1,rough:.13,brush:.9,grain:.49,sheen:.15})
  const dark=mat('cap',{metalness:.77,rough:.24,brush:.55,grain:.8,sheen:.18})
  const black=alloy({color:'#171a1c',metalness:.36,rough:.3,grain:.45,sheen:.17})
  const deep=alloy({color:'#090b0d',metalness:.19,rough:.43,grain:.18,sheen:.03})
  const rubber=alloy({color:'#282728',metalness:.14,rough:.47,grain:1.05,sheen:.09})
  const enamel=mat('enamel',{metalness:.48,rough:.32,brush:.72,grain:.96,sheen:.81,decal:ringTex,flags:['RING']})
  const grip=mat('shadow',{metalness:.73,rough:.24,brush:.48,grain:.9,sheen:.79,flags:['GRIP']})
  const flange=mat('steel',{metalness:.89,rough:.33,brush:1.04,sheen:.21,grain:1.09,decal:hubTex,flags:['FLANGE']})
  const gasket=alloy({color:'#b8491b',metalness:.61,sheen:.55,rough:.21,grain:.57})
  const oil=alloy({color:'#4b4134',metalness:.96,sheen:.28,rough:.2})
  const screw=alloy({color:'#a7a7a2',metalness:.97,rough:.12,grain:.44,brush:.7,sheen:.24})

  const shade=lathe(scene,optical('shadow',values),[[2.2,-.058],[.0001,-.058]],64)
  shade.renderOrder=-1
  // Rubber foot, undercut and the fixed part of the housing.
  lathe(body,rubber,[[.86,-.057,.5],[.897,-.049,.63],[.91,-.036,.64],[.91,-.014,.77],[.81,.006]])
  lathe(body,black,[[.91,-.031,.54],[.95,-.02,.68],[.965,-.01],[.97,.027],[.97,.084],[.921,.107,.74],[.85,.129,.57]])
  lathe(body,trim,[[.918,-.033,.52],[.952,-.021],[.977,-.001],[.983,.012],[.983,.053,.91],[.979,.059,.85],[.97,.068,.73],[.89,.069,.7]])
  lathe(body,black,[[.967,.059,.56],[.975,.071,.81],[.977,.09,.91],[.973,.122,.79],[.947,.13,.52],[.78,.15,.55]])
  lathe(body,gasket,[[.972,.079,.72],[.978,.083],[.978,.099],[.969,.104,.84]])
  lathe(body,dark,[[.918,.129,.4],[.969,.145,.6],[.97,.156,.58],[.91,.17]])
  lathe(body,deep,[[.919,.151],[.919,.273],[.708,.298],[.24,.204]])
  // Rotating fluted grip with polished lips above and below the cutter path.
  lathe(rim,chrome,[[.952,.134,.5],[.974,.143,.9],[.982,.15],[.982,.16],[.973,.169]])
  lathe(rim,grip,[
    [.975,.148,.69,0],[.987,.156,.96,.14],[.997,.172,1,.93],
    [1,.18,1,1],[1,.298,1,1],[.997,.307,1,.95],
    [.986,.32,1,.11],[.978,.325,.8,0],[.975,.325,.89,0]
  ],0,[120,.0158])
  lathe(rim,black,[[.978,.32,.7],[.986,.321,.87],[.985,.331],[.953,.345]])
  lathe(rim,trim,[[.976,.321,.8],[.989,.332],[.989,.343],[.979,.355],[.965,.364],[.934,.363]])
  lathe(rim,enamel,[
    [.968,.341,.64],[.978,.354],[.975,.364],[.964,.372],[.955,.375],
    [.74,.375],[.728,.371],[.72,.364,.83],[.72,.327,.43]
  ])
  lathe(rim,trim,[[.737,.374],[.733,.3755],[.727,.372,.82],[.72,.364,.64],[.718,.346,.44]])
  lathe(rim,deep,[[.721,.343,.49],[.715,.319,.34],[.696,.317,.34],[.685,.263,.59]])
  lathe(rim,dark,[[.967,.37,.8],[.964,.373],[.962,.3735],[.960,.3735,.78]])
  // Press assembly can slide inside the moving bezel.
  lathe(hub,black,[[.697,.259,.46],[.705,.287,.42],[.705,.392,.68],[.691,.402],[.676,.399]])
  lathe(hub,trim,[[.7,.379,.53],[.708,.392,.86],[.705,.402],[.693,.415],[.684,.417],[.67,.409,.79]])
  lathe(hub,flange,[
    [.691,.395],[.694,.414],[.687,.419],[.677,.42],
    [.555,.42],[.544,.417],[.535,.408,.71],[.533,.395,.61]
  ])
  lathe(hub,deep,[[.539,.413,.72],[.531,.414],[.521,.408],[.515,.377,.53]])
  lathe(hub,trim,[[.533,.411,.82],[.53,.415],[.525,.416],[.518,.409,.66],[.516,.4,.61]])
  lathe(hub,black,[[.52,.411],[.508,.407],[.497,.399,.81],[.488,.385,.53],[.481,.321,.3],[.48,.256,.4]])
  for(let i=0;i<4;i++){
    const r=.492-i*.0025,h=.392-.0094*i
    lathe(hub,i===0?oil:dark,[[r+.006,h+.006,.68],[r,h,.97],[r-.003,h-.006,.49]],192)
  }
  const head=socket()
  const mount=turned([[.057,.0002,.94],[.053,.003,.81],[.0464,.002,.91],[.043,-.001,.44],[.042,-.004,.29]],72)
  const hole=turned([[.046,-.002,.27],[.043,.0035,.53],[.04,.005,.6],[.0001,.005,.49]],72)
  const screwRim=turned([[.042,.004,.75],[.041,.008],[.038,.0103],[.032,.0099]],72)
  for(let i=0;i<4;i++){
    const a=SCREWS[i]*Math.PI/180
    const group=new T.Group()
    group.position.set(.617*Math.sin(a),.4204,-.617*Math.cos(a))
    group.rotation.y=.52*i-.11
    hub.add(group)
    make(mount,dark,group)
    make(hole,deep,group)
    make(screwRim,chrome,group)
    make(head,screw,group)
  }
  // Rear element, working iris and coated front element.
  const arc=(r,h,bulge,segments)=>Array.from({length:segments+1},(_,i)=>{
    const t=1-i/segments
    return [r*t+.00001,h+bulge*(1-t*t)]
  })
  lathe(hub,optical('optics',values),arc(.496,.221,.053,24),112)
  const iris=diaphragm()
  make(iris.geometry,optical('blades',values),hub)
  const edgeMaterial=new T.MeshBasicMaterial({color:0x15191d,side:T.DoubleSide})
  make(iris.walls,edgeMaterial,hub)
  lathe(hub,optical('crystal',values),arc(.482,.355,.039,20),144).renderOrder=2

  function setFinish(index){
    if(finish===index)return
    const f=FINISHES[index]
    finish=index
    for(const key of ['enamel','steel','rim','shadow','cap']){
      shades[key].uniforms.uTint.value.copy(rgb(f[key]))
    }
    shades.enamel.uniforms.uMetal.value=index===1?.87:.49
    shades.enamel.uniforms.uSheen.value=index===1?.25:.72
    paintScale(decalContexts.get(ringTex),ringTex.image.width,f)
    paintScale(decalContexts.get(hubTex),hubTex.image.width,f,true)
    ringTex.needsUpdate=hubTex.needsUpdate=true
  }

  function resize(size){
    const width=Math.max(64,Math.min(pixelBudget,Math.round(size)))
    if(canvas.width!==width)renderer.setSize(width,width,false)
  }
  const ray=new T.Raycaster(), v=new T.Vector2(), h=new T.Vector3(), pt=new T.Vector3()
  const plane=new T.Plane(new T.Vector3(0,1,0),-nearTop)
  let layoutRect=null; let active=0
  const parts=[{object:body},null,null,null,null]
  const factories=[null,buildShift,buildLatch,buildCoil,buildPop]
  function select(item){
    if(active===item)return
    if(!parts[item]){
      const object=new T.Group()
      scene.add(object)
      parts[item]={object,...factories[item](object)}
    }
    parts[active].object.visible=false
    parts[item].object.visible=true
    parts[item].object.rotation.y=ITEMS[item].twist
    shade.visible=item===0
    plane.constant=-ITEMS[item].plane
    active=item
  }
  function hit(clientX,clientY){
    const rect=layoutRect||canvas.getBoundingClientRect()
    v.set((clientX-rect.left)*2/rect.width-1,1-2*(clientY-rect.top)/rect.height)
    ray.setFromCamera(v,camera)
    ray.ray.intersectPlane(plane,h)
    const rot=ITEMS[active].twist, c=Math.cos(rot),s=Math.sin(rot)
    return {x:c*h.x-s*h.z,y:s*h.x+c*h.z,r:Math.hypot(h.x,h.z),a:Math.atan2(h.x,-h.z)}
  }
  function project(q,r,y=nearTop){
    pt.set(Math.sin(q*STEP)*r,y,-Math.cos(q*STEP)*r).project(camera)
    return {x:(pt.x+1)/2,y:(1-pt.y)/2}
  }
  function projectLocal(x,z,h=ITEMS[active].plane){
    const a=ITEMS[active].twist,c=Math.cos(a),s=Math.sin(a)
    pt.set(c*x+s*z,h,-s*x+c*z).project(camera)
    return {x:(pt.x+1)/2,y:(1-pt.y)/2}
  }
  function draw(frame={}){
    const {item=0,q=0,press=0,blade=opening(q),x=0,y=0,tip=0,lift=0,flash=0,tilt=ITEMS[item].pitch,zoom=1,finish=0}=frame
    const focus=ITEMS[item].focus
    select(item)
    const pitch=tilt+y
    camera.position.set(distance*Math.sin(x)*Math.sin(pitch),focus+distance*Math.cos(pitch),distance*Math.cos(x)*Math.sin(pitch))
    camera.lookAt(0,focus,0)
    const scale=zoom*ITEMS[item].zoom
    if(camera.zoom!==scale){camera.zoom=scale;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    if(item){
      const it=parts[item]
      it.object.rotation.z=tip
      it.object.position.y=lift
      it.finish(finish)
      it.update(frame)
      renderer.render(scene,camera)
      return
    }
    setFinish(finish)
    body.rotation.z=tip
    body.position.y=lift
    rim.rotation.y=-q*STEP
    hub.position.y=-press*.066
    values.uD.value=blade
    values.uGlow.value=flash
    iris.set(blade)
    renderer.render(scene,camera)
  }
  return {draw,resize,project,projectLocal,hit,renderer,setHitRect(rect){layoutRect=rect},dispose(){
    const geo=new Set(),materials=new Set()
    scene.traverse(o=>{if(o.isMesh){geo.add(o.geometry);materials.add(o.material)}})
    for(const item of [...geo,...materials,ringTex,hubTex])item.dispose()
    renderer.dispose()
  }}
}

