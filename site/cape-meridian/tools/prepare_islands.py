"""Crop and resample three North Atlantic elevation fields for the distant scenery."""
import math, pathlib, tempfile, subprocess, concurrent.futures, json, struct
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

ZOOM = 12
def tilepos(lat, lon):
    return (lon+180)/360*256*2**ZOOM, (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*256*2**ZOOM
cache=pathlib.Path(tempfile.gettempdir())/'windward-terrarium'
cache.mkdir(exist_ok=True)
def tile(pair):
    x,y=pair
    f=cache/f'{x}-{y}.png'
    if not f.exists():
        subprocess.run(['curl.exe','-fLsS','--retry','2','--max-time','35','-o',str(f),
          f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png'],check=True)
    return x,y,Image.open(f).convert('RGB')
def zone(name,lat,lon,wx,wz):
    cx,cy=tilepos(lat,lon)
    meters=40075016.69*math.cos(math.radians(lat))/(256*2**ZOOM)
    w,h=round(wx/meters), round(wz/meters)
    left,top=round(cx-w/2),round(cy-h/2)
    x0,y0=left//256,top//256
    img=Image.new('RGB',(w,h))
    coords=[(x,y) for x in range(x0,(left+w)//256+1) for y in range(y0,(top+h)//256+1)]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for x,y,im in pool.map(tile,coords):img.paste(im,(x*256-left,y*256-top))
    c=np.array(img).astype('float32');e=c[:,:,0]*256+c[:,:,1]+c[:,:,2]/256-32768
    e=np.maximum(e,0)
    # Terrain Tiles include bathymetric interpolation in the sound. Mask it to the surveyed coast.
    coast_file=cache/'land.geojson'
    if not coast_file.exists():
        subprocess.run(['curl.exe','-fLsS','--retry','2','-o',str(coast_file),
          'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_land.geojson'],check=True)
    coast=json.loads(coast_file.read_text(encoding='utf-8'))
    sea_mask=Image.new('L',(w,h))
    for feature in coast['features']:
        geom=feature['geometry']
        for polygon in (geom['coordinates'] if geom['type']=='MultiPolygon' else [geom['coordinates']]):
            r=polygon[0]
            west,east=min(pt[0] for pt in r),max(pt[0] for pt in r)
            south,north=min(pt[1] for pt in r),max(pt[1] for pt in r)
            if west<=lon<=east and south<=lat<=north and east-west<1:
                pts=[tilepos(v,u) for u,v in r]
                ImageDraw.Draw(sea_mask).polygon([(x-left,y-top) for x,y in pts],fill=255)
    coast_weight=np.asarray(sea_mask.filter(ImageFilter.GaussianBlur(2.5)))/255
    e=np.float32(e*coast_weight)
    # Keep only the island containing the summit closest to the crop center.
    hh,ww=e.shape
    eligible=np.argwhere(e>4); d=((eligible[:,0]-hh/2)/hh)**2+((eligible[:,1]-ww/2)/ww)**2
    sy,sx=eligible[d.argmin()]
    mask=e>.8; visited=np.zeros((hh,ww),dtype=np.bool_); stack=[(sy,sx)]
    while stack:
        y,x=stack.pop()
        if not (0<=x<ww and 0<=y<hh) or visited[y,x] or not mask[y,x]:continue
        visited[y,x]=True; stack.extend(((y-1,x),(y+1,x),(y,x-1),(y,x+1)))
    e[~visited]=0
    neww=226;newh=round(neww*wz/wx)
    small=np.array(Image.fromarray(e).resize((neww,newh),Image.Resampling.BILINEAR))
    print(name,small.shape,small.max(),round((small>0).sum()/small.size,3))
    return neww,newh,np.asarray(small,dtype='<u2').tobytes()
def main():
    out=bytearray()
    for t in [('Mykines',62.105,-7.59,9200,5500),('Svínoy',62.275,-6.33,8800,9300),('Kalsoy',62.31,-6.735,9500,18000)]:
        w,h,blob=zone(*t)
        out+=struct.pack('<HH',w,h)+blob
    p=pathlib.Path(__file__).resolve().parents[1]/'assets/sky/offshore-relief.bin'
    p.write_bytes(out)
if __name__=='__main__':main()
