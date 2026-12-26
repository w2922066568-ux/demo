import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three'
import {TAU} from './face.js'

// Turn a cutter profile on the Y spindle. Independent corner normals keep
// the machined flats and polished chamfers optically distinct.
export function turned(profile, seg=320, flute=null) {
  const xyz=[], norm=[], dat=[], ids=[]
  const n=flute ? flute[0]*12:seg
  const PI=Math.PI
  const aN=new Vector3(), bN=new Vector3()
  const normals=[]
  for(let j=0;j<profile.length-1;j++){
    const a=profile[j], b=profile[j+1]
    normals.push(new Vector3(b[1]-a[1],a[0]-b[0],0).normalize())
  }
  function edgeNormal(k,v,adj){
    v.copy(normals[k])
    if(normals[k+adj] && v.dot(normals[k+adj])>.81)
      v.add(normals[k+adj]).normalize()
  }
  for(let k=0;k<profile.length-1;k++){
    edgeNormal(k,aN,-1)
    edgeNormal(k,bN,1)
    for(let i=0;i<=n;i++){
      const a=TAU*i/n, s=Math.sin(a), c=-Math.cos(a)
      for(let t=0;t<2;t++){
        const [r,y,oc=1,weight=1]=profile[k+t], nn=t?bN:aN
        let radius=r,ambient=oc,dr=0
        if(flute){
          const [count,depth]=flute, phase=a*count
          // Cutter with shallow flat lands and round valleys.
          const raw=.5+.5*Math.cos(phase)
          const valley=raw*raw*(3-2*raw)
          radius-=depth*valley*weight
          dr=3*depth*weight*count*raw*(1-raw)*Math.sin(phase)/radius
          ambient*=1-weight*valley*.29
        }
        xyz.push(radius*s,y,radius*c)
        const w=1/Math.sqrt(1+(nn.x*dr)**2)
        norm.push(w*nn.x*(s+dr*c),w*nn.y,w*nn.x*(c-dr*s))
        dat.push(ambient,t,i/n)
      }
      if(i<n){
        const j=(k*(n+1)+i)*2
        ids.push(j,j+1,j+2,j+1,j+3,j+2)
      }
    }
  }
  return surface(xyz,norm,dat,ids)
}

export function surface(xyz,norm,dat,ids){
  const g=new BufferGeometry()
  for(const [name,buf] of [['position',xyz],['normal',norm],['detail',dat]])
    g.setAttribute(name,new Float32BufferAttribute(buf,3))
  g.setIndex(ids)
  return g
}

// Circular socket recess. The six lobes are cut through the reflective rim.
export function socket(){
  const xyz=[],nrm=[],dat=[],ids=[],n=144
  const v=(x,y,z,oc)=>{xyz.push(x,y,z); nrm.push(0,1,0); dat.push(oc,0,0)}
  for(let i=0;i<=n;i++){
    const a=TAU*i/n, s=Math.sin(a), c=-Math.cos(a)
    const r=.023*(1+.137*Math.cos(6*a)+.022*Math.cos(12*a))
    v(.039*s,.010,.039*c,1)
    v(r*s,.008,r*c,.74)
    v((r-.003)*s,.005,(r-.003)*c,.62)
    v((r-.0035)*s,-.001,(r-.0035)*c,.16)
    if(i===n)continue
    for(let k=0;k<3;k++){
      const j=i*4+k
      ids.push(j,j+1,j+4,j+1,j+5,j+4)
    }
  }
  const g=surface(xyz,nrm,dat,ids)
  g.computeVertexNormals()
  return g
}

export const LEAVES=9
const ACROSS=12, ALONG=32
const C=ACROSS+1, L=ALONG+1, SIZE=C*L
const h=Math.PI/LEAVES

// A curved cutting edge x = d - k*y^2 meets the next blade at +/- pi/N.
// For every aperture, solve for the two intersection radii. Each blade spans
// the distance between the preceding edge and the next, sloping down under
// its neighbour. No transparent masks, rotating snapshots or scaled polygons.
export function diaphragm(){
  const xyz=[], nrm=[], dat=[], ids=[]
  for(let n=0;n<LEAVES;n++){
    for(let j=0;j<L;j++)for(let i=0;i<C;i++){
      xyz.push(0,0,0)
      nrm.push(0,1,0)
      dat.push(i/ACROSS,j/ALONG,n)
      if(i===ACROSS||j===ALONG)continue
      const o=n*SIZE+j*C+i
      ids.push(o,o+1,o+C,o+1,o+C+1,o+C)
    }
  }
  const g=surface(xyz,nrm,dat,ids)
  // Close the narrow, vertical face where a leaf overlaps its neighbour.
  // A separate strip gives the step a crisp edge, even at a grazing angle.
  const edgeXYZ=[],edgeN=[],edgeData=[],edgeIds=[]
  for(let n=0;n<LEAVES;n++)for(let j=0;j<L;j++){
    const a=edgeXYZ.length/3
    edgeXYZ.push(0,0,0,0,0,0)
    edgeN.push(0,1,0,0,1,0)
    edgeData.push(1,0,n,1,1,n)
    if(j<ALONG)edgeIds.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  const walls=surface(edgeXYZ,edgeN,edgeData,edgeIds)
  const side=walls.getAttribute('position')
  const pos=g.getAttribute('position')
  const edge=.557, k=.61
  let last=-1
  function set(d){
    d=Math.max(.001,d)
    if(Math.abs(last-d)<.000015)return
    last=d
    const rAt = angle=>2*d/(Math.cos(angle)+Math.sqrt(Math.cos(angle)**2+4*k*d*Math.sin(angle)**2))
    const rv=rAt(h), sy=rv*Math.sin(h), z=1-2*k*d
    const ey=Math.sqrt((Math.sqrt(z*z+4*k*k*(edge*edge-d*d))-z)/(2*k*k))
    const zero=-Math.atan2(ey,d-k*ey*ey)+.33
    const diff=Array.from({length:C},(_,i)=>rAt(h*(2*i/ACROSS-1))-rv)
    for(let j=0;j<L;j++){
      const l=j/ALONG, y=sy+(ey-sy)*l
      const x=d-k*y*y
      const r=Math.hypot(x,y), a=Math.atan2(y,x)+zero
      for(let i=0;i<C;i++){
        const u=i/ACROSS
        const rho=r+diff[i]*(1-l)**3
        const level=.322+(.5-u)*.009-.0014*Math.sin(Math.PI*u)+.003*l
        for(let p=0;p<LEAVES;p++){
          const ang=a+h*2*(u-1+p)
          pos.setXYZ(p*SIZE+j*C+i,Math.sin(ang)*rho,level,-Math.cos(ang)*rho)
        }
      }
    }
    for(let n=0;n<LEAVES;n++)for(let j=0;j<L;j++){
      const i=n*SIZE+j*C, a=(n*L+j)*2
      const b=(n+LEAVES-1)%LEAVES*SIZE+j*C+ACROSS
      side.setXYZ(a,pos.getX(i),pos.getY(i),pos.getZ(i))
      side.setXYZ(a+1,pos.getX(b),pos.getY(b),pos.getZ(b))
    }
    side.needsUpdate=pos.needsUpdate=true
    g.computeVertexNormals()
  }
  set(.22)
  return {geometry:g,walls,set}
}

