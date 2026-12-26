"""A humpback constellation. Procedural parametric anatomy, animated on the GPU."""
import numpy as np
import moderngl as gl
from scipy.interpolate import PchipInterpolator

tau = 2 * np.pi
S, C = np.sin, np.cos

def curve(control):
    x, y = np.array(control, float).T
    return PchipInterpolator(x, y)

# From rostrum to caudal peduncle, in metres at scale.
crown = curve([(0,.32),(.003,.39),(.024,.44),(.075,.50),(.155,.69),(.205,.84),(.225,.86),(.245,.835),(.35,.89),(.445,.82),(.58,.649),(.654,.55),(.686,.52),(.748,.32),(.867,.116),(.95,.018),(1,-.042)])
keel = curve([(0,.32),(.002,.215),(.009,.117),(.04,-.083),(.11,-.455),(.19,-.77),(.31,-.99),(.39,-1.02),(.53,-.868),(.64,-.665),(.73,-.511),(.82,-.383),(.94,-.275),(1,-.227)])
beam = curve([(0,.022),(.002,.085),(.013,.272),(.043,.462),(.123,.652),(.211,.837),(.32,.915),(.42,.894),(.52,.715),(.61,.54),(.735,.312),(.846,.168),(.921,.096),(1,.166)])
jawline = curve([(0,.32),(.019,.299),(.079,.223),(.165,.025),(.208,-.113),(.238,-.14),(.258,-.108),(.275,-.167)])

def signpow(v, e):
    return np.sign(v) * (np.abs(v)**e)

def jaw(u):
    return np.arccos(np.clip((2*jawline(u) - crown(u)-keel(u))/np.maximum(.001,crown(u)-keel(u)),-1,1))

def stack(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)

def body(u,a):
    top = crown(u)
    bot = keel(u)
    ct = C(a)
    st = S(a)
    rad = beam(u)
    lower = np.tanh((jaw(u)-np.arccos(ct)) * 32)
    rad *= 1 - .041*lower*np.clip((.29-u)*25,0,1)
    # low ridges along the spine and lower peduncle
    ridge = .055*np.exp(-(st/.16)**2)*np.clip((u-.6)*6,0,1)
    return stack(4.95-9.21*u, .5*(top+bot+(top-bot)*ct)+ridge*ct,rad*st)

def dorsal(u,a):
    chord = np.maximum(.001,(1-u)**1.26)
    x = -.96 - 1.01*u**.65 + .53*C(a)*chord
    y = crown((4.95-x)/9.21)-.04 + .425*u
    z = .105*S(a)*chord
    return stack(x,y,z)

def fluke(u,a,side):
    # swept leading and scalloped trailing edges of a distally forked tail
    width = np.sqrt(np.maximum(.000001, 1-u**2.55))
    x = -4.37 - 1.06*u**1.75
    x += (.77-.16*u)*C(a)*width
    x += (.415*np.exp(-21*u) - .028*np.sin(65*u)**2)*(1-C(a))*.5*width
    x += .46*u*(1-u)+.22*np.exp(-9*u)
    y = -.13 + .09*u + .17*u**2 - .12*u**.5 + .12*width*(1-.63*u)*S(a)*(1+.43*C(a)) + .09*C(a)*width
    z = 1.99*u*side
    return stack(x,y,z)

def flipper(u,a,side):
    wid = (.393+.19*np.cos(4.1*(u-.41)))*np.sqrt(np.maximum(.00001, 1-u*u))
    wid -= .164*np.exp(-((u-.14)/.124)**2)
    wid *= 1 + .065*np.cos(62*u+5*u*u) * (np.maximum(C(a),0)**3)
    thick = wid*.274*(1-u*.72)*S(a)
    # tapered, swept pectoral with tubercles along leading edge
    x = 1.90 - 2.25*u**1.42 + wid*C(a)
    y = -.215 - (2.42 if side>0 else 1.66)*u + (.48*u-.087)*wid*C(a) + thick*.53
    z = (.681 + (1.635 if side>0 else 2.35)*np.sin(1.67*u) + .22*wid*C(a) + .91*thick)*side
    return stack(x,y,z)

def surface(f,u,v):
    p=f(u,v)
    du=f(np.minimum(.99999,u+.0001),v) - f(np.maximum(.00001,u-.0001),v)
    dv=f(u,v+.0005) - f(u,v-.0005)
    n=np.cross(dv,du)
    n /= np.linalg.norm(n,axis=-1,keepdims=True)+1e-7
    return p,n

