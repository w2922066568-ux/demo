"""Build the Pop-up Atlas cardstock kit. Run with Blender --background --factory-startup -P."""
from pathlib import Path
import math
import random
import sys
import bpy
import numpy as np
from mathutils import Vector

SRC = Path(__file__).resolve().parent
OUT = SRC.parent / "public" / "models"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

# Coordinates at the authoring boundary use the application's X / Y up / Z front.
def blender(v):
    return (v[0], -v[2], v[1])

def linear(value):
    s = value / 255.0
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

def rgb(hex_color):
    h = hex_color.lstrip("#")
    return tuple(linear(int(h[i:i+2],16)) for i in (0,2,4)) + (1,)

def tone(h, k):
    return "".join("%02x" % min(255,max(0,round(int(h[i:i+2],16)*k))) for i in (0,2,4))

ivory="f1ddb0"
buff="d2ad73"
ink="403e3b"
forest="36574c"
cedar="57775b"
fern="899459"
sage="9baf8d"
oxide="b65239"
clay="ca7350"
ochre="d9a454"
gold="ffcb69"
straw="d9c18b"
navy="40535b"

def bake_stock():
    """Bake procedural fibers and soft furnish into a periodic 512 x 512 albedo tile."""
    size=512
    rng=np.random.default_rng(880)
    y,x=np.mgrid[:size,:size]
    fibers=np.zeros((size,size),dtype=np.float32)
    # The circular coordinate mapping keeps every edge periodic, including individual flecks.
    for _ in range(22000):
        x0,y0=rng.integers(0,size,size=2)
        theta=rng.normal(0.45,0.85)
        length=rng.uniform(1.0,6.4)
        strength=rng.uniform(-0.07,0.063)
        distances=np.arange(math.ceil(length))
        xs=np.rint(x0+distances*np.cos(theta)).astype(int)%size
        ys=np.rint(y0+distances*np.sin(theta)).astype(int)%size
        np.add.at(fibers,(ys,xs),strength)
    cloud=np.zeros_like(fibers)
    for freq,amplitude in ((3,.029),(9,.021),(29,.015),(65,.008)):
        knots=rng.uniform(-1,1,(freq,freq))
        uu=x*(freq/size); vv=y*(freq/size)
        ix=uu.astype(int); iy=vv.astype(int)
        tx=uu-ix; ty=vv-iy
        tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty)
        for dy in (0,1):
            for dx in (0,1):
                cloud+=amplitude*knots[(iy+dy)%freq,(ix+dx)%freq]*(tx if dx else 1-tx)*(ty if dy else 1-ty)
    value=np.clip(.912+cloud+fibers+rng.normal(0,.020,(size,size)),.68,1)
    rgba=np.ones((size,size,4),dtype=np.float32)
    for channel in range(3):
        rgba[:,:,channel]=value
    sheet=bpy.data.images.new("Recycled stock | fibre bake",width=size,height=size,alpha=False)
    sheet.pixels.foreach_set(rgba.ravel())
    sheet.filepath_raw=str(SRC/"stock-bake.png")
    sheet.file_format='PNG'
    sheet.save()
    # Reopen so the glTF image encoder uses the same sRGB PNG as the source packet.
    bpy.data.images.remove(sheet)
    sheet=bpy.data.images.load(str(SRC/"stock-bake.png"))
    sheet.pack()
    return sheet

paper=bpy.data.materials.new("Uncoated coloured stock")
paper.use_nodes=True
bsdf=paper.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value=.96
bsdf.inputs["Specular IOR Level"].default_value=.16
tex=paper.node_tree.nodes.new("ShaderNodeTexImage")
tex.image=bake_stock()
paper.node_tree.links.new(tex.outputs["Color"],bsdf.inputs["Base Color"])

class Card:
    def __init__(self,name):
        self.name=name
        self.verts=[]
        self.faces=[]
        self.colors=[]

    def face(self,pts,c):
        if len(pts)<3: return
        start=len(self.verts)
        self.verts.extend(blender(p) for p in pts)
        self.faces.append(tuple(range(start,start+len(pts))))
        self.colors.append(rgb(c))

    def plate(self,outline,z,depth,c,edge=None):
        # A page cut with scissors: separate light stock edges and inked, slightly darker verso.
        outline=list(outline)
        area=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(outline,outline[1:]+outline[:1]))
        if area<0: outline.reverse()
        front=[(x,y,z) for x,y in outline]
        back=[(x,y,z-depth) for x,y in outline]
        self.face(front,c)
        if depth <= 0: return
        self.face(back[::-1],tone(c,.91))
        for i in range(len(front)):
            j=(i+1)%len(front)
            self.face([front[j],front[i],back[i],back[j]],edge or tone(c,1.09))

    def rect(self,x,y,w,h,z,c,depth=.004):
        self.plate([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],z,depth,c)

    def stroke(self,x0,y0,x1,y1,w,z,c):
        dx=x1-x0; dy=y1-y0
        m=math.sqrt(dx*dx+dy*dy) or 1
        a,b=-dy*w/(2*m),dx*w/(2*m)
        self.plate([(x0+a,y0+b),(x1+a,y1+b),(x1-a,y1-b),(x0-a,y0-b)],z,0,c)

    def ellipse(self,cx,cy,rx,ry,z,c,n=10,thick=0):
        p=[(cx+rx*math.cos(i*2*math.pi/n),cy+ry*math.sin(i*2*math.pi/n)) for i in range(n)]
        self.plate(p,z,thick,c)

    def box(self,x0,x1,y0,y1,z0,z1,c,side=None):
        self.plate([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],z1,z1-z0,c,side or tone(c,.86))

    def foot(self,w,depth,offset=0):
        self.face([(-w*.48,.003,offset),(w*.5,.003,offset),(w*.44,.003,offset+depth),(-w*.39,.003,offset+depth)],buff)

    def complete(self):
        mesh=bpy.data.meshes.new(self.name+" | cut sheets")
        mesh.from_pydata(self.verts,[],self.faces)
        mesh.materials.append(paper)
        mesh.update()
        color=mesh.color_attributes.new(name="Stock ink",type="FLOAT_COLOR",domain="CORNER")
        uv=mesh.uv_layers.new(name="Paper grain")
        for poly,c in zip(mesh.polygons,self.colors):
            preferred=max(range(3),key=lambda i:abs(poly.normal[i]))
            axes=[i for i in (0,1,2) if i!=preferred]
            for j in poly.loop_indices:
                p=mesh.vertices[mesh.loops[j].vertex_index].co
                color.data[j].color=c
                uv.data[j].uv=(p[axes[0]]*.92+.11,p[axes[1]]*.92+.37)
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        obj["hinge_axis"]="X"
        obj["material_process"]="printed matte stock; cut and folded"
        obj["front"]="positive Z in glTF"
        return obj

