import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mechanism,DEFAULTS} from '../src/motion.js'
import {fstop,opening,mod,STOPS,MARK,TEETH} from '../src/face.js'
import {diaphragm} from '../src/geometry.js'

function rig(opts={}){
  const events=[]
  const m=new Mechanism({...DEFAULTS,...opts},e=>events.push(e))
  function run(tt,hz=120){
    const end=m.time+tt
    while(m.time<end-1e-9)m.advanceTo(Math.min(end,m.time+1/hz))
  }
  return {m,events,run}
}
function atRest(m){
  assert.equal(m.active,false)
  assert.equal(m.mode,'idle')
  assert.equal(m.index,Math.round(m.index))
  assert.ok(Math.abs(m.q-m.index)<.001)
  assert.ok(Math.abs(m.phase-m.index)<1e-8)
  assert.ok(Math.abs(m.iris-opening(m.index))<.0001)
  assert.equal(m.velocity,0)
}
test('symmetric cam and scale match on both directions over the seam',()=>{
  for(let i=-TEETH*4;i<=TEETH*4;i++){
    const k=mod(i+MARK,TEETH)
    if(k%3===0)assert.equal(fstop(i),STOPS[k/3])
    assert.ok(Math.abs(fstop(i)-fstop(-i-2*MARK))<1e-8)
    assert.ok(Number.isFinite(opening(i))&&opening(i)>.05&&opening(i)<.4)
  }
})
test('one complete slow drag = 36 individual events, 12 accents incl. 2 end stops',()=>{
  for(let dir of [-1,1]){
    const {m,events,run}=rig()
    m.grab()
    for(let i=0;i<360;i++){run(.011);m.drag(dir*.1)}
    run(.2);m.release();run(.5)
    atRest(m)
    assert.equal(events.filter(x=>x.kind==='mark').length,10)
    assert.equal(events.filter(x=>x.kind==='lock').length,2)
    assert.equal(events.length,36)
    assert.equal(m.index,dir*36)
    assert.ok(events.every((e,i)=>e.index===(i+1)*dir))
  }
})
test('a fractional drag returns without a spurious tick. The crest has hysteresis',()=>{
  const {m,events,run}=rig()
  m.grab()
  run(.12);m.drag(.485);run(.12);m.release();run(.7)
  atRest(m);assert.equal(events.length,0)
  m.grab();run(.1);m.drag(.565)
  assert.equal(events.length,1)
  for(let i=0;i<60;i++){run(.009);m.drag(i%2===0?-.082:.082)}
  assert.equal(events.length,1)
  run(.1);m.drag(-.16);run(.2);m.release();run(.65)
  atRest(m);assert.equal(events.length,2);assert.equal(m.index,0)
})
test('releasing with a still finger cancels momentum. Reversal uses the last gesture',()=>{
  const {m,events,run}=rig()
  m.grab()
  for(let i=0;i<8;i++){run(.009);m.drag(.7)}
  for(let i=0;i<2;i++){run(.012);m.drag(-.68)}
  assert.ok(m.flickVelocity()<-20)
  run(.125)
  assert.equal(m.flickVelocity(),0)
  const current=events.length
  m.release();run(1);atRest(m)
  assert.equal(events.length,current)
})
test('momentum increases monotonically with the slider, in either direction',()=>{
  for(const dir of [-1,1]){
    let last=-1
    for(const inertia of [0,20,40,60,80,100]){
      const {m,run}=rig({inertia})
      m.throwWheel(dir*58);run(6)
      atRest(m)
      assert.ok(m.count>last)
      assert.equal(m.index,m.count*dir)
      last=m.count
    }
  }
})
test('frame pacing does not amplify the flywheel',()=>{
  for(const v of [14,35,64,88,-60,-25]){
    const positions=[]
    for(const fps of [20,24,30,45,50,60,90,120,144,165,240]){
      const {m,run,events}=rig()
      m.throwWheel(v);run(3,fps)
      atRest(m)
      assert.equal(events.length,m.count)
      positions.push(m.index)
    }
    assert.ok(Math.max(...positions)-Math.min(...positions)<=1)
  }
})
test('sliding forward and braking with the shutter stops all later ticks',()=>{
  const {m,run,events}=rig()
  m.throwWheel(80);run(.32)
  const turn=m.index
  m.push();run(.16)
  assert.ok(m.frame.blade<.002)
  run(6)
  assert.ok(m.held&&m.press>.98)
  m.pop();run(.5)
  atRest(m)
  assert.equal(m.index,turn)
  assert.deepEqual(events.slice(-2).map(x=>x.kind),['down','up'])
})
test('even a 1 ms tap yields full travel and a separate audible return',()=>{
  const {m,run,events}=rig()
  m.push();run(.001);m.pop();run(.039)
  assert.ok(m.frame.blade<.002)
  run(.51)
  atRest(m)
  assert.ok(events[1].time-events[0].time>=.078)
  assert.equal(m.strikes,1)
})
test('fast alternating inputs and extreme preferences stay bounded',()=>{
  let s=169
  const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
  for(const snap of [0,64,100])for(const inertia of [0,100]){
    const {m,run}=rig({snap,inertia})
    for(let i=0;i<350;i++){
      run(.01+rand()*.06,72)
      if(i%5===0){m.push();run(rand()*.1);m.pop()}
      else if(i%3===0){
        m.grab()
        for(let j=0;j<6;j++){run(.006);m.drag((rand()-.5)*2.5)}
        m.release()
      }else m.nudge(Math.sign(rand()-.5))
      assert.ok(Number.isFinite(m.q)&&Math.abs(m.phase-m.index)<.56)
      assert.ok(m.frame.blade>0 && m.frame.blade<.39)
    }
    run(6)
    atRest(m)
  }
})
test('nudge and keyboard repeats retain exact tooth count',()=>{
  const {m,run,events}=rig()
  for(let i=0;i<71;i++){m.nudge(1);run(.035)}
  run(.7);atRest(m)
  assert.equal(m.index,71)
  assert.equal(events.length,71)
  for(let i=0;i<36;i++){m.nudge(-1);run(.09)}
  run(1);atRest(m)
  assert.equal(m.index,35)
  assert.equal(events.length,107)
})
test('geometry stays finite at every point in a full shutter throw',()=>{
  const iris=diaphragm()
  for(let i=0;i<=40;i++){
    iris.set(i/40*.39)
    for(const attr of ['position','normal']){
      assert.ok(iris.geometry.getAttribute(attr).array.every(Number.isFinite))
    }
  }
})

