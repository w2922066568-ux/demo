import bank from '../assets/sound.json'
import {clamp} from './face.js'

const pool={}
function preparePool(){if(Object.keys(pool).length)return;
for(const name of Object.keys(bank).filter(k=>Array.isArray(bank[k]))){
  pool[name]=bank[name].map(bytes=>{
    const raw=atob(bytes)
    const samples=new Float32Array(raw.length/2)
    for(let i=0;i<samples.length;i++){
      const n=raw.charCodeAt(i*2)+256*raw.charCodeAt(i*2+1)
      samples[i]=(n>32767?n-65536:n)/32768
    }
    return samples
  })
}
}
export const TIMBRES=[
  {name:'温润', rate:.81, tooth:.48,body:1.1, treble:-6.5,mid:2.1,cut:6300},
  {name:'清脆', rate:1.02,tooth:.87,body:.78, treble:-2.4,mid:1.15,cut:13300},
  {name:'厚重', rate:.73, tooth:.68,body:1.21,treble:-3.1,mid:3.3,cut:8800}
]
function satCurve(){
  const k=new Float32Array(8193)
  for(let i=0;i<k.length;i++){
    const x=i/(k.length-1)*2-1
    k[i]=Math.sign(x)*(.71+.16*Math.tanh((Math.abs(x)-.71)/.16))
    if(Math.abs(x)<.71)k[i]=x
  }
  return k
}
// The same sampler drives the toy and the offline performance render.
export class Foley {
  constructor(settings,seed=12809){
    this.settings=settings
    this.ctx=null
    this.seed=seed
    this.last={}
    this.lastClick=-100
    this.playing=new Set()
    this.now=0
    this.rate=1
    this.prev=-1
    this.muted=false
    this.unavailable=false
    this.raceLevel=0
  }
  random(){
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0
    return this.seed/4294967296
  }
  start(){
    if(this.offline||this.unavailable)return
    try{
      if(!this.ctx){
        const Audio=window.AudioContext||window.webkitAudioContext
        this.setup(new Audio({latencyHint:'interactive'}))
      }
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    }catch(e){
      this.unavailable=true
      console.warn('浏览器未开启音频',e)
    }
  }
  setup(ctx,offline=false){
    preparePool();
    this.ctx=ctx
    this.offline=offline
    this.buffers={}
    this.fxs=[]
    for(const name in pool){
      this.buffers[name]=pool[name].map(x=>{
        const data=ctx.createBuffer(1,x.length,bank.sampleRate)
        data.getChannelData(0).set(x)
        return data
      })
    }
    const filter=(type,freq,q=1)=>{
      const f=ctx.createBiquadFilter()
      f.type=type;f.frequency.value=freq;f.Q.value=q
      return f
    }
    this.master=ctx.createGain()
    this.trim=ctx.createGain()
    this.low=filter('lowshelf',560)
    this.high=filter('highshelf',3650)
    this.cut=filter('lowpass',13300,-2.5)
    const dc=filter('highpass',67,-2.9)
    const limiter=ctx.createWaveShaper()
    limiter.curve=satCurve()
    this.trim.connect(dc).connect(this.low).connect(this.high)
      .connect(this.cut).connect(this.master).connect(limiter).connect(ctx.destination)
    // A real recording of the race rides under the individual mechanical events.
    this.race=ctx.createBufferSource()
    this.race.buffer=this.buffers.race[0]
    this.race.loop=true
    this.raceGain=ctx.createGain()
    this.raceGain.gain.value=0
    this.race.connect(this.raceGain).connect(this.trim)
    this.race.start(0)
    this.apply(true)
  }
  apply(immediate=false,now=this.now){
    if(!this.ctx)return
    const time=this.offline?now:this.ctx.currentTime
    const set=(p,v)=>{
      if(immediate){p.setValueAtTime(v,time);return}
      p.setTargetAtTime(v,time,.009)
    }
    const {tone,muted,volume}=this.settings
    const t=TIMBRES[tone]
    set(this.low.gain,t.mid)
    set(this.high.gain,t.treble)
    set(this.cut.frequency,t.cut)
    set(this.master.gain,muted||this.muted?0:1.04*Math.pow(volume/100,1.58))
  }
  sample(type,t,rate,gain,pan=0,pick=-1){
    if(!this.ctx||gain<.001)return
    const ctx=this.ctx
    const options=this.buffers[type]
    let id=Math.floor(this.random()*options.length)
    if(id===this.last[type])id=(id+1)%options.length
    if(pick>=0)id=pick%options.length
    this.last[type]=id
    const src=ctx.createBufferSource(),g=ctx.createGain()
    src.buffer=options[id]
    src.playbackRate.value=rate
    g.gain.value=gain
    src.connect(g)
    let p
    if(ctx.createStereoPanner&&pan!==0){
      p=ctx.createStereoPanner()
      p.pan.value=clamp(pan,-.36,.36)
      g.connect(p).connect(this.trim)
    }else g.connect(this.trim)
    if(!this.offline){
      this.playing.add(src)
      src.onended=()=>{
        src.disconnect();g.disconnect();p?.disconnect()
        this.playing.delete(src)
      }
    }
    src.start(t)
  }
  hear(event){
    if(!this.ctx||this.settings.muted||this.muted||!this.settings.volume)return
    const {kind,dir,pan,speed,time,index,amp=1}=event
    const t=TIMBRES[this.settings.tone]
    const isClick=['tooth','lock','mark'].includes(kind)
    const fast=clamp((speed-4)/68,0,1)
    const jitter=()=>this.random()*2-1
    const level=1+.043*jitter()
    const seat=(this.settings.snap-50)*.004
    const pitch=1+(.03*jitter())+.012*dir
    const place=pan*.166+.048*Math.sin(index*.1745)
    let at=this.offline?time:this.ctx.currentTime+.0003+Math.max(0,event.after||0)
    const weight=pitch*(.39+.59*t.rate)
    if(isClick){
      const lock=kind==='lock', mark=kind==='mark'
      // Preserve spacing when two detents are crossed between animation frames.
      // A stalled frame must never leave an audible backlog after braking.
      const queue=this.lastClick-at
      if(queue>.014&&!mark&&!lock)return
      if(!this.offline)at=Math.max(at,Math.min(at+.022,this.lastClick+.0095))
      this.lastClick=at
      const size=(lock?1.16:mark?.97:.76)*(1-.36*fast)
      const base=pitch*t.rate*(1+.084*fast)*(lock?.838:mark?.926:1)
      const gain=(.955+seat)*size*level
      this.sample('tooth',at,base,gain*t.tooth*.94,place)
      const body=(lock?.84:mark?.67:.47)*(.94+seat*.54)
      this.sample('core',at+.0014+this.random()*.001,base*.86+.099,gain*t.body*body,place*.54)
    }else if(kind==='down'){
      const weight=clamp(speed/26,0,1)
      this.lastClick=at-.02
      this.sample('down',at,(.52+t.rate*.41)*pitch,1.12*level,0)
      this.sample('core',at+.002,.73*pitch,(.32+weight*.27)*t.body,-.04)
      if(weight>.12)this.sample('tooth',at+.008,.69*pitch,.32*weight,.13)
    }else if(kind==='up'){
      this.sample('up',at,(.34+.68*t.rate)*pitch,.73*level,.036)
      this.sample('core',at+.004,.95*pitch,.295*t.body,-.025)
    }else if(kind==='brake'){
      const strength=clamp(speed/35,.12,1)
      this.sample('core',at,.65+.06*jitter(),.62+.35*strength,place)
      this.sample('tooth',at+.006,.74*pitch,.44*level,place)
    }else if(kind==='slide'){
      this.sample('rail',at,.71*weight,.082*amp,place,dir<0?2:3)
    }else if(kind==='magnet'||kind==='slam'){
      const end=kind==='slam'
      const hit=end?1.04:.63
      const base=(end?.80:1.06)*weight*(1+.025*index)
      if(!this.offline){
        if(at<this.lastClick+.011&&!end)return
        at=Math.max(at,this.lastClick+.009)
      }
      this.lastClick=at
      this.sample('seat',at,base,hit*amp*(.58+.39*t.tooth),place)
      this.sample('core',at+.0009,base*.84,hit*amp*(end?.82:.63)*t.body,place*.49)
      if(end)this.sample('down',at+.009,base*.94,.39*amp,place)
    }else if(kind==='on'||kind==='off'){
      this.sample(kind,at,weight,1.04*amp,place)
      this.sample('core',at+.0017,weight*(kind==='on'?.96:.72),amp*.67*t.body,place*.6)
      this.sample('tooth',at+.012,weight*.88,.20*amp*t.tooth,place)
    }else if(kind==='wind'){
      this.sample('wind',at,weight*1.15,.145*amp,place,0)
    }else if(kind==='creak'){
      this.sample('wind',at,weight*(.89+.25*amp),.053+.056*amp,place,1)
    }else if(kind==='taut'){
      this.sample('tooth',at,.68*weight,.45,place,4)
      this.sample('core',at+.002,.85*weight,.31*t.body,place)
    }else if(kind==='spring'){
      const vol=.32+.71*amp
      this.sample('spring',at,weight*(1.18-amp*.22),vol*.86,place,amp>.69?0:2)
      this.sample('down',at+.002,weight*.71,vol*.77*t.body,.02)
      this.sample('core',at+.004,weight*.62,.45*vol,-.012)
    }else if(kind==='popIn'||kind==='popOut'){
      const inside=kind==='popIn', deep=index===0
      const bend=(.96+index*.013)*(inside?.964:1.13)*(deep?.85:1)
      this.sample('pop',at,(.31+.69*weight)*bend,(inside?.64:.56)*amp,pan*.27,
        inside?[2,0,4,1,0,4,2][index]:[5,3,1,3,5,1,3][index])
      this.sample('core',at+.003,weight*(deep?.62:.85),.095*t.body*amp,place)
    }
  }
  rolling(speed,now){
    if(!this.ctx)return
    this.now=now
    const t=this.offline?now:this.ctx.currentTime
    const normalized=clamp((Math.abs(speed)-1.7)/65,0,1)
    const level=.070*Math.pow(normalized,.66)
    if(Math.abs(this.raceLevel-level)<.00028 && (level!==0||this.raceLevel===0))return
    this.raceLevel=level
    this.raceGain.gain.setTargetAtTime(level,t,level===0?.008:.022)
    this.race.playbackRate.setTargetAtTime(.62+normalized*.64,t,.036)
  }
  silence(value){
    if(value){
      this.rolling(0,this.now)
      for(const src of this.playing)try{src.stop()}catch{}
    }
    this.muted=value
    this.apply()
  }
}

