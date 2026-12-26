import {TAU,clamp} from '../src/face.js'
import {PROMPT,TYPE,s,ease,out,norm,smooth,mix,punch,peak} from './score.js'
import {CN,LAT,NUM,seed,white,black,group,glow,rounded,line,path,label,circle,gradient,infinityIcon,colorTween,flareStamp} from './drawing.js'

const MX=775,MY=884,RX=177,RY=43
const gray='#76787b',ink='#1c1f22'
const rand=seed(581)
const flecks=Array.from({length:97},()=>[rand(),rand(),rand(),rand()*TAU])
let star
function cloud(c){
  path(c,'M-24 -30 C-37 -27 -43 -12 -38 2 C-52 20 -34 39 -13 35 C-1 50 19 41 24 30 C45 28 48 7 38 -4 C42 -22 26 -40 9 -35 C-2 -48 -19 -43 -24 -30Z',null,'#a8a9ab',5.4)
  line(c,'#a8a9ab',6,-17,-10,-10,1,-17,13)
  line(c,'#a8a9ab',6,2,12,20,12)
}
function laptop(c,x,y){
  group(c,x,y,1,c=>{
    rounded(c,-11,-8.6,22,14,1.7,null,ink,1.75)
    rounded(c,-13,5.5,26,3.8,1.4,null,ink,1.75)
  })
}
function folder(c,x,y){
  group(c,x,y,1,c=>{
    path(c,'M-12 -7 Q-12 -10 -8 -10 L-4 -10 L0 -7 H8 Q12 -7 12 -3 V6 Q12 9 9 9 H-9 Q-12 9 -12 6 Z M-12 -3 H12',null,ink,1.7)
  })
}
function mic(c,x,y){
  group(c,x,y,1,c=>{
    rounded(c,-4.95,-12,9.9,15.5,5,null,ink,1.9)
    path(c,'M-9 0 C-9 11 9 11 9 0 M0 8 V12',null,ink,1.9)
  })
}
function mouse(c,x,y,hand,click,alpha){
  group(c,x,y,1-.168*click,c=>{
    c.shadowColor=black(.24);c.shadowBlur=4;c.shadowOffsetY=2.4
    if(!hand){
      path(c,'M0 0L1 32L9 24L15 37L21 34L15 21L27 21Z','#14171c','#ffffff',2)
    }else{
      path(c,'M-5 16V-2 C-5 -8 2 -8 2 -2 V8 C2 1 9 2 9 7 C10 2 16 4 16 9 C17 5 23 6 23 12 L22 23 C22 28 19 30 18 34 H-1 C-1 28 -5 27 -8 23 L-15 13 Q-16 8 -10 10 Z M2 8 V12 M9 7 V12 M16 9 V13','#fcfcfd','#191a22',1.5)
    }
  },alpha)
}
function option(t){
  const ticks=[4.75,5.045,5.35,5.646,5.945]
  let slide=0
  for(const n of ticks)slide+=ease(t,n-.16,n+.135)
  let id=0
  for(const n of ticks)if(t>=n)id++
  const active=t>=8.372
  const shape=active?'Persistent':['轻度','中','高','超高','Ultra','持续'][id]
  return {thumb:-180+slide*66+ease(t,5.85,6.14)*8+ease(t,8.205,8.379)*19,
    active,shape,id,progress:s(t,5.92,8.345),charge:norm(t,5.947,8.373)}
}

