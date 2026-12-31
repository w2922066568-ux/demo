"""Bake a seamless cellular whitewater texture, with domain-warped lace and spindrift."""
import numpy as np
from PIL import Image
from pathlib import Path
n=768
y,x=np.mgrid[0:n,0:n]/n
def noise(px,py,freq,seed):
    rng=np.random.default_rng(seed)
    grid=rng.random((freq,freq))
    px=px*freq;py=py*freq
    ix=np.floor(px).astype(int);iy=np.floor(py).astype(int)
    fx=px-ix;fy=py-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    def a(dx,dy):return grid[(iy+dy)%freq,(ix+dx)%freq]
    return (a(0,0)*(1-fx)+a(1,0)*fx)*(1-fy)+(a(0,1)*(1-fx)+a(1,1)*fx)*fy
def cellular(x,y,freq,seed):
    rx=np.random.default_rng(seed).random((freq,freq,2))*.87+.065
    px=x*freq;py=y*freq;ix=np.floor(px).astype(int);iy=np.floor(py).astype(int)
    d1=np.full(x.shape,100.);d2=d1.copy()
    for j in range(-1,2):
        for i in range(-1,2):
            site=rx[(iy+j)%freq,(ix+i)%freq]
            d=((px-(ix+i+site[:,:,0]))**2+(py-(iy+j+site[:,:,1]))**2)**.5
            d2=np.minimum(d2,np.maximum(d1,d));d1=np.minimum(d1,d)
    return d2-d1
xx=x+.10*noise(x,y,5,89)+.023*noise(x,y,21,9)
yy=y+.09*noise(x,y,4,53)+.029*noise(x,y,13,6)
vein=cellular(xx,yy,20,32)
fleck=noise(xx,yy,68,286); base=noise(xx,yy,8,76)
c1=np.clip(1-vein*(4+8*base),0,1)**1.3
c2=np.clip(1-cellular(xx,yy,47,49)*12,0,1)*.73
fine=noise(x,y,160,3)*.3+fleck*.7
im=Image.fromarray(np.uint8(np.clip(np.stack([c1,c2,fine],-1),0,1)*255))
im.save(Path(__file__).resolve().parents[1]/'assets/sky/surf.webp',lossless=True,method=6)
