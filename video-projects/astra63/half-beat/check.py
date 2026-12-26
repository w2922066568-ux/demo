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
    ref,_=sf.read('music.wav',dtype='float32')
    a=sp.check_output([full,'-v','error','-xerror','-i',str(filename),'-vn','-f','f32le','-'])
    mix=np.frombuffer(a,dtype='f4').reshape(-1,2)[:len(ref)]
    digest=hashlib.sha256(mix).hexdigest()
    print('Audio',digest,len(mix),np.max(abs(mix)),np.sum(mix*ref,0)/np.sum(ref*ref,0))
    d=sp.check_output([full,'-v','error','-xerror','-i',str(filename),'-an','-vf',f'scale={w}:{h}:flags=bilinear,format=gray','-f','rawvideo','-'])
    y=np.frombuffer(d,dtype=np.uint8).reshape((-1,h,w)).astype('i2')
    assert len(y)==3600
    motion=np.mean(np.abs(np.diff(y,axis=0)),axis=(1,2))
    print('zero movement count',len(np.where(motion==0)[0]),'black frames',np.flatnonzero(y.max((1,2))<6)[:40],'strongest cuts at',np.round(np.argsort(-motion)[:12]/60,3))
    print('count-in and response luma',np.round(y[2250:2274:4].mean((1,2)),1))
    frames=[2.28,6.31,9.6,11.29,13.6,17.77,21.83,24.58,27.33,31.58,33.16,36.417,37.825,39.766,41.8,43.83,45.9,47.76,50.32,53.4,58.16]
    phys=[round(x*60) for x in frames]
    expr='+'.join('eq(n\\,%d)'%x for x in phys)
    xres,yres=(252,448) if isv else (448,252)
    across=7 if isv else 3
    rows=len(frames)//across
    sp.run([full,'-v','error','-y','-i',str(filename),'-an','-vf',f'select={expr},scale={xres}:{yres}:flags=lanczos,tile={across}x{rows}','-frames:v','1','-q:v','2',f'check_{tag}.jpg'],check=True)
    print('QC',tag,'complete',flush=True)
