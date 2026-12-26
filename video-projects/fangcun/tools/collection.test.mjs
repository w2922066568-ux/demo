import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mechanism} from '../src/mechanisms.js'
import {BUBBLES,ITEMS} from '../src/catalog.js'
import {DEFAULTS} from '../src/motion.js'
const point=(x,y)=>({x,y,r:Math.hypot(x,y),a:Math.atan2(x,-y)})
function rig(i,extra={}){
  const events=[]
  const m=mechanism(i,{...DEFAULTS,...extra},e=>events.push(e))
  const run=(t,hz=96)=>{
    const end=m.time+t
    while(m.time<end-1e-8)m.advanceTo(Math.min(end,m.time+1/hz))
  }
  return {m,run,events}
}
test('the five toys support a tap and return to rest',()=>{
  for(let i=0;i<5;i++){
    const {m,run,events}=rig(i)
    assert.ok(m.hit(point(0,0)))
    m.begin(point(0,0),19)
    run(.042)
    m.end(false,19)
    run(2.6)
    assert.ok(m.score>0,ITEMS[i].name)
    assert.ok(events.length>0)
    assert.equal(m.active,false,ITEMS[i].name)
    for(const e of events)assert.ok(e.time>=0&&e.time<.6)
  }
})
test('five magnetic wells each way, no duplicated end contacts',()=>{
  const {m,run,events}=rig(1)
  for(let i=0;i<8;i++){
    m.begin(point(0,m.pos*.235))
    for(let j=0;j<50;j++){
      run(.024)
      m.trace(point(0,(i%2?-1:1)*(-.47+j*.0235)))
    }
    run(.12);m.end();run(.55)
    assert.equal(m.index,i%2?-2:2)
    assert.equal(m.active,false)
  }
  assert.equal(m.score,32)
  assert.equal(events.filter(e=>e.kind==='slam').length,8)
  assert.equal(events.filter(e=>e.kind==='magnet').length,24)
})
test('slow midpoint release sits in well 03. A flick carries it beyond the finger',()=>{
  const {m,run}=rig(1)
  m.begin(point(0,-.47));run(.08);m.trace(point(0,.016));run(.3);m.end();run(.65)
  assert.equal(m.metric,'03')
  m.begin(point(0,.0));run(.009);m.trace(point(0,.14));m.end();run(.65)
  assert.equal(m.metric,'05')
})
test('lever has two stable positions and an over-centre snap',()=>{
  const {m,run,events}=rig(2)
  m.begin(point(-.5,0));run(.07);m.trace(point(-.235,0));run(.18);m.end();run(.4)
  assert.equal(events.length,0)
  assert.equal(m.metric,'OFF')
  for(let i=0;i<6;i++){
    const dir=i%2?-1:1
    m.begin(point(-.52*dir,0));run(.07)
    for(let k=0;k<=14;k++){m.trace(point((-.52+k*.071)*dir,0));run(.012)}
    m.end();run(.4)
    assert.equal(m.metric,i%2?'OFF':'ON')
    assert.equal(m.score,i+1)
    assert.ok(m.frame.indicator===(i%2?0:1)||Math.abs(m.frame.indicator-(i%2?0:1))<.002)
  }
})
test('an uninterrupted series of releases plays an impact for every pull',()=>{
  for(const duration of [.026,.062,.12,.25,.6,1.06]){
    const {m,run,events}=rig(3)
    for(let n=0;n<12;n++){
      m.push()
      run(duration)
      m.pop()
      run(.003)
    }
    run(1.8)
    assert.equal(m.active,false)
    assert.equal(m.score,12)
    assert.equal(events.filter(x=>x.kind==='spring').length,12)
    assert.equal(m.metric,'0%')
  }
})
test('plunger carries pull distance into collision energy, never emits a hit while held',()=>{
  let last=0
  for(const strength of [.14,.34,.69,1]){
    const {m,run,events}=rig(3)
    m.begin(point(0,.84))
    run(.045);m.trace(point(0,.84+.638*strength));run(1.4)
    assert.equal(m.score,0)
    assert.equal(m.metric,Math.round(strength*100)+'%')
    assert.equal(m.active,false)
    const t=m.time
    m.end();run(1.8)
    const hit=events.find(x=>x.kind==='spring')
    assert.ok(hit.time>t&&hit.time-t<.06)
    assert.ok(hit.amp>last)
    last=hit.amp
    assert.equal(m.active,false)
  }
})
test('a single fast swipe crosses three bubbles exactly once even when retraced',()=>{
  const {m,run}=rig(4)
  m.begin(point(0,-.59),1)
  m.trace(point(0,.59),1)
  m.trace(point(0,-.59),1)
  m.end(false,1)
  run(.4)
  assert.equal(m.score,3)
  assert.equal(m.metric,'3/7')
  assert.ok(m.frame.caps[0]>.99)
})
test('seven independent pointers, automatic ripple, and a second sweep',()=>{
  const {m,run,events}=rig(4)
  for(let i=0;i<7;i++)m.begin(point(...BUBBLES[i]),i)
  for(let i=0;i<7;i++)m.end(false,i)
  assert.equal(m.held,false)
  assert.equal(m.metric,'7/7')
  run(1.55)
  assert.equal(m.score,7)
  assert.equal(m.metric,'0/7')
  assert.equal(m.active,false)
  assert.deepEqual(events.slice(7).map(e=>e.index),[1,2,3,4,5,6,0])
  for(let i=0;i<7;i++){m.push();run(.15)}
  run(1.5)
  assert.equal(m.score,14)
  assert.equal(m.metric,'0/7')
})
test('rapid input, low/high damping, cancellation, and refocus leave a usable toy',()=>{
  for(const i of [0,1,2,3,4])for(const snap of [0,100])for(const inertia of [0,100]){
    const {m,run}=rig(i,{snap,inertia})
    for(let k=0;k<70;k++){
      m.begin(point(.58*Math.cos(k),.55*Math.sin(k)),1)
      run(.011)
      m.trace(point(.61*Math.sin(k*.73),1.124*Math.cos(k*.34)),1)
      run(.01)
      m.end(k%6===0,1)
      run(.008)
      for(const v of Object.values(m.frame))if(typeof v==='number')assert.ok(Number.isFinite(v))
    }
    m.stop();run(1.1)
    assert.equal(m.active,false,ITEMS[i].name)
    assert.equal(m.held,false)
    m.push();run(.42);m.pop();run(3)
    assert.equal(m.active,false,ITEMS[i].name)
  }
})