def build():
    rng=np.random.default_rng(6311)
    rand = rng.uniform
    allp=[]
    idx=[]
    base=0
    def add(p,n,u,v,kind,ink):
        size=len(p)
        allp.append(np.column_stack((p,n,u,v,np.full(size,kind),rand(0.,1.,size),np.broadcast_to(ink,size))).astype('f4'))
    parts = [(body,0,180000,207,93,1.0),
             (lambda u,v: flipper(u,v,1),1,23000,73,24,1.),
             (lambda u,v: flipper(u,v,-1),2,23000,73,24,-1.),
             (lambda u,v: fluke(u,v,1),3,18000,68,24,1.),
             (lambda u,v: fluke(u,v,-1),3,18000,68,24,-1.),
             (dorsal,4,3000,27,24,1.)]
    for f,kind,count,nx,ny,side in parts:
        u,v=np.meshgrid(np.linspace(.0001,.9999,nx),np.linspace(0,tau,ny))
        u,v=u.ravel(),v.ravel()
        p,n=surface(f,u,v)
        add(p,n,u,v,kind,0.)
        ids=(np.arange(nx*ny).reshape((ny,nx))[:-1,:-1]+base).ravel()
        idx.append((ids[:,None]+np.array([0,1,nx,nx,nx+1,1])).ravel())
        base+=len(p)
    for f,kind,count,nx,ny,side in parts:
        u=rand(.0001,.99999,count)
        a=rand(-np.pi,np.pi,count)
        p,n=surface(f,u,a)
        if kind==0:
            n=-n
        p+= n*rng.normal(.003,.018,(count,1))
        add(p,n,u,a,kind,0.)
        # fine luminous silk filaments
        lines=84 if kind==0 else 14
        samples=690 if kind==0 else 310
        seeds=rand(0.,tau,(lines,1))
        u=np.broadcast_to(np.linspace(.0001,.99999,samples),(lines,samples))
        a=seeds + (.28*u+.1*S(10*u+seeds*1.5)+.045*S(21*u-seeds*2.3) if kind==0 else u*.45)
        if kind in (1,2,3):
            a[0,:]=0
            a[1,:]=np.pi
        u,a=u.ravel(),a.ravel()
        p,n=surface(f,u,a)
        add(p,n,u,a,kind,1.)
    # ventral pleats converging behind pectorals
    for side in [-1,1]:
        i=np.linspace(0,1,20)[:,None]**1.10
        u0=.005 + .226*(1-i)**2.3
        u1=.441+.156*i
        s=np.linspace(0,1,630)[None,:]
        u=u0+s*(u1-u0)
        a=np.pi - (1-i)*((np.pi-jaw(np.clip(u,0,.25))-.092)*(1-.83*s**1.28)-.156*S(tau*s))
        u,a=u.ravel(),side*a.ravel()
        p,n=surface(body,u,a)
        add(p,n,u,a,7,s.repeat(len(i),axis=0).ravel())
        # lips
        u=np.linspace(.002,.268,820)
        a=jaw(u)*side
        p,n=surface(body,u,a)
        add(p+stack(0,.015,.014*side),n,u,a,6,0.)
        add(p+stack(0,-.025,.023*side),n,u,a,6,1.)
        # eye with a tapered lid
        a=rand(0,tau,270)
        u=np.full_like(a,.253)
        off=stack(.052*C(a),.033*S(a)+.005*C(a),0)
        p,n=surface(body,u,np.full_like(a,1.595)*side)
        add(p+off+stack(0,0,.037*side),n,u,a,5,0.)
        add(p[:10]+stack(.015,.004,.048*side),n[:10],u[:10],a[:10],5,1.)
        # stereocilia tubercles placed across the top of the rostrum
        for strip in [.10,.54,.91]:
            u=np.repeat(np.linspace(.013,.187,10)+rand(-.004,.004,10),28)
            a=side*strip*(jaw(u)-.105)
            p,n=surface(body,u,a)
            add(p+rng.normal(0,.013,p.shape)-.019*n,n,u,a,8,0.)
    # drag plume, glimmers, and dispersing stardust
    count=47000
    u,a=rand(.001,.99,count),rand(0,tau,count)
    p,n=surface(body,u,a)
    add(p,-n,u,a,9,rand(0.,1.,count))
    # Tip vortices. Birth times are advected along each wing's path.
    for side in [1,-1]:
        count=9200
        u=.996-.41*rand(0.,1.,count)**3.53
        a=rand(np.pi-.35,np.pi+.35,count)
        p=flipper(u,a,side)
        add(p,np.zeros_like(p),u,a,10 if side>0 else 11,rand(0.,1.,count))
        count=4900
        u=.987-.49*rand(0.,1.,count)**2.4
        a=rand(np.pi-.44,np.pi+.44,count)
        p=fluke(u,a,side)
        add(p,np.zeros_like(p),u,a,12,rand(0.,1.,count))
    return np.concatenate(allp), np.concatenate(idx).astype('u4')


