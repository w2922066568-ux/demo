from pathlib import Path
import os,sys,subprocess,time,shutil,math,av,numpy as np,cv2
from fractions import Fraction
from lettering import CUES,write_srt,markers,info,main_title,tail_art,gate,sub
from cut import cuts,L,FPS
from concurrent.futures import ThreadPoolExecutor
from collections import OrderedDict
TITLE="他们 死在了祖国胜利的前夜"
ROOT=Path('交付')
ASSETS=ROOT/'剪辑工程'
ROOT.mkdir(exist_ok=True)
ASSETS.mkdir(exist_ok=True)
cv2.setNumThreads(1)
def layer(k,typ):
 t=(k+.5)/FPS
 if typ=='words':
  for start,end,s in CUES:
   if start<=t<end:return [(s,1)]
  return []
 if 10.8<=t<=16.32:return [('title0',gate(t,10.83,16.2,.77,.56)),('title1',gate(t,12.09,16.15,.97,.55))]
 if t>=278.5:return [('tail0',gate(t,278.84,287.94,1.0,.94)),('tail1',gate(t,280.15,287.98,1.14,1.02))]
 for i,(start,end,a,b,typ) in enumerate(markers):
  if start<=t<end:
   return [(i,gate(t,start,end,*((.45,.43) if typ=='date' else (.15,.20))))]
 return []
def packet_for(c):
 if isinstance(c,int):
  s,e,main,detail,kind=markers[c];return info(main,detail,kind)
 if c in ('title0','title1'):return main_title()[int(c[-1])]
 if c in ('tail0','tail1'):return tail_art()[int(c[-1])]
 return sub(c)
def overlay_track(kind):
 dest=ASSETS/(('片名与年代' if kind=='title' else '对白字幕')+'.mov')
 oc=av.open(str(dest.with_suffix('.wip.mov')),'w')
 v=oc.add_stream('qtrle',rate=FPS)
 v.width=1920;v.height=1080;v.pix_fmt='argb';v.time_base=Fraction(1,FPS)
 prev=None;count=0
 for i in range(L):
  key=tuple((lab,round(255*alpha)) for lab,alpha in layer(i,kind) if alpha>.0038)
  if key==prev and i!=L-1:continue
  prev=key
  arr=np.zeros((1080,1920,4),np.uint8)
  for label,aa in key:
   x,y,bgr,a=packet_for(label);h,w=a.shape
   piece=arr[y:y+h,x:x+w]
   mask=a>0
   if not piece[:,:,0].any():
    piece[:,:,0]=(a.astype(np.float32)*(aa/255)).round().astype('uint8')
    piece[:,:,1:]=bgr[:,:,::-1]
   else:
    piece[:,:,0][mask]=(a[mask].astype(np.float32)*(aa/255)).round().astype('uint8')
    piece[:,:,1:][mask]=bgr[:,:,::-1][mask]
  fr=av.VideoFrame.from_ndarray(arr,format='argb');fr.pts=i;fr.time_base=Fraction(1,FPS)
  for pkt in v.encode(fr):oc.mux(pkt)
  count+=1
 for pkt in v.encode():oc.mux(pkt)
 oc.close()
 dest.with_suffix('.wip.mov').replace(dest)
 print(dest,count,dest.stat().st_size,flush=True)
def make_layers():
 with ThreadPoolExecutor(2) as p:list(p.map(overlay_track,['title','words']))
 write_srt(CUES,ASSETS/'对白字幕.srt')
def probe(path):
 import json
 return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
def export():
 t0=time.monotonic()
 for src,dst in [('render/conform.mp4','画面.mp4'),('render/music.wav','配乐.wav'),('render/voice.wav','人声.wav')]:
  p=ASSETS/dst
  if not p.exists() or Path(src).stat().st_mtime>p.stat().st_mtime:
   if p.exists():
    if p.resolve().parent!=ASSETS.resolve():raise RuntimeError('bad destination')
    p.unlink()
   try:os.link(src,p)
   except OSError:shutil.copy2(src,p)
 path=ROOT/(TITLE+'.mp4')
 audio='render/mix.wav'
 base=['ffmpeg','-nostdin','-y','-loglevel','error','-progress','work/video.progress','-stats_period','3','-i',str(ASSETS/'画面.mp4'),'-i',str(ASSETS/'片名与年代.mov'),'-i',str(ASSETS/'对白字幕.mov'),'-i',audio]
 f="[0:v]pad=1920:1080:0:144:color=black,setsar=1[wide];[wide][1:v]overlay=eof_action=pass:format=yuv420:alpha=straight[m];[m][2:v]overlay=eof_action=pass:format=yuv420:alpha=straight,format=yuv420p[v]"
 params=['-filter_complex_threads','4','-filter_complex',f,'-map','[v]','-map','3:a:0','-c:v','libx264','-threads','10','-preset','fast','-crf','16.5','-maxrate','32M','-bufsize','64M','-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-x264-params','keyint=75:min-keyint=1:scenecut=34:open-gop=0:bframes=4:ref=4:aq-mode=3:aq-strength=0.78','-video_track_timescale','25000','-metadata','title='+TITLE,'-metadata','comment=铭记历史，不忘国耻。向那些倒在祖国胜利前夜的英雄们致以最崇高的敬意。','-metadata:s:a:0','language=zho','-c:a','aac','-b:a','320k','-ar','48000','-movflags','+faststart']
 temp=Path('render/film.tmp.mp4')
 subprocess.run(base+params+[str(temp)],check=True)
 st=probe(temp)
 assert int(st['streams'][0]['nb_frames'])==L and len(st['streams'])==2,st
 temp.replace(path)
 print('film',path,path.stat().st_size,round(time.monotonic()-t0),flush=True)
def preview():
 dest=ROOT/'完整预览.mp4'
 cmd=['ffmpeg','-nostdin','-y','-loglevel','error','-i',str(ROOT/(TITLE+'.mp4')),'-vf','scale=960:540:flags=lanczos','-map','0:v','-map','0:a','-c:v','libx264','-preset','fast','-crf','21.5','-maxrate','2M','-bufsize','4M','-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata','title='+TITLE,'-metadata:s:a:0','language=zho','-pix_fmt','yuv420p',str(dest)]
 subprocess.run(cmd,check=True)
 assert int(probe(dest)['streams'][0]['nb_frames'])==L
 print('preview',dest,dest.stat().st_size,flush=True)
if __name__=='__main__':
 for arg in sys.argv[1:]:
  if arg=='layers':make_layers()
  if arg=='movie':export()
  if arg=='preview':preview()

