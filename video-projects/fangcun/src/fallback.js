// Canvas path for older WebViews without WebGL2. Detents, gesture processing,
// counting, tone selection and all PCM samples share the main mechanism.
import {FINISHES,SCREWS,TAU,STEP,paintScale,mod,opening} from './face.js'
import {FRAME} from './instrument.js'
import {liteObjects} from './lite.js'

const cache=size=>{
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c
}
const compress=.835
export function fallback(canvas){
  const ctx=canvas.getContext('2d')
  const others=liteObjects(ctx)
  let active=0
  const dial=cache(2048),hub=cache(1536)
  const pi=Math.PI
  const radial=(x,y,r,colors)=>{
    const g=ctx.createRadialGradient(x,y,0,0,0,r)
    for(const [t,c] of colors)g.addColorStop(t,c)
    return g
  }
  const metal=(base)=>{
    if(!ctx.createConicGradient)return base
    const g=ctx.createConicGradient(.05,0,0)
    const stops=['#191d2130','#fffef85e','#151a203d','#92969b11','#1a212930','#fffffc5e','#171e2440','#ffffff18','#191d2130']
    stops.forEach((s,i)=>g.addColorStop(i/8,s))
    return g
  }
  function circle(r,fill,x=0,y=0){
    ctx.beginPath()
    ctx.arc(x,y,r,0,TAU)
    ctx.fillStyle=fill;ctx.fill()
  }
  function ring(r,c,w){
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()
  }
  function plate(r,color){
    circle(r,color);circle(r,metal(color))
  }
  let last=-1
  function draw(frame={}){
    active=frame.item||0
    if(active)return others.draw(frame)
    const {q=0,press=0,blade=opening(q),tip=0,finish=0}=frame
    const f=FINISHES[finish],size=canvas.width,scale=size/(FRAME*2)
    if(last!==finish){
      paintScale(dial,f)
      paintScale(hub,f,true)
      last=finish
    }
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size)
    ctx.translate(size/2,size/2)
    ctx.scale(scale,scale*compress)
    ctx.rotate(tip)
    ctx.save()
    ctx.translate(.075,.22)
    circle(1.34,radial(0,0,1.34,[[0,'#221f1add'],[.65,'#221f19a8'],[.79,'#2f231739'],[1,'#2f221300']]))
    ctx.restore()
    circle(.944,'#1a1b1c',0,.124)
    circle(.964,'#9e977f',0,.101)
    circle(.974,'#141516',0,.082)
    plate(.997,f.shadow)
    circle(.994,f.shadow,0,.04)
    for(let i=0;i<120;i++){
      const a=i/120*TAU+q*STEP
      if(Math.cos(a)<0){
        const x=Math.sin(a)*.994,z=-Math.cos(a)*.994
        ctx.fillStyle='#0a0d1299'
        ctx.fillRect(x-.013*Math.abs(Math.cos(a)),z-.081,.018*Math.abs(Math.cos(a)),.115)
      }
    }
    ctx.translate(0,-.1)
    plate(.992,f.rim);plate(.98,f.enamel)
    ctx.save()
    ctx.rotate(q*STEP)
    ctx.drawImage(dial,-1,-1,2,2)
    ctx.restore()
    circle(.734,'#13171b')
    ctx.translate(0,-.033+press*.057)
    plate(.711,f.rim)
    plate(.687,f.steel)
    ctx.drawImage(hub,-1,-1,2,2)
    for(const a of SCREWS){
      ctx.save();ctx.rotate(a*pi/180);ctx.translate(0,-.617)
      circle(.049,'#202224');circle(.039,'#bbc0bb');circle(.024,'#191916')
      ctx.restore()
    }
    circle(.536,'#151617');ring(.52,f.rim,.008);circle(.499,'#050606')
    const rad=blade
    ctx.save()
    ctx.beginPath();ctx.arc(0,0,.477,0,TAU);ctx.clip()
    circle(.48,radial(.01,-.02,.48,[[0,'#09131d'],[.17,'#16525d'],[.34,'#101823'],[.55,'#284856'],[.79,'#0e181f'],[1,'#030507']]))
    circle(.023,'#c4ffff',-.035,-.04)
    for(let i=0;i<9;i++){
      const a=i/9*TAU-rad*1.75
      const point=(a,u)=>{
        const r=rad+(.54-rad)*u
        const b=a+Math.acos(Math.min(1,rad/r))*(.93+u*.1)
        return [Math.sin(b)*r,-Math.cos(b)*r]
      }
      ctx.beginPath()
      for(let j=0;j<=26;j++)ctx.lineTo(...point(a,j/26))
      for(let j=26;j>=0;j--)ctx.lineTo(...point(a+TAU/9,j/26))
      ctx.closePath()
      const v=Math.round(69+26*Math.sin(a))
      const g=ctx.createLinearGradient(...point(a,.5),...point(a+TAU/9,.5))
      g.addColorStop(0,'#22272c');g.addColorStop(.27,'rgb('+v+','+(v+5)+','+(v+10)+')')
      g.addColorStop(1,'#363b42')
      ctx.fillStyle=g;ctx.fill()
      ctx.lineWidth=.004;ctx.strokeStyle='#101419';ctx.stroke()
    }
    circle(.48,radial(0,0,.48,[[0,'#00000000'],[.75,'#00000000'],[1,'#060707c8']]))
    ctx.restore()
  }
  const resize=w=>{canvas.width=canvas.height=Math.min(1760,Math.round(w))}
  function hit(cx,cy){
    if(active)return others.hit(cx,cy,active)
    const b=canvas.getBoundingClientRect(),s=b.width/(2*FRAME)
    const x=(cx-b.x-b.width/2)/s,y=(cy-b.y-b.height/2)/(s*compress)+.1
    return {x,y,r:Math.hypot(x,y),a:Math.atan2(x,-y)}
  }
  return {draw,hit,resize}
}

