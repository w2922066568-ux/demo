import {TAU,clamp} from '../src/face.js'
import {ITEMS} from '../src/catalog.js'
import {DROP,FPS,TAKE,s,ease,out,peak,punch,mix,norm,tapLabel} from './score.js'
import {LAT,CN,NUM,seed,logo,surface,group,circle,label,line,white,black,gradient,finger,glow,rounded} from './drawing.js'
import previews from '../assets/previews.json'
const HEIGHT=1440,WIDTH=1080
const green='#174d46',orange='#e65827',text='#202521'

export async function initProducts(view,stats){
  const thumbs=await Promise.all(previews.map(async b=>{
    const img=new Image();img.src=b;await img.decode();return img
  }))
  const read=(i,t)=>stats.tracks[i].frames[clamp(Math.round(t*FPS),0,Math.round(TAKE*FPS))]
  const titleMark=(c,alpha)=>{
    group(c,73,109,1,c=>{
      logo(c,27,0,62)
      label(c,'方寸',72,-1,47,text,700,'left',CN,2)
      line(c,'#b3b6af',1.5,201,-15,201,16)
      label(c,'指尖解压',227,1,27,'#60645e',500,'left',CN,3)
    },alpha)
  }
  function header(c,j,alpha){
    titleMark(c,alpha)
    group(c,689,108,1,c=>{
      for(let i=0;i<5;i++){
        const amount=Math.exp(-((j-i)**2)*5)
        const side=51+12*amount
        c.globalAlpha=alpha*(.55+.45*amount)
        c.drawImage(thumbs[i],i*69-side/2,-side/2-amount*3,side,side)
      }
      c.globalAlpha=alpha
      rounded(c,j*69-12,35,24,4.6,2.3,orange)
    },alpha)
  }
  function footer(c,i,t,info,alpha,det){
    const d=ITEMS[i]
    group(c,78,1239,1,c=>{
      const tw=label(c,d.name,0,0,63,text,700,'left',CN,1.1)
      label(c,d.code+' 0'+(i+1),tw+23,10,24,'#6d756f',550,'left',NUM,3.05)
      const what=tapLabel(i,t)
      line(c,orange,5,3,86,37,86)
      label(c,what,58,86,33,'#505750',500,'left',CN,1.2)
      label(c,d.meter,917,-3,26,'#686e67',500,'right',CN,2.2)
      group(c,917,75,1+.044*det,c=>{
        label(c,(i===0?'ƒ / ':'')+info.value,0,0,65,i===2&&info.value==='ON'?green:text,500,'right',NUM,.6)
      })
    },alpha)
  }
  const paper=surface(1536,2850,false)
  const pw=paper.canvas.width,ph=paper.canvas.height
  const g=paper.createRadialGradient(pw*.39,ph*.38,1,pw*.5,ph*.5,ph*.57)
  g.addColorStop(0,'#fffefa');g.addColorStop(.58,'#f4f3ee');g.addColorStop(1,'#e1e0d9')
  paper.fillStyle=g;paper.fillRect(0,0,pw,ph)
  const im=paper.getImageData(0,0,pw,ph),random=seed(31)
  for(let j=0;j<im.data.length;j+=4){
    const n=(random()-.5)*7.3
    for(let k=0;k<3;k++)im.data[j+k]+=n
  }
  paper.putImageData(im,0,0)
  function background(c){
    c.drawImage(paper.canvas,0,-282,1080,2004)
  }
  function object(c,i,t,push=0,effect=0,xoffset=0,extras=0){
    const info=read(i,t),initial=i===0&&t<0,entry=initial?ease(t,-.56,.006):1
    const left=1-entry
    const beat=out(t,.001,.09)*(1-s(t,.16,.41))
    const recent=stats.tracks[i].events.filter(e=>e.time<=t+DROP+i*TAKE&&
      e.time>t+DROP+i*TAKE-.23&&!['slide','wind','creak'].includes(e.kind))
    let det=0
    if(recent.length){
      const ev=recent.at(-1)
      det=punch(t+DROP+i*TAKE-ev.time,17)*(ev.kind==='tooth'?.13:ev.kind==='mark'?.26:1)
    }
    const len=clamp(t/TAKE,0,1)
    const flit=1.5+Math.PI*i*.67
    const ax=.108*Math.sin(len*4.7+flit)+.056*Math.sin(len*7.1+flit+.77)
    const ay=.065*Math.sin(1+len*4.8+flit)
    const peak1=peak(t-2.40,.61)
    const peak2=peak(t-3.55,.41)
    const base=[.612,.552,.65,.465,.521][i]
    const tilt=mix(.204,base+ay-.089*peak1-.062*det+.022*beat,entry)
    const frame={...info.frame,x:ax*entry+left*-.27+effect*.38,tilt}
    if(initial)frame.blade=mix(.085,frame.blade,entry)
    view.draw(frame)
    const width=[858,802,875,707,866][i]
    const large=1+left*3.28
    const zoom=1+.035*beat+.011*det+.046*peak1+.023*peak2-.03*effect**2
    const size=width*1.54*large*zoom
    const x=540+xoffset
    const y=(i===3?626:682)+left*49+Math.sin(t*3)*3
    const canvas=view.renderer.domElement
    const streak=Math.min(.64,Math.max(0,push))
    if(streak>0){
      c.save()
      for(const q of [-.35,.35,-.7,.7]){
        c.globalAlpha=streak*.36
        c.drawImage(canvas,x-size/2+q*146*streak,y-size/2,size,size)
      }
      c.restore()
    }
    c.drawImage(canvas,x-size/2,y-size/2,size,size)
    const touch=info.contact
    if(touch&&push<.23&&t>=0&&t<TAKE){
      let {x:fx,y:fz,h}=touch
      if(i===2){
        fx=.691*Math.sin(frame.travel*.799)
        h=.615+.733*Math.cos(frame.travel*.799)
      }
      if(i===3)fz=.896+frame.travel*.638
      if(i===0&&touch.r<.45)h-=frame.press*.066
      const p=view.projectLocal(fx,fz,h)
      const px=x+(p.x-.5)*size,py=y+(p.y-.5)*size
      const a=touch.alpha
      finger(c,px,py,1.12-.3*touch.pressure,a*.87)
      if(touch.age>0&&touch.age<.186){
        const u=norm(touch.age,0,.186)
        circle(c,px,py,29+u*26,null,white((1-u)*.71),1+3*(1-u))
      }
    }
    return {info,det}
  }
  const cached=[]
  function thumbnail(i){
    if(!cached[i]){
      const a=surface(i===4?1550:936)
      const tt=[.67,0,.64,.23,0][i]
      const frame={...read(i,tt).frame,x:[.035,.05,-.08,0,.18][i],tilt:.51}
      if(i===0)frame.blade=.202
      if(i===4){
        const flit=1.5+Math.PI*i*.67,len=.985
        frame.x=.108*Math.sin(len*4.7+flit)+.056*Math.sin(len*7.1+flit+.77)
        frame.tilt=.521+.065*Math.sin(1+len*4.8+flit)
      }
      view.draw(frame)
      a.drawImage(view.renderer.domElement,0,0,a.canvas.width,a.canvas.height)
      cached[i]=a.canvas
    }
    return cached[i]
  }
  function endcard(c,t){
    const coords=[[253,593,361],[820,572,371],[233,1095,362],[840,1085,352],[538,833,340]]
    const order=[1,0,3,2,4]
    const labelK=out(t,.787,1.36)
    const pump=punch(t-2.396,8)
    const slide=ease(t,-.077,.523)
    for(const i of order){
      const [tx,ty,diam]=coords[i]
      const born=out(t,[.228,.515,.801,1.095,-.08][i],[.621,.942,1.29,1.57,.523][i],3.4)
      if(i!==4 && !born)continue
      const k=i===4?slide:born
      const x=i===4?mix(540,tx,k):mix(tx+(tx>540?530:-530),tx,born)
      const y=i===4?mix(682,ty,k):mix(ty+(ty>850?222:-270),ty,born)
      const d=(i===4?mix(864,diam,k):diam*(.87+.13*born+.066*peak(born-.91,.08)))*(1+.023*pump)
      group(c,x,y,1,c=>{
        const side=d*1.54
        c.drawImage(thumbnail(i),-side/2,-side/2,side,side)
      },i===4?1:born, (i===4?.14*k:(1-k)*(.18*(i%2?-1:1)))+.015*k*Math.sin(t*2+i))
    }
    group(c,540,207+26*(1-labelK),labelK*(1+.026*pump),c=>{
      logo(c,-123,-4,105)
      label(c,'方寸',65,-3,108,text,700,'center',CN,4)
      label(c,'指尖解压',4,106,37,'#5e665e',500,'center',CN,12)
    },labelK)
  }
  function draw(c,t){
    const local=t-DROP
    const end=local-5*TAKE
    background(c)
    if(end>-.07){
      const alpha=1-s(end,-.07,.102)
      if(end>=-.069)endcard(c,end)
      if(alpha>.001){
        header(c,4,alpha)
        footer(c,4,TAKE,read(4,TAKE),alpha,0)
      }
      return
    }
    let i=clamp(Math.floor((local+1e-6)/TAKE),0,4)
    let q=local-i*TAKE
    if(i===0&&q<0){
      object(c,0,q)
      const b=ease(t,10.54,10.87)
      header(c,0,b);footer(c,0,0,read(0,0),b,0)
      return
    }
    const blend=i===4?0:ease(q,TAKE-.32,TAKE-.007)
    const blur=blend*(1-blend)*2.38
    let {info,det}=object(c,i,q,blur,blend,-1220*blend)
    if(blend>0)object(c,i+1,0,blur,blend-1,1220*(1-blend))
    header(c,i+blend,1)
    if(blend<.46)footer(c,i,q,info,1-s(blend,0,.46),det)
    else footer(c,i+1,0,read(i+1,0),s(blend,.46,1),0)
  }
  return draw
}

