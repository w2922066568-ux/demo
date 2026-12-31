import * as THREE from 'three';
import {PaperGeometry} from './paper.js';
import {WIDTH,DEPTH,random} from './wfc.js';
import {layTerraces} from './terraces.js';

const SCHEMES = [
  {grass:['#a9ac72','#bbc183','#acb58a','#c5b882'], field:'#c4ad75', ink:'#929265',water:'#72a5a0',deep:'#648f8e',crest:'#d9e4ce',bank:'#ccbe89'},
  {grass:['#899d78','#a7b489','#829b74','#b3b887'], field:'#b7ad76', ink:'#7a8d6c',water:'#759f91',deep:'#58867f',crest:'#d2e2cf',bank:'#b5b486'},
  {grass:['#8d9c8d','#a3ac91','#80988f','#a9a58f'], field:'#aaa18c', ink:'#829687',water:'#76a9b2',deep:'#628c9d',crest:'#d6e4d7',bank:'#b6b5a2'},
];
function strip(g,line,a,b,width,y,color,axis=false) {
  const n=Math.max(3,Math.ceil((b-a)/.17));
  const at=(u,side)=>{const k=line(u)+side*width(u);return axis?[k,y,u]:[u,y,k];};
  for(let i=0;i<n;i++){const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n;g.quad(at(u,-1),at(u,1),at(v,1),at(v,-1),color);}
}
function stroke(g,points,width,color) {
  for(let i=0;i<points.length-1;i++){
    const a=points[i],b=points[i+1],l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,dx=(b[2]-a[2])*width/l,dz=(a[0]-b[0])*width/l;
    g.quad([a[0]+dx,a[1],a[2]+dz],[b[0]+dx,b[1],b[2]+dz],[b[0]-dx,b[1],b[2]-dz],[a[0]-dx,a[1],a[2]-dz],color);
  }
}
function field(g,x,z,rx,rz,base,color,rng) {
  const n=32, twist=rng()*6.2;
  const points=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,m=1+.052*Math.sin(a*3+twist)+.06*Math.sin(a*5+twist);
    points.push([x+rx*m*Math.cos(a),base,z+rz*m*Math.sin(a)]);
  }
  // Interior rings keep the printed paper glued to the curved book surface.
  for(let j=1;j<=8;j++){
    const s=j/8,t=(j-1)/8;
    const pt=(p,v)=>[x+(p[0]-x)*v,base,z+(p[2]-z)*v];
    for(let i=0;i<n;i++){const p=points[i],q=points[(i+1)%n];g.quad(pt(p,t),pt(p,s),pt(q,s),pt(q,t),color);}
  }
  for(let i=0;i<n;i++){const p=points[i],q=points[(i+1)%n];g.quad(p,q,[q[0],base-.023,q[2]],[p[0],base-.023,p[2]],'#ae9d76');}
}
export function buildSpread(tile,region,groundMaterial) {
  const {river,path}=tile,pal=SCHEMES[region],rng=random(tile.id),ground=new PaperGeometry();
  const home=tile.x===0 && tile.z===0;
  const flip=(home || rng()>.5)?1:-1;
  const relief=layTerraces(ground,tile,region,flip);
  ground.relief=relief;
  // Long meadows and drypoint contours on the page margins.
  for(let i=0;i<78;i++){
    const x=(rng()-.5)*WIDTH*.96,z=(rng()-.5)*DEPTH*.94, yy=.086;
    if(Math.abs(x-river(z))<1.25 || Math.abs(z-path(x))<.55)continue;
    const count=2+Math.floor(rng()*4),len=.12+rng()*.30;
    for(let j=0;j<count;j++) {
      const points=[];for(let k=0;k<6;k++)points.push([x+k/5*len,yy,z+j*.031+.028*Math.sin(k*.61+i)]);
      stroke(ground,points,.0055,pal.ink);
    }
  }
  const rwidth=z=>.61+.085*Math.cos(z*1.03)+.05*Math.sin(z*2.4);
  strip(ground,river,-DEPTH/2,DEPTH/2,z=>rwidth(z)+.21,.095,pal.bank,true);
  strip(ground,river,-DEPTH/2,DEPTH/2,z=>rwidth(z)+.125,.105,'#e3d6ab',true);
  strip(ground,river,-DEPTH/2,DEPTH/2,z=>rwidth(z)+.065,.119,pal.deep,true);
  strip(ground,river,-DEPTH/2,DEPTH/2,rwidth,.126,pal.water,true);
  // Ripple strokes follow each individual meander.
  for(let i=0;i<65;i++){
    const z=(rng()-.5)*(DEPTH-.3),offset=(rng()-.5)*rwidth(z)*1.75,len=.08+rng()*.23, pts=[];
    for(let j=0;j<6;j++){const zz=z+len*j/5;pts.push([river(zz)+offset+.026*Math.sin(j*Math.PI*.20),.135,zz]);}
    const rippleInk=['#537b79','#4c746f','#517a8e'][region];
    stroke(ground,pts,.009+rng()*.0065,i%3?pal.crest:rippleInk);
  }
  let left=-WIDTH/2,right=WIDTH/2;
  for(let i=0;i<22;i++){const mid=(left+right)/2;if(mid<river(path(mid)))left=mid;else right=mid;}
  const bridgeX=(left+right)/2,bridgeZ=path(bridgeX);
  const routeH=.11;
  strip(ground,path,-WIDTH/2,WIDTH/2,x=>.32+.035*Math.cos(x*1.4),routeH,'#9e825d');
  strip(ground,path,-WIDTH/2,WIDTH/2,x=>.283+.035*Math.cos(x*1.4),routeH+.007,'#c7ab7c');
  const bridgeYaw=-Math.atan((path(bridgeX+.08)-path(bridgeX-.08))/.16);
  // Each card ramp fans from a rigid deck into the curved printed road.
  for(const sign of [-1,1]){
    const at=(t,side)=>{
      const span=1.60+.61*t,c=Math.cos(bridgeYaw),s=Math.sin(bridgeYaw),w=.39-.105*t;
      const xx=bridgeX+sign*span*c+side*w*s;
      const zz=THREE.MathUtils.lerp(bridgeZ-sign*span*s,path(xx),t)+side*w*c;
      const smooth=t*t*(3-2*t),yy=THREE.MathUtils.lerp(.487-relief(xx,zz),.132,smooth);
      return [xx,yy,zz];
    };
    for(let i=0;i<8;i++){const t=i/8,tt=(i+1)/8;ground.quad(at(t,-1),at(t,1),at(tt,1),at(tt,-1),i<2?'#ba9869':'#c7ab7c');}
  }
  for(let i=0;i<78;i++) {
    const x=(rng()-.5)*WIDTH,z=path(x)+(rng()-.5)*.46;
    if(Math.abs(x-river(z))<.86)continue;
    stroke(ground,[[x,routeH+.013,z],[x+.032+rng()*.035,routeH+.013,z-.018]],.008,'#ab9168');
  }
  const props=[];
  function add(name,x,z,scale=1,yaw=0,options={}){props.push({name,x,z,scale,yaw,base:.09,angle:1,velocity:0,target:1,...options});}
  add('Bridge',bridgeX,bridgeZ,1.17,-Math.atan((path(bridgeX+.08)-path(bridgeX-.08))/.16),{base:.085});
  // Handplaced groupings establish a skyline and keep the walking corridor open.
  const ridge=[[-4.68,-3.02,.94,.16],[-.70,-3.56,1.29,-.10],[4.22,-3.50,.83,-.23]];
  for(const [x,z,s,yaw] of ridge)add('Ridge',x*flip,z,s*(home?1:.83+rng()*.30),yaw,{radius:1.95*s});
  for(const [x,z,size,name,yaw] of [
    [-4.62,-2.28,1.03,'GreenHill',.09],[-1.77,-2.71,.98,'GreenHill',-.16],[.35,-2.23,.86,'GoldenHill',.1],
    [4.80,-2.29,.91,'GreenHill',.12],[-5.26,-.95,.62,'GoldenHill',-.10],[5.32,1.18,.54,'GoldenHill',.16],
    [-3.33,3.08,.48,'GreenHill',-.27],[5.34,3.39,.48,'GreenHill',.21]
  ])add(name,x*flip,z,size,yaw,{base:.06});
  const cottages=[[-3.88,-.82,1.08,-.18],[-1.80,-1.39,.76,-.11],[-.40,-1.13,.58,.10],[3.38,-1.87,.67,.16],[4.77,-.54,.90,-.18],[5.93,-1.52,.56,.23]];
  for(let i=0;i<cottages.length;i++){
    let [x,z,s,yaw]=cottages[i];x*=flip;
    if(region===1 && i%2===0)continue;
    if(Math.abs(x-river(z))<1.15) x+=x<river(z)?-1.16:1.16;
    const height=(i===0?.16:.095)+.015*(i%3);
    field(ground,x,z+.01,s*1.24,s*.74,height-.075,pal.grass[(i+1)%4],rng);
    field(ground,x,z,s*1.08,s*.63,height,pal.grass[(i+2)%4],rng);
    add(['HeroChalet','HouseRose','HouseOchre','HouseCream','HouseRose','HouseOchre'][i],x,z,s,yaw+(i===0?.025:.12),{radius:s*.82,base:height+.018});
    const end=path(x+.27);
    if(Math.sign(x-river(z))===Math.sign(x-river(end))) {
      const pts=[];for(let j=0;j<=12;j++){const t=j/12;pts.push([x+.27*t+.18*Math.sin(t*Math.PI),.128+(height-.119)*Math.max(0,1-t*2.5),z+.25*s+(end-z-.25*s)*t]);}
      stroke(ground,pts,.12*s,'#c6aa7d');
    }
  }
  add('Spruce',-5.68*flip,2.10,1.24,.22,{tint:'#e8efda'});
  add('Spruce',-6.04*flip,1.60,.97,-.32,{tint:'#c5d8c7'});
  add('HouseCream',5.60*flip,-2.26,.66,.17,{base:.10});
  const groves=[[-6.15,-1.55,5,.74],[-4.02,-2.22,4,.59],[-2.3,-2.32,4,.71],[.8,-2.86,4,.65],[5.83,-2.36,5,.60],[-5.79,1.7,3,.83],[-3.88,2.82,3,.60],[4.86,2.48,4,.64],[5.98,.77,2,.63],[-.48,3.16,2,.49]];
  for(const [cx,cz,count,sz] of groves)for(let i=0;i<count+(region===1?2:0);i++){
    const a=(i+1)*2.4+rng()*.55,ra=i===0?0:.36+.38*rng();
    const x=cx*flip+Math.cos(a)*ra,z=cz+Math.sin(a)*ra*.85;
    if(Math.abs(x-river(z))<.80 || Math.abs(z-path(x))<.46) continue;
    const isPine=region===1?rng()>.09:(cz<0?rng()>.17:rng()>.46);
    add(isPine?'Spruce':'Broadleaf',x,z,sz*(.7+.56*rng()),.10+(rng()-.5)*.8,{tint:['#fffaeb','#fff5d8','#dce7dc','#fff9f1'][Math.floor(rng()*4)]});
  }
  for(const [x,off] of [[-4.33,.48],[-.65,-.46],[3.2,.48],[6.15,-.45]]) {
    add('Lantern',x,path(x)+off,.73,.05,{base:.105,radius:.27});
  }
  // Irregular layered thickets line the two banks, roadsides and foreground.
  let brushIndex=0;
  function thicket(x,z,factor,count) {
    for(let n=0;n<count;n++) {
      const r=n===0?0:.22+.43*rng(),a=n*2.45+rng()*.63;
      const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r*.59;
      if(Math.abs(xx)>7.20||Math.abs(zz)>4.13||Math.abs(xx-river(zz))<.75||Math.abs(zz-path(xx))<.36)continue;
      add(['Bilberry','Wheat','Fern','Bilberry','Wheat'][brushIndex++%5],xx,zz,factor*(.66+rng()*.48),.10+(rng()-.5)*.82,{base:.085});
    }
  }
  for(const [x,z,s,n] of [[-6.16,3.39,.96,6],[-4.87,3.18,.91,7],[-2.4,3.55,.82,7],[-.75,3.62,.98,5],
      [4.45,3.48,.95,6],[5.91,3.38,1.03,7],[-6.06,.28,.87,4],[-4.48,-1.31,.70,4],[-2.30,-.68,.71,4],
      [5.68,.55,.83,5],[-.57,-2.0,.69,4],[3.7,-2.16,.6,4]])thicket(x*flip,z,s,n);
  for(let i=0;i<11;i++){const zz=-3.55+i*.66,side=i%2?1:-1;thicket(river(zz)+side*(1.02+.16*rng()),zz,.60+rng()*.20,2);}
  // Small concertina-cut wildflowers, field grasses and fence rails.
  for(let i=0;i<145;i++){
    const x=(rng()-.5)*(WIDTH-.6),z=(rng()-.5)*(DEPTH-.55);
    if(Math.abs(x-river(z))<.88 || Math.abs(z-path(x))<.44)continue;
    const h=.07+.12*rng(),c=i%5?'#78845d':'#b69b53',yy=.09;
    for(let j=-1;j<=1;j++) {
      const dx=j*.055;
      ground.triangle([x+dx*.25,yy,z],[x+dx*.27+.026,yy,z],[x+dx,yy+h*(j===0?1:.65),z-.01],c);
    }
    if(i%3===0){const fl=i%4?'#efc884':'#d88259';ground.quad([x-.033,yy+h,z],[x,yy+h+.034,z],[x+.047,yy+h+.006,z],[x+.009,yy+h-.026,z],fl);}
  }
  const fences=[[-4.9,-.01,1.25],[-2.75,-.43,1.02],[4.45,-.18,.94],[4.78,2.03,.98]];
  for(const [x,z,l] of fences){
    if(Math.abs(x*flip-river(z))<1.2)continue;
    for(let i=0;i<=4;i++){
      const xx=x*flip+i*l/4,zz=z-.10*i/4;
      ground.quad([xx-.025,.08,zz],[xx+.025,.08,zz],[xx+.021,.354+(i%2)*.015,zz],[xx-.026,.353,zz],'#9e815b');
    }
    for(const y of [.17,.27])ground.quad([x*flip,y,z+.01],[x*flip+l,y,z-.09],[x*flip+l,y+.034,z-.09],[x*flip,y+.034,z+.01],'#c6ac7b');
  }
  const solids=props.filter(p=>p.name.startsWith('House')||p.name==='HeroChalet'||p.name==='Tower'||p.name==='Ridge'||p.name==='Spruce'||p.name==='Broadleaf');
  for(const p of solids){const building=p.name.startsWith('House')||p.name==='Tower'||p.name==='HeroChalet';p.rx=(p.name==='HeroChalet'?1.26:building?.72:p.name==='Ridge'?1.62:.105)*p.scale+.12;p.rz=(p.name==='HeroChalet'?.63:building?.29:p.name==='Ridge'?.26:.10)*p.scale+.095;}
  for(const p of props)p.base+=relief(p.x,p.z);
  return {mesh:ground.mesh(groundMaterial),props,solids,relief,bridge:{x:bridgeX,z:bridgeZ},tile};
}
