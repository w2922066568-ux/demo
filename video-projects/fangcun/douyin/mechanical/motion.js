import {clamp,mod,opening,MARK,TEETH} from './face.js'

export const DEFAULTS = Object.freeze({
  volume:72, muted:false, inertia:52, snap:64, tone:1,
  finish:0, haptic:true, follow:true, reduce:false
})

// A tooth pitch, not a radian, is the unit of travel in the mechanical model.
// 'phase' is spindle travel, 'index' the last seated detent, 'q' the rendered
// position with the spring pawl and its short recoil taken into account.
const STEP_TIME=1/360
const DEAD=.555
const SPRING=49
const PRESS=.078
export class Mechanism {
  constructor(settings={...DEFAULTS},feedback=()=>{}){
    this.settings=settings
    this.feedback=feedback
    this.time=0
    this.phase=0
    this.index=0
    this.q=0
    this.velocity=0
    this.mode='idle'
    this.target=0
    this.held=false
    this.shutUntil=-1
    this.inStroke=false
    this.press=0
    this.pressV=0
    this.iris=opening(0)
    this.tip=this.tipV=this.lift=this.liftV=this.flash=this.recoil=this.recoilV=0
    this.speed=0
    this.pan=0
    this.count=0
    this.strikes=0
    this.travel=0
    this.lastDirection=1
    this.history=[]
    this.quiet=false
  }
  get moving(){
    return this.mode!=='idle'&&this.mode!=='drag'
  }
  get active(){
    return this.moving || this.inStroke&&!this.held ||
      Math.abs(this.press-(this.inStroke?1:0))>.0001 || Math.abs(this.pressV)>.003 ||
      Math.abs(this.tipV)+Math.abs(this.liftV)+Math.abs(this.recoilV)>.0005 ||
      Math.abs(this.tip)+Math.abs(this.lift)+Math.abs(this.recoil)>.00008 ||
      Math.abs(this.iris-opening(this.q))>.00005 || this.speed>.002 || this.flash>.002
  }
  get strength(){return this.settings.snap*.01}
  get wheelSpeed(){
    return this.mode==='drag'?this.speed:Math.abs(this.velocity)
  }
  get frame(){
    return {q:this.q,press:this.press,
      blade:Math.max(.001,this.iris*(1-clamp((this.press-.01)*1.15,0,1))),
      flash:this.flash,tip:this.settings.reduce?0:this.tip,lift:this.settings.reduce?0:this.lift,
      finish:this.settings.finish}
  }
  send(kind,dir=0,speed=0,when=this.time){
    if(!this.quiet)this.feedback({kind,dir,speed,time:when,index:this.index,pan:this.pan})
  }
  impulse(dir,energy){
    if(this.settings.reduce)return
    this.tipV=clamp(this.tipV+dir*energy*.64,-1.65,1.65)
    this.liftV=clamp(this.liftV+energy*.34,-1,1.05)
  }
  tooth(dir,v,when){
    this.index+=dir
    this.count++
    this.lastDirection=dir
    const c=mod(this.index+MARK,TEETH)
    const kind=c%18===0?'lock':c%3===0?'mark':'tooth'
    if(this.quiet)return
    const weight=kind==='lock'?1:kind==='mark'?.71:.32
    const strength=.24+this.strength*.86
    this.recoilV+=dir*weight*strength*(1-clamp(v/95,0,.88))*6.6
    this.impulse(dir,weight*strength/(1+v*.058))
    this.send(kind,dir,v,when)
  }
  move(next,v,dt=0){
    const dx=next-this.phase
    const dir=Math.sign(dx)
    if(!dir)return
    // A hysteresis band stops a finger quivering on a crest from producing
    // duplicate clicks. Every crossed tooth gets its own arrival time.
    while((next-this.index)*dir>=DEAD){
      const frac=clamp((this.index+dir*DEAD-this.phase)/dx,0,1)
      this.tooth(dir,Math.abs(v),this.time-(1-frac)*dt)
    }
    this.phase=next
  }
  updatePose(){
    const gap=this.index-this.phase
    const v=this.wheelSpeed
    const drag=this.mode==='drag'
    const sense=(drag?.56:.39)*this.strength/(1+.036*v)
    this.q=this.phase+gap*sense+this.recoil
  }
  // Grab catches a moving spindle. Tapping again whilst idle is a one-tooth nudge.
  grab(pan=0){
    if(this.held)return false
    const catching=this.mode==='spin'||Math.abs(this.velocity)>4
    this.pan=clamp(pan,-1,1)
    if(catching){
      this.send('brake',this.lastDirection,Math.abs(this.velocity))
      this.impulse(this.lastDirection,.9)
    }
    this.mode='drag'
    this.velocity=0
    this.speed=0
    this.travel=0
    this.history=[{t:this.time,p:this.phase}]
    this.recoilV=0
    this.updatePose()
    return catching
  }
  drag(delta,pan=this.pan){
    if(this.mode!=='drag'||!Number.isFinite(delta))return
    const last=this.history[this.history.length-1]
    const dt=clamp(this.time-last.t,.001,.05)
    this.pan=clamp(pan,-1,1)
    const x=clamp(delta,-6,6)
    this.travel+=Math.abs(x)
    const v=Math.min(128,Math.abs(x/dt))
    this.speed+= (v-this.speed)*(1-Math.exp(-dt*80))
    this.move(this.phase+x,v,Math.min(.026,dt))
    if(this.time-last.t<.001 && this.history.length>1){
      last.p=this.phase
    }else{
      this.history.push({p:this.phase,t:this.time})
    }
    while(this.history.length>2 && this.history[1].t<this.time-.085)this.history.shift()
    this.updatePose()
  }
  flickVelocity(){
    const h=this.history,l=h.length-1
    if(l<1)return 0
    const age=this.time-h[l].t
    if(age>.081)return 0
    let sum=0,w=0,dir=0
    for(let i=l;i>0;i--){
      const dt=h[i].t-h[i-1].t
      const dx=h[i].p-h[i-1].p,back=h[l].t-h[i].t
      if(back>.073)break
      if(Math.abs(dx)>.012){
        if(dir!==0 && Math.sign(dx)!==dir)break
        dir=Math.sign(dx)
      }
      const k=Math.exp(-back*27)
      sum+=dx*k
      w+=Math.max(.0015,dt)*k
    }
    const estimate=sum/Math.max(.009,w)
    return clamp(estimate,-124,124)*clamp((.081-age)/.056,0,1)
  }
  release(cancel=false){
    if(this.mode!=='drag')return
    const v=this.flickVelocity()
    this.history=[]
    this.pan*=.5
    if(!cancel && this.travel>.23 && Math.abs(v)>5.55){
      this.mode='spin'
      this.velocity=91*Math.tanh(v*(.87+this.settings.inertia*.0035)/91)
    }else{
      this.settle()
    }
  }
  settle(){
    this.mode='spring'
    this.target=this.index
    this.velocity=clamp(this.velocity,-3,3)
  }
  nudge(delta){
    if(this.held||!delta)return
    const dir=Math.sign(delta)
    const current=this.mode==='spring'?this.target:this.index
    if(this.mode==='spin'&&dir!==this.lastDirection){
      this.send('brake',this.lastDirection,Math.abs(this.velocity))
    }
    this.target=clamp(current+Math.round(delta),this.index-6,this.index+6)
    this.pan=.38*dir
    this.mode='spring'
    this.velocity=dir*Math.max(9,Math.min(41,this.velocity*dir+7))
  }
  throwWheel(v){
    if(this.held)return
    this.mode='spin'
    this.velocity=clamp(v,-88,88)
  }
  push(){
    if(this.held)return
    const speed=this.wheelSpeed
    this.pan=0
    if(this.inStroke){this.inStroke=false;this.press=Math.min(.55,this.press)}
    this.held=this.inStroke=true
    this.strikes++
    this.shutUntil=this.time+PRESS
    this.history=[]
    this.velocity=0
    this.recoilV=0
    this.settle()
    this.pressV=27
    this.press=Math.max(.12,this.press)
    this.send('down',this.lastDirection,speed)
    this.impulse(-this.lastDirection,1.16+clamp(speed/36,0,.48))
    this.liftV=-.47
  }
  pop(){
    if(!this.held)return
    this.held=false
    if(this.time>=this.shutUntil)this.open()
  }
  open(){
    this.inStroke=false
    this.pressV=-14
    this.flash=1
    this.send('up')
    this.impulse(this.lastDirection,.52)
  }
  stop(){
    this.mode='idle'
    this.history=[]
    this.phase=this.q=this.target=this.index
    this.velocity=this.speed=0
    this.held=this.inStroke=false
    this.tip=this.tipV=this.press=this.pressV=this.recoil=this.recoilV=this.lift=this.liftV=this.flash=0
    this.iris=opening(this.q)
  }
  step(dt){
    this.time+=dt
    if(this.inStroke&&!this.held&&this.time>=this.shutUntil)this.open()
    if(this.mode==='spin'){
      const v=this.velocity, w=Math.abs(v), sign=Math.sign(v)
      const f=this.settings.inertia*.01
      // Viscous drag, sliding friction and the spring-loaded pawl climbing
      // and descending each ramp. The latter becomes perceptible near rest.
      const drag=(.58+2.58*(1-f)**1.63)*w+5.9+12*(1-f)+3.2*this.strength
      const pawl=20*this.strength*Math.sin(this.phase*Math.PI*2)
      const to=v-dt*(drag*sign+pawl)
      this.move(this.phase+dt*(v+to)*.5,v,dt)
      this.velocity=to
      if(to*sign<3.3+this.strength*1.1)this.settle()
    }else if(this.mode==='spring'){
      const k=SPRING+15*this.strength
      const accel=k*k*(this.target-this.phase)-1.42*k*this.velocity
      this.velocity+=accel*dt
      this.move(this.phase+this.velocity*dt,this.velocity,dt)
      if(Math.abs(this.target-this.phase)<.0009&&Math.abs(this.velocity)<.052){
        this.phase=this.index=this.target
        this.mode='idle'
        this.velocity=0
      }
    }
    this.speed*=Math.exp(-dt*17)
    this.recoilV+=(-14800*this.recoil-151*this.recoilV)*dt
    this.recoil+=this.recoilV*dt
    this.tipV+=(-11100*this.tip-107*this.tipV)*dt
    this.tip+=this.tipV*dt
    this.liftV+=(-14800*this.lift-117*this.liftV)*dt
    this.lift+=this.liftV*dt
    this.pressV+=((+this.inStroke-this.press)*5860-104*this.pressV)*dt
    this.press=clamp(this.press+this.pressV*dt,-.03,1.045)
    this.flash*=Math.exp(-dt*26)
    this.updatePose()
    this.iris+=(opening(this.q)-this.iris)*(1-Math.exp(-dt*86))
  }
  advanceTo(t){
    if(!Number.isFinite(t)||t<=this.time)return
    if(!this.active){this.time=t;return}
    if(t-this.time>5){
      this.stop()
      this.time=t
      return
    }
    while(this.time<t-1e-8){
      this.quiet=t-this.time>.085
      this.step(Math.min(STEP_TIME,t-this.time))
    }
    this.quiet=false
    this.time=t
  }
}

