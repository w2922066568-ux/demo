import {FINISHES,clamp} from './face.js'
import {instrument} from './instrument.js'
import previews from '../assets/previews.json'
import {ITEMS} from './catalog.js'
import {mechanism} from './mechanisms.js'
import {DEFAULTS} from './motion.js'
import {Foley} from './audio.js'
import {fallback} from './fallback.js'

const $=id=>document.getElementById(id)
const app=$('app'), stage=$('stage'), panel=$('panel'), scrim=$('scrim')
const count=$('count'),pulse=$('pulse'),fnum=$('aperture').querySelector('span')
const tones=[...document.querySelectorAll('.segments button')]
const finishes=[...$('swatches').querySelectorAll('button')]
const touch=()=>allowed('vibrateShort',9500)
const storageKey='square-studio-edc-prefs-1'
const defaults={...DEFAULTS,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches}
const prefs={...defaults}
let selection=0
const stockTone=[1,2,1,1,0]
const shelf=ITEMS.map((_,i)=>({snap:64,inertia:52,finish:[0,1,0,2,0][i],tone:stockTone[i]}))
function loadInto(target,src){
  for(const [k,v] of Object.entries(target)){
    if(typeof v!==typeof src?.[k])continue
    target[k]=typeof v==='boolean'?src[k]:clamp(Math.round(src[k]),0,k==='finish'||k==='tone'?2:100)
  }
}
const mini=()=>window.xhs&&window.xhs.miniTool;
const versionOf=o=>Math.floor((Number(o&&o.miniToolEnv&&o.miniToolEnv.buildVersion)||0)/1000);
let version=versionOf(window.xhs&&window.xhs.launchOptions);
let winInfo=window.xhs&&window.xhs.launchOptions&&window.xhs.launchOptions.miniToolEnv&&window.xhs.launchOptions.miniToolEnv.windowInfo;
function allowed(name,min){const a=mini();return version>=min&&a&&typeof a[name]==='function'}
async function discover(){const a=mini();if(!version&&a&&typeof a.getLaunchOptions==='function'){try{const o=await a.getLaunchOptions();version=versionOf(o);winInfo=o&&o.miniToolEnv&&o.miniToolEnv.windowInfo}catch(e){}}return version}
function applyWindow(info){if(!info)return;const b=info.menuButtons||{},s=info.safeArea||{};const ok=r=>r&&r.width>0&&r.height>0&&Number.isFinite(r.bottom);const rs=ok(b.capsule)?[b.capsule]:[b.back,b.me,b.share].filter(ok);const top=rs.reduce((v,r)=>Math.max(v,r.bottom),Number(s.top)||0);const bottom=Math.max(0,(Number(info.windowHeight)||0)-(Number(s.bottom)||Number(info.windowHeight)||0));document.documentElement.style.setProperty('--host-top',Math.ceil(top+8)+'px');document.documentElement.style.setProperty('--host-bottom',Math.ceil(bottom+12)+'px')}
let windowTimer=0;function safeWindow(){applyWindow(winInfo);clearTimeout(windowTimer);windowTimer=setTimeout(async()=>{if(allowed('getWindowInfo',9490)){try{winInfo=await mini().getWindowInfo();applyWindow(winInfo);resize()}catch(e){}}},100)}
let lastHaptic=-Infinity,hapticEpoch=0,releaseUntil=0;const hapticTimers=new Set();
function clearHaptics(){hapticEpoch++;releaseUntil=0;for(const t of hapticTimers)clearTimeout(t);hapticTimers.clear()}
function haptic(type,preview=false){if(!allowed('vibrateShort',9500)||!prefs.haptic||document.hidden||(!preview&&(!vibing||(!hands.size&&performance.now()>releaseUntil))))return false;const now=performance.now();if(now-lastHaptic< (type==='light'?105:80))return false;lastHaptic=now;try{Promise.resolve(mini().vibrateShort({type})).catch(()=>{});return true}catch(e){return false}}
function hapticEvent(e){const type=({tooth:'light',mark:'medium',up:'light',down:'medium',lock:'heavy',brake:'heavy',magnet:'medium',slam:'heavy',on:'heavy',off:'heavy',taut:'light',spring:'heavy',popIn:'medium',popOut:'light'})[e.kind];if(!type||!vibing||!prefs.haptic||!allowed('vibrateShort',9500))return;const after=Math.max(0,Math.min(250,(e.after||0)*1000));if(after<5){haptic(type);return}const epoch=hapticEpoch;const t=setTimeout(()=>{hapticTimers.delete(t);if(epoch===hapticEpoch)haptic(type)},after);hapticTimers.add(t)}
let mutation=0,saveTimer=0,writeQueue=Promise.resolve();
function persist(data){if(!allowed('setStorage',9460))return;writeQueue=writeQueue.then(()=>mini().setStorage({key:storageKey,data})).catch(()=>{})}
function save(){for(const key of Object.keys(shelf[selection]))shelf[selection][key]=prefs[key];mutation++;clearTimeout(saveTimer);const serialized=JSON.stringify({global:prefs,shelf});saveTimer=setTimeout(()=>persist(serialized),160)}
async function restorePrefs(){const stamp=mutation;await discover();safeWindow();$('touchRow').hidden=!allowed('vibrateShort',9500);if(!allowed('getStorage',9460))return;try{const result=await mini().getStorage({key:storageKey});if(mutation!==stamp||!result||typeof result.data!=='string')return;const saved=JSON.parse(result.data);loadInto(prefs,saved.global);shelf.forEach((p,i)=>loadInto(p,saved.shelf&&saved.shelf[i]));Object.assign(prefs,shelf[selection]);sync(false);view.draw(m.frame)}catch(e){}}
Object.assign(prefs,shelf[0])
function noise(){
  const c=document.createElement('canvas')
  c.width=c.height=192
  const ctx=c.getContext('2d'),im=ctx.createImageData(192,192)
  let s=114512
  for(let i=0;i<im.data.length;i+=4){
    s=(Math.imul(s,1664525)+1013904223)>>>0
    im.data[i]=im.data[i+1]=im.data[i+2]=s>>>24
    im.data[i+3]=255
  }
  ctx.putImageData(im,0,0)
  app.style.setProperty('--grain','url('+c.toDataURL()+')')
}
noise()
function flexGap(){const f=document.createElement('div');f.style.cssText='position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px';f.appendChild(document.createElement('div'));f.appendChild(document.createElement('div'));document.body.appendChild(f);const ok=f.scrollHeight===1;f.remove();if(ok)document.documentElement.classList.add('flex-gap')}
flexGap()
let quality=1.5,slowFrames=0,lastWorkFrame=0,noticeTimer
function note(s){
  $('notice').textContent=s
  $('notice').hidden=false
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2300)
}
let canvas=$('model'),view
const hands=new Map()
let desiredX=0,desiredY=0,tiltX=0,tiltY=0,focus=false,dirty=true
let lastFrame=0,raf=0,ticker=0,lastBuzz=-1,lastPulse=-1
let vibing=false,spaceHeld=false,hardware=true,oldScore=-1,oldIndex=null
const audio=new Foley(prefs), clock=()=>performance.now()/1000
function feedback(e){
  audio.hear(e)
  if(e.kind==='slide'||e.kind==='creak'||e.kind==='wind')return
  lastPulse=e.time; hapticEvent(e)
}
const list=ITEMS.map((_,n)=>mechanism(n,prefs,feedback))
let m=list[0]
function unlock(){
  audio.start()
  if(audio.unavailable)note('当前环境声音不可用，仍可继续操作')
}
function meter(){
  const score=m.score
  if(oldScore!==score){
    oldScore=score
    const digits=String(score)
    count.firstElementChild.textContent='0'.repeat(Math.max(0,5-digits.length))
    count.lastChild.textContent=digits
  }
  const value=m.metric
  if(oldIndex!==value){
    oldIndex=value
    fnum.textContent=value
    const data=ITEMS[selection]
    canvas.setAttribute('aria-label',data.name+'，'+data.meter+' '+value+'。'+data.guide.join('，')+'。方向键或空格操作，数字键一到五切换玩具。')
  }
  if(selection===3)app.classList.toggle('working',m.pos>.14||m.held)
  pulse.classList.toggle('lit',m.time-lastPulse<.082)
}
function resize(){
  const framing=$('framing'); if(!CSS.supports('aspect-ratio','1'))framing.style.height=framing.getBoundingClientRect().width+'px';
  const box=canvas.getBoundingClientRect()
  const scale=window.devicePixelRatio||1
  const ratio=hardware?Math.min(quality,scale,Math.sqrt(1900000/Math.max(1,box.width*box.width))):Math.min(1.35,scale)
  view.resize(box.width*ratio)
  requestPaint()
}
function requestPaint(){
  dirty=true
  if(!raf&&!document.hidden)raf=requestAnimationFrame(paint)
}
function tracking(){
  return prefs.follow&&!prefs.reduce&&hardware
}
function update(to=clock()){
  m.advanceTo(to)
  audio.rolling(m.wheelSpeed,m.time)
}
function fastTick(){
  ticker=0
  if(document.hidden||!m.moving&&!m.inStroke)return
  update()
  requestPaint()
  if(m.moving||m.inStroke&&!m.held)ticker=setTimeout(fastTick,8)
}
function schedule(){
  audio.rolling(m.wheelSpeed,m.time)
  requestPaint()
  if(!ticker&&(m.moving||m.inStroke&&!m.held))ticker=setTimeout(fastTick,8)
}
function paint(){
  raf=0
  const now=clock(),dt=clamp(now-lastFrame,.001,.06)
  lastFrame=now
  const wasMoving=m.active
  update(now)
  const u=tracking()?desiredX:0,v=tracking()?desiredY:0
  const amount=1-Math.exp(-12*dt)
  tiltX+=(u-tiltX)*amount
  tiltY+=(v-tiltY)*amount
  const drifting=Math.abs(tiltX-u)+Math.abs(tiltY-v)>.0002
  if(wasMoving||dirty||drifting){
    try{view.draw({...m.frame,x:tiltX,y:tiltY})}catch(err){if(hardware){useLite();note('已切换到轻量显示');view.draw(m.frame)}else throw err}
    if(hardware&&wasMoving&&lastWorkFrame&&now-lastWorkFrame<.25){slowFrames=dt>.042?slowFrames+1:Math.max(0,slowFrames-1);if(slowFrames>=16){slowFrames=0;if(quality>1){quality=1;resize()}else{useLite();note('已切换到轻量显示')}}}lastWorkFrame=wasMoving?now:0
    dirty=false
  }
  meter()
  if(m.active||drifting||m.time-lastPulse<.095)raf=requestAnimationFrame(paint)
}
function useLite(){
  if(view&&view.dispose)try{view.dispose()}catch(e){}
  const alt=canvas.cloneNode(false)
  canvas.replaceWith(alt)
  canvas=alt
  hardware=false
  view=fallback(canvas)
  $('follow').closest('label').hidden=true
  resize()
}
try{
  view=instrument(canvas,{pixelBudget:1400})
  view.resize(360)
  view.draw(m.frame)
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(!hardware)return
    cancelInteraction()
    useLite()
    note('已切换到轻量显示')
  })
}catch(e){
  console.warn('3D 渲染不可用，启用轻量显示。',e)
  useLite()
}
window.addEventListener('resize',resize)
$('framing').addEventListener('transitionend',resize)
if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(stage)
window.addEventListener('resize',safeWindow)
applyWindow(winInfo)

