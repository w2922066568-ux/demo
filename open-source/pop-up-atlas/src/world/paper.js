import * as THREE from 'three';
export const BX = 7.73, BZ = 4.65;
export const pageY = (x,z=0) => .22+.30*Math.sin(Math.min(1,Math.abs(x)/BX)*Math.PI)-.21*Math.exp(-Math.abs(x)*5)+.026*Math.cos(z*.6);
const colors = new Map();
function shade(value) {
  if (!colors.has(value)) colors.set(value,new THREE.Color(value));
  return colors.get(value);
}
// Non-indexed, vertex-coloured stock, assembled once per page/atlas region.
export class PaperGeometry {
  constructor() {this.p=[];this.c=[];this.uv=[];}
  triangle(a,b,c,color) {
    const tint=shade(color);
    for(const v of [a,b,c]) {this.p.push(v[0],v[1]+(this.relief?.(v[0],v[2])||0),v[2]);this.c.push(tint.r,tint.g,tint.b);this.uv.push(v[0]*.47+v[1]*.15,v[2]*.47+v[1]*.72);}
  }
  quad(a,b,c,d,color) {this.triangle(a,b,c,color);this.triangle(a,c,d,color);}
  poly(points,color) {
    const contour=points.map(p=>new THREE.Vector2(p[0],p[2]));
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(contour,[])) this.triangle(points[c],points[b],points[a],color);
  }
  mesh(material) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeVertexNormals();g.computeBoundingSphere();
    const m=new THREE.Mesh(g,material);m.receiveShadow=true;return m;
  }
}
export function stockTexture(seed=19) {
  const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d'),data=ctx.createImageData(256,256);
  let v=seed;
  function noise(){v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;}
  for(let i=0;i<data.data.length;i+=4){const c=240+noise()*15;data.data[i]=c;data.data[i+1]=c;data.data[i+2]=c;data.data[i+3]=255;}
  ctx.putImageData(data,0,0);
  for(let i=0;i<3200;i++){const x=noise()*256,y=noise()*256;ctx.strokeStyle=noise()>.5?'rgba(255,255,248,.42)':'rgba(104,94,74,.12)';ctx.lineWidth=.3+noise()*.45;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(noise()-.25)*6,y+(noise()-.5)*3);ctx.stroke();}
  const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function paperMaterial(map,scroll=false,printMap=null) {
  const m=new THREE.MeshStandardMaterial({vertexColors:true,map,roughness:1,metalness:0,side:THREE.DoubleSide});
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 sheetPos; varying float paperFace;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      sheetPos=(modelMatrix*vec4(position,1.)).xz; paperFace=max(normal.y,0.);
      ${scroll?'transformed.y+=.22+.30*sin(min(1.,abs(sheetPos.x)/7.73)*3.14159265)-.21*exp(-abs(sheetPos.x)*5.)+.026*cos(sheetPos.y*.6);':''}`);
    s.fragmentShader='varying vec2 sheetPos; varying float paperFace; uniform sampler2D atlasInk;\n'+s.fragmentShader;
    if(scroll)s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if(abs(sheetPos.x)>7.52 || abs(sheetPos.y)>4.47)discard;`);
    if(printMap){
      s.uniforms.atlasInk={value:printMap};
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec3 ink=texture2D(atlasInk,sheetPos*vec2(.070,.105)+vec2(.44,.48)).rgb;
        float engraving=clamp((.951-dot(ink,vec3(.299,.587,.114)))*3.2,0.,.77);
        diffuseColor.rgb*=1.-${scroll?'.36':'.52'}*engraving*smoothstep(.64,.93,paperFace);`);
    }
  };
  m.customProgramCacheKey=()=>'card-stock-'+Number(scroll)+'-'+Number(Boolean(printMap));
  return m;
}
export function makeBook(mat) {
  const g=new PaperGeometry();
  for(const side of [-1,1]) {
    const at=(u,v,y,w=BX,d=BZ)=>{const x=side*u*w; const corner=.16*Math.max(0,(u-.978)/.022)**1.75;
      return [x,y(x,v*d),v*(d-corner)];};
    const top=(x,z)=>pageY(x,z);
    const contour=(w,d,n=38)=>{
      const a=[];for(let i=0;i<=n;i++) a.push([i/n,-1]);
      for(let i=1;i<=8;i++) a.push([1,-1+i/4]);
      for(let i=n-1;i>=0;i--) a.push([i/n,1]);
      return a;
    };
    const board=(u,v,offset)=>at(u,v,(x,z)=>top(x,z)*.30+offset,BX+.18,BZ+.16);
    const edge=contour();
    for(let i=0;i<edge.length-1;i++){
      const [u,v]=edge[i],[u1,v1]=edge[i+1];
      g.quad(board(u,v,-.47),board(u1,v1,-.47),board(u1,v1,-.32),board(u,v,-.32),'#263e35');
      g.quad(board(u,v,-.335),board(u1,v1,-.335),board(u1,v1,-.312),board(u,v,-.312),'#987847');
    }
    for(let i=0;i<38;i++) {
      g.quad(board(i/38,-1,-.31),board(i/38,1,-.31),board((i+1)/38,1,-.31),board((i+1)/38,-1,-.31),'#344b3c');
      g.quad(board(i/38,-1,-.47),board((i+1)/38,-1,-.47),board((i+1)/38,1,-.47),board(i/38,1,-.47),'#23372e');
    }
    // Fine uneven fore-edge bands follow the actual page curvature.
    const sheets=['#cfb78a','#e0c79f','#dcc6a1','#ecd9b3','#bd9d72','#e7d3ad','#ebd7b2'];
    const bind=(u,v,frac)=>at(u,v,(x,z)=>THREE.MathUtils.lerp(top(x,z)*.30-.302,top(x,z)-.004,frac),BX-.026*Math.sin(frac*41),BZ-.024*Math.sin(frac*57));
    for(let layer=0;layer<27;layer++)for(let i=0;i<edge.length-1;i++) {
      const [u,v]=edge[i],[u1,v1]=edge[i+1],t=layer/27,t1=(layer+1)/27;
      g.quad(bind(u,v,t),bind(u1,v1,t),bind(u1,v1,t1),bind(u,v,t1),sheets[(layer*3+Math.floor(layer/7))%sheets.length]);
    }
    for(let j=0;j<8;j++)for(let i=0;i<48;i++){
      const u=i/48,v=j/4-1,u1=(i+1)/48,v1=v+.25;
      const quad=[at(u,v,top),at(u,v1,top),at(u1,v1,top),at(u1,v,top)];
      if(side<0)quad.reverse();
      g.quad(...quad,side===1?'#eee0b9':'#ecdcb5');
    }
    // Ink ruling is printed on the flyleaf, with minute register marks.
    function line(x1,z1,x2,z2,r,color) {
      const len=Math.hypot(x2-x1,z2-z1)||1,dx=(z2-z1)*r/len,dz=(x1-x2)*r/len;
      g.quad(...[[x1+dx,z1+dz],[x2+dx,z2+dz],[x2-dx,z2-dz],[x1-dx,z1-dz]].map(([x,z])=>[x,top(x,z)+.008,z]),color);
    }
    for(const z of [-4.42,4.42])for(let i=0;i<28;i++){
      const x1=side*(.18+i*.261),x2=side*(.18+(i+1)*.261);
      line(x1,z,x2,z,.009,'#a68e66');
      if(i%2===0)line(x1,z,x1,z-Math.sign(z)*.06,.007,'#b29e79');
    }
    for(const x of [side*7.49,side*7.55])line(x,-4.4,x,4.4,.008,'#ab9872');
  }
  const ribbon=(p1,p2,w,color)=>g.quad([p1[0]-w,p1[1],p1[2]],[p1[0]+w,p1[1],p1[2]],[p2[0]+w,p2[1],p2[2]],[p2[0]-w,p2[1],p2[2]],color);
  const p=[[3.76,-.04,4.54],[3.8,-.055,4.72],[3.88,-.45,4.91],[3.98,-.47,5.27]];
  for(let i=0;i<p.length-1;i++){ ribbon(p[i],p[i+1],.155,'#953f34'); for(const d of [-.120,.120])ribbon([p[i][0]+d,p[i][1]+.008,p[i][2]+.009],[p[i+1][0]+d,p[i+1][1]+.008,p[i+1][2]+.009],.008,'#c59c5e'); }
  const b=g.mesh(mat);b.castShadow=true;return b;
}
