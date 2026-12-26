import {shop,textOn,chevron} from './shop.js'
import {SLOT} from './catalog.js'

export function buildShift(root){
  const {group,box,drum,shadow,footprint,turn,M,screw,print,finish,material}=shop(root)
  const lining=material('#494f53',.89,.21,.3,.74,.78,['LINEAR'])
  const muzzle=material('#2c302e',.92,.17,.32,.3,.76)
  footprint(1.312,2.075,.215)
  box(root,1.246,2.005,.072,.193,.029,M.rubber,0,.006)
  box(root,1.312,2.079,.105,.207,.039,M.trim,0,.044)
  box(root,1.299,2.068,.038,.199,.014,M.carbon,0,.138)
  box(root,1.309,2.074,.077,.203,.025,M.body,0,.166)
  box(root,1.257,2.017,.015,.179,.007,M.panel,0,.232)
  // Recessed channel and two steel runners.
  box(root,1.033,1.955,.023,.148,.011,M.steel,0,.238)
  box(root,1.008,1.926,.024,.145,.011,M.dark,0,.24)
  box(root,.808,1.857,.015,.104,.006,M.cavity,0,.252)
  box(root,.655,1.833,.012,.083,.005,M.face,0,.258)
  for(let s of [-1,1]){
    box(root,.078,1.84,.025,.038,.008,M.grip,s*.413,.257)
    box(root,.058,1.828,.028,.028,.012,M.steel,s*.413,.269)
    const rail=drum(root,.024,1.772,.008,M.chrome,s*.413,.291,-.886,46)
    rail.rotation.x=Math.PI/2
    box(root,.011,1.719,.006,.004,.002,lining,s*.479,.264)
    for(let dir of [-1,1]){
      box(root,.203,.065,.024,.029,.009,M.rubber,s*.349,.267,dir*.889)
      screw(root,s*.543,.247,dir*.873,.84,dir*1.5+.32*s)
    }
  }
  for(let i=-3;i<=3;i++)for(let side of [-1,1]){
    const x=side*.176,z=i*SLOT
    drum(root,.091,.012,.005,M.cavity,x,.268,z,56)
    turn(root,[[.080,.003,.6],[.076,.007,.98],[.071,.009,.75],[.063,.008,.62]],M.steel,x,.273,z,56)
    drum(root,.065,.012,.004,muzzle,x,.269,z,56)
  }
  for(let s of [-1,1]){
    box(root,.368,.071,.021,.034,.008,M.carbon,0,.252,s*.891)
    box(root,.24,.02,.012,.009,.005,M.orange,0,.269,s*.891)
    print(root,.086,1.54,.571*s,.248,0,(c,f)=>{
      c.fillStyle=f.ink
      for(let k=-12;k<=12;k++){
        const main=k%4===0,w=main?37:k%2===0?22:12
        c.fillStyle=main&&Math.abs(k)===8?f.tip:f.ink
        c.fillRect(s>0?-32:32-w,k*58.75-(main?3:2),w,main?7:4)
      }
    })
  }

  const carriage=group(root)
  // Sliding contact pads cast a moving occlusion shadow along the runners.
  shadow(carriage,1.042,.898,.142,.101,.84,.014,.302,.047)
  shadow(carriage,1.023,.883,.135,.164,.34,.045,.306,.092)
  box(carriage,.915,.827,.074,.112,.029,M.carbon,0,.29)
  box(carriage,1.06,.899,.088,.147,.031,M.trim,0,.331)
  box(carriage,1.058,.892,.028,.145,.01,M.dark,0,.401)
  box(carriage,1.072,.912,.091,.155,.035,M.satin,0,.417)
  box(carriage,1.014,.847,.017,.129,.008,M.body,0,.496)
  // Hand grip: nine separate, rounded, inset ribs on a soft dark pad.
  box(carriage,.812,.487,.028,.115,.013,M.dark,0,.49,.001)
  box(carriage,.784,.463,.021,.105,.01,M.grip,0,.503,.001)
  for(let i=-3;i<=3;i++){
    const w=.61-.0105*i*i
    const top=.547-.0009*i*i
    box(carriage,w+.026,.047,.016,.021,.007,M.cavity,0,.518,i*.058)
    box(carriage,w,.035,.027,.017,.011,i===0?M.orange:M.satin,0,top-.021,i*.058)
  }
  for(let dir of [-1,1]){
    for(let s of [-1,1]){
      screw(carriage,s*.403,.514,dir*.317,.743,dir*.46+s*.14)
    }
    box(carriage,.034,.047,.011,.010,.005,M.orange,dir*.494,.501)
  }
  print(carriage,.727,.827,0,.514,0,(c,f)=>{
    const ink=f.paint
    textOn(c,'SHIFT',0,-325,54,ink,13,650)
    for(const s of [-1,1])chevron(c,s*194,-324,23,0,ink,5.7)
    chevron(c,0,318,45,Math.PI,ink,7)
    chevron(c,0,347,45,Math.PI,ink,7)
  })
  return {finish,update(frame){
    carriage.position.z=frame.travel*SLOT
    carriage.position.y=.003+frame.tension*.012
    carriage.rotation.x=frame.pitchKick
    carriage.rotation.z=frame.sway
  }}
}