def arch_points(cx,y,w,h):
    return [(cx-w/2,y),(cx+w/2,y),(cx+w/2,y+h*.64)]+[(cx+math.cos(i*math.pi/8)*w/2, y+h*.62+math.sin(i*math.pi/8)*h*.38) for i in range(1,9)]

def window(card,cx,y,w,h,z,shutters=False,arched=False):
    if shutters:
        for sign in (-1,1):
            xx=cx+sign*w*.72
            card.rect(xx-w*.14,y+.016,w*.28,h*.9,z+.002,cedar)
            for i in range(3):
                card.stroke(xx-w*.1,y+h*(.17+.23*i),xx+w*.1,y+h*(.19+.23*i),.009,z+.004,forest)
    if arched: card.plate(arch_points(cx,y,w,h),z+.014,.018,ivory)
    else: card.rect(cx-w/2,y,w,h,z+.014,ivory,.018)
    card.rect(cx-w*.35,y+h*.13,w*.70,h*.70,z+.019,navy)
    card.rect(cx-w*.29,y+h*.18,w*.23,h*.49,z+.021,ochre)
    card.rect(cx-w*.036,y+h*.12,w*.075,h*.70,z+.023,straw)
    card.rect(cx-w*.35,y+h*.45,w*.7,h*.065,z+.024,straw)
    card.rect(cx-w*.57,y-.014,w*1.15,.035,z+.029,tone(ivory,.94),.032)

def cottage(name,w,eave,ridge,facade,roof,variant):
    a=Card(name)
    d=.57 if variant!=2 else .46
    zf=d/2
    peak=(-.13 if variant==1 else .03)*w
    outline=[(-w/2,.022),(w/2,.022),(w/2,eave),(peak,ridge),(-w/2,eave)]
    a.plate(outline,zf,d,facade,tone(facade,.86))
    a.foot(w*.8,.15,zf-.03)
    a.rect(-w/2,.024,w,.083,zf+.011,tone(facade,.77))
    a.rect(-w/2+.025,.105,.043,eave-.14,zf+.012,tone(facade,1.10))
    # Real folded roofing, with two slopes of differing ink.
    for side in (-1,1):
        ex=side*(w/2+.103)
        low=eave-.025
        cover=roof if side<0 else tone(roof,.88)
        a.face([(ex,low,-d/2-.105),(ex,low,d/2+.105),(peak,ridge+.026,d/2+.105),(peak,ridge+.026,-d/2-.105)],cover)
        a.face([(ex,low-.025,-d/2-.105),(ex,low-.025,d/2+.105),(ex,low,d/2+.105),(ex,low,-d/2-.105)],ivory)
        a.stroke(ex,low,peak,ridge+.025,.037,zf+.108,tone(roof,.84))
        a.stroke(ex,low-.018,peak,ridge+.004,.014,zf+.112,straw)
        # Thin offset lithographic rows follow the slope and stop short of the cut edge.
        for r in range(1,6):
            t=r/6
            xx=ex*(1-t)+peak*t
            yy=low*(1-t)+(ridge+.026)*t+.002
            def slopepoint(f,zz):
                return (ex*(1-f)+peak*f,low*(1-f)+(ridge+.026)*f+.003,zz)
            for s in range(4):
                k=-d/2-.075+(s+.16*(r%2))*(d+.12)/4
                length=(d+.1)/4*.76
                if k+length>d/2+.095: continue
                a.face([slopepoint(t,k),slopepoint(t,k+length),slopepoint(t+.011,k+length),slopepoint(t+.011,k)],tone(cover,1.115))
                a.face([slopepoint(t,k),slopepoint(t-.065,k),slopepoint(t-.065,k+.009),slopepoint(t,k+.009)],tone(cover,.94))
    # Stepped chimneystack and inked brick joints.
    chx=peak+(w/2-peak)*.48
    top=ridge+.16
    a.box(chx-.072,chx+.072,eave+.14,top,-.16,-.007,tone(facade,.72))
    a.box(chx-.093,chx+.093,top-.040,top+.025,-.178,.013,tone(roof,.79))
    for j in range(3): a.rect(chx-.065,top-.10-j*.072,.13,.009,-.003,straw)
    doorx=0 if variant!=1 else -.12
    a.plate(arch_points(doorx,.09,.24,.53),zf+.024,.019,tone(facade,.77))
    a.plate(arch_points(doorx,.10,.173,.46),zf+.027,.014,forest if variant==0 else navy)
    for i in (-1,0,1): a.rect(doorx+i*.042,.115,.009,.31,zf+.031,tone(navy,1.25))
    a.ellipse(doorx+.05,.30,.013,.013,zf+.035,gold,8)
    for sign in (-1,1): window(a,sign*w*.345,.23,.24,eave*.40,zf+.007,variant!=2,variant==2)
    if variant==2:
        a.ellipse(peak,ridge-.27,.093,.093,zf+.02,ivory,14,.012)
        a.ellipse(peak,ridge-.27,.064,.064,zf+.025,navy,14)
        a.stroke(peak,ridge-.27,peak,ridge-.225,.009,zf+.030,gold)
        a.stroke(peak,ridge-.27,peak+.041,ridge-.27,.009,zf+.030,gold)
        # A small folded cupola gives the old clock house a recognisable high silhouette.
        a.box(peak-.108,peak+.108,ridge-.034,ridge+.198,-.12,.104,"c4b387")
        a.plate(arch_points(peak,ridge+.012,.096,.135),.109,.008,navy)
        a.plate([(peak-.159,ridge+.174),(peak+.161,ridge+.174),(peak,ridge+.396)],.138,.267,"657a70",straw)
        a.plate([(peak,ridge+.396),(peak+.161,ridge+.174),(peak+.040,ridge+.174)],.140,0,"516b61")
    else:
        window(a,peak,eave+.035,.18,.21,zf+.008,False,True)
        if variant==1:
            # A striped folded-paper canopy and edge valance over the village shop door.
            for i in range(7):
                xa=doorx-.27+i*.54/7;xb=xa+.54/7
                stripe=ivory if i%2==0 else oxide
                a.face([(xa,.65,zf+.02),(xb,.65,zf+.02),(xb,.55,zf+.22),(xa,.55,zf+.22)],stripe)
                a.plate([(xa,.552),(xb,.552),(xb,.508),((xa+xb)/2,.485),(xa,.508)],zf+.222,.012,stripe)
    # Side elevation gets windows and corner quoins for the travelling camera.
    for side in (-1,1):
        xx=side*(w/2+.004)
        for zz in (-.115,.111):
            def sidepanel(yy,h,zz0,ww,cc,bias=0):
                xxx=xx+side*bias
                a.face([(xxx,yy,zz0),(xxx,yy,zz0+ww),(xxx,yy+h,zz0+ww),(xxx,yy+h,zz0)],cc)
            sidepanel(.25,.34,zz-.076,.151,ivory)
            sidepanel(.278,.28,zz-.054,.108,navy,.003)
            sidepanel(.395,.020,zz-.054,.108,buff,.004)
        for q in range(3): sidepanel(.14+q*.185,.026,zf-.10,.09,straw,.002)
    rnd=random.Random(300+variant)
    for _ in range(21):
        xx=rnd.uniform(-w*.46,w*.44); yy=rnd.uniform(.13,eave-.045)
        if abs(xx-doorx)<.14 or (abs(abs(xx)-w*.345)<.15 and yy<.64): continue
        a.stroke(xx,yy,xx+.037,yy+.002,.008,zf+.004,tone(facade,.87))
    return a.complete()

