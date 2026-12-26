import sys,os,math,warnings,time,subprocess,json,cv2,numpy as np,av
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from av.video.reformatter import Interpolation
from cut import cuts,L,FPS
sys.path.insert(0,'work')
from scenes import contact
from restore import load_sr
warnings.simplefilter('ignore')
cv2.setNumThreads(1)
# Area used by movie footage. The remaining pixels are reserved for subtitles.
SW=1920;SH=792
def read(src):
 co=av.open('source/'+src+'.mp4')
 v=co.streams.video[0];v.thread_count=3
 return co,v
def geom(c,w,h):
 xx,top,f=c['box'];width=w*f;height=width*SH/SW
 left=w*xx-width*.5
 assert -.51<=left and left+width<w+.5 and top>=0 and top*h+height<h+.5, (c,w,h)
 return [round(i) for i in [left,h*top,left+width,h*top+height]]
def crop(c,im):
 l,t,r,b=geom(c,im.shape[1],im.shape[0]);return im[t:b,l:r]
def decode(c,width,precise=True,sr=False,pick=None):
 H=round(width*SH/SW)
 n=c['end']-c['k']
 if c['src']=='end':
  for k in (range(n) if pick is None else pick): yield k,np.zeros((H,width,3),np.uint8),0,False
  return
 src=c['src'];co,v=read(src)
 target=c['ip']+np.arange(n)/FPS*c['speed']
 slots=list(range(n)) if pick is None else sorted(pick)
 t=target[slots[0]]
 co.seek(max(0,int((t-.10)/float(v.time_base))),stream=v)
 streams=co.decode(v)
 prev=None;future=next(streams,None)
 last_t=-1;im=None
 for k in slots:
  seek=target[k]
  while future is not None and future.time<=seek+1.e-6:
   prev,future=future,next(streams,None)
  if future is None and prev is None:raise RuntimeError('Failed decoding '+str(c))
  candidate=prev
  if prev is None or (future is not None and (future.time-seek)<(seek-prev.time)):candidate=future
  if abs(candidate.time-seek)>.095:raise ValueError('out '+str((c['i'],seek,candidate.time)))
  t=candidate.time
  if last_t!=t:
   used=False;orig=None
   if sr and candidate.width<1120:
    orig=load_sr(src,t)
    if orig is not None:used=True
   if orig is None:
    if not precise and candidate.width>width*1.65:
     orig=candidate.reformat(width=int(width*1.5),height=round(width*1.5*candidate.height/candidate.width),format='bgr24',interpolation=Interpolation.BILINEAR).to_ndarray()
    else:orig=candidate.to_ndarray(format='bgr24')
   region=crop(c,orig)
   im=cv2.resize(region,(width,H),interpolation=(cv2.INTER_AREA if region.shape[1]>width*1.13 else (cv2.INTER_LANCZOS4 if precise else cv2.INTER_LINEAR)))
   last_t=t
  yield k,im,t,used
 co.close()
def samples(i):
 c=cuts[i];n=c['end']-c['k']
 slots=sorted(set([0,round((n-1)*.52),n-1])) if os.getenv('TRIPLE') else [round((n-1)*.5)]
 try:return [(f"{i:03} {c['k']/25:.2f} {c['src']} {t:.2f}",im) for k,im,t,used in decode(c,273,False,False,slots)]
 except Exception as e:print('ERROR',i,e,flush=True);return []
def show(start=0,end=999):
 tag=os.getenv('LABEL','rough')
 with ThreadPoolExecutor(4) as pool:
  arr=list(pool.map(samples,range(start,min(end,len(cuts)))))
 seq=sum(arr,[])
 for i in range(0,len(seq),35):contact(seq[i:i+35],f'check/{tag}{i//35}.jpg',5,270,SW/SH)
if __name__=='__main__':show(*(int(i) for i in sys.argv[1:]))

