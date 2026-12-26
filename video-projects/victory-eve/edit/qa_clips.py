from finish import *
from scenes import contact
def check(c):
 i=c['i'];dest=CACHE/(tag(c)+'.mp4')
 if not dest.is_file():return None
 seq=[];n=c['end']-c['k']
 co=av.open(str(dest));v=co.streams.video[0];v.thread_count=2
 tiny=None;delta=[];spots=[];stats=[]
 for j,fr in enumerate(co.decode(v)):
  # Monitor boundary, hardcoded text and temporal flashes.
  ar=fr.reformat(width=492,height=202,format='bgr24',interpolation=Interpolation.BILINEAR).to_ndarray()
  g=cv2.cvtColor(ar,cv2.COLOR_BGR2GRAY)
  b=cv2.blur(cv2.resize(g,(72,32)),(3,3))
  jump=float(cv2.absdiff(tiny,b).mean()) if tiny is not None else 0.
  if jump>14:delta.append((j,round(jump,1)))
  stats.append([round(g.mean(),1),round(g.std(),1),round(jump,2),int(g.max())])
  tiny=b
  if j in [0,n//2,n-1] or jump>35:
   sample=np.concatenate([ar[:21],ar[-25:]],axis=0)
   seq.append((f'{i:03}:{j}',sample))
  if j in [0,n-1]:spots.append((str(i),ar))
 co.close()
 return seq,delta,stats,spots
def grid(seq,name):
 n=30;w=491;h=46
 for q in range(0,len(seq),n*2):
  out=np.zeros((n*(h+3),(w+72)*2,3),np.uint8)
  for i,(lab,im) in enumerate(seq[q:q+n*2]):
   x=i%2*(w+72);y=i//2*(h+3);cv2.putText(out,lab,(x+1,y+25),cv2.FONT_HERSHEY_SIMPLEX,.4,(130,190,250),1,cv2.LINE_AA)
   out[y:y+h,x+69:x+69+w]=im[:,:w]
  cv2.imwrite(f'check/{name}{q//(n*2):02}.jpg',out,[cv2.IMWRITE_JPEG_QUALITY,89])
def main():
 with ThreadPoolExecutor(4) as p:
  li=list(p.map(check,cuts))
 output=[];data=[];edge=[]
 for c,r in zip(cuts,li):
  if not r:print('missing',c['i']);continue
  seq,js,st,spots=r
  n=c['end']-c['k']
  if len(st)!=n:print('error n',c['i'],n,len(st))
  trouble=[(j,d) for j,d in js if j<4 or j>=n-3]
  if trouble:print('edge',c['i'],c['src'],trouble)
  if js:output.append(f"{c['i']:03} {c['src']} {n} {js}")
  data.extend(st);edge.extend(seq)
 grid(edge,'edge')
 Path('check/internalcuts.txt').write_text('\n'.join(output),'utf8')
 np.save('check/framequality',np.array(data))
if __name__=='__main__':main()

