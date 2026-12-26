from engine import *
from functools import lru_cache
# Printed colours from the snapshot. No stroke, extrusion or drop shadow on paper.
ink=(.074,.11,.122)
red=(.651,.142,.080)
muted=(.229,.24,.212)
white=(1.,.986,.925)
ivory=(.974,.93,.83)
families={'CN':'NotoSerifSC','IT':'CormorantGaramond-Italic','EN':'CormorantGaramond','M':'Manrope'}
@lru_cache(None)
def face(name,wt):
    sz=196 if name=='M' else 292 if name=='CN' else 310
    f=ImageFont.truetype('Fonts/'+families[name]+'.ttf',sz)
    f.set_variation_by_axes([wt])
    return f
VS="""#version 430
uniform vec2 center,sz,fac;
out vec2 uv;
void main(){
   vec2 st=vec2(gl_VertexID%2,gl_VertexID/2);
   uv=vec2(st.x,1.-st.y);
   gl_Position=vec4(fac*(center+sz*(st-.5)),0.,1.);
}"""
FS="""#version 430
uniform sampler2D mask;
uniform vec3 rgb;
uniform float focus,opacity,glow;
in vec2 uv;
out vec4 color;
void main(){
 vec2 px=vec2(textureSize(mask,0));
 float lv=textureQueryLod(mask,uv).x;
 float a=textureLod(mask,uv,max(0.,lv)+focus).r;
 float n=textureLod(mask,uv,max(0.,lv)+2.75).r;
 float shadow=glow*n*(1.-a)*.98;
 color=vec4(rgb*a/max(.0001,a+shadow),opacity*(a+shadow));
}"""
class Type:
 def __init__(self,film):
    self.f=film; self.c=film.ctx
    self.pr=self.c.program(vertex_shader=VS,fragment_shader=FS)
    self.va=self.c.vertex_array(self.pr,[])
    setu(self.pr,mask=11,fac=(2/film.shape[0],2/film.shape[1]))
    self.cache={}
 def glyph(self,ch,name,wt):
    key=(ch,name,wt)
    if key not in self.cache:
        f=face(name,wt);z=f.size
        a,b,c,d=f.getbbox(ch,anchor='ls')
        pad=int(z*.13)
        w,h=c-a+pad*2,d-b+pad*2
        im=Image.new('L',(w,h))
        ImageDraw.Draw(im).text((pad-a,pad-b),ch,font=f,fill=255,anchor='ls')
        tex=self.c.texture(im.size,1,im.tobytes(),alignment=1)
        tex.build_mipmaps();tex.filter=gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR
        tex.repeat_x=tex.repeat_y=False
        self.cache[key]=tex,w/z,h/z,(a+c)/2/z,-(b+d)/2/z
    return self.cache[key]
 @lru_cache(None)
 def layout(self,label,name,wt,track):
    f=face(name,wt);sz=f.size
    offsets=[];w=0.;prev=''
    for ch in label:
        if prev:
           kern=f.getlength(prev+ch)-f.getlength(prev)-f.getlength(ch)
           w+=kern/sz
        if name=='CN' and ch in '，。？！、':
           w-=.042
        offsets.append(w)
        w+=f.getlength(ch)/sz+track
        if name=='CN' and ch in '，。？！、':w-=.38
        prev=ch
    w-=track
    return offsets,w
 def line(self,txt,x,y,sz,faceKey,wt,start,end,track=.0,col=ink,align=0,span=.45,duration=.67,exit=.45,bias=0.,accent=None,maxwidth=2.,spread=.045,subtle=.0):
    t=self.t
    if t<start or t>=end:return
    offsets,width=self.layout(txt,faceKey,wt,track)
    sz=min(sz,maxwidth/max(.001,width))
    mid={'CN':.383,'IT':.262,'EN':.271,'M':.353}[faceKey]
    dx=0 if align==0 else ((-.5*align)*width)
    base=x+(dx-.5*width)*sz
    ed=s(end,end-exit,t)
    for i,ch in enumerate(txt):
        if ch==' ':continue
        pos=offsets[i];f=pos/width
        elapsed=t-start-f*span
        fade=s(0.,duration*.79,elapsed)
        appear=1.-(1.-sat(elapsed/duration))**3
        alpha=ed*fade
        if alpha<.001:continue
        usecol=col if not accent or i not in accent[0] else accent[1]
        tx,w,h,cx,cy=self.glyph(ch,faceKey,wt)
        tx.use(11)
        slow=1.-appear
        x0=base+(pos+cx)*sz+(f-.5)*slow*spread+subtle*(f-.5)*(t-start)
        y0=y+(cy-mid)*sz+(.113*(1.-ed)-.231*slow)*sz+bias
        setu(self.pr,center=(x0,y0),sz=(w*sz,h*sz),rgb=usecol,opacity=alpha,glow=float(usecol[0]>.8),focus=slow*2.44+(1.-ed)*1.38)
        self.va.render(gl.TRIANGLE_STRIP,vertices=4)
 def pair(self,zh,en,x,y,a,b,cnsize=.058,ensize=.05,col=ink,sub=muted,align=0,wid=1.5,stroke=430,offset=.087,accent=None,compact=False):
    if self.t<a or self.t>=b:return
    self.line(zh,x,y,cnsize,'CN',stroke,a,b,.068,col,align,span=.32 if compact else .42,duration=.49 if compact else .65,exit=.33 if compact else .48,maxwidth=wid,accent=accent)
    self.line(en,x,y-offset,ensize,'IT',545 if sub==ivory else 530,a+.122,b+.018,.003,sub,align,span=.32 if compact else .45,duration=.58 if compact else .69,exit=.42,maxwidth=wid)
 def draw(self,t):
    self.t=t;v=self.f.portrait
    self.c.enable(gl.BLEND);self.c.blend_func=gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA
    L=self.line
    if t<5.35:
        x=0 if v else -.434
        y=-.291 if v else .024
        leave=.123*s(3.53,5.36,t)
        if not v:x-=leave
        else:y-=leave
        L('AN ASTRA 6.3 FILM',x,y+(.159 if v else .197),.024 if v else .0205,'M',670,.04,4.56,.188,muted,span=.59,duration=.84,subtle=.0006)
        L('半拍',x,y,.17 if v else .17,'CN',347,-.715,4.82,.171,ink,span=.72,duration=1.05,spread=.188,subtle=.0047)
        L('Half a Beat',x,y-.174,.135 if v else .122,'IT',490,.29,4.96,.002,red,span=.79,duration=.81,subtle=.0009)
    if 4.83<=t<9.98:
        self.pair('Astra，能让我听见这张照片吗？','Astra, can I hear this photograph?',0,-.397 if v else -.309,5.13,9.22,.058 if v else .054,.056 if v else .052,offset=.093 if v else .081,wid=.843 if v else 1.31)
    if 12.0<t<20.:
        x=0 if v else -.716; y=-.43 if v else -.261
        self.pair('我写下海浪的起伏。','I wrote the rhythm of the waves.',x,y,12.0,15.846,.067 if v else .059,.058 if v else .054,white,ivory,align=0 if v else -1,wid=.84 if v else 1.09,stroke=510,offset=.103 if v else .086)
        self.pair('让风从左耳吹过。','I let the breeze in from the left.',x,y,15.8,19.85,.067 if v else .059,.058 if v else .054,white,ivory,align=0 if v else -1,wid=.84 if v else 1.09,stroke=510,offset=.103 if v else .086)
    if 22.<t<30.:
        x=0 if v else -.466
        y=-.376 if v else .054
        self.pair('还少了一个声音。','One sound is missing.',x,y,23.19 if v else 22.79,25.762,.066 if v else .064,.065 if v else .063,wid=.72 if v else .635,offset=.103 if v else .094,compact=True)
        self.pair('爸爸的口哨。','Dad’s whistle.',x,y,25.56,29.78,.096 if v else .092,.084 if v else .083,col=ink,sub=red,offset=.136 if v else .124,wid=.77 if v else .64)
    if 30.<t<40.:
        y=.326 if v else .255
        self.pair('太准了。','Too perfect.',0,y,30.78,32.62,.091 if v else .071,.071 if v else .056,wid=.72 if v else .87,offset=.126 if v else .098,compact=True)
        self.pair('他总慢半拍。','He was always half a beat late.',0,y,32.56,38.99,.103 if v else .083,.068 if v else .056,wid=.854 if v else 1.05,offset=.133 if v else .113,accent=({3,4},red))
    if 48.11<=t<55.66:
        x=0 if v else -.722;y=-.392 if v else -.255
        self.pair('我能写出一千种海声。','I can compose a thousand seas.',x,y,48.37,51.63,.069 if v else .067,.059 if v else .06,white,ivory,align=0 if v else -1,wid=.835 if v else 1.24,stroke=495,offset=.099 if v else .094,compact=True)
        self.pair('可那半拍，只有你记得。','Only you remembered that half beat.',x,y,51.62,55.16,.071 if v else .069,.059 if v else .06,white,ivory,align=0 if v else -1,wid=.835 if v else 1.24,stroke=495,offset=.099 if v else .094,compact=True)
    if t>=55.27:
        y=.181 if v else .151
        L('Astra 6.3',0,y,.23 if v else .206,'EN',472,55.31,60.2,-.031,ink,span=.45,duration=.81,maxwidth=.81 if v else 1.05,subtle=.0016)
        L('你的 AI 创作搭档',0,y-.177 if v else y-.158,.044 if v else .038,'CN',496,55.56,60.2,.094,red,span=.37,duration=.65)
        L('Your AI creative partner',0,y-.248 if v else y-.215,.051 if v else .042,'IT',513,55.66,60.2,.012,ink,span=.3,duration=.55)
        q=-.29 if v else -.23
        L('技术栈    /    PRODUCTION TOOLS',0,q,.0285 if v else .024,'CN',590,55.86,60.2,.083,muted,span=.285,duration=.52)
        L('Python    ·    ModernGL    ·    GLSL    ·    ImageGen',0,q-.072 if v else q-.057,.0291 if v else .0265,'M',535,56.01,60.2,.022,ink,span=.264,duration=.54)
        L('NumPy    ·    SciPy    ·    Pillow    ·    FFmpeg',0,q-.125 if v else q-.103,.0291 if v else .0265,'M',535,56.14,60.2,.022,ink,span=.25,duration=.54)
    self.c.disable(gl.BLEND)