def spruce():
    a=Card("Spruce")
    a.foot(.39,.15)
    a.plate([(-.070,.01),(.090,.01),(.048,1.88),(-.036,1.88)],.033,.075,"795c42",buff)
    for i in range(3): a.stroke(-.035+.034*i,.12,-.02+.026*i,.45+i*.11,.010,.038,buff)
    for i,(cy,width,height,col,off) in enumerate(((.34,.76,1.13,forest,-.01),(.76,.64,.97,cedar,.012),(1.12,.47,.84,"69845e",-.02),(1.50,.35,.92,fern,.010))):
        pts=[(off,cy+height), (off+.20*width,cy+height*.66),(off+.16*width,cy+height*.68),(off+.54*width,cy+height*.39),(off+.42*width,cy+height*.41),(off+.84*width,cy+height*.14),(off+.74*width,cy+height*.18),(off+width,cy+.03),(off+.45*width,cy+.042),(off+.33*width,cy-.026),(off+.03*width,cy+.015),(off-.23*width,cy-.056),(off-.36*width,cy+.004),(off-.79*width,cy-.016),(off-.72*width,cy+.048),(off-width,cy+.043),(off-.59*width,cy+height*.28),(off-.69*width,cy+height*.27),(off-.37*width,cy+height*.50),(off-.45*width,cy+height*.49)]
        z=.022+i*.032
        a.plate(pts,z,.043,col,tone(col,1.18))
        a.plate([(off,cy+height),(off+.16*width,cy+height*.36),(off+.04*width,cy+.03),(off-.19*width,cy+.022)],z+.001,0,tone(col,.95))
        for k in range(4):
            t=.25+k*.13
            for s in (-1,1):
                px=off+s*(1-t)*width*.24; py=cy+height*t
                a.stroke(px,py,px+s*width*(1-t)*.40,py-height*.14,.012,z+.004,tone(col,1.14))
    return a.complete()

def broadleaf():
    a=Card("Broadleaf"); a.foot(.42,.13)
    a.plate([(-.08,.01),(.10,.01),(.074,.73),(.31,1.16),(.275,1.21),(.067,.91),(.035,1.61),(-.033,1.58),(-.061,.96),(-.32,1.19),(-.36,1.16),(-.076,.76)],.04,.075,"7c644c",buff)
    rnd=random.Random(71)
    for i,(cx,cy,w,h,col) in enumerate(((-.37,1.20,.42,.53,"a78c46"),(.32,1.31,.44,.54,"a3a45e"),(-.13,1.54,.46,.49,fern),(.05,1.34,.44,.61,"b0a357"))):
        pts=[]
        for j in range(27):
            ang=2*math.pi*j/27
            rr=rnd.uniform(.925,1.04)
            pts.append((cx+rr*w*math.cos(ang),cy+rr*h*math.sin(ang)))
        z=.060+i*.034
        a.plate(pts,z,.051,col,tone(col,1.16))
        a.stroke(cx-.06,cy-h*.81,cx+.025,cy+h*.65,.028,z+.001,tone(col,.74))
        for k in range(4):
            yy=cy-h*.46+k*h*.235
            for s in (-1,1):
                endx=cx+s*w*(.57 if k<3 else .41)
                a.stroke(cx-.025,yy,endx,yy+h*.22,.014,z+.003,tone(col,.82))
                for o in (0,.075):
                    lx=endx-s*o
                    a.plate([(lx,yy+h*.22),(lx+s*.064,yy+h*.20),(lx+s*.098,yy+h*.30),(lx+s*.021,yy+h*.275)],z+.005,0,tone(col,1.10))
    return a.complete()