vert = """
#version 430
in vec3 pos;
in vec3 norm;
in vec2 param;
in float kind;
in float seed;
in float ink;
uniform vec2 viewport;
uniform float t;

out vec3 color;
out float z;
out float star;
out float loose;
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(float s){return fract(4453.231*sin(s*827.5+2.134));}
void main(){
    bool v=viewport.y>viewport.x;
    float tt=clamp(t,-.3,4.1);
    float a=param.y;
    float u=param.x;
    float k=kind;
    float sf=min(viewport.x,viewport.y)/1080.;
    float fade=smoothstep(-.23,.19,t);
    float approach=smoothstep(2.26,3.88,tt);
    float enter=pow(max(1.-tt/.905,0.),2.);
    float th=(v?1.355:.238) + (v?.088:.085)*cos(tt*1.75-1.45) + enter*.16 - approach*.29;
    float pitch=-.574+.149*sin(tt*1.85-2.58)+approach*.37;
    float yaw=-.235-.156*cos(tt*1.495+.14)-.79*approach;
    float pull=1.0+.042*cos(tt*2.2+.37)+1.1*enter+2.61*approach*approach;
    float len=max(viewport.x,viewport.y);
    float focal=(v?.075:.071)*len*pull;
    vec3 p=pos;
    vec3 n=norm;
    vec3 off=vec3(hash(seed),hash(seed+.015),hash(seed+.357))-.5;
    // Tail wave propagates from the thorax to the peduncle.
    float wake=k>=10.?fract(ink+tt*(.61+.075*off.z)):0.;
    float tt0=tt-wake*1.19;
    bool tailPart=(k==3.||k==12.);
    float r=tailPart?1.:sat((1.13-p.x)*.18553);
    float phase=tt0*2.9-r*2.64+1.53;
    float bend=sin(phase)*1.066*r*r;
    float drv=(2.*r*sin(phase)-2.64*r*r*cos(phase))*1.066*-.18553;
    if(tailPart){
      float pr=tt0*2.9-2.64+1.53;
      float fl=cos(pr)*.228-sin(pr)*.157;
      p.xy=rot(fl)*(p.xy-vec2(-4.26,-.132))+vec2(-4.26,-.132);
      n.xy=rot(fl)*n.xy;
      bend=sin(pr)*1.066;
    } else n.xy=rot(atan(drv))*n.xy;
    p.y+=bend;
    p.z+=.715*r*r*sin(phase*.65);
    if(k==1.||k==2.||k==10.||k==11.){
      float dir=(k==1.||k==10.)?1.:-1.;
      float rr=dir*(sin(tt0*2.64+dir*.89)*.22-.04) + (dir>0.?.22:0.);
      vec2 hinge=vec2(-.215,.681*dir);
      p.yz=rot(rr)*(p.yz-hinge)+hinge;
      n.yz=rot(rr)*n.yz;
      if(k==2.) n*=-1.;
    }
    // crest and beat of the pectoral/tail rolls
    float torsion=.121*sin(tt0*1.9+r*4.)-.22*r;
    p.yz=rot(torsion)*p.yz;
    n.yz=rot(torsion)*n.yz;

    float dis=sat((t-3.263+off.z*.18+r*.357)*1.79);
    float dust=0.;
    if(k==9.){
      dust=fract(ink+tt*(.375+.23*off.z));
      p.x-=dust*(2.9+u*2.9+1.6*off.x);
      p.yz+=off.xy*(.15+3.33*pow(dust,1.31)) + n.yz*(dust+.078);
      p.y+=.34*dust*sin(a+tt*3.5);
    }
    if(k>=10.) {
      float d=wake;
      float spread=d*(.09+.83*pow(abs(off.x)*2.,2.));
      p.x-=d*(5.89+.53*off.y);
      p.y+=.42*d*d+.28*d*sin(12.*d-tt*1.7+off.z*.71);
      p.z+=.81*d*sin(8.*d-tt*1.4+off.x*1.02);
      p.yz+=spread*off.yz;
      p.yz+=d*.28*vec2(sin(8.*d+seed*6.28),cos(8.*d+seed*6.28));
    }
    float dist=dis*dis;
    p+=dist*vec3((off.x-.39)*10.,off.y*14.,off.z*14.);
    p.yz=rot(dist*(3.52+off.x*2.4))*p.yz;
    p+=enter*enter*off*.245;
    // Aim and animate camera.
    p.yz=rot(pitch)*p.yz;
    n.yz=rot(pitch)*n.yz;
    p.xz=rot(-yaw)*p.xz;
    n.xz=rot(-yaw)*n.xz;
    p.xy=rot(th)*p.xy;
    n.xy=rot(th)*n.xy;
    float dz=18.-p.z;
    vec2 travel=vec2(cos(th),sin(th));
    vec2 offset=travel*(-.004+.009*(tt-1.7)-(v?.647:.479)*enter-.225*approach)*len;
    offset+=vec2(-travel.y,travel.x)*(.03+.023*cos(tt*2.2-2.)-(v?.044:.283)*enter+.102*approach)*len;
    offset+=vec2(v?.021+.034*exp(-4.4*(tt-1.12)*(tt-1.12)):.029,v?-.008:.004)*len;
    vec2 proj = p.xy*focal*18./dz + offset;
    gl_Position=vec4(proj*2./viewport,-p.z*.055,1.);
    z=p.z;
    float cn=dot(n,normalize(vec3(-p.xy,dz)));
    float rim=pow(sat(1.-abs(cn)),3.);
    float light=dot(n,normalize(vec3(-.4,.84,.335)));
    float glitter=pow(.5+.5*cos(32.*u+7.*a-tt*5.2+off.y*.9),6.);
    float twinkle=pow(sat(.5+.5*cos((seed*1.78+4.5)*tt*2.+seed*47.)),3.);
    float contour=.17+.62*rim+.45*max(light,0.)+.38*glitter;
    float ventral=smoothstep(.01,.45,-cos(a))*(1.-smoothstep(.41,.84,u));
    float tail=smoothstep(.69,1.,u);
    float sparkle=hash(seed-.235);
    float size=1.75+seed*1.34;
    vec3 deep=vec3(.067,.307,.86);
    vec3 ice=vec3(.238,.934,1.24);
    vec3 pearl=vec3(.966,1.185,1.36);
    vec3 col=mix(deep,ice,sat(.58*glitter+.55*rim+.31*max(light,0.)));
    if(k==0.){
      col=mix(col,pearl,ventral*.49);
      col*=.72+.74*contour;
      if(ink==1.) col*=.83+.95*glitter;
      col*=1.-.61*tail;
      col*=1.-.78*smoothstep(.914,.997,u);
      if(u<.279 && u>.197){
        float eye=length(vec2((u-.253)*9.21,(acos(cos(a))-1.595)*.81));
        col*=smoothstep(.093,.172,eye);
      }
    }
    if(k==1.||k==2.){
      col=mix(col,pearl,.18+u*.36+pow(abs(cos(a)),6.)*.29);
      col*=.62+.56*contour;
      col*=.55+smoothstep(0.,.33,u)*.45;
      col*=1.-.42*smoothstep(.85,1.,u);
    }
    if(k==3.||k==4.) col*=.63+.54*contour+.42*pow(abs(cos(a)),7.);
    if(k==5.){col=ink==1.?pearl*3.4:vec3(1.58,1.10,.54)*.39;size=ink==1.?4.6:1.72;}
    if(k==6.) col=ink==0.?vec3(.08,.195,.34):pearl*.59;
    if(k==7.) col=mix(pearl,ice,ink)*(.58+.37*glitter)*(.2+.8*sin(ink*3.14159));
    if(k==8.) col=pearl*.345;
    if(k==9.) {
      col=mix(deep,pearl,twinkle*.93) * (.28+1.14*twinkle) * pow(1.-dust,1.58);
      size=1.68+seed*2.73;
    }
    col *= (.33+seed*.54+.68*twinkle);
    if(k>=10.) {
      vec3 tide = mix(vec3(.083,.414,1.13),vec3(.54,1.24,1.25),twinkle);
      vec3 amber=vec3(1.54,.72,.225);
      col=mix(tide,amber,smoothstep(.365,.91,off.x+.5));
      col*=(.204+.68*twinkle)*(.4+smoothstep(.71,.97,u)*.56)*pow(1.-wake,1.24)*smoothstep(.0,.13,wake);
      size=1.95+seed*2.41;
    }
    float gleam=smoothstep(.991,1.,sparkle);
    if(k==5.) gleam=0.;
    vec3 sun = mix(pearl,vec3(1.68,.937,.347),smoothstep(.77,.96,off.z+.5));
    col+= (sun*1.68+ice*.51)*gleam*twinkle*(k==9.?1.-dust:1.-wake);
    float pulse=exp(-pow(abs((p.x-4.56+mod(tt*5.333,10.67))*.89),2.));
    col*=.88+.36*pulse;
    float strength=(k==5.?.8:(k>=9.?1.13:.58));
    color=col*fade*strength*(1.+4.11*dis+1.55*enter)*(1.-smoothstep(3.59,4.,t));
    size*=sf*min(1.86,pow(pull,.45));
    star=gleam*twinkle;
    loose=max(dis,k==9.?1.:0.);
    float diameter=size*(1.+18.*star);
    gl_PointSize=max(1.8,diameter);
    color*=pow(diameter/gl_PointSize,2.);
}
"""

