// All the dial artwork is engraved in model coordinates. At zero rotation the
// triangular index points at f/4. The cam is symmetric about the two end stops.
export const STOPS = [2,2.8,4,5.6,8,11,16,11,8,5.6,4,2.8]
export const TEETH = 36
export const TAU = 2*Math.PI
export const STEP = TAU/TEETH
export const MARK = 6
export const mod = (a,b)=>((a%b)+b)%b
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export function fstop(q){
  const k=mod(q+MARK,TEETH)/3
  const a=STOPS[Math.floor(k)], b=STOPS[(Math.floor(k)+1)%12]
  return a*Math.pow(b/a,k%1)
}
export function opening(q) {
  // The designer cam exaggerates small opening changes for the eye.
  return .064 + .319 * Math.pow(clamp((Math.log2(16/fstop(q)))/3,0,1),1.34)
}
export const FINISHES = [
  {name:'松石绿', enamel:'#16564f', shadow:'#103934', steel:'#d8d8cf', rim:'#d1c7b1', ink:'#242925', paint:'#f5efdb', accent:'#ff5825', tip:'#ea4715', cap:'#343c3b'},
  {name:'钛银', enamel:'#bdbdb6', shadow:'#797b7a', steel:'#30373c', rim:'#ced0d0', ink:'#efeeda', paint:'#111c22', accent:'#cf3d12', tip:'#ff5727', cap:'#282d35'},
  {name:'曜石黑',enamel:'#282932', shadow:'#17191c', steel:'#b99768', rim:'#e9bd87', ink:'#2d231e', paint:'#f7e7ca', accent:'#ff8d49', tip:'#c33113', cap:'#2a2726'}
]
export const SCREWS = [52,127,233,308]

function engraved(ctx,ink,blur=1.6){
  ctx.fillStyle=ink
  ctx.shadowColor='rgba(2,4,7,.94)'
  ctx.shadowBlur=blur
  ctx.shadowOffsetY=-1.15
  ctx.shadowOffsetX=-.6
}

function arcText(c, letters, ang, r, sz, spacing, bottom=false, weight=600){
  const dir=bottom?-1:1
  c.save()
  c.font=weight+' '+sz+'px "Bahnschrift", "Arial", sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  const widths=Array.from(letters,s=>c.measureText(s).width+spacing)
  let acc=-widths.reduce((a,b)=>a+b,0)/2
  Array.from(letters).forEach((s,i)=>{
    c.save()
    c.rotate(ang + dir*(acc+widths[i]/2)/r)
    c.translate(0,-r)
    if(bottom)c.rotate(Math.PI)
    c.fillText(s,0,sz*.045)
    c.restore()
    acc+=widths[i]
  })
  c.restore()
}

export function paintScale(canvas,finish,hub=false){
  const c=canvas.getContext('2d')
  const W=canvas.width
  c.clearRect(0,0,W,W)
  c.save()
  c.translate(W/2,W/2)
  c.scale(W/2048,W/2048)
  if(!hub){
    for(let i=0;i<72;i++){
      const a=-Math.PI*i/36+MARK*STEP
      const number=i%6===0, full=i%2===0
      const accent=i===0 || i===36
      c.save()
      c.rotate(a)
      const w=number?8:full?5:3.3
      engraved(c,accent?finish.accent:finish.paint)
      c.globalAlpha=number?1:full?.96:.66
      c.fillRect(-w*.5,-957,w,number?67:full?42:24)
      if(number){
        c.font='600 73px "Bahnschrift", Arial, sans-serif'
        c.textAlign='center'
        c.textBaseline='middle'
        c.fillText(''+STOPS[i/6],0,-817)
      }
      c.restore()
    }
  }else{
    engraved(c,finish.ink,1.0)
    arcText(c,'IRIS',Math.PI,622,53,10,true,700)
    const left=3*Math.PI/2,right=Math.PI/2
    arcText(c,'Ø 52',left,615,29,4,false,500)
    arcText(c,'Nº 01',right,615,29,3.5,false,500)
    c.fillStyle=finish.ink
    for(let sign of [-1,1]){
      c.save()
      c.rotate(Math.PI+sign*.292)
      c.fillRect(-3,-629,6,19)
      c.restore()
    }
    // The upper index has a recessed socket, enamel inset and a fine witness line.
    c.lineJoin='round'
    for(const [sz,color,b] of [[37,'rgba(255,255,255,.62)',2],[36,'#201c19',0],[31,finish.tip,0]]){
      c.save()
      c.translate(0,b)
      c.beginPath()
      c.moveTo(0,-639-sz*1.05); c.lineTo(sz,-639+sz*.72); c.lineTo(-sz,-639+sz*.72); c.closePath()
      c.shadowColor='transparent'
      c.lineWidth=5
      c.strokeStyle=c.fillStyle=color
      c.fill();c.stroke()
      c.restore()
    }
    for(let i=-3;i<=3;i++){
      c.save()
      c.rotate(i*STEP)
      c.fillStyle= i===0?finish.tip:finish.ink
      const w=i===0?5:3
      if(i!==0)c.fillRect(-w/2,-687,w,i%3===0?35:18)
      c.restore()
    }
  }
  c.restore()
  return canvas
}

