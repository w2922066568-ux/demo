"""First Light | Tidal mix. Film-specific detail layer for the original score."""
from pathlib import Path
import os
import numpy as np, soundfile as sf
from scipy import signal, interpolate, ndimage
os.chdir(Path(__file__).resolve().parent)
master,sr=sf.read('score.wav')
assert sr==48000 and master.shape==(60*sr,2)
rng=np.random.default_rng(636337)
B=60/128
def ix(b): return round(b*SRB)
SRB=sr*B
def lin(s):return np.arange(round(s*sr))/sr
def ease(a,b,t):
 x=np.clip((t-a)/(b-a),0,1)
 return x*x*(3-2*x)
def sint(x):return np.sin(2*np.pi*x)
def filt(x,lo,hi):return signal.sosfilt(signal.butter(2,[lo,hi],'bandpass',fs=sr,output='sos'),x,axis=0)
def unit(x):return x/np.std(x)
def peak(x):return x/np.max(np.abs(x))
def tone(n):return 440*2**((n-69)/12)
def noise(t,lo,hi):return unit(filt(rng.standard_normal(len(t)),lo,hi))
def pan(x,p):return x[:,None]*np.sqrt(np.stack([1-p,1+p],axis=-1))
def env(t,a,r):return ease(0,a,t)*ease(t[-1],t[-1]-r,t)
def space(x,mix=.9,d=2.7,predelay=.026,low=181,high=4900):
 t=lin(d)
 ir=rng.normal(size=(len(t),2))*(np.exp(-t*6.6/d)*ease(predelay,predelay+.05,t))[:,None]
 ir/=np.sqrt((ir*ir).sum(0))
 ir=filt(ir,low,high)
 return x+signal.oaconvolve(x,ir,mode='full',axes=0)[:len(x)]*mix
layer=np.zeros_like(master)
def add(b,x,v):
 i=ix(b)
 layer[i:i+len(x)]+=x*v
def plop(f,decay=.058,length=.33):
 t=lin(length)
 # Small air cavity compressed by surface tension after impact.
 phase=f*(1.7*t-.7*.015*(1-np.exp(-t/.015)))
 x=(sint(phase)+.34*sint(phase*1.96)+.24*sint(phase*2.83))*np.exp(-t/decay)
 x+=.24*noise(t,960,6300)*np.exp(-145*t)
 return peak(x*env(t,.0019,length*.35))
def drops(b,vol,f):
 t=lin(1.72)
 x=np.zeros((len(t),2))
 for ofs,g,p,hz,d in [(0,1,-.23,f,.038),(.078,.35,.37,f*1.65,.02),(.226,.19,.51,f*.96,.039),(.353,.20,-.52,f*1.02,.041)]:
  y=pan(plop(hz,d),p)
  start=round(ofs*sr)
  x[start:start+len(y)]+=g*y
 add(b,space(x,.81,1.6)*env(t,.001,.36)[:,None],vol)
def spray(t,offset,width,count):
 out=np.zeros((len(t),2))
 for i in range(count):
  when=offset+rng.random()**1.81*width
  fr=160*24**rng.random()
  j=round(sr*when)
  y=plop(fr,rng.uniform(.002,.012),length=.066)
  lev=rng.uniform(.25,1.1)*(1-.54*(when-offset)/width)
  if j+len(y)<=len(out):
   out[j:j+len(y)]+=lev*pan(y,rng.uniform(-.95,.95))
 return out
def sea(b,vol,mode):
 t=lin(B*8)
 x=np.zeros((len(t),2))
 for k,(start,d,g) in enumerate([(-.04,2.56,1),(.91,2.64,.68),(2.34,1.92,.92)]):
  if mode==2 and k==2:g=.34
  if mode==1 and k==2:g=1.2
  j=t-start
  crest=ease(0,.19,j)*ease(d,.34,j)
  wave=ease(0,.44,j)*ease(d,.81,j)
  fizz=ease(.15,.69,j)*ease(d,.99,j)
  low=noise(t,92,330)
  for side in (0,1):
   rush=np.interp(t,np.linspace(0,t[-1],30),rng.uniform(.64,1.25,30))
   foam=np.interp(t,np.linspace(0,t[-1],115),rng.uniform(.55,1,115))
   w=wave*(.31*low+.63*noise(t,150,690))
   w+=crest*.86*noise(t,490,2300)*rush
   w+=fizz*.69*noise(t,1700,9400)*foam
   x[:,side]+=g*w*(.95+.28*sint(.19*t+.39*k+.5*side))
  z=spray(t,start+.067,.99,268)
  x+=g*.47*unit(z)
 x=space(x,.33,1.87,.018,400,10200)
 add(b,unit(x)*env(t,.035,.39)[:,None],vol)