function aim(pt){
  if(!tracking())return
  desiredX=clamp(pt.x,-1,1)*.091
  desiredY=clamp(pt.y,-1,1)*-.052
  requestPaint()
}
function center(){
  desiredX=desiredY=0
  requestPaint()
}
function hit(e){return view.hit(e.clientX,e.clientY)}
function pointer(e){
  const pt=hit(e),d=hands.get(e.pointerId)
  if(d&&(e.pointerType==='touch'||e.pointerType==='pen'))releaseUntil=performance.now()+1600
  if(!d){
    if(!hands.size&&e.pointerType!=='touch'){
      const z=m.hit(pt)
      stage.style.cursor=z==='drag'?'grab':z?'pointer':'default'
      if(pt.r<1.52)aim(pt);else center()
    }
    return
  }
  if(!e.buttons&&e.pointerType==='mouse'){end(e,true);return}
  const delta=Math.hypot(e.clientX-d.clientX,e.clientY-d.clientY)
  if(!d.moved&&delta<(e.pointerType==='touch'?4:2))return
  update()
  m.trace(pt,e.pointerId)
  d.moved=true
  schedule()
}
stage.addEventListener('pointerdown',e=>{
  if(hands.has(e.pointerId)||hands.size&&selection!==4||spaceHeld||e.button!==0||!panel.hidden)return
  const pt=hit(e),type=m.hit(pt)
  if(!type)return
  e.preventDefault()
  if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
  unlock()
  vibing=e.pointerType==='touch'||e.pointerType==='pen';releaseUntil=0;hapticEpoch++
  update()
  hands.set(e.pointerId,{clientX:e.clientX,clientY:e.clientY,moved:false})
  try{stage.setPointerCapture(e.pointerId)}catch{}
  m.begin(pt,e.pointerId)
  if(type==='drag')stage.style.cursor='grabbing'
  schedule()
})
stage.addEventListener('pointermove',pointer)
stage.addEventListener('pointerleave',()=>{if(!hands.size)center()})
function end(e,cancel=false){
  if(!hands.has(e.pointerId))return
  if(!cancel&&e.pointerType==='touch'&&audio.ctx?.state!=='running')unlock()
  update()
  hands.delete(e.pointerId)
  if(!hands.size)releaseUntil=performance.now()+1600;
  if(cancel)clearHaptics();
  m.end(cancel,e.pointerId)
  if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId)
  if(!hands.size){
    const z=m.hit(hit(e))
    stage.style.cursor=z==='drag'?'grab':z?'pointer':'default'
    if(e.pointerType==='touch'||cancel)center()
  }
  schedule()
}
stage.addEventListener('pointerup',e=>end(e))
stage.addEventListener('touchend',()=>{
  if(audio.ctx&&audio.ctx.state!=='running')unlock()
},{passive:true})
for(const type of ['pointercancel','lostpointercapture'])stage.addEventListener(type,e=>end(e,true))
stage.addEventListener('contextmenu',e=>e.preventDefault())
let scrollSum=0,lastWheel=0
stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||hands.size||spaceHeld||!panel.hidden||hit(e).r>1.44)return
  e.preventDefault()
  unlock()
  vibing=false
  update()
  const diff=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
  if(!diff)return
  if(m.time-lastWheel>.135||scrollSum*diff<0)scrollSum=0
  lastWheel=m.time
  if(e.deltaMode||Math.abs(diff)>=72){
    m.nudge(Math.sign(diff))
  }else{
    scrollSum+=diff
    const n=Math.trunc(scrollSum/35)
    if(n){m.nudge(n);scrollSum-=n*35}
  }
  schedule()
},{passive:false})

