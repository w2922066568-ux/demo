import {BUBBLES,BUBBLE_R,SLOT,fmtStop} from './catalog.js'
import {clamp,mod,STEP,TAU} from './face.js'
import {Mechanism,DEFAULTS} from './motion.js'

// A common gesture interface, with separate state and energy models for
// a rotary detent, linear attraction, an over-centre latch, a plunger and
// invertible silicone domes. All clocks are in seconds.
export class Iris extends Mechanism {
  item=0
  get score(){return this.count+this.strikes}
  get metric(){const n=fmtStop(this.index);return n>=10?String(n):n.toFixed(1)}
  hit(p){return p.r<=.574?'press':p.r<=1.16?'drag':''}
  begin(p){
    this.startT=this.time
    this.point=p
    this.didMove=false
    if(this.hit(p)==='press'){this.push();this.action='shutter'}
    else{this.caught=this.grab(p.x);this.action='dial'}
  }
  trace(p){
    if(this.action!=='dial')return
    const last=this.point
    if(last.r>.26&&p.r>.26){
      const da=mod(p.a-last.a+Math.PI,TAU)-Math.PI
      if(Math.abs(da)<1.45)this.drag(da/STEP,p.x)
    }
    this.didMove=true
    this.point=p
  }
  end(cancel=false){
    if(this.action==='dial'){
      const tapped=!this.didMove&&!this.caught&&!cancel&&this.time-this.startT<.32
      this.release(cancel)
      if(tapped)this.nudge(this.point.x<-.044?-1:1)
    }else if(this.action==='shutter')this.pop()
    this.action=''
  }
}

class Base {
  constructor(settings,feedback){
    this.settings=settings
    this.feedback=feedback
    this.time=this.count=this.index=this.sway=this.leanV=this.jump=this.jumpV=0
    this.held=this.quiet=false
    this.pos=this.speed=0
  }
  get score(){return this.count}
  get wheelSpeed(){return 0}
  get moving(){return this.active}
  get strength(){return this.settings.snap/100}
  get inertia(){return this.settings.inertia/100}
  get active(){
    return this.needsStep||Math.abs(this.leanV)+Math.abs(this.jumpV)>.003||Math.abs(this.sway)+Math.abs(this.jump)>.0001
  }
  get frame(){
    return {item:this.item,finish:this.settings.finish,
      tip:this.settings.reduce?0:this.sway,lift:this.settings.reduce?0:this.jump,travel:this.pos}
  }
  emit(kind,amp=1,dir=1,pan=0,i=this.index,add=true,delay=0){
    if(add)this.count++
    if(!this.quiet)this.feedback({kind,time:this.time+delay,after:delay,amp,dir,pan,speed:amp*16,index:i})
  }
  thump(level,dir){
    this.leanV=clamp(this.leanV+dir*level*.59,-1.44,1.44)
    this.jumpV=clamp(this.jumpV+level*.49,-1.1,1.1)
  }
  advanceTo(t){
    if(t<=this.time||!Number.isFinite(t))return
    if(!this.active){this.time=t;return}
    if(t-this.time>2.5)this.time=t-2.5
    while(t-this.time>1e-8){
      const dt=Math.min(t-this.time,1/360)
      this.time+=dt
      this.quiet=t-this.time>.11
      this.step(dt)
      this.leanV+=(-12000*this.sway-113*this.leanV)*dt
      this.sway+=this.leanV*dt
      this.jumpV+=(-14600*this.jump-118*this.jumpV)*dt
      this.jump+=this.jumpV*dt
    }
    this.quiet=false
    this.time=t
  }
  stop(){
    this.jump=this.jumpV=this.sway=this.leanV=this.speed=0
    this.held=false
  }
}

