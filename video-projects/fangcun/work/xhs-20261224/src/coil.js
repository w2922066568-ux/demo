import * as T from 'three'
import {shop,textOn,chevron} from './shop.js'
import {TAU} from './face.js'
import {surface} from './geometry.js'

// Tubular wire on a helix. Its gauge stays constant as the pitch compresses.
export function helicalWire(){
  const turns=8.5,coils=turns*46,around=12
  const xyz=[],nrm=[],detail=[],index=[],base=[]
  for(let j=0;j<=coils;j++){
    const t=j/coils,phi=t*turns*TAU-.52
    const c=Math.cos(phi),s=Math.sin(phi)
    for(let k=0;k<=around;k++){
      const a=k/around*TAU,v=Math.cos(a),z=Math.sin(a)
      const r=.181+.0176*v
      xyz.push(c*r,s*r,t+.0176*z)
      nrm.push(c*v,s*v,z)
      detail.push((.85+.15*s)*(.86+.14*v),t,k/around)
      base.push(t,.0176*z)
      if(k===around||j===coils)continue
      const u=j*(around+1)+k
      index.push(u,u+around+1,u+1,u+1,u+around+1,u+around+2)
    }
  }
  const g=surface(xyz,nrm,detail,index)
  const p=g.getAttribute('position')
  let prev=0,prevShake=0
  function set(length,flutter){
    if(Math.abs(length-prev)<.00001&&Math.abs(prevShake-flutter)<.0001)return
    prev=length;prevShake=flutter
    for(let n=0;n<p.count;n++){
      const t=base[2*n]
      p.setZ(n,t*length+base[n*2+1]+flutter*.037*Math.sin(t*Math.PI*3))
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
  set(1.13,0)
  return {geometry:g,set}
}

export function buildCoil(root){
  const {group,part,box,turn,drum,footprint,shadow,M,screw,print,finish,material}=shop(root)
  const rotate=o=>{o.rotation.x=Math.PI/2;return o}
  const rod=(parent,r,h,b,mat,x,y,z,n=80,flute)=>rotate(drum(parent,r,h,b,mat,x,y,z,n,flute))
  const W=1.332,L=1.938,cz=-.29
  footprint(W,L,.216,false,0,cz)
  box(root,W-.09,L-.08,.065,.20,.027,M.rubber,0,.005,cz)
  box(root,W,L,.116,.216,.043,M.body,0,.052,cz)
  box(root,W-.008,L-.01,.034,.201,.014,M.trim,0,.149,cz)
  box(root,W-.024,L-.03,.071,.19,.027,M.carbon,0,.173,cz)
  box(root,1.055,1.711,.03,.143,.011,M.cavity,0,.22,-.299)
  // Inner cavity, guide bars and orange force scale.
  box(root,.739,1.597,.015,.097,.006,M.face,0,.242,-.307)
  for(const x of [-1,1]){
    box(root,.206,1.825,.125,.086,.033,M.satin,x*.547,.196,cz)
    box(root,.122,1.68,.022,.055,.009,M.panel,x*.552,.313,cz)
    print(root,.099,1.41,x*.551,.336,-.334,(c,f)=>{
      for(let i=0;i<=24;i++){
        const full=i%6===0,w=full?56:i%3===0?35:19
        c.fillStyle=i>17?f.tip:f.ink
        c.fillRect(x>0?-32:32-w,-460+i*30, w,full?8:4)
      }
      for(const s of [-1,1])chevron(c,0,436+s*37,24,Math.PI,f.ink,7)
    })
    rod(root,.038,1.459,.007,M.chrome,x*.374,.317,-.98)
    box(root,.063,1.306,.033,.026,.01,M.cavity,x*.272,.249,-.336)
  }
  box(root,1.292,.32,.213,.138,.046,M.satin,0,.182,-1.091)
  box(root,.728,.164,.037,.070,.016,M.grip,0,.38,-1.099)
  print(root,.693,.14,0,.418,-1.104,(c,f)=>textOn(c,'COIL  04',0,0,59,f.paint,11,650))
  for(const s of [-1,1])screw(root,s*.506,.396,-1.096,.89,.8*s)
  box(root,.839,.093,.084,.037,.02,M.rubber,0,.247,-.918)

  // Front bushing. The handle and lower shaft move through the fixed yoke.
  const bearingY=.458
  box(root,1.287,.35,.218,.141,.04,M.satin,0,.185,.468)
  for(const s of [-1,1])screw(root,s*.503,.404,.475,.89,s*.44)
  rod(root,.236,.286,.018,M.steel,0,bearingY,.297)
  rod(root,.252,.062,.011,M.trim,0,bearingY,.308)
  rod(root,.232,.184,.014,M.grip,0,bearingY,.362)
  rod(root,.226,.051,.009,M.trim,0,bearingY,.534)
  rod(root,.19,.06,.011,M.dark,0,bearingY,.577)
  rod(root,.134,.046,.009,M.chrome,0,bearingY,.62)
  const sled=group(root)
  box(sled,.866,.158,.169,.048,.024,M.trim,0,.258,-.802)
  box(sled,.87,.092,.056,.032,.017,M.body,0,.395,-.805)
  box(sled,.623,.048,.012,.019,.005,M.orange,0,.444,-.806)
  rod(sled,.235,.136,.024,M.steel,0,bearingY,-.845)
  rod(sled,.237,.058,.012,M.trim,0,bearingY,-.757)
  rod(sled,.078,1.55,.012,M.silver,0,bearingY,-.744)
  const wire=helicalWire(),chrome=material('#d7dbe0',.985,.098,.24,.38,.37)
  const spring=part(root,wire.geometry,chrome,0,bearingY,-.679)
  spring.material.side=T.DoubleSide
  const sg=shadow(root,.48,1,.16,.16,.65,.029,.283,-.178)
  shadow(sled,.85,.163,.035,.08,.62,.018,.279,-.76)
  // T-grip, polished brass ferrule and inset grip flutes.
  rod(sled,.131,.096,.014,M.dark,0,bearingY,.651)
  rod(sled,.153,.071,.013,M.trim,0,bearingY,.711)
  rod(sled,.159,.067,.014,M.redDark,0,bearingY,.763)
  const handle=group(sled,0,bearingY,.899)
  const traverse=(r,h,x,m,b,knurl)=>{
    const o=drum(handle,r,h,b,m,x,0,0,96,knurl)
    o.rotation.z=-Math.PI/2
    return o
  }
  traverse(.156,.853,-.4265,M.red,.039)
  for(let s of [-1,1]){
    traverse(.162,.049,s*.383-.0245,M.redDark,.011)
    traverse(.153,.022,s*.419-.011,M.trim,.007)
    traverse(.124,.019,s*.439-.0095,M.steel,.009)
    for(let i=0;i<4;i++)traverse(.161,.018,s*(.2+i*.041)-.009,M.red,.008)
  }
  const shadowT=shadow(root,1.019,.448,.199,.238,.41,.061,.008,1.006)
  const narrow=shadow(root,.884,.328,.143,.142,.35,.036,.009,.974)
  return {finish,update(frame){
    const d=frame.travel*.638
    sled.position.z=d
    spring.position.z=-.672+d
    wire.set(.958-d,frame.vibe)
    sg.scale.y=.998-d
    sg.position.z=-.178+d*.5
    shadowT.position.z=1.006+d;narrow.position.z=.974+d
    shadowT.material.uniforms.opacity.value=.31-.12*frame.travel
    narrow.material.uniforms.opacity.value=.277-.085*frame.travel
    handle.rotation.y=frame.sway
    sled.position.y=frame.tension*.003
  }}
}