def ridge():
    a=Card("Ridge"); a.foot(4.15,.31,-.15)
    peaks=[(-.97,1.17,1.91,-.27,"7d8e80"),(.76,1.35,2.15,-.12,"8b9c8e"),(-.15,1.41,2.70,.01,"869582"),(1.46,.93,1.45,.14,"b4ad81"),(-1.65,.76,1.19,.17,"a9ac88")]
    for i,(cx,w,h,z,col) in enumerate(peaks):
        p=[(cx-w,0),(cx-w*.67,h*.32),(cx-w*.54,h*.41),(cx-w*.49,h*.405),(cx-w*.21,h*.78),(cx-.016,h),(cx+w*.12,h*.91),(cx+w*.28,h*.66),(cx+w*.35,h*.60),(cx+w*.40,h*.61),(cx+w*.67,h*.28),(cx+w,0)]
        a.plate(p,z,.061,col,tone(col,1.16))
        a.plate([(cx-.016,h),(cx+w*.28,h*.66),(cx+w*.34,h*.60),(cx+w*.40,h*.61),(cx+w*.67,h*.28),(cx+w,0),(cx+w*.36,0),(cx+w*.14,h*.27),(cx+w*.16,h*.40),(cx+w*.035,h*.58),(cx+w*.04,h*.69)],z+.003,0,tone(col,.82))
        snow=[(cx-w*.37,h*.60),(cx-w*.21,h*.78),(cx-.016,h),(cx+w*.12,h*.91),(cx+w*.28,h*.66),(cx+w*.35,h*.60),(cx+w*.19,h*.68),(cx+w*.15,h*.64),(cx+w*.085,h*.76),(cx+w*.01,h*.69),(cx-w*.046,h*.774),(cx-w*.12,h*.712),(cx-w*.16,h*.74),(cx-w*.22,h*.66),(cx-w*.25,h*.69)]
        a.plate(snow,z+.011,.009,"eddfbb",straw)
        a.plate([(cx-.016,h),(cx+w*.12,h*.91),(cx+w*.28,h*.66),(cx+w*.19,h*.68),(cx+w*.15,h*.64),(cx+w*.085,h*.76),(cx+w*.045,h*.735)],z+.014,0,"ccc8ac")
        rnd=random.Random(420+i)
        for j in range(26):
            ty=rnd.uniform(.11,.60); tx=rnd.uniform(-1,1)*w*(1-ty)*.76
            # Short, deliberately irregular dry-brush hatch patches below the snow.
            for k in range(rnd.randint(1,3)):
                xx=cx+tx+k*.027; yy=h*ty+k*.014
                a.stroke(xx,yy,xx-.045,yy-.084,.009,z+.017,tone(col,.87))
    return a.complete()

def bridge():
    a=Card("Bridge")
    arch=[(-1.39,.045),(-1.34,.315),(-.95,.47),(-.46,.55),(0,.568),(.46,.55),(.95,.47),(1.34,.315),(1.39,.045),(.87,.045)]
    for j in range(1,17):
        t=math.pi*j/16
        arch.append((.87*math.cos(t),.045+.305*math.sin(t)))
    arch.append((-1.39,.045))
    for z in (-.32,.38):
        a.plate(arch[:-1],z,.058,"c39562",buff)
        for i in range(13):
            ang=math.pi*(i+.5)/13
            x=.89*math.cos(ang); y=.065+.31*math.sin(ang)
            a.stroke(x,y,.99*math.cos(ang),.07+.395*math.sin(ang),.016,z+.002,"9d7656")
    def dy(x): return .34+.23*(1-(x/1.39)**2)
    for i in range(16):
        x0=-1.39+i*2.78/16; x1=x0+2.78/16
        a.face([(x0,dy(x0),-.36),(x0,dy(x0),.40),(x1,dy(x1),.40),(x1,dy(x1),-.36)],"d8b478" if i%3 else "ccaa72")
        a.face([(x0,dy(x0)+.003,-.32),(x0,dy(x0)+.003,.36),(x0+.013,dy(x0+.013)+.003,.36),(x0+.013,dy(x0+.013)+.003,-.32)],"a5845b")
    for z in (.395,-.334):
        for x in (-1.28,-.84,-.42,0,.42,.84,1.28):
            a.rect(x-.025,dy(x)-.012,.052,.214,z,"a8794b",.061)
            a.rect(x-.036,dy(x)+.181,.074,.029,z+.003,straw,.074)
        for i in range(6):
            x0=-1.28+i*2.56/6; x1=x0+2.56/6
            a.stroke(x0,dy(x0)+.15,x1,dy(x1)+.15,.037,z+.009,ochre)
    return a.complete()