function writing(t){
  const write=ease(t,.21,.93),pan=ease(t,.75,3.03),select=ease(t,3.19,3.666)
  const zoom=1+.36*write+.072*pan
  const edge=982*(1-1/zoom)*(1-select)
  return {write,pan,select,zoom,edge}
}
function shell(c,t,opt){
  const {write,pan,select,zoom,edge}=writing(t)
  group(c,540-edge*.5,472+87*write,1/zoom,c=>{
    group(c,0,-151,1.13,cloud)
    label(c,'我们应该在 AI 视频中做些什么？',0,0,50,ink,480)
  },(1-s(t,3.065,3.43))*(1-.77*write))
  rounded(c,75,751,930-edge,138,25,'#f5f5f5')
  laptop(c,116,787)
  label(c,'此计算机',139,787,23,ink,440,'left')
  folder(c,282,787)
  label(c,'AI 视频',305,787,23,ink,440,'left')
  c.save()
  c.shadowColor='rgba(44,46,55,.085)';c.shadowBlur=53;c.shadowOffsetY=8
  rounded(c,49,819,982-edge,241,39,'#ffffff')
  c.restore()
  rounded(c,49,819,982-edge,241,39,'#ffffff','#e8e8e8',1.6)
  const used=TYPE.filter(a=>a<=t).length
  const click=s(t,.39,.48)
  const n=used?PROMPT.slice(0,used):''
  const pressed=used>0?punch(t-TYPE[used-1],29):0
  c.save()
  c.globalAlpha*=1-s(t,3.267,3.68)
  const w=label(c,n,82,891,39,ink,480,'left',CN)
  if(!used)label(c,'随心输入',84,892,30,'#bfc1c4',430,'left')
  if(t>.375&&t<3.49){
    const a=click*(.45+.55*Math.cos((t-3.01)*9)**2)
    rounded(c,82+w+2,868-pressed,2.6+pressed,49,1,'rgba(27,106,202,'+Math.max(a,used&&t<3?.94:0)+')')
  }
  c.restore()
  line(c,ink,2.75,77,1004,99,1004)
  line(c,ink,2.75,88,993,88,1015)
  label(c,'帮我批准',126,1004,24,'#8b8e91',400,'left')
  c.save();c.translate(-edge,0)
  const isOn=s(t,3.32,3.52), final=opt.active
  const suffix=final?'Persistent':opt.id>=4?'Ultra':opt.shape
  c.save()
  c.font='460 23px '+LAT
  const rightWidth=c.measureText(suffix).width
  const x=860-rightWidth
  rounded(c,x-177,981,rightWidth+193,46,16,black(.057*isOn))
  label(c,'GPT-6.3 Astra',x-9,1003,23,ink,450,'right',LAT)
  label(c,suffix,x,1003,23,final?'#642caa':opt.id>=4?'#7042ca':gray,500,'left',/^[A-Z]/.test(suffix)?LAT:CN)
  c.restore()
  mic(c,907,1004)
  const send=out(t,.446,.61)
  circle(c,973,1004,29,colorTween('#3268c7','#17191b',send))
  if(send<.8)for(let i=-2;i<=2;i++){
    const d=[3,8,11,6,3][i+2]
    line(c,'#fff',2.7,973+i*5.7,1004-d,973+i*5.7,1004+d)
  }
  if(send>.2)group(c,973,1004,send,c=>{
    line(c,'#fff',2.8,0,10,0,-11);line(c,'#fff',2.8,-9,-2,0,-11,9,-2)
  },send)
  c.restore()
}

function bolt(c){
  path(c,'M2 -11 L-10 3 H-1 L-2 11 L10 -3 H1 Z',null,'#88898c',1.7)
}
function resetIcon(c){
  path(c,'M-10 -1 A10 10 0 1 1 -7 7 M-10 -7 V-1 H-4',null,'#898a8e',1.8)
}
function rail(c,t,opt){
  const {id,thumb:x,charge:u,active}=opt
  const y=RY,selected=s(t,8.259,8.403)
  const w=354+56*selected
  const k=norm(t,4.61,5.90)
  rounded(c,-204,y-21,w,42,21,'#e8e8e9','#dcdde0',.7)
  const bright=gradient(c,-204,y,-204+w,y,active?
    ['#301565','#4c2b82','#8757c9','#54328f','#402571']:
    ['#365bd2','#5853d3','#9975ed','#9e70df','#6436b3'])
  if(x>-179){
    c.save()
    rounded(c,-204,y-21,w,42,21,null)
    c.clip()
    rounded(c,-204,y-21,Math.max(21,x+222),42,21,bright)
    c.globalAlpha*=s(t,5.02,5.61)
    for(const [a,b,d,j] of flecks){
      const xx=-203+((a*412+(t-4)*21*(.6+d*1.5))%412)
      if(xx>x+1)continue
      const alpha=.38+.29*Math.sin(t*(2+4*a)+j)
      circle(c,xx,y-20+40*b, .44+d*1.97,white(alpha))
    }
    c.restore()
  }
  for(let j=1;j<5;j++)if(-180+j*66>x+6)circle(c,-180+j*66,y,3.5,'#b0b1b4')
  circle(c,RX,y,25.1,'#ffffff','#dedfe0',1.02)
  c.save()
  c.shadowColor=black(.21);c.shadowBlur=10;c.shadowOffsetY=1
  circle(c,x,y,24.9,'#fff')
  c.restore()
  circle(c,x,y,24.85,'#fff',black(.063),.98)
  group(c,RX,y,1,c=>infinityIcon(c,0,0,13.1,id>=4?'#5827a4':'#7d8083',2),1-s(t,9.013,9.106))
  const amount=s(t,5.63,6.03)*(1-s(t,8.32,8.505))
  if(amount>0){
    c.save();c.globalAlpha*=amount
    const orbitX=(x+RX)*.5,R=42+1.4*Math.sin(t*22)*u,phi=-Math.PI/2
    const grad=gradient(c,orbitX-R,y,orbitX+R,y,['#5243f5','#9033ef','#b367ff'])
    circle(c,orbitX,y,R,null,'#36324b',7.25)
    c.beginPath()
    c.arc(orbitX,y,R,phi,phi+u*TAU)
    c.lineCap='round'
    c.lineWidth=5.6
    c.strokeStyle=grad;c.stroke()
    const xx=orbitX+R*Math.cos(phi+u*TAU),yy=y+R*Math.sin(phi+u*TAU)
    glow(c,xx,yy,18,'#7d2eff',.86)
    if(!star)star=flareStamp()
    c.drawImage(star,xx-20,yy-20,40,40)
    c.restore()
  }
}
function picker(c,t,opt){
  const {id,active,shape}=opt
  const entry=out(t,3.565,3.949,4)
  if(entry<=0)return
  const bump=punch(t-8.377,7.2)
  const scale=entry*(1+.032*peak(t-3.834,.068)+.065*bump*Math.cos(29*(t-8.377)))
  group(c,MX,MY+82*(1-entry),scale,c=>{
    c.save()
    c.shadowColor=active?'rgba(148,74,255,.54)':black(.174)
    c.shadowBlur=active?74:37;c.shadowOffsetY=8
    rounded(c,-225,-86,450,172,29,'#fff')
    c.restore()
    rounded(c,-225,-86,450,172,29,'#fff',active?'#e5d7ff':'#d9dadd',1)
    group(c,-193,-50,1,bolt)
    group(c,193,-50,1,resetIcon)
    const glowText=active?'#58249e':id>=4?'#7542ce':'#155da7'
    const snap=[3.6,4.75,5.045,5.35,5.646,5.945][id]
    const room=id===5&&!active
    const pop=1+.061*punch(t-snap,15)+.087*bump
    group(c,0,-49,pop,c=>label(c,shape,0,0,active?26:24.7,glowText,650,'center',active||id===4?LAT:CN))
    if(room)label(c,'按住以启用',-1,-16,18.4,'#76747d',460)
    else{
      label(c,'GPT-6.3 Astra',-5,-16.6,20.3,'#6b6f73',450,'center',LAT)
      line(c,'#919598',1.45,69,-21.7,74,-16.7,69,-11.7)
    }
    rail(c,t,opt)
  },Math.min(1,entry*1.8))
}

