// The four ternary sockets encode where the stream (N/S) and trail (E/W)
// meet an edge. Boundary sockets are shared by independently solved chunks.
const SIZE = 3;
const OPPOSITE = [2, 3, 0, 1];
const STEPS = [[0,-1],[1,0],[0,1],[-1,0]];
const PATTERNS = Array.from({length:81}, (_, n) =>
  [Math.floor(n/27), Math.floor(n/9)%3, Math.floor(n/3)%3, n%3]);
export const WIDTH = 15.4, DEPTH = 9.2;
export function hash(x,z,s=0) {
  let h = Math.imul(x|0, 0x2e5be93) ^ Math.imul(z|0, 0x7f4a7c15) ^ Math.imul(s|0, 0x27d4eb2d);
  h = Math.imul(h^(h>>>16), 0x45d9f3b);
  return (h^(h>>>16))>>>0;
}
export function random(seed) {
  let a=seed>>>0;
  return () => { a=(a+0x6d2b79f5)>>>0; let t=Math.imul(a^(a>>>15), 1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
}
function edge(x,z,d,seed) {
  const [dx,dz]=STEPS[d];
  if ((x===0 && z===0) || (x+dx===0 && z+dz===0)) return 1;
  return hash(x+Math.max(dx,0),z+Math.max(dz,0),seed+(dx?542:221))%3;
}
function solve(cx,cz,seed) {
  const rng=random(hash(cx,cz,seed));
  const cells=Array.from({length:SIZE*SIZE},(_,i)=>{
    const ix=i%SIZE, iz=Math.floor(i/SIZE), x=cx*SIZE+ix,z=cz*SIZE+iz;
    const fixed=[iz===0,ix===SIZE-1,iz===SIZE-1,ix===0];
    return PATTERNS.filter(p=>p.every((socket,d)=>
      x===0 && z===0 ? socket===1 : (!fixed[d] || socket===edge(x,z,d,seed))));
  });
  function propagate(open) {
    while(open.length) {
      const i=open.pop(), ix=i%SIZE, iz=Math.floor(i/SIZE);
      for(let d=0;d<4;d++) {
        const nx=ix+STEPS[d][0], nz=iz+STEPS[d][1];
        if(nx<0||nx>=SIZE||nz<0||nz>=SIZE) continue;
        let mask=0;
        for(const p of cells[i]) mask |= 1<<p[d];
        const k=nz*SIZE+nx, before=cells[k], after=before.filter(p=>mask&(1<<p[OPPOSITE[d]]));
        if(after.length!==before.length) { cells[k]=after; open.push(k); }
      }
    }
  }
  propagate(cells.map((_,i)=>i));
  for (;;) {
    let index=-1,entropy=Infinity;
    cells.forEach((choices,i)=>{if(choices.length>1) {const e=choices.length+rng()*.15; if(e<entropy){index=i;entropy=e;}}});
    if(index<0) break;
    const choices=cells[index];
    cells[index]=[choices[Math.floor(rng()*choices.length)]];
    propagate([index]);
  }
  return cells.map(a=>a[0]);
}
export function createAtlas(seed) {
  const chunks=new Map();
  return (x,z)=>{
    const cx=Math.floor(x/SIZE),cz=Math.floor(z/SIZE),key=cx+','+cz;
    if(!chunks.has(key)) {
      if(chunks.size>=72) chunks.delete(chunks.keys().next().value);
      chunks.set(key,solve(cx,cz,seed));
    }
    const sockets=chunks.get(key)[(z-cz*SIZE)*SIZE+x-cx*SIZE];
    const id=hash(x,z,seed);
    return {x,z,id,sockets,
      river(zz) {
        const t=Math.max(0,Math.min(1,zz/DEPTH+.5)), u=t*t*(3-2*t);
        return ((sockets[0]-1)*(1-u)+(sockets[2]-1)*u)*2.5+2.34
          + Math.sin(Math.PI*t)**2*(1.85*Math.sin(2*Math.PI*t+.73)+.25*Math.sin(4*Math.PI*t));
      },
      path(xx) {
        const t=Math.max(0,Math.min(1,xx/WIDTH+.5)),u=t*t*(3-2*t);
        return ((sockets[3]-1)*(1-u)+(sockets[1]-1)*u)*1.6+.85
          + Math.sin(Math.PI*t)**2*(1.51*Math.sin(2*Math.PI*t-.26));
      }
    };
  };
}
