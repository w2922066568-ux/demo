from pathlib import Path
import moderngl as gl,numpy as np
import time,sys
from PIL import Image
root=Path(__file__).parent
ctx=gl.create_standalone_context(require=430)
v="""#version 430
void main(){
 vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(v*2.-1.,0.,1.);
}
"""
f="""#version 430
uniform vec2 res;
uniform float seconds;
uniform int scene;
out vec4 c;
""" + (root/'sea.glsl').read_text(encoding='utf-8-sig')+"""
void main(){
 vec2 p=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
 c=vec4(sea(p,seconds,scene),1.);
}
"""
prog=ctx.program(vertex_shader=v,fragment_shader=f)
vao=ctx.vertex_array(prog,[])
W=int(sys.argv[1]) if len(sys.argv)>1 else 640
H=round(W*9/16)
if W < 0: H,W=-W,-H
fb=ctx.simple_framebuffer((W,H))
fb.use()
prog['res']=(W,H)
def view(shot,t):
    prog['seconds']=t
    prog['scene']=shot
    vao.render(mode=gl.TRIANGLES,vertices=3)
def img(shot,t):
    view(shot,t)
    return Image.frombytes("RGB",(W,H),fb.read()).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
if len(sys.argv)>2 and sys.argv[2]=='bench':
    for s in [0,1,2]:
        view(s,0.)
        ctx.finish()
        t=time.perf_counter()
        for i in range(30):view(s,(i+.35)/8)
        ctx.finish()
        print(s,'%.2f'%((time.perf_counter()-t)/30*1000))
elif len(sys.argv)>2:
    img(int(sys.argv[2]),float(sys.argv[3])).save(root/'sea_frame.png')
else:
    out=Image.new('RGB',(W*2,H*3)) if H<=W else Image.new('RGB',(W*3,H))
    for s in [0,1,2]:
        for j,t in enumerate([.25,3.35] if H<=W else [2.45]):
            out.paste(img(s,t),(j*W,s*H) if H<=W else (s*W,0))
    out.save(root/'sea_sheet.png')