def lantern():
    a=Card("Lantern")
    a.foot(.29,.16)
    a.box(-.041,.041,.004,1.38,-.034,.043,"825e43")
    a.stroke(-.013,.16,-.013,1.33,.012,.046,straw)
    a.plate([(-.061,1.29),(.306,1.29),(.345,1.354),(-.064,1.354)],.045,.057,"785a41")
    a.stroke(.027,1.12,.199,1.31,.032,.052,buff)
    a.stroke(.281,1.30,.281,1.206,.022,.074,ink)
    cx=.282; cy=1.065
    a.plate([(cx-.103,cy-.102),(cx-.135,cy+.068),(cx-.077,cy+.14),(cx+.077,cy+.14),(cx+.135,cy+.068),(cx+.103,cy-.102),(cx,cy-.149)],.105,.083,"e9ab49",buff)
    a.plate([(cx-.079,cy-.077),(cx-.095,cy+.069),(cx-.052,cy+.106),(cx+.052,cy+.106),(cx+.095,cy+.069),(cx+.074,cy-.077)],.108,0,"ffe4a1")
    for x in (-.065,.063): a.stroke(cx+x,cy-.088,cx+x*.79,cy+.100,.011,.112,ochre)
    a.rect(cx-.078,cy-.12,.156,.028,.113,navy,.088); a.rect(cx-.08,cy+.108,.16,.036,.113,navy,.090)
    return a.complete()

def river_fold():
    a=Card("RiverFold")
    a.foot(.35,.035,-.022)
    shape=[(-.282,.002),(-.248,.015),(-.209,.030),(-.157,.056),(-.116,.087),(-.087,.110),
           (-.053,.126),(-.018,.129),(.018,.119),(.035,.104),(.027,.087),(.005,.084),(.006,.071),
           (.037,.052),(.084,.045),(.139,.047),(.188,.038),(.236,.019),(.275,.003)]
    a.plate(shape,.001,.016,"80aca5","c2d1b5")
    a.plate([(-.20,.032),(-.129,.085),(-.087,.110),(-.053,.126),(-.018,.129),(.018,.119),(.035,.104),(.027,.087),
             (.007,.088),(.018,.101),(-.003,.109),(-.035,.107),(-.080,.098),(-.132,.067)],.003,0,"e7e0be")
    a.stroke(-.154,.032,-.082,.065,.007,.004,"aec6af")
    a.stroke(.037,.027,.119,.024,.005,.004,"d8d6bb")
    return a.complete()

