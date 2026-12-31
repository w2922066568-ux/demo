"""Prepare local sky panoramas and compact radiance maps from Poly Haven RGBE files."""
import argparse
import math
import pathlib
import numpy as np
from PIL import Image, ImageFilter


def read_hdr(source):
    with pathlib.Path(source).open("rb") as f:
        while f.readline().strip():
            pass
        _, height, _, width = f.readline().split()
        w, h = int(width), int(height)
        data = np.empty((h, w, 4), dtype=np.uint8)
        for row in data:
            head = f.read(4)
            if head[:2] != bytes((2, 2)):
                raise ValueError("Expected Radiance RLE")
            for channel in range(4):
                x = 0
                while x < w:
                    count = f.read(1)[0]
                    if count > 128:
                        count -= 128
                        row[x:x + count, channel] = f.read(1)[0]
                    else:
                        row[x:x + count, channel] = np.frombuffer(f.read(count), np.uint8)
                    x += count
    return np.ldexp(data[:, :, :3].astype(np.float32), data[:, :, 3:4].astype(np.int16) - 136)


def prepare(src, name, azimuth, level, contrast, cool_shadows, dest):
    linear = read_hdr(src)
    h, w, _ = linear.shape
    luminance = linear.mean(axis=2)
    sun_y, sun_x = np.unravel_index(luminance[:h//2].argmax(), (h//2, w))
    altitude = 90 - sun_y / h * 180
    heading = math.radians(azimuth)
    target = round((math.atan2(-math.cos(heading), math.sin(heading)) / (2 * math.pi) + .5) * w)
    linear = np.roll(linear, target - sun_x, axis=1)
    exposure = level / np.median(luminance[h//8:int(h*.48)])
    linear *= exposure
    small = linear.reshape(256, h//256, 512, w//512, 3).mean(axis=(1,3))
    mantissa, exponent = np.frexp(small.max(axis=2))
    rgbe = np.concatenate((np.clip(small * np.ldexp(256., -exponent)[:,:,None], 0, 255), (exponent + 128)[:,:,None]), axis=2).astype(np.uint8)
    with (dest / (name + '-env.hdr')).open('wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 256 +X 512\n')
        f.write(rgbe.tobytes())
    # Dodge and burn around real cloud texture, measured against a broad local sky average.
    # The wrapped horizontal edge keeps the grade continuous across the panorama seam.
    local_luminance = None
    if cool_shadows:
        logs = np.uint8(np.clip(np.log2(np.maximum(small.mean(axis=2),1e-6))*24+128,0,255))
        extended = np.pad(logs,((0,0),(40,40)),mode='wrap')
        blurred = Image.fromarray(extended).filter(ImageFilter.GaussianBlur(9)).crop((40,0,552,256))
        local_luminance = np.asarray(blurred.resize((w,h),Image.Resampling.BILINEAR))
    # Filmic highlight rolloff keeps cloud detail from the original radiance range.
    rgb = np.empty((h,w,3),np.uint8)
    for y in range(0,h,128):
        c = linear[y:y+128]
        if local_luminance is not None:
            baseline = (local_luminance[y:y+128].astype(np.float32)-128)/24
            detail = np.log2(np.maximum(c.mean(axis=2),1e-6))-baseline
            c = c*np.exp2(np.clip(detail*.27,-.37,.37))[:,:,None]
        c = c ** contrast
        c = (c * (2.51*c + .03)) / (c*(2.43*c + .59)+.14)
        srgb = np.where(c <= .0031308, 12.92*c, 1.055*np.power(c,1/2.4)-.055)
        if cool_shadows:
            value = srgb.mean(axis=2,keepdims=True)
            shadow = 1 - np.clip((value-.17)/.62,0,1)
            light = np.clip((value-.65)/.33,0,1)
            srgb *= 1 + shadow * np.array([-.05,-.012,.083]) + light * np.array([.025,-.005,-.04])
        rgb[y:y+128] = np.uint8(np.clip(srgb,0,1)*255)
    Image.fromarray(rgb).save(dest/(name+'.jpg'),quality=94,optimize=True)
    print(name, 'sun azimuth', round(azimuth,1), 'sun altitude', round(altitude,1), 'exposure', exposure)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('src',type=pathlib.Path)
    parser.add_argument('name')
    parser.add_argument('--azimuth',type=float,help='Compass bearing clockwise from north (world -Z)')
    parser.add_argument('--level',type=float,help='Median linear sky luminance before the filmic curve')
    parser.add_argument('--contrast',type=float)
    parser.add_argument('--output',type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/'assets/sky')
    args=parser.parse_args()
    day=args.name=='day'
    prepare(args.src,args.name,args.azimuth if args.azimuth is not None else (258 if day else 300.9638),
            args.level if args.level is not None else (.48 if day else .53),
            args.contrast if args.contrast is not None else (1.08 if day else 1),
            day,args.output)
