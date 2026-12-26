"""Half a Beat | scene and camera renderer. All clocks are in seconds."""
from pathlib import Path
import moderngl as gl
import numpy as np
import os, sys, math, time, argparse, functools
from PIL import Image, ImageFont, ImageDraw
os.chdir(Path(__file__).resolve().parent)
B=1.
STEP=60/96
def sat(x):return min(1.,max(0.,x))
def s(a,b,x):
    u=sat((x-a)/(b-a));return u*u*(3.-2.*u)
def read(name):return Path(name).read_text(encoding='utf-8-sig')
def setu(p,**kw):
    for k,v in kw.items():
        if k in p:p[k].value=v
vert="""#version 430
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}"""
head="""#version 430
uniform vec2 res;
uniform float t;
uniform sampler2D noiseTex,photo,whistle,carry,ink,track;
in vec2 uv;
out vec4 color;
#define V (res.y>res.x)
#define POS ((uv-.5)*res/min(res.x,res.y))
#define AX (1./min(res.x,res.y))
"""
def ink():
    im=Image.new('L',(1536,1536))
    d=ImageDraw.Draw(im)
    def text(y,msg,fname,sz,weight):
        f=ImageFont.truetype('Fonts/'+fname+'.ttf',sz)
        f.set_variation_by_axes([weight])
        d.text((768,y),msg,font=f,fill=255,anchor="mm")
    text(309,"Half a Beat","CormorantGaramond-Italic",196,560)
    text(465,"半     拍","NotoSerifSC",82,470)
    text(1024,"ASTRA     6.3","Manrope",72,660)
    text(1155,"A    S O U N D    M E M O R Y","Manrope",36,520)
    text(1237,"S T E R E O       /       9 6    B P M","Manrope",31,550)
    for r,w in [(729,5),(701,2),(167,2)]:d.ellipse((768-r,768-r,768+r,768+r),width=w,outline=226)
    d.line((180,768,490,768),width=2,fill=245)
    d.line((1046,768,1356,768),width=2,fill=245)
    return im
class Film:
 def __init__(self,w,h,ctx=None):
    self.w=w;self.h=h; self.sz=w,h; self.shape=(w/min(w,h),h/min(w,h));self.portrait=w<h
    self.ctx=ctx or gl.create_standalone_context(require=430)
    c=self.ctx
    rng=np.random.default_rng(693)
    self.grain=c.texture((512,512),4,rng.integers(0,256,(512,512,4),dtype='u1').tobytes())
    self.grain.filter=gl.LINEAR,gl.LINEAR
    def tex(im):
        z=c.texture(im.size,len(im.mode),im.tobytes());z.build_mipmaps()
        z.repeat_x=z.repeat_y=False;z.filter=gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR
        return z
    self.pics=[]
    for i in (1,2,3):
        file=Path(f'Art/0{i}.png')
        self.pics.append(tex(Image.open(file if file.exists() else 'Art/01.png').convert('RGB')))
    self.pics.append(tex(ink()))
    fn=Path('music.wav')
    if fn.exists():
        import soundfile as sf
        y,sr=sf.read(fn,dtype='float32',always_2d=True)
        assert sr==48000
        x=y.mean(1).reshape(6000,-1)
        amp=np.sqrt(np.mean(x*x,1))
        amp=np.convolve(amp,np.hanning(7)/3,mode='same')
        a=np.stack([np.minimum(amp*4.66,.98),np.max(x,1),-np.min(x,1)],1)
    else:
        a=rng.random((6000,3))*.48
    self.wave=c.texture((6000,1),3,a.astype('f4').tobytes(),dtype='f4')
    self.wave.repeat_x=False;self.wave.filter=gl.LINEAR,gl.LINEAR
    self.progs={}
    def target(dtype='f2'):
        x=c.texture(self.sz,4,dtype=dtype)
        x.repeat_x=x.repeat_y=False
        return c.framebuffer([x])
    self.raw=target();self.alt=target();self.out=target()
    self.final=target('f1')
    self.common=head+read('util.glsl')
    self.finish=self.screen(self.common+read('finish.glsl'))
    self.splice=self.screen(self.common+read('bridge.glsl'))
    self.cues=[(11.34,1.24),(20.6,1.31),(30.52,1.21),(40.,.82),(48.17,1.44),(55.23,1.04)]
    if Path('typeset.py').exists():
        from typeset import Type
        self.titles=Type(self)
 def screen(self,frag):
    p=self.ctx.program(vertex_shader=vert,fragment_shader=frag)
    return self.ctx.vertex_array(p,[])
 def run(self,vao,**kw):
    setu(vao.program,**kw);vao.render(gl.TRIANGLES,vertices=3)
 def scene(self,idx,t,target):
    target.use()
    shot=['book','coast','record','notes','reel','coast','book'][idx]
    if shot not in self.progs:
        src=read(shot+'.glsl')
        if shot=='coast': src=read('blue.glsl')+'\n'+src
        self.progs[shot]=self.screen(self.common+src)
    self.run(self.progs[shot],res=self.sz,t=t,scene=idx,noiseTex=5,photo=6,whistle=7,carry=8,ink=9,track=10)
 def paint(self,t):
    self.ctx.disable(gl.BLEND|gl.CULL_FACE|gl.DEPTH_TEST)
    self.grain.use(5)
    for i,item in enumerate(self.pics):item.use(6+i)
    self.wave.use(10)
    idx=0
    while idx<len(self.cues) and t>=sum(self.cues[idx]):idx+=1
    self.scene(idx,t,self.raw)
    orig=self.raw
    if idx<len(self.cues):
        center,dist=self.cues[idx]
        if t>center-dist:
            self.scene(idx+1,t,self.alt)
            self.raw.color_attachments[0].use(0);self.alt.color_attachments[0].use(1)
            self.out.use()
            self.run(self.splice,res=self.sz,t=t,which=idx,k=(t-center)/dist*.5+.5,oldFrame=0,newFrame=1,noiseTex=5)
            orig=self.out
    orig.use()
    if hasattr(self,'titles'):self.titles.draw(t)
    self.final.use()
    orig.color_attachments[0].use(0)
    self.run(self.finish,res=self.sz,t=t,src=0,noiseTex=5)
 def image(self,t):
    self.paint(t)
    return Image.frombytes('RGBA',self.sz,self.final.read(components=4)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
if __name__=='__main__':
    pa=argparse.ArgumentParser()
    pa.add_argument("times",type=float,nargs='+')
    pa.add_argument('-p',action="store_true")
    pa.add_argument('-s',type=int,default=420)
    pa.add_argument('-o',default='look')
    pa.add_argument('-r',type=int,default=1)
    pa.add_argument('-c',type=int,default=2)
    a=pa.parse_args()
    w,h=round(a.s*16/9),a.s
    if a.p:w,h=h,w
    film=Film(a.r*w,a.r*h);cols=min(a.c,len(a.times))
    out=Image.new('RGB',(cols*w,math.ceil(len(a.times)/cols)*h))
    st=time.perf_counter()
    for i,t0 in enumerate(a.times):
        pic=film.image(t0)
        if a.r>1:pic=pic.resize((w,h),Image.Resampling.LANCZOS)
        out.paste(pic,(i%cols*w,i//cols*h))
    out.save(a.o+'.jpg',quality=96,subsampling=0)
    print(round(time.perf_counter()-st,3),film.ctx.error)