function cancelInteraction(){
  for(const id of hands.keys())if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)
  hands.clear();spaceHeld=false;vibing=false;clearHaptics()
  stage.style.cursor='default'
  m.stop()
  clearTimeout(ticker);ticker=0
  cancelAnimationFrame(raf);raf=0
  center()
  audio.rolling(0,clock())
}
window.addEventListener('blur',()=>{cancelInteraction();audio.silence(true)})
window.addEventListener('focus',()=>{audio.silence(false);requestPaint()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelInteraction();audio.silence(true)}
  else{audio.silence(false);requestPaint()}
})
stage.addEventListener('pointerdown',()=>audio.silence(false),{capture:true})
function setFocus(b){
  focus=b
  app.classList.toggle('focus',b)
  $('focusMode').setAttribute('aria-pressed',String(b))
  const msg=b?'退出专注模式':'专注模式'
  $('focusMode').setAttribute('aria-label',msg)
  $('focusMode').title=msg+' (F)'
  $('focusMode').querySelector('use').setAttribute('href',b?'#ico-exit':'#ico-focus')
  if(b)center()
  setTimeout(resize,390)
}
function showPanel(b){
  if(b){cancelInteraction();if(focus)setFocus(false)}
  $('tune').setAttribute('aria-expanded',String(b))
  panel.hidden=scrim.hidden=!b
  for(const element of [stage,document.querySelector('header'),document.querySelector('footer')])element.inert=b
  if(b)$('close').focus({preventScroll:true})
  else $('tune').focus({preventScroll:true})
}
function toggleMute(){
  prefs.muted=!(prefs.muted||prefs.volume===0)
  if(!prefs.volume&&!prefs.muted)prefs.volume=defaults.volume
  if(!prefs.muted)unlock()
  sync()
}
function choose(group,k){
  group.forEach((el,n)=>el.setAttribute('aria-pressed',String(k===n)))
}
function sync(persist=true){
  const silent=prefs.muted||prefs.volume===0
  $('mute').querySelector('use').setAttribute('href',silent?'#ico-mute':'#ico-sound')
  $('mute').setAttribute('aria-pressed',String(silent))
  $('mute').title=(silent?'开启声音':'静音')+' (M)'
  $('mute').setAttribute('aria-label',silent?'开启声音':'静音')
  $('materialName').textContent=FINISHES[prefs.finish].name
  choose(finishes,prefs.finish);choose(tones,prefs.tone)
  for(const k of ['volume','snap','inertia']){
    const el=$(k)
    const n=silent&&k==='volume'?0:prefs[k]
    el.value=n; el.style.setProperty('--val',n+'%')
    el.previousElementSibling.lastElementChild.textContent=n+'%'
  }
  for(const k of ['follow','reduce','haptic'])$(k).checked=prefs[k]
  audio.apply()
  if(persist)save()
  requestPaint()
}
function audition(){
  if(prefs.muted||!prefs.volume)return
  unlock()
  audio.hear({kind:['mark','slam','on','spring','popIn'][selection],dir:1,index:3,pan:0,speed:4,amp:.84,time:clock()})
}
function bind(id,fn){
  $(id).addEventListener('click',e=>{
    fn()
    if(e.detail>0)$(id).blur()
  })
}
bind('mute',toggleMute)
bind('tune',()=>showPanel(true))
bind('close',()=>showPanel(false))
bind('focusMode',()=>setFocus(!focus))
bind('restore',()=>{
  const finish=prefs.finish
  Object.assign(prefs,defaults,{finish,tone:stockTone[selection]})
  sync();audition()
})
scrim.addEventListener('click',()=>{showPanel(false);$('tune').blur()})
tones.forEach((b,n)=>b.addEventListener('click',()=>{
  prefs.tone=n
  sync();audition()
}))
finishes.forEach((b,n)=>b.addEventListener('click',e=>{
  prefs.finish=n
  if(e.detail>0)b.blur()
  sync()
}))
for(const k of ['volume','snap','inertia']){
  const el=$(k)
  el.addEventListener('input',()=>{
    prefs[k]=el.valueAsNumber
    if(k==='volume')prefs.muted=prefs.volume===0
    sync(false)
  })
  el.addEventListener('change',()=>{save();if(k!=='inertia')audition()})
}
$('touchRow').hidden=!touch()
for(const k of ['haptic','follow','reduce']){
  $(k).addEventListener('change',()=>{
    prefs[k]=$(k).checked
    if(k==='haptic'){clearHaptics();if(prefs[k])haptic('medium',true)}
    if(!tracking())center()
    sync()
  })
}

