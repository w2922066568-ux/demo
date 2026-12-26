import moderngl as gl, numpy as np, math, sys, os, time, argparse
from pathlib import Path
from PIL import Image
from functools import lru_cache
os.chdir(Path(__file__).parent)
B=60/128
def sat(x):return min(max(x,0.),1.)
def s(a,b,x):
    v=sat((x-a)/(b-a))
    return v*v*(3-2*v)
def ease(v):return 1-(1-sat(v))**4
def pulse(b):return max(0,1-(b%1)*1.7)**3

quad="""#version 430
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}
"""
header="""#version 430
uniform vec2 res;
uniform float beat;
uniform float kick;
uniform sampler2D noiseTex;
in vec2 uv;
out vec4 color;
"""
blurShader="""#version 430
in vec2 uv;
uniform sampler2D src;
uniform float init;
out vec4 color;
void main(){
 vec2 d=0.74/vec2(textureSize(src,0));
 vec3 v=texture(src,uv).rgb*4.;
 v+=texture(src,uv+d).rgb+texture(src,uv-d).rgb;
 d.y*=-1.; v+=texture(src,uv+d).rgb+texture(src,uv-d).rgb;
 vec3 c=v*.125;
 if(init>0.) c=c*smoothstep(.34,1.18,max(max(c.r,c.g),c.b));
 color=vec4(c,1.);
}
"""
def read(name):return Path(name).read_text(encoding="utf-8-sig")
def setu(program,**kwargs):
    for k,v in kwargs.items():
        if k in program:program[k].value=v
class Film:
 def __init__(self,w,h,ctx=None):
    self.w=w;self.h=h; self.ctx=ctx or gl.create_standalone_context(require=430)
    c=self.ctx
    self.sz=(w,h)
    self.portrait=w<h
    self.scale=min(w,h)
    self.shape=w/self.scale,h/self.scale
    self.passlist={}
    self.basic=read("common.glsl")
    rng=np.random.default_rng(53769)
    self.noise=c.texture((512,512),4,rng.integers(0,256,(512,512,4),dtype=np.uint8).tobytes())
    self.noise.build_mipmaps();self.noise.filter=(gl.LINEAR,gl.LINEAR)
    def target(size,dtype='f2'):
        tex=c.texture(size,4,dtype=dtype)
        tex.filter=(gl.LINEAR,gl.LINEAR)
        tex.repeat_x=tex.repeat_y=False
        return c.framebuffer([tex])
    self.raw=target(self.sz)
    self.alt=target(self.sz);self.combo=target(self.sz)
    self.splice=self.screen(header+self.basic+read('splice.glsl'))
    self.final=target(self.sz,'f1')
    self.blurred=[target((w>>i,h>>i)) for i in range(1,7)]
    self.blur=self.screen(blurShader)
    self.post=self.screen(header+read("post.glsl"))
    self.whale=None
    if Path("letters.py").exists():
        from letters import Type
        self.ty=Type(self)
    if Path("trails.py").exists():
        from trails import Streams
        self.streams=Streams(self)
 def screen(self,frag):
    prg=self.ctx.program(vertex_shader=quad,fragment_shader=frag)
    return self.ctx.vertex_array(prg,[])
 def run(self,vao,**kwargs):
    setu(vao.program,**kwargs);vao.render(mode=gl.TRIANGLES,vertices=3)
 def layer(self,name,b,**kwargs):
    if name not in self.passlist:
        src=read(name+".glsl")
        if name=='ocean':src=read('sea.glsl')+'\n'+src
        self.passlist[name]=self.screen(header+self.basic+src)
    self.run(self.passlist[name],res=self.sz,beat=b,kick=pulse(b),noiseTex=7,**kwargs)
 def shoot(self,b,target):
    c=self.ctx
    target.use();target.clear()
    c.disable(gl.BLEND|gl.DEPTH_TEST|gl.CULL_FACE)
    self.noise.use(7)
    seashot=(24<=b<32 or 88<=b<96 or 104<=b<112) and Path("sea.glsl").exists() and Path("ocean.glsl").exists()
    if seashot:
        self.layer("ocean",b)
    else:
        self.layer("space",b)
    if hasattr(self,'streams'):self.streams.draw(b)
    if (8<=b<16 or 32<=b<48 or 56<=b<64 or 120<=b) and Path('gem.glsl').exists():
        self.layer("gem",b)
    if 95.75<=b<104.6 and Path("whale.py").exists():
        if not self.whale:
            from whale import Whale
            self.whale=Whale(c,self.w,self.h)
        target.use()
        self.whale.draw((b-96)*B)
    if hasattr(self,'ty'):self.ty.draw(b)
    c.disable(gl.BLEND|gl.DEPTH_TEST)
 def paint(self,b):
    self.shoot(b,self.raw)
    orig=self.raw
    for cut,half in [(8,.41),(16,.49),(24,.58),(48,.41),(56,.48),(64,.52),(96,.91),(104,.75),(112,.68),(120,.4)]:
        if abs(b-cut)>half:continue
        before=b<cut
        self.shoot(cut+.0001 if before else cut-.0001,self.alt)
        self.combo.use()
        self.raw.color_attachments[0].use(int(not before))
        self.alt.color_attachments[0].use(int(before))
        self.run(self.splice,first=0,second=1,res=self.sz,beat=b,noiseTex=7,stepAt=cut,progress=.5+.5*(b-cut)/half)
        orig=self.combo
        break
    src=orig
    for i,fb in enumerate(self.blurred):
        fb.use()
        src.color_attachments[0].use(0)
        self.run(self.blur,src=0,init=float(i==0))
        src=fb
    self.final.use()
    for i,fb in enumerate([orig]+self.blurred):fb.color_attachments[0].use(i)
    self.run(self.post,res=self.sz,beat=b,kick=pulse(b),**{'tex'+str(i):i for i in range(7)})
 def image(self,b):
    self.paint(b)
    return Image.frombytes('RGBA',self.sz,self.final.read(components=4,alignment=1)).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert('RGB')
def preview():
    parser=argparse.ArgumentParser()
    parser.add_argument("times",type=float,nargs='+')
    parser.add_argument('-p',action="store_true")
    parser.add_argument('-s',type=int,default=450)
    parser.add_argument('-o',default="test")
    parser.add_argument('-c',type=int,default=2)
    a=parser.parse_args()
    w,h=round(a.s*16/9),a.s
    if a.p:w,h=h,w
    film=Film(w,h)
    cols=min(len(a.times),a.c)
    out=Image.new('RGB',(w*cols,h*math.ceil(len(a.times)/cols)))
    st=time.perf_counter()
    for i,b in enumerate(a.times):
        img=film.image(b)
        out.paste(img,(w*(i%cols),h*(i//cols)))
    out.save(a.o+'.jpg',quality=95,subsampling=0)
    print(f'{a.o} rendered {time.perf_counter()-st:.3f}s')
if __name__=='__main__':preview()
