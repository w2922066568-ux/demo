from engine import gl,s,sat,ease,pulse
from PIL import Image,ImageDraw,ImageFont
import math,functools
from math import sin,cos,pi
fonts={'cn':'Source Han Serif SC Heavy (TrueType).ttf','b':'Noto Sans SC Bold (TrueType).otf','m':'Noto Sans SC Medium (TrueType).otf','n':'Noto Sans SC (TrueType).otf','s':'times.ttf','i':'timesi.ttf','f':'segoeui.ttf','mi':'consola.ttf','code':'CascadiaMono.ttf','st':'simsun.ttc'}
@functools.lru_cache(None)
def font(name):
    return ImageFont.truetype('C:/Windows/Fonts/'+fonts[name],368 if name not in ('mi','code') else 142)
W=(1.,1.,1.01)
C=(.51,.79,1.04)
B=(.31,.65,1.08)
P=(1.16,.66,.37)
VS="""#version 430
out vec2 uv;
out vec2 plane;
uniform vec2 factor;
uniform vec2 sz;
uniform vec2 center;
uniform float skew;
void main(){
  vec2 st=vec2(gl_VertexID%2,gl_VertexID/2);
  plane=st-.5;
  uv=vec2(st.x,1.-st.y);
  vec2 xy=center+sz*(plane+vec2(plane.y*skew,0.));
  gl_Position=vec4(factor*xy,0.,1.);
}
"""
FS="""#version 430
uniform sampler2D mask;
uniform vec3 light;
uniform float alpha,shimmer,cut,outline,gloss;
in vec2 uv;
in vec2 plane;
out vec4 pixel;
void main(){
   float m=texture(mask,uv).r;
   float n=textureLod(mask,uv,3.55).r;
   float d=textureLod(mask,uv,4.75).r;
   float shine=exp(-pow(abs(plane.x+.23*plane.y+.66-shimmer*1.32)*4.,2.));
   vec3 rgb=light*mix(1.,.81+plane.y*.34+shine*.32,gloss);
   if(outline>0.){
     vec2 w=vec2(1.3)/vec2(textureSize(mask,0));
     float z=texture(mask,uv+w.xy).r+texture(mask,uv-w.xy).r+texture(mask,uv+vec2(-w.x,w.y)).r+texture(mask,uv-vec2(-w.x,w.y)).r;
     m=clamp(m-z*.25,0.,1.)*1.92;
   }
   float a=smoothstep(cut-.065,cut+.005,plane.y);
   float total=m+.95*(1.-m)*min(1.,n+.65*d);
   pixel=vec4(rgb*m/max(total,.001),alpha*a*total);
}
"""
class Type:
 def __init__(self,f):
    self.f=f
    c=f.ctx
    self.pr=c.program(vertex_shader=VS,fragment_shader=FS)
    self.va=c.vertex_array(self.pr,[])
    self.pr['factor']=(2/f.shape[0],2/f.shape[1]);self.pr['mask']=9
    self.maps={}
 def glyph(self,char,face):
    k=char,face
    if k in self.maps:return self.maps[k]
    f=font(face)
    x,y,X,Y=f.getbbox(char,anchor='ls')
    pad=int(f.size*.16)
    size=(max(X-x,1)+2*pad,max(Y-y,1)+2*pad)
    img=Image.new('L',size)
    ImageDraw.Draw(img).text((pad-x,pad-y),char,font=f,anchor='ls',fill=255)
    tex=self.f.ctx.texture(size,1,img.tobytes(),alignment=1)
    tex.repeat_x=tex.repeat_y=False
    tex.build_mipmaps()
    tex.filter=gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR
    val=(tex,size[0]/f.size,size[1]/f.size,(X+x)/2/f.size,-(y+Y)/2/f.size)
    self.maps[k]=val
    return val
 def place(self,char,font,x,y,size,alpha,col,shimmer,cut,skew,outline,gloss):
    if alpha<=.001 or char.isspace():return
    tx,w,h,x0,y0=self.glyph(char,font)
    tx.use(9)
    pr=self.pr
    pr['center']=(x+x0*size,y+y0*size)
    pr['sz']=w*size,h*size
    pr['skew']=skew
    pr['light']=col
    pr['alpha']=alpha
    pr['shimmer']=shimmer
    pr['cut']=cut
    pr['outline']=float(outline)
    pr['gloss']=float(gloss)
    self.va.render(mode=gl.TRIANGLE_STRIP,vertices=4)
 def label(self,txt,x,y,size,face='m',track=.08,col=W,alpha=1.,start=None,end=None,stagger=.09,rise=.5,align=0,gloss=False,outline=False,kind='slide',times=None,drift=0):
    b=self.b
    if start!=None and b<start:return
    if end!=None:
        alpha*=s(end,end-.48,b)
        if alpha<.001:return
    f=font(face)
    wid=[f.getlength(ch)/f.size for ch in txt]
    width=sum(wid)+(len(txt)-1)*track
    x0=x-width*size*(.5+.5*align)
    mid={'cn':.384,'b':.38,'m':.38,'n':.38,'s':.324,'i':.317,'mi':.297,'code':.31,'st':.36,'f':.348}.get(face,.35)
    for i,ch in enumerate(txt):
        t=10 if start==None else b-start-(times[i] if times!=None else i*stagger)
        k=1-ease(t/rise)
        op=alpha*s(0,rise*.55,t)
        zoom=1.
        offx=0.;offy=0.;cut=-1.;skew=0.
        if kind=='slide':
            offy=-k*.62*size
            cut=k*.64-.56
            skew=-k*.19
        elif kind=='pop':
            zoom=1.+.66*k
            offy=k*.3*size
        elif kind=='type':
            offx=k*size*.09
            offy=k*size*.04
        elif kind=='spread':
            offx=(x0+.5*wid[i]*size-x)*(.58*k+drift)
            offy=k*size*.09
        elif kind=='wave':
            offy=size*.6*k*sin(2.*b-i)
        z=zoom*size
        self.place(ch,face,x0+offx-.5*wid[i]*(z-size),y+offy-mid*z,z,op,col,t*.48,cut,skew,outline,gloss)
        x0+=size*(wid[i]+track)
    return width*size
 def wordmark(self,x,y,sz,start,last,end=False):
    L=self.label
    L('Astra',x-.19*sz,y,sz,'s',-.036,W,start=start,end=last,stagger=.116,rise=.86,gloss=True)
    L('6.3',x+1.112*sz,y+.194*sz,.345*sz,'f',-.038,W,start=start+.64,end=last,rise=.7,stagger=.066)
 def prompt(self,txt,start,end,top,dy,size,times):
    L=self.label;b=self.b
    L(top,0,dy+size*.85,.041 if self.f.portrait else .032,'m',.24,C,start=start,end=end-.31,rise=.51,kind='type')
    tracking=.111
    starts=start+(.0 if start==0 else .53)
    L(txt,0,dy,size,'cn',tracking,W,start=starts-.12,end=end,stagger=.5,rise=.32,kind='type',times=times,gloss=True)
    num=sum(b>=starts-.09+i for i in times)
    x=(num-len(txt)/2.)*(1+tracking)*size+.033*size
    blink=s(.04,.27,.5+.5*math.cos((b-starts)*math.pi*1.9)) if num==len(txt) else 1.
    L('|',x,dy,.86*size,'f',0.,B,alpha=blink*.85,start=start,end=end-.22,rise=.11,kind='type')
 def draw(self,b):
    self.b=b; f=self.f;c=f.ctx;V=f.portrait;L=self.label
    c.enable(gl.BLEND);c.blend_func=gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA
    if b<8:
        y=.165 if V else .113
        self.prompt('想听海',0,6.97,'你说',y,.196 if V else .186,[0,.75,1.5])
        L('A S T R A    6 . 3',0,-.496 if V else -.328,.026 if V else .020,'mi',.064,C,start=2.52,end=7.32,stagger=.045,kind='spread')
    elif b<16:
        x=.0 if V else -.404
        y=-.393 if V else .002
        L('你好，我是',x,y+(.162 if V else .166),.04 if V else .032,'n',.16,C,start=8.5,end=15.23,rise=.62)
        self.wordmark(x,y,.303 if V else .258,9.06,15.32)
        L('你的 AI 创作搭档',x,y-.166,.036 if V else .032,'m',.11,W,start=11.68,end=15.39,stagger=.09,rise=.64)
    elif b<24:
        x=0 if V else -.714
        y=.438 if V else .333
        a=0 if V else -1
        L('我用一行代码',x,y,.058 if V else .048,'n',.086,C,start=16.11,end=23.6,align=a,rise=.52)
        L('画出潮汐',x,y-.117,.127 if V else .109,'cn',.03,W,start=17.55,end=23.63,align=a,stagger=.167,rise=.63,gloss=True)
        line='y = A * sin(k * x - w * t)'
        n=min(len(line),max(0,int((b-16.4)*6.64)))
        L(line[:n]+('|' if n<len(line) else ''),-.324 if V else .282,-.475 if V else -.383,.041 if V else .026,'code',-.03,C,start=16.38,end=23.44,align=-1,stagger=0,rise=.15,kind='type')
    elif b<32:
        L('再借一束月光',0,-.409 if V else -.303,.072 if V else .062,'cn',.171,W,start=24.87,end=30.49,stagger=.179,rise=.9,kind='spread',drift=.035*(b-26.))
    elif b<40:
        if V:
            L('把心跳',0,.54,.096,'cn',.119,W,start=32.57,end=39.67,stagger=.201,gloss=True)
            L('调成鼓点',0,-.541,.094,'cn',.091,W,start=35.14,end=39.63,stagger=.181,gloss=True)
        else:
            L('把心跳',-.618,.092,.085,'cn',.121,W,start=32.57,end=39.41,stagger=.166,gloss=True)
            L('调成鼓点',.624,-.092,.082,'cn',.064,W,start=35.14,end=39.41,stagger=.164,gloss=True)
    elif b<48:
        x=0 if V else -.606
        y=.568 if V else .013
        for n,word in enumerate(['潮起','潮落']):
            st=40.+4.*n
            yy=y if n==0 else -y
            xx=x if n==0 else -x
            L(word,xx,yy,(.178 if V else .161)*(1.+.05*pulse(b)),'cn',.03,W,start=st+.04,end=st+3.87,stagger=.36,rise=.77,kind='pop',gloss=True)
            L(['Rise','Fall'][n],xx,yy-.161,.069,'i',.018,C,start=st+.49,end=st+3.75,stagger=.07,rise=.62,kind='spread')
    elif b<56:
        L('每一道浪',0 if V else -.484,.497 if V else .302,.102 if V else .092,'cn',.09,W,start=48.18,end=55.45,stagger=.21,rise=.85,gloss=True)
        L('都是音符',0 if V else .472,-.485 if V else -.288,.108 if V else .092,'cn',.091,W,start=51.45,end=55.62,stagger=.18,rise=.71,gloss=True)
    elif b<64:
        x=.0 if V else -.553;y=.557 if V else .014
        L('旋律',x,y,.131 if V else .121,'cn',.09,W,start=56.54,end=63.12,stagger=.36,rise=.71,gloss=True)
        L('盛开',-x,-y,.131 if V else .121,'cn',.09,W,start=58.5,end=63.32,stagger=.36,rise=.71,gloss=True)
    elif b<72:
        self.prompt('再大胆一点',64.25,71.79,'你又说',.031,.134 if V else .144,[.0,.51,1.,1.62,2.11])
    elif b<80:
        for n,word in enumerate(['那就让','这片海']):
            st=72.+4*n
            L(word,0,-.36 if V else -.258,.138 if V else .123,'cn',.12,W,start=st+.12,end=st+3.91,stagger=.25,rise=.7,kind='spread',drift=.058*(b-st),gloss=True)
    elif b<87:
        for n,ch in enumerate('流向星空'):
            st=80.+[0,2,4,5.5][n];et=80.+[2,4,5.5,7][n]
            if b<st or b>=et:continue
            k=(b-st)/(et-st)
            size=.31+.151*k+.46*k**9
            L(ch,0,-.012,size,'cn',0,W,start=st-.035,end=et+.116,stagger=0,rise=.32,kind='pop',gloss=False)
    elif 112<=b<120:
        L('你给我三个字',0,-.032,.051 if V else .042,'m',.18,C,start=112.12,end=119.62,stagger=.128,rise=.52)
        L('我还你一片星海',0,-.183 if V else -.162,.094 if V else .105,'cn',.052,W,start=114.36,end=119.77,stagger=.139,rise=.76,gloss=True)
    elif 120<=b:
        y=-.145 if V else -.113
        self.wordmark(0,y,.301 if V else .247,120.16,129,True)
        L('文字、画面与音乐均由 AI 创作',0,y-.184 if V else y-.146,.033 if V else .026,'n',.11,(.82,.88,1.),start=121.88,end=129,stagger=.065,rise=.85,kind='spread')
    c.disable(gl.BLEND)

