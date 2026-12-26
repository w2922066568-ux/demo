from engine import read,setu,s,pulse
from pathlib import Path
import moderngl as gl
import numpy as np
def spectrum():
    fn=Path('coast.npy')
    if not fn.exists():
        import soundfile as sf
        sig,sr=sf.read('score.wav',dtype='float32',always_2d=True)
        y=np.pad(np.mean(sig,1),2048)
        bands=np.geomspace(38.,15600.,97)
        hz=np.fft.rfftfreq(4096,d=1/sr); win=np.hanning(4096)
        idx=np.maximum(np.searchsorted(hz,bands),1)
        xs=[]
        for i in range(3600):
            spec=abs(np.fft.rfft(y[i*800:i*800+4096]*win))
            xs.append(np.maximum.reduceat(spec,idx)[:-1])
        a=np.array(xs);base=np.percentile(a,98,axis=0)
        a=np.sqrt(np.minimum(1.5,a/(.28+base)))
        for i in range(1,len(a)):a[i]=np.maximum(a[i],a[i-1]*.917)
        np.save(fn,a.astype('f4'))
    return np.load(fn)
class Streams:
 def __init__(self,film):
    self.f=film;c=film.ctx
    a=spectrum()
    self.audio=c.texture((a.shape[1],a.shape[0]),1,a.tobytes(),dtype='f4')
    self.audio.repeat_x=self.audio.repeat_y=False
    vs="""#version 430
    uniform float beat,kick;
    uniform vec2 res;
    uniform sampler2D spec,noiseTex;
    uniform int rows,cols,mode;
    out vec3 col;
    flat out int m;
    """
    pr=c.program(vertex_shader=vs+film.basic+read('currents.glsl'),fragment_shader="""#version 430
    in vec3 col;
    flat in int m;
    out vec4 outcolor;
    void main(){
      float x=1.;
      if(m>=10){
        vec2 d=2.*gl_PointCoord-1.;
        float r=dot(d,d);
        x=exp(-r*3.45)*(1.-smoothstep(.64,1.01,r));
      }
      outcolor=vec4(max(col*x,vec3(0.)),1.);
    }
    """)
    self.v=c.vertex_array(pr,[])
 def draw(self,b):
    f=self.f;c=f.ctx
    c.enable(gl.BLEND|gl.PROGRAM_POINT_SIZE);c.blend_func=gl.ONE,gl.ONE
    self.audio.use(8)
    setu(self.v.program,beat=b,kick=pulse(b),res=f.sz,noiseTex=7,spec=8)
    def layer(mode,rows,cols):
        setu(self.v.program,mode=mode,rows=rows,cols=cols)
        self.v.render(mode=gl.POINTS if mode>=10 else gl.LINE_STRIP,vertices=cols,instances=rows)
    if b<8:layer(10,1,38000)
    if 8<=b<16:layer(11,1,29000)
    if 16<=b<24.85:
        layer(1,146,700);layer(12,146,220)
    if 32<=b<48:
        layer(2,94,998);layer(13,40,1236)
        if b>=34:layer(3,384,2)
    if 48<=b<56:
        layer(4,270,1152);layer(14,120,1136)
    if 56<=b<64:
        layer(5,138,998);layer(15,160,554)
    if 72<=b<87:
        layer(6,480,480);layer(7,8320,4);layer(16,80,780)
    if 88<=b<96 or 104<=b<112:
        layer(17,172,640);layer(18,120,480)
    if 112<=b<120:
        layer(19,180,872)
    c.disable(gl.BLEND|gl.PROGRAM_POINT_SIZE)
