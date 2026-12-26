import {ITEMS,SLOT,BUBBLES} from './catalog.js'
import {TAU,FINISHES,clamp} from './face.js'

export function liteObjects(ctx){
  const ramp=(from,to,...col)=>{
    const g=ctx.createLinearGradient(...from,...to)
    col.forEach((c,i)=>g.addColorStop(i/(col.length-1),c));return g
  }
  const cool=ramp([-1,-.74],[1,1],'#555b62','#fdfcfa','#969da5','#444748','#c9c9c3')
  function disk(x,y,r,c){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
  }
  function rect(x,y,w,h,r,c){
    ctx.fillStyle=c;ctx.beginPath()
    const l=x-w/2,a=y-h/2
    if(ctx.roundRect)ctx.roundRect(l,a,w,h,r)
    else{ctx.moveTo(l+r,a);ctx.arcTo(l+w,a,l+w,a+h,r);ctx.arcTo(l+w,a+h,l,a+h,r);ctx.arcTo(l,a+h,l,a,r);ctx.arcTo(l,a,l+w,a,r)}
    ctx.fill()
  }
  function stud(x,y){
    disk(x,y,.048,'#131416')
    disk(x,y,.038,'#d8d8d1')
    disk(x,y,.022,'#212525')
  }
  function print(txt,x,y,size,col){
    ctx.save();ctx.translate(x,y);ctx.scale(.001,.001)
    ctx.font='bold '+size+'px "Bahnschrift",Arial';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=col;ctx.fillText(txt,0,0);ctx.restore()
  }
  function steel(x,y,w,h){
    rect(x,y,w,h,w/3,ramp([x-w/2,y],[x+w/2,y],'#494d52','#ededef','#ececec','#818384','#34343a'))
  }
  function draw(f){
    const size=ctx.canvas.width,def=ITEMS[f.item],s=size/3.08*def.zoom
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,size,size)
    ctx.translate(size/2,size/2)
    ctx.scale(s,s*Math.cos(def.pitch));ctx.rotate(-def.twist+f.tip)
    const p=FINISHES[f.finish]
    const paint=ramp([-.88,-1],[.66,1],p.shadow,p.enamel,p.shadow)
    const glaze=ramp([-.88,-1],[.66,1],'#ffffff40','#ffffff05','#1116162b')
    const knob=ramp([-.55,-.06],[.44,.23],'#752412','#ec5722','#ff8254','#d9421c','#7e2816')
    function base(w,l,y=0){
      ctx.save()
      ctx.shadowColor='#1e17127a';ctx.shadowBlur=.18*s;ctx.shadowOffsetX=.06*s;ctx.shadowOffsetY=.11*s
      rect(0,y+.083,w,l,.2,'#17191a')
      ctx.restore()
      rect(0,y+.06,w,l,.2,cool)
      rect(0,y+.036,w,l,.2,'#151618')
      rect(0,y-.033,w,l,.2,paint)
      rect(0,y-.052,w-.075,l-.08,.17,p.steel)
      rect(0,y-.052,w-.075,l-.08,.17,glaze)
    }
    if(f.item===1){
      base(1.32,2.09)
      rect(0,-.044,1.01,1.91,.14,'#171b20')
      for(let i=-1;i<=1;i+=2){
        steel(.415*i,-.05,.063,1.84)
        for(let j=-1;j<=1;j+=2)stud(i*.54,-.05+j*.85)
        for(let j=-3;j<=3;j++){
          disk(.18*i,-.05+j*SLOT,.085,'#050709')
          disk(.18*i,-.05+j*SLOT,.065,'#42484b')
        }
        for(let j=-9;j<=9;j++)rect(.565*i,-.12+j*.078,.035,.009,.003,p.ink)
      }
      ctx.translate(0,f.travel*SLOT-.148)
      ctx.rotate(f.pitchKick)
      rect(.02,.112,1.083,.934,.146,'#0305048a')
      rect(0,.034,1.083,.924,.15,cool)
      rect(0,0,1.08,.924,.15,paint)
      rect(0,-.031,1.058,.883,.14,p.enamel)
      rect(0,-.031,1.058,.883,.14,glaze)
      rect(0,-.02,.827,.476,.12,'#142022')
      for(let i=-3;i<=3;i++){
        rect(0,i*.058-.02,.63-i*i*.011,.036,.017,i?p.enamel:'#f9631f')
        rect(0,i*.058-.03,.617-i*i*.011,.007,.003,'#ffffff36')
      }
      for(let i of [-1,1])for(let j of [-1,1])stud(.41*i,-.02+j*.334)
      print('S H I F T',0,-.348,54,p.paint)
      print('﹀',0,.284,96,p.paint)
    }else if(f.item===2){
      base(2.04,1.49)
      for(let i of [-1,1]){
        for(let j of [-1,1])stud(.821*i,-.042+j*.53)
        disk(.68*i,.123,.092,'#171a1e')
        disk(.68*i,.123,.064,i*f.travel>0?i>0?'#52eba3':'#ff9b3f':'#384244')
        print(i>0?'ON':'OFF',.68*i,.309,59,p.ink)
      }
      print('L A T C H',0,-.496,60,p.ink)
      disk(0,.018,.367,'#131417');disk(0,-.014,.332,cool);disk(0,-.043,.235,'#262624');disk(0,-.079,.19,cool)
      const x=f.travel*.569,y=-.531+Math.abs(f.travel)*.134
      ctx.save()
      ctx.translate(0,-.065)
      ctx.rotate(Math.atan2(y,x))
      const w=Math.hypot(x,y)
      rect(w/2,0,w,.158,.05,ramp([0,-.076],[0,.083],'#454847','#fff','#383939','#bfbfbb'))
      rect(w-.014,.008,.39,.335,.095,knob);disk(w+.131,0,.159,'#c04a23')
      disk(w+.131,0,.11,cool);disk(w+.131,0,.082,'#e46021');disk(w+.131,0,.039,'#ebece8');ctx.restore()
    }else if(f.item===3){
      base(1.329,1.896,-.272)
      rect(0,-.337,.873,1.565,.145,'#14191d')
      for(let i of [-1,1]){
        steel(.372*i,-.29,.07,1.388)
        for(let j=-8;j<8;j++)rect(i*.54,-.287+j*.074,j%3?.034:.07,.013,.006,p.ink)
      }
      const v=f.travel*.638
      steel(0,.016+v,.16,1.648)
      for(let i=0;i<9;i++){
        ctx.strokeStyle=cool;ctx.lineWidth=.035;ctx.beginPath()
        ctx.ellipse(0,-.767+v+(1-v)*i/8,.196,.07,-.26,0,TAU);ctx.stroke()
      }
      rect(0,-.871+v,.835,.143,.047,p.enamel)
      rect(0,-.871+v,.467,.026,.011,'#fd7537')
      for(let y of [-1.14,.373]){
        rect(0,y,1.286,.322,.11,paint)
        for(let i of [-1,1])stud(i*.528,y)
      }
      print('C O I L    04',0,-1.14,54,p.paint)
      steel(0,.378,.41,.325)
      rect(0,.842+v,.87,.316,.12,knob)
      for(let i of [-1,1])for(let j=0;j<5;j++)rect((.38-.04*j)*i,.84+v,.013,.274,.006,'#68251880')
    }else{
      const hex=(r,y,col)=>{
        ctx.fillStyle=ctx.strokeStyle=col
        ctx.beginPath()
        for(let i=0;i<6;i++)ctx.lineTo(r*Math.sin(i*TAU/6),y-r*Math.cos(i*TAU/6))
        ctx.closePath();ctx.lineWidth=.339;ctx.lineJoin='round';ctx.fill();ctx.stroke()
      }
      ctx.save();ctx.shadowBlur=s*.2;ctx.shadowOffsetY=.15*s;ctx.shadowColor='#221c146e'
      hex(.89,.052,'#22272a');ctx.restore()
      hex(.89,.028,cool);hex(.895,-.021,paint)
      for(let i=0;i<6;i++)stud(.771*Math.sin((i+.5)*TAU/6),-.042-.771*Math.cos((i+.5)*TAU/6))
      BUBBLES.forEach(([x,y],i)=>{
        const q=f.caps[i]
        disk(x,y-.074,.291,i?'#11181b':'#dfd8c6')
        const g=ctx.createRadialGradient(x-.094+.163*q,y-.217+.24*q,.017,x,y-.077,.305)
        g.addColorStop(0,i?(f.finish===1?'#eff6f9':f.finish===2?'#81838d':'#82d6cd'):'#ffac73')
        g.addColorStop(.62,i?p.enamel:'#e4501a')
        g.addColorStop(1,i?p.shadow:'#953511')
        disk(x,y-.109+.035*q,.245,g)
        if(q>0)disk(x,y-.074,.245,'rgba(3,6,10,'+clamp(q*.27,0,.29)+')')
      })
    }
  }
  function hit(cx,cy,item){
    const def=ITEMS[item],rect=ctx.canvas.getBoundingClientRect(),s=rect.width/3.08*def.zoom
    const X=(cx-rect.x-rect.width/2)/s,Y=(cy-rect.y-rect.height/2)/(s*Math.cos(def.pitch))
    const a=def.twist
    const x=X*Math.cos(a)-Y*Math.sin(a),y=Y*Math.cos(a)+X*Math.sin(a)+.08
    return {x,y,r:Math.hypot(x,y),a:Math.atan2(x,-y)}
  }
  return {draw,hit}
}

