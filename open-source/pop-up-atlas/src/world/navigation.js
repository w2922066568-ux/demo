import {Vector2} from 'three';

// Smooth an eight-connected local search back into long walking segments. The
// collision predicate uses the current hinge pose, so a folded prop opens space.
export function routeAround(start,end,blocked) {
  const step=.31, margin=1.75;
  const clear=(a,b)=>{
    const count=Math.max(1,Math.ceil(a.distanceTo(b)/.13));
    for(let i=1;i<=count;i++)if(blocked(a.x+(b.x-a.x)*i/count,a.y+(b.y-a.y)*i/count))return false;
    return true;
  };
  if(clear(start,end))return [end];
  const minX=Math.min(start.x,end.x)-margin,minZ=Math.min(start.y,end.y)-margin;
  const cols=Math.ceil((Math.abs(end.x-start.x)+2*margin)/step)+1,rows=Math.ceil((Math.abs(end.y-start.y)+2*margin)/step)+1,count=cols*rows;
  const walkable=new Uint8Array(count),coords=Array(count);
  let first=-1,last=-1,firstDist=Infinity,lastDist=Infinity;
  for(let i=0;i<count;i++){
    const pt=new Vector2(minX+(i%cols)*step,minZ+Math.floor(i/cols)*step);coords[i]=pt;
    if(blocked(pt.x,pt.y))continue;walkable[i]=1;
    const a=pt.distanceToSquared(start),b=pt.distanceToSquared(end);
    if(a<firstDist){firstDist=a;first=i;}if(b<lastDist){lastDist=b;last=i;}
  }
  if(first<0||last<0)return [];
  const open=[first],queued=new Uint8Array(count),prev=new Int32Array(count).fill(-1),cost=new Float32Array(count).fill(Infinity);
  cost[first]=0;queued[first]=1;
  const estimate=i=>cost[i]+coords[i].distanceTo(coords[last]);
  while(open.length){
    let best=0;for(let k=1;k<open.length;k++)if(estimate(open[k])<estimate(open[best]))best=k;
    const cur=open.splice(best,1)[0];if(cur===last)break;queued[cur]=0;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      if(!dx&&!dz)continue;const x=cur%cols+dx,z=Math.floor(cur/cols)+dz,n=z*cols+x;
      if(x<0||z<0||x>=cols||z>=rows||!walkable[n])continue;
      if(dx&&dz&&(!walkable[cur+dx]||!walkable[cur+dz*cols]))continue;
      const v=cost[cur]+step*(dx&&dz?1.414214:1);
      if(v>=cost[n]-.00001)continue;prev[n]=cur;cost[n]=v;
      if(!queued[n]){open.push(n);queued[n]=1;}
    }
  }
  if(last!==first&&prev[last]<0)return [];
  const path=[];for(let i=last;i!==first;i=prev[i])path.push(coords[i]);path.reverse();
  if(!blocked(end.x,end.y)&&clear(coords[last],end))path.push(end);
  const simplified=[];let a=start;
  for(let i=0;i<path.length;){let j=i;while(j<path.length-1&&clear(a,path[j+1]))j++;
    simplified.push(path[j]);a=path[j];i=j+1;}
  return simplified;
}