// Five magnetic wells. The raw hand motion and the visible plate differ a
// little on each ramp. A fast release projects into the next attainable well.
export class Shift extends Base {
  item=1
  constructor(...args){
    super(...args)
    this.pos=this.index=this.aim=this.raw=this.goal=-2
    this.wrist=this.wristV=this.tension=this.v=this.delta=0
    this.lastDir=-1
    this.lastSlide=-8
    this.travelling=false
  }
  get metric(){return '0'+(this.index+3)}
  hit(p){return Math.abs(p.x)<.77&&Math.abs(p.y)<1.23?'drag':''}
  get needsStep(){return this.travelling||Math.abs(this.pos-this.goal)>.00012||Math.abs(this.v)>.001||
    Math.abs(this.wristV)>.001||Math.abs(this.wrist)>.0001||this.tension>.001}
  get frame(){
    return {...super.frame,pitchKick:this.settings.reduce?0:this.wrist,tension:this.tension,
      sway:this.settings.reduce?0:this.sway*.66}
  }
  get wheelSpeed(){return Math.min(47,Math.abs(this.v)*.87)}
  glide(sign,amount){
    if(this.time-this.lastSlide<.19)return
    this.lastSlide=this.time
    this.emit('slide',amount,sign,sign*.35,0,false)
  }
  begin(p){
    this.held=true
    this.travelling=false
    this.start=this.last=p.y
    this.raw=this.startPos=this.goal=this.pos
    this.when=this.time
    this.delta=this.speed=0
    this.gestureDir=0
    this.wristV=-.38
  }
  mark(dir,speed,delay){
    this.index+=dir
    this.lastDir=dir
    const end=Math.abs(this.index)===2
    const force=(.56+.43*this.strength)*(.75+clamp(speed*.014,0,.36))
    this.emit(end?'slam':'magnet',force,dir,this.index*.33,this.index,true,delay)
    this.wristV+=dir*force*(end?1.86:.85)
    this.thump(force*(end?1.05:.46),dir)
    this.tension=1
  }
  cross(x,v){
    const d=Math.sign(x-this.index)
    let lag=0
    while((x-this.index)*d>.523&&Math.abs(this.index+d)<=2){
      this.mark(d,Math.abs(v),lag)
      lag+=.014
    }
  }
  trace(p){
    if(!this.held)return
    const elapsed=clamp(this.time-this.when,.003,.072)
    const delta=(p.y-this.last)/SLOT
    this.delta+=Math.abs(delta)
    if(Math.abs(delta)>.001){
      const speed=clamp(delta/elapsed,-34,34)
      if(this.speed*speed<0)this.speed*=.19
      this.speed+=(speed-this.speed)*(1-Math.exp(-elapsed*89))
      this.last=p.y;this.when=this.time
    }
    this.raw=this.startPos+(p.y-this.start)/SLOT
    const x=clamp(this.raw,-2.05,2.05)
    if(this.delta>.1&&Math.abs(x-this.pos)>.075&&Math.sign(delta)!==this.gestureDir){
      this.gestureDir=Math.sign(delta)
      this.glide(this.gestureDir,.62)
    }
    this.cross(x,this.speed)
    const force=.06+.58*this.strength
    this.goal=x+(this.index-x)*force
    this.pos+=(this.goal-this.pos)*.72
    this.v*=.4
  }
  settle(goal){
    this.held=false
    this.goal=this.aim=clamp(Math.round(goal),-2,2)
    this.travelling=true
    if(Math.abs(this.goal-this.pos)>.61)this.glide(Math.sign(this.goal-this.pos),1)
  }
  end(cancel=false){
    if(!this.held)return
    this.held=false
    if(cancel){this.settle(this.index);return}
    if(this.delta<.13){this.push();return}
    const v=this.speed*clamp((.082-(this.time-this.when))/.046,0,1)
    this.v=v*.48
    const projected=clamp(this.raw,-2,2)+v*(.023+this.inertia*.068)
    this.settle(Math.abs(v)<3?this.index:projected)
  }
  push(){
    if(this.held)return
    const from=this.travelling?this.goal:this.index
    const side=from===0?-this.lastDir:-Math.sign(from)
    this.settle(2*side)
  }
  pop(){}
  nudge(delta){
    if(!this.held)this.settle((this.travelling?this.goal:this.index)+delta)
  }
  step(dt){
    const k=this.held?112:38+this.strength*14-this.inertia*6
    const drag=this.held?1.51:1.36-.29*this.inertia
    this.v+=(k*k*(this.goal-this.pos)-k*drag*this.v)*dt
    this.v=clamp(this.v,-25,25)
    this.pos+=this.v*dt
    if(this.pos>2.044||this.pos< -2.044){
      this.pos=clamp(this.pos,-2.044,2.044)
      this.v*=-.172
    }
    if(!this.held&&this.travelling){
      this.cross(this.pos,this.v)
      if(Math.abs(this.goal-this.pos)<.001&&Math.abs(this.v)<.061){
        this.travelling=false
        this.pos=this.index=this.goal
        this.v=0
      }
    }
    this.tension*=Math.exp(-dt*35)
    this.wristV+=(-8800*this.wrist-97*this.wristV)*dt
    this.wrist+=this.wristV*dt
  }
  stop(){
    super.stop()
    this.travelling=false
    this.raw=this.pos=this.goal=this.index
    this.v=this.wrist=this.wristV=this.tension=0
  }
}

