"""Trim the original 48 kHz macro Foley takes into the runtime PCM bank."""
from pathlib import Path
from scipy.io import wavfile
from scipy import signal
from scipy.ndimage import gaussian_filter1d
from math import gcd
import numpy as np
import json, base64

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'work' / 'sources'
SR = 48000

def load(tag):
    f, c = wavfile.read(next(RAW.glob(f'*-{tag}*.wav')))
    assert f == SR
    return c.mean(axis=1) / 32768.

def band(x, lo, hi, n=2):
    return signal.sosfilt(signal.butter(n, [lo,hi], btype='bandpass', fs=SR, output='sos'),x)

def pitch(x, percent):
    g = gcd(100,percent)
    return signal.resample_poly(x,100//g,percent//g)

def shape(x, slope=.7, mid=2000):
    lp = signal.sosfilt(signal.butter(1, mid,btype='low', output='sos', fs=SR),x)
    return lp*slope + x*(1-slope)

def cut(x, start, end, pitch_pct=100, hi=14500, low=95, tone=.55, corner=2350, tail=13):
    x = x[round(start*48):round(end*48)].copy()
    x = pitch(band(x,low,hi),pitch_pct)
    x = shape(x, tone, corner)
    # Leave one millisecond before the physical attack and remove DC in the room tail.
    ix = np.flatnonzero(np.abs(x)>np.max(np.abs(x))*.037)
    x = x[max(0,int(ix[0])-48):]
    x[:30] *= np.linspace(0,1,30)**2
    n = min(len(x)//2,round(tail*48))
    x[-n:] *= np.linspace(1,0,n)**2
    return x

def normalize(x):
    return x / max(1e-6,np.max(np.abs(x)))

def soften(x):
    x=normalize(x)
    # Reduce the crest factor a little so different strikes sit at the same level.
    return normalize(np.tanh(x*1.4)) * .90

def make_race(x):
    x = x[round(2.94*SR):round(4.88*SR)]
    # Suppress isolated impacts. The physics engine will supply the impacts.
    x = band(x, 175, 4800, 3)
    env=np.sqrt(gaussian_filter1d(x*x,120)+1e-12)
    x = np.tanh(x / (2.75*np.maximum(np.median(env)*.6,env)))
    x = shape(pitch(x,65),.65,1250)
    p=12500
    t=(np.arange(p)+.5)*np.pi*.5/p
    cross=x[:p]*np.sin(t)+x[-p:]*np.cos(t)
    return normalize(np.concatenate([cross,x[p:-p]]))*.86

t, c, r = load('7f1d'),load('16b6'),load('1b87')
slider, toggle, coil, bubbles=map(load,['62f0','626b','fa44','431e'])
clicks=[80,1060,2081,3142,4200,5260,6329,7120,7590,8629]
body=[382,2130,3433,5300,6851]
presses=[(359,480),(2130,2210),(3434,3540),(5285,5400),(6850,6985)]
ups=[(594,675),(3734,3810),(5545,5620),(7093,7175)]
sets={
 'tooth':[soften(cut(t,a,a+54,83,14700,160,.59,1920,15)) for a in clicks],
 'core':[soften(cut(c,a,a+b,79,5400,110,.66,960,11)) for a,b in zip(body,[36,38,29,29,35])],
 'down':[soften(cut(c,a,b,92,13800,76,.51,1800,22)) for a,b in presses],
 'up':[soften(cut(c,a,b,88,14700,150,.40,2500,21)) for a,b in ups],
 'race':[make_race(r)],
 'seat':[soften(cut(slider,a,b,84,13400,110,.67,1990,17))
         for a,b in [(730,809),(2433,2520),(4618,4708),(6875,6955),(8594,8701)]],
 'rail':[soften(cut(slider,a,b,73,10400,167,.59,2340,9))
         for a,b in [(654,731),(2370,2431),(4553,4614),(8542,8592)]],
 'on':[soften(cut(toggle,a,a+101,97,15500,93,.42,2680,20)) for a in [300,3124,6018,8689]],
 'off':[soften(cut(toggle,a,a+97,79,14300,94,.63,1750,24)) for a in [1652,4431,7390]],
 'spring':[soften(cut(coil,a,b,89,12400,119,.49,1630,55))
           for a,b in [(683,1280),(4111,4497),(5846,6244),(6279,6712)]],
 'wind':[soften(cut(coil,a,b,101,10100,165,.52,1600,19))
         for a,b in [(482,676),(4247,4504),(5510,5708)]],
 'pop':[normalize(cut(bubbles,a,a+96,100,15300,100,.24,2200,16))*.88
        for a in [598,2292,4133,6061,7330,9140]]
}

def pcm(x):
    return (x*32767).round().astype('<i2')

def write():
    (ROOT/'work'/'qa').mkdir(parents=True,exist_ok=True)
    bank={'sampleRate':SR}
    for key,vals in sets.items():
        print(key,len(vals),'length (ms)',[round(len(x)/48) for x in vals])
        bank[key]=[base64.b64encode(pcm(x).tobytes()).decode('ascii') for x in vals]
    (ROOT/'assets'/'sound.json').write_text(json.dumps(bank,separators=(',',':')),encoding='utf8')
    montage=[]
    for k,v in sets.items():
        for x in v:
            montage += [x*(.26 if k=='race' else .76), np.zeros(8100)]
        montage.append(np.zeros(8000))
    wavfile.write(ROOT/'work'/'qa'/'edits.wav',SR,pcm(np.concatenate(montage)))

if __name__=='__main__':
    write()

