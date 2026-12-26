from pathlib import Path
import json,subprocess as sp,sys,os,numpy as np, imageio_ffmpeg, soundfile as sf
import hashlib
from PIL import Image
os.chdir(Path(__file__).parent)
full=imageio_ffmpeg.get_ffmpeg_exe()
probe=sys.argv[1]
for filename in Path('..').glob('*.mp4'):
    isv='竖屏' in filename.stem; tag='v' if isv else 'h'
    if len(sys.argv)>2 and tag not in sys.argv[2:]:continue
    meta=json.loads(sp.check_output([probe,'-v','error','-show_entries','stream=index,width,height,codec_name,pix_fmt,r_frame_rate,start_time,duration,nb_frames,bit_rate,sample_rate,channels,color_space:format=duration,size','-of','json',str(filename)]))
    print(tag,meta)
    video,audio=meta['streams']
    assert video['nb_frames']=='3600' and video['r_frame_rate']=='60/1'
    assert float(video['duration'])==60 and float(audio['duration'])==60
    assert audio['channels']==2 and audio['sample_rate']=='48000'
    w,h=(72,128) if isv else (128,72)
    assert (video['width'],video['height'])==(w*15,h*15)
    ref,_=sf.read('score_sea.wav',dtype='float32')
    a=sp.check_output([full,'-v','error','-xerror','-i',str(filename),'-vn','-f','f32le','-'])
    mix=np.frombuffer(a,dtype='f4').reshape(-1,2)[:len(ref)]
    digest=hashlib.sha256(mix).hexdigest()
    print('Audio',digest,len(mix),np.max(abs(mix)),np.sum(mix*ref,0)/np.sum(ref*ref,0))
    d=sp.check_output([full,'-v','error','-xerror','-i',str(filename),'-an','-vf',f'scale={w}:{h}:flags=bilinear,format=gray','-f','rawvideo','-'])
    y=np.frombuffer(d,dtype=np.uint8).reshape((-1,h,w)).astype('i2')
    assert len(y)==3600
    motion=np.mean(np.abs(np.diff(y,axis=0)),axis=(1,2))
    print('zero movement count',len(np.where(motion==0)[0]),'black frames',np.flatnonzero(y.max((1,2))<6)[:40],'strongest cuts at',np.round(np.argsort(-motion)[:12]/60,3))
    print('glint and drop mean brightness',np.round(y[2447:2480:4].mean((1,2)),1))
    frames=[.4,2.1,6.06,9.2,13.36,17.38,19.7,21.8,25.45,28.8,32.82,34.9,37.98,40.98,42.5,44.3,46.88,48.45,51.41,54.98,58.75]
    phys=[round(x*60) for x in frames]
    expr='+'.join('eq(n\\,%d)'%x for x in phys)
    xres,yres=(252,448) if isv else (448,252)
    across=7 if isv else 3
    rows=len(frames)//across
    sp.run([full,'-v','error','-y','-i',str(filename),'-an','-vf',f'select={expr},scale={xres}:{yres}:flags=lanczos,tile={across}x{rows}','-frames:v','1','-q:v','2',f'check_{tag}.jpg'],check=True)
    print('QC',tag,'complete',flush=True)