window.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
  if(!panel.hidden){
    if(e.key==='Escape'){e.preventDefault();showPanel(false)}
    if(e.key==='Tab'){
      const first=$('close'),last=$('restore')
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
    return
  }
  if(e.key==='Escape'&&focus){setFocus(false);return}
  if(e.code==='KeyF'&&!e.repeat){setFocus(!focus);return}
  if(e.code==='KeyM'&&!e.repeat){toggleMute();return}
  if(/^(Digit|Numpad)[1-5]$/.test(e.code)){if(!e.repeat)select(Number(e.code.slice(-1))-1);return}
  if(e.target.tagName==='BUTTON'&&e.code==='Space')return
  if(hands.size||!['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
  e.preventDefault()
  if(e.code==='Space'&&e.repeat)return
  unlock()
  vibing=false
  update()
  if(e.code==='Space'){spaceHeld=true;m.push()}
  else if(!spaceHeld)m.nudge(['ArrowRight','ArrowDown'].includes(e.code)?1:-1)
  schedule()
})
window.addEventListener('keyup',e=>{
  if(e.code==='Space'&&spaceHeld){
    e.preventDefault()
    spaceHeld=false
    update()
    m.pop()
    schedule()
  }
})
$('collection').textContent=''
const shelfButtons=ITEMS.map((t,i)=>{
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('aria-label',t.name)
  b.title=t.name+' ('+(i+1)+')'
  b.setAttribute('aria-keyshortcuts',String(i+1))
  const preview=new Image()
  preview.src=previews[i]
  preview.alt=''
  preview.draggable=false
  b.appendChild(preview)
  b.addEventListener('click',e=>{
    select(i)
    if(e.detail>0)b.blur()
  })
  $('collection').appendChild(b)
  return b
})
function select(i,first=false){
  if(!first&&(i===selection||!panel.hidden))return
  cancelInteraction()
  oldScore=-1;oldIndex=null;lastPulse=-1;scrollSum=0;tiltX=tiltY=0
  if(!first){
    audio.silence(true)
    audio.silence(false)
  }
  selection=i
  m=list[i]
  m.time=clock()
  Object.assign(prefs,shelf[i])
  const meta=ITEMS[i]
  const icons=[['turn','click'],['updown','click'],['horizontal','click'],['pull','burst'],['click','line']][i]
  app.dataset.item=i
  app.classList.remove('working')
  document.querySelector('h1').textContent=meta.name
  document.querySelector('.product').textContent=meta.code+' 0'+(i+1)
  $('metric').textContent=meta.meter
  $('guide').querySelectorAll('span').forEach((s,j)=>{
    s.lastChild.textContent=meta.guide[j]
    s.querySelector('use').setAttribute('href','#ico-'+icons[j])
  })
  for(const [j,k] of ['snap','inertia'].entries())$(k).previousElementSibling.firstChild.textContent=meta.sliders[j]
  choose(shelfButtons,i)
  sync(false)
  resize()
  try{view.draw(m.frame)}catch(err){if(hardware){useLite();view.draw(m.frame);note('已切换到轻量显示')}else throw err}
  meter()
  if(!first&&!prefs.reduce){
    canvas.classList.remove('appear')
    void canvas.offsetWidth
    canvas.classList.add('appear')
  }
}
select(0,true)
$('startup').hidden=true;stage.removeAttribute('aria-busy');document.documentElement.classList.add('ready');restorePrefs();