export class Latch extends Base {
  item=2
  constructor(...args){
    super(...args)
    this.goal=this.pos=this.index=this.side=-1
    this.light=0
    this.fired=false
  }
  get metric(){return this.index===1?'ON':'OFF'}
  get frame(){return {...super.frame,indicator:this.light}}
  get needsStep(){
    return Math.abs(this.pos-this.goal)>.0001||Math.abs(this.speed)>.001||
      Math.abs((this.index+1)*.5-this.light)>.001||this.side!==this.index
  }
  hit(p){return Math.abs(p.x)<1.09&&Math.abs(p.y)<.89?'drag':''}
  begin(p){
    this.held=true
    this.start=p.x
    this.from=this.side
    this.fired=false
    this.dist=0
    this.goal=this.side*.89
  }
  trace(p){
    if(!this.held)return
    const dx=p.x-this.start
    this.dist=Math.max(this.dist,Math.abs(dx))
    const raw=clamp(this.from+dx*2.28,-1,1)
    if(raw*this.side<-(.015+.12*this.strength)){
      this.switchTo(-this.side)
      this.fired=true
      this.start=p.x
      this.from=this.side
    }else if(!this.fired||Math.abs(dx)>.09){
      this.goal=this.side*(.2+.8*clamp(this.side*raw,0,1))
    }
  }
  end(cancel=false){
    if(!this.held)return
    this.held=false
    if(!cancel&&!this.fired&&this.dist<.214)this.switchTo(-this.side)
    else this.goal=this.side
  }
  switchTo(side){
    // A second tap immediately after release must seat the previous contact.
    if(this.side!==this.index&&side!==this.side)this.contact()
    this.side=this.goal=side
    this.speed=side*(9+11*this.strength)
  }
  contact(){
    this.index=this.side
    const force=.68+.37*this.strength
    this.thump(force*1.5,-this.side)
    this.emit(this.side>0?'on':'off',force,this.side,this.side*.87)
  }
  push(){if(!this.held)this.switchTo(-this.side)}
  pop(){}
  nudge(delta){if(!this.held&&this.side!==Math.sign(delta))this.switchTo(Math.sign(delta))}
  step(dt){
    const spring=57+this.strength*19
    const damp=this.goal===this.side?1.47-this.inertia*.58:1.6
    this.speed+=dt*(spring*spring*(this.goal-this.pos)-spring*damp*this.speed)
    this.pos+=this.speed*dt
    if(this.side!==this.index&&this.pos*this.side>.59)this.contact()
    if(Math.abs(this.pos)>1.062){
      this.pos=1.062*Math.sign(this.pos)
      this.speed*=-.185
    }
    this.light+=((this.index+1)*.5-this.light)*(1-Math.exp(-dt*38))
  }
  stop(){
    super.stop()
    this.pos=this.goal=this.side=this.index
    this.light=(1+this.index)*.5
  }
}

