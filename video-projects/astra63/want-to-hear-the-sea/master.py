from engine import *
import subprocess as sp
import imageio_ffmpeg,queue,threading
from datetime import datetime
outpath=Path.cwd().parent
ff=imageio_ffmpeg.get_ffmpeg_exe()
def master(vertical,frames=3600):
    w,h=(1080,1920) if vertical else (1920,1080)
    tag='9x16' if vertical else '16x9'
    film=Film(w,h)
    c=film.ctx
    def pack():
        z=c.texture((w,h),4,dtype='f1');return c.framebuffer([z])
    alt,out=pack(),pack()
    blend=film.screen("""#version 430
uniform sampler2D o1,o2;
in vec2 uv;
out vec4 rgba;
void main(){
 ivec2 pos=ivec2(gl_FragCoord.xy);
 vec3 a=texelFetch(o1,pos,0).rgb,b=texelFetch(o2,pos,0).rgb;
 rgba=vec4(sqrt(.5*(a*a+b*b)),1.);
}""")
    pbo=[c.buffer(reserve=w*h*4) for i in range(4)]
    name=outpath/('Astra 6.3 - '+('想听海 - 竖屏' if vertical else '想听海 - 横屏')+'.mp4') if frames==3600 else Path('proof_'+tag+'.mp4')
    movie=Path('output_'+tag+'.mp4')
    args=[ff,'-loglevel','error','-nostdin','-y','-f','rawvideo','-video_size',f'{w}x{h}','-pixel_format','rgba','-framerate','60','-i','pipe:0','-i','score_sea.wav','-map','0:v:0','-map','1:a:0','-vf','vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=bicubic+accurate_rnd,format=yuv420p','-c:v','libx264','-preset','fast','-crf','16','-maxrate','58M','-bufsize','86M','-g','120','-profile:v','high','-level:v','4.2','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-ar','48000','-b:a','320k','-metadata','title=Astra 6.3 | 想听海','-metadata','artist=Astra','-movflags','+faststart','-t',str(frames/60),str(movie)]
    print('Start',tag,datetime.now(),flush=True)
    proc=sp.Popen(args,stdin=sp.PIPE)
    q=queue.Queue(5)
    def write():
        while True:
            chunk=q.get()
            if chunk is None:break
            proc.stdin.write(chunk)
        proc.stdin.close()
    thread=threading.Thread(target=write,daemon=True)
    thread.start()
    def submit(raw):
        while thread.is_alive():
            try:
                q.put(raw,timeout=1);return
            except queue.Full: continue
        raise IOError('Encoding failed')
    st=time.perf_counter()
    for i in range(frames+3):
        if i<frames:
            fi=i if frames==3600 else int(i/frames*3600)
            b=fi/60/B
            film.paint(max(0,(fi-.165)/60/B))
            film.final,alt=alt,film.final
            film.paint((fi+.165)/60/B)
            out.use()
            alt.color_attachments[0].use(0)
            film.final.color_attachments[0].use(1)
            film.run(blend,o1=0,o2=1)
            out.read_into(pbo[i%4],components=4,alignment=1)
            if i%180==0:
                print(tag,i,round(time.perf_counter()-st,2),'s',c.error,flush=True)
        if i>=3:
            raw=pbo[(i-3)%4].read()
            submit(raw)
    submit(None)
    thread.join()
    if proc.wait()!=0: raise RuntimeError("Mux error")
    if name.exists():raise FileExistsError(str(name))
    movie.rename(name)
    print('Done',tag,round(time.perf_counter()-st,2),c.error,name.stat().st_size,flush=True)
if __name__=='__main__':
    master('v' in sys.argv,3600 if 'test' not in sys.argv else 180)