function cursor(c,t,opt){
  let x=mix(723,90,ease(t,.03,.416)),y=mix(730,891,ease(t,.03,.416))
  let alpha=1-s(t,.423,.57)
  if(t>2.5){
    alpha=s(t,2.764,3.039)*(1-s(t,8.24,8.425))
    x=mix(561,791-writing(t).edge,ease(t,2.84,3.54))
    y=mix(909,1000,ease(t,2.87,3.553))-peak(t-3.25,.13)*16
    x=mix(x,MX-180,ease(t,3.648,4.447))
    y=mix(y,MY+RY+6,ease(t,3.65,4.461))-peak(t-4.19,.138)*18
    if(t>=4.45){
      x=MX+opt.thumb+2+20*s(t,5.82,6.19)
      y=MY+RY+5+16*s(t,5.62,5.98)
    }
  }
  mouse(c,x,y,t>4.24,peak(t-.422,.034)+peak(t-3.575,.06)+s(t,4.456,4.52),alpha)
}

function camera(t){
  const {write,pan,select,zoom}=writing(t)
  const enter=ease(t,3.6,4.165)
  let x=49+491/zoom
  let y=mix(711,866,write)+23*pan
  let mag=zoom
  x=mix(x,769,select)+6*enter
  y=mix(y,989,select)-78*enter
  mag=mix(mag,1.94,select)+.19*enter
  const creep=s(t,4.45,5.85), hold=ease(t,5.79,8.113),pull=ease(t,8.064,8.387)
  x+=creep*9+hold*101
  y+=hold*5
  mag+=.064*creep+hold*.807
  x=mix(x,MX,pull)
  y=mix(y,MY,pull)
  mag=mix(mag,1.94,pull)
  const dash=ease(t,8.817,9.229)
  x=mix(x,MX+RX,dash)
  y=mix(y,MY+RY,dash)
  mag+=dash*dash*3.55
  const bounce=punch(t-8.379,8.4)
  mag+=.164*bounce*Math.cos((t-8.379)*33)
  y+=bounce*Math.sin(74*(t-8.379))*9
  return {x,y,mag}
}

export function infinityOrigin(t){
  const cam=camera(t)
  return {x:540+(MX+RX-cam.x)*cam.mag,y:720+(MY+RY-cam.y)*cam.mag,size:30*cam.mag}
}
export function drawIntro(c,t){
  const opt=option(t)
  const shade=s(t,5.901,8.329)
  const backdrop=1-s(t,8.07,8.378)
  const page=1-s(t,9.024,9.187)
  if(page<=0)return
  const cam=camera(t)
  if(backdrop>.001){
    c.save()
    c.globalAlpha*=backdrop
    c.fillStyle='#fff'
    c.fillRect(-1,-1200,1082,3900)
    c.restore()
  }
  group(c,540,720,cam.mag,c=>{
    c.translate(-cam.x,-cam.y)
    if(backdrop>.001)group(c,0,0,1,c=>shell(c,t,opt),backdrop)
    if(shade>.001){
      c.save()
      c.fillStyle=rgbaViolet(shade*.945*backdrop)
      c.fillRect(-2100,-2400,5400,6800)
      c.restore()
      glow(c,MX+119,MY+32,371,'#8241f0',shade*.41,.71)
    }
    picker(c,t,opt)
    cursor(c,t,opt)
  },page)
}
function rgbaViolet(a){return 'rgba(18,6,48,'+clamp(a,0,1)+')'}

