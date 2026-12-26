import {instrument} from '../src/instrument.js'
import {Foley} from '../src/audio.js'
import {simulate,filmPrefs,FPS,DURATION,TAKE,DROP,TYPE,START,ease,s,mix,peak,punch,WHOO} from './score.js'
import {drawIntro} from './intro.js'
import {makeInfinity,drawWake,sky} from './infinity.js'
import {initProducts} from './products.js'
import {surface,glow,circle} from './drawing.js'

const params=new URLSearchParams(location.search)
const mode=params.get('mode')||'shots'
const portrait=params.has('tall')
const height=portrait?1920:1440
const W=Number(params.get('w')||1080), H=Math.round(W*height/1080)
const viewWidth=Math.min(2880,Math.round(W*1.395))
const stat=document.querySelector('#status'),canvas=document.querySelector('#movie')
let renderLog=''
const ce=console.error
console.error=(...args)=>{ce(...args);renderLog+=args.join(' ')}
async function send(path,data){
  const r=await fetch(path,{method:'POST',body:data})
  if(!r.ok)throw Error(path+': '+r.status)
}
const report=x=>{stat.textContent=JSON.stringify(x);return send('/progress',JSON.stringify(x))}
const format=n=>String(n).padStart(5,'0')
function wav(buffer){
  const n=buffer.length
  const b=new ArrayBuffer(44+n*4),d=new DataView(b)
  const txt=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j))}
  txt(0,'RIFF');d.setUint32(4,36+n*4,true);txt(8,'WAVEfmt ');d.setUint32(16,16,true)
  d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,48000,true)
  d.setUint32(28,192000,true);d.setUint16(32,4,true);d.setUint16(34,16,true)
  txt(36,'data');d.setUint32(40,n*4,true)
  for(let ch=0;ch<2;ch++){
    const a=buffer.getChannelData(ch)
    for(let i=0;i<n;i++)d.setInt16(44+i*4+2*ch,Math.round(Math.max(-1,Math.min(1,a[i]))*32766),true)
  }
  return b
}
async function renderFoley(stats){
  const ctx=new OfflineAudioContext(2,Math.round(DURATION*48000),48000)
  const events=[]
  for(let i=0;i<5;i++){
    const settings=filmPrefs(i)
    const a=new Foley(settings,721987+i*117)
    a.setup(ctx,true)
    for(const e of stats.events)if(e.item===i){
      a.hear(e)
      events.push({...e,bgm:e.time+START})
    }
    for(const run of stats.runs)if(run.item===i)a.rolling(run.speed,run.time)
    a.rolling(0,DROP+(i+1)*TAKE)
    // The final five-object arrangement lands one object per subdivision.
    const time=DROP+5*TAKE+[.60,.90,1.20,1.50,.30][i]
    a.hear({kind:['mark','slam','on','spring','popOut'][i],time,amp:.7,dir:1,index:0,pan:.4*(i%2?1:-1),speed:6})
  }
  const out=await ctx.startRendering()
  await send('/foley',wav(out))
  await send('/cues',JSON.stringify({start:START,duration:DURATION,typed:TYPE.map(time=>time+START),whoo:START+WHOO,drop:START+DROP,events}))
}

async function main(){
  const stats=simulate()
  if(params.has('sound'))await renderFoley(stats)
  canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d',{alpha:false})
  c.imageSmoothingQuality='high'
  const model=document.createElement('canvas')
  const view=instrument(model,{pixelBudget:3072,exporting:true})
  view.resize(viewWidth)
  const products=await initProducts(view,stats)
  const infinity=makeInfinity(view)
  const bg=surface(W,H,false)
  const scale=W/1080
  function reset(c){
    c.setTransform(scale,0,0,scale,0,(H-1440*scale)/2)
    c.globalAlpha=1;c.globalCompositeOperation='source-over';c.filter='none'
    c.imageSmoothingQuality='high'
  }
  function draw(t){
    reset(c)
    c.fillStyle=t>8.04?'#07041b':'#ffffff'
    c.fillRect(0,-450,1080,2390)
    if(t<10.73){
      if(t>=8.02)sky(c,t)
      if(t<9.32)drawIntro(c,t)
      infinity(c,t)
    }
    if(t>=10.196&&t<10.735){
      reset(bg)
      products(bg,t)
      const u=ease(t,10.206,10.696)
      const r=mix(2,1301,u)
      const x=540+(212*(1-s(t,10.2,10.472))), y=623+63*s(t,10.2,10.57)
      c.save()
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip()
      c.drawImage(bg.canvas,0,-(height-1440)/2,1080,height)
      c.restore()
      const ink='rgba(180,208,255,'+((1-u)*.94)+')'
      circle(c,x,y,r,null,ink,4+9*peak(t-10.43,.157))
      circle(c,x,y,r*1.13,null,ink,1.4)
    }else if(t>=10.735)products(c,t)
    if(t>=8.35&&t<=10.848)drawWake(c,t)
    if(t>=10.789&&t<11.13){
      c.save()
      c.globalCompositeOperation='screen'
      glow(c,540,645,850,'#ffefdd',.29*punch(t-10.80,16))
      c.restore()
    }
    if(renderLog)throw Error(renderLog)
  }
  const qa=[.06,.39,.76,1.5,2.41,3,3.12,3.48,3.62,3.88,4.35,4.8,5.41,5.94,6.69,7.39,8.07,8.35,8.43,8.83,9.02,9.19,9.35,9.75,10.15,10.2,10.3,10.4,10.55,10.7,10.8,11.09,12.08,13.19,14.47,15.44,15.6,16.25,17.44,18.66,20.4,20.723,21.51,22.14,23.31,25.2,25.69,26.85,27.07,28.59,30.43,31.63,32.49,33.36,34.664,34.8,35.61,35.997,36.9,37.3,38.3]
  let from=Number(params.get('from')||0), until=Number(params.get('to')||DURATION*FPS)
  const q=params.get('at')
  let indexes=q?q.split(',').map(x=>Math.round(Number(x)*FPS)):
    ['shots','proof'].includes(mode)?qa.map(x=>Math.round(x*FPS)):
    Array.from({length:until-from},(_,i)=>i+from)
  if(params.has('fix'))indexes=indexes.filter(i=>i>=161&&i<=224||i>=2080)
  const start=performance.now()
  await report({mode,total:indexes.length,width:W,height:H})
  const ext=params.get('format')==='jpg'?'jpg':'png'
  const pending=new Set()
  async function postImage(j){
    const data=await new Promise(resolve=>canvas.toBlob(resolve,ext==='jpg'?'image/jpeg':'image/png',.992))
    if(!data)throw Error('Encoding frame '+j+' failed')
    await send('/render/'+mode+'/'+format(j)+'.'+ext,data)
  }
  for(let k=0;k<indexes.length;k++){
    const frame=indexes[k]
    draw(frame/FPS)
    const job=postImage(frame)
    pending.add(job)
    job.then(()=>pending.delete(job))
    if(pending.size>2)await Promise.race(pending)
    if(k%30===0)await report({mode,done:false,frame,total:indexes.length,k,seconds:(performance.now()-start)*.001})
  }
  await Promise.all(pending)
  await report({mode,done:true,width:W,height:H,total:indexes.length,seconds:(performance.now()-start)*.001})
}
main().catch(e=>report({error:String(e).slice(0,1500),stack:e.stack?.slice(0,470)}))

