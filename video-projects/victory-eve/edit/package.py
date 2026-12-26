from export import *
from pathlib import Path
import xml.etree.ElementTree as ET
from urllib.parse import unquote,urlparse
import csv,shutil
from voice import phrases
from finish import CACHE,tag
import json
films={
 '觉醒年代':('xk','xb','xc','xt','port','ocean','xq','oathTV','father','jxy','fd'),
 '建党伟业':('dm','jd','may'),
 '建军大业':('ja','jb','js','report','cai','guard','jjh','jp','pr22'),
 '建国大业':('gw','gong','wen','rep2')}
srcname={s:film for film,src in films.items() for s in src}
srcname['end']='片尾致敬'
audio_src={'portD':'port','wish':'xq','win':'xt','lecture':'may','paris':'dm','rally':'dm','people':'dm','qingdao':'dm','why':'oathTV','agree':'oathTV','tragic':'report','signal':'ja','move':'pr22','failure':'ja','orders2':'cai','vol2':'cai','hope2':'cai','back2':'cai','wen1':'wen','opening':'rep2','goodbye':'port'}
def tr(frame):return '%02d:%02d:%02d:%02d'%(frame//90000,(frame//1500)%60,(frame//25)%60,frame%25)
def node(p,name,val=None,**kwargs):
 x=ET.SubElement(p,name,**kwargs)
 if val is not None:x.text=str(val)
 return x
def rate(p):
 a=node(p,'rate');node(a,'timebase',25);node(a,'ntsc','FALSE')
def tc(p):
 a=node(p,'timecode');rate(a);node(a,'string','00:00:00:00');node(a,'frame',0);node(a,'displayformat','NDF')
def sourceurl(s):
 if s=='end':return ''
 return Path('source/'+s+'.url').read_text('utf8').split('URL=')[-1].strip()
def parms(a,w=1920,h=1080):
 p=node(a,'samplecharacteristics');rate(p)
 for name,val in [('width',w),('height',h),('anamorphic','FALSE'),('pixelaspectratio','square'),('fielddominance','none')]:node(p,name,val)
def audfmt(a):
 p=node(a,'samplecharacteristics');node(p,'depth',24);node(p,'samplerate',44100)
def data(path,kind,w=1920,h=1080):
 p=ASSETS/path
 if kind=='video':return dict(name=path,path=p.resolve().as_uri(),ht=h,w=w,a=False)
 return dict(name=path,path=p.resolve().as_uri(),a=True,ch=w)
def timeline():
 files=[data('画面.mp4','video',1920,792),data('片名与年代.mov','video'),data('对白字幕.mov','video'),data('人声.wav','audio',1),data('配乐.wav','audio',2)]
 x=ET.Element('xmeml',version='5');seq=node(x,'sequence',id='sequence-1')
 node(seq,'name',TITLE);node(seq,'duration',L);rate(seq);tc(seq);media=node(seq,'media');vid=node(media,'video')
 parms(node(vid,'format'));tracks=[node(vid,'track') for _ in range(3)]
 aud=node(media,'audio');node(aud,'numOutputChannels',2);audfmt(node(aud,'format'))
 atracks=[node(aud,'track') for _ in range(3)]
 created=set()
 def item(track,idx,file_index,start,end,name,ch=1):
  data=files[file_index];sound=data['a']
  ci=node(track,'clipitem',id='clipitem-'+str(idx))
  node(ci,'name',name);node(ci,'enabled','TRUE');node(ci,'duration',L);rate(ci)
  for k,v in [('start',start),('end',end),('in',start),('out',end)]:node(ci,k,v)
  if not sound:
   node(ci,'alphatype','straight' if file_index>0 else 'none')
   node(ci,'pixelaspectratio','square');node(ci,'anamorphic','FALSE')
  src=node(ci,'file',id=f'file-{file_index+1}')
  if file_index not in created:
   node(src,'name',data['name']);node(src,'pathurl',data['path']);rate(src);node(src,'duration',L);tc(src)
   fm=node(src,'media')
   if sound:
    sa=node(fm,'audio');audfmt(sa);node(sa,'channelcount',data['ch'])
   else:
    sv=node(fm,'video');parms(sv,data['w'],data['ht'])
   created.add(file_index)
  if sound:
   st=node(ci,'sourcetrack');node(st,'mediatype','audio');node(st,'trackindex',ch)
  return ci
 for c in cuts:
  name=srcname[c['src']]+f" {c['i']+1:03} "+c['note']
  item(tracks[0],c['i']+1,0,c['k'],c['end'],name)
 item(tracks[1],200,1,0,L,'片名、年代与献词')
 item(tracks[2],201,2,0,L,'对白字幕')
 for j,p in enumerate(phrases):
  a=round(p['at']*25);b=round((p['at']+p['b']-p['a'])*25)
  item(atracks[0],300+j,3,a,b,(p['cues'][0][2] if p['cues'] else '人声')+' · '+srcname[audio_src[p['voice']]])
 for i in range(2):
  ac=item(atracks[i+1],400+i,4,0,L,'cocoon [2020Mix] '+('L','R')[i],i+1)
  for j in range(2):
   lk=node(ac,'link')
   for key,val in [('linkclipref',f'clipitem-{400+j}'),('mediatype','audio'),('trackindex',j+2),('clipindex',1),('groupindex',1)]:node(lk,key,val)
 for k,track in enumerate(tracks+atracks):
  node(track,'enabled','TRUE');node(track,'locked','FALSE')
  if k>=3:node(track,'outputchannelindex',2 if k==5 else 1)
 chapters=[(0,'告别'),(16.32,'五四'),(52.41,'为了他们'),(78.66,'噩耗'),(91.32,'南昌'),(117.38,'南瓜子'),(155.06,'三河坝'),(183.55,'帽徽'),(210.38,'敬礼'),(226.04,'最后一次讲演'),(238,'开国大典'),(261.64,'回望'),(279.2,'致敬')]
 for a,name in chapters:
  m=node(seq,'marker');node(m,'name',name);node(m,'in',round(25*a));node(m,'out',-1)
 ET.indent(x)
 path=ASSETS/'他们.xml'
 path.write_text('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n'+ET.tostring(x,encoding='unicode'),'utf8')
 t=ET.parse(path);refs=t.findall('.//file/pathurl')
 for f in refs:
  s=unquote(urlparse(f.text).path).lstrip('/')
  assert Path(s).exists(),s
 assert len(refs)==5
 assert sum(int(a.findtext('end'))-int(a.findtext('start')) for a in t.findall('.//sequence/media/video/track[1]/clipitem'))==L
 print('verified',len(refs),'paths',len(cuts),'segments')
def sources():
 with (ASSETS/'镜头来源.csv').open('w',encoding='utf-8-sig',newline='') as fh:
  w=csv.writer(fh)
  w.writerow(['编号','画面来源','段落','成片入点（25 帧）','成片出点（不含）','引用文件','文件入点（秒）','文件出点（秒）','文件画幅','播放速率','原始片段页面'])
  for c in cuts:
   src=c['src'];dims=''
   if src!='end':
    with av.open('source/'+src+'.mp4') as co:
     v=co.streams.video[0].codec_context;dims=f'{v.width} × {v.height}'
   a,b=c['ip'],c['out']
   if src=='port':a+=1410;b+=1410
   w.writerow([c['i']+1,srcname[src],c['note'],tr(c['k']),tr(c['end']),src,round(a,3),round(b,3),dims,c['speed'],sourceurl(src)])
 with (ASSETS/'原声来源.csv').open('w',encoding='utf-8-sig',newline='') as fh:
  w=csv.writer(fh);w.writerow(['编号','作品','成片入点（秒）','成片出点（秒）','台词','片段编号','文件入点（秒）','文件出点（秒）','原始片段页面'])
  for i,p in enumerate(phrases):
   src=audio_src[p['voice']];start=p['zero']+{'port':1410,'oathTV':2020}.get(src,0)
   w.writerow([i+1,srcname[src],p['at'],round(p['at']+p['b']-p['a'],3),'　'.join(c for _,_,c in p['cues']),src,round(start+p['a'],3),round(start+p['b'],3),sourceurl(src)])
def wrap():
 for p in ('片名与年代','对白字幕'):
  src=Path('render')/(p+'_cfr.mov');dst=ASSETS/(p+'.mov')
  if src.exists() and int(probe(src)['streams'][0]['nb_frames'])==L:
   shutil.copy2(src,dst)
 timeline();sources()
if __name__=='__main__':wrap()