export class Plunger extends Base {
  item=3
  constructor(...args){
    super(...args)
    this.mode='rest'
    this.goal=this.peak=this.vibe=this.resonance=this.bend=0
    this.lastSound=-1
  }
  get metric(){return Math.round(clamp(this.pos,0,1)*100)+'%'}
  get frame(){
    return {...super.frame,sway:this.settings.reduce?0:this.sway*1.8,
      tension:this.pos,vibe:this.settings.reduce?0:this.vibe}
  }
  get needsStep(){
    if(this.mode==='pull'&&(this.manual||this.goal===1)&&
        Math.abs(this.pos-this.goal)<.0001&&Math.abs(this.speed)<.001)return false
    return this.mode!=='rest'||Math.abs(this.vibe)+Math.abs(this.resonance)>.0004
  }
  get wheelSpeed(){return this.held?Math.abs(this.speed)*4:0}
  hit(p){return Math.abs(p.x)<.8&&p.y> -1.42&&p.y<1.21+this.pos*.638?'drag':''}
  begin(p){
    if(this.mode==='fire'||this.mode==='tap'){
      if(this.mode==='tap')this.peak=Math.max(.32,this.pos)
      this.impact()
      this.speed=0
    }
    this.held=true
    this.mode='pull';this.t0=this.time;this.start=p.y
    this.from=this.pos
    this.goal=Math.max(this.pos,.12)
    this.peak=this.goal
    this.manual=false
    this.taps=0
    this.speed=Math.max(0,this.speed)
    this.emit('wind',.48,1,0,0,false)
  }
  trace(p){
    if(!this.held)return
    const dy=(p.y-this.start)/.638
    if(Math.abs(dy)>.035)this.manual=true
    if(!this.manual)return
    this.goal=clamp(this.from+dy,.015,1)
    this.pos+=.43*(this.goal-this.pos)
    this.peak=Math.max(this.goal,this.peak)
  }
  end(cancel=false){
    if(!this.held)return
    this.held=false
    if(cancel){this.mode='settle';this.goal=0;return}
    if(!this.manual&&this.time-this.t0<.18&&this.pos<.38){
      this.goal=.45
      this.mode='tap'
      this.releaseTime=this.time+.055
    }else{
      this.fire()
    }
  }
  fire(){
    this.mode='fire'
    this.held=false
    this.peak=Math.max(this.pos,.055)
    this.speed=Math.min(this.speed,0)
    this.goal=0
  }
  impact(){
    const momentum=clamp(.175+Math.pow(this.peak,.67)*(.52+this.strength*.35),.21,1.15)
    this.mode='settle'
    this.pos=0
    this.speed=-this.speed*(.067+.195*this.inertia)
    this.thump(1.27*momentum,-1)
    this.resonance=momentum*(42+48*this.inertia)
    this.emit('spring',momentum,-1,-.22)
  }
  push(){if(!this.held)this.begin({y:0})}
  pop(){this.end()}
  nudge(delta){
    if(this.held)return
    this.begin({y:0})
    this.manual=true
    this.mode='tap'
    this.goal=delta<0?.43:.988
    this.releaseTime=this.time+.132
  }
  step(dt){
    if(this.mode==='pull'){
      if(!this.manual){
        const h=clamp((this.time-this.t0-.09)/.78,0,1)
        this.goal=Math.max(this.from,.12+.88*h)
      }
      const clicks=[.30,.58,.84,.986]
      while(this.taps<clicks.length && this.pos>=clicks[this.taps]){
        if(this.time-this.lastSound>.075||this.taps===3){
          this.emit(this.taps===3?'taut':'creak',this.pos,1,0,this.taps,false)
          this.lastSound=this.time
        }
        this.taps++
      }
    }
    if(this.mode==='tap'&&this.time>=this.releaseTime)this.fire()
    if(this.mode==='fire'){
      const spring=31+this.strength*21
      this.speed-=dt*(this.pos*spring*spring+this.speed*9.5+21)
      this.pos+=this.speed*dt
      if(this.pos<=0)this.impact()
    }else if(this.mode!=='rest'){
      const returning=this.mode==='settle'
      const k=returning?70:this.mode==='tap'?53:79
      const damper=returning?1.6-this.inertia*.76:1.48
      this.speed+=dt*((this.goal-this.pos)*k*k-this.speed*damper*k)
      this.pos=clamp(this.pos+dt*this.speed,0,1)
      if((this.pos===0&&this.speed<0)||(this.pos===1&&this.speed>0))this.speed=0
      if(returning&&this.pos<.0001&&Math.abs(this.speed)<.01)this.mode='rest'
    }
    this.resonance+=(-11500*this.vibe-(33-16*this.inertia)*this.resonance)*dt
    this.vibe+=this.resonance*dt
  }
  stop(){
    super.stop()
    this.mode='rest'
    this.pos=this.goal=this.vibe=this.resonance=0
  }
}

