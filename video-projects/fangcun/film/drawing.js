import {TAU,clamp} from '../src/face.js'
import {mix,s} from './score.js'

export const CN='"Microsoft YaHei UI","Microsoft YaHei","PingFang SC",sans-serif'
export const LAT='"Segoe UI","Arial",sans-serif'
export const NUM='"Bahnschrift","Arial",sans-serif'
export function surface(w,h=w,alpha=true){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{alpha,willReadFrequently:false})
}
export const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')'
export const white=a=>rgba(255,255,255,a)
export const black=a=>rgba(5,8,20,a)
export const seed=(start=2983)=>{
  let n=start
  return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}
}
export function rounded(c,x,y,w,h,r,color,stroke,lw=1){
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  if(color){c.fillStyle=color;c.fill()}
  if(stroke&&lw){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
}
export function circle(c,x,y,r,col,stroke,lw=1){
  if(r<=0)return
  c.beginPath();c.arc(x,y,r,0,TAU)
  if(col){c.fillStyle=col;c.fill()}
  if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
export function line(c,col,lw,...xy){
  c.beginPath();c.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  c.strokeStyle=col;c.lineWidth=lw;c.lineJoin=c.lineCap='round';c.stroke()
}
export function gradient(c,x,y,x2,y2,colors){
  const g=c.createLinearGradient(x,y,x2,y2)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
export function glow(c,x,y,r,col,alpha=1,scale=1){
  if(r<.001||alpha<=.001)return
  c.save();c.translate(x,y);c.scale(1,scale)
  c.globalAlpha*=clamp(alpha,0,1)
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,col)
  g.addColorStop(1,col.length===7?col+'00':'transparent')
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
  c.restore()
}
export function label(c,str,x,y,size,color='#17191c',weight=500,align='center',face=CN,space=0){
  c.save()
  c.font=weight+' '+size+'px '+face
  c.fillStyle=color
  c.textAlign=align;c.textBaseline='middle'
  c.letterSpacing=space+'px'
  c.fillText(str,x,y)
  const w=c.measureText(str).width
  c.restore()
  return w
}
export function path(c,d,fill=null,stroke=null,weight=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){
    c.lineCap=c.lineJoin='round'
    c.lineWidth=weight;c.strokeStyle=stroke;c.stroke(p)
  }
}
export function group(c,x,y,k,draw,alpha=1,angle=0){
  if(alpha<.0001||k<=0)return
  c.save();c.translate(x,y);c.scale(k,k);c.rotate(angle)
  c.globalAlpha*=clamp(alpha,0,1)
  draw(c);c.restore()
}
export function colorTween(a,b,t){
  const c=[1,3,5].map(i=>Math.round(mix(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)))
  return 'rgb('+c.join(',')+')'
}
export function logo(c,x,y,size){
  group(c,x,y,size/40,c=>{
    for(let i=0;i<6;i++){
      c.save();c.rotate(i*TAU/6);c.translate(-20,-20)
      path(c,'M3.64 12.12A18.15 18.15 0 0 1 19.95 1.85l7.14 12.31L20 10.1Z',i===5?'#e45a28':'#202623','#f4f4ef',.9)
      c.restore()
    }
  })
}
export function finger(c,x,y,size,alpha){
  if(alpha<=.01)return
  group(c,x,y,size,c=>{
    circle(c,0,0,32,black(.16),white(.82),2.3)
    circle(c,0,0,27,white(.13))
    circle(c,0,0,8,white(.96),black(.15),1.4)
  },alpha)
}
export function infinityIcon(c,x,y,r,ink,lw){
  c.save();c.translate(x,y)
  c.lineWidth=lw;c.lineCap=c.lineJoin='round';c.strokeStyle=ink
  c.beginPath()
  for(let i=0;i<=100;i++){
    const z=i*TAU/100
    c.lineTo(r*Math.cos(z),r*.44*Math.sin(2*z))
  }
  c.closePath();c.stroke();c.restore()
}
export function flareStamp(){
  const c=surface(128)
  glow(c,64,64,63,'#c687ff',.40)
  glow(c,64,64,28,'#d2a7ff',.82)
  glow(c,64,64,16,'#e2ddff',.4)
  circle(c,64,64,7,'#ffffff')
  return c.canvas
}