def hero_chalet():
    """The timber-framed Alpine paper house on the first spread."""
    a=Card("HeroChalet")
    w=1.10; front=.51; back=-.61; ridge_x=.11; ridge_y=2.235; eave=1.47
    plaster="e6cd9a"; timber="805738"; shadow="5e4835"; pine="76876b"; raw="e5c289"
    a.plate([(-w,.018),(w,.018),(w,eave),(ridge_x,ridge_y),(-w,eave)],front,front-back,plaster,"ccb283")
    a.foot(2.04,.19,front-.035)
    # Timber storey, individual board ends, lintel, and pegged diagonal braces.
    z=front+.009
    a.plate([(-w,1.136),(w,1.136),(w,eave),(ridge_x,ridge_y),(-w,eave)],z,.016,"956843")
    def roof_y(x): return ridge_y+(eave-ridge_y)*(x-ridge_x)/((w if x>=ridge_x else -w)-ridge_x)
    for i in range(22):
        x=-1.087+i*.1
        a.stroke(x,1.14,x,roof_y(x)-.025,.012,z+.003,"775436")
        if i%3==0: a.stroke(x+.039,1.25,x+.037,min(roof_y(x)-.04,1.55),.008,z+.004,"ab8054")
    a.rect(-1.10,1.125,2.20,.079,z+.031,timber,.052)
    for x in (-1.055,.004,1.009):
        a.rect(x,1.145,.069,roof_y(x+.03)-1.18,z+.03,timber,.055)
    for side in (-1,1):
        a.stroke(.82*side,1.143,1.05*side,1.38,.06,z+.033,shadow)
    # Ragged stone plinth, uneven corner quoins, and dry-brush stipple.
    a.rect(-w,.025,2*w,.12,front+.01,"aa9273")
    rng=random.Random(619)
    for k in range(5):
        for side in (-1,1):
            xx=-w+.008 if side==-1 else w-.14
            a.rect(xx,.13+k*.18,.112 if k%2 else .151,.108,front+.011,["bfaa84","b9a17b"][k%2])
    for _ in range(37):
        xx=rng.uniform(-.96,.95);yy=rng.uniform(.16,1.09)
        a.stroke(xx,yy,xx+rng.uniform(.008,.019),yy+.006,.005,front+.012,"c9ae80")
    # Folded roof. Narrow exposed edge, a second darker underside, projecting rafters.
    for side in (-1,1):
        ex=side*1.407
        low=eave-.022
        def roof_point(t,zz,offset=0):
            return (ex*(1-t)+ridge_x*t,low*(1-t)+(ridge_y+.047)*t+offset,zz)
        far=-.788; near=.770
        base="b56444" if side==-1 else "ae573a"
        a.face([roof_point(0,far),roof_point(0,near),roof_point(1,near),roof_point(1,far)],base)
        a.face([roof_point(0,far,-.039),roof_point(1,far,-.039),roof_point(1,near,-.039),roof_point(0,near,-.039)],"875b3a")
        a.face([roof_point(0,far,-.039),roof_point(0,near,-.039),roof_point(0,near),roof_point(0,far)],raw)
        a.stroke(ex,low,ridge_x,ridge_y+.047,.046,near+.009,"f1d09d")
        a.stroke(ex,low-.043,ridge_x,ridge_y+.004,.055,near+.006,"8d5f3c")
        a.stroke(ex+.006,low-.066,ridge_x,ridge_y-.018,.016,near+.010,raw)
        for row in range(8):
            t=.03+row*.12
            for k in range(7):
                zz=far+(k-.50*(row%2))*.26
                start=max(far+.011,zz);end=min(near-.011,zz+.252)
                if end-start<.035: continue
                color=rng.choice(("be7051","b86a4b","bc6d4c","aa593f")) if side<0 else rng.choice(("ac573d","b26142","a6523b","b96847"))
                a.face([roof_point(t,start,.002),roof_point(t,end,.002),roof_point(t+.11,end,.002),roof_point(t+.11,start,.002)],color)
                a.face([roof_point(t,start,.004),roof_point(t,end,.004),roof_point(t+.008,end,.004),roof_point(t+.008,start,.004)],"ca8a64")
                if k%3==row%3:
                    a.face([roof_point(t+.02,start+.017,.004),roof_point(t+.086,start+.077,.004),
                            roof_point(t+.089,start+.068,.004),roof_point(t+.024,start+.010,.004)],"c17a54")
        for zz in (-.56,-.24,.09,.41,.684):
            xx=ex-side*.094
            a.box(xx-.034,xx+.034,low-.107,low-.039,zz-.040,zz+.042,"8e673e",timber)
    a.box(-.546,-.342,1.76,2.233,-.346,-.154,"d1af80", "b99469")
    a.box(-.571,-.315,2.215,2.279,-.375,-.127,"c6a276","e2c496")
    a.box(-.532,-.358,2.28,2.306,-.344,-.157,"705340")
    for j in range(4):a.rect(-.536,1.856+.084*j,.183,.010,-.151,"b5946f")
    # Honey-coloured shop-floor and balcony glazing with separate frame, shutters, and mullions.
    def glowing_window(cx,yy,ww,hh):
        a.rect(cx-ww*.63,yy-.019,ww*1.26,hh+.039,front+.045,shadow,.047)
        a.rect(cx-ww*.48,yy+.012,ww*.96,hh-.023,front+.052,"e7a342")
        a.rect(cx-ww*.43,yy+.037,ww*.35,hh*.57,front+.055,"ffe6a0")
        a.rect(cx+ww*.07,yy+hh*.55,ww*.32,hh*.36,front+.055,"ffd477")
        a.rect(cx-ww*.042,yy,ww*.088,hh,front+.059,timber)
        a.rect(cx-ww*.48,yy+hh*.47,ww*.96,.023,front+.061,timber)
        a.rect(cx-ww*.64,yy-.037,ww*1.30,.041,front+.085,raw,.092)
        for sign in (-1,1):
            xs=cx+sign*ww*.83
            a.rect(xs-.036,yy,.073,hh,front+.047,pine,.040)
            for k in range(3):a.stroke(xs-.025,yy+hh*(.18+k*.25),xs+.026,yy+hh*(.20+k*.25),.010,front+.051,"465f50")
    glowing_window(-.57,.396,.291,.337)
    for cx in (-.565,-.035,.515): glowing_window(cx,1.176,.235,.317)
    # Inset arch door and shallow staircase.
    a.plate(arch_points(.481,.088,.35,.769),front+.032,.043,"bc945b")
    a.plate(arch_points(.481,.103,.285,.711),front+.044,.016,"875b37")
    a.plate(arch_points(.481,.504,.162,.233),front+.049,.004,"fac162")
    a.stroke(.481,.507,.481,.736,.017,front+.052,shadow)
    for x in (.402,.453,.514,.56):a.stroke(x,.125,x,.458,.008,front+.05,"6f4b32")
    a.ellipse(.575,.43,.013,.014,front+.055,"e2ad59",8)
    for k in range(3):
        a.box(.262-k*.025,.70+k*.025,.015,.151-k*.043,front+.012,front+.09+k*.090,("bd9f71","cbad7f","d5b88b")[k])
    # Wraparound balcony, bracketed deck, paper balusters, rails, and flower boxes.
    zbal=.817
    a.box(-1.029,.972,.977,1.024,front-.026,zbal,"93663e","86603d")
    for x in (-.913,-.52,-.088,.355,.805):
        a.box(x-.034,x+.034,.850,.996,.465,zbal-.028,shadow)
        a.face([(x-.034,.84,.529),(x-.034,.93,.53),(x-.034,.988,zbal-.018),(x-.034,.956,zbal-.018)],"9f7449")
    for i in range(17):
        xx=-.96+i*.116
        a.plate([(xx-.021,1.023),(xx+.021,1.023),(xx+.017,1.075),(xx+.030,1.137),(xx+.014,1.194),
                 (xx-.015,1.194),(xx-.029,1.137),(xx-.015,1.075)],zbal,.021,"916440",raw)
    a.box(-1.035,.991,1.179,1.208,zbal-.037,zbal+.021,timber,raw)
    for cx in (-.57,.39):
        a.box(cx-.267,cx+.267,1.127,1.203,zbal-.012,zbal+.066,"8c6240",raw)
        for i in range(12):
            x=cx-.231+.0415*i+rng.uniform(-.013,.013);y=1.220+rng.random()*.072
            a.plate([(x-.013,1.182),(x+.035,y+.025),(x+.055,y+.052),(x+.026,y+.043)],zbal+.071,0,cedar)
            a.ellipse(x,y,.033+rng.random()*.014,.032+rng.random()*.017,zbal+.075,rng.choice(("cd6340","dfa353","cc7645","b9573b")),7)
            if i%3==0:a.ellipse(x-.005,y+.003,.012,.012,zbal+.077,"e8b45e",6)
    # Real side windows are important as the explorer walks around either gable.
    for side in (-1,1):
        xx=side*(w+.006)
        def side_panel(yy,hh,zz,ww,c,bias=0):
            p=xx+side*bias
            a.face([(p,yy,zz),(p,yy,zz+ww),(p,yy+hh,zz+ww),(p,yy+hh,zz)],c)
        side_panel(1.13,.33,back,front-back,timber,.001)
        for zz in (-.408,.085):
            side_panel(.442,.340,zz,.217,shadow,.002)
            side_panel(.467,.287,zz+.024,.170,"f7bd60",.004)
            side_panel(.475,.263,zz+.054,.051,"fce0a0",.006)
            side_panel(.451,.317,zz+.102,.013,timber,.009)
            side_panel(.59,.017,zz+.015,.19,timber,.009)
            for d in (-.058,.221):side_panel(.45,.321,zz+d,.058,pine,.008)
    # Stacked log rounds in the sheltered niche beside the entrance.
    for j in range(3):
        for k in range(5-j%2):
            x=-.97+.109*k+(j%2)*.04;y=.102+.085*j
            a.ellipse(x,y,.056,.046,front+.103,"b88a56",8,.074)
            a.ellipse(x,y,.024,.019,front+.105,"987047",8)
    return a.complete()

