"""Batch conform and grade, including static typography and a 25 fps title cue."""
from picture import *
from cut import fc
from lettering import fade,gate,apply as overlay,subs,write_srt
import hashlib,threading,traceback,shutil,glob
cv2.setNumThreads(1)
HERE=Path('render');CACHE=HERE/'picture'
CACHE.mkdir(parents=True,exist_ok=True)
SCENE=Path('check')
@lru_cache(60)
def grade_table(name):
 # Saturation, shadow lift, midtone contrast, exposure, BGR balance.
 config={
 'xk':(1.10,0,1.18,-6,(0,.7,3.0)), 'xb':(1.05,0,1.03,0,(-4,1.,3)),
 'xt':(.92,1.,.996,0,(0,0,0)), 'xc':(.95,1.,1.01,3.,(0.,0.,1)),
 'gw':(.92,0.,1.00,2,(-.6,.2,.2)), 'js':(.86,2.,1.065,3,(1.,0,1)),
 'ja':(.91,2.,1.04,1,(0.,0,0)), 'jb':(.92,2.,1.04,0,(1.,0.,0.)),
 'jjh':(.91,2.,1.04,1,(0.,0.,0.)),'jd':(.91,1.,1.00,0,(0.,0.,1.)),
 'dm':(.91,1.,1.0,1,(0.,0,.5)),'ocean':(.9,1.,1.0,1,(1.,0.,0)),
 'jxy':(1.0,0,1.055,1,(-1.,-.5,2.0)),'port':(1.015,.5,1.065,-.5,(-1,0,2)),
 'fd':(.93,1.,1.03,2,(-1,0,1.5)),'father':(.96,.8,1.045,.25,(-1,0.,2)),
 'cai':(.90,1.,1.064,.85,(1.5,-2,1.2)), 'guard':(.84,1.,1.06,1,(1,-1.,1.)),
 'report':(.89,2,1.056,2,(-1,0,2)), 'jp':(.88,1.,1.056,0,(1.,-1.,1)),
 'gong':(.85,1.,1.04,.4,(-1,0,1))
 }
 sat,bl,con,add,rgb=config.get(name,(1.,1.,1.,0.,(0.,0.,0.)))
 u=np.arange(256,dtype=np.float32)/255
 # Roll off white and add density without blocking up the low end.
 L=1/(1+np.exp(-((u-.5)*3.6)))
 lin=(L-L[0])/(L[-1]-L[0]);r=u+(lin-u)*.36+(u-.35)*(con-1)+.026*(np.sin(u*math.pi))
 if name in ['xk']:r=u+(u-.33)*(con-1)-.03+.008*np.sin(u*math.pi)
 arr=[]
 for ch in rgb:
  b=r*247+3.5+bl+ch+add
  b=np.clip(b,2,250)
  arr.append(b)
 lut=np.stack(arr,axis=1).round().astype(np.uint8)[None,:,:]
 m=sat*np.eye(3)+(1-sat)*np.repeat(np.array([[.0722,.7152,.2126]]),3,axis=0)
 return lut,m.astype(np.float32)
@lru_cache(3)
def vignette(w,h):
 u,v=np.meshgrid(np.linspace(-1,1,w),np.linspace(-1,1,h));r=u*u+.74*v*v
 return cv2.merge([np.clip(1.021-.065*r-.018*r*r,.81,1.0).astype(np.float32)]*3)
@lru_cache(42)
def grain(q):
 rng=np.random.default_rng(q+741)
 g=rng.normal(0,1.4,(276,482))
 return np.round(g).astype(np.int16)
def grade(c,k,im):
 name=c['src'];t=(k+.5)/25;fx=c['fx'];h,w=im.shape[:2]
 lut,m=grade_table(name)
 f=cv2.LUT(im,lut)
 f=cv2.transform(f,m)
 amt=.202 if name in ['jxy','port','report','cai','ocean','gong','gw','guard'] else .112
 if name in ['xb','jd','js','jp']:amt=.17
 f=cv2.addWeighted(f,1+amt,cv2.GaussianBlur(f,(5,5),1.02),-amt,0.)
 b=1
 if fx=='main':
  b=.235+.24*(1-fade((t-10.8)/1.45))+.06*fade((t-15.72)/.6)
 elif fx=='open':b=fade((t+.12)/.66)
 if fx=='day':b=.75+.25*fade((t-117.35)/.32)
 if fx=='wound':b=1-.42*fade((t-154.36)/.7)
 if fx=='away':b=1-fade((t-276.00)/3.14)
 if fx=='recall':b=1.018
 if 236.87<t<237.98:b=1-.22*fade((t-237.57)/.40)
 if 261.64<=t<=262.05:b=.85+.15*fade((t-261.64)/.40)
 if 132.92<=t<133.54:b=.90+.10*fade((t-132.92)/.60)
 if name=='gw' and 235.76<=t<238:b*=1.14
 if name=='gong' and t>258.44:
  sat=fade((t-258.48)/1.5)*.70+.30
  f=cv2.addWeighted(f,sat,cv2.cvtColor(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR),1-sat,0.)
 f=cv2.multiply(f,vignette(w,h),scale=float(b),dtype=cv2.CV_8U)
 # Fine, moving silver grain to match film and scanned archive material.
 if b>.09:
  g=grain(k%37);g=np.tile(g,(math.ceil(h/g.shape[0]),math.ceil(w/g.shape[1])))[:h,:w]
  f=cv2.add(f,cv2.merge((g,g,g)),dtype=cv2.CV_8U)
 return f