export class Pop extends Base {
  item=4
  constructor(...args){
    super(...args)
    this.target=Array(7).fill(0)
    this.height=Array(7).fill(0)
    this.vel=Array(7).fill(0)
    this.gestures=new Map()
    this.next=-1
    this.queue=[]
    this.cursor=0
  }
  get metric(){return this.target.reduce((a,b)=>a+b,0)+'/7'}
  get frame(){return {...super.frame,caps:this.height.slice()}}
  get needsStep(){
    return this.next>=0||this.height.some((x,i)=>Math.abs(x-this.target[i])>.0001||Math.abs(this.vel[i])>.001)
  }
  locate(p,r=.29){
    let best=-1
    for(let i=0;i<7;i++){
      const d=Math.hypot(p.x-BUBBLES[i][0],p.y-BUBBLES[i][1])
      if(d<r){best=i;r=d}
    }
    return best
  }
  hit(p){
    if(this.locate(p,.311)>=0)return 'press'
    return p.r<1.06?'glide':''
  }
  flip(i,automatic=false,delay=0){
    if(i<0||i>=7)return
    if(!automatic){this.next=-1;this.queue=[];this.cursor=(i+1)%7}
    const down=+(!this.target[i])
    this.index=i
    this.target[i]=down
    const [x]=BUBBLES[i]
    const dir=down?1:-1
    this.vel[i]=dir*(12+9*this.strength)
    this.height[i]=clamp(this.height[i]+dir*.14,0,1)
    this.thump(automatic?.18:.33,x<0?-1:1)
    this.emit(down?'popIn':'popOut',(.68+.36*this.strength)*(automatic?.72:1),dir,x*1.52,i,!automatic,delay)
    if(!automatic&&this.target.every(Boolean)){
      this.queue=[1,2,3,4,5,6,0]
      this.next=this.time+.31
    }
  }
  begin(p,id=0){
    const g={prev:p,seen:new Set()}
    this.gestures.set(id,g)
    this.held=true
    const i=this.locate(p,.31)
    if(i>=0){g.seen.add(i);this.flip(i)}
  }
  trace(p,id=0){
    const g=this.gestures.get(id)
    if(!g)return
    const from=g.prev,dx=p.x-from.x,dy=p.y-from.y
    const steps=clamp(Math.ceil(Math.hypot(dx,dy)/.064),1,50)
    let delay=0
    for(let k=1;k<=steps;k++){
      const i=this.locate({x:from.x+dx*k/steps,y:from.y+dy*k/steps},BUBBLE_R+.014)
      if(i>=0&&!g.seen.has(i)){
        g.seen.add(i);this.flip(i,false,delay)
        delay+=.026
      }
    }
    g.prev=p
  }
  end(cancel=false,id=0){
    this.gestures.delete(id)
    this.held=this.gestures.size>0
  }
  step(dt){
    if(this.next>=0&&this.time>=this.next){
      this.flip(this.queue.shift(),true)
      this.next=this.queue.length?this.time+.073:-1
    }
    const k=59+this.strength*31,damp=1.41-.58*this.inertia
    for(let i=0;i<7;i++){
      this.vel[i]+=dt*(k*k*(this.target[i]-this.height[i])-k*damp*this.vel[i])
      this.height[i]=clamp(this.height[i]+this.vel[i]*dt,-.06,1.043)
    }
  }
  push(){
    const at=this.target.findIndex((_,k)=>!this.target[(k+this.cursor)%7])
    if(at>=0)this.flip((at+this.cursor)%7)
    else this.flip(this.cursor)
  }
  pop(){}
  nudge(delta){
    this.flip(mod(this.cursor+(delta<0?-2:0),7))
  }
  stop(){
    super.stop()
    this.gestures.clear()
    if(this.next>=0){this.target.fill(0);this.next=-1;this.queue=[]}
    this.height=this.target.slice()
    this.vel.fill(0)
  }
}

export const TYPES=[Iris,Shift,Latch,Plunger,Pop]
export const mechanism=(n,s={...DEFAULTS},f=()=>{})=>new TYPES[n](s,f)

