import * as THREE from 'three';
import {PaperGeometry} from './paper.js';
import {random} from './wfc.js';

// Cut and print small botanical forms in local XY. Each template becomes one
// instance batch, including its exposed edges, front printing and reverse.
function cut(g,points,z,thick,face,edge) {
  const contour=points.map(([x,y])=>new THREE.Vector2(x,y));
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(contour,[])) {
    const verts=[points[i],points[j],points[k]];
    g.triangle(...verts.map(([x,y])=>[x,y,z]),face);
    if(thick>.015)g.triangle(...verts.reverse().map(([x,y])=>[x,y,z-thick]),face);
  }
  if(thick>0)for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    g.quad([...a,z],[...b,z],[...b,z-thick],[...a,z-thick],edge);
  }
}
function line(g,x,y,x2,y2,width,z,color) {
  const len=Math.hypot(x2-x,y2-y)||1,dx=(y2-y)*width/len,dy=(x-x2)*width/len;
  g.quad([x+dx,y+dy,z],[x2+dx,y2+dy,z],[x2-dx,y2-dy,z],[x-dx,y-dy,z],color);
}
function leaf(g,x,y,dx,dy,w,z,pal,vein=true) {
  const len=Math.hypot(dx,dy)||1,nx=dy*w/len,ny=-dx*w/len;
  const pts=[[x,y],[x+dx*.21+nx*.7,y+dy*.21+ny*.7],[x+dx*.49+nx,y+dy*.49+ny],[x+dx*.74+nx*.68,y+dy*.74+ny*.68],[x+dx,y+dy],[x+dx*.62-nx*.79,y+dy*.62-ny*.79],[x+dx*.28-nx*.87,y+dy*.28-ny*.87]];
  cut(g,pts,z,.012,pal[0],pal[2]);
  g.triangle([x,y,z+.002],[x+dx*.49+nx,y+dy*.49+ny,z+.002],[x+dx,y+dy,z+.002],pal[1]);
  if(vein){line(g,x+.07*dx,y+.07*dy,x+dx*.88,y+dy*.88,.005,z+.004,pal[2]);
    for(let j=1;j<=2;j++){const t=.18*j;line(g,x+dx*t,y+dy*t,x+dx*(t+.18)+nx*.64,y+dy*(t+.18)+ny*.64,.003,z+.004,pal[2]);}}
}
function berry(g,x,y,rx,ry,z,col) {
  const pts=Array.from({length:8},(_,i)=>[x+Math.cos(i/8*6.283)*rx,y+Math.sin(i/8*6.283)*ry]);cut(g,pts,z,.009,col,'#d7a56e');
}
function botanical(kind,mat) {
  const g=new PaperGeometry(),rng=random(81+kind),green=[['#536a50','#697c53','#aaad73'],['#345f54','#427364','#a2ac78'],['#879566','#9fa46e','#c6b67d'],['#747d53','#91945c','#c3b67e']];
  if(kind===0) {
    // Rounded bilberry clumps, stepped edge profiles and a front spray of berries.
    for(let i=0;i<7;i++){
      const x=(i%4-1.5)*.23+(rng()-.5)*.08,dx=x*.42,dy=.30+rng()*.27,w=.13+rng()*.06,z=-.17+i*.021;
      const pts=[];
      for(let k=0;k<32;k++){const a=k/32*6.283,r=(1+.047*Math.sin(a*7.0+i)+.026*Math.sin(a*12.0));
        pts.push([x+w*Math.cos(a)*r+dx*(Math.sin(a)+1)*.5,.015+dy*.5+(dy*.5)*Math.sin(a)*r]);}
      const pal=green[(i+1)%4];cut(g,pts,z,.028,pal[0],pal[2]);
      line(g,x,.04,x+dx,dy*.9,.007,z+.004,pal[2]);
      for(let k=1;k<=4;k++){const t=k*.155;for(const side of [-1,1])
        line(g,x+dx*t,.02+dy*t,x+dx*(t+.18)+side*w*(.81-t*.45),dy*(t+.21),.0045,z+.006,pal[2]);}
    }
    for(let i=0;i<10;i++){
      const x=(i%5-2)*.172+(rng()-.5)*.11,y=.014+(i<5?.04:0),dy=.22+rng()*.27,dx=(x*1.15)+(rng()-.5)*.21;
      leaf(g,x,y,dx,dy,.074+rng()*.045,-.11+i*.016,green[i%4]);
    }
    for(let i=0;i<5;i++) {
      const x=(i-2)*.12,ex=x*1.66,ey=.29+(i%3)*.075;
      line(g,x,.04,ex,ey,.010,.14,'#7d6d47');
      for(let j=1;j<4;j++){const px=THREE.MathUtils.lerp(x,ex,j/4),py=.04+(ey-.04)*j/4,off=(j%2-.5)*.12;
        line(g,px,py,px+off,py+.055,.006,.145,'#a78c50');berry(g,px+off,py+.064,.025,.033,.153,j%2?'#ad5038':'#cf7951');}
    }
  } else if(kind===1) {
    for(let i=0;i<9;i++){
      const x=(i-4)*.048,dx=(i-4)*.12+(rng()-.5)*.04,dy=.36+(1-Math.abs(i-4)/5)*.38,z=i*.019-.10;
      const pal=green[i%4];line(g,x,0,x+dx,dy,.011,z,pal[2]);
      for(let j=1;j<=5;j++){const t=j/6,bx=x+dx*t,by=dy*t;
        for(const side of [-1,1])leaf(g,bx,by,dx*.20+side*(1-t*.70)*.155,dy*.14+(1-t)*.035,.032*(1-t*.45),z+.005,pal,false);}
      leaf(g,x+dx*.8,dy*.8,dx*.30,dy*.28,.03,z+.007,pal,false);
    }
  } else {
    const maize=[['#ac8550','#bd9857','#debd7b'],['#ac984e','#bca960','#e0c98b'],['#879168','#959f71','#c5bf8a']];
    for(let i=0;i<17;i++){
      const x=(rng()-.5)*.75,y=.018,dy=.16+rng()*.27,dx=x*.65+(rng()-.5)*.2;
      leaf(g,x,y,dx,dy,.022+rng()*.023,i*.010-.11,maize[i%3],false);
    }
    for(let i=0;i<6;i++){
      const x=(i-2.5)*.077,dx=(i-2.5)*.12,dy=.35+.16*rng(),z=.10+i*.006;
      line(g,x,.02,x+dx,dy,.008,z,'#9b814c');
      for(let j=0;j<5;j++){const t=.62+j*.07;
        for(const s of [-1,1])leaf(g,x+dx*t,dy*t,dx*.12+s*.038,.070,.014,z+.005,maize[(i+1)%3],false);}
    }
  }
  return g.mesh(mat);
}
function hill(kind,mat) {
  const g=new PaperGeometry(),rng=random(503+kind);
  const cols=kind?['#aa9a5f','#b8a46b','#c2ac6d','#ad985e']:['#5e8072','#789179','#8b9b77','#75896a'];
  for(let layer=0;layer<3;layer++){
    const width=[2.42,1.84,1.47][layer],cx=[-.10,.62,-.55][layer],height=[1.22,.79,.45][layer],z=(layer-1)*.13;
    const path=[[-width+cx,.008],[width+cx,.008]];
    const outline=t=>.025+height*Math.max(0,1-t*t)**.83*(.84+.16*Math.sin(t*4+layer*2)+.055*Math.sin(t*10+2.2*layer)+.028*Math.sin(t*19-layer));
    for(let i=0;i<=46;i++){const t=1-i/23;path.push([cx+t*width,outline(t)]);}
    cut(g,path,z,.035,cols[layer],kind?'#d8c590':'#b4bd8f');
    if(layer===2){
      for(let i=0;i<85;i++){
        const t=rng()*1.92-.96,yy=rng()*Math.max(0,outline(t)-.09),xx=cx+t*width;
        for(let j=0;j<3;j++)line(g,xx+j*.036,yy,xx+j*.036+.025,yy+.045+j*.007,.005,z+.004,kind?'#927f50':'#6f8569');
      }
    }
    for(let i=0;i<31;i++){
      if((i+layer*2)%7<2)continue;
      const t=-.91+i*.06,t1=t+.029;
      line(g,cx+t*width,outline(t)-.065,cx+t1*width,outline(t1)-.068,.007,z+.006,kind?'#d2bd82':'#a0b397');
    }
  }
  return g.mesh(mat);
}
export function makeFlora(material) {
  return [['Bilberry',botanical(0,material)],['Fern',botanical(1,material)],['Wheat',botanical(2,material)],['GreenHill',hill(0,material)],['GoldenHill',hill(1,material)]].map(([name,mesh])=>{mesh.name=name;return mesh;});
}
