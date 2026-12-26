"""Render the locked 60 fps edit's stereo soundtrack from the supplied song,
the same foley bank as the interactive instrument and the UI sound takes."""
from pathlib import Path
import numpy as np
from scipy import signal,ndimage
from scipy.io import wavfile
import json
from math import gcd

ROOT=Path(__file__).resolve().parents[1]
work=ROOT/'work'/'movie'
raw=ROOT/'work'/'sources'
cue=json.loads((work/'cues.json').read_text(encoding='utf8'))
sr=48000
duration=cue['duration']
length=round(sr*duration)
i=lambda t: round(t*sr)
times=np.arange(length)/sr

def load(p):
    f,y=wavfile.read(p)
    assert f==sr
    return y.astype('float64')/float(2**(8*y.itemsize-1))
def take(key):
    return load(next(raw.glob('*-'+key+'*.wav')))
def band(x,fq,hi,order=2):
    return signal.sosfilt(signal.butter(order,[fq,hi],btype='bandpass',output='sos',fs=sr),x,axis=0)
def norm(x):
    return x/np.max(np.abs(x))
def fade(y,tin=.001,tout=.009):
    x=y.copy()
    a,b=map(i,[tin,tout])
    x[:a]*=np.sin(np.linspace(0,np.pi*.5,a))[:,None]**2
    x[-b:]*=np.cos(np.linspace(0,np.pi*.5,b))[:,None]**2
    return x
def clip(y,t0,t1,pct=100,pre=.001,post=.008):
    n=gcd(100,pct)
    a=signal.resample_poly(y[i(t0):i(t1)],100//n,pct//n,axis=0)
    return norm(fade(a,pre,post))
def power(x):
    return 20*np.log10(np.maximum(x,1e-7))
def report(name,a):
    print(name,'peak',round(float(power(abs(a).max())),2),'rms',round(float(power(np.std(a))),2))

lead=cue['start']-18.
bed=load(work/'bed18.wav')[i(lead):i(lead)+length]
fx=load(work/'foley.wav')
assert bed.shape==fx.shape==(length,2)
keys=band(take('7bf29'),95,13300)
impact=band(take('ba4c'),28,12500)
wind=band(take('24255'),180,9800)
switch=band(take('626b9'),180,12600)
click=band(take('7f1d'),215,11900)
snap=band(take('16b6'),130,13500)
stem=np.zeros_like(fx)
def put(t,buf,level=1.,pan=0):
    j=i(t)
    pan=np.array([1.-max(0,pan),1.+min(0,pan)])
    span=min(length-j,len(buf))
    if span>0:stem[j:j+span]+=buf[:span]*level*pan
def key(id,t,lvl,pct=100,pan=.0):
    stamp=[686,763,2369,2455,2788,2859,3601,3798,3875,4512,4620,5666,5753,6800,6863][id]/1000
    fx=clip(keys,stamp-.006,stamp+.050,pct,.0018,.012)
    put(t-.006,fx,lvl,pan)
def swish(t,length,gain,direction=1):
    clean=clip(wind,.333,.909,round(100*.576/length),.027,.043)
    clean=band(clean,125,7600)
    clean=norm(clean)
    d=np.tanh(np.linspace(-2,2,len(clean)))*.48*direction
    clean*=np.stack([1-d,1+d],axis=-1)
    put(t-np.argmax(abs(clean.mean(1)))/sr,clean,gain)
def stamp(t,amp,sec):
    y=clip(impact,0,sec,100,.001,min(.30,sec*.28))
    put(t,y,amp)
key(2,.382,.235,111,-.25)
seq=[0,4,3,7,2,1,8,9,5,11,3,7,10,8,9,14]
for k,t in enumerate(cue['typed']):
    local=t-cue['start']
    gain=.27+.04*(k%2)+(.086 if k in [5,11,12,13,14] else .0)
    if k==15: gain=.6
    pan=(k-8)*.021
    key(seq[k],local,gain,[99,93,102,106,96][k%5],pan)
    if k!=15:key(seq[(k+4)%len(seq)],local+.054,.115,124,pan)
swish(3.388,.483,.078)
put(3.565,clip(snap,.361,.435,123),.435,.18)
key(3,4.45,.311,91,-.2)
for j,t in enumerate([4.75,5.045,5.35,5.646,5.945]):
    put(t-.001,clip(click,.082,.137,78+9*j),.418+.014*j,-.25+.104*j)
    put(t-.004,clip(switch,.299,.35,85+5*j),.23+.03*j)
# The last pre-drop beat carries the UI's weight. Leave the music's "whoo" clean.
swish(8.239,.697,.119,-1)
stamp(8.378,.58,1.68)
put(8.373,clip(snap,3.433,3.59,79),.44,.03)
swish(9.157,.82,.095)
for t,rate,amp in [(15.45,.52,.104),(20.25,.407,.128),(25.05,.46,.11),(29.85,.55,.10),(34.79,.566,.078)]:
    swish(t,rate,amp,-1)
stamp(37.205,.33,1.153)
# Keep the hardware transients above the sustained bassline without turning
# down the kick every time the ratchet advances by a single tooth.
fxgain=np.interp(times,[0,15.49,15.59,20.22,20.37,25.065,25.19,29.64,29.9,34.69,34.86,37,38.4],
                 [1.25,1.25,1.52,1.52,1.93,1.93,1.85,1.85,1.66,1.66,1.24,1.23,1.23])
fx=band(fx,70,16000,1)
fx=.87*np.tanh(fx*fxgain[:,None]/.79)
loom=fx+stem
# Fast upper-band ducking follows the actual sample attacks.
probe=ndimage.maximum_filter1d(np.max(np.abs(loom),axis=1),size=i(.027))
sense=np.clip((probe-.04)/.36,0,1)
smooth=np.maximum(signal.lfilter([.0014],[1,-.9986],sense),signal.lfilter([.003],[1,-.997],sense[::-1])[::-1])
musicgain=np.interp(times,[0,.008,.25,3.09,3.6,6.85,8.31,8.41,9.98,10.12,10.34,10.78,10.87,11.12,34.59,34.81,37.175,37.23,37.66,38.36,38.4],
 [0,.53,.56,.56,.62,.63,.63,.53,.564,.72,.70,.60,.565,.511,.511,.49,.46,.35,.13,0,0])
higher=signal.sosfilt(signal.butter(2,630,fs=sr,btype='high',output='sos'),bed,axis=0)
music=(bed*(1-.135*smooth[:,None])-.138*higher*smooth[:,None])*musicgain[:,None]
mix=music+loom
# Short look-ahead peak control and a soft ceiling. Neither track is retimed.
envelope=ndimage.maximum_filter1d(np.max(np.abs(mix),axis=1),size=i(.006))
reduction=np.minimum(1,.871/np.maximum(envelope,1e-6))
reduction=ndimage.uniform_filter1d(reduction,i(.004))
mix*=reduction[:,None]
mix=fade(np.clip(mix,-.88,.88),.001,.039)
for name,x in [('Song',music),('Foley',fx),('UI',stem),('Master',mix)]:
    report(name,x)
wavfile.write(work/'master.wav',sr,(32767*mix).round().astype('<i2'))