dfrag="""
#version 430
in float z;
out float depth;
void main(){depth=z;}
"""

frag="""
#version 430
in vec3 color;
in float z;
in float star;
in float loose;
uniform sampler2D surface;
out vec4 outColor;
void main(){
   vec2 d=(gl_PointCoord-.5)*2.;
   float depth=texelFetch(surface,ivec2(gl_FragCoord.xy),0).x;
   float vis=1.-(.96-.89*loose)*smoothstep(.042,.173,depth-z);
   float f=dot(d,d);
   float g=exp(-4.23*f);
   if(star>.005){
      vec2 a=abs(d);
      float t=1.+star*18.;
      g=exp(-2.76*f*t*t)+exp(-1.75*f*t)*.25;
      g+=.57*exp(-4.2*min(a.x,a.y)*t-3.66*max(a.x,a.y));
   }
   outColor=vec4(color*vis*g,0.);
}
"""

class Whale:
    def __init__(self,ctx,width,height):
        self.ctx=ctx
        self.w,self.h=width,height
        self.tex=ctx.texture((width,height),1,dtype='f2')
        self.fb=ctx.framebuffer([self.tex],ctx.depth_renderbuffer((width,height)))
        p,i=build()
        vbo=ctx.buffer(p)
        ibo=ctx.buffer(i)
        self.depth=ctx.program(vertex_shader=vert,fragment_shader=dfrag)
        self.points=ctx.program(vertex_shader=vert,fragment_shader=frag)
        def bind(program,ibo):
            return ctx.vertex_array(program,[(vbo,'3f 3f 2f f f f','pos','norm','param','kind','seed','ink')],ibo,skip_errors=True)
        self.surface=bind(self.depth,ibo)
        self.cloud=bind(self.points,None)
        self.points['surface']=10
        for shader in (self.depth,self.points):
            shader['viewport']=(width,height)

    def draw(self,t):
        ctx=self.ctx
        dest=ctx.fbo
        self.depth['t']=t
        self.points['t']=t
        self.fb.use()
        self.fb.clear(-50.,0,0,0,depth=1.)
        ctx.disable(gl.BLEND|gl.CULL_FACE)
        ctx.enable(gl.DEPTH_TEST)
        self.surface.render(gl.TRIANGLES)
        ctx.disable(gl.DEPTH_TEST)
        dest.use()
        self.tex.use(10)
        ctx.enable(gl.BLEND|gl.PROGRAM_POINT_SIZE)
        ctx.blend_func=gl.ONE,gl.ONE
        self.cloud.render(gl.POINTS)
        ctx.disable(gl.BLEND|gl.PROGRAM_POINT_SIZE)