def traveler():
    a=Card("Traveler")
    # Boots, separate hems, and paper-cut shadows behind the coat.
    for side in (-1,1):
        xx=.058*side
        a.plate([(xx-.033,.018),(xx+.028,.018),(xx+.028,.253),(xx-.027,.25)],.03,.07,navy)
        a.plate([(xx-.039,.015),(xx+.063,.015),(xx+.069,.043),(xx+.024,.064),(xx-.033,.069)],.061,.106,"544c43",buff)
    a.plate([(-.138,.51),(-.222,.436),(-.300,.403),(-.356,.426),(-.31,.454),(-.37,.486),(-.23,.493),(-.159,.563)],-.029,.024,"ae4938",clay)
    a.plate([(-.134,.529),(-.24,.497),(-.32,.505),(-.35,.536),(-.239,.527),(-.15,.582)],-.049,.024,"dc8754")
    # Real pack, rolled blanket and edge straps visible from rear and both profiles.
    a.box(-.113,.112,.26,.499,-.124,-.028,"95724a",buff)
    a.box(-.137,.133,.465,.515,-.133,-.026,"bfa474",straw)
    for sx in (-.061,.061): a.box(sx-.014,sx+.014,.29,.515,-.139,-.125,"6b5a41")
    coat=[(-.106,.542),(-.155,.506),(-.197,.23),(-.102,.196),(-.019,.216),(.055,.194),(.184,.229),(.145,.454),(.096,.535)]
    a.plate(coat,.073,.115,oxide,"db8d63")
    a.plate([(-.101,.533),(-.145,.47),(-.186,.24),(-.105,.215),(-.059,.428)],.076,0,"a54837")
    a.plate([(.04,.52),(.121,.457),(.172,.24),(.103,.224),(.053,.315)],.077,0,"cf6b46")
    a.stroke(-.111,.241,.114,.235,.011,.079,"d88657")
    a.rect(-.05,.49,.127,.074,.078,"d6ab64",.036)
    a.plate([(-.114,.576),(-.126,.61),(-.113,.676),(-.066,.707),(.070,.701),(.118,.650),(.11,.606),(.127,.587),(.095,.576),(.092,.546),(.043,.522),(-.027,.527)],.090,.128,"e9bd88",buff)
    a.plate([(-.116,.658),(-.112,.586),(-.065,.559),(-.040,.589),(-.048,.635),(.022,.662),(.078,.657),(.09,.681)],.094,0,"795d43")
    a.ellipse(.072,.607,.011,.014,.098,"4d493d",7)
    a.stroke(.057,.579,.08,.577,.006,.097,"b47f61")
    # Low-poly hat with folded crown, wide irregular brim and dark grosgrain.
    ring=[(-.18,-.067),(-.139,-.112),(.084,-.123),(.173,-.069),(.196,.023),(.154,.104),(-.037,.125),(-.177,.070)]
    a.face([(x,.683+.055*x,z) for x,z in ring],ochre)
    a.face([(x,.668+.055*x,z) for x,z in reversed(ring)],buff)
    for i in range(len(ring)):
        x,z=ring[i]; x2,z2=ring[(i+1)%len(ring)]
        a.face([(x,.668+.055*x,z),(x,.683+.055*x,z),(x2,.683+.055*x2,z2),(x2,.668+.055*x2,z2)],ivory)
    a.plate([(-.126,.68),(-.109,.761),(-.034,.84),(.006,.815),(.077,.804),(.13,.701)],.053,.112,"d8aa65",buff)
    a.plate([(-.123,.685),(-.118,.715),(.12,.713),(.127,.694)],.055,.115,navy)
    a.plate([(-.030,.830),(.002,.81),(.078,.80),(.118,.718),(.054,.727)],.056,0,"c09555")
    # Cross-body satchel, separate arm, brown glove gripping a tiny pendulum lantern.
    a.stroke(-.094,.504,.111,.27,.028,.085,straw)
    a.plate([(.05,.33),(.16,.326),(.179,.254),(.062,.242)],.091,.061,"90603c",buff)
    a.plate([(.054,.326),(.154,.324),(.163,.29),(.11,.276),(.065,.289)],.094,0,"c99b61")
    a.plate([(.072,.513),(.127,.506),(.163,.392),(.210,.39),(.213,.361),(.142,.351),(.099,.389)],.105,.048,clay,"dd9365")
    a.ellipse(.208,.379,.027,.025,.11,"e7bc86",9,.045)
    a.stroke(.217,.37,.216,.304,.013,.107,navy)
    a.plate([(.172,.291),(.19,.314),(.241,.311),(.256,.29),(.243,.222),(.188,.222)],.12,.054,"e3a64a",buff)
    a.plate([(.18,.288),(.247,.287),(.237,.234),(.192,.232)],.122,0,"ffdf91")
    a.rect(.186,.219,.059,.014,.124,navy,.054)
    return a.complete()

objects=[cottage("HouseOchre",1.32,.72,1.38,"d9b278","ae573c",0),
         cottage("HouseRose",1.56,.79,1.49,"cb8568","5c716a",1),
         cottage("HouseCream",1.21,.94,1.62,"e5d4ad","a95b45",2),
         spruce(),broadleaf(),ridge(),bridge(),lantern(),traveler(),river_fold(),hero_chalet()]