def compose(c,k,im,subtitles=True):
 w=im.shape[1];h=w*9//16;ar=im.shape[0];fr=np.zeros((h,w,3),np.uint8)
 if c['src']!='end':
  f=grade(c,k,im)
  fr[(h-ar)//2:(h-ar)//2+ar]=f
 else:fr[:]=(5,6,8)
 return overlay(fr,k,subtitles)
def at(t,sz=960,should_save=True):
 k=fc(t);c=next(c for c in cuts if c['k']<=k<c['end'])
 slots=[k-c['k']]
 _,im,tm,used=list(decode(c,1920,True,True,slots))[0]
 f=compose(c,k,im)
 if sz!=1920:f=cv2.resize(f,(sz,round(sz*9/16)),interpolation=cv2.INTER_AREA)
 if should_save:cv2.imwrite(f'check/sample{t:.2f}.jpg',f,[cv2.IMWRITE_JPEG_QUALITY,95])
 return f
def rgb_path(w,h):return ['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','bgr24','-s',f'{w}x{h}','-framerate','25','-i','pipe:0']
def enc(preset='veryfast',crf='12',threads='3'):
 return ['-vf','scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+bilinear,format=yuv420p','-c:v','libx264','-threads',threads,'-preset',preset,'-crf',str(crf),'-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-x264-params','keyint=75:min-keyint=1:scenecut=33:open-gop=0:bframes=3:ref=3','-video_track_timescale','25000','-movflags','+faststart']
def tag(c):
 signature=repr((c,'cinema4',os.getenv('VER','0')))
 return f"{c['i']:03}-"+hashlib.md5(signature.encode()).hexdigest()[:9]
def clip(c):
 dest=CACHE/(tag(c)+'.mp4')
 if dest.exists():return dest
 tmp=dest.with_suffix('.wip.mp4')
 used=0;tot=0;checks=[]
 p=subprocess.Popen(rgb_path(SW,SH)+enc('veryfast',12,'2')+[str(tmp)],stdin=subprocess.PIPE)
 try:
  for slot,im,tm,enh in decode(c,1920,True,True):
   k=c['k']+slot
   f=grade(c,k,im) if c['src']!='end' else np.full((SH,SW,3),(5,6,8),np.uint8)
   used+=int(enh);tot+=1
   if slot in [0,(c['end']-c['k'])//2,c['end']-c['k']-1]:
    checks.append((slot,tm,int(f.min()),int(f.max()),float(f.mean()),bool(enh)))
   p.stdin.write(f)
 finally:
  p.stdin.close();ret=p.wait()
 assert not ret and tot==c['end']-c['k'],(ret,tot,c)
 tmp.replace(dest)
 dest.with_suffix('.json').write_text(json.dumps({'summary':checks,'frames':tot,'sr':used,'clip':c},ensure_ascii=False),'utf8')
 return dest
def allclips():
 started=time.monotonic()
 selections=[c for c in cuts if int(os.getenv('FIRST',0))<=c['i']<int(os.getenv('LAST',len(cuts)))]
 with ThreadPoolExecutor(int(os.getenv('WORKERS',3))) as x:
  for i,file in enumerate(x.map(clip,selections)):
   print(i, file.name,round(time.monotonic()-started,2),flush=True)
def stitch():
 li=[CACHE/(tag(c)+'.mp4') for c in cuts];assert all(p.is_file() for p in li)
 (HERE/'concat.txt').write_text(''.join(f"file 'picture/{p.name}'\n" for p in li),'utf8')
 subprocess.run(['ffmpeg','-hide_banner','-y','-loglevel','error','-f','concat','-safe','0','-i','render/concat.txt','-map','0:v:0','-c','copy','-video_track_timescale','25000','-movflags','+faststart','render/conform.mp4'],check=True)
if __name__=='__main__':
 mode=sys.argv[1]
 if mode=='stills':
  with ThreadPoolExecutor(3) as pool:
   list(pool.map(at,[float(t) for t in sys.argv[2:]]))
 if mode=='clips':allclips()
 if mode=='assemble':stitch()

