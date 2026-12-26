"""Lossless numbered frames + the stereo master -> highly compatible AVC."""
from pathlib import Path
import sys,subprocess,struct
import imageio_ffmpeg

root=Path(__file__).resolve().parents[1]
work=root/'work'/'movie'
mode=sys.argv[1] if len(sys.argv)>1 else 'master'
preview=mode=='preview'
share=mode=='share'
tall=mode=='tall'
frames=work/('shorts' if tall else 'renders')
output=work/'preview.mp4' if preview else root/'build'/('fangcun-portrait.mp4' if tall else 'fangcun.mp4')
if share: output=root/'build'/'fangcun-share.mp4'
total=2304
output.parent.mkdir(parents=True,exist_ok=True)
for i in range(total):
    name=frames/f'{i:05}.png'
    with name.open('rb') as f:
        d=f.read(24)
        assert d.startswith(b'\x89PNG\r\n\x1a\n'),name
        w,h=struct.unpack('>II',d[16:24])
        assert (w,h)==((1080,1920) if tall else (1620,2160)),(name,w,h)
        f.seek(-8,2)
        assert f.read(4)==b'IEND',name
print('Validated',total,'frame headers and endings',flush=True)
ff=imageio_ffmpeg.get_ffmpeg_exe()
vf='scale='+('720:960' if preview else '1080:1440' if share else 'iw:ih')+':out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,setsar=1,format=yuv420p'
gop='0,3.60,5.94,8.40,9.17,10.20,10.80,15.60,20.40,25.20,30.00,34.80,36.00'
cmd=[ff,'-hide_banner','-loglevel','error','-nostats','-progress',str(work/(mode+'-encode.txt')),'-y',
  '-framerate','60','-threads','6','-start_number','0','-i',str(frames/'%05d.png'),
  '-i',str(work/'master.wav'),'-map','0:v:0','-map','1:a:0','-t','38.4','-vf',vf,
  '-c:v','libx264','-threads','10','-preset','veryfast' if preview else 'medium','-crf','18' if preview else '17.5' if share else '14',
  '-profile:v','high','-pix_fmt','yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-force_key_frames',gop,'-g','120','-bf','3','-maxrate','8M' if share else '52M','-bufsize','12M' if share else '88M',
  '-c:a','aac','-ar','48000','-ac','2','-b:a','320k','-af','volume=-0.85dB',
  '-movflags','+faststart','-metadata','title=方寸 · 指尖解压','-metadata','comment=Light Particle — MIRBRO & ILHAM. 60 fps. Interactive instrument footage.',
  str(output)]
subprocess.run(cmd,check=True)
print(output.name,output.stat().st_size,'bytes')