def author_animation(obj):
    track=obj.animation_data_create().nla_tracks.new()
    track.name="Fold and settle"
    for frame,angle in ((1,0),(5,-88),(12,-48),(19,5.5),(24,-2.1),(29,.55),(35,0)):
        obj.rotation_euler.x=math.radians(angle)
        obj.keyframe_insert(data_path="rotation_euler",index=0,frame=frame)
    action=obj.animation_data.action
    action.name=obj.name+" fold"
    track.strips.new("Fold and settle",1,action)
    obj.animation_data.action=None
    obj.rotation_euler.x=0

for ob in objects:
    if ob.name!="Traveler": author_animation(ob)
bpy.context.scene.render.fps=30
bpy.context.scene.frame_set(1)
bpy.context.scene.frame_end=35
export=bpy.ops.export_scene.gltf
accepted={p.identifier for p in export.get_rna_type().properties}
args=dict(filepath=str(OUT/"atlas.glb"),export_format="GLB",export_texcoords=True,export_normals=True,
          export_materials="EXPORT",export_vertex_color="ACTIVE",export_all_vertex_colors=True,
          export_animations=True,export_animation_mode="NLA_TRACKS",export_extras=True,export_yup=True)
export(**{k:v for k,v in args.items() if k in accepted})
for ob in objects:
    ob.data.calc_loop_triangles()
    print("ATLAS",ob.name,len(ob.data.loop_triangles),tuple(round(x,2) for x in ob.dimensions))

# The source file opens as an arranged asset studio; glTF keeps each local hinge at the origin.
color_node=paper.node_tree.nodes.new("ShaderNodeVertexColor")
color_node.layer_name="Stock ink"
mix=paper.node_tree.nodes.new("ShaderNodeMixRGB")
mix.blend_type="MULTIPLY"
mix.inputs[0].default_value=1
paper.node_tree.links.new(tex.outputs["Color"],mix.inputs[1])
paper.node_tree.links.new(color_node.outputs["Color"],mix.inputs[2])
paper.node_tree.links.new(mix.outputs["Color"],bsdf.inputs["Base Color"])
tex.location=(-550,270); color_node.location=(-550,60); mix.location=(-270,250)

staging={"HouseOchre":(-3.0,.03,1.0),"HouseRose":(-.75,.03,1.34),"HouseCream":(1.45,.03,1.42),
        "Spruce":(-3.25,.03,-1.44),"Broadleaf":(3.35,.03,-1.05),"Ridge":(-.22,.03,-1.85),
        "Bridge":(2.8,.03,3.05),"Lantern":(-2.5,.03,3.36),"Traveler":(-.87,.03,3.48),
        "RiverFold":(2.45,.03,3.78),"HeroChalet":(-5.38,.03,-1.13)}
for ob in objects: ob.location=blender(staging[ob.name])
studio=bpy.data.collections.new("Studio | preview only")
bpy.context.scene.collection.children.link(studio)
def stage_obj(name,data):
    obj=bpy.data.objects.new(name,data); studio.objects.link(obj)
    return obj

ground=bpy.data.meshes.new("warm board")
ground.from_pydata([(-200,-200,0),(200,-200,0),(200,200,0),(-200,200,0)],[],[(0,1,2,3)])
stage_obj("Atelier ground",ground)
board=bpy.data.materials.new("Natural laid paper")
board.diffuse_color=rgb("dfcfaa")
ground.materials.append(board)
def aim(obj,dest):
    obj.rotation_euler=(Vector(blender(dest))-obj.location).to_track_quat("-Z","Y").to_euler()
def area(name,position,energy,size,color):
    data=bpy.data.lights.new(name,"AREA"); data.energy=energy; data.shape='DISK';data.size=size; data.color=color
    obj=stage_obj(name,data); obj.location=blender(position);aim(obj,(0,.2,0))
area("Window | warm key",(-4,8,5),1000,5.0,(1.0,.87,.68))
area("Sky | cool fill",(5,5,0),550,6.0,(.74,.84,1.0))
area("Rim | stock edges",(1,6,-5),420,4.0,(1.0,.95,.78))
cam=stage_obj("Kit camera",bpy.data.cameras.new("Kit camera"))
cam.location=blender((5.0,6.2,12.5)); aim(cam,(-.72,.68,.50))
cam.data.type="ORTHO";cam.data.ortho_scale=12.7
sc=bpy.context.scene;sc.camera=cam
sc.world=bpy.data.worlds.new("Studio environment")
sc.world.use_nodes=True
sc.world.node_tree.nodes.get("Background").inputs[0].default_value=(.44,.44,.44,1)
sc.world.node_tree.nodes.get("Background").inputs[1].default_value=.48
sc.render.engine="CYCLES";sc.cycles.samples=20;sc.cycles.use_denoising=True
sc.render.resolution_x=1400;sc.render.resolution_y=850;sc.render.resolution_percentage=100
sc.view_settings.view_transform="AgX"
sc.render.filepath=str(SRC/"kit-proof.png")
for screen in bpy.data.screens:
    for region in screen.areas:
        if region.type=="VIEW_3D":
            region.spaces.active.region_3d.view_perspective="CAMERA"
            region.spaces.active.shading.type="MATERIAL"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(SRC/"atlas-kit.blend"))
if "--proof" in sys.argv:
    bpy.ops.render.render(write_still=True)
if "--chalet" in sys.argv:
    ob=bpy.data.objects["HeroChalet"]
    for item in objects: item.hide_render=item!=ob
    ob.location=(0,0,0)
    cam.location=blender((3.35,2.6,6.2));aim(cam,(0,1.08,0))
    cam.data.ortho_scale=4.12
    sc.render.resolution_x=1024;sc.render.resolution_y=780
    sc.render.filepath=str(SRC/"hero-chalet.png")
    bpy.ops.render.render(write_still=True)
