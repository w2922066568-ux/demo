"""Original type and timing for the memorial cut, rendered at 1920 x 1080."""
import os,sys,math
import numpy as np, cv2
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from functools import lru_cache
from voice import phrases
from cut import FPS,fc
W,H=1920,1080
CREAM=(244,237,220);WHITE=(248,246,239);RED=(172,49,37)
FN=Path('work/fonts')
@lru_cache(maxsize=62)
def font(size,weight=600,kind='serif'):
 f=ImageFont.truetype(str(FN/('NotoSerifSC.ttf' if kind=='serif' else kind+'-Regular.ttf')),size)
 if kind=='serif':f.set_variation_by_axes([weight])
 return f
def label(text,size,track=0,weight=600,kind='serif',color=WHITE,border=0,hand=False):
 f=font(size,weight,kind)
 widths=[float(f.getlength(ch)) for ch in text];w=sum(widths)+track*max(0,len(text)-1)
 layer=Image.new('RGBA',(math.ceil(w+size*.86),int(size*1.98)))
 dr=ImageDraw.Draw(layer);x=size*.43
 for i,ch in enumerate(text):
  offset=0
  if hand:offset=[5,-3,1,0,2,-2,4,1,0,-3,1][i%11]
  dr.text((round(x),round(size*1.28+offset)),ch,font=f,fill=color,anchor='ls',stroke_width=border,stroke_fill=color)
  x+=widths[i]+track
 return layer.crop(layer.getbbox())
def center(bg,item,x,y):
 bg.alpha_composite(item,(int(round(x-item.width/2)),int(round(y-item.height/2))))
def septext(txt,sz,tk,wt,col=WHITE):
 return label(txt,sz,tk,wt,color=col)
def sheet():return Image.new('RGBA',(W,H))
def pack(im):
 box=im.getbbox()
 if not box:return None
 x,y,r,b=box;ar=np.array(im.crop(box))
 bgr=ar[:,:,:3][:,:,::-1].copy()
 return (x,y,bgr,ar[:,:,3].copy())
def over(frame,p,opacity=1,off=(0,0)):
 if opacity<=.001 or p is None:return
 x,y,bgr,a=p;x+=off[0];y+=off[1]
 target=frame[y:y+bgr.shape[0],x:x+bgr.shape[1]]
 aa=a.astype(np.float32)[:,:,None]*(min(1.,opacity)/255.)
 target[:]=np.clip(target*(1-aa)+bgr*aa+.5,0,255).astype(np.uint8)
def fade(x):
 s=np.clip(x,0,1);return float(s*s*(3-2*s))
def gate(t,a,b,fi=.36,fo=.42):
 return fade((t-a)/fi)*fade((b-t)/fo)
def shadow(art,opacity=.64,r=12):
 alpha=art.getchannel('A').filter(ImageFilter.GaussianBlur(r)).point(lambda x:x*opacity)
 dst=sheet();dst.putalpha(alpha);dst.alpha_composite(art);return dst
def write_srt(srt,path):
 def fmt(t):
  ms=round(t*1000);sec,ms=divmod(ms,1000);mins,sec=divmod(sec,60);hr,mins=divmod(mins,60)
  return f'{hr:02}:{mins:02}:{sec:02},{ms:03}'
 out='\n\n'.join(f'{ix+1}\n{fmt(a)} --> {fmt(b)}\n{s}' for ix,(a,b,s) in enumerate(srt))+'\n'
 Path(path).write_text(out,'utf-8-sig')
def subs():
 cues=[]
 for p in phrases:
  for i,(u,v,s) in enumerate(p['cues']):
   a=fc(p['at']-p['a']+u-.04)/FPS;b=fc(p['at']-p['a']+v+.04)/FPS
   if cues:cues[-1][1]=min(a,cues[-1][1])
   cues.append([a,b,s])
 return cues
