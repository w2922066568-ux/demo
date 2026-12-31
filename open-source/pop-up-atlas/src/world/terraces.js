import {WIDTH,DEPTH} from './wfc.js';

const bands=[.046,.272,.49];
const palettes=[
  ['#acb28a','#a3af81','#a2a979'],
  ['#a1af8c','#91a47f','#8e9e7a'],
  ['#a6b0a0','#9daaa0','#98a59b']
];
const edgeInk=['#beb88e','#b5b386','#b1ac82'];
const layerY=(height,level)=>(height-.046)*.66+.024*(level+1);
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
function hill(x,z,cx,cz,rx,rz,peak){return peak*Math.max(0,1-((x-cx)/rx)**2-((z-cz)/rz)**2);}
export function layTerraces(g,tile,region,flip) {
  function sample(x,z){
    const u=x*flip;
    let h=Math.max(
      hill(u,z,-3.45,-1.50,4.06,2.91,.72),hill(u,z,-.46,-2.20,2.44,2.04,.56),
      hill(u,z,4.79,-1.16,2.82,2.95,.65),hill(u,z,4.88,2.41,2.43,1.78,.40),
      hill(u,z,-4.42,2.25,3.01,1.73,.41),hill(u,z,-1.14,2.79,2.23,1.22,.25),
      hill(u,z,.12,-.07,2.40,2.84,.27));
    h+=.027*Math.sin(x*3.1+z*1.8)+.019*Math.sin(z*4.7-x*.5);
    const bank=Math.abs(x-tile.river(z));
    h*=smooth((bank-.77)/.60);
    h*=1-.69*Math.exp(-((z-tile.path(x))**2)/.18);
    return Math.max(0,h)*smooth((WIDTH/2-Math.abs(x)-.22)/.42)*smooth((DEPTH/2-Math.abs(z)-.24)/.39);
  }
  const nx=48,nz=35,grid=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=(i/nx-.5)*WIDTH,z=(j/nz-.5)*DEPTH;grid.push([x,z,sample(x,z)]);
  }
  function cutTriangle(a,b,c,level,k) {
    const tri=[a,b,c],top=[],ends=[];
    for(let i=0;i<3;i++){
      const u=tri[i],v=tri[(i+1)%3],inside=u[2]>=level;
      if(inside)top.push([u[0],layerY(u[2],k),u[1]]);
      if(inside!==(v[2]>=level)){
        const t=(level-u[2])/(v[2]-u[2]),p=[u[0]+(v[0]-u[0])*t,layerY(level,k),u[1]+(v[1]-u[1])*t];top.push(p);ends.push(p);
      }
    }
    if(!top.length)return;
    for(let i=1;i<top.length-1;i++)g.triangle(top[0],top[i],top[i+1],palettes[region][k]);
    if(ends.length===2){const [u,v]=ends,bottom=k?layerY(level,k)-.025:0;
      g.quad(u,v,[v[0],bottom,v[2]],[u[0],bottom,u[2]],edgeInk[k]);}
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const n=j*(nx+1)+i,a=grid[n],b=grid[n+1],c=grid[n+nx+1],d=grid[n+nx+2];
    const max=Math.max(a[2],b[2],c[2],d[2]);
    for(let k=0;k<bands.length&&bands[k]<=max;k++){cutTriangle(a,c,d,bands[k],k);cutTriangle(a,d,b,bands[k],k);}
  }
  return (x,z)=>{const h=sample(x,z);for(let k=bands.length-1;k>=0;k--)if(h>=bands[k])return layerY(h,k);return 0;};
}
