import * as T from 'three'
import {shop,textOn} from './shop.js'
import {clamp} from './face.js'

export function buildLatch(root){
  const {group,box,turn,drum,shadow,footprint,sphere,M,screws,print,finish,material}=shop(root)
  const outerW=2.046,outerL=1.494,corner=.263
  footprint(outerW,outerL,corner)
  box(root,1.933,1.388,.068,.217,.024,M.rubber,0,.004)
  box(root,outerW,outerL,.152,corner,.053,M.body,0,.037)
  box(root,2.038,1.48,.029,.259,.013,M.trim,0,.173)
  box(root,2.026,1.475,.037,.253,.016,M.dark,0,.192)
  box(root,outerW,outerL,.141,corner,.05,M.satin,0,.212)
  box(root,1.935,1.39,.026,.213,.012,M.grip,0,.334)
  box(root,1.886,1.343,.027,.205,.011,M.trim,0,.339)
  box(root,1.864,1.32,.024,.196,.011,M.panel,0,.348)
  screws(root,.799,.528,.372,.896)

  // Inlaid legends and a semicircular scale around the pivot.
  print(root,1.81,1.276,0,.373,0,(c,f)=>{
    const col=f.ink
    textOn(c,'LATCH',0,-473,61,col,13,680)
    c.fillStyle=col
    c.fillRect(-573,-476,359,4);c.fillRect(214,-476,359,4)
    textOn(c,'OFF',-687,345,50,col,6)
    textOn(c,'ON',687,345,50,col,6)
    for(let k=0;k<2;k++){
      c.save()
      c.translate((k?1:-1)*674,-219)
      c.lineWidth=13;c.strokeStyle=col;c.lineCap='round'
      c.beginPath()
      if(k){c.moveTo(0,-52);c.lineTo(0,52)}
      else c.arc(0,0,46,0,Math.PI*2)
      c.stroke()
      c.restore()
    }
    c.save();c.translate(0,72)
    for(let i=-7;i<=7;i++){
      c.save();c.rotate(i*.147)
      const full=i===0||Math.abs(i)===7
      c.fillStyle=i===0?f.tip:col
      c.fillRect(full?-5:-2,392,full?10:4,full?59:i%2===0?33:22)
      c.restore()
    }
    c.restore()
  })
  const led=[]
  for(const s of [-1,1]){
    const x=.687*s,z=.159
    drum(root,.093,.022,.009,M.dark,x,.366,z,60)
    turn(root,[[.087,.004,.42],[.084,.012],[.078,.014],[.071,.011,.7]],M.chrome,x,.378,z,60)
    const mat=material('#264942',.17,.23,.78,.02,.41,['LACQUER'])
    sphere(root,.066,mat,x,.387,z,.337)
    const glow=shadow(root,.14,.14,.07,.117,.08,x,.411,z,false,s<0?'#ff7438':'#3cffa8')
    glow.renderOrder=6
    led.push({mat,glow,hot:s<0?'#fc7f22':'#31e399',cold:s<0?'#672c1c':'#17483c'})
  }
  const pivotZ=.071
  const base=group(root,0,.373,pivotZ)
  shadow(base,.707,.707,.353,.124,.48,.012,.001,.033)
  drum(base,.35,.041,.014,M.dark)
  drum(base,.338,.043,.016,M.trim,0,.021,0,96,[60,.011])
  drum(base,.307,.024,.008,M.carbon,0,.055)
  box(base,.614,.614,.089,.035,.016,M.silver,0,.065,0,true).rotation.y=.166
  drum(base,.232,.03,.011,M.steel,0,.144)
  for(let i=0;i<3;i++){
    turn(base,[[.195,.0,.48],[.212,.005],[.215,.011],[.198,.02,.58]],M.chrome,0,.164+i*.017)
  }
  drum(base,.198,.041,.014,M.dark,0,.19)
  sphere(base,.167,M.steel,0,.216,0,.96)
  const stick=group(base,0,.242,0)
  const metal=material('#adb3b6',.99,.106,.28,.15,.38)
  turn(stick,[[.081,.046,.5],[.111,.115],[.09,.171],[.080,.315],[.086,.437],[.097,.45]],metal)
  drum(stick,.125,.052,.012,M.chrome,0,.351)
  drum(stick,.136,.041,.01,M.redDark,0,.394)
  const cap=group(stick,0,.407)
  turn(cap,[
    [.115,0,.52],[.134,.012],[.147,.045],[.154,.117],[.16,.21],[.169,.299],
    [.169,.323],[.165,.344],[.151,.365],[.139,.372],[.118,.376],[.00001,.376]
  ],M.red,0,0,0,144)
  turn(cap,[[.15,.103,.94],[.157,.105],[.158,.119],[.154,.122]],M.redDark)
  drum(cap,.12,.017,.006,M.redDark,0,.362)
  drum(cap,.107,.015,.006,M.chrome,0,.37)
  drum(cap,.095,.01,.004,M.red,0,.378)
  drum(cap,.043,.009,.004,M.ceramic,0,.384)
  const smallShadow=shadow(root,.392,.395,.195,.13,.42,0,.375,pivotZ)
  const largeShadow=shadow(root,.58,.473,.22,.24,.38,0,.376,pivotZ)
  const shaftShadow=shadow(root,.42,.165,.08,.098,.36,0,.377,pivotZ)
  const warm=new T.Color()
  return {finish,update(frame){
    const q=frame.travel
    stick.rotation.z=-q*.799
    const dx=Math.sin(q*.799)
    const side=dx*.73
    smallShadow.position.set(side+.074,.375,pivotZ+.18)
    largeShadow.position.set(side+.085,.376,pivotZ+.211)
    shaftShadow.position.x=side*.53+.036
    shaftShadow.position.z=pivotZ+.091
    shaftShadow.rotation.z=-Math.atan2(.148,side||.0001)
    smallShadow.material.uniforms.opacity.value=.1+.3*Math.abs(q)
    for(let i=0;i<2;i++){
      const l=led[i]
      const b=i?frame.indicator:1-frame.indicator
      warm.set(l.cold).lerp(new T.Color(l.hot),b).convertLinearToSRGB()
      l.mat.uniforms.uTint.value.set(warm.r,warm.g,warm.b)
      l.mat.uniforms.uBright.value=.66+.82*b
      l.glow.material.uniforms.opacity.value=b*.22
    }
  }}
}

