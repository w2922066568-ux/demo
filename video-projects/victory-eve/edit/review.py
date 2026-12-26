from export import *
import numpy as np,cv2,json,sys,av,os,hashlib
from pathlib import Path
sys.path.insert(0,'work')
from scenes import contact
from lettering import CUES,markers
import warnings
warnings.simplefilter('ignore')
def review(fn,full=True):
 co=av.open(str(fn));v=co.streams.video[0];v.thread_count=5
 frames=0;stats=[];notes=[]
 times=[.91,2.97,4.61,9.7,13.25,19.42,20.5,26.7,31.9,40.8,47.66,52.86,57.2,63.78,71.8,77.4,81.27,85.07,90.21,91.88,97.4,103.8,106.4,118.97,126.56,131.65,134.21,139.5,146.66,152.3,158.6,166.35,174.4,177.1,185.32,191.44,196.7,200.75,211.5,213.95,222.0,227.9,232.6,236.04,239.3,245.91,247.99,250.3,253.35,257.21,259.92,262.88,265.62,270.83,272.61,275,278.55,281.2,284.79,287.19]
 samp=set([round(25*q) for q in times]);small=[];edges=[];blacks=[];a_cover=0
 for fr in co.decode(v):
  k=frames;t=(k+.5)/25;frames+=1
  if abs(fr.time-k/25)>.0001:notes.append([k,'time',fr.time])
  h=fr.height;w=fr.width
  Y=np.frombuffer(fr.planes[0],dtype='uint8').reshape(h,-1)[:,:w]
  def lum(left,top,right,bottom):
   return Y[round(h*top):round(h*bottom):2,round(w*left):round(w*right):2]
  top=lum(.045,.038,.45,.114);bottom=lum(.13,.876,.87,.965);mid=lum(.03,.15,.97,.85)
  picmax=mid[::3,::3].max()
  if picmax<28:blacks.append(k)
  expected=any(lo<=t<hi for lo,hi,s in CUES);present=bottom.max()>85
  if expected!=present:notes.append([k,'sub',int(expected),int(present)])
  date=any(lo+.41<t<hi-.42 and typ=='date' for lo,hi,ma,de,typ in markers)
  if date and top.max()<90:notes.append([k,'date absent'])
  if k in samp or (k%25==0 and k/25<279.12):
   ar=fr.reformat(width=400,height=225,format='bgr24').to_ndarray()
   if k in samp:small.append((f'{k/25:.2f}',ar))
  if k in [round(13.6*25),round(213.85*25),round(245.7*25),round(275.3*25)] and full:
   cv2.imwrite('check/main_'+str(k)+'.jpg',fr.to_ndarray(format='bgr24'),[cv2.IMWRITE_JPEG_QUALITY,98])
  if frames%2000==0:print('checked',frames,flush=True)
 name='film' if full else 'prev'
 for i in range(0,len(small),20):contact(small[i:i+20],f'check/{name}{i//20}.jpg',4,338,16/9)
 co.close()
 st=probe(fn)
 print('result',fn,'frames',frames,'expected',L,'notes',len(notes),notes[:8],'dark',len(blacks),[i for i in blacks if 16<i<6910][:40])
 Path('check/'+name+'test.json').write_text(json.dumps(dict(frames=frames,notes=notes,blacks=blacks,ffprobe=st),ensure_ascii=False,indent=2),'utf8')
if __name__=='__main__':review(ROOT/(TITLE+'.mp4') if len(sys.argv)==1 else ROOT/'完整预览.mp4',len(sys.argv)==1)

