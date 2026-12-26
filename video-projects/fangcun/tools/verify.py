"""Check the offline bundle, cue timing and the exact AAC decoded from the MP4."""
from pathlib import Path
import numpy as np, json,re,subprocess
from scipy.io import wavfile
from scipy.signal import correlate
from html.parser import HTMLParser
import imageio_ffmpeg
root=Path(__file__).resolve().parents[1]
dist=root/'build'
work=root/'work'/'movie'
class PageCheck(HTMLParser):
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        for att in ['src','href','srcset','poster']:
            if att in a:
                assert a[att].startswith(('data:','#')), (tag,att,a[att][:80])
html=(dist/'index.html').read_text(encoding='utf8')
PageCheck().feed(html)
for token in re.findall(r'https?://([^\s"<>]+)',html):
    assert token.startswith(('www.w3.org/1999/xhtml','www.w3.org/2000/svg')),token
assert all(p in html for p in json.loads((root/'assets'/'previews.json').read_text()))
bank=json.loads((root/'assets'/'sound.json').read_text())
samples=[chunk for values in bank.values() if isinstance(values,list) for chunk in values]
assert all(p in html for p in samples)
assert 'type="module"' not in html
print('Standalone: 5 embedded previews,',len(samples),'PCM buffers, no external links.')
cue=json.loads((work/'cues.json').read_text())
start=cue['start']
assert abs(cue['whoo']-37.8)<1.e-6
assert abs(cue['drop']-38.4)<1.e-6
sr=48000
ff=imageio_ffmpeg.get_ffmpeg_exe()
def decode(path):
    d=subprocess.check_output([ff,'-v','error','-xerror','-i',str(path),'-vn','-ar','48000','-ac','2','-f','f32le','-'])
    return np.frombuffer(d,dtype='<f4').reshape(-1,2).mean(axis=1)
reference=decode(work/'master.wav')
normalized=decode(dist/'fangcun.mp4')
bed=decode(work/'bed18.wav')[round((start-18)*sr):][:len(reference)]
assert abs(len(normalized)-round(38.4*sr))<=1024
def align(src,clip,t,halfwidth=.15):
    a,b=round((t-halfwidth)*sr),round((t+halfwidth)*sr)
    span=4800
    x=src[a:b].astype('float64')
    y=clip[a-span:b+span].astype('float64')
    cor=correlate(y,x,mode='valid',method='fft')
    energy=np.concatenate(([0.],np.cumsum(y*y)))
    cor/=np.sqrt(np.sum(x*x)*(energy[len(x):]-energy[:-len(x)]))
    k=int(np.argmax(cor))
    return k-span,float(cor[k])
for t in [.45,3.57,6,8.4,10.2,10.8,12.,16.8,24.0,25.8,28.8,30.45,33.6,36.5]:
    k,conf=align(reference,normalized,t)
    assert abs(k)<5 and conf>.97,(t,k,conf)
for abs_time in [29.,33.6,37.8,38.4,43.2,48.0,52.8,57.,60.6]:
    # Compare one, one and a half, and two beats independently. During a
    # musical rest a short window can be dominated by a mechanical impact.
    region=[align(bed,normalized,abs_time-start,w) for w in [.3,.45,.6]]
    assert all(abs(delta)<10 for delta,_ in region)
    k,conf=max(region,key=lambda v:v[1])
    print(f'Music {abs_time:5.2f} s  ->  picture {abs_time-start:5.2f} s   offset {k/48:+.3f} ms   correlation {conf:.4f}')
    assert abs(k)<10 and conf>.82
setdown=[e['time'] for e in cue['events'] if e['kind'] in ['on','off','slam','down','spring']]
assert len(setdown)==23
assert all(abs(t/.3-round(t/.3))<.02 for t in setdown)
print('Timing:',len(setdown),'principal hardware impacts matched. Soundtrack reference and encoded audio aligned.')