markers=[
 (23.31,29.61,'1919 年 5 月','北京','date'),
 (52.63,57.16,'1920 年 2 月','天津','date'),
 (78.68,86.54,'1927 年 4 月','李大钊','date'),
 (91.32,95.66,'1927 年 8 月','南昌','date'),
 (117.38,123.4,'1919 年 12 月','上海','date'),
 (155.07,160.2,'1927 年 10 月','三河坝','date'),
 (226.05,231.41,'1946 年 7 月','闻一多','date'),
 (238.02,242.72,'1949 年 10 月 1 日','北京','date'),
 (243.92,246.32,'陈延年','1898 — 1927','hero'),
 (246.32,248.40,'陈乔年','1902 — 1928','hero'),
]
@lru_cache(15)
def info(main,detail,typ):
 # Dates use the top matte. The names read more slowly against the image.
 art=sheet()
 if typ=='date':
  lead=septext(detail,36,6,650,(234,225,205))
  timeline=septext(main.replace(' 年','年').replace(' 月','月').replace(' 日','日'),30,2.0,520,(219,211,193))
  pos=123;mid=86
  art.alpha_composite(lead,(pos,mid-lead.height//2));pos+=lead.width+25
  d=ImageDraw.Draw(art);d.rectangle((pos,mid-14,pos+2,mid+15),fill=(165,57,45,255))
  pos+=26;art.alpha_composite(timeline,(pos,mid-timeline.height//2))
 else:
  name=septext(main,58,9,690,WHITE);yrs=septext(detail,31,2.1,500,(241,230,206))
  x=164 if main=='陈延年' else 1420;y=596
  art.alpha_composite(name,(x,y));art.alpha_composite(yrs,(x+1,y+83))
  d=ImageDraw.Draw(art);d.rectangle((x,y-35,x+43,y-31),fill=(179,49,35,255))
  art=shadow(art,.98,6)
 return pack(art)
@lru_cache(maxsize=138)
def sub(txt):
 sz=50 if len(txt)<18 else 47
 pic=septext(txt,sz,6,600,WHITE);art=sheet()
 center(art,pic,W/2,989)
 return pack(art)
@lru_cache(1)
def main_title():
 art=sheet()
 # Two hands, two sizes. The title and memorial share one paper tone.
 big=label('他们',256,-3,kind='MaShanZheng',color=(248,241,220),hand=True)
 center(art,big,959,457)
 a=pack(shadow(art,.60,9))
 art=sheet()
 detail=septext('死在了祖国胜利的前夜',65,19,620,(239,231,209))
 center(art,detail,961,676)
 return a,pack(shadow(art,.65,8))
@lru_cache(1)
def tail_art():
 art=sheet()
 top=label('铭记历史，不忘国耻',85,11,kind='MaShanZheng',color=CREAM)
 center(art,top,961,404)
 a=pack(art)
 art=sheet();d=ImageDraw.Draw(art);d.rectangle((932,496,988,499),fill=(158,46,37,255))
 center(art,septext('向那些倒在祖国胜利前夜的英雄们',46,8,570),958,598)
 center(art,septext('致以最崇高的敬意',46,8,570),960,688)
 return a,pack(art)
CUES=subs()
def apply(fr,k,subtitles=True):
 t=(k+.5)/FPS
 if 10.8<=t<=16.32:
  a,b=main_title()
  over(fr,a,gate(t,10.83,16.2,.77,.56))
  over(fr,b,gate(t,12.09,16.15,.97,.55))
 if t>=278.5:
  a,b=tail_art()
  over(fr,a,gate(t,278.84,287.94,1.0,.94))
  over(fr,b,gate(t,280.15,287.98,1.14,1.02))
 for start,end,main,detail,typ in markers:
  if start<=t<end:
   alpha=gate(t,start,end,*((.45,.43) if typ=='date' else (.15,.20)))
   over(fr,info(main,detail,typ),alpha)
 if subtitles:
  for start,end,s in CUES:
   if start<=t<end:
    over(fr,sub(s));break
 return fr
if __name__=='__main__':
 write_srt(CUES,'edit/dialogue.srt')
 print('srt',len(CUES),'min',min((b-a,s) for a,b,s in CUES))