def bell():
 t=lin(2.43)
 x=np.zeros((len(t),2))
 for k,(hz,g,dc,pos) in enumerate([(440.12,.33,.26,-.09),(441.91,.21,.29,.31),(881.1,.32,.30,-.51),(1322.4,.29,.17,.16),(1761.9,.139,.14,.29),(2194,.09,.13,-.33),(2637,.19,.084,-.41),(3525,.139,.058,.54),(4380,.093,.069,.04),(5263,.046,.027,.11)]):
  part=sint(hz*t+.005*(k+1))*np.exp(-t/dc)
  x+=pan(part*g,pos)
 x+=pan(noise(t,1600,8500)*np.exp(-139*t)*.104,0)
 x*=env(t,.0048,.27)[:,None]
 # Prismatic upper reflections, too close together to become a second note.
 for when,fr,vol,side in [(.053,1761,.166,-.43),(.105,2216,.156,.62),(.162,2637,.132,-.49),(.215,3521,.098,.54)]:
  s=np.maximum(0,t-when)
  x+=pan(sint(fr*s)*ease(0,.004,s)*np.exp(-18*s)*vol,side)
 y=x.copy()
 for sec,v,p in [(.095,.2,.61),(.179,.14,-.64),(.302,.077,.5)]:
  off=round(sr*sec); y[off:]+=x[:-off]*v*np.sqrt([1-p,1+p])
 y=space(y,1.20,2.30,.012,360,10500)*env(t,.001,.43)[:,None]
 add(87,peak(y),.283)
def song(b,notes,ampl,d,p0,p1):
 t=lin(d*B)
 u=t/t[-1]
 pitch=interpolate.PchipInterpolator(*np.array(notes).T)(u)
 wobble=(.076*sint(t*3.38+.12*sint(t*4.3))+.14*sint(1.41*t))*ease(0,.36,u)
 freq=tone(pitch+wobble)
 f=freq.cumsum()/sr
 amp=env(t,.22,.48)*(.82+.18*sint(.51*t+.15))
 y=0
 for h in range(1,9):
  scale=1/h**2.53
  form=.61+.61*np.exp(-((freq*h-458)/95)**2)
  y+=sint(f*h+.018*sint(.75*h*t))*scale*form
 y+=.24*sint(.5*f+.08)+.072*sint(1.009*f+.06)+.36*sint(2*f+.21*sint(.72*t))*ease(.32,.55,u)
 y+=.022*noise(t,610,1280)+.037*noise(t,219,460)
 y=np.tanh(.88*y)*amp
 x=pan(y,p0+(p1-p0)*ease(0,1,u))
 x=np.pad(x,((0,int(1.9*sr)),(0,0)))
 off=ix(.75)
 x[off:]+=x[:-off,::-1]*.24
 y=space(x,1.55,4.23,.058,130,2550)
 y[-sr:]*=ease(1,0,np.linspace(0,1,sr))[:,None]
 add(b,y,ampl)
# Preserve all original samples outside the changed sequences.
master[ix(87)-207:ix(87)]*=np.linspace(1,0,207)[:,None]
master[ix(87):ix(88)]=0
drops(5.3,.163,496)
bell()
sea(24,.030,0)
sea(88,.036,1)
sea(104,.034,2)
drops(24.45,.137,382)
drops(90.25,.141,425)
drops(105.2,.173,309)
song(95.86,[(0,54.6),(.13,55.9),(.18,56.3),(.31,61.1),(.36,61.24),(.48,61),(.65,66.6),(.77,66.04),(.83,66.23),(.91,65.12),(1,58.7)],.116,4.69,-.61,.31)
song(99.80,[(0,66.9),(.11,64.2),(.33,64),(.39,63.45),(.53,57.07),(.66,56.97),(.82,52.01),(1,47)],.119,4.02,.32,-.25)
mix=master+layer
diff=np.abs(layer).max(1)
# Linked stereo guard only where the new transients reach the ceiling.
peaks=ndimage.maximum_filter1d(np.max(np.abs(mix),axis=1),size=925,origin=215)
guard=np.minimum(1,.866/np.maximum(peaks,.01))
guard=ndimage.uniform_filter1d(guard,size=379)
mix*=np.where(diff>0,guard,1)[:,None]
sf.write('score_sea.wav',mix,sr,subtype='PCM_24')

print('peak',np.max(np.abs(mix)), 'orig RMS',np.std(master),'mix RMS',np.std(mix))
for a,b in [(5.3,6),(24,32),(87,88),(88,96),(96,104),(104,112)]:
 print('beats',a,b,'%.2f dB added / %.2f dB total'%(20*np.log10(np.std(layer[ix(a):ix(b)])),20*np.log10(np.std(mix[ix(a):ix(b)]))))




