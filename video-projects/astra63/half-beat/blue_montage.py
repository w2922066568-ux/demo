from blue_test import ctx,img,W,H,Image
from pathlib import Path
import numpy as np
T=[0.,1.13,2.66,4.31,5.6,6.8,7.8,8.7,9.92]
out=Image.new('RGB',(W*3,H*4))
for i,t in enumerate(T+[.12,4.6,8.52]):
    out.paste(img(int(i>=9),t),(W*(i%3),H*(i//3)))
out.save('blue_overview.jpg',quality=97)
for mode in [0,1]:
    stats=[]
    images=[]
    for i in range(251):
        t=i/25
        a=np.array(img(mode,t))
        images.append(a)
        stats.append(a.mean((0,1)))
    print(mode, np.max(abs(np.diff(stats,axis=0)),axis=0), np.min(stats,axis=0), np.max(stats,axis=0),ctx.error)
    differences=np.array([np.mean(abs(a.astype('i2')-b.astype('i2'))) for a,b in zip(images,images[1:])]).reshape(10,25)
    print(differences.mean(1).round(2),differences.max(1).round(2))
